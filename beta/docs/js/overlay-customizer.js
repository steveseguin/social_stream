// Settings belong to the gallery card. Only its live links receive the session.
window.createOverlayCustomizer = function (gallery) {
  'use strict';
  function get(id) { return document.getElementById('gallery-' + id); }
  var form = get('fields'), tools = get('tools'), panel = get('edit'), footer = get('export');
  var sessionFields = gallery.session.closest('.gallery-session-fields');
  var originalParent = sessionFields.parentNode, originalNext = sessionFields.nextSibling;
  var copy = get('edit-copy'), open = get('edit-open'), status = get('edit-status'), fallback = get('edit-url');
  var width = get('preview-width'), height = get('preview-height'), backdrop = get('backdrop');
  var resume = get('resume'), applyButton = get('apply');
  var card, chat, homepage, vertical, stack, group, params, frame, timer, observer, resized;
  gallery.cards.forEach(function (item) {
    var path = item.dataset.path;
    if (item.dataset.kind === 'chat' && ChatOverlayEditor.supported(path)) {
      item.dataset.customize = 'chat';
      item.dataset.search += ' editable chat text to speech tts read aloud';
    }
    else if (path.indexOf('multi-alerts.html?stack&') === 0) item.dataset.customize = 'stack';
    else if (path.indexOf('events.html?') === 0) item.dataset.customize = 'feed';
    else return;
    var link = item.querySelector('[data-sample], .gallery-card-actions [data-screenshot]');
    if (!link) return;
    link.textContent = 'Customize';
    link.setAttribute('aria-label', 'Customize ' + item.querySelector('h2').textContent);
    item.querySelector('.gallery-preview').setAttribute('aria-label', link.getAttribute('aria-label'));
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
    if (max !== undefined) input.max = max;
    input.value = params.get(key) || '';
    return input;
  }
  function choose(key, title, options) {
    var select = field(key, title, 'select');
    Object.keys(options).forEach(function (key) { select.add(new Option(options[key], key)); });
    var value = params.get(key) || '';
    select.value = chat ? ChatOverlayEditor.selectValue(key, value, select, params) : value;
    return select;
  }
  function toggle(key, title, value) {
    var input = field(key, title, 'checkbox');
    input.parentNode.className = 'edit-toggle';
    input.value = value || '';
    input.checked = value ? params.get(key) === value : params.has(key);
    if (key === 'safe') input.checked = ChatOverlayEditor.marginsDisabled(params.get(key));
  }
  function color(key, title, initial) {
    var input = field(key, title, 'color');
    var value = params.get(key) || initial;
    if (key === 'namecolor' && !homepage) {
      // A color input needs six digits. Keep the original link value until edited.
      if (/^#[a-f0-9]{3,4}$/i.test(value)) value = value.replace(/[a-f0-9]/gi, '$&$&');
      if (/^#[a-f0-9]{8}$/i.test(value)) value = value.slice(0, 7);
    }
    input.value = homepage && /^[0-9a-f]{6}$/i.test(value) ? '#' + value : value;
    input.parentNode.className = 'edit-color';
  }
  // Spotlight's shared six-digit name color takes precedence over its inline color.
  function spotlightNameOverride() {
    var value = params.get('chatname');
    return card.dataset.path.indexOf('stream-chat.html') === 0 && /^#[0-9a-f]{6}$/i.test(value) ? value : '';
  }
  function themeColor(key, title, initial) {
    color(key, title, initial);
    var input = form.elements[key];
    var reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = '↺';
    reset.title = 'Use theme ' + title.toLowerCase() + ' color';
    reset.setAttribute('aria-label', reset.title);
    var override = key === 'namecolor' && spotlightNameOverride();
    if (override) input.value = override;
    reset.hidden = !params.has(key) && !override;
    input.oninput = function () {
      reset.hidden = false;
      pair.classList.remove('theme-color');
    };
    reset.onclick = function () {
      params.delete(key);
      input.value = initial;
      reset.hidden = true;
      pair.classList.add('theme-color');
      input.focus();
      apply(key);
    };
    var pair = document.createElement('div');
    pair.className = reset.hidden ? 'edit-swatch theme-color' : 'edit-swatch';
    group.appendChild(pair);
    pair.appendChild(input.parentNode);
    pair.appendChild(reset);
  }
  function duration() {
    var input = number('seconds', 'Hide after (sec)', 'Stay visible', stack ? 2 : 1, 86400);
    input.parentNode.className = 'edit-time';
    if (chat) {
      // The popup passes hide times in milliseconds, including fractions of a second.
      input.min = '0.001';
      input.step = 'any';
      if (card.dataset.path.indexOf('stream-chat.html') === 0) input.max = 999.999;
    }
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
  function chatFont(size) {
    fontMenu();
    var title = homepage ? 'Font size' : 'Base font size';
    var sizes = field('', title, 'select');
    var input = number('font', title + ' (px)', size, 8, 100);
    setupOverlaySizeMenu(sizes, input, change);
    if (vertical) {
      // A 1080 x 1920 source uses about 36 px for normal text.
      [28, 36, 48, 64].forEach(function (px, i) {
        var option = sizes.options[i + 1];
        option.text = option.text.replace(/\d+ px/, px + ' px');
        option.value = px;
      });
      sizes.value = '';
      syncOverlaySizeMenu(sizes, input);
    }
  }
  function pageBackground() {
    var mode = choose('', 'Overlay background', {'': 'Default', transparent: 'Transparent', color: 'Custom color'});
    var swatch = field('', 'Color', 'color');
    swatch.parentNode.className = 'edit-color';
    var opacity = field('', 'Opacity', 'range');
    opacity.parentNode.className = 'edit-opacity';
    opacity.parentNode.appendChild(document.createElement('output'));
    ChatOverlayEditor.controls(mode, swatch, opacity, params.get('chatpagebg'), function (value) {
      ChatOverlayEditor.background(params, value);
      apply('chatpagebg');
    });
  }
  function homepageSettings() {
    pageBackground();
    chatFont(21);
    number('limit', 'Message limit', 6, 1, 1000);
    number('width', 'Chat width (px)', 520, 1);
    choose('align', 'Chat position', {'': 'Left', center: 'Center', right: 'Right'});
    if (params.has('noicon')) toggle('noicon', 'Hide all platform icons');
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
    toggle('stripmemberships', 'Hide memberships');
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
  function verticalSettings() {
    section('Portrait layout', true);
    number('height', 'Chat height (%)', 50, 5, 100);
    number('scale', 'Scale', 1, 0.1, 5).step = '0.05';
    number('safetop', 'Top margin (%)', 10, 0, 45);
    number('safebottom', 'Bottom margin (%)', 22, 0, 45);
    number('safeleft', 'Left margin (%)', 4, 0, 45);
    number('saferight', 'Right margin (%)', 15, 0, 45);
    toggle('safe', 'Disable margins', '0');
  }
  function spotlightSettings(style) {
    section('Counts and highlights');
    choose('spotlightstats', 'Show counts', {'': 'Viewers and likes', viewers: 'Viewers', likes: 'Likes', off: 'Off'});
    number('cardseconds', 'Highlight (sec)', 4, 1, 30);
    var currency = ChatOverlayEditor.spotlightCurrency(params);
    var tip = number('bigtip', 'Big tip (' + currency + ')', currency === 'USD' ? 10 : 'Automatic', 0, 1000000);
    tip.step = '0.01';
    tip.parentNode.title = 'Leave blank for the equivalent of US$10, or enter 0 to turn off big-tip cards.';
    number('giftburst', 'Gift subs', 5, 0, 1000);
    number('viewermilestone', 'Viewer milestone', 'Off', 0, 1000000);
    number('jumbo', 'Emote scale', style ? 1.45 : 2.25, 1, 4).step = '0.05';
    toggle('platformcounts', 'Per-site viewers');
    toggle('platformlikes', 'Per-site likes');
    toggle('hypehighlights', 'Hype Train');
    toggle('noraidcards', 'Hide raid cards');
    toggle('notopdonors', 'Hide rankings');
    toggle('stripreplyto', 'Hide quotes');
  }
  function chatSettings() {
    pageBackground();
    var path = card.dataset.path.split('?')[0];
    var style = params.get('style') || '';
    var spotlight = path === 'stream-chat.html';
    var classic = path === 'themes/compact-classic.html';
    var clean = path === 'themes/compact-clean.html';
    var studio = style.indexOf('studio-') === 0;
    var scene = style.indexOf('scene-') === 0;
    var art = style.indexOf('art-') === 0;
    var kinetic = style.indexOf('kinetic-') === 0;
    var timber = style === 'kinetic-timber';
    var liquid = style.indexOf('liquid-') === 0;
    var limit = clean ? 40 : 50, size = 14;
    if (classic) { limit = 80; size = params.has('ultra') ? 13 : 16; }
    if (studio || scene) { limit = 3; size = studio ? 19 : 18; }
    if (liquid) { limit = 2; size = 21; }
    if (kinetic) { limit = timber ? 24 : 4; size = timber ? 'Auto' : 18; }
    if (vertical) { limit = 20; size = 'Auto'; }
    if (spotlight) { limit = style === 'broadcast-strip' ? 2 : style ? 5 : 35; size = style ? 17 : 20; }
    chatFont(size);
    number('limit', 'Message limit', limit, 1, 1000);
    if (spotlight) {
      choose('anchor', 'Chat position', {'': 'Bottom left', 'bottom-right': 'Bottom right', 'top-left': 'Top left', 'top-right': 'Top right'});
      number('scale', 'Scale', 1, 0.1, 5).step = '0.05';
      choose('spotlightmotion', 'Motion', {'': 'System', reduced: 'Reduced', animated: 'Animated'});
      if (!style) choose('spotlightlook', 'Look', {'': 'Dark pills', glass: 'Sea glass', paper: 'Paper'});
    } else {
      number('width', 'Chat width (px)', 'Auto', 120, 3840);
      choose('align', 'Chat position', {'': 'Left', right: 'Right'});
      if (!vertical) toggle('reverse', 'Newest at top');
      if (timber) toggle('physics', 'No physics', '0');
      else if (kinetic) toggle('chatmotion', 'Reduce motion', 'off');
      else if (!studio) choose('chatmotion', 'Message motion', {'': 'Theme default', fast: 'Fast', slow: 'Slow', off: 'Off'});
      if (art) toggle('staticart', 'Still mascot');
      if (scene || studio) {
        choose('chatart', 'Artwork', {'': 'Full', low: 'Low graphics', still: 'Still', 'still-low': 'Still + low'});
        if (scene) {
          number('artheight', 'Art height (px)', 'Auto', 36, 180);
          toggle('motion', 'Always moving', 'ambient');
        }
      }
    }
    duration();
    if (vertical) verticalSettings();
    if (spotlight) spotlightSettings(style);
    section('Names and icons');
    if (clean || vertical) toggle('noavatar', 'Hide avatars');
    else toggle('avatar', 'Show avatars');
    toggle('chatsquare', 'Square avatars');
    number('chatavatar', 'Avatar size (px)', 'Auto', 12, 96);
    number('chaticonsize', 'Icon size (px)', 'Auto', 8, 64);
    toggle('noicon', 'Hide platform icons');
    toggle('nobadges', 'Hide badges');
    if (classic) {
      number('limitbadges', 'Badge limit', 'All', 0);
      toggle('monoicons', 'Grayscale icons and badges');
    }
    if (!spotlight) toggle('time', 'Timestamps');
    toggle('stripmemberships', 'Hide memberships');
    toggle('hidebots', 'Hide bots');
    if (spotlight) toggle('hidecommands', 'Hide commands');
    section('Text and colors');
    themeColor('chattext', 'Text', '#ffffff');
    if (classic) {
      var mode = choose('chatcolors', 'Name colors', {'': 'Theme default', missing: 'Fill missing', all: 'Random for all', fixed: 'One color'});
      mode.title = 'Fill missing keeps supplied name colors and generates the rest.';
      if (/^#[0-9a-f]{6}$/i.test(params.get('chatname'))) mode.value = 'fixed';
      color('chatname', 'Name color', '#38bdf8');
      var picker = document.createElement('details');
      picker.className = 'name-color-picker';
      var heading = document.createElement('summary');
      heading.textContent = 'Name colors by platform';
      picker.appendChild(heading);
      var rules = document.createElement('input');
      rules.type = 'hidden';
      rules.name = 'namecolors';
      rules.value = params.get('namecolors') || '';
      picker.appendChild(rules);
      group.appendChild(picker);
      setupNameColorPicker(picker, rules, change);
      var avoid = field('avoidcolors', 'Colors to avoid (hex)', 'text');
      avoid.placeholder = 'ff00ff, 9147ff';
      avoid.maxLength = 96;
      avoid.value = params.get('avoidcolors') || '';
      avoid.title = 'Skip these colors and nearby shades when generating names. Enter hex colors separated by commas.';
    } else if (style !== 'kinetic-alloy' && style !== 'kinetic-paste') {
      themeColor(spotlight ? 'namecolor' : 'chatname', 'Name', '#bba9ff');
    }
    number('chatnamesize', 'Name size (px)', 'Auto', 8, 72);
    choose('chatshadow', 'Text shadow', {'': 'Theme default', on: 'On', off: 'Off'});
    toggle('chatbold', 'Bold text');
    var lightStudio = /^studio-(switchboard|jacquard|blueprint|chladni|caustic|windows|griffin|moonvault)$/.test(style);
    if (scene || liquid || lightStudio || (!style && !classic && !spotlight) || (kinetic && !timber)) toggle('light', 'Light mode');
    if (!spotlight && !timber) number('fadezone', 'Edge fade (px)', 'Auto', 0, 1000);
    if (classic || (!style && !vertical && !spotlight)) toggle('ultra', 'Compact rows');
    // The moving surfaces and illustrated headers rely on their own row geometry.
    if (studio || kinetic || (spotlight && style && style !== 'outline-chat')) return;
    section('Cards and spacing');
    themeColor('chatbg', 'Fill', '#171c2a');
    number('chatopacity', 'Fill opacity (%)', 100, 0, 100).parentNode.title = 'Choose a fill color first';
    number('chatgap', 'Gap (px)', 'Auto', 0, 60);
    number('chatpadding', 'Padding (px)', 'Auto', 0, 48);
    number('chatradius', 'Corners (px)', 'Auto', 0, 60);
    number('chatborder', 'Border (px)', 'Auto', 0, 6);
    themeColor('chatedge', 'Border', '#ffffff');
  }
  // Speech belongs to the live link, never the sample frame or appearance draft.
  function speechSettings() {
    section('Text-to-speech');
    group.dataset.live = 'speech';
    var original = card.liveSettings || new URLSearchParams();
    var live = new URLSearchParams(original);
    var spotlight = card.dataset.path.split('?')[0] === 'stream-chat.html';
    var mode = choose(spotlight ? 'spotlightspeech' : 'chatspeech', 'Read aloud',
      {off: 'Off', chat: 'Chat and tips', tips: 'Tips only'});
    var current = live.get(mode.name);
    if (spotlight && !current) {
      if (live.has('ttsdonos')) current = 'tips';
      else if (live.has('speech') || live.has('speak') || live.has('tts')) current = 'chat';
    }
    if (current === 'chat' && live.has('ttsdonos')) current = 'tips';
    mode.value = !live.has('notts') && (current === 'chat' || current === 'tips') ? current : 'off';
    var providers = {piper: 'Piper', espeak: 'eSpeak', system: 'System default'};
    var provider = choose('ttsprovider', 'Provider', providers);
    var piper = choose('pipervoice', 'Voice', {
      'en_US-hfc_female-medium': 'English US (HFC)', 'es_ES-davefx-medium': 'Spanish Spain (DaveFX)',
      'es_MX-ald-medium': 'Spanish Mexico (Ald)', 'pt_BR-faber-medium': 'Portuguese Brazil (Faber)',
      'pt_BR-edresson-low': 'Portuguese Brazil (Edresson)', 'pt_PT-tugão-medium': 'Portuguese Portugal (Tugao)',
      'ar_JO-clartts-medium': 'Arabic', 'da_DK-talesyntese-medium': 'Danish', 'fi_FI-harri-medium': 'Finnish',
      'is_IS-bui-medium': 'Icelandic', 'no_NO-talesyntese-medium': 'Norwegian', 'sv_SE-nst-medium': 'Swedish'
    });
    Object.keys(window.SSNPiperVoices || {}).forEach(function (key) {
      piper.add(new Option(window.SSNPiperVoices[key][0], key));
    });
    var espeak = choose('espeakvoice', 'Voice', {
      en: 'English', es: 'Spanish', et: 'Estonian', ca: 'Catalan', cs: 'Czech', da: 'Danish', nl: 'Dutch',
      fi: 'Finnish', 'fr-fr': 'French', de: 'German', el: 'Greek', hu: 'Hungarian', id: 'Indonesian',
      it: 'Italian', no: 'Norwegian', pl: 'Polish', ro: 'Romanian', ru: 'Russian', sv: 'Swedish',
      tr: 'Turkish', 'pt-br': 'Portuguese Brazil', 'pt-pt': 'Portuguese Portugal'
    });
    var system = choose('voice', 'System voice', {'': 'System default'});
    function systemVoices() {
      var selected = live.get('voice') || '';
      system.length = 1;
      if (window.speechSynthesis) speechSynthesis.getVoices().forEach(function (voice) {
        var option = new Option(voice.name, voice.name);
        option.lang = voice.lang;
        system.add(option);
      });
      selectSaved(system, selected);
    }
    function selectSaved(input, value) {
      input.value = value;
      if (input.selectedIndex < 0) input.add(new Option(value, value, true, true));
    }
    // Older links can select a provider even with ttsprovider=system. Match tts.js priority.
    var flags = ['espeak', 'kitten', 'piper', 'kokoro'];
    var services = {
      gemini: {keys: ['geminikey', 'geminiapikey', 'geminiApiKey'], voices: ['voicegemini']},
      google: {keys: ['ttskey', 'googlettskey'], voices: ['voicegoogle']},
      elevenlabs: {keys: ['elevenlabskey'], voices: ['voice11', 'elevenlabsvoice']},
      speechify: {keys: ['speechifykey'], voices: ['voicespeechify']},
      openai: {keys: ['openaikey', 'customttskey', 'localttskey'], voices: ['voiceopenai', 'customttsvoice', 'localttsvoice']}
    };
    // tts.js uses the first nonempty alias, and the first value of each parameter.
    var keyNames = ['fishkey'];
    var serviceKeys = {};
    Object.keys(services).forEach(function (name) {
      var keys = services[name].keys;
      keyNames = keyNames.concat(keys);
      var key = keys.find(function (key) { return live.get(key); });
      if (key) serviceKeys[name] = key;
    });
    var keyed = Object.keys(serviceKeys);
    // Older googleAPIKey spellings are credentials, but don't activate Google TTS.
    var linkKeys = Array.from(live.keys()).filter(function (key) {
      return keyNames.indexOf(key) !== -1 || key.toLowerCase() === 'googleapikey';
    });
    var initialProvider = (live.get('ttsprovider') || '').trim().toLowerCase();
    if (!initialProvider || initialProvider === 'system') {
      // For a muted link without a provider, a key alone doesn't select cloud speech.
      var local = flags.find(function (name) { return live.has(name) || live.has(name + 'tts'); });
      if (local) initialProvider = local;
      else if (initialProvider || mode.value !== 'off') initialProvider = keyed[0] || 'system';
      else if (keyed.length) {
        initialProvider = keyed.find(function (name) {
          return services[name].voices.some(function (key) { return (live.get(key) || '').trim(); });
        });
        // Keep the local choice across Reset, Resume and re-import after removing unused keys.
        if (!initialProvider) live.set('ttsprovider', 'piper');
      } else if (live.get('voice') || live.get('lang') || live.get('language') || live.get('ttsdonos')) initialProvider = 'system';
    }
    initialProvider = initialProvider || 'piper';
    selectSaved(provider, initialProvider);
    var savedPiper = live.get('pipervoice') || piper.options[0].value;
    var savedEspeak = live.get('espeakvoice') || 'en';
    selectSaved(piper, savedPiper);
    selectSaved(espeak, savedEspeak);
    var providerChanged = false;
    var systemVoiceChanged = false;
    var removeTipsFilter = false;
    function providerSettings() {
      // Remember choices in the editor, but send only the active voice settings.
      var result = new URLSearchParams(live);
      // Custom endpoints use the OpenAI settings in tts.js.
      var service = provider.value;
      if (['custom', 'customtts', 'local', 'localtts', 'node', 'nodejs', 'connector'].indexOf(service) !== -1) service = 'openai';
      var activeKey = service === 'fish' ? 'fishkey' : serviceKeys[service];
      linkKeys.forEach(function (key) {
        if (key === activeKey && live.get(key)) result.set(key, live.get(key));
        else result.delete(key);
      });
      if (!providerChanged) return result;
      flags.forEach(function (name) {
        result.delete(name);
        result.delete(name + 'tts');
      });
      function omitInactive(name, options) {
        if (provider.value !== name) options.forEach(function (key) { result.delete(key); });
      }
      omitInactive('system', ['voice', 'pitch']);
      if (provider.value !== 'system') {
        // Imported providers also use these as defaults. Keep System edits separate.
        ['language', 'lang', 'rate'].forEach(function (key) {
          if (provider.value === initialProvider && original.has(key)) result.set(key, original.get(key));
          else result.delete(key);
        });
      }
      omitInactive('espeak', ['espeakvoice', 'espeakspeed', 'espeakpitch', 'espeakvariant']);
      omitInactive('piper', ['pipervoice', 'piperspeed']);
      return result;
    }
    function liveLinkSettings() {
      var result = providerSettings();
      // System can use the imported language until a voice is picked. Piper
      // and eSpeak determine the language from the voice itself.
      var speechLanguage = result.get('speech') || result.get('speak') || result.get('tts');
      var keepLanguage = provider.value === initialProvider;
      if (provider.value === 'system') keepLanguage = !systemVoiceChanged;
      if (provider.value === 'piper' && piper.value !== savedPiper) keepLanguage = false;
      if (provider.value === 'espeak' && espeak.value !== savedEspeak) keepLanguage = false;
      if (!keepLanguage && (provider.value === 'piper' || provider.value === 'espeak')) {
        result.delete('language');
        result.delete('lang');
        // Override an older speech or interface language without changing those flags.
        if (speechLanguage || params.get('ln')) {
          var locale = provider.value === 'piper' ? piper.value.split('-')[0].replace('_', '-') : espeak.value;
          if (/^[a-z]{2,3}(-[a-z]{2})?$/i.test(locale)) result.set('lang', locale);
        }
      }
      // Older links use ttsdonos for both the filter and the speech language.
      if (!keepLanguage && result.get('ttsdonos')) result.set('ttsdonos', '');
      if (removeTipsFilter) {
        var language = (result.get('ttsdonos') || '').trim();
        if (language && !result.get('language') && !result.get('lang') && !speechLanguage) result.set('lang', language);
        result.delete('ttsdonos');
      }
      return result;
    }
    var pace = number('piperspeed', 'Pace', '1', 0.1, 4);
    pace.title = 'Lower values speak faster.';
    var speed = number('espeakspeed', 'Speech rate', '140', 80, 450);
    var rate = number('rate', 'Speech rate', '1', 0.1, 10);
    var volume = number('volume', 'Volume (0 to 1)', '1', 0, 1);
    var limit = number('ttsquick', 'Character limit', 'Unlimited', 1);
    [pace, speed, rate, volume, limit].forEach(function (input) {
      if (input !== limit && input !== speed) input.step = 'any';
      input.value = live.get(input.name) || '';
      // Keep older URL values outside the editor's range until this field is edited.
      if (!input.validity.valid) input.value = '';
    });
    var loadedVoices = false;
    function showFields() {
      var enabled = mode.value !== 'off';
      function show(input, engine) {
        input.parentNode.hidden = input.disabled = !enabled || !!engine && provider.value !== engine;
      }
      if (enabled && provider.value === 'system' && !loadedVoices) {
        loadedVoices = true;
        systemVoices();
        if (window.speechSynthesis && !speechSynthesis.getVoices().length) {
          speechSynthesis.addEventListener('voiceschanged', systemVoices, {once: true});
        }
      }
      show(provider);
      show(piper, 'piper');
      show(pace, 'piper');
      show(espeak, 'espeak');
      show(speed, 'espeak');
      show(system, 'system');
      show(rate, 'system');
      show(volume);
      show(limit);
    }
    showFields();
    // A pasted link can be copied or opened before any speech control changes.
    if (linkKeys.length) {
      card.liveSettings = providerSettings();
      gallery.updateLinks(card);
    }
    group.oninput = function (event) {
      event.stopPropagation();
      var input = event.target;
      if (!input.validity.valid) return;
      if (input === mode) {
        if (mode.value !== 'off') live.delete('notts');
        if (spotlight || mode.value === 'chat') removeTipsFilter = true;
      }
      if (input === provider) providerChanged = true;
      if (input === system) {
        systemVoiceChanged = true;
        var lang = system.options[system.selectedIndex].lang;
        live.delete('language');
        if (lang) live.set('lang', lang);
        else live.delete('lang');
      }
      if (input.value) live.set(input.name, input.type === 'number' ? String(input.valueAsNumber) : input.value);
      else live.delete(input.name);
      if (mode.value !== 'off') live.set('ttsprovider', provider.value);
      card.liveSettings = liveLinkSettings();
      showFields();
      gallery.updateLinks(card);
      link();
    };
  }
  function boardSettings() {
    var spotlight = !stack && params.get('style') === 'spotlight';
    var audience = !stack && (spotlight || params.has('audience'));
    duration();
    if (stack) number('limit', 'Visible alerts', 3, 1, 10);
    else number('maxevents', 'Visible events', audience ? 3 : 200, 1, 500);
    choose('layout', 'Layout', {'': params.get('style') === 'ticker' ? 'Theme default' : 'Stack', horizontal: 'Horizontal', latest: 'Latest by type', rotate: 'Rotate', marquee: 'Scroll'});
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
    if (!spotlight && params.get('style') !== 'ticker') toggle('nowrap', 'Single line');
    if (!spotlight) toggle('hidemessage', 'Hide message');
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
      themeColor('cardbg', 'Card', '#111827');
      themeColor('textcolor', 'Text', '#f8fafc');
      themeColor('accent', 'Accent', '#9146ff');
      toggle('platformcolors', 'Platform colors');
      toggle('flat', 'Flat style');
    } else {
      if (!audience) toggle('notime', 'Hide time');
      toggle(params.get('style') === 'default' ? 'hidecategorytag' : 'hideeventlabels', 'Hide category');
      if (!spotlight) toggle('hideplatformicons', 'Hide icons');
      toggle('showavatar', 'Show avatars');
      toggle('hideamounts', 'Hide amounts');
      if (!spotlight) toggle('hidecontentimg', 'Hide media');
      if (!audience) toggle('noheader', 'Hide header');
      section('Cards and colors');
      number('fontsize', 'Text size (px)', 'Auto', 10, 40);
      number('radius', 'Corners (px)', 'Auto', 0, 40);
      number('padding', 'Padding (px)', 'Auto', 0, 40);
      themeColor('cardbg', spotlight ? 'Highlight' : 'Card', spotlight ? '#ffffff' : '#141c29');
      themeColor('textcolor', 'Text', '#ffffff');
      themeColor('accent', spotlight ? 'On highlight' : 'Accent', spotlight ? '#000000' : '#7546df');
    }
  }

  function updateFields() {
    var fields = form.elements;
    if (chat && !homepage) {
      var hidden = fields.noavatar ? fields.noavatar.checked : !fields.avatar.checked;
      fields.chatsquare.disabled = fields.chatavatar.disabled = hidden;
      fields.chaticonsize.disabled = fields.noicon.checked;
      if (fields.chatcolors) {
        var mode = fields.chatcolors.value;
        fields.limitbadges.disabled = fields.nobadges.checked;
        fields.chatname.parentNode.hidden = fields.chatname.disabled = mode !== 'fixed';
        var generated = ChatOverlayEditor.generatesNames(mode, fields.namecolors.value);
        fields.avoidcolors.parentNode.hidden = fields.avoidcolors.disabled = !generated;
      }
      if (fields.safe) {
        fields.safetop.disabled = fields.safebottom.disabled = fields.safeleft.disabled = fields.saferight.disabled = fields.safe.checked;
      }
      if (fields.motion) fields.motion.disabled = fields.chatmotion.disabled = params.get('chatart') === 'still';
      if (fields.chatbg) {
        fields.chatopacity.disabled = !params.has('chatbg');
        fields.chatedge.disabled = !(Number(fields.chatborder.value) > 0);
      }
      if (fields.spotlightstats) {
        var stats = fields.spotlightstats.value;
        fields.platformcounts.disabled = stats === 'off' || stats === 'likes';
        fields.platformlikes.disabled = stats === 'off' || stats === 'viewers';
      }
    } else if (homepage) {
      fields.rail.disabled = fields.rowicons.disabled = params.has('noicon');
      fields.railalign.disabled = fields.railsize.disabled = fields.rail.disabled || fields.rail.value === 'off';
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
        fields.hideprogress.disabled = params.has('keep');
      }
      fields.rotatetime.disabled = fields.rotatetime.parentNode.hidden = fields.layout.value !== 'rotate';
      fields.scrollspeed.disabled = fields.scrollspeed.parentNode.hidden = fields.layout.value !== 'marquee';
      fields.motion.disabled = fields.layout.value === 'marquee';
      fields.gap.disabled = fields.layout.value === 'rotate';
    }
    panel.querySelectorAll('.edit-times button').forEach(function (button) {
      button.setAttribute('aria-pressed', String((parseInt(button.textContent, 10) || 0) === Number(fields.seconds.value)));
    });
  }
  function change(input) {
    if (chat && input.type === 'number') ChatOverlayEditor.allowFraction(input, input.name);
    if (!input.name || !input.validity.valid) return;
    var value = input.value, key = input.name;
    // Integer options are read as decimal digits by the overlays, even for entries like 12.0.
    if (input.type === 'number' && value !== '') value = String(input.valueAsNumber);
    if (key === 'chatcolors') {
      if (value === 'fixed') {
        params.set('chatname', form.elements.chatname.value);
        value = '';
      } else params.delete('chatname');
    }
    if (key === 'chatart') {
      ChatOverlayEditor.setArtwork(params, value);
      if (/^studio-/.test(params.get('style')) && params.get('chatmotion') === 'off') params.delete('chatmotion');
      apply(key);
      return;
    }
    if (key === 'seconds') {
      if (stack) {
        if (value) params.delete('keep');
        else params.set('keep', '');
      }
      key = !chat && !stack ? 'eventduration' : 'showtime';
      if (key === 'showtime' && value) value = String(Math.round(Number(value) * 1000));
    }
    if (input.type === 'checkbox' ? input.checked : value !== '') params.set(key, value);
    else params.delete(key);
    apply(key);
  }
  // A draft contains appearance only. A new link or popup handoff takes priority until Resume.
  function draftKey() { return 'ssn-chat-design:' + card.dataset.path; }
  function design() {
    var result = ChatOverlayEditor.settings(params, false);
    result.delete('ln');
    // A draft also keeps inactive fields. Remember which overrides were live
    // on an imported Vertical Chat link, independently of the next link opened.
    if (vertical && card.customSettings) {
      var active = card.customSettings;
      if (form.elements.safe.checked && ['safetop', 'safebottom', 'safeleft', 'saferight'].some(function (key) { return active.has(key); })) {
        result.set('draftmargins', '1');
      }
      if (params.has('style') && params.has('fontfamily') && !active.has('presetoverrides')) result.set('draftthemefont', '1');
    }
    return result.toString();
  }
  function loadDraft() {
    try { return localStorage.getItem(draftKey()); } catch (_) { return null; }
  }
  // Resuming can reorder the style and background keys. Compare copies so the
  // original order of the saved design and copied link stays intact.
  function sortedDesign(value) {
    var options = new URLSearchParams(value);
    options.sort();
    return options.toString();
  }
  function refreshResume() {
    var draft = chat ? loadDraft() : null;
    resume.hidden = draft === null || sortedDesign(draft) === sortedDesign(design());
  }
  // Another editor may save or reset this preset. Leave this window's edits intact.
  window.addEventListener('storage', function (event) {
    if (card && chat && (event.key === null || event.key === draftKey())) refreshResume();
  });
  function saveDraft(clear) {
    resume.hidden = true;
    try {
      if (clear) localStorage.removeItem(draftKey());
      else localStorage.setItem(draftKey(), design());
    } catch (_) { status.textContent = 'Local storage unavailable. Copy the overlay link to keep your edits.'; }
  }
  resume.onclick = function () {
    var stored = loadDraft();
    if (!chat || stored === null) return;
    var draft = new URLSearchParams(stored);
    var saved = ChatOverlayEditor.settings(draft, false);
    ChatOverlayEditor.normalizeChatOptions(card.dataset.path, saved);
    if (params.has('ln')) saved.set('ln', params.get('ln'));
    saved.delete('style');
    var preset = new URL(card.dataset.path, location.href).searchParams;
    if (preset.has('style')) saved.set('style', preset.get('style'));
    ChatOverlayEditor.background(saved, saved.get('chatpagebg'));
    build(saved);
    apply(null, draft);
    resume.hidden = true;
  };
  function apply(key, draft) {
    if (key === 'namecolor' && spotlightNameOverride()) params.delete('chatname');
    updateFields();
    // Reopening the editor should retain choices behind disabled controls.
    var previous = card.customSettings;
    card.editSettings = params;
    card.customSettings = new URLSearchParams(params);
    // Keep edits in the form, but omit inactive options from both URLs.
    Array.prototype.forEach.call(form.elements, function (input) {
      if (!input.name || !input.disabled) return;
      // The shared icon switch masks the Homepage strip and inline settings.
      if (homepage && params.has('noicon') && /^(rail|railalign|railsize|rowicons)$/.test(input.name)) return;
      // Vertical Chat honors explicit margins even with safe=0. Keep them
      // until the user changes the margin switch.
      if (vertical && key !== 'safe' && /^safe(top|bottom|left|right)$/.test(input.name) &&
          (draft ? draft.has('draftmargins') : previous && previous.has(input.name))) return;
      card.customSettings.delete(input.name);
    });
    // Older links let these themes override some explicit choices. Opt in only
    // when the user edits a setting that needs precedence over the preset.
    var style = params.get('style');
    var overrides = vertical && style && params.has('fontfamily') &&
      (key === 'fontfamily' || (draft ? !draft.has('draftthemefont') : previous && previous.has('presetoverrides')));
    if (!chat) {
      overrides = ((stack || params.has('gap')) && /^(horizontal|marquee)$/.test(params.get('layout'))) ||
        (stack && Number(params.get('rowwidth')) > 820) ||
        (stack && params.has('textcolor') && /^(micro|paper)$/.test(params.get('donostyle'))) ||
        (params.has('radius') && /^(broadcast|outline|pills|neon|paper)$/.test(style)) ||
        (style === 'pills' && params.has('padding')) ||
        (style === 'spotlight' && params.has('rowwidth'));
    }
    // Older links can already have an empty override flag for the horizontal gap.
    if (!chat && !stack && params.has('rowwidth') && (style === 'default' || style === 'ticker')) {
      card.customSettings.set('presetoverrides', 'width');
    } else if (overrides) card.customSettings.set('presetoverrides', '');
    else card.customSettings.delete('presetoverrides');
    gallery.updateLinks(card);
    link();
    if (chat && key) saveDraft(false);
    if (!chat && !resized && (!key || key === 'layout')) previewSize();
    if (chat && !timer && frame.loaded && frame.contentDocument && frame.contentWindow.previewChatStyle &&
        (key === 'chatpagebg' || (!homepage && /^chat(bg|opacity|text|name|namesize|bold|shadow|avatar|iconsize|square|radius|gap|padding|border|edge)$/.test(key) &&
        frame.contentDocument.querySelector('.message, .row')))) {
      var settings = new URLSearchParams(card.customSettings);
      settings.set('preview', 'gallery');
      frame.contentWindow.previewChatStyle('?' + settings);
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(preview, 130);
  }
  function previewSize() {
    var wide = !chat && (params.get('layout') === 'horizontal' || params.get('layout') === 'marquee' || params.get('style') === 'ticker');
    width.value = vertical ? 1080 : chat ? 520 : wide ? 1280 : 900;
    height.value = vertical ? 1920 : chat ? 600 : wide ? 440 : 700;
  }
  var togglePreview = get('preview-toggle');
  togglePreview.onclick = function () {
    var collapsed = gallery.dialog.classList.toggle('preview-collapsed');
    togglePreview.setAttribute('aria-expanded', String(!collapsed));
    if (!collapsed) requestAnimationFrame(fit);
  };
  var zoom = get('zoom');
  zoom.onclick = function () {
    gallery.stage.classList.toggle('actual-size');
    fit();
  };
  function fit() {
    if (!frame || !width.value || !height.value || !width.validity.valid || !height.validity.valid) return;
    var actual = gallery.stage.classList.contains('actual-size');
    var scale = actual ? 1 : Math.min(gallery.stage.clientWidth / width.value, gallery.stage.clientHeight / height.value, 1);
    zoom.textContent = actual ? 'Fit' : '1:1';
    zoom.setAttribute('aria-label', actual ? 'Fit preview' : 'Preview at actual size');
    frame.style.width = width.value + 'px';
    frame.style.height = height.value + 'px';
    frame.style.transform = actual ? 'none' : 'translate(-50%, -50%) scale(' + scale + ')';
  }
  function preview() {
    clearTimeout(timer);
    timer = null;
    var url = new URL(gallery.sourceURL('../' + card.dataset.path));
    url.search = (card.customSettings || params).toString();
    url.searchParams.set(chat ? 'preview' : 'demo', 'gallery');
    frame.loaded = false;
    // Back and Forward should navigate gallery pages, not prior sample edits.
    if (frame.hasAttribute('src')) frame.contentWindow.location.replace(url.href);
    else frame.src = url.href;
    fit();
  }
  function link() {
    if (!card) return;
    fallback.value = '';
    fallback.hidden = true;
    status.textContent = '';
    if (chat) {
      applyButton.dataset.preset = card.dataset.path;
      var values = ChatOverlayEditor.settings(card.customSettings || params, false);
      var fields = Array.prototype.map.call(form.elements, function (el) { return el.disabled || el.closest('[data-live]') ? '' : el.name; });
      var override = spotlightNameOverride();
      if (override) values.set('namecolor', override);
      if (vertical && form.elements.safe.checked) values.set('safe', '0');
      values.set('fields', fields.filter(Boolean).join(','));
      applyButton.dataset.design = values.toString();
    }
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
  var gameplay = get('gameplay'), clickThrough = get('click-through');
  gameplay.onclick = function (event) {
    if (chat && ready(event)) ChatOverlayEditor.openGameplay(gallery.overlayURL(card), clickThrough && clickThrough.checked);
  };
  copy.addEventListener('click', function (event) {
    if (!ready(event)) return;
    fallback.value = gallery.overlayURL(card);
    gallery.copyLink(fallback, status, 'Copied. Paste into an OBS Browser Source.', copy);
  });
  fallback.addEventListener('copy', gallery.copySelectedText);
  gallery.session.addEventListener('input', link);
  gallery.password.addEventListener('input', link);
  // Reveal invalid fields before the browser tries to focus them on Copy or Open.
  form.addEventListener('invalid', function (event) {
    var details = event.target.closest('details');
    if (details) details.open = true;
  }, true);
  form.addEventListener('submit', function (event) { event.preventDefault(); });
  form.addEventListener('input', function (event) { change(event.target); });
  width.oninput = height.oninput = function () { resized = true; fit(); };
  backdrop.onchange = function () { gallery.stage.dataset.scene = backdrop.value; };
  get('replay').onclick = preview;
  function build(settings) {
    params = new URLSearchParams(settings || new URL(card.dataset.path, location.href).search);
    form.textContent = '';
    section();
    if (homepage) homepageSettings();
    else if (chat) chatSettings();
    else boardSettings();
    if (chat) speechSettings();
    // Keep normal spinner increments, but accept existing fractional values
    // where the chat page reads decimals.
    if (chat) {
      ['height', 'safetop', 'safebottom', 'safeleft', 'saferight', 'scale', 'jumbo', 'cardseconds', 'bigtip'].forEach(function (key) {
        var input = form.elements[key];
        if (input && input.validity.stepMismatch) input.step = 'any';
      });
    }
    panel.scrollTop = 0;
    updateFields();
  }
  get('reset').onclick = function () {
    build();
    apply();
    if (chat) saveDraft(true);
  };
  function visible(show) {
    gallery.dialog.classList.toggle('editing-overlay', show);
    panel.hidden = tools.hidden = footer.hidden = !show;
  }
  return {
    open: function (item, title) {
      card = item;
      chat = item.dataset.customize === 'chat';
      zoom.hidden = !chat;
      gameplay.hidden = !chat || typeof window.ssappGallerySession !== 'function' ||
        (typeof window.ssappApplyChatPreset !== 'function' && !new URLSearchParams(location.hash.slice(1)).has('gamechat'));
      if (ChatOverlayEditor.syncClickThrough) ChatOverlayEditor.syncClickThrough(clickThrough, gameplay.hidden ? '' : item.dataset.path);
      homepage = item.dataset.path === 'themes/compact-glass.html?style=homepage';
      vertical = item.dataset.path.split('?')[0] === 'themes/vertical-chat.html';
      stack = item.dataset.customize === 'stack';
      visible(true);
      gallery.dialog.classList.toggle('chat-editor', chat);
      build(item.editSettings || item.customSettings);
      refreshResume();
      applyButton.hidden = !chat || (vertical && params.has('style')) || !document.documentElement.hasAttribute('data-ssn-apply');
      get('credentials').appendChild(sessionFields);
      link();
      resized = false;
      previewSize();
      frame = document.createElement('iframe');
      frame.onload = function () { this.loaded = true; };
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
      // The next preset is built while hidden, when scrollTop cannot be set.
      panel.scrollTop = 0;
      visible(false);
      applyButton.hidden = true;
      delete applyButton.dataset.preset;
      delete applyButton.dataset.design;
      gallery.stage.classList.remove('actual-size');
      gallery.dialog.classList.remove('chat-editor', 'preview-collapsed');
      togglePreview.setAttribute('aria-expanded', 'true');
      delete gallery.stage.dataset.scene;
      originalParent.insertBefore(sessionFields, originalNext);
      fallback.value = '';
      open.removeAttribute('href');
      frame = card = null;
    }
  };
};
