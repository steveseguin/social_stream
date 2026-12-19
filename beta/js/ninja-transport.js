// NinjaBridge: lightweight wrapper to use VDONinjaSDK for data-channel transport
// Falls back to iframe logic in callers when not instantiated.

(function () {
  class NinjaBridge extends EventTarget {
    constructor(opts = {}) {
      super();
      if (typeof VDONinjaSDK === 'undefined') {
        throw new Error('VDONinjaSDK not available. Ensure thirdparty/vdoninja-sdk.js is loaded.');
      }

      this.opts = Object.assign(
        {
          debug: false,
          // Prefer SSN's signaling host for consistency with vdo.socialstream.ninja
          wss: 'wss://wss.socialstream.ninja',
          label: 'SocialStream',
        },
        opts
      );

      this.vdo = null;
      this.room = null;
      this.password = false;
      this.streamID = null;
      this.connected = false;
      this._cancelInit = null;

      // uuid -> label mapping (eg. 'dock', 'ticker', ...)
      this.labelsByUUID = {};
      // Prefer labels learned from peer info/listings over connection-time fallbacks.
      this._labelPriorityByUUID = {};
      // Track remote streams we've attempted to view
      this._viewedStreams = new Set();
    }

    async init({ room, password, streamID }) {
      this.room = room;
      this.password = password && password !== 'false' ? password : false;
      this.streamID = streamID || null;

      this.vdo = new VDONinjaSDK({
        wss: this.opts.wss,
        lanOnly: this.opts.lanOnly,
        debug: !!this.opts.debug,
        password: this.password !== false ? this.password : false,
        // Ensure VDO.Ninja salt behaviour
        salt: 'vdo.ninja',
        // Default our identity label for downstream connections
        label: this.opts.label || 'SocialStream',
        // Keep retrying with backoff until the user stops the service.
        maxReconnectAttempts: Infinity,
        reconnectDelay: 2000,
      });

      const sdk = this.vdo;
      let cancelled = false;
      let cancelInit;
      const cancellation = new Promise(resolve => {
        cancelInit = () => { cancelled = true; resolve(false); };
      });
      this._cancelInit = cancelInit;
      // A stalled WebSocket handshake must not hold the background's lifecycle
      // queue open. Late SDK work belongs to this instance and is disposed too.
      const waitForStep = operation => Promise.race([
        Promise.resolve(operation).then(async () => {
          if (cancelled) {
            try { await sdk.disconnect(); } catch (e) {}
            return false;
          }
          return true;
        }),
        cancellation,
      ]);
      try {
        this._bindEvents();
        // Set up auto-view handlers before we join so we don't miss initial listing.
        this._enableAutoView();
        if (!await waitForStep(sdk.connect()) || cancelled) return false;
        const publishStreamID = this.streamID || room;

        // Join and publish the data-only stream that overlay viewers subscribe to.
        if (!await waitForStep(sdk.joinRoom({ room, password: this.password || false })) || cancelled) return false;
        if (!await waitForStep(this._announcePublishStream(publishStreamID)) || cancelled) return false;

        this.connected = true;
        this._syncGlobalPeers();
        this.dispatchEvent(new CustomEvent('ready'));
        return true;
      } finally {
        if (this._cancelInit === cancelInit) this._cancelInit = null;
      }
    }

    cancelPendingInit() {
      if (this._cancelInit) this._cancelInit();
    }

    async _announcePublishStream(publishStreamID) {
      try {
        if (typeof this.vdo.announce === 'function') {
          await this.vdo.announce({
            streamID: publishStreamID,
            label: this.opts.label || 'SocialStream',
            // Keep metadata minimal; data-channel only
            allowchunked: true,
            iframe: false,
            widget: false,
          });
          return;
        }

        await this._sendLegacyListing(publishStreamID);
      } catch (error) {
        console.warn('[NinjaBridge] Stream announcement failed; continuing transport init.', error);
        try {
          await this._sendLegacyListing(publishStreamID);
        } catch (fallbackError) {
          console.warn('[NinjaBridge] Legacy listing fallback failed; continuing transport init.', fallbackError);
        }
      }
    }

    async _sendLegacyListing(publishStreamID) {
      if (this.vdo.state) {
        this.vdo.state.streamID = publishStreamID;
      }

      if (typeof this.vdo._startListingBroadcast === 'function') {
        this.vdo._startListingBroadcast();
      } else if (typeof this.vdo._sendListing === 'function') {
        await this.vdo._sendListing();
      }
    }

    _bindEvents() {
      // Track peers and their labels as they appear in listings/updates
      const labelHandler = (e) => {
        const { uuid, label } = e.detail || {};
        this._setPeerLabel(uuid, label, 2);
      };
      // Try a few likely event names for broad SDK compatibility
      this.vdo.addEventListener('peerListing', labelHandler);
      this.vdo.addEventListener('peerUpdated', labelHandler);
      // Full SDK emits granular listing and info events as well
      this.vdo.addEventListener('listing', labelHandler);
      // Peer info carries label under detail.info.label
      this.vdo.addEventListener('peerInfo', (e) => {
        const d = e.detail || {};
        const uuid = d.uuid;
        const label = d.info && d.info.label;
        this._setPeerLabel(uuid, label, 3);
      });

      // Connection-time labels are fallbacks only. They can describe the local
      // side in dual announce/view setups, so they must not replace listings or
      // peerInfo received for the remote UUID.
      this.vdo.addEventListener('peerConnected', (e) => {
        const detail = e.detail || {};
        const connectionLabel = detail.connection && detail.connection.info && detail.connection.info.label;
        this._setPeerLabel(detail.uuid, detail.label || connectionLabel, 1);
      });

      // Cleanup on disconnects
      this.vdo.addEventListener('peerDisconnected', (e) => {
        const { uuid } = e.detail || {};
        if (uuid && this.labelsByUUID[uuid]) {
          delete this.labelsByUUID[uuid];
          delete this._labelPriorityByUUID[uuid];
          this._syncGlobalPeers();
          this.dispatchEvent(
            new CustomEvent('peerRemoved', { detail: { uuid } })
          );
        }
      });

      this.vdo.addEventListener('disconnected', () => {
        this.connected = false;
      });
      this.vdo.addEventListener('reconnected', () => {
        this.connected = true;
        this.dispatchEvent(new CustomEvent('reconnected'));
      });

      // Route data payloads from peers to background.js
      const dataHandler = (ev) => {
        try {
          const detail = ev.detail || {};
          const pkt = detail.data || detail;
          const uuid = detail.uuid || detail.UUID || detail.peer || detail.id ||
            (pkt && (pkt.uuid || pkt.UUID || pkt.peer || pkt.id));
          let data = null;
          if (pkt && pkt.detail && pkt.detail.data) {
            data = pkt.detail.data;
          } else if (pkt && pkt.pipe) {
            data = pkt.pipe;
          } else if (pkt && pkt.data) {
            data = pkt.data;
          } else {
            data = pkt;
          }
          if (!data) return;
          if (data.overlayNinja) {
            // Mirror iframe event shape by dispatching a custom DOM event
            // background.js already binds directly to vdo in initTransport(),
            // but we keep this here for completeness.
            this.dispatchEvent(
              new CustomEvent('data', { detail: { uuid, data: data.overlayNinja } })
            );
          }
        } catch (e) {
          if (this.opts.debug) console.warn('NinjaBridge: data handler error', e);
        }
      };
      // The vendored SDK emits both dataReceived and the legacy data alias for
      // WebSocket fallback packets. Listen only to the canonical event so one
      // packet becomes one bridge event.
      this.vdo.addEventListener('dataReceived', dataHandler);
    }

    _setPeerLabel(uuid, label, priority) {
      if (!uuid || !label) return false;
      const currentPriority = this._labelPriorityByUUID[uuid] || 0;
      if (currentPriority > priority) return false;

      const changed = this.labelsByUUID[uuid] !== label;
      this.labelsByUUID[uuid] = label;
      this._labelPriorityByUUID[uuid] = priority;
      this._syncGlobalPeers();
      if (changed) {
        this.dispatchEvent(new CustomEvent('peerLabel', { detail: { uuid, label } }));
      }
      return changed;
    }

    _enableAutoView() {
      const maybeView = (streamID) => {
        try {
          if (!streamID) return;
          // Don't view our own published stream
          if ((this.streamID || this.room) && streamID === (this.streamID || this.room)) return;
          if (this._viewedStreams.has(streamID)) return;
          this._viewedStreams.add(streamID);
          this.vdo.view(streamID, { audio: false, video: false, label: this.opts.label || 'SocialStream' }).catch((e) => {
            if (this.opts.debug) console.warn('NinjaBridge: auto-view failed', streamID, e);
            // Allow retry later by removing from set
            this._viewedStreams.delete(streamID);
          });
        } catch (e) { if (this.opts.debug) console.warn('NinjaBridge: maybeView error', e); }
      };

      // Handle complete listings and per-item listings
      this.vdo.addEventListener('listing', (e) => {
        const d = e.detail || {};
        if (Array.isArray(d.list)) {
          d.list.forEach((item) => {
            const streamID = typeof item === 'string' ? item : item && item.streamID;
            if (streamID) maybeView(streamID);
          });
        } else if (d.streamID) {
          maybeView(d.streamID);
        }
      });

      // Handle new streams announced
      this.vdo.addEventListener('streamAdded', (e) => {
        const { streamID } = e.detail || {};
        if (streamID) maybeView(streamID);
      });
      this.vdo.addEventListener('videoaddedtoroom', (e) => {
        const { streamID } = e.detail || {};
        if (streamID) maybeView(streamID);
      });
    }

    _syncGlobalPeers() {
      try {
        // Keep background.js' global mapping in sync if it exists
        if (typeof window !== 'undefined' && window.connectedPeers) {
          // Overwrite keys without replacing the object reference
          const target = window.connectedPeers;
          // Remove missing
          for (const k of Object.keys(target)) {
            if (!(k in this.labelsByUUID)) delete target[k];
          }
          // Add/update
          for (const [k, v] of Object.entries(this.labelsByUUID)) {
            target[k] = v;
          }
        }
      } catch (e) {
        console.warn('NinjaBridge: failed to sync global peers', e);
      }
    }

    isReady() {
      if (!this.vdo) return false;
      if (this.connected) return true;
      // Established data channels can still carry chat while signaling reconnects.
      for (const { publisher, viewer } of this.vdo.connections.values()) {
        if (publisher?.dataChannel?.readyState === 'open' || viewer?.dataChannel?.readyState === 'open') return true;
      }
      return false;
    }

    getPeers() {
      return Object.assign({}, this.labelsByUUID);
    }

    identifyPeer(uuid, label) {
      return this._setPeerLabel(uuid, label, 4);
    }

    // Send to a specific UUID or broadcast to all peers with an optional label filter
    async send(data, uuid = null) {
      if (!this.isReady()) throw new Error('NinjaBridge not ready');
      const payload = { overlayNinja: data };
      if (uuid) {
        try {
          const sent = await this.vdo.sendData(payload, uuid);
          return sent !== false;
        } catch (e) {
          console.warn('NinjaBridge send error (uuid)', e);
          return false;
        }
      }

      // Default broadcast to all peers
      try {
        const sent = await this.vdo.sendData(payload);
        return sent !== false;
      } catch (e) {
        console.warn('NinjaBridge broadcast error', e);
        return false;
      }
    }

    async sendToLabel(data, label) {
      if (!this.isReady()) throw new Error('NinjaBridge not ready');
      let targets = Object.keys(this.labelsByUUID).filter(
        (uuid) => this.labelsByUUID[uuid] === label
      );
      // A closed Actions window can keep its label. Its failed send would replay
      // speech on a newly opened window even after the live one received it.
      if (label === 'actions' && targets.length > 1 &&
          ['tts', 'speak', 'toggleTTS', 'clearTTS', 'skipTTS', 'setTTSVolume'].includes(data?.overlayNinja?.actionType || data?.actionType)) {
        targets = targets.filter(uuid => {
          const peer = this.vdo.connections.get(uuid);
          return peer?.publisher?.dataChannel?.readyState !== 'closed' || peer.viewer;
        });
        if (!targets.length) return false;
      }
      const payload = { overlayNinja: data };
      let ok = true;
      for (const uuid of targets) {
        try {
          const sent = await this.vdo.sendData(payload, uuid);
          if (sent === false) ok = false;
        } catch (e) {
          console.warn('NinjaBridge sendToLabel error', label, uuid, e);
          ok = false;
        }
      }
      return ok;
    }

    async destroy() {
      this.cancelPendingInit();
      try {
        if (this.vdo) {
          try { this.vdo.stopPublishing && this.vdo.stopPublishing(); } catch(e){}
          try { this.vdo.leaveRoom && await this.vdo.leaveRoom(); } catch(e){}
          try { this.vdo.disconnect && this.vdo.disconnect(); } catch(e){}
        }
      } catch (e) {
        // ignore
      } finally {
        this.vdo = null;
        this.connected = false;
        this.labelsByUUID = {};
        this._labelPriorityByUUID = {};
        this._viewedStreams.clear();
        this._syncGlobalPeers();
      }
    }
  }

  window.NinjaBridge = NinjaBridge;
})();
