import { getChatPreviewText } from '../utils/helpers.js';

const MESSAGE_COUNTER_BASE = Math.floor(Math.random() * 90000);
let globalMessageCounter = MESSAGE_COUNTER_BASE;

function nextIncrementalId() {
  globalMessageCounter += 1;
  return globalMessageCounter;
}

const STATE_LABEL = {
  idle: 'Idle',
  connecting: 'Connecting...',
  waiting: 'Waiting for live',
  connected: 'Connected',
  error: 'Error',
  disabled: 'Disabled'
};

export class BasePlugin {
  constructor(options) {
    const {
      id,
      name,
      description = '',
      messenger,
      onActivity = () => {},
      onStatus = () => {},
      autoConnect = false,
      controls = {},
      icon = null,
      debug = false,
      emotes = null
    } = options || {};

    if (!id || !messenger) {
      throw new Error('BasePlugin requires an id and messenger');
    }

    this.id = id;
    this.name = name || id;
    this.description = description;
    this.messenger = messenger;
    this.onActivity = onActivity;
    this.onStatus = onStatus;

    this.autoConnect = Boolean(autoConnect);
    const defaultControls = { connect: true, disconnect: true };
    this.controls = { ...defaultControls, ...controls };
    this.icon = icon;
    this.debug = Boolean(debug);
    this.emotes = emotes || null;

    this.state = 'idle';
    this.card = null;
    this.statusNode = null;
    this.bodyNode = null;
    this.connectBtn = null;
    this.disconnectBtn = null;
    this.primaryNode = null;
    this.settingsNode = null;
    this.settingsToggle = null;
  }

  static nextMessageId() {
    return nextIncrementalId();
  }

  mount(container) {
    if (this.card) {
      container.appendChild(this.card);
      return;
    }

    const wrapper = document.createElement('article');
    wrapper.className = 'source-card';
    wrapper.setAttribute('role', 'listitem');
    wrapper.dataset.pluginId = this.id;

    const header = document.createElement('div');
    header.className = 'source-card__header';

    const identity = document.createElement('div');
    identity.className = 'source-card__identity';

    if (this.icon) {
      const icon = document.createElement('img');
      icon.className = 'source-card__icon';
      icon.src = this.icon;
      icon.alt = '';
      icon.loading = 'lazy';
      icon.decoding = 'async';
      identity.appendChild(icon);
    }

    const title = document.createElement('div');
    title.className = 'source-card__title';
    title.textContent = this.name;
    const status = document.createElement('div');
    status.className = 'source-card__status';
    status.dataset.state = this.state;
    status.textContent = STATE_LABEL[this.state] || this.state;
    status.setAttribute('role', 'status');
    const info = document.createElement('div');
    info.append(title, status);
    identity.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'source-card__actions';

    const settingsButton = document.createElement('button');
    settingsButton.type = 'button';
    settingsButton.className = 'icon-button source-options';
    settingsButton.setAttribute('aria-expanded', 'false');
    settingsButton.setAttribute('aria-label', `${this.name} options`);
    settingsButton.title = this.description || `${this.name} options`;
    settingsButton.innerHTML = '<span>Options</span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    header.append(identity, actions, settingsButton);

    const body = document.createElement('div');
    body.className = 'source-card__body';

    const primary = document.createElement('div');
    primary.className = 'source-card__primary';

    const settings = document.createElement('div');
    const settingsId = `${this.id}-settings`;
    settings.id = settingsId;
    settings.className = 'source-card__settings';
    settings.hidden = true;

    settingsButton.setAttribute('aria-controls', settingsId);

    const error = document.createElement('div');
    error.className = 'source-card__error';
    error.setAttribute('role', 'alert');
    error.hidden = true;
    this.errorNode = error;
    primary.appendChild(error);

    if (typeof this.renderPrimary === 'function') {
      const renderResult = this.renderPrimary(primary, actions);
      if (renderResult && renderResult !== primary) {
        primary.append(renderResult);
      }
    } else if (typeof this.renderBody === 'function') {
      const legacyResult = this.renderBody(primary);
      if (legacyResult && legacyResult !== primary) {
        primary.append(legacyResult);
      }
    }

    if (typeof this.renderSettings === 'function') {
      const settingsResult = this.renderSettings(settings);
      if (settingsResult && settingsResult !== settings) {
        settings.append(settingsResult);
      }
    }

    if (this.controls.connect) {
      const connect = document.createElement('button');
      connect.type = 'button';
      connect.className = 'btn';
      connect.textContent = 'Connect';
      connect.addEventListener('click', () => this.handleConnect());
      actions.appendChild(connect);
      this.connectBtn = connect;
    }

    if (this.controls.disconnect) {
      const disconnect = document.createElement('button');
      disconnect.type = 'button';
      disconnect.className = 'btn btn--ghost';
      disconnect.textContent = 'Disconnect';
      disconnect.disabled = true;
      disconnect.hidden = true;
      disconnect.addEventListener('click', () => this.handleDisconnect());
      actions.appendChild(disconnect);
      this.disconnectBtn = disconnect;
    }

    if (!settings.hasChildNodes()) {
      settingsButton.hidden = true;
      settingsButton.disabled = true;
    } else {
      settingsButton.addEventListener('click', () => {
        this.toggleSettings();
      });
    }

    body.append(primary);
    body.append(settings);

    wrapper.append(header, body);

    this.card = wrapper;
    this.bodyNode = body;
    this.statusNode = status;
    this.primaryNode = primary;
    this.settingsNode = settings;
    this.settingsToggle = settingsButton;

    container.appendChild(wrapper);
    if (typeof this.refreshStatus === 'function') this.refreshStatus();
  }

