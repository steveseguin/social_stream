/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 * 2026-12-14: Optional sticker and sound packs for Multi-Alerts.
 */
const ALERT_CATEGORIES = Object.freeze({
  LIKE: 'like',
  FOLLOW: 'follow',
  SUBSCRIPTION: 'subscription',
  DONATION: 'donation',
  PURCHASE: 'purchase',
  BITS: 'bits',
  RAID: 'raid',
  AUCTION: 'auction',
  HYPE: 'hype'
});

const DEFAULT_ALERT_STYLE = 'twitch';
const ILLUSTRATED_PACKS = new Set(['riff-riot', 'kraken-call', 'treasure-crit', 'moon-express', 'honey-rush', 'phantom-waltz']);
const MOTION_ALERT_STYLES = new Set(['instant-photo', 'split-flap', 'pinball', 'koi-pond', 'arc-strike', 'signal-decode', 'afterburn', 'gravity-well', ...ILLUSTRATED_PACKS]);

const ANIMATION_STYLES = new Set(['slidedown', 'slideup', 'pop', 'fade', 'none']);

const CATEGORY_LABELS = Object.freeze({
  [ALERT_CATEGORIES.LIKE]: 'New Like',
  [ALERT_CATEGORIES.FOLLOW]: 'New Follower',
  [ALERT_CATEGORIES.SUBSCRIPTION]: 'New Subscriber',
  [ALERT_CATEGORIES.DONATION]: 'New Donation',
  [ALERT_CATEGORIES.PURCHASE]: 'New Purchase',
  [ALERT_CATEGORIES.BITS]: 'New Cheer',
  [ALERT_CATEGORIES.RAID]: 'Incoming Raid',
  [ALERT_CATEGORIES.AUCTION]: 'Auction Won',
  [ALERT_CATEGORIES.HYPE]: 'Hype Train'
});

const CATEGORY_LABEL_KEYS = Object.freeze({
  [ALERT_CATEGORIES.LIKE]: 'alert-title-new-like',
  [ALERT_CATEGORIES.FOLLOW]: 'alert-title-new-follower',
  [ALERT_CATEGORIES.SUBSCRIPTION]: 'alert-title-new-subscriber',
  [ALERT_CATEGORIES.DONATION]: 'alert-title-new-donation',
  [ALERT_CATEGORIES.PURCHASE]: 'alert-title-new-purchase',
  [ALERT_CATEGORIES.BITS]: 'alert-title-new-cheer',
  [ALERT_CATEGORIES.RAID]: 'alert-title-incoming-raid',
  [ALERT_CATEGORIES.AUCTION]: 'alert-title-auction-won',
  [ALERT_CATEGORIES.HYPE]: 'alert-title-hype-train'
});

const CATEGORY_ACCENTS = Object.freeze({
  [ALERT_CATEGORIES.LIKE]: '#ff68b3',
  [ALERT_CATEGORIES.FOLLOW]: '#ff68b3',
  [ALERT_CATEGORIES.SUBSCRIPTION]: '#8b5cf6',
  [ALERT_CATEGORIES.DONATION]: '#14f195',
  [ALERT_CATEGORIES.PURCHASE]: '#14b8a6',
  [ALERT_CATEGORIES.BITS]: '#38bdf8',
  [ALERT_CATEGORIES.RAID]: '#f59e0b',
  [ALERT_CATEGORIES.AUCTION]: '#fbbf24',
  [ALERT_CATEGORIES.HYPE]: '#f43f5e'
});

const COUNT_EVENTS = new Set([
  'likes_update',
  'viewer_update',
  'viewer_updates',
  'follower_update',
  'subscriber_update',
  'stream_status',
  'ad_break',
  'ad_break_begin',
  'ad_break_end'
]);

const FOLLOW_EVENTS = new Set(['new_follower', 'follow', 'followed']);
const SUBSCRIPTION_EVENTS = new Set([
  'new_subscriber',
  'new-subscriber',
  'subscription_gift',
  'resub',
  'sponsorship',
  'giftpurchase',
  'giftredemption',
  'membermilestone',
  // Deprecated — kept for backward compat with older extension versions
  'subscription',        // → new_subscriber
  'subgift',             // → subscription_gift
  'membership',          // → sponsorship
  'new_member',          // → sponsorship
  'new_membership',      // → sponsorship
  'newmember',           // → sponsorship
  'upgraded_membership', // → resub
  'membership_upgrade',  // → resub
  'membership_milestone',// → membermilestone
  'member_milestone',    // → membermilestone
  'gift_membership',     // → giftpurchase
  'membership_gift',     // → giftpurchase
  'community_gift',      // → giftpurchase
  'new-subscriber'       // StreamElements (hyphenated variant)
]);
const DONATION_EVENTS = new Set([
  'donation',
  'gift',              // TikTok gifts, Kick DOM gifts
  'gift_sent',
  'giftcontribution',
  'giftfunded',
  'gift_message',
  'live_gift',
  'tiktok_gift',
  'title_gifter',
  'top_gifter',
  'superchat',
  'supersticker',
  'thankyou',
  'jeweldonation',
  'tip',
  'support'
]);
const BITS_EVENTS = new Set(['cheer', 'bits']);
const RAID_EVENTS = new Set(['raid', 'host', 'hosting', 'redirect']);
const AUCTION_EVENTS = new Set(['auction_update']);
const HYPE_EVENTS = new Set(['hype_train']);
const AUCTION_WIN_STATUSES = new Set(['won', 'sold', 'winner']);

const EVENT_ALIASES = Object.freeze({
  'channel_subscription_gifts': 'subscription_gift',
  'channel_subscription_gift': 'subscription_gift',
  'channel_subscription_new': 'new_subscriber',
  'channel_subscription_start': 'new_subscriber',
  'channel_subscription': 'new_subscriber',
  'channel_followed': 'new_follower',
  'follower_added': 'new_follower',
  'subscription_gifts': 'subscription_gift',
  'subscription_renewal': 'resub',
  'member_milestone': 'membermilestone',
  'membership_milestone': 'membermilestone',
  'super_chat': 'superchat',
  'superchat': 'superchat',
  'super_sticker': 'supersticker',
  'gift_send': 'gift_sent',
  'gift_sent_to_user': 'gift_sent',
  'gift_message': 'gift',
  'live_gift': 'gift',
  'tiktok_gift': 'gift',
  'title_gifter': 'gift',
  'top_gifter': 'gift',
  'channel_cheer': 'cheer',
  'channel_raid': 'raid',
  'new-subscriber': 'new_subscriber',
  'new_membership': 'sponsorship',
  'new_member': 'sponsorship',
  'membership': 'sponsorship',
  'gift_membership': 'giftpurchase',
  'membership_gift': 'giftpurchase',
  'community_gift': 'giftpurchase',
  'gifted_membership': 'giftredemption',
  'gifted_memberships': 'giftpurchase',
  'upgraded_membership': 'resub',
  'membership_upgrade': 'resub'
});

const KNOWN_SOURCES = new Set([
  'amazon',
  'facebook',
  'instagram',
  'kick',
  'kofi',
  'rumble',
  'streamlabs',
  'tiktok',
  'twitch',
  'whatnot',
  'x',
  'youtube',
  'youtubeshorts'
]);

const SOURCE_LABELS = Object.freeze({
  amazon: 'Amazon Live',
  facebook: 'Facebook',
  instagram: 'Instagram',
  kick: 'Kick',
  kofi: 'Ko-fi',
  rumble: 'Rumble',
  socialstream: 'Social Stream Ninja',
  socialstreamchat: 'NinjaChatter',
  streamlabs: 'Streamlabs',
  tiktok: 'TikTok',
  twitch: 'Twitch',
  whatnot: 'Whatnot',
  x: 'X',
  youtube: 'YouTube',
  youtubeshorts: 'YouTube Shorts'
});

const SOURCE_ALIASES = Object.freeze({
  'ko-fi': 'kofi',
  twitter: 'x',
  'youtube-shorts': 'youtubeshorts',
  'youtube_shorts': 'youtubeshorts'
});

const urlParams = new URLSearchParams(window.location.search);
const spokenTips = urlParams.has('spokentips');
if (urlParams.has('staticart')) document.body.classList.add('static-art');
if (urlParams.get('fontfamily') && window.applyChatOverlayFont) {
  document.body.classList.add('custom-font');
  applyChatOverlayFont(urlParams.get('fontfamily'));
}
const SERVER_EXCLUSIVE_TRANSPORT_VERSION = '3.52.0';
// Transport migration guard: only pages with full server parity may skip the legacy bridge.
var TRANSPORT_CAPABILITIES = {
	serverFeed: true,
	serverTargeted: false,
	upstreamCommands: false,
	customChannel: false,
	legacyBridgeRequired: true,
	legacyBridgeReason: "Alert control commands such as clearAlerts are still sent with sendTargetP2P."
};
function versionAtLeast(value, minimum) {
  const a = String(value || '').split('.');
  const b = String(minimum || '').split('.');
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = parseInt(a[i], 10) || 0;
    const bv = parseInt(b[i], 10) || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return true;
}
// Only feed-carrying server params listed by this page may disable the bridge; server3 alone is command-only.
function hasExclusiveServerTransport(caps) {
    var params = caps && typeof caps.exclusiveServerParams === "object" ? caps.exclusiveServerParams : { server2: true };
    return (params.server === true && urlParams.has("server")) ||
        (params.server2 !== false && urlParams.has("server2")) ||
        (params.server3 === true && urlParams.has("server2") && urlParams.has("server3"));
}
function useServerOnlyTransport() {
	var caps = (typeof TRANSPORT_CAPABILITIES === "object" && TRANSPORT_CAPABILITIES) ? TRANSPORT_CAPABILITIES : {};
	return hasExclusiveServerTransport(caps) &&
		versionAtLeast(urlParams.get('v'), SERVER_EXCLUSIVE_TRANSPORT_VERSION) &&
		caps.serverFeed === true &&
		caps.legacyBridgeRequired !== true &&
		caps.upstreamCommands !== true &&
		caps.customChannel !== true;
}
let translation = {};

const CATEGORY_STYLE_PARAMS = {
  [ALERT_CATEGORIES.LIKE]: 'likestyle',
  [ALERT_CATEGORIES.FOLLOW]: 'followstyle',
  [ALERT_CATEGORIES.SUBSCRIPTION]: 'substyle',
  [ALERT_CATEGORIES.DONATION]: 'donostyle',
  [ALERT_CATEGORIES.PURCHASE]: 'purchasestyle',
  [ALERT_CATEGORIES.BITS]: 'bitsstyle',
  [ALERT_CATEGORIES.RAID]: 'raidstyle',
  [ALERT_CATEGORIES.AUCTION]: 'auctionstyle',
  [ALERT_CATEGORIES.HYPE]: 'hypestyle'
};

const CATEGORY_DISABLE_PARAMS = {
  [ALERT_CATEGORIES.FOLLOW]: 'disablefollows',
  [ALERT_CATEGORIES.SUBSCRIPTION]: 'disablesubs',
  [ALERT_CATEGORIES.DONATION]: 'disabledonos',
  [ALERT_CATEGORIES.PURCHASE]: 'disablepurchases',
  [ALERT_CATEGORIES.BITS]: 'disablebits',
  [ALERT_CATEGORIES.RAID]: 'disableraids'
};

// Opt-in categories: hidden unless the enable param is present in the URL
const CATEGORY_OPT_IN_PARAMS = {
  [ALERT_CATEGORIES.LIKE]: 'likealerts',
  [ALERT_CATEGORIES.AUCTION]: 'auctionwins',
  [ALERT_CATEGORIES.HYPE]: 'hypetrain'
};

const countRoles = ['raidonly', 'resub', 'giftsub', 'paidgift'];

const CATEGORY_SOUND_PARAMS = {
  [ALERT_CATEGORIES.LIKE]: 'likesound',
  [ALERT_CATEGORIES.FOLLOW]: 'followsound',
  [ALERT_CATEGORIES.SUBSCRIPTION]: 'subsound',
  [ALERT_CATEGORIES.DONATION]: 'donosound',
  [ALERT_CATEGORIES.PURCHASE]: 'purchasesound',
  [ALERT_CATEGORIES.BITS]: 'bitssound',
  [ALERT_CATEGORIES.RAID]: 'raidsound',
  [ALERT_CATEGORIES.AUCTION]: 'auctionsound',
  [ALERT_CATEGORIES.HYPE]: 'hypesound',
  raidonly: 'raidonlysound',
  newsub: 'newsubsound',
  resub: 'resubsound',
  giftsub: 'giftsubsound',
  superchat: 'superchatsound',
  supersticker: 'superstickersound',
  paidgift: 'paidgiftsound'
};

const CATEGORY_ACCENT_PARAMS = {
  [ALERT_CATEGORIES.LIKE]: 'likeaccent',
  [ALERT_CATEGORIES.FOLLOW]: 'followaccent',
  [ALERT_CATEGORIES.SUBSCRIPTION]: 'subaccent',
  [ALERT_CATEGORIES.DONATION]: 'donoaccent',
  [ALERT_CATEGORIES.PURCHASE]: 'purchaseaccent',
  [ALERT_CATEGORIES.BITS]: 'bitsaccent',
  [ALERT_CATEGORIES.RAID]: 'raidaccent',
  [ALERT_CATEGORIES.AUCTION]: 'auctionaccent',
  [ALERT_CATEGORIES.HYPE]: 'hypeaccent'
};

const SOURCE_ICON_MAP = {
  amazon: './sources/images/amazon.png',
  facebook: './sources/images/facebook.png',
  instagram: './sources/images/instagram.png',
  kick: './sources/images/kick.png',
  kofi: './sources/images/kofi.png',
  rumble: './sources/images/rumble.png',
  streamlabs: './sources/images/streamlabs.png',
  tiktok: './sources/images/tiktok.png',
  twitch: './sources/images/twitch.png',
  x: './sources/images/x.png',
  youtube: './sources/images/youtube.png',
  youtubeshorts: './sources/images/youtube.png'
};

const settings = readSettings();
let cloudReceipts = null;
if (urlParams.get("cloudack") === "remote" && urlParams.has("server2") && !settings.previewOnly) {
    var receiptRetryMs = 1000;
    var loadReceiptScript = function () {
        var receiptScript = document.createElement("script");
        receiptScript.src = "./shared/utils/cloudReceipts.js";
        receiptScript.onload = function () {
            cloudReceipts = window.createSSNCloudReceipts(settings.roomID, urlParams, function (payload, receipt, moderated) {
                if (!moderated && !payload.delete && !payload.action) handleIncomingPayload(payload);
            }, "Alerts");
        };
        receiptScript.onerror = function () {
            receiptScript.remove();
            setTimeout(loadReceiptScript, receiptRetryMs);
            receiptRetryMs = Math.min(60000, receiptRetryMs * 2);
        };
        document.head.appendChild(receiptScript);
    };
    loadReceiptScript();
}
const recentPayloads = [];
const hypeTrainLevels = {};
let lastAuctionWinSignature = '';
const recentLikeViewers = new Map();
// Overlay Studio moments this alert box plays full-screen: one parked frame per configured link.
const screenEffects = { layer: null, frames: new Map(), sequence: 0 };
// A rule's media can be a full-screen moment from Overlay Studio instead of a picture. Only Overlay Studio's own viewer
// page is accepted (the copy beside this alert box, or the public one), so the alert box never frames another page.
const SCREEN_EFFECT_PAGES = [
  'https://socialstream.ninja/overlays/view.html',
  'https://socialstream.ninja/beta/overlays/view.html',
  'https://beta.socialstream.ninja/overlays/view.html'
];
// Git source ZIPs expand the revision here. Firefox staging supplies its own package marker.
const studioPackageRevision = '$Format:%H$';

// A direct Studio source uses the same event categories, currency conversion and queued player as alert rules.
const studioEffect = parseScreenEffectUrl(urlParams.get('studioeffect'));
const studioSeen = studioEffect ? new Set() : null;
const studioTrigger = studioEffect && (urlParams.get('studiotrigger') ||
  (new URL(studioEffect).searchParams.get('t') === 'cheergems' ? 'bits' : 'donation'));
const studioRelay = studioEffect && SocialStreamLocalServer.getChatRelayConfig(urlParams);
const state = {
  iframe: null,
  socket: null,
  queue: [],
  paused: false,
  muted: false,
  lastAlert: null,
  currentAlert: null,
  currentAlertNode: null,
  alertSequence: 0,
  soundSequence: 0,
  finishSound: null,
  showTimer: null,
  cleanupTimer: null,
  watchdogTimer: null,
  cooldownTimer: null,
  reconnectTimer: null,
  blockedUntil: 0,
  audioContext: null,
  activeOscillator: null,
  activeGain: null,
  lastAudioTime: 0,
  audioKeepAlive: null,
  audioUnlocked: false,
  statusTimer: null
};

const elements = {
  stage: document.getElementById('alert-stage'),
  status: document.getElementById('alert-status'),
  audio: document.getElementById('custom-alert-audio')
};

