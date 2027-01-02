
import { BasePlugin } from './basePlugin.js';
import { storage } from '../utils/storage.js';
import { randomSessionId, safeHtml, htmlToText, getChatPreviewText } from '../utils/helpers.js';


const TOKEN_KEY = 'youtube.token';
const AGREEMENT_KEY = 'youtube.policyAccepted';
const CLIENT_ID_KEY = 'youtube.clientId';
const CHAT_ID_KEY = 'youtube.chatId';
const CHAT_ID_SOURCE_KEY = 'youtube.chatIdSource';
const PINNED_ID_KEY = 'youtube.pinnedId';
const CHANNEL_KEY = 'youtube.channel';
const STATE_KEY = 'youtube.authState';
const REDIRECT_KEY = 'youtube.redirectUri';

const DEFAULT_CLIENT_ID = '689627108309-isbjas8fmbc7sucmbm7gkqjapk7btbsi.apps.googleusercontent.com';
const SUBSCRIBER_CACHE_KEY = 'youtube.subscriberCache';
const SUBSCRIBER_CACHE_LIMIT = 200;
const CHAT_HISTORY_LIMIT = 2000;
const SUBSCRIBER_POLL_INTERVAL = 120000;

const AUTH_BASE_URL = 'https://sso.socialstream.ninja/youtube';
// Legacy auth is the old Cloudflare Worker/domain using the same client ID and behavior; keep only as a temporary migration fallback.
const LEGACY_AUTH_BASE_URL = 'https://ytauth.socialstream.ninja';

const YT_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/youtube.channel-memberships.creator'
];

function shouldFallbackToLegacyYouTubeAuth(error) {
  const status = Number(error && error.status);
  return !status || status === 401 || status === 403 || status === 405 || status >= 500;
}

function youtubeAuthError(message = 'YouTube authentication expired. Please reconnect.') {
  const error = new Error(message);
  error.code = 'TOKEN_EXPIRED';
  return error;
}

async function postHostedYouTubeAuthJson(path, payload) {
  async function postToBase(baseUrl) {
    const controller = path === '/refresh' ? new AbortController() : null;
    const timeout = controller && setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller?.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = data?.error_description || data?.error || 'YouTube token exchange failed.';
        const error = new Error(message);
        error.status = res.status;
        error.payload = data;
        throw error;
      }
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  try {
    return await postToBase(AUTH_BASE_URL);
  } catch (error) {
    if (path === '/refresh' && error.payload?.error === 'invalid_grant') throw error;
    if (AUTH_BASE_URL !== LEGACY_AUTH_BASE_URL && shouldFallbackToLegacyYouTubeAuth(error)) {
      console.warn('YouTube SSO bridge failed; falling back to legacy ytauth bridge.', error.status);
      try {
        return await postToBase(LEGACY_AUTH_BASE_URL);
      } catch (fallback) {
        // A missing legacy route during an outage isn't a rejected refresh token.
        if (path === '/refresh' && (!error.status || error.status >= 500) &&
            (fallback.status === 404 || fallback.status === 405)) {
          const authErrors = ['invalid_grant', 'invalid_client', 'invalid_request', 'unauthorized_client', 'unsupported_grant_type', 'invalid_scope'];
          if (!authErrors.includes(fallback.payload?.error)) throw error;
        }
        throw fallback;
      }
    }
    throw error;
  }
}

