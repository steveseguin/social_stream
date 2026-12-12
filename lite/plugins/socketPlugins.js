import { BasePlugin } from './basePlugin.js';
import { storage } from '../utils/storage.js';
import { randomSessionId } from '../utils/helpers.js';
import { loadScriptSequential } from '../../shared/utils/scriptLoader.js';

// These sources connect directly from Lite. Nothing opens until the user adds and connects a source.
class SocketPlugin extends BasePlugin {
  constructor(options) {
    super(options);
    this.fields = {};
    this.allowCancel = true;
    this.seen = new Set();
  }

  field(container, key, title, placeholder, initial = '', type = 'text') {
    const label = document.createElement('label');
    label.className = 'field';
    const caption = document.createElement('span');
    caption.className = 'field__label';
    caption.textContent = title;
    const input = document.createElement('input');
    input.type = type;
    input.autocomplete = 'off';
    input.autocapitalize = 'none';
    input.spellcheck = false;
    input.placeholder = placeholder;
    if (type !== 'password') {
      const path = this.id + '.' + key;
      input.value = storage.get(path, initial);
      input.addEventListener('change', () => storage.set(path, input.value.trim()));
    }
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') this.handleConnect();
    });
    label.append(caption, input);
    container.appendChild(label);
    this.fields[key] = input;
  }

  refreshStatus() {
    for (const input of Object.values(this.fields)) {
      input.readOnly = this.state === 'connected' || this.state === 'connecting';
    }
    if (this.channelLabel) {
      this.channelLabel.textContent = this.state === 'connected' ? (this.channelName || this.channel) : '';
      this.channelLabel.hidden = !this.channelLabel.textContent;
    }
  }

  renderPrimary(container) {
    this.channelLabel = document.createElement('div');
    this.channelLabel.className = 'source-card__subtext';
    container.appendChild(this.channelLabel);
  }

  enable() {
    this.disable();
    const values = {};
    for (const [key, input] of Object.entries(this.fields)) {
      values[key] = input.value.trim();
      if (!values[key]) {
        this.setState('idle');
        this.toggleSettings(true);
        input.focus();
        return;
      }
      if (input.type !== 'password') storage.set(this.id + '.' + key, values[key]);
    }
    this.channel = '';
    this.seen.clear();
    this.retry = 0;
    this.open(values);
  }

  async open(values) {
    const run = this.run = new AbortController();
    this.setState('connecting');
    this.timeout = setTimeout(() => this.failed(run, 'Connection timed out. Check your settings.'), 20000);
    try {
      await this.connect(values, run);
    } catch (err) {
      this.failed(run, err.message);
    }
  }

  listen(url, run, values, onOpen, onMessage) {
    const socket = this.socket = new WebSocket(url);
    socket.onopen = () => onOpen(socket);
    socket.onmessage = event => {
      if (typeof event.data === 'string') onMessage(event.data, socket);
    };
    socket.onclose = () => {
      if (this.run !== run) return;
      if (this.state !== 'connected' && !this.retry) {
        this.failed(run, 'Could not connect. Check the address and try again.');
        return;
      }
      this.disable();
      this.setState('connecting');
      this.timeout = setTimeout(() => this.open(values), Math.min(30000, 2000 * Math.pow(2, this.retry++)));
    };
  }

  ready() {
    clearTimeout(this.timeout);
    this.retry = 0;
    this.setState('connected');
  }

  failed(run, reason) {
    if (this.run !== run) return;
    this.disable();
    this.reportError(new Error(reason));
  }

  disable() {
    clearTimeout(this.timeout);
    if (this.run) this.run.abort();
    this.run = null;
    if (this.socket) {
      this.socket.onopen = this.socket.onmessage = this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }
  }

  deliver(data, nativeId) {
    if (nativeId != null && nativeId !== '') {
      const id = this.id + '-' + this.channel + '-' + nativeId;
      if (this.seen.has(id)) return;
      this.seen.add(id);
      if (this.seen.size > 3000) this.seen.delete(this.seen.values().next().value);
      data.id = id;
    }
    this.publish({ type: this.id, textonly: true, ...data });
  }
}

