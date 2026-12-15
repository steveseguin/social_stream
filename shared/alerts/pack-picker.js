(function () {
    'use strict';
    var params = new URLSearchParams(location.search);
    var catalog = window.SSNAlertPacks, roles = catalog.roles;
    var config = catalog.parse(params.get('pack'));
    var overrides = {}, drafts = {}, saved = [];
    var current = 'donation', player = null, timer, playingAll = false;
    var storageKey = 'ssn-alert-sets';
    var labels = { follow: 'Follow', subscription: 'Subscription', donation: 'Donation', large: 'Large donation', bits: 'Bits', raid: 'Raid' };
    var names = { follow: 'Jules', subscription: 'Kai', donation: 'Mira', large: 'Theo', bits: 'Lena', raid: 'Avery' };
    var examples = { follow: 'just followed', subscription: 'just subscribed', bits: 'cheered 500 Bits', raid: 'is raiding with 42 viewers' };
    var rows = {};
    function get(id) { return document.getElementById(id); }
    function element(tag, text, style) {
        var node = document.createElement(tag);
        if (style) node.className = style;
        if (text) node.textContent = text;
        return node;
    }
    function send(type, pack) {
        parent.postMessage({ type: type, token: params.get('picker'), pack: pack,
            volume: Number(get('volume').value), audio: get('audio').checked }, location.origin === 'null' ? '*' : location.origin);
    }
    function status(message) { get('status').textContent = message; }
    function clearSavedSelection() {
        get('saved').value = '';
        get('delete').hidden = true;
    }
    function note(role) { return overrides[role === 'large' ? 'donation' : role]; }
    function locked(role) { return note(role) === 'Skipped' || note(role) === 'Custom preset'; }
    function used(role) { return config.events[role].enabled && !locked(role); }
    function title(role) { return role === 'large' ? 'Donation $' + config.min / 100 + '+' : labels[role]; }
    function stamp(key) {
        var node = element('span', '', 'stamp');
        node.setAttribute('aria-hidden', 'true');
        catalog.art(node, key);
        node.appendChild(element('span', '', 'pack-illustration'));
        return node;
    }
    function show(animate) {
        var detail = examples[current];
        if (current === 'donation') detail = 'sent $' + (config.events.large.enabled ? Math.min(500, config.min - 1) / 100 : 5);
        if (current === 'large') detail = 'sent $' + config.min / 100;
        var stage = get('stage');
        stage.classList.toggle('static-art', !animate);
        stage.textContent = '';
        stage.appendChild(catalog.sticker(config.events[current], config.caption ? names[current] : '', config.caption ? detail : ''));
        get('play').textContent = 'Play ' + (current === 'bits' ? 'Bits' : title(current).toLowerCase());
        roles.forEach(function (role) { rows[role].node.classList.toggle('active', current === role); });
    }
    function update() {
        get('caption').checked = config.caption;
        get('minimum').value = config.min / 100;
        Array.from(get('packs').children).forEach(function (node) { node.setAttribute('aria-pressed', node.value === config.id); });
        roles.forEach(function (role) {
            var row = rows[role], item = config.events[role];
            row.box.checked = used(role);
            row.box.disabled = locked(role);
            row.box.setAttribute('aria-label', 'Use pack for ' + title(role));
            row.play.setAttribute('aria-label', 'Preview ' + title(role));
            row.play.textContent = '';
            row.play.appendChild(stamp(item.art));
            var label = element('span', title(role));
            var sound = catalog.clips[item.sound];
            label.appendChild(element('small', note(role) || (sound ? sound.sound : 'Silent')));
            row.play.appendChild(label);
            row.play.insertAdjacentHTML('beforeend', '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 4 20 12 6 20Z" fill="currentColor"/></svg>');
        });
        get('apply').disabled = !roles.some(used);
        get('all').disabled = !roles.some(used);
        show(false);
    }
    function stop() {
        clearTimeout(timer);
        if (player) player.pause();
        player = null;
        playingAll = false;
        get('all').textContent = 'Play all';
    }
    function volume() {
        var value = Number(get('volume').value);
        get('level').textContent = value + '%';
        if (player) player.volume = Math.min(1, value / 100 * catalog.clips[config.events[current].sound].gain);
    }
    function play(role, all) {
        stop();
        if (role !== current) get('editor').hidden = true;
        current = role;
        playingAll = !!all;
        if (all) get('all').textContent = 'Stop';
        var clip = catalog.clips[config.events[role].sound];
        status(note(role) ? note(role) + ' in OBS. Previewing the pack only.' : 'Preview plays here only.');
        if (get('preview').getBoundingClientRect().top < 0) get('preview').scrollIntoView({ block: 'start' });
        function start() {
            show(true);
            if (!all) return;
            timer = setTimeout(function () {
                var next = roles.slice(roles.indexOf(role) + 1).find(used);
                if (next) play(next, true);
                else stop();
            }, 2500);
        }
        if (!clip || !get('audio').checked) { start(); return; }
        var audio = new Audio(new URL('../../' + clip.url, location.href).href);
        player = audio;
        volume();
        audio.play().then(function () { if (player === audio) start(); }, function () {
            if (player === audio) { status('Could not play this sound.'); start(); }
        });
    }
    function select(next) {
        stop();
        if (config) drafts[config.id] = config;
        config = next;
        get('editor').hidden = true;
        clearSavedSelection();
        status('Preview plays here only.');
        update();
    }
    function edit(role) {
        stop();
        current = role;
        show(false);
        get('edit-title').textContent = labels[role];
        get('sticker').value = config.events[role].art;
        get('sound').value = config.events[role].sound;
        get('threshold').hidden = role !== 'large';
        var reason = note(role);
        get('override').hidden = !reason;
        get('override').textContent = reason === 'Skipped' ? 'Enable this event in Alert Types to show it in OBS.' :
            reason === 'Custom preset' ? 'Choose Twitch Style for this event in Variants / Presets to use the pack.' :
            'Clear the custom sound in Sound & Timing to use the pack sound.';
        get('editor').hidden = false;
        get(role === 'large' ? 'minimum' : 'sticker').focus({ preventScroll: true });
        get('editor').scrollIntoView({ block: 'nearest' });
    }
    function change() {
        stop();
        var item = config.events[current];
        item.art = get('sticker').value;
        item.sound = get('sound').value;
        clearSavedSelection();
        update();
    }
    function listSaved() {
        var select = get('saved');
        select.length = 1;
        saved.forEach(function (entry, index) { select.add(new Option(entry.name, index)); });
        select.hidden = !saved.length;
    }
    function close() { stop(); send('ssn-audio-close'); }

    if (params.get('theme') === 'light') document.documentElement.classList.add('light');
    if (params.has('still')) document.body.classList.add('static-art');
    try { overrides = JSON.parse(params.get('overrides')) || {}; } catch (_) {}
    get('rules').hidden = !overrides.rules;
    get('remove').hidden = !config;
    get('volume').value = params.has('volume') ? Number(params.get('volume')) * 100 : 35;
    get('audio').checked = params.get('audio') !== '0';
    catalog.packs.forEach(function (pack) {
        var button = element('button', '', 'pack');
        button.value = pack.id;
        button.appendChild(stamp(pack.alerts[0].id));
        var label = element('span', pack.name);
        label.appendChild(element('small', pack.description));
        button.appendChild(label);
        button.onclick = function () {
            if (config.id !== pack.id) select(drafts[pack.id] || catalog.parse(pack.id));
        };
        get('packs').appendChild(button);
        ['sticker', 'sound'].forEach(function (field) {
            var group = element('optgroup');
            group.label = pack.name;
            pack.alerts.forEach(function (clip) { group.appendChild(new Option(field === 'sticker' ? clip.name : clip.sound, clip.id)); });
            get(field).appendChild(group);
        });
    });
    roles.forEach(function (role) {
        var node = element('div', '', 'row'), box = element('input'), preview = element('button', '', 'play'), pencil = element('button', '', 'edit');
        box.type = 'checkbox';
        box.onchange = function () { stop(); config.events[role].enabled = box.checked; clearSavedSelection(); update(); };
        preview.onclick = function () { play(role); };
        pencil.title = 'Edit ' + labels[role];
        pencil.setAttribute('aria-label', pencil.title);
        pencil.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m16 4 4 4M4 20l1-5L17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19Z"/></svg>';
        pencil.onclick = function () { edit(role); };
        node.append(box, preview, pencil);
        get('rows').appendChild(node);
        rows[role] = { node: node, box: box, play: preview, edit: pencil };
    });
    get('scene').onchange = function () { get('preview').dataset.scene = this.value; };
    get('play').onclick = get('test').onclick = function () { play(current); };
    get('all').onclick = function () {
        if (playingAll) { stop(); show(false); }
        else play(roles.find(used), true);
    };
    get('volume').oninput = function () { volume(); clearSavedSelection(); };
    get('audio').onchange = function () { stop(); clearSavedSelection(); };
    get('caption').onchange = function () { stop(); config.caption = this.checked; clearSavedSelection(); show(false); };
    get('sticker').onchange = get('sound').onchange = change;
    get('minimum').onchange = function () {
        if (this.validity.valid) {
            config.min = Math.round(Number(this.value) * 100);
            change();
        } else {
            this.value = config.min / 100;
            status('Choose a positive USD amount with up to two decimal places.');
        }
    };
    get('done').onclick = function () { get('editor').hidden = true; rows[current].edit.focus(); };
    get('reset').onclick = function () {
        var defaults = catalog.parse(config.id);
        config.events[current] = defaults.events[current];
        if (current === 'large') config.min = defaults.min;
        clearSavedSelection();
        stop(); update(); edit(current);
    };
    try {
        var stored = JSON.parse(localStorage.getItem(storageKey));
        if (Array.isArray(stored)) saved = stored.filter(function (entry) { return entry && typeof entry.name === 'string' && catalog.parse(entry.pack); });
    } catch (_) {}
    listSaved();
    get('saved').onchange = function () {
        var index = this.value;
        var entry = saved[index];
        if (!entry) { clearSavedSelection(); return; }
        select(catalog.parse(entry.pack));
        if (typeof entry.volume === 'number') get('volume').value = entry.volume;
        if (typeof entry.audio === 'boolean') get('audio').checked = entry.audio;
        volume();
        this.value = index;
        get('delete').hidden = false;
    };
    get('delete').onclick = function () {
        var index = get('saved').value;
        if (!saved[index] || !window.confirm('Delete "' + saved[index].name + '" from My sets?')) return;
        var next = saved.slice();
        next.splice(Number(index), 1);
        try { localStorage.setItem(storageKey, JSON.stringify(next)); }
        catch (_) { status('Could not delete this set.'); return; }
        saved = next;
        listSaved();
        clearSavedSelection();
        status('Saved copy deleted.');
        get('save').focus();
    };
    get('save').onclick = function () { get('save-form').hidden = false; get('set-name').focus(); };
    get('cancel').onclick = function () { get('save-form').hidden = true; get('save').focus(); };
    get('save-form').onsubmit = function (event) {
        event.preventDefault();
        var name = get('set-name').value.trim();
        if (!name) return;
        if (saved.some(function (entry) { return entry.name === name; })) {
            status('Choose another name for this copy.');
            get('set-name').focus();
            return;
        }
        var next = saved.concat({ name: name, pack: catalog.encode(config), volume: Number(get('volume').value), audio: get('audio').checked });
        try { localStorage.setItem(storageKey, JSON.stringify(next)); }
        catch (_) { status('Could not save locally. You can still apply this pack.'); return; }
        saved = next;
        listSaved();
        get('saved').value = saved.length - 1;
        get('delete').hidden = false;
        this.hidden = true;
        get('set-name').value = '';
        get('saved').focus();
        status('Saved on this device.');
    };
    get('apply').onclick = function () { stop(); send('ssn-alert-pack', catalog.encode(config)); };
    get('remove').onclick = function () { stop(); send('ssn-alert-pack', ''); };
    get('close').onclick = close;
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') close();
        if (event.key !== 'Tab') return;
        var controls = Array.from(document.querySelectorAll('button,input,select')).filter(function (node) {
            return !node.disabled && node.getClientRects().length;
        });
        var first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    select(config || catalog.parse('honey-rush'));
    volume();
    send('ssn-audio-ready');
})();
