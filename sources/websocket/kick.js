const KICK_CORE_EXTENSION_PATH = 'providers/kick/core.js';
const KICK_CORE_RELATIVE_PATH = '../../providers/kick/core.js';

let normalizeChannel;
let normalizeImage;
let formatBadgesForDisplay;
let getProfileCacheEntry;
let storeProfileCacheEntry;
let mergeBadges;
let mergeProfileDetails;
let mapBadges;
let getKickRoleBadge = () => null;
let eventNameForType;

// Fallback implementations when providers/kick/core.js fails to load.
// These mirror the core.js exports to ensure kick.js works standalone.
function applyKickCoreFallbacks() {
    if (typeof normalizeChannel !== 'function') {
        normalizeChannel = (value) => {
            if (!value) return '';
            return String(value).trim().replace(/^@+/, '').toLowerCase();
        };
    }
    if (typeof normalizeImage !== 'function') {
        normalizeImage = (value) => {
            if (!value) return '';
            const url = String(value);
            if (/^https?:\/\//i.test(url)) return url;
            if (url.startsWith('//')) return `https:${url}`;
            return `https://kick.com${url.startsWith('/') ? '' : '/'}${url}`;
        };
    }
    if (typeof formatBadgesForDisplay !== 'function') {
        formatBadgesForDisplay = (badges) => mapBadges(badges).map((badge) => {
            if (typeof badge !== 'string') return badge;
            const value = badge.trim();
            if (!value) return null;
            if (/^https?:\/\//i.test(value) || value.startsWith('/')) {
                return { type: 'img', src: normalizeImage(value) };
            }
            return { type: 'text', text: value };
        }).filter(Boolean);
    }
    if (typeof getProfileCacheEntry !== 'function') {
        getProfileCacheEntry = () => null;
    }
    if (typeof storeProfileCacheEntry !== 'function') {
        storeProfileCacheEntry = () => {};
    }
    if (typeof mergeBadges !== 'function') {
        mergeBadges = (primary, secondary) => {
            const a = Array.isArray(primary) ? primary : [];
            const b = Array.isArray(secondary) ? secondary : [];
            return a.concat(b);
        };
    }
    if (typeof mergeProfileDetails !== 'function') {
        mergeProfileDetails = (base, extra) => ({
            ...(base && typeof base === 'object' ? base : {}),
            ...(extra && typeof extra === 'object' ? extra : {})
        });
    }
    if (typeof mapBadges !== 'function') {
        mapBadges = (badges) => {
            if (!Array.isArray(badges) || !badges.length) return [];
            return [...badges].sort((a, b) => (a?.sort_order ?? Infinity) - (b?.sort_order ?? Infinity)).map((badge) => {
                if (!badge) return null;
                if (typeof badge === 'string') return getKickRoleBadge(badge) || badge;
                if (badge.selected === false || badge.active === false) return null;
                // Accept both Kick assets and our already-normalized chatbadges shape.
                // Do not let an empty/malformed candidate hide another usable image URL.
                const images = [badge.src, badge.image_url, badge.image, badge.icon, badge.source, badge.url, badge.asset];
                for (const image of images) {
                    const candidates = image && typeof image === 'object'
                        ? [image.url, image.src, image.light, image.dark]
                        : [image];
                    for (const src of candidates) {
                        if (typeof src === 'string' && src.trim()) {
                            return normalizeImage(src.trim());
                        }
                    }
                }
                if (badge.svg) return { type: 'svg', html: badge.svg };
                if (badge.type === 'svg' && badge.html) return { type: 'svg', html: badge.html };
                const roleBadge = getKickRoleBadge(badge);
                if (roleBadge) return roleBadge;
                if (badge.text) return { type: 'text', text: badge.text };
                if (badge.label || badge.name) return badge.label || badge.name;
                return null;
            }).filter(Boolean);
        };
    }
    if (typeof eventNameForType !== 'function') {
        eventNameForType = (type) => {
            if (!type) return 'message';
            const lower = String(type).toLowerCase();
            if (lower === 'chat' || lower === 'message' || lower === 'chatroom_message') {
                return 'message';
            }
            if (lower.includes('gift')) {
                return 'subscription_gift';
            }
            if (lower.includes('tip') || lower.includes('donation')) {
                return 'donation';
            }
            if (lower.includes('sub')) {
                return 'new_subscriber';
            }
            if (lower.includes('ban') || lower.includes('moderation')) {
                return 'moderation';
            }
            return lower;
        };
    }
}

async function importWithFallback(extensionPath, relativePath) {
    if (
        typeof chrome !== 'undefined' &&
        chrome?.runtime &&
        typeof chrome.runtime.getURL === 'function'
    ) {
        try {
            const specifier = chrome.runtime.getURL(extensionPath);
            // Only try import if the URL has a valid scheme (http, https, file, chrome-extension)
            if (specifier && /^(https?|file|chrome-extension):/.test(specifier)) {
                return await import(specifier);
            }
        } catch (error) {
            console.warn(`Failed to import ${extensionPath} via chrome.runtime.getURL`, error);
        }
    }
    return import(relativePath);
}

const kickCoreReady = (async () => {
    // Load role artwork independently so the standalone core fallback also has icons.
    try {
        ({ getKickRoleBadge } = await importWithFallback('shared/kickBadges.js', '../../shared/kickBadges.js'));
    } catch (error) {
        console.warn('Kick role artwork unavailable; using supplied assets or text.', error);
    }
    const kickModule = await importWithFallback(KICK_CORE_EXTENSION_PATH, KICK_CORE_RELATIVE_PATH);
    ({
        normalizeChannel,
        normalizeImage,
        formatBadgesForDisplay,
        getProfileCacheEntry,
        storeProfileCacheEntry,
        mergeBadges,
        mergeProfileDetails,
        mapBadges,
        eventNameForType
    } = kickModule);
})();

kickCoreReady.catch((error) => {
    console.error('Failed to load Kick shared core module', error);
    applyKickCoreFallbacks();
});

try {
    console.log('[KickWs] kick.js loaded.');
} catch (_) {}

const STORAGE_KEY = 'kickApiConfig';
const TOKEN_KEY = 'kickApiTokens';
const CODE_VERIFIER_KEY = 'kickPkceVerifier';
const STATE_KEY = 'kickOAuthState';
const KICK_SCOUT_TOKEN_STORAGE_KEY = 'kickScoutBridgeToken';
const KICK_ADVANCED_CONTROLS_STORAGE_KEY = 'kickAdvancedControls';
const KICK_WEBHOOK_ALERTS_KEY = 'kickReceiveWebhookAlerts';

const DEFAULT_CONFIG = {
    clientId: '01KDYJ7WYZB2NMHZBE4ZZX61XR',
    bridgeUrl: 'https://kick-bridge.socialstream.ninja/events'
};

const KICK_OAUTH_SCOPES = [
    'user:read',
    'channel:read',
    'channel:write',
    'channel:rewards:read',
    'chat:write',
    'events:subscribe',
    'moderation:ban',
    'moderation:chat_message:manage',
    'kicks:read'
];

const PUSHER_KEY = '34bf7a0ff419a2a775b9';
const PUSHER_CLUSTER = 'us2';
const PUSHER_CONFIG_TIMEOUT_MS = 5000;
const PUSHER_CONFIG_TTL_MS = 5 * 60 * 1000;
const PUSHER_CONFIG_RETRY_MS = 60000;
const PUSHER_RECONNECT_DELAY_MS = 5000;
const PUSHER_CONNECT_TIMEOUT_MS = 30000;
const PUSHER_PING_INTERVAL_MS = 45000;
const PUSHER_RESUBSCRIBE_INTERVAL_MS = 30 * 60 * 1000;
const PUSHER_WATCHDOG_CHECK_MS = 30000;
const PUSHER_STALE_MIN_MS = 180000;

const SUBSCRIPTION_RETRY_DELAY_MS = 10000;
const CHAT_FEED_LIMIT = 100;
const KICK_REPLY_CACHE_LIMIT = 200;
const KICK_GIFT_DEDUPE_WINDOW_MS = 30000;
const KICK_GIFT_DEDUPE_CACHE_LIMIT = 200;
const ALERT_FEED_LIMIT = 100;
const EVENT_LOG_LIMIT = 100;
const CHAT_SCROLL_THRESHOLD_PX = 48;
const AVATAR_LOOKUP_TIMEOUT_MS = 650;
const SOCKET_CHAT_ACTIVITY_WINDOW_MS = 45000;
const KICK_WINDOW_BOUNDS_STORAGE_KEY = 'kickWindowBounds';
const KICK_WINDOW_BOUNDS_SAVE_DEBOUNCE_MS = 250;
const KICK_SOCKET_HEALTH_CHECK_MS = 60000;

const state = {
    clientId: '',
    redirectUri: '',
    channelSlug: '',
    channelSlugSource: '',
    channelId: null,
    channelName: '',
    lastResolvedSlug: '',
    bridgeUrl: '',
    customEvents: '',
    tokens: null,
    refreshTimer: null,
    refreshPromise: null,
    authUser: null,
    profilePromise: null,
    chatMessageCache: new Map(),
    recentGiftEventIds: new Map(),
    recentGiftSignatures: new Map(),
    rewardCaptureStartedAt: Date.now(),
    seenRewardRedemptions: new Set(),
    profileCache: new Map(),
    profileFetches: new Map(),
    eventTypesUnavailable: false,
    autoStart: {
        running: false,
        lastSlug: '',
        pendingCheck: false,
        pendingForce: false
    },
    subscriptionRetry: {
        timer: null,
        delayMs: SUBSCRIPTION_RETRY_DELAY_MS
    },
    bridge: {
        receiveAlerts: true,
        source: null,
        retryTimer: null,
        status: 'disconnected',
        lastErrorLoggedAt: 0,
        chatDisabled: false,
        chatroomCacheWriteDisabled: false
    },
    socket: {
        status: 'disconnected',
        connectionId: null,
        chatroomId: null,
        channelId: null,
        userId: null,
        lastChatEventAt: 0,
        siteApiBase: '',
        siteApiProxyBase: '',
        allowProxy: true,
        lastError: '',
        connecting: false,
        pusherWs: null,
        pusherConfig: { key: PUSHER_KEY, cluster: PUSHER_CLUSTER },
        pusherConfigBase: '',
        pusherConfigFetchedAt: 0,
        pusherConfigController: null,
        pusherConnectAttempt: 0,
        pusherRejectedConfig: '',
        pusherConfigRecoveryAt: 0,
        pusherConfigError: '',
        pusherStatus: 'disconnected',
        pusherChatReadyAt: 0,
        pusherChannelReadyAt: 0,
        pusherConnectTimer: null,
        pusherPingTimer: null,
        pusherReconnectTimer: null,
        pusherWatchdogTimer: null,
        pusherHealthTimer: null,
        pusherResubscribeTimer: null,
        pusherLastActivityAt: 0,
        pusherActivityTimeoutMs: 0
    },
    chat: {
        sending: false,
        type: 'user'
    },
    advancedControls: {
        syncDeleteMessages: true,
        syncBlockUsers: false,
        syncTimeoutUsers: false,
        hideMetrics: false
    },
    sourceWindowConfig: {},
    streamInfoCache: null
};

const els = {};
let kickAutoBan, refreshKickModeration;
function setupKickAutoBan() {
    kickAutoBan = window.createSourceAutoBan('kick',
        () => state.tokens?.access_token && state.channelId, log);
    if (els.authState) bindKickModeration();
}
if (window.createSourceAutoBan) {
    setupKickAutoBan();
} else if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
    import(chrome.runtime.getURL('shared/utils/sourceAutoBan.js')).then(setupKickAutoBan).catch(function (error) {
        console.warn('Could not load Kick auto-ban settings', error);
    });
}
const EVENT_TYPES_CACHE_KEY = 'kickEventTypesCache';
const EVENT_TYPES_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const EVENT_TYPES_UNAVAILABLE_COOLDOWN_MS = 60 * 60 * 1000;

let cachedEventTypes = null;
let cachedEventTypesFetchedAt = 0;
let eventTypesUnavailableUntil = 0;
let preferredKickChannelLookupPath = '';
let kickWindowBoundsSaveTimer = null;

// Queue for events that arrive before channelId is resolved
const pendingBridgeEvents = [];
const MAX_PENDING_EVENTS = 50;

function getTabId() {
    return typeof window !== 'undefined' && typeof window.__SSAPP_TAB_ID__ !== 'undefined'
        ? window.__SSAPP_TAB_ID__
        : null;
}

const extension = {
    get available() {
        return typeof chrome !== 'undefined' && !!(chrome && chrome.runtime && chrome.runtime.id);
    },
    enabled: true,
    settings: {},
    get tabId() {
        return getTabId();
    }
};

function enableKickBackgroundKeepAlive() {
    if (kickBackgroundKeepAliveInitialized) return;
    kickBackgroundKeepAliveInitialized = true;

    try {
        const receiveChannelCallback = function (event) {
            const channel = event.channel;
            if (!channel) return;
            channel.onmessage = function () {};
            channel.onopen = function () {};
            channel.onclose = function () {};
            setInterval(function () {
                try { channel.send('KEEPALIVE'); } catch (_) {}
            }, 1000);
        };
        const errorHandle = function () {};
        const localConnection = new RTCPeerConnection();
        const remoteConnection = new RTCPeerConnection();
        localConnection.onicecandidate = e => !e.candidate || remoteConnection.addIceCandidate(e.candidate).catch(errorHandle);
        remoteConnection.onicecandidate = e => !e.candidate || localConnection.addIceCandidate(e.candidate).catch(errorHandle);
        remoteConnection.ondatachannel = receiveChannelCallback;
        localConnection.sendChannel = localConnection.createDataChannel('sendChannel');
        localConnection.sendChannel.onopen = function () {
            try { localConnection.sendChannel.send('CONNECTED'); } catch (_) {}
        };
        localConnection.createOffer()
            .then(offer => localConnection.setLocalDescription(offer))
            .then(() => remoteConnection.setRemoteDescription(localConnection.localDescription))
            .then(() => remoteConnection.createAnswer())
            .then(answer => remoteConnection.setLocalDescription(answer))
            .then(() => localConnection.setRemoteDescription(remoteConnection.localDescription))
            .then(() => {
                logKickWs('Kick keep-alive channel established.');
            })
            .catch(errorHandle);
    } catch (e) {
        try { console.log('Kick keep-alive setup failed:', e); } catch (_) {}
    }

    const preventBackgroundThrottling = function () {
        try {
            window.onblur = null;
            window.blurred = false;
            document.hasFocus = () => true;
            window.onFocus = () => true;
            Object.defineProperties(document, {
                hidden: { value: false, configurable: true },
                mozHidden: { value: false, configurable: true },
                msHidden: { value: false, configurable: true },
                webkitHidden: { value: false, configurable: true },
                visibilityState: {
                    get: () => 'visible',
                    configurable: true
                }
            });
        } catch (_) {}
    };

    [
        'visibilitychange',
        'webkitvisibilitychange',
        'mozvisibilitychange',
        'msvisibilitychange',
        'blur'
    ].forEach(eventName => {
        window.addEventListener(eventName, event => {
            try {
                event.stopImmediatePropagation();
                event.preventDefault();
            } catch (_) {}
        }, true);
    });

    setInterval(preventBackgroundThrottling, 200);
}

const WSS_PLATFORM = 'kick';
const KICK_VIEWER_HEARTBEAT_INTERVAL_MS = 30000;
const KICK_VIEWER_DISCONNECT_EMIT_DEBOUNCE_MS = 1500;
const KICK_CHAT_ECHO_TIMEOUT_MS = 10000;
const KICK_CHAT_ECHO_STALE_MS = 60000;
let extensionInitialized = false;
let lastCaptureNotifyKey = null;
let lastSocketNotifyStatus = null;
let socketBridgeInitialized = false;
let kickBackgroundKeepAliveInitialized = false;
let kickWsEventLogCount = 0;
let kickWsLastEventLogAt = 0;
const ignoredEventTypesLogged = new Set();
const kickViewerHeartbeat = {
    intervalId: null,
    pollInFlight: false,
    lastKnownCount: 0,
    hasKnownCount: false,
    hadConnectedTransport: false,
    isLive: null,
    lastSentAt: 0,
    lastPollErrorAt: 0,
    attemptSeq: 0,
    lastAttemptAt: 0,
    lastSuccessAt: 0
};
let pendingKickChatEchoSeq = 0;
const pendingKickChatEchoes = [];
const pendingKickMessages = new Set();

const LITE_MESSAGE_PREFIX = 'kick-lite-';
let liteBridgeCoreReady = false;
let liteMessageQueue = [];

kickCoreReady
    .then(() => {
        liteBridgeCoreReady = true;
        if (liteMessageQueue.length) {
            const queue = liteMessageQueue;
            liteMessageQueue = [];
            queue.forEach((evt) => processLiteMessage(evt));
        }
    })
    .catch((error) => {
        liteBridgeCoreReady = true;
        liteMessageQueue = [];
        console.error('Kick core module failed to load for lite bridge', error);
    });

function isLiteEmbedded() {
    if (typeof window === 'undefined') {
        return false;
    }
    return window.parent && window.parent !== window;
}

function readStoredKickWindowBounds() {
    if (typeof window === 'undefined' || isLiteEmbedded()) {
        return null;
    }
    try {
        const raw = localStorage.getItem(KICK_WINDOW_BOUNDS_STORAGE_KEY);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw);
        const width = Number(parsed?.width);
        const height = Number(parsed?.height);
        if (!Number.isFinite(width) || !Number.isFinite(height)) {
            return null;
        }
        return { width, height };
    } catch (error) {
        console.warn('Failed to load Kick window bounds', error);
        return null;
    }
}

function getKickStandaloneWindowBounds() {
    if (typeof window === 'undefined' || isLiteEmbedded()) {
        return null;
    }
    const width = Number(window.outerWidth);
    const height = Number(window.outerHeight);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return null;
    }
    return {
        width: Math.round(width),
        height: Math.round(height)
    };
}

function persistKickWindowBounds() {
    const bounds = getKickStandaloneWindowBounds();
    if (!bounds) {
        return;
    }
    try {
        localStorage.setItem(KICK_WINDOW_BOUNDS_STORAGE_KEY, JSON.stringify(bounds));
    } catch (error) {
        console.warn('Failed to save Kick window bounds', error);
    }
}

function scheduleKickWindowBoundsSave() {
    if (typeof window === 'undefined' || isLiteEmbedded()) {
        return;
    }
    if (kickWindowBoundsSaveTimer) {
        clearTimeout(kickWindowBoundsSaveTimer);
    }
    kickWindowBoundsSaveTimer = setTimeout(() => {
        kickWindowBoundsSaveTimer = null;
        persistKickWindowBounds();
    }, KICK_WINDOW_BOUNDS_SAVE_DEBOUNCE_MS);
}

function restoreKickWindowBounds() {
    if (typeof window === 'undefined' || isLiteEmbedded()) {
        return;
    }
    const bounds = readStoredKickWindowBounds();
    if (!bounds) {
        return;
    }
    const screenWidth = Number(window.screen?.availWidth || window.screen?.width || 0) || 0;
    const screenHeight = Number(window.screen?.availHeight || window.screen?.height || 0) || 0;
    const widthLimit = screenWidth > 0 ? screenWidth : bounds.width;
    const heightLimit = screenHeight > 0 ? screenHeight : bounds.height;
    const nextWidth = Math.max(520, Math.min(widthLimit, Math.round(bounds.width)));
    const nextHeight = Math.max(520, Math.min(heightLimit, Math.round(bounds.height)));
    try {
        window.resizeTo(nextWidth, nextHeight);
    } catch (error) {
        console.warn('Unable to restore Kick window size', error);
    }
}

function sendLiteMessage(type, payload = {}, targetWindow = null, targetOrigin = null) {
    if (typeof window === 'undefined') {
        return;
    }
    const recipient = targetWindow || (isLiteEmbedded() ? window.parent : null);
    if (!recipient) {
        return;
    }
    try {
        const message = { ...payload, type };
        const origin = targetOrigin || (typeof window.location !== 'undefined' ? window.location.origin : '*');
        recipient.postMessage(message, origin);
    } catch (err) {
        console.warn('Failed to send Kick Lite message', err);
    }
}

function getLiteStatusSnapshot() {
    return {
        channel: state.channelSlug || '',
        channelId: state.channelId,
        bridgeStatus: state.bridge?.status || 'disconnected',
        authenticated: Boolean(state.tokens?.access_token) && !isTokenExpired(),
        hasTokens: Boolean(state.tokens?.access_token),
        expiresAt: state.tokens?.expires_at || null,
        lastSlug: state.autoStart?.lastSlug || ''
    };
}

function normalizeKickChatType(value) {
    if (typeof value !== 'string') {
        return 'user';
    }
    const normalized = value.trim().toLowerCase();
    if (normalized === 'bot' || normalized === 'userbot') {
        return 'bot';
    }
    return 'user';
}

function getKickSlugLookupCandidates(value) {
    const normalized = normalizeChannel(value);
    if (!normalized) {
        return [];
    }
    const candidates = [normalized];
    const addCandidate = (candidate) => {
        const clean = normalizeChannel(candidate);
        if (clean && !candidates.includes(clean)) {
            candidates.push(clean);
        }
    };
    if (normalized.includes('_')) {
        addCandidate(normalized.replace(/_/g, '-'));
    }
    if (normalized.includes('-')) {
        addCandidate(normalized.replace(/-/g, '_'));
    }
    return candidates;
}

function applyResolvedKickSlug(requestedSlug, resolvedSlug, reason = '') {
    const requested = normalizeChannel(requestedSlug);
    const canonical = normalizeChannel(resolvedSlug);
    if (!canonical || canonical === normalizeChannel(state.channelSlug)) {
        return;
    }
    state.channelSlug = canonical;
    state.channelSlugSource = 'resolved';
    state.autoStart.lastSlug = '';
    persistConfig();
    updateInputsFromState();
    notifyLiteStatus('channel');
    const requestedLabel = requested ? `@${requested}` : 'the requested channel';
    const suffix = reason ? ` (${reason})` : '';
    logKickWs(`Resolved Kick slug ${requestedLabel} to @${canonical}${suffix}.`);
}

function notifyLiteStatus(reason) {
    if (!isLiteEmbedded()) return;
    sendLiteMessage('kick-lite-status', { status: getLiteStatusSnapshot(), reason });
}

function applyLiteConfig(message) {
    if (!message || typeof message !== 'object') {
        return;
    }
    let changed = false;
    if (typeof message.clientId === 'string' && message.clientId.trim()) {
        const next = message.clientId.trim();
        if (next !== state.clientId) {
            state.clientId = next;
            changed = true;
        }
    }
    if (typeof message.redirectUri === 'string' && message.redirectUri.trim()) {
        const next = message.redirectUri.trim();
        if (next !== state.redirectUri) {
            state.redirectUri = next;
            changed = true;
        }
    }
    if (typeof message.bridgeUrl === 'string' && message.bridgeUrl.trim()) {
        const next = message.bridgeUrl.trim();
        if (next !== state.bridgeUrl) {
            state.bridgeUrl = next;
            changed = true;
        }
    }
    if (typeof message.chatType === 'string' && message.chatType.trim()) {
        const next = normalizeKickChatType(message.chatType);
        if (next !== state.chat.type) {
            state.chat.type = next;
            changed = true;
        }
    }
    if (changed) {
        persistConfig();
        updateInputsFromState();
        notifyLiteStatus('config');
    }
}

function normalizeKickAuthMethod(value) {
    return value === 'local' ? 'local' : 'external';
}

function getConfiguredKickAuthMethod() {
    const config = state.sourceWindowConfig || {};
    const signin = config.signin && typeof config.signin === 'object' ? config.signin : {};
    return normalizeKickAuthMethod(signin.authMethod || config.authMethod || config.kickAuthMethod);
}

function getPreferredKickAuthMethod() {
    try {
        const stored = localStorage.getItem('kickAuthMethod');
        if (stored) {
            return normalizeKickAuthMethod(stored);
        }
    } catch (_) {}
    return getConfiguredKickAuthMethod();
}

function getKickSigninConfigForOAuth() {
    const config = state.sourceWindowConfig || {};
    const signin = config.signin && typeof config.signin === 'object' ? config.signin : {};
    const payload = {};

    if (typeof config.userAgent === 'string' && config.userAgent.trim()) {
        payload.userAgent = config.userAgent.trim();
    }
    if (typeof signin.userAgent === 'string' && signin.userAgent.trim()) {
        payload.userAgent = signin.userAgent.trim();
    }
    if (Object.prototype.hasOwnProperty.call(signin, 'preload')) {
        payload.preload = signin.preload;
    }
    if (signin.size && typeof signin.size === 'object') {
        payload.size = signin.size;
    }
    if (Object.prototype.hasOwnProperty.call(signin, 'allowPopups')) {
        payload.allowPopups = signin.allowPopups;
    }
    if (Object.prototype.hasOwnProperty.call(signin, 'enforceSigninCSP')) {
        payload.enforceSigninCSP = signin.enforceSigninCSP;
    }
    if (Object.prototype.hasOwnProperty.call(signin, 'monitorAntiBot')) {
        payload.monitorAntiBot = signin.monitorAntiBot;
    }
    if (Object.prototype.hasOwnProperty.call(signin, 'useSystemBrowser')) {
        payload.useSystemBrowser = signin.useSystemBrowser;
    }
    if (Object.prototype.hasOwnProperty.call(signin, 'useTLSProxy')) {
        payload.useTLSProxy = signin.useTLSProxy;
    }

    return Object.keys(payload).length ? payload : null;
}

async function loadSourceWindowConfig() {
    if (!window.ninjafy || typeof window.ninjafy.getSourceWindowConfig !== 'function') {
        return;
    }
    try {
        const result = await window.ninjafy.getSourceWindowConfig();
        if (result && result.ok && result.config && typeof result.config === 'object') {
            state.sourceWindowConfig = result.config;
        }
    } catch (error) {
        logKickWs(`Unable to read SSApp source config: ${error?.message || error}`, 'warning');
    }
}

function processLiteMessage(event) {
    if (
        !event ||
        !event.data ||
        typeof event.data !== 'object' ||
        typeof event.data.type !== 'string' ||
        !event.data.type.startsWith(LITE_MESSAGE_PREFIX)
    ) {
        return;
    }
    if (event.origin && typeof window !== 'undefined' && window.location && event.origin !== window.location.origin) {
        return;
    }
    const { type } = event.data;
    switch (type) {
        case 'kick-lite-handshake': {
            sendLiteMessage('kick-lite-ready', { status: getLiteStatusSnapshot() }, event.source, event.origin || '*');
            break;
        }
        case 'kick-lite-set-config': {
            applyLiteConfig(event.data);
            break;
        }
        case 'kick-lite-set-channel': {
            const slug = event.data.slug || event.data.channel;
            if (slug) {
                setChannelSlug(slug, { source: 'lite', force: event.data.force === true });
                notifyLiteStatus('channel');
            }
            break;
        }
        case 'kick-lite-connect': {
            connectSelectedKickChannel({ forceAutoStart: true }).catch((err) => {
                console.error('Kick lite connect failed', err);
                log(`Unable to connect Kick channel: ${err?.message || err}`, 'error');
            });
            notifyLiteStatus('connect');
            break;
        }
        case 'kick-lite-disconnect': {
            disconnectBridge();
            notifyLiteStatus('disconnect');
            break;
        }
        case 'kick-lite-get-status': {
            sendLiteMessage('kick-lite-status', { status: getLiteStatusSnapshot() }, event.source, event.origin || '*');
            break;
        }
        default:
            break;
    }
}

function handleLiteMessage(event) {
    if (
        !event ||
        !event.data ||
        typeof event.data !== 'object' ||
        typeof event.data.type !== 'string' ||
        !event.data.type.startsWith(LITE_MESSAGE_PREFIX)
    ) {
        return;
    }
    const messageType = event.data.type;
    const requiresCore =
        messageType !== 'kick-lite-handshake' && messageType !== 'kick-lite-get-status';
    if (!liteBridgeCoreReady && requiresCore) {
        liteMessageQueue.push(event);
        return;
    }
    processLiteMessage(event);
}

if (typeof window !== 'undefined') {
    window.addEventListener('message', handleLiteMessage, false);
}

let settings = {};
let EMOTELIST = false;
let BTTV = false;
let SEVENTV = false;
let FFZ = false;
let lastEmoteRequestKey = null;

function isSettingEnabled(key) {
    const value = settings ? settings[key] : undefined;
    if (typeof value === 'boolean') {
        return value;
    }
    if (value && typeof value === 'object') {
        if (typeof value.setting === 'boolean') {
            return value.setting;
        }
        if (typeof value.enabled === 'boolean') {
            return value.enabled;
        }
        if (typeof value.value === 'boolean') {
            return value.value;
        }
    }
    return Boolean(value);
}

function isTextOnlyMode() {
    // Capture contract: textonly=true means a literal chatmessage string, not HTML.
    // Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
    // HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
    // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
    const setting = extension.settings && extension.settings.textonlymode;
    if (setting && typeof setting === 'object') {
        return setting.setting === true;
    }
    return setting === true;
}

function getTranslation(key, fallback = '') {
    try {
        if (settings && settings.translation && settings.translation.innerHTML && Object.prototype.hasOwnProperty.call(settings.translation.innerHTML, key)) {
            return settings.translation.innerHTML[key];
        }
        if (settings && settings.translation && settings.translation.miscellaneous && Object.prototype.hasOwnProperty.call(settings.translation.miscellaneous, key)) {
            return settings.translation.miscellaneous[key];
        }
    } catch (_) {}
    return fallback || String(key || '').replace(/-/g, ' ');
}

function formatTranslation(key, fallback, values = {}) {
    let template = getTranslation(key, fallback);
    Object.keys(values || {}).forEach(valueKey => {
        const value = values[valueKey] == null ? '' : String(values[valueKey]);
        template = template.replace(new RegExp(`\\{${valueKey}\\}`, 'g'), () => value);
    });
    return template;
}

function resetThirdPartyEmoteCache() {
    BTTV = false;
    SEVENTV = false;
    FFZ = false;
    EMOTELIST = false;
    lastEmoteRequestKey = null;
}

function escapeAttribute(value) {
    if (value == null) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function delay(ms, value = undefined) {
    return new Promise(resolve => setTimeout(() => resolve(value), ms));
}

function resolveProfileIdentifiers(...sources) {
    let userId = null;
    let username = null;
    for (const source of sources) {
        if (!source || typeof source !== 'object') {
            continue;
        }
        if (!userId) {
            const idCandidates = [
                source.user?.id,
                source.user?.user_id,
                source.profile?.id,
                source.account?.id,
                source.identity?.id,
                source.id,
                source.user_id,
                source.userId,
                source.sub,
                source.channel?.id
            ];
            for (const candidate of idCandidates) {
                if (candidate == null) {
                    continue;
                }
                const str = String(candidate).trim();
                if (str) {
                    userId = str;
                    break;
                }
            }
        }
        if (!username) {
            const usernameCandidates = [
                source.username,
                source.user_login,
                source.userLogin,
                source.slug,
                source.display_name,
                source.displayName,
                source.name,
                source.channelSlug,
                source.login,
                source.user?.slug,
                source.user?.username,
                source.user?.display_name,
                source.channel?.slug,
                source.channel?.username,
                source.profile?.username,
                source.profile?.slug,
                source.account?.username
            ];
            for (const candidate of usernameCandidates) {
                if (typeof candidate === 'string') {
                    const normalized = normalizeChannel(candidate);
                    if (normalized) {
                        username = normalized;
                        break;
                    }
                }
            }
        }
        if (userId && username) {
            break;
        }
    }
    if (!userId && !username) {
        return null;
    }
    return { userId, username };
}

function getCachedProfile(ids, options = {}) {
    if (!ids) {
        return undefined;
    }
    if (ids.username) {
        const byUsername = getProfileCacheEntry(state.profileCache, { username: ids.username }, options);
        if (byUsername !== undefined) {
            return byUsername;
        }
    }
    return getProfileCacheEntry(state.profileCache, ids, options);
}

function rememberProfile(profile, ...sources) {
    if (!profile || typeof profile !== 'object') {
        return;
    }
    const ids = resolveProfileIdentifiers(profile, ...sources);
    if (!ids) {
        return;
    }
    storeProfileCacheEntry(state.profileCache, ids, profile);
}

function rememberProfileMiss(...sources) {
    const ids = resolveProfileIdentifiers(...sources);
    if (!ids) {
        return;
    }
    storeProfileCacheEntry(state.profileCache, ids, null);
}

function normalizeKickSiteBase(value) {
    if (!value || typeof value !== 'string') return '';
    return value.replace(/\/api\/v2\/?$/i, '').replace(/\/+$/, '');
}

function getKickSiteBase(preferProxy = false) {
    const allowProxy = state.socket?.allowProxy !== false;
    const rawProxy = normalizeKickSiteBase(state.socket?.siteApiProxyBase);
    const rawDirect = normalizeKickSiteBase(state.socket?.siteApiBase);
    if (preferProxy && allowProxy) {
        return rawProxy || 'https://r.jina.ai/http://kick.com';
    }
    return rawDirect || 'https://kick.com';
}

function parseKickProfilePayload(text) {
    if (typeof text !== 'string' || !text.trim()) {
        return null;
    }
    try {
        const parsed = JSON.parse(text);
        if (parsed && parsed.data && typeof parsed.data.content === 'string') {
            const embedded = parsed.data.content.trim();
            if (embedded) {
                return JSON.parse(embedded);
            }
        }
        return parsed;
    } catch (_) {}
    const marker = 'Markdown Content:';
    const idx = text.indexOf(marker);
    if (idx >= 0) {
        const payload = text.slice(idx + marker.length).trim();
        if (payload) {
            try {
                return JSON.parse(payload);
            } catch (_) {}
        }
    }
    return null;
}

function extractKickAvatar(payload) {
    if (!payload || typeof payload !== 'object') {
        return '';
    }
    const candidates = [
        payload.profilepic,
        payload.profile_pic,
        payload.profile_picture,
        payload.profilePicture,
        payload.user?.profilepic,
        payload.user?.profile_pic,
        payload.user?.profile_picture,
        payload.user?.profilePicture
    ];
    return pickFirstString(candidates, '');
}

async function fetchKickProfile(username) {
    const channelSlug = state.channelSlug ? String(state.channelSlug).trim() : '';
    const viewer = username ? String(username).trim() : '';
    if (!channelSlug || !viewer) {
        return null;
    }

    const requestProfile = async (base) => {
        const url = `${base}/channels/${encodeURIComponent(channelSlug)}/${encodeURIComponent(viewer)}`;
        const response = await fetch(url, {
            headers: { 'Accept': 'application/json' }
        });
        const text = await response.text();
        if (!response.ok) {
            const error = new Error(`Kick profile lookup ${response.status}: ${text}`);
            error.status = response.status;
            error.body = text;
            throw error;
        }
        return parseKickProfilePayload(text);
    };

    const directBase = getKickSiteBase(false);
    try {
        return await requestProfile(directBase);
    } catch (err) {
        if (state.socket?.allowProxy !== false) {
            const proxyBase = getKickSiteBase(true);
            if (proxyBase && proxyBase !== directBase) {
                return await requestProfile(proxyBase);
            }
        }
        throw err;
    }
}

function updateChatAvatarElement(line, avatarUrl) {
    if (!line || !avatarUrl) {
        return;
    }
    const avatar = line.querySelector('.chat-avatar');
    if (!avatar || avatar.querySelector('img')) {
        return;
    }
    avatar.textContent = '';
    const img = document.createElement('img');
    img.src = avatarUrl;
    const name = line.querySelector('.chat-name')?.textContent || '';
    img.alt = name ? `${name} avatar` : '';
    avatar.appendChild(img);
}

function updateChatFeedAvatar({ messageIds, userId, username }, avatarUrl) {
    if (!els.chatFeed || !avatarUrl) {
        return;
    }
    const normalizedUser = username ? normalizeChannel(username) : '';
    const lines = els.chatFeed.querySelectorAll('.chat-line');
    lines.forEach((line) => {
        if (!line) return;
        const matchesMessage =
            messageIds && messageIds.size && line.dataset.messageId && messageIds.has(line.dataset.messageId);
        const matchesUser =
            !matchesMessage &&
            ((userId && line.dataset.userId === String(userId)) ||
                (normalizedUser && line.dataset.username === normalizedUser));
        if (matchesMessage || matchesUser) {
            updateChatAvatarElement(line, avatarUrl);
        }
    });
}

function queueAvatarLookup(ids, username, messageId) {
    const normalizedUsername = username ? normalizeChannel(username) : '';
    const userKey = normalizedUsername ? `name:${normalizedUsername}` : (ids?.userId ? `id:${ids.userId}` : '');
    if (!userKey || !username) {
        return null;
    }
    const existing = state.profileFetches.get(userKey);
    if (existing) {
        if (messageId) {
            existing.pendingMessageIds.add(String(messageId));
        }
        return existing.promise;
    }

    const pendingMessageIds = new Set();
    if (messageId) {
        pendingMessageIds.add(String(messageId));
    }

    const promise = (async () => {
        const profile = await fetchKickProfile(username);
        const avatarFromChannelProfile = extractKickAvatar(profile);
        if (avatarFromChannelProfile) {
            return normalizeImage(avatarFromChannelProfile);
        }
        return '';
    })()
        .then((resolvedAvatar) => {
            if (resolvedAvatar) {
                rememberProfile({ avatar: resolvedAvatar }, ids, { username });
                updateChatFeedAvatar(
                    { messageIds: pendingMessageIds, userId: ids?.userId, username },
                    resolvedAvatar
                );
                return resolvedAvatar;
            }
            rememberProfileMiss(ids, { username });
            return '';
        })
        .catch(() => {
            rememberProfileMiss(ids, { username });
            return '';
        })
        .finally(() => {
            state.profileFetches.delete(userKey);
        });

    state.profileFetches.set(userKey, {
        promise,
        pendingMessageIds
    });
    return promise;
}

function hasKickModeratorFlag(source) {
    const badgeInfo = source.identity?.badge_info || source.identity?.badgeInfo || {};
    return !!(badgeInfo.moderator || badgeInfo.mod || badgeInfo.staff || source.identity?.moderator ||
        source.is_moderator || source.moderator || source.isMod ||
        (Array.isArray(source.roles) && source.roles.some(role => typeof role === 'string' && role.toLowerCase().includes('mod'))));
}

function extractProfileFromSource(source) {
    if (!source || typeof source !== 'object') {
        return null;
    }
    const profile = { badges: [] };
    let touched = false;

    const displayName = pickFirstString(
        [
            source.display_name,
            source.displayName,
            source.username,
            source.name,
            source.title,
            source.nickname,
            source.user?.display_name,
            source.user?.username,
            source.profile?.display_name,
            source.profile?.username
        ],
        ''
    );
    if (displayName) {
        profile.displayName = displayName;
        touched = true;
    }

    const subtitle = pickFirstString(
        [
            source.subtitle,
            source.status,
            source.role,
            source.rank,
            source.membership?.tier,
            source.membership?.title,
            source.profile?.title
        ],
        ''
    );
    if (subtitle) {
        profile.subtitle = subtitle;
        touched = true;
    }

    const avatarCandidates = [
        source.profile_picture,
        source.profilePicture,
        source.profile_pic,
        source.profile_picture_url,
        source.profilePictureUrl,
        source.avatar,
        source.image,
        source.image_url,
        source.picture,
        source.photo,
        source.icon,
        source.logo,
        source.profile?.picture,
        source.profile?.avatar,
        source.user?.profile_picture,
        source.user?.avatar
    ];
    for (const candidate of avatarCandidates) {
        if (typeof candidate === 'string' && candidate.trim()) {
            profile.avatar = normalizeImage(candidate.trim());
            touched = true;
            break;
        }
    }

    const colorCandidates = [
        source.identity?.color,
        source.identity?.username_color,
        source.identity?.name_color,
        source.identity?.hex_color,
        source.name_color,
        source.username_color,
        source.color,
        source.display_color,
        source.user?.name_color
    ];
    for (const candidate of colorCandidates) {
        if (typeof candidate === 'string' && candidate.trim()) {
            profile.nameColor = candidate.trim();
            touched = true;
            break;
        }
    }

    const membershipCandidate = pickFirstString(
        [
            typeof source.membership === 'string' ? source.membership : null,
            source.membership_name,
            source.membership?.name,
            source.membership?.display_name,
            source.membership?.title,
            source.membership?.tier,
            source.subscription?.name,
            source.subscription?.title,
            source.subscription?.tier,
            source.subscription_name,
            source.plan,
            source.tier
        ],
        ''
    );
    if (membershipCandidate) {
        profile.membership = membershipCandidate;
        touched = true;
    }

    const badgeCollections = [
        source.identity?.badges,
        source.identity?.badges_v2,
        source.badges,
        source.badges_v2,
        source.badge_collection,
        source.badgeCollection,
        source.profile?.badges,
        source.profile?.badges_v2,
        source.membership?.badges,
        source.membership?.badges_v2,
        source.subscription?.badges,
        source.subscription?.badges_v2
    ];
    // Combine legacy and v2 badges before normalization discards sort_order.
    const normalizedBadges = mapBadges(badgeCollections.flatMap(collection => Array.isArray(collection) ? collection : []));
    if (normalizedBadges.length) {
        profile.badges = mergeBadges(profile.badges, normalizedBadges);
        touched = true;
    }

    const badgeInfo = source.identity?.badge_info || source.identity?.badgeInfo || {};
    if (hasKickModeratorFlag(source)) {
        profile.isMod = true;
        touched = true;
    }
    if (badgeInfo.vip || badgeInfo.vip_since || source.identity?.vip) {
        profile.isVip = true;
        touched = true;
    }

    if (source.is_vip || source.vip || source.isVip) {
        profile.isVip = true;
        touched = true;
    }

    if (Array.isArray(source.roles) && source.roles.some(role => typeof role === 'string' && role.toLowerCase().includes('vip'))) {
        profile.isVip = true;
        touched = true;
    }

    const levelCandidate = source.level ?? source.rank ?? source.identity?.level ?? source.membership?.level;
    if (typeof levelCandidate === 'number' && Number.isFinite(levelCandidate)) {
        profile.level = levelCandidate;
        touched = true;
    } else if (typeof levelCandidate === 'string' && levelCandidate.trim()) {
        profile.level = levelCandidate.trim();
        touched = true;
    }

    if (!touched) {
        return null;
    }
    if (!Array.isArray(profile.badges)) {
        profile.badges = [];
    }
    return profile;
}

function buildProfileSnapshot(...sources) {
    let snapshot = { badges: [] };
    let hasData = false;
    for (const source of sources) {
        const candidate = extractProfileFromSource(source);
        if (!candidate) continue;
        snapshot = mergeProfileDetails(snapshot, candidate);
        hasData = true;
    }
    if (!hasData) {
        return null;
    }
    if (!Array.isArray(snapshot.badges)) {
        snapshot.badges = [];
    }
    return snapshot;
}

function collectBadgesFromSources(...sources) {
    let badges = [];
    for (const source of sources) {
        if (!source || typeof source !== 'object') {
            continue;
        }
        const collections = [
            source.identity?.badges,
            source.identity?.badges_v2,
            source.badges,
            source.badges_v2,
            source.badge_collection,
            source.badgeCollection,
            source.profile?.badges,
            source.profile?.badges_v2,
            source.membership?.badges,
            source.membership?.badges_v2,
            source.subscription?.badges,
            source.subscription?.badges_v2
        ];
        const normalized = mapBadges(collections.flatMap(collection => Array.isArray(collection) ? collection : []));
        if (normalized.length) {
            badges = mergeBadges(badges, normalized);
        }
    }
    return badges;
}

function collectNameColorFromSources(...sources) {
    for (const source of sources) {
        if (!source || typeof source !== 'object') {
            continue;
        }
        const color = pickFirstString(
            [
                source.identity?.username_color,
                source.identity?.color,
                source.identity?.name_color,
                source.name_color,
                source.username_color,
                source.color,
                source.profile?.name_color
            ],
            ''
        );
        if (color) {
            return color;
        }
    }
    return '';
}

function gatherProfileState(...sources) {
    const ids = resolveProfileIdentifiers(...sources);
    const cachedEntry = ids ? getCachedProfile(ids) : undefined;
    let profile = { badges: [] };
    if (cachedEntry && cachedEntry.hasProfile && cachedEntry.profile) {
        profile = mergeProfileDetails(profile, cachedEntry.profile);
    }
    const snapshot = buildProfileSnapshot(...sources);
    if (snapshot) {
        profile = mergeProfileDetails(profile, snapshot);
        rememberProfile(snapshot, ...sources);
    } else if (!snapshot && ids && cachedEntry === undefined) {
        rememberProfileMiss(ids);
    }
    if (!Array.isArray(profile.badges)) {
        profile.badges = [];
    }
    return { ids, profile, cachedEntry, snapshot };
}

function deepMerge(target, source) {
    const output = target || {};
    if (!source || typeof source !== 'object') {
        return output;
    }
    if (typeof output !== 'object' && typeof output !== 'function') {
        return output;
    }
    Object.keys(source).forEach(key => {
        const value = source[key];
        const existing = Object.prototype.hasOwnProperty.call(output, key) ? output[key] : null;
        const mergedValue = value && typeof value === 'object' && !Array.isArray(value)
            ? deepMerge(existing || {}, value)
            : value;
        Object.defineProperty(output, key, {
            value: mergedValue, enumerable: true, writable: true, configurable: true
        });
    });
    return output;
}

function mergeEmotes() {
    let merged = {};
    let hasEmotes = false;

    const mergeCandidate = candidate => {
        if (candidate && typeof candidate === 'object') {
            merged = deepMerge(merged, candidate);
            hasEmotes = true;
        }
    };

    if (BTTV && isSettingEnabled('bttv')) {
        try {
            mergeCandidate(BTTV.channelEmotes);
            mergeCandidate(BTTV.sharedEmotes);
            mergeCandidate(BTTV.globalEmotes);
        } catch (err) {
            console.warn('Failed to merge BTTV emotes', err);
        }
    }
    if (SEVENTV && isSettingEnabled('seventv')) {
        try {
            mergeCandidate(SEVENTV.channelEmotes);
            mergeCandidate(SEVENTV.globalEmotes);
        } catch (err) {
            console.warn('Failed to merge 7TV emotes', err);
        }
    }
    if (FFZ && isSettingEnabled('ffz')) {
        try {
            mergeCandidate(FFZ.channelEmotes);
            mergeCandidate(FFZ.globalEmotes);
        } catch (err) {
            console.warn('Failed to merge FFZ emotes', err);
        }
    }

    EMOTELIST = hasEmotes ? merged : false;
}

function replaceEmotesWithImages(text) {
    if (typeof text !== 'string' || !text) {
        return text;
    }
    if (isTextOnlyMode()) {
        return text;
    }
    if (!EMOTELIST) {
        return text;
    }
    return text.replace(/(?<=^|\s)(\S+?)(?=$|\s)/g, (match, emoteMatch) => {
        const emote = EMOTELIST[emoteMatch];
        if (!emote) {
            return match;
        }
        const escapedMatch = escapeHtml(emoteMatch);
        if (typeof emote === 'string') {
            const safeUrl = escapeAttribute(emote);
            return `<img src="${safeUrl}" alt="${escapedMatch}" title="${escapedMatch}" class="regular-emote"/>`;
        }
        if (!emote || typeof emote !== 'object') {
            return match;
        }
        const url = typeof emote.url === 'string' ? emote.url : emote.src;
        if (!url) {
            return match;
        }
        const safeUrl = escapeAttribute(url);
        const zeroWidth = Boolean(emote.zw || emote.zeroWidth || emote.zero_width);
        const className = zeroWidth ? 'zero-width-emote-centered' : 'regular-emote';
        return `<img src="${safeUrl}" alt="${escapedMatch}" title="${escapedMatch}" class="${className}"/>`;
    });
}

function normalizeKickAssetType(value) {
    const type = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (type === 'sticker') return 'sticker';
    if (type === 'emote' || type === 'emoji') return 'emote';
    return '';
}

function containsKickInlineAssetToken(value, assetType = '') {
    if (typeof value !== 'string') {
        return false;
    }
    const normalizedType = normalizeKickAssetType(assetType);
    if (normalizedType === 'sticker') {
        return /\[sticker:\d+:[^\]]+\]/i.test(value);
    }
    if (normalizedType === 'emote') {
        return /\[emote:\d+:[^\]]+\]/i.test(value);
    }
    return /\[(?:emote|sticker):\d+:[^\]]+\]/i.test(value);
}

function replaceKickInlineAssets(text, options = {}) {
    if (typeof text !== 'string' || !text) {
        return text;
    }
    if (isTextOnlyMode() && options.forceRich !== true) {
        return text;
    }
    return text.replace(/\[(emote|sticker):(\d+):([^\]]+)\]/gi, (match, type, id, name) => {
        const safeId = id.replace(/[^0-9]/g, '');
        if (!safeId) return escapeHtml(match);
        const safeName = escapeAttribute(name);
        const url = `https://files.kick.com/emotes/${safeId}/fullsize`;
        const className = normalizeKickAssetType(type) === 'sticker'
            ? 'regular-emote kick-sticker'
            : 'regular-emote';
        return `<img src="${escapeAttribute(url)}" alt="${safeName}" title="${safeName}" class="${className}"/>`;
    });
}

function pickFirstString(candidates, fallback = '') {
    for (const value of candidates || []) {
        if (typeof value === 'string' && value.trim()) {
            return value.trim();
        }
    }
    return fallback;
}

function pickKickAssetUrl(fragment, assetType = '') {
    if (!fragment || typeof fragment !== 'object') {
        return '';
    }
    const seen = new Set();
    function pick(value) {
        if (!value) return '';
        if (typeof value === 'string') {
            const trimmed = value.trim();
            return trimmed || '';
        }
        if (seen.has(value)) {
            return '';
        }
        seen.add(value);
        if (Array.isArray(value)) {
            for (const item of value) {
                const candidate = pick(item);
                if (candidate) {
                    return candidate;
                }
            }
            return '';
        }
        if (typeof value === 'object') {
            const keys = [
                'url',
                'src',
                'gif',
                'webp',
                'webm',
                'png',
                'full',
                'fullsize',
                'large',
                'original',
                'default',
                'image',
                'picture',
                'icon',
                'path',
                'light',
                'dark',
                '1x',
                '2x',
                '4x'
            ];
            for (const key of keys) {
                if (Object.prototype.hasOwnProperty.call(value, key)) {
                    const candidate = pick(value[key]);
                    if (candidate) {
                        return candidate;
                    }
                }
            }
        }
        return '';
    }

    const nestedAsset = assetType === 'sticker'
        ? fragment.sticker
        : assetType === 'emote'
            ? fragment.emote
            : null;
    const candidates = [
        nestedAsset,
        fragment.url,
        fragment.href,
        fragment.src,
        fragment.source,
        fragment.cdn,
        fragment.gif,
        fragment.webp,
        fragment.webm,
        fragment.image,
        fragment.image_url,
        fragment.imageUrl,
        fragment.asset,
        fragment.asset_url,
        fragment.path,
        fragment.picture,
        fragment.icon,
        fragment.images,
        fragment.emote?.image,
        fragment.emote?.image_url,
        fragment.emote?.imageUrl,
        fragment.emote?.images,
        fragment.sticker?.image,
        fragment.sticker?.image_url,
        fragment.sticker?.imageUrl,
        fragment.sticker?.images,
        fragment.data?.image,
        fragment.data?.url,
        fragment.data?.sticker,
        fragment.data?.emote
    ];

    for (const value of candidates) {
        const candidate = pick(value);
        if (candidate) {
            return candidate;
        }
    }
    return '';
}

function pickKickAssetId(fragment, assetType = '') {
    const nestedAsset = assetType === 'sticker'
        ? fragment?.sticker
        : assetType === 'emote'
            ? fragment?.emote
            : null;
    const candidates = [
        nestedAsset?.id,
        nestedAsset?.sticker_id,
        nestedAsset?.stickerId,
        nestedAsset?.emote_id,
        nestedAsset?.emoteId,
        fragment?.id,
        fragment?.sticker_id,
        fragment?.stickerId,
        fragment?.stickerID,
        fragment?.kickStickerId,
        fragment?.emote_id,
        fragment?.emoteId,
        fragment?.emoteID,
        fragment?.kickEmoteId,
        fragment?.asset?.id,
        fragment?.emote?.id,
        fragment?.emote?.emote_id,
        fragment?.emote?.emoteId,
        fragment?.sticker?.id,
        fragment?.sticker?.sticker_id,
        fragment?.sticker?.stickerId,
        fragment?.data?.id,
        fragment?.data?.sticker_id,
        fragment?.data?.stickerId,
        fragment?.data?.emote_id,
        fragment?.data?.emoteId
    ];
    for (const value of candidates) {
        if (value === undefined || value === null) {
            continue;
        }
        const safeId = String(value).replace(/[^0-9]/g, '');
        if (safeId) {
            return safeId;
        }
    }
    return '';
}

function renderKickAssetFragment(fragment, assetTypeHint = '') {
    const assetType = normalizeKickAssetType(assetTypeHint)
        || normalizeKickAssetType(fragment?.type)
        || normalizeKickAssetType(fragment?.kind)
        || (fragment?.sticker ? 'sticker' : '')
        || (fragment?.emote ? 'emote' : '');
    const nestedAsset = assetType === 'sticker' ? fragment?.sticker : fragment?.emote;
    const rawName = pickFirstString(
        [
            fragment?.text,
            fragment?.name,
            fragment?.code,
            fragment?.displayText,
            fragment?.alt,
            fragment?.value,
            fragment?.label,
            fragment?.title,
            fragment?.slug,
            nestedAsset?.text,
            nestedAsset?.name,
            nestedAsset?.code,
            nestedAsset?.label,
            nestedAsset?.title,
            nestedAsset?.slug,
            fragment?.emote?.name,
            fragment?.emote?.code,
            fragment?.sticker?.name,
            fragment?.sticker?.code
        ],
        ''
    );
    const cleanName = rawName.replace(/^:+|:+$/g, '');
    const assetId = pickKickAssetId(fragment, assetType);
    const alt = escapeAttribute(cleanName || rawName || (assetId ? `kick-${assetId}` : ''));
    const zeroWidth = Boolean(
        fragment?.zero_width ||
        fragment?.zeroWidth ||
        fragment?.zw ||
        fragment?.metadata?.zero_width ||
        fragment?.emote?.zero_width ||
        fragment?.sticker?.zero_width
    );
    let url = pickKickAssetUrl(fragment, assetType);
    if (url && typeof normalizeImage === 'function') {
        url = normalizeImage(url);
    }
    if (!url && assetId) {
        url = `https://files.kick.com/emotes/${assetId}/fullsize`;
    }
    if (url && !isTextOnlyMode()) {
        const safeUrl = escapeAttribute(url);
        const baseClassName = zeroWidth ? 'zero-width-emote-centered' : 'regular-emote';
        const className = assetType === 'sticker' ? `${baseClassName} kick-sticker` : baseClassName;
        return `<img src="${safeUrl}" alt="${alt}" title="${alt}" class="${className}"/>`;
    }
    if (cleanName) {
        return replaceEmotesWithImages(escapeHtml(`:${cleanName}:`));
    }
    if (rawName) {
        return replaceEmotesWithImages(escapeHtml(rawName));
    }
    if (assetId) {
        return escapeHtml(`:${assetType || 'emote'}-${assetId}:`);
    }
    return '';
}

function renderKickFragmentHtml(fragment) {
    if (fragment == null) {
        return '';
    }
    if (typeof fragment === 'string') {
        return replaceEmotesWithImages(replaceKickInlineAssets(escapeHtml(fragment)));
    }
    if (typeof fragment.html === 'string' && !isTextOnlyMode()) {
        return fragment.html;
    }
    const type = pickFirstString([fragment.type, fragment.kind], '').toLowerCase();
    const assetType = normalizeKickAssetType(fragment.type)
        || normalizeKickAssetType(fragment.kind)
        || (fragment.sticker ? 'sticker' : '')
        || (fragment.emote ? 'emote' : '');
    if (assetType) {
        return renderKickAssetFragment(fragment, assetType);
    }
    if (type === 'link' || type === 'url') {
        const url = pickFirstString([fragment.url, fragment.href, fragment.value, fragment.target], '');
        const label = pickFirstString(
            [
                fragment.text,
                fragment.content,
                fragment.label,
                fragment.displayText,
                fragment.title,
                fragment.name,
                fragment.url
            ],
            url
        );
        const escapedLabel = replaceEmotesWithImages(escapeHtml(label || ''));
        if (!url) {
            return escapedLabel;
        }
        if (isTextOnlyMode()) {
            const safeUrlText = escapeHtml(url);
            return `${escapedLabel} (${safeUrlText})`;
        }
        const safeUrl = escapeAttribute(url);
        return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${escapedLabel}</a>`;
    }
    if (type === 'mention') {
        const username = pickFirstString(
            [fragment.text, fragment.content, fragment.name, fragment.username, fragment.value],
            ''
        );
        const label = username.startsWith('@') ? username : `@${username}`;
        return replaceEmotesWithImages(escapeHtml(label));
    }
    if (fragment.emoji && typeof fragment.emoji.text === 'string') {
        return escapeHtml(fragment.emoji.text);
    }
    const fallback = pickFirstString(
        [
            fragment.text,
            fragment.content,
            fragment.value,
            fragment.name,
            fragment.alt,
            fragment.displayText,
            fragment.label
        ],
        ''
    );
    return replaceEmotesWithImages(replaceKickInlineAssets(escapeHtml(fallback)));
}

function collectMessageFragments(message) {
    const fragments = [];
    if (!message) {
        return fragments;
    }
    if (Array.isArray(message.fragments)) {
        fragments.push(...message.fragments);
    }
    if (Array.isArray(message.content)) {
        fragments.push(...message.content);
    }
    if (Array.isArray(message.parts)) {
        fragments.push(...message.parts);
    }
    if (!fragments.length && Array.isArray(message.messages)) {
        fragments.push(...message.messages);
    }
    return fragments;
}

function hasKickStickerFragment(fragments) {
    return (fragments || []).some(fragment => {
        if (typeof fragment === 'string') {
            return containsKickInlineAssetToken(fragment, 'sticker');
        }
        if (!fragment || typeof fragment !== 'object') {
            return false;
        }
        const assetType = normalizeKickAssetType(fragment.type)
            || normalizeKickAssetType(fragment.kind)
            || (fragment.sticker ? 'sticker' : '')
            || (fragment.emote ? 'emote' : '');
        if (assetType === 'sticker') {
            if (isTextOnlyMode()) {
                return true;
            }
            return Boolean(
                pickKickAssetId(fragment, 'sticker')
                || pickKickAssetUrl(fragment, 'sticker')
                || (typeof fragment.html === 'string' && fragment.html.trim())
            );
        }
        return [fragment.text, fragment.content, fragment.value].some(
            value => containsKickInlineAssetToken(value, 'sticker')
        );
    });
}

function findKickStickerAttachment(message, payload) {
    const roots = [
        message,
        message?.metadata,
        message?.data,
        message?.data?.metadata,
        payload,
        payload?.metadata,
        payload?.data,
        payload?.data?.metadata,
        payload?.payload,
        payload?.payload?.metadata
    ];
    const candidates = [];
    const seenRoots = new Set();

    for (const root of roots) {
        if (!root || typeof root !== 'object' || seenRoots.has(root)) {
            continue;
        }
        seenRoots.add(root);
        if (root.sticker) {
            candidates.push(root.sticker);
        }
        if (Array.isArray(root.stickers)) {
            candidates.push(...root.stickers);
        }
        if (
            root.asset &&
            typeof root.asset === 'object' &&
            (
                normalizeKickAssetType(root.asset.type) === 'sticker' ||
                normalizeKickAssetType(root.asset.kind) === 'sticker' ||
                root.asset.sticker
            )
        ) {
            candidates.push(root.asset);
        }
    }

    for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate.trim()) {
            return { name: candidate.trim() };
        }
        if (!candidate || typeof candidate !== 'object') {
            continue;
        }
        const name = pickFirstString(
            [candidate.name, candidate.code, candidate.text, candidate.label, candidate.title, candidate.slug],
            ''
        );
        if (pickKickAssetId(candidate, 'sticker') || pickKickAssetUrl(candidate, 'sticker') || name) {
            return candidate;
        }
    }
    return null;
}

function renderKickMessageHtml(message, fallbackText, payload = message) {
    const fragments = collectMessageFragments(message);
    let rendered = '';
    if (fragments.length) {
        rendered = fragments.map(renderKickFragmentHtml).join('');
    }
    if (!rendered.trim()) {
        const safeFallback = escapeHtml(typeof fallbackText === 'string' ? fallbackText : '');
        rendered = replaceEmotesWithImages(replaceKickInlineAssets(safeFallback));
    }

    const containsSticker = hasKickStickerFragment(fragments)
        || containsKickInlineAssetToken(fallbackText, 'sticker')
        || rendered.includes('kick-sticker');
    if (!containsSticker) {
        const sticker = findKickStickerAttachment(message, payload);
        if (sticker) {
            const stickerHtml = renderKickAssetFragment(sticker, 'sticker');
            if (stickerHtml) {
                const separator = rendered && !/\s$/.test(rendered) ? ' ' : '';
                rendered = `${rendered}${separator}${stickerHtml}`;
            }
        }
    }
    return rendered;
}

function consumeThirdPartyPayload(request) {
    if (!request || typeof request !== 'object') {
        return false;
    }
    if (request.type && request.type !== 'kick') {
        return false;
    }
    const currentSlug = normalizeChannel(state.channelSlug);
    const payloadSlugRaw = (
        typeof request.channel === 'string'
            ? request.channel
            : typeof request.slug === 'string'
                ? request.slug
                : null
    );
    const payloadSlug = normalizeChannel(payloadSlugRaw);
    if (currentSlug && payloadSlug && payloadSlug !== currentSlug) {
        return false;
    }
    let changed = false;
    if (Object.prototype.hasOwnProperty.call(request, 'BTTV')) {
        BTTV = request.BTTV || false;
        changed = true;
    }
    if (Object.prototype.hasOwnProperty.call(request, 'SEVENTV')) {
        SEVENTV = request.SEVENTV || false;
        changed = true;
    }
    if (Object.prototype.hasOwnProperty.call(request, 'FFZ')) {
        FFZ = request.FFZ || false;
        changed = true;
    }
    if (changed) {
        mergeEmotes();
    }
    return changed;
}

function requestThirdPartyEmotes(options = {}) {
    if (
        !extension.available ||
        typeof chrome === 'undefined' ||
        !chrome.runtime ||
        !chrome.runtime.id
    ) {
        return;
    }
    const { force = false } = options || {};
    const slug = normalizeChannel(state.channelSlug);
    const userId = state.channelId != null ? String(state.channelId) : null;

    if (!slug && !userId) {
        return;
    }

    const key = `${slug}|${userId || ''}`;
    const wantsBttv = isSettingEnabled('bttv');
    const wantsSeventv = isSettingEnabled('seventv');
    const wantsFfz = isSettingEnabled('ffz');

    if (!wantsBttv && !wantsSeventv && !wantsFfz) {
        mergeEmotes();
        return;
    }

    const hasCachedData =
        (wantsBttv && BTTV) ||
        (wantsSeventv && SEVENTV) ||
        (wantsFfz && FFZ);

    if (!force && key === lastEmoteRequestKey && hasCachedData) {
        return;
    }

    const payloadBase = { type: 'kick' };
    if (slug) payloadBase.channel = slug;
    if (userId) payloadBase.userid = userId;

    const requests = [];
    if (wantsBttv) {
        requests.push({ ...payloadBase, getBTTV: true });
    } else {
        BTTV = false;
    }
    if (wantsSeventv) {
        requests.push({ ...payloadBase, getSEVENTV: true });
    } else {
        SEVENTV = false;
    }
    if (wantsFfz) {
        requests.push({ ...payloadBase, getFFZ: true });
    } else {
        FFZ = false;
    }

    if (!requests.length) {
        mergeEmotes();
        return;
    }

    lastEmoteRequestKey = key;
    mergeEmotes();

    requests.forEach(message => {
        try {
            chrome.runtime.sendMessage(chrome.runtime.id, message, () => {
                if (chrome.runtime.lastError) {
                    console.warn('Kick emote request failed:', chrome.runtime.lastError.message);
                }
            });
        } catch (err) {
            console.warn('Kick emote request failed:', err);
        }
    });
}

function applyExtensionSettings(newSettings) {
    settings = newSettings && typeof newSettings === 'object' ? { ...newSettings } : {};
    extension.settings = settings;
    resetThirdPartyEmoteCache();
    mergeEmotes();
    requestThirdPartyEmotes({ force: true });
    syncKickViewerHeartbeat(false);
}

function sendRuntimeMessageFireAndForget(payload) {
    if (
        typeof chrome === 'undefined' ||
        !chrome.runtime ||
        !chrome.runtime.id ||
        typeof chrome.runtime.sendMessage !== 'function'
    ) {
        return false;
    }
    try {
        chrome.runtime.sendMessage(chrome.runtime.id, payload, () => {
            try {
                if (chrome.runtime && chrome.runtime.lastError) {
                    // Swallow async runtime port-close noise for fire-and-forget relays.
                }
            } catch (_) {}
        });
        return true;
    } catch (_) {
        return false;
    }
}

function notifyApp(payload) {
    // Prefer direct Electron bridge when available.
    if (isElectronEnvironment() && window.ninjafy && window.ninjafy.sendMessage) {
        try {
            window.ninjafy.sendMessage(null, payload, null, window.__SSAPP_TAB_ID__);
            return;
        } catch (_) {}
    }
    // Try extension relay next.
    if (sendRuntimeMessageFireAndForget(payload)) {
        return;
    }
    // Fallback to ninjafy.sendMessage for Electron
    if (window.ninjafy && window.ninjafy.sendMessage) {
        try {
            window.ninjafy.sendMessage(null, payload, null, window.__SSAPP_TAB_ID__);
            return;
        } catch (e) {
            console.error('Error notifying app:', e);
        }
    }
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
        try {
            window.parent.postMessage(payload, '*');
        } catch (e) {
            console.error('Error notifying host:', e);
        }
    }
}

function initExtensionBridge() {
    if (extensionInitialized) return;
    extensionInitialized = true;

    if (!extension.available) {
        return;
    }

    try {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request?.type === 'SSN_STREAM_INFO' && kickEditor) return kickEditor.respond(request, sendResponse);
            if (kickEditor?.only) { sendResponse(false); return; }
            try {
                if (request === 'getSource') {
                    sendResponse('kick');
                    return false;
                }
                if (request === 'getKickReplyChannel') {
                    sendResponse(getKickReplyChannel());
                    return false;
                }
                if (request === 'focusChat') {
                    const target = els.chatMessage;
                    if (target) {
                        target.focus();
                        sendResponse(true);
                    } else {
                        sendResponse(false);
                    }
                    return false;
                }
                if (request && request.__ssappSendToTab) {
                    request = request.__ssappSendToTab;
                }
                if (request && typeof request === 'object') {
                    if (Object.prototype.hasOwnProperty.call(request, 'state')) {
                        extension.enabled = Boolean(request.state);
                    }
                    if (request.type === 'SOURCE_CONTROL') {
                        handleSourceControlRequest(request)
                            .then(result => sendResponse((request.control === 'banCommand' || request.control === 'moderateSender' || request.control === 'timeoutUser') ? result : Boolean(result)))
                            .catch(err => {
                                console.error('Kick SOURCE_CONTROL failed', err);
                                sendResponse(false);
                            });
                        return true;
                    }
                    if (request.settings) {
                        applyExtensionSettings(request.settings || {});
                        sendResponse(true);
                        return false;
                    }
                    if (consumeThirdPartyPayload(request)) {
                        sendResponse(true);
                        return false;
                    }
                    if (request.type === 'SEND_MESSAGE' && typeof request.message === 'string') {
                        if (request.messageOrigin === 'caption' && request.captionRequestId) {
                            sendKickCaption(request);
                            sendResponse(true);
                            return false;
                        }
                        if (request.messageOrigin === 'host' && request.kickReplyChannelId !== undefined) {
                            sendChatMessage(request.message, request.kickReplyChannelId)
                                .then(result => sendResponse(result?.data?.is_sent === true))
                                .catch(() => sendResponse(false));
                            return true;
                        }
                        sendChatFromExtension(request.message)
                            .then(result => sendResponse(Boolean(result)))
                            .catch(err => {
                                console.error('Kick extension SEND_MESSAGE failed', err);
                                sendResponse(false);
                            });
                        return true;
                    }
                }
            } catch (err) {
                console.error('Kick extension message handler failed', err);
            }
            sendResponse(false);
            return false;
        });
    } catch (err) {
        console.error('Failed to register Kick extension bridge listener', err);
    }

    try {
        chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, response => {
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.lastError) return;
            if (!response || typeof response !== 'object') return;
            if (Object.prototype.hasOwnProperty.call(response, 'state')) {
                extension.enabled = Boolean(response.state);
            }
            if (Object.prototype.hasOwnProperty.call(response, 'settings')) {
                applyExtensionSettings(response.settings || {});
            }
        });
    } catch (err) {
        console.error('Failed to fetch Kick extension settings', err);
    }
}

function q(id) {
    return document.getElementById(id);
}

function initElements() {
    Object.assign(els, {
        authState: q('auth-state'),
        startAuth: q('start-auth'),
        signOut: q('sign-out'),
        channelInput: q('channel-input'),
        connectChannel: q('connect-channel'),
        channelLabel: q('channel-label'),
        viewerCount: q('viewer-count'),
        eventLog: q('event-log'),
        chatFeed: q('chat-feed'),
        chatFeedEmpty: q('chat-feed-empty'),
        alertsFeed: q('alerts-feed'),
        alertsFeedEmpty: q('alerts-feed-empty'),
        socketState: q('socket-state'),
        bridgeState: q('bridge-state'),
        webhookAlerts: q('receive-webhook-alerts'),
        subscriptionSummary: q('subscription-summary'),
        chatMessage: q('chat-message'),
        chatType: q('chat-send-type'),
        sendChat: q('send-chat'),
        chatStatus: q('chat-status'),
        syncDeleteMessages: q('sync-delete-messages'),
        syncBlockUsers: q('sync-block-users'),
        syncTimeoutUsers: q('sync-timeout-users'),
        hideMetrics: q('hide-metrics'),
        streamAdminTarget: q('stream-admin-target'),
        streamTitle: q('stream-title'),
        streamCategory: q('stream-category'),
        streamTags: q('stream-tags'),
        refreshStreamInfo: q('refresh-stream-info'),
        updateStreamInfo: q('update-stream-info'),
        streamDetailsStatus: q('stream-details-status'),
        streamDetailsPreview: q('stream-details-preview')
    });
}

function loadAdvancedControls() {
    try {
        const parsed = JSON.parse(localStorage.getItem(KICK_ADVANCED_CONTROLS_STORAGE_KEY) || '{}');
        state.advancedControls.syncDeleteMessages = parsed.syncDeleteMessages !== false;
        state.advancedControls.syncBlockUsers = !!parsed.syncBlockUsers;
        state.advancedControls.syncTimeoutUsers = !!parsed.syncTimeoutUsers;
        state.advancedControls.hideMetrics = !!parsed.hideMetrics;
    } catch (_) {
        state.advancedControls.syncDeleteMessages = true;
        state.advancedControls.syncBlockUsers = false;
        state.advancedControls.syncTimeoutUsers = false;
        state.advancedControls.hideMetrics = false;
    }
    if (els.syncDeleteMessages) {
        els.syncDeleteMessages.checked = state.advancedControls.syncDeleteMessages;
    }
    if (els.syncBlockUsers) {
        els.syncBlockUsers.checked = state.advancedControls.syncBlockUsers;
    }
    if (els.syncTimeoutUsers) {
        els.syncTimeoutUsers.checked = state.advancedControls.syncTimeoutUsers;
    }
    if (els.hideMetrics) {
        els.hideMetrics.checked = state.advancedControls.hideMetrics;
    }
    applyMetricsVisibility();
}

function persistAdvancedControls() {
    const payload = {
        syncDeleteMessages: !!state.advancedControls.syncDeleteMessages,
        syncBlockUsers: !!state.advancedControls.syncBlockUsers,
        syncTimeoutUsers: !!state.advancedControls.syncTimeoutUsers,
        hideMetrics: !!state.advancedControls.hideMetrics
    };
    localStorage.setItem(KICK_ADVANCED_CONTROLS_STORAGE_KEY, JSON.stringify(payload));
}

function applyMetricsVisibility() {
    if (typeof document !== 'undefined' && document.body) {
        document.body.classList.toggle('hide-metrics', !!state.advancedControls.hideMetrics);
    }
}

function normalizeSourceControlPlatform(type) {
    const normalized = typeof type === 'string' ? type.trim().toLowerCase() : '';
    if (normalized === 'youtubeshorts') {
        return 'youtube';
    }
    return normalized;
}

function resolveKickDeleteMessageId(payload = {}) {
    const explicitMessageId = pickFirstString(
        [
            payload.messageId,
            payload.message_id,
            payload.nativeMessageId,
            payload.native_message_id
        ],
        ''
    );
    if (explicitMessageId) {
        return explicitMessageId;
    }
    if (payload.tid !== undefined && payload.tid !== null && payload.tid !== '') {
        return '';
    }
    return pickFirstString([payload.id], '');
}

function isTrustedTabBridgeEvent(event) {
    if (!event || event.source !== window) {
        return false;
    }
    if (event.origin && typeof window !== 'undefined' && window.location && event.origin !== window.location.origin) {
        return false;
    }
    return true;
}

function setChannelSlug(value, options = {}) {
    const { persist = true, source = 'manual', force = false } = options;
    const slug = (value || '').trim();
    if (!slug) return;
    const normalized = normalizeChannel(slug);
    const current = normalizeChannel(state.channelSlug);
    const cameFromQuery = state.channelSlugSource === 'query';
    const sameValue = normalized === current;

    if (!force && sameValue && cameFromQuery && source !== 'query') {
        // Respect explicit query parameter overrides.
        if (persist) persistConfig();
        updateInputsFromState();
        maybeAutoStart();
        return;
    }
    if (!force && cameFromQuery && source !== 'query' && !sameValue) {
        // Keep the query-selected slug in place.
        if (persist) persistConfig();
        updateInputsFromState();
        maybeAutoStart();
        return;
    }

    const changed = !sameValue || force;
    if (changed) {
        if (state.bridge.source || state.bridge.retryTimer || state.bridge.status === 'unauthorized') disconnectBridge();
        pendingBridgeEvents.length = 0;
        if (!sameValue) {
            state.rewardCaptureStartedAt = Date.now();
            state.seenRewardRedemptions.clear();
        }
        state.channelSlug = slug;
        state.channelId = null;
        state.socket.chatroomId = null;
        state.socket.channelId = null;
        state.socket.userId = null;
        state.lastResolvedSlug = '';
        state.autoStart.lastSlug = '';
        resetKickViewerHeartbeatState();
        resetThirdPartyEmoteCache();
        resetChatFeed();
        resetAlertsFeed();
        disconnectPusherSocket();
    } else {
        state.channelSlug = slug; // Preserve original casing.
    }
    state.channelSlugSource = source;

    if (changed) {
        requestThirdPartyEmotes({ force: true });
    } else {
        requestThirdPartyEmotes();
    }

    if (persist) {
        persistConfig();
    }
    updateInputsFromState();
    maybeAutoStart();
    if (changed) {
        disconnectLocalSocket();
    }
    initLocalSocketBridge();
    connectLocalSocket();
    notifyLiteStatus('channel');
}

function loadConfig() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return;
        const parsed = JSON.parse(stored);
        const cfg = sanitizeStoredConfig(parsed);
        if (!cfg || typeof cfg !== 'object') {
            return;
        }
        if (cfg.channelSlug) {
            setChannelSlug(cfg.channelSlug, { persist: false, source: 'storage', force: true });
        } else {
            state.channelSlug = '';
            state.channelSlugSource = '';
        }
        state.customEvents = cfg.customEvents || '';
        if (cfg.siteApiBase) {
            state.socket.siteApiBase = cfg.siteApiBase;
        }
        if (cfg.siteApiProxyBase) {
            state.socket.siteApiProxyBase = cfg.siteApiProxyBase;
        }
        if (typeof cfg.allowProxy === 'boolean') {
            state.socket.allowProxy = cfg.allowProxy;
        }
        if (cfg.chatType) {
            state.chat.type = normalizeKickChatType(cfg.chatType);
        }
        if (cfg.chatroomId) {
            state.socket.chatroomId = String(cfg.chatroomId).trim();
        }
        state.streamInfoCache = sanitizeKickStreamInfoCache(cfg.streamInfoCache);
    } catch (err) {
        console.error('Failed to load Kick config', err);
    }
}

function sanitizeStoredConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') {
        return cfg;
    }
    const sanitized = { ...cfg };
    let changed = false;
    ['clientId', 'clientSecret', 'bridgeUrl', 'redirectUri'].forEach(key => {
        if (Object.prototype.hasOwnProperty.call(sanitized, key)) {
            delete sanitized[key];
            changed = true;
        }
    });
    const streamInfoCache = sanitizeKickStreamInfoCache(sanitized.streamInfoCache);
    if (streamInfoCache) {
        sanitized.streamInfoCache = streamInfoCache;
    } else if (Object.prototype.hasOwnProperty.call(sanitized, 'streamInfoCache')) {
        delete sanitized.streamInfoCache;
        changed = true;
    }
    if (changed) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
        } catch (_) {}
    }
    return sanitized;
}

function initWebhookAlerts() {
    if (kickEditor?.only || isLiteEmbedded()) return;
    const toggle = els.webhookAlerts;
    const subtitle = document.querySelector('#kick-setup .subtitle');
    const defaultSubtitle = subtitle?.textContent;

    function showPreference() {
        if (toggle) toggle.checked = state.bridge.receiveAlerts;
        if (subtitle) subtitle.textContent = state.bridge.receiveAlerts
            ? defaultSubtitle : 'Webhook alerts and backup chat are off. Direct chat is still available.';
    }

    function setAlerts(enabled) {
        if (state.bridge.receiveAlerts === enabled) return;
        state.bridge.receiveAlerts = enabled;
        showPreference();
        if (enabled) {
            // A subscription check can still be running after the feed was closed.
            if (state.autoStart.running && state.channelId) connectBridge();
            else maybeAutoStart();
        } else {
            // Other devices can share the same Kick subscriptions.
            clearSubscriptionRetryTimer();
            state.autoStart.pendingCheck = false;
            state.autoStart.pendingForce = false;
            pendingBridgeEvents.length = 0;
            disconnectBridge();
            updateSocketState();
        }
        updateAuthStatus();
    }

    try {
        state.bridge.receiveAlerts = localStorage.getItem(KICK_WEBHOOK_ALERTS_KEY) !== '0';
    } catch (_) {}
    showPreference();
    if (toggle) {
        toggle.parentElement.classList.remove('hidden');
        toggle.addEventListener('change', () => {
            setAlerts(toggle.checked);
            try {
                localStorage.setItem(KICK_WEBHOOK_ALERTS_KEY, toggle.checked ? '1' : '0');
            } catch (_) {
                log('Could not save the webhook setting for next time.', 'warning');
            }
        });
    }
    window.addEventListener('storage', event => {
        if (event.key === KICK_WEBHOOK_ALERTS_KEY && event.storageArea === localStorage && event.newValue !== null) {
            setAlerts(event.newValue === '1');
        }
    });
}

function loadTokens() {
    try {
        const stored = localStorage.getItem(TOKEN_KEY);
        if (!stored) {
            logKickWs('No stored Kick OAuth tokens found.');
            return;
        }
        const tokens = JSON.parse(stored);
        if (!tokens || !tokens.access_token) {
            logKickWs('Stored Kick OAuth tokens missing access token.', 'warning');
            return;
        }
        state.tokens = tokens;
        syncKickScoutToken();
        logKickWs('Loaded Kick OAuth tokens from storage.');
    } catch (err) {
        console.error('Failed to load Kick tokens', err);
    }
}

function applyUrlParams() {
    try {
        const params = new URLSearchParams(window.location.search);
        const slug =
            params.get('username') ||
            params.get('channel') ||
            params.get('slug') ||
            params.get('channel_slug');
        if (slug) {
            setChannelSlug(slug, { source: 'query', force: true });
        }
        const chatroomId =
            params.get('chatroom_id') ||
            params.get('chatroomid') ||
            params.get('chatroom');
        if (chatroomId) {
            state.socket.chatroomId = String(chatroomId).trim();
        }
        const channelId =
            params.get('channel_id') ||
            params.get('channelid');
        if (channelId) {
            state.socket.channelId = String(channelId).trim();
        }
        const userId =
            params.get('user_id') ||
            params.get('userid');
        if (userId) {
            state.socket.userId = String(userId).trim();
        }
        const siteApiBase =
            params.get('kick_api_base') ||
            params.get('kickapibase') ||
            params.get('kick_site_api');
        if (siteApiBase) {
            state.socket.siteApiBase = String(siteApiBase).trim();
        }
        const siteApiProxyBase =
            params.get('kick_api_proxy') ||
            params.get('kick_proxy_base') ||
            params.get('kick_proxy');
        if (siteApiProxyBase) {
            state.socket.siteApiProxyBase = String(siteApiProxyBase).trim();
        }
        const allowProxy =
            params.get('kick_allow_proxy') ||
            params.get('allow_proxy');
        if (allowProxy !== null) {
            state.socket.allowProxy = !/^(0|false|no|off)$/i.test(String(allowProxy).trim());
        }
    } catch (err) {
        console.error('Failed to parse Kick URL parameters', err);
    }
}

function applyDefaultConfig() {
    try {
        const host = String(window.location.hostname || '').toLowerCase();
        const isOfficialHost =
            host === 'socialstream.ninja' ||
            host === 'beta.socialstream.ninja' ||
            host.endsWith('.socialstream.ninja');
        if (isOfficialHost) {
            state.clientId = DEFAULT_CONFIG.clientId;
        } else if (!state.clientId) {
            state.clientId = DEFAULT_CONFIG.clientId;
        }
    } catch (_) {
        if (!state.clientId) {
            state.clientId = DEFAULT_CONFIG.clientId;
        }
    }
    if (!state.redirectUri) {
        state.redirectUri = window.location.origin + window.location.pathname;
    }
    if (!state.bridgeUrl) {
        state.bridgeUrl = DEFAULT_CONFIG.bridgeUrl;
    }
}

function appendBridgeParam(url, key, value) {
    try {
        const parsed = new URL(url, window.location.href);
        parsed.searchParams.set(key, value);
        return parsed.toString();
    } catch (err) {
        return url;
    }
}

function persistConfig() {
    const cfg = {
        channelSlug: state.channelSlug,
        customEvents: state.customEvents,
        chatType: state.chat?.type || 'user',
        chatroomId: state.socket.chatroomId || '',
        siteApiBase: state.socket.siteApiBase || '',
        siteApiProxyBase: state.socket.siteApiProxyBase || '',
        allowProxy: state.socket.allowProxy !== false,
        streamInfoCache: sanitizeKickStreamInfoCache(state.streamInfoCache)
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

function persistTokens() {
    if (!state.tokens) {
        localStorage.removeItem(TOKEN_KEY);
        syncKickScoutToken();
        logKickWs('Cleared Kick OAuth tokens from storage.');
        return;
    }
    localStorage.setItem(TOKEN_KEY, JSON.stringify(state.tokens));
    syncKickScoutToken();
    logKickWs('Saved Kick OAuth tokens to storage.');
}

function syncKickScoutToken() {
    try {
        if (
            typeof chrome === 'undefined' ||
            !chrome.storage ||
            !chrome.storage.local ||
            typeof chrome.storage.local.set !== 'function'
        ) {
            return;
        }
        const accessToken = typeof state.tokens?.access_token === 'string'
            ? state.tokens.access_token
            : '';
        const expiresAt = Number.isFinite(Number(state.tokens?.expires_at))
            ? Number(state.tokens.expires_at)
            : 0;
        const payload = {
            accessToken,
            expiresAt,
            updatedAt: Date.now()
        };
        chrome.storage.local.set({
            [KICK_SCOUT_TOKEN_STORAGE_KEY]: payload
        }, () => {
            try {
                chrome.runtime?.lastError;
            } catch (_) {}
        });
    } catch (_) {}
}

function requestKickSignOut() {
    if (!window.showOAuthSignOut) return signOut();
    window.showOAuthSignOut('Kick', signOut, () => {
        let saved;
        try { saved = JSON.parse(localStorage.getItem(TOKEN_KEY)); } catch (_) { return null; }
        if (!saved || saved.access_token !== state.tokens?.access_token) return null;
        return {
            accessToken: saved.access_token,
            refreshToken: saved.refresh_token || undefined,
            hosted: state.clientId === DEFAULT_CONFIG.clientId && getBridgeBaseUrl() === new URL(DEFAULT_CONFIG.bridgeUrl).origin
        };
    });
}

function signOut() {
    disconnectBridge();
    void disconnectLocalSocket();
    clearPendingKickChatEchoes();
    resetAlertsFeed();
    resetKickViewerHeartbeatState();
    state.bridge.chatroomCacheWriteDisabled = false;
    // Clear tokens
    state.tokens = null;
    state.authUser = null;
    if (state.refreshTimer) {
        clearTimeout(state.refreshTimer);
        state.refreshTimer = null;
    }
    persistTokens();
    // Update UI
    updateAuthStatus();
    if (els.subscriptionSummary) {
        els.subscriptionSummary.textContent = 'Subscriptions pending';
        els.subscriptionSummary.className = 'status-chip warning';
    }
    log('Signed out of Kick.');
}

function persistEventTypesCache() {
    try {
        const payload = {
            types: Array.isArray(cachedEventTypes) ? cachedEventTypes : [],
            timestamp: cachedEventTypesFetchedAt || Date.now(),
            unavailableUntil: state.eventTypesUnavailable ? eventTypesUnavailableUntil : 0
        };
        localStorage.setItem(EVENT_TYPES_CACHE_KEY, JSON.stringify(payload));
    } catch (err) {
        console.warn('Failed to persist Kick event type cache', err);
    }
}

function setCachedEventTypes(list) {
    cachedEventTypes = Array.isArray(list) ? list : [];
    cachedEventTypesFetchedAt = Date.now();
    eventTypesUnavailableUntil = 0;
    state.eventTypesUnavailable = false;
    persistEventTypesCache();
}

function markEventTypesUnavailable() {
    const now = Date.now();
    if (!Array.isArray(cachedEventTypes)) {
        cachedEventTypes = [];
    }
    cachedEventTypesFetchedAt = now;
    state.eventTypesUnavailable = true;
    eventTypesUnavailableUntil = now + EVENT_TYPES_UNAVAILABLE_COOLDOWN_MS;
    persistEventTypesCache();
}

function loadEventTypesCache() {
    state.eventTypesUnavailable = false;
    eventTypesUnavailableUntil = 0;
    try {
        const stored = localStorage.getItem(EVENT_TYPES_CACHE_KEY);
        if (!stored) return;
        const payload = JSON.parse(stored);
        if (payload && typeof payload === 'object') {
            if (Array.isArray(payload.types)) {
                cachedEventTypes = payload.types;
            }
            if (typeof payload.timestamp === 'number') {
                cachedEventTypesFetchedAt = payload.timestamp;
            }
            if (
                typeof payload.unavailableUntil === 'number' &&
                payload.unavailableUntil > Date.now()
            ) {
                state.eventTypesUnavailable = true;
                eventTypesUnavailableUntil = payload.unavailableUntil;
            }
        }
    } catch (err) {
        console.warn('Failed to load Kick event type cache', err);
    }
}

function updateInputsFromState() {
    if (kickAutoBan) kickAutoBan.refresh();
    refreshKickModeration?.();
    if (els.channelInput) {
        const nextValue = state.channelSlug || '';
        const currentValue = els.channelInput.value || '';
        const isFocused = document.activeElement === els.channelInput;
        if (!isFocused || !currentValue || normalizeChannel(currentValue) === normalizeChannel(state.channelSlug)) {
            els.channelInput.value = nextValue;
        }
    }
    if (els.channelLabel) {
        if (state.channelSlug) {
            const name = state.channelName || state.channelSlug;
            const slug = state.channelSlug;
            if (isTextOnlyMode()) {
                const label = slug && slug.toLowerCase() !== name.toLowerCase()
                    ? `Channel: ${name} (@${slug})`
                    : `Channel: ${name}`;
                els.channelLabel.textContent = label;
            } else {
                const safeName = escapeHtml(name);
                const safeSlug = escapeHtml(slug);
                const showSlug = safeSlug && safeSlug.toLowerCase() !== safeName.toLowerCase();
                els.channelLabel.innerHTML = `Channel: <span class="status-emphasis">${safeName}</span>${showSlug ? ` <span class="status-subtle">(@${safeSlug})</span>` : ''}`;
            }
        } else {
            if (isTextOnlyMode()) {
                els.channelLabel.textContent = 'Channel: —';
            } else {
                els.channelLabel.innerHTML = 'Channel: <span class="status-subtle">—</span>';
            }
        }
    }
    if (els.chatType) {
        const normalizedType = normalizeKickChatType(state.chat?.type);
        state.chat.type = normalizedType;
        els.chatType.value = normalizedType;
    }
    if (els.chatStatus) {
        els.chatStatus.textContent = '';
    }
    updateKickAdminControlHint();
}

async function connectSelectedKickChannel(options = {}) {
    const { forceAutoStart = false } = options;
    const authIdentity = getAuthenticatedKickChannelIdentity();
    if (!state.channelSlug && authIdentity.slug) {
        setChannelSlug(authIdentity.slug, { source: 'profile' });
    }
    if (!state.channelSlug) {
        log('Enter a Kick channel or sign in first.', 'warning');
        return false;
    }
    if (!state.socket.chatroomId || !state.socket.channelId) {
        await resolveChannelForPusher();
    }
    connectPusherSocket();
    if (state.tokens?.access_token && !isTokenExpired()) {
        await maybeAutoStart(forceAutoStart);
    }
    return Boolean(state.socket.chatroomId || state.channelId || state.bridge.status === 'connected');
}

function resolveAuthIdentity() {
    const fallbackProfile = extractProfileFromTokens();
    const candidates = [state.authUser, state.tokens?.profile, fallbackProfile];
    for (const profile of candidates) {
        if (!profile || typeof profile !== 'object') continue;
        const displayName = pickFirstString(
            [
                profile.display_name,
                profile.displayName,
                profile.name,
                profile.username,
                profile.user?.display_name,
                profile.user?.username
            ],
            ''
        );
        const username = pickFirstString(
            [
                profile.username,
                profile.slug,
                profile.user?.username,
                profile.user?.slug,
                state.channelSlug
            ],
            ''
        );
        if (displayName || username) {
            return {
                displayName: displayName || username || '',
                username: username || ''
            };
        }
    }
    return null;
}

// Account authorization and chat transport are independent. A later OAuth or
// bridge update must not overwrite a working public Pusher chat connection.
function notifyKickCaptureStatus(payload = {}) {
    const socketStatus = state.socket?.status || 'disconnected';
    const bridgeStatus = state.bridge?.status || 'disconnected';
    const pusherUp = state.socket?.pusherStatus === 'connected';
    let status;
    let message;
    if (pusherUp || socketStatus === 'connected' || bridgeStatus === 'connected') {
        status = 'connected';
        message = pusherUp ? 'Kick chat connected via Pusher' : socketStatus === 'connected' ? 'Kick chat connected' : 'Connected to Kick bridge';
    } else if (socketStatus === 'connecting' || bridgeStatus === 'connecting') {
        status = 'connecting';
        message = 'Connecting to Kick chat';
    } else if (socketStatus === 'error') {
        status = 'error';
        message = payload.error || state.socket?.lastError || 'Kick chat connection failed';
    } else {
        status = 'disconnected';
        message = state.channelSlug ? 'Kick chat disconnected' : 'Choose a Kick channel to start chat';
    }
    const key = `${status}:${message}`;
    if (key === lastCaptureNotifyKey) return;
    lastCaptureNotifyKey = key;
    notifyApp({ wssStatus: { platform: WSS_PLATFORM, status, message } });
}

function updateAuthStatus() {
    if (kickAutoBan) kickAutoBan.refresh();
    refreshKickModeration?.();
    if (!els.authState) return;
    const authed = state.tokens?.access_token && !isTokenExpired();
    const waitingForRefresh = !authed
        && !!state.tokens?.access_token
        && !!state.tokens?.refresh_token
        && !!state.refreshPromise;
    const identity = authed ? resolveAuthIdentity() : null;
    if (authed && identity) {
        const safeDisplay = escapeHtml(identity.displayName || identity.username || '');
        const username = identity.username && identity.username.toLowerCase() !== (identity.displayName || '').toLowerCase()
            ? identity.username
            : '';
        const safeUsername = username ? escapeHtml(username) : '';
        if (isTextOnlyMode()) {
            const label = username
                ? `Signed in as ${identity.displayName || identity.username} (@${username})`
                : `Signed in as ${identity.displayName || identity.username}`;
            els.authState.textContent = label;
        } else {
            els.authState.innerHTML = `Signed in as <span class="status-emphasis">${safeDisplay}</span>${safeUsername ? ` <span class="status-subtle">(@${safeUsername})</span>` : ''}`;
        }
    } else {
        els.authState.textContent = authed ? 'Signed in' : (waitingForRefresh ? 'Refreshing sign-in...' :
            kickEditor?.only ? 'Not signed in' : 'OAuth not connected (optional for chat)');
    }
    els.authState.className = authed ? 'status-chip' : 'status-chip warning';
    // Hide auth-dependent status chips when not signed in
    if (els.subscriptionSummary) {
        els.subscriptionSummary.style.display = authed && state.bridge.receiveAlerts ? '' : 'none';
    }
    if (els.bridgeState) {
        els.bridgeState.style.display = authed && state.bridge.receiveAlerts ? '' : 'none';
    }
    // Show/hide sign in and sign out buttons based on auth state
    if (els.startAuth) {
        els.startAuth.style.display = authed ? 'none' : '';
    }
    if (els.signOut) {
        els.signOut.style.display = authed ? '' : 'none';
    }
    const authMethodSelector = document.getElementById('auth-method-selector');
    if (authMethodSelector) {
        const showSelector = !authed && isElectronEnvironment();
        authMethodSelector.classList.toggle('hidden', !showSelector);
    }
    notifyKickCaptureStatus();
    updateKickAdminControlHint();
    notifyLiteStatus('auth');
}

function bindEvents() {
    bindKickModeration();
    // Auth method selector setup
    const authMethodSelector = document.getElementById('auth-method-selector');
    const isElectron = isElectronEnvironment();
    if (authMethodSelector && isElectron) {
        const savedMethod = getPreferredKickAuthMethod();
        try {
            localStorage.setItem('kickAuthMethod', savedMethod);
        } catch (_) {}
        const radios = authMethodSelector.querySelectorAll('input[name="kick-auth-method"]');
        radios.forEach(radio => {
            radio.checked = radio.value === savedMethod;
            radio.addEventListener('change', function() {
                localStorage.setItem('kickAuthMethod', normalizeKickAuthMethod(this.value));
            });
        });
    }

    if (els.startAuth) {
        logKickWs('Binding sign-in click handler.');
        els.startAuth.addEventListener('click', () => {
            logKickWs('Sign-in click event captured.');
            startAuthFlow();
        });
    } else {
        logKickWs('Sign-in button not found in DOM.', 'warning');
    }
    if (els.signOut) {
        els.signOut.addEventListener('click', requestKickSignOut);
    }
    const handleChannelConnect = () => {
        const inputSlug = els.channelInput ? els.channelInput.value.trim() : '';
        const authIdentity = getAuthenticatedKickChannelIdentity();
        const targetSlug = inputSlug || state.channelSlug || authIdentity.slug || '';
        if (!targetSlug) {
            log('Enter a Kick channel or sign in first.', 'warning');
            return;
        }
        const forceSet =
            state.channelSlugSource === 'query' &&
            normalizeChannel(targetSlug) !== normalizeChannel(state.channelSlug);
        setChannelSlug(targetSlug, {
            source: inputSlug ? 'manual' : 'profile',
            force: forceSet
        });
        connectSelectedKickChannel({ forceAutoStart: true }).catch((err) => {
            console.error('Failed to connect Kick channel', err);
            log(`Unable to connect Kick channel: ${err?.message || err}`, 'error');
        });
    };
    if (els.connectChannel) {
        els.connectChannel.addEventListener('click', handleChannelConnect);
    }
    if (els.channelInput) {
        els.channelInput.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            handleChannelConnect();
        });
    }
    if (els.syncDeleteMessages) {
        els.syncDeleteMessages.addEventListener('change', () => {
            state.advancedControls.syncDeleteMessages = !!els.syncDeleteMessages.checked;
            persistAdvancedControls();
        });
    }
    if (els.syncBlockUsers) {
        els.syncBlockUsers.addEventListener('change', () => {
            state.advancedControls.syncBlockUsers = !!els.syncBlockUsers.checked;
            persistAdvancedControls();
        });
    }
    if (els.syncTimeoutUsers) {
        els.syncTimeoutUsers.addEventListener('change', () => {
            state.advancedControls.syncTimeoutUsers = !!els.syncTimeoutUsers.checked;
            persistAdvancedControls();
        });
    }
    if (els.hideMetrics) {
        els.hideMetrics.addEventListener('change', () => {
            state.advancedControls.hideMetrics = !!els.hideMetrics.checked;
            persistAdvancedControls();
            applyMetricsVisibility();
        });
    }
    if (els.refreshStreamInfo) {
        els.refreshStreamInfo.addEventListener('click', () => {
            setKickStreamDetailsStatus('Loading...');
            refreshKickStreamInfo().then((channel) => {
                if (channel) {
                    setKickStreamDetailsStatus('Refreshed.', 'success');
                } else {
                    setKickStreamDetailsStatus('Sign-in changed. Try again.', 'error');
                }
            }).catch((err) => {
                console.error('Failed to refresh Kick stream info', err);
                log(`Unable to refresh stream info: ${err.message}`, 'warning');
                setKickStreamDetailsStatus(`Could not load details: ${describeKickStreamDetailsError(err)}`, 'error');
            });
        });
    }
    if (els.updateStreamInfo) {
        els.updateStreamInfo.addEventListener('click', () => {
            setKickStreamDetailsStatus('Saving...');
            const saving = kickEditor ? kickEditor.saveLocal(updateKickStreamInfoFromInputs) : updateKickStreamInfoFromInputs();
            saving.then(confirmed => {
                if (confirmed) setKickStreamDetailsStatus(kickEditor?.snapshot()?.kickUpdate?.message || 'Details saved.', 'success');
                else setKickStreamDetailsStatus('Kick did not confirm the changes. Reload to check.', 'error');
            }).catch((err) => {
                console.error('Failed to update Kick stream info', err);
                log(`Unable to update stream info: ${err.message}`, 'error');
                setKickStreamDetailsStatus(err.uncertain ? 'Save unconfirmed. Reload to check.' :
                    `Not saved: ${describeKickStreamDetailsError(err)}`, 'error');
            });
        });
    }
    if (els.chatType) {
        els.chatType.addEventListener('change', () => {
            state.chat.type = normalizeKickChatType(els.chatType.value);
            els.chatType.value = state.chat.type;
            persistConfig();
        });
    }
    if (els.sendChat) {
        els.sendChat.addEventListener('click', sendChatMessage);
    }
    if (els.chatMessage) {
        const handleChatKeydown = (event) => {
            if (event.key !== 'Enter') return;
            if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
                return;
            }
            event.preventDefault();
            sendChatMessage();
        };
        els.chatMessage.addEventListener('keydown', handleChatKeydown);
    }
}

function getBridgeBaseUrl() {
    const candidate = (state.bridgeUrl && state.bridgeUrl.trim()) || DEFAULT_CONFIG.bridgeUrl;
    try {
        const parsed = new URL(candidate, window.location.href);
        return `${parsed.protocol}//${parsed.host}`;
    } catch (err) {
        try {
            return `${window.location.protocol}//${window.location.host}`;
        } catch (_) {
            return 'https://kick-bridge.socialstream.ninja';
        }
    }
}

function isElectronEnvironment() {
    // Check for ssapp URL parameter (set by ssapp when creating WSS windows)
    // This is backwards compatible - older ssapp versions won't set the param,
    // but will still work via the ninjafy check for full preload scenarios
    const urlParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const isSsappViaParam = urlParams.has('ssapp') || hashParams.has('ssapp');
    const hasNinjafyOAuth = window.ninjafy && typeof window.ninjafy.startKickOAuth === 'function';
    const hasSsappOAuth = window.__ssapp && typeof window.__ssapp.startKickOAuth === 'function';

    return isSsappViaParam || hasNinjafyOAuth || hasSsappOAuth;
}

function supportsLocalSocket() {
    return !!(window.ninjafy && typeof window.ninjafy.startKickWebSocket === 'function');
}

function parseViewerCountCandidate(candidate) {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
        return Math.max(0, Math.floor(candidate));
    }
    if (typeof candidate === 'string') {
        const digits = candidate.replace(/[^0-9]/g, '');
        if (!digits) {
            return null;
        }
        const parsed = parseInt(digits, 10);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
    }
    return null;
}

function extractKickViewerCount(payload) {
    if (!payload || typeof payload !== 'object') {
        return null;
    }
    const viewerCountCandidates = [
        payload?.number_viewers,
        payload?.viewer_count,
        payload?.viewers,
        payload?.viewerCount,
        payload?.concurrent_viewers,
        payload?.concurrent,
        payload?.data?.number_viewers,
        payload?.data?.viewer_count,
        payload?.data?.viewers,
        payload?.meta?.viewer_count,
        payload?.meta?.viewers,
        payload?.summary?.viewer_count,
        payload?.summary?.viewers,
        payload?.channel?.viewer_count,
        payload?.channel?.viewers_count,
        payload?.channel?.viewers,
        payload?.livestream?.number_viewers,
        payload?.livestream?.viewer_count,
        payload?.livestream?.viewers,
        payload?.stream?.number_viewers,
        payload?.stream?.viewer_count,
        payload?.stream?.viewers,
        payload?.data?.livestream?.number_viewers,
        payload?.data?.livestream?.viewer_count,
        payload?.data?.livestream?.viewers
    ];
    for (const candidate of viewerCountCandidates) {
        const normalized = parseViewerCountCandidate(candidate);
        if (normalized != null) {
            return normalized;
        }
    }
    return null;
}

function extractKickLiveFlag(payload) {
    if (!payload || typeof payload !== 'object') {
        return null;
    }
    const liveCandidates = [
        payload?.is_live,
        payload?.isLive,
        payload?.online,
        payload?.status,
        payload?.stream_status,
        payload?.data?.is_live,
        payload?.data?.isLive,
        payload?.data?.online,
        payload?.data?.status,
        payload?.data?.stream_status,
        payload?.livestream?.is_live,
        payload?.livestream?.isLive,
        payload?.livestream?.online,
        payload?.livestream?.status,
        payload?.stream?.is_live,
        payload?.stream?.isLive,
        payload?.stream?.online,
        payload?.stream?.status,
        payload?.data?.livestream?.is_live,
        payload?.data?.livestream?.isLive,
        payload?.data?.livestream?.online,
        payload?.data?.livestream?.status
    ];
    for (const candidate of liveCandidates) {
        if (typeof candidate === 'boolean') {
            return candidate;
        }
        if (typeof candidate === 'number') {
            if (candidate === 1) return true;
            if (candidate === 0) return false;
        }
        if (typeof candidate === 'string') {
            const value = candidate.trim().toLowerCase();
            if (!value) {
                continue;
            }
            if (['live', 'online', 'started', 'active', 'on'].includes(value)) {
                return true;
            }
            if (['offline', 'ended', 'stopped', 'inactive', 'off'].includes(value)) {
                return false;
            }
        }
    }
    return null;
}

function isKickViewerTransportConnected() {
    return state.bridge?.status === 'connected' || state.socket?.status === 'connected';
}

function shouldTrackKickViewerCount() {
    return (
        isSettingEnabled('showviewercount') ||
        isSettingEnabled('hypemode')
    );
}

function shouldRunKickViewerHeartbeat() {
    if (!state.channelSlug) {
        return false;
    }
    if (!shouldTrackKickViewerCount()) {
        return false;
    }
    if (!isKickViewerTransportConnected()) {
        return false;
    }
    // Keep polling even when we believe the channel is offline so viewer state
    // can recover for channels where live-status events are not available.
    return true;
}

function logKickViewerDebug(message, level = 'info') {
    logKickWs(`[Viewer] ${message}`, level);
}

function updateKickViewerCountDisplay(count) {
    if (!els.viewerCount) {
        return;
    }
    if (!Number.isFinite(count)) {
        els.viewerCount.textContent = 'Viewers: —';
        els.viewerCount.className = 'status-chip warning';
        return;
    }
    const normalizedCount = Math.max(0, Math.floor(count));
    els.viewerCount.textContent = `Viewers: ${normalizedCount}`;
    els.viewerCount.className = normalizedCount > 0 ? 'status-chip' : 'status-chip warning';
}

function emitKickViewerUpdate(count) {
    const normalizedCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
    kickViewerHeartbeat.lastKnownCount = normalizedCount;
    kickViewerHeartbeat.hasKnownCount = true;
    kickViewerHeartbeat.lastSentAt = Date.now();
    updateKickViewerCountDisplay(normalizedCount);
    if (shouldTrackKickViewerCount()) {
        pushMessage({
            type: 'kick',
            event: 'viewer_update',
            meta: normalizedCount
        });
    }
    return normalizedCount;
}

async function fetchKickViewerSnapshot() {
    const slugInput = state.channelSlug?.trim();
    if (!slugInput) {
        logKickViewerDebug('Snapshot skipped: missing channel slug.', 'warning');
        return null;
    }
    const hasAuth = !!state.tokens?.access_token;
    let fallbackSnapshot = null;

    // --- Authenticated paths (official API via apiFetch) ---
    if (hasAuth) {
        const slugLower = normalizeChannel(slugInput);
        if (slugLower) {
            try {
                const channel = await fetchKickChannelBySlug(slugLower, { debugContext: 'viewer channel lookup' });
                if (channel && typeof channel === 'object') {
                    const viewerCount = extractKickViewerCount(channel);
                    const isLive = extractKickLiveFlag(channel);
                    if (viewerCount != null || typeof isLive === 'boolean') {
                        logKickViewerDebug(
                            `Snapshot via channel @${slugLower}: viewers=${viewerCount != null ? viewerCount : 'null'}, live=${typeof isLive === 'boolean' ? isLive : 'null'}.`
                        );
                        return { viewerCount, isLive };
                    }
                    logKickViewerDebug(`Channel snapshot for @${slugLower} had no viewer/live fields.`, 'warning');
                }
            } catch (err) {
                const status = getKickApiErrorStatus(err);
                if (!(status === 400 || status === 401 || status === 403 || status === 404 || status === 405 || status === 501)) {
                    throw err;
                }
                logKickViewerDebug(
                    `Channel snapshot failed for @${slugLower}: status=${status || 'unknown'} error=${err?.message || err}.`,
                    'warning'
                );
            }
        }
        const broadcasterUserId = normalizeKickNumericId(state.channelId);
        if (broadcasterUserId != null) {
            try {
                const livestream = await fetchKickLivestreamByBroadcasterId(broadcasterUserId);
                if (livestream && typeof livestream === 'object') {
                    const viewerCount = extractKickViewerCount(livestream);
                    const isLive = extractKickLiveFlag(livestream);
                    logKickViewerDebug(
                        `Snapshot via livestream id=${broadcasterUserId}: viewers=${viewerCount != null ? viewerCount : 'null'}, live=${typeof isLive === 'boolean' ? isLive : 'null'}.`
                    );
                    return { viewerCount, isLive };
                }
                fallbackSnapshot = { viewerCount: 0, isLive: null };
                logKickViewerDebug(`Livestream snapshot empty for broadcaster id=${broadcasterUserId}; using fallback snapshot.`, 'warning');
            } catch (err) {
                const status = getKickApiErrorStatus(err);
                if (status === 400 || status === 401 || status === 403 || status === 404 || status === 405 || status === 501) {
                    logKickViewerDebug(
                        `Livestream snapshot failed for id=${broadcasterUserId}: status=${status || 'unknown'} error=${err?.message || err}.`,
                        'warning'
                    );
                } else {
                    throw err;
                }
            }
        }
    }

    // --- Unauthenticated fallback: bridge lookup with viewer data ---
    if (!fallbackSnapshot) {
        const slugLower = normalizeChannel(slugInput);
        if (slugLower) {
            try {
                const base = getBridgeBaseUrl();
                const resp = await fetch(
                    `${base}/kick/lookup?slug=${encodeURIComponent(slugLower)}&include_viewer=1`
                );
                if (resp.ok) {
                    const data = await resp.json();
                    const viewerCount = typeof data?.viewer_count === 'number' ? data.viewer_count : null;
                    const isLive = typeof data?.is_live === 'boolean' ? data.is_live : null;
                    if (viewerCount != null || isLive != null) {
                        logKickViewerDebug(
                            `Snapshot via bridge @${slugLower}: viewers=${viewerCount != null ? viewerCount : 'null'}, live=${isLive != null ? isLive : 'null'}.`
                        );
                        return { viewerCount, isLive };
                    }
                }
            } catch (err) {
                logKickViewerDebug(`Bridge viewer lookup failed: ${err?.message || err}`, 'warning');
            }
        }
    }

    if (!fallbackSnapshot) {
        logKickViewerDebug(`No viewer snapshot available for @${slugInput}.`, 'warning');
    }
    return fallbackSnapshot;
}

async function sendKickViewerHeartbeat(reason = 'interval') {
    const slug = (state.channelSlug || '').trim() || '(none)';
    const transportConnected = isKickViewerTransportConnected();
    if (!shouldRunKickViewerHeartbeat()) {
        logKickViewerDebug(
            `Heartbeat skipped (${reason}): slug=${slug}, transportConnected=${transportConnected}, socket=${state.socket?.status || 'unknown'}, bridge=${state.bridge?.status || 'unknown'}.`
        );
        return;
    }
    if (kickViewerHeartbeat.pollInFlight) {
        logKickViewerDebug(`Heartbeat skipped (${reason}): poll already in flight.`, 'warning');
        return;
    }
    kickViewerHeartbeat.attemptSeq += 1;
    kickViewerHeartbeat.lastAttemptAt = Date.now();
    const attemptId = kickViewerHeartbeat.attemptSeq;
    logKickViewerDebug(
        `Heartbeat attempt #${attemptId} start (${reason}): slug=${slug}, channelId=${state.channelId || 'null'}, hasKnown=${kickViewerHeartbeat.hasKnownCount}, lastKnown=${kickViewerHeartbeat.lastKnownCount}.`
    );
    kickViewerHeartbeat.pollInFlight = true;
    try {
        let nextViewerCount = null;
        const snapshot = await fetchKickViewerSnapshot();
        if (snapshot) {
            if (typeof snapshot.isLive === 'boolean') {
                kickViewerHeartbeat.isLive = snapshot.isLive;
            }
            if (snapshot.viewerCount != null) {
                nextViewerCount = snapshot.viewerCount;
            } else if (kickViewerHeartbeat.isLive === false) {
                nextViewerCount = 0;
            }
            logKickViewerDebug(
                `Heartbeat attempt #${attemptId} snapshot: viewers=${snapshot.viewerCount != null ? snapshot.viewerCount : 'null'}, live=${typeof snapshot.isLive === 'boolean' ? snapshot.isLive : 'null'}.`
            );
        } else {
            logKickViewerDebug(`Heartbeat attempt #${attemptId} snapshot: none returned.`, 'warning');
        }
        if (nextViewerCount == null) {
            if (kickViewerHeartbeat.hasKnownCount) {
                nextViewerCount = kickViewerHeartbeat.lastKnownCount;
                logKickViewerDebug(`Heartbeat attempt #${attemptId} using cached viewers=${nextViewerCount}.`);
            } else {
                logKickViewerDebug(`Heartbeat attempt #${attemptId} has no viewer count yet; waiting for first successful snapshot.`, 'warning');
                return;
            }
        }
        emitKickViewerUpdate(nextViewerCount);
        kickViewerHeartbeat.lastSuccessAt = Date.now();
        logKickViewerDebug(`Heartbeat attempt #${attemptId} emitted viewers=${nextViewerCount}.`);
    } catch (err) {
        const now = Date.now();
        if (!kickViewerHeartbeat.lastPollErrorAt || now - kickViewerHeartbeat.lastPollErrorAt > 120000) {
            kickViewerHeartbeat.lastPollErrorAt = now;
            logKickWs(`Viewer heartbeat fallback (${reason}): ${err?.message || err}`, 'warning');
        }
        logKickViewerDebug(`Heartbeat attempt #${attemptId} failed: ${err?.message || err}`, 'warning');
        if (kickViewerHeartbeat.hasKnownCount) {
            emitKickViewerUpdate(kickViewerHeartbeat.lastKnownCount);
            logKickViewerDebug(`Heartbeat attempt #${attemptId} emitted cached viewers=${kickViewerHeartbeat.lastKnownCount}.`, 'warning');
        } else {
            logKickViewerDebug(`Heartbeat attempt #${attemptId} has no cached viewers after failure.`, 'warning');
        }
    } finally {
        kickViewerHeartbeat.pollInFlight = false;
        if (!shouldRunKickViewerHeartbeat()) {
            syncKickViewerHeartbeat(false);
        }
    }
}

function syncKickViewerHeartbeat(emitZeroOnStop = false) {
    const transportConnected = isKickViewerTransportConnected();
    if (transportConnected) {
        kickViewerHeartbeat.hadConnectedTransport = true;
    }
    const shouldRun = shouldRunKickViewerHeartbeat();
    if (shouldRun) {
        if (!kickViewerHeartbeat.intervalId) {
            logKickViewerDebug(`Starting viewer heartbeat interval (${KICK_VIEWER_HEARTBEAT_INTERVAL_MS}ms).`);
            kickViewerHeartbeat.intervalId = setInterval(() => {
                void sendKickViewerHeartbeat('interval');
            }, KICK_VIEWER_HEARTBEAT_INTERVAL_MS);
        }
        if (
            !kickViewerHeartbeat.lastSentAt ||
            (Date.now() - kickViewerHeartbeat.lastSentAt) >= KICK_VIEWER_HEARTBEAT_INTERVAL_MS
        ) {
            logKickViewerDebug('Requesting immediate viewer heartbeat run.');
            void sendKickViewerHeartbeat('start');
        }
        return;
    }

    if (kickViewerHeartbeat.intervalId) {
        clearInterval(kickViewerHeartbeat.intervalId);
        kickViewerHeartbeat.intervalId = null;
        logKickViewerDebug('Stopped viewer heartbeat interval.');
    }

    if (emitZeroOnStop && !transportConnected) {
        const hadSession = kickViewerHeartbeat.hadConnectedTransport || kickViewerHeartbeat.hasKnownCount;
        const now = Date.now();
        const shouldEmitDisconnectZero =
            hadSession &&
            (
                !kickViewerHeartbeat.lastSentAt ||
                (now - kickViewerHeartbeat.lastSentAt) > KICK_VIEWER_DISCONNECT_EMIT_DEBOUNCE_MS ||
                kickViewerHeartbeat.lastKnownCount !== 0
            );
        if (shouldEmitDisconnectZero) {
            emitKickViewerUpdate(0);
            logKickViewerDebug('Emitted viewers=0 due to transport disconnect.');
        }
        kickViewerHeartbeat.hadConnectedTransport = false;
        // Disconnect means unknown state; allow heartbeat to resume on reconnect.
        kickViewerHeartbeat.isLive = null;
    }
}

function resetKickViewerHeartbeatState() {
    if (kickViewerHeartbeat.intervalId) {
        clearInterval(kickViewerHeartbeat.intervalId);
        kickViewerHeartbeat.intervalId = null;
    }
    kickViewerHeartbeat.pollInFlight = false;
    kickViewerHeartbeat.lastKnownCount = 0;
    kickViewerHeartbeat.hasKnownCount = false;
    kickViewerHeartbeat.hadConnectedTransport = false;
    kickViewerHeartbeat.isLive = null;
    kickViewerHeartbeat.lastSentAt = 0;
    kickViewerHeartbeat.lastPollErrorAt = 0;
    kickViewerHeartbeat.attemptSeq = 0;
    kickViewerHeartbeat.lastAttemptAt = 0;
    kickViewerHeartbeat.lastSuccessAt = 0;
    updateKickViewerCountDisplay(null);
}

function updateCompactChatState() {
    if (kickAutoBan) kickAutoBan.refresh();
    refreshKickModeration?.();
    if (!els.socketState) return;
    const connected = state.socket.pusherStatus === 'connected'
        || (supportsLocalSocket() && state.socket.status === 'connected')
        || (state.bridge.status === 'connected' && !state.bridge.chatDisabled);
    // The compact layout also reads this across extension isolated worlds.
    els.socketState.setAttribute('data-connected', connected ? 'true' : 'false');
}

function updateSocketState(payload = {}) {
    updateCompactChatState();
    notifyKickCaptureStatus(payload);
    syncKickViewerHeartbeat(true);
    if (!els.socketState) return;
    els.socketState.style.display = '';
    const status = state.socket?.status || 'disconnected';
    const pusherUp = state.socket.pusherStatus === 'connected';
    const localUp = supportsLocalSocket() && status === 'connected' && !pusherUp;
    const bridgeChat = state.bridge.status === 'connected' && !state.bridge.chatDisabled;
    let transport = '';
    if (pusherUp) transport = 'Pusher';
    else if (localUp) transport = 'Electron';
    else if (bridgeChat) transport = 'Bridge';
    let label = 'Chat socket disconnected';
    let className = 'status-chip danger';
    if (status === 'connected') {
        label = transport ? `Chat: ${transport}` : 'Chat socket connected';
        className = 'status-chip';
    } else if (status === 'connecting') {
        label = 'Chat socket connecting';
        className = 'status-chip warning';
    } else if (status === 'error') {
        label = state.socket.pusherConfigError ? 'Kick settings outdated; retrying' : 'Chat socket error';
        className = 'status-chip danger';
    } else if (status === 'disconnected') {
        if (bridgeChat) {
            label = 'Chat: Bridge';
            className = 'status-chip';
        } else {
            label = 'Chat socket disconnected';
            className = 'status-chip danger';
        }
    }
    els.socketState.textContent = label;
    els.socketState.title = status === 'error' ? state.socket.pusherConfigError : '';
    els.socketState.className = className;

    if (status !== lastSocketNotifyStatus) {
        lastSocketNotifyStatus = status;
        if (status === 'error') {
            log(`Chat socket error: ${payload.error || state.socket?.lastError || 'Unknown error'}`, 'error');
        } else {
            log(`Chat socket ${status}.`);
        }
    }
}

function handleLocalSocketStatus(payload) {
    if (!payload || typeof payload !== 'object') return;
    const previousStatus = state.socket.status;
    const previousError = state.socket.lastError;
    if (state.socket.connectionId && payload.connectionId && payload.connectionId !== state.socket.connectionId) {
        return;
    }
    if (payload.connectionId && !state.socket.connectionId) {
        state.socket.connectionId = payload.connectionId;
    }
    state.socket.status = payload.status || state.socket.status || 'disconnected';
    const rawError = payload.error ?? payload.reason ?? '';
    const errorText = (rawError && typeof rawError === 'object')
        ? (rawError.message || JSON.stringify(rawError))
        : rawError;
    const isWaitingIdentifiersError = typeof errorText === 'string' && errorText.trim() === 'waiting_identifiers';
    if (state.socket.status === 'connected' || state.socket.status === 'connecting' || isWaitingIdentifiersError) {
        state.socket.lastError = '';
    } else if (errorText) {
        state.socket.lastError = errorText;
    }
    if (payload.chatroomId != null) state.socket.chatroomId = payload.chatroomId;
    if (payload.channelId != null) state.socket.channelId = payload.channelId;
    if (payload.userId != null) state.socket.userId = payload.userId;
    const detail = state.socket.lastError || '';
    if (state.socket.status !== previousStatus || (detail && detail !== previousError)) {
        const suffix = detail ? `: ${detail}` : '';
        const level = state.socket.status === 'error' ? 'error' : (detail ? 'warning' : 'info');
        logKickWs(`Status ${state.socket.status}${suffix}`, level);
    }
    updateSocketState(payload);
    if (state.socket.status === 'connected' && previousStatus !== 'connected') {
        logKickViewerDebug('Socket connected, requesting immediate viewer snapshot.');
        void sendKickViewerHeartbeat('socket_connected');
    }
}

function handleLocalSocketEvent(packet) {
    if (!packet || typeof packet !== 'object') return;
    if (state.socket.connectionId && packet.connectionId && packet.connectionId !== state.socket.connectionId) {
        return;
    }
    const now = Date.now();
    const type = packet.type || packet.body?.event || 'event';
    if (type === 'chat.message.sent') {
        state.socket.lastChatEventAt = now;
    }
    if (type !== 'chat.message.sent' && (kickWsEventLogCount < 5 || now - kickWsLastEventLogAt > 15000)) {
        kickWsEventLogCount += 1;
        kickWsLastEventLogAt = now;
        logKickWs(`Event received: ${type}.`);
    }
    handleBridgeEvent(packet);
}

function initLocalSocketBridge() {
    if (socketBridgeInitialized) return;
    socketBridgeInitialized = true;
    if (!supportsLocalSocket()) {
        logKickWs('Local socket bridge unavailable (ninjafy missing).', 'warning');
        return;
    }
    logKickWs('Local socket bridge initialized.');

    try {
        if (typeof window.ninjafy.onKickWsStatus === 'function') {
            window.ninjafy.onKickWsStatus(handleLocalSocketStatus);
        }
        if (typeof window.ninjafy.onKickWsEvent === 'function') {
            window.ninjafy.onKickWsEvent(handleLocalSocketEvent);
        }
    } catch (err) {
        console.error('Failed to initialize Kick socket bridge', err);
    }
}

async function connectLocalSocket(force = false) {
    if (kickEditor?.only) return;
    if (!supportsLocalSocket()) return;
    // Our Pusher handles chat — don't start ninjafy's duplicate WebSocket
    if (state.socket.pusherWs || state.socket.pusherStatus === 'connecting') return;
    if (!state.channelSlug) return;
    if (!force && state.socket.status === 'connected') return;
    if (state.socket.connecting) return;

    const chatroomId = state.socket.chatroomId != null ? String(state.socket.chatroomId).trim() : '';
    const socketChannelId = state.socket.channelId != null ? String(state.socket.channelId).trim() : '';
    const socketUserId = state.socket.userId != null ? String(state.socket.userId).trim() : '';
    const broadcasterUserId = state.channelId != null ? String(state.channelId).trim() : '';
    const fallbackUserId = socketUserId || broadcasterUserId;
    const hasResolverHint = Boolean(chatroomId || socketChannelId || fallbackUserId);
    if (!hasResolverHint) {
        if (state.socket.lastError !== 'waiting_identifiers') {
            logKickWs('Waiting for channel identifiers before opening chat socket.');
        }
        state.socket.status = 'disconnected';
        state.socket.lastError = 'waiting_identifiers';
        updateSocketState({ status: 'disconnected' });
        return;
    }
    if (state.socket.lastError === 'waiting_identifiers') {
        state.socket.lastError = '';
    }

    if (!state.tokens?.access_token && !state.socket.chatroomId) {
        logKickWs('Chat socket requires Kick sign-in to resolve chatroom ID.', 'warning');
        state.socket.status = 'disconnected';
        updateSocketState({ status: 'disconnected' });
        return;
    }

    state.socket.connecting = true;
    state.socket.status = 'connecting';
    kickViewerHeartbeat.isLive = null;
    updateSocketState({ status: 'connecting' });
    if (!state.tokens?.access_token) {
        logKickWs('No Kick access token found for socket lookup.', 'warning');
    }
    logKickWs(`Connecting chat socket for ${state.channelSlug}.`);
    try {
        const payload = {
            slug: state.channelSlug,
            chatroomId: chatroomId || null,
            channelId: socketChannelId || null,
            userId: fallbackUserId || null,
            accessToken: state.tokens?.access_token || null,
            clientId: state.clientId || null,
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
            tabId: typeof window !== 'undefined' ? window.__SSAPP_TAB_ID__ : null,
            force: force === true,
            siteApiBase: state.socket.siteApiBase || null,
            siteApiProxyBase: state.socket.siteApiProxyBase || null,
            allowProxy: state.socket.allowProxy !== false
        };
        const result = await window.ninjafy.startKickWebSocket(payload);
        if (result && result.ok) {
            if (result.connectionId) state.socket.connectionId = result.connectionId;
            if (result.chatroomId) state.socket.chatroomId = result.chatroomId;
            if (result.channelId) state.socket.channelId = result.channelId;
            if (result.userId) state.socket.userId = result.userId;
            if (result.slug && !state.channelSlug) state.channelSlug = result.slug;
            logKickWs(`Chat socket connected (id: ${result.connectionId || 'unknown'}).`);
        } else {
            handleLocalSocketStatus({
                status: 'error',
                error: result?.error || 'Kick socket connection failed.'
            });
        }
    } catch (err) {
        handleLocalSocketStatus({ status: 'error', error: err?.message || String(err) });
    } finally {
        state.socket.connecting = false;
    }
}

async function disconnectLocalSocket() {
    if (!supportsLocalSocket()) return;
    const connectionId = state.socket.connectionId;
    state.socket.connectionId = null;
    state.socket.status = 'disconnected';
    state.socket.lastError = '';
    state.socket.lastChatEventAt = 0;
    kickWsEventLogCount = 0;
    kickWsLastEventLogAt = 0;
    logKickWs('Chat socket disconnected.');
    updateSocketState({ status: 'disconnected' });
    try {
        await window.ninjafy.stopKickWebSocket({ connectionId });
    } catch (_) {}
}

// ── Pusher WebSocket (browser-direct chat) ──────────────────────────

function isPusherSocketOpen() {
    return Boolean(
        state.socket.pusherWs &&
        state.socket.pusherWs.readyState === WebSocket.OPEN
    );
}

function sendPusherFrame(event, data) {
    if (!isPusherSocketOpen()) return false;
    const ws = state.socket.pusherWs;
    try {
        ws.send(JSON.stringify({ event, data }));
        return true;
    } catch (err) {
        log(`Pusher send failed: ${err?.message || err}`, 'warning');
        setTimeout(() => {
            if (state.socket.pusherWs === ws) {
                recoverPusherSocket('send_failed', {
                    status: 'error',
                    error: 'Pusher send failed'
                });
            }
        }, 0);
        return false;
    }
}

function clearPusherConnectTimer() {
    if (state.socket.pusherConnectTimer) {
        clearTimeout(state.socket.pusherConnectTimer);
        state.socket.pusherConnectTimer = null;
    }
}

function disconnectPusherSocket() {
    if (state.socket.pusherWs) kickAutoBan?.forgetSplit?.();
    state.socket.pusherConnectAttempt += 1;
    if (state.socket.pusherConfigController) {
        state.socket.pusherConfigController.abort();
        state.socket.pusherConfigController = null;
    }
    clearPusherConnectTimer();
    if (state.socket.pusherPingTimer) {
        clearInterval(state.socket.pusherPingTimer);
        state.socket.pusherPingTimer = null;
    }
    if (state.socket.pusherWatchdogTimer) {
        clearInterval(state.socket.pusherWatchdogTimer);
        state.socket.pusherWatchdogTimer = null;
    }
    if (state.socket.pusherHealthTimer) {
        clearInterval(state.socket.pusherHealthTimer);
        state.socket.pusherHealthTimer = null;
    }
    if (state.socket.pusherResubscribeTimer) {
        clearInterval(state.socket.pusherResubscribeTimer);
        state.socket.pusherResubscribeTimer = null;
    }
    if (state.socket.pusherReconnectTimer) {
        clearTimeout(state.socket.pusherReconnectTimer);
        state.socket.pusherReconnectTimer = null;
    }
    if (state.socket.pusherWs) {
        try { state.socket.pusherWs.close(); } catch (_) {}
        state.socket.pusherWs = null;
    }
    state.socket.pusherStatus = 'disconnected';
    state.socket.pusherChatReadyAt = 0;
    state.socket.pusherChannelReadyAt = 0;
    state.socket.pusherLastActivityAt = 0;
    state.socket.pusherActivityTimeoutMs = 0;
}

function schedulePusherReconnect(reason = 'unknown', delayMs = PUSHER_RECONNECT_DELAY_MS) {
    if (state.socket.pusherReconnectTimer) return;
    log(`Scheduling Pusher reconnect (${reason}) in ${delayMs}ms.`);
    state.socket.pusherReconnectTimer = setTimeout(() => {
        state.socket.pusherReconnectTimer = null;
        connectPusherSocket();
    }, delayMs);
}

function recoverPusherSocket(reason, options = {}) {
    const status = options.status || 'disconnected';
    const error = options.error || '';
    disconnectPusherSocket();
    state.socket.status = status;
    updateSocketState(error ? { status, error } : { status });
    schedulePusherReconnect(reason, options.delayMs);
    syncBridgeChatMode();
}

function startPusherHealthTimer() {
    if (state.socket.pusherHealthTimer) {
        clearInterval(state.socket.pusherHealthTimer);
    }
    state.socket.pusherHealthTimer = setInterval(() => {
        if (!state.socket.pusherWs) return;
        if (
            state.socket.pusherStatus === 'connected' &&
            state.socket.pusherWs.readyState !== WebSocket.OPEN
        ) {
            log('Pusher chat socket is no longer open. Reconnecting chat.', 'warning');
            recoverPusherSocket('health_closed_socket');
        }
    }, KICK_SOCKET_HEALTH_CHECK_MS);
}

function notePusherActivity() {
    state.socket.pusherLastActivityAt = Date.now();
}

function startPusherWatchdog(activityTimeoutSeconds) {
    const timeoutMs = Math.max(30000, Number(activityTimeoutSeconds || 60) * 1000);
    const checkIntervalMs = Math.min(PUSHER_WATCHDOG_CHECK_MS, timeoutMs);
    state.socket.pusherActivityTimeoutMs = timeoutMs;
    notePusherActivity();
    if (state.socket.pusherWatchdogTimer) {
        clearInterval(state.socket.pusherWatchdogTimer);
    }
    state.socket.pusherWatchdogTimer = setInterval(() => {
        if (state.socket.pusherStatus !== 'connected' || !state.socket.pusherWs) return;
        const lastActivityAt = Number(state.socket.pusherLastActivityAt || 0);
        const staleAfterMs = Math.max(PUSHER_STALE_MIN_MS, state.socket.pusherActivityTimeoutMs * 3);
        if (!lastActivityAt || (Date.now() - lastActivityAt) <= staleAfterMs) return;
        log('Pusher chat socket went stale. Reconnecting chat.', 'warning');
        recoverPusherSocket('watchdog_stale');
    }, checkIntervalMs);
}

function getPusherSubscriptionChannels() {
    const channels = [];
    if (state.socket.chatroomId) {
        channels.push(`chatrooms.${state.socket.chatroomId}.v2`);
    }
    if (state.socket.channelId) {
        channels.push(`channel.${state.socket.channelId}`);
        channels.push(`channel_${state.socket.channelId}`);
    }
    return channels;
}

function subscribePusherChannels(reason = 'connect') {
    const channels = getPusherSubscriptionChannels();
    let sentSubscription = false;
    for (const channel of channels) {
        sentSubscription = sendPusherFrame('pusher:subscribe', { auth: '', channel }) || sentSubscription;
    }
    if (channels.length) {
        const label = reason === 'refresh' ? 'Refreshing Pusher subscriptions' : 'Subscribing Pusher channels';
        log(`${label}: ${channels.join(', ')}`);
    }
    return { channels, sentSubscription };
}

function startPusherResubscribeTimer() {
    if (state.socket.pusherResubscribeTimer) {
        clearInterval(state.socket.pusherResubscribeTimer);
    }
    state.socket.pusherResubscribeTimer = setInterval(() => {
        if (state.socket.pusherStatus !== 'connected' || !isPusherSocketOpen()) return;
        const result = subscribePusherChannels('refresh');
        if (result.channels.length && !result.sentSubscription) {
            recoverPusherSocket('resubscribe_send_failed', {
                status: 'error',
                error: 'Pusher resubscribe send failed'
            });
        }
    }, PUSHER_RESUBSCRIBE_INTERVAL_MS);
}

function isKickBanEventName(eventName) {
    const normalized = String(eventName || '').trim().toLowerCase();
    if (!normalized || normalized.indexOf('pusher:') === 0 || normalized.indexOf('pusher_internal:') === 0) {
        return false;
    }
    return /(^|[._:\\\/-])(?:user)?ban(?:ned)?(?:event)?($|[._:\\\/-])/.test(normalized);
}

function isKickHostEventName(eventName) {
    const normalized = String(eventName || '').trim().toLowerCase();
    if (!normalized || normalized.indexOf('pusher:') === 0 || normalized.indexOf('pusher_internal:') === 0) {
        return false;
    }
    return (
        normalized === 'app\\events\\streamhostevent' ||
        normalized === 'stream.hosted' ||
        normalized === 'stream.host' ||
        normalized === 'livestream.hosted' ||
        normalized === 'livestream.host' ||
        normalized === 'channel.hosted' ||
        normalized === 'channel.host' ||
        normalized === 'channel.raid' ||
        normalized === 'stream.raid' ||
        normalized === 'livestream.raid' ||
        normalized === 'raid' ||
        /(^|[._:\\\/-])streamhostevent($|[._:\\\/-])/.test(normalized) ||
        /(^|[._:\\\/-])raid(?:ed|event)?($|[._:\\\/-])/.test(normalized) ||
        /(^|[._:\\\/-])host(?:ed|event)?($|[._:\\\/-])/.test(normalized)
    );
}

function looksLikeKickBanPayload(data) {
    if (!data || typeof data !== 'object') {
        return false;
    }
    const candidates = [data, data.data, data.metadata, data.message];
    for (const candidate of candidates) {
        if (!candidate || typeof candidate !== 'object') {
            continue;
        }
        if (candidate.banned_user || candidate.bannedUser || (candidate.user && candidate.user.banned)) {
            return true;
        }
    }
    return false;
}

function mapPusherEventToPacket(eventName, data, channelName = '') {
    if (eventName === 'App\\Events\\ChatMessageEvent') {
        return { type: 'chat.message.sent', body: data, source: 'socket' };
    }
    if (eventName === 'App\\Events\\ChatMessageDeletedEvent' || eventName === 'App\\Events\\MessageDeletedEvent') {
        return { type: 'chat.message.deleted', body: data, source: 'socket' };
    }
    const normalizedEventName = String(eventName || '').toLowerCase();
    if (normalizedEventName.includes('reward') && normalizedEventName.includes('redemption')) {
        return { type: 'channel.reward.redemption.updated', body: data, source: 'socket' };
    }
    if (normalizedEventName.includes('kicks') && normalizedEventName.includes('gift')) {
        const expectedChannel = state.socket.channelId ? `channel_${state.socket.channelId}` : '';
        if (eventName === 'KicksGifted' && expectedChannel && channelName !== expectedChannel) {
            return null;
        }
        return { type: 'kicks.gifted', body: data, source: 'socket' };
    }
    if (eventName === 'App\\Events\\GiftedSubscriptionsEvent' || eventName === 'App\\Events\\GiftPurchaseEvent') {
        return { type: 'channel.subscription.gifts', body: data, source: 'socket' };
    }
    if (eventName === 'App\\Events\\SubscriptionEvent' || eventName === 'App\\Events\\ChannelSubscriptionEvent') {
        return { type: 'channel.subscription.new', body: data, source: 'socket' };
    }
    if (isKickBanEventName(eventName) || looksLikeKickBanPayload(data)) {
        return { type: 'moderation.banned', body: data, source: 'socket' };
    }
    if (isKickHostEventName(eventName)) {
        return { type: 'stream.hosted', body: data, source: 'socket' };
    }
    return { type: eventName, body: data, source: 'socket' };
}

function handlePusherMessage(event) {
    if (!event?.data) return;
    let payload;
    try {
        payload = JSON.parse(event.data);
    } catch (_) {
        return;
    }
    const eventName = payload?.event;
    if (!eventName) return;
    notePusherActivity();

    if (eventName === 'pusher:connection_established') {
        let connectionData = {};
        try { connectionData = JSON.parse(payload.data || '{}'); } catch (_) {}
        clearPusherConnectTimer();
        state.socket.pusherRejectedConfig = '';
        state.socket.pusherConfigError = '';
        state.socket.pusherStatus = 'connected';
        state.socket.status = 'connected';
        updateSocketState({ status: 'connected' });
        log('Pusher chat socket connected.');
        state.socket.pusherChatReadyAt = 0;
        state.socket.pusherChannelReadyAt = 0;
        const subscription = subscribePusherChannels('connect');
        if (subscription.channels.length && !subscription.sentSubscription) {
            recoverPusherSocket('subscribe_send_failed', {
                status: 'error',
                error: 'Pusher subscribe send failed'
            });
            return;
        }
        if (state.socket.pusherPingTimer) clearInterval(state.socket.pusherPingTimer);
        const timeout = connectionData.activity_timeout || 60;
        state.socket.pusherPingTimer = setInterval(() => {
            if (!sendPusherFrame('pusher:ping', {})) {
                recoverPusherSocket('ping_send_failed', {
                    status: 'error',
                    error: 'Pusher ping send failed'
                });
            }
        }, Math.min(timeout * 1000 * 0.75, PUSHER_PING_INTERVAL_MS));
        startPusherWatchdog(timeout);
        startPusherResubscribeTimer();
        // Custom bridges keep switching on connection as before.
        syncBridgeChatMode();
        return;
    }

    if (eventName === 'pusher_internal:subscription_succeeded') {
        const channelName = payload.channel || '';
        log(`Pusher subscribed to: ${channelName}`);
        // Keep the first confirmation time across periodic resubscriptions.
        if (channelName === 'chatrooms.' + state.socket.chatroomId + '.v2' && !state.socket.pusherChatReadyAt) {
            state.socket.pusherChatReadyAt = Date.now();
        } else if (channelName === 'channel.' + state.socket.channelId && !state.socket.pusherChannelReadyAt) {
            state.socket.pusherChannelReadyAt = Date.now();
        } else {
            return;
        }
        syncBridgeChatMode();
        return;
    }

    if (eventName === 'pusher:ping') {
        if (!sendPusherFrame('pusher:pong', {})) {
            recoverPusherSocket('pong_send_failed', {
                status: 'error',
                error: 'Pusher pong send failed'
            });
        }
        return;
    }

    if (eventName === 'pusher:pong') return;

    if (eventName === 'pusher:error') {
        let errorData = payload.data;
        if (typeof errorData === 'string') {
            try { errorData = JSON.parse(errorData); } catch (_) {}
        }
        const pusherError = typeof errorData === 'string' ? errorData : (errorData?.message || 'Unknown');
        log(`Pusher error: ${pusherError}`, 'warning');
        if (Number(errorData?.code) === 4001 || /app key .*not in this cluster/i.test(pusherError)) {
            rejectPusherConfig();
            return;
        }
        recoverPusherSocket('pusher_error', {
            status: 'error',
            error: pusherError
        });
        return;
    }

    let data = payload.data;
    if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (_) {}
    }

    const packet = mapPusherEventToPacket(eventName, data, payload.channel || '');
    if (packet) {
        if (kickAutoBan && kickAutoBan.enabled && packet.type === 'chat.message.sent' && state.socket.chatroomId &&
            payload.channel === 'chatrooms.' + state.socket.chatroomId + '.v2' &&
            String(data?.chatroom_id) === String(state.socket.chatroomId) &&
            state.socket.pusherConfigBase === new URL(DEFAULT_CONFIG.bridgeUrl).origin) {
            checkKickAutoBan(data, String(state.socket.chatroomId));
        }
        handleLocalSocketEvent(packet);
    }
}

function rejectPusherConfig() {
    const config = state.socket.pusherConfig;
    state.socket.pusherRejectedConfig = `${config.key}:${config.cluster}`;
    const now = Date.now();
    const delayMs = Math.max(0, state.socket.pusherConfigRecoveryAt + PUSHER_CONFIG_RETRY_MS - now);
    state.socket.pusherConfigRecoveryAt = now + delayMs;
    log('Kick rejected the chat connection settings. Refreshing them from the bridge.', 'warning');
    recoverPusherSocket('refresh_chat_config', { status: 'error', error: 'Refreshing Kick chat connection settings.', delayMs });
}

async function fetchPusherConfig(base, controller) {
    const timer = setTimeout(() => controller.abort(), PUSHER_CONFIG_TIMEOUT_MS);
    try {
        const response = await fetch(`${base}/kick/chat-config`, {
            cache: 'no-store', credentials: 'omit', signal: controller.signal
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const config = data && data.pusher;
        // Build the host locally; a config response cannot redirect sockets to arbitrary hosts.
        if (!config || typeof config.key !== 'string' || !/^[a-zA-Z0-9]{1,128}$/.test(config.key)
            || typeof config.cluster !== 'string' || !/^[a-z]{2,4}[0-9]{0,2}$/.test(config.cluster)) {
            throw new Error('Invalid Kick chat connection settings');
        }
        return { key: config.key, cluster: config.cluster };
    } finally {
        clearTimeout(timer);
    }
}

async function connectPusherSocket() {
    if (kickEditor?.only) return;
    // Other channel/auth callbacks must not bypass the rejected-settings retry delay.
    if (state.socket.pusherRejectedConfig && state.socket.pusherReconnectTimer) return;
    if (state.socket.pusherStatus === 'connected') {
        if (isPusherSocketOpen()) return;
        disconnectPusherSocket();
    } else if (state.socket.pusherStatus === 'connecting') {
        if (state.socket.pusherConfigController) return;
        const ws = state.socket.pusherWs;
        if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;
        disconnectPusherSocket();
    }
    const chatroomId = state.socket.chatroomId;
    if (!chatroomId) {
        log('Pusher: no chatroomId available, cannot connect chat.', 'warning');
        return;
    }
    disconnectPusherSocket();
    const attempt = state.socket.pusherConnectAttempt;
    state.socket.pusherStatus = 'connecting';
    state.socket.status = 'connecting';
    updateSocketState({ status: 'connecting' });
    const base = getBridgeBaseUrl();
    if (base !== state.socket.pusherConfigBase || state.socket.pusherRejectedConfig
        || Date.now() - state.socket.pusherConfigFetchedAt >= PUSHER_CONFIG_TTL_MS) {
        const controller = new AbortController();
        state.socket.pusherConfigController = controller;
        let config = base === state.socket.pusherConfigBase
            ? state.socket.pusherConfig : { key: PUSHER_KEY, cluster: PUSHER_CLUSTER };
        try {
            config = await fetchPusherConfig(base, controller);
        } catch (err) {
            if (state.socket.pusherConnectAttempt !== attempt) return;
            log(`Unable to refresh Kick chat settings (${err?.message || err}). Keeping fallback settings.`, 'warning');
        }
        if (state.socket.pusherConnectAttempt !== attempt) return;
        state.socket.pusherConfigController = null;
        if (base !== getBridgeBaseUrl() || chatroomId !== state.socket.chatroomId) {
            disconnectPusherSocket();
            connectPusherSocket();
            return;
        }
        state.socket.pusherConfig = config;
        state.socket.pusherConfigBase = base;
        state.socket.pusherConfigFetchedAt = Date.now();
    }
    const config = state.socket.pusherConfig;
    if (state.socket.pusherRejectedConfig === `${config.key}:${config.cluster}`) {
        state.socket.pusherConfigError = 'Kick chat settings are outdated. Retrying automatically; update Social Stream Ninja if this continues.';
        recoverPusherSocket('outdated_chat_config', {
            status: 'error', error: state.socket.pusherConfigError, delayMs: PUSHER_CONFIG_RETRY_MS
        });
        return;
    }
    const url = `wss://ws-${config.cluster}.pusher.com/app/${config.key}?protocol=7&client=js&version=8.4.0&flash=false`;
    log(`Connecting Pusher chat socket for chatroom ${chatroomId}...`);
    try {
        state.socket.pusherWs = new WebSocket(url);
    } catch (err) {
        log(`Pusher WebSocket failed: ${err?.message || err}`, 'error');
        state.socket.pusherStatus = 'disconnected';
        state.socket.status = 'disconnected';
        updateSocketState({ status: 'error', error: err?.message });
        schedulePusherReconnect('connect_exception');
        return;
    }
    const ws = state.socket.pusherWs;
    startPusherHealthTimer();
    state.socket.pusherConnectTimer = setTimeout(() => {
        if (state.socket.pusherWs !== ws || state.socket.pusherStatus !== 'connecting') return;
        log('Pusher chat socket connection timed out. Reconnecting chat.', 'warning');
        recoverPusherSocket('connect_timeout', {
            status: 'error',
            error: 'Pusher connection timed out'
        });
    }, PUSHER_CONNECT_TIMEOUT_MS);
    ws.addEventListener('message', (event) => {
        if (state.socket.pusherWs !== ws) return;
        handlePusherMessage(event);
    });
    ws.addEventListener('close', (event) => {
        if (state.socket.pusherWs !== ws) return;
        clearPusherConnectTimer();
        if (event?.code === 4001) {
            rejectPusherConfig();
            return;
        }
        log(`Pusher socket closed (code: ${event?.code || 'unknown'}).`);
        recoverPusherSocket(`close_${event?.code || 'unknown'}`);
    });
    ws.addEventListener('error', () => {
        if (state.socket.pusherWs !== ws) return;
        log('Pusher socket error.', 'warning');
        recoverPusherSocket('socket_error', {
            status: 'error',
            error: 'Pusher socket error'
        });
    });
}

// ── Channel lookup for Pusher chat ──────────────────────────────────

async function resolveChannelForPusher() {
    if (kickEditor?.only) return;
    if (state.socket.chatroomId && state.socket.channelId) return;
    const initialSlug = state.channelSlug?.trim();
    if (!initialSlug) return;

    // 1. If signed in, resolve channel metadata via official API (broadcaster_user_id, slug, etc)
    const canUseAuthenticatedLookup = Boolean(state.tokens?.access_token) && !isTokenExpired();
    if (canUseAuthenticatedLookup) {
        try {
            await resolveChannelId();
        } catch (err) {
            log(`Channel resolve for Pusher failed: ${err?.message || err}`, 'warning');
        }
        if (state.socket.chatroomId && state.socket.channelId) return;
    }

    const requestedSlug = normalizeChannel(state.channelSlug || initialSlug);
    const slugCandidates = getKickSlugLookupCandidates(requestedSlug);
    if (!slugCandidates.length) return;

    // 2. Try bridge cache (fast, no auth needed)
    try {
        const base = getBridgeBaseUrl();
        for (const lookupSlug of slugCandidates) {
            const lookupResp = await fetch(`${base}/kick/lookup?slug=${encodeURIComponent(lookupSlug)}`);
            if (!lookupResp.ok) {
                continue;
            }
            const data = await lookupResp.json();
            const resolvedSlug = normalizeChannel(data?.slug || lookupSlug);
            if (data.channel_id) {
                state.socket.channelId = String(data.channel_id);
            }
            if (data.chatroom_id) {
                state.socket.chatroomId = String(data.chatroom_id);
                if (data.broadcaster_user_id && !state.channelId) {
                    state.channelId = Number(data.broadcaster_user_id);
                    state.channelName = data.slug || resolvedSlug || lookupSlug;
                }
                if (data.broadcaster_user_id && !state.socket.userId) {
                    state.socket.userId = String(data.broadcaster_user_id);
                }
                state.lastResolvedSlug = resolvedSlug || lookupSlug;
                if (resolvedSlug && resolvedSlug !== requestedSlug) {
                    applyResolvedKickSlug(requestedSlug, resolvedSlug, `bridge lookup @${lookupSlug}`);
                }
                log(`Resolved chatroom ${data.chatroom_id} for ${resolvedSlug || lookupSlug} (bridge cache, source: ${data.chatroom_source || 'unknown'}).`);
                if (state.socket.channelId) {
                    return;
                }
            }
            if (data.broadcaster_user_id && !state.channelId) {
                state.channelId = Number(data.broadcaster_user_id);
                state.channelName = data.slug || resolvedSlug || lookupSlug;
                state.lastResolvedSlug = resolvedSlug || lookupSlug;
                if (resolvedSlug && resolvedSlug !== requestedSlug) {
                    applyResolvedKickSlug(requestedSlug, resolvedSlug, `bridge lookup @${lookupSlug}`);
                }
            }
        }
    } catch (err) {
        log(`Bridge lookup failed: ${err?.message || err}`, 'warning');
    }

    // 3. Try legacy kick.com/api/v2 directly (works same-origin on kick.com, may fail elsewhere)
    for (const lookupSlug of slugCandidates) {
        try {
            const legacyResp = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(lookupSlug)}`);
            if (legacyResp.ok) {
                const data = await legacyResp.json();
                const resolvedSlug = extractKickChannelSlug(data) || lookupSlug;
                const chatroomId = data?.chatroom?.id ?? data?.chatroom_id;
                const socketChannelId = data?.id ?? data?.channel_id ?? data?.chatroom?.channel_id;
                if (socketChannelId) {
                    state.socket.channelId = String(socketChannelId);
                }
                if (chatroomId) {
                    state.socket.chatroomId = String(chatroomId);
                    const broadcasterId = data?.user_id ?? data?.broadcaster_user_id;
                    if (broadcasterId) verifiedKickRoom = { room: String(chatroomId), owner: String(broadcasterId) };
                    if (broadcasterId && !state.channelId) {
                        state.channelId = Number(broadcasterId);
                        state.channelName = data?.slug || resolvedSlug || lookupSlug;
                    }
                    if (broadcasterId && !state.socket.userId) {
                        state.socket.userId = String(broadcasterId);
                    }
                    state.lastResolvedSlug = resolvedSlug || lookupSlug;
                    if (resolvedSlug && resolvedSlug !== requestedSlug) {
                        applyResolvedKickSlug(requestedSlug, resolvedSlug, `legacy API lookup @${lookupSlug}`);
                    }
                    log(`Resolved chatroom ${chatroomId} for ${resolvedSlug || lookupSlug} (legacy API direct).`);
                    // Save to bridge cache if signed in
                    postChatroomToCache(resolvedSlug || lookupSlug, chatroomId, broadcasterId);
                    return;
                }
            }
        } catch (_) {
            // Cloudflare block or CORS - expected, not an error
        }
    }

    log('Could not resolve chatroomId. Sign in or pass ?chatroom_id= URL param.', 'warning');
}

function postChatroomToCache(slug, chatroomId, broadcasterUserId) {
    if (!slug || !chatroomId || !broadcasterUserId) return;
    if (state.bridge.chatroomCacheWriteDisabled) return;
    const token = state.tokens?.access_token;
    if (!token) return;
    try {
        const base = getBridgeBaseUrl();
        const body = {
            slug: slug,
            chatroom_id: Number(chatroomId),
            broadcaster_user_id: Number(broadcasterUserId)
        };
        fetch(`${base}/kick/chatroom-cache`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(body)
        }).then(resp => {
            if (resp.ok) {
                state.bridge.chatroomCacheWriteDisabled = false;
                log(`Cached chatroom ${chatroomId} for ${slug} on bridge.`);
            } else if (resp.status === 409) {
                log(`Bridge cache for ${slug} already locked or mismatched.`);
            } else if (resp.status === 401 || resp.status === 403) {
                state.bridge.chatroomCacheWriteDisabled = true;
                log(`Bridge cache write disabled for this session (HTTP ${resp.status}).`, 'warning');
            } else {
                log(`Bridge cache POST returned ${resp.status}.`, 'warning');
            }
        }).catch(() => {});
    } catch (_) {}
}

async function startAuthFlow() {
    logKickWs('Sign-in clicked.');

    const isElectron = isElectronEnvironment();
    const authMethod = getPreferredKickAuthMethod();

    if (isElectron) {
        return startExternalAuthFlow(authMethod);
    }

    if (!state.clientId) {
        log('Missing Kick client ID. Please refresh this page and try again.', 'error');
        return;
    }
    const verifier = generateRandomString(64);
    const challenge = await createCodeChallenge(verifier);
    const stateParam = generateRandomString(32);
    sessionStorage.setItem(CODE_VERIFIER_KEY, verifier);
    sessionStorage.setItem(STATE_KEY, stateParam);

    const redirectUri = state.redirectUri || window.location.origin + window.location.pathname;
    if (!state.redirectUri) {
        state.redirectUri = redirectUri;
        persistConfig();
    }
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: state.clientId,
        redirect_uri: redirectUri,
        scope: KICK_OAUTH_SCOPES.join(' '),
        code_challenge: challenge,
        code_challenge_method: 'S256',
        state: stateParam
    });

    const authorizeUrl = `https://id.kick.com/oauth/authorize?${params.toString()}`;
    window.location.href = authorizeUrl;
}

async function startExternalAuthFlow(authMethod = 'external') {
    if (!state.clientId) {
        log('Missing Kick client ID. Please refresh this page and try again.', 'error');
        return;
    }

    // Try ninjafy first (full preload), then __ssapp (mock preload)
    const startOAuthFn = (window.ninjafy && typeof window.ninjafy.startKickOAuth === 'function')
        ? window.ninjafy.startKickOAuth
        : (window.__ssapp && typeof window.__ssapp.startKickOAuth === 'function')
            ? window.__ssapp.startKickOAuth
            : null;

    if (!startOAuthFn) {
        log('OAuth not available. Please ensure you are running in the desktop app.', 'error');
        return;
    }

    try {
        const openMode = normalizeKickAuthMethod(authMethod);
        logKickWs(`Starting ${openMode} Kick OAuth flow.`);
        const payload = {
            clientId: state.clientId,
            scopes: KICK_OAUTH_SCOPES.slice(),
            openMode
        };
        const signinConfig = getKickSigninConfigForOAuth();
        if (signinConfig) {
            payload.signin = signinConfig;
        }
        const result = await startOAuthFn(payload);

        if (!result || !result.success || !result.code) {
            log('Kick OAuth did not return an authorization code.', 'error');
            logKickWs('Kick OAuth did not return a code.', 'warning');
            return;
        }

        // The handler returns the code and codeVerifier - exchange for tokens
        const code = result.code;
        const verifier = result.codeVerifier;
        const redirectUri = result.redirectUri;

        // Store the redirect URI for token exchange
        if (redirectUri) {
            state.redirectUri = redirectUri;
            persistConfig();
        }

        try {
            await exchangeCodeForToken(code, verifier);
            updateAuthStatus();
            await loadAuthenticatedProfile();
            await listSubscriptions();
            await maybeAutoStart(true);
            connectPusherSocket();
            connectLocalSocket(true);
        } catch (err) {
            console.error(err);
            log(`Token exchange failed: ${err.message}`, 'error');
        }
    } catch (error) {
        console.error('External Kick OAuth failed:', error);
        log(`Kick sign-in failed: ${error.message}`, 'error');
    }
}

// Expose auth for Electron trigger
try {
    window.__SSAPP_START_KICK_AUTH__ = startAuthFlow;
} catch (_) {}

async function handleAuthCallback() {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('code');
    const returnedState = url.searchParams.get('state');
    if (!code) return false;

    // Strip callback params immediately to avoid repeated exchanges on reload.
    url.searchParams.delete('code');
    url.searchParams.delete('state');
    window.history.replaceState({}, document.title, url.toString());

    const expectedState = sessionStorage.getItem(STATE_KEY);
    if (!returnedState || returnedState !== expectedState) {
        log('State mismatch during OAuth callback.', 'error');
        // Validation failed, so bootstrap should continue with normal stored-token initialization.
        return false;
    }
    const verifier = sessionStorage.getItem(CODE_VERIFIER_KEY);
    if (!verifier) {
        log('Missing PKCE verifier for OAuth exchange.', 'error');
        return false;
    }

    sessionStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(CODE_VERIFIER_KEY);

    try {
        await exchangeCodeForToken(code, verifier);
        updateAuthStatus();
        await loadAuthenticatedProfile();
        await listSubscriptions();
        await maybeAutoStart(true);
        connectPusherSocket();
        connectLocalSocket(true);
    } catch (err) {
        console.error(err);
        clearKickAuthState();
        log(`Token exchange failed: ${err.message}`, 'error');
    }
    return true;
}

async function exchangeCodeForToken(code, verifier) {
    const redirectUri = state.redirectUri || (window.location.origin + window.location.pathname);
    const base = getBridgeBaseUrl().replace(/\/$/, '');
    const payload = {
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri
    };

    let response = await fetch(`${base}/kick/callback`, {
        method: 'POST',
        headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    });
    if (response.status === 404 || response.status === 405 || response.status === 501) {
        const params = new URLSearchParams();
        params.set('code', code);
        params.set('code_verifier', verifier);
        params.set('redirect_uri', redirectUri);
        response = await fetch(`${base}/kick/callback?${params.toString()}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });
    }
    const text = await response.text();
    let data = {};
    if (text) {
        try {
            data = JSON.parse(text);
        } catch (err) {
            if (!response.ok) {
                throw new Error(text);
            }
            throw new Error('Invalid JSON response from Kick bridge.');
        }
    }

    if (!response.ok) {
        const message = data?.error_description || data?.error || text || `HTTP ${response.status}`;
        throw new Error(message);
    }
    if (!data.access_token) {
        throw new Error('Kick bridge did not return an access token.');
    }

    disconnectBridge();
    const now = Date.now();
    // A new authorization must never inherit another account's refresh token.
    state.tokens = { ...data, expires_at: now + (data.expires_in || 0) * 1000 };
    state.bridge.chatroomCacheWriteDisabled = false;
    persistTokens();
    scheduleTokenRefresh();
    log('Kick OAuth tokens obtained.');
    logKickWs('Kick OAuth tokens obtained.');
}

function scheduleTokenRefresh() {
    if (!state.tokens?.refresh_token || !state.tokens?.expires_at) return;
    if (state.refreshTimer) {
        clearTimeout(state.refreshTimer);
    }
    const now = Date.now();
    const ttl = state.tokens.expires_at - now - 60 * 1000; // refresh 60s before expiry
    if (ttl <= 0) {
        refreshAccessToken().catch(err => console.error('Refresh failed', err));
        return;
    }
    state.refreshTimer = setTimeout(() => {
        refreshAccessToken().catch(err => console.error('Refresh failed', err));
    }, ttl);
}

function isKickInvalidGrantError(data, text) {
    const parts = [
        data?.error,
        data?.error_description,
        text
    ]
        .filter(Boolean)
        .map(value => String(value).toLowerCase());
    return parts.some(part => part.includes('invalid_grant'));
}

function clearKickAuthState(reason = '') {
    disconnectBridge();
    state.tokens = null;
    state.authUser = null;
    state.bridge.chatroomCacheWriteDisabled = false;
    clearPendingKickChatEchoes();
    if (state.refreshTimer) {
        clearTimeout(state.refreshTimer);
        state.refreshTimer = null;
    }
    persistTokens();
    updateAuthStatus();
    if (els.subscriptionSummary) {
        els.subscriptionSummary.textContent = 'Sign in required';
        els.subscriptionSummary.className = 'status-chip warning';
    }
    if (reason) {
        log(reason, 'warning');
    }
}

async function refreshAccessToken() {
    if (!state.tokens?.refresh_token) {
        throw new Error('Not authenticated.');
    }
    if (state.refreshPromise) {
        return state.refreshPromise;
    }
    const previousToken = state.tokens.access_token;
    state.refreshPromise = (async () => {
        const base = getBridgeBaseUrl().replace(/\/$/, '');
        const response = await fetch(`${base}/kick/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                grant_type: 'refresh_token',
                refresh_token: state.tokens.refresh_token
            })
        });
        const text = await response.text();
        let data = {};
        if (text) {
            try {
                data = JSON.parse(text);
            } catch (err) {
                console.error('Refresh parse error:', err);
            }
        }

        // A sign-out or another login supersedes an in-flight refresh.
        if (state.tokens?.access_token !== previousToken) return;
        if (!response.ok || !data.access_token) {
            const message = data?.error_description || data?.error || text || `HTTP ${response.status}`;
            if (response.status === 401 && isKickInvalidGrantError(data, text)) {
                clearKickAuthState('Kick session expired or was revoked. Please sign in again.');
                throw new Error(`Kick refresh rejected: ${message}`);
            }
            throw new Error(`Kick refresh failed (${response.status}): ${message}`);
        }

        if (kickStreamTagsToken === previousToken) {
            kickStreamTagsToken = data.access_token;
        }
        const now = Date.now();
        state.tokens = {
            ...(state.tokens || {}),
            ...data,
            expires_at: now + (data.expires_in || 0) * 1000
        };
        persistTokens();
        scheduleTokenRefresh();
        updateAuthStatus();
        log('Access token refreshed.');
        // The bridge may have rejected the old token before this refresh finished.
        if (state.bridge.status === 'unauthorized' && state.channelId && data.access_token !== previousToken) {
            connectBridge();
        }
    })();
    updateAuthStatus();
    try {
        return await state.refreshPromise;
    } finally {
        state.refreshPromise = null;
        updateAuthStatus();
    }
}

function isTokenExpired() {
    if (!state.tokens?.expires_at) return true;
    return Date.now() >= state.tokens.expires_at;
}

async function refreshStoredKickAuthBeforeStatus() {
    if (!state.tokens?.access_token || !state.tokens?.refresh_token || !isTokenExpired()) {
        return false;
    }
    try {
        await refreshAccessToken();
        return true;
    } catch (err) {
        console.warn('Kick startup token refresh failed:', err?.message || err);
        return false;
    }
}

async function ensureToken() {
    if (!state.tokens?.access_token) throw new Error('Not authenticated.');
    if (isTokenExpired()) {
        await refreshAccessToken();
    }
    if (!state.tokens?.access_token) throw new Error('Not authenticated.');
    return state.tokens.access_token;
}

async function apiFetch(path, options = {}, retry = true, requiredToken = null, pickerChannelId) {
    const token = await ensureToken();
    // A picker send can outlast a channel change while waiting for a token or retrying.
    if (pickerChannelId !== undefined && getKickReplyChannel()?.id !== pickerChannelId) {
        throw new Error('Kick channel changed. Select the channel again.');
    }
    if (requiredToken && (token !== requiredToken || token !== state.tokens?.access_token)) {
        throw new Error('Sign-in changed. Reload the stream details first.');
    }
    const fetchOptions = { ...options };
    const headers = {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json',
        ...(options.headers || {})
    };
    if (state.clientId) {
        if (!headers['Client-ID']) {
            headers['Client-ID'] = state.clientId;
        }
        if (!headers['Client-Id']) {
            headers['Client-Id'] = state.clientId;
        }
    }
    if (fetchOptions.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }
    fetchOptions.headers = headers;
    // A refresh can outlast a disconnect, channel switch or change of preference.
    if (path === '/public/v1/events/subscriptions' && (!state.bridge.receiveAlerts || options.signal?.aborted)) return null;
    const res = await fetch(`https://api.kick.com${path}`, fetchOptions);
    if (res.status === 401 && requiredToken) throw new Error('Kick sign-in expired. Sign in again.');
    if (res.status === 401 && retry) {
        if (!state.tokens?.refresh_token) {
            clearKickAuthState('Kick session is no longer valid. Please sign in again.');
            throw new Error('Not authenticated.');
        }
        await refreshAccessToken();
        if (!state.tokens?.access_token) {
            throw new Error('Not authenticated.');
        }
        return apiFetch(path, options, false, null, pickerChannelId);
    }
    if (res.status === 401) {
        clearKickAuthState('Kick session is no longer valid. Please sign in again.');
        throw new Error('Not authenticated.');
    }
    if (!res.ok) {
        const body = await res.text();
        throw new Error(`Kick API ${res.status}: ${body}`);
    }
    if (res.status === 204) {
        return null;
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        return res.json();
    }
    return res.text();
}

let kickStreamTagsToken = null;
let kickInfoGeneration = 0;
let kickInfoSavedAt = 0;
const KICK_INFO_CACHE_MS = 3000;
function markKickInfoSaved() {
    kickInfoGeneration++;
    kickInfoSavedAt = Date.now();
}

const kickEditor = window.SSNStreamEditor?.('kick', {
    valid: () => !!kickStreamTagsToken && kickStreamTagsToken === state.tokens?.access_token && !isTokenExpired(),
    refresh: explicit => refreshKickStreamInfo(explicit ? null : kickEditor.snapshot()?.id),
    onLoaded(row) {
        updateKickStreamDetailsPreview(row);
        if (row.kickUpdate) setKickStreamDetailsStatus(row.kickUpdate.message, 'success');
    },
    afterSyncSave: markKickInfoSaved,
    save: changes => updateKickStreamInfoFromInputs(changes, true)
});

// Result line beside the stream details buttons (absent on older page layouts).
function setKickStreamDetailsStatus(message, stateName) {
    if (!els.streamDetailsStatus) return;
    els.streamDetailsStatus.textContent = message || '';
    if (stateName) {
        els.streamDetailsStatus.setAttribute('data-state', stateName);
    } else {
        els.streamDetailsStatus.removeAttribute('data-state');
    }
}

function describeKickStreamDetailsError(err, fromDashboard = false) {
    const message = err && err.message ? String(err.message) : 'Unknown error.';
    if (/not authenticated/i.test(message)) {
        return 'Sign in with Kick to edit stream details.';
    }
    const status = /^Kick API (\d{3})/.exec(message);
    if (status && (status[1] === '401' || status[1] === '403')) {
        if (fromDashboard) return 'In Social Stream Ninja, open Stream Info > Add account > Kick. Sign in as the owner and allow stream edits.';
        return 'Kick refused the request. Sign in as the channel you want to edit and allow the channel:write permission.';
    }
    return message.length > 180 ? message.slice(0, 177) + '...' : message;
}

function updateKickStreamDetailsPreview({ fields, unavailable = [] } = {}) {
    const parts = [];
    for (const [key, label, input] of [['title', 'Title', els.streamTitle], ['category', 'Category', els.streamCategory]]) {
        if (!input) continue;
        const value = fields ? fields[key] : input.value.trim();
        const missing = unavailable.includes(key);
        const caption = input.labels?.[0];
        if (caption) {
            const showLabel = () => {
                caption.textContent = label + (missing && value && input.value === value ? ' (last known)' : '');
            };
            input.oninput = missing && value ? showLabel : null;
            showLabel();
        }
        input.placeholder = missing ? 'Current ' + key + ' unavailable' : key === 'title' ? 'Kick stream title' : 'Kick category name';
        if (value) parts.push((missing ? 'Last known: ' : '') + value);
    }
    if (els.streamDetailsPreview) els.streamDetailsPreview.textContent = parts.join(' · ') || 'Current details unavailable';
}

function updateKickStreamEditorFields(channel, owner, update) {
    const { fields, unavailable } = resolveKickStreamEditorValues(channel);
    if (kickEditor && owner) {
        const tags = channel?.stream?.custom_tags;
        if (Array.isArray(tags)) fields.tags = tags.join(', ');
        if (els.streamTags) els.streamTags.disabled = !Array.isArray(tags);
        kickStreamTagsToken = state.tokens?.access_token;
        if (update && !update.verified) {
            // A missing field cannot replace an accepted edit with the older local cache.
            // Keep tag editing disabled if the latest response didn't supply a tag list.
            for (const key of Object.keys(update.fields)) {
                if (key in fields) fields[key] = update.fields[key];
            }
        }
        kickEditor.loaded(owner.id, owner.slug, fields, undefined, undefined, unavailable, update);
        return;
    }
    kickEditor?.loaded(null, null, fields);
    if (els.streamTitle) {
        els.streamTitle.value = fields.title;
    }
    if (els.streamCategory) {
        els.streamCategory.value = fields.category;
    }
    if (els.streamTags) {
        const tags = channel?.stream?.custom_tags;
        els.streamTags.value = Array.isArray(tags) ? tags.join(', ') : '';
        els.streamTags.dataset.current = els.streamTags.value;
        els.streamTags.disabled = !Array.isArray(tags);
        kickStreamTagsToken = state.tokens?.access_token || null;
    }
    updateKickStreamDetailsPreview({ fields, unavailable });
}

function extractKickStreamEditorValues() {
    const titleCandidates = [];
    const categoryCandidates = [];
    for (const source of arguments) {
        if (!source || typeof source !== 'object') {
            continue;
        }
        titleCandidates.push(
            source.stream_title,
            source.streamTitle,
            source.title,
            source.stream?.title,
            source.stream?.stream_title
        );
        categoryCandidates.push(
            source.category?.name,
            source.category_name,
            source.category?.slug,
            source.category,
            source.streamCategory
        );
    }
    return {
        title: pickFirstString(titleCandidates, ''),
        category: pickFirstString(categoryCandidates, '')
    };
}

function sanitizeKickStreamInfoCache(cache) {
    if (!cache || typeof cache !== 'object') {
        return null;
    }
    const slug = normalizeChannel(cache.slug || cache.channelSlug || '');
    const values = extractKickStreamEditorValues(cache);
    const updatedAt = Number(cache.updatedAt);
    const source = pickFirstString([cache.source], '');
    if (!slug && !values.title && !values.category) {
        return null;
    }
    return {
        slug,
        title: values.title || '',
        category: values.category || '',
        updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 0,
        source
    };
}

function getKickStreamInfoCacheForSlug(slugInput) {
    const cached = sanitizeKickStreamInfoCache(state.streamInfoCache);
    if (!cached) {
        return null;
    }
    const slug = normalizeChannel(slugInput);
    if (slug && cached.slug && cached.slug !== slug) {
        return null;
    }
    return cached;
}

function rememberKickStreamInfo(valuesSource, options = {}) {
    const values = extractKickStreamEditorValues(valuesSource);
    if (!values.title && !values.category) {
        return null;
    }
    const authIdentity = getAuthenticatedKickChannelIdentity();
    const slug = normalizeChannel(
        options.slug ||
        extractKickChannelSlug(valuesSource) ||
        authIdentity.slug ||
        state.channelSlug
    );
    const source = pickFirstString([options.source], '');
    // A partial read may retain the other field only for a known, matching
    // channel. A selected-channel fallback alone is not proof of identity.
    const responseSlug = normalizeChannel(extractKickChannelSlug(valuesSource));
    const authSlug = normalizeChannel(authIdentity.slug);
    const addressedBySlug = source === 'public-v1-slug' || source === 'stream-info';
    const knownSlug = addressedBySlug ? normalizeChannel(options.slug) : (responseSlug || authSlug);
    const canMerge = source !== 'patch' && slug && knownSlug === slug &&
        (!responseSlug || responseSlug === slug) &&
        (addressedBySlug || !authSlug || authSlug === slug);
    const cached = canMerge ? sanitizeKickStreamInfoCache(state.streamInfoCache) : null;
    state.streamInfoCache = sanitizeKickStreamInfoCache({
        slug,
        title: values.title || (cached?.slug === slug ? cached.title : ''),
        category: values.category || (cached?.slug === slug ? cached.category : ''),
        updatedAt: Date.now(),
        source
    });
    persistConfig();
    return state.streamInfoCache;
}

function resolveKickStreamEditorValues(channel) {
    const authIdentity = getAuthenticatedKickChannelIdentity();
    const slug = normalizeChannel(
        extractKickChannelSlug(channel) ||
        authIdentity.slug ||
        state.channelSlug
    );
    const values = extractKickStreamEditorValues(channel);
    const cached = getKickStreamInfoCacheForSlug(slug);
    return {
        fields: {
            title: values.title || cached?.title || '',
            category: values.category || cached?.category || ''
        },
        unavailable: ['title', 'category'].filter(key => channel.cachedOnly || !values[key])
    };
}

function canFetchKickSiteStreamInfo() {
    try {
        // Disabled by default. Kick's offline stream-info endpoint currently
        // needs dashboard-style web auth that the SSN OAuth/local page does
        // not have, so normal refreshes should stick to public-v1 + cache.
        const urlParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.slice(1));
        const explicitOptIn =
            urlParams.get('kick_site_stream_info') === '1' ||
            hashParams.get('kick_site_stream_info') === '1' ||
            localStorage.getItem('kickSiteStreamInfoExperimental') === '1';
        if (!explicitOptIn) {
            return false;
        }
        if (extension.available) {
            return true;
        }
        const origin = typeof window?.location?.origin === 'string' ? window.location.origin : '';
        if (!origin || origin === 'null') {
            return false;
        }
        return /^https:\/\/(?:dashboard\.)?kick\.com$/i.test(origin);
    } catch (_) {
        return false;
    }
}

async function fetchKickSiteStreamInfoBySlug(slugInput) {
    const slug = normalizeChannel(slugInput);
    if (!slug || !canFetchKickSiteStreamInfo()) {
        return null;
    }
    try {
        const response = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}/stream-info`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json'
            },
            credentials: 'include'
        });
        if (!response.ok) {
            return null;
        }
        const data = await response.json();
        if (!data || typeof data !== 'object') {
            return null;
        }
        return {
            ...data,
            slug
        };
    } catch (_) {
        return null;
    }
}

function mergeKickChannelInfo(channel, streamInfo, slugInput) {
    const merged = {
        ...(channel && typeof channel === 'object' ? channel : {}),
        ...(streamInfo && typeof streamInfo === 'object' ? streamInfo : {})
    };
    const slug = normalizeChannel(
        extractKickChannelSlug(streamInfo) ||
        extractKickChannelSlug(channel) ||
        slugInput
    );
    if (slug && !merged.slug) {
        merged.slug = slug;
    }
    if (streamInfo?.category || channel?.category) {
        merged.category = streamInfo?.category || channel?.category;
    }
    return merged;
}

function getAuthenticatedKickChannelIdentity() {
    const slug = normalizeChannel(
        pickFirstString(
            [
                extractKickChannelSlug(state.authUser),
                extractKickChannelSlug(state.tokens),
                extractKickChannelSlug(state.tokens?.profile),
                state.authUser?.slug,
                state.authUser?.channel?.slug,
                state.authUser?.user?.slug,
                state.authUser?.username,
                state.authUser?.name,
                state.authUser?.user?.name,
                state.tokens?.profile?.slug,
                state.tokens?.profile?.channel?.slug,
                state.tokens?.profile?.user?.slug,
                state.tokens?.profile?.username,
                state.tokens?.profile?.name,
                state.tokens?.username,
                state.tokens?.channel_slug,
                state.tokens?.slug_name,
                state.tokens?.name,
                state.tokens?.user_login,
                state.tokens?.userLogin,
                state.tokens?.user_name,
                state.tokens?.userName
            ],
            ''
        )
    );
    const userId = normalizeKickNumericId(
        state.authUser?.id ??
        state.authUser?.user_id ??
        state.authUser?.user?.id ??
        state.authUser?.user?.user_id ??
        state.tokens?.profile?.id ??
        state.tokens?.profile?.user_id ??
        state.tokens?.profile?.user?.id ??
        state.tokens?.profile?.user?.user_id ??
        state.tokens?.user_id ??
        state.tokens?.userId
    );
    return { slug, userId };
}

function formatKickChannelHandle(slug) {
    const normalized = normalizeChannel(slug);
    return normalized ? `@${normalized}` : '';
}

function getKickAdminControlContext() {
    const selectedSlug = normalizeChannel(state.channelSlug);
    const authIdentity = getAuthenticatedKickChannelIdentity();
    const authSlug = normalizeChannel(authIdentity.slug);
    return {
        selectedSlug,
        authSlug,
        selectedLabel: formatKickChannelHandle(selectedSlug),
        authLabel: formatKickChannelHandle(authSlug),
        mismatch: Boolean(selectedSlug && authSlug && selectedSlug !== authSlug)
    };
}

function updateKickAdminControlHint() {
    if (!els.streamAdminTarget) {
        return;
    }
    const authed = Boolean(state.tokens?.access_token) && !isTokenExpired();
    const context = getKickAdminControlContext();
    if (!authed) {
        els.streamAdminTarget.textContent = 'Sign in with the Kick channel you want to edit.';
        return;
    }
    if (context.mismatch) {
        els.streamAdminTarget.textContent = `These controls update ${context.authLabel}, not ${context.selectedLabel}.`;
        return;
    }
    if (context.authLabel) {
        els.streamAdminTarget.textContent = `These controls update ${context.authLabel}.`;
        return;
    }
    els.streamAdminTarget.textContent = 'These controls update the authenticated Kick channel.';
}

async function fetchAuthenticatedKickChannelInfo(signal) {
    const data = await apiFetch('/public/v1/channels', signal ? { signal } : {});
    const channels = unwrapKickChannelPayload(data);
    return channels[0] || null;
}

function applyAuthenticatedChannelInfo(channel) {
    if (!channel || typeof channel !== 'object') {
        return null;
    }
    const hadSlug = Boolean(state.channelSlug);
    const slug = extractKickChannelSlug(channel);
    const channelId = normalizeKickNumericId(
        channel?.broadcaster_user_id ??
        channel?.user_id ??
        channel?.channel?.broadcaster_user_id ??
        channel?.channel?.user_id ??
        channel?.broadcaster?.user_id ??
        channel?.broadcaster?.id ??
        channel?.user?.id ??
        channel?.user?.user_id
    );
    if (!hadSlug && slug) {
        setChannelSlug(slug, { source: 'profile' });
    }
    if (!hadSlug && state.channelId == null && channelId != null) {
        state.channelId = channelId;
    }
    if (!hadSlug && !state.channelName) {
        state.channelName = pickFirstString(
            [
                channel?.username,
                channel?.slug,
                channel?.channel_description,
                channel?.name,
                channel?.user?.username
            ],
            ''
        );
    }
    rememberKickStreamInfo(channel, {
        slug: slug || state.channelSlug,
        source: 'public-v1-auth-channel'
    });
    updateInputsFromState();
    updateAuthStatus();
    return channel;
}

async function ensureAuthenticatedChannelInfo() {
    if (getAuthenticatedKickChannelIdentity().slug) {
        return state.authUser || null;
    }
    try {
        const channel = await fetchAuthenticatedKickChannelInfo();
        if (channel) {
            return applyAuthenticatedChannelInfo(channel);
        }
    } catch (err) {
        const message = err?.message || '';
        if (message && !/404/.test(message)) {
            console.error('Failed to load authenticated Kick channel info', err);
            log(`Unable to load Kick channel info (/public/v1/channels): ${message}`, 'warning');
        }
    }
    return null;
}

function cachedKickChannel(slug) {
    const cached = getKickStreamInfoCacheForSlug(slug);
    return cached ? { ...cached, slug: cached.slug || slug, cachedOnly: true } : null;
}

async function fetchCurrentKickChannelInfo(owner) {
    const authIdentity = getAuthenticatedKickChannelIdentity();
    const preferredSlug = normalizeChannel(authIdentity.slug || state.channelSlug);
    let authenticatedChannel = null;
    if (state.tokens?.access_token && !isTokenExpired()) {
        authenticatedChannel = await fetchAuthenticatedKickChannelInfo();
        if (authenticatedChannel) {
            if (owner) {
                owner.id = normalizeKickNumericId(authenticatedChannel.broadcaster_user_id);
                owner.slug = extractKickChannelSlug(authenticatedChannel);
            }
            rememberKickStreamInfo(authenticatedChannel, {
                slug: extractKickChannelSlug(authenticatedChannel) || preferredSlug,
                source: 'public-v1'
            });
        }
    }
    const streamInfoSlug = normalizeChannel(
        extractKickChannelSlug(authenticatedChannel) ||
        preferredSlug
    );
    const streamInfo = streamInfoSlug
        ? await fetchKickSiteStreamInfoBySlug(streamInfoSlug)
        : null;
    if (streamInfo) {
        rememberKickStreamInfo(streamInfo, {
            slug: streamInfoSlug,
            source: 'stream-info'
        });
    }
    if (authenticatedChannel || streamInfo) {
        return mergeKickChannelInfo(authenticatedChannel, streamInfo, streamInfoSlug);
    }
    if (state.channelSlug) {
        const channel = await fetchKickChannelBySlug(normalizeChannel(state.channelSlug));
        if (channel) {
            rememberKickStreamInfo(channel, {
                slug: extractKickChannelSlug(channel) || normalizeChannel(state.channelSlug),
                source: 'public-v1-slug'
            });
            return mergeKickChannelInfo(channel, null, state.channelSlug);
        }
        return cachedKickChannel(state.channelSlug);
    }
    if (state.channelId != null) {
        const path = `/public/v1/channels?broadcaster_user_id=${encodeURIComponent(String(state.channelId))}`;
        const data = await apiFetch(path);
        const channels = unwrapKickChannelPayload(data);
        const channel = channels[0] || null;
        if (channel) {
            rememberKickStreamInfo(channel, {
                slug: extractKickChannelSlug(channel) || preferredSlug,
                source: 'public-v1-id'
            });
            return mergeKickChannelInfo(channel, null, preferredSlug);
        }
        return cachedKickChannel(preferredSlug);
    }
    const data = await apiFetch('/public/v1/channels');
    const channels = unwrapKickChannelPayload(data);
    const channel = channels[0] || null;
    if (channel) {
        rememberKickStreamInfo(channel, {
            slug: extractKickChannelSlug(channel) || preferredSlug,
            source: 'public-v1-default'
        });
        return mergeKickChannelInfo(channel, null, preferredSlug);
    }
    return cachedKickChannel(preferredSlug);
}

async function refreshKickStreamInfo(expectedId) {
    const token = state.tokens?.access_token;
    // Avoid stale display reads after a PATCH. A save must always check the owner and current fields.
    if (!expectedId && kickEditor?.snapshot() && Date.now() - kickInfoSavedAt < KICK_INFO_CACHE_MS) return kickEditor.snapshot();
    const generation = ++kickInfoGeneration;
    const owner = {};
    const channel = await fetchCurrentKickChannelInfo(owner);
    if (generation !== kickInfoGeneration || token !== state.tokens?.access_token) return null;
    // A save check must not replace the draft with another owner's details.
    if (expectedId && expectedId !== 'kick:' + owner.id + ':') return null;
    if (!channel) {
        throw new Error('Unable to load current Kick channel information.');
    }
    const row = kickEditor?.snapshot();
    let update = row?.id === 'kick:' + owner.id + ':' ? row.kickUpdate : null;
    if (update && !update.verified) {
        if (matchesKickStreamUpdate(channel, update.payload, update.fields.category)) {
            update = { verified: true, fields: {}, message: 'Saved' };
        } else {
            // A fresh, different value must reach the normal edit conflict check.
            const values = extractKickStreamEditorValues(channel);
            if (Array.isArray(channel.stream?.custom_tags)) values.tags = channel.stream.custom_tags.join(', ');
            if (Object.keys(update.fields).some(k => values[k] != null && (k === 'tags' || values[k]) &&
                values[k] !== update.fields[k])) update = null;
        }
    } else update = null;
    updateKickStreamEditorFields(channel, owner.id ? owner : null, update);
    log('Refreshed Kick stream details.', 'info');
    return channel;
}

async function resolveKickCategoryId(value, requireExact = false) {
    const query = typeof value === 'string' ? value.trim() : '';
    if (!query) {
        return null;
    }
    if (/^\d+$/.test(query)) {
        return Number(query);
    }
    const data = await apiFetch(`/public/v2/categories?name=${encodeURIComponent(query)}&limit=25`);
    const items = Array.isArray(data?.data) ? data.data : [];
    const exactMatch = items.find(item => (item?.name || '').toLowerCase() === query.toLowerCase());
    const match = exactMatch || (!requireExact && items[0]);
    return match?.id ?? null;
}

// Check the response itself, without filling missing fields from the local cache.
function matchesKickStreamUpdate(channel, payload, category) {
    const values = extractKickStreamEditorValues(channel);
    if (payload.stream_title && values.title !== payload.stream_title) return false;
    if (payload.category_id) {
        const id = channel.category?.id ?? channel.category_id;
        if (id != null) {
            if (Number(id) !== payload.category_id) return false;
        } else if (values.category.toLowerCase() !== category.toLowerCase()) return false;
    }
    if (payload.custom_tags) {
        const tags = channel.stream?.custom_tags;
        if (!Array.isArray(tags) || tags.length !== payload.custom_tags.length ||
            tags.some((tag, i) => tag !== payload.custom_tags[i])) return false;
    }
    return true;
}

// Only the editor that sent the PATCH verifies it. All dashboards see its status via their normal list poll.
async function verifyKickStreamUpdate(row, token, update) {
    const started = Date.now();
    const active = () => token === state.tokens?.access_token && kickEditor.snapshot()?.kickUpdate === update;
    for (const delay of [3000, 10000, 30000]) {
        await new Promise(resolve => setTimeout(resolve, Math.max(0, started + delay - Date.now())));
        if (!active()) return;
        if (kickEditor.busy) continue;
        const generation = kickInfoGeneration;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const channel = await fetchAuthenticatedKickChannelInfo(controller.signal).catch(() => null);
        clearTimeout(timer);
        if (!active()) return;
        if (kickEditor.busy || generation !== kickInfoGeneration || !channel) continue;
        const id = normalizeKickNumericId(channel.broadcaster_user_id);
        if (!id || row.id !== 'kick:' + id + ':' || !matchesKickStreamUpdate(channel, update.payload, update.fields.category)) continue;
        const owner = { id, slug: extractKickChannelSlug(channel) };
        rememberKickStreamInfo(channel, { slug: owner.slug, source: 'public-v1' });
        kickInfoGeneration++; // Discard older reads without restarting the post-PATCH cache window.
        updateKickStreamEditorFields(channel, owner, { verified: true, fields: {}, message: 'Saved' });
        return;
    }
    if (!active()) return;
    const current = kickEditor.snapshot();
    kickEditor.loaded(row.id.split(':')[1], current.label, current.fields, undefined, undefined, current.unavailable,
        { ...update, message: 'Accepted by Kick. Verification unavailable.' });
}

async function updateKickStreamInfoFromInputs(fields, fromDashboard = false) {
    const row = kickEditor?.snapshot();
    const token = state.tokens?.access_token;
    const title = fields ? (fields.title || '').trim() : (els.streamTitle?.value || '').trim();
    const category = fields ? (fields.category || '').trim() : (els.streamCategory?.value || '').trim();
    const adminContext = getKickAdminControlContext();
    const payload = {};
    if (fields ? fields.tags !== undefined : els.streamTags && !els.streamTags.disabled && els.streamTags.value !== els.streamTags.dataset.current) {
        if (!token || token !== kickStreamTagsToken) throw new Error('Sign-in changed. Reload the stream details first.');
        const tags = (fields ? fields.tags : els.streamTags.value).split(',').map(tag => tag.trim()).filter(Boolean);
        if (tags.length > 10) throw new Error('Use up to 10 tags.');
        payload.custom_tags = tags;
    }
    if (title) {
        payload.stream_title = title;
    }
    if (category) {
        const categoryId = await resolveKickCategoryId(category, fromDashboard);
        if (!categoryId) {
            throw new Error(`Unable to resolve Kick category: ${category}`);
        }
        payload.category_id = Number(categoryId);
    }
    if (!Object.keys(payload).length) {
        throw new Error('Nothing to update.');
    }
    if (adminContext.mismatch) {
        log(`Kick admin controls target ${adminContext.authLabel}, not ${adminContext.selectedLabel}.`, 'warning');
    }
    if (token !== state.tokens?.access_token) throw new Error('Sign-in changed. Reload the stream details first.');
    try {
        await apiFetch('/public/v1/channels', {
            method: 'PATCH',
            body: JSON.stringify(payload)
        }, false, (row || fromDashboard) ? token : null);
    } catch (error) {
        const uncertain = error instanceof TypeError || error.name === 'AbortError' || error.name === 'TimeoutError';
        if (!fromDashboard && !uncertain) throw error;
        throw Object.assign(new Error(describeKickStreamDetailsError(error, fromDashboard)), { uncertain });
    }
    if (token !== state.tokens?.access_token) return false;
    if (row) {
        if (kickEditor.snapshot()?.id !== row.id) return false;
        const pending = row.kickUpdate?.verified ? null : row.kickUpdate;
        const changes = { ...pending?.fields };
        if (title) changes.title = title;
        if (category) changes.category = category;
        if (payload.custom_tags) changes.tags = payload.custom_tags.join(', ');
        const update = { fields: changes, payload: { ...pending?.payload, ...payload }, message: 'Update accepted' };
        markKickInfoSaved();
        kickEditor.loaded(row.id.split(':')[1], row.label, { ...row.fields, ...changes }, undefined, undefined,
            (row.unavailable || []).filter(k => !(k in changes)), update);
        verifyKickStreamUpdate(row, token, update).catch(err => log('Kick verification failed: ' + err.message, 'warning'));
        return true;
    }
    // Older source pages can submit directly without a Stream Info editor.
    markKickInfoSaved();
    rememberKickStreamInfo({
        stream_title: title,
        category: category ? { name: category } : null
    }, {
        slug: adminContext.authSlug || state.channelSlug,
        source: 'patch'
    });
    if (payload.custom_tags && els.streamTags) els.streamTags.dataset.current = payload.custom_tags.join(', ');
    log('Kick stream details updated.', 'info');
    // Reflect submitted values immediately — the Kick API caches stale data
    // after a PATCH so an immediate re-fetch would overwrite the inputs with
    // old values.  After a short delay the cache should have cleared.
    if (els.streamTitle && title) els.streamTitle.value = title;
    if (els.streamCategory && category) els.streamCategory.value = category;
    updateKickStreamDetailsPreview();
    setTimeout(() => {
        refreshKickStreamInfo().catch(() => {});
    }, KICK_INFO_CACHE_MS);
    return true;
}

function resolveKickUserIdForSourceControl(payload = {}) {
    const directUserId = normalizeKickNumericId(payload.userid || payload.userId || payload.user_id);
    if (directUserId) {
        return directUserId;
    }
    const username = normalizeChannel(payload.chatname || payload.username || '');
    if (!username) {
        return null;
    }
    const cached = getCachedProfile({ username });
    const cachedUserId = normalizeKickNumericId(
        cached?.profile?.user_id ||
        cached?.profile?.id ||
        cached?.profile?.user?.user_id
    );
    return cachedUserId || null;
}

async function deleteKickChatMessage(messageId) {
    if (!messageId) {
        return false;
    }
    await apiFetch(`/public/v1/chat/${encodeURIComponent(String(messageId))}`, {
        method: 'DELETE'
    });
    return true;
}

async function banKickUser(payload = {}) {
    const userId = resolveKickUserIdForSourceControl(payload);
    if (!userId) {
        throw new Error(`Unable to resolve Kick user for ${payload.chatname || payload.username || 'unknown user'}.`);
    }
    if (state.channelId == null) {
        await resolveChannelId();
    }
    await apiFetch('/public/v1/moderation/bans', {
        method: 'POST',
        body: JSON.stringify({
            broadcaster_user_id: Number(state.channelId),
            user_id: Number(userId),
            reason: 'Blocked from Social Stream Ninja'
        })
    });
    return true;
}

const kickBanCommands = new Map();
let verifiedKickRoom = null;

function kickModerationError(target, duration, status, action = duration ? 'timeout' : 'ban') {
    if (!status) return `Kick did not confirm the ${action} for ${target}. Check Kick before retrying.`;
    const hint = status === 401 ? ' Sign in to Kick again.' :
        status === 403 ? ' Check moderation permissions.' : status === 429 ? ' Try again later.' : '';
    return `Kick rejected the ${action} for ${target} (HTTP ${status}).${hint}`;
}

function checkKickAutoBan(body, room) {
    if (!kickAutoBan || !state.channelId || !body || !body.sender) return;
    const owner = String(state.channelId), slug = state.channelSlug, sender = body.sender;
    const userId = String(sender.user_id || sender.id || '');
    const badges = sender.identity?.badges;
    const account = getAuthenticatedKickChannelIdentity().userId;
    const name = sender.username || sender.display_name || userId || 'unknown sender';
    function skipped(reason) {
        if (kickAutoBan.matches?.(body.content)) log(`Kick auto-ban skipped for ${name}. ${reason}`, 'warning');
    }
    let skipReason = '';
    if (!account) skipReason = 'Sign in to Kick again to verify your account.';
    else if (userId === String(account) || userId === owner || sender.is_broadcaster || sender.is_owner) {
        skipReason = 'This is the broadcaster or signed-in account.';
    } else if (!/^\d+$/.test(userId) || sender.is_anonymous || !Array.isArray(badges)) {
        skipReason = 'Could not verify the sender or their role.';
    } else if (hasKickModeratorFlag(sender) || sender.identity?.is_moderator ||
        badges.concat(sender.roles || []).some(b => /^(mod|moderator|broadcaster|owner)$/i.test(b && (b.type || b.name || b)))) {
        skipReason = 'This sender has a protected role.';
    }
    if (skipReason) {
        kickAutoBan.ignoreSplitSender?.(userId);
        skipped(skipReason);
        return;
    }
    const messageId = body.message_id || body.id;
    const sent = toTimestampMs(body.created_at);
    if (!messageId || !Number.isFinite(sent)) {
        skipped('Missing message ID or timestamp.');
        return;
    }
    kickAutoBan.check(owner, messageId, userId, body.content, sent, async (stillEnabled, duration) => {
        if (room && !(verifiedKickRoom && verifiedKickRoom.room === room && verifiedKickRoom.owner === owner)) {
            // Pusher addresses chatrooms; the ban API addresses broadcaster user IDs.
            let channel;
            let reason = 'The chatroom or channel owner did not match.';
            try {
                const response = await fetch('https://kick.com/api/v2/channels/' + encodeURIComponent(slug));
                if (response.ok) channel = await response.json();
                else reason = `Channel lookup failed (HTTP ${response.status}).`;
            } catch (err) {
                if (duration) throw err;
                reason = 'Could not load the channel details.';
            }
            if (!channel || String(channel.chatroom?.id || channel.chatroom_id) !== room ||
                String(channel.user_id || channel.broadcaster_user_id) !== owner) {
                return { roomUnverified: true, message: `Kick chatroom verification failed. ${reason} No ${duration ? 'timeout' : 'ban'} was sent for ${name}.` };
            }
            verifiedKickRoom = { room, owner };
        }
        let token;
        try {
            token = await ensureToken();
        } catch (_) {
            return { message: `Kick could not verify your sign-in. No moderation request was sent for ${name}.` };
        }
        if (!stillEnabled() || !token || token !== state.tokens?.access_token || slug !== state.channelSlug ||
            (room && room !== String(state.socket.chatroomId)) ||
            String(account) !== String(getAuthenticatedKickChannelIdentity().userId)) {
            return { message: `Kick skipped moderation for ${name}. The connection, message or rule changed.` };
        }
        const response = await postKickBan(token, owner, userId, 'Social Stream Ninja moderation', duration);
        return response.ok || { message: kickModerationError(name, duration, response.status) };
    }, room || state.bridge.source, false, name);
}

function postKickBan(token, channelId, userId, reason, duration) {
    return fetch('https://api.kick.com/public/v1/moderation/bans', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ broadcaster_user_id: Number(channelId), user_id: Number(userId), reason, duration: duration ? duration / 60 : undefined })
    });
}

function kickModerationContext() {
    if (!state.tokens?.access_token || !state.channelId || !state.channelSlug) return '';
    const account = getAuthenticatedKickChannelIdentity().userId;
    return account ? [account, state.channelId, state.channelSlug].join(':') : '';
}

function bindKickModeration() {
    if (refreshKickModeration) return;
    refreshKickModeration = window.bindSourceModeration?.(() => {
        const context = kickModerationContext();
        if (context) q('mod-channel').textContent = formatKickChannelHandle(state.channelSlug);
        return context;
    }, moderateKickUser);
}

async function resolveKickModerationTarget(username, token, owner, ownerSlug) {
    // The normal channel lookup can change the connected channel. Verify the displayed
    // slug and owner ID in the same read as the target, even after a late channel lookup.
    const slugs = getKickSlugLookupCandidates(username);
    const query = new URLSearchParams();
    for (const slug of new Set([...slugs, ownerSlug])) query.append('slug', slug);
    const channels = await apiFetch('/public/v1/channels?' + query, {}, false, token);
    if (!channels.data.some(row => normalizeChannel(row.slug) === ownerSlug && Number(row.broadcaster_user_id) === owner)) {
        return { error: 'Kick could not confirm the connected channel. Reconnect before moderating.' };
    }
    const ids = new Set();
    for (const channel of channels.data) {
        if (slugs.includes(normalizeChannel(channel.slug))) ids.add(Number(channel.broadcaster_user_id));
    }
    // Some chatters have no matching channel slug. Never act on a cached name alone.
    state.chatMessageCache.forEach(message => {
        if (normalizeChannel(message.username) === username) ids.add(Number(message.userId));
    });
    const candidates = [...ids].filter(id => Number.isSafeInteger(id) && id > 0);
    if (!candidates.length) return {};
    const users = await apiFetch('/public/v1/users?' + candidates.map(id => 'id=' + id).join('&'), {}, false, token);
    const matches = users.data.filter(user => candidates.includes(Number(user.user_id)) && normalizeChannel(user.name) === username);
    return { userId: matches.length === 1 ? Number(matches[0].user_id) : null };
}

async function moderateKickUser(action, input, minutes, reason) {
    if (!/^@?[a-z0-9_-]{1,25}$/i.test(input)) return 'Enter a Kick username.';
    if (action === 'timeout' && (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080)) {
        return 'Enter a timeout of 1 to 10080 minutes.';
    }
    const context = kickModerationContext();
    const owner = Number(state.channelId);
    if (!context || !Number.isSafeInteger(owner) || owner <= 0) return 'Connect to a Kick channel first.';
    const username = normalizeChannel(input);
    const slug = normalizeChannel(state.channelSlug);
    let token, target;
    try {
        token = await ensureToken();
        target = await resolveKickModerationTarget(username, token, owner, slug);
    } catch (_) {
        return 'Kick could not verify the username. Check your sign-in and try again.';
    }
    const { userId, error } = target;
    if (!userId) return error || 'No exact match. Check the Kick username.';
    if (context !== kickModerationContext() || token !== state.tokens?.access_token) return 'Kick connection changed. Check the channel.';
    if (userId === owner || userId === getAuthenticatedKickChannelIdentity().userId) {
        return 'Cannot moderate the broadcaster or the signed-in account.';
    }
    // postKickBan and the event feed take seconds. Kick accepts only whole minutes.
    const duration = action === 'timeout' ? minutes * 60 : 0;
    const response = action === 'unban'
        ? await fetch('https://api.kick.com/public/v1/moderation/bans', {
            method: 'DELETE',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ broadcaster_user_id: owner, user_id: userId })
        })
        : await postKickBan(token, owner, userId, reason || undefined, duration);
    if (!response.ok) return kickModerationError(username, duration, response.status, action);
    if (context !== kickModerationContext()) return;
    if (action === 'unban') {
        log('Removed ban or timeout for @' + username + '.', 'success');
        return 'Removed ban or timeout for @' + username + '.';
    }
    kickAutoBan?.report?.(action, userId, username, duration);
    return duration ? 'Timed out @' + username + ' for ' + minutes + ' min.' : 'Banned @' + username + '.';
}

async function runKickBanCommand(payload) {
    const entry = kickBanCommands.get(String(payload.messageId || ''));
    const channelId = state.channelId;
    const channelSlug = state.channelSlug;
    const parts = entry ? entry.text.split(/\s+/) : [];
    const username = String(payload.username || '').toLowerCase();
    if (!entry || entry.used || !entry.allowed || entry.channelId !== channelId || entry.channelSlug !== channelSlug ||
        Date.now() - entry.received > 120000 || Date.now() - entry.sent > 120000 ||
        !/^![a-zA-Z0-9_]+$/.test(payload.command || '') || parts.length !== 2 ||
        parts[0].toLowerCase() !== payload.command.toLowerCase() || parts[1].replace(/^@/, '').toLowerCase() !== username ||
        !/^[a-z0-9_-]{1,100}$/.test(username)) {
        return { ok: false, message: 'Ban commands require a recent command from this Kick channel\'s broadcaster or moderators.' };
    }
    entry.used = true;
    try {
        const matches = new Set();
        state.chatMessageCache.forEach(message => {
            if (normalizeChannel(message.username) === normalizeChannel(username) && message.userId) matches.add(String(message.userId));
        });
        const userId = matches.size === 1 ? matches.values().next().value : null;
        if (!userId) return { ok: false, message: 'Kick user not found in this connection. Use a username that has appeared in chat.' };
        const account = getAuthenticatedKickChannelIdentity();
        if (String(userId) === String(channelId) || String(userId) === String(account.userId)) {
            return { ok: false, message: 'Cannot ban the broadcaster or the signed-in account.' };
        }
        const token = await ensureToken();
        if (!state.advancedControls.syncBlockUsers || !channelId || channelId !== state.channelId || channelSlug !== state.channelSlug) {
            return { ok: false, message: 'Kick connection changed. Send the command again in the intended channel.' };
        }
        // Use the existing ban endpoint with a fixed token/channel and no mutation retries.
        const response = await postKickBan(token, channelId, userId, 'Banned by Event Flow command ' + payload.command);
        if (response.ok) {
            kickAutoBan?.report?.('ban', userId, username);
            return { ok: true };
        }
        return { ok: false, message: kickModerationError(username, 0, response.status) };
    } catch (_) {
        return { ok: false, unconfirmed: true, message: 'No ban confirmation received. Check Kick before sending another command.' };
    }
}

async function handleSourceControlRequest(request) {
    const payload = request?.payload || {};
    if (normalizeSourceControlPlatform(request?.platform || payload?.type) !== 'kick') {
        return false;
    }
    if (request.control === 'timeoutUser') {
        if (!state.advancedControls.syncTimeoutUsers) return { ok: false, message: 'Kick mute sync is off.' };
        const duration = Number(payload.duration);
        if (!Number.isInteger(duration) || duration < 60 || duration % 60 || duration > 604800) {
            return { ok: false, message: 'Kick accepts whole minutes from 1 minute to 7 days.' };
        }
        const owner = String(state.channelId || '');
        if (!owner || !payload.channelId || owner !== String(payload.channelId) || !/^\d+$/.test(String(payload.userid || ''))) {
            return { ok: false, message: 'Could not identify the Kick channel or sender for this message.' };
        }
        const name = payload.username || payload.chatname || payload.userid;
        try {
            const token = await ensureToken();
            if (!token || !state.advancedControls.syncTimeoutUsers || owner !== String(state.channelId)) return { ok: false, message: 'The Kick connection changed.' };
            const response = await postKickBan(token, owner, payload.userid, 'Timed out from Social Stream Ninja', duration);
            if (response.ok) {
                kickAutoBan?.report?.('timeout', payload.userid, name, duration);
                return { ok: true };
            }
            const message = kickModerationError(name, duration, response.status);
            log(message, 'warning');
            return { ok: false, message };
        } catch (err) {
            log(kickModerationError(name, duration), 'warning');
            throw err;
        }
    }
    if (request.control === 'moderateSender') return kickAutoBan.moderate(payload);
    if (request.control === 'banCommand') {
        if (!state.advancedControls.syncBlockUsers) return { ok: false, message: 'Kick ban sync is off.' };
        const result = await runKickBanCommand(payload);
        if (!result.ok) log(result.message, 'warning');
        return result;
    }
    if (request.control === 'deleteMessage') {
        if (!state.advancedControls.syncDeleteMessages) {
            return false;
        }
        const messageId = resolveKickDeleteMessageId(payload);
        if (!messageId) {
            log('Skipped dock delete: missing native Kick message ID.', 'warning');
            return false;
        }
        await deleteKickChatMessage(messageId);
        log('Synced dock delete to Kick.', 'info');
        return true;
    }
    if (request.control === 'blockUser') {
        if (!state.advancedControls.syncBlockUsers) {
            return false;
        }
        const name = payload.username || payload.chatname || payload.userid || 'viewer';
        try {
            await banKickUser(payload);
            kickAutoBan?.report?.('ban', payload.userid, name);
        } catch (err) {
            log(kickModerationError(name, 0, getKickApiErrorStatus(err)), 'warning');
            throw err;
        }
        return true;
    }
    return false;
}

function getKickApiErrorStatus(error) {
    const message = error?.message || '';
    const match = /Kick API\s+(\d+):/i.exec(message);
    if (!match) return null;
    const code = Number(match[1]);
    return Number.isFinite(code) ? code : null;
}

function unwrapKickChannelPayload(payload) {
    if (!payload || typeof payload !== 'object') {
        return [];
    }
    const result = [];
    const pushIfObject = (value) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            result.push(value);
        }
    };
    if (Array.isArray(payload.data)) {
        payload.data.forEach(pushIfObject);
    } else {
        pushIfObject(payload.data);
    }
    pushIfObject(payload.channel);
    if (!result.length) {
        pushIfObject(payload);
    }
    return result;
}

function unwrapKickLivestreamPayload(payload) {
    if (!payload || typeof payload !== 'object') {
        return [];
    }
    const result = [];
    const pushIfObject = (value) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            result.push(value);
        }
    };
    if (Array.isArray(payload.data)) {
        payload.data.forEach(pushIfObject);
    } else {
        pushIfObject(payload.data);
    }
    pushIfObject(payload.livestream);
    pushIfObject(payload.stream);
    if (!result.length) {
        pushIfObject(payload);
    }
    return result;
}

function extractKickChannelSlug(payload) {
    if (!payload || typeof payload !== 'object') {
        return '';
    }
    const candidates = [
        payload?.slug,
        payload?.channel_slug,
        payload?.slug_name,
        payload?.slugname,
        payload?.broadcaster_slug,
        payload?.username,
        payload?.user?.slug,
        payload?.user?.username,
        payload?.broadcaster?.slug,
        payload?.broadcaster?.username,
        payload?.channel?.slug,
        payload?.channel?.username,
        payload?.channel?.slug_name,
        payload?.channel?.channel_slug
    ];
    for (const candidate of candidates) {
        const normalized = normalizeChannel(candidate);
        if (normalized) {
            return normalized;
        }
    }
    return '';
}

function normalizeKickNumericId(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.max(0, Math.floor(value));
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (/^\d+$/.test(trimmed)) {
            const parsed = parseInt(trimmed, 10);
            if (Number.isFinite(parsed)) {
                return parsed;
            }
        }
    }
    return null;
}

function pickKickChannelBySlug(channels, slugLower, options = {}) {
    const list = Array.isArray(channels) ? channels : [];
    if (!list.length) return null;
    const matched = list.find(item => extractKickChannelSlug(item) === slugLower);
    if (matched) {
        return matched;
    }
    if (options.allowSingletonWithoutSlug && list.length === 1 && !extractKickChannelSlug(list[0])) {
        return list[0];
    }
    return null;
}

async function fetchKickLivestreamByBroadcasterId(broadcasterUserIdInput) {
    const broadcasterUserId = normalizeKickNumericId(broadcasterUserIdInput);
    if (broadcasterUserId == null) {
        logKickViewerDebug('Livestream lookup skipped: broadcaster user id is missing/invalid.', 'warning');
        return null;
    }
    const queryId = encodeURIComponent(String(broadcasterUserId));
    const paths = [
        `/public/v1/livestreams?broadcaster_user_id[]=${queryId}`,
        `/livestreams?broadcaster_user_id[]=${queryId}`
    ];
    let lastError = null;
    for (const path of paths) {
        try {
            logKickViewerDebug(`Livestream lookup request: ${path}`);
            const data = await apiFetch(path);
            const livestreams = unwrapKickLivestreamPayload(data);
            if (!livestreams.length) {
                logKickViewerDebug(`Livestream lookup returned no rows via ${path}.`);
                return null;
            }
            logKickViewerDebug(`Livestream lookup succeeded via ${path} with ${livestreams.length} row(s).`);
            const matchedLivestream = livestreams.find(item => {
                const itemId = normalizeKickNumericId(
                    item?.broadcaster_user_id ??
                    item?.user_id ??
                    item?.channel?.broadcaster_user_id
                );
                return itemId === broadcasterUserId;
            });
            if (matchedLivestream) {
                return matchedLivestream;
            }
            const returnedIds = livestreams
                .map(item => normalizeKickNumericId(
                    item?.broadcaster_user_id ??
                    item?.user_id ??
                    item?.channel?.broadcaster_user_id
                ))
                .filter(itemId => itemId != null)
                .slice(0, 5);
            logKickViewerDebug(
                `Livestream lookup via ${path} returned ${livestreams.length} row(s), but none matched broadcaster id=${broadcasterUserId}. Sample ids=${returnedIds.length ? returnedIds.join(',') : 'none'}.`,
                'warning'
            );
            continue;
        } catch (err) {
            lastError = err;
            const status = getKickApiErrorStatus(err);
            if (status === 400 || status === 404 || status === 405 || status === 501) {
                logKickViewerDebug(`Livestream lookup path failed (${path}): status=${status}.`, 'warning');
                continue;
            }
            logKickViewerDebug(`Livestream lookup path failed (${path}): ${err?.message || err}`, 'warning');
            throw err;
        }
    }
    if (lastError) {
        throw lastError;
    }
    return null;
}

async function fetchKickChannelBySlug(slugInput, options = {}) {
    const debugContext = typeof options?.debugContext === 'string' ? options.debugContext.trim() : '';
    const requestedSlug = normalizeChannel(slugInput);
    if (!requestedSlug) {
        return null;
    }
    const slugCandidates = getKickSlugLookupCandidates(requestedSlug);
    let lastError = null;
    for (const lookupSlug of slugCandidates) {
        const encodedSlug = encodeURIComponent(lookupSlug);
        const fallbackPaths = [
            `/public/v1/channels?slug=${encodedSlug}`,
            `/channels/${encodedSlug}`,
            `/public/v1/channels/${encodedSlug}`
        ];
        const paths = [];
        if (preferredKickChannelLookupPath) {
            paths.push(preferredKickChannelLookupPath.replace('{slug}', encodedSlug));
        }
        for (const path of fallbackPaths) {
            if (!paths.includes(path)) {
                paths.push(path);
            }
        }
        for (const path of paths) {
            try {
                if (debugContext) {
                    logKickViewerDebug(`${debugContext}: request ${path}`);
                }
                const data = await apiFetch(path);
                const channel = pickKickChannelBySlug(unwrapKickChannelPayload(data), lookupSlug, {
                    allowSingletonWithoutSlug: !path.includes('?slug=')
                });
                if (channel && typeof channel === 'object') {
                    if (path.includes('?slug=')) {
                        preferredKickChannelLookupPath = '/public/v1/channels?slug={slug}';
                    } else if (path.includes('/public/v1/channels/')) {
                        preferredKickChannelLookupPath = '/public/v1/channels/{slug}';
                    } else if (path.includes('/channels/')) {
                        preferredKickChannelLookupPath = '/channels/{slug}';
                    }
                    const resolvedSlug = extractKickChannelSlug(channel) || lookupSlug;
                    if (resolvedSlug !== requestedSlug) {
                        applyResolvedKickSlug(requestedSlug, resolvedSlug, lookupSlug !== requestedSlug ? `alternate lookup @${lookupSlug}` : 'canonical lookup');
                    }
                    if (debugContext) {
                        logKickViewerDebug(`${debugContext}: success via ${path}`);
                    }
                    return channel;
                }
                if (debugContext) {
                    logKickViewerDebug(`${debugContext}: payload via ${path} did not match @${lookupSlug}.`, 'warning');
                }
            } catch (err) {
                lastError = err;
                const status = getKickApiErrorStatus(err);
                if (status === 400 || status === 404 || status === 405 || status === 501) {
                    if (debugContext) {
                        logKickViewerDebug(`${debugContext}: path failed ${path} status=${status}`, 'warning');
                    }
                    if (
                        preferredKickChannelLookupPath &&
                        path === preferredKickChannelLookupPath.replace('{slug}', encodedSlug)
                    ) {
                        preferredKickChannelLookupPath = '';
                    }
                    continue;
                }
                if (debugContext) {
                    logKickViewerDebug(`${debugContext}: path failed ${path} error=${err?.message || err}`, 'warning');
                }
                throw err;
            }
        }
    }
    if (lastError) {
        throw lastError;
    }
    if (debugContext) {
        logKickViewerDebug(`${debugContext}: no channel payload found for @${requestedSlug}.`, 'warning');
    }
    return null;
}

function extractProfileFromTokens() {
    const tokens = state.tokens || {};
    if (!tokens) return null;
    const candidates = [tokens.profile, tokens.user, tokens.account];
    for (const candidate of candidates) {
        if (candidate && typeof candidate === 'object') {
            return candidate;
        }
    }
    const slug =
        tokens.username ||
        tokens.user_login ||
        tokens.userLogin ||
        tokens.user_name ||
        tokens.userName ||
        '';
    if (!slug) {
        return null;
    }
    return {
        id: tokens.user_id || tokens.userId || null,
        username: slug,
        display_name: tokens.display_name || tokens.user_display_name || slug,
        slug
    };
}

function unwrapKickProfile(payload) {
    if (!payload || typeof payload === 'string') {
        return null;
    }
    if (Array.isArray(payload)) {
        return payload.find(item => item && typeof item === 'object') || null;
    }
    if (typeof payload !== 'object') {
        return null;
    }
    const dataField = payload.data;
    if (Array.isArray(dataField)) {
        return dataField.find(item => item && typeof item === 'object') || null;
    }
    if (dataField && typeof dataField === 'object') {
        return dataField;
    }
    for (const key of ['profile', 'user', 'account']) {
        const candidate = payload[key];
        if (!candidate) continue;
        if (Array.isArray(candidate)) {
            const found = candidate.find(item => item && typeof item === 'object');
            if (found) return found;
        } else if (typeof candidate === 'object') {
            return candidate;
        }
    }
    if (payload && Object.keys(payload).length > 0) {
        return payload;
    }
    return null;
}

function applyAuthenticatedProfile(profile, idsHint = null) {
    if (!profile || typeof profile !== 'object') {
        return null;
    }
    state.authUser = profile;
    if (idsHint) {
        rememberProfile(profile, idsHint, state.tokens, state.tokens?.profile, { username: state.channelSlug });
    } else {
        rememberProfile(profile, state.tokens, state.tokens?.profile, { username: state.channelSlug });
    }
    const username = pickFirstString(
        [
            profile.display_name,
            profile.displayName,
            profile.username,
            profile.name,
            profile.user?.display_name,
            profile.user?.username
        ],
        ''
    );
    if (username) {
        state.channelName = username;
    }
    const slug = pickFirstString(
        [
            extractKickChannelSlug(profile),
            idsHint?.username
        ],
        ''
    );
    if (slug && !state.channelSlug) {
		setChannelSlug(slug, { source: 'profile' });
	}
    updateInputsFromState();
    updateAuthStatus();
    return profile;
}

async function loadAuthenticatedProfile() {
    if (!state.tokens?.access_token) return null;
    const cacheIds = resolveProfileIdentifiers(
        state.authUser,
        state.tokens?.profile,
        state.tokens,
        { username: state.channelSlug }
    );
    const cached = cacheIds ? getCachedProfile(cacheIds) : undefined;
    if (cached !== undefined) {
        if (cached.hasProfile && cached.profile) {
            const profile = applyAuthenticatedProfile(cached.profile, cacheIds);
            await ensureAuthenticatedChannelInfo();
            return profile;
        }
        return null;
    }
    if (state.profilePromise) {
        return state.profilePromise;
    }
    state.profilePromise = (async () => {
        let resolvedProfile = null;
        const endpoints = [
            {
                path: '/public/v1/users',
                notFoundMessage:
                    'Kick user details endpoint is still rolling out for this app. Continuing with sign-in information.'
            }
        ];
        for (const endpoint of endpoints) {
            try {
                const data = await apiFetch(endpoint.path);
                const profile = unwrapKickProfile(data);
                if (profile && typeof profile === 'object') {
                    resolvedProfile = applyAuthenticatedProfile(profile, cacheIds);
                    break;
                }
            } catch (err) {
                const message = err?.message || '';
                if (/404/.test(message)) {
                    if (endpoint.notFoundMessage) {
                        log(endpoint.notFoundMessage, 'warning');
                    }
                } else {
                    console.error(`Failed to load Kick profile via ${endpoint.path}`, err);
                    log(
                        `Unable to load Kick profile (${endpoint.path}): ${message || 'unknown error'}`,
                        'warning'
                    );
                }
            }
        }
        if (!resolvedProfile) {
            const fallback = extractProfileFromTokens();
            if (fallback) {
                resolvedProfile = applyAuthenticatedProfile(fallback, cacheIds);
            }
        }
        await ensureAuthenticatedChannelInfo();
        if (resolvedProfile) {
            return resolvedProfile;
        }
        if (state.channelSlug || state.channelId != null) {
            return state.authUser || null;
        }
        if (cacheIds) {
            rememberProfileMiss(cacheIds);
        }
        return null;
    })();
    state.profilePromise.finally(() => {
        state.profilePromise = null;
    });
    return state.profilePromise;
}

async function fetchEventTypes(force = false) {
    const now = Date.now();
    if (!force) {
        if (state.eventTypesUnavailable && eventTypesUnavailableUntil && now < eventTypesUnavailableUntil) {
            return Array.isArray(cachedEventTypes) ? cachedEventTypes : [];
        }
        if (
            Array.isArray(cachedEventTypes) &&
            cachedEventTypesFetchedAt &&
            now - cachedEventTypesFetchedAt < EVENT_TYPES_CACHE_TTL_MS
        ) {
            return cachedEventTypes;
        }
    }
    try {
        const data = await apiFetch('/public/v1/events/types');
        const list = Array.isArray(data?.data) ? data.data : [];
        setCachedEventTypes(list);
        return list;
    } catch (err) {
        const message = err?.message || '';
        const wasUnavailable = state.eventTypesUnavailable;
        if (/404/.test(message)) {
            markEventTypesUnavailable();
            if (!wasUnavailable) {
                log('Kick has not published the event type list for this app yet. Using the default set instead.', 'warning');
            }
        } else {
            log(`Unable to fetch event types: ${message}`, 'error');
        }
        return Array.isArray(cachedEventTypes) ? cachedEventTypes : [];
    }
}

function parseCustomEvents(value) {
    if (!value) return [];
    return value.split(/[,\s]+/).map(item => item.trim()).filter(Boolean);
}

function deriveEventSubscriptions(types) {
    const defaults = [
        'chat.message.sent',
        'channel.followed',
        'channel.subscription.new',
        'channel.subscription.renewal',
        'channel.subscription.gifts',
        'channel.reward.redemption.updated',
        'kicks.gifted',
        'moderation.banned',
        'livestream.status.updated'
    ];
    const subscriptions = [];
    const seen = new Set();
    const sourceTypes = Array.isArray(types) ? types : [];
    const available = new Map(sourceTypes.map(item => [item.name, item]));
    const donationCandidates = sourceTypes
        .filter(item => /(support|donat|tip|kick)/i.test(item.name))
        .map(item => item.name);
    const customNames = parseCustomEvents(state.customEvents);
    for (const name of [...defaults, ...customNames, ...donationCandidates]) {
        if (!name || seen.has(name)) continue;
        const definition = available.get(name);
        subscriptions.push({ name, version: definition?.version || 1 });
        seen.add(name);
    }
    return subscriptions;
}

function getSubscriptionEventName(entry) {
    if (!entry || typeof entry !== 'object') return '';
    const tryValue = value => {
        if (!value) return '';
        if (typeof value === 'string') {
            return value;
        }
        if (typeof value === 'object') {
            return (
                value.name ||
                value.event ||
                value.type ||
                value.event_type ||
                value.topic ||
                ''
            );
        }
        return '';
    };
    // Try direct fields first
    let result = (
        tryValue(entry.event) ||
        tryValue(entry.name) ||
        tryValue(entry.event_name) ||
        tryValue(entry.event_type) ||
        tryValue(entry.type) ||
        tryValue(entry.topic) ||
        tryValue(entry.data) ||
        tryValue(entry.payload) ||
        tryValue(entry.definition) ||
        tryValue(entry.subscription) ||
        ''
    );
    // Try nested events array (Kick may return events as array)
    if (!result && Array.isArray(entry.events) && entry.events.length > 0) {
        result = tryValue(entry.events[0]);
    }
    return result;
}

function formatEventLabel(name) {
    if (!name) return 'event';
    return name
        .split('.')
        .map(part => part ? part.charAt(0).toUpperCase() + part.slice(1) : part)
        .join(' ');
}

function formatKickSubscriptionError(name, rawError) {
    const text = typeof rawError === 'string' ? rawError : rawError?.message || '';
    const eventLabel = formatEventLabel(name);
    if (!text) {
        return `Kick did not confirm ${eventLabel}.`;
    }
    if (/rate limit token/i.test(text) || /retry quota exceeded/i.test(text)) {
        return `Kick temporarily rate-limited ${eventLabel}. Retrying in about ${Math.round(SUBSCRIPTION_RETRY_DELAY_MS / 1000)} seconds.`;
    }
    if (/already exists/i.test(text) || /duplicate/i.test(text)) {
        return `${eventLabel} is already active on Kick.`;
    }
    if (/not authorized/i.test(text)) {
        return `Kick reported that ${eventLabel} isn't enabled for this account. Double-check your Kick developer app scopes.`;
    }
    return `${eventLabel} could not be enabled (Kick replied: ${text})`;
}

function clearSubscriptionRetryTimer() {
    const bucket = state.subscriptionRetry;
    if (bucket?.timer) {
        clearTimeout(bucket.timer);
        bucket.timer = null;
    }
}

function scheduleSubscriptionRetry(delayMs = SUBSCRIPTION_RETRY_DELAY_MS) {
    if (!state.bridge.receiveAlerts) return;
    const bucket = state.subscriptionRetry;
    if (!bucket) {
        return;
    }
    if (bucket.timer) {
        return;
    }
    const delay = Math.max(delayMs, 1000);
    bucket.delayMs = delay;
    bucket.timer = setTimeout(() => {
        bucket.timer = null;
        try {
            maybeAutoStart(true);
        } catch (err) {
            console.error('Kick subscription retry failed to start', err);
        }
    }, delay);
    console.info('[Kick] Scheduling subscription retry in', delay, 'ms');
}

function reportSubscriptionResults(response, requested) {
    const items = Array.isArray(response?.data) ? response.data : [];
    if (!items.length) {
        log('Subscription request submitted.', 'info');
        return;
    }
    const failures = items.filter(item => item?.error);
    const successes = items.filter(item => !item?.error);
    if (successes.length) {
        log(`Subscribed to ${successes.length} event(s).`);
    }
    let scheduledRetry = false;
    failures.forEach(item => {
        const rawError = item?.error;
        const errorText =
            typeof rawError === 'string'
                ? rawError
                : rawError?.message || rawError?.detail || '';
        const isRateLimited = /rate limit token/i.test(errorText) || /retry quota exceeded/i.test(errorText);
        if (isRateLimited && !scheduledRetry) {
            scheduleSubscriptionRetry();
            scheduledRetry = true;
        }
        const message = formatKickSubscriptionError(item?.name, item?.error);
        log(message, 'warning');
        console.warn('Kick subscription error', item);
    });
    const requestedNames = new Set((requested || []).map(evt => evt.name));
    const missing = [...requestedNames].filter(name => !items.some(item => item.name === name));
    if (missing.length) {
        log(`No response returned for: ${missing.join(', ')}`, 'warning');
    }
}

async function resolveChannelId(force = false) {
    const slugInput = state.channelSlug?.trim();
    if (!slugInput) throw new Error('Channel slug required.');
    const slugLower = normalizeChannel(slugInput);
    if (!force && state.channelId && state.lastResolvedSlug === slugLower) {
        log(`Using cached channel ID: ${state.channelId} for slug: ${slugLower}`);
        return state.channelId;
    }
    const previousId = state.channelId;
    const previousSlug = state.lastResolvedSlug;
    log(`Resolving channel ID for slug: ${slugLower}`);
    const channel = await fetchKickChannelBySlug(slugLower);
    if (!channel?.broadcaster_user_id) {
        log(`Channel API response did not include broadcaster_user_id for slug: ${slugLower}`, 'warning');
        throw new Error('Unable to resolve channel user id.');
    }
    const resolvedChatroomId =
        channel?.chatroom_id ??
        channel?.chatroom?.id ??
        channel?.chatroomId ??
        null;
    const resolvedSocketChannelId =
        channel?.channel_id ??
        channel?.chatroom?.channel_id ??
        channel?.channelId ??
        channel?.id ??
        null;
    const resolvedSlug = extractKickChannelSlug(channel);
    const effectiveSlug = resolvedSlug || slugLower;
    if (resolvedSlug && resolvedSlug !== slugLower) {
        applyResolvedKickSlug(slugLower, resolvedSlug, 'channel API lookup');
    }
    state.channelId = channel.broadcaster_user_id;
    state.channelName = channel.slug || channel.channel_description || effectiveSlug || slugInput;
    state.lastResolvedSlug = effectiveSlug;
    if (!state.socket.userId && state.channelId != null) {
        state.socket.userId = String(state.channelId);
    }
    if (resolvedChatroomId != null) {
        state.socket.chatroomId = String(resolvedChatroomId);
        if (state.channelId) verifiedKickRoom = { room: String(resolvedChatroomId), owner: String(state.channelId) };
        postChatroomToCache(effectiveSlug, resolvedChatroomId, channel.broadcaster_user_id);
    }
    if (resolvedSocketChannelId != null) {
        state.socket.channelId = String(resolvedSocketChannelId);
    }
    const initialViewerCount = extractKickViewerCount(channel);
    if (initialViewerCount != null) {
        logKickViewerDebug(`Channel resolve included viewer_count=${initialViewerCount}.`);
        emitKickViewerUpdate(initialViewerCount);
        const liveFlag = extractKickLiveFlag(channel);
        if (typeof liveFlag === 'boolean') {
            kickViewerHeartbeat.isLive = liveFlag;
        }
    } else {
        logKickViewerDebug('Channel resolve did not include viewer_count; waiting for heartbeat snapshot.', 'warning');
    }
    persistConfig();
    log(`Resolved channel: ${state.channelName} (ID: ${state.channelId})`);
    updateInputsFromState();
    refreshKickStreamInfo().catch((err) => {
        logKickWs(`Unable to refresh Kick stream info after channel resolve: ${err?.message || err}`, 'warning');
    });
    if (force || state.channelId !== previousId || previousSlug !== effectiveSlug) {
        requestThirdPartyEmotes({ force: true });
    }
    // Replay any events that were queued before channel resolution
    replayPendingBridgeEvents();
    // Connect Pusher chat socket now that chatroomId may be available
    connectPusherSocket();
    // Reconnect local socket if ninjafy is available
    if (
        supportsLocalSocket() &&
        (state.socket.chatroomId || state.socket.channelId || state.socket.userId || state.channelId) &&
        state.socket.status !== 'connected'
    ) {
        connectLocalSocket(true);
    }
    void sendKickViewerHeartbeat('channel_resolved');
    return state.channelId;
}

function currentWebhookFeed(feed) {
    if (!state.bridge.receiveAlerts || kickEditor?.only) return false;
    // Custom EventSource bridges keep their existing subscription flow.
    return !feed || (feed.ready && state.bridge.source?.feed === feed && feed.channelId === state.channelId);
}

async function subscribeToEvents(options = {}) {
    const feed = state.bridge.source?.feed;
    if (!currentWebhookFeed(feed)) return;
    if (!state.tokens?.access_token) {
        log('Sign in required before subscribing to Kick events.', 'warning');
        return;
    }
    const { events: presetEvents = null, skipListRefresh = false } = options || {};
    try {
        await resolveChannelId();
    } catch (err) {
        log(err.message, 'error');
        return;
    }
    try {
        if (!currentWebhookFeed(feed)) return;
        let events = Array.isArray(presetEvents) ? presetEvents : null;
        if (!events) {
            const eventTypes = await fetchEventTypes();
            events = deriveEventSubscriptions(eventTypes);
        }
        if (!events.length) {
            log('No event types available for subscription. Try signing in again.', 'error');
            return;
        }
        log(`Requesting subscriptions: ${events.map(evt => evt.name).join(', ')}`);
        const payload = {
            method: 'webhook',
            broadcaster_user_id: state.channelId,
            events
        };
        const response = await apiFetch('/public/v1/events/subscriptions', {
            method: 'POST',
            signal: feed?.controller.signal,
            body: JSON.stringify(payload)
        });
        if (!currentWebhookFeed(feed)) return;
        reportSubscriptionResults(response, events);
        if (!skipListRefresh) {
            await listSubscriptions();
        }
        return response;
    } catch (err) {
        if (!currentWebhookFeed(feed)) return;
        if (feed && /Kick API (?:429|5\d\d)|Failed to fetch|NetworkError/i.test(err.message)) scheduleSubscriptionRetry();
        console.error(err);
        log(`Subscription failed: ${err.message}`, 'error');
    }
}

async function listSubscriptions() {
    const feed = state.bridge.source?.feed;
    if (!currentWebhookFeed(feed)) return [];
    if (!state.tokens?.access_token) {
        if (els.subscriptionSummary) {
            els.subscriptionSummary.textContent = 'Sign in required';
            els.subscriptionSummary.className = 'status-chip warning';
        }
        return [];
    }
    try {
        const data = await apiFetch('/public/v1/events/subscriptions', { signal: feed?.controller.signal });
        if (!currentWebhookFeed(feed)) return [];
        const items = Array.isArray(data?.data) ? data.data : [];
        renderSubscriptions(items);
        return items;
    } catch (err) {
        if (!currentWebhookFeed(feed)) return [];
        console.error(err);
        log(`Failed to list subscriptions: ${err.message}`, 'error');
        if (els.subscriptionSummary) {
            els.subscriptionSummary.textContent = 'Subscriptions unavailable';
            els.subscriptionSummary.className = 'status-chip danger';
            els.subscriptionSummary.title = `Failed to list subscriptions: ${err.message}`;
        }
        return [];
    }
}

function renderSubscriptions(items) {
    if (!els.subscriptionSummary) return;
    const list = Array.isArray(items) ? items : [];
    const channelIdKey = state.channelId != null ? String(state.channelId) : null;
    const relevant = channelIdKey
        ? list.filter(item => String(item?.broadcaster_user_id || '') === channelIdKey)
        : list;
    const eventNames = relevant.map(getSubscriptionEventName).filter(Boolean);
    const summary = els.subscriptionSummary;

    if (!list.length) {
        summary.textContent = 'Subscriptions syncing';
        summary.className = 'status-chip warning';
        summary.title = 'No subscriptions detected yet. They will be created automatically after sign-in.';
        return;
    }

    if (!eventNames.length) {
        // Even if we can't parse event names, show count of relevant subscriptions
        if (relevant.length > 0) {
            summary.textContent = `Subscriptions active (${relevant.length})`;
            summary.className = 'status-chip';
            summary.title = `${relevant.length} subscription(s) registered for this channel.`;
            return;
        }
        if (channelIdKey && list.length) {
            const attachedBroadcasterIds = Array.from(
                new Set(
                    list
                        .map(item => String(item?.broadcaster_user_id || '').trim())
                        .filter(Boolean)
                )
            );
            const targetSlug = (state.channelSlug || '').trim();
            summary.textContent = targetSlug
                ? `No access to @${targetSlug} subscription feed`
                : 'No access to this channel subscription feed';
            summary.className = 'status-chip warning';
            summary.title = attachedBroadcasterIds.length
                ? `Webhook subscriptions are currently attached to broadcaster ID(s): ${attachedBroadcasterIds.join(', ')}. Chat can still work here.`
                : 'No channel-scoped subscriptions found for this target yet.';
            return;
        }
        summary.textContent = 'Subscriptions syncing';
        summary.className = 'status-chip warning';
        summary.title = 'Kick has not confirmed channel-scoped subscriptions yet. This usually resolves shortly.';
        return;
    }

    summary.textContent = `Subscriptions active (${eventNames.length})`;
    summary.className = 'status-chip';
    summary.title = `Active events: ${eventNames.join(', ')}`;
}

async function maybeAutoStart(force = false) {
    if (!state.tokens?.access_token) return;
    if (kickEditor?.only) {
        try { await refreshKickStreamInfo(); }
        catch (error) { setKickStreamDetailsStatus(describeKickStreamDetailsError(error), 'error'); }
        return;
    }
    const slug = state.channelSlug?.trim();
    if (!slug) return;

    clearSubscriptionRetryTimer();

    const normalizedSlug = normalizeChannel(slug);
    if (state.autoStart.running) {
        if (force) {
            state.autoStart.pendingForce = true;
        }
        return;
    }
    if (
        !force &&
        state.autoStart.lastSlug === normalizedSlug &&
        (state.bridge.status === 'connected' || state.bridge.status === 'connecting')
    ) {
        return;
    }

    state.autoStart.running = true;
    state.autoStart.pendingForce = false;
    try {
        let channelId;
        try {
            channelId = await resolveChannelId();
        } catch (err) {
            log(err.message, 'error');
            return;
        }

        if (!state.bridge.receiveAlerts) return;
        if (state.bridge.status === 'disconnected' || !state.bridge.source) {
            connectBridge();
        }

        // The hosted bridge finishes any pending expiry before opening the
        // feed. A reconnect after an outage must check Kick again, too.
        if (!state.bridge.source) return;
        const feed = state.bridge.source.feed;
        if (feed && !feed.ready) {
            if (force) feed.force = true;
            return;
        }
        const eventTypes = await fetchEventTypes();
        if (!currentWebhookFeed(feed)) return;
        const desiredEvents = deriveEventSubscriptions(eventTypes);
        const desiredNames = desiredEvents
            .map(evt => evt?.name || evt?.event || evt?.type || '')
            .filter(Boolean);

        const existing = await listSubscriptions();
        if (!currentWebhookFeed(feed)) return;
        const channelIdKey = channelId != null ? String(channelId) : null;
        const forChannel = channelIdKey
            ? existing.filter(item => String(item?.broadcaster_user_id || '') === channelIdKey)
            : existing;
        const existingNames = new Set(forChannel.map(getSubscriptionEventName).filter(Boolean));
        const missing = force
            ? desiredNames
            : desiredNames.filter(name => !existingNames.has(name));

        if (missing.length) {
            log(`Auto-subscribing to: ${missing.join(', ')}`);
            const events = feed ? desiredEvents.filter(evt => missing.includes(evt.name)) : desiredEvents;
            await subscribeToEvents({ events, skipListRefresh: true });
            if (!currentWebhookFeed(feed)) return;
            await listSubscriptions();
        }

        if (currentWebhookFeed(feed)) state.autoStart.lastSlug = normalizedSlug;
    } catch (err) {
        console.error('Auto-start failed', err);
    } finally {
        state.autoStart.running = false;
        if (state.autoStart.pendingForce || state.autoStart.pendingCheck) {
            const retryForced = state.autoStart.pendingForce;
            state.autoStart.pendingForce = false;
            state.autoStart.pendingCheck = false;
            maybeAutoStart(retryForced);
        }
    }
}

function pusherHandlesBridgeChat(hosted) {
    // Hosted noChat suppresses chat and channel alerts together. channel_ carries
    // KicksGifted, which remains on the feed independently of noChat.
    return state.socket.pusherStatus === 'connected' &&
        (!hosted || !!(state.socket.pusherChatReadyAt && state.socket.pusherChannelReadyAt));
}

function syncBridgeChatMode() {
    if (!state.tokens?.access_token || state.bridge.status !== 'connected') return;
    const pusherActive = pusherHandlesBridgeChat(state.bridge.source?.hostedChannelId);
    if (pusherActive === state.bridge.chatDisabled) return;
    connectBridge(true);
}

// Match the hosted bridge's noChat filter while its replacement connects.
const KICK_PUSHER_OVERLAP_EVENTS = new Set([
    'chat.message.sent', 'livestream.status.updated', 'channel.subscription.new', 'channel.subscription.gifts'
]);
const KICK_BRIDGE_HANDOFF_LIMIT = 1000;

// Native EventSource cannot send an Authorization header. The hosted
// bridge writes one JSON data line per event, separated by blank lines.
async function readKickBridgeStream(source, url, signal) {
    const token = await ensureToken();
    if (signal.aborted) return;
    const response = await fetch(url, {
        headers: { Accept: 'text/event-stream', Authorization: 'Bearer ' + token },
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal
    });
    if (signal.aborted) return;
    if (response.status === 401 || response.status === 403) {
        if (token !== state.tokens?.access_token) return connectBridge();
        source.close();
        state.bridge.source = null;
        state.bridge.status = response.status === 403 ? 'forbidden' : 'unauthorized';
        updateBridgeState();
        log(response.status === 403
            ? 'Sign in as the channel owner for Kick webhook alerts and backup chat.'
            : 'Sign in to Kick again for webhook alerts and backup chat.', 'warning');
        return;
    }
    if (response.status !== 200 || !response.body || !/^text\/event-stream\b/i.test(response.headers.get('content-type') || '')) {
        return source.onerror();
    }
    // A webhook started before this request may still be split across reads.
    // Let it finish, but don't stall the new feed if the old one goes silent.
    if (source.previous?.partialLine) {
        await new Promise(resolve => {
            const timer = setTimeout(resolve, 3000);
            source.previous.finishLine = () => {
                clearTimeout(timer);
                resolve();
            };
        });
        if (signal.aborted) return;
    }
    source.partialLine = true;
    source.onopen();
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!signal.aborted) {
        const { done, value } = await reader.read();
        if (signal.aborted) return;
        if (done) {
            if (state.bridge.source !== source) return source.onerror();
            // The bridge closes the old stream when its credential expires.
            if (token !== state.tokens?.access_token) return connectBridge();
            return source.onerror();
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        source.partialLine = !!buffer;
        for (const line of lines) {
            if (signal.aborted) return;
            if (line.startsWith('data:')) source.onmessage({ origin: url.origin, data: line.slice(5).trim() });
        }
        if (!source.partialLine && source.finishLine) {
            source.finishLine();
            source.finishLine = null;
        }
    }
}

function connectBridge(switchChatMode = false) {
    if (!state.bridge.receiveAlerts || kickEditor?.only) return;
    if (!state.tokens?.access_token) {
        log('Bridge requires sign-in.', 'info');
        return;
    }
    state.bridgeUrl = state.bridgeUrl || DEFAULT_CONFIG.bridgeUrl;
    if (!state.bridgeUrl) {
        log('Unable to determine Kick bridge URL.', 'error');
        return;
    }
    try {
        let bridgeUrl = state.bridgeUrl;
        const endpoint = new URL(bridgeUrl, window.location.href);
        const hosted = new URL(DEFAULT_CONFIG.bridgeUrl);
        const isHosted = endpoint.origin === hosted.origin && endpoint.pathname === hosted.pathname;
        const pusherActive = pusherHandlesBridgeChat(isHosted);
        if (state.channelId) {
            bridgeUrl = appendBridgeParam(bridgeUrl, 'channel', String(state.channelId));
        }
        if (pusherActive) {
            bridgeUrl = appendBridgeParam(bridgeUrl, 'noChat', '1');
            log('Bridge connected with noChat (Pusher handles chat).');
        }
        const url = new URL(bridgeUrl, window.location.href);
        // Custom bridges retain their existing transport and never receive
        // the hosted bridge's bearer credential.
        const controller = isHosted ? new AbortController() : null;
        // A mode switch keeps the same owner's alert feed live until the new
        // request succeeds. All other changes close both streams immediately.
        const previous = switchChatMode && controller && state.channelId &&
            state.bridge.source?.hostedChannelId === state.channelId ? state.bridge.source : null;
        if (previous) {
            // A fresh mode switch supersedes any pending retry of the last one.
            clearBridgeRetry();
            kickAutoBan?.forgetSplit?.();
        } else disconnectBridge();
        if (controller && !state.channelId) return;
        const source = controller ? {
            hostedChannelId: state.channelId,
            noChat: pusherActive,
            feed: previous?.feed || {
                channelId: state.channelId, controller: new AbortController(), ready: false, force: false,
                chatIds: new Set()
            },
            previous,
            previousIds: previous ? new Set() : null,
            close() {
                // Only the current stream owns the shared subscription requests.
                if (state.bridge.source === this) this.feed.controller.abort();
                controller.abort();
                this.finishLine?.();
                this.previous?.close();
                this.previous = null;
            }
        } : new EventSource(bridgeUrl, { withCredentials: false });
        state.bridge.chatDisabled = pusherActive;
        state.bridge.source = source;
        state.bridge.status = 'connecting';
        kickViewerHeartbeat.isLive = null;
        updateBridgeState();

        source.onopen = () => {
            if (state.bridge.source !== source) return;
            if (source.previous) {
                // A late full feed can hold messages from the outage. Only discard
                // a pending noChat request when the direct socket drops.
                if (pusherActive && !source.previous.ended && !pusherHandlesBridgeChat(true)) {
                    keepPrevious();
                    return;
                }
                source.previous.close();
                source.previous = null;
            }
            state.bridge.status = 'connected';
            state.bridge.lastErrorLoggedAt = Date.now();
            updateBridgeState();
            log('Connected to webhook bridge.');
            // A Pusher mode switch shares the original feed and its subscriptions.
            if (controller && !source.feed.ready) {
                source.feed.ready = true;
                state.autoStart.lastSlug = '';
                if (state.autoStart.running) state.autoStart.pendingCheck = true;
                else maybeAutoStart(source.feed.force);
            }
            if (controller) syncBridgeChatMode();
        };

        function keepPrevious() {
            state.bridge.source = source.previous;
            state.bridge.chatDisabled = source.previous.noChat;
            source.previous = null;
            source.close();
            state.bridge.status = 'connected';
            updateBridgeState();
        }

        source.onerror = () => {
            source.ended = true;
            if (state.bridge.source !== source) return;
            const now = Date.now();
            const lastLogged = state.bridge.lastErrorLoggedAt || 0;
            const shouldLog = !lastLogged || now - lastLogged > 10000;
            if (shouldLog) {
                const wasConnected = state.bridge.status === 'connected';
                const severity = wasConnected ? 'warning' : 'error';
                const message = wasConnected
                    ? 'Bridge connection interrupted. Retrying shortly...'
                    : 'Unable to reach the bridge. Retrying shortly...';
                log(message, severity);
                state.bridge.lastErrorLoggedAt = now;
            }
            // Only a same-owner mode switch has a previous stream. Authorization
            // failures and sign-out still close both streams immediately.
            if (source.previous && !source.previous.ended) {
                keepPrevious();
                scheduleBridgeRetry();
                return;
            }
            state.bridge.status = 'disconnected';
            updateBridgeState();
            try {
                source.close();
            } catch (_) {
                // Ignore close errors; we'll replace the source during retry.
            }
            if (state.bridge.source === source) {
                kickAutoBan?.forgetSplit?.();
                state.bridge.source = null;
            }
            scheduleBridgeRetry();
        };

        source.onmessage = evt => {
            const current = state.bridge.source;
            if (!evt.data || (current !== source && current?.previous !== source)) return;
            try {
                const packet = JSON.parse(evt.data);
                // During a handoff both streams can carry the same webhook.
                // Only match Kick's event ID, never the viewer or message text.
                const overlaps = KICK_PUSHER_OVERLAP_EVENTS.has(packet.type);
                if (source.previousIds && !overlaps) {
                    if (source.previousIds.delete(packet.messageId)) return;
                    // Shared events arrive in order. A new ID ends the overlap.
                    source.previousIds = null;
                }
                if (controller && overlaps) {
                    if (current !== source && (source.noChat || packet.verified !== true)) return;
                    // Either subscription can start delivering while the other is pending.
                    const chat = packet.type === 'chat.message.sent';
                    const readyAt = chat ? state.socket.pusherChatReadyAt : state.socket.pusherChannelReadyAt;
                    if (!source.noChat && readyAt) {
                        if (packet.verified !== true) return;
                        if (!chat || !packet.body?.message_id) {
                            const sentAt = toTimestampMs(packet.timestamp);
                            if (!sentAt || sentAt >= readyAt) return;
                        }
                        // Keep the channel check, but skip live chat suppression and auto-ban.
                        processBridgeEvent(packet);
                        return;
                    }
                } else if (current !== source && packet.messageId) {
                    current.previousIds.add(packet.messageId);
                    if (current.previousIds.size > KICK_BRIDGE_HANDOFF_LIMIT) {
                        current.previousIds.delete(current.previousIds.values().next().value);
                    }
                }
                if (kickAutoBan && kickAutoBan.enabled && state.bridge.source === source && !state.bridge.chatDisabled &&
                    evt.origin === new URL(DEFAULT_CONFIG.bridgeUrl).origin && packet.verified === true &&
                    packet.type === 'chat.message.sent' && packet.body?.broadcaster?.user_id &&
                    String(packet.body.broadcaster.user_id) === String(state.channelId)) {
                    checkKickAutoBan(packet.body, '');
                }
                handleBridgeEvent(packet);
            } catch (err) {
                console.error('Bridge message parse error', err);
            }
        };
        if (controller) {
            readKickBridgeStream(source, url, controller.signal).catch(() => {
                if (!controller.signal.aborted) source.onerror();
            });
        }
    } catch (err) {
        disconnectBridge();
        console.error('Bridge connection failed', err);
        log('Unable to connect to bridge: ' + err.message, 'error');
        scheduleBridgeRetry();
    }
}

function clearBridgeRetry() {
    if (state.bridge.retryTimer) {
        clearTimeout(state.bridge.retryTimer);
        state.bridge.retryTimer = null;
    }
}

function disconnectBridge() {
    clearBridgeRetry();
    if (state.bridge.source) {
        kickAutoBan?.forgetSplit?.();
        state.bridge.source.close();
        state.bridge.source = null;
    }
    state.bridge.status = 'disconnected';
    state.bridge.lastErrorLoggedAt = 0;
    updateBridgeState();
}

function scheduleBridgeRetry() {
    if (state.bridge.retryTimer) return;
    state.bridge.retryTimer = setTimeout(() => {
        state.bridge.retryTimer = null;
        if (state.bridge.source) syncBridgeChatMode();
        else if (state.bridgeUrl) connectBridge();
    }, 5000);
}

function createBridgeMeta(packet) {
    if (!packet) return null;
    return {
        verified: packet.verified !== false,
        type: packet.type || null,
        messageId: packet.messageId || null,
        timestamp: packet.timestamp || null,
        version: packet.version || null,
        source: packet.source === 'socket' ? 'socket' : 'bridge'
    };
}

const CHANNEL_CONTEXT_KEYWORDS = [
    'channel',
    'broadcaster',
    'streamer',
    'stream',
    'owner',
    'chatroom',
    'room',
    'livestream'
];

const CHANNEL_ID_KEYS = new Set([
    'broadcaster_user_id',
    'broadcasterid',
    'broadcaster_id',
    'channel_id',
    'channelid',
    'chatroom_id',
    'chatroomid',
    'streamer_id',
    'streamerid',
    'stream_id',
    'streamid',
    'livestream_id',
    'livestreamid',
    'room_id',
    'roomid'
]);

const CHANNEL_SLUG_KEYS = new Set([
    'channel_slug',
    'channelslug',
    'slug',
    'slug_name',
    'slugname',
    'broadcaster_slug',
    'broadcasterslug'
]);

function hasChannelContext(key, path) {
    const target = `${key || ''} ${path || ''}`.toLowerCase();
    return CHANNEL_CONTEXT_KEYWORDS.some(keyword => target.includes(keyword));
}

function shouldCollectAsId(key, path) {
    if (!key) return false;
    const lower = key.toLowerCase();
    if (CHANNEL_ID_KEYS.has(lower)) {
        return true;
    }
    if (/_?id$/.test(lower) && hasChannelContext(lower, path)) {
        return true;
    }
    if ((lower === 'user_id' || lower === 'userid') && hasChannelContext(lower, path)) {
        return true;
    }
    return false;
}

function shouldCollectAsSlug(key, path) {
    if (!key) return false;
    const lower = key.toLowerCase();
    if (CHANNEL_SLUG_KEYS.has(lower)) {
        return true;
    }
    if ((lower === 'username' || lower === 'handle') && hasChannelContext(lower, path)) {
        return true;
    }
    return false;
}

function extractSlugFromUrl(value) {
    if (typeof value !== 'string') return null;
    const match = value.match(/kick\.com\/(@?)([a-z0-9_\-.]+)/i);
    if (!match) return null;
    return match[2] ? match[2].replace(/^@+/, '') : null;
}

function collectChannelHints(value, result, path = '', depth = 0, seen = new Set()) {
    if (!value || typeof value !== 'object' || depth > 4 || seen.has(value)) {
        return;
    }
    seen.add(value);
    const entries = Object.entries(value);
    for (const [key, current] of entries) {
        const nextPath = path ? `${path}.${key}` : key;
        if (current == null) {
            continue;
        }
        if (typeof current === 'string' || typeof current === 'number') {
            const str = String(current).trim();
            if (!str) {
                continue;
            }
            if (shouldCollectAsId(key, path)) {
                result.ids.add(str);
            }
            if (shouldCollectAsSlug(key, path)) {
                result.slugs.add(str.replace(/^@+/, '').toLowerCase());
            }
            if (typeof current === 'string') {
                const urlSlug = extractSlugFromUrl(current);
                if (urlSlug) {
                    result.slugs.add(urlSlug.toLowerCase());
                }
            }
        } else if (typeof current === 'object') {
            collectChannelHints(current, result, nextPath, depth + 1, seen);
        }
    }
}

function normalizeIdForComparison(value, expectNumeric) {
    if (value == null) return '';
    const str = String(value).trim();
    if (!str) return '';
    if (!expectNumeric) {
        return str;
    }
    const digits = str.replace(/[^0-9]/g, '');
    return digits || str;
}

function normalizeSlug(value) {
    return normalizeChannel(value);
}

function bridgeEventMatchesCurrentChannel(packet) {
    if (!packet || typeof packet !== 'object') {
        return true;
    }
    // Pusher socket events are already scoped to the correct chatroom channel
    if (packet.source === 'socket') {
        return true;
    }
    const expectedId = state.channelId != null ? String(state.channelId).trim() : '';
    const expectedSlug = normalizeChannel(state.channelSlug);
    if (!expectedId && !expectedSlug) {
        return true;
    }
    const result = {
        ids: new Set(),
        slugs: new Set()
    };
    collectChannelHints(packet.body, result);
    collectChannelHints(packet, result);

    const expectNumeric = expectedId ? /^\d+$/.test(expectedId) : false;
    if (expectedId) {
        const normalizedExpectedId = normalizeIdForComparison(expectedId, expectNumeric);
        for (const candidate of result.ids) {
            if (normalizeIdForComparison(candidate, expectNumeric) === normalizedExpectedId) {
                return true;
            }
        }
    }
    if (expectedSlug) {
        const normalizedExpectedSlug = normalizeSlug(expectedSlug);
        for (const candidate of result.slugs) {
            if (normalizeSlug(candidate) === normalizedExpectedSlug) {
                return true;
            }
        }
    }
    if (!result.ids.size && !result.slugs.size) {
        return true;
    }
    return false;
}

function updateBridgeState() {
    updateCompactChatState();
    syncKickViewerHeartbeat(true);
    if (!els.bridgeState) return;
    if (state.bridge.status === 'connected') {
        els.bridgeState.textContent = 'Bridge connected';
        els.bridgeState.className = 'status-chip';
    } else if (state.bridge.status === 'forbidden' || state.bridge.status === 'unauthorized') {
        els.bridgeState.textContent = state.bridge.status === 'forbidden' ? 'Bridge needs channel owner' : 'Bridge needs sign-in';
        els.bridgeState.className = 'status-chip warning';
    } else if (state.bridge.status === 'connecting') {
        els.bridgeState.textContent = 'Bridge connecting';
        els.bridgeState.className = 'status-chip warning';
    } else {
        els.bridgeState.textContent = 'Bridge disconnected';
        els.bridgeState.className = 'status-chip danger';
    }
    notifyKickCaptureStatus();
    notifyLiteStatus('bridge');
}

function processBridgeEvent(packet, isReplay = false) {
    if (!packet) return;
    const body = packet.body || {};
    const type = packet.type || body?.event || 'unknown';
    const bridgeMeta = createBridgeMeta(packet);
    const sourceLabel = packet.source === 'socket' ? 'Socket' : 'Bridge';
    if (!isReplay && type !== 'chat.message.sent') {
        log(`${sourceLabel} event received: ${type} (channelId: ${state.channelId}, slug: ${state.channelSlug})`);
    }
    const challenge = packet.challenge || body?.challenge;
    if (challenge) {
        const level = bridgeMeta?.verified === false ? 'warning' : 'info';
        log(`Kick webhook verification challenge received. Bridge responded with: ${challenge}`, level);
        return;
    }
    if (!type || type === 'unknown') {
        log('Bridge event missing type field.', 'warning');
        return;
    }
    if (bridgeMeta?.verified === false && !isReplay) {
        log(`Received unverified webhook event: ${type}`, 'warning');
    }
    if (!bridgeEventMatchesCurrentChannel(packet)) {
        if (!ignoredEventTypesLogged.has(type)) {
            ignoredEventTypesLogged.add(type);
            log(`Ignoring ${type} for a different Kick channel (expected: ${state.channelId}/${state.channelSlug}).`, 'info');
        }
        return;
    }
    if (type === 'chat.message.sent') {
        void forwardChatMessage(body, bridgeMeta);
        return;
    }
    if (
        type === 'chat.message.deleted' ||
        type === 'chat.message.removed' ||
        /chat\..*(deleted|removed|delete)/i.test(type)
    ) {
        forwardDeletedMessage(body, bridgeMeta);
        return;
    }
    if (type === 'moderation.banned' || type === 'chat.user.banned' || isKickBanEventName(type) || looksLikeKickBanPayload(body)) {
        void forwardBannedUser(body, bridgeMeta);
        return;
    }
    if (type === 'channel.followed') {
        forwardFollower(body, bridgeMeta);
        return;
    }
    if (type.startsWith('channel.subscription.')) {
        forwardSubscription(type, body, bridgeMeta);
        return;
    }
    if (type === 'channel.reward.redemption.updated') {
        forwardRewardRedemption(type, body, bridgeMeta);
        return;
    }
    if (type === 'kicks.gifted') {
        forwardKicksGifted(type, body, bridgeMeta);
        return;
    }
    if (isKickHostEventName(type)) {
        forwardKickRaid(type, body, bridgeMeta);
        return;
    }
    if (/support|donat|tip|kick/i.test(type)) {
        forwardSupportEvent(type, body, bridgeMeta);
        return;
    }
    if (type === 'livestream.status.updated') {
        forwardLiveStatus(body, bridgeMeta);
        return;
    }
    log(`Unhandled event: ${type}`);
}

function handleBridgeEvent(packet) {
    if (!packet) return;
    // Socket-sourced events are already scoped to the correct chatroom — skip queue
    if (state.channelId == null && state.channelSlug && packet.source !== 'socket') {
        const type = packet.type || packet.body?.event || 'unknown';
        if (pendingBridgeEvents.length < MAX_PENDING_EVENTS) {
            pendingBridgeEvents.push(packet);
            if (type !== 'chat.message.sent') {
                log(`Queued ${type} event (waiting for channel resolution)`);
            }
        }
        return;
    }
    const packetType = packet.type || packet.body?.event || '';
    if (packetType === 'chat.message.sent' && shouldIgnoreBridgeChatEvent(packet)) {
        return;
    }
    processBridgeEvent(packet, false);
}

function replayPendingBridgeEvents() {
    if (!pendingBridgeEvents.length) return;
    const count = pendingBridgeEvents.length;
    log(`Replaying ${count} queued event(s) after channel resolution`);
    while (pendingBridgeEvents.length > 0) {
        const packet = pendingBridgeEvents.shift();
        processBridgeEvent(packet, true);
    }
}

function shouldIgnoreBridgeChatEvent(packet) {
    const type = packet?.type || packet?.body?.event || '';
    if (type !== 'chat.message.sent') return false;
    // Don't ignore events that came from the socket itself
    if (packet?.source === 'socket') return false;
    // Activity from the last socket cannot cover the gap before a new subscription.
    if (state.bridge.source?.hostedChannelId && state.socket.pusherStatus === 'connected' &&
        !state.socket.pusherChatReadyAt && packet.verified === true && packet.body?.message_id) return false;
    if (!supportsLocalSocket() && state.socket.pusherStatus !== 'connected') return false;
    if (state.socket?.status !== 'connected') return false;
    const lastSocketChatAt = Number(state.socket?.lastChatEventAt || 0);
    if (!lastSocketChatAt) return false;
    if (Date.now() - lastSocketChatAt > SOCKET_CHAT_ACTIVITY_WINDOW_MS) return false;
    return true;
}

async function forwardChatMessage(evt, bridgeMeta) {
    const channelId = state.channelId;
    const pendingMessage = {};
    try {
        const payload = evt || {};
        const message = payload.message || payload.data?.message || payload.payload?.message || payload;
        const sender = payload.sender || payload.user || message?.sender || payload.profile || {};
        if (!message) {
            log('Chat event missing message payload.', 'warning');
            return;
        }
        const rawMessageId = message?.id || payload.message_id || payload.id || null;
        const nativeMessageId = rawMessageId == null ? '' : String(rawMessageId).trim();
        // Both directions of a mode switch share the same owner's feed.
        // A delayed copy may arrive after either stream has closed.
        const feed = state.bridge.source?.feed;
        if (nativeMessageId && feed?.channelId === channelId && feed?.chatIds) {
            if (feed.chatIds.has(nativeMessageId)) return;
            feed.chatIds.add(nativeMessageId);
            if (feed.chatIds.size > KICK_BRIDGE_HANDOFF_LIMIT) feed.chatIds.delete(feed.chatIds.values().next().value);
        }
        const bridgeMessageId = bridgeMeta?.messageId || null;
        const resolvedId = rawMessageId ?? bridgeMessageId;
        const profileSources = [
            sender,
            message?.sender,
            payload.profile,
            payload.user,
            evt?.sender
        ];
        // Both chat transports have already run native auto-moderation. Register
        // pending deletes before yielding, but keep excluded viewers out of the profile cache.
        const ids = resolveProfileIdentifiers(...profileSources);
        const content = extractMessageContent(message) || extractMessageContent(payload) || '';
        const rawEventType =
            message?.type ||
            payload.event ||
            payload.type ||
            message?.event ||
            message?.message_type ||
            payload.message_type ||
            payload.event_type ||
            'chat';
        resolvePendingKickChatEcho(resolvedId, content, rawEventType, ids);
        pendingMessage.id = resolvedId == null ? '' : String(resolvedId);
        pendingMessage.chatname = sender.display_name || sender.username || ids?.username || '';
        pendingKickMessages.add(pendingMessage);
        const check = globalThis.SSNChatRetention?.check({
            type: 'kick', userid: ids?.userId, username: ids?.username || payload.username
        }, true);
        const privacy = check && await check;
        if (privacy?.matched) {
            // The bounded reply cache also resolves manual moderation targets. Keep only
            // the account keys and the flag that prevents a later reply restoring the quote.
            const marker = { excluded: true, userId: ids?.userId, username: sender.username || ids?.username || payload.username };
            rememberKickChatMessage(resolvedId, marker);
            if (bridgeMessageId && bridgeMessageId !== resolvedId) rememberKickChatMessage(bridgeMessageId, marker);
            return;
        }
        if (pendingMessage.deleted) return;
        const { profile: actorProfile } = gatherProfileState(...profileSources);
        const chatname =
            actorProfile.displayName ||
            pickDisplayName([
                sender?.display_name,
                sender?.username,
                sender?.name,
                message?.sender?.display_name,
                message?.sender?.username,
                payload.username
            ]);
        pendingMessage.chatname = chatname;
        const badgeCandidates = collectBadgesFromSources(...profileSources);
        // Fresh identity selection/order takes precedence over cached profile badges.
        const hasFreshBadges = profileSources.some(source => source && [source.identity, source, source.profile, source.membership, source.subscription]
            .some(value => value && [value.badges, value.badges_v2, value.badge_collection, value.badgeCollection].some(Array.isArray)));
        const rawBadges = hasFreshBadges ? badgeCandidates : actorProfile.badges || [];
        const badges = formatBadgesForDisplay(rawBadges);
        let chatimg =
            actorProfile.avatar ||
            pickImage(
                sender?.profile_picture,
                sender?.profilePicture,
                sender?.avatar,
                message?.sender?.profile_picture,
                message?.sender?.profilePicture,
                message?.sender?.avatar
            );
        const lookupUsername = pickFirstString(
            [
                sender?.username,
                sender?.slug,
                message?.sender?.username,
                message?.sender?.slug,
                payload?.username,
                payload?.user?.username,
                payload?.profile?.username,
                ids?.username
            ],
            ''
        );
        if (!chatimg && lookupUsername) {
            // Avatar lookup with timeout: don't block message delivery waiting for avatar.
            // If timeout wins, message is sent without avatar; queueAvatarLookup continues
            // in background and will call updateChatFeedAvatar to backfill when ready.
            const avatarPromise = queueAvatarLookup(ids, lookupUsername, resolvedId);
            if (avatarPromise) {
                try {
                    const resolvedAvatar = await Promise.race([
                        avatarPromise,
                        delay(AVATAR_LOOKUP_TIMEOUT_MS)
                    ]);
                    if (typeof resolvedAvatar === 'string' && resolvedAvatar.trim()) {
                        chatimg = resolvedAvatar;
                    }
                } catch (_) {}
            }
        }
        const fallbackColor = collectNameColorFromSources(...profileSources);
        const nameColor = actorProfile.nameColor || fallbackColor || '';
        if (pendingMessage.deleted || privacy?.matched) return;
        const chatmessageHtml = renderKickMessageHtml(message, content, payload);
        const membership = actorProfile.membership || pickFirstString(
            [
                sender?.membership,
                sender?.membership_name,
                sender?.membership?.name,
                sender?.membership?.display_name,
                sender?.subscription?.name,
                payload?.membership,
                payload?.membership_name,
                message?.membership,
                message?.membership_name
            ],
            ''
        );
        const isModerator =
            actorProfile.isMod === true ||
            sender?.is_moderator === true ||
            sender?.moderator === true ||
            (Array.isArray(sender?.roles) && sender.roles.some(
                role => typeof role === 'string' && role.toLowerCase().includes('mod')
            ));
        const channelBranding = resolveChannelBranding();
        const donationLabel = extractChatDonationLabel(message, payload);
        const normalizedEvent = mapKickChatEventToSocialStream(rawEventType, content, donationLabel);
        // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
        const textOnlyMode = Boolean(isTextOnlyMode());
        const replyDetails = !settings.excludeReplyingTo && (chatmessageHtml || content) && extractReplyDetails(message, payload);
        const parent = replyDetails && globalThis.SSNChatRetention?.check({
            type: 'kick', userid: replyDetails.userId, username: replyDetails.username || replyDetails.author
        });
        const quote = parent && await parent;
        if (pendingMessage.deleted || privacy?.matched) return;
        const messagePayload = {
            type: 'kick',
            chatname,
            chatmessage: chatmessageHtml,
            chatimg: chatimg || '',
            chatbadges: badges,
            nameColor: nameColor || '',
            membership: membership || '',
            hasDonation: donationLabel,
            // Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
            textonly: textOnlyMode
        };
        if (resolvedId != null) {
            const normalizedId = typeof resolvedId === 'string' ? resolvedId : String(resolvedId);
            messagePayload.id = normalizedId;
        }
        if (nativeMessageId) {
            messagePayload.meta = { messageId: nativeMessageId };
            if (channelId != null) messagePayload.meta.channelId = String(channelId);
            if (isSettingEnabled('blocklistedwords') && isSettingEnabled('listedwordsplit')) {
                const sentAt = toTimestampMs(message.created_at || payload.created_at);
                if (sentAt > 0) messagePayload.meta.createdAt = sentAt;
            }
        }
        if (ids?.userId) {
            messagePayload.userid = ids.userId;
        }
        if (lookupUsername) {
            messagePayload.username = lookupUsername;
        }
        if (isModerator) {
            messagePayload.mod = true;
        }
        if (actorProfile.isVip) {
            messagePayload.vip = true;
        }
        if (channelBranding.sourceName) {
            messagePayload.sourceName = channelBranding.sourceName;
        }
        if (channelBranding.sourceImg) {
            messagePayload.sourceImg = channelBranding.sourceImg;
        }
        if (replyDetails && !quote?.matched) {
            if (replyDetails.label) {
                messagePayload.initial = replyDetails.label;
            }
            messagePayload.reply = chatmessageHtml;
            // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
            if (textOnlyMode) {
                const prefix = replyDetails.label ? `${replyDetails.label}: ` : '';
                const baseText = content || '';
                const combined = `${prefix}${baseText}`.trim();
                messagePayload.chatmessage = combined || baseText || replyDetails.label || '';
            } else if (replyDetails.label) {
                const safeReply = escapeHtml(replyDetails.label);
                messagePayload.chatmessage = `<i><small>${safeReply}:&nbsp;</small></i> ${chatmessageHtml}`;
            }
            const replyMeta = buildKickReplyMeta(replyDetails);
            if (Object.keys(replyMeta).length) {
                if (!messagePayload.meta) {
                    messagePayload.meta = {};
                }
                messagePayload.meta.reply = replyMeta;
            }
        }
        // Only include event for actual non-chat/system cases.
        if (normalizedEvent) {
            messagePayload.event = normalizedEvent;
        }
        const cacheContext = {
            authorName: chatname,
            userId: ids?.userId,
            username: lookupUsername,
            html: chatmessageHtml,
            plainText: content || stripKickMessageHtml(chatmessageHtml)
        };
        rememberKickChatMessage(resolvedId, cacheContext);
        if (nativeMessageId && nativeMessageId !== normalizeKickMessageId(resolvedId)) {
            rememberKickChatMessage(nativeMessageId, cacheContext);
        }
        if (bridgeMessageId && bridgeMessageId !== normalizeKickMessageId(resolvedId)) {
            rememberKickChatMessage(bridgeMessageId, cacheContext);
        }
        const commandText = String(content || '').trim();
        if (nativeMessageId && !normalizedEvent && commandText.charAt(0) === '!' && commandText.length <= 200) {
            const now = Date.now();
            kickBanCommands.forEach((entry, id) => { if (now - entry.received > 120000) kickBanCommands.delete(id); });
            const nativeMod = sender.is_moderator === true || sender.moderator === true || sender.identity?.moderator === true ||
                (Array.isArray(sender.roles) && sender.roles.some(role => /^(mod|moderator)$/i.test(role))) ||
                (Array.isArray(sender.identity?.badges) && sender.identity.badges.some(badge => badge && /^(mod|moderator)$/i.test(badge.type || badge.name || '')));
            if (!kickBanCommands.has(nativeMessageId)) kickBanCommands.set(nativeMessageId, {
                text: commandText, allowed: nativeMod || (!!ids?.userId && String(ids.userId) === String(state.channelId)),
                channelId: state.channelId, channelSlug: state.channelSlug, received: now, used: false,
                sent: toTimestampMs(message.created_at || payload.created_at || bridgeMeta?.timestamp) || now
            });
            while (kickBanCommands.size > 100) kickBanCommands.delete(kickBanCommands.keys().next().value);
        }
        pushMessage(messagePayload);
        appendChatFeedMessage(messagePayload, content);
    } catch (err) {
        console.error('Failed to handle Kick chat message', err);
    } finally {
        pendingKickMessages.delete(pendingMessage);
    }
}

function resolveChannelBranding() {
    const { profile } = gatherProfileState(
        state.authUser,
        state.tokens?.profile,
        state.tokens,
        {
            username: state.channelSlug || '',
            display_name: state.channelName || '',
            slug: state.channelSlug || ''
        }
    );
    const sourceName = pickFirstString(
        [
            state.channelName,
            state.channelSlug,
            profile?.displayName,
            profile?.username
        ],
        ''
    );
    const sourceImg = profile?.avatar || '';
    return {
        sourceName,
        sourceImg
    };
}

function looksLikeKickRewardMessage(messageText = '', rawType = '') {
    const normalizedText = typeof messageText === 'string'
        ? messageText
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
        : '';
    const normalizedType = typeof rawType === 'string'
        ? rawType
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
        : '';

    if (/\b(redeem|reward|channel[_ .-]?points?|loyalty[_ .-]?points?)\b/i.test(normalizedType)) {
        return true;
    }

    if (!normalizedText) {
        return false;
    }

    const rewardPatterns = [
        /^(?:has redeemed|redeemed)\b/,
        /^(?:ha canjeado|canjeo)\b/,
        /^(?:rescatou|resgatou)\b/,
        /^(?:ha riscattato)\b/,
        /^(?:a echange|a rachete)\b/,
        /^hat .+ eingelost\b/,
        /^heeft .+ ingewisseld\b/
    ];

    return rewardPatterns.some(pattern => pattern.test(normalizedText));
}

function mapKickChatEventToSocialStream(rawType, plainMessage = '', donationLabel = '') {
    const typeLower = typeof rawType === 'string' ? rawType.trim().toLowerCase() : '';
    const textLower = typeof plainMessage === 'string' ? plainMessage.trim().toLowerCase() : '';

    // Match the legacy DOM source semantics first.
    if (looksLikeKickRewardMessage(textLower, typeLower)) {
        return 'reward';
    }
    if (/gift/.test(typeLower)) {
        return 'subscription_gift';
    }

    // Chat payloads should not leak Kick-native type names as `data.event`.
    if (
        !typeLower ||
        typeLower === 'chat' ||
        typeLower === 'message' ||
        typeLower === 'chatroom_message' ||
        typeLower === 'chat.message.sent' ||
        typeLower.indexOf('reply') !== -1 ||
        typeLower === 'user' ||
        typeLower === 'bot'
    ) {
        return '';
    }

    // Keep donation parsing compatible with legacy payload expectations.
    if (donationLabel && /donat|tip|support|kick/.test(typeLower)) {
        return 'donation';
    }

    // Legacy DOM source emits `true` for generic non-chat system notices.
    // Preserve that behavior for migration parity.
    return true;
}

function extractChatDonationLabel(...sources) {
    const visited = new Set();
    const amountFields = ['amount', 'value', 'total', 'quantity', 'kicks', 'gifted_amount', 'gift_amount', 'price', 'amount_total', 'price_amount'];
    const currencyFields = ['currency', 'unit', 'unit_name', 'currency_code', 'symbol', 'currencySymbol'];
    const nestedKeys = [
        'donation',
        'tip',
        'support',
        'gift',
        'kicks',
        'kicks_gift',
        'kicksGift',
        'purchase',
        'payment',
        'monetization',
        'economy',
        'order',
        'transaction',
        'data',
        'payload',
        'details',
        'meta',
        'extra'
    ];

    const formatAmount = value => {
        if (value == null) return '';
        if (typeof value === 'number') {
            return Number.isFinite(value) ? value.toString() : '';
        }
        if (typeof value === 'string') {
            const trimmed = value.trim();
            return trimmed || '';
        }
        if (typeof value === 'object') {
            if ('amount' in value) return formatAmount(value.amount);
            if ('value' in value) return formatAmount(value.value);
        }
        return '';
    };

    const formatCurrency = value => {
        if (!value) return '';
        if (typeof value === 'string') {
            const trimmed = value.trim();
            return trimmed ? trimmed.toUpperCase() : '';
        }
        if (typeof value === 'object') {
            if ('currency' in value) return formatCurrency(value.currency);
            if ('code' in value) return formatCurrency(value.code);
            if ('unit' in value) return formatCurrency(value.unit);
            if ('symbol' in value) {
                const symbol = typeof value.symbol === 'string' ? value.symbol.trim() : '';
                if (symbol) return symbol;
            }
        }
        return '';
    };

    const readEntry = entry => {
        if (!entry || typeof entry !== 'object') {
            return '';
        }
        const amountCandidate = amountFields
            .map(field => entry[field])
            .map(formatAmount)
            .find(Boolean);
        if (!amountCandidate) {
            return '';
        }
        const currencyCandidate = currencyFields
            .map(field => entry[field])
            .map(formatCurrency)
            .find(Boolean);
        return currencyCandidate ? `${amountCandidate} ${currencyCandidate}` : amountCandidate;
    };

    const walk = value => {
        if (!value) return '';
        if (typeof value === 'string' || typeof value === 'number') {
            return '';
        }
        if (visited.has(value)) {
            return '';
        }
        if (Array.isArray(value)) {
            for (const item of value) {
                const result = walk(item);
                if (result) {
                    return result;
                }
            }
            return '';
        }
        if (typeof value !== 'object') {
            return '';
        }
        visited.add(value);
        const direct = readEntry(value);
        if (direct) {
            return direct;
        }
        for (const key of nestedKeys) {
            if (!Object.prototype.hasOwnProperty.call(value, key)) {
                continue;
            }
            const result = walk(value[key]);
            if (result) {
                return result;
            }
        }
        return '';
    };

    for (const source of sources) {
        const result = walk(source);
        if (result) {
            return result;
        }
    }
    return '';
}

function normalizeKickMessageId(value) {
    if (value === undefined || value === null) {
        return '';
    }
    return String(value).trim();
}

function pickKickMessageId(candidates) {
    for (const candidate of candidates || []) {
        const normalized = normalizeKickMessageId(candidate);
        if (normalized) {
            return normalized;
        }
    }
    return '';
}

function looksLikeKickMessageId(value) {
    const normalized = normalizeKickMessageId(value);
    if (!normalized) {
        return false;
    }
    return /^\d{5,}$/.test(normalized) ||
        /^[0-9a-f]{16,}$/i.test(normalized) ||
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalized);
}

function stripKickMessageHtml(value) {
    return typeof value === 'string'
        ? value.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
        : '';
}

function normalizeKickReplyText(value) {
    return typeof value === 'string'
        ? value.replace(/\s+/g, ' ').trim()
        : normalizeKickMessageId(value);
}

function lookupKickChatMessage(messageId) {
    const normalizedId = normalizeKickMessageId(messageId);
    if (!normalizedId || !state.chatMessageCache) {
        return null;
    }
    return state.chatMessageCache.get(normalizedId) || null;
}

function rememberKickChatMessage(messageId, context = {}) {
    const normalizedId = normalizeKickMessageId(messageId);
    if (!normalizedId || !state.chatMessageCache) {
        return;
    }
    if (state.chatMessageCache.has(normalizedId)) {
        state.chatMessageCache.delete(normalizedId);
    }
    const html = typeof context?.html === 'string' ? context.html : '';
    const plainText = normalizeKickReplyText(context?.plainText || stripKickMessageHtml(html));
    state.chatMessageCache.set(normalizedId, context.excluded ? context : {
        messageId: normalizedId,
        authorName: normalizeKickReplyText(context.authorName || ''),
        userId: normalizeKickMessageId(context.userId),
        username: normalizeKickReplyText(context.username || ''),
        html,
        plainText,
        timestamp: Date.now()
    });
    while (state.chatMessageCache.size > KICK_REPLY_CACHE_LIMIT) {
        const oldestKey = state.chatMessageCache.keys().next().value;
        state.chatMessageCache.delete(oldestKey);
    }
}

function extractReplyMessageId(value) {
    if (!value || typeof value !== 'object') {
        if (typeof value === 'number' || looksLikeKickMessageId(value)) {
            return normalizeKickMessageId(value);
        }
        return '';
    }
    return pickKickMessageId([
        value.id,
        value.message_id,
        value.messageId,
        value.messageID,
        value.chat_message_id,
        value.chatMessageId,
        value.reply_message_id,
        value.replyMessageId,
        value.reply_to_message_id,
        value.replyToMessageId,
        value.parent_message_id,
        value.parentMessageId,
        value.referenced_message_id,
        value.referencedMessageId,
        value.original_message_id,
        value.originalMessageId,
        value.initial_message_id,
        value.initialMessageId,
        value.data?.id,
        value.data?.message_id,
        value.data?.messageId,
        value.message?.id,
        value.message?.message_id,
        value.message?.messageId
    ]);
}

function buildKickReplyLabel(author, text) {
    const cleanAuthor = normalizeKickReplyText(author || '');
    const cleanText = normalizeKickReplyText(text || '');
    if (cleanAuthor && cleanText) {
        return `${cleanAuthor}: ${cleanText}`;
    }
    return cleanAuthor || cleanText || '';
}

function buildKickReplyMeta(replyDetails) {
    const meta = {};
    if (!replyDetails || typeof replyDetails !== 'object') {
        return meta;
    }
    if (replyDetails.messageId) {
        meta.messageId = String(replyDetails.messageId);
    }
    if (replyDetails.userId) meta.userId = replyDetails.userId;
    if (replyDetails.username) meta.username = replyDetails.username;
    if (replyDetails.author) {
        meta.author = replyDetails.author;
    }
    if (replyDetails.text) {
        meta.text = replyDetails.text;
    }
    return meta;
}

function extractReplyDetails(message, payload) {
    // The chat socket splits the parent across two fields. The webhook uses replies_to.
    const metadata = message?.metadata || payload?.metadata;
    const original = metadata?.original_sender && {
        id: metadata.original_message?.id,
        content: metadata.original_message?.content,
        sender: metadata.original_sender
    };
    const candidates = [
        { value: message?.reply_to_message_id, explicitId: true },
        { value: message?.replyToMessageId, explicitId: true },
        { value: message?.reply_to_id, explicitId: true },
        { value: message?.replyToId, explicitId: true },
        { value: message?.parent_message_id, explicitId: true },
        { value: message?.parentMessageId, explicitId: true },
        { value: message?.referenced_message_id, explicitId: true },
        { value: message?.referencedMessageId, explicitId: true },
        { value: message?.replies_to },
        { value: message?.reply_to },
        { value: original },
        { value: message?.replyTo },
        { value: message?.replied_to },
        { value: message?.parent },
        { value: message?.thread?.parent },
        { value: message?.quoted_message },
        { value: message?.quote },
        { value: message?.reference },
        { value: message?.referenced_message },
        { value: message?.original_message },
        { value: message?.initial_message },
        { value: payload?.reply_to_message_id, explicitId: true },
        { value: payload?.replyToMessageId, explicitId: true },
        { value: payload?.reply_to_id, explicitId: true },
        { value: payload?.replyToId, explicitId: true },
        { value: payload?.parent_message_id, explicitId: true },
        { value: payload?.parentMessageId, explicitId: true },
        { value: payload?.referenced_message_id, explicitId: true },
        { value: payload?.referencedMessageId, explicitId: true },
        { value: payload?.replies_to },
        { value: payload?.reply_to },
        { value: payload?.reply },
        { value: payload?.parent },
        { value: payload?.reference },
        { value: payload?.referenced_message },
        { value: payload?.original_message },
        { value: payload?.initial_message }
    ];
    const visited = new Set();
    const nestedKeys = [
        'message',
        'payload',
        'data',
        'reply',
        'reply_to',
        'replyTo',
        'replied_to',
        'parent',
        'quoted_message',
        'quote',
        'reference',
        'referenced_message',
        'original_message',
        'initial_message'
    ];

    const resolve = (value, explicitId) => {
        if (!value) return null;
        if (typeof value === 'string' || typeof value === 'number') {
            const text = normalizeKickReplyText(value);
            if (!text) {
                return null;
            }
            if (explicitId) {
                const messageId = normalizeKickMessageId(value);
                const cached = messageId ? lookupKickChatMessage(messageId) : null;
                const cachedText = cached ? cached.plainText : '';
                const cachedAuthor = cached ? cached.authorName : '';
                return {
                    text: cachedText || '',
                    author: cachedAuthor || '',
                    userId: cached?.userId,
                    username: cached?.username,
                    label: buildKickReplyLabel(cachedAuthor, cachedText),
                    messageId
                };
            }
            return {
                text,
                author: '',
                label: text
            };
        }
        if (Array.isArray(value)) {
            for (const item of value) {
                const result = resolve(item, false);
                if (result) {
                    return result;
                }
            }
            return null;
        }
        if (typeof value !== 'object') {
            return null;
        }
        if (visited.has(value)) {
            return null;
        }
        visited.add(value);
        const messageId = extractReplyMessageId(value);
        const cached = messageId ? lookupKickChatMessage(messageId) : null;
        const text = normalizeKickReplyText(extractMessageContent(value) || (cached ? cached.plainText : ''));
        // The author's display name may differ from the account used for opt-outs.
        const sender = value.sender || value.user || value.author;
        const id = sender?.user_id || sender?.id || value.user_id || cached?.userId;
        const userId = /^[1-9][0-9]*$/.test(id) ? String(id) : '';
        const username = pickFirstString([sender?.username, value.username, cached?.username]);
        const author = pickFirstString(
            [
                value?.sender?.display_name,
                value?.sender?.username,
                value?.user?.display_name,
                value?.user?.username,
                value?.author?.display_name,
                value?.author?.username,
                value?.identity?.display_name,
                value?.identity?.username,
                value?.username,
                value?.name,
                cached ? cached.authorName : ''
            ],
            ''
        );
        if (!text) {
            for (const key of nestedKeys) {
                if (!Object.prototype.hasOwnProperty.call(value, key)) {
                    continue;
                }
                const nested = resolve(value[key], false);
                if (!nested) {
                    continue;
                }
                const nestedText = normalizeKickReplyText(nested.text || '');
                const nestedAuthor = author || nested.author || '';
                return {
                    text: nestedText,
                    author: nestedAuthor,
                    userId: userId || nested.userId,
                    username: username || nested.username,
                    label: buildKickReplyLabel(nestedAuthor, nestedText) || nested.label || '',
                    messageId: messageId || nested.messageId || ''
                };
            }
        }
        const label = buildKickReplyLabel(author, text);
        if (label || messageId) {
            return {
                text,
                author,
                userId,
                username,
                label,
                messageId
            };
        }
        return null;
    };

    let replyDetails = null;
    for (const candidate of candidates) {
        const result = resolve(candidate.value, candidate.explicitId === true);
        if (!result) {
            continue;
        }
        if (!replyDetails) {
            replyDetails = result;
        } else if (!replyDetails.messageId || !result.messageId || replyDetails.messageId === result.messageId) {
            // An ID-only cache miss must not hide quote text supplied elsewhere in the event.
            replyDetails.messageId = replyDetails.messageId || result.messageId;
            replyDetails.author = replyDetails.author || result.author || '';
            replyDetails.userId = replyDetails.userId || result.userId;
            replyDetails.username = replyDetails.username || result.username;
            replyDetails.text = replyDetails.text || result.text || '';
            replyDetails.label = buildKickReplyLabel(replyDetails.author, replyDetails.text);
        }
        if (lookupKickChatMessage(replyDetails.messageId)?.excluded) return null;
        if (replyDetails.author && replyDetails.text) {
            return replyDetails;
        }
    }
    return replyDetails;
}

function forwardDeletedMessage(evt, bridgeMeta) {
    // Kick's chat socket gives the delete event its own ID and nests the message ID.
    const messageId = pickFirstString(
        [
            evt?.message_id,
            evt?.messageId,
            evt?.message?.id,
            evt?.id,
            evt?.data?.message_id,
            evt?.data?.messageId,
            evt?.data?.id
        ],
        ''
    );

    const actorSources = [
        evt?.sender,
        evt?.user,
        evt?.profile,
        evt?.message?.sender,
        evt
    ];
    const { profile: actorProfile } = gatherProfileState(...actorSources);
    const chatname =
        actorProfile.displayName ||
        pickDisplayName([
            evt?.sender?.display_name,
            evt?.sender?.username,
            evt?.user?.display_name,
            evt?.user?.username,
            evt?.profile?.display_name,
            evt?.profile?.username,
            evt?.message?.sender?.display_name,
            evt?.message?.sender?.username
        ]) ||
        '';

    if (!messageId && !chatname) {
        log('Delete event received without message ID or user.', 'warning');
        return;
    }
    const payload = { type: 'kick' };
    if (messageId) payload.id = String(messageId);
    if (chatname) {
        payload.chatname = chatname;
    }
    pushDeleteMessage(payload);

    const prefix = bridgeMeta?.verified === false ? '[DELETE !]' : '[DELETE]';
    log(`${prefix} message removed${chatname ? ` by ${chatname}` : ''}`);
}

function normalizeKickBanDurationSeconds(value) {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = parseInt(String(value).replace(/[^0-9]/g, ''), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function getKickProfileUrl(username) {
    const normalized = normalizeChannel(username || '');
    return normalized ? `https://kick.com/${normalized}` : '';
}

async function forwardBannedUser(evt, bridgeMeta) {
    const metadata = evt?.metadata || evt?.data?.metadata || {};
    // A ban can include both the affected viewer and the moderator as sender.
    // Keep their profiles separate before caching, deleting chat or notifying widgets.
    const bannedUserSources = [
        evt?.banned_user, evt?.bannedUser, evt?.data?.banned_user,
        evt?.target_user, evt?.targetUser, evt?.target,
        { user_id: evt?.target_user_id ?? evt?.targetUserId }
    ];
    const moderator = resolveProfileIdentifiers(
        evt?.moderator, evt?.mod, evt?.banned_by, evt?.bannedBy, evt?.actor, evt?.data?.moderator,
        { user_id: evt?.moderator_id ?? evt?.moderatorId, username: evt?.moderator_username || evt?.moderator_name }
    );
    function sameUser(a, b) {
        if (a?.userId && b?.userId) return a.userId === b.userId;
        if (a?.username && b?.username) return a.username === b.username;
        return null;
    }
    const flatUser = {
        user_id: evt?.user_id ?? evt?.userId ?? (evt?.username ? evt?.id : null),
        username: evt?.username || evt?.user_login || evt?.user_name || evt?.name,
        display_name: evt?.display_name || evt?.displayName,
        profile_picture: evt?.profile_picture || evt?.profilePicture || evt?.profile_picture_url || evt?.avatar
    };
    let targetIds = resolveProfileIdentifiers(...bannedUserSources);
    for (const source of [evt?.user, evt?.data?.user, evt?.profile, flatUser, evt?.sender, evt?.message?.sender]) {
        if (!source) continue;
        const candidate = resolveProfileIdentifiers(source);
        if (sameUser(candidate, moderator)) continue;
        const matchesTarget = sameUser(candidate, targetIds);
        if (matchesTarget === false) continue;
        // Older events split the target's ID, name and picture across fields.
        // A separate sender must match a known target before adding any details.
        if (targetIds && !matchesTarget && (source === evt?.sender || source === evt?.message?.sender)) continue;
        bannedUserSources.push(source);
        targetIds = resolveProfileIdentifiers(...bannedUserSources);
    }
    // Keep the live delete and moderation report even when the announcement is excluded.
    const ids = targetIds;
    const check = globalThis.SSNChatRetention?.check({ type: 'kick', userid: ids?.userId, username: ids?.username });
    const privacy = check && await check;
    const bannedProfile = privacy?.matched ? buildProfileSnapshot(...bannedUserSources) || {} :
        gatherProfileState(...bannedUserSources).profile;
    const displayName = bannedProfile.displayName || ids?.username || '';
    const username = ids?.username || normalizeChannel(displayName);
    let avatarUrl = bannedProfile.avatar || '';
    if (!privacy?.matched && !avatarUrl && username) {
        const avatarPromise = queueAvatarLookup(ids, username, null);
        if (avatarPromise) {
            try {
                const resolvedAvatar = await Promise.race([
                    avatarPromise,
                    delay(AVATAR_LOOKUP_TIMEOUT_MS)
                ]);
                if (typeof resolvedAvatar === 'string' && resolvedAvatar.trim()) {
                    avatarUrl = resolvedAvatar;
                }
            } catch (_) {}
        }
    }

    if (displayName || username) {
        pushDeleteMessage({ type: 'kick', chatname: displayName || username }, { userId: ids?.userId, username });
    }

    let durationSeconds = normalizeKickBanDurationSeconds(
        evt?.duration_seconds ??
        evt?.durationSeconds ??
        evt?.timeout_seconds ??
        evt?.timeoutSeconds ??
        evt?.duration ??
        evt?.ban_duration ??
        evt?.banDuration ??
        metadata?.duration_seconds ??
        metadata?.durationSeconds
    );
    const bannedAt = pickFirstString([evt?.banned_at, evt?.bannedAt, evt?.created_at, evt?.createdAt, metadata?.created_at, metadata?.createdAt], '');
    const endsAt = pickFirstString([evt?.expires_at, evt?.expiresAt, evt?.ends_at, evt?.endsAt, metadata?.expires_at, metadata?.expiresAt], '');
    if (!durationSeconds && bannedAt && endsAt) {
        const startMs = Date.parse(bannedAt);
        const endMs = Date.parse(endsAt);
        if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
            durationSeconds = Math.round((endMs - startMs) / 1000);
        }
    }
    const permanent = evt?.permanent === true || evt?.is_permanent === true || metadata?.permanent === true || metadata?.is_permanent === true || (!durationSeconds && !endsAt);
    const meta = {
        platform: 'kick',
        action: durationSeconds || endsAt ? 'timeout' : 'ban',
        username,
        displayName: displayName || username,
        userId: ids?.userId || '',
        avatarUrl: avatarUrl || '',
        profileUrl: getKickProfileUrl(username),
        // Keep the widget fields without sharing moderator details or free-text reasons.
        moderator: '',
        moderatorId: '',
        reason: '',
        durationSeconds,
        permanent,
        bannedAt: toTimestampMs(bannedAt),
        endsAt: toTimestampMs(endsAt),
        verified: bridgeMeta?.verified !== false
    };

    if (!privacy?.matched) pushMessage({
        type: 'kick',
        event: 'user_banned',
        meta
    });

    const target = meta.displayName || meta.username || meta.userId || 'Kick user';
    if (!meta.verified) log(`Unverified Kick ${meta.action} for ${target}.`, 'warning');
    else if (kickAutoBan?.report) kickAutoBan.report(meta.action, meta.userId, target, meta.durationSeconds, true);
    else log(`Kick ${meta.action} for ${target}.`);
}

function kickEventAccount(evt, account) {
    // The outer id belongs to the event. Only an account ID outranks a login.
    const userId = account?.user_id ?? account?.userId ?? account?.id ?? evt?.user_id ?? evt?.userId;
    const username = pickFirstString([account?.username, account?.user_login, account?.slug, evt?.username]);
    const actor = { type: 'kick' };
    if (userId) actor.userid = String(userId);
    if (username) actor.username = username;
    else actor.chatname = account?.display_name || account?.displayName || account?.name || evt?.display_name;
    return actor;
}

async function forwardFollower(evt, bridgeMeta) {
    const followerCountCandidates = [
        evt?.total_followers,
        evt?.follower_count,
        evt?.followers_count,
        evt?.total_followers_count,
        evt?.count,
        evt?.meta?.total,
        evt?.meta?.count,
        evt?.summary?.followers,
        evt?.summary?.follower_count,
        evt?.channel?.followers_count,
        evt?.channel?.follower_count,
        evt?.broadcaster?.followers_count
    ];
    let followerTotal = null;
    for (const candidate of followerCountCandidates) {
        if (typeof candidate === 'number' && Number.isFinite(candidate)) {
            followerTotal = candidate;
            break;
        }
        if (typeof candidate === 'string') {
            const digits = candidate.replace(/[^0-9]/g, '');
            if (!digits) {
                continue;
            }
            const parsed = parseInt(digits, 10);
            if (Number.isFinite(parsed)) {
                followerTotal = parsed;
                break;
            }
        }
    }

    if (followerTotal != null) {
        pushMessage({
            type: 'kick',
            event: 'follower_update',
            meta: followerTotal
        });
    }

    const actor = kickEventAccount(evt, evt?.follower || evt?.user || evt?.profile || evt?.account);
    const check = globalThis.SSNChatRetention?.check(actor);
    if (check && (await check)?.matched) return;
    const followerSources = [
        evt?.follower,
        evt?.user,
        evt?.profile,
        evt?.account,
        evt
    ];
    const { profile: followerProfile } = gatherProfileState(...followerSources);
    const follower =
        followerProfile.displayName ||
        pickDisplayName([
            evt?.follower?.display_name,
            evt?.follower?.username,
            evt?.user?.display_name,
            evt?.user?.username,
            evt?.username
        ]) ||
        '';
    const chatimg =
        followerProfile.avatar ||
        pickImage(
            evt?.follower?.profile_picture,
            evt?.follower?.profilePicture,
            evt?.follower?.avatar,
            evt?.user?.profile_picture,
            evt?.user?.profilePicture,
            evt?.user?.avatar
        ) ||
        null;
    const newFollowerLabel = getTranslation('kick-new-follower-message', 'New follower');
    const startedFollowingLabel = getTranslation('kick-started-following-message', 'started following');
    const chatmessage = follower
        ? formatTranslation('kick-follower-alert-message', '{name} started following', { name: follower })
        : newFollowerLabel;

    pushMessage({
        ...actor,
        event: 'new_follower',
        chatname: follower || '',
        chatmessage: escapeHtml(chatmessage),
        chatimg: chatimg || ''
    });
    appendAlertsFeedEntry({
        kind: 'follower',
        actor: follower || newFollowerLabel,
        message: startedFollowingLabel,
        avatar: chatimg || ''
    });
    const prefix = bridgeMeta?.verified === false ? '[FOLLOW ⚠]' : '[FOLLOW]';
    log(`${prefix} ${follower || newFollowerLabel}`);
}


function takeNumber(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string') {
        const normalized = value.replace(/,/g, '').trim();
        if (!normalized) {
            return null;
        }
        const parsed = Number(normalized);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
        const match = normalized.match(/-?\d+(?:\.\d+)?/);
        if (match) {
            const extracted = Number(match[0]);
            if (Number.isFinite(extracted)) {
                return extracted;
            }
        }
    }
    return null;
}

function extractKickRaidViewerCount(evt) {
    let viewers = extractKickViewerCount(evt);
    if (viewers != null) {
        return viewers;
    }
    const data = evt?.data || {};
    const viewerCandidates = [
        evt?.numberViewers,
        evt?.number_viewers,
        evt?.viewerCount,
        evt?.viewer_count,
        evt?.viewers,
        evt?.count,
        evt?.host_viewer_count,
        evt?.hostViewerCount,
        evt?.host_viewers,
        evt?.hostViewers,
        evt?.raider_viewer_count,
        evt?.raiderViewerCount,
        evt?.raider_viewers,
        evt?.raiderViewers,
        data?.numberViewers,
        data?.number_viewers,
        data?.viewerCount,
        data?.viewer_count,
        data?.viewers,
        data?.count,
        data?.host_viewer_count,
        data?.hostViewerCount,
        data?.host_viewers,
        data?.hostViewers
    ];
    for (const candidate of viewerCandidates) {
        viewers = takeNumber(candidate);
        if (viewers != null) {
            return Math.max(0, Math.floor(viewers));
        }
    }
    return null;
}

async function forwardKickRaid(eventType, evt, bridgeMeta) {
    const data = evt?.data || {};
    const hostSources = [
        evt?.host,
        evt?.hoster,
        evt?.raider,
        evt?.sender,
        evt?.user,
        evt?.from,
        data?.host,
        data?.hoster,
        data?.raider,
        data?.sender,
        data?.user,
        data?.from,
        evt
    ];
    const { profile: hostProfile } = gatherProfileState(...hostSources);
    const raider = hostProfile.displayName || pickFirstString([
        evt?.host?.display_name,
        evt?.host?.username,
        evt?.hoster?.display_name,
        evt?.hoster?.username,
        evt?.raider?.display_name,
        evt?.raider?.username,
        evt?.sender?.display_name,
        evt?.sender?.username,
        evt?.user?.display_name,
        evt?.user?.username,
        evt?.from?.display_name,
        evt?.from?.username,
        evt?.host_display_name,
        evt?.hostDisplayName,
        evt?.host_username,
        evt?.hostUsername,
        evt?.raider_display_name,
        evt?.raiderDisplayName,
        evt?.raider_username,
        evt?.raiderUsername,
        data?.host?.display_name,
        data?.host?.username,
        data?.hoster?.display_name,
        data?.hoster?.username,
        data?.raider?.display_name,
        data?.raider?.username,
        data?.host_display_name,
        data?.hostDisplayName,
        data?.host_username,
        data?.hostUsername
    ]);
    const chatname = raider || getTranslation('kick-viewer-label', 'Kick viewer');
    const viewers = extractKickRaidViewerCount(evt);
    const viewerLabel = viewers === 1
        ? getTranslation('kick-raid-one-viewer-label', '1 viewer')
        : formatTranslation('kick-raid-viewers-label', '{count} viewers', {
            count: viewers != null ? viewers : getTranslation('kick-raid-unknown-viewers', 'unknown')
        });
    const chatmessage = formatTranslation('kick-raid-alert-message', '{name} has raided you with {viewers}', {
        name: chatname,
        viewers: viewerLabel
    });
    const chatimg =
        hostProfile.avatar ||
        pickImage(
            evt?.host?.profile_picture,
            evt?.host?.profilePicture,
            evt?.host?.avatar,
            evt?.hoster?.profile_picture,
            evt?.hoster?.profilePicture,
            evt?.hoster?.avatar,
            evt?.raider?.profile_picture,
            evt?.raider?.profilePicture,
            evt?.raider?.avatar,
            evt?.sender?.profile_picture,
            evt?.sender?.profilePicture,
            evt?.sender?.avatar,
            evt?.user?.profile_picture,
            evt?.user?.profilePicture,
            evt?.user?.avatar,
            evt?.host_profile_picture,
            evt?.hostProfilePicture,
            evt?.raider_profile_picture,
            evt?.raiderProfilePicture,
            data?.host?.profile_picture,
            data?.host?.profilePicture,
            data?.host?.avatar,
            data?.raider?.profile_picture,
            data?.raider?.profilePicture,
            data?.raider?.avatar
        );
    const fromId = pickFirstString([
        evt?.host_user_id != null ? String(evt.host_user_id) : '',
        evt?.hostUserId != null ? String(evt.hostUserId) : '',
        evt?.host?.user_id != null ? String(evt.host.user_id) : '',
        evt?.host?.id != null ? String(evt.host.id) : '',
        evt?.hoster?.user_id != null ? String(evt.hoster.user_id) : '',
        evt?.raider?.user_id != null ? String(evt.raider.user_id) : '',
        evt?.sender?.user_id != null ? String(evt.sender.user_id) : '',
        evt?.user?.user_id != null ? String(evt.user.user_id) : '',
        data?.host_user_id != null ? String(data.host_user_id) : '',
        data?.hostUserId != null ? String(data.hostUserId) : '',
        data?.host?.user_id != null ? String(data.host.user_id) : '',
        data?.raider?.user_id != null ? String(data.raider.user_id) : ''
    ]);
    const fromLogin = normalizeChannel(pickFirstString([
        evt?.host_slug,
        evt?.hostSlug,
        evt?.host_channel_slug,
        evt?.hostChannelSlug,
        evt?.host?.channel_slug,
        evt?.host?.slug,
        evt?.host?.username,
        evt?.hoster?.channel_slug,
        evt?.hoster?.username,
        evt?.raider?.channel_slug,
        evt?.raider?.username,
        evt?.sender?.channel_slug,
        evt?.sender?.username,
        evt?.user?.channel_slug,
        evt?.user?.username,
        evt?.host_username,
        evt?.hostUsername,
        data?.host_slug,
        data?.hostSlug,
        data?.host_channel_slug,
        data?.hostChannelSlug,
        data?.host?.channel_slug,
        data?.host?.slug,
        data?.host?.username,
        data?.raider?.channel_slug,
        data?.raider?.username,
        data?.host_username,
        data?.hostUsername
    ]));
    const meta = { eventType };
    if (fromId) {
        meta.fromId = fromId;
    }
    if (fromLogin) {
        meta.fromLogin = fromLogin;
    }
    if (viewers != null) {
        meta.viewers = viewers;
    }

    const actor = kickEventAccount(null, { user_id: fromId, username: fromLogin, display_name: chatname });
    const check = globalThis.SSNChatRetention?.check(actor);
    if (check && (await check)?.matched) return;
    pushMessage({
        ...actor,
        event: 'raid',
        chatname,
        chatmessage: escapeHtml(chatmessage),
        chatimg: chatimg || '',
        meta
    });
    appendAlertsFeedEntry({
        kind: 'event',
        actor: chatname,
        message: viewerLabel,
        avatar: chatimg || ''
    });

    const prefix = bridgeMeta?.verified === false ? '[RAID !]' : '[RAID]';
    log(`${prefix} ${chatname}${viewers != null ? ` - ${viewers} viewers` : ''}`);
}

function formatKickAmountLabel(amount, currency) {
    if (amount == null || amount === '') {
        return '';
    }
    const amountText = typeof amount === 'number' && Number.isFinite(amount)
        ? String(amount)
        : String(amount).trim();
    if (!amountText) {
        return '';
    }
    const currencyText = typeof currency === 'string' ? currency.trim() : '';
    return currencyText ? `${amountText} ${currencyText}` : amountText;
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

function shouldSkipKickRewardRedemption(redemptionId, status, redeemedAt, bridgeMeta) {
    const normalizedStatus = status.trim().toLowerCase();
    // Use redemption identity, not delivery identity or text: updates can have
    // different webhook IDs, and two genuine redemptions can have identical text.
    const key = redemptionId ? 'redemption:' + redemptionId
        : bridgeMeta?.messageId ? 'delivery:' + bridgeMeta.messageId : '';
    if (key && state.seenRewardRedemptions.has(key)) return true;
    if (normalizedStatus === 'rejected') {
        // Also suppress a delayed pending notification arriving after rejection.
        if (key) state.seenRewardRedemptions.add(key);
        return true;
    }
    if (normalizedStatus && normalizedStatus !== 'pending' && normalizedStatus !== 'accepted') return true;
    const redeemedTime = toTimestampMs(redeemedAt);
    if (Number.isFinite(redeemedTime) && redeemedTime < state.rewardCaptureStartedAt) return true;
    // Queue-skipping rewards may arrive already accepted. Require their original
    // redemption time so an approval of an old request cannot become a new alert.
    if (normalizedStatus === 'accepted' && !Number.isFinite(redeemedTime)) return true;
    // Keep identities for this channel's capture lifetime, including reconnects.
    // Expiring them after a short interval would replay later approvals.
    if (key) state.seenRewardRedemptions.add(key);
    return false;
}

async function forwardRewardRedemption(eventType, evt, bridgeMeta) {
    const actor = kickEventAccount(evt, evt?.redeemer || evt?.user || evt?.sender || evt?.profile);
    const check = globalThis.SSNChatRetention?.check(actor);
    if (check && (await check)?.matched) return;
    const reward = evt?.reward || evt?.channel_reward || evt?.reward_detail || {};
    const redeemerSources = [
        evt?.redeemer,
        evt?.user,
        evt?.sender,
        evt?.profile,
        evt
    ];
    const { profile: redeemerProfile } = gatherProfileState(...redeemerSources);
    const redeemer = redeemerProfile.displayName || pickDisplayName([
        evt?.redeemer?.display_name,
        evt?.redeemer?.username,
        evt?.user?.display_name,
        evt?.user?.username,
        evt?.sender?.display_name,
        evt?.sender?.username,
        evt?.username
    ]);
    const chatimg =
        redeemerProfile.avatar ||
        pickImage(
            evt?.redeemer?.profile_picture,
            evt?.redeemer?.profilePicture,
            evt?.redeemer?.avatar,
            evt?.user?.profile_picture,
            evt?.user?.profilePicture,
            evt?.user?.avatar,
            evt?.sender?.profile_picture,
            evt?.sender?.profilePicture,
            evt?.sender?.avatar
        );
    const rewardTitle = pickFirstString([
        reward?.title,
        reward?.name,
        evt?.reward_title,
        evt?.rewardName,
        evt?.title
    ], getTranslation('kick-reward-label', 'Reward'));
    const userInput = pickFirstString([
        evt?.user_input,
        evt?.userInput,
        evt?.input,
        evt?.message,
        evt?.comment,
        reward?.user_input
    ], '');
    const status = pickFirstString([evt?.status, evt?.redemption_status], '');
    const rawRedemptionId = evt?.id ?? evt?.redemption_id ?? evt?.redemptionId ?? null;
    const rawRewardId = reward?.id ?? evt?.reward_id ?? evt?.rewardId ?? null;
    const redemptionId = rawRedemptionId == null ? '' : String(rawRedemptionId).trim();
    const rewardId = rawRewardId == null ? '' : String(rawRewardId).trim();
    const cost = takeNumber(reward?.cost ?? evt?.cost ?? evt?.reward_cost);
    const description = pickFirstString([reward?.description, evt?.description], '');
    const redeemedAt = toTimestampMs(evt?.redeemed_at || evt?.redeemedAt || evt?.created_at);
    if (shouldSkipKickRewardRedemption(redemptionId, status, redeemedAt, bridgeMeta)) return;
    const messageSegments = [];
    if (rewardTitle) {
        messageSegments.push(rewardTitle);
    }
    if (userInput) {
        messageSegments.push(userInput);
    }
    const chatmessage = messageSegments.join(' - ') || getTranslation('kick-reward-redeemed-message', 'Reward redeemed');
    const meta = {
        eventType,
        redemptionId: redemptionId || null,
        rewardId: rewardId || null,
        rewardTitle,
        cost: cost ?? null,
        status: status || null,
        userInput,
        redeemedAt,
        description,
        redeemer
    };
    const messagePayload = {
        ...actor,
        event: 'reward',
        timestamp: redeemedAt,
        chatname: redeemer || getTranslation('kick-viewer-label', 'Kick viewer'),
        chatmessage: escapeHtml(chatmessage),
        chatimg: chatimg || '',
        meta
    };
    pushMessage(messagePayload);
    const prefix = bridgeMeta?.verified === false ? '[REWARD !]' : '[REWARD]';
    log(`${prefix} ${redeemer || 'Kick viewer'} - ${chatmessage}${status ? ` (${status})` : ''}`);
}


async function forwardSubscription(eventType, evt, bridgeMeta) {
    const subscriberSources = [
        evt?.subscriber,
        evt?.user,
        evt?.recipient,
        evt?.target,
        evt
    ];
    const gifterSources = [
        evt?.gifter,
        evt?.gifted_by,
        evt?.sender,
        evt
    ];
    const isGift = /gift/i.test(eventType || '');
    const subscriberAccount = evt?.subscriber || evt?.user || evt?.recipient || evt?.target;
    const gifterAccount = evt?.gifter || evt?.gifted_by || evt?.sender;
    const actor = kickEventAccount(evt, isGift ? gifterAccount || subscriberAccount : subscriberAccount || gifterAccount);
    const check = globalThis.SSNChatRetention?.check(actor);
    if (check && (await check)?.matched) return;
    const { profile: subscriberProfile } = gatherProfileState(...subscriberSources);
    const { profile: gifterProfile } = gatherProfileState(...gifterSources);
    const subscriber = subscriberProfile.displayName || pickDisplayName([
        evt?.subscriber?.display_name,
        evt?.subscriber?.username,
        evt?.user?.display_name,
        evt?.user?.username,
        evt?.gifter?.display_name,
        evt?.gifter?.username
    ]);
    const gifter = gifterProfile.displayName || pickDisplayName([
        evt?.gifter?.display_name,
        evt?.gifter?.username,
        evt?.gifted_by?.display_name,
        evt?.gifted_by?.username
    ]);
    const subscriberImage =
        subscriberProfile.avatar ||
        pickImage(
            evt?.subscriber?.profile_picture,
            evt?.subscriber?.profilePicture,
            evt?.subscriber?.avatar,
            evt?.user?.profile_picture,
            evt?.user?.profilePicture,
            evt?.user?.avatar
        );
    const gifterImage =
        gifterProfile.avatar ||
        pickImage(
            evt?.gifter?.profile_picture,
            evt?.gifter?.profilePicture,
            evt?.gifter?.avatar,
            evt?.gifted_by?.profile_picture,
            evt?.gifted_by?.profilePicture,
            evt?.gifted_by?.avatar
        );
    const totalGifted = takeNumber(evt?.gifted_quantity ?? evt?.quantity ?? evt?.total_gifted ?? evt?.totalGifted);
    const duration = takeNumber(evt?.duration ?? evt?.months ?? evt?.streak ?? evt?.tenure);
    const rawPlan = evt?.tier ?? evt?.plan ?? evt?.membership ?? null;
    const plan = rawPlan == null ? null : String(rawPlan).trim() || null;
    const meta = {
        eventType,
        subscriber: subscriber || null,
        gifter: gifter && gifter !== subscriber ? gifter : null,
        totalGifted: totalGifted ?? null,
        duration: duration ?? null,
        plan
    };
    const isRenewal = /renew/i.test(eventType || '');
    let eventName;
    let chatname;
    let chatmessage;
    if (isGift) {
        eventName = 'subscription_gift';
        chatname = gifter || subscriber || getTranslation('kick-viewer-label', 'Kick viewer');
        const giftedCount = totalGifted && totalGifted > 0 ? totalGifted : 1;
        const receiverLabel = subscriber && subscriber !== chatname
            ? formatTranslation('kick-gift-recipient-suffix', ' to {recipient}', { recipient: subscriber })
            : '';
        chatmessage = giftedCount === 1
            ? formatTranslation('kick-gifted-one-sub-message', '{name} gifted 1 sub{recipient}!', {
                name: chatname,
                recipient: receiverLabel
            })
            : formatTranslation('kick-gifted-subs-message', '{name} gifted {count} subs{recipient}!', {
                name: chatname,
                count: giftedCount,
                recipient: receiverLabel
            });
    } else if (isRenewal) {
        eventName = 'resub';
        chatname = subscriber || gifter || getTranslation('kick-viewer-label', 'Kick viewer');
        const months = duration && duration > 0 ? duration : null;
        const durationLabel = months
            ? (months === 1
                ? getTranslation('kick-sub-duration-one-month', ' for 1 month')
                : formatTranslation('kick-sub-duration-months', ' for {months} months', { months }))
            : '';
        chatmessage = formatTranslation('kick-renewed-sub-message', '{name} renewed their sub{duration}!', {
            name: chatname,
            duration: durationLabel
        });
    } else {
        eventName = 'new_subscriber';
        chatname = subscriber || gifter || getTranslation('kick-viewer-label', 'Kick viewer');
        const planLabel = plan ? formatTranslation('kick-sub-plan-suffix', ' at {plan}', { plan }) : '';
        chatmessage = formatTranslation('kick-subscribed-message', '{name} subscribed{plan}!', {
            name: chatname,
            plan: planLabel
        });
    }
    const chatimg = eventName === 'subscription_gift'
        ? (gifterImage || subscriberImage)
        : (subscriberImage || gifterImage);
    pushMessage({
        ...actor,
        event: eventName,
        chatname,
        chatmessage: escapeHtml(chatmessage),
        chatimg: chatimg || '',
        meta
    });
    const prefix = bridgeMeta?.verified === false ? '[SUB ⚠]' : '[SUB]';
    log(`${prefix} ${chatmessage}`);
}

function pruneRecentKickGiftEvents(now = Date.now()) {
    for (const [eventId, receivedAt] of state.recentGiftEventIds) {
        if (now - receivedAt > KICK_GIFT_DEDUPE_WINDOW_MS) {
            state.recentGiftEventIds.delete(eventId);
        }
    }
    for (const [signature, entry] of state.recentGiftSignatures) {
        entry.socket = entry.socket.filter(receivedAt => now - receivedAt <= KICK_GIFT_DEDUPE_WINDOW_MS);
        entry.bridge = entry.bridge.filter(receivedAt => now - receivedAt <= KICK_GIFT_DEDUPE_WINDOW_MS);
        if (!entry.socket.length && !entry.bridge.length) {
            state.recentGiftSignatures.delete(signature);
        }
    }
    while (state.recentGiftEventIds.size > KICK_GIFT_DEDUPE_CACHE_LIMIT) {
        state.recentGiftEventIds.delete(state.recentGiftEventIds.keys().next().value);
    }
    while (state.recentGiftSignatures.size > KICK_GIFT_DEDUPE_CACHE_LIMIT) {
        state.recentGiftSignatures.delete(state.recentGiftSignatures.keys().next().value);
    }
}

function getKickGiftEventId(evt, bridgeMeta) {
    return pickFirstString([
        evt?.gift_transaction_id,
        evt?.giftTransactionId,
        evt?.transaction_id,
        evt?.transactionId,
        bridgeMeta?.messageId
    ], '');
}

function buildKickGiftSignature(evt) {
    const gift = evt?.gift || evt?.kicks || evt?.kicks_gift || {};
    const supporter = pickFirstString([
        evt?.sender?.username,
        evt?.sender?.display_name,
        evt?.supporter?.username,
        evt?.gifter?.username,
        evt?.user?.username,
        evt?.username
    ], '').toLowerCase();
    const amount = takeNumber(gift?.amount ?? gift?.value ?? evt?.amount ?? evt?.kicks ?? evt?.kicks_total);
    const giftName = pickFirstString([gift?.name, gift?.title, evt?.gift_name, evt?.title], '').toLowerCase();
    const note = String(extractMessageContent(gift?.message || evt?.message || evt?.comment || evt?.note || '') || '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
    if (!supporter || amount == null || !giftName) {
        return '';
    }
    return JSON.stringify([supporter, amount, giftName, note]);
}

function shouldSkipDuplicateKickGift(evt, bridgeMeta) {
    const now = Date.now();
    pruneRecentKickGiftEvents(now);

    const eventId = getKickGiftEventId(evt, bridgeMeta);
    if (eventId) {
        const previous = state.recentGiftEventIds.get(eventId);
        state.recentGiftEventIds.set(eventId, now);
        if (previous && now - previous <= KICK_GIFT_DEDUPE_WINDOW_MS) {
            return true;
        }
    }

    const signature = buildKickGiftSignature(evt);
    if (!signature) {
        return false;
    }
    const source = bridgeMeta?.source === 'socket' ? 'socket' : 'bridge';
    const oppositeSource = source === 'socket' ? 'bridge' : 'socket';
    const entry = state.recentGiftSignatures.get(signature) || { socket: [], bridge: [] };
    if (entry[oppositeSource].length) {
        entry[oppositeSource].shift();
        state.recentGiftSignatures.set(signature, entry);
        return true;
    }
    entry[source].push(now);
    state.recentGiftSignatures.set(signature, entry);
    return false;
}

function getKickGiftImage(gift) {
    const directImage = pickImage(
        gift?.image_url,
        gift?.imageUrl,
        gift?.image?.url,
        gift?.image?.src,
        gift?.thumbnail_url,
        gift?.thumbnailUrl
    );
    if (directImage) {
        return directImage;
    }
    const giftIdValue = gift?.gift_id ?? gift?.giftId ?? gift?.id;
    const giftId = giftIdValue == null ? '' : String(giftIdValue).trim().replace(/_/g, '-');
    if (!giftId || !/^[a-z0-9-]+$/i.test(giftId)) {
        return '';
    }
    return `https://files.kick.com/kicks/gifts/${encodeURIComponent(giftId)}.webp`;
}

async function forwardKicksGifted(eventType, evt, bridgeMeta) {
    const actor = kickEventAccount(evt, evt?.sender || evt?.supporter || evt?.gifter || evt?.user);
    const check = globalThis.SSNChatRetention?.check(actor);
    if (check && (await check)?.matched) return;
    if (shouldSkipDuplicateKickGift(evt, bridgeMeta)) {
        log('[KICKS] Ignoring duplicate Gift received from both Kick transports.');
        return;
    }
    const gift = evt?.gift || evt?.kicks || evt?.kicks_gift || {};
    const supporterSources = [
        evt?.sender,
        evt?.supporter,
        evt?.gifter,
        evt?.user,
        evt
    ];
    const { profile: supporterProfile } = gatherProfileState(...supporterSources);
    const supporter = supporterProfile.displayName || pickDisplayName([
        evt?.sender?.display_name,
        evt?.sender?.username,
        evt?.supporter?.display_name,
        evt?.supporter?.username,
        evt?.gifter?.display_name,
        evt?.gifter?.username,
        evt?.user?.display_name,
        evt?.user?.username,
        evt?.username
    ]);
    const amount = takeNumber(gift?.amount ?? gift?.value ?? evt?.amount ?? evt?.kicks ?? evt?.kicks_total);
    const currency = pickFirstString(
        [evt?.currency, evt?.unit, gift?.currency, gift?.unit],
        amount === 1 ? 'KICK' : 'KICKs'
    );
    const amountLabel = formatKickAmountLabel(amount, currency);
    const giftIdValue = gift?.gift_id ?? gift?.giftId ?? gift?.id;
    const giftId = giftIdValue == null ? '' : String(giftIdValue).trim();
    const giftName = pickFirstString([gift?.name, gift?.title, evt?.gift_name, evt?.title], '');
    const giftType = pickFirstString([gift?.type, evt?.gift_type], '');
    const tier = pickFirstString([gift?.tier, evt?.tier], '');
    const note = extractMessageContent(gift?.message || evt?.message || evt?.comment || evt?.note || '') || '';
    const pinnedTimeSeconds = takeNumber(
        gift?.pinned_time_seconds ??
        gift?.pinnedTimeSeconds ??
        evt?.pinned_time_seconds
    );
    const messageSegments = [];
    if (amountLabel) {
        messageSegments.push(amountLabel);
    }
    if (giftName) {
        messageSegments.push(giftName);
    }
    if (note) {
        messageSegments.push(note);
    }
    const chatmessage = messageSegments.length ? messageSegments.join(' - ') : getTranslation('kick-new-support-received', 'New support received!');
    const chatname = supporter || getTranslation('kick-supporter-label', 'Kick supporter');
    const chatimg =
        supporterProfile.avatar ||
        pickImage(
            evt?.sender?.profile_picture,
            evt?.sender?.profilePicture,
            evt?.sender?.avatar,
            evt?.supporter?.profile_picture,
            evt?.supporter?.avatar,
            evt?.gifter?.profile_picture,
            evt?.gifter?.avatar,
            evt?.user?.profile_picture,
            evt?.user?.avatar
        );
    const contentimg = getKickGiftImage(gift);
    const eventId = getKickGiftEventId(evt, bridgeMeta);
    const meta = {
        eventType,
        supporter,
        amount,
        currency,
        message: note,
        giftId,
        giftName,
        giftType,
        tier,
        pinnedTimeSeconds: pinnedTimeSeconds ?? null,
        createdAt: toTimestampMs(evt?.created_at || evt?.createdAt)
    };
    const messagePayload = {
        ...actor,
        event: 'gift',
        chatname,
        chatmessage: escapeHtml(chatmessage),
        chatimg: chatimg || '',
        contentimg,
        hasDonation: amountLabel,
        meta
    };
    if (eventId) {
        messagePayload.id = eventId;
    }
    pushMessage(messagePayload);
    appendAlertsFeedEntry({
        kind: 'donation',
        actor: chatname,
        message: chatmessage,
        avatar: chatimg || ''
    });
    const noteLabel = note ? ` - ${note}` : '';
    const prefix = bridgeMeta?.verified === false ? '[KICKS !]' : '[KICKS]';
    log(`${prefix} ${supporter || 'Kick supporter'}${amountLabel ? ` - ${amountLabel}` : ''}${noteLabel}`);
}

async function forwardSupportEvent(eventType, evt, bridgeMeta) {
    const actor = kickEventAccount(evt, evt?.supporter || evt?.sender || evt?.user || evt?.gifter || evt?.account);
    const check = globalThis.SSNChatRetention?.check(actor);
    if (check && (await check)?.matched) return;
    const gift = evt?.gift || evt?.kicks || evt?.kicks_gift || null;
    const supporterSources = [
        evt?.supporter,
        evt?.sender,
        evt?.user,
        evt?.gifter,
        evt?.account,
        evt
    ];
    const { profile: supporterProfile } = gatherProfileState(...supporterSources);
    const supporter = supporterProfile.displayName || pickDisplayName([
        evt?.supporter?.display_name,
        evt?.supporter?.username,
        evt?.sender?.display_name,
        evt?.sender?.username,
        evt?.user?.display_name,
        evt?.user?.username,
        evt?.gifter?.display_name,
        evt?.gifter?.username,
        evt?.username
    ]);
    let amount = evt?.amount ?? evt?.value ?? evt?.kicks ?? evt?.total ?? gift?.amount ?? gift?.value ?? null;
    let currency = evt?.currency || evt?.unit || evt?.unit_name || gift?.currency || gift?.unit || null;
    if (evt?.support) {
        amount = amount ?? evt.support.amount ?? evt.support.total;
        currency = currency || evt.support.currency || evt.support.unit;
    }
    if (evt?.tip) {
        amount = amount ?? evt.tip.amount;
        currency = currency || evt.tip.currency;
    }
    if (typeof evt?.kicks_total === 'number' && amount == null) {
        amount = evt.kicks_total;
        currency = currency || 'KICKs';
    }
    if (gift && amount != null && !currency) {
        currency = 'KICKs';
    }
    const giftName = pickFirstString([gift?.name, gift?.title, evt?.gift_name], '');
    const giftType = pickFirstString([gift?.type, evt?.gift_type], '');
    const tier = pickFirstString([gift?.tier, evt?.tier], '');
    const note = extractMessageContent(gift?.message || evt?.message || evt?.comment || evt?.note || evt?.support?.message || evt?.tip?.message || evt) || '';
    const amountLabel = formatKickAmountLabel(amount, currency);
    const messageSegments = [];
    if (amountLabel) {
        messageSegments.push(amountLabel);
    }
    if (giftName) {
        messageSegments.push(giftName);
    }
    if (note) {
        messageSegments.push(note);
    }
    const chatmessage = messageSegments.length ? messageSegments.join(' • ') : getTranslation('kick-new-support-received', 'New support received!');
    const chatname = supporter || getTranslation('kick-supporter-label', 'Kick supporter');
    const chatimg =
        supporterProfile.avatar ||
        pickImage(
            evt?.supporter?.profile_picture,
            evt?.supporter?.avatar,
            evt?.sender?.profile_picture,
            evt?.sender?.avatar,
            evt?.user?.profile_picture,
            evt?.user?.avatar,
            evt?.gifter?.profile_picture,
            evt?.gifter?.avatar
        );
    const meta = {
        eventType,
        supporter,
        amount,
        currency,
        message: note,
        giftName,
        giftType,
        tier
    };
    pushMessage({
        ...actor,
        event: 'donation',
        chatname,
        chatmessage: escapeHtml(chatmessage),
        chatimg: chatimg || '',
        hasDonation: amountLabel,
        meta
    });
    appendAlertsFeedEntry({
        kind: 'donation',
        actor: chatname,
        message: chatmessage,
        avatar: chatimg || ''
    });
    const noteLabel = note ? ` – ${note}` : '';
    const prefix = bridgeMeta?.verified === false ? '[TIP ⚠]' : '[TIP]';
    log(`${prefix} ${supporter}${amountLabel ? ` • ${amountLabel}` : ''}${noteLabel}`);
}

function forwardLiveStatus(evt, bridgeMeta) {
    const explicitLiveState = extractKickLiveFlag(evt);
    const isLive = explicitLiveState === true || evt?.is_live === true;
    const hasExplicitOffline = explicitLiveState === false || evt?.is_live === false;
    const chatname = 'Kick';
    const chatmessage = isLive
        ? getTranslation('stream-is-now-live', 'Stream is now LIVE')
        : getTranslation('stream-is-now-offline', 'Stream is now OFFLINE');
    pushMessage({
        type: 'kick',
        event: isLive ? 'stream_online' : 'stream_offline',
        chatname,
        chatmessage: escapeHtml(chatmessage),
        meta: evt
    });

    if (typeof explicitLiveState === 'boolean') {
        kickViewerHeartbeat.isLive = explicitLiveState;
    } else if (evt?.is_live === true) {
        kickViewerHeartbeat.isLive = true;
    } else if (evt?.is_live === false) {
        kickViewerHeartbeat.isLive = false;
    }

    let viewerTotal = extractKickViewerCount(evt);
    if (hasExplicitOffline) {
        viewerTotal = 0;
    }
    if (viewerTotal != null) {
        emitKickViewerUpdate(viewerTotal);
    }
    syncKickViewerHeartbeat(false);

    const prefix = bridgeMeta?.verified === false ? '[LIVE ⚠]' : '[LIVE]';
    if (viewerTotal != null) {
        log(`${prefix} ${isLive ? 'Online' : 'Offline'} • ${viewerTotal} viewers`);
    } else {
        log(`${prefix} ${isLive ? 'Online' : 'Offline'}`);
    }
}

function updateChatSendingState(flag) {
    state.chat.sending = flag;
    if (els.sendChat) {
        els.sendChat.disabled = flag;
    }
}

function setChatStatus(message, level = 'info') {
    if (!els.chatStatus) return;
    els.chatStatus.textContent = message || '';
    const colorMap = {
        info: '#8a8a8a',
        success: '#4ef287',
        error: '#f24e7c',
        warning: '#f2bc4e'
    };
    els.chatStatus.style.color = colorMap[level] || colorMap.info;
}

function normalizeKickChatEchoContent(value) {
    if (typeof value !== 'string') {
        return '';
    }
    return value.replace(/\s+/g, ' ').trim();
}

function normalizeKickChatEchoType(value) {
    if (typeof value !== 'string') {
        return '';
    }
    const normalized = value.trim().toLowerCase();
    if (!normalized) {
        return '';
    }
    if (normalized === 'user' || normalized === 'bot' || normalized === 'userbot') {
        return normalizeKickChatType(normalized);
    }
    return '';
}

function extractKickChatResponseMessageId(payload) {
    if (!payload || typeof payload !== 'object') {
        return '';
    }
    const candidates = [
        payload.id,
        payload.message_id,
        payload.messageId,
        payload.data?.id,
        payload.data?.message_id,
        payload.data?.messageId,
        payload.message?.id,
        payload.message?.message_id,
        payload.message?.messageId
    ];
    for (const candidate of candidates) {
        if (candidate == null) {
            continue;
        }
        const normalized = String(candidate).trim();
        if (normalized) {
            return normalized;
        }
    }
    return '';
}

function clearPendingKickChatEcho(entry) {
    if (!entry) {
        return;
    }
    if (entry.timeoutId) {
        clearTimeout(entry.timeoutId);
        entry.timeoutId = null;
    }
    const index = pendingKickChatEchoes.indexOf(entry);
    if (index !== -1) {
        pendingKickChatEchoes.splice(index, 1);
    }
}

function clearPendingKickChatEchoes() {
    pendingKickChatEchoes.slice().forEach(clearPendingKickChatEcho);
}

function prunePendingKickChatEchoes(now = Date.now()) {
    pendingKickChatEchoes.slice().forEach(entry => {
        if (!entry || (now - entry.createdAt) > KICK_CHAT_ECHO_STALE_MS) {
            clearPendingKickChatEcho(entry);
        }
    });
}

function queuePendingKickChatEcho(content, messageType, response) {
    prunePendingKickChatEchoes();
    const entry = {
        seq: ++pendingKickChatEchoSeq,
        createdAt: Date.now(),
        normalizedContent: normalizeKickChatEchoContent(content),
        messageType: normalizeKickChatEchoType(messageType),
        responseMessageId: extractKickChatResponseMessageId(response),
        timeoutId: null
    };
    pendingKickChatEchoes.push(entry);
    entry.timeoutId = setTimeout(() => {
        if (!pendingKickChatEchoes.includes(entry)) {
            return;
        }
        if (entry.seq === pendingKickChatEchoSeq) {
            setChatStatus('Message submitted. Live chat confirmation is taking longer than expected.', 'warning');
        }
    }, KICK_CHAT_ECHO_TIMEOUT_MS);
    return entry;
}

function resolvePendingKickChatEcho(messageId, content, messageType = '', senderIds = null) {
    prunePendingKickChatEchoes();
    const normalizedId = messageId == null ? '' : String(messageId).trim();
    const normalizedContent = normalizeKickChatEchoContent(content);
    const normalizedType = normalizeKickChatEchoType(messageType);
    const normalizedSenderUserId = senderIds?.userId ? String(senderIds.userId).trim() : '';
    const normalizedSenderUsername = senderIds?.username ? normalizeChannel(senderIds.username) : '';
    let entry = null;

    if (normalizedId) {
        entry = pendingKickChatEchoes.find(candidate => candidate.responseMessageId === normalizedId) || null;
    }
    if (!entry && normalizedContent) {
        const currentIds = resolveProfileIdentifiers(
            state.authUser,
            state.tokens?.profile,
            state.tokens,
            { id: state.channelId, username: state.channelSlug }
        );
        const currentUserId = currentIds?.userId ? String(currentIds.userId).trim() : '';
        const currentUsername = currentIds?.username ? normalizeChannel(currentIds.username) : '';
        const shouldRequireSenderMatch = Boolean(
            (currentUserId || currentUsername) &&
            (normalizedSenderUserId || normalizedSenderUsername)
        );
        entry = pendingKickChatEchoes.find(candidate => {
            if (candidate.normalizedContent !== normalizedContent) {
                return false;
            }
            if (normalizedType && candidate.messageType && candidate.messageType !== normalizedType) {
                return false;
            }
            if (shouldRequireSenderMatch) {
                const userIdMatches = currentUserId && normalizedSenderUserId && currentUserId === normalizedSenderUserId;
                const usernameMatches = currentUsername && normalizedSenderUsername && currentUsername === normalizedSenderUsername;
                if (!userIdMatches && !usernameMatches) {
                    return false;
                }
            }
            return true;
        }) || null;
    }
    if (!entry) {
        return false;
    }

    const wasLatest = entry.seq === pendingKickChatEchoSeq;
    clearPendingKickChatEcho(entry);
    if (wasLatest) {
        setChatStatus('Message sent.', 'success');
    }
    return true;
}

async function sendChatFromExtension(message) {
    if (!els.chatMessage || typeof message !== 'string') {
        return false;
    }
    const trimmed = message.trim();
    if (!trimmed) {
        return false;
    }
    const original = els.chatMessage.value || '';
    const hadOriginal = original.length > 0;
    els.chatMessage.value = trimmed;
    try {
        await sendChatMessage();
        return true;
    } catch (err) {
        if (hadOriginal) {
            els.chatMessage.value = original;
        } else {
            els.chatMessage.value = '';
        }
        throw err;
    } finally {
        if (hadOriginal) {
            els.chatMessage.value = original;
        }
    }
}

async function sendKickCaption(request) {
    const result = { requestId: request.captionRequestId, ok: false };
    if (state.chat.sending) {
        result.busy = true;
    } else {
        try {
            const response = await sendChatMessage(request.message);
            result.ok = response?.data?.is_sent === true;
        } catch (_) {} // sendChatMessage already reports the error.
    }
    notifyApp({ type: 'toBackground', data: { kickCaptionResult: result } });
}

function getKickChatSendType() {
    return normalizeKickChatType(els.chatType ? els.chatType.value : state.chat.type || 'user');
}

function getKickReplyChannel() {
    // Bot posts omit broadcaster_user_id and use the signed-in channel.
    if (getKickChatSendType() === 'bot') {
        const account = getAuthenticatedKickChannelIdentity();
        return account.userId ? { id: 'bot:' + account.userId, channel: account.slug || 'Bot' } : null;
    }
    const channel = normalizeChannel(state.channelSlug);
    const id = normalizeKickNumericId(state.channelId);
    if (!id || !channel || (state.lastResolvedSlug && state.lastResolvedSlug !== channel)) return null;
    return { id: String(id), channel };
}

async function sendChatMessage(text, pickerChannelId) {
    if (!els.chatMessage) return;
    const supplied = typeof text === 'string';
    const content = (supplied ? text : els.chatMessage.value).trim();
    if (!content) {
        setChatStatus('Enter a message first.', 'warning');
        return;
    }
    if (state.chat.sending) {
        return;
    }
    if (pickerChannelId !== undefined && getKickReplyChannel()?.id !== pickerChannelId) return;
    const messageType = getKickChatSendType();
    state.chat.type = messageType;
    persistConfig();
    try {
        updateChatSendingState(true);
        setChatStatus('Sending message…');
        const response = await sendChatPayload(content, messageType, false, pickerChannelId);
        if (supplied && response?.data?.is_sent !== true) {
            const status = pickerChannelId !== undefined
                ? 'Kick did not confirm the message was sent.'
                : 'Kick did not confirm the caption was sent.';
            setChatStatus(status, 'warning');
            return response;
        }
        queuePendingKickChatEcho(content, messageType, response);
        if (!supplied) els.chatMessage.value = '';
        setChatStatus('Message submitted. Waiting for live chat confirmation...', 'info');
        log('[CHAT] Outbound message submitted; waiting for live chat confirmation.');
        return response;
    } catch (err) {
        console.error('Chat send failed', err);
        const status = getKickApiErrorStatus(err);
        if (status === 400) {
            setChatStatus('Kick rejected the message — check account permissions.', 'error');
        } else if (status === 401 || status === 403) {
            setChatStatus('Authentication expired. Please sign in again.', 'error');
        } else if (/failed to fetch/i.test(err?.message || '')) {
            setChatStatus('Kick API unreachable. Try again in a moment.', 'error');
        } else {
            setChatStatus(`Failed to send: ${err.message}`, 'error');
        }
        log(`Failed to send chat message: ${err.message}`, 'error');
        throw err;
    } finally {
        updateChatSendingState(false);
    }
}

async function sendChatPayload(content, messageType, isRetry, pickerChannelId) {
    const payload = { content };
    if (messageType === 'user') {
        const channelId = isRetry
            ? await resolveChannelId(true)
            : await resolveChannelId();
        payload.broadcaster_user_id = Number(channelId);
        if (pickerChannelId !== undefined && String(payload.broadcaster_user_id) !== pickerChannelId) {
            throw new Error('Kick channel changed. Select the channel again.');
        }
        payload.type = 'user';
    } else {
        payload.type = 'bot';
    }
    try {
        return await apiFetch('/public/v1/chat', {
            method: 'POST',
            body: JSON.stringify(payload)
        }, true, null, pickerChannelId);
    } catch (err) {
        if (!isRetry && getKickApiErrorStatus(err) === 400) {
            log('Chat send got 400 — retrying with fresh channel resolution.', 'warning');
            return sendChatPayload(content, messageType, true, pickerChannelId);
        }
        throw err;
    }
}

// Non-chat alerts can arrive without a chat message.
// Check the sender before profile caching, local alerts and relay delivery.
function pushMessage(data) {
    // Prefer direct Electron bridge when available.
    if (isElectronEnvironment() && window.ninjafy && window.ninjafy.sendMessage) {
        try {
            window.ninjafy.sendMessage(null, { message: data }, null, window.__SSAPP_TAB_ID__);
            return;
        } catch (_) {}
    }
    if (sendRuntimeMessageFireAndForget({ message: data })) {
        return;
    }
    if (window.ninjafy && window.ninjafy.sendMessage) {
        try {
            window.ninjafy.sendMessage(null, { message: data }, null, window.__SSAPP_TAB_ID__);
            return;
        } catch (e) {
            console.error('Error sending message:', e);
        }
    }
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
        try {
            window.parent.postMessage({ message: data }, '*');
        } catch (e) {
            console.error('Error sending message to host:', e);
        }
    }
}

function pushDeleteMessage(data, banTarget) {
    kickAutoBan?.forgetSplit?.(data.id);
    pendingKickMessages.forEach(function(message) {
        if (data.id ? message.id === String(data.id) : !data.chatname || message.chatname === data.chatname) {
            message.deleted = true;
        }
    });
    // Keep the host's file opt-out check separate from the overlay's delete selector.
    const request = { delete: data };
    if (banTarget) request.banTarget = banTarget;
    // Prefer direct Electron bridge when available.
    if (isElectronEnvironment() && window.ninjafy && window.ninjafy.sendMessage) {
        try {
            window.ninjafy.sendMessage(null, request, null, window.__SSAPP_TAB_ID__);
            return;
        } catch (_) {}
    }
    if (sendRuntimeMessageFireAndForget(request)) {
        return;
    }
    if (window.ninjafy && window.ninjafy.sendMessage) {
        try {
            window.ninjafy.sendMessage(null, request, null, window.__SSAPP_TAB_ID__);
            return;
        } catch (e) {
            console.error('Error sending delete message:', e);
        }
    }
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
        try {
            window.parent.postMessage({ delete: data }, '*');
        } catch (e) {
            console.error('Error sending delete message to host:', e);
        }
    }
}

function log(msg, level = 'info') {
    if (!els.eventLog) return;
    const line = document.createElement('div');
    line.className = 'log-line';
    const time = document.createElement('time');
    time.textContent = new Date().toLocaleTimeString();
    line.appendChild(time);
    const span = document.createElement('span');
    span.textContent = ` ${msg}`;
    if (level === 'error') {
        span.style.color = '#f24e7c';
    } else if (level === 'warning') {
        span.style.color = '#f2bc4e';
    }
    line.appendChild(span);
    els.eventLog.appendChild(line);
    const entries = els.eventLog.querySelectorAll('.log-line');
    if (entries.length > EVENT_LOG_LIMIT) {
        const removeCount = entries.length - EVENT_LOG_LIMIT;
        for (let i = 0; i < removeCount; i += 1) {
            entries[i].remove();
        }
    }
    els.eventLog.scrollTop = els.eventLog.scrollHeight;
}

function logKickWs(message, level = 'info') {
    const text = `[KickWs] ${message}`;
    log(text, level);
    try {
        if (level === 'error') {
            console.error(text);
        } else if (level === 'warning') {
            console.warn(text);
        } else {
            console.log(text);
        }
    } catch (_) {}
}

function shouldStickChatFeed() {
    if (!els.chatFeed) return false;
    const { scrollTop, scrollHeight, clientHeight } = els.chatFeed;
    return scrollHeight - (scrollTop + clientHeight) <= CHAT_SCROLL_THRESHOLD_PX;
}

function ensureChatFeedEmptyVisible(visible) {
    if (!els.chatFeedEmpty) return;
    els.chatFeedEmpty.style.display = visible ? '' : 'none';
    if (visible && els.chatFeed && !els.chatFeed.contains(els.chatFeedEmpty)) {
        els.chatFeed.appendChild(els.chatFeedEmpty);
    }
}

function resetChatFeed() {
    if (!els.chatFeed) return;
    const entries = els.chatFeed.querySelectorAll('.chat-line');
    entries.forEach(entry => entry.remove());
    ensureChatFeedEmptyVisible(true);
}

function shouldStickAlertsFeed() {
    if (!els.alertsFeed) return false;
    const { scrollTop, scrollHeight, clientHeight } = els.alertsFeed;
    return scrollHeight - (scrollTop + clientHeight) <= CHAT_SCROLL_THRESHOLD_PX;
}

function ensureAlertsFeedEmptyVisible(visible) {
    if (!els.alertsFeedEmpty) return;
    els.alertsFeedEmpty.style.display = visible ? '' : 'none';
    if (visible && els.alertsFeed && !els.alertsFeed.contains(els.alertsFeedEmpty)) {
        els.alertsFeed.appendChild(els.alertsFeedEmpty);
    }
}

function resetAlertsFeed() {
    if (!els.alertsFeed) return;
    const entries = els.alertsFeed.querySelectorAll('.alerts-line');
    entries.forEach(entry => entry.remove());
    ensureAlertsFeedEmptyVisible(true);
}

function appendAlertsFeedEntry({ kind = 'event', actor = '', message = '', avatar = '' } = {}) {
    if (!els.alertsFeed) return;
    const stick = shouldStickAlertsFeed();
    ensureAlertsFeedEmptyVisible(false);

    const line = document.createElement('div');
    line.className = `alerts-line ${kind}`;

    const left = document.createElement('div');
    left.className = 'alerts-left';

    const avatarNode = document.createElement('div');
    avatarNode.className = 'alerts-avatar';
    const avatarUrl = typeof avatar === 'string' ? avatar.trim() : '';
    if (avatarUrl) {
        const img = document.createElement('img');
        img.src = avatarUrl;
        img.alt = actor ? `${actor} avatar` : '';
        img.loading = 'lazy';
        avatarNode.appendChild(img);
    } else {
        avatarNode.textContent = extractInitialFromName(actor || kind);
    }
    left.appendChild(avatarNode);

    const textWrap = document.createElement('div');
    textWrap.className = 'alerts-text';

    const top = document.createElement('div');
    top.className = 'alerts-top';

    const tag = document.createElement('span');
    tag.className = 'alerts-kind';
    tag.textContent = kind === 'donation'
        ? getTranslation('kick-alert-tag-donation', 'DONATION')
        : (kind === 'follower' ? getTranslation('kick-alert-tag-follow', 'FOLLOW') : getTranslation('kick-alert-tag-event', 'EVENT'));
    top.appendChild(tag);

    const time = document.createElement('time');
    time.textContent = new Date().toLocaleTimeString();
    top.appendChild(time);

    textWrap.appendChild(top);

    const body = document.createElement('div');
    body.className = 'alerts-message';
    const actorText = (actor || '').trim();
    if (actorText && message) {
        body.textContent = `${actorText} - ${message}`;
    } else {
        body.textContent = message || actorText || getTranslation('kick-new-event-message', 'New event');
    }
    textWrap.appendChild(body);

    left.appendChild(textWrap);
    line.appendChild(left);
    els.alertsFeed.appendChild(line);

    const entries = els.alertsFeed.querySelectorAll('.alerts-line');
    if (entries.length > ALERT_FEED_LIMIT) {
        const removeCount = entries.length - ALERT_FEED_LIMIT;
        for (let i = 0; i < removeCount; i += 1) {
            entries[i].remove();
        }
    }

    if (stick) {
        els.alertsFeed.scrollTop = els.alertsFeed.scrollHeight;
    }
}

function sanitizeCssColor(value) {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) {
        return trimmed;
    }
    if (/^rgb(a)?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(\s*,\s*(0|0?\.\d+|1(\.0*)?))?\s*\)$/i.test(trimmed)) {
        return trimmed;
    }
    if (/^hsl(a)?\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%(\s*,\s*(0|0?\.\d+|1(\.0*)?))?\s*\)$/i.test(trimmed)) {
        return trimmed;
    }
    return '';
}

function extractInitialFromName(name) {
    if (typeof name !== 'string') return '?';
    const trimmed = name.trim();
    if (!trimmed) return '?';
    return trimmed.charAt(0).toUpperCase();
}

function createChatBadgeElement(badge) {
    if (!badge) return null;
    if (typeof badge === 'string') {
        const span = document.createElement('span');
        span.className = 'chat-badge';
        span.textContent = badge;
        return span;
    }
    const type = typeof badge.type === 'string' ? badge.type.toLowerCase() : '';
    const label = badge.text || badge.label || badge.title || badge.alt || '';

    if ((type === 'img' || type === 'image' || (!type && badge.src)) && badge.src) {
        const span = document.createElement('span');
        span.className = 'chat-badge';
        const img = document.createElement('img');
        img.src = badge.src;
        if (label) {
            img.alt = label;
            img.title = label;
        } else {
            img.alt = '';
        }
        img.loading = 'lazy';
        span.appendChild(img);
        return span;
    }

    if ((type === 'svg' || type === 'html') && badge.html) {
        const span = document.createElement('span');
        span.className = 'chat-badge';
        span.innerHTML = badge.html;
        if (label) {
            span.title = label;
        }
        return span;
    }

    if (badge.html) {
        const span = document.createElement('span');
        span.className = 'chat-badge';
        span.innerHTML = badge.html;
        if (label) {
            span.title = label;
        }
        return span;
    }

    if (label) {
        const span = document.createElement('span');
        span.className = 'chat-badge';
        span.textContent = label;
        return span;
    }

    if (badge.src) {
        const span = document.createElement('span');
        span.className = 'chat-badge';
        const img = document.createElement('img');
        img.src = badge.src;
        img.alt = '';
        img.loading = 'lazy';
        span.appendChild(img);
        return span;
    }

    return null;
}

function appendChatBadges(container, badges) {
    if (!container) return;
    if (!Array.isArray(badges) || !badges.length) {
        return;
    }
    badges.forEach((badge) => {
        const node = createChatBadgeElement(badge);
        if (node) {
            container.appendChild(node);
        }
    });
}

function appendKickTextOnlyFeedContent(container, value) {
    const text = String(value == null ? '' : value);
    const tokens = /\[(emote|sticker):(\d+):([^\]]+)\]/gi;
    let lastIndex = 0;
    let match;
    while ((match = tokens.exec(text))) {
        container.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        const img = document.createElement('img');
        img.src = 'https://files.kick.com/emotes/' + match[2] + '/fullsize';
        img.alt = match[3];
        img.title = match[3];
        img.className = normalizeKickAssetType(match[1]) === 'sticker'
            ? 'regular-emote kick-sticker'
            : 'regular-emote';
        container.appendChild(img);
        lastIndex = tokens.lastIndex;
    }
    container.appendChild(document.createTextNode(text.slice(lastIndex)));
}

function appendChatFeedMessage(message, plainText = '') {
    if (!els.chatFeed || !message) return;
    const stick = shouldStickChatFeed();
    ensureChatFeedEmptyVisible(false);

    const line = document.createElement('div');
    line.className = 'chat-line';
    if (message.id != null) {
        line.dataset.messageId = String(message.id);
    }
    if (message.userid != null) {
        line.dataset.userId = String(message.userid);
    }
    if (message.username) {
        line.dataset.username = normalizeChannel(message.username);
    }

    const avatar = document.createElement('div');
    avatar.className = 'chat-avatar';
    const avatarUrl = typeof message.chatimg === 'string' ? message.chatimg.trim() : '';
    if (avatarUrl) {
        const img = document.createElement('img');
        img.src = avatarUrl;
        img.alt = message.chatname ? `${message.chatname} avatar` : '';
        img.loading = 'lazy';
        avatar.appendChild(img);
    } else {
        avatar.textContent = extractInitialFromName(message.chatname);
    }
    line.appendChild(avatar);

    const details = document.createElement('div');
    details.className = 'chat-details';
    const meta = document.createElement('div');
    meta.className = 'chat-meta';

    const name = document.createElement('span');
    name.className = 'chat-name';
    name.textContent = message.chatname || 'Kick viewer';
    const safeColor = sanitizeCssColor(message.nameColor);
    if (safeColor) {
        name.style.color = safeColor;
    }
    meta.appendChild(name);

    const badgesContainer = document.createElement('div');
    badgesContainer.className = 'chat-badges';
    appendChatBadges(badgesContainer, message.chatbadges);
    if (badgesContainer.children.length) {
        meta.appendChild(badgesContainer);
    }
    details.appendChild(meta);

    const body = document.createElement('div');
    body.className = 'chat-message';
    const plainTextMessage =
        (typeof plainText === 'string' && plainText.trim())
            ? plainText.trim()
            : (typeof message.chatmessage === 'string'
                ? message.chatmessage.replace(/<[^>]+>/g, '')
                : '');
    // The local chat feed always renders rich content (emotes as images)
    // regardless of the extension's text-only mode setting.
    const chatHtml = message.chatmessage || '';
    if (message.textonly === true) {
        appendKickTextOnlyFeedContent(body, chatHtml || plainTextMessage || '');
    } else {
        const richHtml = chatHtml
            ? replaceKickInlineAssets(chatHtml, { forceRich: true })
            : '';
        if (richHtml) {
            body.innerHTML = richHtml;
        } else {
            body.textContent = plainTextMessage || '';
        }
    }
    details.appendChild(body);

    line.appendChild(details);
    els.chatFeed.appendChild(line);

    const entries = els.chatFeed.querySelectorAll('.chat-line');
    if (entries.length > CHAT_FEED_LIMIT) {
        const removeCount = entries.length - CHAT_FEED_LIMIT;
        for (let i = 0; i < removeCount; i += 1) {
            entries[i].remove();
        }
    }

    if (stick) {
        els.chatFeed.scrollTop = els.chatFeed.scrollHeight;
    }
}

function pickDisplayName(candidates) {
    for (const value of candidates || []) {
        if (typeof value === 'string' && value.trim()) {
            return value.trim();
        }
    }
    return 'Kick User';
}

function pickImage(...candidates) {
    for (const value of candidates) {
        if (typeof value === 'string' && value.trim()) {
            return normalizeImage(value.trim());
        }
    }
    return '';
}

function extractMessageContent(message) {
    if (!message) return '';
    if (typeof message === 'string') return message;
    if (typeof message.content === 'string') return message.content;
    const fragments = [];
    if (Array.isArray(message.fragments)) {
        fragments.push(...message.fragments);
    }
    if (Array.isArray(message.content)) {
        fragments.push(...message.content);
    }
    if (Array.isArray(message.parts)) {
        fragments.push(...message.parts);
    }
    if (!fragments.length && Array.isArray(message.messages)) {
        fragments.push(...message.messages);
    }
    const text = fragments.map(extractFragmentText).join('');
    if (text.trim()) {
        return text;
    }
    if (typeof message.message === 'string') return message.message;
    if (typeof message.text === 'string') return message.text;
    if (typeof message.body === 'string') return message.body;
    if (typeof message.raw === 'string') return message.raw;
    if (typeof message.raw_content === 'string') return message.raw_content;
    if (typeof message.comment === 'string') return message.comment;
    return '';
}

function extractFragmentText(fragment) {
    if (!fragment) return '';
    if (typeof fragment === 'string') return fragment;
    if (typeof fragment.text === 'string') return fragment.text;
    if (typeof fragment.content === 'string') return fragment.content;
    if (typeof fragment.alt === 'string') return fragment.alt;
    if (fragment.emoji) {
        return fragment.emoji.text || fragment.emoji.name || '';
    }
    const assetType = normalizeKickAssetType(fragment.type)
        || normalizeKickAssetType(fragment.kind)
        || (fragment.sticker ? 'sticker' : '')
        || (fragment.emote ? 'emote' : '');
    if (assetType) {
        const nestedAsset = assetType === 'sticker' ? fragment.sticker : fragment.emote;
        const name = pickFirstString(
            [
                fragment.name,
                fragment.code,
                fragment.value,
                fragment.label,
                nestedAsset?.name,
                nestedAsset?.code,
                nestedAsset?.text,
                nestedAsset?.value
            ],
            ''
        ).replace(/^:+|:+$/g, '');
        if (name) {
            return `:${name}:`;
        }
    }
    if (fragment.url) {
        return fragment.url;
    }
    return '';
}

function escapeHtml(str) {
    if (str == null) return '';
    const value = typeof str === 'string' ? str : String(str);
    if (isTextOnlyMode()) {
        return value;
    }
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function generateRandomString(length) {
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    const randomValues = window.crypto.getRandomValues(new Uint8Array(length));
    let result = '';
    for (let i = 0; i < length; i++) {
        result += charset[randomValues[i] % charset.length];
    }
    return result;
}

async function createCodeChallenge(verifier) {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(digest));
    const base64 = btoa(String.fromCharCode.apply(null, hashArray));
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function bootstrap() {
    logKickWs('Bootstrap start.');
    enableKickBackgroundKeepAlive();
    restoreKickWindowBounds();
    try {
        await kickCoreReady;
    } catch (error) {
        console.warn('[Kick] Kick core failed to load. Continuing with fallbacks.', error);
    }
    applyKickCoreFallbacks();
    try {
        initElements();
        initWebhookAlerts();
        loadAdvancedControls();
        // Profiles are gathered before viewer opt-outs. Discard the old disk cache and use only the in-memory map.
        try { localStorage.removeItem('kickProfileCache'); } catch (_) {}
        initExtensionBridge();
        updateBridgeState();
        loadConfig();
        applyDefaultConfig();
        loadTokens();
        await refreshStoredKickAuthBeforeStatus();
        loadEventTypesCache();
        applyUrlParams();
        await loadSourceWindowConfig();
        updateInputsFromState();
        updateAuthStatus();
        bindEvents();
        initLocalSocketBridge();
        updateSocketState();
        const handledAuthCallback = await handleAuthCallback();
        if (kickEditor?.only) {
            if (state.tokens?.access_token && !handledAuthCallback) {
                scheduleTokenRefresh();
                await loadAuthenticatedProfile();
                await maybeAutoStart();
            }
            return;
        }
        // Connect Pusher chat immediately (no auth needed)
        if (state.channelSlug && (!state.socket.chatroomId || !state.socket.channelId)) {
            await resolveChannelForPusher();
        }
        connectPusherSocket();
        // Auth-dependent: subscriptions, bridge events, sending messages
        if (state.tokens?.access_token && !handledAuthCallback) {
            scheduleTokenRefresh();
            await loadAuthenticatedProfile();
            await maybeAutoStart();
            await listSubscriptions();
        }
        connectLocalSocket();
        notifyLiteStatus('ready');
        if (isLiteEmbedded()) {
            sendLiteMessage('kick-lite-ready', { status: getLiteStatusSnapshot() });
        } else {
            window.addEventListener('resize', scheduleKickWindowBoundsSave);
        }
        window.addEventListener('beforeunload', () => {
            if (kickWindowBoundsSaveTimer) {
                clearTimeout(kickWindowBoundsSaveTimer);
                kickWindowBoundsSaveTimer = null;
            }
            persistKickWindowBounds();
            disconnectPusherSocket();
            disconnectLocalSocket();
        });
    } catch (error) {
        console.error('[Kick] Kick websocket bootstrap failed.', error);
        logKickWs(`Bootstrap failed: ${error?.message || error}`, 'error');
    }
}

if (!window.__kickWsBootstrapped) {
    window.__kickWsBootstrapped = true;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
        bootstrap();
    }
}

// Handle messages from preload-mock.js which uses window.postMessage instead of chrome.runtime
// This is needed when chrome.runtime is deleted for Kasada bypass
window.addEventListener('message', function(event) {
    if (!isTrustedTabBridgeEvent(event)) return;
    if (!event.data || typeof event.data !== 'object') return;
    if (!event.data.__ssappSendToTab) return;

    var request = event.data.__ssappSendToTab;
    if (request.type === 'SOURCE_CONTROL') {
        handleSourceControlRequest(request).catch(function(err) {
            console.error('Kick SOURCE_CONTROL via postMessage failed', err);
        });
        return;
    }
    if (request.type === 'SEND_MESSAGE' && typeof request.message === 'string') {
        if (request.messageOrigin === 'caption' && request.captionRequestId) {
            sendKickCaption(request);
            return;
        }
        sendChatFromExtension(request.message).catch(function(err) {
            console.error('Kick SEND_MESSAGE via postMessage failed', err);
        });
    }
});