var alertBoard = null;
applyPagePresentation();
if (settings.stack) {
  document.body.classList.add('stack-alerts');
  document.body.style.setProperty('--stack-gap', settings.stackGap + 'px');
  alertBoard = SSNEventBoard.create({ params: urlParams, container: elements.stage, kind: 'alerts', limit: settings.limit,
    translate: getTranslation,
    category: function (payload) { return inferCategory(payload, true); },
    receive: function (payload) {
      var model = buildAlertViewModel(payload, !alertBoard.isRestoring());
      if (model && !settings.disabledCategories[model.category]) displayStackAlert(model, { silent: alertBoard.isRestoring() });
    },
    replay: function (payload) {
      var row = alertBoard.rows().find(function (item) { return item.payload === payload; });
      var pinned = row && row.pinned; alertBoard.remove(row);
      var model = buildAlertViewModel(payload, true);
      if (model) {
        displayStackAlert(model);
        if (pinned) alertBoard.command({ action: 'eventOverlayControl', surface: 'alerts', board: urlParams.get('board') || 'default', command: 'pin' });
      }
    },
    command: function (command) { controlAlertPlayback(command); },
    expired: function (card) { card.expired = true; },
    cleared: function () { stopActiveAlertSound(); stopScreenEffects(); if (typeof TTS !== 'undefined' && TTS.clearQueue) TTS.clearQueue(); },
    changed: function (rows) { elements.stage.classList.toggle('has-alert', rows.length > 0); }
  });
  alertBoard.restore();
}
if (urlParams.has('demo')) {
  SSNEventBoard.samples().forEach(function (payload) { handlePreviewMessage({ __multiAlertsPreviewEnvelope: true, payload: payload, silent: true, quiet: true }); });
}
attachWindowListeners();
attachAudioUnlockListeners();
if (settings.previewOnly) {
  updateStatus('Preview ready');
  if (spokenTips) {
    document.addEventListener('DOMContentLoaded', function () {
      handlePreviewMessage({
        type: 'ninjabacker', platform: 'ninjabacker', chatname: 'Casey', textonly: true,
        hasDonation: '$5.00', donoValue: 5, chatmessage: getTranslation('money-spoken-tip-example', 'Will you play the new map tonight?')
      });
    });
  }
}

if (!settings.previewOnly && settings.roomID) {
  if (!studioEffect || (studioRelay.in === 4 && studioTrigger !== 'firstchat')) {
    SSNOverlayControl.connect(urlParams, settings.roomID, "alerts", handleIncomingPayload, { studioEvents: !!studioEffect });
  }
  if (studioEffect && studioTrigger === 'like' && studioRelay.enabled) {
    // On a relay, single likes travel as a control packet for the reactions overlay, not on the chat channel.
    SSNOverlayControl.connect(urlParams, settings.roomID, "reactions", function (data) {
      if (SSNOverlayControl.accept(data, "reactions")) handleIncomingPayload(data);
    });
  }
  if (studioEffect ? !studioRelay.enabled : !settings.useServerOnlyTransport) {
    setupBridgeIframe();
  }
  if (studioEffect ? studioRelay.enabled : settings.useSocket) {
    setupSocket();
  }
}

if (window.obsstudio) {
  startAudioKeepAlive();
} else {
  primeAudioPipeline();
}

function log(...args) {
  if (settings.debug) {
    console.log('[multi-alerts]', ...args);
  }
}

