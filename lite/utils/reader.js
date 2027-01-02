import { storage } from './storage.js';
import { formatTime } from './helpers.js';

const names = ['#ffac91', '#83d6ff', '#84e6bd', '#d7b4ff', '#ffb3db', '#ffdb84', '#a7bdff'];
const bots = /^(?:nightbot|streamelements|streamlabs|moobot|fossabot|wizebot|botrix|sery_bot)$/i;
const byId = id => document.getElementById('reader-' + id);

function viewerKey(payload) {
  const name = String(payload.chatname || '').trim();
  if (!name) return '';
  // Lite's Twitch adapter uses userId. Kick supplies the sender on its original event.
  const sender = payload.type === 'kick' && payload.raw && (payload.raw.sender || payload.raw.user);
  const value = payload.userid ?? payload.userId ?? (sender && sender.id);
  const id = typeof value === 'number' || typeof value === 'string' ? String(value) : '';
  if (!id && payload.type === 'tiktok' && payload.username) {
    return JSON.stringify([payload.type, 'handle', String(payload.username).toLowerCase()]);
  }
  return JSON.stringify([payload.type, id ? 'id' : 'name', id || name]);
}

function line(parent, tag, value) {
  const el = document.createElement(tag);
  el.textContent = value;
  parent.appendChild(el);
  return el;
}

