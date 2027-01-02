(function () {
// The hosted page owns capture/UI; the isolated content script owns extension
// messaging, like youtubeMessage in youtube.js. Do not let the shared DOM guard
// suppress this listener when the page's script has already initialized.
const hasRuntime = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && typeof chrome.runtime.sendMessage === 'function';
const isDesktop = typeof window.__SSAPP_TAB_ID__ !== 'undefined' || !!window.ninjafy || !!window.__ssapp;
if (hasRuntime && !isDesktop && window.location.protocol !== 'chrome-extension:') {
  if (window.__ssnFacebookRelayLoaded) return;
  window.__ssnFacebookRelayLoaded = true;
  function sendToPage(request) {
    window.dispatchEvent(new CustomEvent('ssnFacebookSettings', { detail: request }));
  }
  function requestSettings() {
    window.dispatchEvent(new CustomEvent('ssnFacebookRelayReady'));
    chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, function (response) {
      if (chrome.runtime.lastError) return;
      if (response && response.settings) sendToPage({ settings: response.settings });
    });
  }
  window.addEventListener('ssnFacebookRelay', function (event) {
    const payload = event.detail;
    if (!payload || typeof payload !== 'object') return;
    // Only forward Facebook chat envelopes, never arbitrary extension commands.
    const messages = payload.message ? [payload.message] : payload.messages;
    if (!Array.isArray(messages) || !messages.length || !messages.every(function (message) {
      return message && typeof message === 'object' && message.type === 'facebook';
    })) return;
    const relay = payload.message ? { message: payload.message } : { messages: payload.messages };
    chrome.runtime.sendMessage(chrome.runtime.id, relay, function () {
      if (chrome.runtime.lastError) console.warn('Facebook relay failed:', chrome.runtime.lastError.message);
    });
  });
  window.addEventListener('ssnFacebookRequestSettings', requestSettings);
  chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
    if (request === 'focusChat' || (request && request.settings)) {
      sendToPage(request);
      sendResponse(true);
    } else {
      sendResponse(false);
    }
  });
  requestSettings();
  return;
}
const guardRoot = typeof document !== 'undefined' ? document.documentElement : null;
const guardAttr = 'data-ssn-facebook-ws-loaded';

try {
  if (guardRoot && guardRoot.getAttribute(guardAttr) === '1') {
    return;
  }
  if (guardRoot) {
    guardRoot.setAttribute(guardAttr, '1');
  }
} catch (err) {}

const STORAGE_KEY = 'facebookApiConfig';
const AUTH_STORAGE_KEY = 'facebookApiAuth';
const API_VERSION = 'v25.0';
const DEFAULT_POLL_INTERVAL = 3000;
const MIN_POLL_INTERVAL = 1500;
const MAX_POLL_INTERVAL = 30000;
const MAX_DEDUPE = 500;
const VIEWER_POLL_INTERVAL = 15000;
const DEFAULT_OAUTH_BASE = 'https://sso.socialstream.ninja/auth/facebook';
const LEGACY_OAUTH_BASES = [
  'https://auth.socialstream.ninja/auth/facebook/pages',
  'https://auth.socialstream.ninja/auth/facebook'
];
const DEFAULT_LOCAL_RETURN_BASE = 'http://localhost:8181/';
const AUTH_MESSAGE_SUCCESS = 'ssn-facebook-auth-success';
const AUTH_MESSAGE_ERROR = 'ssn-facebook-auth-error';
const AUTH_RESULT_KEY = 'facebook_auth_result';
const AUTH_ERROR_KEY = 'facebook_auth_error';
// Facebook's login pages sever window.opener, so the popup returns to this page and
// hands the result back to the opener over a BroadcastChannel keyed by a one-time nonce.
const AUTH_POPUP_PARAM = 'ssn_auth_popup';
const AUTH_RELAY_CHANNEL = 'ssn-facebook-auth-relay';
const AUTH_RELAY_TIMEOUT_MS = 2000;
const AUTH_POPUP_REMINDER_MS = 120000;
const FACEBOOK_AUTH_SCOPES = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_read_user_content'
];

const TAB_ID = typeof window !== 'undefined' && typeof window.__SSAPP_TAB_ID__ !== 'undefined'
  ? window.__SSAPP_TAB_ID__
  : null;

const extension = {
  available: typeof chrome !== 'undefined' && !!(chrome && chrome.runtime && chrome.runtime.id),
  settings: {},
  settingsLoaded: false,
  tabId: TAB_ID
};
let pageRelayReady = false;
const pendingPageRelays = [];

const state = {
  oauthBase: DEFAULT_OAUTH_BASE,
  accessToken: '',
  pageId: '',
  videoId: '',
  pollInterval: DEFAULT_POLL_INTERVAL,
  autoConnect: true,
  liveFilter: true,
  viewerCount: false,
  hideMetrics: false,
  connected: false,
  polling: false,
  pollTimer: null,
  lastPollAt: null,
  lastViewerAt: 0,
  lastTimestamp: null,
  captureStartedAt: 0,
  historyLoaded: false,
  captureGeneration: 0,
  failureCount: 0,
  messageCount: 0,
  errorCount: 0,
  seenIds: new Set(),
  seenQueue: [],
  // Capture contract: textonly=true means a literal chatmessage string, not HTML.
  // Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
  // HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
  // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
  textOnly: false,
  viewerValue: null,
  authUser: null,
  authPages: [],
  authPagesError: '',
  selectedPageId: '',
  authPopup: null,
  authPopupTimer: null,
  authPopupNonce: '',
  authRelayChannel: null,
  authInFlight: false
};

const els = {};

function cacheElements() {
  els.oauthBase = document.getElementById('oauth-base');
  els.pageSelect = document.getElementById('page-select');
  els.pageSelectSingle = document.getElementById('page-select-single');
  els.pageSelectHint = document.getElementById('page-select-hint');
  els.accessToken = document.getElementById('access-token');
  els.videoId = document.getElementById('video-id');
  els.pageId = document.getElementById('page-id');
  els.pollInterval = document.getElementById('poll-interval');
  els.autoConnect = document.getElementById('auto-connect');
  els.liveFilter = document.getElementById('live-filter');
  els.viewerCount = document.getElementById('viewer-count');
  els.hideMetrics = document.getElementById('hide-metrics');
  els.showToken = document.getElementById('show-token');
  els.signinBtn = document.getElementById('signin-btn');
  els.clearAuthBtn = document.getElementById('clear-auth-btn');
  els.connectBtn = document.getElementById('connect-btn');
  els.disconnectBtn = document.getElementById('disconnect-btn');
  els.resolveBtn = document.getElementById('resolve-btn');
  els.statusChip = document.getElementById('status-chip');
  els.statusText = document.getElementById('status-text');
  els.statusDetail = document.getElementById('status-detail');
  els.videoDetails = document.getElementById('video-details');
  els.messageCount = document.getElementById('message-count');
  els.errorCount = document.getElementById('error-count');
  els.lastPoll = document.getElementById('last-poll');
  els.viewerDisplay = document.getElementById('viewer-count-display');
  els.chatFeed = document.getElementById('chat-feed');
  els.chatEmpty = document.getElementById('chat-empty');
}

