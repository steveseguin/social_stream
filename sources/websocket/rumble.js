(function () {
    const SOURCE_NAME = 'Rumble';
    const SOURCE_IMG = 'https://rumble.com/favicon.ico';
    const CONFIG_KEY = 'rumbleApiConfig';
    const DEFAULT_CONFIG = {
        apiUrl: '',
        channel: '',
        streamId: '',
        pollMs: 3000,
        replayHistory: false,
        followerCountMode: 'source',
        useSse: true,
        hideMetrics: false
    };
    const READY_STATE = {
        CONNECTING: 0,
        OPEN: 1,
        CLOSING: 2,
        CLOSED: 3
    };
    const MAX_SEEN_IDS = 2000;
    const DIRECT_FETCH_ACCEPT = 'application/json,text/plain;q=0.9,*/*;q=0.8';
    const RUMBLE_CHAT_API_BASE = 'https://web7.rumble.com/chat/api';
    const SSE_BATCH_TIMEOUT_MS = 25000;
    const SSE_BATCH_MAX_EVENTS = 25;
    const EMOTE_CATALOG_RETRY_MS = 30000;
    const EMOTE_CATALOG_TIMEOUT_MS = 10000;

    const els = {};
    const state = {
        cfg: Object.assign({}, DEFAULT_CONFIG),
        settings: {},
        isExtensionOn: true,
        active: false,
        loading: false,
        pollGeneration: 0,
        pollTimer: null,
        seenIds: new Set(),
        seenOrder: [],
        lastStreamId: '',
        lastStreamLive: null,
        lastViewerCount: null,
        lastViewerCountAt: 0,
        lastFollowerCount: null,
        lastSubscriberCount: null,
        lastSocketState: '',
        lastSocketMessage: '',
        lastSelectedLabel: '',
        warnedStreamFallbackFor: '',
        warnedMissingLivestreams: false,
        sseActive: false,
        sseStreamId: '',
        sseToken: 0,
        sseTimer: null,
        sseUsers: {},
        sseEmotes: {},
        sseEmoteCatalogStreamId: '',
        sseEmoteCatalogPromise: null,
        sseEmoteCatalogFailedStreamId: '',
        sseEmoteCatalogRetryAfter: 0,
        sseFailedStreamId: '',
        sseLoggedConnected: false,
        sseStartedAt: null,
        consecutiveErrors: 0
    };
    const websocketProxy = {
        readyState: READY_STATE.CLOSED,
        close: function () {
            disconnect(true);
        },
        send: function () {
            log('Rumble API source is read-only. Sending chat is not supported.', 'warn');
            return false;
        }
    };

    let backgroundKeepAliveInitialized = false;

    try {
        if (window.__SSN_RUMBLE_WS_LOADED__) {
            return;
        }
        window.__SSN_RUMBLE_WS_LOADED__ = true;
    } catch (error) {}

    try {
        window.websocket = websocketProxy;
    } catch (error) {}

    function enableBackgroundKeepAlive() {
        if (backgroundKeepAliveInitialized) {
            return;
        }
        backgroundKeepAliveInitialized = true;

        try {
            const receiveChannelCallback = function (event) {
                const channel = event.channel;
                if (!channel) {
                    return;
                }
                channel.onmessage = function () {};
                channel.onopen = function () {};
                channel.onclose = function () {};
                setInterval(function () {
                    try { channel.send('KEEPALIVE'); } catch (error) {}
                }, 1000);
            };
            const errorHandle = function () {};
            const localConnection = new RTCPeerConnection();
            const remoteConnection = new RTCPeerConnection();
            localConnection.onicecandidate = function (event) {
                return !event.candidate || remoteConnection.addIceCandidate(event.candidate).catch(errorHandle);
            };
            remoteConnection.onicecandidate = function (event) {
                return !event.candidate || localConnection.addIceCandidate(event.candidate).catch(errorHandle);
            };
            remoteConnection.ondatachannel = receiveChannelCallback;
            localConnection.sendChannel = localConnection.createDataChannel('sendChannel');
            localConnection.sendChannel.onopen = function () {
                try { localConnection.sendChannel.send('CONNECTED'); } catch (error) {}
            };
            localConnection.createOffer()
                .then(function (offer) { return localConnection.setLocalDescription(offer); })
                .then(function () { return remoteConnection.setRemoteDescription(localConnection.localDescription); })
                .then(function () { return remoteConnection.createAnswer(); })
                .then(function (answer) { return remoteConnection.setLocalDescription(answer); })
                .then(function () { return localConnection.setRemoteDescription(remoteConnection.localDescription); })
                .catch(errorHandle);
        } catch (error) {}

        const preventBackgroundThrottling = function () {
            try {
                window.onblur = null;
                window.blurred = false;
                document.hasFocus = function () { return true; };
                window.onFocus = function () { return true; };
                Object.defineProperties(document, {
                    hidden: { value: false, configurable: true },
                    mozHidden: { value: false, configurable: true },
                    msHidden: { value: false, configurable: true },
                    webkitHidden: { value: false, configurable: true },
                    visibilityState: {
                        get: function () { return 'visible'; },
                        configurable: true
                    }
                });
            } catch (error) {}
        };

        [
            'visibilitychange',
            'webkitvisibilitychange',
            'mozvisibilitychange',
            'msvisibilitychange',
            'blur'
        ].forEach(function (eventName) {
            window.addEventListener(eventName, function (event) {
                try {
                    event.stopImmediatePropagation();
                    event.preventDefault();
                } catch (error) {}
            }, true);
        });

        setInterval(preventBackgroundThrottling, 200);
    }

    function extAvailable() {
        return typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function';
    }

    function preferDirectFetch() {
        try {
            if (typeof location !== 'undefined' && location && location.protocol === 'file:') {
                return true;
            }
        } catch (error) {}
        try {
            if (window.ninjafy || window.electronApi) {
                return true;
            }
        } catch (error) {}
        return false;
    }

    function relay(payload) {
        if (!payload || typeof payload !== 'object') {
            return;
        }
        try {
            if (extAvailable() && chrome.runtime.id) {
                chrome.runtime.sendMessage(chrome.runtime.id, payload, function () {});
                return;
            }
        } catch (error) {}

        try {
            if (window.ninjafy && typeof window.ninjafy.sendMessage === 'function') {
                window.ninjafy.sendMessage(null, payload, null, typeof window.__SSAPP_TAB_ID__ !== 'undefined' ? window.__SSAPP_TAB_ID__ : null);
                return;
            }
        } catch (error) {}

        try {
            const forwarded = Object.assign({}, payload);
            if (typeof window.__SSAPP_TAB_ID__ !== 'undefined') {
                forwarded.__tabID__ = window.__SSAPP_TAB_ID__;
            }
            window.postMessage(forwarded, '*');
        } catch (error) {}
    }

    function pushMessage(data) {
        if (!state.isExtensionOn || !data || typeof data !== 'object') {
            return;
        }
        relay({ message: data });
    }

    function pushLiveStats(data) {
        if (!state.isExtensionOn || !data || typeof data !== 'object') {
            return;
        }
        relay({ liveStats: data });
    }

    function pushStatus(status, message, meta) {
        const payload = {
            platform: 'rumble',
            status: String(status || ''),
            message: message || ''
        };
        if (meta && typeof meta === 'object') {
            Object.keys(meta).forEach(function (key) {
                if (typeof meta[key] !== 'undefined') {
                    payload[key] = meta[key];
                }
            });
        }
        relay({ wssStatus: payload });
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function escapeXml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function safeStrip(value) {
        if (!value) {
            return '';
        }
        try {
            const div = document.createElement('template').content.appendChild(document.createElement('div'));
            div.innerHTML = String(value);
            return (div.textContent || div.innerText || '').replace(/\s+/g, ' ').trim();
        } catch (error) {
            return String(value).replace(/\s+/g, ' ').trim();
        }
    }

    function safeTime(value) {
        try {
            if (!value) {
                return new Date().toLocaleTimeString();
            }
            return new Date(value).toLocaleTimeString();
        } catch (error) {
            return String(value || '');
        }
    }

    function normalizeText(value) {
        return String(value == null ? '' : value).trim();
    }

    function getTranslation(key, fallback) {
        try {
            if (state.settings && state.settings.translation && state.settings.translation.innerHTML && Object.prototype.hasOwnProperty.call(state.settings.translation.innerHTML, key)) {
                return state.settings.translation.innerHTML[key];
            }
            if (state.settings && state.settings.translation && state.settings.translation.miscellaneous && Object.prototype.hasOwnProperty.call(state.settings.translation.miscellaneous, key)) {
                return state.settings.translation.miscellaneous[key];
            }
        } catch (error) {}
        return fallback || String(key || '').replace(/-/g, ' ');
    }

    function formatTranslation(key, fallback, values) {
        let template = getTranslation(key, fallback);
        Object.keys(values || {}).forEach(function (valueKey) {
            const value = values[valueKey] == null ? '' : String(values[valueKey]);
            template = template.replace(new RegExp('\\{' + valueKey + '\\}', 'g'), function () {
                return value;
            });
        });
        return template;
    }

    function normalizeChannelLabel(value) {
        return normalizeText(value);
    }

    function normalizeStreamId(value) {
        return normalizeText(value);
    }

    function getApiChatId(streamId) {
        // Creator API strings are base 36, even when they contain only digits. Numeric IDs are already decimal.
        const id = typeof streamId === 'string' && /^[a-z0-9]+$/i.test(streamId.trim())
            ? parseInt(streamId.trim(), 36) : streamId;
        return Number.isSafeInteger(id) && id > 0 ? String(id) : '';
    }

    function buildPopupChatUrl(streamId) {
        const chatId = getApiChatId(streamId);
        return chatId ? 'https://rumble.com/chat/popup/' + chatId : '';
    }

    function buildChatStreamUrl(streamId) {
        const normalized = normalizeStreamId(streamId);
        if (!normalized || !/^\d+$/.test(normalized)) {
            return '';
        }
        return RUMBLE_CHAT_API_BASE + '/chat/' + encodeURIComponent(normalized) + '/stream';
    }

    function clampPollMs(value) {
        const parsed = parseInt(value, 10);
        if (!isFinite(parsed)) {
            return DEFAULT_CONFIG.pollMs;
        }
        return Math.max(1500, Math.min(parsed, 15000));
    }

    function normalizeApiUrl(value) {
        let raw = normalizeText(value);
        let parsed;
        if (!raw) {
            return '';
        }
        if (!/^[a-z]+:\/\//i.test(raw) && raw.indexOf('rumble.com') >= 0) {
            raw = 'https://' + raw.replace(/^\/+/, '');
        }
        try {
            parsed = new URL(raw);
        } catch (error) {
            return raw;
        }
        parsed.hash = '';
        return parsed.toString();
    }

    function numberOrNull(value) {
        const parsed = Number(value);
        return isFinite(parsed) ? parsed : null;
    }

    function coerceInteger(value) {
        const parsed = parseInt(value, 10);
        return isFinite(parsed) ? parsed : null;
    }

    function firstInteger(values) {
        for (let i = 0; i < values.length; i++) {
            const numeric = coerceInteger(values[i]);
            if (numeric != null) {
                return numeric;
            }
        }
        return null;
    }

    function normalizeFollowerCountMode(value) {
        const normalized = normalizeText(value).toLowerCase();
        return normalized === 'total' || normalized === 'all' || normalized === 'account' ? 'total' : 'source';
    }

    function getFollowerCounts(snapshot) {
        const followers = snapshot && snapshot.followers ? snapshot.followers : {};
        return {
            source: firstInteger([
                followers.num_followers,
                followers.followers,
                followers.follower_count
            ]),
            total: firstInteger([
                followers.num_followers_total,
                followers.num_follower_total,
                followers.total_followers,
                followers.total_follower_count
            ])
        };
    }

    function getEffectiveFollowerCount(counts) {
        if (state.cfg.followerCountMode === 'total' && counts && counts.total != null) {
            return counts.total;
        }
        return counts ? counts.source : null;
    }

    function formatInteger(value) {
        const parsed = numberOrNull(value);
        if (parsed == null) {
            return '-';
        }
        try {
            return new Intl.NumberFormat().format(parsed);
        } catch (error) {
            return String(parsed);
        }
    }

    function formatDollarAmount(amountDollars, amountCents) {
        const dollars = numberOrNull(amountDollars);
        const cents = numberOrNull(amountCents);
        let numeric = null;
        if (dollars != null) {
            numeric = dollars;
        } else if (cents != null) {
            numeric = cents / 100;
        }
        if (numeric == null) {
            return '';
        }
        try {
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD',
                minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
                maximumFractionDigits: 2
            }).format(numeric);
        } catch (error) {
            return '$' + numeric.toFixed(2);
        }
    }

    function prettyLabel(value) {
        return String(value || '')
            .replace(/[_-]+/g, ' ')
            .replace(/\b\w/g, function (letter) {
                return letter.toUpperCase();
            });
    }

    function buildBadgeSvg(label, background, foreground) {
        const text = String(label || '').trim() || 'Badge';
        const width = Math.max(34, Math.round(text.length * 6.5) + 14);
        return {
            type: 'svg',
            html:
                '<svg xmlns="http://www.w3.org/2000/svg" width="' +
                width +
                '" height="16" viewBox="0 0 ' +
                width +
                ' 16" preserveAspectRatio="xMidYMid meet"><rect x="0.5" y="0.5" rx="8" ry="8" width="' +
                (width - 1) +
                '" height="15" fill="' +
                escapeXml(background) +
                '" stroke="rgba(255,255,255,0.24)"></rect><text x="' +
                width / 2 +
                '" y="11" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" font-weight="700" fill="' +
                escapeXml(foreground) +
                '">' +
                escapeXml(text) +
                '</text></svg>'
        };
    }

    function rumbleBadgeStyle(value) {
        const normalized = String(value || '').toLowerCase();
        if (normalized === 'admin') {
            return { label: 'Admin', background: '#ef4444', foreground: '#ffffff' };
        }
        if (normalized === 'premium') {
            return { label: 'Premium', background: '#f59e0b', foreground: '#1f2937' };
        }
        if (normalized.indexOf('whale') >= 0) {
            return { label: 'Whale', background: '#2563eb', foreground: '#ffffff' };
        }
        if (normalized.indexOf('mod') >= 0) {
            return { label: 'Mod', background: '#8b5cf6', foreground: '#ffffff' };
        }
        if (normalized.indexOf('verified') >= 0) {
            return { label: 'Verified', background: '#0ea5e9', foreground: '#ffffff' };
        }
        return { label: prettyLabel(normalized || 'badge'), background: '#334155', foreground: '#ffffff' };
    }

    function formatBadgesForDisplay(badges) {
        const result = [];
        (Array.isArray(badges) ? badges : []).forEach(function (badge) {
            const normalized = normalizeText(badge).toLowerCase();
            const style = rumbleBadgeStyle(normalized);
            if (!normalized) {
                return;
            }
            result.push(buildBadgeSvg(style.label, style.background, style.foreground));
        });
        return result;
    }

    function decodeJsString(value) {
        try {
            return JSON.parse('"' + String(value || '') + '"');
        } catch (error) {
            return String(value || '')
                .replace(/\\"/g, '"')
                .replace(/\\\\/g, '\\');
        }
    }

    function normalizeRumbleEmoteUrl(value) {
        let parsed;
        try {
            parsed = new URL(String(value || ''), 'https://rumble.com');
        } catch (error) {
            return '';
        }
        if (parsed.protocol !== 'https:') {
            return '';
        }
        return parsed.toString();
    }

    function parseRumbleEmoteCatalog(html) {
        const emotes = {};
        const pattern = /\{name:"((?:\\.|[^"\\])*)",is_subs_only:(?:true|false),position:\d+,file:"((?:\\.|[^"\\])*)"/g;
        let match;
        while ((match = pattern.exec(String(html || '')))) {
            const name = decodeJsString(match[1]).trim();
            const url = normalizeRumbleEmoteUrl(decodeJsString(match[2]));
            if (!name || !url) {
                continue;
            }
            emotes[name.toLowerCase()] = url;
        }
        return emotes;
    }

    function buildRumbleChatMessage(value, streamId) {
        const plainText = String(value == null ? '' : value);
        const emotes = state.sseEmotes || {};
        const pattern = /:([a-z0-9_+\-]+):/ig;
        let output = '';
        let lastIndex = 0;
        let rendered = false;
        let match;

        // Capture contract: textonly=true means a literal chatmessage string, not HTML.
        // Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
        // HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
        // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
        // Polling may select a new stream before its catalog has loaded.
        if (!plainText || state.sseEmoteCatalogStreamId !== streamId || (state.settings && state.settings.textonlymode)) {
            return {
                plainText: plainText,
                chatmessage: plainText,
                rendered: false
            };
        }

        while ((match = pattern.exec(plainText))) {
            const code = match[0];
            const name = String(match[1] || '').toLowerCase();
            const url = emotes[name];
            if (!url) {
                continue;
            }
            output += escapeHtml(plainText.slice(lastIndex, match.index));
            output += '<img class="chat-history--emote rumble-chat-emote" src="' +
                escapeHtml(url) +
                '" alt="' +
                escapeHtml(code) +
                '" title="' +
                escapeHtml(code) +
                '" width="24" height="24">';
            lastIndex = match.index + code.length;
            rendered = true;
        }

        if (!rendered) {
            return {
                plainText: plainText,
                chatmessage: plainText,
                rendered: false
            };
        }

        output += escapeHtml(plainText.slice(lastIndex));
        return {
            plainText: plainText,
            chatmessage: output,
            rendered: true
        };
    }

    async function fetchRumbleHtml(url, signal) {
        if (window.ninjafy && typeof window.ninjafy.fetchRumbleHtml === 'function') {
            const result = await window.ninjafy.fetchRumbleHtml(url);
            if (!result || !result.ok) {
                throw new Error((result && result.error) || 'Rumble Electron HTML fetch failed');
            }
            return result.html || '';
        }

        if (extAvailable() && chrome.runtime && chrome.runtime.id && !preferDirectFetch()) {
            return new Promise(function (resolve, reject) {
                try {
                    chrome.runtime.sendMessage(chrome.runtime.id, { type: 'toBackground', data: { cmd: 'rumbleFetchHtml', url: url } }, function (response) {
                        if (chrome.runtime.lastError) {
                            reject(new Error(chrome.runtime.lastError.message || 'Rumble background HTML fetch failed'));
                            return;
                        }
                        if (!response || !response.ok) {
                            reject(new Error((response && response.error) || 'Rumble background HTML fetch failed'));
                            return;
                        }
                        resolve(response.html || '');
                    });
                } catch (error) {
                    reject(error);
                }
            });
        }

        const response = await fetch(url, {
            method: 'GET',
            cache: 'no-store',
            credentials: 'omit',
            signal: signal,
            headers: {
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            }
        });
        if (!response.ok) {
            throw new Error('HTTP ' + response.status);
        }
        return response.text();
    }

    function ensureRumbleEmoteCatalog(streamId) {
        const popupUrl = buildPopupChatUrl(streamId);
        if (!popupUrl) {
            return Promise.resolve(false);
        }
        if (state.sseEmoteCatalogStreamId === streamId) {
            return Promise.resolve(true);
        }
        if (state.sseEmoteCatalogPromise) {
            return state.sseEmoteCatalogPromise;
        }
        if (state.sseEmoteCatalogFailedStreamId === streamId && Date.now() < state.sseEmoteCatalogRetryAfter) {
            return Promise.resolve(false);
        }

        const token = state.sseToken;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        let timeoutId;
        // Bound both the download and bridge response so a stalled request can retry.
        const request = Promise.race([
            fetchRumbleHtml(popupUrl, controller ? controller.signal : undefined),
            new Promise(function (resolve, reject) {
                timeoutId = setTimeout(function () {
                    reject(new Error('Rumble emote catalog request timed out'));
                    if (controller) {
                        controller.abort();
                    }
                }, EMOTE_CATALOG_TIMEOUT_MS);
            })
        ]);
        state.sseEmoteCatalogPromise = request.then(function (html) {
            if (token !== state.sseToken || (state.sseStreamId && state.sseStreamId !== streamId)) {
                return false;
            }
            const parsed = parseRumbleEmoteCatalog(html);
            if (!Object.keys(parsed).length) {
                throw new Error('No Rumble emotes found in the chat page');
            }
            state.sseEmotes = parsed;
            state.sseEmoteCatalogStreamId = streamId;
            state.sseEmoteCatalogFailedStreamId = '';
            state.sseEmoteCatalogRetryAfter = 0;
            if (Object.keys(parsed).length) {
                log('Loaded ' + Object.keys(parsed).length + ' Rumble emotes for chat rendering.', 'success');
            }
            return true;
        }).catch(function (error) {
            if (token !== state.sseToken) {
                return false;
            }
            state.sseEmotes = {};
            state.sseEmoteCatalogStreamId = '';
            state.sseEmoteCatalogFailedStreamId = streamId;
            // Existing chat polling/SSE batches retry after this cooldown.
            state.sseEmoteCatalogRetryAfter = Date.now() + EMOTE_CATALOG_RETRY_MS;
            log('Rumble emote catalog unavailable; chat will use text shortcodes. Retrying in 30 seconds. ' + ((error && error.message) || error), 'warn');
            return false;
        }).then(function (result) {
            clearTimeout(timeoutId);
            if (token === state.sseToken) {
                state.sseEmoteCatalogPromise = null;
            }
            return result;
        });

        return state.sseEmoteCatalogPromise;
    }

    function addLine(parent, className, html) {
        let entry;
        if (!parent) {
            return;
        }
        entry = document.createElement('div');
        entry.className = className;
        entry.innerHTML = html;
        parent.appendChild(entry);
        while (parent.children.length > 250) {
            parent.removeChild(parent.firstChild);
        }
        parent.scrollTop = parent.scrollHeight;
    }

    function clearEmptyState(target) {
        if (target && target.parentNode) {
            target.parentNode.removeChild(target);
        }
    }

    function log(message, level) {
        let color = '#8ecde5';
        level = level || 'info';
        if (level === 'success') {
            color = '#7ff0ba';
        } else if (level === 'warn') {
            color = '#ffd37d';
        } else if (level === 'error') {
            color = '#ff9b99';
        }
        clearEmptyState(els.logEmpty);
        addLine(
            els.log,
            'log-entry',
            '<div class="log-meta" style="color:' +
                color +
                ';">' +
                escapeHtml(new Date().toLocaleTimeString()) +
                ' [' +
                escapeHtml(level.toUpperCase()) +
                ']</div><div>' +
                escapeHtml(message || '') +
                '</div>'
        );
    }

    function setChip(element, text, tone) {
        if (!element) {
            return;
        }
        element.className = 'chip';
        if (tone) {
            element.classList.add(tone);
        }
        element.textContent = text;
    }

    function setSocketState(status, message, meta) {
        if (state.lastSocketState === status && state.lastSocketMessage === message) {
            return;
        }
        state.lastSocketState = status;
        state.lastSocketMessage = message || '';
        if (status === 'connected') {
            setChip(els.socketChip, 'Poller: connected', 'good');
        } else if (status === 'connecting') {
            setChip(els.socketChip, 'Poller: connecting', 'warn');
        } else if (status === 'error') {
            setChip(els.socketChip, 'Poller: error', 'bad');
        } else {
            setChip(els.socketChip, 'Poller: disconnected', 'bad');
        }
        pushStatus(status, message, meta || {});
    }

    function rememberEventId(id) {
        const key = String(id == null ? '' : id);
        if (!key) {
            return false;
        }
        if (state.seenIds.has(key)) {
            return false;
        }
        state.seenIds.add(key);
        state.seenOrder.push(key);
        while (state.seenOrder.length > MAX_SEEN_IDS) {
            state.seenIds.delete(state.seenOrder.shift());
        }
        return true;
    }

    function buildBasePayload() {
        return {
            chatbadges: [],
            backgroundColor: '',
            textColor: '',
            chatimg: '',
            hasDonation: '',
            membership: '',
            contentimg: '',
            // Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
            textonly: !!(state.settings && state.settings.textonlymode),
            type: 'rumble',
            sourceName: SOURCE_NAME,
            sourceImg: SOURCE_IMG
        };
    }

    function buildSafeStreamMeta(stream) {
        const primary = stream && stream.categories && stream.categories.primary ? stream.categories.primary : null;
        const secondary = stream && stream.categories && stream.categories.secondary ? stream.categories.secondary : null;
        return {
            id: stream && stream.id ? String(stream.id) : '',
            title: stream && stream.title ? String(stream.title) : '',
            createdOn: stream && stream.created_on ? String(stream.created_on) : '',
            isLive: !!(stream && stream.is_live),
            likes: coerceInteger(stream && stream.likes),
            dislikes: coerceInteger(stream && stream.dislikes),
            watchingNow: coerceInteger(stream && stream.watching_now),
            categories: {
                primary: primary && primary.title ? String(primary.title) : '',
                secondary: secondary && secondary.title ? String(secondary.title) : ''
            }
        };
    }

    function combineLatestAndRecent(latest, recent, keyBuilder, preserveOccurrences) {
        const output = [];
        const seen = new Set();
        const pushIfNew = function (entry) {
            const key = keyBuilder(entry);
            if (!entry || !key || seen.has(key)) {
                return;
            }
            seen.add(key);
            output.push(entry);
        };
        (Array.isArray(recent) ? recent : []).forEach(function (entry) {
            if (preserveOccurrences && entry) {
                seen.add(keyBuilder(entry));
                output.push(entry);
            } else {
                pushIfNew(entry);
            }
        });
        pushIfNew(latest);
        return output;
    }

    function sortByDate(items, fieldName) {
        return items.slice().sort(function (a, b) {
            const aValue = new Date(a && a[fieldName] ? a[fieldName] : 0).getTime();
            const bValue = new Date(b && b[fieldName] ? b[fieldName] : 0).getTime();
            return aValue - bValue;
        });
    }

    function buildChatKey(streamId, item) {
        return [
            'chat',
            streamId || '',
            normalizeText(item && item.created_on),
            normalizeText(item && (item.username || item.user)),
            normalizeText(item && item.text)
        ].join('::');
    }

    function buildRantKey(streamId, item) {
        return [
            'rant',
            streamId || '',
            normalizeText(item && item.created_on),
            normalizeText(item && (item.username || item.user)),
            normalizeText(item && item.text),
            String(item && item.amount_cents != null ? item.amount_cents : item && item.amount_dollars != null ? item.amount_dollars : '')
        ].join('::');
    }

    function buildFollowerKey(item) {
        return [
            'follower',
            normalizeText(item && item.followed_on),
            normalizeText(item && (item.username || item.user))
        ].join('::');
    }

    function buildSubscriberKey(item) {
        return [
            'subscriber',
            normalizeText(item && item.subscribed_on),
            normalizeText(item && (item.username || item.user)),
            String(item && item.amount_cents != null ? item.amount_cents : item && item.amount_dollars != null ? item.amount_dollars : '')
        ].join('::');
    }

    function buildGiftKey(item) {
        return [
            'gift',
            normalizeText(item && item.purchased_by),
            String(item && item.video_id != null ? item.video_id : ''),
            String(item && item.total_gifts != null ? item.total_gifts : ''),
            String(item && item.remaining_gifts != null ? item.remaining_gifts : '')
        ].join('::');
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

    function buildChatPayload(item, stream, snapshot) {
        const payload = buildBasePayload();
        const username = normalizeText(item && (item.username || item.user)) || 'Rumble User';
        const message = buildRumbleChatMessage(normalizeText(item && item.text), stream && stream.id);
        if (!message.plainText) {
            return null;
        }
        payload.chatname = username;
        payload.chatbadges = formatBadgesForDisplay(item && item.badges);
        payload.chatmessage = message.chatmessage;
        payload.meta = {
            source: 'live_stream_api',
            apiType: snapshot && snapshot.type ? String(snapshot.type) : '',
            streamId: stream && stream.id ? String(stream.id) : '',
            streamTitle: stream && stream.title ? String(stream.title) : '',
            createdAt: toTimestampMs(item && item.created_on),
            badges: Array.isArray(item && item.badges) ? item.badges.slice() : [],
            plainText: message.plainText
        };
        if (message.rendered) {
            payload.meta.rumbleEmotesRendered = true;
        }
        payload.timestamp = payload.meta.createdAt;
        return payload;
    }

    function buildRantPayload(item, stream, snapshot) {
        const payload = buildChatPayload(item, stream, snapshot) || buildBasePayload();
        const username = normalizeText(item && (item.username || item.user)) || 'Rumble User';
        const amountLabel = formatDollarAmount(item && item.amount_dollars, item && item.amount_cents);
        payload.chatname = username;
        payload.chatbadges = formatBadgesForDisplay(item && item.badges);
        payload.chatmessage = payload.chatmessage || getTranslation('rumble-sent-rant-message', 'Sent a rant');
        payload.event = 'donation';
        payload.hasDonation = amountLabel;
        payload.meta = Object.assign({}, payload.meta || {}, {
            source: 'live_stream_api',
            apiType: snapshot && snapshot.type ? String(snapshot.type) : '',
            streamId: stream && stream.id ? String(stream.id) : '',
            streamTitle: stream && stream.title ? String(stream.title) : '',
            createdAt: toTimestampMs(item && item.created_on),
            expiresOn: toTimestampMs(item && item.expires_on),
            amount_cents: coerceInteger(item && item.amount_cents),
            amount_dollars: numberOrNull(item && item.amount_dollars),
            currency: 'USD',
            rant: true,
            badges: Array.isArray(item && item.badges) ? item.badges.slice() : []
        });
        payload.timestamp = payload.meta.createdAt;
        return payload;
    }

    function buildFollowerPayload(item, snapshot) {
        const payload = buildBasePayload();
        const username = normalizeText(item && (item.username || item.user)) || 'Rumble User';
        payload.chatname = username;
        payload.chatmessage = getTranslation('rumble-started-following-message', 'Started following');
        payload.event = 'new_follower';
        payload.meta = {
            source: 'live_stream_api',
            apiType: snapshot && snapshot.type ? String(snapshot.type) : '',
            followedOn: toTimestampMs(item && item.followed_on)
        };
        payload.timestamp = payload.meta.followedOn;
        return payload;
    }

    function buildSubscriberPayload(item, snapshot) {
        const payload = buildBasePayload();
        const username = normalizeText(item && (item.username || item.user)) || 'Rumble User';
        const amountLabel = formatDollarAmount(item && item.amount_dollars, item && item.amount_cents);
        payload.chatname = username;
        payload.chatmessage = getTranslation('rumble-subscribed-message', 'Subscribed');
        payload.event = 'new_subscriber';
        payload.membership = getTranslation('rumble-subscriber-label', 'SUBSCRIBER');
        payload.subtitle = amountLabel || '';
        payload.meta = {
            source: 'live_stream_api',
            apiType: snapshot && snapshot.type ? String(snapshot.type) : '',
            subscribedOn: toTimestampMs(item && item.subscribed_on),
            amount_cents: coerceInteger(item && item.amount_cents),
            amount_dollars: numberOrNull(item && item.amount_dollars),
            currency: amountLabel ? 'USD' : ''
        };
        payload.timestamp = payload.meta.subscribedOn;
        return payload;
    }

    function buildGiftPayload(item, snapshot) {
        const payload = buildBasePayload();
        const count = Math.max(1, coerceInteger(item && item.total_gifts) || 1);
        const purchaser = normalizeText(item && item.purchased_by) || 'Rumble User';
        payload.chatname = purchaser;
        payload.chatmessage = count === 1
            ? formatTranslation('rumble-gifted-subscription-message', 'Gifted 1 Rumble subscription', { count: count })
            : formatTranslation('rumble-gifted-subscriptions-message', 'Gifted {count} Rumble subscriptions', { count: count });
        payload.event = 'subscription_gift';
        payload.membership = getTranslation('rumble-subscriber-label', 'SUBSCRIBER');
        payload.hasDonation = formatTranslation('rumble-gifted-count-label', '{count} Gifted', { count: count });
        payload.meta = {
            source: 'live_stream_api',
            apiType: snapshot && snapshot.type ? String(snapshot.type) : '',
            totalGifted: count,
            remainingGifts: coerceInteger(item && item.remaining_gifts),
            giftType: normalizeText(item && item.gift_type),
            videoId: coerceInteger(item && item.video_id)
        };
        return payload;
    }

    function buildSseMessageKey(streamId, item) {
        return [
            'sse_chat',
            streamId || '',
            normalizeText(item && item.id),
            normalizeText(item && item.time),
            normalizeText(item && item.user_id),
            normalizeText(item && item.text)
        ].join('::');
    }

    function getSseUserImage(user) {
        return normalizeText(user && (user['image.1'] || user.image_1 || (user.image && (user.image['1'] || user.image[1]))));
    }

    function getSseMessageText(item) {
        let text = normalizeText(item && item.text);
        if (text) {
            return text;
        }
        if (!Array.isArray(item && item.blocks)) {
            return '';
        }
        item.blocks.forEach(function (block) {
            const blockText = normalizeText(block && block.data && block.data.text);
            if (blockText) {
                text += (text ? ' ' : '') + blockText;
            }
        });
        return text;
    }

    function rememberSseUsers(users) {
        (Array.isArray(users) ? users : []).forEach(function (user) {
            const id = normalizeText(user && user.id);
            if (!id) {
                return;
            }
            state.sseUsers[id] = user;
        });
    }

    function buildSseChatPayload(item, streamId, eventPayload) {
        const payload = buildBasePayload();
        const userId = normalizeText(item && item.user_id);
        const user = state.sseUsers[userId] || {};
        const username = normalizeText(user.username) || 'Rumble User';
        const message = buildRumbleChatMessage(getSseMessageText(item), streamId);
        const badges = Array.isArray(user.badges) ? user.badges.slice() : [];
        const color = normalizeText(user.color);
        if (!message.plainText) {
            return null;
        }
        payload.chatname = username;
        payload.chatmessage = message.chatmessage;
        payload.chatimg = getSseUserImage(user);
        payload.chatbadges = formatBadgesForDisplay(badges);
        if (color) {
            payload.nameColor = color;
        }
        payload.meta = {
            source: 'rumble_sse',
            streamId: normalizeText(streamId),
            messageId: normalizeText(item && item.id),
            requestId: normalizeText(eventPayload && eventPayload.request_id),
            createdAt: toTimestampMs(item && item.time),
            userId: userId,
            userLink: normalizeText(user.link),
            isFollower: !!user.is_follower,
            messageType: normalizeText(item && item.type),
            color: color,
            badges: badges,
            plainText: message.plainText
        };
        if (message.rendered) {
            payload.meta.rumbleEmotesRendered = true;
        }
        payload.timestamp = payload.meta.createdAt;
        return payload;
    }

    function processSseMessages(messages, streamId, eventPayload, seedOnly) {
        let forwarded = 0;
        let seeded = 0;
        (Array.isArray(messages) ? messages : []).forEach(function (item) {
            const key = buildSseMessageKey(streamId, item);
            const payload = buildSseChatPayload(item, streamId, eventPayload);
            if (!payload || !rememberEventId(key)) {
                return;
            }
            const oldSnapshotMessage = !state.cfg.replayHistory && eventPayload && eventPayload.type === 'init' &&
                payload.timestamp !== null && state.sseStartedAt !== null && payload.timestamp < state.sseStartedAt;
            if (seedOnly || oldSnapshotMessage) {
                appendFeedEntry(payload, { seeded: true });
                seeded += 1;
                return;
            }
            pushMessage(payload);
            appendFeedEntry(payload);
            forwarded += 1;
        });
        return { forwarded: forwarded, seeded: seeded };
    }

    function processSseEvent(eventPayload, streamId, initialBatch) {
        const eventData = eventPayload && eventPayload.data ? eventPayload.data : {};
        const seedOnly = initialBatch && eventPayload && eventPayload.type === 'init' && !state.cfg.replayHistory;
        let results;
        rememberSseUsers(eventData.users);
        results = processSseMessages(eventData.messages, streamId, eventPayload, seedOnly);
        if (!results.forwarded && !results.seeded) {
            return;
        }
        if (seedOnly) {
            log('Seeded ' + results.seeded + ' Rumble SSE chat message' + (results.seeded === 1 ? '' : 's') + ' without relaying them.', 'info');
        } else {
            log('Forwarded ' + results.forwarded + ' Rumble SSE chat message' + (results.forwarded === 1 ? '' : 's') + '.', 'info');
        }
    }

    function appendFeedEntry(payload, options) {
        let avatar;
        let badges;
        let messageHtml;
        let labelHtml;
        let metaSuffix = '';
        let pillClass = 'event-pill';
        options = options || {};
        clearEmptyState(els.feedEmpty);
        avatar = payload.chatimg ? '<img class="avatar" src="' + escapeHtml(payload.chatimg) + '" alt="" />' : '<span class="avatar"></span>';
        badges = Array.isArray(payload.chatbadges) ? payload.chatbadges.map(function (badge) {
            if (badge && badge.html) {
                return badge.html;
            }
            if (badge && badge.type === 'text' && badge.text) {
                return '<span>' + escapeHtml(badge.text) + '</span>';
            }
            return '';
        }).filter(Boolean).join('') : '';
        if (payload.hasDonation) {
            metaSuffix += ' <span class="event-pill warn">' + escapeHtml(payload.hasDonation) + '</span>';
        }
        if (options.seeded) {
            metaSuffix += ' <span class="event-pill warn">Seeded</span>';
        }
        if (payload.event === 'donation') {
            pillClass += ' warn';
        } else if (payload.event && payload.event !== 'new_subscriber' && payload.event !== 'subscription_gift') {
            pillClass += ' bad';
        }
        messageHtml = payload.meta && payload.meta.rumbleEmotesRendered
            ? String(payload.chatmessage || '')
            : escapeHtml(String(payload.chatmessage || '')).replace(/\n/g, '<br>');
        labelHtml = payload.event
            ? '<span class="' + pillClass + '">' + escapeHtml(payload.chatmessage || payload.event) + '</span>'
            : '<span class="feed-message">' + messageHtml + '</span>';
        addLine(
            els.feed,
            'feed-entry',
            '<div class="feed-top">' +
                avatar +
                '<div style="min-width:0;flex:1 1 auto;">' +
                    '<div class="feed-meta">' + escapeHtml(safeTime(payload.timestamp || '')) + metaSuffix + '</div>' +
                    '<div><span class="feed-name">' + escapeHtml(safeStrip(payload.chatname || '')) + '</span><span class="badge-strip">' + badges + '</span></div>' +
                    '<div class="feed-message">' + labelHtml + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    function createFetchError(result, fallbackMessage) {
        const error = new Error((result && result.error) || fallbackMessage);
        if (result && typeof result.status !== 'undefined') {
            error.status = result.status;
        }
        if (Number(error.status) === 429) {
            const retryAfter = String(result.retryAfter || '').trim();
            const seconds = /^\d+$/.test(retryAfter)
                ? Number(retryAfter)
                : Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000);
            error.rateLimited = true;
            error.retryAfterSec = isFinite(seconds) && seconds > 0 ? seconds : null;
        }
        return error;
    }

    async function fetchJson(url) {
        if (window.ninjafy && typeof window.ninjafy.fetchRumbleJson === 'function') {
            const result = await window.ninjafy.fetchRumbleJson(url);
            if (!result || !result.ok) {
                throw createFetchError(result, 'Rumble Electron fetch failed');
            }
            return result.data;
        }

        if (extAvailable() && chrome.runtime && chrome.runtime.id && !preferDirectFetch()) {
            return new Promise(function (resolve, reject) {
                try {
                    chrome.runtime.sendMessage(chrome.runtime.id, { type: 'toBackground', data: { cmd: 'rumbleFetchJson', url: url } }, function (response) {
                        if (chrome.runtime.lastError) {
                            reject(new Error(chrome.runtime.lastError.message || 'Rumble background fetch failed'));
                            return;
                        }
                        if (!response || !response.ok) {
                            reject(createFetchError(response, 'Rumble background fetch failed'));
                            return;
                        }
                        resolve(response.data);
                    });
                } catch (error) {
                    reject(error);
                }
            });
        }

        const response = await fetch(url, {
            method: 'GET',
            cache: 'no-store',
            credentials: 'omit',
            headers: {
                Accept: DIRECT_FETCH_ACCEPT
            }
        });
        if (response.status === 429) {
            throw createFetchError({ status: response.status, retryAfter: response.headers.get('Retry-After') },
                'Rate limited by Rumble (HTTP 429). Backing off.');
        }
        const text = await response.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : {};
        } catch (error) {
            if (text && /^\s*</.test(text)) {
                throw new Error('Rumble returned an HTML page instead of JSON data. Make sure you copied the generated API URL, not the settings page URL.');
            }
            throw new Error('Rumble did not return valid JSON.');
        }
        if (!response.ok) {
            throw new Error((data && (data.error || data.message)) || ('HTTP ' + response.status));
        }
        return data;
    }

    function findSseBoundary(buffer) {
        const crlf = buffer.indexOf('\r\n\r\n');
        const lf = buffer.indexOf('\n\n');
        if (crlf === -1) {
            return lf === -1 ? null : { index: lf, length: 2 };
        }
        if (lf === -1 || crlf < lf) {
            return { index: crlf, length: 4 };
        }
        return { index: lf, length: 2 };
    }

    function parseSseBlock(block) {
        const lines = String(block || '').split(/\r?\n/);
        const dataLines = [];
        lines.forEach(function (line) {
            if (!line || line.charAt(0) === ':') {
                return;
            }
            if (line.indexOf('data:') === 0) {
                dataLines.push(line.slice(5).replace(/^ /, ''));
            }
        });
        if (!dataLines.length) {
            return null;
        }
        try {
            return JSON.parse(dataLines.join('\n'));
        } catch (error) {
            return null;
        }
    }

    function collectSseEventsFromBuffer(buffer, maxEvents) {
        const events = [];
        let boundary;
        while ((boundary = findSseBoundary(buffer)) && events.length < maxEvents) {
            const block = buffer.slice(0, boundary.index);
            const parsed = parseSseBlock(block);
            buffer = buffer.slice(boundary.index + boundary.length);
            if (!parsed) {
                continue;
            }
            // Reconnect snapshots can contain messages received between batches.
            events.push(parsed);
        }
        return { events: events, buffer: buffer };
    }

    async function fetchSseBatchDirect(streamId, includeInit) {
        const streamUrl = buildChatStreamUrl(streamId);
        const events = [];
        let controller = null;
        let timeoutId = null;
        let timedOut = false;
        let response;
        let serverTime = null;
        let reader;
        let buffer = '';
        const decoder = new TextDecoder();
        if (!streamUrl) {
            throw new Error('Invalid Rumble chat stream ID.');
        }
        if (typeof AbortController !== 'undefined') {
            controller = new AbortController();
            timeoutId = setTimeout(function () {
                timedOut = true;
                try { controller.abort(); } catch (error) {}
            }, SSE_BATCH_TIMEOUT_MS);
        }
        try {
            response = await fetch(streamUrl, {
                method: 'GET',
                cache: 'no-store',
                credentials: 'omit',
                signal: controller ? controller.signal : undefined,
                headers: {
                    Accept: 'text/event-stream'
                }
            });
            if (!response.ok) {
                throw new Error('HTTP ' + response.status);
            }
            serverTime = toTimestampMs(response.headers.get('Date'));
            if (!response.body || typeof response.body.getReader !== 'function') {
                const text = await response.text();
                return { events: collectSseEventsFromBuffer(text, SSE_BATCH_MAX_EVENTS).events, serverTime: serverTime };
            }
            reader = response.body.getReader();
            while (events.length < SSE_BATCH_MAX_EVENTS) {
                let result;
                try {
                    result = await reader.read();
                } catch (error) {
                    if (timedOut) {
                        break;
                    }
                    throw error;
                }
                if (!result || result.done) {
                    break;
                }
                buffer += decoder.decode(result.value, { stream: true });
                const collected = collectSseEventsFromBuffer(buffer, SSE_BATCH_MAX_EVENTS - events.length);
                buffer = collected.buffer;
                Array.prototype.push.apply(events, collected.events);
                if (includeInit && events.length) {
                    break;
                }
                if (!includeInit && collected.events.some(function (event) { return event.type !== 'init'; })) {
                    break;
                }
            }
        } catch (error) {
            if (!timedOut) {
                throw error;
            }
        } finally {
            if (timeoutId) {
                clearTimeout(timeoutId);
            }
            if (reader && typeof reader.cancel === 'function') {
                try { await reader.cancel(); } catch (error) {}
            }
        }
        return { events: events, serverTime: serverTime };
    }

    function fetchSseBatch(streamId, includeInit) {
        if (extAvailable() && chrome.runtime && chrome.runtime.id && !preferDirectFetch()) {
            return new Promise(function (resolve, reject) {
                try {
                    chrome.runtime.sendMessage(chrome.runtime.id, {
                        type: 'toBackground',
                        data: {
                            cmd: 'rumbleFetchSseBatch',
                            streamId: streamId,
                            includeInit: !!includeInit,
                            timeoutMs: SSE_BATCH_TIMEOUT_MS,
                            maxEvents: SSE_BATCH_MAX_EVENTS
                        }
                    }, function (response) {
                        if (chrome.runtime.lastError) {
                            reject(new Error(chrome.runtime.lastError.message || 'Rumble SSE background fetch failed'));
                            return;
                        }
                        if (!response || !response.ok) {
                            reject(new Error((response && response.error) || 'Rumble SSE background fetch failed'));
                            return;
                        }
                        resolve({ events: Array.isArray(response.events) ? response.events : [], serverTime: toTimestampMs(response.serverTime) });
                    });
                } catch (error) {
                    reject(error);
                }
            });
        }
        return fetchSseBatchDirect(streamId, includeInit);
    }

    function validateSnapshot(data) {
        if (!data || typeof data !== 'object') {
            throw new Error('The API response was empty.');
        }
        if (!('followers' in data) && !('subscribers' in data) && !('livestreams' in data) && !('gifted_subs' in data)) {
            throw new Error('That response does not look like a Rumble Live Stream API payload.');
        }
    }

    function selectLivestream(data) {
        const streams = Array.isArray(data && data.livestreams) ? data.livestreams : [];
        const desiredId = normalizeStreamId(state.cfg.streamId);
        let selected = null;

        if (!streams.length) {
            if (desiredId) {
                throw new Error('Configured stream ID "' + desiredId + '" was not found in the API response.');
            }
            return { stream: null, livestreams: [] };
        }

        if (desiredId) {
            selected = streams.find(function (item) {
                return String(item && item.id ? item.id : '').toLowerCase() === desiredId.toLowerCase();
            }) || null;
            if (!selected) {
                state.warnedStreamFallbackFor = '';
                throw new Error('Configured stream ID "' + desiredId + '" was not found in the API response.');
            } else {
                state.warnedStreamFallbackFor = '';
            }
            return { stream: selected, livestreams: streams };
        }

        selected = streams.find(function (item) {
            return !!(item && item.is_live);
        }) || streams[0] || null;
        return { stream: selected, livestreams: streams };
    }

    function updateHeaderChips(snapshot, stream) {
        let sourceLabel = normalizeChannelLabel(state.cfg.channel);
        const sourceType = normalizeText(snapshot && snapshot.type);
        const followerCounts = getFollowerCounts(snapshot);
        const followers = getEffectiveFollowerCount(followerCounts);
        const subscribers = snapshot && snapshot.subscribers ? coerceInteger(snapshot.subscribers.num_subscribers) : null;
        const viewers = stream ? coerceInteger(stream.watching_now) : null;
        const streamLabel = stream && stream.title ? String(stream.title) : (stream ? 'Selected stream' : 'No active stream');
        const followerLabelSuffix = state.cfg.followerCountMode === 'total'
            ? (followerCounts.total != null ? ' total' : ' (total unavailable)')
            : '';

        if (!sourceLabel) {
            if (sourceType === 'user') {
                sourceLabel = snapshot && snapshot.user_id ? 'User ' + snapshot.user_id : 'Rumble user';
            } else if (sourceType === 'channel') {
                sourceLabel = snapshot && snapshot.channel_id ? 'Channel ' + snapshot.channel_id : 'Rumble channel';
            } else {
                sourceLabel = 'Rumble API';
            }
        }

        state.lastSelectedLabel = sourceLabel;
        document.title = 'Social Stream Ninja - Rumble API Source' + (sourceLabel ? ' (' + sourceLabel + ')' : '');

        setChip(els.sourceChip, 'Source: ' + sourceLabel + (sourceType ? ' [' + sourceType + ']' : ''), sourceType ? 'good' : '');
        setChip(els.streamChip, 'Stream: ' + streamLabel, stream && stream.is_live ? 'good' : (stream ? 'warn' : 'bad'));
        setChip(els.viewerChip, 'Viewers: ' + formatInteger(viewers), viewers != null ? 'good' : '');
        setChip(els.followerChip, 'Followers: ' + formatInteger(followers) + followerLabelSuffix, followers != null ? 'good' : '');
        setChip(els.subscriberChip, 'Subscribers: ' + formatInteger(subscribers), subscribers != null ? 'good' : '');
        updatePopupControls(stream);
    }

    function updatePopupControls(stream) {
        const popupUrl = buildPopupChatUrl(stream && stream.id);
        if (els.popupUrl) {
            els.popupUrl.value = popupUrl;
        }
        if (els.openPopup) {
            els.openPopup.disabled = !popupUrl;
        }
        if (els.copyPopup) {
            els.copyPopup.disabled = !popupUrl;
        }
    }

    function maybeEmitCounterEvent(eventName, count, trackerName) {
        const isViewerCount = eventName === 'viewer_update';
        if (isViewerCount && (!state.isExtensionOn || !(state.settings.showviewercount || state.settings.hypemode))) {
            state[trackerName] = null;
            return;
        }
        // Desktop counts need a source ID so startup and later updates share one entry.
        if (isViewerCount && window.ninjafy && typeof window.__SSAPP_TAB_ID__ === 'undefined') return;
        if (!isFinite(count)) {
            return;
        }
        // Keep a steady count visible in docks, which expire updates after 130 seconds.
        if (state[trackerName] === count && (!isViewerCount || Date.now() - state.lastViewerCountAt < 60000)) {
            return;
        }
        state[trackerName] = count;
        if (isViewerCount) state.lastViewerCountAt = Date.now();
        pushMessage({
            type: 'rumble',
            event: eventName,
            meta: count,
            sourceName: SOURCE_NAME,
            sourceImg: SOURCE_IMG
        });
    }

    function maybeEmitStreamState(stream) {
        const nextId = stream && stream.id ? String(stream.id) : '';
        const isLive = !!(stream && stream.is_live);
        const meta = buildSafeStreamMeta(stream || {});

        if (state.lastStreamLive === null) {
            state.lastStreamId = nextId;
            state.lastStreamLive = isLive;
            return;
        }

        if (isLive && (!state.lastStreamLive || state.lastStreamId !== nextId)) {
            pushMessage({
                type: 'rumble',
                event: 'stream_online',
                meta: meta,
                sourceName: SOURCE_NAME,
                sourceImg: SOURCE_IMG
            });
        } else if (!isLive && state.lastStreamLive) {
            pushMessage({
                type: 'rumble',
                event: 'stream_offline',
                meta: {
                    id: state.lastStreamId || '',
                    title: meta.title || ''
                },
                sourceName: SOURCE_NAME,
                sourceImg: SOURCE_IMG
            });
            maybeEmitCounterEvent('viewer_update', 0, 'lastViewerCount');
        }

        state.lastStreamId = nextId;
        state.lastStreamLive = isLive;
    }

    function shouldUseSseForStream(stream) {
        const streamId = stream && stream.id;
        return !!(state.cfg.useSse && getApiChatId(streamId) && state.sseFailedStreamId !== streamId);
    }

    function stopSseLoop() {
        state.sseToken += 1;
        state.sseActive = false;
        state.sseStreamId = '';
        state.sseUsers = {};
        state.sseEmotes = {};
        state.sseEmoteCatalogStreamId = '';
        state.sseEmoteCatalogPromise = null;
        state.sseEmoteCatalogFailedStreamId = '';
        state.sseEmoteCatalogRetryAfter = 0;
        state.sseLoggedConnected = false;
        state.sseStartedAt = null;
        if (state.sseTimer) {
            clearTimeout(state.sseTimer);
            state.sseTimer = null;
        }
    }

    function scheduleSseLoop(token, streamId, includeInit, delayMs) {
        if (state.sseTimer) {
            clearTimeout(state.sseTimer);
            state.sseTimer = null;
        }
        state.sseTimer = setTimeout(function () {
            runSseLoop(token, streamId, includeInit);
        }, Math.max(0, delayMs || 0));
    }

    function runSseLoop(token, streamId, includeInit) {
        if (!state.active || !state.sseActive || token !== state.sseToken || state.sseStreamId !== streamId) {
            return;
        }
        const requestedAt = Math.floor(Date.now() / 1000) * 1000;
        fetchSseBatch(getApiChatId(streamId), includeInit).then(function (batch) {
            if (!state.active || !state.sseActive || token !== state.sseToken || state.sseStreamId !== streamId) {
                return;
            }
            if (state.sseStartedAt === null) {
                // Use Rumble's clock so a fast local clock cannot discard new snapshot messages.
                state.sseStartedAt = batch.serverTime || requestedAt;
            }
            return ensureRumbleEmoteCatalog(streamId).then(function () {
                return batch.events;
            });
        }).then(function (events) {
            if (!state.active || !state.sseActive || token !== state.sseToken || state.sseStreamId !== streamId) {
                return;
            }
            if (!state.sseLoggedConnected) {
                state.sseLoggedConnected = true;
                log('Connected to Rumble SSE chat for avatars.', 'success');
            }
            (Array.isArray(events) ? events : []).forEach(function (eventPayload) {
                processSseEvent(eventPayload, streamId, includeInit);
            });
            scheduleSseLoop(token, streamId, false, 250);
        }).catch(function (error) {
            const message = (error && error.message) || String(error || 'Unknown error');
            if (token !== state.sseToken) {
                return;
            }
            state.sseFailedStreamId = streamId;
            state.sseActive = false;
            log('Rumble SSE chat failed; falling back to documented API chat polling. ' + message, 'warn');
        });
    }

    function syncSseForStream(stream) {
        const streamId = stream && stream.id;
        if (!streamId || !shouldUseSseForStream(stream)) {
            if (state.sseActive) {
                stopSseLoop();
            }
            return;
        }
        if (state.sseActive && state.sseStreamId === streamId) {
            return;
        }
        stopSseLoop();
        state.sseToken += 1;
        state.sseActive = true;
        state.sseStreamId = streamId;
        state.sseUsers = {};
        state.sseLoggedConnected = false;
        log('Connecting to Rumble SSE chat stream.', 'info');
        ensureRumbleEmoteCatalog(streamId);
        scheduleSseLoop(state.sseToken, streamId, true, 0);
    }

    function processCollection(items, options) {
        let forwarded = 0;
        let seeded = 0;
        items.forEach(function (entry) {
            let payload;
            if (!entry || !rememberEventId(entry.key)) {
                return;
            }
            payload = entry.build();
            if (!payload) {
                return;
            }
            if (options.seedOnly) {
                appendFeedEntry(payload, { seeded: true });
                seeded += 1;
                return;
            }
            pushMessage(payload);
            appendFeedEntry(payload);
            forwarded += 1;
        });
        return { forwarded: forwarded, seeded: seeded };
    }

    function processSnapshot(snapshot, initialLoad) {
        const streamSelection = selectLivestream(snapshot);
        const stream = streamSelection.stream;
        const useSseChat = shouldUseSseForStream(stream);
        if (stream && stream.id && !useSseChat) {
            ensureRumbleEmoteCatalog(stream.id);
        }
        const followerCounts = getFollowerCounts(snapshot);
        const sourceFollowers = getEffectiveFollowerCount(followerCounts);
        const sourceSubscribers = snapshot && snapshot.subscribers ? coerceInteger(snapshot.subscribers.num_subscribers) : null;
        const viewers = stream ? coerceInteger(stream.watching_now) : null;
        const recentMessages = !useSseChat && stream && stream.chat ? combineLatestAndRecent(stream.chat.latest_message, stream.chat.recent_messages, function (item) {
            return buildChatKey(stream && stream.id ? stream.id : '', item);
        }, true) : [];
        const recentRants = stream && stream.chat ? combineLatestAndRecent(stream.chat.latest_rant, stream.chat.recent_rants, function (item) {
            return buildRantKey(stream && stream.id ? stream.id : '', item);
        }) : [];
        const recentFollowers = snapshot && snapshot.followers ? combineLatestAndRecent(snapshot.followers.latest_follower, snapshot.followers.recent_followers, buildFollowerKey) : [];
        const recentSubscribers = snapshot && snapshot.subscribers ? combineLatestAndRecent(snapshot.subscribers.latest_subscriber, snapshot.subscribers.recent_subscribers, buildSubscriberKey) : [];
        const recentGiftedSubs = snapshot && snapshot.gifted_subs ? combineLatestAndRecent(snapshot.gifted_subs.latest_gifted_sub, snapshot.gifted_subs.recent_gifted_subs, buildGiftKey) : [];
        const entries = [];
        let results;

        const liveStats = {
            type: 'rumble',
            viewers: viewers != null ? viewers : 0,
            followers: sourceFollowers,
            subscribers: sourceSubscribers,
            likes: stream ? coerceInteger(stream.likes) : 0,
            title: stream && stream.title ? String(stream.title) : '',
            isLive: !!(stream && stream.is_live)
        };
        pushLiveStats(liveStats);

        updateHeaderChips(snapshot, stream);
        maybeEmitStreamState(stream);
        syncSseForStream(stream);
        if (sourceFollowers != null) {
            maybeEmitCounterEvent('follower_update', sourceFollowers, 'lastFollowerCount');
        }
        if (sourceSubscribers != null) {
            maybeEmitCounterEvent('subscriber_update', sourceSubscribers, 'lastSubscriberCount');
        }
        if (viewers != null) {
            maybeEmitCounterEvent('viewer_update', viewers, 'lastViewerCount');
        } else if (state.lastViewerCount !== null && state.lastViewerCount !== 0) {
            maybeEmitCounterEvent('viewer_update', 0, 'lastViewerCount');
        }

        if (initialLoad && Array.isArray(snapshot && snapshot.livestreams) && snapshot.livestreams.length === 0) {
            log('No active livestream found. The API only shows chat data while you are live.', 'warn');
        }
        if (!Array.isArray(snapshot && snapshot.livestreams) && !state.warnedMissingLivestreams) {
            state.warnedMissingLivestreams = true;
            log('No active livestream found. The API only shows chat data while you are live.', 'warn');
        }

        sortByDate(recentFollowers, 'followed_on').forEach(function (item) {
            entries.push({
                key: buildFollowerKey(item),
                build: function () {
                    return buildFollowerPayload(item, snapshot);
                }
            });
        });
        sortByDate(recentSubscribers, 'subscribed_on').forEach(function (item) {
            entries.push({
                key: buildSubscriberKey(item),
                build: function () {
                    return buildSubscriberPayload(item, snapshot);
                }
            });
        });
        recentGiftedSubs.forEach(function (item) {
            entries.push({
                key: buildGiftKey(item),
                build: function () {
                    return buildGiftPayload(item, snapshot);
                }
            });
        });
        // The API has no chat IDs and timestamps can share a second. Keep each row
        // in a snapshot, while recognizing the same occurrences on later polls.
        const chatOccurrences = Object.create(null);
        sortByDate(recentMessages, 'created_on').forEach(function (item) {
            const key = buildChatKey(stream && stream.id ? stream.id : '', item);
            chatOccurrences[key] = (chatOccurrences[key] || 0) + 1;
            entries.push({
                key: key + '::' + chatOccurrences[key],
                build: function () {
                    return buildChatPayload(item, stream, snapshot);
                }
            });
        });
        sortByDate(recentRants, 'created_on').forEach(function (item) {
            entries.push({
                key: buildRantKey(stream && stream.id ? stream.id : '', item),
                build: function () {
                    return buildRantPayload(item, stream, snapshot);
                }
            });
        });

        results = processCollection(entries, {
            seedOnly: !!(initialLoad && !state.cfg.replayHistory)
        });

        if (initialLoad) {
            if (results.seeded) {
                log('Seeded ' + results.seeded + ' recent Rumble item' + (results.seeded === 1 ? '' : 's') + ' without relaying them.', 'info');
            } else {
                log('Initial Rumble snapshot loaded.', 'success');
            }
        } else if (results.forwarded) {
            log('Forwarded ' + results.forwarded + ' new Rumble item' + (results.forwarded === 1 ? '' : 's') + '.', 'info');
        }
    }

    function isCurrentPoll(generation) {
        return state.active && generation === state.pollGeneration;
    }

    async function pollOnce(initialLoad) {
        const generation = state.pollGeneration;
        let data;
        if (!state.active || state.loading) {
            return false;
        }
        state.loading = true;
        try {
            data = await fetchJson(state.cfg.apiUrl);
            if (!isCurrentPoll(generation)) return false;
            validateSnapshot(data);
            processSnapshot(data, !!initialLoad);
            return true;
        } catch (error) {
            if (!isCurrentPoll(generation)) return false;
            throw error;
        } finally {
            if (generation === state.pollGeneration) state.loading = false;
        }
    }

    function clearTimers() {
        if (state.pollTimer) {
            clearInterval(state.pollTimer);
            clearTimeout(state.pollTimer);
            state.pollTimer = null;
        }
    }

    function startTimers() {
        const generation = state.pollGeneration;
        clearTimers();
        function poll() {
            if (!isCurrentPoll(generation)) return;
            pollOnce(false).then(function (processed) {
                if (!processed || !isCurrentPoll(generation)) return;
                if (state.consecutiveErrors > 0) {
                    state.consecutiveErrors = 0;
                    setSocketState('connected', 'Connected to the Rumble API. Polling every ' + state.cfg.pollMs + 'ms.', {
                        streamId: state.cfg.streamId || ''
                    });
                    log('Poll recovered. Resuming normal interval.', 'success');
                }
            }).catch(function (error) {
                if (!isCurrentPoll(generation)) return;
                state.consecutiveErrors += 1;
                var message = (error && error.message) || String(error || 'Unknown error');
                if (error && error.rateLimited) {
                    var backoff = error.retryAfterSec
                        ? error.retryAfterSec * 1000
                        : Math.min(state.cfg.pollMs * Math.pow(2, state.consecutiveErrors), 60000);
                    setSocketState('error', 'Rate limited. Waiting ' + Math.round(backoff / 1000) + 's before retrying.');
                    log('HTTP 429 rate limit. Backing off ' + Math.round(backoff / 1000) + 's.', 'warn');
                    clearTimers();
                    state.pollTimer = setTimeout(function () {
                        if (!isCurrentPoll(generation)) return;
                        state.pollTimer = setInterval(poll, state.cfg.pollMs);
                        poll();
                    }, backoff);
                    return;
                }
                setSocketState('error', 'Poll failed: ' + message);
                log('Rumble poll failed: ' + message, 'error');
            });
        }
        state.pollTimer = setInterval(poll, state.cfg.pollMs);
    }

    function syncButtons() {
        if (els.connect) {
            els.connect.disabled = !!state.active;
        }
        if (els.disconnect) {
            els.disconnect.disabled = !state.active;
        }
        if (els.refresh) {
            els.refresh.disabled = !state.active;
        }
    }

    function loadConfig() {
        let saved;
        const query = new URLSearchParams(window.location.search);
        const hash = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
        try {
            saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
            if (saved && typeof saved === 'object') {
                Object.assign(state.cfg, saved);
            }
        } catch (error) {}

        if (query.get('apiUrl') || query.get('api') || query.get('url') || hash.get('apiUrl') || hash.get('api')) {
            state.cfg.apiUrl = normalizeApiUrl(query.get('apiUrl') || query.get('api') || query.get('url') || hash.get('apiUrl') || hash.get('api') || hash.get('url'));
        }
        if (query.get('channel') || hash.get('channel')) {
            state.cfg.channel = normalizeChannelLabel(query.get('channel') || hash.get('channel'));
        }
        if (query.get('streamId') || query.get('stream') || hash.get('streamId') || hash.get('stream')) {
            state.cfg.streamId = normalizeStreamId(query.get('streamId') || query.get('stream') || hash.get('streamId') || hash.get('stream'));
        }
        if (query.get('poll') || query.get('interval') || hash.get('poll') || hash.get('interval')) {
            state.cfg.pollMs = clampPollMs(query.get('poll') || query.get('interval') || hash.get('poll') || hash.get('interval'));
        }
        if (query.get('followerMode') || query.get('followers') || hash.get('followerMode') || hash.get('followers')) {
            state.cfg.followerCountMode = normalizeFollowerCountMode(query.get('followerMode') || query.get('followers') || hash.get('followerMode') || hash.get('followers'));
        }
        if (query.get('replay') != null || hash.get('replay') != null) {
            const replayValue = query.get('replay') != null ? query.get('replay') : hash.get('replay');
            state.cfg.replayHistory = replayValue !== '0' && replayValue !== 'false';
        }
        if (query.get('sse') != null || hash.get('sse') != null) {
            const sseValue = query.get('sse') != null ? query.get('sse') : hash.get('sse');
            state.cfg.useSse = sseValue !== '0' && sseValue !== 'false';
        }
        state.cfg.followerCountMode = normalizeFollowerCountMode(state.cfg.followerCountMode);
        state.cfg.hideMetrics = !!state.cfg.hideMetrics;
    }

    async function loadSourceWindowConfig() {
        let result;
        if (!window.ninjafy || typeof window.ninjafy.getSourceWindowConfig !== 'function') {
            return;
        }
        try {
            result = await window.ninjafy.getSourceWindowConfig();
        } catch (error) {
            log('Unable to read SSApp source config: ' + ((error && error.message) || error), 'warn');
            return;
        }
        if (!result || !result.ok) {
            return;
        }
        if (result.rumbleApiUrl) {
            state.cfg.apiUrl = normalizeApiUrl(result.rumbleApiUrl);
        }
        if (result.rumbleFollowerCountMode) {
            state.cfg.followerCountMode = normalizeFollowerCountMode(result.rumbleFollowerCountMode);
        }
    }

    function saveConfig() {
        try {
            localStorage.setItem(CONFIG_KEY, JSON.stringify(state.cfg));
        } catch (error) {}
    }

    function saveTrackerUrl() {
        // SSApp reopens each tracker with its own URL, independently of this page's saved settings.
        if (window.ninjafy && typeof window.ninjafy.saveRumbleApiUrl === 'function') {
            window.ninjafy.saveRumbleApiUrl(state.cfg.apiUrl);
        }
    }

    function syncConfigFromUi() {
        state.cfg.apiUrl = normalizeApiUrl(els.apiUrl ? els.apiUrl.value : state.cfg.apiUrl);
        state.cfg.channel = normalizeChannelLabel(els.channelLabel ? els.channelLabel.value : state.cfg.channel);
        state.cfg.streamId = normalizeStreamId(els.streamId ? els.streamId.value : state.cfg.streamId);
        state.cfg.pollMs = clampPollMs(els.pollMs ? els.pollMs.value : state.cfg.pollMs);
        state.cfg.followerCountMode = normalizeFollowerCountMode(state.cfg.followerCountMode);
        state.cfg.replayHistory = !!(els.replayHistory && els.replayHistory.checked);
        state.cfg.hideMetrics = !!(els.hideMetrics && els.hideMetrics.checked);
        applyMetricsVisibility();
        saveConfig();
    }

    function applyConfigToUi() {
        if (els.apiUrl) {
            els.apiUrl.value = state.cfg.apiUrl || '';
        }
        if (els.channelLabel) {
            els.channelLabel.value = state.cfg.channel || '';
        }
        if (els.streamId) {
            els.streamId.value = state.cfg.streamId || '';
        }
        if (els.pollMs) {
            els.pollMs.value = String(state.cfg.pollMs || DEFAULT_CONFIG.pollMs);
        }
        if (els.replayHistory) {
            els.replayHistory.checked = !!state.cfg.replayHistory;
        }
        if (els.hideMetrics) {
            els.hideMetrics.checked = !!state.cfg.hideMetrics;
        }
        applyMetricsVisibility();
    }

    function applyMetricsVisibility() {
        if (typeof document !== 'undefined' && document.body) {
            document.body.classList.toggle('hide-metrics', !!state.cfg.hideMetrics);
        }
    }

    async function connect(manual) {
        syncConfigFromUi();
        if (!state.cfg.apiUrl) {
            throw new Error('A Rumble Live Stream API URL is required. Open the API Dashboard to generate one.');
        }
        if (/\/account\/livestream-api/i.test(state.cfg.apiUrl)) {
            throw new Error('It looks like you pasted the settings page URL. Copy the generated API URL from that page instead.');
        }
        const generation = ++state.pollGeneration;
        clearTimers();
        state.loading = false;
        state.consecutiveErrors = 0;
        state.active = true;
        state.seenIds.clear();
        state.seenOrder = [];
        state.lastStreamId = '';
        state.lastStreamLive = null;
        state.lastViewerCount = null;
        state.lastFollowerCount = null;
        state.lastSubscriberCount = null;
        state.warnedStreamFallbackFor = '';
        state.sseFailedStreamId = '';
        stopSseLoop();
        websocketProxy.readyState = READY_STATE.CONNECTING;
        syncButtons();
        setSocketState('connecting', 'Connecting to the Rumble Live Stream API...');
        log('Connecting to the Rumble Live Stream API.', 'info');
        try {
            await pollOnce(true);
            if (!isCurrentPoll(generation)) return;
            if (manual) saveTrackerUrl();
            startTimers();
            websocketProxy.readyState = READY_STATE.OPEN;
            setSocketState('connected', 'Connected to the Rumble API. Polling every ' + state.cfg.pollMs + 'ms.', {
                streamId: state.cfg.streamId || ''
            });
        } catch (error) {
            if (!isCurrentPoll(generation)) return;
            state.active = false;
            websocketProxy.readyState = READY_STATE.CLOSED;
            syncButtons();
            throw error;
        }
    }

    function disconnect(manual) {
        state.pollGeneration += 1;
        if (state.active) relay({ cmd: 'rumbleViewerDisconnected' });
        state.loading = false;
        clearTimers();
        stopSseLoop();
        state.active = false;
        websocketProxy.readyState = READY_STATE.CLOSED;
        setSocketState('disconnected', manual ? 'Disconnected from the Rumble API.' : 'Rumble polling stopped.');
        syncButtons();
    }

    async function refreshNow() {
        if (!state.active) {
            throw new Error('Connect before refreshing.');
        }
        await pollOnce(false);
    }

    function applySourceSettings(request) {
        if (!request || typeof request !== 'object') return;
        const wasEnabled = state.isExtensionOn && (state.settings.showviewercount || state.settings.hypemode);
        if ('settings' in request) state.settings = request.settings || {};
        if ('state' in request) state.isExtensionOn = !!request.state;
        if (!wasEnabled && state.isExtensionOn && (state.settings.showviewercount || state.settings.hypemode)) {
            state.lastViewerCount = null;
        }
    }

    function bridge() {
        const appBridge = window.ninjafy;
        const useAppBridge = appBridge && typeof appBridge.sendMessage === 'function' &&
            typeof appBridge.exposeDoSomethingInWebApp === 'function';
        if (useAppBridge || extAvailable()) {
            try {
                const onMessage = function (request, sender, sendResponse) {
                    try {
                        if (request === 'getSource') {
                            // Rumble websocket mode is read-only, so keep it out of relay targets.
                            sendResponse(false);
                            return;
                        }
                        if (request === 'focusChat') {
                            sendResponse(false);
                            return;
                        }
                        if (request && typeof request === 'object') {
                            if ('settings' in request || 'state' in request) {
                                applySourceSettings(request);
                                sendResponse(true);
                                return;
                            }
                            if (request.type === 'SEND_MESSAGE') {
                                log('Rumble API mode is read-only. Chat send is not supported by the documented API.', 'warn');
                                sendResponse(false);
                                return;
                            }
                        }
                    } catch (error) {
                        log('Extension bridge error: ' + ((error && error.message) || error), 'error');
                    }
                    sendResponse(false);
                };
                if (useAppBridge) appBridge.exposeDoSomethingInWebApp(onMessage);
                else chrome.runtime.onMessage.addListener(onMessage);
            } catch (error) {
                log('Failed wiring extension bridge: ' + ((error && error.message) || error), 'warn');
            }

            try {
                const onSettings = function (response) {
                    if (!useAppBridge && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.lastError) {
                        return;
                    }
                    applySourceSettings(response);
                };
                if (useAppBridge) appBridge.sendMessage(null, { getSettings: true }, onSettings, window.__SSAPP_TAB_ID__);
                else chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, onSettings);
            } catch (error) {}
        }

        window.addEventListener('message', function (event) {
            let request = event && event.data;
            if (!request || typeof request !== 'object') {
                return;
            }
            if (request.__ssappSendToTab) {
                request = request.__ssappSendToTab;
            }
            if (request.type === 'SEND_MESSAGE') {
                log('Rumble API mode is read-only. Chat send is not supported by the documented API.', 'warn');
            }
        });
    }

    function bindUi() {
        if (els.saveConfig) {
            els.saveConfig.addEventListener('click', function () {
                syncConfigFromUi();
                saveTrackerUrl();
                applyConfigToUi();
                log('Configuration saved.', 'success');
            });
        }
        if (els.connect) {
            els.connect.addEventListener('click', function () {
                connect(true).catch(function (error) {
                    const message = (error && error.message) || String(error || 'Unknown error');
                    setSocketState('error', 'Connect failed: ' + message);
                    log('Connect failed: ' + message, 'error');
                    syncButtons();
                });
            });
        }
        if (els.disconnect) {
            els.disconnect.addEventListener('click', function () {
                disconnect(true);
            });
        }
        if (els.hideMetrics) {
            els.hideMetrics.addEventListener('change', function () {
                state.cfg.hideMetrics = !!els.hideMetrics.checked;
                applyMetricsVisibility();
                saveConfig();
            });
        }
        if (els.refresh) {
            els.refresh.addEventListener('click', function () {
                refreshNow().catch(function (error) {
                    const message = (error && error.message) || String(error || 'Unknown error');
                    setSocketState('error', 'Refresh failed: ' + message);
                    log('Refresh failed: ' + message, 'error');
                });
            });
        }
        if (els.openDocs) {
            els.openDocs.addEventListener('click', function () {
                window.open('https://rumble.support/en/help/how-to-use-rumble-s-live-stream-api', '_blank', 'noopener');
            });
        }
        if (els.openDashboard) {
            els.openDashboard.addEventListener('click', function () {
                window.open('https://rumble.com/account/livestream-api', '_blank', 'noopener');
            });
        }
        if (els.openPopup) {
            els.openPopup.addEventListener('click', function () {
                const popupUrl = els.popupUrl ? normalizeText(els.popupUrl.value) : '';
                if (!popupUrl) {
                    log('No popup URL has been resolved yet. Connect first so the API can select a stream.', 'warn');
                    return;
                }
                window.open(popupUrl, '_blank', 'noopener');
            });
        }
        if (els.copyPopup) {
            els.copyPopup.addEventListener('click', function () {
                const popupUrl = els.popupUrl ? normalizeText(els.popupUrl.value) : '';
                if (!popupUrl) {
                    log('No popup URL has been resolved yet. Connect first so the API can select a stream.', 'warn');
                    return;
                }
                if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    navigator.clipboard.writeText(popupUrl).then(function () {
                        log('Copied the resolved Rumble popup chat URL.', 'success');
                    }).catch(function () {
                        if (els.popupUrl && typeof els.popupUrl.select === 'function') {
                            els.popupUrl.focus();
                            els.popupUrl.select();
                        }
                        log('Clipboard access failed. The popup URL has been selected for manual copy.', 'warn');
                    });
                    return;
                }
                if (els.popupUrl && typeof els.popupUrl.select === 'function') {
                    els.popupUrl.focus();
                    els.popupUrl.select();
                }
                log('Clipboard access is unavailable here. The popup URL has been selected for manual copy.', 'warn');
            });
        }
    }

    function initEls() {
        els.apiUrl = document.getElementById('api-url');
        els.channelLabel = document.getElementById('channel-label');
        els.streamId = document.getElementById('stream-id');
        els.pollMs = document.getElementById('poll-ms');
        els.replayHistory = document.getElementById('replay-history');
        els.saveConfig = document.getElementById('save-config');
        els.connect = document.getElementById('connect');
        els.disconnect = document.getElementById('disconnect');
        els.refresh = document.getElementById('refresh');
        els.openDocs = document.getElementById('open-docs');
        els.openDashboard = document.getElementById('open-dashboard');
        els.popupUrl = document.getElementById('popup-url');
        els.openPopup = document.getElementById('open-popup');
        els.copyPopup = document.getElementById('copy-popup');
        els.socketChip = document.getElementById('socket-chip');
        els.sourceChip = document.getElementById('source-chip');
        els.streamChip = document.getElementById('stream-chip');
        els.viewerChip = document.getElementById('viewer-chip');
        els.followerChip = document.getElementById('follower-chip');
        els.subscriberChip = document.getElementById('subscriber-chip');
        els.hideMetrics = document.getElementById('hide-metrics');
        els.advancedSection = document.getElementById('advanced-section');
        els.feed = document.getElementById('feed');
        els.feedEmpty = document.getElementById('feed-empty');
        els.log = document.getElementById('log');
        els.logEmpty = document.getElementById('log-empty');
    }

    async function bootstrap() {
        enableBackgroundKeepAlive();
        initEls();
        bridge();
        loadConfig();
        await loadSourceWindowConfig();
        applyConfigToUi();
        bindUi();
        syncButtons();
        updatePopupControls(null);
        setSocketState('disconnected', 'Rumble API source is idle.');
        if (els.advancedSection) {
            try {
                if (localStorage.getItem('rumbleAdvancedOpen') === '1') {
                    els.advancedSection.open = true;
                }
            } catch (e) {}
            els.advancedSection.addEventListener('toggle', function () {
                try { localStorage.setItem('rumbleAdvancedOpen', els.advancedSection.open ? '1' : '0'); } catch (e) {}
            });
        }
        if (state.cfg.apiUrl) {
            connect().catch(function (error) {
                const message = (error && error.message) || String(error || 'Unknown error');
                setSocketState('error', 'Auto-connect failed: ' + message);
                log('Auto-connect failed: ' + message, 'error');
                syncButtons();
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
    } else {
        bootstrap();
    }
})();