  renderBody() {
    // Legacy hook; subclasses should override renderPrimary / renderSettings instead.
    return null;
  }

  // YouTube and Twitch keep expired credentials available for removal in Options.
  updateSignOutButton(saved) {
    const expiresAt = Number(this.token?.expiresAt);
    const signedIn = Boolean(this.token?.accessToken && Number.isFinite(expiresAt) && this.isTokenValid());
    const button = this.signOutBtn;
    if (!button) return signedIn;
    const container = signedIn ? this.statusLabel.parentNode : this.settingsNode;
    button.hidden = !container || !this.token || !(saved?.accessToken || saved?.refreshToken) ||
      saved.accessToken !== this.token.accessToken || saved.refreshToken !== this.token.refreshToken;
    button.textContent = signedIn ? 'Sign out' : 'Clear saved sign-in';
    if (!button.hidden && button.parentNode !== container) container.appendChild(button);

    // Update an open tab when the login expires, without touching capture or storage.
    clearTimeout(this.signOutExpiryTimer);
    if (signedIn) {
      const delay = Math.min(expiresAt - Date.now(), 2147483647);
      this.signOutExpiryTimer = setTimeout(() => this.refreshStatus(), delay);
    }
    return signedIn;
  }

  toggleSettings(forceState) {
    if (!this.settingsNode || !this.settingsToggle || this.settingsToggle.disabled) {
      return;
    }
    const expandedAttr = this.settingsToggle.getAttribute('aria-expanded');
    const expanded = expandedAttr === 'true';
    const next = typeof forceState === 'boolean' ? forceState : !expanded;
    this.settingsToggle.setAttribute('aria-expanded', String(next));
    this.settingsNode.hidden = !next;
  }

  setState(next, meta) {
    if (this.state === next && !meta) {
      return;
    }

    const previous = this.state;
    this.state = next;
    this.stateMeta = meta || null;
    this.debugLog('State changed', { previous, next, meta });
    if (this.statusNode) {
      this.statusNode.dataset.state = next;
      this.statusNode.textContent = STATE_LABEL[next] || next;
      this.errorNode.textContent = next === 'error' && meta && meta.message ? meta.message : '';
      this.errorNode.hidden = !this.errorNode.textContent;
    }

    if (this.connectBtn) {
      this.connectBtn.disabled = next === 'connecting' || next === 'connected';
      this.connectBtn.hidden = next === 'connected' || (next === 'connecting' && this.allowCancel);
    }
    if (this.disconnectBtn) {
      const showDisconnect = next === 'connected' || next === 'waiting' || (next === 'connecting' && this.allowCancel);
      this.disconnectBtn.textContent = next === 'connected' ? 'Disconnect' : 'Cancel';
      this.disconnectBtn.disabled = !showDisconnect;
      this.disconnectBtn.hidden = !showDisconnect;
    }

    this.onStatus({ plugin: this.id, state: next, meta });

    if (typeof this.refreshStatus === 'function') {
      this.refreshStatus();
    }
  }