function escapeHtml(input) {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function clamp(value, min, max) {
  const num = Number(value);
  if (Number.isNaN(num)) return min;
  return Math.min(Math.max(num, min), max);
}

function parseCount(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'string' ? parseInt(value, 10) : value;
  return Number.isFinite(num) ? num : null;
}

function hasAccessToken() {
  return !!String(state.accessToken || '').trim();
}

function canResolveLiveVideo() {
  return hasAccessToken() && !!String(state.pageId || '').trim();
}

function canConnectNow() {
  return hasAccessToken() && (!!String(state.videoId || '').trim() || !!String(state.pageId || '').trim());
}

function updateActionButtons() {
  if (!els.connectBtn || !els.disconnectBtn || !els.resolveBtn) return;
  const signedIn = !!state.authUser || state.authPages.length > 0;
  if (els.signinBtn) {
    els.signinBtn.disabled = !!state.authInFlight;
    els.signinBtn.textContent = state.authInFlight ? 'Signing in...' : signedIn ? 'Manage Pages' : 'Sign in with Facebook';
    els.signinBtn.classList.toggle('button-secondary', signedIn);
  }
  if (els.clearAuthBtn) {
    els.clearAuthBtn.hidden = !signedIn && !state.accessToken && (!state.authInFlight || isElectronFacebookContext());
    els.clearAuthBtn.disabled = !!state.authInFlight && isElectronFacebookContext();
    els.clearAuthBtn.textContent = signedIn ? 'Sign out' : state.authInFlight ? 'Cancel sign-in' : 'Clear token';
    els.clearAuthBtn.title = signedIn ? 'Sign out of Social Stream Ninja. Your Facebook account stays signed in.' : '';
    els.clearAuthBtn.classList.toggle('button-secondary', !signedIn);
  }
  els.connectBtn.disabled = state.connected || !canConnectNow();
  els.disconnectBtn.disabled = !state.connected;
  els.resolveBtn.disabled = !canResolveLiveVideo();
}

function formatTime(timestamp) {
  if (!timestamp) return '-';
  try {
    return new Date(timestamp).toLocaleTimeString();
  } catch (err) {
    return '-';
  }
}

function normalizeVideoId(value) {
  if (!value) return '';
  const trimmed = value.trim();
  const match = trimmed.match(/\/videos\/(\d+)/) || trimmed.match(/video_id=(\d+)/);
  if (match) return match[1];
  try {
    const parsed = new URL(trimmed);
    const watchId = parsed.searchParams.get('v');
    if (watchId && /^\d+$/.test(watchId)) return watchId;
    if (parsed.protocol === 'https:' && /(^|\.)facebook\.com$/i.test(parsed.hostname)) {
      const reel = parsed.pathname.match(/^\/reel\/(\d+)\/?$/i);
      if (reel) return reel[1];
    }
  } catch (err) {}
  return trimmed;
}

function normalizePageId(value) {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed.includes('facebook.com')) return trimmed;
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length) return parts[0];
  } catch (err) {
    return trimmed;
  }
  return trimmed;
}

function normalizeOauthBase(value) {
  const raw = (value || '').trim();
  if (!raw) return DEFAULT_OAUTH_BASE;
  const normalized = raw.replace(/\/+$/, '');
  if (LEGACY_OAUTH_BASES.indexOf(normalized) !== -1) {
    return DEFAULT_OAUTH_BASE;
  }
  return normalized;
}

function getRuntimeParams() {
  return {
    query: new URLSearchParams(window.location.search),
    hash: new URLSearchParams(window.location.hash.slice(1))
  };
}

function getRuntimeParam(key) {
  const params = getRuntimeParams();
  return params.query.get(key) || params.hash.get(key) || '';
}

function hasRuntimeFlag(key) {
  const params = getRuntimeParams();
  return params.query.has(key) || params.hash.has(key);
}

function isFacebookSocketPage(pathname) {
  return /\/facebook(?:\.html)?\/?$/i.test(String(pathname || ''));
}

function buildFacebookReturnUrlFromBase(base) {
  if (!base) return '';
  try {
    const parsed = new URL(String(base).trim(), window.location.href);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    parsed.hash = '';
    if (isFacebookSocketPage(parsed.pathname)) {
      return parsed.toString();
    }
    const lowerPath = String(parsed.pathname || '').toLowerCase();
    const relativePath = /\/(?:beta\/)?sources\/websocket\/?$/i.test(lowerPath)
      ? 'facebook.html'
      : 'sources/websocket/facebook.html';
    const normalizedBase = new URL(parsed.toString());
    normalizedBase.search = '';
    if (!/\/$/.test(normalizedBase.pathname)) {
      normalizedBase.pathname = `${normalizedBase.pathname}/`;
    }
    return new URL(relativePath, normalizedBase.toString()).toString();
  } catch (err) {
    return '';
  }
}

function mergeCurrentSearchParams(url) {
  if (!url) return '';
  try {
    const target = new URL(url);
    const current = new URL(window.location.href);
    const params = new URLSearchParams(current.search);
    const ignored = {
      return_to: true,
      returnTo: true,
      redirect_uri: true,
      redirectUri: true,
      [AUTH_POPUP_PARAM]: true
    };
    params.forEach((value, key) => {
      if (!ignored[key] && !target.searchParams.has(key)) {
        target.searchParams.set(key, value);
      }
    });
    target.hash = '';
    return target.toString();
  } catch (err) {
    return url;
  }
}

function getRuntimeOrigin() {
  try {
    if (window.location && window.location.origin && window.location.origin !== 'null') {
      return window.location.origin;
    }
  } catch (err) {}
  return '*';
}

function getOauthOrigin() {
  try {
    return new URL(state.oauthBase).origin;
  } catch (err) {
    return '';
  }
}

function getAuthReturnTo() {
  const explicitReturnTo = getRuntimeParam('return_to') || getRuntimeParam('returnTo');
  const explicitUrl = mergeCurrentSearchParams(buildFacebookReturnUrlFromBase(explicitReturnTo));
  if (explicitUrl) {
    return explicitUrl;
  }

  try {
    const currentUrl = new URL(String(window.location.href || ''));
    if ((currentUrl.protocol === 'http:' || currentUrl.protocol === 'https:') && isFacebookSocketPage(currentUrl.pathname)) {
      currentUrl.hash = '';
      return currentUrl.toString();
    }
  } catch (err) {
  }

  const sourceModeUrl = mergeCurrentSearchParams(buildFacebookReturnUrlFromBase(getRuntimeParam('sourcemode')));
  if (sourceModeUrl) {
    return sourceModeUrl;
  }

  const isBetaRuntime = hasRuntimeFlag('beta') || getRuntimeParam('branch') === 'beta';
  const fallbackBase = hasRuntimeFlag('devmode')
    ? DEFAULT_LOCAL_RETURN_BASE
    : isBetaRuntime
      ? 'https://beta.socialstream.ninja/'
      : 'https://socialstream.ninja/';
  const fallbackUrl = mergeCurrentSearchParams(buildFacebookReturnUrlFromBase(fallbackBase));
  if (fallbackUrl) {
    return fallbackUrl;
  }

  try {
    return String(window.location.href || '').split('#')[0];
  } catch (err) {
    return '';
  }
}

function addAuthPopupMarker(returnTo, popupNonce) {
  if (!returnTo || !popupNonce) return returnTo;
  try {
    const url = new URL(returnTo);
    url.searchParams.set(AUTH_POPUP_PARAM, popupNonce);
    return url.toString();
  } catch (err) {
    return returnTo;
  }
}