function socketUrl(value) {
  let url;
  try { url = new URL(value); } catch (_) {}
  if (!url || url.protocol !== 'wss:' || url.username || url.password || url.hash) {
    throw new Error('Enter a secure WebSocket address starting with wss://');
  }
  return url.href;
}

export class IrcPlugin extends SocketPlugin {
  renderSettings(container) {
    this.field(container, 'channel', 'IRC channel', '#channel');
    this.field(container, 'nickname', 'Nickname', 'Nickname', 'SSN' + Math.floor(10000 + Math.random() * 90000));
    this.field(container, 'server', 'IRC WebSocket server', 'wss://', 'wss://web.libera.chat/webirc/websocket/', 'url');
  }

  connect(values, run) {
    const server = socketUrl(values.server);
    const nick = values.nickname;
    const channel = values.channel.startsWith('#') ? values.channel : '#' + values.channel;
    if (!/^#[^\s,:\x00\x07]+$/.test(channel) || /[\s,:!@\x00]/.test(nick)) {
      throw new Error('Check the IRC channel and nickname.');
    }
    this.channel = channel;
    this.listen(server, run, values, socket => {
      socket.send('NICK ' + nick + '\r\n');
      socket.send('USER ' + nick + ' 0 * :' + nick + '\r\n');
    }, (data, socket) => {
      for (const line of data.split(/\r?\n/)) {
        const match = /^(?:@(\S+) +)?(?::(\S+) +)?(\S+) *(.*)$/.exec(line);
        if (!match) continue;
        const [, tags, prefix, command, args] = match;
        const sender = (prefix || '').split('!')[0];
        const target = args.split(' ')[0].replace(/^:/, '').toLowerCase();
        if (command === 'PING') socket.send('PONG ' + args + '\r\n');
        if (command === '001') socket.send('JOIN ' + channel + '\r\n');
        if (command === '433' || command === '432') return this.failed(run, 'Choose a different IRC nickname.');
        if (['403', '405', '471', '473', '474', '475', '477'].includes(command)) {
          return this.failed(run, 'Could not join this IRC channel.');
        }
        if (command === '366' && args.split(' ')[1]?.toLowerCase() === channel.toLowerCase()) this.ready();
        if (target !== channel.toLowerCase()) continue;
        if (command === 'JOIN' && sender.toLowerCase() === nick.toLowerCase()) this.ready();
        if (command === 'KICK' && args.split(' ')[1]?.toLowerCase() === nick.toLowerCase()) {
          return this.failed(run, 'Removed from the IRC channel.');
        }
        if (command !== 'PRIVMSG' || !sender || !args.includes(' ')) continue;
        const text = args.slice(args.indexOf(' ') + 1).replace(/^:/, '');
        const id = /(?:^|;)msgid=([^;]+)/.exec(tags || '');
        if (text) this.deliver({ chatname: sender, chatmessage: text }, id && id[1]);
      }
    });
  }
}

export class SocialStreamChatPlugin extends SocketPlugin {
  constructor(options) {
    super(options);
    this.onDelete = options.onDelete;
  }

  renderSettings(container) {
    this.field(container, 'room', 'Public room ID', 'Room ID');
  }

