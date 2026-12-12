// Settings belong to the gallery card. Only its live links receive the session.
window.createOverlayCustomizer = function (gallery) {
  'use strict';
  function get(id) { return document.getElementById('gallery-' + id); }
  var form = get('fields'), tools = get('tools'), panel = get('edit'), footer = get('export');
  var sessionFields = gallery.session.closest('.gallery-session-fields');
  var originalParent = sessionFields.parentNode, originalNext = sessionFields.nextSibling;
  var copy = get('edit-copy'), open = get('edit-open'), status = get('edit-status'), fallback = get('edit-url');
  var width = get('preview-width'), height = get('preview-height'), backdrop = get('backdrop');
  var card, chat, stack, group, params, frame, timer, observer;
  gallery.cards.forEach(function (item) {
    var path = item.dataset.path;
    if (path === 'themes/compact-glass.html?style=homepage') item.dataset.customize = 'chat';
    else if (path.indexOf('multi-alerts.html?stack&') === 0) item.dataset.customize = 'stack';
    else if (path.indexOf('events.html?') === 0) item.dataset.customize = 'feed';
    else return;
    var link = item.querySelector('[data-sample], .gallery-card-actions [data-screenshot]');
    link.textContent = 'Customize';
    link.setAttribute('aria-label', 'Customize ' + item.querySelector('h2').textContent);
  });

  function section(title, expanded) {
    var parent = form;
    if (title) {
      parent = document.createElement('details');
      parent.open = !!expanded;
      var heading = document.createElement('summary');
      heading.textContent = title;
      parent.appendChild(heading);
      form.appendChild(parent);
    }
    group = document.createElement('div');
    group.className = 'edit-group';
    parent.appendChild(group);
  }
  function field(key, title, type) {
    var label = document.createElement('label');
    label.textContent = title;
    var input = document.createElement(type === 'select' ? 'select' : 'input');
    if (type !== 'select') input.type = type;
    input.name = key;
    label.appendChild(input);
    group.appendChild(label);
    return input;
  }
  function number(key, label, placeholder, min, max) {
    var input = field(key, label, 'number');
    input.placeholder = placeholder;
    input.min = min;
    input.max = max;
    input.value = params.get(key) || '';
    return input;
  }
  function choose(key, title, options) {
    var select = field(key, title, 'select');
    Object.keys(options).forEach(function (key) { select.add(new Option(options[key], key)); });
    select.value = params.get(key) || '';
    return select;
  }
  function toggle(key, title, value) {
    var input = field(key, title, 'checkbox');
    input.parentNode.className = 'edit-toggle';
    input.value = value || '';
    input.checked = params.has(key);
  }
  function color(key, title, initial) {
    var input = field(key, title, 'color');
    input.value = params.get(key) || initial;
    input.parentNode.className = 'edit-color';
  }
  function duration() {
    var input = number('seconds', 'Hide after (sec)', 'Stay visible', stack ? 2 : 1, 86400);
    input.parentNode.className = 'edit-time';
    var ms = Number(params.get('showtime'));
    input.value = (!chat && !stack ? params.get('eventduration') : ms / 1000) || '';
    var shortcuts = document.createElement('div');
    shortcuts.className = 'edit-times';
    ['Keep', '5s', '15s', '30s'].forEach(function (title) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.onclick = function () { input.value = parseInt(title, 10) || ''; change(input); };
      shortcuts.appendChild(button);
    });
    group.appendChild(shortcuts);
  }
  function fontMenu() {
    var select = field('fontfamily', 'Font family', 'select');
    select.add(new Option('Theme default', ''));
    ['Recommended', 'More fonts'].forEach(function (title) {
      var section = document.createElement('optgroup');
      section.label = title;
      select.appendChild(section);
    });
    populateOverlayFonts(select, ['Nunito', 'Poppins', 'Merienda']);
    select.value = params.get('fontfamily') || '';
    if (!chat) return;
    var manual = new Option('Custom...', '');
    select.add(manual);
    var input = field('', 'Installed font name', 'text');
    input.placeholder = 'Segoe UI';
    if (params.get('fontfamily') && !select.value) {
      manual.selected = true;
      input.value = params.get('fontfamily');
    }
    function sync() {
      input.parentElement.hidden = !manual.selected;
      select.name = manual.selected ? '' : 'fontfamily';
      input.name = manual.selected ? 'fontfamily' : '';
    }
    select.oninput = function () {
      sync();
      if (manual.selected) {
        change(input);
        input.focus();
      }
    };
    sync();
  }
  function chatSettings() {
    fontMenu();
    var sizes = field('', 'Font size', 'select');
    setupOverlaySizeMenu(sizes, number('font', 'Font size (px)', 21, 8, 100), change);
    number('limit', 'Message limit', 6, 1, 1000);
    number('width', 'Chat width (px)', 520, 120, 3840);
    choose('align', 'Chat position', {'': 'Left', center: 'Center', right: 'Right'});
    choose('rail', 'Platform icons', {'': 'Left', right: 'Right', top: 'Above chat', bottom: 'Below chat', off: 'Hide strip'});
    choose('railalign', 'Icon alignment', {'': 'Center', start: 'Top / left', end: 'Bottom / right'});
    duration();
    section('Names and icons');
    number('namesize', 'Name size (px)', 'Auto', 8, 72);
    number('avatarsize', 'Avatar size (px)', 'Auto', 12, 96);
    number('railsize', 'Icon size (px)', 'Auto', 16, 96);
    toggle('faces', 'Hide avatars', 'off');
    toggle('square', 'Square avatars');
    toggle('rowicons', 'Hide inline icons', 'off');
    toggle('nobadges', 'Hide badges');
    toggle('time', 'Timestamps');
    toggle('hidebots', 'Hide bots');
    section('Cards and colors');
    number('opacity', 'Opacity (%)', params.has('light') ? 85 : 78, 0, 100);
    number('radius', 'Corners (px)', 14, 0, 60);
    number('gap', 'Card gap (px)', 8, 0, 60);
    number('padding', 'Padding (px)', 'Auto', 0, 60);
    number('inset', 'Outer margin (px)', 7, 0, 60);
    number('fadezone', 'Edge fade (px)', 120, 0, 1000);
    color('cardbg', 'Card', '#0e1220');
    color('namecolor', 'Name', '#cfc4ff');
    color('textcolor', 'Text', '#eef0f7');
    toggle('light', 'Light mode');
    toggle('noborder', 'No border');
    toggle('bold', 'Bold text');
    toggle('shadow', 'Text shadow');
    toggle('reverse', 'Newest at top');
    toggle('motion', 'No motion', 'off');
  }
  function boardSettings() {
    var spotlight = !stack && params.get('style') === 'spotlight';
    var audience = !stack && (spotlight || params.has('audience'));
    duration();
    if (stack) number('limit', 'Visible alerts', 3, 1, 10);
    else number('maxevents', 'Visible events', audience ? 3 : 200, 1, 500);
    choose('layout', 'Layout', {'': 'Stack', horizontal: 'Horizontal', latest: 'Latest by type', rotate: 'Rotate', marquee: 'Scroll'});
    // Spotlight puts new events last when order is omitted.
    var order = choose('order', 'New events at', {newest: 'Top / left', oldest: 'Bottom / right'});
    if (!params.has('order')) order.value = spotlight ? 'oldest' : 'newest';
    number('gap', 'Gap (px)', stack ? 12 : 'Auto', 0, stack ? 80 : 40);
    number('rowwidth', 'Card width (px)', 'Auto', 200, 1920);
    choose('textalign', 'Text position', {'': 'Default', left: 'Left', right: 'Right'});
    number('rotatetime', 'Rotate every (sec)', 5, 1, 120);
    number('scrollspeed', 'Scroll time (sec)', 30, 5, 180);
    section('Animation and details', true);
    choose('motion', 'Arrival', {'': 'Default', slide: 'Slide', fade: 'Fade', none: 'None'});
    choose('exitmotion', 'Exit', {'': 'Instant', fade: 'Fade', slide: 'Slide'});
    toggle('nowrap', 'Single line');
    toggle('hidemessage', 'Hide message');
    if (stack) {
      toggle('compact', 'Compact');
      toggle('hideprogress', 'Hide timer');
      toggle('hidemedia', 'Hide media');
      toggle('hideavatar', 'Hide avatars');
      toggle('hidesource', 'Hide source');
      toggle('hideamount', 'Hide amounts');
      toggle('hidesubtitle', 'Hide subtitles');
      toggle('hidetitle', 'Hide title');
      section('Size and colors');
      fontMenu();
      number('headlinescale', 'Headline scale', 1, 0.75, 1.8).step = '0.05';
      number('detailscale', 'Detail scale', 1, 0.8, 1.8).step = '0.05';
      number('mediascale', 'Media scale', 1, 0.6, 2.2).step = '0.05';
      number('radius', 'Corners (px)', 'Auto', 0, 48);
      color('cardbg', 'Card', '#111827');
      color('textcolor', 'Text', '#f8fafc');
      color('accent', 'Accent', '#9146ff');
      toggle('platformcolors', 'Platform colors');
      toggle('flat', 'Flat style');
    } else {
      if (!audience) toggle('notime', 'Hide time');
      toggle('hidecategorytag', 'Hide category');
      toggle('hideplatformicons', 'Hide icons');
      toggle('hideamounts', 'Hide amounts');
      toggle('hidecontentimg', 'Hide media');
      if (!audience) toggle('noheader', 'Hide header');
      section('Cards and colors');
      number('fontsize', 'Text size (px)', 'Auto', 10, 40);
      number('radius', 'Corners (px)', 'Auto', 0, 40);
      number('padding', 'Padding (px)', 'Auto', 0, 40);
      color('cardbg', 'Card', '#141c29');
      color('textcolor', 'Text', '#ffffff');
      color('accent', 'Accent', '#7546df');
    }
  }

  function updateFields() {
    var fields = form.elements;
    if (chat) {
      fields.railalign.disabled = fields.railsize.disabled = fields.rail.value === 'off';
      fields.avatarsize.disabled = fields.square.disabled = fields.faces.checked;
      var light = fields.light.checked;
      fields.opacity.placeholder = light ? 85 : 78;
      if (!params.has('cardbg')) fields.cardbg.value = light ? '#f5f5fb' : '#0e1220';
      if (!params.has('textcolor')) fields.textcolor.value = light ? '#181620' : '#eef0f7';
      if (!params.has('namecolor')) fields.namecolor.value = light ? '#4a357c' : '#cfc4ff';
    } else {
      if (stack) {
        fields.mediascale.disabled = fields.hidemedia.checked;
        fields.accent.disabled = fields.platformcolors.checked;
      }
      fields.rotatetime.parentNode.hidden = fields.layout.value !== 'rotate';
      fields.scrollspeed.parentNode.hidden = fields.layout.value !== 'marquee';
    }
    panel.querySelectorAll('.edit-times button').forEach(function (button) {
      button.setAttribute('aria-pressed', String((parseInt(button.textContent, 10) || 0) === Number(fields.seconds.value)));
    });
  }
  function change(input) {
    if (!input.name || !input.validity.valid) return;
    var value = input.value, key = input.name;
    if (key === 'seconds') {
      if (stack) {
        if (value) params.delete('keep');
        else params.set('keep', '');
      }
      key = !chat && !stack ? 'eventduration' : 'showtime';
      if (key === 'showtime' && value) value = String(Number(value) * 1000);
    }
    if (input.type === 'checkbox' ? input.checked : value !== '') params.set(key, value);
    else params.delete(key);
    apply();
  }
  function apply() {
    card.customSettings = params;
    updateFields();
    gallery.updateLinks();
    link();
    clearTimeout(timer);
    timer = setTimeout(preview, 130);
  }
  function fit() {
    if (!frame || !width.value || !height.value || !width.validity.valid || !height.validity.valid) return;
    var scale = Math.min(gallery.stage.clientWidth / width.value, gallery.stage.clientHeight / height.value, 1);
    frame.style.width = width.value + 'px';
    frame.style.height = height.value + 'px';
    frame.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
  }
  function preview() {
    clearTimeout(timer);
    var url = new URL(gallery.sourceURL('../' + card.dataset.path));
    url.search = params.toString();
    url.searchParams.set(chat ? 'preview' : 'demo', '');
    frame.src = url.href;
    fit();
  }
  function link() {
    if (!card) return;
    fallback.value = '';
    fallback.hidden = true;
    status.textContent = '';
    open.href = gallery.session.value.trim() ? gallery.overlayURL(card) : '#gallery-session';
  }
  function ready(event) {
    if (!form.reportValidity()) { event.preventDefault(); return false; }
    if (gallery.session.value.trim()) return true;
    event.preventDefault();
    status.textContent = 'Enter your session ID to connect this overlay.';
    gallery.session.focus();
    return false;
  }
  open.addEventListener('click', function (event) {
    if (ready(event)) status.textContent = 'The live overlay stays empty until a message or event arrives.';
  });
  copy.addEventListener('click', function (event) {
    if (!ready(event)) return;
    fallback.value = gallery.overlayURL(card);
    gallery.copyLink(fallback, status, 'Copied. Paste into an OBS Browser Source.', copy);
  });
  fallback.addEventListener('copy', gallery.copySelectedText);
  gallery.session.addEventListener('input', link);
  gallery.password.addEventListener('input', link);
  form.addEventListener('submit', function (event) { event.preventDefault(); });
  form.addEventListener('input', function (event) { change(event.target); });
  width.oninput = height.oninput = fit;
  backdrop.onchange = function () { gallery.stage.dataset.scene = backdrop.value; };
  get('replay').onclick = preview;
  function build(settings) {
    params = new URLSearchParams(settings || new URL(card.dataset.path, location.href).search);
    form.textContent = '';
    section();
    if (chat) chatSettings();
    else boardSettings();
    panel.scrollTop = 0;
    updateFields();
  }
  get('reset').onclick = function () { build(); apply(); };
  function visible(show) {
    gallery.dialog.classList.toggle('editing-overlay', show);
    panel.hidden = tools.hidden = footer.hidden = !show;
  }
  return {
    open: function (item, title) {
      card = item;
      chat = item.dataset.customize === 'chat';
      stack = item.dataset.customize === 'stack';
      visible(true);
      build(item.customSettings);
      get('credentials').appendChild(sessionFields);
      link();
      width.value = chat ? 520 : 900;
      height.value = chat ? 600 : 700;
      frame = document.createElement('iframe');
      frame.referrerPolicy = 'no-referrer';
      frame.title = title + ' preview';
      frame.tabIndex = -1;
      gallery.stage.appendChild(frame);
      backdrop.onchange();
      preview();
      requestAnimationFrame(fit);
      if (window.ResizeObserver) {
        observer = new ResizeObserver(fit);
        observer.observe(gallery.stage);
      } else window.addEventListener('resize', fit);
    },
    close: function () {
      if (!card) return;
      clearTimeout(timer);
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', fit);
      visible(false);
      delete gallery.stage.dataset.scene;
      originalParent.insertBefore(sessionFields, originalNext);
      fallback.value = '';
      open.removeAttribute('href');
      frame = card = null;
    }
  };
};
