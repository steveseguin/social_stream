export { safeHtml, htmlToText, getChatPreviewText } from '../../shared/utils/html.js';

// Lite receives both native events and normalized rows from other sessions.
// Match the sender, never the room, gift recipient or message ID.
export function checkLiteViewer(row, type = row.type, raw = row.raw || {}) {
  if (type !== 'twitch' && type !== 'kick') return null;
  if (type === 'twitch' && row.event === 'subscription_gift' && row.chatname === 'Anonymous' && !row.chatimg) return null;
  const tags = raw.tags || raw.userstate || {};
  const sender = raw.gifter || raw.gifted_by || raw.sender || raw.user || {};
  const parent = raw.metadata?.original_sender || raw.reply_to?.sender || {};
  return globalThis.SSNChatRetention?.check({
    type, event: row.event,
    userid: row.userid || row.userId || tags['user-id'] || sender.user_id || sender.userId ||
      sender.id || sender.identity?.id || raw.sender_id || row.user_id,
    username: row.username || tags.username || tags.login || sender.username || sender.user_login ||
      sender.slug || raw.username || row.chatname || sender.display_name || sender.name,
    meta: {
      ...row.meta,
      reply: row.meta?.reply || {
        userId: tags['reply-parent-user-id'] || parent.id || parent.user_id,
        username: tags['reply-parent-user-login'] || parent.username || parent.slug
      }
    }
  }, true);
}

// Recheck after emotes load. Raw tags and previews can still contain the quoted text.
export function liteCaptureCopy(row, decision) {
  if (decision?.matched) return null;
  if (!decision?.parentMatched) return row;
  const copy = { ...SSNChatRetention.captureCopy(row, decision) };
  delete copy.raw;
  delete copy.rawMessage;
  delete copy.previewText;
  if (copy.meta?.plainText) {
    copy.meta = { ...copy.meta };
    delete copy.meta.plainText;
  }
  return copy;
}

export function randomSessionId() {
  if (window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  }
  if (window.crypto && window.crypto.getRandomValues) {
    const bytes = new Uint8Array(6);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2, 14);
}

export function formatTime(value = Date.now()) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(value);
  } catch (err) {
    return new Date(value).toLocaleTimeString();
  }
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

export function debounce(fn, wait = 250) {
  let timer = null;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
}