  async connect(values, run) {
    const room = values.room;
    if (!/^[\w-]+$/.test(room)) throw new Error('Enter the public room ID.');
    this.channel = room;
    const response = await fetch('https://api.ninjachatter.com/rooms/' + room + '/tokens', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'SSN Viewer', user_id: 'guest-' + randomSessionId(),
        provider: 'guest', role: 'viewer', audience: 'ws', scopes: [] }), signal: run.signal
    });
    const result = response.ok && await response.json();
    if (this.run !== run) return;
    if (!result || !result.token) throw new Error('Check the room ID and guest access.');
    const url = 'wss://api.ninjachatter.com/ws/' + room + '?token=' + encodeURIComponent(result.token);
    this.listen(url, run, values, () => this.ready(), raw => {
      let envelope;
      try { envelope = JSON.parse(raw); } catch (_) { return; }
      if (!envelope || (envelope.room && envelope.room !== room)) return;
      const kind = envelope.msg_type || envelope.type;
      const user = envelope.user || {};
      const message = envelope.payload || {};
      if (kind === 'system' && message.message === 'banned') {
        return this.failed(run, 'Access to this room was denied.');
      }
      if (kind === 'delete_message' && message.message_id) {
        const id = this.id + '-' + room + '-' + message.message_id;
        if (this.seen.has(id)) {
          const target = { type: this.id, id };
          this.messenger.sendDelete(target);
          if (this.onDelete) this.onDelete(target);
        }
        return;
      }
      if (!['chat', 'event'].includes(kind)) return;
      if (!message.text && !message.event) return;
      const data = {
        chatname: message.displayName || user.name || 'Anonymous', chatmessage: String(message.text || ''),
        chatimg: message.avatar || user.avatar || '', userid: message.userId || user.id || '',
        chatbadges: message.badges || '', nameColor: message.nameColor || '', mod: !!message.isModerator,
        hasDonation: message.donation || '', membership: message.membership || '',
        event: String(message.event || ''), title: message.title || '', subtitle: message.subtitle || '',
        contentimg: message.contentImage || '', initial: message.replyTo || '', reply: message.replyText || '',
        meta: { ninjachatter: { room } }
      };
      if (Number.isFinite(message.donationValue)) data.donoValue = message.donationValue;
      this.deliver(data, envelope.id || message.id);
    });
  }
}

// A Nostr live chat is identified by its kind, author and stream identifier (NIP-53).
function streamAddress(value) {
  if (/^30311:[\da-f]{64}:.+$/i.test(value)) return value;
  const match = /(?:^|[/:])(naddr1[\da-z]+)(?:[/?#]|$)/i.exec(value);
  if (!match) return '';
  const alphabet = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  const bytes = [];
  let acc = 0, bits = 0;
  for (const ch of match[1].slice(6, -6).toLowerCase()) {
    const n = alphabet.indexOf(ch);
    if (n < 0) return '';
    acc = (acc << 5) | n;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acc >> bits) & 255);
    }
  }
  let author, identifier, kind;
  for (let i = 0; i < bytes.length;) {
    const type = bytes[i++], length = bytes[i++];
    if (length === undefined || i + length > bytes.length) return '';
    const part = bytes.slice(i, i + length);
    i += length;
    if (type === 0) identifier = new TextDecoder().decode(new Uint8Array(part));
    if (type === 2 && length === 32) author = part.map(b => b.toString(16).padStart(2, '0')).join('');
    if (type === 3 && length === 4) kind = part.reduce((total, b) => total * 256 + b, 0);
  }
  return kind === 30311 && author && identifier ? '30311:' + author + ':' + identifier : '';
}

export class NostrPlugin extends SocketPlugin {
  renderSettings(container) {
    this.field(container, 'stream', 'Nostr live stream', 'naddr1... or 30311:author:stream');
    this.field(container, 'relay', 'Relay URL', 'wss://', 'wss://nos.lol', 'url');
  }

