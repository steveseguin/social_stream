export function buildDockUrl(sessionId, { dockParams = '' } = {}) {
  const trimmed = (sessionId || '').trim();
  if (!trimmed) {
    return '';
  }

  const extra = dockParams ? `&${dockParams.replace(/^&+/, '')}` : '';
  return `https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=false&room=${encodeURIComponent(trimmed)}&push=${encodeURIComponent(trimmed)}&vd=0&ad=0&autostart&cleanoutput&view&label=SocialStream${extra}`;
}

function extractOverlayPayload(data) {
  if (data === null || data === undefined) {
    return null;
  }
  if (Array.isArray(data)) {
    return data
      .map((item) => extractOverlayPayload(item))
      .filter((item) => item !== null && item !== undefined);
  }
  if (typeof data !== 'object') {
    return null;
  }

  if ('dataReceived' in data) {
    const received = extractOverlayPayload(data.dataReceived);
    if (received !== null && received !== undefined) {
      return received;
    }
  }

  if ('overlayNinja' in data) {
    return data.overlayNinja;
  }

  if ('contents' in data) {
    return extractOverlayPayload(data.contents);
  }

  if ('detail' in data) {
    const detail = extractOverlayPayload(data.detail);
    if (detail !== null && detail !== undefined) {
      return detail;
    }
  }

  return null;
}

export class DockMessenger {
  constructor(frame, { debug = false, onDebug = null, onMessage = null, onReaderStatus = null, onTestRendered = null } = {}) {
    this.frame = frame;
    this.onReaderStatus = onReaderStatus;
    this.onTestRendered = onTestRendered;
    this.publishers = new Set();
    this.sessionId = null;
    this.pending = [];
    this.receivers = new Set();
    this.waitingTests = [];
    this.ready = false;
    this.startTimer = null;
    this.joined = false;
    this.flushTimer = null;
    this.retryCounts = new WeakMap();
    this.debug = Boolean(debug);
    this.onDebug = typeof onDebug === 'function' ? onDebug : null;
    this.onMessage = typeof onMessage === 'function' ? onMessage : null;
    this.handleWindowMessage = this.handleWindowMessage.bind(this);

    if (!this.frame) {
      throw new Error('DockMessenger requires an iframe element.');
    }

    this.frameHidden = this.frame.hasAttribute('hidden');
    this.frame.addEventListener('load', () => {
      this.ready = true;
      this.debugLog('Dock iframe loaded', { pending: this.pending.length });
      this.flush();
      this.flushTests();
    });

    window.addEventListener('message', this.handleWindowMessage, false);
    window.addEventListener('offline', () => this.updateReaderStatus());
    window.addEventListener('online', () => {
      this.updateReaderStatus();
      if (!this.joined) this.watchStartup(1500);
    });
    if (frame.ownerDocument) frame.ownerDocument.addEventListener('visibilitychange', () => {
      if (!frame.ownerDocument.hidden && !this.joined && !this.startTimer) this.watchStartup(1500);
    });
  }

  updateReaderStatus() {
    if (!this.onReaderStatus || !this.sessionId) return;
    const offline = navigator.onLine === false;
    this.onReaderStatus(!offline && this.publishers.size > 0, offline ? 'Offline' : this.joined ? 'Waiting' : 'Connecting');
  }

  // Even a failed iframe navigation fires load. Retry only until the relay
  // joins its room. Once joined, it handles its own peer reconnections.
  watchStartup(delay) {
    window.clearTimeout(this.startTimer);
    this.startTimer = null;
    if (!this.sessionId || this.joined || !this.frame.isConnected || navigator.onLine === false) return;
    this.startTimer = window.setTimeout(() => {
      this.startTimer = null;
      if (this.joined || document.hidden || !this.frame.isConnected || navigator.onLine === false) return;
      this.ready = false;
      this.frame.src = this.frame.src;
      this.watchStartup(Math.min(120000, Math.max(15000, delay * 2)));
    }, delay);
  }