function getAuthStartUrl(popupNonce) {
  const url = new URL(`${state.oauthBase}/start`);
  url.searchParams.set('return_to', addAuthPopupMarker(getAuthReturnTo(), popupNonce));
  url.searchParams.set('origin', getRuntimeOrigin());
  return url.toString();
}

function createAuthPopupNonce() {
  try {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch (err) {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }
}

function getAuthRelayChannel() {
  if (state.authRelayChannel) return state.authRelayChannel;
  if (typeof BroadcastChannel !== 'function') return null;
  try {
    state.authRelayChannel = new BroadcastChannel(AUTH_RELAY_CHANNEL);
  } catch (err) {
    state.authRelayChannel = null;
  }
  return state.authRelayChannel;
}

// Runs in the returned popup: resolves true once the opener has applied the result.
function relayAuthPayloadToOpener(payload, popupNonce) {
  const channel = getAuthRelayChannel();
  if (!channel) return Promise.resolve(false);
  return new Promise((resolve) => {
    let timer = null;
    const finish = (delivered) => {
      clearTimeout(timer);
      channel.removeEventListener('message', onMessage);
      resolve(delivered);
    };
    const onMessage = (event) => {
      const data = event.data || {};
      if (data.type === 'ack' && data.nonce === popupNonce) finish(true);
    };
    timer = setTimeout(() => finish(false), AUTH_RELAY_TIMEOUT_MS);
    channel.addEventListener('message', onMessage);
    channel.postMessage({ type: 'relay', nonce: popupNonce, payload });
  });
}

function finishAuthRelay(payload, popupNonce) {
  setStatus('connecting', 'Returning your Facebook sign-in to Social Stream Ninja...');
  relayAuthPayloadToOpener(payload, popupNonce).then((delivered) => {
    if (!delivered) {
      // No opener answered (closed or reloaded): use the sign-in in this window instead.
      handleAuthPayload(payload);
      return;
    }
    try {
      window.close();
    } catch (err) {}
    // Still open (close blocked): show the sign-in the opener just saved.
    setTimeout(() => {
      loadAuthState();
      updateInputs();
      updatePageOptions();
      if (payload.type === AUTH_MESSAGE_ERROR) {
        handleAuthError(payload);
      } else {
        showAuthStatus();
      }
    }, 300);
  });
}

function base64UrlToJson(value) {
  if (!value) return null;
  try {
    const normalized = String(value).replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '==='.slice((normalized.length + 3) % 4);
    const decoded = atob(padded);
    const bytes = Uint8Array.from(decoded, (character) => character.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (err) {
    return null;
  }
}

function getPageById(pageId) {
  if (!pageId) return null;
  for (let i = 0; i < state.authPages.length; i += 1) {
    if (String(state.authPages[i].id || '') === String(pageId)) {
      return state.authPages[i];
    }
  }
  return null;
}

function getUrlParam(key) {
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  return search.get(key) || hash.get(key);
}

function loadConfig() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch (err) {
    saved = {};
  }

  const urlToken = getUrlParam('access_token') || getUrlParam('token');
  const urlVideo = getUrlParam('videoId') || getUrlParam('video_id');
  const urlPage = getUrlParam('pageId') || getUrlParam('page_id') || getUrlParam('channel');
  const urlInterval = getUrlParam('poll');
  const urlAuto = getUrlParam('autoconnect');
  const urlLiveFilter = getUrlParam('live_filter');
  const urlOauthBase = getUrlParam('oauthBase') || getUrlParam('oauth_base');

  state.oauthBase = normalizeOauthBase(urlOauthBase || saved.oauthBase || DEFAULT_OAUTH_BASE);
  state.accessToken = urlToken || saved.accessToken || '';
  state.videoId = normalizeVideoId(urlVideo || saved.videoId || '');
  state.pageId = normalizePageId(urlPage || saved.pageId || '');
  state.pollInterval = clamp(urlInterval || saved.pollInterval || DEFAULT_POLL_INTERVAL, MIN_POLL_INTERVAL, MAX_POLL_INTERVAL);
  if (urlAuto !== null) {
    state.autoConnect = urlAuto === '1' || urlAuto === 'true';
  } else if (saved.autoConnect !== undefined) {
    state.autoConnect = Boolean(saved.autoConnect);
  } else {
    state.autoConnect = true;
  }
  state.liveFilter = urlLiveFilter
    ? urlLiveFilter !== '0' && urlLiveFilter !== 'false'
    : saved.liveFilter !== undefined
      ? Boolean(saved.liveFilter)
      : true;
  state.viewerCount = saved.viewerCount !== undefined ? Boolean(saved.viewerCount) : false;
  state.hideMetrics = saved.hideMetrics !== undefined ? Boolean(saved.hideMetrics) : false;
}

function saveConfig() {
  const payload = {
    oauthBase: state.oauthBase,
    accessToken: state.accessToken,
    videoId: state.videoId,
    pageId: state.pageId,
    pollInterval: state.pollInterval,
    autoConnect: state.autoConnect,
    liveFilter: state.liveFilter,
    viewerCount: state.viewerCount,
    hideMetrics: state.hideMetrics
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('Failed to save Facebook config', err);
  }
}

function saveAuthState() {
  const payload = {
    oauthBase: state.oauthBase,
    authUser: state.authUser,
    authPages: state.authPages,
    authPagesError: state.authPagesError,
    selectedPageId: state.selectedPageId
  };
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('Failed to save Facebook auth state', err);
  }
}

function loadAuthState() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || '{}');
  } catch (err) {
    saved = {};
  }
  state.oauthBase = normalizeOauthBase(saved.oauthBase || state.oauthBase || DEFAULT_OAUTH_BASE);
  state.authUser = saved.authUser || null;
  state.authPages = Array.isArray(saved.authPages) ? saved.authPages.filter((page) => page && page.id && page.accessToken) : [];
  state.authPagesError = typeof saved.authPagesError === 'string' ? saved.authPagesError : '';
  state.selectedPageId = saved.selectedPageId || (state.pageId && getPageById(state.pageId) ? state.pageId : '');
  if (!state.selectedPageId && state.authPages.length === 1) {
    state.selectedPageId = String(state.authPages[0].id || '');
  }
  if (state.selectedPageId) {
    const selectedPage = getPageById(state.selectedPageId);
    if (selectedPage) {
      state.pageId = String(selectedPage.id || state.pageId || '');
      if (!getUrlParam('access_token') && !getUrlParam('token')) {
        state.accessToken = String(selectedPage.accessToken || state.accessToken || '');
      }
    }
  }
}

function clearAuthState() {
  showVideoDetails(null);
  state.authUser = null;
  state.authPages = [];
  state.authPagesError = '';
  state.selectedPageId = '';
  state.accessToken = '';
  if (!getUrlParam('pageId') && !getUrlParam('page_id') && !getUrlParam('channel')) {
    state.pageId = '';
  }
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch (err) {
    console.warn('Failed to clear Facebook auth state', err);
  }
}

function updateInputs() {
  if (els.oauthBase) els.oauthBase.value = state.oauthBase;
  updatePageOptions();
  if (els.accessToken) els.accessToken.value = state.accessToken;
  if (els.videoId) els.videoId.value = state.videoId;
  if (els.pageId) els.pageId.value = state.pageId;
  if (els.pollInterval) els.pollInterval.value = state.pollInterval;
  if (els.autoConnect) els.autoConnect.checked = state.autoConnect;
  if (els.liveFilter) els.liveFilter.checked = state.liveFilter;
  if (els.hideMetrics) els.hideMetrics.checked = state.hideMetrics;
  applyMetricsVisibility();
  updateViewerCountControl();
  updateActionButtons();
}

