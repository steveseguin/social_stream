(function () {
  'use strict';
    function siteText(label, values) {
        if (window.SSNSiteTranslate) return window.SSNSiteTranslate(label, values);
        return label.replace(/\{(\d+)\}/g, function (match, index) { return values && index < values.length ? values[index] : match; });
    }
    function sourceURL(value) { return window.SSNSiteSourceURL ? window.SSNSiteSourceURL(value) : new URL(value, location.href).href; }

  var cards = Array.prototype.slice.call(document.querySelectorAll('.gallery-card'));
  var filters = Array.prototype.slice.call(document.querySelectorAll('[data-category]'));
  var search = document.getElementById('gallery-search');
  var eventLayout = document.getElementById('gallery-event-layout');
  var session = document.getElementById('gallery-session');
  var password = document.getElementById('gallery-password');
  var setup = document.getElementById('gallery-setup');
  var count = document.getElementById('gallery-count');
  var dialog = document.getElementById('gallery-lightbox');
  var close = document.getElementById('gallery-close');
  var lastFocus = null;
  // Leave room for the fixed header and any wrapped rows of sticky filters
  // when the browser scrolls a focused card action into view.
  var header = document.querySelector('.site-header');
  var controls = document.querySelector('.gallery-controls');
  var inset = 0;
  function measureToolbar() {
    inset = getComputedStyle(header).position === 'fixed' ? header.getBoundingClientRect().height : 0;
    var filtersHeight = getComputedStyle(controls).position === 'sticky' ? controls.getBoundingClientRect().height : 0;
    inset += filtersHeight;
    document.documentElement.style.setProperty('--gallery-filters-height', filtersHeight + 'px');
    if (inset) inset += 6;
    document.documentElement.style.setProperty('--gallery-inset', inset + 'px');
  }
  measureToolbar();
  if (window.ResizeObserver) {
    var toolbarObserver = new ResizeObserver(measureToolbar);
    toolbarObserver.observe(header);
    toolbarObserver.observe(controls);
  } else window.addEventListener('resize', measureToolbar);
  var category = 'all';
  var theme = document.getElementById('gallery-theme');
  var matching = document.getElementById('gallery-matching');
  var matchingTitle = document.getElementById('gallery-matching-title');
  var motion = document.getElementById('gallery-set-motion');
  var setLinks = document.getElementById('gallery-set-links');
  var setStatus = document.getElementById('gallery-set-status');
  var collections = Object.create(null);
  var selectedSet = null;
  var sessionForm = document.getElementById('gallery-copy-setup');
  var formHome = sessionForm.parentNode;
  var copyResult = document.getElementById('gallery-copy-result');
  var copyValue = document.getElementById('gallery-copy-value');
  var pendingAction = null;
  cards.forEach(function (card) {
    if (!card.dataset.collection) return;
    var key = card.dataset.collection;
    if (!collections[key]) collections[key] = Object.create(null);
    collections[key][card.dataset.kind] = card;
  });
  var imported = null;
  function overlayURL(card, still) {
    var url = imported && card === imported.card && imported.base
      ? new URL(card.dataset.path, imported.base)
      : new URL(sourceURL('../' + card.dataset.path));
    if (card.customSettings) url.search = card.customSettings.toString();
    if (card.liveSettings) {
      // Retain an explicit window flag from the pasted link only once.
      if (card.liveSettings.has('transparent')) url.searchParams.delete('transparent');
      card.liveSettings.forEach(function (value, key) { url.searchParams.append(key, value); });
    }
    url.searchParams.set('session', session.value.trim());
    if (password.value) url.searchParams.set('password', password.value);
    if (!still && card.micFields) card.micFields.forEach(function (field) {
      if (!field.disabled && field.value) url.searchParams.set(field.name, field.value);
    });
    if (still) url.searchParams.set('staticart', '');
    else if (still === false) url.searchParams.delete('staticart');
    return url.href;
  }
  function updateSetLinks() {
    if (!selectedSet) return;
    var ready = Boolean(session.value.trim());
    Array.prototype.forEach.call(setLinks.children, function (row) {
      var url = ready ? overlayURL(selectedSet[row.dataset.kind], !motion.checked) : '';
      row.querySelector('input').value = url;
      row.querySelector('button').disabled = !ready;
      var link = row.querySelector('a');
      if (ready) link.href = url;
      else link.removeAttribute('href');
      link.setAttribute('aria-disabled', String(!ready));
    });
    setStatus.textContent = ready ? 'Ready to copy into OBS.' : 'Enter your session ID above to create the links.';
  }
  function copyLink(input, status, notice, trigger) {
    var value = input.value;
    function fallback() {
      if (!input.isConnected || input.value !== value) return;
      var wasHidden = input.hidden;
      input.hidden = false;
      input.focus();
      input.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (error) {}
      if (copied && wasHidden) {
        input.hidden = true;
        trigger.focus({preventScroll: true});
      }
      status.textContent = copied ? notice : siteText('Link selected. Press Ctrl+C (Command+C on Mac) to copy.');
    }
    if (!value) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(function () {
        if (input.isConnected && input.value === value) status.textContent = notice;
      }, fallback);
    } else fallback();
  }
  function copySelectedText(event) {
    // Chromium otherwise copies the masking dots, including with execCommand.
    if (!event.clipboardData) return;
    var input = event.currentTarget;
    event.clipboardData.setData('text/plain', input.value.slice(input.selectionStart, input.selectionEnd));
    event.preventDefault();
  }
  copyValue.addEventListener('copy', copySelectedText);

  function closeSessionForm() {
    if (!pendingAction) return;
    pendingAction.hidden = false;
    pendingAction.parentNode.classList.remove('session-form-open');
    sessionForm.hidden = true;
    sessionForm.reset();
    formHome.appendChild(sessionForm);
    pendingAction = null;
  }
  function showSessionForm(card, action) {
    copyResult.hidden = true;
    if (card.contains(pendingAction)) {
      pendingAction.hidden = false;
    } else {
      closeSessionForm();
      sessionForm.elements.password.value = password.value;
      card.querySelector('.gallery-card-content').appendChild(sessionForm);
    }
    pendingAction = action;
    action.hidden = true;
    action.parentNode.classList.add('session-form-open');
    var label = action.classList.contains('gallery-open')
      ? siteText('Open {0} overlay', [card.querySelector('h2').textContent]) : action.textContent;
    sessionForm.querySelector('[type="submit"]').textContent = label;
    sessionForm.setAttribute('aria-label', action.getAttribute('aria-label') || label);
    sessionForm.hidden = false;
    sessionForm.elements.session.focus();
    sessionForm.scrollIntoView({block: 'nearest'});
  }
  function copyCardLink(card, share) {
    var returning = card.contains(pendingAction);
    closeSessionForm();
    var trigger = card.querySelector(share ? '.gallery-share' : '.gallery-copy');
    if (returning) trigger.focus({preventScroll: true});
    card.querySelector('.gallery-card-content').appendChild(copyResult);
    copyResult.hidden = false;
    copyValue.hidden = true;
    copyValue.classList.toggle('gallery-private-url', !share);
    copyValue.value = share ? trigger.href : overlayURL(card);
    var status = document.getElementById('gallery-copy-status');
    status.textContent = '';
    copyLink(copyValue, status, share ? siteText('Public preset link copied.') : siteText('Copied. Paste into an OBS Browser Source.'), trigger);
  }
  sessionForm.addEventListener('submit', function (event) {
    event.preventDefault();
    if (!pendingAction) return;
    var entered = sessionForm.elements.session.value.trim();
    if (!entered) { sessionForm.elements.session.focus(); return; }
    var action = pendingAction;
    session.value = entered;
    password.value = sessionForm.elements.password.value;
    // Typed here by the visitor: no longer the session the page was given.
    session.removeAttribute('data-ssn-filled');
    session.dispatchEvent(new Event('input'));
    if (action.classList.contains('gallery-open')) {
      closeSessionForm();
      action.focus({preventScroll: true});
      action.click();
    } else {
      copyCardLink(action.closest('.gallery-card'), false);
    }
  });
  function cancelSessionForm() {
    var action = pendingAction;
    closeSessionForm();
    if (action) action.focus();
  }
  document.getElementById('gallery-copy-cancel').addEventListener('click', cancelSessionForm);
  sessionForm.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') cancelSessionForm();
  });
  cards.forEach(function (card) {
    var button = card.querySelector('.gallery-use-set');
    var group = collections[card.dataset.collection];
    if (!button || !group || !group.featured || !group.alerts) return;
    button.hidden = false;
    button.addEventListener('click', function () {
      closeSessionForm();
      selectedSet = group;
      matchingTitle.textContent = group.featured.querySelector('h2').textContent;
      setLinks.textContent = '';
      ['chat', 'featured', 'alerts'].forEach(function (kind) {
        if (!group[kind]) return;
        var label = {chat: 'Chat', featured: 'Featured message', alerts: 'Alerts'}[kind];
        var row = document.createElement('div');
        row.className = 'gallery-set-row';
        row.dataset.kind = kind;
        var image = document.createElement('img');
        image.src = group[kind].querySelector('.gallery-preview img').src;
        image.alt = siteText('{0} preview', [siteText(label)]);
        var field = document.createElement('label');
        field.textContent = label;
        var input = document.createElement('input');
        input.type = 'text'; input.readOnly = true;
        input.spellcheck = false;
        input.placeholder = 'Enter your session ID above';
        input.addEventListener('copy', copySelectedText);
        field.appendChild(input);
        var actions = document.createElement('div');
        actions.className = 'gallery-set-actions';
        var copy = document.createElement('button');
        copy.type = 'button'; copy.textContent = 'Copy link';
        copy.setAttribute('aria-label', siteText('Copy {0} link', [siteText(label)]));
        copy.addEventListener('click', function () { copyLink(input, setStatus, siteText('Link copied.'), copy); });
        var open = document.createElement('a');
        open.textContent = 'Open'; open.target = '_blank'; open.rel = 'noopener';
        open.setAttribute('aria-label', siteText('Open {0} overlay', [siteText(label)]));
        actions.appendChild(copy); actions.appendChild(open);
        row.appendChild(image); row.appendChild(field); row.appendChild(actions);
        setLinks.appendChild(row);
      });
      matching.hidden = false;
      setup.open = true;
      updateSetLinks();
      if (session.value.trim()) matchingTitle.focus();
      else session.focus();
      (session.value.trim() ? matching : setup).scrollIntoView({block: 'start'});
    });
  });
  motion.addEventListener('change', updateSetLinks);
  function updateThemeLabel() { if (!theme) return; theme.textContent = document.documentElement.classList.contains('dark-mode') ? 'Light mode' : 'Dark mode'; }
  updateThemeLabel();
  if (theme) theme.addEventListener('click', function () {
    var dark = document.documentElement.classList.toggle('dark-mode');
    try { localStorage.setItem('darkMode', String(dark)); } catch (error) {}
    updateThemeLabel();
  });
  function filterCards() {
    var terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    var visible = 0;
    cards.forEach(function (card) {
      var match = (!eventLayout || !eventLayout.value || card.dataset.path.indexOf(eventLayout.value) !== -1) && (category === 'all' || card.dataset.kind === category) && terms.every(function (term) { return (card.dataset.search + ' ' + card.textContent.toLowerCase()).indexOf(term) !== -1; });
      card.hidden = !match;
      if (match) visible++;
    });
    if (pendingAction && pendingAction.closest('.gallery-card').hidden) closeSessionForm();
    count.textContent = siteText('{0} of {1} overlays', [visible, cards.length]);
    document.getElementById('gallery-empty').hidden = visible !== 0;
    if (!visible) {
      var studio = document.getElementById('gallery-studio-search');
      if (studio) studio.hash = terms.length ? 'q=' + encodeURIComponent(search.value.trim()) : '';
    }
    filters.forEach(function (button) { button.setAttribute('aria-pressed', String(button.dataset.category === category)); });
  }
  filters.forEach(function (button) {
    button.addEventListener('click', function () {
      category = button.dataset.category;
      if (eventLayout && category !== 'alerts') eventLayout.value = '';
      filterCards();
    });
  });
  search.addEventListener('input', filterCards);
  if (eventLayout) eventLayout.addEventListener('change', function () { category = eventLayout.value ? 'alerts' : category; filterCards(); });
  function updateLinks(editedCard) {
    copyResult.hidden = true;
    copyValue.value = '';
    (editedCard && editedCard.customSettings ? [editedCard] : cards).forEach(function (card) {
      var link = card.querySelector('.gallery-open');
      if (!session.value.trim()) { link.href = '#gallery-setup'; return; }
      link.href = overlayURL(card);
    });
    updateSetLinks();
  }
  session.addEventListener('input', function () {
    // Session setup can be filled while a card is still asking for an ID.
    // Leave an in-progress card entry alone.
    if (pendingAction && session.value.trim() && !sessionForm.elements.session.value &&
        (!sessionForm.elements.password.value || sessionForm.elements.password.value === password.value)) {
      if (sessionForm.contains(document.activeElement)) cancelSessionForm();
      else closeSessionForm();
    }
    updateLinks();
  });
  password.addEventListener('input', updateLinks);
  function hasSoundReaction(card) {
    var path = card.dataset.path.split('?')[0];
    var settings = new URLSearchParams(card.dataset.path.split('?')[1]);
    var style = settings.get('style') || settings.get('followstyle');
    switch (path) {
    case 'themes/compact-clean.html': return /^(music|art-music|scene-(aurora|solar|abyss|basalt|horizon|crystal))$/.test(style);
    case 'themes/compact-glass.html': return /^studio-(ferro|chladni|caustic)$/.test(style);
    case 'themes/featured-styles/featured-modern.html': return /^(neon|music|art-music|riff-riot)$/.test(style);
    case 'themes/featured-styles/featured-retro.html': return style === 'vhs';
    case 'themes/featured-styles/featured-dynamic.html': return style === 'elastic';
    case 'multi-alerts.html': return /^(music|art-music|riff-riot)$/.test(style);
    default: return ['themes/overlay-particles.html','themes/overlay-bubbles.html','themes/overlay-neon-cyberpunk.html','spotify-overlay.html'].indexOf(path) >= 0;
    }
  }
  cards.forEach(function (card) {
    if (window.SSNMic && hasSoundReaction(card)) {
      var details = document.createElement('details');
      var summary = document.createElement('summary');
      details.className = 'gallery-mic';
      summary.textContent = 'Microphone';
      details.appendChild(summary);
      card.micFields = [];
      SSNMic.controls(details, card.micFields);
      details.addEventListener('change', function () { updateLinks(card); });
      card.querySelector('.gallery-card-content').appendChild(details);
    }
    var copy = card.querySelector('.gallery-copy');
    copy.hidden = false;
    copy.addEventListener('click', function () {
      if (session.value.trim()) { copyCardLink(card, false); return; }
      showSessionForm(card, copy);
    });
    var share = card.querySelector('.gallery-share');
    if (!/^https?:$/.test(location.protocol)) {
      share.href = document.querySelector('link[rel="canonical"]').href + share.hash;
    }
    share.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      copyCardLink(card, true);
    });
    var open = card.querySelector('.gallery-open');
    function requestOpen(event) {
      if (event.button > 1) return;
      if (session.value.trim()) {
        // The new tab shows a live overlay, which is an empty page until something happens in chat.
        closeSessionForm();
        card.querySelector('.gallery-card-content').appendChild(copyResult);
        copyValue.hidden = true;
        copyValue.value = '';
        document.getElementById('gallery-copy-status').textContent = siteText('Opened in a new tab. A live overlay stays empty until a chat message or alert arrives.');
        copyResult.hidden = false;
        return;
      }
      event.preventDefault();
      showSessionForm(card, open);
    }
    open.addEventListener('click', requestOpen);
    open.addEventListener('auxclick', requestOpen);
  });
  cards.forEach(function (card) {
    var variant = card.querySelector('.gallery-variant select');
    function favouriteItem() {
      var name = card.querySelector('h2').textContent;
      if (variant) name += ' / ' + variant.options[variant.selectedIndex].textContent;
      return { kind: 'live', path: card.dataset.path, name: name + ' (' + card.querySelector('.gallery-category').textContent + ')' };
    }
    var star = window.overlayFavouriteButton && window.overlayFavouriteButton(favouriteItem);
    if (star) card.appendChild(star.button);
    if (!variant) return;
    var selected = variant.options[variant.selectedIndex];
    variant.addEventListener('change', function () {
      if (card.contains(pendingAction)) closeSessionForm();
      var option = variant.options[variant.selectedIndex];
      // Each variant has its own preset parameters and edits.
      selected.editSettings = card.editSettings;
      selected.customSettings = card.customSettings;
      selected.liveSettings = card.liveSettings;
      card.editSettings = option.editSettings;
      card.customSettings = option.customSettings;
      card.liveSettings = option.liveSettings;
      selected = option;
      var image = option.getAttribute('data-image');
      card.dataset.path = option.value;
      var share = card.querySelector('.gallery-share');
      share.hash = 'overlay=' + encodeURIComponent(option.value);
      Array.prototype.forEach.call(card.querySelectorAll('[data-screenshot]'), function (link) { link.href = image; });
      card.querySelector('.gallery-preview img').src = image.slice(0, -'.webp'.length) + '-thumb.webp';
      if (star) star.update();
      updateLinks();
    });
  });
  var stage = document.getElementById('gallery-sample-stage');
  var sampleActions = document.getElementById('gallery-sample-actions');
  var testFollow = document.getElementById('gallery-test-follow');
  var eventLabel = document.getElementById('gallery-event-label');
  var previewEvent = document.getElementById('gallery-preview-event');
  function playEvent() {
    var frame = stage.querySelector('iframe');
    if (!frame) return;
    var origin = new URL(frame.src).origin;
    frame.contentWindow.postMessage({multiAlertsPreview: {
      __multiAlertsPreviewEnvelope: true, silent: true,
      payload: previewEvent.value === 'follow' ? {category: 'follow', overrides: {type: 'twitch', chatname: 'Skybolt', chatmessage: siteText('Thanks for joining the community.')}} : {category: previewEvent.value, overrides: {contentimg: ''}}
    }}, origin === 'null' ? '*' : origin);
  }
  testFollow.addEventListener('click', playEvent);
  previewEvent.addEventListener('change', playEvent);
  var customizer = window.createOverlayCustomizer && window.createOverlayCustomizer({
    dialog: dialog, stage: stage, cards: cards, session: session, password: password,
    sourceURL: sourceURL, overlayURL: overlayURL, updateLinks: updateLinks, copyLink: copyLink, copySelectedText: copySelectedText
  });
  function hideDialog() {
    if (customizer) customizer.close();
    if (imported) {
      var saved = imported;
      imported = null;
      session.value = saved.session;
      password.value = saved.password;
      session.removeAttribute('data-imported');
      if (saved.filled) session.setAttribute('data-ssn-filled', '');
      session.dispatchEvent(new Event('input'));
      saved.card.editSettings = saved.edit;
      saved.card.customSettings = saved.custom;
      saved.card.liveSettings = saved.live;
      updateLinks();
    }
    stage.textContent = '';
    dialog.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  function closeDialog() {
    hideDialog();
    var fragment = new URLSearchParams(location.hash.slice(1));
    if (fragment.has('edit')) {
      fragment.delete('edit');
      fragment.delete('gamechat');
      history.replaceState(null, '', location.pathname + location.search + '#' + fragment);
    }
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-screenshot], [data-sample]'), function (link) {
    link.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lastFocus = link;
      var card = link.closest('.gallery-card');
      var artwork = card.querySelector('.gallery-preview');
      var sample = card.querySelector('[data-sample]');
      var customize = card.hasAttribute('data-customize');
      var title = card.querySelector('h2').textContent;
      var variant = card.querySelector('.gallery-variant select');
      if (variant) title += ' / ' + variant.options[variant.selectedIndex].textContent;
      var image = document.getElementById('gallery-full-image');
      image.hidden = !!sample || customize;
      sampleActions.hidden = !sample && !customize;
      if (customize) {
        closeSessionForm();
        testFollow.hidden = eventLabel.hidden = true;
        document.getElementById('gallery-sample-screenshot').href = artwork.href;
        customizer.open(card, title);
      } else if (sample) {
        document.getElementById('gallery-sample-screenshot').href = artwork.href;
        var frame = document.createElement('iframe');
        var alertPreview = sample.dataset.sample === 'alert';
        var url = new URL(sourceURL('../' + card.dataset.path));
        url.searchParams.set('preview', '');
        testFollow.hidden = !alertPreview;
        eventLabel.hidden = !alertPreview;
        if (alertPreview) {
          frame.className = 'gallery-alert-sample';
          url.searchParams.set('valign', 'middle');
          url.searchParams.set('align', 'center');
          ['likealerts', 'auctionwins', 'hypetrain'].forEach(function (key) { url.searchParams.set(key, ''); });
          previewEvent.value = 'follow';
          previewEvent.disabled = testFollow.disabled = true;
          frame.onload = function () {
            if (frame.parentNode !== stage) return;
            previewEvent.disabled = testFollow.disabled = false;
            playEvent();
          };
        }
        frame.title = siteText('{0} preview', [title]);
        frame.tabIndex = -1;
        frame.referrerPolicy = 'no-referrer';
        frame.src = url.href;
        stage.appendChild(frame);
      } else {
        image.src = artwork.href;
        image.alt = siteText('{0} overlay showing sample messages', [title]);
      }
      document.getElementById('gallery-lightbox-title').textContent = title;
      dialog.hidden = false;
      document.body.style.overflow = 'hidden';
      close.focus();
    });
  });
  close.addEventListener('click', closeDialog);
  dialog.addEventListener('click', function (event) { if (event.target === dialog) closeDialog(); });
  document.addEventListener('keydown', function (event) {
    if (dialog.hidden) return;
    if (event.key === 'Escape') closeDialog();
    if (event.key === 'Tab') {
      var last = sampleActions.hidden ? close : document.getElementById('gallery-sample-screenshot');
      if (event.shiftKey && document.activeElement === close) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); close.focus(); }
    }
  });
  updateLinks();
  search.value = new URLSearchParams(window.location.search).get('search') || search.value;
  filterCards();
  var importBox = document.getElementById('gallery-import');
  var importInput = document.getElementById('gallery-import-url');
  var importStatus = document.getElementById('gallery-import-status');
  document.getElementById('gallery-import-form').onsubmit = function (event) {
    event.preventDefault();
    editLink(importInput.value);
  };
  function editLink(text) {
    var preset = ChatOverlayEditor.parseLink(text);
    if (!preset || !openPreset(preset.path, new URLSearchParams('edit=1'), preset)) {
      importBox.open = true;
      importStatus.textContent = 'Paste a Compact, Vertical or Spotlight chat link that supports Customize.';
      importInput.focus();
      return;
    }
    importBox.open = false;
    importInput.value = '';
    importStatus.textContent = '';
  }
  function openFavourite() {
    var fragment = new URLSearchParams(location.hash.slice(1));
    if (fragment.has('import')) {
      var source = fragment.get('import');
      history.replaceState(null, '', location.pathname + location.search);
      editLink(source);
      return;
    }
    openPreset(fragment.get('overlay'), fragment);
  }
  function openPreset(path, fragment, preset) {
    if (!path) return;
    var card = cards.find(function (entry) {
      if (entry.dataset.path === path) return true;
      var options = entry.querySelectorAll('.gallery-variant option');
      return Array.prototype.some.call(options, function (option) { return option.value === path; });
    });
    if (!card || (preset && card.dataset.customize !== 'chat')) return;
    // A history navigation can change the variant underneath an open editor.
    if (!dialog.hidden) hideDialog();
    var variant = card.querySelector('.gallery-variant select');
    if (variant && variant.value !== path) {
      variant.value = path;
      variant.dispatchEvent(new Event('change'));
    }
    if (card.hidden) {
      category = 'all';
      search.value = '';
      if (eventLayout) eventLayout.value = '';
      filterCards();
    }
    var copy = card.querySelector('.gallery-copy');
    copy.focus({preventScroll: true});
    // On short screens show the preset name with its actions whenever they fit.
    var space = window.innerHeight - inset;
    var heading = card.querySelector('h2');
    var titleTop = heading.getBoundingClientRect().top;
    if (card.getBoundingClientRect().bottom - titleTop <= space) {
      card.scrollIntoView({block: card.offsetHeight > space ? 'end' : 'center'});
    } else if (copy.getBoundingClientRect().bottom - titleTop <= space - 6) {
      heading.scrollIntoView({block: 'start'});
    } else copy.scrollIntoView({block: 'center'});
    // Ordinary shared presets still scroll to the card. The popup can also
    // request the editor, with its current options kept out of public links.
    if (fragment.get('edit') !== '1' || !dialog.hidden) return;
    if (fragment.has('settings')) {
      var options = fragment.get('settings');
      fragment.delete('settings');
      history.replaceState({chatPreset: path, settings: options}, '', location.pathname + location.search + '#' + fragment);
    }
    if (preset) {
      // Keep the pasted connection local to this editor, even when SSN fills the gallery session.
      imported = {card: card, session: session.value, password: password.value, edit: card.editSettings,
        custom: card.customSettings, live: card.liveSettings, base: preset.base, filled: session.hasAttribute('data-ssn-filled')};
      session.setAttribute('data-imported', '');
      session.removeAttribute('data-ssn-filled');
      session.value = preset.params.get('session') || preset.params.get('room') || '';
      password.value = preset.params.get('password') || '';
      session.dispatchEvent(new Event('input'));
    }
    if (card.dataset.customize === 'chat' && (preset || (history.state && history.state.chatPreset === path))) {
      var saved = preset ? preset.params : ChatOverlayEditor.settings(new URLSearchParams(history.state.settings), true);
      ChatOverlayEditor.normalizeChatOptions(path, saved);
      var display = ChatOverlayEditor.settings(saved, false);
      var live = new URLSearchParams();
      saved.forEach(function (value, key) {
        if (['session', 'room', 'password', 'preview', 'demo'].indexOf(key) !== -1) return;
        if (key === 'transparent' && ChatOverlayEditor.needsTransparentWindow(display.get('chatpagebg'))) return;
        if (!display.has(key)) live.append(key, value);
      });
      card.editSettings = null;
      // An imported URL already includes its preset flags, including any explicit value for ultra.
      card.customSettings = new URLSearchParams(preset ? '' : new URL(path, location.href).search);
      display.forEach(function (value, key) {
        // The overlay reads the first occurrence of each display option.
        if (!card.customSettings.has(key)) card.customSettings.set(key, value);
      });
      ChatOverlayEditor.background(card.customSettings, display.get('chatpagebg'));
      card.liveSettings = live;
      updateLinks(card);
    }
    card.querySelector('.gallery-preview').click();
    return true;
  }
  var shelf = document.getElementById('overlay-favourites');
  if (!shelf) return;
  shelf.addEventListener('click', function (event) {
    var link = event.target.closest('a');
    if (link && link.href === location.href && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      openFavourite();
    }
  });
  window.addEventListener('hashchange', openFavourite);
  // Capture the tab's session after gallery-session.js has populated the fields.
  if (new URLSearchParams(location.hash.slice(1)).has('import')) {
    document.addEventListener('DOMContentLoaded', openFavourite);
  } else openFavourite();
})();