// Reader preferences affect only this screen. Nothing here sends commands to a host or a channel.
export function initReader({ section, entries, render, getText, getPlatform, isPhone,
  setDonations, setTts, clear, speechSupported, speak, maybeSpeak }) {
  const sheet = byId('sheet');
  const settings = byId('settings');
  const person = byId('person');
  const options = byId('options');
  const sound = byId('sound');
  const live = byId('live');
  const prefs = storage.get('reader.settings', {});
  const config = prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? prefs : {};
  const stored = storage.get('reader.muted', []);
  const muted = new Map();
  if (Array.isArray(stored)) stored.forEach(user => {
    if (user && typeof user.key === 'string' && user.key) muted.set(user.key, user);
  });
  const compactMedia = matchMedia('(max-width: 820px), (pointer: coarse) and (max-width: 1000px)');
  let selected = null;
  let opener = null;
  let words = [];
  let timer = null;
  let lastShown = 0;
  let voices = [];

  function syncDisplay() {
    const small = isPhone || compactMedia.matches;
    const compact = typeof config.compact === 'boolean' ? config.compact : small;
    const black = typeof config.black === 'boolean' ? config.black : small;
    byId('compact').checked = compact;
    byId('black').checked = black;
    byId('time').checked = typeof config.time === 'boolean' ? config.time : !compact;
    section.classList.toggle('reader-compact', compact);
    section.classList.toggle('reader-black', black);
    section.classList.toggle('reader-hide-time', !byId('time').checked);
    section.classList.toggle('reader-bottom', byId('bottom').checked);
  }

  function markFilters() {
    options.classList.toggle('filtered', Boolean(config.commands || config.links || config.bots || words.length ||
      muted.size || byId('donations').checked || Number(byId('delay').value)));
  }

  function readWords() {
    words = byId('words').value.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  }

  function hidden(entry) {
    const p = entry.payload;
    if (muted.size && muted.has(viewerKey(p))) return true;
    if (config.bots && (p.bot === true || bots.test(String(p.chatname || '').replace(/^@/, '')))) return true;
    if (!config.commands && !config.links && !words.length) return false;
    if (entry.filterText === undefined) entry.filterText = getText(p).trim().toLowerCase();
    const value = entry.filterText;
    return (config.commands && /^[!/]/.test(value)) ||
      (config.links && /\b(?:https?:\/\/|www\.)\S+/i.test(value)) ||
      words.some(word => value.includes(word));
  }

  function reveal(entry) {
    entry.waiting = false;
    if (entry.pendingSpeech) {
      entry.pendingSpeech = false;
      maybeSpeak(entry);
    }
  }

  // Pace the local feed only. The original timeline remains available for catch-up and filtering.
  function advance(jump) {
    clearTimeout(timer);
    timer = null;
    const delayed = entries.filter(e => e.waiting);
    const interval = Number(byId('delay').value) * 1000;
    const now = Date.now();
    // Catch up before queued posts can push every visible row out of the 80-entry feed.
    if (jump || !interval || delayed.length >= 20) {
      while (delayed.length) reveal(delayed.pop());
      lastShown = 0;
    } else if (delayed.length && now - lastShown >= interval) {
      reveal(delayed.pop());
      lastShown = now;
    }
    if (delayed.length) {
      timer = setTimeout(() => {
        advance(false);
        render();
      }, Math.max(1, lastShown + interval - now));
      live.textContent = 'Jump to live (' + delayed.length + ')';
    }
    live.hidden = !delayed.length;
  }

  function pace(entry) {
    if (entry.kind !== 'event' || !Number(byId('delay').value) || hidden(entry)) return;
    if (byId('donations').checked && !entry.support) return;
    entry.waiting = true;
    advance(false);
  }

  function jump() {
    markFilters();
    advance(true);
    render();
  }
  live.addEventListener('click', () => {
    jump();
    document.getElementById('activity-log').scrollTop = 0;
  });

  function cancelSpeech() {
    if (!speechSupported) return;
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }

  function show(user, button) {
    selected = user;
    opener = button;
    settings.hidden = !!user;
    person.hidden = !user;
    byId('title').textContent = user ? user.name : 'Chat settings';
    if (user) {
      byId('viewer').textContent = getPlatform(user.type);
      showHistory();
    } else {
      showMuted();
      fillVoices();
    }
    sheet.hidden = false;
    if (sheet.showModal && !sheet.open) sheet.showModal();
    else sheet.setAttribute('open', '');
    sheet.scrollTop = 0;
    byId('close').focus({ preventScroll: true });
  }

  function close() {
    if (sheet.close && sheet.open) sheet.close();
    sheet.removeAttribute('open');
    sheet.hidden = true;
    selected = null;
    (opener && opener.isConnected ? opener : options).focus({ preventScroll: true });
  }

  function persistMuted() {
    storage.set('reader.muted', Array.from(muted.values()));
    cancelSpeech();
    jump();
  }

  function showMuted() {
    const list = byId('muted');
    list.textContent = '';
    if (!muted.size) list.textContent = 'No muted viewers';
    muted.forEach(user => {
      const row = line(list, 'div', '');
      line(row, 'span', user.name + ' · ' + getPlatform(user.type));
      const button = line(row, 'button', 'Unmute');
      button.className = 'btn btn--ghost';
      button.setAttribute('aria-label', 'Unmute ' + user.name);
      button.onclick = () => {
        muted.delete(user.key);
        persistMuted();
        showMuted();
        (list.querySelector('button') || byId('close')).focus();
      };
    });
  }

  function showHistory() {
    if (!selected) return;
    const history = byId('history');
    history.textContent = '';
    entries.forEach(entry => {
      const p = entry.payload;
      if (!p || entry.waiting || viewerKey(p) !== selected.key || hidden(entry)) return;
      const row = line(history, 'div', '');
      line(row, 'time', formatTime(entry.timestamp));
      line(row, 'span', [p.hasDonation, getText(p) || p.subtitle || p.membership || (p.contentimg ? 'Shared image' : p.event)].filter(Boolean).join(' '));
    });
    if (!history.childElementCount) history.textContent = 'No recent messages';
  }

  function decorate(card, button, entry) {
    const p = entry.payload;
    const key = viewerKey(p);
    if (entry.support) card.classList.add('reader-support');
    if (!key) return;
    let hash = 5381;
    for (const c of key) hash = ((hash * 33) ^ c.charCodeAt(0)) >>> 0;
    card.style.setProperty('--reader-name', names[hash % names.length]);
    card.classList.add('reader-user');
    button.title = 'Recent messages and mute';
    button.setAttribute('aria-label', button.textContent + ', recent messages and mute');
    button.setAttribute('aria-haspopup', 'dialog');
    card.addEventListener('click', event => {
      if (event.target.closest('a') || (event.detail && window.getSelection()?.isCollapsed === false)) return;
      let name = String(p.chatname);
      if (p.type === 'tiktok' && p.username) {
        const handle = String(p.username).replace(/^@/, '');
        if (handle && name.replace(/^@/, '').toLowerCase() !== handle.toLowerCase()) name += ' (@' + handle + ')';
      }
      show({ key, name, type: p.type }, button);
    });
  }

  byId('mute').onclick = () => {
    if (!selected) return;
    muted.set(selected.key, selected);
    persistMuted();
    close();
  };
  byId('close').onclick = close;
  sheet.addEventListener('cancel', event => { event.preventDefault(); close(); });
  sheet.addEventListener('click', event => {
    if (event.target !== sheet) return;
    const bounds = sheet.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
  });
  options.hidden = false;
  options.onclick = () => show(null, options);
  byId('clear').onclick = () => { clear(); close(); };
  const tabs = Array.from(settings.querySelectorAll('[data-tab]'));
  tabs.forEach(button => {
    button.onclick = () => {
      tabs.forEach(tab => {
        tab.setAttribute('aria-pressed', String(button === tab));
        byId(tab.dataset.tab).hidden = button !== tab;
      });
      sheet.scrollTop = 0;
    };
  });

  function fillVoices() {
    if (!speechSupported) return;
    if (!window.speechSynthesis.getVoices) return;
    voices = window.speechSynthesis.getVoices();
    const list = byId('voice');
    list.length = 1;
    voices.forEach(v => list.add(new Option(v.name + ' (' + v.lang + ')', v.voiceURI)));
    list.value = config.voice || '';
    if (list.selectedIndex < 0) list.selectedIndex = 0;
  }

  // On iPhone and iPad, the first utterance needs a user gesture. A chat
  // message arrives asynchronously, so unlock speech while enabling it.
  const needsSpeechTap = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function unlockSpeech(event) {
    if (event && !event.isTrusted) return;
    document.removeEventListener('click', unlockSpeech);
    if (!byId('tts').checked || event?.target === byId('preview')) return;
    try {
      const silent = new SpeechSynthesisUtterance('.');
      silent.volume = 0;
      speechSynthesis.speak(silent);
    } catch (_) {
      // The voice preview remains available if the device rejects the request.
    }
  }

  function syncSpeech(enabled) {
    byId('tts').checked = enabled;
    sound.setAttribute('aria-pressed', String(enabled));
    if (needsSpeechTap && speechSupported) {
      document.removeEventListener('click', unlockSpeech);
      if (enabled) {
        if (navigator.userActivation?.isActive) unlockSpeech();
        else document.addEventListener('click', unlockSpeech); // Restored preference after reload.
      }
    }
    if (!enabled) entries.forEach(entry => { entry.pendingSpeech = false; });
  }

  function tune(utterance) {
    const voice = voices.find(v => v.voiceURI === config.voice);
    if (voice) utterance.voice = voice;
    utterance.rate = Number(byId('rate').value);
  }

  const speechStatus = byId('speech-status');
  if (speechSupported) {
    sound.hidden = false;
    sound.onclick = () => setTts(!byId('tts').checked);
    byId('tts').onchange = () => setTts(byId('tts').checked);
    fillVoices();
    if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', fillVoices);
    byId('preview').onclick = () => {
      speechStatus.hidden = true;
      cancelSpeech();
      speak('Your chat will sound like this.', () => {
        speechStatus.hidden = false;
        speechStatus.textContent = 'Voice unavailable. Try another voice.';
      });
    };
  } else {
    byId('speech').querySelectorAll('label,button').forEach(el => { el.hidden = true; });
    speechStatus.hidden = false;
    speechStatus.textContent = 'Speech is unavailable in this browser.';
  }
  byId('donations').onchange = () => setDonations(byId('donations').checked);
  compactMedia.addListener(syncDisplay);
  ['compact', 'black', 'time', 'bottom', 'commands', 'links', 'bots', 'words', 'names', 'visible', 'voice', 'rate', 'delay'].forEach(key => {
    const field = byId(key);
    if (field.type === 'checkbox') field.checked = key === 'names' ? config[key] !== false : config[key] === true;
    else if (key !== 'voice' && config[key] != null) field.value = String(config[key]);
    const apply = () => {
      config[key] = field.type === 'checkbox' ? field.checked : field.value;
      storage.set('reader.settings', config);
      if (key === 'rate') byId('speed').textContent = field.value + 'x';
      if (['compact', 'black', 'time', 'bottom'].includes(key)) syncDisplay();
      if (key === 'bottom') document.getElementById('activity-log').scrollTop = 0;
      if (['commands', 'links', 'bots', 'words', 'delay'].includes(key)) {
        readWords();
        if (key !== 'delay') cancelSpeech();
        jump();
      }
    };
    field.addEventListener(field.type === 'range' || field.type === 'text' ? 'input' : 'change', apply);
  });
  byId('speed').textContent = byId('rate').value + 'x';
  readWords();
  syncDisplay();
  return { hidden, pace, jump, decorate, syncSpeech, tune, close,
    removed() { advance(false); showHistory(); },
    includeNames: () => byId('names').checked,
    visibleOnly: () => byId('visible').checked };
}
