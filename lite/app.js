import { DockMessenger } from './utils/dockMessenger.js';
import { initReader } from './utils/reader.js';
import { storage } from './utils/storage.js';
import { randomSessionId, formatTime, safeHtml, checkLiteViewer, liteCaptureCopy } from './utils/helpers.js';
import { EmoteManager } from './utils/emoteManager.js';
import { YoutubePlugin } from './plugins/youtubePlugin.js';

import { YoutubeStreamingPlugin } from './plugins/youtubeStreamingPlugin.js';
import { TwitchPlugin } from './plugins/twitchPlugin.js';
import { TikTokPlugin } from './plugins/tiktokPlugin.js';
import { IrcPlugin, NostrPlugin, SocialStreamChatPlugin, StreamlabsPlugin } from './plugins/socketPlugins.js';
import { KickPlugin } from './plugins/kickPlugin.js';
import { FacebookPlugin } from './plugins/facebookPlugin.js';
import { FACEBOOK_ENABLED } from './features.js';
import { loadScript } from '../shared/utils/scriptLoader.js';

const overlayToggleDefs = [
  { key: 'transparent', id: 'session-opt-transparent', params: ['transparent'] },
  { key: 'noavatar', id: 'session-opt-noavatar', params: ['noavatar'] },
  { key: 'reverse', id: 'session-opt-reverse', params: ['reverse'] }
];

const url = new URL(window.location.href);
// OAuth callbacks use the registered base URL. Restore this window's OBS view.
try {
  const callback = (url.searchParams.has('code') && url.searchParams.has('state')) ||
    (new URLSearchParams(url.hash.slice(1)).has('access_token') && new URLSearchParams(url.hash.slice(1)).has('state'));
  const savedView = sessionStorage.getItem('ssn-lite-obs-return-view');
  if (callback && !url.searchParams.has('view') && ['dock', 'overlay'].includes(savedView)) {
    url.searchParams.set('view', savedView);
    if (savedView === 'overlay' && sessionStorage.getItem('ssn-lite-standalone') === '1') {
      url.searchParams.set('profile', 'standalone');
    }
    history.replaceState(null, '', url.toString());
  }
  if (['dock', 'overlay'].includes(url.searchParams.get('view'))) {
    sessionStorage.setItem('ssn-lite-obs-return-view', url.searchParams.get('view'));
  } else {
    sessionStorage.removeItem('ssn-lite-obs-return-view');
  }
  sessionStorage.setItem('ssn-lite-standalone', url.searchParams.get('profile') === 'standalone' ? '1' : '0');
} catch (_) {}
const focusParam = (url.searchParams.get('focus') || '').trim().toLowerCase();
const liteViewParam = (url.searchParams.get('view') || url.searchParams.get('liteView') || '').trim().toLowerCase();
const isStandaloneOverlay = liteViewParam === 'overlay';
if (isStandaloneOverlay && url.searchParams.get('profile') === 'standalone') storage.useStandaloneProfile();
const isPhoneReader = liteViewParam === 'reader';
const isObsDockView = !isPhoneReader && !isStandaloneOverlay && (liteViewParam === 'dock' || Boolean(window.obsstudio));
const hasOpener = typeof window !== 'undefined' && Boolean(window.opener);
const isActivityPopoutView = isPhoneReader || liteViewParam === 'activity' || (!liteViewParam && focusParam === 'activity' && hasOpener);

const elements = {
  sessionInput: document.getElementById('session-id'),
  sessionUrl: document.getElementById('session-url'),
  quickStart: document.getElementById('quick-start'),
  sessionApply: document.getElementById('session-apply'),
  sessionTest: document.getElementById('session-test'),
  sessionToggle: document.getElementById('session-options-toggle'),
  sessionAdvanced: document.getElementById('session-advanced'),
  sourceCount: document.getElementById('source-count'),
  sessionOpen: document.getElementById('session-open'),
  sessionStatus: document.getElementById('session-status'),
  chatTestStatus: document.getElementById('chat-test-status'),
  sourceList: document.getElementById('source-list'),
  activitySection: document.getElementById('activity'),
  activityLog: document.getElementById('activity-log'),
  activityClear: document.getElementById('activity-clear'),
  activityFullscreen: document.getElementById('activity-fullscreen'),
  activityFilterDonations: document.getElementById('activity-filter-donations'),
  activityToggleTts: document.getElementById('activity-toggle-tts'),
  activityLatest: document.getElementById('activity-latest'),
  activityEmpty: document.getElementById('activity-empty').content.firstElementChild,
  activityPopout: document.getElementById('activity-popout'),
  dockFrame: document.getElementById('dock-relay'),
  mobileNavButtons: Array.from(document.querySelectorAll('[data-mobile-nav-target]'))
};

if (isObsDockView) {
  applyObsDockLayout();
}

if (isActivityPopoutView) {
  applyActivityPopoutLayout();
}

const overlayToggleInputs = overlayToggleDefs.reduce((acc, def) => {
  acc[def.key] = document.getElementById(def.id);
  return acc;
}, {});

const sessionKey = 'session.currentId';
const overlayToggleStorageKey = 'session.overlayOptions';
const youtubeStreamingStorageKey = 'youtube.useStreaming';
const debugPreferenceKey = 'debug.enabled';
const activityLimit = 80;
let reader;

const overlayToggleDefaults = overlayToggleDefs.reduce((acc, def) => {
  acc[def.key] = false;
  return acc;
}, {});

let overlayToggleState = { ...overlayToggleDefaults };
const storedOverlayToggleState = storage.get(overlayToggleStorageKey, null);
if (storedOverlayToggleState && typeof storedOverlayToggleState === 'object' && !Array.isArray(storedOverlayToggleState)) {
  overlayToggleState = { ...overlayToggleState, ...storedOverlayToggleState };
}


let youtubeStreamingEnabled = storage.get(youtubeStreamingStorageKey, null);
if (youtubeStreamingEnabled === null) {
  youtubeStreamingEnabled = !storage.get(sessionKey, '') && !storage.get('youtube.token', null);
  storage.set(youtubeStreamingStorageKey, youtubeStreamingEnabled);
}

const debugParam = url.searchParams.get('debug');
const storedDebugPreference = storage.get(debugPreferenceKey, null);
const debugEnabled = (() => {
  if (debugParam !== null) {
    const normalized = (debugParam || '').trim().toLowerCase();
    if (!normalized) {
      storage.set(debugPreferenceKey, true);
      return true;
    }
    const next = !['0', 'false', 'off', 'no'].includes(normalized);
    storage.set(debugPreferenceKey, next);
    return next;
  }
  if (typeof storedDebugPreference === 'boolean') {
    return storedDebugPreference;
  }
  return false;
})();
if (debugEnabled) {
  console.info('Social Stream Ninja Lite debug logging enabled. Add ?debug=0 to the URL or call window.SocialStreamLiteDebug.disable() to turn it off.');
} else {
  console.info('Social Stream Ninja Lite debug logging disabled. Add ?debug=1 to the URL or call window.SocialStreamLiteDebug.enable() to turn it on.');
}

window.SocialStreamLiteDebug = Object.freeze({
  enable() {
    storage.set(debugPreferenceKey, true);
    const next = new URL(window.location.href);
    next.searchParams.set('debug', '1');
    window.location.assign(next.toString());
  },
  disable() {
    storage.set(debugPreferenceKey, false);
    const next = new URL(window.location.href);
    next.searchParams.set('debug', '0');
    window.location.assign(next.toString());
  },
  clear() {
    storage.remove(debugPreferenceKey);
    const next = new URL(window.location.href);
    next.searchParams.delete('debug');
    window.location.assign(next.toString());
  },
  status() {
    return {
      param: new URL(window.location.href).searchParams.get('debug'),
      stored: storage.get(debugPreferenceKey, null),
      active: debugEnabled
    };
  }
});

function removeActivityMessage(message) {
  for (let i = activityEntries.length - 1; i >= 0; i--) {
    const entry = activityEntries[i];
    if (entry.payload?.type === message.type && String(entry.payload.id) === String(message.id)) {
      activityEntries.splice(i, 1);
      activityById.delete(entry.id);
    }
  }
  if (reader) reader.removed();
  renderActivity();
}

const messenger = isStandaloneOverlay ? {
  ready: true,
  sessionId: null,
  getSessionId() { return this.sessionId; },
  setSessionId(value) { this.sessionId = value; },
  send(message) { handleRelayMessage(message); },
  sendDelete: removeActivityMessage
} : new DockMessenger(elements.dockFrame, {
  debug: debugEnabled,
  onDebug: debugEnabled ? addActivity : null,
  onTestRendered: id => {
    if (elements.sessionStatus.dataset.testId === id) {
      updateSessionStatus('Overlay confirmed the test. Check your OBS preview.');
    }
  },
  onReaderStatus: isActivityPopoutView ? (connected, label) => {
    const status = document.getElementById('reader-status');
    status.textContent = connected ? 'Connected' : label;
    status.classList.toggle('connected', connected);
  } : null,
  onMessage: ({ message, sessionId, incoming }) => {
    // Incoming reader chat can come from an older host. Keep deletes behind
    // pending matches, without checking echoes of our own sends twice.
    const type = message.delete?.type || message.type;
    if (!incoming || (type !== 'twitch' && type !== 'kick')) return handleRelayMessage(message);
    const check = !message.delete && checkLiteViewer(message);
    incomingChat = incomingChat.then(async () => {
      const row = liteCaptureCopy(message, await check);
      if (row && sessionId === messenger.getSessionId()) handleRelayMessage(row);
    }).catch(() => console.warn('Could not process incoming chat.'));
  }
});
let incomingChat = Promise.resolve();
const emotes = new EmoteManager();
let plugins = [];

const pluginMap = new Map();
const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function debugActivityTrace(label, detail) {
  if (!debugEnabled) {
    return;
  }
  if (detail !== undefined) {
    console.info(`[Lite] ${label}`, detail);
  } else {
    console.info(`[Lite] ${label}`);
  }
}

function sanitizePayloadForDebug(payload) {
  if (!debugEnabled) {
    return payload;
  }
  if (!payload || typeof payload !== 'object') {
    return payload;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => sanitizePayloadForDebug(item));
  }
  const snapshot = { ...payload };
  if (Object.prototype.hasOwnProperty.call(snapshot, 'raw')) {
    snapshot.raw = '[omitted in debug log]';
  }
  if (snapshot.payload && typeof snapshot.payload === 'object') {
    snapshot.payload = sanitizePayloadForDebug(snapshot.payload);
  }
  if (snapshot.detail && typeof snapshot.detail === 'object') {
    snapshot.detail = sanitizePayloadForDebug(snapshot.detail);
  }
  return snapshot;
}