function syncStateFromInputs() {
  const previousVideoId = state.videoId;
  const previousPageId = state.pageId;
  const previousAccessToken = state.accessToken;
  state.oauthBase = normalizeOauthBase((els.oauthBase && els.oauthBase.value) || DEFAULT_OAUTH_BASE);
  state.accessToken = ((els.accessToken && els.accessToken.value) || '').trim();
  state.videoId = normalizeVideoId((els.videoId && els.videoId.value) || '');
  state.pageId = normalizePageId((els.pageId && els.pageId.value) || '');
  if (state.videoId !== previousVideoId || state.pageId !== previousPageId || state.accessToken !== previousAccessToken) {
    showVideoDetails(null);
  }
  state.pollInterval = clamp((els.pollInterval && els.pollInterval.value) || DEFAULT_POLL_INTERVAL, MIN_POLL_INTERVAL, MAX_POLL_INTERVAL);
  state.autoConnect = !!(els.autoConnect && els.autoConnect.checked);
  state.liveFilter = !!(els.liveFilter && els.liveFilter.checked);
  state.hideMetrics = !!(els.hideMetrics && els.hideMetrics.checked);
  applyMetricsVisibility();
  if (!extension.settingsLoaded) {
    state.viewerCount = !!(els.viewerCount && els.viewerCount.checked);
  }
  if (els.pageSelect && els.pageSelect.value) {
    state.selectedPageId = els.pageSelect.value;
  }
  if (els.oauthBase) els.oauthBase.value = state.oauthBase;
  if (els.videoId) els.videoId.value = state.videoId;
  if (els.pageId) els.pageId.value = state.pageId;
  if (els.pollInterval) els.pollInterval.value = state.pollInterval;
  updateActionButtons();
}

function applyMetricsVisibility() {
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('hide-metrics', !!state.hideMetrics);
  }
}

function updateViewerCountControl() {
  if (!els.viewerCount) return;
  const enabled = isViewerTrackingEnabled();
  els.viewerCount.checked = enabled;
  els.viewerCount.disabled = extension.settingsLoaded;
  const viewerLabel = els.viewerCount.closest('label');
  if (viewerLabel) {
    viewerLabel.title = extension.settingsLoaded ? 'Controlled by the app settings.' : '';
  }
}

function updatePageOptions() {
  if (!els.pageSelect) return;
  let currentValue = state.selectedPageId || '';
  if (!currentValue && state.authPages.length === 1) {
    currentValue = String(state.authPages[0].id || '');
    state.selectedPageId = currentValue;
  }
  els.pageSelect.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = state.authPages.length ? 'Choose a managed Page' : state.authUser ? 'No Pages available' : 'Sign in to load your Pages';
  els.pageSelect.appendChild(placeholder);
  for (let i = 0; i < state.authPages.length; i += 1) {
    const page = state.authPages[i];
    const option = document.createElement('option');
    option.value = String(page.id);
    option.textContent = page.name ? `${page.name} (${page.id})` : String(page.id);
    if (String(page.id) === String(currentValue)) {
      option.selected = true;
    }
    els.pageSelect.appendChild(option);
  }
  if (!currentValue) {
    els.pageSelect.value = '';
  }
  const hasPages = state.authPages.length > 0;
  const hasMultiplePages = state.authPages.length > 1;
  const selectedPage = currentValue ? getPageById(currentValue) : (state.authPages.length === 1 ? state.authPages[0] : null);
  els.pageSelect.disabled = !hasMultiplePages;
  els.pageSelect.style.display = hasPages && !hasMultiplePages ? 'none' : '';
  if (els.pageSelectSingle) {
    if (hasPages && !hasMultiplePages && selectedPage) {
      els.pageSelectSingle.textContent = selectedPage.name ? `${selectedPage.name} (${selectedPage.id})` : String(selectedPage.id);
      els.pageSelectSingle.classList.add('visible');
    } else {
      els.pageSelectSingle.textContent = '';
      els.pageSelectSingle.classList.remove('visible');
    }
  }
  if (els.pageSelectHint) {
    if (hasMultiplePages) {
      const userName = state.authUser && state.authUser.name ? `Signed in as ${state.authUser.name}. ` : '';
      els.pageSelectHint.textContent = `${userName}Choose the Facebook Page to use for chat capture.`;
    } else if (selectedPage) {
      const userName = state.authUser && state.authUser.name ? `Signed in as ${state.authUser.name}. ` : '';
      els.pageSelectHint.textContent = `${userName}Using ${selectedPage.name || selectedPage.id} for chat capture.`;
    } else if (state.authUser) {
      const userName = state.authUser.name ? `Signed in as ${state.authUser.name}.` : 'Signed in with Facebook.';
      els.pageSelectHint.textContent = `${userName} No authorized Pages available.`;
    } else {
      els.pageSelectHint.textContent = 'Sign in to load your Facebook Pages.';
    }
  }
}

function applySelectedPage(pageId) {
  const page = getPageById(pageId);
  if (!page) return false;
  if (String(page.id) !== state.pageId || String(page.accessToken || '') !== state.accessToken) {
    showVideoDetails(null);
  }
  state.selectedPageId = String(page.id || '');
  state.pageId = String(page.id || '');
  state.accessToken = String(page.accessToken || '');
  if (els.pageSelect) {
    els.pageSelect.value = state.selectedPageId;
  }
  updateInputs();
  saveConfig();
  saveAuthState();
  return true;
}

function isViewerTrackingEnabled(settingsOverride) {
  const hasOverride = settingsOverride && typeof settingsOverride === 'object';
  const hasManagedSettings = extension.settingsLoaded && extension.settings && typeof extension.settings === 'object';
  if (hasOverride || hasManagedSettings) {
    const activeSettings = hasOverride ? settingsOverride : extension.settings;
    return Boolean(activeSettings.showviewercount || activeSettings.hypemode);
  }
  return Boolean(state.viewerCount);
}

function handleAuthSuccess(payload) {
  finishAuthAttempt();
  const pages = Array.isArray(payload && payload.pages) ? payload.pages : [];
  state.authUser = payload && payload.user ? payload.user : null;
  state.authPagesError = payload && typeof payload.pagesError === 'string' ? payload.pagesError : '';
  state.authPages = pages
    .filter((page) => page && page.id && page.accessToken)
    .map((page) => ({
      id: String(page.id),
      name: page.name || '',
      accessToken: String(page.accessToken || ''),
      category: page.category || '',
      tasks: Array.isArray(page.tasks) ? page.tasks : []
    }));
  if (!state.authPages.length) {
    // A new login must not keep using a Page token from the previous account.
    showVideoDetails(null);
    disconnect();
    state.selectedPageId = '';
    state.pageId = '';
    state.accessToken = '';
    updateInputs();
    saveConfig();
    saveAuthState();
    showAuthStatus();
    return;
  }

  const preferredPage = getPageById(state.selectedPageId) || state.authPages[0];
  applySelectedPage(preferredPage.id);
  updatePageOptions();
  showAuthStatus();
  autoConnectIfReady();
}

