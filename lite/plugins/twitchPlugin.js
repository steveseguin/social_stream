import { BasePlugin } from './basePlugin.js';
import { storage } from '../utils/storage.js';
import { randomSessionId, safeHtml, htmlToText, getChatPreviewText, checkLiteViewer, liteCaptureCopy } from '../utils/helpers.js';
import { loadScriptSequential } from '../../shared/utils/scriptLoader.js';
import { renderTwitchNativeEmotes } from '../../shared/utils/twitchEmotes.js';
import {
  createTwitchChatClient,
  createTmiClientFactory,
  TWITCH_CHAT_EVENTS,
  TWITCH_CHAT_STATUS
} from '../../providers/twitch/chatClient.js';

const TOKEN_KEY = 'twitch.token';
const CLIENT_ID_KEY = 'twitch.clientId';
const CHANNEL_KEY = 'twitch.channel';
const STATE_KEY = 'twitch.authState';

const DEFAULT_CLIENT_ID = 'sjjsgy1sgzxmy346tdkghbyz4gtx0k';
const TWITCH_SCOPES = [
  'chat:read',
  'chat:edit',
  'bits:read',
  'channel:read:subscriptions',
  'channel:read:redemptions'
];

const TMI_SOURCES = [
  '../../shared/vendor/tmi.js'
];

let tmiLoaderPromise = null;