function snapshotActivityEntryForDebug(entry) {
  if (!debugEnabled) {
    return entry;
  }
  if (!entry || typeof entry !== 'object') {
    return entry;
  }
  if (Array.isArray(entry)) {
    return entry.map((item) => snapshotActivityEntryForDebug(item));
  }
  const snapshot = { ...entry };
  if (snapshot.payload && typeof snapshot.payload === 'object') {
    snapshot.payload = sanitizePayloadForDebug(snapshot.payload);
  }
  if (snapshot.detail && typeof snapshot.detail === 'object') {
    snapshot.detail = sanitizePayloadForDebug(snapshot.detail);
  }
  return snapshot;
}

// Test messages can appear on stream. Use sample names and bundled images.
const sampleImage = path => new URL('../' + path, window.location.href).href;
const testMessagePresets = [
  () => ({
    type: 'youtube',
    chatname: 'Friendly Viewer',
    chatmessage: 'Thanks for keeping the stream fun tonight!',
    chatimg: sampleImage('media/user1.jpg')
  }),
  () => ({
    type: 'youtube',
    chatname: 'Generous Donor',
    chatmessage: 'Congrats on the milestone!',
    chatimg: sampleImage('media/user2.jpg'),
    hasDonation: 'US$5.00',
    sourceName: 'Sample Channel',
    sourceImg: sampleImage('icons/icon-128.png'),
    title: 'DONATION'
  }),
  () => ({
    type: 'youtube',
    chatname: 'Helpful Person',
    chatmessage: 'Have a coffee on me ☕',
    hasDonation: '$5.00',
    donationAmount: '$5.00',
    donationCurrency: 'USD'
  }),
  () => ({
    type: 'youtube',
    chatname: 'Longtime Member',
    nameColor: '#67dba0',
    chatbadges: [sampleImage('icons/star.svg')],
    chatmessage: 'Glad to be back!',
    chatimg: sampleImage('media/user3.jpg'),
    membership: 'MEMBERSHIP'
  }),
  () => ({
    type: 'youtube',
    chatname: 'Star Collector',
    chatmessage: ('<img class="regular-emote" src="' + sampleImage('icons/star.svg') + '" alt="star" title="star">').repeat(3),
    membership: 'MEMBERSHIP'
  }),
  () => ({
    type: 'youtube',
    chatname: 'Gift Giver',
    chatmessage: '<i>Sent 10 gift memberships</i>',
    hasDonation: '10 Gifted',
    donoValue: 50,
    membership: 'SPONSORSHIP',
    event: 'sponsorship',
    title: 'DONATION'
  }),
  () => ({
    type: 'youtube',
    chatname: 'Gift Recipient',
    chatmessage: '<i>Received a gift membership</i>',
    event: 'giftredemption'
  }),
  () => ({
    type: 'youtube',
    chatname: 'Board Member',
    nameColor: '#67dba0',
    chatbadges: [sampleImage('icons/star.svg')],
    chatmessage: 'Two months already! What are we playing next?',
    membership: 'Channel member',
    subtitle: '2 months'
  }),
  () => ({
    type: 'youtube',
    chatname: 'Road Tripper',
    chatmessage: 'Watching from the campsite tonight!',
    chatimg: sampleImage('media/user5.jpg'),
    hasDonation: 'US$4.99',
    title: 'DONATION'
  }),
  () => ({
    type: 'twitch',
    chatname: 'Chat Mod',
    chatmessage: 'Thanks for the stream! Here are some bits ✨',
    chatimg: sampleImage('media/user4.png'),
    badges: { moderator: '1' },
    chatbadges: [sampleImage('icons/announcement.png')],
    bits: 500,
    isModerator: true
  }),
  () => ({
    type: 'twitch',
    chatname: 'Stream Buddy',
    chatmessage: '<img src="' + sampleImage('icons/icon-128.png') + '" alt="Chat"> Hello from Canada! 🇨🇦',
    chatimg: sampleImage('media/sampleavatar.png'),
    vip: true,
    chatbadges: [sampleImage('icons/bot.png'), sampleImage('icons/announcement.png')]
  }),
  () => ({
    type: 'kick',
    chatname: `KickSubscriber${Math.floor(Math.random() * 900) + 100}`,
    chatmessage: 'Loving the overlay tonight, keep the games coming!',
    chatimg: sampleImage('media/user1.jpg'),
    chatbadges: [sampleImage('icons/star.svg')]
  }),
  () => ({
    type: 'kick',
    chatname: 'KickSupporter',
    chatmessage: 'Great stream!',
    hasDonation: '25 Kicks',
    event: 'supporter'
  })
];

const AVATAR_FALLBACK_SRC = '../unknown.png';

let lastTestMessageSignature = null;

const PLATFORM_ICON_MAP = {
  youtube: '../sources/images/youtube.png',
  youtubeshorts: '../sources/images/youtubeshorts.png',
  twitch: '../sources/images/twitch.png',
  tiktok: '../sources/images/tiktok.png',
  irc: '../sources/images/irc.png',
  nostr: '../sources/images/nostr.png',
  socialstreamchat: '../sources/images/socialstreamchat.png',
  streamlabs: '../sources/images/streamlabs.png',
  kick: '../sources/images/kick.png',
  discord: '../sources/images/discord.png',
  facebook: '../sources/images/facebook.png',
  zoom: '../sources/images/zoom.png',
  slack: '../sources/images/slack.png',
  default: '../sources/images/default.png'
};

const PLATFORM_LABEL_MAP = {
  youtube: 'YouTube',
  youtubeshorts: 'YouTube Shorts',
  twitch: 'Twitch',
  tiktok: 'TikTok',
  irc: 'IRC',
  nostr: 'Nostr',
  socialstreamchat: 'NinjaChatter',
  streamlabs: 'Streamlabs',
  kick: 'Kick',
  discord: 'Discord',
  facebook: 'Facebook',
  zoom: 'Zoom',
  slack: 'Slack'
};

const BADGE_FLAG_LABELS = {
  moderator: 'Moderator',
  mod: 'Moderator',
  vip: 'VIP',
  subscriber: 'Subscriber',
  founder: 'Founder',
  broadcaster: 'Host',
  staff: 'Staff'
};

const activityEntries = [];
const activityById = new Map();

const activityState = {
  filters: {
    donationsOnly: false
  },
  ttsEnabled: false,
  fallbackFullscreen: false,
  lastSpokenId: null
};

const speechSupported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const donationsFilterKey = isStandaloneOverlay ? 'obs.overlay.donationsOnly' : 'activity.filter.donationsOnly';
const ttsEnabledKey = isStandaloneOverlay ? 'obs.overlay.tts' : 'activity.tts.enabled';

const ALLOWED_ACTIVITY_TAGS = new Set(['a', 'b', 'strong', 'i', 'em', 'u', 's', 'br', 'span', 'small', 'code', 'img']);
const ALLOWED_ACTIVITY_ATTRS = {
  a: new Set(['href', 'target', 'rel', 'title']),
  img: new Set(['src', 'alt', 'title', 'class', 'loading', 'decoding']),
  span: new Set(['class']),
  b: new Set(['class']),
  strong: new Set(['class']),
  i: new Set(['class']),
  em: new Set(['class']),
  u: new Set(['class']),
  s: new Set(['class']),
  small: new Set(['class']),
  code: new Set(['class'])
};

function sanitizeRenderableUrl(value, { allowDataImage = false, allowRelative = false } = {}) {
  const raw = String(value || '').trim();
  if (!raw) {
    return '';
  }

  if (allowRelative && /^(?:\/|\.\/|\.\.\/)/.test(raw)) {
    return raw;
  }

  if (allowDataImage && /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(raw)) {
    return raw.replace(/\s+/g, '');
  }

  try {
    const parsed = new URL(raw, window.location.href);
    const protocol = (parsed.protocol || '').toLowerCase();
    if (protocol === 'http:' || protocol === 'https:') {
      return parsed.href;
    }
  } catch (err) {
    return '';
  }
  return '';
}

function sanitizeClassValue(value) {
  if (!value) {
    return '';
  }
  return String(value)
    .split(/\s+/)
    .filter((token) => /^[a-z0-9_-]+$/i.test(token))
    .join(' ');
}

function sanitizeActivityHtml(input) {
  if (input === null || input === undefined) {
    return '';
  }
  const html = String(input);
  if (!html.trim()) {
    return '';
  }

  const template = document.createElement('template');
  template.innerHTML = html;

  const sanitizeNode = (root) => {
    const children = Array.from(root.childNodes);
    children.forEach((node) => {
      if (node.nodeType === Node.COMMENT_NODE) {
        node.remove();
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return;
      }

      const tag = node.tagName.toLowerCase();
      if (!ALLOWED_ACTIVITY_TAGS.has(tag)) {
        const replacement = document.createTextNode(node.textContent || '');
        node.replaceWith(replacement);
        return;
      }

      const allowedAttrs = ALLOWED_ACTIVITY_ATTRS[tag] || new Set();
      Array.from(node.attributes).forEach((attr) => {
        const name = attr.name.toLowerCase();
        const value = attr.value || '';

        if (!allowedAttrs.has(name) || name.startsWith('on') || name === 'style' || name === 'srcdoc') {
          node.removeAttribute(attr.name);
          return;
        }

        if (name === 'href') {
          const safeHref = sanitizeRenderableUrl(value, { allowRelative: true });
          if (!safeHref) {
            node.removeAttribute('href');
          } else {
            node.setAttribute('href', safeHref);
          }
          return;
        }

        if (name === 'src') {
          const safeSrc = sanitizeRenderableUrl(value, { allowDataImage: true, allowRelative: true });
          if (!safeSrc) {
            node.removeAttribute('src');
          } else {
            node.setAttribute('src', safeSrc);
          }
          return;
        }

        if (name === 'target') {
          const normalizedTarget = value.toLowerCase();
          node.setAttribute('target', normalizedTarget === '_blank' ? '_blank' : '_self');
          return;
        }

        if (name === 'class') {
          const safeClass = sanitizeClassValue(value);
          if (safeClass) {
            node.setAttribute('class', safeClass);
          } else {
            node.removeAttribute('class');
          }
          return;
        }

        if (name === 'loading') {
          const normalizedLoading = value.toLowerCase();
          if (!['lazy', 'eager', 'auto'].includes(normalizedLoading)) {
            node.removeAttribute('loading');
          }
          return;
        }

        if (name === 'decoding') {
          const normalizedDecoding = value.toLowerCase();
          if (!['sync', 'async', 'auto'].includes(normalizedDecoding)) {
            node.removeAttribute('decoding');
          }
        }
      });

      if (tag === 'a') {
        const target = (node.getAttribute('target') || '').toLowerCase();
        if (target === '_blank') {
          node.setAttribute('rel', 'noopener noreferrer');
        } else {
          node.removeAttribute('rel');
        }
      }

      if (tag === 'img' && !node.getAttribute('src')) {
        node.remove();
        return;
      }

      sanitizeNode(node);
    });
  };

  sanitizeNode(template.content);
  return template.innerHTML;
}