function showAuthStatus() {
  const authName = state.authUser && state.authUser.name ? ` as ${state.authUser.name}` : '';
  const selectedPage = getPageById(state.selectedPageId);
  if (selectedPage) {
    setStatus(state.connected ? 'connected' : 'signed-in', `Signed in${authName}. Selected Page ${selectedPage.name || selectedPage.id}.`);
  } else {
    const detail = state.authPagesError
      ? `Page access failed: ${state.authPagesError} Use Manage Pages to retry.`
      : 'No authorized Pages returned. Use Manage Pages to allow access to a Page you manage.';
    setStatus('signed-in', `Signed in${authName}. ${detail}`);
  }
}

function handleAuthError(payload) {
  finishAuthAttempt();
  const message = payload && payload.message ? payload.message : 'Facebook sign-in failed.';
  setStatus('error', message);
}

function finishAuthAttempt() {
  clearTimeout(state.authPopupTimer);
  state.authPopupTimer = null;
  state.authInFlight = false;
  updateActionButtons();
}

function updateStats() {
  els.messageCount.textContent = String(state.messageCount);
  els.errorCount.textContent = String(state.errorCount);
  els.lastPoll.textContent = formatTime(state.lastPollAt);
  if (els.viewerDisplay) els.viewerDisplay.textContent = state.viewerValue !== null ? String(state.viewerValue) : '-';
  updateActionButtons();
}

function setStatus(status, message) {
  const statusText = status === 'connected'
    ? 'Connected'
    : status === 'signed-in'
      ? 'Signed in'
      : status === 'no-live'
        ? 'No live video'
        : status === 'ready'
          ? 'Ready'
          : status === 'connecting'
            ? 'Connecting'
            : status === 'error'
              ? 'Error'
              : 'Disconnected';
  els.statusChip.textContent = statusText;
  els.statusText.textContent = statusText;
  els.statusChip.classList.remove('connected', 'connecting', 'error');
  if (status === 'connected') els.statusChip.classList.add('connected');
  if (status === 'connecting') els.statusChip.classList.add('connecting');
  if (status === 'error') els.statusChip.classList.add('error');
  if (message) {
    els.statusDetail.textContent = message;
  }
}

function handleAuthPayload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (payload.type === AUTH_MESSAGE_SUCCESS) {
    handleAuthSuccess(payload);
    return true;
  }
  if (payload.type === AUTH_MESSAGE_ERROR) {
    handleAuthError(payload);
    return true;
  }
  return false;
}