function normalizeText(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function normalizeKey(value) {
  return normalizeText(value).toLowerCase();
}

function normalizeCssToken(value) {
  return normalizeKey(value).replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'unknown';
}

function pickFirstText(candidates) {
  for (const candidate of candidates) {
    const normalized = normalizeText(candidate);
    if (normalized) {
      return normalized;
    }
  }
  return '';
}

function pickNameFromValue(value) {
  if (!value) {
    return '';
  }
  if (typeof value !== 'object') {
    return normalizeText(value);
  }
  return pickFirstText([
    value.nickname,
    value.displayName,
    value.display_name,
    value.uniqueId,
    value.unique_id,
    value.username,
    value.userName,
    value.name
  ]);
}

function getTranslation(key, fallback = '') {
  try {
    if (translation && translation.innerHTML && Object.prototype.hasOwnProperty.call(translation.innerHTML, key)) {
      return translation.innerHTML[key];
    }
    if (translation && translation.miscellaneous && Object.prototype.hasOwnProperty.call(translation.miscellaneous, key)) {
      return translation.miscellaneous[key];
    }
  } catch (_) {}
  return fallback || key.replace(/-/g, ' ');
}

function formatTranslation(key, fallback, values = {}) {
  let template = getTranslation(key, fallback);
  Object.keys(values).forEach((valueKey) => {
    const replacement = values[valueKey] == null ? '' : String(values[valueKey]);
    template = template.replace(new RegExp(`\\{${valueKey}\\}`, 'g'), () => replacement);
  });
  return template;
}

function getCategoryLabel(category) {
  if (spokenTips && category === ALERT_CATEGORIES.DONATION) return getTranslation('alert-title-new-tip', 'New Tip');
  return getTranslation(CATEGORY_LABEL_KEYS[category] || 'alert-title-new-alert', CATEGORY_LABELS[category] || 'New Alert');
}

async function loadTranslationFromUrl() {
  const lang = normalizeText(urlParams.get('ln') || urlParams.get('lang') || urlParams.get('language')).replace(/_/g, '-');
  if (!lang) {
    return;
  }
  try {
    const response = await fetch(`./translations/${encodeURIComponent(lang)}.json`, { cache: 'no-store' });
    if (response.ok) {
      translation = await response.json();
      if (alertBoard) alertBoard.translateControls();
    }
  } catch (error) {
    log('translation load failed', error);
  }
}

loadTranslationFromUrl();

function normalizeEventKey(value) {
  const normalized = normalizeKey(value).replace(/[.\s]+/g, '_');
  if (!normalized || normalized === 'false') {
    return '';
  }
  return EVENT_ALIASES[normalized] || normalized;
}

function normalizeSourceKey(value) {
  const normalized = normalizeKey(value);
  if (!normalized) {
    return '';
  }
  return SOURCE_ALIASES[normalized] || normalized;
}

function parseSourceListParam(name) {
  const rawValue = normalizeText(urlParams.get(name));
  if (!rawValue) {
    return new Set();
  }
  return new Set(
    rawValue
      .split(',')
      .map((entry) => normalizeSourceKey(entry))
      .filter(Boolean)
  );
}

function normalizeSourceMatchValue(value) {
  return normalizeText(value).replace(/\s+/g, ' ');
}

function normalizeSourceMatchKey(value) {
  const normalized = normalizeSourceMatchValue(value);
  return normalized ? normalized.toLowerCase() : '';
}

function parseSourceMatchListParam(name, aliases = []) {
  const values = [name].concat(aliases);
  const matches = new Set();

  values.forEach((paramName) => {
    const rawValue = normalizeText(urlParams.get(paramName));
    if (!rawValue) {
      return;
    }
    rawValue
      .split(',')
      .forEach((entry) => {
        const exact = normalizeSourceMatchValue(entry);
        const loose = normalizeSourceMatchKey(entry);
        if (!exact) {
          return;
        }
        matches.add(exact);
        if (loose && loose !== exact) {
          matches.add(loose);
        }
      });
  });

  return matches;
}

function humanizeKey(value) {
  const normalized = normalizeKey(value).replace(/[_-]+/g, ' ');
  if (!normalized) {
    return 'Social Stream Ninja';
  }
  return normalized.replace(/\b\w/g, (char) => char.toUpperCase());
}

function createAvatarDataUri(label, bgColor, textColor = '#ffffff') {
  const seed = normalizeText(label) || 'SS';
  const initials = seed
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'SS';
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">',
    `<rect width="128" height="128" rx="64" fill="${bgColor}"/>`,
    `<text x="64" y="76" text-anchor="middle" font-family="Arial, sans-serif" font-size="46" font-weight="700" fill="${textColor}">${initials}</text>`,
    '</svg>'
  ].join('');
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function createMediaPreviewDataUri(label, bgColor) {
  const safeLabel = normalizeText(label).slice(0, 18) || 'Alert';
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">',
    '<defs>',
    `<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">`,
    `<stop offset="0%" stop-color="${bgColor}" stop-opacity="0.95"/>`,
    '<stop offset="100%" stop-color="#04070d" stop-opacity="1"/>',
    '</linearGradient>',
    '</defs>',
    '<rect width="320" height="180" rx="22" fill="url(#bg)"/>',
    '<circle cx="56" cy="48" r="18" fill="rgba(255,255,255,0.18)"/>',
    '<circle cx="108" cy="124" r="26" fill="rgba(255,255,255,0.12)"/>',
    '<path d="M242 42l34 18v30l-34 18-34-18V60z" fill="rgba(255,255,255,0.16)"/>',
    '<rect x="28" y="122" width="126" height="14" rx="7" fill="rgba(255,255,255,0.18)"/>',
    '<rect x="28" y="144" width="176" height="10" rx="5" fill="rgba(255,255,255,0.12)"/>',
    `<text x="214" y="138" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="#ffffff">${safeLabel}</text>`,
    '</svg>'
  ].join('');
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function pickSourceKey(payload = {}) {
  if (payload.meta?.platform === 'streamlabs') return 'streamlabs';
  const directPlatform = normalizeSourceKey(payload.platform);
  if (directPlatform) return directPlatform;

  const payloadType = normalizeSourceKey(payload.type);
  if (KNOWN_SOURCES.has(payloadType)) {
    return payloadType;
  }

  const metaCandidates = [
    payload.meta?.sourcePlatform,
    payload.meta?.platform,
    payload.meta?.source,
    payload.meta?.provider
  ];

  for (const candidate of metaCandidates) {
    const normalized = normalizeSourceKey(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return payloadType || '';
}

function pickEventKey(payload = {}) {
  const directEvent = normalizeEventKey(payload.event);
  if (directEvent === 'subscribe' && payload.type === 'tiktok') return 'new_subscriber';
  // Streamlabs reports the number of gifted memberships on the announcement only.
  if (directEvent === 'gift' && payload.type === 'streamlabs' && payload.membership !== 'gift_recipient' &&
      payload.donoValue == null && streamlabsWidgetCount(payload.meta?.count)) {
    return 'subscription_gift';
  }
  if (directEvent) return directEvent;

  const payloadType = normalizeEventKey(payload.type);
  if (payloadType && !KNOWN_SOURCES.has(payloadType)) {
    return payloadType;
  }

  const metaCandidates = [
    payload.eventType,
    payload.rawType,
    payload.alertType,
    payload.meta?.event,
    payload.meta?.eventType,
    payload.meta?.originalEventType,
    payload.meta?.rawType,
    payload.meta?.alertType,
    payload.meta?.eventName
  ];

  for (const candidate of metaCandidates) {
    const normalized = normalizeEventKey(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return '';
}

function pickDonationLabel(payload = {}) {
  const directLabel = pickFirstText([
    payload.hasDonation,
    payload.donation,
    payload.meta?.hasDonation,
    payload.meta?.donation
  ]);
  if (directLabel) {
    return directLabel;
  }

  const giftName = pickGiftName(payload);
  if (!giftName) {
    return '';
  }

  const giftCount = pickGiftCount(payload);
  return giftCount > 1 ? `${giftName} x${giftCount}` : giftName;
}

function pickTikTokGiftStreakId(payload = {}) {
  if (normalizeText(payload.type).toLowerCase() !== 'tiktok') {
    return '';
  }
  return normalizeText(payload.meta?.tiktokGiftStreakId);
}

function buildRecentPayloadSignature(payload = {}) {
  const tikTokGiftStreakId = pickTikTokGiftStreakId(payload);
  if (tikTokGiftStreakId) {
    return [
      'tiktok-gift-streak',
      tikTokGiftStreakId,
      normalizeText(payload.meta?.tiktokGiftCount),
      pickDonationLabel(payload),
      payload.meta?.repeatEnd === true
    ].join('|');
  }

  const eventKey = pickEventKey(payload);
  const webhookId = normalizeText(payload.meta?.webhookId);
  if (webhookId) {
    return ['webhook', pickSourceKey(payload), webhookId].join('|');
  }
  if (isGiftEventKey(eventKey)) {
    return [
      'gift',
      pickSourceKey(payload),
      pickActorName(payload),
      pickGiftRecipient(payload),
      pickGiftName(payload),
      normalizeText(payload.contentimg || payload.contentImage || payload.meta?.contentimg || payload.meta?.mediaUrl),
      normalizeGiftSignatureText(payload.chatmessage)
    ].join('|');
  }

  return [
    eventKey,
    pickSourceKey(payload),
    normalizeText(payload.chatname),
    normalizeText(payload.chatmessage),
    pickDonationLabel(payload),
    normalizeText(payload.membership),
    normalizeText(payload.contentimg),
    normalizeText(payload.id || payload.meta?.eventId || payload.meta?.id),
    normalizeText(payload.meta?.status),
    normalizeText(payload.meta?.level)
  ].join('|');
}

function normalizeGiftSignatureText(value) {
  return normalizeText(value)
    .replace(/\s*[x\u00d7]\s*\d+\b/gi, '')
    .replace(/\b\d+\s*(coins?|gifts?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isDuplicateAlertPayload(payload = {}) {
  const now = Date.now();
  const signature = buildRecentPayloadSignature(payload);
  // Standard capture carries the native message ID in meta. The Kick WebSocket
  // source sends a string transaction/delivery ID; SSN assigns numeric IDs.
  let kickGiftId = '';
  let idField = 'kickMessageId';
  if (payload.type === 'kick' && payload.event === 'gift' && pickSourceKey(payload) === 'kick' && !payload.meta?.webhookId) {
    kickGiftId = normalizeText(payload.meta?.messageId);
    if (!kickGiftId && payload.meta?.eventType === 'kicks.gifted' && typeof payload.id === 'string') {
      idField = 'kickTransactionId';
      kickGiftId = payload.id.trim();
    }
  }
  let index;

  for (index = recentPayloads.length - 1; index >= 0; index -= 1) {
    if (recentPayloads[index].expiresAt <= now) {
      recentPayloads.splice(index, 1);
    }
  }

  if (kickGiftId && recentPayloads.some(recent => recent[idField] === kickGiftId)) return true;
  for (index = 0; index < recentPayloads.length; index += 1) {
    const recent = recentPayloads[index];
    if (recent.signature === signature && !(kickGiftId && recent[idField])) {
      if (kickGiftId) recent[idField] = kickGiftId;
      return true;
    }
  }

  const entry = { signature, expiresAt: now + 2500 };
  if (kickGiftId) entry[idField] = kickGiftId;
  recentPayloads.push(entry);

  return false;
}

function pickGiftActorName(payload = {}) {
  const candidates = [
    payload.gifter,
    payload.gifterName,
    payload.senderName,
    payload.fromUser,
    payload.from,
    payload.meta?.gifter,
    payload.meta?.gifterName,
    payload.meta?.senderName,
    payload.meta?.fromUser,
    payload.meta?.from,
    payload.raw?.gifter,
    payload.raw?.sender,
    payload.raw?.user,
    payload.raw?.fromUser,
    payload.raw?.from_user
  ];
  for (const candidate of candidates) {
    const normalized = pickNameFromValue(candidate);
    if (normalized) {
      return normalized;
    }
  }
  return '';
}

function pickGiftRecipient(payload = {}) {
  const candidates = [
    payload.recipient,
    payload.recipientName,
    payload.giftRecipient,
    payload.giftRecipientName,
    payload.receiver,
    payload.receiverName,
    payload.targetUser,
    payload.targetUsername,
    payload.toUser,
    payload.to_user,
    payload.meta?.recipient,
    payload.meta?.recipientName,
    payload.meta?.giftRecipient,
    payload.meta?.giftRecipientName,
    payload.meta?.receiver,
    payload.meta?.receiverName,
    payload.meta?.targetUser,
    payload.meta?.targetUsername,
    payload.meta?.toUser,
    payload.meta?.to_user,
    payload.raw?.recipient,
    payload.raw?.recipientName,
    payload.raw?.giftRecipient,
    payload.raw?.giftRecipientName,
    payload.raw?.receiver,
    payload.raw?.receiverName,
    payload.raw?.targetUser,
    payload.raw?.targetUsername,
    payload.raw?.toUser,
    payload.raw?.to_user
  ];
  for (const candidate of candidates) {
    const normalized = pickNameFromValue(candidate);
    if (normalized) {
      return normalized;
    }
  }
  return '';
}

function pickGiftTitleGifter(payload = {}) {
  const explicitLabel = pickFirstText([
    payload.titleGifter,
    payload.title_gifter,
    payload.gifterTitle,
    payload.gifter_title,
    payload.topGifter,
    payload.top_gifter,
    payload.topGifterTitle,
    payload.top_gifter_title,
    payload.meta?.titleGifter,
    payload.meta?.title_gifter,
    payload.meta?.gifterTitle,
    payload.meta?.gifter_title,
    payload.meta?.topGifter,
    payload.meta?.top_gifter,
    payload.meta?.topGifterTitle,
    payload.meta?.top_gifter_title,
    payload.raw?.titleGifter,
    payload.raw?.title_gifter,
    payload.raw?.gifterTitle,
    payload.raw?.gifter_title,
    payload.raw?.topGifter,
    payload.raw?.top_gifter,
    payload.raw?.topGifterTitle,
    payload.raw?.top_gifter_title
  ]);
  if (explicitLabel) {
    return explicitLabel;
  }

  const rankCandidates = [
    payload.topGifterRank,
    payload.top_gifter_rank,
    payload.meta?.topGifterRank,
    payload.meta?.top_gifter_rank,
    payload.raw?.topGifterRank,
    payload.raw?.top_gifter_rank
  ];
  for (const candidate of rankCandidates) {
    const rank = Number(candidate);
    if (Number.isFinite(rank) && rank > 0) {
      return `Top gifter #${Math.floor(rank)}`;
    }
  }
  return '';
}

function pickGiftName(payload = {}) {
  const gift = payload.gift || payload.extendedGiftInfo || payload.extended_gift_info || {};
  const metaGift = payload.meta?.gift || payload.meta?.extendedGiftInfo || payload.meta?.extended_gift_info || {};
  const rawGift = payload.raw?.gift || payload.raw?.extendedGiftInfo || payload.raw?.extended_gift_info || {};
  return pickFirstText([
    payload.giftName,
    payload.gift_name,
    payload.giftTitle,
    payload.gift_title,
    payload.title,
    payload.meta?.giftName,
    payload.meta?.gift_name,
    payload.meta?.giftTitle,
    payload.meta?.gift_title,
    payload.meta?.title,
    gift.giftName,
    gift.gift_name,
    gift.name,
    gift.title,
    metaGift.giftName,
    metaGift.gift_name,
    metaGift.name,
    metaGift.title,
    rawGift.giftName,
    rawGift.gift_name,
    rawGift.name,
    rawGift.title
  ]);
}

function pickGiftCount(payload = {}) {
  const gift = payload.gift || payload.extendedGiftInfo || payload.extended_gift_info || {};
  const metaGift = payload.meta?.gift || payload.meta?.extendedGiftInfo || payload.meta?.extended_gift_info || {};
  const rawGift = payload.raw?.gift || payload.raw?.extendedGiftInfo || payload.raw?.extended_gift_info || {};
  const candidates = [
    payload.event === 'giftpurchase' && payload.giftCount,
    payload.repeatCount,
    payload.repeat_count,
    payload.combo,
    payload.count,
    payload.quantity,
    payload.meta?.repeatCount,
    payload.meta?.repeat_count,
    payload.meta?.comboCount,
    payload.meta?.combo_count,
    payload.meta?.groupCount,
    payload.meta?.group_count,
    payload.meta?.count,
    payload.meta?.quantity,
    gift.repeatCount,
    gift.repeat_count,
    gift.combo,
    gift.count,
    gift.quantity,
    metaGift.repeatCount,
    metaGift.repeat_count,
    metaGift.combo,
    metaGift.count,
    metaGift.quantity,
    rawGift.repeatCount,
    rawGift.repeat_count,
    rawGift.combo,
    rawGift.count,
    rawGift.quantity
  ];
  for (const candidate of candidates) {
    const numberValue = Number(candidate);
    if (Number.isFinite(numberValue) && numberValue > 1) {
      return numberValue;
    }
  }
  return 1;
}

function isGiftEventKey(eventKey) {
  return eventKey === 'gift' ||
    eventKey === 'gift_sent' ||
    eventKey === 'giftpurchase' ||
    eventKey === 'giftredemption' ||
    eventKey === 'subscription_gift';
}

function isSuperChatEventKey(eventKey) {
  return eventKey === 'superchat';
}

function pickActorName(payload = {}) {
  if (isGiftEventKey(pickEventKey(payload))) {
    const giftActor = pickGiftActorName(payload);
    if (giftActor) {
      return giftActor;
    }
  }

  const candidates = [
    payload.chatname,
    payload.meta?.supporter,
    payload.meta?.fromLogin,
    payload.meta?.from,
    payload.meta?.username,
    payload.meta?.displayName,
    payload.sourceName
  ];
  for (const candidate of candidates) {
    const normalized = normalizeText(candidate);
    if (normalized) {
      return normalized;
    }
  }
  return 'Someone';
}

function pickSubtitle(payload = {}) {
  return normalizeText(
    payload.subtitle ||
      payload.membership ||
      payload.title ||
      payload.meta?.plan ||
      payload.meta?.level
  );
}

function buildAlertSubtitle(category, payload = {}, eventKey = '', actor = '') {
  // The purchase headline already names the item.
  if (eventKey === 'purchase') return '';
  if (category === ALERT_CATEGORIES.AUCTION) {
    return pickFirstText([
      payload.meta?.bidsText,
      Number(payload.meta?.bids) > 0 ? `${payload.meta.bids} bids` : ''
    ]);
  }
  if (category === ALERT_CATEGORIES.HYPE) {
    const hypeParts = [];
    if (payload.meta?.isSharedTrain) {
      hypeParts.push(getTranslation('alert-shared-hype-train', 'Shared Hype Train'));
    }
    const trainType = normalizeKey(payload.meta?.trainType);
    if (trainType && trainType !== 'regular') {
      hypeParts.push(formatTranslation('alert-train-type', '{type} Train', { type: humanizeKey(trainType) }));
    }
    return hypeParts.join(' - ');
  }

  const parts = [];
  const baseSubtitle = pickSubtitle(payload);
  if (baseSubtitle) {
    parts.push(baseSubtitle);
  }

  if (category === ALERT_CATEGORIES.DONATION && isGiftEventKey(eventKey)) {
    const recipient = pickGiftRecipient(payload);
    const recipientKey = normalizeKey(recipient);
    const actorKey = normalizeKey(actor);
    if (recipient && recipientKey !== actorKey && !normalizeKey(parts.join(' ')).includes(recipientKey)) {
      parts.push(formatTranslation('alert-gift-recipient', 'To {recipient}', { recipient }));
    }

    const titleGifter = pickGiftTitleGifter(payload);
    if (titleGifter && !normalizeKey(parts.join(' ')).includes(normalizeKey(titleGifter))) {
      parts.push(titleGifter);
    }
  }

  return parts.join(' - ');
}

function pickAuctionWinnerName(payload = {}) {
  const meta = payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  return pickFirstText([
    meta.winnerName,
    meta.winner,
    meta.bidder,
    payload.chatname
  ]);
}

function pickAuctionPriceLabel(payload = {}) {
  const meta = payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  const priceText = pickFirstText([meta.priceText, meta.price, meta.soldPrice]);
  return priceText;
}

function isAuctionWinPayload(payload = {}, displayOnly = false) {
  const meta = payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  const status = normalizeKey(meta.status);
  const statusText = normalizeKey(meta.statusText);
  const isWin = AUCTION_WIN_STATUSES.has(status) || /\b(won|sold)\b/.test(statusText);
  if (!isWin) {
    return false;
  }
  if (displayOnly) return true;
  const signature = [
    normalizeText(meta.id),
    normalizeText(meta.title),
    pickAuctionWinnerName(payload),
    normalizeText(meta.priceText || meta.price)
  ].join('|');
  if (signature === lastAuctionWinSignature) {
    return false;
  }
  lastAuctionWinSignature = signature;
  return true;
}

function pickHypeLevel(payload = {}) {
  const level = Number(payload.meta?.level);
  return Number.isFinite(level) && level > 0 ? Math.floor(level) : 0;
}

function shouldAlertHypeTrain(payload = {}, displayOnly = false) {
  const meta = payload.meta && typeof payload.meta === 'object' ? payload.meta : {};
  const trainId = normalizeText(meta.id) || `${pickSourceKey(payload)}-train`;
  const phase = normalizeKey(meta.phase);
  if (phase === 'end') {
    if (!displayOnly) delete hypeTrainLevels[trainId];
    return false;
  }
  const level = pickHypeLevel(payload);
  if (!level) {
    return false;
  }
  if (displayOnly) return true;
  const lastLevel = hypeTrainLevels[trainId] || 0;
  if (level <= lastLevel) {
    return false;
  }
  hypeTrainLevels[trainId] = level;
  return true;
}

function pickViewerCount(payload = {}) {
  const candidates = [
    payload.meta?.viewers,
    payload.meta?.viewerCount,
    payload.meta?.raiders,
    payload.type === 'whatnot' && payload.meta?.numRaiders,
    // Earlier Lite sessions send Twitch counts outside meta.
    payload.type === 'twitch' && payload.event === 'raid' && payload.viewers
  ];
  for (const candidate of candidates) {
    const numberValue = Number(candidate);
    if (Number.isFinite(numberValue) && numberValue > 0) {
      return numberValue;
    }
  }
  return null;
}

function youtubeSubtitleCount(payload) {
  // Lite can supply just the tier name, which may itself start with a number.
  if (!/^youtube(shorts)?$/.test(payload.type) || payload.subtitle === payload.meta?.membership?.levelName) return 0;
  const match = /^(\d+)\s/.exec(normalizeText(payload.subtitle));
  return match ? Number(match[1]) : 0;
}

function pickMembershipMonths(payload) {
  const meta = payload.meta || {};
  const months = meta.cumulativeMonths || meta.months || meta.streakMonths || meta.duration;
  if (months) return Number(months);
  if (payload.type === 'twitch' && payload.event === 'resub') return Number(payload.months) || 0;
  if (/^youtube(shorts)?$/.test(payload.type) && pickEventKey(payload) === 'membermilestone') {
    return Number(meta.membership?.totalMonths || meta.membership?.milestone?.months) || youtubeSubtitleCount(payload);
  }
  return 0;
}

function pickMediaUrl(payload = {}) {
  const candidates = [
    payload.contentimg,
    payload.contentImage,
    payload.meta?.contentimg,
    payload.meta?.mediaUrl,
    payload.meta?.image,
    payload.meta?.gif,
    payload.meta?.giphy,
    payload.meta?.stickerUrl
  ];

  for (const candidate of candidates) {
    const normalized = normalizeText(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return '';
}

function detectMediaType(url) {
  const normalized = normalizeKey(url);
  if (!normalized) {
    return '';
  }
  if (/(\.mp4|\.webm|\.ogg|\.mov|\.m4v)(\?|#|$)/.test(normalized)) {
    return 'video';
  }
  return 'image';
}

// A rule's media can be a full-screen moment from Overlay Studio instead of a picture. Only Overlay Studio's own viewer
function parseScreenEffectUrl(url) {
  const text = normalizeText(url);
  if (!/overlays\/view\.html\?/i.test(text)) return '';
  let parsed;
  let beside;
  try {
    parsed = new URL(text, window.location.href);
    beside = new URL('overlays/view.html', window.location.href);
  } catch (error) { return ''; }
  if (!parsed.searchParams.get('t') || parsed.username || parsed.password) return '';
  const local = parsed.protocol === beside.protocol && parsed.host === beside.host && parsed.pathname === beside.pathname;
  if (!local && SCREEN_EFFECT_PAGES.indexOf(parsed.origin + parsed.pathname) === -1) return '';
  parsed.searchParams.delete('preview');
  parsed.searchParams.set('hosted', '1');
  parsed.hash = '';
  if (local && studioPackageRevision.charAt(0) !== '$' && SCREEN_EFFECT_PAGES.indexOf(parsed.origin + parsed.pathname) === -1) {
    return 'https://socialstream.ninja/beta/overlays/view.html' + parsed.search;
  }
  return parsed.href;
}

function onScreenEffectMessage(event) {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  screenEffects.frames.forEach(function (entry) {
    if (entry.frame.contentWindow !== event.source) return;
    if (entry.origin !== '*' && event.origin !== entry.origin) return;
    if (data.ssoReady) {
      // Also arrives if the frame reloaded: whatever it was playing is gone.
      window.clearTimeout(entry.readyTimer);
      entry.ready = true;
      entry.seconds = Math.min(600, Math.max(0, Number(data.ssoLength) || 0));
      finishScreenEffect(entry);
    } else if (entry.current && data.ssoId === entry.current.id) {
      if (data.ssoDone) finishScreenEffect(entry);
      // It reported how long it runs: allow that and a margin before giving up on hearing that it finished.
      else if (data.ssoPlaying) armScreenEffectTimer(entry, (Math.min(600, Math.max(3, Number(data.ssoPlaying) || 12)) * 2 + 30) * 1000);
    }
  });
}

function postScreenEffect(entry, message) {
  try { entry.frame.contentWindow.postMessage(message, entry.origin); } catch (error) {}
}

function armScreenEffectTimer(entry, delay) {
  window.clearTimeout(entry.timer);
  entry.timer = window.setTimeout(function () { stopScreenEffect(entry); pumpScreenEffect(entry); }, delay);
}

// A play is over (finished, stopped, dropped or never started). Whoever is waiting for it is told once, after the
// current work has finished, so the alert queue is never re-entered from inside these functions.
function endScreenPlay(play) {
  if (!play || play.ended) return;
  play.ended = true;
  const done = play.onend;
  play.onend = null;
  if (done) window.setTimeout(done, 0);
}

// Stops what the frame is playing and puts it away. A parked frame is not rendered, so it costs nothing while idle.
function stopScreenEffect(entry) {
  const play = entry.current;
  if (play) postScreenEffect(entry, { ssoStop: true });
  window.clearTimeout(entry.timer);
  entry.timer = null;
  entry.current = null;
  entry.frame.style.display = 'none';
  endScreenPlay(play);
}

// The moment ended by itself (or its frame reloaded): put it away and play the next one waiting, if any.
function finishScreenEffect(entry) {
  const play = entry.current;
  window.clearTimeout(entry.timer);
  entry.timer = null;
  entry.current = null;
  entry.frame.style.display = 'none';
  endScreenPlay(play);
  pumpScreenEffect(entry);
}

function pumpScreenEffect(entry) {
  if (!entry.ready || entry.current || !entry.queue.length) return;
  entry.current = entry.queue.shift();
  entry.frame.style.display = '';
  armScreenEffectTimer(entry, 90000);
  const message = { ssoPlay: entry.current.values, ssoId: entry.current.id, ssoStudioAlert: !!studioEffect };
  if (Number.isFinite(entry.current.cashValue)) message.ssoDonationUSD = entry.current.cashValue;
  postScreenEffect(entry, message);
}

// A frame that never loads (the site was unreachable when the alert box started) is thrown away, with anything
// waiting on it, so the next matching alert starts a fresh one.
function discardScreenEffectFrame(src, entry) {
  if (screenEffects.frames.get(src) !== entry) return;
  screenEffects.frames.delete(src);
  window.clearTimeout(entry.timer);
  window.clearTimeout(entry.readyTimer);
  const waiting = entry.queue.splice(0);
  const play = entry.current;
  entry.current = null;
  entry.frame.remove();
  endScreenPlay(play);
  waiting.forEach(endScreenPlay);
}

function screenEffectFrame(src) {
  let entry = screenEffects.frames.get(src);
  if (entry) return entry;
  if (!screenEffects.layer) {
    const layer = document.createElement('div');
    layer.id = 'alert-screen-effects';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:-1;pointer-events:none;overflow:hidden;';
    document.body.insertBefore(layer, document.body.firstChild);
    screenEffects.layer = layer;
    window.addEventListener('message', onScreenEffectMessage);
  }
  const frame = document.createElement('iframe');
  frame.setAttribute('tabindex', '-1');
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('allowtransparency', 'true');
  frame.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:transparent;display:none;';
  const address = new URL(src);
  entry = {
    frame: frame,
    // Messages go to, and are accepted from, the viewer page's own site (a page opened from disk has no site to name).
    origin: /^https?:$/.test(address.protocol) ? address.origin : '*',
    ready: false,
    seconds: 0,
    current: null,
    queue: [],
    timer: null,
    readyTimer: null
  };
  frame.src = src;
  screenEffects.layer.appendChild(frame);
  screenEffects.frames.set(src, entry);
  entry.readyTimer = window.setTimeout(function () { if (!entry.ready) discardScreenEffectFrame(src, entry); }, 20000);
  return entry;
}

if (studioEffect) screenEffectFrame(studioEffect);

// The one number a moment can show: raiders for a raid, how many gifts, or months for a returning subscriber.
// 0 when the event has none, so a moment hides its counter instead of showing a made-up figure.
function pickScreenEffectCount(model) {
  const payload = model.payload || {};
  const meta = payload.meta || {};
  if (model.category === ALERT_CATEGORIES.RAID) return Number(model.viewerCount) || 0;
  if (studioEffect && model.category === ALERT_CATEGORIES.HYPE) return pickHypeLevel(payload);
  const giftEvent = /gift/i.test(model.eventKey || '') || /gift/i.test(meta.eventType || '');
  const gifts = Math.max(pickGiftCount(payload), giftEvent ? Number(meta.total) || Number(meta.totalGifted) || 0 : 0);
  if (gifts > 1) return Math.floor(gifts);
  if (studioEffect && model.eventKey === 'giftpurchase' && !payload.giftCount) {
    const count = youtubeSubtitleCount(payload);
    if (count > 1) return count;
  }
  if (model.category === ALERT_CATEGORIES.SUBSCRIPTION && !giftEvent) {
    const months = pickMembershipMonths(payload);
    if (Number.isFinite(months) && months > 1) return Math.floor(months);
  }
  return 0;
}

// Queues the alert's moment and returns its play (null when the alert has none). owner is the alert's card.
function playScreenEffect(model, owner) {
  if (!model || !model.screenEffect) return null;
  const entry = screenEffectFrame(model.screenEffect);
  const play = {
    id: ++screenEffects.sequence,
    owner: owner || null,
    ended: false,
    onend: null,
    values: {
      name: normalizeText(model.actor),
      amount: normalizeText(model.amount),
      count: pickScreenEffectCount(model)
    }
  };
  // Keep the original amount label. Only a paid play carries the value used by the donation filter.
  if (studioEffect ? studioTrigger === 'donation' || studioTrigger === 'bits' : isValueAlertCategory(model.category)) {
    play.cashValue = model.cashValue;
  }
  entry.queue.push(play);
  // A burst of alerts must not leave moments playing long after their cards have gone.
  // A live Studio alert has no card. Paid events wait their turn up to the queue limit; a wave of follows,
  // raids or first-time chatters keeps only about half a minute of the newest names.
  const waiting = !studioEffect ? 2 : ['donation', 'bits', 'subscription', 'giftsub'].includes(studioTrigger) ? settings.maxQueue :
    Math.max(2, Math.floor(30 / (entry.seconds || 8)));
  while (entry.queue.length > waiting) endScreenPlay(entry.queue.shift());
  pumpScreenEffect(entry);
  return play;
}

// Stops every moment, or only the one belonging to one card (a skipped row in a stack).
function stopScreenEffects(owner) {
  screenEffects.frames.forEach(function (entry) {
    const dropped = owner ? entry.queue.filter(function (play) { return play.owner === owner; }) : entry.queue.splice(0);
    if (owner) entry.queue = entry.queue.filter(function (play) { return play.owner !== owner; });
    dropped.forEach(endScreenPlay);
    if (!owner || (entry.current && entry.current.owner === owner)) {
      stopScreenEffect(entry);
      if (owner) pumpScreenEffect(entry);
    }
  });
}

// How long this alert's moment runs, in milliseconds (0 when it has none, or its page has not loaded yet).
function screenEffectDuration(model) {
  const entry = model && model.screenEffect ? screenEffects.frames.get(model.screenEffect) : null;
  return entry && entry.ready ? entry.seconds * 1000 : 0;
}

// Load the configured moments up front, so the first alert is not left waiting for a page load.
settings.alertEffects.forEach(function (effect) { const src = settings.hideMedia ? '' : parseScreenEffectUrl(effect.media); if (src) screenEffectFrame(src); });

function isSourceAllowed(sourceKey) {
  const normalized = normalizeSourceKey(sourceKey);
  if (settings.includeSources.size) {
    if (!(normalized && settings.includeSources.has(normalized))) {
      return false;
    }
  }
  if (normalized && settings.excludeSources.size && settings.excludeSources.has(normalized)) {
    return false;
  }
  return true;
}

function collectSourceMatchKeys(payload = {}) {
  const meta = payload.meta && typeof payload.meta === 'object' ? payload.meta : null;
  return {
    exact: [
      payload.sourceId,
      payload.source_id,
      payload.channelId,
      payload.channel_id,
      payload.videoId,
      payload.videoid,
      meta?.sourceId,
      meta?.source_id,
      meta?.channelId,
      meta?.channel_id,
      meta?.videoId,
      meta?.videoid
    ]
      .map((value) => normalizeSourceMatchValue(value))
      .filter(Boolean),
    loose: [
      payload.sourceName,
      payload.channel,
      meta?.sourceName,
      meta?.channel
    ]
      .map((value) => normalizeSourceMatchKey(value))
      .filter(Boolean)
  };
}

function isSourceMatchAllowed(payload = {}) {
  const sourceMatchKeys = collectSourceMatchKeys(payload);
  if (settings.includeSourceMatches.size) {
    if (
      !sourceMatchKeys.exact.some((key) => settings.includeSourceMatches.has(key)) &&
      !sourceMatchKeys.loose.some((key) => settings.includeSourceMatches.has(key))
    ) {
      return false;
    }
  }
  if (
    settings.excludeSourceMatches.size &&
    (
      sourceMatchKeys.exact.some((key) => settings.excludeSourceMatches.has(key)) ||
      sourceMatchKeys.loose.some((key) => settings.excludeSourceMatches.has(key))
    )
  ) {
    return false;
  }
  return true;
}

function isGenericEventKey(eventKey) {
  return eventKey === 'true' || eventKey === 'event' || eventKey === 'notification' || eventKey === 'system';
}

function inferCategoryFromText(payload = {}) {
  const text = normalizeKey([
    payload.chatmessage,
    payload.title,
    payload.subtitle,
    payload.membership,
    payload.meta?.eventType,
    payload.meta?.rawType,
    payload.meta?.alertType,
    payload.meta?.eventName
  ].join(' ')).replace(/<[^>]*>/g, ' ');

  if (!text) {
    return null;
  }
  if (/\b(raid|raiding|raided|host|hosting|hosted|redirect)\b/.test(text)) {
    return ALERT_CATEGORIES.RAID;
  }
  if (/\b(cheer|cheered|cheering|bits?)\b/.test(text)) {
    return ALERT_CATEGORIES.BITS;
  }
  if (/\b(donation|donated|tip|tipped|support|super_chat|super chat|supersticker|super sticker)\b/.test(text)) {
    return ALERT_CATEGORIES.DONATION;
  }
  if (/\b(sub|subs|subscriber|subscribed|subscription|resub|member|membership|sponsor|sponsorship)\b/.test(text)) {
    return ALERT_CATEGORIES.SUBSCRIPTION;
  }
  if (/\bfollow(?:ed|ing)?\b/.test(text)) {
    return ALERT_CATEGORIES.FOLLOW;
  }
  return null;
}

function inferCategory(payload = {}, displayOnly = false) {
  const eventKey = pickEventKey(payload);
  if (COUNT_EVENTS.has(eventKey)) {
    return null;
  }

  if (eventKey === 'liked' || eventKey === 'like') {
    // A channel name or an aggregate counter does not identify the person who liked.
    const actor = normalizeText(payload.chatname);
    return actor && !/^(someone|viewer|streamlabs alert|anonymous)$/i.test(actor) ? ALERT_CATEGORIES.LIKE : null;
  }

  if (eventKey === 'purchase') return ALERT_CATEGORIES.PURCHASE;

  if (AUCTION_EVENTS.has(eventKey)) {
    return isAuctionWinPayload(payload, displayOnly) ? ALERT_CATEGORIES.AUCTION : null;
  }
  if (HYPE_EVENTS.has(eventKey)) {
    return shouldAlertHypeTrain(payload, displayOnly) ? ALERT_CATEGORIES.HYPE : null;
  }

  const donationLabel = normalizeKey(pickDonationLabel(payload));
  const genericEvent = isGenericEventKey(eventKey);

  if (RAID_EVENTS.has(eventKey)) {
    return ALERT_CATEGORIES.RAID;
  }
  if (BITS_EVENTS.has(eventKey)) {
    return ALERT_CATEGORIES.BITS;
  }
  if (DONATION_EVENTS.has(eventKey)) {
    if (/(^|\s)(bit|bits|cheer|cheers)\b/.test(donationLabel)) {
      return ALERT_CATEGORIES.BITS;
    }
    return ALERT_CATEGORIES.DONATION;
  }
  if (SUBSCRIPTION_EVENTS.has(eventKey)) {
    return ALERT_CATEGORIES.SUBSCRIPTION;
  }
  if (FOLLOW_EVENTS.has(eventKey)) {
    return ALERT_CATEGORIES.FOLLOW;
  }
  if (donationLabel) {
    return /(^|\s)(bit|bits|cheer|cheers)\b/.test(donationLabel)
      ? ALERT_CATEGORIES.BITS
      : ALERT_CATEGORIES.DONATION;
  }
  if (genericEvent) {
    const inferredCategory = inferCategoryFromText(payload);
    if (inferredCategory) {
      return inferredCategory;
    }
  }
  if (!eventKey && normalizeText(payload.membership) && !normalizeText(payload.chatmessage)) {
    return ALERT_CATEGORIES.SUBSCRIPTION;
  }
  return null;
}

function buildHeadline(category, eventKey, actor, amount, viewerCount, payload = {}) {
  if (eventKey === 'giftcontribution') return { lead: actor, tail: amount ? 'contributed ' + amount + ' toward a gift' : 'contributed toward a gift' };
  if (eventKey === 'giftfunded') return { lead: actor, tail: 'fully funded a gift' };
  if (eventKey === 'purchase') return { lead: actor, tail: 'purchased ' + (pickSubtitle(payload) || 'an item') };
  switch (category) {
    case ALERT_CATEGORIES.LIKE:
      return { lead: actor, tail: getTranslation('alert-sent-like', 'sent a like') };
    case ALERT_CATEGORIES.AUCTION:
      return {
        lead: actor,
        tail: amount
          ? formatTranslation('alert-won-auction-for', 'won the auction for {amount}', { amount })
          : getTranslation('alert-won-auction', 'won the auction')
      };
    case ALERT_CATEGORIES.HYPE: {
      const level = pickHypeLevel(payload);
      return {
        lead: actor,
        tail: level
          ? formatTranslation('alert-hype-reached-level', 'reached Level {level}', { level })
          : getTranslation('alert-hype-started', 'has started')
      };
    }
    case ALERT_CATEGORIES.FOLLOW:
      return { lead: actor, tail: getTranslation('alert-just-followed', 'just followed') };
    case ALERT_CATEGORIES.SUBSCRIPTION:
      if (eventKey === 'subscription_gift' || eventKey === 'giftpurchase') {
        return {
          lead: actor,
          tail: amount
            ? formatTranslation('alert-gifted-amount', 'gifted {amount}', { amount })
            : getTranslation('alert-gifted-memberships', 'gifted memberships')
        };
      }
      if (eventKey === 'giftredemption') {
        return { lead: actor, tail: getTranslation('alert-received-gifted-membership', 'received a gifted membership') };
      }
      if (eventKey === 'resub') {
        return { lead: actor, tail: getTranslation('alert-renewed-support', 'renewed their support') };
      }
      if (eventKey === 'membermilestone') {
        return { lead: actor, tail: getTranslation('alert-membership-milestone', 'hit a membership milestone') };
      }
      return { lead: actor, tail: getTranslation('alert-just-subscribed', 'just subscribed') };
    case ALERT_CATEGORIES.DONATION:
      if (isGiftEventKey(eventKey)) {
        return {
          lead: actor,
          tail: amount
            ? formatTranslation('alert-sent-amount', 'sent {amount}', { amount })
            : getTranslation('alert-sent-gift', 'sent a gift')
        };
      }
      return {
        lead: actor,
        tail: amount
          ? formatTranslation('alert-sent-amount', 'sent {amount}', { amount })
          : getTranslation('alert-sent-support', 'sent support')
      };
    case ALERT_CATEGORIES.BITS:
      return {
        lead: actor,
        tail: amount
          ? formatTranslation('alert-cheered-amount', 'cheered {amount}', { amount })
          : getTranslation('alert-cheered', 'cheered')
      };
    case ALERT_CATEGORIES.RAID:
      return {
        lead: actor,
        tail: viewerCount
          ? formatTranslation('alert-raiding-with-viewers', 'is raiding with {viewers} viewers', { viewers: viewerCount })
          : getTranslation('alert-is-raiding', 'is raiding')
      };
    default:
      return { lead: actor, tail: getTranslation('alert-triggered', 'triggered an alert') };
  }
}

function buildTitle(category, eventKey) {
  if (eventKey === 'giftcontribution') return 'Gift Contribution';
  if (eventKey === 'giftfunded') return 'Gift Fully Funded';
  if (category === ALERT_CATEGORIES.DONATION && isGiftEventKey(eventKey)) {
    return getTranslation('alert-title-new-gift', 'New Gift');
  }
  if (category === ALERT_CATEGORIES.DONATION && isSuperChatEventKey(eventKey)) {
    return getTranslation('alert-title-new-super-chat', 'New Super Chat');
  }
  return getCategoryLabel(category) || getTranslation('alert-title-new-alert', 'New Alert');
}

function buildBodyText(category, payload, viewerCount, format = {}) {
  const eventKey = pickEventKey(payload);
  const rawMessage = normalizeText(payload.chatmessage);
  format.isHTML = false;
  if (category === ALERT_CATEGORIES.LIKE) return '';
  function chatBody() {
    // Only an HTML-mode chatmessage sets isHTML; plain chat and generated labels stay literal strings for textContent, without HTML filtering.
    format.isHTML = !payload.textonly;
    return rawMessage;
  }
  const subtitle = pickSubtitle(payload);
  if (eventKey === 'purchase') return rawMessage && rawMessage !== subtitle ? chatBody() : '';
  if (eventKey === 'giftfunded' || eventKey === 'giftcontribution') return rawMessage ? chatBody() : subtitle;

  if (category === ALERT_CATEGORIES.AUCTION) {
    const itemTitle = normalizeText(payload.meta?.title);
    if (itemTitle) {
      return itemTitle;
    }
    return normalizeText(payload.meta?.statusText) || getTranslation('alert-auction-closed', 'The auction just closed.');
  }
  if (category === ALERT_CATEGORIES.HYPE) {
    const progress = Number(payload.meta?.progress);
    const goal = Number(payload.meta?.goal);
    if (Number.isFinite(progress) && Number.isFinite(goal) && goal > 0) {
      return formatTranslation('alert-hype-progress', '{progress} / {goal} toward the next level', { progress, goal });
    }
    return getTranslation('alert-hype-rolling', 'The hype train is rolling!');
  }
  if (category === ALERT_CATEGORIES.RAID && viewerCount) {
    return rawMessage ? chatBody() : formatTranslation('alert-welcome-raid-from', 'Welcome the raid from {name}.', {
      name: pickActorName(payload)
    });
  }
  if (category === ALERT_CATEGORIES.DONATION) {
    if (isGiftEventKey(eventKey)) {
      if (rawMessage) {
        return chatBody();
      }
      const recipient = pickGiftRecipient(payload);
      if (recipient) {
        return formatTranslation('alert-gift-sent-to', 'Gift sent to {recipient}.', { recipient });
      }
      return getTranslation('alert-gift-landed', 'A gift just landed.');
    }
    return rawMessage ? chatBody() : getTranslation('alert-thanks-support', 'Thank you for the support!');
  }
  if (category === ALERT_CATEGORIES.BITS) {
    return rawMessage ? chatBody() : getTranslation('alert-hype-meter', 'The hype meter just moved.');
  }
  if (category === ALERT_CATEGORIES.SUBSCRIPTION) {
    if (rawMessage) {
      return chatBody();
    }
    if (subtitle) {
      return subtitle;
    }
    if (eventKey === 'giftpurchase' || eventKey === 'subscription_gift') {
      return getTranslation('alert-gift-support', 'Gift support is rolling in.');
    }
    return getTranslation('alert-new-supporter', 'A new supporter joined the stream.');
  }
  if (category === ALERT_CATEGORIES.FOLLOW) {
    return subtitle || (rawMessage ? chatBody() : getTranslation('alert-thanks-community', 'Thanks for joining the community.'));
  }
  return rawMessage ? chatBody() : subtitle;
}

function buildAlertViewModel(payload = {}, displayOnly = false) {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  if (spokenTips && (payload.type !== 'ninjabacker' || !payload.hasDonation || payload.private ||
      payload.filtered || payload.isTest || payload.testMode || payload.delete)) return null;

  // Board replay, resume, and layout checks must not consume live-event history again.
  const category = inferCategory(payload, displayOnly);
  if (!category) {
    return null;
  }

  const eventKey = pickEventKey(payload);
  const sourceKey = pickSourceKey(payload);
  if (!isSourceAllowed(sourceKey)) {
    return null;
  }
  if (!isSourceMatchAllowed(payload)) {
    return null;
  }
  const sourceLabel = SOURCE_LABELS[sourceKey] || humanizeKey(sourceKey);
  let actor = pickActorName(payload);
  let amount = pickDonationLabel(payload);
  if (category === ALERT_CATEGORIES.AUCTION) {
    actor = pickAuctionWinnerName(payload) || actor;
    amount = pickAuctionPriceLabel(payload);
  } else if (category === ALERT_CATEGORIES.HYPE) {
    actor = getTranslation('alert-hype-train', 'Hype Train');
  }
  const subtitle = buildAlertSubtitle(category, payload, eventKey, actor);
  const viewerCount = pickViewerCount(payload);
  let mediaUrl = pickMediaUrl(payload);
  const cashValue = pickCashValue(payload, amount, sourceKey);
  if (isValueAlertCategory(category) && settings.minDonationValue > 0 && cashValue < settings.minDonationValue) {
    log('value alert skipped below minimum', { amount, cashValue, minimum: settings.minDonationValue, payload });
    return null;
  }
  const headline = buildHeadline(category, eventKey, actor, amount, viewerCount, payload);
  const bodyFormat = {};
  const bodyText = spokenTips && !payload.chatmessage ? '' : buildBodyText(category, payload, viewerCount, bodyFormat);
  const soundRole = alertSoundRole(category, eventKey, payload);
  const effect = matchAlertEffect(category, payload, amount, sourceKey, soundRole);
  // An explicit effect or non-default preset keeps its existing presentation.
  const packEvent = settings.alertPack && !effect && settings.styles[category] === DEFAULT_ALERT_STYLE
    ? SSNAlertPacks.match(settings.alertPack, category, cashValue, payload, /gift/i.test(eventKey) ? pickGiftName(payload) : '') : null;
  const screenEffect = effect && !settings.hideMedia ? parseScreenEffectUrl(effect.media) : '';
  if (effect && effect.media && !parseScreenEffectUrl(effect.media)) mediaUrl = effect.media;

  return {
    category,
    eventKey,
    sourceKey,
    sourceLabel,
    title: buildTitle(category, eventKey),
    accent: resolveAccent(category, sourceKey),
    actor,
    amount,
    cashValue,
    packEvent,
    soundRole,
    effectSound: effect ? effect.sound : '',
    giftMilestone: effect && effect.category === 'paidgift' && effect.min > 1 && effect.sound ? effect : null,
    screenEffect,
    subtitle,
    bodyText,
    bodyIsHTML: bodyFormat.isHTML,
    headlineLead: headline.lead,
    headlineTail: headline.tail,
    avatar: normalizeText(payload.chatimg),
    mediaUrl,
    mediaType: detectMediaType(mediaUrl),
    viewerCount,
    payload
  };
}

const MOCK_USERS = [
  { name: 'Jess', img: './media/user1.jpg' },
  { name: 'Markus', img: './media/user2.jpg' },
  { name: 'Priya', img: './media/user3.jpg' },
  { name: 'CaptainSquawk', img: './media/user5.jpg' },
  { name: 'Ava', img: './media/user4.png' }
];

function pickMockUser(category) {
  const index = ({
    [ALERT_CATEGORIES.FOLLOW]: 0,
    [ALERT_CATEGORIES.SUBSCRIPTION]: 1,
    [ALERT_CATEGORIES.DONATION]: 2,
    [ALERT_CATEGORIES.BITS]: 4,
    [ALERT_CATEGORIES.RAID]: 3,
    [ALERT_CATEGORIES.AUCTION]: 2,
    [ALERT_CATEGORIES.HYPE]: 1
  })[category] ?? 0;
  return MOCK_USERS[index];
}

function createMockAlertPayload(category, overrides = {}) {
  const mock = pickMockUser(category);
  const baseName = overrides.chatname || mock.name;
  const baseImg = overrides.chatimg || mock.img;
  const previewSourceKey = normalizeSourceKey(overrides.platform || overrides.type || 'twitch');
  const accent = resolveAccent(category, previewSourceKey);
  const common = {
    type: 'twitch',
    platform: 'twitch',
    chatname: baseName,
    chatimg: baseImg,
    timestamp: Date.now(),
    meta: {}
  };

  let payload;
  switch (category) {
    case 'cheers-kicks': {
      const kick = previewSourceKey === 'kick';
      const unit = kick ? 'KICKs' : 'bits';
      const unitValue = convertToUSD('1 ' + unit, previewSourceKey);
      const count = Number.isFinite(overrides.donoValue) ? Math.round(overrides.donoValue / unitValue) : 100;
      payload = {
        ...common,
        event: kick ? 'gift' : 'cheer',
        hasDonation: count + ' ' + unit,
        chatmessage: kick ? 'Sent a KICKs gift' : 'Cheered'
      };
      break;
    }
    case ALERT_CATEGORIES.LIKE:
      payload = { ...common, event: 'liked', chatmessage: 'liked the stream' };
      break;
    case ALERT_CATEGORIES.FOLLOW:
      payload = {
        ...common,
        event: 'new_follower',
        chatmessage: formatTranslation('twitch-started-following-message', '{name} has started following', { name: baseName })
      };
      break;
    case ALERT_CATEGORIES.SUBSCRIPTION:
      payload = {
        ...common,
        event: 'new_subscriber',
        membership: 'Tier 1',
        subtitle: 'Tier 1 subscription',
        chatmessage: formatTranslation('twitch-subscribed-at-tier-message', '{name} has subscribed at tier {tier}', {
          name: baseName,
          tier: '1'
        })
      };
      break;
    case ALERT_CATEGORIES.PURCHASE:
      payload = { ...common, type: 'ebay', platform: 'ebay', event: 'purchase', subtitle: 'a sticker pack' };
      break;
    case ALERT_CATEGORIES.DONATION:
      payload = {
        ...common,
        event: 'donation',
        hasDonation: '$10.00',
        chatmessage: 'Keep up the great work!',
        contentimg: createMediaPreviewDataUri('HYPE', accent)
      };
      break;
    case ALERT_CATEGORIES.BITS:
      payload = {
        ...common,
        event: 'cheer',
        hasDonation: '500 bits',
        chatmessage: 'Cheer train incoming!',
        contentimg: createMediaPreviewDataUri('500', accent),
        meta: { bits: 500 }
      };
      break;
    case ALERT_CATEGORIES.RAID:
      payload = {
        ...common,
        event: 'raid',
        chatmessage: 'Raiding with 42 viewers!',
        contentimg: createMediaPreviewDataUri('RAID', accent),
        meta: { viewers: 42, fromLogin: baseName.toLowerCase() }
      };
      break;
    case ALERT_CATEGORIES.AUCTION:
      payload = {
        ...common,
        type: 'whatnot',
        platform: 'whatnot',
        chatname: '',
        chatimg: '',
        event: 'auction_update',
        contentimg: createMediaPreviewDataUri('SOLD', accent),
        meta: {
          id: `preview-auction-${Date.now()}`,
          status: 'won',
          statusText: `${baseName} won!`,
          bidder: baseName,
          title: '500 Spot Silver Slab Mega Set',
          price: 88,
          priceText: '$88',
          bids: 7,
          bidsText: '7 Bids'
        }
      };
      break;
    case ALERT_CATEGORIES.HYPE:
      payload = {
        ...common,
        chatname: '',
        chatimg: '',
        event: 'hype_train',
        contentimg: createMediaPreviewDataUri('HYPE', accent),
        meta: {
          id: `preview-hype-${Date.now()}`,
          phase: 'progress',
          level: 3,
          progress: 120,
          goal: 400,
          total: 1320,
          trainType: 'regular'
        }
      };
      break;
    default:
      return null;
  }

  return {
    ...payload,
    ...overrides,
    meta: {
      ...(payload.meta || {}),
      ...(overrides.meta || {})
    }
  };
}

function parseNumberParam(name, fallbackValue) {
  if (!urlParams.has(name)) return fallbackValue;
  const value = Number(urlParams.get(name));
  return Number.isFinite(value) ? value : fallbackValue;
}

function parseCashValue(value, sourceKey = '') {
  const rawValue = normalizeText(value);
  if (!rawValue) {
    return 0;
  }
  if (typeof convertToUSD === 'function') {
    return Math.max(0, convertToUSD(rawValue, normalizeSourceKey(sourceKey)));
  }
  const fallbackValue = Number(rawValue.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(fallbackValue) ? Math.max(0, fallbackValue) : 0;
}

function getMinimumDonationValue() {
  return parseCashValue(urlParams.get('mindonation') || urlParams.get('mincash'));
}

function pickCashValue(payload = {}, amountLabel = '', sourceKey = '') {
  return Math.max(0, getDonationValueUSD(Object.assign({}, payload, {
    hasDonation: amountLabel || payload.hasDonation,
    type: sourceKey || payload.type
  })));
}

function isValueAlertCategory(category) {
  return category === ALERT_CATEGORIES.DONATION || category === ALERT_CATEGORIES.BITS;
}

// These are overlay settings, never fields added to the incoming event payload.
function alertEffectCount(role, payload) {
  const meta = payload.meta || {};
  if (role === 'raidonly') return pickViewerCount(payload);
  if (role === 'resub') return pickMembershipMonths(payload);
  if (role === 'giftsub') {
    const count = Number(meta.total) || Number(meta.totalGifted) || (payload.giftCount ? 0 : youtubeSubtitleCount(payload));
    return Math.max(pickGiftCount(payload), count);
  }
  return Math.max(pickGiftCount(payload), Number(meta.tiktokGiftCount) || 0);
}

function readAlertEffects() {
  const effects = [];
  const indexes = new Set();
  for (const key of urlParams.keys()) {
    const match = /^effect([1-9]\d*)(?:media|sound)$/.exec(key);
    if (match && Number.isSafeInteger(Number(match[1]))) indexes.add(Number(match[1]));
  }
  for (const index of Array.from(indexes).sort((a, b) => a - b)) {
    const prefix = 'effect' + index;
    if (urlParams.get(prefix + 'enabled') === 'false') continue;
    const media = normalizeText(urlParams.get(prefix + 'media'));
    const sound = normalizeText(urlParams.get(prefix + 'sound'));
    if (!media && !sound) continue;
    const category = normalizeText(urlParams.get(prefix + 'type')) || 'donation';
    const count = countRoles.includes(category);
    if (!count && category !== 'cheers-kicks' && !Object.values(ALERT_CATEGORIES).includes(category)) continue;
    const minText = normalizeText(urlParams.get(prefix + 'min'));
    const maxText = normalizeText(urlParams.get(prefix + 'max'));
    const min = minText ? Number(minText) : null;
    const max = maxText ? Number(maxText) : null;
    if ((min !== null && (!Number.isFinite(min) || min < 0)) ||
        (max !== null && (!Number.isFinite(max) || max < 0)) ||
        (min !== null && max !== null && min > max)) continue;
    if (count) {
      if ([min, max].some(n => n !== null && (!Number.isSafeInteger(n) || n < 1))) continue;
    } else if ((min !== null || max !== null) && !isValueAlertCategory(category) && category !== 'cheers-kicks') continue;
    effects.push({ category, min, max, media, sound });
  }
  return effects;
}

function matchAlertEffect(category, payload, amount, sourceKey, soundRole) {
  const value = pickCashValue(payload, amount, sourceKey);
  const cents = Math.round(value * 100);
  return settings.alertEffects.find(effect => {
    if (countRoles.includes(effect.category)) {
      if (soundRole !== effect.category) return false;
      if (effect.min === null && effect.max === null) return true;
      const count = alertEffectCount(effect.category, payload);
      return Number.isSafeInteger(count) && count > 0 &&
        (effect.min === null || count >= effect.min) && (effect.max === null || count <= effect.max);
    }
    if (effect.category === 'cheers-kicks') {
      const kickGift = sourceKey === 'kick' && payload.event === 'gift';
      if (category !== ALERT_CATEGORIES.BITS && !kickGift) return false;
    } else if (effect.category !== category) return false;
    if (effect.min === null && effect.max === null) return true;
    if (!(value > 0)) return false;
    return (effect.min === null || cents >= Math.round(effect.min * 100)) &&
      (effect.max === null || cents <= Math.round(effect.max * 100));
  }) || null;
}

function normalizeColor(value) {
  const trimmed = normalizeText(value).replace(/^#/, '');
  if (!trimmed) return '';
  if (/^[0-9a-fA-F]{3,8}$/.test(trimmed)) {
    return `#${trimmed}`;
  }
  return normalizeText(value);
}

function resolveAccent(category, sourceKey = '') {
  if (settings.colorByPlatform) {
    const normalizedSource = normalizeSourceKey(sourceKey);
    if (KNOWN_SOURCES.has(normalizedSource) && typeof getColorFromType === 'function') {
      const sourceColor = normalizeColor(getColorFromType(normalizedSource));
      if (sourceColor) {
        return sourceColor;
      }
    }
  }
  return settings.categoryAccents[category] || settings.accent || CATEGORY_ACCENTS[category] || '#9146ff';
}

function deriveMutedColor(colorValue) {
  const trimmed = normalizeText(colorValue).replace(/^#/, '');
  if (/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
    return `rgba(${toAccentRgbTriplet(colorValue)}, 0.85)`;
  }
  return colorValue;
}

function readSettings() {
  const styles = {};
  Object.entries(CATEGORY_STYLE_PARAMS).forEach(([category, paramName]) => {
    styles[category] = normalizeText(urlParams.get(paramName)).toLowerCase() || DEFAULT_ALERT_STYLE;
  });

  const disabledCategories = {};
  Object.entries(CATEGORY_DISABLE_PARAMS).forEach(([category, paramName]) => {
    disabledCategories[category] = urlParams.has(paramName);
  });
  Object.entries(CATEGORY_OPT_IN_PARAMS).forEach(([category, paramName]) => {
    disabledCategories[category] = !urlParams.has(paramName);
  });

  const hasServer = urlParams.has('server');
  const hasServer2 = urlParams.has('server2');
  const hasServer3 = urlParams.has('server3');
  const hasLocalServer = urlParams.has('localserver');
  const remoteServerUrl =
    normalizeText(urlParams.get('server')) ||
    normalizeText(urlParams.get('server2')) ||
    normalizeText(urlParams.get('server3'));
  let serverURL = hasLocalServer ? SocialStreamLocalServer.getWebSocketUrl() : 'wss://io.socialstream.ninja';

  if (hasServer) {
    serverURL = remoteServerUrl || (hasLocalServer ? SocialStreamLocalServer.getWebSocketUrl() : 'wss://io.socialstream.ninja/api');
  } else if (hasServer2 || hasServer3) {
    serverURL = remoteServerUrl || (hasLocalServer ? SocialStreamLocalServer.getWebSocketUrl() : 'wss://io.socialstream.ninja/extension');
  }

  const queueEnabled = urlParams.has('queue')
    ? true
    : urlParams.has('noqueue')
      ? false
      : false;

  return {
    stack: urlParams.has('stack'),
    limit: Math.round(Math.max(1, Math.min(10, parseNumberParam('limit', 3)))),
    keep: urlParams.has('keep'),
    stackGap: Math.max(0, Math.min(80, parseNumberParam('gap', 12))),
    roomID: normalizeText(urlParams.get('session')),
    password: normalizeText(urlParams.get('password')) || 'false',
    showTime: Math.max(1800, parseNumberParam('showtime', 8000)),
    cooldown: Math.max(0, parseNumberParam('cooldown', 900)),
    queueEnabled,
    maxQueue: Math.max(1, Math.min(100, parseNumberParam('maxqueue', spokenTips ? 100 : 20))),
    minShowTime: Math.max(1500, parseNumberParam('minshowtime', 3000)),
    minDonationValue: getMinimumDonationValue(),
    beep: urlParams.has('beep'),
    waitForSound: urlParams.has('waitforsound'),
    beepVolume: Math.max(0, Math.min(1, parseNumberParam('beepvolume', 35) / 100)),
    customBeep: normalizeText(urlParams.get('custombeep')),
    alertPack: window.SSNAlertPacks && SSNAlertPacks.parse(urlParams.get('alertpack')),
    alertEffects: readAlertEffects(),
    categorySounds: Object.fromEntries(
      Object.entries(CATEGORY_SOUND_PARAMS).map(([cat, param]) => [cat, normalizeText(urlParams.get(param))])
    ),
    compact: urlParams.has('compact'),
    hideAvatar: urlParams.has('hideavatar'),
    hideMedia: urlParams.has('hidemedia'),
    hideSource: urlParams.has('hidesource'),
    badgeByTitle: urlParams.has('badgebytitle'),
    hideAmount: urlParams.has('hideamount'),
    hideSubtitle: urlParams.has('hidesubtitle'),
    hideTitle: urlParams.has('hidetitle'),
    hideMessage: urlParams.has('hidemessage'),
    hideProgress: urlParams.has('hideprogress'),
    includeSources: parseSourceListParam('sources'),
    excludeSources: parseSourceListParam('hidesources'),
    includeSourceMatches: parseSourceMatchListParam('sourceids', ['channels']),
    excludeSourceMatches: parseSourceMatchListParam('hidesourceids', ['hidechannels']),
    align:
      normalizeText(urlParams.get('align')).toLowerCase() === 'center'
        ? 'center'
        : urlParams.has('alignright')
          ? 'right'
          : 'left',
    valign: readVerticalAlign(),
    scale: Math.max(0.45, Math.min(3, parseNumberParam('scale', 1))),
    mediaScale: Math.max(0.6, Math.min(2.2, parseNumberParam('mediascale', 1))),
    headlineScale: Math.max(0.75, Math.min(1.8, parseNumberParam('headlinescale', 1))),
    detailScale: Math.max(0.8, Math.min(1.8, parseNumberParam('detailscale', 1))),
    pageBg: normalizeColor(urlParams.get('pagebg')),
    chroma: normalizeColor(urlParams.get('chroma')),
    flat: urlParams.has('flat'),
    cardRadius: urlParams.has('radius') ? Math.max(0, Math.min(48, parseNumberParam('radius', 7))) : null,
    accent: normalizeColor(urlParams.get('accent')),
    colorByPlatform: urlParams.has('platformcolors'),
    categoryAccents: Object.fromEntries(
      Object.entries(CATEGORY_ACCENT_PARAMS).map(([cat, param]) => [cat, normalizeColor(urlParams.get(param))])
    ),
    cardBg: normalizeColor(urlParams.get('cardbg')),
    textColor: normalizeColor(urlParams.get('textcolor')),
    animation: ANIMATION_STYLES.has(normalizeText(urlParams.get('animation')).toLowerCase())
      ? normalizeText(urlParams.get('animation')).toLowerCase()
      : '',
    transparent: urlParams.has('transparent') || urlParams.has('transparency'),
    previewOnly: urlParams.has('preview') || urlParams.has('demo'),
    showStatus: urlParams.has('showstatus') || urlParams.has('debug') || urlParams.has('preview'),
    debug: urlParams.has('debug'),
    useServerOnlyTransport: useServerOnlyTransport(),
    useSocket: hasServer || hasServer2 || hasServer3 || hasLocalServer,
    serverURL,
    styles,
    disabledCategories
  };
}

function readVerticalAlign() {
  const value = normalizeText(urlParams.get('valign')).toLowerCase();
  if (value === 'top') return 'top';
  if (value === 'middle' || value === 'center') return 'middle';
  return '';
}

function applyPagePresentation() {
  if (Object.values(settings.styles).some(style => MOTION_ALERT_STYLES.has(style))) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    const path = './themes/alert-styles/motion.css';
    sheet.href = window.SSNHostedAssetURL ? SSNHostedAssetURL(path) : path;
    document.head.appendChild(sheet);
  }
  if (settings.alertPack || Object.values(settings.styles).some(style => ILLUSTRATED_PACKS.has(style))) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    const path = './themes/illustrated-packs/spotlight.css';
    sheet.href = window.SSNHostedAssetURL ? SSNHostedAssetURL(path) : path;
    document.head.appendChild(sheet);
  }
  if (settings.alertPack) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = './shared/alerts/packs.css';
    document.head.appendChild(sheet);
    const art = new Set();
    const custom = new Set();
    Object.values(settings.alertPack.events).forEach(item => {
      if (!item.enabled) return;
      art.add(SSNAlertPacks.clips[item.art].pack);
      if (item.imageUrl) custom.add(item.imageUrl);
    });
    // A slow image host must not delay the overlay's load event.
    if (custom.size) window.addEventListener('load', () => {
      custom.forEach(url => {
        const image = new Image();
        image.referrerPolicy = 'no-referrer';
        image.src = url;
      });
    }, { once: true });
    art.forEach(id => {
      const path = './themes/illustrated-packs/' + id + '.webp';
      const image = new Image();
      image.src = window.SSNHostedAssetURL ? SSNHostedAssetURL(path) : path;
    });
  }
  document.documentElement.style.setProperty('--overlay-scale', String(settings.scale));
  document.documentElement.style.setProperty('--media-scale', String(settings.mediaScale));
  document.documentElement.style.setProperty('--headline-scale', String(settings.headlineScale));
  document.documentElement.style.setProperty('--detail-scale', String(settings.detailScale));
  if (settings.cardRadius !== null) {
    document.documentElement.style.setProperty('--card-radius', `${settings.cardRadius}px`);
  }
  if (settings.cardBg) {
    document.documentElement.style.setProperty('--card-bg', settings.cardBg);
    document.body.classList.add('custom-cardbg');
  }
  if (settings.textColor) {
    document.documentElement.style.setProperty('--text-main', settings.textColor);
    document.documentElement.style.setProperty('--text-muted', deriveMutedColor(settings.textColor));
    document.body.classList.add('custom-textcolor');
  }
  if (settings.flat) {
    document.body.classList.add('flat-mode');
  }
  if (settings.animation) {
    document.body.dataset.anim = settings.animation;
  }
  document.body.dataset.align = settings.align;
  if (settings.valign && !settings.stack && !urlParams.has('embedded')) {
    document.body.dataset.valign = settings.valign;
  }
  document.body.classList.toggle('show-status', settings.showStatus);

  if (settings.compact) {
    document.body.classList.add('compact-mode');
  }
  if (urlParams.has('embedded')) {
    document.body.classList.add('embedded-mode');
  }

  if (settings.transparent) {
    document.body.style.background = 'transparent';
  } else if (settings.chroma) {
    document.body.style.background = settings.chroma;
  } else if (settings.pageBg) {
    document.body.style.background = settings.pageBg;
  } else {
    document.body.style.background = 'transparent';
  }
}

function attachWindowListeners() {
  window.addEventListener('message', (event) => {
    if (state.iframe && event.source === state.iframe.contentWindow) {
      const payload = event.data?.dataReceived?.overlayNinja;
      if (payload !== undefined) {
        handleIncomingPayload(payload);
      }
      return;
    }

    if (!settings.previewOnly || event.source !== window.parent || !event.data || !Object.prototype.hasOwnProperty.call(event.data, 'multiAlertsPreview')) {
      return;
    }

    handlePreviewMessage(event.data.multiAlertsPreview);
  });
}

function setupBridgeIframe() {
  // Every named like goes to the reactions feed; the alerts feed carries likes only when the host has like alerts on.
  const label = studioTrigger === 'firstchat' ? 'dock' : studioTrigger === 'like' ? 'reactions' : 'alerts';
  state.iframe = document.createElement('iframe');
  state.iframe.src =
    `https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=${encodeURIComponent(settings.password)}` +
    `&push&label=${label}&view=${encodeURIComponent(settings.roomID)}&vd=0&ad=0&novideo&noaudio&autostart&cleanoutput&room=${encodeURIComponent(settings.roomID)}`;
  if (studioEffect && urlParams.has("lanonly")) state.iframe.src += "&lanonly=" + encodeURIComponent(urlParams.get("lanonly"));
  state.iframe.style.cssText = 'width:0;height:0;position:fixed;left:-100px;top:-100px;border:0;';
  document.body.appendChild(state.iframe);
}

function scheduleSocketReconnect(delay = 1200) {
  if (state.reconnectTimer) {
    return;
  }
  state.reconnectTimer = window.setTimeout(() => {
    state.reconnectTimer = null;
    setupSocket();
  }, delay);
}

function setupSocket() {
  teardownSocket();
  state.socket = new WebSocket(studioEffect ? studioRelay.url : settings.serverURL);

  state.socket.onopen = () => {
    log('socket connected');
    state.socket.send(JSON.stringify({ join: settings.roomID, out: studioEffect ? studioRelay.out : 3, in: studioEffect ? studioRelay.in : 4 }));
  };

  state.socket.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data);
      if (parsed && (parsed.ssnCloudHello || parsed.ssnCloudDelivery)) {
        if (cloudReceipts && (parsed.ssnCloudHello || parsed.ssnCloudDelivery.v === 2)) cloudReceipts.receive(parsed, event.currentTarget);
        return;
      }
      if (!studioEffect && parsed?.overlayNinja !== undefined) {
        handleIncomingPayload(parsed.overlayNinja);
      } else {
        handleIncomingPayload(parsed);
      }
    } catch (error) {
      console.error('Failed to parse multi-alert socket payload:', error);
    }
  };

  state.socket.onerror = (error) => {
    console.error('Multi-alert socket error:', error);
    scheduleSocketReconnect();
    teardownSocket({ keepReconnectTimer: true });
  };

  state.socket.onclose = () => {
    teardownSocket();
    scheduleSocketReconnect();
  };
}

function teardownSocket({ keepReconnectTimer = false } = {}) {
  if (!keepReconnectTimer && state.reconnectTimer) {
    window.clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
  if (state.socket) {
    state.socket.onopen = null;
    state.socket.onerror = null;
    state.socket.onclose = null;
    state.socket.onmessage = null;
    try {
      state.socket.close();
    } catch (error) {
      log('socket close failed', error);
    }
    state.socket = null;
  }
}

function handlePreviewMessage(previewMessage) {
  if (previewMessage === false) {
    clearAlert({ clearQueue: true, preserveCooldown: true });
    updateStatus('Preview cleared');
    return;
  }

  const isEnvelope =
    previewMessage &&
    typeof previewMessage === 'object' &&
    previewMessage.__multiAlertsPreviewEnvelope === true;

  const previewOptions = isEnvelope
    ? { silent: Boolean(previewMessage.silent), moment: previewMessage.quiet !== true }
    : { silent: false, moment: true };

  const previewDescriptor = isEnvelope ? previewMessage.payload : previewMessage;

  const payload =
    typeof previewDescriptor === 'string'
      ? createMockAlertPayload(previewDescriptor)
      : previewDescriptor?.category && !previewDescriptor?.event
        ? createMockAlertPayload(previewDescriptor.category, previewDescriptor.overrides || {})
        : previewDescriptor;

  if (!payload) {
    return;
  }

  const previewSourceKey = pickSourceKey(payload);
  const model = buildAlertViewModel(payload);
  if (!model) {
    if (!isSourceAllowed(previewSourceKey)) {
      clearAlert({ clearQueue: true, preserveCooldown: true });
      updateStatus(`${SOURCE_LABELS[previewSourceKey] || humanizeKey(previewSourceKey || 'source')} is filtered out`);
    } else if (!isSourceMatchAllowed(payload)) {
      clearAlert({ clearQueue: true, preserveCooldown: true });
      updateStatus('This source/channel is filtered out');
    }
    return;
  }

  if (settings.disabledCategories[model.category]) {
    clearAlert({ clearQueue: true, preserveCooldown: true });
    updateStatus(`${getCategoryLabel(model.category) || 'This alert type'} is disabled`);
    return;
  }

  if (!settings.stack) clearAlert({ clearQueue: true, preserveCooldown: true });
  displayAlert(model, previewOptions);
  updateStatus(`Previewing ${getCategoryLabel(model.category) || 'alert'}`);
}

function alreadyPlayedStudioEvent(entry) {
  // A gift streak can cross the minimum on a later update. Remember it only once it qualifies.
  const trainLevel = studioTrigger === 'hype' && entry.meta?.id ? ['hype_train', entry.meta.id, pickHypeLevel(entry)] : '';
  const id = [trainLevel, pickTikTokGiftStreakId(entry), entry.meta?.messageId, entry.meta?.webhookId, entry.meta?.eventId, entry.mid, entry.id]
    .find(value => value != null && value !== '');
  if (id === undefined) return false;
  const key = JSON.stringify([pickSourceKey(entry), collectSourceMatchKeys(entry).exact, id]);
  if (studioSeen.has(key)) return true;
  studioSeen.add(key);
  if (studioSeen.size > 4096) studioSeen.delete(studioSeen.values().next().value);
  return false;
}

// Older SSN captures of the Streamlabs widget put membership quantities in hasDonation and raid sizes in meta.tokens.count.
function streamlabsWidgetCount(value) {
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)) return 0;
  const count = Number(String(value).replace(/,/g, ''));
  return Number.isSafeInteger(count) ? count : 0;
}

function handleIncomingPayload(payload) {
  if (studioEffect) {
    flattenPayloads(payload, true).forEach(entry => {
      if (entry.type === 'streamlabs' && entry.event === 'gift' && entry.donoValue == null) {
        // Only the gift announcement carries a quantity. The widget also reports each recipient.
        const count = streamlabsWidgetCount(entry.meta?.count ?? entry.hasDonation);
        if (count) {
          entry = { ...entry, event: 'subscription_gift', meta: { ...entry.meta, count } };
        }
      }
      const eventKey = pickEventKey(entry);
      const category = inferCategory(entry, !(studioTrigger === 'hype' && eventKey === 'hype_train'));
      let amount = '', cashValue;
      if (studioTrigger === 'donation' || studioTrigger === 'bits') {
        if (studioTrigger === 'bits' && category !== ALERT_CATEGORIES.BITS) return;
        if (!isValueAlertCategory(category) && (category || entry.event || entry.membership || entry.donoValue == null)) return;
        amount = pickDonationLabel(entry);
        const value = pickCashValue(entry, amount, pickSourceKey(entry));
        if (!(value > 0)) return;
        cashValue = value;
        if (urlParams.get('donationmatch') === 'exact') {
          if (!(settings.minDonationValue > 0) || Math.round(value * 100) !== Math.round(settings.minDonationValue * 100)) return;
        } else {
          if (value < settings.minDonationValue) return;
          // The limit is compared the same way as the amount, so the next tier starts exactly where this one stops.
          const limit = parseCashValue(urlParams.get('maxdonation'));
          if (limit > 0 && value >= limit) return;
        }
        if (!amount) amount = '$' + value.toFixed(2);
      } else {
        let trigger = category;
        if (studioTrigger === 'firstchat' && !category && !entry.event && entry.firsttime === true &&
            normalizeText(entry.chatname) && normalizeText(entry.chatmessage) && !(entry.donoValue > 0)) trigger = 'firstchat';
        if (category === ALERT_CATEGORIES.SUBSCRIPTION) {
          if (eventKey === 'membermilestone' && /^youtube(shorts)?$/.test(entry.type)) return;
          if (eventKey === 'giftredemption' || (eventKey === 'new_subscriber' && (entry.isGift === true || entry.meta?.isGift === true))) return;
          if (['subscription_gift', 'giftpurchase', 'subgift'].includes(eventKey)) trigger = 'giftsub';
        }
        if (studioTrigger === 'pinata' && entry.type === 'twitch' && eventKey === 'pinata' &&
            entry.meta?.eventId && entry.meta.expiresAt > Date.now()) trigger = 'pinata';
        if (studioTrigger === 'share' && (eventKey === 'shared' || eventKey === 'share') && normalizeText(entry.chatname)) trigger = 'share';
        if (studioTrigger !== trigger) return;
      }
      if (alreadyPlayedStudioEvent(entry)) return;
      let viewerCount = pickViewerCount(entry);
      if (!viewerCount && entry.type === 'streamlabs' && eventKey === 'raid') {
        viewerCount = streamlabsWidgetCount(entry.meta?.tokens?.count);
      }
      playScreenEffect({ screenEffect: studioEffect, payload: entry, category, eventKey, viewerCount,
        actor: pickActorName(entry), amount, cashValue });
    });
    return;
  }
  if (!SSNOverlayControl.accept(payload, "alerts")) return;
  if (payload && typeof payload === 'object' && payload.action === 'clearAlerts') {
    clearAlert({ clearQueue: true });
    updateStatus('Alerts cleared');
    return;
  }
  if (payload && payload.action === 'eventOverlayControl') {
    if (alertBoard) alertBoard.command(payload);
    else if (payload.surface === 'alerts' && (payload.board || 'default') === (urlParams.get('board') || 'default')) controlAlertPlayback(payload.command);
    return;
  }
  flattenPayloads(payload).forEach((entry) => {
    if (isDuplicateAlertPayload(entry)) {
      log('duplicate alert payload skipped', entry);
      return;
    }
    const model = buildAlertViewModel(entry);
    if (!model) {
      return;
    }
    if (settings.disabledCategories[model.category]) {
      log('category disabled', model.category, entry);
      return;
    }
    queueAlert(model);
  });
}

function flattenPayloads(payload, studioOnly = false) {
  if (studioOnly && (!payload || typeof payload !== 'object' || payload.private || payload.filtered || payload.delete || payload.action ||
      (payload.target && !['alerts', 'dock', 'null'].includes(payload.target)))) return [];
  if (payload === undefined || payload === null) {
    return [];
  }
  if (Array.isArray(payload)) {
    return payload.flatMap((entry) => flattenPayloads(entry, studioOnly));
  }
  if (payload.dataReceived && Object.prototype.hasOwnProperty.call(payload.dataReceived, 'overlayNinja')) {
    return flattenPayloads(payload.dataReceived.overlayNinja, studioOnly);
  }
  if (payload.overlayNinja !== undefined) {
    return flattenPayloads(payload.overlayNinja, studioOnly);
  }
  if (payload.sendData && Object.prototype.hasOwnProperty.call(payload.sendData, 'overlayNinja')) {
    return flattenPayloads(payload.sendData.overlayNinja, studioOnly);
  }
  if (Array.isArray(payload.messages)) {
    return payload.messages.flatMap((entry) => flattenPayloads(entry, studioOnly));
  }
  if (payload.message && typeof payload.message === 'object' && !payload.chatmessage) {
    return flattenPayloads(payload.message, studioOnly);
  }
  if (payload.content && typeof payload.content === 'object' && !payload.chatmessage) {
    return flattenPayloads(payload.content, studioOnly);
  }
  return [payload];
}

function playModelSound(model, card, previousStreakCard) {
  if (state.muted) return;
  // Likes stay silent unless a like-specific sound is chosen; do not read them aloud.
  if (model.category === ALERT_CATEGORIES.LIKE) {
    if (settings.categorySounds[ALERT_CATEGORIES.LIKE] || model.effectSound) playAlertSound(model);
    return;
  }
  // A streak update replaces its card. Reuse the original sound and hand the
  // latest count to TTS after that sound starts, including when it is still loading.
  const prior = previousStreakCard && previousStreakCard.giftAudio;
  if (previousStreakCard && !prior) return;
  // A growing streak can cross a configured gift threshold after its first card.
  // Play each milestone sound once and keep updating the pending gift total.
  const milestone = model.giftMilestone;
  const crossed = prior && milestone && !prior.milestones.has(milestone);
  const audio = prior && !crossed ? prior : {
    started: playAlertSound(model), token: state.soundSequence,
    milestones: prior ? prior.milestones : new Set()
  };
  if (milestone) audio.milestones.add(milestone);
  // Start the sticker motion with its cue. A slow or blocked audio device must
  // never hold up the alert, and a growing gift streak should update immediately.
  if (model.packEvent && !previousStreakCard && settings.beep && SSNAlertPacks.sound(model.packEvent)) {
    card.classList.add('pack-waiting');
    const release = () => card.classList.remove('pack-waiting');
    const timer = setTimeout(release, 250);
    audio.started.then(() => { clearTimeout(timer); release(); });
  }
  if (pickTikTokGiftStreakId(model.payload)) card.giftAudio = audio;
  const finished = audio.started.then(result => result && result.finished);
  if (!spokenTips && window.TTS && TTS.speech) {
    // Only a playing clip with a bounded wait can hold the queue for narration.
    audio.started.then(result => {
      if (result?.finished) card.soundFinished = finished;
    });
  }
  if (audio.milestones.size && card.giftAudio && model.payload.event === 'gift' &&
      typeof TTS !== 'undefined' && TTS.speech) {
    // Replace any pending partial count immediately, even while this clip loads.
    TTS.speechMeta(model.payload, false, finished.then(() => state.soundSequence === audio.token && !state.muted));
    return;
  }
  if (spokenTips) {
    card.waitingForSound = true;
    finished.then(function () {
      card.waitingForSound = false;
      if (state.soundSequence !== audio.token || !card.isConnected || state.muted ||
          typeof TTS === 'undefined' || !TTS.speech || !model.payload.chatmessage) return;
      // Keep the original tip intact for display. Use the normal speech filters on the message alone.
      TTS.speechMeta({ type: 'ninjabacker', chatmessage: model.payload.chatmessage, textonly: model.payload.textonly });
    });
    return;
  }
  finished.then(function () {
    // A timed-out card can still be read. Removed or replaced cards must stay silent.
    if (state.soundSequence === audio.token && (card.isConnected || (card.expired && card.soundFinished)) &&
        !state.muted && typeof TTS !== 'undefined' && TTS.speech && model.payload) TTS.speechMeta(model.payload);
  });
}

function controlAlertPlayback(command) {
  if (command === 'mute' || command === 'unmute') {
    state.muted = command === 'mute';
    if (window.SSNStickers && SSNStickers.setMuted) SSNStickers.setMuted(state.muted);
    if (state.muted) {
      stopActiveAlertSound();
      if (typeof TTS !== 'undefined' && TTS.clearQueue) TTS.clearQueue();
    }
  }
  if (command === 'pause') state.paused = true;
  if (command === 'resume') { state.paused = false; processQueue(); }
  if (command === 'clear') clearAlert({ clearQueue: true });
  if (command === 'skip') {
    if (alertBoard) { var rows = alertBoard.rows(), last = rows[rows.length - 1]; alertBoard.remove(last); stopActiveAlertSound(); if (last) stopScreenEffects(last.node); }
    else { stopActiveAlertSound(); stopScreenEffects(); finalizeAlert(state.currentAlertNode, state.alertSequence); }
  }
  if (command === 'replay' && state.lastAlert && !state.paused) displayAlert(state.lastAlert);
}

function displayStackAlert(model, options) {
  if (alertBoard.duplicate(model.payload) || alertBoard.defer(model.payload)) return;
  options = options || {};
  var streak = pickTikTokGiftStreakId(model.payload);
  var previous = streak && alertBoard.rows().find(function (row) { return pickTikTokGiftStreakId(row.payload) === streak; });
  var previousStreakCard = previous && !options.silent && previous.node;
  if (previous) options.silent = true;
  previous = previous || options.replaceRow;
  // Make room for real alerts by replacing a like before any other unpinned row.
  if (!previous && model.category !== ALERT_CATEGORIES.LIKE && alertBoard.rows().length >= settings.limit) {
    previous = alertBoard.rows().find(function (row) { return !row.pinned && inferCategory(row.payload, true) === ALERT_CATEGORIES.LIKE; });
  }
  var card = renderAlert(model);
  elements.stage.appendChild(card);
  alertBoard.register(card, model.payload, settings.keep ? 0 : settings.showTime, previous);
  if (!card.isConnected) return;
  state.lastAlert = model;
  if ((!options.silent || previousStreakCard) && !alertBoard.isRestoring()) playModelSound(model, card, previousStreakCard);
  // options.silent mutes a repeat (a gift streak, a restored row); a muted preview still shows its moment.
  if ((!options.silent || options.moment === true) && !alertBoard.isRestoring()) playScreenEffect(model, card);
  if (settings.keep) {
    card.classList.add('persistent-alert');
    // Leave the event text visible after its media presentation finishes.
    var finishMedia = function () {
      card.querySelectorAll('video').forEach(function (video) { video.pause(); });
      card.querySelectorAll('.alert-media').forEach(function (media) { media.style.display = 'none'; });
    };
    if (alertBoard.isRestoring()) finishMedia();
    else setTimeout(finishMedia, settings.showTime);
  }
  updateStatus(model.title);
}

function queueAlert(model) {
  if (model.category === ALERT_CATEGORIES.LIKE) {
    // Likes are best-effort: never build a backlog or displace other alert types.
    const now = Date.now();
    if (state.paused || state.currentAlert || state.queue.length || now < state.blockedUntil ||
        (alertBoard && alertBoard.isPaused())) return;
    var replaceRow = null;
    if (alertBoard) {
      const rows = alertBoard.rows();
      if (rows.some(function (row) { return now - row.at < settings.showTime; })) return;
      if (rows.length >= settings.limit) {
        replaceRow = rows.find(function (row) { return !row.pinned && inferCategory(row.payload, true) === ALERT_CATEGORIES.LIKE; });
        if (!replaceRow) return;
      }
    }
    const payload = model.payload;
    const source = collectSourceMatchKeys(payload);
    const key = JSON.stringify([model.sourceKey, payload.meta?.sourcePlatform || '',
      source.exact[0] || source.loose[0] || '',
      normalizeText(payload.userid || payload.userId || payload.username || payload.chatname).toLowerCase()]);
    recentLikeViewers.forEach(function (at, viewer) { if (now - at >= 60000) recentLikeViewers.delete(viewer); });
    if (recentLikeViewers.has(key)) return;
    recentLikeViewers.set(key, now);
    if (recentLikeViewers.size > 1000) recentLikeViewers.delete(recentLikeViewers.keys().next().value);
    displayAlert(model, { replaceRow });
    return;
  }
  if (!settings.stack && !state.paused && state.currentAlert?.category === ALERT_CATEGORIES.LIKE) {
    clearAlert();
  }
  if (settings.stack) { displayStackAlert(model); return; }
  const tikTokGiftStreakId = pickTikTokGiftStreakId(model?.payload);
  if (tikTokGiftStreakId) {
    if (!state.paused && pickTikTokGiftStreakId(state.currentAlert?.payload) === tikTokGiftStreakId) {
      displayAlert(model, { silent: true, previousStreakCard: state.currentAlertNode });
      return;
    }

    const queuedIndex = state.queue.findIndex(
      (queuedModel) => pickTikTokGiftStreakId(queuedModel?.payload) === tikTokGiftStreakId
    );
    if (queuedIndex !== -1) {
      state.queue[queuedIndex] = model;
      if (!state.paused) updateStatus(`Updated queued ${getCategoryLabel(model.category) || 'gift'} alert`);
      return;
    }
  }

  if (state.paused) { state.queue.push(model); while (state.queue.length > settings.maxQueue) state.queue.shift(); return; }
  const now = Date.now();
  if (state.currentAlert || now < state.blockedUntil) {
    if (settings.queueEnabled) {
      state.queue.push(model);
      while (state.queue.length > settings.maxQueue) {
        state.queue.shift();
      }
      updateStatus(`Queued ${state.queue.length} alert${state.queue.length === 1 ? '' : 's'}`);
    }
    return;
  }

  displayAlert(model);
}

function clearDisplayTimers() {
  if (state.showTimer) {
    window.clearTimeout(state.showTimer);
    state.showTimer = null;
  }
  if (state.cleanupTimer) {
    window.clearTimeout(state.cleanupTimer);
    state.cleanupTimer = null;
  }
  if (state.watchdogTimer) {
    window.clearTimeout(state.watchdogTimer);
    state.watchdogTimer = null;
  }
}

function displayAlert(model, options = {}) {
  if (settings.stack) { displayStackAlert(model, options); return; }
  state.lastAlert = model;
  clearDisplayTimers();
  const card = renderAlert(model);
  const alertToken = ++state.alertSequence;
  state.currentAlert = model;
  state.currentAlertNode = card;
  elements.stage.innerHTML = '';
  elements.stage.appendChild(card);
  elements.stage.classList.add('has-alert');
  if ((!options.silent || options.previousStreakCard) && !state.muted) {
    playModelSound(model, card, options.previousStreakCard);
  }
  // One alert at a time: a different card takes over from whatever moment was still playing. (options.silent is a
  // repeat of the same alert, such as a growing gift streak; a muted preview still shows its moment.) A long queue
  // skips moments to catch up.
  const takesOver = !options.silent || options.moment === true;
  if (takesOver) stopScreenEffects();
  const play = takesOver && state.queue.length <= 3 ? playScreenEffect(model, card) : null;
  updateStatus(model.title);

  const queueLen = state.queue.length;
  let effectiveShowTime = settings.showTime;
  if (queueLen > 3) {
    const ratio = Math.max(0, 1 - (queueLen - 3) / 10);
    effectiveShowTime = Math.round(settings.minShowTime + ratio * (settings.showTime - settings.minShowTime));
  }
  // The card stays up for its moment (which needs a little over its own length to clear), so the next alert never
  // starts over it.
  if (play) effectiveShowTime = Math.max(effectiveShowTime, screenEffectDuration(model) + 1800);
  card.style.setProperty('--progress-duration', `${effectiveShowTime}ms`);

  if (spokenTips) {
    // Local voices may still be generating or playing when the card timer expires.
    function finishTip() {
      if (state.alertSequence !== alertToken || !card.isConnected) return;
      const system = window.speechSynthesis;
      if (card.waitingForSound || (window.TTS && TTS.premiumQueueActive) || (system && (system.pending || system.speaking))) {
        state.cleanupTimer = window.setTimeout(finishTip, 200);
        return;
      }
      finalizeAlert(card, alertToken);
    }
    state.cleanupTimer = window.setTimeout(finishTip, effectiveShowTime);
    state.watchdogTimer = window.setTimeout(function () {
      if (state.alertSequence !== alertToken) return;
      stopActiveAlertSound();
      finalizeAlert(card, alertToken);
    }, Math.max(60000, effectiveShowTime));
    return;
  }

  const hideLead = Math.min(550, Math.max(280, Math.round(effectiveShowTime * 0.16)));

  state.showTimer = window.setTimeout(() => {
    state.showTimer = null;
    if (state.alertSequence === alertToken && card.isConnected) {
      card.classList.add('is-hiding');
    }
  }, Math.max(0, effectiveShowTime - hideLead));

  async function expireCard() {
    if (state.currentAlertNode !== card) return;
    // A moment that was still loading has its own time limit.
    if (play && !play.ended) { play.onend = expireCard; return; }
    if (settings.queueEnabled && card.soundFinished) {
      // Starting the next clip would cancel this one before TTS gets the message.
      clearDisplayTimers();
      await card.soundFinished;
      if (state.currentAlertNode !== card) return;
    }
    card.expired = true;
    finalizeAlert(card, alertToken);
  }

  state.cleanupTimer = window.setTimeout(expireCard, effectiveShowTime);
  state.watchdogTimer = window.setTimeout(expireCard, effectiveShowTime + Math.max(1500, settings.cooldown + 1000));
}

function finalizeAlert(card, alertToken) {
  if (alertToken && state.alertSequence !== alertToken) {
    return;
  }
  const wasLike = state.currentAlert?.category === ALERT_CATEGORIES.LIKE;
  clearDisplayTimers();
  if (card?.isConnected) {
    card.remove();
  } else if (state.currentAlertNode?.isConnected) {
    state.currentAlertNode.remove();
  }
  state.currentAlert = null;
  state.currentAlertNode = null;
  elements.stage.classList.remove('has-alert');

  const effectiveCooldown = wasLike ? 0 : (state.queue.length > 3 ? Math.min(settings.cooldown, 200) : settings.cooldown);
  if (effectiveCooldown > 0) {
    state.blockedUntil = Date.now() + effectiveCooldown;
    state.cooldownTimer = window.setTimeout(processQueue, effectiveCooldown);
  } else {
    state.blockedUntil = 0;
    processQueue();
  }
}

function processQueue() {
  if (state.paused) return;
  if (state.currentAlert) {
    return;
  }
  if (!state.queue.length) {
    updateStatus(settings.previewOnly ? 'Preview ready' : 'Waiting for alerts');
    return;
  }
  const nextAlert = state.queue.shift();
  displayAlert(nextAlert);
}

function clearAlert({ clearQueue = false, preserveCooldown = false } = {}) {
  if (alertBoard) alertBoard.clear();
  clearDisplayTimers();
  if (state.cooldownTimer) {
    window.clearTimeout(state.cooldownTimer);
    state.cooldownTimer = null;
  }
  if (clearQueue) {
    state.queue = [];
  }
  stopActiveAlertSound();
  stopScreenEffects();
  if (typeof TTS !== 'undefined' && TTS.clearQueue) {
    TTS.clearQueue();
  }
  state.currentAlert = null;
  state.currentAlertNode = null;
  state.alertSequence += 1;
  elements.stage.innerHTML = '';
  elements.stage.classList.remove('has-alert');
  if (!preserveCooldown) {
    state.blockedUntil = 0;
  }
}

function decorateMotionAlert(style, model, shell, header, copy) {
  if (ILLUSTRATED_PACKS.has(style)) {
    const illustration = document.createElement('span');
    illustration.className = 'pack-illustration';
    illustration.setAttribute('aria-hidden', 'true');
    shell.insertBefore(illustration, shell.firstChild);
    const media = shell.querySelector('.alert-media');
    if (media) copy.appendChild(media);
  }
  if (header.parentNode) copy.insertBefore(header, copy.firstChild);
  const actor = copy.querySelector('.alert-actor');
  if (actor.textContent.length > 20) shell.classList.add('long-name');
  const headline = actor.parentNode;
  const stage = document.createElement('span');
  stage.className = 'name-stage';
  headline.insertBefore(stage, actor);
  stage.appendChild(actor);

  if (style === 'split-flap' || style === 'signal-decode' || style === 'gravity-well') {
    buildMotionLetters(actor);
  }
  if (style === 'signal-decode') {
    const message = copy.querySelector('.alert-message');
    if (message && !message.childElementCount && message.textContent.length <= 220) {
      const words = message.textContent.split(/(\s+)/);
      message.textContent = '';
      words.forEach((word, index) => {
        if (!word.trim()) {
          message.appendChild(document.createTextNode(word));
          return;
        }
        const piece = document.createElement('span');
        piece.className = 'signal-word';
        piece.style.setProperty('--word-delay', Math.round(180 + 400 * index / words.length) + 'ms');
        piece.textContent = word;
        message.appendChild(piece);
      });
    }
  }
  const artwork = document.getElementById('motion-' + style);
  if (artwork) stage.appendChild(artwork.content.cloneNode(true));

  const avatar = shell.querySelector('.alert-avatar');
  if (style === 'instant-photo') {
    const printer = stage.querySelector('.photo-printer');
    const symbol = printer.querySelector('.photo-symbol');
    symbol.textContent = { like: '♥', follow: '♥', subscription: '★', donation: '✦', purchase: '✦', bits: '♦', raid: '⚑', auction: '★', hype: 'ϟ' }[model.category] || '★';
    if (avatar) symbol.parentNode.insertBefore(avatar, symbol);
  } else if (avatar) {
    if (header.parentNode) header.insertBefore(avatar, header.firstChild);
    else headline.insertBefore(avatar, stage);
  }

  // Give the actual displayed amount its own animation, including translated sentences.
  const amount = copy.querySelector('.alert-amount');
  const tail = copy.querySelector('.alert-tail');
  if (amount && model.amount && tail.textContent.includes(model.amount)) {
    const row = amount.parentNode;
    const sentence = tail.textContent;
    const at = sentence.indexOf(model.amount);
    tail.textContent = sentence.slice(0, at);
    tail.appendChild(amount);
    tail.appendChild(document.createTextNode(sentence.slice(at + model.amount.length)));
    if (!row.childElementCount) row.remove();
  }
}

function buildMotionLetters(actor) {
  const label = actor.textContent;
  // Shaped scripts, emoji sequences and long names animate as one intact run.
  if (!/^[A-Za-z0-9_. !'-]{1,40}$/.test(label)) return;
  actor.classList.add('has-motion-letters');
  actor.textContent = '';
  const accessible = document.createElement('span');
  accessible.className = 'motion-label';
  accessible.textContent = label;
  actor.appendChild(accessible);
  for (let i = 0; i < label.length; i++) {
    const glyph = document.createElement('span');
    glyph.className = 'motion-letter';
    glyph.setAttribute('aria-hidden', 'true');
    glyph.dataset.letter = label[i] === ' ' ? '\u00a0' : label[i];
    glyph.dataset.cipher = '89AF30E1'[(i + label.charCodeAt(i)) % 8];
    glyph.style.setProperty('--letter-delay', Math.round(460 * i / Math.max(10, label.length - 1)) + 'ms');
    actor.appendChild(glyph);
  }
}

function renderAlert(model) {
  const article = document.createElement('article');
  const styleKey = settings.styles[model.category] || DEFAULT_ALERT_STYLE;
  const accentRgb = toAccentRgbTriplet(model.accent);
  const eventClass = normalizeCssToken(model.eventKey);
  article.className = `alert-card theme-${styleKey} category-${model.category} event-${eventClass}`;
  if (settings.stack && ['twitch', 'micro', 'broadcast', 'outline', 'pills', 'neon', 'paper'].includes(styleKey)) {
    const strip = ['horizontal', 'marquee'].includes(urlParams.get('layout'));
    if (parseNumberParam('rowwidth', strip ? 360 : 820) < 640) article.classList.add('narrow-stack-card');
  }
  const motionStyle = MOTION_ALERT_STYLES.has(styleKey);
  if (motionStyle) article.classList.add('motion-alert');
  if (ILLUSTRATED_PACKS.has(styleKey)) article.dataset.pack = styleKey;
  if (motionStyle || ['cute', 'cozy', 'cats', 'music', 'arcade', 'slate', 'paper', 'micro', 'spring', 'summer', 'hearts', 'lunar'].indexOf(styleKey) !== -1) {
    article.classList.add('collection');
    if (settings.accent || settings.categoryAccents[model.category] || settings.colorByPlatform) {
      article.classList.add('custom-accent');
      article.style.setProperty('--collection-accent', model.accent);
    }
  }
  if (['art-cat', 'art-dog', 'art-halloween', 'art-christmas', 'art-music', 'art-forest', 'art-space', 'art-dragon'].indexOf(styleKey) !== -1) {
    article.classList.add('collection', 'art-alert', 'style-' + styleKey);
    if (settings.accent || settings.categoryAccents[model.category] || settings.colorByPlatform) {
      article.style.setProperty('--collection-accent', model.accent);
    }
  }
  article.dataset.eventKey = model.eventKey || '';
  article.dataset.alertCategory = model.category || '';
  article.style.setProperty('--alert-accent', model.accent);
  article.style.setProperty('--alert-accent-rgb', accentRgb);
  article.style.setProperty('--progress-duration', `${settings.showTime}ms`);

  if (settings.compact) {
    article.classList.add('compact');
  }

  if (model.packEvent) {
    article.classList.remove('theme-' + styleKey);
    article.classList.add('pack-alert');
    const caption = settings.alertPack.caption;
    const detail = settings.hideAmount && model.amount
      ? buildHeadline(model.category, model.eventKey, model.actor, '', model.viewerCount, model.payload).tail
      : model.headlineTail;
    const media = !settings.hideMedia && model.mediaUrl ? buildAlertMedia(model, article) : null;
    if (settings.alertPack.motion === 'still') article.classList.add('static-art');
    article.appendChild(SSNAlertPacks.sticker(model.packEvent, caption ? model.headlineLead : '', caption ? detail : '', media, settings.alertPack.motion));
    return article;
  }

  const header = document.createElement('div');
  header.className = 'alert-header';

  const titleBadge = document.createElement('div');
  titleBadge.className = 'alert-title';
  titleBadge.textContent = model.title.toUpperCase();
  if (!settings.hideTitle) {
    header.appendChild(titleBadge);
  }

  if (!settings.hideSource) {
    if (!settings.badgeByTitle) {
      const spacer = document.createElement('div');
      spacer.className = 'alert-header-spacer';
      header.appendChild(spacer);
    }

    const sourceBadge = buildSourceBadge(model);
    if (sourceBadge) {
      header.appendChild(sourceBadge);
    }
  }

  const shell = document.createElement('div');
  shell.className = 'alert-shell';

  if (!settings.hideAvatar && normalizeText(model.avatar)) {
    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'alert-avatar';
    const avatarImg = document.createElement('img');
    avatarImg.src = model.avatar;
    avatarImg.alt = model.actor;
    avatarImg.loading = 'eager';
    avatarImg.onerror = () => {
      avatarWrap.remove();
      shell.classList.remove('has-avatar');
    };
    avatarWrap.appendChild(avatarImg);
    shell.appendChild(avatarWrap);
    shell.classList.add('has-avatar');
  }

  const copy = document.createElement('div');
  copy.className = 'alert-copy';

  const headline = document.createElement('div');
  headline.className = 'alert-headline';

  const actor = document.createElement('span');
  actor.className = 'alert-actor';
  actor.textContent = model.headlineLead;
  headline.appendChild(actor);

  const tail = document.createElement('span');
  tail.className = 'alert-tail';
  tail.textContent = ` ${model.headlineTail}`;
  headline.appendChild(tail);

  copy.appendChild(headline);

  if (!settings.hideSubtitle && normalizeText(model.subtitle)) {
    const subtitle = document.createElement('div');
    subtitle.className = 'alert-subtitle';
    subtitle.textContent = model.subtitle;
    copy.appendChild(subtitle);
  }

  if (!settings.hideMessage && shouldRenderBodyText(model)) {
    const message = document.createElement('div');
    message.className = 'alert-message';
    if (model.bodyIsHTML && window.SocialStreamChatHTML) {
      // Check the display copy: direct senders may bypass relay sanitization.
      message.innerHTML = SocialStreamChatHTML.sanitize(model.bodyText);
    } else {
      // Plain bodies stay literal; a missing helper also falls back to text.
      message.textContent = model.bodyText;
    }
    copy.appendChild(message);
  }

  const metaRow = document.createElement('div');
  metaRow.className = 'alert-meta';

  if (!settings.hideAmount && normalizeText(model.amount)) {
    const amount = document.createElement('span');
    amount.className = 'alert-pill alert-amount';
    amount.textContent = model.amount;
    metaRow.appendChild(amount);
  }

  if (model.viewerCount) {
    const viewerText = formatTranslation('alert-viewer-count', '{count} viewers', { count: model.viewerCount });
    if (!motionStyle || !tail.textContent.includes(viewerText)) {
      const viewers = document.createElement('span');
      viewers.className = 'alert-pill';
      viewers.textContent = viewerText;
      metaRow.appendChild(viewers);
    }
  }

  if (metaRow.childNodes.length) {
    copy.appendChild(metaRow);
  }

  shell.appendChild(copy);

  if (!settings.hideMedia && normalizeText(model.mediaUrl)) {
    const media = buildAlertMedia(model, shell);
    if (media) {
      shell.appendChild(media);
      shell.classList.add('has-media');
    }
  }

  if (header.querySelector('.alert-title, .source-badge')) {
    article.appendChild(header);
  }
  article.appendChild(shell);
  if (motionStyle) decorateMotionAlert(styleKey, model, shell, header, copy);

  const progress = document.createElement('div');
  progress.className = 'alert-progress';
  if (!settings.hideProgress) {
    article.appendChild(progress);
  }

  return article;
}

function buildSourceBadge(model) {
  const badge = document.createElement('div');
  badge.className = 'source-badge';

  if (typeof getColorFromType === 'function' && model.sourceKey) {
    const color = getColorFromType(model.sourceKey);
    if (color) {
      badge.style.setProperty('--source-color', color);
    }
  }

  const iconPath = SOURCE_ICON_MAP[model.sourceKey];
  if (iconPath) {
    const img = document.createElement('img');
    img.src = iconPath;
    img.alt = model.sourceLabel;
    img.loading = 'eager';
    img.onerror = () => img.remove();
    badge.appendChild(img);
  }

  const label = document.createElement('span');
  label.textContent = model.sourceLabel || 'Social Stream Ninja';
  badge.appendChild(label);
  return badge;
}

function buildAlertMedia(model, shell) {
  const mediaUrl = normalizeText(model.mediaUrl);
  if (!mediaUrl) {
    return null;
  }

  const mediaWrap = document.createElement('div');
  mediaWrap.className = 'alert-media';

  const tagName = model.mediaType === 'video' ? 'video' : 'img';
  const mediaElement = document.createElement(tagName);
  mediaElement.src = mediaUrl;

  if (tagName === 'video') {
    mediaElement.autoplay = true;
    mediaElement.muted = true;
    mediaElement.loop = !(settings.stack && settings.keep);
    mediaElement.playsInline = true;
    mediaElement.setAttribute('playsinline', '');
  } else {
    mediaElement.loading = 'eager';
    mediaElement.alt = `${model.title} media`;
  }

  mediaElement.onerror = () => {
    mediaWrap.remove();
    shell.classList.remove('has-media');
  };

  mediaWrap.appendChild(mediaElement);
  return mediaWrap;
}

function shouldRenderBodyText(model) {
  const bodyText = normalizeText(model.bodyText);
  if (!bodyText) {
    return false;
  }
  const combinedHeadline = `${normalizeText(model.headlineLead)} ${normalizeText(model.headlineTail)}`.trim().toLowerCase();
  return bodyText.toLowerCase() !== combinedHeadline;
}

function updateStatus(text, autoHideMs) {
  if (!elements.status) return;
  if (state.statusTimer) {
    clearTimeout(state.statusTimer);
    state.statusTimer = null;
  }
  elements.status.textContent = text;
  if (autoHideMs) {
    state.statusTimer = setTimeout(function () {
      if (elements.status && elements.status.textContent === text) {
        elements.status.textContent = '';
      }
      state.statusTimer = null;
    }, autoHideMs);
  }
}

function clearBlockedAudioStatus() {
  if (!elements.status) return;
  if (/^Audio blocked/.test(elements.status.textContent || '')) {
    updateStatus('');
  }
}

function clearActiveGeneratedSound(oscillator = null, gain = null) {
  const activeOscillator = oscillator || state.activeOscillator;
  const activeGain = gain || state.activeGain;

  if (activeOscillator) {
    if (state.activeOscillator === activeOscillator) {
      state.activeOscillator = null;
    }
    try {
      activeOscillator.onended = null;
      activeOscillator.disconnect();
    } catch (error) {
      log('oscillator cleanup failed', error);
    }
  }

  if (activeGain) {
    if (state.activeGain === activeGain) {
      state.activeGain = null;
    }
    try {
      activeGain.disconnect();
    } catch (error) {
      log('gain cleanup failed', error);
    }
  }
}

function stopActiveAlertSound() {
  if (spokenTips && window.TTS) TTS.stopPlayback();
  state.soundSequence += 1;
  if (state.finishSound) state.finishSound();
  if (elements.audio) {
    try {
      elements.audio.pause();
      elements.audio.currentTime = 0;
    } catch (error) {
      log('custom audio cleanup failed', error);
    }
  }

  if (state.activeOscillator) {
    try {
      state.activeOscillator.stop();
    } catch (error) {
      log('oscillator stop failed', error);
    }
  }

  clearActiveGeneratedSound();
}

function toAccentRgbTriplet(colorValue) {
  const trimmed = normalizeText(colorValue).replace(/^#/, '');
  const expanded = trimmed.length === 3
    ? trimmed.split('').map((char) => char + char).join('')
    : trimmed.slice(0, 6);

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return '139, 92, 246';
  }

  const r = parseInt(expanded.slice(0, 2), 16);
  const g = parseInt(expanded.slice(2, 4), 16);
  const b = parseInt(expanded.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function ensureAudioContext() {
  var AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!state.audioContext) {
    state.audioContext = new AudioContextCtor();
  }
  return state.audioContext;
}

async function resumeAudioContext() {
  var ctx = ensureAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended' && ctx.resume) {
    try {
      await ctx.resume();
    } catch (error) {
      log('audio context resume failed', error);
    }
  }
  if (ctx.state === 'running') {
    state.audioUnlocked = true;
    clearBlockedAudioStatus();
  }
  return ctx;
}

function attachAudioUnlockListeners() {
  var eventNames = ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'];
  var unlock = function () {
    resumeAudioContext().then(function (ctx) {
      if (ctx && ctx.state === 'running') {
        audioKeepAliveBlip();
        eventNames.forEach(function (eventName) {
          window.removeEventListener(eventName, unlock);
        });
      }
    });
  };
  eventNames.forEach(function (eventName) {
    window.addEventListener(eventName, unlock, { passive: true });
  });
}

function audioKeepAliveBlip() {
  try {
    var ctx = state.audioContext || ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      resumeAudioContext();
      return;
    }
    if (ctx.state !== 'running') return;
    var buf = ctx.createBuffer(1, ctx.sampleRate * 0.02, ctx.sampleRate);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var gain = ctx.createGain();
    gain.gain.value = 0.001;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  } catch (e) {}
}

function startAudioKeepAlive() {
  if (state.audioKeepAlive) return;
  audioKeepAliveBlip();
  state.audioKeepAlive = setInterval(audioKeepAliveBlip, 3000);
}

async function primeAudioPipeline() {
  var PRIME_STALE_MS = 3000;
  var now = Date.now();
  if (state.lastAudioTime && (now - state.lastAudioTime < PRIME_STALE_MS)) return;
  try {
    var ctx = await resumeAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    var buf = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var gain = ctx.createGain();
    gain.gain.value = 0.001;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    await new Promise(resolve => setTimeout(resolve, 80));
    state.lastAudioTime = Date.now();
  } catch (e) {
    log('audio prime failed', e);
  }
}

function noteBlockedAudio(error) {
  var name = error && error.name ? String(error.name) : '';
  if (name === 'NotAllowedError' || name === 'AbortError') {
    updateStatus('Audio blocked - click the overlay once to enable sound', 5000);
  }
}

// A category can include other events, e.g. hosts and redirects share the raid style.
function alertSoundRole(category, event, payload) {
  if (category === ALERT_CATEGORIES.RAID && event === 'raid') return 'raidonly';
  if (category === ALERT_CATEGORIES.SUBSCRIPTION) {
    if (event === 'sponsorship' && /^youtube(shorts)?$/.test(payload.type)) {
      return payload.meta?.isUpgrade === true ? 'resub' : 'newsub';
    }
    if (['new_subscriber', 'new-subscriber', 'subscription'].includes(event)) return 'newsub';
    if (['resub', 'membermilestone', 'membership_milestone', 'member_milestone'].includes(event)) return 'resub';
    if (['subscription_gift', 'subgift', 'giftpurchase', 'gift_membership', 'membership_gift', 'community_gift'].includes(event)) return 'giftsub';
  }
  if (category === ALERT_CATEGORIES.DONATION) {
    if (event === 'superchat' || event === 'supersticker') return event;
    if (event === 'gift' && payload.type === 'streamlabs' && payload.membership === 'gift_recipient') return '';
    if (['gift', 'gift_sent', 'live_gift', 'tiktok_gift', 'jeweldonation'].includes(event)) return 'paidgift';
  }
  return '';
}

const lastAlertSounds = new Map();
function chooseAlertSound(value) {
  if (!value || !value.startsWith('ssnset:')) return value;
  const selected = SSNAlertPacks.pickSound(value, lastAlertSounds.get(value));
  lastAlertSounds.set(value, selected);
  return selected;
}

// Keep animation tied to playback start. Only the narration waits for the clip.
function waitForAlertAudio(audio, duration = audio.duration) {
  return new Promise(resolve => {
    if (audio.ended || audio.paused) { resolve(); return; }
    function finish() {
      clearTimeout(timeout);
      audio.removeEventListener('ended', finish);
      audio.removeEventListener('error', finish);
      state.finishSound = null;
      resolve();
    }
    const timeout = setTimeout(finish, Number.isFinite(duration) ? duration * 1000 + 3000 : 30000);
    state.finishSound = finish;
    audio.addEventListener('ended', finish);
    audio.addEventListener('error', finish);
  });
}

async function playAlertSound(model) {
  if (!settings.beep) {
    return;
  }

  stopActiveAlertSound();

  const categorySound = model.category && settings.categorySounds[model.category];
  const soundToken = state.soundSequence;
  const specificSound = settings.categorySounds[model.soundRole];
  const override = chooseAlertSound(model.effectSound || specificSound || categorySound || settings.customBeep);
  const clip = !override && model.packEvent && SSNAlertPacks.sound(model.packEvent);
  if (!override && model.packEvent && !clip) return;
  const customSrc = override || (clip && clip.url);

  if (customSrc && elements.audio) {
    try {
      elements.audio.src = window.SSNHostedSoundPackURL(customSrc);
      elements.audio.volume = clip ? Math.min(1, settings.beepVolume * clip.gain) : settings.beepVolume;
      elements.audio.currentTime = 0;
      await new Promise((resolve, reject) => {
        const ready = () => { cleanup(); resolve(); };
        const fail = (e) => { cleanup(); reject(e); };
        const timeout = setTimeout(() => { cleanup(); resolve(); }, 3000);
        function cleanup() {
          clearTimeout(timeout);
          elements.audio.removeEventListener('canplaythrough', ready);
          elements.audio.removeEventListener('error', fail);
        }
        elements.audio.addEventListener('canplaythrough', ready, { once: true });
        elements.audio.addEventListener('error', fail, { once: true });
        elements.audio.load();
      });
      if (state.soundSequence !== soundToken) return;
      await primeAudioPipeline();
      if (state.soundSequence !== soundToken) return;
      await elements.audio.play();
      if (state.soundSequence !== soundToken) return;
      state.lastAudioTime = Date.now();
      if (settings.waitForSound || /^\.\/audio\/stream\/(?:voice|mix)-/.test(customSrc)) {
        return { finished: waitForAlertAudio(elements.audio) };
      }
      return;
    } catch (error) {
      if (state.soundSequence !== soundToken) return;
      noteBlockedAudio(error);
      log('custom beep failed', error);
      if (clip) return;
    }
  }

  if (model.category === ALERT_CATEGORIES.LIKE) return;

  try {
    var ctx = await resumeAudioContext();
    if (state.soundSequence !== soundToken) return;
    if (!ctx || ctx.state !== 'running') {
      updateStatus('Audio blocked - click the overlay once to enable sound', 5000);
      return;
    }
    await primeAudioPipeline();

    if (state.soundSequence !== soundToken) return;

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(state.audioContext.destination);
    state.activeOscillator = oscillator;
    state.activeGain = gain;

    const baseFrequency = ({
      [ALERT_CATEGORIES.FOLLOW]: 540,
      [ALERT_CATEGORIES.SUBSCRIPTION]: 620,
      [ALERT_CATEGORIES.DONATION]: 720,
      [ALERT_CATEGORIES.BITS]: 840,
      [ALERT_CATEGORIES.RAID]: 460,
      [ALERT_CATEGORIES.AUCTION]: 900,
      [ALERT_CATEGORIES.HYPE]: 760
    })[model.category] || 580;

    const now = ctx.currentTime;
    oscillator.type = model.category === ALERT_CATEGORIES.RAID ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(baseFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(baseFrequency * 1.18, now + 0.08);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, settings.beepVolume), now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    oscillator.onended = () => {
      clearActiveGeneratedSound(oscillator, gain);
    };
    const chimeDuration = 0.32;
    oscillator.start(now);
    oscillator.stop(now + chimeDuration);
    state.lastAudioTime = Date.now();
    if (spokenTips && settings.waitForSound) {
      return { finished: waitForAlertAudio(oscillator, chimeDuration) };
    }
  } catch (error) {
    log('beep generation failed', error);
    clearActiveGeneratedSound();
  }
}

window.__multiAlertsOverlay = {
  getSettings() {
    return {
      stack: settings.stack, limit: settings.limit, keep: settings.keep,
      roomID: settings.roomID,
      password: settings.password,
      showTime: settings.showTime,
      cooldown: settings.cooldown,
      queueEnabled: settings.queueEnabled,
      maxQueue: settings.maxQueue,
      minShowTime: settings.minShowTime,
      minDonationValue: settings.minDonationValue,
      beep: settings.beep,
      beepVolume: settings.beepVolume,
      customBeep: settings.customBeep,
      categorySounds: Object.assign({}, settings.categorySounds),
      alertEffects: settings.alertEffects.map(effect => Object.assign({}, effect)),
      compact: settings.compact,
      hideAvatar: settings.hideAvatar,
      hideMedia: settings.hideMedia,
      hideSource: settings.hideSource,
      hideAmount: settings.hideAmount,
      hideSubtitle: settings.hideSubtitle,
      hideTitle: settings.hideTitle,
      hideMessage: settings.hideMessage,
      hideProgress: settings.hideProgress,
      includeSources: Array.from(settings.includeSources),
      excludeSources: Array.from(settings.excludeSources),
      includeSourceMatches: Array.from(settings.includeSourceMatches),
      excludeSourceMatches: Array.from(settings.excludeSourceMatches),
      align: settings.align,
      valign: settings.valign,
      scale: settings.scale,
      mediaScale: settings.mediaScale,
      headlineScale: settings.headlineScale,
      detailScale: settings.detailScale,
      pageBg: settings.pageBg,
      chroma: settings.chroma,
      transparent: settings.transparent,
      flat: settings.flat,
      cardRadius: settings.cardRadius,
      accent: settings.accent,
      colorByPlatform: settings.colorByPlatform,
      categoryAccents: Object.assign({}, settings.categoryAccents),
      cardBg: settings.cardBg,
      textColor: settings.textColor,
      animation: settings.animation,
      previewOnly: settings.previewOnly,
      showStatus: settings.showStatus,
      debug: settings.debug,
      useSocket: settings.useSocket,
      serverURL: settings.serverURL,
      styles: Object.assign({}, settings.styles),
      disabledCategories: Object.assign({}, settings.disabledCategories)
    };
  },
  getState() {
    return {
      visibleCount: alertBoard ? alertBoard.rows().length : (state.currentAlert ? 1 : 0),
      queueLength: state.queue.length,
      hasAlert: alertBoard ? alertBoard.rows().length > 0 : Boolean(state.currentAlert),
      blockedUntil: state.blockedUntil,
      currentCategory: state.currentAlert ? state.currentAlert.category : '',
      currentTitle: state.currentAlert ? state.currentAlert.title : '',
      statusText: elements.status ? elements.status.textContent : ''
    };
  },
  preview(descriptor, options) {
    if (options && typeof options === 'object') {
      handlePreviewMessage({
        __multiAlertsPreviewEnvelope: true,
        payload: descriptor,
        silent: Boolean(options.silent)
      });
      return;
    }
    handlePreviewMessage(descriptor);
  },
  sendPayload(payload) {
    handleIncomingPayload(payload);
  },
  clear(options) {
    clearAlert(options || {});
  }
};