function updateSessionStatus(message, tone = 'info', target = elements.sessionStatus) {
  if (!target) return;
  delete target.dataset.testId;
  target.hidden = !message;
  target.textContent = message;
  target.dataset.tone = tone;
}

function sessionUrl(sessionId, toggleState = overlayToggleState) {
  if (!sessionId) {
    return '#';
  }
  const url = new URL('../dock.html', window.location.href);
  url.searchParams.set('session', sessionId);
  url.searchParams.set('litetest', '');
  url.searchParams.set('compact', "");
  url.searchParams.set('hidemenu', "");
  url.searchParams.set('hideshadow', "");
  url.searchParams.set('nomemberhighlight', "");
  url.searchParams.set('unhighlight', "");
  url.searchParams.set('nodonohighlight', "");
  url.searchParams.set('notime', "");
  url.searchParams.set('color', "");
  if (toggleState) {
    overlayToggleDefs.forEach(({ key, params }) => {
      if (toggleState[key]) {
        params.forEach((entry) => {
          if (!entry) {
            return;
          }
          const [name, value = ''] = entry.split('=');
          url.searchParams.set(name, value);
        });
      }
    });
  }
  return url.toString();
}

// OBS reads these hints when a link is dropped on the preview, then strips them.
function setObsDragLink(id, link, name) {
  document.getElementById(id).href = link + '&layer-name=' + encodeURIComponent(name) +
    '&layer-width=480&layer-height=720';
}

async function updatePhoneCode() {
  const reader = document.getElementById('phone-reader');
  const target = document.getElementById('phone-qr');
  const field = document.getElementById('phone-url');
  const status = document.getElementById('phone-status');
  const link = field.value;
  if (!reader.open || !link || target.dataset.link === link) return;
  target.hidden = true;
  delete target.dataset.link;
  target.textContent = '';
  status.hidden = true;
  try {
    if (!window.QRCode) await loadScript('../thirdparty/qrcode.min.js');
    if (!reader.open || field.value !== link || target.dataset.link === link) return;
    new window.QRCode(target, {
      text: link, width: 224, height: 224, correctLevel: window.QRCode.CorrectLevel.M
    });
    target.removeAttribute('title');
    target.dataset.link = link;
    target.hidden = false;
    target.scrollIntoView({ block: 'nearest' });
  } catch (_) {
    updateSessionStatus('QR code unavailable. Copy the phone link instead.', 'warn', status);
  }
}

function initOverlayShortcuts() {
  document.getElementById('phone-reader').addEventListener('toggle', updatePhoneCode);
  document.querySelectorAll('.obs-drag').forEach(link => {
    link.addEventListener('dragstart', event => {
      if (!event.dataTransfer) return;
      event.dataTransfer.effectAllowed = 'copyLink';
      event.dataTransfer.setData('text/uri-list', link.href);
      event.dataTransfer.setData('text/plain', link.href);
    });
  });
  if (!navigator.share || isObsDockView || isStandaloneOverlay) return;
  document.querySelectorAll('[data-share]').forEach(button => {
    const field = document.getElementById(button.dataset.share);
    const feedback = document.getElementById(button.getAttribute('aria-describedby'));
    button.hidden = false;
    button.addEventListener('click', async () => {
      const url = field.value;
      if (!url) return;
      try {
        await navigator.share({ url });
      } catch (error) {
        if (error.name !== 'AbortError' && field.value === url) {
          updateSessionStatus('Sharing unavailable. Copy the link instead.', 'warn', feedback);
        }
      }
    });
  });
}

function updateSessionLink(sessionId) {
  if (!elements.sessionOpen) {
    return;
  }
  const effectiveSession = sessionId || messenger.getSessionId() || (elements.sessionInput?.value || '').trim();
  if (!effectiveSession) {
    elements.sessionOpen.href = '#';
    delete elements.sessionOpen.dataset.sessionId;
    return;
  }
  const dockLink = sessionUrl(effectiveSession);
  if (elements.sessionUrl) elements.sessionUrl.value = dockLink;
  elements.sessionOpen.href = dockLink;
  setObsDragLink('session-drag', dockLink, 'SSN Chat');
  elements.sessionOpen.dataset.sessionId = effectiveSession;
  // The normal OBS link and the optional classic dock keep their existing parameters.
  const phone = new URL('../dock.html', window.location.href);
  phone.searchParams.set('session', effectiveSession);
  document.getElementById('phone-classic').href = phone.href + '&viewonly&hidemenu&darkmode&compact&hideshadow&scale=1.25';
  const link = new URL('./', location.href);
  link.searchParams.set('view', 'reader');
  link.searchParams.set('session', effectiveSession);
  document.getElementById('phone-open').href = link.href;
  document.getElementById('phone-url').value = link.href;
  updatePhoneCode();
  ['dock', 'overlay'].forEach(view => {
    const field = document.getElementById(`obs-${view}-url`);
    if (!field) return;
    const link = new URL('./index.html', window.location.href);
    link.searchParams.set('view', view);
    if (view === 'overlay') link.searchParams.set('profile', 'standalone');
    field.value = link.toString();
    if (view === 'overlay') setObsDragLink('standalone-drag', field.value, 'SSN Lite');
  });
}

function handleOverlayToggleChange(key, checked) {
  overlayToggleState = { ...overlayToggleState, [key]: Boolean(checked) };
  storage.set(overlayToggleStorageKey, overlayToggleState);
  updateSessionLink();
  updateSessionStatus('Copy the updated overlay link into OBS.');
}

function initOverlayToggleControls() {
  overlayToggleDefs.forEach(({ key }) => {
    const input = overlayToggleInputs[key];
    if (!input) {
      return;
    }
    input.checked = Boolean(overlayToggleState[key]);
    input.addEventListener('change', (event) => {
      handleOverlayToggleChange(key, event?.target?.checked);
    });
  });
}

function startSession(sessionId) {
  let value = (sessionId || elements.sessionInput.value || '').trim();
  if (!value) {
    value = randomSessionId();
    if (elements.sessionInput) {
      elements.sessionInput.value = value;
    }
  }

  const previous = messenger.getSessionId();

  storage.set(sessionKey, value);
  messenger.setSessionId(value);
  elements.sessionInput.value = value;

  if (elements.sessionTest) {
    elements.sessionTest.disabled = !value;
  }

  updateSessionLink(value);

  if (previous) {
    if (previous !== value) updateSessionStatus('', 'info', elements.chatTestStatus);
    updateSessionStatus(previous !== value ? 'Session changed. Copy the updated overlay link into OBS.' : 'Session ID saved.');
  }

  const sessionChanged = !previous || previous !== value;

  if (sessionChanged) {
    addActivity({
      plugin: 'system',
      message: `Session set to ${safeHtml(value)}`,
      timestamp: Date.now()
    });
    notifyPluginsOfSession(value);
  }
}

async function handleCopyLink(button) {
  const field = document.getElementById(button.dataset.copy);
  const feedback = document.getElementById(button.getAttribute('aria-describedby'));
  const value = field.value;
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    if (value === field.value) updateSessionStatus('Link copied.', 'success', feedback);
  } catch (_) {
    if (value !== field.value) return;
    field.focus();
    field.select();
    field.setSelectionRange(0, value.length);
    const hint = navigator.maxTouchPoints ? 'Touch and hold the link, then choose Copy.' : 'Link selected. Copy it with your keyboard.';
    updateSessionStatus(hint, 'warn', feedback);
  }
}

function addActivity(entry) {
  const normalized = normalizeActivityEntry(entry);
  if (!normalized) {
    debugActivityTrace('Activity entry dropped', { entry: snapshotActivityEntryForDebug(entry) });
    return;
  }

  debugActivityTrace('Activity entry accepted', snapshotActivityEntryForDebug(normalized));

  if (normalized.id && activityById.has(normalized.id)) {
    const existingIndex = activityEntries.findIndex((item) => item.id === normalized.id);
    if (existingIndex >= 0) {
      activityEntries.splice(existingIndex, 1);
    }
  }

  activityEntries.unshift(normalized);
  if (normalized.id) {
    activityById.set(normalized.id, normalized);
  }

  while (activityEntries.length > activityLimit) {
    const removed = activityEntries.pop();
    if (removed && removed.id) {
      activityById.delete(removed.id);
    }
  }

  if (reader && normalized.kind === 'event') {
    normalized.support = eventHasDonation(normalized.payload);
    reader.pace(normalized);
  }
  renderActivity();

  if (normalized.kind === 'event') {
    maybeSpeak(normalized);
  }
}

function normalizeActivityEntry(entry) {
  if (!entry) {
    debugActivityTrace('normalizeActivityEntry: empty entry', entry);
    return null;
  }

  let timestamp = entry.timestamp || Date.now();
  if (isActivityPopoutView && (typeof timestamp !== 'number' || !Number.isFinite(new Date(timestamp).getTime()))) {
    const parsed = typeof timestamp === 'string' ? Date.parse(timestamp) : NaN;
    timestamp = Number.isFinite(parsed) ? parsed : Date.now();
  }
  const kind = entry.kind || inferEntryKind(entry);

  if (kind === 'event') {
    const payload = entry.payload || entry.messageData || entry.detail || entry;
    if (!payload || typeof payload !== 'object') {
      debugActivityTrace('normalizeActivityEntry: invalid event payload', { entry: snapshotActivityEntryForDebug(entry) });
      return null;
    }
    if (!debugEnabled && !isDisplayableMessage(payload)) {
      return null;
    }
    if (debugEnabled && !isDisplayableMessage(payload)) {
      debugActivityTrace(
        'normalizeActivityEntry: payload filtered (not displayable)',
        { entry: snapshotActivityEntryForDebug(entry), payload: sanitizePayloadForDebug(payload) }
      );
      return null;
    }

    const normalizedPayload = { ...payload };
    if (isActivityPopoutView) {
      if (typeof payload.type !== 'string' || !payload.type) return null;
      normalizedPayload.chatname = String(payload.chatname || '');
      normalizedPayload.event = typeof payload.event === 'string' ? payload.event : '';
    }
    const id = entry.id || payload.id || (isActivityPopoutView ? 'event-' + randomSessionId() : `event-${timestamp}-${Math.floor(Math.random() * 1000)}`);
    if (!normalizedPayload.timestamp) {
      normalizedPayload.timestamp = timestamp;
    }

    return {
      id,
      kind: 'event',
      plugin: normalizePlugin(entry.plugin, normalizedPayload.type),
      timestamp,
      payload: normalizedPayload
    };
  }

  const message = entry.message || '';
  const detail = entry.detail;
  const isDebugEntry = kind === 'debug' || (message && message.includes('[debug]'));

  const entryKind = isDebugEntry ? 'debug' : (kind === 'error' ? 'error' : 'status');

  if (!debugEnabled && entryKind === 'debug') {
    return null;
  }
  if (!debugEnabled && entryKind === 'status') {
    return null;
  }

  if (entryKind === 'debug' && debugEnabled) {
    debugActivityTrace('normalizeActivityEntry: debug entry accepted', { entry: snapshotActivityEntryForDebug(entry) });
  }

  const id = entry.id || `log-${timestamp}-${Math.floor(Math.random() * 1000)}`;
  return {
    id,
    kind: entryKind,
    plugin: entry.plugin || 'system',
    timestamp,
    message,
    detail
  };
}