function consumeAuthResultFromHash() {
  let changed = false;
  let hasAuthResult = false;
  try {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const search = new URLSearchParams(window.location.search);
    const popupNonce = search.get(AUTH_POPUP_PARAM) || '';
    const encodedResult = hash.get(AUTH_RESULT_KEY);
    const encodedError = hash.get(AUTH_ERROR_KEY);
    hasAuthResult = hash.has(AUTH_RESULT_KEY) || hash.has(AUTH_ERROR_KEY);
    const applyPayload = (payload) => {
      if (!payload || (payload.type !== AUTH_MESSAGE_SUCCESS && payload.type !== AUTH_MESSAGE_ERROR)) {
        payload = { type: AUTH_MESSAGE_ERROR, message: 'Facebook returned an invalid sign-in response. Please try again.' };
      }
      if (popupNonce) {
        finishAuthRelay(payload, popupNonce);
      } else {
        handleAuthPayload(payload);
      }
    };
    if (hash.has(AUTH_RESULT_KEY)) {
      const payload = base64UrlToJson(encodedResult);
      applyPayload(payload);
      hash.delete(AUTH_RESULT_KEY);
      changed = true;
    }
    if (hash.has(AUTH_ERROR_KEY)) {
      const payload = base64UrlToJson(encodedError);
      applyPayload(payload);
      hash.delete(AUTH_ERROR_KEY);
      changed = true;
    }
    if (popupNonce) {
      search.delete(AUTH_POPUP_PARAM);
      changed = true;
    }
    if (changed) {
      const cleanSearch = search.toString();
      const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${hash.toString() ? `#${hash.toString()}` : ''}`;
      history.replaceState({}, document.title, cleanUrl);
    }
  } catch (err) {
    console.warn('Failed to consume Facebook auth callback payload', err);
    if (hasAuthResult) handleAuthError({ message: 'Unable to finish Facebook sign-in. Please try again.' });
  }
  return hasAuthResult;
}

function getExpectedAuthMessageOrigin() {
  const origin = getOauthOrigin();
  return origin || '';
}

function getFacebookOAuthBridge() {
  if (
    window.ninjafy &&
    typeof window.ninjafy.startFacebookOAuth === 'function'
  ) {
    return window.ninjafy;
  }
  if (
    window.__ssapp &&
    typeof window.__ssapp.startFacebookOAuth === 'function'
  ) {
    return window.__ssapp;
  }
  return null;
}

function isElectronFacebookContext() {
  return !!getFacebookOAuthBridge();
}

function generateAuthNonce(length) {
  const size = Number(length) > 0 ? Number(length) : 24;
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let text = '';
  for (let i = 0; i < size; i += 1) {
    text += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return text;
}

async function startExternalFacebookAuthFlow() {
  const bridge = getFacebookOAuthBridge();
  if (!bridge || typeof bridge.startFacebookOAuth !== 'function') {
    throw new Error('Restart the desktop app to load Facebook sign-in support.');
  }
  if (state.authInFlight) {
    return;
  }

  state.authInFlight = true;
  updateActionButtons();

  try {
    syncStateFromInputs();
    saveConfig();
    saveAuthState();

    const stateValue = generateAuthNonce(24);
    setStatus('connecting', 'Opening Facebook sign-in in your default browser...');

    const result = await bridge.startFacebookOAuth({
      authBase: state.oauthBase,
      state: stateValue,
      scopes: FACEBOOK_AUTH_SCOPES,
      apiVersion: API_VERSION
    });

    if (handleAuthPayload(result)) {
      return;
    }

    const nestedPayload = result && typeof result === 'object'
      ? (result.payload || result.authPayload || null)
      : null;
    if (handleAuthPayload(nestedPayload)) {
      return;
    }

    if (!result || !result.code) {
      throw new Error('Facebook OAuth did not return an authorization result.');
    }

    if (typeof bridge.exchangeFacebookOAuthCode !== 'function') {
      throw new Error('Restart the desktop app to load Facebook sign-in exchange support.');
    }

    const payload = await bridge.exchangeFacebookOAuthCode({
      authBase: state.oauthBase,
      code: result.code,
      redirectUri: result.redirectUri,
      apiVersion: API_VERSION
    });

    if (!handleAuthPayload(payload)) {
      throw new Error('Facebook OAuth exchange returned an unexpected response.');
    }
  } finally {
    state.authInFlight = false;
    updateActionButtons();
  }
}

function openAuthPopup() {
  if (state.authInFlight) return;
  if (isElectronFacebookContext()) {
    startExternalFacebookAuthFlow().catch((err) => {
      setStatus('error', `Facebook sign-in failed: ${err.message || err}`);
    });
    return;
  }
  try {
    syncStateFromInputs();
    saveConfig();
    saveAuthState();
    const popupNonce = createAuthPopupNonce();
    const authUrl = getAuthStartUrl(popupNonce);
    const popup = window.open(authUrl, 'facebookAuth', 'width=560,height=760');
    if (!popup) {
      setStatus('error', 'Popup blocked. Allow popups for this site and try again.');
      return;
    }
    state.authPopup = popup;
    state.authPopupNonce = popupNonce;
    state.authInFlight = true;
    updateActionButtons();
    state.authPopupTimer = setTimeout(() => {
      state.authPopupTimer = null;
      // Keep this attempt active: Facebook sign-in can take longer than two minutes.
      setStatus('connecting', 'Complete Facebook sign-in in the popup, or cancel to try again.');
    }, AUTH_POPUP_REMINDER_MS);
    setStatus('connecting', 'Opening Facebook sign-in...');
  } catch (err) {
    setStatus('error', `Facebook sign-in failed to start: ${err.message || err}`);
  }
}

function clearAuthSelection() {
  if (state.authPopup) {
    try { state.authPopup.close(); } catch (err) {}
  }
  state.authPopup = null;
  state.authPopupNonce = '';
  finishAuthAttempt();
  disconnect();
  clearAuthState();
  updateInputs();
  updatePageOptions();
  saveConfig();
  setStatus('disconnected', 'Signed out of Social Stream Ninja.');
  updateActionButtons();
}

function bindAuthMessages() {
  window.addEventListener('message', (event) => {
    const expectedOrigin = getExpectedAuthMessageOrigin();
    if (expectedOrigin && event.origin !== expectedOrigin) {
      return;
    }
    if (handleAuthPayload(event.data)) {
      if (state.authPopup && !state.authPopup.closed) {
        try {
          state.authPopup.close();
        } catch (err) {}
      }
      state.authPopup = null;
    }
  });

  const channel = getAuthRelayChannel();
  if (channel) {
    channel.addEventListener('message', (event) => {
      const data = event.data || {};
      if (data.type !== 'relay' || !data.nonce || data.nonce !== state.authPopupNonce) {
        return;
      }
      if (!handleAuthPayload(data.payload)) {
        return;
      }
      state.authPopupNonce = '';
      state.authPopup = null;
      channel.postMessage({ type: 'ack', nonce: data.nonce });
    });
  }
}

function focusPrimaryControl() {
  const candidates = [
    els.connectBtn,
    els.resolveBtn,
    els.signinBtn,
    els.pageId,
    els.videoId
  ];
  for (let i = 0; i < candidates.length; i += 1) {
    const element = candidates[i];
    if (!element || element.disabled || typeof element.focus !== 'function') continue;
    element.focus();
    return true;
  }
  return false;
}

function handleBridgeRequest(request) {
  let payload = request;
  if (payload && payload.__ssappSendToTab) {
    payload = payload.__ssappSendToTab;
  }
  if (payload === 'focusChat') {
    return focusPrimaryControl();
  }
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  if (payload.settings) {
    applySettings(payload.settings);
    return true;
  }
  return false;
}

function applySettings(settings) {
  const viewerTrackingBefore = isViewerTrackingEnabled();
  extension.settingsLoaded = true;
  extension.settings = settings && typeof settings === 'object' ? settings : {};
  // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
  state.textOnly = Boolean(settings && settings.textonlymode);
  state.viewerCount = isViewerTrackingEnabled(extension.settings);
  if (!state.pageId && settings && settings.facebook_username && settings.facebook_username.textsetting) {
    state.pageId = normalizePageId(settings.facebook_username.textsetting);
  }
  updateInputs();
  if (viewerTrackingBefore !== isViewerTrackingEnabled()) {
    state.lastViewerAt = 0;
  }
  if (state.autoConnect && state.accessToken && state.pageId && !state.connected) {
    connect();
  }
}

function initExtension() {
  window.addEventListener('ssnFacebookRelayReady', function () {
    pageRelayReady = true;
    while (pendingPageRelays.length) {
      window.dispatchEvent(new CustomEvent('ssnFacebookRelay', { detail: pendingPageRelays.shift() }));
    }
  });
  window.addEventListener('ssnFacebookSettings', function (event) {
    handleBridgeRequest(event.detail);
  });
  window.dispatchEvent(new CustomEvent('ssnFacebookRequestSettings'));
  if (extension.available) {
    try {
      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (handleBridgeRequest(request)) {
          sendResponse(true);
          return;
        }
        sendResponse(false);
      });

      chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, (response) => {
        if (chrome.runtime.lastError) return;
        if (response && response.settings) {
          applySettings(response.settings);
        }
      });
    } catch (err) {
      console.warn('Failed to init extension bridge', err);
    }
  }
  try {
    window.addEventListener('message', (event) => {
      if (!event.data || typeof event.data !== 'object' || !event.data.__ssappSendToTab) {
        return;
      }
      handleBridgeRequest(event.data);
    });
  } catch (err) {
    console.warn('Failed to init window bridge', err);
  }
}

function relayPayload(payload) {
  try {
    if (window.chrome && window.chrome.runtime && window.chrome.runtime.id) {
      window.chrome.runtime.sendMessage(window.chrome.runtime.id, payload, () => {});
      return;
    }
    if (window.ninjafy && typeof window.ninjafy.sendMessage === 'function') {
      window.ninjafy.sendMessage(null, payload, null, extension.tabId);
      return;
    }
    if (!isDesktop) {
      if (pageRelayReady) {
        window.dispatchEvent(new CustomEvent('ssnFacebookRelay', { detail: payload }));
      } else {
        // Capture can finish before document_idle extension injection.
        if (pendingPageRelays.length >= MAX_DEDUPE) pendingPageRelays.shift();
        pendingPageRelays.push(payload);
      }
      return;
    }
    const fallback = { ...payload };
    if (extension.tabId !== null) {
      fallback.__tabID__ = extension.tabId;
    }
    window.postMessage(fallback, '*');
  } catch (err) {
    console.warn('Failed to relay payload', err);
  }
}

async function graphRequest(path, params) {
  const url = new URL(`https://graph.facebook.com/${API_VERSION}/${path}`);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    url.searchParams.set(key, value);
  });
  const response = await fetch(url.toString());
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = data && data.error ? data.error : {};
    const message = err.message || `HTTP ${response.status}`;
    const code = err.code || response.status;
    const type = err.type || 'api_error';
    const details = { message, code, type };
    const error = new Error(message);
    error.details = details;
    throw error;
  }
  return data;
}

function showVideoDetails(video) {
  if (!els.videoDetails) return;
  els.videoDetails.hidden = true;
  els.videoDetails.textContent = '';
  els.videoDetails.removeAttribute('href');
  if (!video || !video.id || String(video.id) !== state.videoId) return;
  const title = String(video.title || video.description || '').replace(/\s+/g, ' ').trim();
  let href = `https://www.facebook.com/watch/?v=${encodeURIComponent(state.videoId)}`;
  try {
    const permalink = new URL(video.permalink_url, 'https://www.facebook.com');
    if (video.permalink_url && permalink.protocol === 'https:' && !permalink.username && !permalink.password &&
        (permalink.hostname === 'facebook.com' || permalink.hostname.endsWith('.facebook.com'))) {
      href = permalink.href;
    }
  } catch (err) {}
  els.videoDetails.href = href;
  els.videoDetails.textContent = title.length > 160 ? `${title.slice(0, 157)}...` : title || `Video ${state.videoId}`;
  els.videoDetails.hidden = false;
}