  setSessionId(sessionId, { dockParams = '' } = {}) {
    const trimmed = (sessionId || '').trim();
    if (trimmed && trimmed === this.sessionId && this.frame.src) return;
    window.clearTimeout(this.startTimer);
    this.startTimer = null;
    this.joined = false;
    this.receivers.clear();
    this.publishers.clear();
    this.waitingTests.forEach(test => clearTimeout(test.timer));
    this.waitingTests = [];
    if (!trimmed) {
      this.pending = [];
      this.retryCounts = new WeakMap();
      if (this.flushTimer) {
        window.clearTimeout(this.flushTimer);
        this.flushTimer = null;
      }
      this.sessionId = null;
      this.ready = false;
      this.frame.removeAttribute('src');
      this.frame.hidden = true;
      return;
    }

    this.sessionId = trimmed;
    this.pending = [];
    this.retryCounts = new WeakMap();
    if (this.flushTimer) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.ready = false;

    // A phone scanning the QR code joins the same way as a normal dock.
    // It must never claim the sender's stream ID.
    const nextSrc = this.onReaderStatus
      ? 'https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=false&push&notmobile&label=dock&vd=0&ad=0&novideo&noaudio&autostart&cleanoutput&room=' + encodeURIComponent(trimmed)
      : buildDockUrl(trimmed, { dockParams });
    this.frame.src = nextSrc;
    this.frame.hidden = this.frameHidden;
    this.updateReaderStatus();
    this.watchStartup(15000);
    this.debugLog('Updated dock session', { sessionId: trimmed, src: nextSrc });
  }

  getSessionId() {
    return this.sessionId;
  }

  send(message, testStatus) {
    if (!this.sessionId) {
      throw new Error('Cannot send message without an active session.');
    }

    // A loaded relay can still have no open data channel. Only explicit
    // previews wait for one. Never replay live chat to a later viewer.
    if (testStatus && (!this.ready || !this.receivers.size)) {
      const test = { message, testStatus, expires: Date.now() + 10000 };
      test.timer = window.setTimeout(() => {
        const index = this.waitingTests.indexOf(test);
        if (index < 0) return;
        this.waitingTests.splice(index, 1);
        testStatus('expired');
      }, 10000);
      this.waitingTests.push(test);
      testStatus('waiting');
      return;
    }
    this.dispatch({ kind: 'overlay', payload: message });
    if (testStatus) testStatus('sent');
  }

  flushTests() {
    if (!this.ready || !this.receivers.size) return;
    for (const test of this.waitingTests.splice(0)) {
      clearTimeout(test.timer);
      if (Date.now() >= test.expires) {
        test.testStatus('expired');
        continue;
      }
      this.dispatch({ kind: 'overlay', payload: test.message });
      test.testStatus('sent');
    }
  }

  sendDelete(message) {
    if (!this.sessionId) {
      throw new Error('Cannot send delete message without an active session.');
    }

    this.dispatch({
      kind: 'overlay',
      payload: { delete: message }
    });
  }