  connect(values, run) {
    const address = streamAddress(values.stream);
    if (!address) throw new Error('Enter a live stream naddr or its 30311 address.');
    this.channel = address;
    this.channelName = address.slice(6, 14) + '... / ' + address.slice(71);
    if (!this.retry) {
      this.since = Math.floor(Date.now() / 1000);
      this.latest = this.since;
      this.recentIds = new Map();
    }
    // Keep the whole overlap, including bursts with more IDs than the normal socket cache.
    // A relay can send stored events newest first. Commit the cursor only after EOSE.
    const since = this.since;
    let caughtUp = false;
    const advance = () => {
      const next = this.latest - 60;
      if (next <= this.since) return;
      this.since = next;
      for (const time of this.recentIds.keys()) {
        if (time < next) this.recentIds.delete(time);
      }
    };
    this.listen(socketUrl(values.relay), run, values, socket => {
      socket.send(JSON.stringify(['REQ', 'ssn-chat', { kinds: [1311], '#a': [address], since }]));
    }, raw => {
      let frame;
      try { frame = JSON.parse(raw); } catch (_) { return; }
      if (!Array.isArray(frame) || frame[1] !== 'ssn-chat') return;
      if (frame[0] === 'CLOSED') return this.failed(run, 'Subscription refused. Check the relay.');
      if (frame[0] === 'EOSE') {
        caughtUp = true;
        advance();
        return this.ready();
      }
      const event = frame[2];
      if (frame[0] !== 'EVENT' || !event || event.kind !== 1311 || !event.id || !event.content ||
          typeof event.pubkey !== 'string' || !Number.isFinite(event.created_at) || event.created_at < since ||
          !Array.isArray(event.tags) || !event.tags.some(tag => Array.isArray(tag) && tag[0] === 'a' && tag[1] === address)) return;
      if (this.state !== 'connected') this.ready();
      const time = Math.min(event.created_at, Math.floor(Date.now() / 1000));
      if (time >= this.since) {
        if (!this.recentIds.has(time)) this.recentIds.set(time, new Set());
        const ids = this.recentIds.get(time);
        if (ids.has(event.id)) return;
        ids.add(event.id);
        this.latest = Math.max(this.latest, time);
        if (caughtUp) advance();
      }
      this.deliver({ chatname: event.pubkey.slice(0, 8) + '...', userid: event.pubkey,
        chatmessage: String(event.content), timestamp: event.created_at * 1000 }, event.id);
    });
  }
}

export class StreamlabsPlugin extends SocketPlugin {
  renderSettings(container) {
    this.field(container, 'token', 'Socket API token (this tab only)', 'Streamlabs socket token', '', 'password');
  }

  async connect(values, run) {
    if (!window.io) await loadScriptSequential(['../shared/vendor/socket.io.min.js', './vendor/socket.io.min.js']);
    if (this.run !== run) return;
    const socket = this.client = window.io('https://sockets.streamlabs.com', {
      query: { token: values.token }, transports: ['websocket'], reconnectionAttempts: 5
    });
    socket.on('connect', () => this.ready());
    socket.on('connect_error', () => this.failed(run, 'Check your Streamlabs socket token and connection.'));
    socket.on('disconnect', () => this.failed(run, 'Streamlabs disconnected. Connect again to resume alerts.'));
    socket.on('event', payload => {
      if (!payload || !payload.type) return;
      const entries = Array.isArray(payload.message) ? payload.message : [payload.message];
      entries.forEach((item, index) => {
        if (!item || typeof item !== 'object') return;
        const rawType = String(payload.type).toLowerCase();
        let kind = rawType;
        if (kind === 'subscription' && /resub/i.test(item.type)) kind = 'resub';
        if (kind === 'subscription' && /gift/i.test(item.type)) kind = 'gift';
        const source = payload.for || '';
        const meta = { platform: 'streamlabs', rawType, sourcePlatform: source, isTest: !!(payload.isTest || item.isTest || item.is_test) };
        const donation = kind === 'donation';
        if (donation && item.id != null && item.id !== '') meta.messageId = JSON.stringify(['streamlabs', source, 'donation', String(item.id)]);
        else if (donation && payload.event_id) meta.messageId = JSON.stringify(['streamlabs', source, 'batch', String(payload.event_id), index]);
        const amount = item.formatted_amount || [item.amount, item.currency].filter(Boolean).join(' ');
        this.deliver({ type: kind, event: kind, meta,
          chatname: item.from || item.name || item.display_name || item.username || item.user || 'Someone',
          chatmessage: String(item.message || item.body || item.text || item.alert_message || (donation ? 'Thank you for your support!' : kind)),
          chatimg: item.image || item.image_href || item.avatar || item.profile_image || item.picture || '',
          hasDonation: donation ? String(amount) : ''
        }, meta.messageId || (payload.event_id && payload.event_id + '-' + index));
      });
    });
  }

  disable() {
    super.disable();
    if (this.client) {
      this.client.off();
      this.client.disconnect();
      this.client = null;
    }
  }
}