  handleConnect() {
    if (this.state === 'connected' || this.state === 'connecting') {
      return;
    }
    try {
      this.setState('connecting');
      this.enable();
    } catch (err) {
      this.reportError(err);
    }
  }

  handleDisconnect() {
    try {
      this.disable();
    } catch (err) {
      console.error(`${this.id} disconnect failed`, err);
    } finally {
      this.setState('idle');
    }
  }

  publish(payload, options = {}) {
    const {
      silent = false,
      note,
      preview,
      previewDetail
    } = options;
    try {
      if (payload && typeof payload === 'object' && !payload.id) {
        payload.id = BasePlugin.nextMessageId();
      }
      const logDetail = (() => {
        if (!payload || typeof payload !== 'object') {
          return { payload, silent, note };
        }
        const snapshot = { ...payload };
        if (snapshot.raw) {
          snapshot.raw = '[omitted in debug log]';
        }
        return { payload: snapshot, silent, note };
      })();
      this.debugLog('Publishing payload to dock', logDetail);
      this.onActivity({
        kind: 'event',
        plugin: this.id,
        payload,
        timestamp: payload?.timestamp || Date.now(),
        id: payload?.id
      });
      this.messenger.send(payload);
      if (!silent) {
        const normalized = getChatPreviewText(payload).replace(/\s+/g, ' ').trim();
        const summary = {
          id: payload?.id || null,
          preview: normalized.slice(0, 80)
        };
        this.debugLog(note || 'Message relayed', summary);
      } else if (preview) {
        this.debugLog(preview, previewDetail);
      }
    } catch (err) {
      this.reportError(err);
    }
  }

  log(message, detail, options = {}) {
    const { kind = 'status' } = options || {};
    if (this.debug) {
      if (detail !== undefined) {
        console.info(`[${this.id}] ${message}`, detail);
      } else {
        console.info(`[${this.id}] ${message}`);
      }
    }
    this.onActivity({
      kind,
      plugin: this.id,
      message,
      detail,
      timestamp: Date.now()
    });
  }

  debugLog(message, detail) {
    if (!this.debug) {
      return;
    }
    if (detail !== undefined) {
      console.info(`[${this.id}] ${message}`, detail);
    } else {
      console.info(`[${this.id}] ${message}`);
    }
    this.onActivity({
      kind: 'debug',
      plugin: this.id,
      message: `[debug] ${message}`,
      detail,
      timestamp: Date.now()
    });
  }

  reportError(error) {
    console.error(`${this.id} plugin error`, error);
    const description = error && error.message ? error.message : 'Unexpected error';
    this.setState('error', { message: description });
    const detail = error && Object.prototype.hasOwnProperty.call(error, 'detail')
      ? error.detail
      : (error instanceof Error ? error.stack || error.message : error);
    this.log(`Error: ${description}`, detail, { kind: 'error' });
  }

  enable() {
    throw new Error('enable() must be implemented by subclass');
  }

  disable() {
    throw new Error('disable() must be implemented by subclass');
  }

  handleOAuthCallback() {
    // Optional override.
  }

  handleSessionStarted(sessionId) {
    if (!this.autoConnect) {
      return;
    }
    if (!this.shouldAutoConnect(sessionId)) {
      return;
    }
    this.handleConnect();
  }

  shouldAutoConnect() {
    return this.state === 'idle' && Boolean(this.messenger.getSessionId());
  }
}