  scheduleFlush(delay = 400) {
    if (this.flushTimer) {
      return;
    }
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      this.flush();
    }, delay);
  }

  dispatch(entry) {
    if (!entry || typeof entry !== 'object') {
      return;
    }

    if (!this.ready || !this.frame.contentWindow || this.flushTimer) {
      this.pending.push(entry);
      this.debugLog('Queued dock payload until iframe is ready', {
        pending: this.pending.length,
        entry
      });
      return;
    }

    this.post(entry);
  }

  post(entry) {
    // Lite bypasses background.js: preserve the adapter's chatmessage/textonly pair here.
    // true means literal text for textContent; HTML-mode content needs its adapter boundary,
    // not repeated decoding/filtering in this transport. postMessage does not sanitize HTML.
    try {
      const kind = entry.kind || 'overlay';
      const message = entry.payload;
      const payload =
        kind === 'raw'
          ? message
          : { sendData: { overlayNinja: message }, type: 'pcs' };
      this.debugLog('Posting message to dock iframe', { payload });
      this.frame.contentWindow.postMessage(payload, '*');

      let target = null;
      try {
        target = this.frame.contentWindow;
      } catch (accessErr) {
        this.debugLog('Unable to access dock contentWindow', { error: accessErr?.message || accessErr });
      }

      if (target) {
        try {
          if (typeof target.processInput === 'function') {
            target.processInput(payload);
          } else if (typeof target.processData === 'function') {
            target.processData(kind === 'raw' ? payload : { contents: message });
          }
        } catch (err) {
          this.debugLog('Direct dock relay unavailable', { error: err?.message || err });
        }
      }
      this.notifyMessage(payload);
      this.retryCounts.delete(entry);
    } catch (err) {
      console.error('Failed to post message to dock iframe', err);
      const attempts = this.retryCounts.get(entry) || 0;
      if (attempts < 3) {
        const nextAttempts = attempts + 1;
        this.retryCounts.set(entry, nextAttempts);
        this.pending.unshift(entry);
        this.debugLog('Re-queued message after post failure', { attempts: nextAttempts });
        this.scheduleFlush(Math.min(1200, 400 * nextAttempts));
        return false;
      }
      this.retryCounts.delete(entry);
      if (this.onDebug) {
        try {
          this.onDebug({
            plugin: 'system',
            message: '[warn] Dock relay unavailable.',
            detail: { error: err?.message || err },
            timestamp: Date.now(),
          });
        } catch (notifyErr) {
          this.debugLog('Failed to report dock relay error', { error: notifyErr?.message || notifyErr });
        }
      }
    }
  }

  flush() {
    if (!this.ready || !this.frame.contentWindow) {
      return;
    }
    if (this.pending.length > 0) {
      this.debugLog('Flushing queued messages to dock', { count: this.pending.length });
    }
    while (this.pending.length) {
      const entry = this.pending.shift();
      // A failed send requeues the entry and schedules a delayed retry.
      // Stop here so this loop cannot consume those retries immediately.
      if (this.post(entry) === false) {
        break;
      }
      if (!this.ready) {
        break;
      }
    }
  }

  debugLog(message, detail) {
    if (!this.debug) {
      return;
    }
    if (detail !== undefined) {
      console.debug('[DockMessenger]', message, detail);
    } else {
      console.debug('[DockMessenger]', message);
    }
    if (this.onDebug) {
      try {
        this.onDebug({
          plugin: 'system',
          message: `[debug] ${message}`,
          detail,
          timestamp: Date.now()
        });
      } catch (err) {
        console.warn('DockMessenger debug callback failed', err);
      }
    }
  }

  notifyMessage(message, incoming = false) {
    if (!this.onMessage) {
      return;
    }
    try {
      this.onMessage({ message, sessionId: this.sessionId, incoming });
    } catch (err) {
      this.debugLog('onMessage callback failed', { error: err?.message || err });
    }
  }

  handleWindowMessage(event) {
    if (!this.frame || event.source !== this.frame.contentWindow) {
      return;
    }
    const data = event.data;
    if (data && this.sessionId && event.origin === 'https://vdo.socialstream.ninja') {
      if (!this.joined && (data.action === 'joined-room-complete' ||
          (data.UUID && data.value && (data.action === 'view-connection-info' || data.action === 'push-connection-info')))) {
        this.joined = true;
        window.clearTimeout(this.startTimer);
        this.startTimer = null;
        this.updateReaderStatus();
      }
      if (data.UUID && this.onTestRendered && this.receivers.has(data.UUID) &&
          typeof data.dataReceived?.liteTestRendered === 'string') {
        this.onTestRendered(data.dataReceived.liteTestRendered);
        return;
      }
      if (data.UUID && this.onReaderStatus && data.action === 'view-connection-info' && data.value &&
          (data.streamID === this.sessionId || data.value.label === 'SocialStream')) {
        this.publishers.add(data.UUID);
        this.updateReaderStatus();
      } else if (this.onReaderStatus && (data.action === 'view-connection' || data.action === 'new-view-connection') && data.value === false) {
        this.publishers.delete(data.UUID);
        this.updateReaderStatus();
      } else if (data.UUID && data.action === 'push-connection-info' && data.value) {
        this.receivers.add(data.UUID);
        // An open data channel can precede iframe load by many seconds
        // when an unrelated relay resource is slow. Drain the queue once.
        if (!this.ready && this.sessionId) {
          this.ready = true;
          this.flush();
        }
        this.flushTests();
      } else if ((data.action === 'push-connection' || data.action === 'new-push-connection') && data.value === false) {
        this.receivers.delete(data.UUID);
      }
    }
    const payload = extractOverlayPayload(data);
    if (payload === null || payload === undefined) {
      return;
    }
    const payloads = Array.isArray(payload) ? payload : [payload];
    payloads.forEach((item) => {
      if (item && typeof item === 'object') {
        this.notifyMessage(item, true);
      }
    });
  }
}