function inferEntryKind(entry) {
  if (!entry) {
    return 'status';
  }
  if (entry.kind) {
    return entry.kind;
  }
  if (entry.payload || entry.messageData) {
    return 'event';
  }
  if (entry.message && entry.message.includes('[debug]')) {
    return 'debug';
  }
  return 'status';
}

function normalizePlugin(plugin, type) {
  if (plugin) {
    return plugin;
  }
  if (type) {
    return String(type).toLowerCase();
  }
  return 'system';
}

function shouldDisplayEntry(entry) {
  if (!entry) {
    return false;
  }
  if (entry.kind === 'event') {
    if (entry.waiting || (reader && reader.hidden(entry))) return false;
    if (activityState.filters.donationsOnly && !eventHasDonation(entry.payload)) {
      return false;
    }
    return true;
  }
  if (isStandaloneOverlay && !document.body.classList.contains('overlay-setup')) return false;
  if (entry.kind === 'error') {
    return true;
  }
  return debugEnabled;
}

function renderActivity() {
  const log = elements.activityLog;
  const visible = activityEntries.filter(shouldDisplayEntry);
  if (!visible.length) {
    const empty = elements.activityEmpty;
    const donations = activityState.filters.donationsOnly;
    empty.querySelector('strong').textContent = donations ? 'No donations yet' :
      activityEntries.some(e => e.kind === 'event' && !e.waiting) ? 'Chat filtered' : 'Waiting for chat';
    updateEmptyHint();
    if (!log.contains(empty)) {
      log.textContent = '';
      log.appendChild(empty);
    }
    return;
  }

  // Keep existing rows mounted so incoming chat preserves selection and scroll anchoring.
  const rows = visible.map(entry => {
    if (!entry.node) {
      entry.node = entry.kind === 'event' ? buildActivityNode(entry) : buildStatusNode(entry);
    }
    return entry.node;
  });
  const keep = new Set(rows);
  Array.from(log.children).forEach(node => {
    if (!keep.has(node)) node.remove();
  });
  rows.forEach((node, index) => {
    if (node !== log.children[index]) log.insertBefore(node, log.children[index] || null);
  });
}

function updateLatestButton() {
  // With column-reverse, scrolling up from the newest message makes scrollTop negative.
  const offset = elements.activityLog.scrollTop;
  const bottom = elements.activitySection.classList.contains('reader-bottom');
  elements.activityLatest.hidden = (bottom ? -offset : offset) < 32;
}

function buildActivityNode(entry) {
  const payload = entry.payload || {};
  const platform = payload.meta?.platform === 'streamlabs' ? 'streamlabs' : payload.type;
  const platformIcon = getPlatformIcon(platform);
  const platformLabel = getPlatformLabel(platform);

  const card = document.createElement('article');
  card.className = 'activity-item';
  card.dataset.platform = (payload.type || 'unknown').toLowerCase();
  card.dataset.eventType = (payload.event || 'message').toLowerCase();

  if (payload.highlightColor) {
    card.style.setProperty('--activity-accent', payload.highlightColor);
  }

  const avatar = createAvatarNode(payload, platformIcon);
  card.appendChild(avatar);

  const body = document.createElement('div');
  body.className = 'activity-item__body';

  const meta = document.createElement('div');
  meta.className = 'activity-item__meta';

  const iconImg = document.createElement('img');
  iconImg.className = 'activity-item__platform-icon';
  iconImg.src = platformIcon;
  iconImg.alt = `${platformLabel} icon`;
  iconImg.loading = 'lazy';
  iconImg.decoding = 'async';
  meta.appendChild(iconImg);

  const platformSpan = document.createElement('span');
  platformSpan.className = 'activity-item__platform';
  platformSpan.textContent = platformLabel;
  meta.appendChild(platformSpan);

  const timeSpan = document.createElement('time');
  timeSpan.className = 'activity-item__time';
  timeSpan.dateTime = new Date(entry.timestamp).toISOString();
  timeSpan.textContent = formatTime(entry.timestamp);
  meta.appendChild(timeSpan);

  body.appendChild(meta);

  const headline = document.createElement('div');
  headline.className = 'activity-item__headline';

  const name = document.createElement(reader && payload.chatname ? 'button' : 'span');
  if (name.tagName === 'BUTTON') name.type = 'button';
  name.className = 'activity-item__name';
  name.textContent = payload.chatname || 'Unknown';
  if (payload.nameColor) {
    name.style.color = payload.nameColor;
  }
  headline.appendChild(name);

  const badgeContainer = renderBadgeElements(payload);
  if (badgeContainer) {
    headline.appendChild(badgeContainer);
  }

  body.appendChild(headline);

  if (payload.subtitle) {
    const subtitle = document.createElement('div');
    subtitle.className = 'activity-item__subtitle';
    subtitle.textContent = payload.subtitle;
    body.appendChild(subtitle);
  }

  const chips = buildChipRow(payload);
  if (chips) {
    body.appendChild(chips);
  }

  if (payload.chatmessage) {
    const messageEl = document.createElement('div');
    messageEl.className = 'activity-item__message';
    if (payload.textColor) {
      messageEl.style.color = payload.textColor;
    }
    if (payload.backgroundColor) {
      messageEl.style.background = payload.backgroundColor;
    }
    if (payload.textonly === true) {
      messageEl.textContent = payload.chatmessage;
    } else {
      messageEl.innerHTML = sanitizeActivityHtml(payload.chatmessage);
    }
    body.appendChild(messageEl);
  }

  if (payload.contentimg) {
    const safeMediaSrc = sanitizeRenderableUrl(payload.contentimg, { allowDataImage: true, allowRelative: true });
    if (safeMediaSrc) {
      const media = document.createElement('img');
      media.className = 'activity-item__media';
      media.src = safeMediaSrc;
      media.alt = payload.chatname ? `${payload.chatname} shared content` : 'Shared content';
      media.loading = 'lazy';
      media.decoding = 'async';
      body.appendChild(media);
    }
  }

  card.appendChild(body);
  if (reader) reader.decorate(card, name, entry);
  return card;
}

function buildStatusNode(entry) {
  const row = document.createElement('div');
  const classes = ['activity-status'];
  if (entry.kind === 'error') {
    classes.push('activity-status--error');
    row.setAttribute('role', 'alert');
  } else if (entry.kind === 'debug') {
    classes.push('activity-status--debug');
  }
  row.className = classes.join(' ');

  const meta = document.createElement('div');
  meta.className = 'activity-status__meta';
  meta.textContent = `${formatTime(entry.timestamp)} · ${entry.plugin || 'system'}`;
  row.appendChild(meta);

  const message = document.createElement('div');
  message.className = 'activity-status__message';
  message.textContent = entry.message || '';
  row.appendChild(message);

  if (entry.detail !== undefined) {
    const detail = document.createElement('pre');
    detail.className = 'activity-status__detail';
    detail.textContent = typeof entry.detail === 'string' ? entry.detail : JSON.stringify(entry.detail, null, 2);
    row.appendChild(detail);
  }

  return row;
}

function createAvatarNode(payload, fallbackIcon) {
  const wrapper = document.createElement('div');
  wrapper.className = 'activity-item__avatar';

  const safeAvatarSrc = sanitizeRenderableUrl(payload.chatimg, { allowDataImage: true, allowRelative: true });
  if (safeAvatarSrc) {
    const img = document.createElement('img');
    img.alt = payload.chatname ? `${payload.chatname} avatar` : 'Avatar';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.onerror = () => {
      img.onerror = null;
      wrapper.classList.add('activity-item__avatar--fallback');
      img.src = AVATAR_FALLBACK_SRC;
    };
    img.src = safeAvatarSrc;
    wrapper.appendChild(img);
    return wrapper;
  }

  const name = (payload.chatname || '').trim();
  if (name) {
    const initial = document.createElement('span');
    initial.className = 'activity-item__avatar-initial';
    initial.textContent = name[0].toUpperCase();
    wrapper.appendChild(initial);
    return wrapper;
  }

  const icon = document.createElement('img');
  icon.src = fallbackIcon;
  icon.alt = 'Platform';
  icon.loading = 'lazy';
  icon.decoding = 'async';
  wrapper.classList.add('activity-item__avatar--fallback');
  wrapper.appendChild(icon);
  return wrapper;
}

function renderBadgeElements(payload) {
  const nodes = [];

  if (Array.isArray(payload.chatbadges)) {
    payload.chatbadges.forEach((badge) => {
      const node = createBadgeNode(badge);
      if (node) {
        nodes.push(node);
      }
    });
  }

  const flags = [];
  if (payload.badges && typeof payload.badges === 'object') {
    Object.keys(payload.badges).forEach((flag) => flags.push(flag));
  }
  if (payload.vip) {
    flags.push('vip');
  }

  const uniqueFlags = Array.from(new Set(flags));
  uniqueFlags.forEach((flag) => {
    const label = BADGE_FLAG_LABELS[flag];
    if (label) {
      const flagChip = document.createElement('span');
      flagChip.className = 'activity-item__badge-flag';
      flagChip.textContent = label;
      nodes.push(flagChip);
    }
  });

  if (!nodes.length) {
    return null;
  }

  const container = document.createElement('div');
  container.className = 'activity-item__badges';
  nodes.forEach((node) => container.appendChild(node));
  return container;
}

function createBadgeNode(badge) {
  if (!badge) {
    return null;
  }

  if (typeof badge === 'string') {
    const safeBadgeSrc = sanitizeRenderableUrl(badge, { allowDataImage: true, allowRelative: true });
    if (!safeBadgeSrc) {
      return null;
    }
    const img = document.createElement('img');
    img.className = 'activity-item__badge';
    img.src = safeBadgeSrc;
    img.alt = 'Badge';
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
  }

  if (typeof badge === 'object') {
    if (badge.url || badge.image) {
      const safeBadgeSrc = sanitizeRenderableUrl(badge.url || badge.image, { allowDataImage: true, allowRelative: true });
      if (!safeBadgeSrc) {
        return null;
      }
      const img = document.createElement('img');
      img.className = 'activity-item__badge';
      img.src = safeBadgeSrc;
      img.alt = badge.alt || 'Badge';
      img.loading = 'lazy';
      img.decoding = 'async';
      return img;
    }
    if (badge.type === 'svg' && badge.html) {
      return null;
    }
  }

  return null;
}