async function loadVideoDetails() {
  const videoId = state.videoId;
  const pageId = state.pageId;
  const accessToken = state.accessToken;
  const generation = state.captureGeneration;
  try {
    const video = await graphRequest(encodeURIComponent(videoId), {
      fields: 'id,title,description,permalink_url',
      access_token: accessToken
    });
    if (generation !== state.captureGeneration || videoId !== state.videoId ||
        pageId !== state.pageId || accessToken !== state.accessToken) return;
    showVideoDetails(video);
  } catch (err) {
    // Video details are optional; their availability must not interrupt comments.
  }
}

async function resolveLiveVideo({ connectAfter = false } = {}) {
  syncStateFromInputs();
  if (!state.accessToken) {
    setStatus('error', 'A Page access token is required to resolve live video.');
    return;
  }
  if (!state.pageId) {
    setStatus('error', 'Page ID or name is required to resolve live video.');
    return;
  }
  setStatus('connecting', 'Resolving Page live video...');
  const pageId = state.pageId;
  const videoId = state.videoId;
  const accessToken = state.accessToken;
  try {
    const data = await graphRequest(`${encodeURIComponent(state.pageId)}/live_videos`, {
      fields: 'id,title,permalink_url,status,creation_time',
      broadcast_status: JSON.stringify(['LIVE']),
      access_token: state.accessToken
    });
    if (pageId !== state.pageId || videoId !== state.videoId || accessToken !== state.accessToken) return;
    if (!data || !Array.isArray(data.data) || data.error) {
      throw new Error(data && data.error && data.error.message
        ? data.error.message
        : 'Facebook returned an invalid live-video response. Please try again.');
    }
    if (!data.data.length) {
      const signedIn = state.authUser ? 'You are still signed in. ' : '';
      setStatus('no-live', `${signedIn}Facebook returned no active live videos for this Page. Start a broadcast and retry, or paste a video URL under Advanced / manual setup.`);
      return;
    }
    const entry = data.data[0];
    if (!entry || !entry.id) {
      throw new Error('Facebook returned a live video without an ID. Please try again.');
    }
    state.videoId = String(entry.id);
    showVideoDetails(entry);
    updateInputs();
    saveConfig();
    setStatus(state.connected ? 'connected' : state.authUser ? 'signed-in' : 'ready', `Live video ${state.videoId} found. Click Connect to load comments.`);
    if (connectAfter) {
      connect();
    }
  } catch (err) {
    if (pageId !== state.pageId || videoId !== state.videoId || accessToken !== state.accessToken) return;
    const details = err && err.details ? err.details : null;
    const msg = details && details.message ? details.message : err.message || 'Please try again.';
    setStatus('error', `Could not check live videos: ${msg}`);
    state.errorCount += 1;
    updateStats();
  }
}

function schedulePoll(delayOverride) {
  if (!state.connected) return;
  const delay = typeof delayOverride === 'number' ? delayOverride : state.pollInterval;
  clearTimeout(state.pollTimer);
  state.pollTimer = setTimeout(pollOnce, delay);
}

function getViewerCountValue(data) {
  if (!data || typeof data !== 'object') return null;
  const liveViews = parseCount(data.live_views);
  if (liveViews !== null) return liveViews;
  return null;
}

async function pollViewerCount() {
  if (!isViewerTrackingEnabled()) return;
  const now = Date.now();
  if (now - state.lastViewerAt < VIEWER_POLL_INTERVAL) return;
  state.lastViewerAt = now;
  try {
    const data = await graphRequest(`${encodeURIComponent(state.videoId)}`, {
      fields: 'live_views',
      access_token: state.accessToken
    });
    const viewerValue = getViewerCountValue(data);
    if (viewerValue !== null && viewerValue !== state.viewerValue) {
      state.viewerValue = viewerValue;
      updateStats();
      if (isViewerTrackingEnabled()) {
        relayPayload({
          message: {
            platform: 'facebook',
            type: 'facebook',
            event: 'viewer_update',
            meta: viewerValue,
            chatname: '',
            chatmessage: '',
            chatimg: '',
            chatbadges: '',
            backgroundColor: '',
            textColor: '',
            hasDonation: '',
            membership: '',
            // Literal chatmessage on the wire: no app-added HTML or entity decoding; receivers must render it as text.
            textonly: true
          }
        });
      }
    }
  } catch (err) {
    state.errorCount += 1;
    updateStats();
  }
}

function buildCommentsParams() {
  const params = {
    access_token: state.accessToken,
    limit: 50,
    fields: 'id,from{name,id},message,created_time,permalink_url,attachment'
  };
  if (state.liveFilter) {
    params.live_filter = 'stream';
  } else {
    params.order = 'chronological';
  }
  if (state.historyLoaded) {
    const since = Math.max(state.lastTimestamp || 0, state.captureStartedAt);
    params.since = Math.max(Math.floor(since / 1000) - 1, 0);
  }
  return params;
}

function createMessagePayload(entry) {
  const from = entry.from || {};
  const messageText = entry.message || (entry.attachment && (entry.attachment.title || entry.attachment.description)) || '';
  const image = entry.attachment && entry.attachment.media && entry.attachment.media.image;
  const contentimg = image && typeof image.src === 'string' && /^https?:\/\//i.test(image.src) ? image.src : '';
  const body = messageText || (entry.attachment && !contentimg ? '[Attachment]' : '');
  // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
  const cleanMessage = state.textOnly ? String(body) : escapeHtml(body);
  const createdAt = entry.created_time ? Date.parse(entry.created_time) : NaN;
  const chatimg = from.id ? `https://graph.facebook.com/${encodeURIComponent(from.id)}/picture?type=normal` : '';
  const meta = {
    messageId: entry.id || '',
    permalink: entry.permalink_url || '',
    videoId: state.videoId || '',
    pageId: state.pageId || ''
  };
  const payload = {
    platform: 'facebook',
    type: 'facebook',
    chatname: from.name || 'Facebook User',
    chatmessage: cleanMessage,
    chatimg,
    contentimg,
    chatbadges: '',
    backgroundColor: '',
    textColor: '',
    hasDonation: '',
    membership: '',
    // Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
    textonly: state.textOnly,
    meta
  };
  if (from.id) payload.userid = String(from.id);
  if (Number.isFinite(createdAt)) payload.timestamp = createdAt;
  return payload;
}

function renderMessage(payload) {
  if (!payload) return;
  if (els.chatEmpty) {
    els.chatEmpty.remove();
    els.chatEmpty = null;
  }
  const line = document.createElement('div');
  line.className = 'chat-line';
  const header = document.createElement('div');
  header.className = 'chat-header';
  const name = document.createElement('span');
  name.textContent = payload.chatname || 'Facebook User';
  const time = document.createElement('span');
  time.className = 'chat-time';
  time.textContent = payload.timestamp ? formatTime(payload.timestamp) : '';
  header.appendChild(name);
  header.appendChild(time);
  const text = document.createElement('div');
  text.className = 'chat-text';
  // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
  if (payload.textonly) text.textContent = payload.chatmessage || '';
  else text.innerHTML = payload.chatmessage || '';
  if (payload.contentimg) {
    const image = document.createElement('img');
    image.src = payload.contentimg;
    image.alt = 'Comment attachment';
    image.style.maxWidth = '100%';
    text.appendChild(image);
  }
  line.appendChild(header);
  line.appendChild(text);
  els.chatFeed.appendChild(line);

  while (els.chatFeed.children.length > 200) {
    els.chatFeed.removeChild(els.chatFeed.firstChild);
  }
  els.chatFeed.scrollTop = els.chatFeed.scrollHeight;
}