function buildCanonicalRedirectUri() {
  try {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch (err) {
    return `${window.location.origin}${window.location.pathname}`;
  }
}


function readVideoId(value) {
  const input = value.trim();
  if (!/^https?:\/\//i.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^(www\.|m\.)/, '');
    const parts = url.pathname.split('/');
    let video = '';
    if (host === 'youtu.be') video = parts[1];
    if (host === 'youtube.com') {
      if (parts[1] === 'watch' || parts[1] === 'live_chat') video = url.searchParams.get('v');
      else if (['live', 'shorts', 'embed'].includes(parts[1])) video = parts[2];
    }
    if (video && /^[\w-]{11}$/.test(video)) return video;
  } catch (_) {}
  return input;
}

export class YoutubePlugin extends BasePlugin {
  constructor(options) {
    const { useStreaming = false, onStreamingPreferenceChange = null } = options || {};


    super({
      ...options,
      id: 'youtube',
      name: 'YouTube',
      description: 'Sign in to find your live broadcast, or choose one in Options.'
    });

    this.clientIdInput = null;
    this.chatIdInput = null;
    this.statusLabel = null;
    this.streamLabel = null;

    this.signOutBtn = null;
    this.authButton = null;

    this.token = storage.get(TOKEN_KEY, null);
    this.tokenRefresh = null;
    this.channelInfo = storage.get(CHANNEL_KEY, null);
    this.pollTimer = null;
    this.pollGeneration = 0;
    this.recentMessages = new Set();
    this.discoveryTimer = null;
    this.discovery = null;
    this.waitDelay = 15000;
    this.allowCancel = true;
    this.nextPageToken = null;
    this.pollInterval = 5000;

    const storedChatId = storage.get(CHAT_ID_KEY, '');
    const storedChatIdSource = storage.get(CHAT_ID_SOURCE_KEY, null);
    let ignoredManualChatId = null;

    this.liveChatId = '';
    this.chatIdSource = 'auto';
    this.chatIdIsLegacyManual = false;
    this.skipStoredManualOnce = false;

    if (storedChatIdSource === 'auto' && storedChatId) {
      this.liveChatId = storedChatId;
    } else if (storedChatId && storedChatIdSource === 'manual') {
      ignoredManualChatId = storedChatId;
      storage.remove(CHAT_ID_KEY);
      storage.remove(CHAT_ID_SOURCE_KEY);
    } else if (storedChatId && !storedChatIdSource) {
      ignoredManualChatId = storedChatId;
      storage.remove(CHAT_ID_KEY);
    }

    if (ignoredManualChatId) {
      this.debugLog('Ignored stored manual YouTube chat ID on startup to prioritize active broadcasts.', {
        chatId: ignoredManualChatId
      });
    }
    this.manualId = storage.get(PINNED_ID_KEY, '');
    this.activeBroadcast = null;
    this.streamingToggleInput = null;
    this.useStreaming = Boolean(useStreaming);
    this.onStreamingPreferenceChange = typeof onStreamingPreferenceChange === 'function' ? onStreamingPreferenceChange : null;
    this.recoveringLiveChat = false;

    const cachedSubscribers = storage.get(SUBSCRIBER_CACHE_KEY, null);
    const cachedKeys = Array.isArray(cachedSubscribers?.keys) ? cachedSubscribers.keys.slice(0, SUBSCRIBER_CACHE_LIMIT) : [];
    this.seenSubscriberKeys = new Set(cachedKeys);
    this.lastSubscriberTimestamp = Number(cachedSubscribers?.timestamp) || 0;
    this.subscriberPollTimer = null;
    this.subscriberPollGeneration = 0;
    this.subscriberFeatureUnavailable = false;
    this.subscriberErrorNotified = false;
  }

  renderPrimary(container, actions) {
    const statusWrap = document.createElement('div');
    statusWrap.className = 'plugin-status';

    const statusLabel = document.createElement('div');
    statusLabel.className = 'source-card__subtext';
    statusLabel.textContent = '';
    statusLabel.hidden = true;

    const streamLabel = document.createElement('div');
    streamLabel.className = 'source-card__subtext';
    streamLabel.textContent = '';
    streamLabel.hidden = true;

    const authButton = document.createElement('button');
    authButton.type = 'button';
    authButton.className = 'btn';
    authButton.textContent = 'Sign in';
    authButton.setAttribute('aria-label', 'Sign in to YouTube');
    const notice = document.createElement('div');
    notice.className = 'source-card__subtext';
    notice.id = 'youtube-sign-in-terms';
    notice.innerHTML = '<span>By signing in, you agree to our </span><a href="https://socialstream.ninja/TOS.html" target="_blank" rel="noopener noreferrer">Terms</a>, ' +
      '<a href="https://socialstream.ninja/privacy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a> and ' +
      '<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube&#39;s Terms</a>.';
    authButton.setAttribute('aria-describedby', notice.id);
    this.signInNotice = notice;
    authButton.addEventListener('click', () => {
      storage.set(AGREEMENT_KEY, true);
      this.handleConnect();
    });

    const signOut = document.createElement('button');
    signOut.type = 'button';
    signOut.className = 'btn btn--ghost source-sign-out';
    signOut.hidden = true;
    signOut.addEventListener('click', () => {
      if (!window.showOAuthSignOut) return this.signOut();
      const saved = storage.get(TOKEN_KEY);
      if (this.token?.accessToken !== saved?.accessToken) {
        window.alert('YouTube sign-in changed. Reload this page before signing out.');
        return;
      }
      window.showOAuthSignOut('YouTube', () => this.signOut(), () => storage.get(TOKEN_KEY), !this.isTokenValid());
    });

    actions.appendChild(authButton);
    statusWrap.append(statusLabel, streamLabel, signOut);

    container.append(statusWrap, notice);
    this.clientIdInput = null;
    this.chatIdInput = null;
    this.statusLabel = statusLabel;
    this.streamLabel = streamLabel;
    this.signOutBtn = signOut;
    this.authButton = authButton;

    this.refreshStatus();
    return container;
  }

  renderSettings(container) {
    const chatRow = document.createElement('label');
    chatRow.className = 'field';

    const chatLabel = document.createElement('span');
    chatLabel.className = 'field__label';
    chatLabel.textContent = 'Live Chat ID or Video ID (optional)';

    const chatInput = document.createElement('input');
    chatInput.type = 'text';
    chatInput.autocomplete = 'off';
    chatInput.autocapitalize = 'off';
    chatInput.spellcheck = false;
    chatInput.placeholder = 'Paste a link or leave blank for auto';
    chatInput.value = this.manualId;
    chatInput.addEventListener('change', () => {
      const newValue = readVideoId(chatInput.value);
      chatInput.value = newValue;
      if (newValue === this.manualId) return;
      this.manualId = newValue;
      if (!newValue) remember.checked = false;
      remember.disabled = !newValue;
      if (remember.checked) storage.set(PINNED_ID_KEY, newValue);
      else storage.remove(PINNED_ID_KEY);
      this.rememberLiveChatId(newValue, { source: newValue ? 'manual' : 'auto', legacy: false });
      if (this.state === 'connected' || this.state === 'waiting' || this.state === 'connecting') {
        this.disable();
        this.setState('connecting');
        this.setupLiveChat();
      }
    });

    chatInput.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      chatInput.blur();
      if (this.state === 'idle' || this.state === 'error') this.handleConnect();
    });
    chatRow.append(chatLabel, chatInput);
    container.append(chatRow);

    this.chatIdInput = chatInput;
    const rememberLabel = document.createElement('label');
    rememberLabel.className = 'checkbox';
    rememberLabel.title = 'Keep this specific video or chat after a reload. Clear the field to find your current broadcast.';
    const remember = document.createElement('input');
    remember.type = 'checkbox';
    remember.checked = Boolean(this.manualId && this.manualId === storage.get(PINNED_ID_KEY, ''));
    remember.disabled = !this.manualId;
    remember.addEventListener('change', () => {
      if (remember.checked) storage.set(PINNED_ID_KEY, this.manualId);
      else storage.remove(PINNED_ID_KEY);
    });
    rememberLabel.append(remember, 'Remember this ID');
    container.append(rememberLabel);
    this.rememberInput = remember;

    const streamingGroup = document.createElement('div');
    streamingGroup.className = 'field field--checkbox-group';

    const streamingToggle = document.createElement('label');
    streamingToggle.className = 'checkbox';

    const streamingInput = document.createElement('input');
    streamingInput.type = 'checkbox';
    streamingInput.addEventListener('change', () => {
      this.setStreamingPreference(streamingInput.checked, { notify: true });
    });

    const streamingLabel = document.createElement('span');
    streamingLabel.textContent = 'Use YouTube streaming API (beta)';

    streamingToggle.append(streamingInput, streamingLabel);
    streamingGroup.append(streamingToggle);
    container.append(streamingGroup);

    this.streamingToggleInput = streamingInput;
    this.applyStreamingPreferenceToControl();

    return container;
  }

  setStreamingPreference(useStreaming, options = {}) {
    const { notify = false } = options || {};
    const nextValue = Boolean(useStreaming);

    if (nextValue === this.useStreaming) {
      this.applyStreamingPreferenceToControl();
      return;
    }

    this.useStreaming = nextValue;
    this.applyStreamingPreferenceToControl();

    if (notify && typeof this.onStreamingPreferenceChange === 'function') {
      this.onStreamingPreferenceChange(nextValue);
    }
  }

  applyStreamingPreferenceToControl() {
    if (this.streamingToggleInput) {
      this.streamingToggleInput.checked = this.useStreaming;
    }
  }

  refreshStatus() {
    const signedIn = this.updateSignOutButton(storage.get(TOKEN_KEY));
    const needsAgreement = this.canUseToken() && !storage.get(AGREEMENT_KEY);
    if (this.statusLabel) {
      if (signedIn) {
        const channelName = this.channelInfo?.title || 'Your channel';
        this.statusLabel.innerHTML = `Authorized as <strong>${safeHtml(channelName)}</strong>`;

        this.statusLabel.hidden = false;
      } else {
        this.statusLabel.textContent = '';
        this.statusLabel.hidden = true;
      }
    }

    if (this.streamLabel) {
      let labelText = '';

      if (this.activeBroadcast) {
        if (this.activeBroadcast.title) {
          labelText = `Active broadcast: ${this.activeBroadcast.title}`;
        } else if (this.activeBroadcast.videoId) {
          labelText = `Video ID: ${this.activeBroadcast.videoId}`;
        }
      }

      if (!labelText && this.state === 'connected' && this.liveChatId) {
        labelText = 'Connected to YouTube live chat';
      }

      if (labelText) {
        this.streamLabel.textContent = labelText;
        this.streamLabel.hidden = false;
      } else {
        this.streamLabel.textContent = '';
        this.streamLabel.hidden = true;
      }
    }

    if (this.authButton) {
      this.authButton.hidden = signedIn && !needsAgreement;
      this.authButton.textContent = needsAgreement ? 'Agree and continue' : 'Sign in';
      this.authButton.setAttribute('aria-label', needsAgreement ? 'Agree and continue' : 'Sign in to YouTube');
      this.signInNotice.firstElementChild.textContent = needsAgreement
        ? 'By continuing, you agree to our ' : signedIn ? '' : 'By signing in, you agree to our ';
      this.authButton.disabled = this.state === 'connecting';
    }
    if (this.connectBtn) {
      this.connectBtn.hidden = needsAgreement || !signedIn || this.state === 'connected' || this.state === 'connecting';
      this.connectBtn.textContent = this.state === 'waiting' ? 'Check now' : 'Connect';
    }
  }

  setActiveBroadcast(info) {
    if (!info) {
      this.activeBroadcast = null;
      return;
    }

    const title = info.title ? htmlToText(info.title).trim() : '';
    const videoId = info.videoId || '';
    const liveChatId = info.liveChatId || '';
    const type = info.type || 'custom';

    if (!title && !videoId) {
      this.activeBroadcast = null;
      return;
    }

    this.activeBroadcast = {
      title,
      videoId,
      liveChatId,
      type
    };
  }

  rememberLiveChatId(chatId, options = {}) {
    const { source = 'auto', silent = false, legacy = false } = options || {};
    const normalizedSource = source === 'manual' ? 'manual' : 'auto';
    const value = typeof chatId === 'string' ? chatId.trim() : '';

    this.liveChatId = value;
    this.chatIdSource = normalizedSource;
    this.chatIdIsLegacyManual = normalizedSource === 'manual' && Boolean(legacy);

    if (normalizedSource === 'manual') {
      storage.remove(CHAT_ID_KEY);
      storage.remove(CHAT_ID_SOURCE_KEY);
    } else if (this.liveChatId) {
      storage.set(CHAT_ID_KEY, this.liveChatId);
      storage.set(CHAT_ID_SOURCE_KEY, 'auto');
    } else {
      storage.remove(CHAT_ID_KEY);
      storage.remove(CHAT_ID_SOURCE_KEY);
    }

    if (!silent) {
      this.refreshStatus();
    }
  }

  clearStoredLiveChatId(options = {}) {
    const { silent = false } = options || {};
    this.rememberLiveChatId('', { source: 'auto', silent: true, legacy: false });
    this.nextPageToken = null;
    this.setActiveBroadcast(null);
    if (!silent) {
      this.refreshStatus();
    }
  }

  beginLiveChatRecovery(options = {}) {
    const { reason = null } = options || {};

    if (this.state === 'idle' || this.state === 'disabled') {
      return false;
    }

    const isManualSource = this.chatIdSource === 'manual';
    const canRecoverManual = isManualSource && this.chatIdIsLegacyManual;

    if (isManualSource && !canRecoverManual) {
      return false;
    }

    if (this.recoveringLiveChat) {
      return true;
    }

    this.recoveringLiveChat = true;

    const detail = {};
    if (this.liveChatId) {
      detail.liveChatId = this.liveChatId;
    }
    if (reason && (reason.reason || reason.message)) {
      detail.reason = reason.reason || reason.message;
    }

    this.log('YouTube live chat appears inactive. Attempting to find a current broadcast...', detail);

    this.stopListening();
    this.stopSubscriberWatcher();
    this.nextPageToken = null;
    this.setActiveBroadcast(null);

    const previousChatState = {
      id: this.liveChatId,
      source: this.chatIdSource,
      legacyManual: this.chatIdIsLegacyManual
    };

    if (canRecoverManual) {
      this.skipStoredManualOnce = true;
    } else {
      this.clearStoredLiveChatId({ silent: true });
    }

    if (this.state !== 'connecting') {
      this.setState('connecting');
    }

    Promise.resolve().then(async () => {
      let restoredPrevious = false;
      try {
        if (this.state === 'idle' || this.state === 'disabled') {
          return;
        }
        if (!this.messenger.getSessionId()) {
          return;
        }
        await this.setupLiveChat(previousChatState.id);
      } catch (err) {
        if (canRecoverManual && previousChatState.id) {
          this.rememberLiveChatId(previousChatState.id, {
            source: previousChatState.source,
            legacy: previousChatState.legacyManual,
            silent: true
          });
          restoredPrevious = true;
        }
        super.reportError(err);
      } finally {
        if (canRecoverManual && !restoredPrevious && !this.liveChatId && previousChatState.id) {
          this.rememberLiveChatId(previousChatState.id, {
            source: previousChatState.source,
            legacy: previousChatState.legacyManual,
            silent: true
          });
        }
        this.skipStoredManualOnce = false;
        this.recoveringLiveChat = false;
      }
    });

    return true;
  }

  isLiveChatInactiveError(error) {
    if (!error) {
      return false;
    }

    const reason = typeof error.reason === 'string' ? error.reason.toLowerCase() : '';
    const message = typeof error.message === 'string' ? error.message.toLowerCase() : '';
    const status = Number(error.status) || 0;

    if (reason) {
      if (reason.includes('livechatnotfound') || reason.includes('livechatended') || reason.includes('livechatinactive')) {
        return true;
      }
      if (reason.includes('livechatnotavailable') || reason.includes('livechatunavailable')) {
        return true;
      }
    }

    if (message) {
      if (message.includes('live chat is no longer live') || message.includes('live chat has ended')) {
        return true;
      }
      if (message.includes('live chat is not live') || message.includes('live chat ended')) {
        return true;
      }
    }

    if (status === 404) {
      return true;
    }

    return false;
  }

  async isLiveChatIdActive(chatId, signal) {
    if (!chatId) {
      return false;
    }
    const params = new URLSearchParams({
      part: 'id',
      liveChatId: chatId,
      maxResults: '1'
    });

    const res = await this.fetchYouTube(`https://www.googleapis.com/youtube/v3/liveChat/messages?${params.toString()}`, { signal });
    if (res.ok) {
      return true;
    }

    const errBody = await res.json().catch(() => ({}));
    const apiErr = this.createApiError(errBody, res.status, 'liveChat.messages');
    if (this.isLiveChatInactiveError(apiErr)) {
      return false;
    }
    throw apiErr;
  }

  enable() {
    if (!this.messenger.getSessionId()) {
      throw new Error('Start a session before connecting YouTube.');
    }
    if (!storage.get(AGREEMENT_KEY)) {
      this.setState('idle');
      this.authButton?.focus();
      return;
    }

    if (this.canUseToken()) {
      this.setupLiveChat();
      return;
    }

    this.beginAuth();
  }

  disable() {
    this.cancelDiscovery();
    this.recentMessages = new Set();
    this.waitDelay = 15000;
    this.stopListening();
    this.nextPageToken = null;
    this.setActiveBroadcast(null);
    this.stopSubscriberWatcher();
  }

  beginAuth() {
    const storedClientId = (storage.get(CLIENT_ID_KEY, '') || '').trim();
    const clientId = storedClientId || DEFAULT_CLIENT_ID;
    storage.set(CLIENT_ID_KEY, clientId);

    const redirectUri = buildCanonicalRedirectUri();
    const state = `${this.id}:${randomSessionId()}`;
    storage.set(STATE_KEY, state);
    storage.set(REDIRECT_KEY, redirectUri);
    try {
      sessionStorage.setItem('ssn-lite-youtube-selection', JSON.stringify({ state, id: this.manualId }));
    } catch (_) {}

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: YT_SCOPES.join(' '),
      state
    });

    window.location.assign(`${AUTH_BASE_URL}/auth?${params.toString()}`);
  }

  async handleOAuthCallback(params) {
    if (!storage.get(AGREEMENT_KEY)) throw new Error('Select Sign in on the YouTube card to continue.');
    try {
      const selection = JSON.parse(sessionStorage.getItem('ssn-lite-youtube-selection'));
      if (selection && selection.state === params.get('state') && selection.state === storage.get(STATE_KEY)) {
        sessionStorage.removeItem('ssn-lite-youtube-selection');
        if (selection.id && this.chatIdInput) {
          this.manualId = this.chatIdInput.value = selection.id;
          this.rememberInput.disabled = false;
        }
      }
    } catch (_) {}
    if (params.has('code')) {
      await this.completeAuthorizationCodeFlow(params);
      return;
    }

    const access = params.get('access_token');
    if (!access) {
      throw new Error('OAuth response missing authorization code or access token for YouTube.');
    }

    const expires = parseInt(params.get('expires_in'), 10) || 3600;
    const scope = params.get('scope') || '';
    const state = params.get('state');

    const storedState = storage.get(STATE_KEY, null);
    if (!storedState || storedState !== state) {
      throw new Error('OAuth state mismatch for YouTube.');
    }

    storage.remove(STATE_KEY);

    const tokenData = {
      accessToken: access,
      scope,
      tokenType: params.get('token_type') || 'Bearer',
      expiresAt: Date.now() + (expires - 60) * 1000,
      refreshToken: null
    };

    this.finishSignIn(tokenData);
  }

  async completeAuthorizationCodeFlow(params) {
    const code = params.get('code');
    const state = params.get('state');

    if (!code) {
      throw new Error('Missing authorization code from YouTube.');
    }

    const storedState = storage.get(STATE_KEY, null);
    if (!storedState || storedState !== state) {
      throw new Error('OAuth state mismatch for YouTube.');
    }

    // Consume the callback once. A new sign-in or sign-out cancels this exchange
    // even if it happens in another Lite dock while the server is responding.
    storage.set(STATE_KEY, { exchanging: state });

    const storedRedirect = storage.get(REDIRECT_KEY, null);
    storage.remove(REDIRECT_KEY);

    const redirectUrl = storedRedirect || this.buildRedirectUriWithoutOAuthParams();

    let tokenResponse;
    try {
      tokenResponse = await postHostedYouTubeAuthJson('/token', {
        code,
        redirect_uri: redirectUrl
      });
      if (storage.get(STATE_KEY)?.exchanging !== state) {
        throw new Error('YouTube sign-in changed. Reload this page to reconnect.');
      }
    } catch (err) {
      throw new Error(err?.message || 'Failed to exchange YouTube authorization code.');
    } finally {
      if (storage.get(STATE_KEY)?.exchanging === state) storage.remove(STATE_KEY);
    }

    const expiresIn = parseInt(tokenResponse.expires_in, 10) || 0;
    // An earlier sign-in may belong to a different Google account.
    const refreshToken = tokenResponse.refresh_token || null;
    const scope = tokenResponse.scope || YT_SCOPES.join(' ');

    if (!tokenResponse.access_token) {
      throw new Error('YouTube token response missing access token.');
    }

    const tokenData = {
      accessToken: tokenResponse.access_token,
      refreshToken,
      scope,
      tokenType: tokenResponse.token_type || 'Bearer',
      expiresAt: expiresIn ? Date.now() + Math.max((expiresIn - 60) * 1000, 0) : null
    };

    this.finishSignIn(tokenData);
  }

  finishSignIn(tokenData) {
    // An interactive login can change channels. Keep explicit chat selections,
    // but discover the signed-in channel's broadcast again.
    this.channelInfo = null;
    storage.remove(CHANNEL_KEY);
    if (this.chatIdSource === 'auto') this.clearStoredLiveChatId({ silent: true });
    storage.set(TOKEN_KEY, tokenData);
    this.token = tokenData;
    this.refreshSubscriberCapability(tokenData, { force: true });
    this.refreshStatus();

    if (this.messenger.getSessionId()) {
      this.setState('connecting');
      this.log('Authorization successful. Connecting to live chat...');
      this.setupLiveChat();
    } else {
      this.log('Authorization successful. Start a session and press Connect when ready.');
    }
  }

  buildRedirectUriWithoutOAuthParams() {
    try {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      return url.toString();
    } catch (err) {
      return `${window.location.origin}${window.location.pathname}`;
    }
  }

  isTokenExpired() {
    if (!this.token || !this.token.expiresAt) {
      return true;
    }
    return Date.now() >= this.token.expiresAt;
  }

  isTokenValid() {
    return this.token && !this.isTokenExpired();
  }

  canUseToken() {
    return this.isTokenValid() || Boolean(this.token?.refreshToken && !this.token.requiresSignIn);
  }

  markSignInExpired(token, message) {
    // Keep the saved credentials available for Clear saved sign-in and revocation.
    token.expiresAt = 0;
    token.requiresSignIn = true;
    const saved = storage.get(TOKEN_KEY);
    if (saved && saved.accessToken === token.accessToken && saved.refreshToken === token.refreshToken) {
      storage.set(TOKEN_KEY, token);
    }
    this.refreshStatus();
    return youtubeAuthError(message);
  }

  async refreshAccessToken({ optional = false } = {}) {
    const token = this.token;
    const generation = this.pollGeneration;
    if (!token?.refreshToken || token.requiresSignIn) throw youtubeAuthError();

    const request = this.tokenRefresh || this.renewToken(token);
    this.tokenRefresh = request;
    try {
      await request;
    } catch (error) {
      // Chat and subscriber checks share the request, but only chat can reject
      // an access token that hasn't expired yet.
      if (error.renewalRejected && token === this.token && generation === this.pollGeneration &&
          (!optional || !this.isTokenValid())) {
        throw this.markSignInExpired(token, error.message);
      }
      throw error;
    } finally {
      if (this.tokenRefresh === request) this.tokenRefresh = null;
    }
  }

  async renewToken(token) {
    const generation = this.pollGeneration;
    // Another dock may have refreshed, signed out or switched Google accounts.
    const useSavedToken = () => {
      const saved = storage.get(TOKEN_KEY);
      if (generation === this.pollGeneration && this.token === token &&
          saved?.refreshToken === token.refreshToken && !saved.requiresSignIn) {
        if (saved.accessToken === token.accessToken) return false;
        if (saved.accessToken) {
          Object.assign(token, saved);
          // A sleeping dock may outlive another dock's replacement token.
          if (!(token.expiresAt > Date.now())) return false;
          this.refreshStatus();
          return true;
        }
      }
      throw youtubeAuthError('YouTube sign-in changed. Reload this page to reconnect.');
    };
    if (useSavedToken()) return;

    let data;
    try {
      data = await postHostedYouTubeAuthJson('/refresh', {
        refresh_token: token.refreshToken,
        client_id: storage.get(CLIENT_ID_KEY, '') || DEFAULT_CLIENT_ID
      });
    } catch (error) {
      if (useSavedToken()) return;
      const status = error.status;
      const invalidGrant = error.payload?.error === 'invalid_grant';
      if (invalidGrant || (status && status !== 408 && status !== 429 && status < 500 &&
          !['temporarily_unavailable', 'server_error'].includes(error.payload?.error))) {
        const rejection = youtubeAuthError(invalidGrant ? undefined : 'Could not renew the YouTube sign-in. Please reconnect.');
        rejection.renewalRejected = true;
        throw rejection;
      }
    }
    if (useSavedToken()) return;
    const expiresIn = parseInt(data?.expires_in, 10);
    if (!data?.access_token || !(expiresIn > 0)) {
      const error = new Error('YouTube sign-in temporarily unavailable.');
      error.code = 'YOUTUBE_REFRESH_RETRY';
      throw error;
    }
    token.accessToken = data.access_token;
    token.refreshToken = data.refresh_token || token.refreshToken;
    token.scope = data.scope || token.scope;
    token.tokenType = data.token_type || token.tokenType;
    token.expiresAt = Date.now() + Math.max(expiresIn - 60, 0) * 1000;
    storage.set(TOKEN_KEY, token);
    this.refreshStatus();
  }

  async fetchYouTube(url, { optional = false, ...options } = {}) {
    const token = this.token;
    const generation = this.pollGeneration;
    const current = () => token === this.token && generation === this.pollGeneration && !options.signal?.aborted;
    const send = () => fetch(url, {
      ...options,
      headers: { Accept: 'application/json', ...options.headers, Authorization: `Bearer ${token.accessToken}` }
    });
    // expiresAt already includes a one-minute margin. Share renewal with subscriber checks.
    const expired = !this.isTokenValid();
    if (expired) await this.refreshAccessToken();
    if (!current()) throw youtubeAuthError();
    const sent = token.accessToken;
    let response = await send();
    if (response.status === 401 && current() && !expired && token.refreshToken) {
      if (sent === token.accessToken) await this.refreshAccessToken({ optional });
      if (!current()) throw youtubeAuthError();
      response = await send();
    }
    // A subscriber lookup alone must never invalidate a working chat connection.
    if (response.status === 401 && current() && !optional) throw this.markSignInExpired(token);
    return response;
  }

  signOut() {
    this.disable();
    storage.remove(STATE_KEY);
    storage.remove(REDIRECT_KEY);
    storage.remove(PINNED_ID_KEY);
    this.manualId = '';
    if (this.chatIdInput) this.chatIdInput.value = '';
    if (this.rememberInput) {
      this.rememberInput.checked = false;
      this.rememberInput.disabled = true;
    }
    storage.remove(TOKEN_KEY);
    storage.remove(CHANNEL_KEY);
    this.token = null;
    this.channelInfo = null;
    this.setActiveBroadcast(null);
    this.clearStoredLiveChatId({ silent: true });
    this.stopSubscriberWatcher();
    this.seenSubscriberKeys.clear();
    this.lastSubscriberTimestamp = 0;
    this.subscriberFeatureUnavailable = false;
    this.subscriberErrorNotified = false;
    storage.remove(SUBSCRIBER_CACHE_KEY);
    this.setState('idle');
    this.refreshStatus();
  }

  cancelDiscovery() {
    clearTimeout(this.discoveryTimer);
    this.discoveryTimer = null;
    if (this.discovery) this.discovery.abort();
    this.discovery = null;
  }

  waitForBroadcast(unavailableChatId) {
    this.setState('waiting');
    this.discoveryTimer = setTimeout(() => {
      this.setState('connecting');
      this.setupLiveChat(unavailableChatId);
    }, this.waitDelay);
    this.waitDelay = Math.min(this.waitDelay * 2, 60000);
  }

  async setupLiveChat(unavailableChatId = '') {
    if (!this.messenger.getSessionId()) {
      throw new Error('Start a session before connecting YouTube.');
    }
    this.cancelDiscovery();
    const discovery = this.discovery = new AbortController();
    try {
      const resolvedChat = await this.resolveLiveChatId(discovery.signal);
      if (discovery.signal.aborted) return;
      const chatId = typeof resolvedChat === 'object' && resolvedChat !== null ? resolvedChat.id : resolvedChat;
      const chatSource = typeof resolvedChat === 'object' && resolvedChat !== null && resolvedChat.source
        ? resolvedChat.source
        : this.chatIdSource || 'auto';
      const chatLegacy = typeof resolvedChat === 'object' && resolvedChat !== null && Object.prototype.hasOwnProperty.call(resolvedChat, 'legacy')
        ? Boolean(resolvedChat.legacy)
        : false;
      if (!chatId || chatId === unavailableChatId) {
        this.waitForBroadcast(unavailableChatId);
        return;
      }
      this.waitDelay = 15000;
      this.rememberLiveChatId(chatId, { source: chatSource, legacy: chatLegacy, silent: true });
      this.setState('connected');
      this.log('Connected to YouTube live chat.', { liveChatId: this.liveChatId });
      await this.prepareEmotesForChannel();
      if (discovery.signal.aborted || this.state !== 'connected') return;
      this.stopListening();
      this.startListening();
      this.startSubscriberWatcher();
    } catch (err) {
      if (discovery.signal.aborted) return;
      if (err.code === 'YOUTUBE_REFRESH_RETRY') {
        this.discoveryTimer = setTimeout(() => this.setupLiveChat(unavailableChatId), this.waitDelay);
        this.waitDelay = Math.min(this.waitDelay * 2, 60000);
        return;
      }
      if (err.code === 'VIDEO_HAS_NO_LIVE_CHAT') {
        this.waitForBroadcast(unavailableChatId);
        return;
      }
      this.reportError(err);
    }
  }

  async getLiveChatIdFromVideoId(videoId, signal) {
    // Fetch video details to get the live chat ID
    const videoRes = await this.fetchYouTube(`https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id=${encodeURIComponent(videoId)}`, { signal });
    if (!videoRes.ok) {
      const errBody = await videoRes.json().catch(() => ({}));
      throw this.createApiError(errBody, videoRes.status, 'videos');
    }

    const videoData = await videoRes.json();
    if (videoData.items && videoData.items.length > 0) {
      const videoItem = videoData.items[0] || {};
      const liveChatId = videoItem?.liveStreamingDetails?.activeLiveChatId;
      if (liveChatId) {
        this.log(`Resolved video ID ${videoId} to live chat ID: ${liveChatId}`);
        this.setActiveBroadcast({
          title: videoItem?.snippet?.title,
          videoId,
          liveChatId,
          type: 'video'
        });
        return liveChatId;
      }
      const noLiveChatErr = new Error(`Video ${videoId} does not have an active live chat. Make sure the video is currently live.`);
      noLiveChatErr.code = 'VIDEO_HAS_NO_LIVE_CHAT';
      throw noLiveChatErr;
    }

    const notFoundErr = new Error(`Video ${videoId} not found or inaccessible.`);
    notFoundErr.code = 'VIDEO_NOT_FOUND';
    throw notFoundErr;
  }

  async resolveLiveChatId(signal) {
    const bypassStoredManual = this.skipStoredManualOnce;
    if (this.skipStoredManualOnce) {
      this.skipStoredManualOnce = false;
    }

    let manualId = '';
    let manualSource = null;
    let manualLegacy = false;

    if (this.chatIdInput && this.chatIdInput.value.trim()) {
      manualId = readVideoId(this.chatIdInput.value);
      manualSource = 'manual';
      manualLegacy = false;
    } else if ((this.liveChatId && this.liveChatId.trim()) && (!bypassStoredManual || this.chatIdSource !== 'manual')) {
      manualId = this.liveChatId.trim();
      manualSource = this.chatIdSource === 'manual' ? 'manual' : 'auto';
      manualLegacy = this.chatIdIsLegacyManual;
    }

    if (manualId && manualSource === 'auto') {
      try {
        const active = await this.isLiveChatIdActive(manualId, signal);
        if (!active) {
          this.log('Stored YouTube live chat ID is no longer active. Clearing saved value.', { liveChatId: manualId });
          this.clearStoredLiveChatId({ silent: true });
          manualId = '';
          manualSource = null;
        }
      } catch (err) {
        if (this.isLiveChatInactiveError(err)) {
          this.log('Stored YouTube live chat ID is no longer active. Clearing saved value.', { liveChatId: manualId });
          this.clearStoredLiveChatId({ silent: true });
          manualId = '';
          manualSource = null;
        } else {
          throw err;
        }
      }
    }

    if (manualId) {
      if (manualSource === 'manual') {
        const legacyFlag = manualLegacy;
        if (manualId.length === 11) {
          try {
            const liveChatId = await this.getLiveChatIdFromVideoId(manualId, signal);
            return { id: liveChatId, source: 'manual', legacy: legacyFlag };
          } catch (err) {
            const fallbackReasons = new Set(['notFound', 'videoNotFound', 'invalidParameter', 'badRequest', 'idNotFound']);
            if (err?.code === 'VIDEO_NOT_FOUND' || fallbackReasons.has(err?.reason) || err?.status === 404) {
              this.debugLog('Manual ID fallback to live chat ID', { manualId, error: err?.message });
              this.setActiveBroadcast(null);
              return { id: manualId, source: 'manual', legacy: legacyFlag };
            }
            throw err;
          }
        }
        this.setActiveBroadcast(null);
        return { id: manualId, source: 'manual', legacy: legacyFlag };
      }

      if (manualSource === 'auto') {
        if (manualId.length === 11) {
          try {
            const liveChatId = await this.getLiveChatIdFromVideoId(manualId, signal);
            return { id: liveChatId, source: 'auto' };
          } catch (err) {
            const fallbackReasons = new Set(['notFound', 'videoNotFound', 'invalidParameter', 'badRequest', 'idNotFound']);
            if (err?.code === 'VIDEO_NOT_FOUND' || fallbackReasons.has(err?.reason) || err?.status === 404) {
              this.debugLog('Stored video ID fallback to provided ID', { manualId, error: err?.message });
              this.setActiveBroadcast(null);
              return { id: manualId, source: 'auto' };
            }
            throw err;
          }
        }
        this.setActiveBroadcast(null);
        return { id: manualId, source: 'auto' };
      }
    }

    const broadcastRes = await this.fetchYouTube('https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,contentDetails,status&mine=true', { signal });
    if (!broadcastRes.ok) {
      const errBody = await broadcastRes.json().catch(() => ({}));
      throw this.createApiError(errBody, broadcastRes.status, 'liveBroadcasts');
    }
    const broadcastData = await broadcastRes.json();
    if (signal?.aborted) return null;
    if (broadcastData.items && broadcastData.items.length) {
      const activeItems = broadcastData.items.filter(item =>
        item.status?.lifeCycleStatus === 'live' ||
        item.status?.lifeCycleStatus === 'liveStarting'
      );
      if (activeItems.length) {
        const live = activeItems.find(item => item.snippet?.liveChatId) || activeItems[0];
        this.channelInfo = {
          id: live?.snippet?.channelId,
          title: live?.snippet?.channelTitle,
          thumbnail: live?.snippet?.thumbnails?.default?.url
        };
        storage.set(CHANNEL_KEY, this.channelInfo);
        this.setActiveBroadcast({
          title: live?.snippet?.title,
          videoId: live?.id,
          liveChatId: live?.snippet?.liveChatId,
          type: 'broadcast'
        });
        return { id: live?.snippet?.liveChatId || null, source: 'auto' };
      }
    }

    if (broadcastData.items && broadcastData.items.length) {
      const upcomingItems = broadcastData.items.filter(item =>
        item.status?.lifeCycleStatus === 'ready' ||
        item.status?.lifeCycleStatus === 'testing'
      );
      if (upcomingItems.length) {
        this.channelInfo = {
          id: upcomingItems[0]?.snippet?.channelId,
          title: upcomingItems[0]?.snippet?.channelTitle
        };
        storage.set(CHANNEL_KEY, this.channelInfo);
      }
    }

    this.setActiveBroadcast(null);
    return { id: null, source: 'auto' };
  }

  startListening() {
    this.stopListening();
    this.pollChat();
  }

  stopListening() {
    this.pollGeneration++;
    this.tokenRefresh = null;
    if (this.pollTimer) {
      window.clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async pollChat() {
    const generation = this.pollGeneration;
    if (this.state !== 'connected') {
      return;
    }
    if (!this.canUseToken()) {
      if (this.token?.requiresSignIn) {
        this.reportError(youtubeAuthError());
        return;
      }
      this.setState('idle');
      this.log('YouTube token expired during polling.');
      return;
    }
    if (!this.liveChatId) {
      this.setState('idle');
      this.log('Live chat ID missing; stopping YouTube polling.');
      return;
    }

    try {
      const params = new URLSearchParams({
        part: 'snippet,authorDetails',
        liveChatId: this.liveChatId,
        maxResults: '200'
      });
      if (this.nextPageToken) {
        params.set('pageToken', this.nextPageToken);
      }

      const res = await this.fetchYouTube(`https://www.googleapis.com/youtube/v3/liveChat/messages?${params.toString()}`);

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw this.createApiError(err, res.status, 'liveChat.messages');
      }

      const data = await res.json();
      if (generation !== this.pollGeneration || this.state !== 'connected') {
        return;
      }
      this.nextPageToken = data.nextPageToken || null;
      this.pollInterval = data.pollingIntervalMillis ? Math.max(data.pollingIntervalMillis, 1200) : this.pollInterval;

      if (Array.isArray(data.items) && data.items.length) {
        await Promise.all(
          data.items.map((item) =>
            this.transformAndPublish(item).catch((err) => {
              this.debugLog('Failed to process YouTube chat item', {
                error: err?.message || err,
                itemId: item?.id
              });
              return null;
            })
          )
        );
      }
    } catch (err) {
      if (generation !== this.pollGeneration) {
        return;
      }
      if (err.code === 'YOUTUBE_REFRESH_RETRY') {
        this.pollTimer = window.setTimeout(() => this.pollChat(), Math.max(this.pollInterval, 15000));
        return;
      }
      if (this.isLiveChatInactiveError(err) && this.beginLiveChatRecovery({ reason: err })) {
        return;
      }
      this.reportError(err);
      return;
    }

    if (generation !== this.pollGeneration || this.state !== 'connected') {
      return;
    }
    this.pollTimer = window.setTimeout(() => this.pollChat(), this.pollInterval);
  }

  reportError(error) {
    if (error?.endpoint === 'liveBroadcasts' &&
        (error.reason === 'liveStreamingNotEnabled' || /not enabled for live streaming/i.test(error.message))) {
      error.message = "This account can't broadcast yet. Paste a live YouTube link below and choose Connect.";
      this.toggleSettings(true);
    }
    if (this.isLiveChatInactiveError(error) && this.beginLiveChatRecovery({ reason: error })) {
      return;
    }
    super.reportError(error);
  }

  createApiError(body, status, endpoint) {
    const errorInfo = body?.error || {};
    const firstError = Array.isArray(errorInfo.errors) ? errorInfo.errors[0] : null;
    const reason = firstError?.reason || errorInfo.status || '';
    const rawMessage = typeof errorInfo.message === 'string' ? errorInfo.message : '';
    const scrubbedMessage = rawMessage.replace(/<[^>]*>/g, '').trim();
    const fallback = endpoint ? `YouTube ${endpoint} error (${status})` : `YouTube API error (${status})`;

    let message = scrubbedMessage || fallback;
    const messageLower = scrubbedMessage.toLowerCase();
    if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded' || messageLower.includes('quota')) {
      message = 'YouTube API quota exhausted. Please wait for the daily quota reset or add your own YouTube API credentials in Settings.';
    }

    const error = new Error(message);
    error.detail = body;
    error.status = status;
    error.reason = reason;
    error.endpoint = endpoint;
    return error;
  }

  async transformAndPublish(item, options = {}) {
    if (!item) {
      return;
    }

    const transport =
      options.transport ||
      (this.useStreaming ? 'youtube_streaming_api' : 'youtube_data_api');

    const snippet = item?.snippet || {};
    const author = item?.authorDetails || {};
    const publishedAt = snippet.publishedAt || new Date().toISOString();
    const timestamp = Number.isNaN(Date.parse(publishedAt)) ? Date.now() : Date.parse(publishedAt);

    const rawMessage = snippet.displayMessage || '';
    const sanitizedMessage = safeHtml(rawMessage);
    const giftInfo = this.deriveGiftMetadata(snippet, sanitizedMessage);

    const message = {
      platform: 'youtube',
      type: 'youtube',
      chatname: author.displayName || 'YouTube User',
      chatmessage: sanitizedMessage,
      chatimg: author.profileImageUrl || '',
      timestamp,
      hasDonation:
        snippet.superChatDetails?.amountDisplayString ||
        snippet.superStickerDetails?.amountDisplayString ||
        giftInfo?.donationText ||
        '',
      donationAmount:
        snippet.superChatDetails?.amountDisplayString ||
        snippet.superStickerDetails?.amountDisplayString ||
        giftInfo?.donationText,
      donationCurrency: snippet.superChatDetails?.currency || snippet.superStickerDetails?.currency,
      isModerator: !!author.isChatModerator,
      isOwner: !!author.isChatOwner,
      isMember: !!author.isChatSponsor,
      event: this.resolveEvent(snippet),
      previewText: rawMessage,
      raw: item
    };

    if (item?.id) {
      message.sourceId = item.id;
    }
    if (author?.channelId) {
      message.userid = author.channelId;
    }
    if (snippet.superChatDetails) {
      message.color = snippet.superChatDetails.tier || null;
    }
    if (snippet.superStickerDetails?.superStickerMetadata?.altText) {
      message.subtitle = snippet.superStickerDetails.superStickerMetadata.altText;
    }
    if (giftInfo) {
      message.hasDonation = giftInfo.donationText || message.hasDonation || '';
      message.donationAmount = giftInfo.donationText || message.donationAmount;
      message.subtitle = giftInfo.giftName || giftInfo.altText || message.subtitle;
      message.previewText = rawMessage || giftInfo.previewText;
      if (!message.chatmessage && giftInfo.previewText) {
        message.chatmessage = safeHtml(giftInfo.previewText);
      }
      if (giftInfo.giftUrl) {
        message.contentimg = giftInfo.giftUrl;
      }
    }

    const membershipInfo = this.deriveMembershipMetadata(snippet, sanitizedMessage);
    let note = giftInfo?.note || null;
    if (membershipInfo) {
      if (membershipInfo.membership) {
        message.membership = membershipInfo.membership;
      }
      if (membershipInfo.subtitle) {
        message.subtitle = membershipInfo.subtitle;
      }
      if (membershipInfo.event) {
        message.event = membershipInfo.event;
      }
      // Only publish an explicit count. The display label defaults to one when YouTube omits it.
      if (membershipInfo.membershipGiftCount && Number(snippet.membershipGiftingDetails?.giftMembershipsCount) > 0) {
        message.giftCount = membershipInfo.membershipGiftCount;
      }
      if (membershipInfo.previewText) {
        message.previewText = membershipInfo.previewText;
      }
      if (membershipInfo.chatmessage) {
        message.chatmessage = membershipInfo.chatmessage;
      }
      note = membershipInfo.note || null;
    }

    const badges = this.buildChatBadges(author, { includeMemberBadge: membershipInfo?.includeMemberBadge });
    if (badges.length) {
      message.chatbadges = badges;
    }

    const membershipMeta = membershipInfo
      ? this.buildMembershipMeta(snippet, membershipInfo)
      : null;
    const giftMeta = giftInfo ? this.buildGiftMeta(giftInfo) : null;

    const meta = {};
    if (membershipMeta) {
      meta.membership = membershipMeta;
    }
    if (giftMeta) {
      meta.youtubeGift = giftMeta;
    }
    if (transport) {
      meta.transport = transport;
    }
    if (Object.keys(meta).length) {
      message.meta = meta;
    }

    if (this.debug) {
      const debugSnapshot = { ...message };
      if (debugSnapshot.raw) {
        debugSnapshot.raw = '[omitted in debug log]';
      }
      this.debugLog('Prepared YouTube chat payload', debugSnapshot);
    }

    await this.publishWithEmotes(message, { silent: true, note });
  }

  deriveGiftMetadata(snippet, sanitizedMessage = '') {
    if (!snippet) {
      return null;
    }
    const type = typeof snippet.type === 'string' ? snippet.type.trim().toLowerCase() : '';
    const eventDetails = snippet.giftEventDetails || snippet.gift_event_details || null;
    const eventMetadata =
      eventDetails && typeof eventDetails === 'object'
        ? eventDetails.giftMetadata || eventDetails.gift_metadata || eventDetails
        : null;
    const directDetails = snippet.giftDetails || snippet.gift_details || null;
    const metadata =
      (eventMetadata && typeof eventMetadata === 'object' ? eventMetadata : null) ||
      (directDetails && typeof directDetails === 'object' ? directDetails : null);

    if (!metadata && type !== 'giftevent') {
      return null;
    }

    const source = metadata || {};
    const toPlainText = (value) => htmlToText(value || '').trim();
    const parseInteger = (value) => {
      if (value === undefined || value === null || value === '') {
        return null;
      }
      if (typeof value === 'number') {
        return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : null;
      }
      const parsed = parseInt(String(value).replace(/,/g, '').trim(), 10);
      return Number.isFinite(parsed) ? Math.max(0, parsed) : null;
    };

    const jewelsAmount = parseInteger(source.jewelsAmount ?? source.jewels_amount);
    const donationText = Number.isFinite(jewelsAmount) && jewelsAmount > 0 ? `${jewelsAmount} Jewels` : '1 YouTube Gift';
    const giftName = toPlainText(source.giftName || source.gift_name || '');
    const altText = toPlainText(source.altText || source.alt_text || '');
    const giftLabel = giftName || altText || 'Gift';
    const fromSnippet = toPlainText(snippet.displayMessage || '');
    const fromSanitized = toPlainText(sanitizedMessage);
    const fallback = donationText ? `sent a gift: ${giftLabel} (${donationText})` : `sent a gift: ${giftLabel}`;
    const duration = source.giftDuration || source.gift_duration || null;
    const giftDuration = duration && typeof duration === 'object'
      ? {
          seconds: parseInteger(duration.seconds),
          nanos: parseInteger(duration.nanos)
        }
      : null;

    return {
      giftName,
      altText,
      jewelsAmount,
      donationText,
      giftUrl: source.giftUrl || source.gift_url || '',
      language: source.language || '',
      giftDuration,
      hasVisualEffect: Boolean(source.hasVisualEffect || source.has_visual_effect),
      comboCount: parseInteger(source.comboCount ?? source.combo_count),
      previewText: fromSnippet || fromSanitized || fallback,
      note: donationText ? `${giftLabel} (${donationText})` : giftLabel
    };
  }

  buildGiftMeta(giftInfo = {}) {
    const meta = {};
    if (giftInfo.giftName) {
      meta.giftName = giftInfo.giftName;
    }
    if (giftInfo.altText) {
      meta.altText = giftInfo.altText;
    }
    if (Number.isFinite(giftInfo.jewelsAmount)) {
      meta.jewelsAmount = giftInfo.jewelsAmount;
    }
    if (giftInfo.giftUrl) {
      meta.giftUrl = giftInfo.giftUrl;
    }
    if (giftInfo.language) {
      meta.language = giftInfo.language;
    }
    if (giftInfo.giftDuration && (Number.isFinite(giftInfo.giftDuration.seconds) || Number.isFinite(giftInfo.giftDuration.nanos))) {
      meta.giftDuration = {};
      if (Number.isFinite(giftInfo.giftDuration.seconds)) {
        meta.giftDuration.seconds = giftInfo.giftDuration.seconds;
      }
      if (Number.isFinite(giftInfo.giftDuration.nanos)) {
        meta.giftDuration.nanos = giftInfo.giftDuration.nanos;
      }
    }
    if (typeof giftInfo.hasVisualEffect === 'boolean') {
      meta.hasVisualEffect = giftInfo.hasVisualEffect;
    }
    if (Number.isFinite(giftInfo.comboCount)) {
      meta.comboCount = giftInfo.comboCount;
    }
    return meta;
  }

  resolveEvent(snippet) {
    if (!snippet) {
      return null;
    }
    const type = typeof snippet.type === 'string' ? snippet.type.trim().toLowerCase() : '';
    const hasJewelGiftDetails = Boolean(
      snippet?.giftEventDetails ||
      snippet?.giftDetails ||
      snippet?.gift_event_details ||
      snippet?.gift_details
    );
    if (type === 'giftevent' || hasJewelGiftDetails) {
      return 'jeweldonation';
    }
    if (!type || type === 'textmessageevent') {
      return null;
    }
    if (type === 'superchatevent' || type === 'superstickerevent' || type === 'fanfundingevent') {
      return null;
    }
    if (type === 'newsponsorevent') {
      return 'sponsorship';
    }
    if (type === 'membermilestonechatevent') {
      return 'membermilestone';
    }
    if (type === 'membershipgiftingevent' || snippet?.membershipGiftingDetails) {
      return 'giftpurchase';
    }
    if (type === 'giftmembershipreceivedevent' || snippet?.giftMembershipReceivedDetails) {
      return 'giftredemption';
    }
    return type;
  }

  buildChatBadges(author, options = {}) {
    const includeMemberBadge = Boolean(options?.includeMemberBadge);
    const badges = [];

    if (author?.isChatOwner) {
      badges.push({ type: 'text', text: '👑' });
    }
    if (author?.isChatModerator) {
      badges.push({ type: 'text', text: '🛡️' });
    }
    if ((author && author.isChatSponsor) || includeMemberBadge) {
      badges.push({ type: 'text', text: '⭐' });
    }

    return badges;
  }

  deriveMembershipMetadata(snippet, sanitizedMessage) {
    if (!snippet) {
      return null;
    }

    const type = typeof snippet.type === 'string' ? snippet.type.trim().toLowerCase() : '';
    const toPlainText = (value) => htmlToText(value || '').trim();
    const fallbackPreview = () => {
      const fromSnippet = toPlainText(snippet.displayMessage || '');
      if (fromSnippet) {
        return fromSnippet;
      }
      if (sanitizedMessage) {
        const fromSanitized = toPlainText(sanitizedMessage);
        if (fromSanitized) {
          return fromSanitized;
        }
      }
      return '';
    };

    let result = null;

    if (type === 'newsponsorevent') {
      const details = snippet.newSponsorDetails || {};
      const level = toPlainText(details.memberLevelName);
      const isUpgrade = Boolean(details.isUpgrade);
      const membershipLabel = isUpgrade ? 'Membership Upgrade' : 'New Member';
      const subtitle = level || (isUpgrade ? 'Upgraded channel membership' : 'Joined channel membership');

      result = {
        membership: membershipLabel,
        subtitle,
        event: isUpgrade ? 'resub' : 'sponsorship',
        note: level ? `${membershipLabel}: ${level}` : membershipLabel,
        includeMemberBadge: true
      };

      if (level) {
        result.membershipLevel = level;
      }
    } else if (type === 'membermilestonechatevent') {
      const details = snippet.memberMilestoneChatDetails || {};
      const level = toPlainText(details.memberLevelName);
      const monthsRaw = Number(details.memberMonth);
      const hasMonths = Number.isFinite(monthsRaw) && monthsRaw > 0;
      const monthLabel = hasMonths ? `${monthsRaw} month${monthsRaw === 1 ? '' : 's'}` : '';
      const subtitleParts = [];
      if (monthLabel) {
        subtitleParts.push(monthLabel);
      }
      if (level) {
        subtitleParts.push(level);
      }

      result = {
        membership: 'Membership Milestone',
        subtitle: subtitleParts.join(' · ') || null,
        event: 'membermilestone',
        note: subtitleParts.join(' · ') || 'Membership Milestone',
        includeMemberBadge: true
      };

      if (hasMonths) {
        result.membershipMonths = monthsRaw;
      }
      if (level) {
        result.membershipLevel = level;
      }
    } else if (type === 'membershipgiftingevent' || snippet.membershipGiftingDetails) {
      const details = snippet.membershipGiftingDetails || {};
      const level = toPlainText(details.giftMembershipsLevelName);
      const countRaw = Number(details.giftMembershipsCount);
      const count = Number.isFinite(countRaw) && countRaw > 0 ? countRaw : 1;
      const membershipLabel = count === 1 ? 'Gifted a Membership' : `Gifted ${count} Memberships`;

      result = {
        membership: membershipLabel,
        subtitle: level || null,
        event: 'giftpurchase',
        note: level ? `${membershipLabel} (${level})` : membershipLabel,
        includeMemberBadge: true,
        membershipGiftCount: count
      };

      if (level) {
        result.membershipLevel = level;
      }
    } else if (type === 'giftmembershipreceivedevent' || snippet.giftMembershipReceivedDetails) {
      const details = snippet.giftMembershipReceivedDetails || {};
      const level = toPlainText(details.memberLevelName);
      const gifter = toPlainText(details.gifterDisplayName);
      const subtitleParts = [];
      if (level) {
        subtitleParts.push(level);
      }
      if (gifter) {
        subtitleParts.push(`From ${gifter}`);
      }

      result = {
        membership: 'Gift Membership',
        subtitle: subtitleParts.join(' · ') || null,
        event: 'giftredemption',
        note: subtitleParts.join(' · ') || 'Gift Membership',
        includeMemberBadge: true
      };

      if (level) {
        result.membershipLevel = level;
      }
      if (gifter) {
        result.membershipGifter = gifter;
      }
    }

    if (!result && snippet.membershipDetails) {
      const details = snippet.membershipDetails;
      const level = toPlainText(details.memberLevelName);

      result = {
        membership: 'Membership',
        subtitle: level || null,
        event: 'sponsorship',
        note: level ? `Membership: ${level}` : 'Membership',
        includeMemberBadge: true
      };

      if (level) {
        result.membershipLevel = level;
      }
    }

    if (!result) {
      return null;
    }

    if (!result.previewText) {
      const preview = fallbackPreview();
      result.previewText = preview || result.membership || '';
    }

    return result;
  }

  buildMembershipMeta(snippet, membershipInfo = {}) {
    const meta = {};
    const info = membershipInfo || {};
    const toPlainText = (value) => htmlToText(value || '').trim();

    if (info.membershipLevel) {
      meta.levelName = info.membershipLevel;
    }
    if (Number.isFinite(info.membershipMonths)) {
      meta.totalMonths = info.membershipMonths;
    }
    if (Number.isFinite(info.membershipGiftCount)) {
      meta.giftCount = info.membershipGiftCount;
    }
    if (info.membershipGifter) {
      meta.giftedBy = info.membershipGifter;
    }
    if (info.event) {
      meta.eventType = info.event;
    }
    if (info.previewText) {
      meta.previewText = info.previewText;
    }
    if (info.chatmessage) {
      const highlightText = toPlainText(info.chatmessage);
      if (highlightText) {
        meta.highlightText = highlightText;
      }
    }

    const snippetType = typeof snippet?.type === 'string' ? snippet.type.trim() : '';
    if (snippetType) {
      meta.snippetType = snippetType;
    }

    const membershipDetails = snippet?.membershipDetails;
    if (membershipDetails) {
      if (membershipDetails.highestAccessibleLevel) {
        meta.highestLevelId = membershipDetails.highestAccessibleLevel;
      }
      if (membershipDetails.highestAccessibleLevelDisplayName) {
        meta.highestLevelName = membershipDetails.highestAccessibleLevelDisplayName;
      }
      if (Array.isArray(membershipDetails.accessibleLevels) && membershipDetails.accessibleLevels.length) {
        meta.accessibleLevels = membershipDetails.accessibleLevels.slice();
      }

      const duration = membershipDetails.membershipsDuration || null;
      if (duration && (duration.memberSince || duration.memberTotalDurationMonths !== undefined)) {
        const normalizedDuration = {};
        if (duration.memberSince) {
          normalizedDuration.memberSince = duration.memberSince;
        }
        const totalMonths = Number(duration.memberTotalDurationMonths);
        if (Number.isFinite(totalMonths)) {
          normalizedDuration.totalMonths = totalMonths;
        }
        if (Object.keys(normalizedDuration).length) {
          meta.duration = normalizedDuration;
        }
      }

      const durationAtLevel = membershipDetails.membershipsDurationAtLevel;
      if (Array.isArray(durationAtLevel) && durationAtLevel.length) {
        const normalizedLevels = durationAtLevel
          .map((entry) => {
            if (!entry) {
              return null;
            }
            const normalizedEntry = {};
            if (entry.level) {
              normalizedEntry.levelId = entry.level;
            }
            if (entry.memberSince) {
              normalizedEntry.memberSince = entry.memberSince;
            }
            const totalMonths = Number(entry.memberTotalDurationMonths);
            if (Number.isFinite(totalMonths)) {
              normalizedEntry.totalMonths = totalMonths;
            }
            return Object.keys(normalizedEntry).length ? normalizedEntry : null;
          })
          .filter(Boolean);
        if (normalizedLevels.length) {
          meta.durationByLevel = normalizedLevels;
        }
      }
    }

    const milestoneDetails = snippet?.memberMilestoneChatDetails;
    if (milestoneDetails) {
      const milestoneMeta = {};
      const levelName = toPlainText(milestoneDetails.memberLevelName || '');
      if (levelName) {
        milestoneMeta.levelName = levelName;
      }
      const milestoneMonths = Number(milestoneDetails.memberMonth);
      if (Number.isFinite(milestoneMonths)) {
        milestoneMeta.months = milestoneMonths;
      }
      const userComment = toPlainText(milestoneDetails.userComment || '');
      if (userComment) {
        milestoneMeta.userComment = userComment;
      }
      if (Object.keys(milestoneMeta).length) {
        meta.milestone = milestoneMeta;
      }
    }

    const newSponsorDetails = snippet?.newSponsorDetails;
    if (newSponsorDetails) {
      const sponsorMeta = {};
      const levelName = toPlainText(newSponsorDetails.memberLevelName || '');
      if (levelName) {
        sponsorMeta.levelName = levelName;
      }
      if (Object.prototype.hasOwnProperty.call(newSponsorDetails, 'isUpgrade')) {
        sponsorMeta.isUpgrade = Boolean(newSponsorDetails.isUpgrade);
      }
      if (Object.keys(sponsorMeta).length) {
        meta.newSponsor = sponsorMeta;
      }
    }

    const giftingDetails = snippet?.membershipGiftingDetails;
    if (giftingDetails) {
      const giftingMeta = {};
      const levelName = toPlainText(giftingDetails.giftMembershipsLevelName || '');
      if (levelName) {
        giftingMeta.levelName = levelName;
      }
      const giftCount = Number(giftingDetails.giftMembershipsCount);
      if (Number.isFinite(giftCount)) {
        giftingMeta.count = giftCount;
      }
      if (Object.keys(giftingMeta).length) {
        meta.gifting = giftingMeta;
      }
    }

    const receivedDetails = snippet?.giftMembershipReceivedDetails;
    if (receivedDetails) {
      const receivedMeta = {};
      const levelName = toPlainText(receivedDetails.memberLevelName || '');
      if (levelName) {
        receivedMeta.levelName = levelName;
      }
      const gifter = toPlainText(receivedDetails.gifterDisplayName || '');
      if (gifter) {
        receivedMeta.gifter = gifter;
      }
      if (Object.keys(receivedMeta).length) {
        meta.receivedGift = receivedMeta;
      }
    }

    return Object.keys(meta).length ? meta : null;
  }

  hasMembershipScope(token = this.token) {
    const scopeValue = token?.scope;
    if (!scopeValue) {
      return false;
    }
    if (Array.isArray(scopeValue)) {
      return scopeValue.includes('https://www.googleapis.com/auth/youtube.channel-memberships.creator');
    }
    if (typeof scopeValue === 'string') {
      return scopeValue.split(/\s+/).includes('https://www.googleapis.com/auth/youtube.channel-memberships.creator');
    }
    return false;
  }

  refreshSubscriberCapability(token = this.token, options = {}) {
    const { force = false } = options;
    if (force || this.hasMembershipScope(token)) {
      this.subscriberFeatureUnavailable = false;
      this.subscriberErrorNotified = false;
    }
  }

  startSubscriberWatcher() {
    if (this.subscriberFeatureUnavailable) {
      this.refreshSubscriberCapability();
      if (this.subscriberFeatureUnavailable) {
        return;
      }
    }
    if (this.state !== 'connected') {
      return;
    }
    this.stopSubscriberWatcher();
    this.scheduleSubscriberPoll(0);
  }

  isSubscriberPollCurrent(generation, chatGeneration, token) {
    return generation === this.subscriberPollGeneration &&
      chatGeneration === this.pollGeneration && token === this.token &&
      this.state === 'connected' && !this.subscriberFeatureUnavailable;
  }

  scheduleSubscriberPoll(delay = SUBSCRIBER_POLL_INTERVAL) {
    const generation = this.subscriberPollGeneration;
    const chatGeneration = this.pollGeneration;
    const token = this.token;
    const current = () => this.isSubscriberPollCurrent(generation, chatGeneration, token);
    if (!current()) {
      return;
    }
    if (this.subscriberPollTimer) {
      window.clearTimeout(this.subscriberPollTimer);
    }
    this.subscriberPollTimer = window.setTimeout(async () => {
      if (!current()) return;
      this.subscriberPollTimer = null;
      try {
        await this.pollRecentSubscribers();
      } catch (err) {
        if (current()) this.debugLog('YouTube subscriber poll failed', { error: err?.message || err });
      }
      if (current()) {
        this.scheduleSubscriberPoll(SUBSCRIBER_POLL_INTERVAL);
      }
    }, Math.max(0, delay));
  }

  stopSubscriberWatcher() {
    this.subscriberPollGeneration++;
    if (this.subscriberPollTimer) {
      window.clearTimeout(this.subscriberPollTimer);
      this.subscriberPollTimer = null;
    }
  }

  async pollRecentSubscribers() {
    if (this.state !== 'connected') {
      return;
    }
    if (!this.canUseToken()) {
      return;
    }

    const token = this.token;
    const generation = this.subscriberPollGeneration;
    const chatGeneration = this.pollGeneration;
    const current = () => this.isSubscriberPollCurrent(generation, chatGeneration, token);
    if (!current()) return;
    const params = new URLSearchParams({
      part: 'snippet,subscriberSnippet',
      myRecentSubscribers: 'true',
      maxResults: '50'
    });

    const res = await this.fetchYouTube(`https://www.googleapis.com/youtube/v3/subscriptions?${params.toString()}`, { optional: true });
    if (!current()) return;

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      if (!current()) return;
      const apiErr = this.createApiError(errBody, res.status, 'subscriptions');
      if (apiErr.status === 403 || apiErr.reason === 'subscriptionForbidden' || apiErr.reason === 'insufficientPermissions') {
        if (!this.subscriberErrorNotified) {
          this.subscriberErrorNotified = true;
          this.log('Unable to access YouTube subscriber list; subscriber events disabled for this session.', { reason: apiErr.reason || apiErr.status }, { kind: 'warn' });
        }
        this.subscriberFeatureUnavailable = true;
        this.stopSubscriberWatcher();
        return;
      }
      throw apiErr;
    }

    const data = await res.json();
    if (!current()) return;
    if (!Array.isArray(data.items) || data.items.length === 0) {
      return;
    }

    const previousKeys = Array.from(this.seenSubscriberKeys);
    const batchKeys = [];
    const newEntries = [];
    let maxTimestamp = this.lastSubscriberTimestamp || 0;

    data.items.forEach((item) => {
      const snippet = item?.snippet || {};
      const subscriberSnippet = item?.subscriberSnippet || {};
      const publishedRaw = snippet?.publishedAt || subscriberSnippet?.publishedAt || '';
      const parsed = publishedRaw ? Date.parse(publishedRaw) : NaN;
      const publishedAt = Number.isFinite(parsed) ? parsed : Date.now();
      if (Number.isFinite(parsed) && parsed > maxTimestamp) {
        maxTimestamp = parsed;
      }
      const subscriberId = subscriberSnippet?.channelId || item?.id || '';
      const key = `${subscriberId}:${publishedAt}`;
      batchKeys.push(key);
      if (!this.seenSubscriberKeys.has(key)) {
        newEntries.push({ item, snippet, subscriberSnippet, publishedAt, key });
      }
    });

    let cacheChanged = false;
    if (batchKeys.length) {
      const merged = [];
      const pushUnique = (value) => {
        if (!merged.includes(value)) {
          merged.push(value);
        }
      };
      batchKeys.forEach(pushUnique);
      previousKeys.forEach(pushUnique);
      const limited = merged.slice(0, SUBSCRIBER_CACHE_LIMIT);
      if (limited.length !== previousKeys.length || limited.some((value, index) => value !== previousKeys[index])) {
        cacheChanged = true;
        this.seenSubscriberKeys = new Set(limited);
      }
    }

    const timestampChanged = maxTimestamp > (this.lastSubscriberTimestamp || 0);
    if ((cacheChanged || timestampChanged) && maxTimestamp) {
      this.lastSubscriberTimestamp = maxTimestamp;
      this.persistSubscriberCache();
    }

    if (!newEntries.length) {
      return;
    }

    for (let index = newEntries.length - 1; index >= 0; index -= 1) {
      const message = this.buildSubscriberEventMessage(newEntries[index]);
      if (message) {
        this.publish(message, { note: 'New YouTube subscriber relayed' });
      }
    }
  }

  persistSubscriberCache() {
    const keys = Array.from(this.seenSubscriberKeys).slice(0, SUBSCRIBER_CACHE_LIMIT);
    storage.set(SUBSCRIBER_CACHE_KEY, {
      keys,
      timestamp: this.lastSubscriberTimestamp || Date.now()
    });
  }

  buildSubscriberEventMessage(entry) {
    if (!entry) {
      return null;
    }
    const { item, snippet, subscriberSnippet, publishedAt } = entry;
    const displayName = (subscriberSnippet?.title || snippet?.title || '').trim() || 'YouTube user';
    const avatar =
      subscriberSnippet?.thumbnails?.high?.url ||
      subscriberSnippet?.thumbnails?.default?.url ||
      subscriberSnippet?.thumbnails?.medium?.url ||
      '';
    const timestamp = Number.isFinite(publishedAt) ? publishedAt : Date.now();
    const payload = {
      platform: 'youtube',
      type: 'youtube',
      chatname: displayName,
      chatmessage: 'followed',
      event: 'followed',
      chatimg: avatar,
      timestamp,
      previewText: `${displayName} followed`,
      raw: { subscriber: item }
    };
    if (item?.id) {
      payload.sourceId = item.id;
    }
    if (subscriberSnippet?.channelId) {
      payload.userid = subscriberSnippet.channelId;
    }
    return payload;

  }

  async publishWithEmotes(message, options = {}) {
    if (!message) {
      return;
    }
    const { silent = true, note = null } = options;
    // Both APIs return recent history on startup. Gifts can reuse an ID
    // at a different time, so keep those occurrences distinct.
    const recent = this.recentMessages;
    const key = message.sourceId && this.liveChatId && JSON.stringify([
      this.messenger.getSessionId?.(), this.liveChatId, message.sourceId,
      message.raw?.snippet?.publishedAt ? message.timestamp : null
    ]);
    if (key && recent.has(key)) return;

    if (typeof message.previewText !== 'string' || !message.previewText.length) {
      // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
      message.previewText = message.textonly ? String(message.chatmessage || '') : htmlToText(message.chatmessage || '');
    }

    // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
    if (this.emotes && message.chatmessage && !message.textonly) {
      try {
        message.chatmessage = await this.emotes.render(message.chatmessage, this.buildEmoteContext());
      } catch (err) {
        this.debugLog('Failed to render YouTube emotes', { error: err?.message || err });
      }
    }

    const publishOptions = { silent, preview: this.formatChatPreview(message) };
    if (note) {
      publishOptions.note = note;
    }
    // Emote loading may have overlapped a change of capture mode.
    if (key) {
      if (recent.has(key)) return;
      recent.add(key);
      if (recent.size > CHAT_HISTORY_LIMIT) recent.delete(recent.values().next().value);
    }
    this.publish(message, publishOptions);
  }

  buildEmoteContext() {

    const context = { platform: 'youtube' };
    if (this.channelInfo?.title) {
      context.channelName = this.channelInfo.title.toLowerCase();
    }
    if (this.channelInfo?.id) {
      context.channelId = this.channelInfo.id;
      context.userId = this.channelInfo.id;
    }
    return context;
  }

  async prepareEmotesForChannel() {
    if (!this.emotes) {
      return;
    }
    const context = this.buildEmoteContext();
    if (!context.channelId && !context.channelName) {
      return;
    }
    await this.emotes.prepareChannel(context).catch(() => {});
  }

  resolveEvent(snippet) {
    if (!snippet) {
      return null;
    }

    const rawType = typeof snippet.type === 'string' ? snippet.type.trim() : '';
    const normalized = rawType.toLowerCase();
    const hasJewelGiftDetails = Boolean(
      snippet.giftEventDetails ||
      snippet.giftDetails ||
      snippet.gift_event_details ||
      snippet.gift_details
    );

    if (normalized === 'giftevent' || hasJewelGiftDetails) {
      return 'jeweldonation';
    }

    if (!normalized || normalized === 'textmessageevent') {
      return null;
    }

    if (normalized === 'superchatevent' || normalized === 'superstickerevent' || normalized === 'fanfundingevent') {
      return null;
    }

    if (normalized === 'newsponsorevent') {
      return 'sponsorship';
    }

    if (normalized === 'membermilestonechatevent') {
      return 'membermilestone';
    }

    if (normalized === 'membershipgiftingevent' || snippet.membershipGiftingDetails) {
      return 'giftpurchase';
    }

    if (normalized === 'giftmembershipreceivedevent' || snippet.giftMembershipReceivedDetails) {
      return 'giftredemption';
    }

    return normalized;
  }

  formatChatPreview(chat) {
    if (!chat) {
      return 'New YouTube message';
    }

    const name = chat.chatname || 'YouTube user';
    const trimmed = getChatPreviewText(chat)
      .replace(/\s+/g, ' ')
      .trim();

    if (chat.event === 'superchat') {
      return trimmed ? `${name} sent a Super Chat: ${trimmed}` : `${name} sent a Super Chat`;
    }

    if (chat.event === 'supersticker') {
      return `${name} sent a Super Sticker`; // stickers rarely include text
    }

    if (chat.event && chat.event !== 'chat' && !trimmed) {
      return `${name} ${chat.event}`;
    }

    return trimmed ? `${name}: ${trimmed}` : name;
  }

  shouldAutoConnect() {
    if (!super.shouldAutoConnect() || !storage.get(AGREEMENT_KEY) || !this.canUseToken()) return false;
    // Let the OAuth callback select the account before starting any saved login.
    return !/[?&#]state=youtube(%3A|:)/i.test(window.location.href);
  }
}