function buildChipRow(payload) {
  const chips = [];

  if (payload.hasDonation) {
    chips.push({ className: 'activity-chip activity-chip--donation', label: payload.hasDonation });
  } else if (payload.donationAmount) {
    const amount = payload.donationCurrency ? `${payload.donationAmount} ${payload.donationCurrency}` : payload.donationAmount;
    chips.push({ className: 'activity-chip activity-chip--donation', label: amount });
  }

  if (payload.bits && !chips.some(chip => chip.label === `${payload.bits} bits`)) {
    chips.push({ className: 'activity-chip activity-chip--bits', label: `${payload.bits} bits` });
  }

  if (payload.membership) {
    chips.push({ className: 'activity-chip activity-chip--membership', label: payload.membership });
  }

  const eventLabel = formatEventLabel(payload.event);
  if (eventLabel && eventLabel !== 'Message' && !chips.some(chip => String(chip.label).toLowerCase() === eventLabel.toLowerCase())) {
    chips.push({ className: 'activity-chip activity-chip--event', label: eventLabel });
  }

  if (payload.question) {
    chips.push({ className: 'activity-chip activity-chip--flag', label: 'Question' });
  }

  if (payload.private) {
    chips.push({ className: 'activity-chip activity-chip--flag', label: 'Private' });
  }

  // VIP and account badges appear beside the name.
  if (!chips.length) {
    return null;
  }

  const container = document.createElement('div');
  container.className = 'activity-item__chips';
  chips.forEach(({ className, label }) => {
    const span = document.createElement('span');
    span.className = className || 'activity-chip';
    span.textContent = label;
    container.appendChild(span);
  });
  return container;
}

function eventHasDonation(payload) {
  if (!payload) {
    return false;
  }
  if (payload.hasDonation && String(payload.hasDonation).trim()) {
    return true;
  }
  if (payload.donationAmount && String(payload.donationAmount).trim()) {
    return true;
  }
  if (payload.donationCurrency && String(payload.donationCurrency).trim()) {
    return true;
  }
  const bits = Number(payload.bits || 0);
  if (!Number.isNaN(bits) && bits > 0) {
    return true;
  }
  if (payload.membership && String(payload.membership).trim()) {
    return true;
  }
  return false;
}

function isDisplayableMessage(payload) {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  return Boolean(
    (payload.chatname && payload.chatname.toString().trim()) ||
    (payload.chatmessage && payload.chatmessage.toString().trim()) ||
    (payload.contentimg && payload.contentimg.toString().trim()) ||
    eventHasDonation(payload) ||
    (payload.subtitle && payload.subtitle.toString().trim()) ||
    (payload.question === true) ||
    (payload.vip === true)
  );
}