function updateLastTimestamp(entry) {
  if (!entry || !entry.created_time) return;
  const time = Date.parse(entry.created_time);
  if (Number.isNaN(time)) return;
  if (!state.lastTimestamp || time > state.lastTimestamp) {
    state.lastTimestamp = time;
  }
}

function trackSeenId(id) {
  if (!id) return false;
  if (state.seenIds.has(id)) return false;
  state.seenIds.add(id);
  state.seenQueue.push(id);
  if (state.seenQueue.length > MAX_DEDUPE) {
    const oldest = state.seenQueue.shift();
    if (oldest) state.seenIds.delete(oldest);
  }
  return true;
}

function handleComments(entries) {
  if (!Array.isArray(entries)) return;
  const seedHistory = !state.historyLoaded;
  state.historyLoaded = true;
  const outgoing = [];
  entries.forEach((entry) => {
    if (!entry || !entry.id) return;
    if (!trackSeenId(entry.id)) return;
    updateLastTimestamp(entry);
    const payload = createMessagePayload(entry);
    if (!payload.chatmessage && !payload.contentimg) return;
    renderMessage(payload);
    state.messageCount += 1;
    // Seed the initial snapshot locally, including comments without timestamps.
    // The cutoff also rejects older comments returned later by overlapping polls.
    if (!seedHistory && Number.isFinite(payload.timestamp) && payload.timestamp > state.captureStartedAt) {
      outgoing.push(payload);
    }
  });

  updateStats();
  if (!outgoing.length) return;
  const relay = outgoing.length === 1 ? { message: outgoing[0] } : { messages: outgoing };
  relayPayload(relay);
}

async function pollOnce() {
  if (!state.connected || state.polling) return;
  const generation = state.captureGeneration;
  state.polling = true;
  try {
    const data = await graphRequest(`${encodeURIComponent(state.videoId)}/comments`, buildCommentsParams());
    if (!state.connected || generation !== state.captureGeneration) return;
    handleComments(data && data.data ? data.data : []);
    await pollViewerCount();
    if (!state.connected || generation !== state.captureGeneration) return;
    state.failureCount = 0;
    state.lastPollAt = Date.now();
    updateStats();
    els.chatFeed.setAttribute('data-connected', 'true');
    setStatus('connected', 'Connected to Facebook Live comments.');
    schedulePoll();
  } catch (err) {
    if (!state.connected || generation !== state.captureGeneration) return;
    state.failureCount += 1;
    state.errorCount += 1;
    state.lastPollAt = Date.now();
    updateStats();
    const details = err && err.details ? err.details : null;
    const msg = details && details.message ? details.message : 'Polling error.';
    const code = details && details.code ? Number(details.code) : null;
    if (code === 190 || code === 10) {
      state.connected = false;
      clearTimeout(state.pollTimer);
      els.connectBtn.disabled = false;
      els.disconnectBtn.disabled = true;
      setStatus('error', 'Page access token is invalid or missing permissions.');
      return;
    }
    if (state.liveFilter && msg && msg.toLowerCase().includes('live_filter')) {
      state.liveFilter = false;
      updateInputs();
      saveConfig();
      setStatus('error', 'Live filter not supported. Switched to chronological polling.');
      schedulePoll(state.pollInterval);
      return;
    }
    setStatus('error', msg);
    const backoff = Math.min(state.pollInterval * Math.pow(2, Math.min(state.failureCount, 4)), 60000);
    schedulePoll(backoff);
  } finally {
    if (generation === state.captureGeneration) state.polling = false;
  }
}

function connect() {
  syncStateFromInputs();
  saveConfig();
  if (state.connected) {
    disconnect();
  }
  if (!state.accessToken) {
    setStatus('error', 'Sign in with Facebook first.');
    updateActionButtons();
    return;
  }
  if (!state.videoId) {
    if (state.pageId) {
      resolveLiveVideo({ connectAfter: true });
      return;
    }
    setStatus('error', 'Live video ID is required.');
    updateActionButtons();
    return;
  }
  state.connected = true;
  state.captureGeneration += 1;
  state.captureStartedAt = Date.now();
  state.historyLoaded = false;
  state.lastTimestamp = null;
  pendingPageRelays.length = 0;
  state.failureCount = 0;
  state.polling = false;
  setStatus('connecting', 'Connecting to Facebook Page live chat...');
  updateActionButtons();
  loadVideoDetails();
  pollOnce();
}

function disconnect() {
  state.captureGeneration += 1;
  pendingPageRelays.length = 0;
  state.connected = false;
  state.polling = false;
  state.viewerValue = null;
  clearTimeout(state.pollTimer);
  if (els.viewerDisplay) els.viewerDisplay.textContent = '-';
  setStatus('disconnected', 'Disconnected.');
  updateActionButtons();
}

function bindEvents() {
  els.signinBtn.addEventListener('click', openAuthPopup);
  els.clearAuthBtn.addEventListener('click', clearAuthSelection);
  els.connectBtn.addEventListener('click', connect);
  els.disconnectBtn.addEventListener('click', disconnect);
  els.resolveBtn.addEventListener('click', () => resolveLiveVideo({ connectAfter: false }));
  els.pageSelect.addEventListener('change', () => {
    const selectedPageId = els.pageSelect.value || '';
    if (!selectedPageId) return;
    if (applySelectedPage(selectedPageId)) {
      showAuthStatus();
      if (state.connected) loadVideoDetails();
    }
  });
  els.showToken.addEventListener('change', () => {
    els.accessToken.type = els.showToken.checked ? 'text' : 'password';
  });
  [els.oauthBase, els.accessToken, els.videoId, els.pageId, els.pollInterval].forEach((input) => {
    input.addEventListener('change', () => {
      syncStateFromInputs();
      saveConfig();
      saveAuthState();
      if (state.connected) {
        if (input === els.videoId || input === els.pageId || input === els.accessToken) loadVideoDetails();
        schedulePoll();
      }
    });
  });
  [els.autoConnect, els.liveFilter, els.viewerCount, els.hideMetrics].forEach((checkbox) => {
    if (!checkbox) return;
    checkbox.addEventListener('change', () => {
      syncStateFromInputs();
      saveConfig();
      if (state.connected && checkbox === els.viewerCount) {
        state.lastViewerAt = 0;
      }
      if (checkbox === els.autoConnect && state.autoConnect && !state.connected) {
        autoConnectIfReady();
      }
    });
  });
}

function autoConnectIfReady() {
  if (!state.autoConnect) return;
  if (state.accessToken && (state.videoId || state.pageId)) {
    connect();
  }
}

function init() {
  cacheElements();
  loadConfig();
  loadAuthState();
  updateInputs();
  bindEvents();
  bindAuthMessages();
  initExtension();
  updateStats();
  if (state.authUser || state.authPages.length) {
    showAuthStatus();
  } else if (!state.authPages.length && !state.accessToken) {
    setStatus('disconnected', 'Sign in with Facebook to load your Page.');
  } else if (!state.connected) {
    setStatus('disconnected', 'Facebook Page token loaded. Resolve or connect when ready.');
  }
  updateActionButtons();
  // Apply the callback last so startup cannot hide its result or start capture twice.
  if (!consumeAuthResultFromHash()) autoConnectIfReady();
}

init();
})();