// The bundled Twitch app accepts /lite/ but rejects /beta/lite/.
// Production Lite and the beta dock share storage. Standalone profiles do not.
function useProductionReturn(clientId) {
  return clientId === DEFAULT_CLIENT_ID && location.origin === 'https://socialstream.ninja' &&
    /^\/beta\/lite\/(index\.html)?$/.test(location.pathname) &&
    !document.body.classList.contains('standalone-overlay');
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

export class TwitchPlugin extends BasePlugin {
  constructor(options) {
    super({
      ...options,
      id: 'twitch',
      name: 'Twitch',
      description: 'Sign in for your channel, or choose another in Options.'
    });

    this.clientIdInput = null;
    this.channelInput = null;
    this.statusLabel = null;
    this.channelLabel = null;
    this.signOutBtn = null;
    this.authButton = null;

    this.token = storage.get(TOKEN_KEY, null);
    this.identity = null;
    this.client = null;
    this.connectionAttempt = 0;
    this.channelUserId = null;
    this.chatClient = null;
    this.chatClientOffHandlers = [];
  }

  renderPrimary(container, actions) {
    const statusLabel = document.createElement('div');
    statusLabel.className = 'source-card__subtext';
    statusLabel.textContent = '';
    statusLabel.hidden = true;

    const channelStatus = document.createElement('div');
    channelStatus.className = 'source-card__subtext';
    channelStatus.textContent = '';
    channelStatus.hidden = true;

    const authButton = document.createElement('button');
    authButton.type = 'button';
    authButton.className = 'btn';
    authButton.textContent = 'Sign in';
    authButton.setAttribute('aria-label', 'Sign in to Twitch');
    authButton.addEventListener('click', () => this.handleConnect());

    const signOut = document.createElement('button');
    signOut.type = 'button';
    signOut.className = 'btn btn--ghost source-sign-out';
    signOut.hidden = true;
    signOut.addEventListener('click', () => {
      if (!window.showOAuthSignOut) return this.signOut();
      window.showOAuthSignOut('Twitch', () => this.signOut(), () => {
        const saved = storage.get(TOKEN_KEY);
        if (!saved || saved.accessToken !== this.token?.accessToken) return null;
        return { accessToken: saved.accessToken, clientId: saved.clientId || storage.get(CLIENT_ID_KEY) || DEFAULT_CLIENT_ID };
      }, !this.isTokenValid());
    });

    actions.appendChild(authButton);

    const statusWrap = document.createElement('div');
    statusWrap.className = 'plugin-status';
    statusWrap.append(statusLabel, channelStatus, signOut);
    container.appendChild(statusWrap);
    this.clientIdInput = null;
    this.channelInput = null;
    this.statusLabel = statusLabel;
    this.channelLabel = channelStatus;
    this.signOutBtn = signOut;
    this.authButton = authButton;

    this.refreshStatus();
    return container;
  }

  renderSettings(container) {
    const channelRow = document.createElement('label');
    channelRow.className = 'field';

    const channelLabel = document.createElement('span');
    channelLabel.className = 'field__label';
    channelLabel.textContent = 'Channel (optional)';

    const channelInput = document.createElement('input');
    channelInput.type = 'text';
    channelInput.placeholder = 'Your own channel';
    channelInput.value = storage.get(CHANNEL_KEY, '');
    channelInput.addEventListener('change', () => {
      storage.set(CHANNEL_KEY, channelInput.value.trim());
      this.refreshStatus();
    });

    channelRow.append(channelLabel, channelInput);
    container.append(channelRow);

    this.channelInput = channelInput;

    return container;
  }

  refreshStatus() {
    const signedIn = this.updateSignOutButton(storage.get(TOKEN_KEY));
    if (this.statusLabel) {
      if (signedIn) {
        const name = this.identity?.display_name || this.identity?.login;
        this.statusLabel.innerHTML = name ? `Authorized as <strong>${safeHtml(name)}</strong>` : 'Authorized.';
        this.statusLabel.hidden = false;
      } else {
        this.statusLabel.textContent = '';
        this.statusLabel.hidden = true;
      }
    }

    if (this.channelLabel) {
      const channel = this.channelInput?.value.trim();
      if (channel) {
        this.channelLabel.textContent = `Configured channel: ${channel}`;
        this.channelLabel.hidden = false;
      } else {
        this.channelLabel.textContent = '';
        this.channelLabel.hidden = true;
      }
    }

    if (this.authButton) {
      this.authButton.hidden = signedIn;
      this.authButton.disabled = this.state === 'connecting';
    }
    if (this.connectBtn) {
      this.connectBtn.hidden = !signedIn || this.state === 'connected';
    }
  }

  enable() {
    if (!this.messenger.getSessionId()) {
      throw new Error('Start a session before connecting Twitch.');
    }

    if (this.isTokenValid()) {
      this.connectToChat();
      return;
    }

    this.beginAuth();
  }

  disable() {
    this.connectionAttempt = (this.connectionAttempt || 0) + 1;
    if (this.chatClientOffHandlers?.length) {
      this.chatClientOffHandlers.forEach((off) => {
        try {
          off();
        } catch (err) {
          console.warn('Failed to remove Twitch chat listener', err);
        }
      });
    }
    this.chatClientOffHandlers = [];
    if (this.chatClient) {
      try {
        this.chatClient.destroy();
      } catch (err) {
        console.warn('Twitch chat client destroy failed', err);
      }
    }
    this.chatClient = null;
    this.client = null;
  }

  beginAuth() {
    const storedClientId = (storage.get(CLIENT_ID_KEY, '') || '').trim();
    const clientId = storedClientId || DEFAULT_CLIENT_ID;
    storage.set(CLIENT_ID_KEY, clientId);

    const redirectUri = useProductionReturn(clientId) ? location.origin + '/lite/' : buildCanonicalRedirectUri();
    const state = `${this.id}:${randomSessionId()}`;
    storage.set(STATE_KEY, state);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'token',
      scope: TWITCH_SCOPES.join(' '),
      state,
      force_verify: 'true'
    });

    window.location.assign(`https://id.twitch.tv/oauth2/authorize?${params.toString()}`);
  }

  handleOAuthCallback(params) {
    const access = params.get('access_token');
    const expires = parseInt(params.get('expires_in'), 10) || 3600;
    const state = params.get('state');

    const storedState = storage.get(STATE_KEY, null);
    if (!storedState || storedState !== state) {
      throw new Error('OAuth state mismatch for Twitch.');
    }
    storage.remove(STATE_KEY);

    const tokenData = {
      accessToken: access,
      clientId: storage.get(CLIENT_ID_KEY) || DEFAULT_CLIENT_ID,
      tokenType: params.get('token_type') || 'Bearer',
      expiresAt: Date.now() + (expires - 60) * 1000
    };

    storage.set(TOKEN_KEY, tokenData);
    this.token = tokenData;
    this.refreshStatus();

    if (this.messenger.getSessionId()) {
      this.setState('connecting');
      this.log('Authorization successful. Connecting to Twitch chat...');
      this.connectToChat();
    } else {
      this.log('Authorization successful. Start a session and press Connect when ready.');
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

  signOut() {
    this.disable();
    if (this.token && storage.get(TOKEN_KEY)?.accessToken === this.token.accessToken) {
      storage.remove(TOKEN_KEY);
    }
    this.token = null;
    this.identity = null;
    this.refreshStatus();
    this.setState('idle');
  }

  shouldAutoConnect() {
    return super.shouldAutoConnect() && this.isTokenValid();
  }

  async connectToChat() {
    if (!this.messenger.getSessionId()) {
      throw new Error('Start a session before connecting Twitch.');
    }
    const attempt = this.connectionAttempt = (this.connectionAttempt || 0) + 1;
    try {
      this.debugLog('Validating Twitch token before chat connect');
      await this.validateToken(attempt);
      if (attempt !== this.connectionAttempt) return;
      const channelName = this.resolveChannel();
      storage.set(CHANNEL_KEY, channelName);

      if (this.channelName !== channelName) {
        this.channelUserId = null;
      }
      this.channelName = channelName;

      await this.resolveChannelUserId(channelName, attempt);
      if (attempt !== this.connectionAttempt) return;
      if (this.emotes) {
        const context = this.buildEmoteContext(channelName);
        await this.emotes.prepareChannel(context).catch(() => {});
        if (attempt !== this.connectionAttempt) return;
      }

      const chatClient = this.ensureChatClient();

      this.setState('connecting');

      const clientFactory = createTmiClientFactory(() => ensureTmiClient());
      this.debugLog('Initializing Twitch chat connection', {
        channel: channelName,
        identity: this.identity?.login
      });

      await chatClient.connect({
        channel: channelName,
        credentials: {
          token: this.token.accessToken,
          identity: this.identity
        },
        clientFactory
      });

      if (attempt !== this.connectionAttempt) return;
      this.client = chatClient.getClient();
    } catch (err) {
      if (attempt !== this.connectionAttempt) return;
      this.debugLog('Twitch connectToChat failed', { error: err?.message || err });
      this.reportError(err);
    }
  }

  ensureChatClient() {
    if (!this.chatClient) {
      this.chatClient = createTwitchChatClient({
        logger: this,
        formatters: {
          sanitize: safeHtml,
          avatarUrl
        }
      });
      this.chatClientOffHandlers = [];
    }

    if (!Array.isArray(this.chatClientOffHandlers)) {
      this.chatClientOffHandlers = [];
    }
    if (!this.chatClientOffHandlers.length) {
      const add = (event, handler) => {
        const off = this.chatClient.on(event, handler);
        this.chatClientOffHandlers.push(off);
      };

      add(TWITCH_CHAT_EVENTS.STATUS, (payload) => this.handleChatStatus(payload));
      add(TWITCH_CHAT_EVENTS.MESSAGE, (payload) => {
        this.handleChatMessage(payload).catch((err) => {
          this.debugLog('Failed to handle Twitch chat message', { error: err?.message || err });
        });
      });
      add(TWITCH_CHAT_EVENTS.MEMBERSHIP, (payload) => {
        this.handleChatMembership(payload).catch((err) => {
          this.debugLog('Failed to handle Twitch membership event', { error: err?.message || err });
        });
      });
      add(TWITCH_CHAT_EVENTS.RAID, (payload) => {
        this.handleChatRaid(payload).catch((err) => {
          this.debugLog('Failed to handle Twitch raid/host event', { error: err?.message || err });
        });
      });
      add(TWITCH_CHAT_EVENTS.NOTICE, (payload) => this.handleChatNotice(payload));
      add(TWITCH_CHAT_EVENTS.CLEAR_CHAT, (payload) => this.handleChatClear(payload));
      add(TWITCH_CHAT_EVENTS.WHISPER, (payload) => this.handleChatWhisper(payload));
      add(TWITCH_CHAT_EVENTS.ERROR, (error) => this.handleChatError(error));
    }

    return this.chatClient;
  }

  async validateToken(attempt = this.connectionAttempt) {
    const token = this.token;
    const res = await fetch('https://id.twitch.tv/oauth2/validate', {
      headers: {
        Authorization: `OAuth ${token.accessToken}`
      }
    });

    if (attempt !== this.connectionAttempt || token !== this.token) return;
    if (!res.ok) {
      this.signOut();
      this.reportError(new Error('Twitch token invalid or expired. Please reconnect.'));
      return;
    }

    const data = await res.json();
    if (attempt !== this.connectionAttempt || token !== this.token) return;
    // The implicit callback can omit expires_in. Validation gives the remaining lifetime.
    const seconds = Number(data.expires_in);
    if (Number.isFinite(seconds) && seconds > 0) {
      token.expiresAt = Date.now() + Math.max(0, seconds - 60) * 1000;
      if (storage.get(TOKEN_KEY)?.accessToken === token.accessToken) {
        storage.set(TOKEN_KEY, token);
      }
      this.refreshStatus();
    }
    this.identity = {
      login: data.login,
      userId: data.user_id,
      display_name: data.login,
      scopes: data.scopes || []
    };
    this.debugLog('Validated Twitch token response', {
      login: data.login,
      userId: data.user_id,
      scopes: data.scopes
    });

    if (this.statusLabel) {
      this.statusLabel.innerHTML = `Authorized as <strong>${safeHtml(this.identity.login)}</strong>`;
    }
    return this.identity;
  }

  resolveChannel() {
    const inputChannel = this.channelInput?.value.trim();
    const resolved = inputChannel ? sanitizeChannel(inputChannel) : sanitizeChannel(this.identity?.login || '');
    if (!resolved) {
      throw new Error('Unable to determine Twitch channel.');
    }
    return resolved;
  }

  handleChatStatus({ status, meta = {} }) {
    switch (status) {
      case TWITCH_CHAT_STATUS.CONNECTING:
        if (this.state !== 'connecting') {
          this.setState('connecting');
        }
        break;
      case TWITCH_CHAT_STATUS.CONNECTED:
        this.client = this.chatClient?.getClient() || null;
        if (this.state !== 'connected') {
          this.setState('connected');
          this.log('Connected to Twitch chat.', { channel: this.channelName || meta.channel || '' });
        }
        break;
      case TWITCH_CHAT_STATUS.DISCONNECTED:
      case TWITCH_CHAT_STATUS.ERROR:
      case TWITCH_CHAT_STATUS.IDLE:
      default:
        if (status === TWITCH_CHAT_STATUS.DISCONNECTED) {
          this.log('Twitch socket disconnected', { reason: meta?.reason || 'unknown' });
        }
        if (this.state !== 'idle') {
          this.setState('idle');
        }
        this.client = null;
        break;
    }
  }

  async handleChatMessage(payload) {
    if (!payload) {
      return;
    }
    const tags = payload.raw?.tags || {};
    const channel = payload.raw?.channel || this.channelName || storage.get(CHANNEL_KEY, '');
    await this.publishWithDecorations(payload, {
      channel,
      overrides: { userId: tags?.['room-id'] || tags?.roomId },
      rawMessage: payload.rawMessage || '',
      silent: true
    });
  }

  async handleChatMembership(payload) {
    if (!payload) {
      return;
    }
    const channel = payload.raw?.channel || this.channelName || storage.get(CHANNEL_KEY, '');
    const userstate = payload.raw?.userstate || {};
    const plan = userstate['msg-param-sub-plan'] || payload.methods?.plan;
    if (!payload.tier && !payload.meta?.tier && /^[123]000$/.test(plan) &&
        ['new_subscriber', 'resub', 'subscription_gift'].includes(payload.event)) {
      payload.tier = String(plan);
    }
    if (payload.event === 'resub' && payload.meta?.cumulativeMonths == null && Number.isSafeInteger(payload.months) && payload.months > 0) {
      payload.meta = { ...payload.meta, cumulativeMonths: payload.months };
    }
    const baseOptions = {
      channel,
      overrides: { userId: userstate?.['room-id'] || userstate?.roomId },
      rawMessage: payload.rawMessage || '',
      silent: false
    };

    switch (payload.event) {
      case 'new_subscriber':
      case 'resub':
        await this.publishWithDecorations(payload, {
          ...baseOptions,
          note: payload.event === 'resub' ? 'Twitch resubscription' : 'New Twitch subscription'
        });
        break;
      case 'subscription_gift':
        await this.publishWithDecorations(payload, {
          ...baseOptions,
          note: payload.chatname === 'Anonymous' ? 'Anonymous gifted sub' : 'Twitch gifted sub'
        });
        break;
      case 'cheer':
        await this.publishWithDecorations(payload, {
          ...baseOptions,
          silent: false,
          note: 'Twitch cheer'
        });
        break;
      default:
        this.debugLog('Unhandled Twitch membership event', { event: payload.event });
        break;
    }
  }

  async handleChatRaid(payload) {
    if (!payload) {
      return;
    }
    const channel = payload.raw?.channel || this.channelName || storage.get(CHANNEL_KEY, '');
    if (payload.event === 'raid' && payload.meta?.viewers == null && Number.isSafeInteger(payload.viewers) && payload.viewers >= 0) {
      payload.meta = { ...payload.meta, viewers: payload.viewers };
    }
    const note = payload.event === 'raid' ? 'Incoming raid' : 'New host';
    await this.publishWithDecorations(payload, {
      channel,
      silent: false,
      note
    });
  }

  handleChatNotice(payload) {
    if (!payload) {
      return;
    }
    this.debugLog('Twitch notice event', payload);
  }

  handleChatClear(payload) {
    if (!payload) {
      return;
    }
    this.debugLog('Twitch clear chat event', payload);
  }

  async handleChatWhisper(payload) {
    if (!this.debug || !payload) return;
    const decision = await checkLiteViewer(payload, 'twitch', payload);
    if (!decision?.matched && !decision?.parentMatched) this.debugLog('Twitch whisper event', payload);
  }

  handleChatError(error) {
    if (!error) {
      return;
    }
    this.debugLog('Twitch chat error', { error: error?.message || error });
    this.reportError(error);
  }

  async publishWithDecorations(payload, { channel, overrides = {}, rawMessage = '', silent = true, note = null } = {}) {
    if (!payload) {
      return;
    }

    // Lite bypasses background.js. Check the sender before creating a preview or debug entry.
    const check = checkLiteViewer(payload, 'twitch');
    const privacy = check && await check;
    if (privacy?.matched) return;

    if (typeof rawMessage === 'string' && rawMessage.length) {
      payload.previewText = rawMessage;
    } else if (typeof payload.previewText !== 'string' || !payload.previewText.length) {
      // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
      payload.previewText = payload.textonly ? String(payload.chatmessage || '') : htmlToText(payload.chatmessage || '');
    }

    const context = this.buildEmoteContext(channel, overrides);
    // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
    const textOnly = Boolean(payload.textonly);
    const twitchEmotes = payload?.raw?.tags?.emotes || null;
    const nativeEmoteSource =
      typeof rawMessage === 'string' && rawMessage.length
        ? rawMessage
        : typeof payload.rawMessage === 'string' && payload.rawMessage.length
          ? payload.rawMessage
          : '';

    let replyPrefix = '';
    let replySeparator = '';
    if (typeof payload.chatmessage === 'string') {
      const replyMatch = payload.chatmessage.match(/^(<i><small>[\s\S]*?<\/small><\/i>)([\s\S]*)/i);
      if (replyMatch) {
        replyPrefix = replyMatch[1];
        const remainder = replyMatch[2] || '';
        const separatorMatch = remainder.match(/^((?:&nbsp;|\s)+)/);
        replySeparator = separatorMatch ? separatorMatch[1] : ' ';
      }
    }

    // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
    if (!textOnly && twitchEmotes && nativeEmoteSource && typeof renderTwitchNativeEmotes === 'function') {
      try {
        const renderedNativeMessage = renderTwitchNativeEmotes(nativeEmoteSource, twitchEmotes, {
          // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
          textOnly,
          escapeHtml: safeHtml,
          imageClassName: 'native-emote',
          imageAttributes: { loading: 'lazy', decoding: 'async' },
          textIsSafe: false
        });
        if (replyPrefix) {
          payload.chatmessage = `${replyPrefix}${replySeparator || ' '}${renderedNativeMessage}`;
        } else {
          payload.chatmessage = renderedNativeMessage;
        }
      } catch (err) {
        this.debugLog('Failed to render native Twitch emotes', { error: err?.message || err });
      }
    } else if (!payload.chatmessage && rawMessage) {
      // Match the payload format: keep plain fallback text literal; encode only HTML-mode output.
      payload.chatmessage = textOnly ? String(rawMessage) : safeHtml(rawMessage);
    }

    // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
    if (this.emotes && payload.chatmessage && !textOnly) {
      try {
        payload.chatmessage = await this.emotes.render(payload.chatmessage, context);
      } catch (err) {
        this.debugLog('Failed to render Twitch emotes', { error: err?.message || err });
      }
    }

    payload = liteCaptureCopy(payload, privacy);
    if (!payload) return;
    const options = { silent };
    if (note) {
      options.note = note;
    }
    options.preview = this.formatChatPreview(payload);
    this.publish(payload, options);
  }

  buildEmoteContext(channel, overrides = {}) {
    const context = {
      platform: 'twitch'
    };
    const normalizedChannel = channel ? sanitizeChannel(channel) : (this.channelName ? sanitizeChannel(this.channelName) : '');
    if (normalizedChannel) {
      context.channelName = normalizedChannel;
    }

    const overrideId = overrides?.userId || overrides?.channelId;
    if (overrideId) {
      this.channelUserId = String(overrideId);
    }

    if (!this.channelUserId && this.identity?.userId && normalizedChannel && sanitizeChannel(this.identity.login) === normalizedChannel) {
      this.channelUserId = String(this.identity.userId);
    }

    if (this.channelUserId) {
      context.userId = String(this.channelUserId);
      context.channelId = String(this.channelUserId);
    }

    return context;
  }

  async resolveChannelUserId(channelName, attempt = this.connectionAttempt) {
    const normalized = sanitizeChannel(channelName || '');
    if (!normalized) {
      return null;
    }
    if (this.channelUserId) {
      return this.channelUserId;
    }
    if (this.identity?.userId && sanitizeChannel(this.identity.login || '') === normalized) {
      this.channelUserId = String(this.identity.userId);
      return this.channelUserId;
    }
    try {
      const fetched = await this.fetchTwitchUserId(normalized);
      if (attempt !== this.connectionAttempt) return null;
      if (fetched) {
        this.channelUserId = String(fetched);
        return this.channelUserId;
      }
    } catch (err) {
      this.debugLog('Twitch user ID lookup failed', { error: err?.message || err });
    }
    return null;
  }

  async fetchTwitchUserId(username) {
    if (!username) {
      return null;
    }
    const url = `https://api.socialstream.ninja/twitch/user?username=${encodeURIComponent(username)}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Lookup failed (${response.status})`);
    }
    const data = await response.json().catch(() => null);
    const id = data && data.data && data.data[0] && data.data[0].id ? data.data[0].id : null;
    return id ? String(id) : null;
  }

  formatChatPreview(chat) {
    if (!chat) {
      return 'New Twitch message';
    }

    const name = chat.chatname || 'Twitch user';
    const trimmed = getChatPreviewText(chat)
      .replace(/\s+/g, ' ')
      .trim();

    if (chat.event === 'bits' && chat.bits) {
      const bits = Number.isFinite(chat.bits) ? chat.bits : parseInt(chat.bits, 10);
      const bitLabel = Number.isFinite(bits) ? `${bits} bit${bits === 1 ? '' : 's'}` : 'bits';
      return trimmed ? `${name} cheered ${bitLabel}: ${trimmed}` : `${name} cheered ${bitLabel}`;
    }

    if (chat.event && chat.event !== 'message' && !trimmed) {
      return `${name} ${chat.event}`;
    }

    return trimmed ? `${name}: ${trimmed}` : name;
  }

}

async function ensureTmiClient() {
  if (window.tmi?.Client) {
    return window.tmi;
  }

  if (!tmiLoaderPromise) {
    tmiLoaderPromise = (async () => {
      await loadScriptSequential(TMI_SOURCES, { timeout: 20000 });
      return window.tmi;
    })();
  }

  const library = await tmiLoaderPromise;
  if (!library || !library.Client) {
    throw new Error('tmi.js loaded but Twitch client is unavailable.');
  }
  return library;
}

function sanitizeChannel(value) {
  return value.replace(/^#+/, '').trim().toLowerCase();
}

function avatarUrl(username) {
  if (!username) return '';
  return `https://api.socialstream.ninja/twitch/large?username=${encodeURIComponent(username)}`;
}