function formatEventLabel(value) {
  if (!value) {
    return '';
  }
  const normalized = String(value).toLowerCase();
  const map = {
    donation: 'Donation',
    bits: 'Cheer',
    cheer: 'Cheer',
    raid: 'Raid',
    host: 'Host',
    follow: 'Follow',
    subscription: 'Subscription',
    resubscription: 'Resub',
    gifted: 'Gift',
    gift: 'Gift',
    giftredemption: 'Gift membership',
    superchat: 'Super Chat',
    supersticker: 'Super Sticker',
    like: 'Like',
    join: 'Join',
    test: 'Test',
    message: 'Message'
  };
  if (map[normalized]) {
    return map[normalized];
  }
  return normalized.replace(/[_-]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function getPlatformIcon(type) {
  const key = String(type || '').toLowerCase();
  return PLATFORM_ICON_MAP[key] || PLATFORM_ICON_MAP.default;
}

function getPlatformLabel(type) {
  const key = String(type || '').toLowerCase();
  if (PLATFORM_LABEL_MAP[key]) {
    return PLATFORM_LABEL_MAP[key];
  }
  if (!key) {
    return 'Unknown';
  }
  return key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function toPlainText(value) {
  if (!value) {
    return '';
  }
  const div = document.createElement('template').content.appendChild(document.createElement('div'));
  div.innerHTML = value;
  return div.textContent || div.innerText || '';
}

function maybeSpeak(entry) {
  if (!activityState.ttsEnabled || !speechSupported) {
    return;
  }
  if (!entry || entry.kind !== 'event') {
    return;
  }
  if (activityState.lastSpokenId === entry.id) {
    return;
  }

  if (reader && reader.hidden(entry)) return;
  if (reader && reader.visibleOnly()) {
    if (activityState.filters.donationsOnly && !entry.support) return;
    if (entry.waiting) {
      entry.pendingSpeech = true;
      return;
    }
  }
  const text = buildSpeechText(entry.payload);
  if (!text) {
    return;
  }

  if (speak(text)) activityState.lastSpokenId = entry.id;
}

function speak(text, onError) {
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    if (reader) reader.tune(utterance);
    if (onError) utterance.onerror = event => {
      if (event.error !== 'interrupted' && event.error !== 'canceled') onError();
    };
    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    if (onError) onError();
    console.warn('Speech synthesis failed', err);
  }
}

function chatText(payload) {
  return payload.textonly === true ? String(payload.chatmessage || '') : toPlainText(payload.chatmessage);
}

function buildSpeechText(payload) {
  if (!payload) {
    return '';
  }
  const name = reader && !reader.includeNames() ? 'Someone' : payload.chatname || 'Someone';
  if (payload.hasDonation) {
    return `${name} sent a donation: ${payload.hasDonation}.`;
  }
  if (payload.donationAmount) {
    const amount = payload.donationCurrency ? `${payload.donationAmount} ${payload.donationCurrency}` : payload.donationAmount;
    return `${name} sent a donation of ${amount}.`;
  }
  const bits = Number(payload.bits || 0);
  if (!Number.isNaN(bits) && bits > 0) {
    return `${name} cheered ${bits} bits.`;
  }
  if (payload.membership) {
    return `${name} membership: ${payload.membership}.`;
  }
  if (payload.chatmessage) {
    const message = chatText(payload).trim();
    if (reader && !reader.includeNames()) return message;
    if (message) {
      return `${name} said: ${message}`;
    }
  }
  if (payload.contentimg) {
    return `${name} shared an image.`;
  }
  const eventLabel = formatEventLabel(payload.event);
  if (eventLabel && eventLabel !== 'Message') {
    return `${name} triggered ${eventLabel}.`;
  }
  return '';
}

function clearActivity() {
  activityEntries.length = 0;
  activityById.clear();
  activityState.lastSpokenId = null;
  if (speechSupported) {
    try {
      window.speechSynthesis.cancel();
    } catch (err) {
      console.warn('Failed to cancel speech synthesis', err);
    }
  }
  if (reader) reader.jump();
  else renderActivity();
}

function setDonationsOnly(enabled, { persist = true } = {}) {
  activityState.filters.donationsOnly = Boolean(enabled);
  if (persist) {
    storage.set(donationsFilterKey, activityState.filters.donationsOnly);
  }
  if (elements.activityFilterDonations) {
    elements.activityFilterDonations.checked = activityState.filters.donationsOnly;
  }
  if (reader) {
    document.getElementById('reader-donations').checked = activityState.filters.donationsOnly;
    reader.jump();
  } else renderActivity();
}

function setTtsEnabled(enabled, { persist = true } = {}) {
  const intended = Boolean(enabled);
  if (reader) reader.syncSpeech(intended && speechSupported);
  if (!speechSupported) {
    activityState.ttsEnabled = false;
    if (elements.activityToggleTts) {
      elements.activityToggleTts.checked = false;
      elements.activityToggleTts.disabled = true;
    }
    if (persist) {
      storage.set(ttsEnabledKey, false);
    }
    return;
  }

  activityState.ttsEnabled = intended;
  if (!activityState.ttsEnabled) {
    activityState.lastSpokenId = null;
    try {
      window.speechSynthesis.cancel();
    } catch (err) {
      console.warn('Speech synthesis cancel failed', err);
    }
  }
  if (elements.activityToggleTts) {
    elements.activityToggleTts.checked = activityState.ttsEnabled;
  }
  if (persist) {
    storage.set(ttsEnabledKey, activityState.ttsEnabled);
  }
}

function isFullscreenActive() {
  if (document.fullscreenElement) {
    return document.fullscreenElement === elements.activitySection;
  }
  return Boolean(activityState.fallbackFullscreen);
}

function updateFullscreenControl() {
  const target = elements.activityFullscreen;
  if (!target) {
    return;
  }
  const active = isFullscreenActive();
  document.body.classList.toggle('activity-fullscreen', active);
  if (active) dismissSignOut();
  target.setAttribute('aria-pressed', String(active));
  target.dataset.state = active ? 'exit' : 'enter';
  target.title = active ? 'Exit full screen' : 'Full screen';
  target.setAttribute('aria-label', target.title);
}

async function toggleActivityFullscreen() {
  const section = elements.activitySection;
  if (!section) {
    return;
  }

  if (document.fullscreenElement === section) {
    try {
      await document.exitFullscreen();
    } catch (err) {
      console.warn('Exit fullscreen failed', err);
    }
    return;
  }

  if (!document.fullscreenElement && section.requestFullscreen) {
    try {
      await section.requestFullscreen({ navigationUI: 'hide' });
      return;
    } catch (err) {
      console.warn('Fullscreen request failed', err);
    }
  }

  activityState.fallbackFullscreen = !activityState.fallbackFullscreen;
  section.classList.toggle('activity--expanded', activityState.fallbackFullscreen);
  document.body.classList.toggle('activity-fallback-fullscreen', activityState.fallbackFullscreen);
  updateFullscreenControl();
}

function handleFullscreenChange() {
  if (!elements.activitySection) {
    return;
  }

  if (document.fullscreenElement === elements.activitySection) {
    activityState.fallbackFullscreen = false;
    document.body.classList.remove('activity-fallback-fullscreen');
    elements.activitySection.classList.add('activity--expanded');
  } else if (!document.fullscreenElement) {
    activityState.fallbackFullscreen = false;
    document.body.classList.remove('activity-fallback-fullscreen');
    elements.activitySection.classList.remove('activity--expanded');
  }
  updateFullscreenControl();
}

function openActivityPopout() {
  try {
    const popupUrl = new URL(window.location.href);
    popupUrl.searchParams.set('focus', 'activity');
    popupUrl.searchParams.set('view', 'activity');
    popupUrl.searchParams.set('session', messenger.getSessionId());
    window.open(popupUrl.toString(), '_blank', 'width=480,height=720,resizable=yes,scrollbars=yes');
  } catch (err) {
    console.warn('Unable to open activity pop-out', err);
  }
}

function applyObsDockLayout() {
  if (!document || !document.body) {
    return;
  }
  document.body.classList.add('obs-dock');

  document.querySelector('.masthead').hidden = true;
  document.querySelector('[data-mobile-nav-target=sources] span').textContent = 'Setup';
  document.querySelector('[data-mobile-nav-target=session]').hidden = true;
  document.getElementById('dock-overlay').hidden = false;
  document.querySelector('.obs-custom-dock summary').textContent = 'OBS dock URL';
  document.getElementById('obs-tip').textContent = 'Paste this link into an OBS Browser Source.';

  const sourcesFootnote = document.querySelector('.sources__footnote');
  if (sourcesFootnote) {
    sourcesFootnote.hidden = true;
    sourcesFootnote.setAttribute('aria-hidden', 'true');
  }
}

function applyActivityPopoutLayout() {
  if (!document || !document.body) {
    return;
  }
  document.body.classList.add('activity-popout');

  ['.masthead', '.setup', '.mobile-nav'].forEach((selector) => {
    document.querySelectorAll(selector).forEach((node) => {
      node.setAttribute('aria-hidden', 'true');
      node.hidden = true;
    });
  });

  if (elements.activityPopout) {
    elements.activityPopout.hidden = true;
    elements.activityPopout.setAttribute('aria-hidden', 'true');
  }
  const layout = document.querySelector('main.layout');
  if (layout) {
    layout.setAttribute('data-view', 'activity');
  }

  const heading = document.getElementById('activity-heading');
  if (heading) {
    heading.textContent = 'Activity Feed';
  }

  document.getElementById('reader-status').hidden = false;
  document.title = isPhoneReader ? 'Phone Chat | Social Stream Ninja Lite' : 'Social Stream Ninja Lite - Activity Feed';
}

function pickRandom(list) {
  if (!Array.isArray(list) || !list.length) {
    return null;
  }
  return list[Math.floor(Math.random() * list.length)];
}

function createTestMessage() {
  const now = Date.now();
  let attempts = 0;
  let candidate = null;
  do {
    const presetFactory = pickRandom(testMessagePresets);
    candidate = typeof presetFactory === 'function' ? presetFactory() : null;
    attempts += 1;
  } while (
    attempts < 4 &&
    candidate &&
    lastTestMessageSignature === `${candidate.type || candidate.platform || 'twitch'}|${candidate.chatname}|${candidate.chatmessage || candidate.contentimg || ''}`
  );

  const fallbackCandidate = {
    type: 'twitch',
    chatname: 'Test User',
    chatmessage: 'Hello from Social Stream Ninja test message!'
  };

  const source = candidate && typeof candidate === 'object' ? { ...candidate } : {};
  const baseCandidate = Object.keys(source).length ? source : fallbackCandidate;
  const type = baseCandidate.type || baseCandidate.platform || 'twitch';
  lastTestMessageSignature = `${type}|${baseCandidate.chatname}|${baseCandidate.chatmessage || baseCandidate.contentimg || ''}`;

  const bits = baseCandidate.bits ? Number(baseCandidate.bits) : 0;
  const donationText =
    typeof baseCandidate.hasDonation === 'string'
      ? baseCandidate.hasDonation
      : baseCandidate.hasDonation
        ? baseCandidate.donationAmount || ''
        : '';

  const rawData = {
    ...(baseCandidate.raw && typeof baseCandidate.raw === 'object' ? baseCandidate.raw : {}),
    test: true
  };

  // The dock skips events by default. Keep explicit preset events, but
  // don't label ordinary test chat or tips as announcements.
  const message = {
    ...baseCandidate,
    id: baseCandidate.id || `test-${now}-${Math.floor(Math.random() * 1000)}`,
    type,
    platform: baseCandidate.platform || type,
    chatname: baseCandidate.chatname || 'Test User',
    chatmessage: baseCandidate.chatmessage || '',
    chatimg: baseCandidate.chatimg || '',
    timestamp: now,
    // textonly=true carries literal chatmessage text: do not HTML-parse/encode it or add emotes. HTML mode uses the provider/adapter safety boundary; Lite bypasses background.js.
    textonly: Boolean(baseCandidate.textonly),
    raw: rawData
  };

  if (bits) {
    if (!message.event) message.event = 'bits';
    message.bits = bits;
    if (!donationText) {
      message.hasDonation = `${bits} bit${bits === 1 ? '' : 's'}`;
    }
  }
  if (donationText) {
    message.hasDonation = donationText;
  }
  if (baseCandidate.donationAmount) {
    message.donationAmount = baseCandidate.donationAmount;
  }
  if (baseCandidate.donationCurrency) {
    message.donationCurrency = baseCandidate.donationCurrency;
  }
  if (baseCandidate.membership) {
    message.membership = baseCandidate.membership;
  }
  if (baseCandidate.badges && typeof baseCandidate.badges === 'object') {
    message.badges = baseCandidate.badges;
  }
  if (Array.isArray(baseCandidate.chatbadges) && baseCandidate.chatbadges.length) {
    message.chatbadges = [...baseCandidate.chatbadges];
  }
  if (baseCandidate.nameColor) {
    message.nameColor = baseCandidate.nameColor;
  }
  if (baseCandidate.backgroundColor) {
    message.backgroundColor = baseCandidate.backgroundColor;
  }
  if (baseCandidate.highlightColor) {
    message.highlightColor = baseCandidate.highlightColor;
  }
  if (baseCandidate.subtitle) {
    message.subtitle = baseCandidate.subtitle;
  }
  if (baseCandidate.contentimg) {
    message.contentimg = baseCandidate.contentimg;
  }
  if (baseCandidate.private) {
    message.private = true;
  }
  if (baseCandidate.question) {
    message.question = true;
  }
  if (baseCandidate.vip) {
    message.vip = true;
  }
  if (baseCandidate.isModerator) {
    message.isModerator = true;
  }
  if (baseCandidate.sourceName) {
    message.sourceName = baseCandidate.sourceName;
  }
  if (baseCandidate.sourceImg) {
    message.sourceImg = baseCandidate.sourceImg;
  }
  if (baseCandidate.title) {
    message.title = baseCandidate.title;
  }
  const usdValue = typeof baseCandidate.donoValue === 'number' ? baseCandidate.donoValue :
    (typeof baseCandidate.donoValue === 'string' && baseCandidate.donoValue.trim() ? Number(baseCandidate.donoValue.replace(/,/g, '')) : NaN);
  if (Number.isFinite(usdValue)) {
    message.donoValue = usdValue;
  }

  return message;
}

function collectRelayPayloads(input) {
  if (input === null || input === undefined) {
    return [];
  }
  if (Array.isArray(input)) {
    const merged = [];
    input.forEach((item) => {
      const results = collectRelayPayloads(item);
      if (results && results.length) {
        merged.push(...results);
      }
    });
    return merged;
  }
  if (typeof input !== 'object') {
    return [];
  }

  if ('overlayNinja' in input) {
    return collectRelayPayloads(input.overlayNinja);
  }
  if ('dataReceived' in input) {
    return collectRelayPayloads(input.dataReceived);
  }
  if ('contents' in input) {
    return collectRelayPayloads(input.contents);
  }
  if ('detail' in input) {
    const detailPayloads = collectRelayPayloads(input.detail);
    if (detailPayloads.length) {
      return detailPayloads;
    }
  }

  return [input];
}

function handleRelayMessage(message) {
  if (reader && message.sendData && message.sendData.overlayNinja && message.sendData.overlayNinja.delete) {
    removeActivityMessage(message.sendData.overlayNinja.delete);
    return;
  }
  const payloads = collectRelayPayloads(message);
  if (!payloads.length) {
    return;
  }

  payloads.forEach((payload) => {
    if (!payload || typeof payload !== 'object') {
      return;
    }

    if (isActivityPopoutView && payload.delete) {
      if (payload.delete.id != null) removeActivityMessage(payload.delete);
      return;
    }
    debugActivityTrace('Relay payload received', sanitizePayloadForDebug(payload));

    addActivity({
      kind: 'event',
      plugin: payload.type || payload.platform || 'system',
      payload,
      timestamp: payload.timestamp || Date.now(),
      id: payload.id
    });
  });
}

let chatTestTimer;
let overlayTestTimer;
function handleSendTestMessage(target = elements.sessionStatus) {
  if (!messenger.getSessionId()) {
    updateSessionStatus('Start a session before sending a test message.', 'warn');
    return;
  }

  const message = createTestMessage();
  if (isStandaloneOverlay) {
    messenger.send(message);
    return;
  }

  handleRelayMessage(message);
  clearTimeout(chatTestTimer);
  updateSessionStatus('', 'info', elements.chatTestStatus);
  // A later test, copy or settings change owns its own feedback.
  target.dataset.testId = message.id;
  messenger.send(message, state => {
    if (target.dataset.testId !== message.id) return;
    if (state === 'waiting') {
      updateSessionStatus('Waiting for a connection. Check that your overlay is open.', 'info', target);
      target.dataset.testId = message.id;
    } else if (state === 'expired') {
      updateSessionStatus('Local preview only. Open your overlay and test again.', 'warn', target);
      if (target === elements.chatTestStatus) {
        chatTestTimer = setTimeout(() => updateSessionStatus('', 'info', target), 6000);
      }
    } else {
      if (target === elements.chatTestStatus) {
        updateSessionStatus('', 'info', target);
        return;
      }
      updateSessionStatus('Test sent. Check your overlay.');
      target.dataset.testId = message.id;
      clearTimeout(overlayTestTimer);
      overlayTestTimer = setTimeout(() => {
        if (target.dataset.testId === message.id) {
          updateSessionStatus('No confirmation. Check the preview or copy a new overlay link.', 'warn');
        }
      }, 10000);
    }
  });
}

function updateEmptyHint() {
  const text = elements.activityEmpty.querySelector('p');
  const test = elements.activityEmpty.querySelector('#chat-test');
  test.hidden = isActivityPopoutView || isStandaloneOverlay || activityState.filters.donationsOnly;
  let hint = 'Connect a source or test your overlay.';
  if (activityState.filters.donationsOnly) hint = 'Turn off Donations only to see all messages.';
  else if (isPhoneReader) hint = messenger.getSessionId() ? 'Keep Lite open on your other device.' : 'Scan the phone QR code in Lite to connect.';
  else if (isActivityPopoutView) hint = 'Keep the main Lite page open with a source connected.';
  else if (plugins.some(plugin => plugin.state === 'connected')) hint = 'New messages will appear here.';
  else if (plugins.some(plugin => plugin.state === 'waiting')) hint = 'Chat will start when you go live.';
  if (activityEntries.some(e => e.kind === 'event' && !e.waiting) && !activityState.filters.donationsOnly) {
    hint = 'Check Filters in Chat settings.';
    test.hidden = true;
  }
  if (text.textContent !== hint) text.textContent = hint;
}

function updateSourceCount() {
  updateEmptyHint();
  const connected = plugins.filter(plugin => plugin.state === 'connected');
  const status = document.getElementById('chat-sources');
  const errors = plugins.filter(plugin => plugin.state === 'error').length;
  if (navigator.onLine === false) {
    elements.sourceCount.classList.remove('has-connections');
    status.classList.add('has-error');
    status.textContent = elements.sourceCount.textContent = 'Offline';
    return;
  }
  status.classList.toggle('has-error', errors > 0);
  status.textContent = errors ? errors + (errors === 1 ? ' error' : ' errors')
    : connected.length ? connected.length + ' connected'
    : plugins.some(plugin => plugin.state === 'waiting') ? 'Waiting for live'
    : plugins.some(plugin => plugin.state === 'connecting') ? 'Connecting' : 'Add source';
  elements.sourceCount.classList.toggle('has-connections', connected.length > 0);
  elements.sourceCount.textContent = `${connected.length} connected`;
}

function handleSourceStatus({ kind = 'debug', plugin, state }) {
  if (state === 'connected' && (plugin === 'kick' || plugin === 'twitch')) {
    globalThis.SSNChatRetention?.refreshIfDue?.();
  }
  updateSourceCount();
  addActivity({ kind, plugin, message: `Status changed: ${state}`, timestamp: Date.now() });
}

function notifyPluginsOfSession(sessionId) {
  plugins.forEach((plugin) => {
    if (typeof plugin.handleSessionStarted === 'function') {
      plugin.handleSessionStarted(sessionId);
    }
  });
}


function handleYoutubeStreamingPreferenceChange(useStreaming) {
  const nextValue = Boolean(useStreaming);
  if (nextValue === youtubeStreamingEnabled) {
    return;
  }

  youtubeStreamingEnabled = nextValue;
  storage.set(youtubeStreamingStorageKey, nextValue);
  swapYoutubePlugin(nextValue);
}

function createYoutubePluginInstance(useStreaming) {
  const PluginCtor = useStreaming ? YoutubeStreamingPlugin : YoutubePlugin;
  return new PluginCtor({
    messenger,
    emotes,
    icon: '../sources/images/youtube.png',
    debug: debugEnabled,
    onActivity: addActivity,
    onStatus: handleSourceStatus,
    autoConnect: true,
    controls: { connect: true, disconnect: true },
    useStreaming,
    onStreamingPreferenceChange: handleYoutubeStreamingPreferenceChange
  });
}

function rebuildPluginMap() {
  pluginMap.clear();
  plugins.forEach((plugin) => {
    pluginMap.set(plugin.id, plugin);
  });
}

const extraSources = {
  tiktok: TikTokPlugin,
  streamlabs: StreamlabsPlugin,
  socialstreamchat: SocialStreamChatPlugin,
  nostr: NostrPlugin,
  irc: IrcPlugin
};
const selectedSources = new Set(Object.keys(extraSources).filter(id => storage.get('sources.' + id, false)));

function createExtraSource(id) {
  const Source = extraSources[id];
  return new Source({
    id, name: PLATFORM_LABEL_MAP[id], icon: PLATFORM_ICON_MAP[id],
    messenger, onActivity: addActivity, onStatus: handleSourceStatus,
    debug: debugEnabled, publicChat: true,
    onDelete: isStandaloneOverlay ? null : removeActivityMessage,
    autoConnect: selectedSources.has(id) && (isStandaloneOverlay || isObsDockView) &&
      storage.get('obs.' + id + 'AutoConnect', false) === true
  });
}

function renderSourceChoices() {
  const picker = document.getElementById('add-source');
  const list = document.getElementById('source-choices');
  list.textContent = '';
  Object.keys(extraSources).forEach(id => {
    if (selectedSources.has(id)) return;
    const button = document.createElement('button');
    button.className = 'btn btn--ghost';
    button.type = 'button';
    const image = document.createElement('img');
    image.src = PLATFORM_ICON_MAP[id];
    image.alt = '';
    button.append(image, id === 'tiktok' ? 'TikTok (proxy)' : PLATFORM_LABEL_MAP[id]);
    button.addEventListener('click', () => {
      const plugin = pluginMap.get(id) || createExtraSource(id);
      if (!pluginMap.has(id)) plugins.push(plugin);
      selectedSources.add(id);
      storage.set('sources.' + id, true);
      picker.open = false;
      mountAllPlugins();
      plugin.toggleSettings(true);
      plugin.settingsNode.querySelector('input').focus();
    });
    list.appendChild(button);
  });
  picker.hidden = !list.childElementCount;
}

function mountAllPlugins() {
  rebuildPluginMap();
  if (!elements.sourceList) {
    return;
  }
  elements.sourceList.innerHTML = '';
  updateSourceCount();
  plugins.forEach((plugin) => {
    plugin.mount(elements.sourceList);
    const id = plugin.id;
    const extra = Boolean(extraSources[id]);
    if (extra) plugin.card.hidden = !selectedSources.has(id);
    if (plugin.card.hidden || plugin.settingsNode.querySelector('.source-remove, [data-obs-kick-auto], [data-browser-auto]')) return;
    const inObs = isObsDockView || isStandaloneOverlay;
    const autoKey = (inObs ? 'obs.' : 'browser.') + id + 'AutoConnect';
    if (id === 'kick' || (extra && id !== 'streamlabs')) {
      const label = document.createElement('label');
      label.className = 'checkbox';
      const input = document.createElement('input');
      input.type = 'checkbox';
      if (!inObs) input.dataset.browserAuto = id;
      else if (id === 'kick') input.dataset.obsKickAuto = '';
      label.title = 'Reconnect ' + plugin.name + (inObs
        ? ' when this OBS dock or standalone overlay opens.'
        : ' when Lite opens in this browser.');
      input.checked = storage.get(autoKey, false) === true;
      input.addEventListener('change', () => storage.set(autoKey, input.checked));
      label.append(input, inObs ? 'Reconnect in OBS' : 'Reconnect on open');
      plugin.settingsNode.appendChild(label);
    }
    if (extra) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'icon-button source-remove';
      remove.textContent = 'Remove source';
      remove.addEventListener('click', () => {
        plugin.handleDisconnect();
        selectedSources.delete(id);
        storage.remove('sources.' + id);
        storage.remove('obs.' + id + 'AutoConnect');
        storage.remove('browser.' + id + 'AutoConnect');
        plugins = plugins.filter(item => item !== plugin);
        mountAllPlugins();
        document.querySelector('#add-source summary').focus();
      });
      plugin.settingsNode.appendChild(remove);
    }
  });
  renderSourceChoices();
}

function swapYoutubePlugin(useStreaming) {
  const previous = pluginMap.get('youtube');
  const recentMessages = previous?.recentMessages;
  const sessionId = messenger.getSessionId();
  const optionsOpen = previous && previous.settingsNode && !previous.settingsNode.hidden;

  if (previous) {
    try {
      previous.handleDisconnect();
    } catch (err) {
      console.error('Failed to disconnect YouTube plugin', err);
    }
  }

  const remaining = plugins.filter((plugin) => plugin.id !== 'youtube');
  const next = createYoutubePluginInstance(useStreaming);
  if (recentMessages) next.recentMessages = recentMessages;
  if (previous && previous.manualId) next.manualId = previous.manualId;

  plugins = [next, ...remaining];
  mountAllPlugins();
  if (optionsOpen) {
    next.toggleSettings(true);
    next.streamingToggleInput.focus({ preventScroll: true });
  }

  addActivity({
    plugin: 'youtube',
    message: useStreaming ? 'YouTube streaming API enabled.' : 'YouTube polling API enabled.',
    timestamp: Date.now()
  });

  if (sessionId) {
    notifyPluginsOfSession(sessionId);
  }
}

function initReadingControls() {
  if (isStandaloneOverlay) {
    document.getElementById('activity-size').hidden = true;
    return;
  }
  const size = document.getElementById('activity-size');
  const large = storage.get('activity.largeText', false) === true;
  elements.activitySection.classList.toggle('large-text', large);
  size.setAttribute('aria-pressed', String(large));
  size.addEventListener('click', () => {
    const enabled = elements.activitySection.classList.toggle('large-text');
    size.setAttribute('aria-pressed', String(enabled));
    storage.set('activity.largeText', enabled);
  });

  if (isObsDockView || (isActivityPopoutView && !isPhoneReader) || !navigator.wakeLock || !navigator.wakeLock.request) return;
  const control = document.getElementById('keep-awake');
  const status = document.getElementById('wake-status');
  control.parentElement.hidden = false;
  control.checked = storage.get('browser.keepAwake', false) === true;
  const wake = document.getElementById('reader-wake');
  wake.parentElement.hidden = false;
  wake.checked = control.checked;
  wake.onchange = () => {
    control.checked = wake.checked;
    control.dispatchEvent(new Event('change'));
  };
  control.addEventListener('change', () => { wake.checked = control.checked; });
  let lock = null;
  let requesting = false;
  function release() {
    if (lock) lock.release().catch(() => {});
    lock = null;
  }
  function unavailable() {
    wake.checked = control.checked = false;
    if (isPhoneReader || !document.getElementById('reader-sheet').hidden) {
      wake.parentElement.after(status);
    } else control.parentElement.after(status);
    storage.remove('browser.keepAwake');
    updateSessionStatus('Could not keep the screen awake. Check your device settings.', 'warn', status);
  }
  async function sync() {
    if (!control.checked || document.hidden) {
      release();
      return;
    }
    if (lock || requesting) return;
    requesting = true;
    try {
      const next = await navigator.wakeLock.request('screen');
      lock = next;
      if (!control.checked || document.hidden) {
        release();
        return;
      }
      storage.set('browser.keepAwake', true);
      next.addEventListener('release', () => {
        if (lock !== next) return;
        lock = null;
        if (!document.hidden && control.checked) unavailable();
      });
    } catch (_) {
      if (control.checked && !document.hidden) unavailable();
    } finally {
      requesting = false;
    }
  }
  control.addEventListener('change', () => {
    status.hidden = true;
    if (!control.checked) storage.remove('browser.keepAwake');
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', release);
  window.addEventListener('pageshow', sync);
  sync();
}

// The modal lives outside Sources, so hiding the panel alone leaves it over chat.
function dismissSignOut() {
  const close = document.querySelector('#oauth-sign-out [data-close]');
  if (!close) return false;
  close.click();
  return true;
}

function initMobileNav() {
  if (isActivityPopoutView || isStandaloneOverlay) return;
  const narrow = window.matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 500px) and (max-width: 1000px)');
  const key = isObsDockView ? 'obs.showChat' : 'browser.showChat';
  const signingIn = url.searchParams.has('state') || url.hash.includes('access_token=');
  const startChat = !signingIn && (focusParam === 'activity' || storage.get(key, false) === true);
  function linkedPanel() {
    if (isObsDockView) return '';
    if (location.hash === '#sources') return 'sources';
    if (location.hash === '#session' || location.hash === '#session-test') return 'session';
    return '';
  }
  let panel = linkedPanel() || (startChat ? 'activity' : 'sources');
  const positions = {};
  function showPanel(id) {
    if (narrow.matches && id !== 'sources') dismissSignOut();
    document.body.dataset.panel = id;
    elements.mobileNavButtons.forEach(button => {
      const current = button.dataset.mobileNavTarget === id;
      button.classList.toggle('is-active', current);
      button.setAttribute('aria-pressed', String(current));
    });
  }
  function select(id) {
    if (panel !== id) positions[panel] = window.scrollY;
    else positions[id] = 0;
    if (linkedPanel() && panel !== id) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    panel = id;
    showPanel(id);
    storage.set(key, id === 'activity');
    window.scrollTo(0, positions[id] || 0);
    if (id === 'activity') updateLatestButton();
  }
  elements.mobileNavButtons.forEach(button => {
    button.addEventListener('click', () => select(button.dataset.mobileNavTarget));
  });
  document.getElementById('chat-sources').addEventListener('click', async () => {
    if (isFullscreenActive()) await toggleActivityFullscreen();
    select('sources');
  });
  function layout() {
    document.body.classList.toggle('panel-layout', narrow.matches);
    showPanel(panel);
  }
  // Keep quick-start links on the right panel after a resize or a history jump.
  window.addEventListener('hashchange', () => {
    const linked = linkedPanel();
    if (!linked) return;
    panel = linked;
    showPanel(panel);
    if (narrow.matches) document.getElementById(location.hash.slice(1)).scrollIntoView({ block: 'nearest' });
  });
  narrow.addListener(layout);
  layout();
}

async function processOAuthCallback(pluginMap) {
  const handleParams = async (params) => {
    const state = params.get('state') || '';
    const provider = state.split(':')[0];
    const plugin = provider ? pluginMap.get(provider) : null;

    if (!plugin) {
      updateSessionStatus('Received OAuth response for unknown provider.', 'warn', document.getElementById('source-notice'));
      return true;
    }

    try {
      await plugin.handleOAuthCallback(params);
      addActivity({
        plugin: provider,
        message: 'OAuth authorization completed.',
        timestamp: Date.now()
      });
    } catch (err) {
      console.error('OAuth handling failed', err);
      updateSessionStatus(err.message || 'OAuth handling failed.', 'warn', document.getElementById('source-notice'));
    }

    return true;
  };

  if (window.location.search) {
    const searchParams = new URLSearchParams(window.location.search.slice(1));
    if (searchParams.has('code') && searchParams.has('state')) {
      await handleParams(searchParams);
      const url = new URL(window.location.href);
      url.hash = '';
      ['code', 'scope', 'state'].forEach((key) => url.searchParams.delete(key));
      const remainingSearch = url.searchParams.toString();
      const newUrl = remainingSearch ? `${url.pathname}?${remainingSearch}` : url.pathname;
      history.replaceState(null, '', newUrl);
      return;
    }
  }

  if (!window.location.hash) return;
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (!params.has('access_token')) return;

  await handleParams(params);
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

function setOverlaySetup(open) {
  if (!open) dismissSignOut();
  document.body.classList.toggle('overlay-setup', open);
  document.getElementById('overlay-setup-bar').hidden = !open;
  if (!open) {
    window.scrollTo(0, 0);
    elements.activityLog.scrollTop = 0;
    storage.set('obs.overlayConfigured', true);
  }
  renderActivity();
}

function init() {
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat) return;
    if (dismissSignOut()) {
      event.preventDefault();
    } else if (reader && !document.getElementById('reader-sheet').hidden) {
      event.preventDefault();
      reader.close();
    } else if (activityState.fallbackFullscreen) {
      event.preventDefault();
      toggleActivityFullscreen();
    } else if (isStandaloneOverlay && !document.fullscreenElement) {
      event.preventDefault();
      setOverlaySetup(!document.body.classList.contains('overlay-setup'));
    }
  });
  if (isStandaloneOverlay) {
    document.body.classList.add('standalone-overlay');
    const configured = storage.get('obs.overlayConfigured', false) === true;
    setOverlaySetup(!configured);
    document.getElementById('overlay-show').addEventListener('click', () => setOverlaySetup(false));
    document.getElementById('overlay-test').addEventListener('click', () => handleSendTestMessage());
  }
  document.querySelectorAll('[data-copy]').forEach(button => {
    const field = document.getElementById(button.dataset.copy);
    field.addEventListener('click', () => field.select());
    button.addEventListener('click', () => handleCopyLink(button));
  });
  initOverlayShortcuts();
  initOverlayToggleControls();
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  elements.activityLog.addEventListener('scroll', updateLatestButton, { passive: true });
  elements.activityLatest.addEventListener('click', () => {
    elements.activityLog.scrollTop = 0;
    elements.activityLog.focus({ preventScroll: true });
  });

  elements.sessionInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startSession();
    }
  });

  if (elements.quickStart) {
    elements.quickStart.open = storage.get('guide.quickStartOpen', true) !== false;
    elements.quickStart.addEventListener('toggle', () => storage.set('guide.quickStartOpen', elements.quickStart.open));
  }
  elements.sessionApply.addEventListener('click', () => startSession());
  elements.sessionTest?.addEventListener('click', () => handleSendTestMessage());
  elements.activityEmpty.querySelector('#chat-test').addEventListener('click', () => {
    handleSendTestMessage(elements.chatTestStatus || elements.sessionStatus);
    elements.activityLog.focus({ preventScroll: true });
  });
  elements.activityClear.addEventListener('click', clearActivity);
  elements.activityFilterDonations?.addEventListener('change', (event) => {
    const target = event.target;
    setDonationsOnly(Boolean(target && target.checked));
  });
  elements.activityToggleTts?.addEventListener('change', (event) => {
    const target = event.target;
    setTtsEnabled(Boolean(target && target.checked));
  });
  elements.activityFullscreen?.addEventListener('click', () => toggleActivityFullscreen());
  elements.activityPopout?.addEventListener('click', openActivityPopout);

  if (elements.sessionToggle && elements.sessionAdvanced) {
    elements.sessionToggle.addEventListener('click', () => {
      const expanded = elements.sessionToggle.getAttribute('aria-expanded') === 'true';
      const next = !expanded;
      elements.sessionToggle.setAttribute('aria-expanded', String(next));
      elements.sessionAdvanced.hidden = !next;
      if (next) overlayToggleInputs.transparent.focus();
    });
  }

  const storedSession = storage.get(sessionKey, '');
  if (storedSession) {
    elements.sessionInput.value = storedSession;
  }

  if (elements.sessionTest) {
    elements.sessionTest.disabled = !storedSession;
  }

  if (!isStandaloneOverlay) {
    reader = initReader({
      section: elements.activitySection, entries: activityEntries, render: renderActivity, getText: chatText,
      getPlatform: getPlatformLabel, isPhone: isPhoneReader, setDonations: setDonationsOnly, setTts: setTtsEnabled,
      clear: clearActivity, speechSupported, speak, maybeSpeak
    });
  }
  const storedDonationsOnly = storage.get(donationsFilterKey, false);
  setDonationsOnly(Boolean(storedDonationsOnly), { persist: false });

  const storedTtsEnabled = storage.get(ttsEnabledKey, false);
  setTtsEnabled(Boolean(storedTtsEnabled), { persist: false });
  if (!speechSupported && elements.activityToggleTts) {
    elements.activityToggleTts.parentElement.title = 'Text-to-speech is not supported in this browser.';
  }

  updateFullscreenControl();

  if (!isActivityPopoutView) {
    const picker = document.getElementById('add-source');
    picker.addEventListener('toggle', () => {
      if (picker.open) picker.scrollIntoView({ block: 'nearest' });
    });
    plugins = [

      createYoutubePluginInstance(youtubeStreamingEnabled),

      new TwitchPlugin({
        messenger,
        emotes,
        icon: '../sources/images/twitch.png',
        debug: debugEnabled,
        onActivity: addActivity,
        onStatus: handleSourceStatus,
        autoConnect: true,
        controls: { connect: true, disconnect: true }
      }),
      new KickPlugin({
        messenger,
        emotes,
        icon: '../sources/images/kick.png',
        debug: debugEnabled,
        autoConnect: (isStandaloneOverlay || isObsDockView) && storage.get('obs.kickAutoConnect', false) === true && Boolean(storage.get('kick.channel', '')),
        onActivity: addActivity,
        onStatus: handleSourceStatus
      }),
      createExtraSource('tiktok')
    ];
    selectedSources.forEach(id => {
      if (id !== 'tiktok') plugins.push(createExtraSource(id));
    });
    if (FACEBOOK_ENABLED) {
      plugins.push(new FacebookPlugin({
        messenger,
        icon: '../sources/images/facebook.png',
        debug: debugEnabled,
        autoConnect: true,
        onActivity: addActivity,
        onStatus: handleSourceStatus
      }));
    }
    mountAllPlugins();
    window.addEventListener('storage', event => {
      if (event.key && !event.key.endsWith('.token')) return;
      for (const plugin of plugins) {
        if (plugin.signOutBtn) plugin.refreshStatus();
      }
    });
  } else {
    plugins = [];
  }

  if (isActivityPopoutView) {
    // Older desktop pop-outs used the browser's saved session. Phone links always specify one.
    const session = (url.searchParams.get('session') || (isPhoneReader ? '' : storedSession)).trim();
    if (session) messenger.setSessionId(session);
    else document.getElementById('reader-status').textContent = 'No session';
    updateEmptyHint();
  } else startSession(storedSession);
  // Browser opt-in applies once per page load, never when editing the session ID.
  if (!isObsDockView && !isStandaloneOverlay) {
    document.querySelectorAll('[data-browser-auto]:checked').forEach(toggle => {
      const plugin = pluginMap.get(toggle.dataset.browserAuto);
      if (plugin.id === 'kick') plugin.connectSavedChannel();
      else if (plugin.shouldAutoConnect()) plugin.handleConnect();
    });
  }
  if (!isActivityPopoutView) {
    processOAuthCallback(pluginMap).catch((err) => {
      console.error('OAuth processing failed', err);
      updateSessionStatus(err.message || 'OAuth callback handling failed.', 'warn', document.getElementById('source-notice'));
    });
  }
  if (!isActivityPopoutView) {
    window.addEventListener('online', updateSourceCount);
    window.addEventListener('offline', updateSourceCount);
  }
  initReadingControls();
  initMobileNav();

  // A cached setup page can keep the stream ID occupied when the guide
  // opens Lite again. Reattach the same relay if Back restores this page.
  if (!isActivityPopoutView && !isObsDockView && !isStandaloneOverlay) {
    window.addEventListener('pagehide', event => {
      if (!event.persisted || messenger.receivers.size || plugins.some(plugin => plugin.state !== 'idle')) return;
      messenger.ready = false;
      elements.dockFrame.remove();
      window.addEventListener('pageshow', () => document.body.appendChild(elements.dockFrame), { once: true });
    });
  }

  if (!isActivityPopoutView && focusParam === 'activity' && elements.activitySection) {
    window.setTimeout(() => {
      elements.activitySection.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    }, 150);
  }
}


init();
