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
    function dollars(cents) { return '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0); }
    function title(role) { return role === 'large' ? 'Donation ' + dollars(config.min) + '+' : labels[role]; }
    function stamp(key, url) {
        var node = element('span', '', 'stamp');
        node.setAttribute('aria-hidden', 'true');
        catalog.art(node, key);
        var picture = element('span', '', 'pack-illustration');
        if (url) catalog.customImage(picture, url);
        node.appendChild(picture);
        return node;
    }
    function show(animate) {
        var detail = examples[current];
        if (current === 'donation') {
            var cents = config.events.large.enabled ? Math.min(500, config.min - 1) : 500;
            detail = cents ? 'sent ' + dollars(cents) : 'sent support';
        }
        if (current === 'large') detail = 'sent ' + dollars(config.min);
        var stage = get('stage');
        stage.classList.toggle('static-art', !animate || config.motion === 'still');
        stage.textContent = '';
        stage.appendChild(catalog.sticker(config.events[current], config.caption ? names[current] : '', config.caption ? detail : '', null, config.motion, function () {
            status('Image unavailable. Showing the pack sticker.');
        }));
        get('play').textContent = 'Play ' + (current === 'bits' ? 'Bits' : title(current).toLowerCase());
        roles.forEach(function (role) { rows[role].node.classList.toggle('active', current === role); });
    }
    function update() {
        get('motion').value = params.has('still') ? 'still' : config.motion || '';
        get('commands').checked = !!config.play;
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
            row.play.appendChild(stamp(item.art, item.imageUrl));
            row.refresh(item);
            var label = element('span', title(role));
            var sound = catalog.sound(item);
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
        if (player) player.volume = Math.min(1, value / 100 * catalog.sound(config.events[current]).gain);
    }
    function play(role, all) {
        stop();
        if (role !== current) get('editor').hidden = true;
        current = role;
        playingAll = !!all;
        if (all) get('all').textContent = 'Stop';
        var clip = catalog.sound(config.events[role]);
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
        var audio = new Audio(new URL(clip.url, new URL('../../', location.href)).href);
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
        var item = config.events[role];
        get('custom').open = !!(item.imageUrl || item.soundUrl);
        status('Preview plays here only.');
        ['imageUrl', 'soundUrl'].forEach(function (key) {
            get(key).value = item[key] || '';
            get(key).removeAttribute('aria-invalid');
        });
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
        if (item.art !== get('sticker').value) storeMedia('imageUrl', '');
        if (item.sound !== get('sound').value) storeMedia('soundUrl', '');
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
    function snapshot() { return [catalog.encode(config), get('volume').value, get('audio').checked].join('|'); }
    get('rewards').onclick = function () {
        if (snapshot() !== initial && !get('saved').value &&
            !window.confirm('Leave without applying your changes? Use Save a copy to keep this set.')) return;
        stop();
        send('ssn-pack-rewards', config.id);
    };

    if (params.get('theme') === 'light') document.documentElement.classList.add('light');
    if (params.has('still')) {
        document.body.classList.add('static-art');
        get('motion').disabled = true;
        get('motion').title = 'Enable artwork and animations in Multi-Stream Alert Box to change motion.';
    }
    get('motion').onchange = function () {
        config.motion = this.value;
        clearSavedSelection();
        stop();
        show(true);
    };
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
    function validSet() {
        var invalid = get('editor').querySelector('[aria-invalid=true]');
        if (invalid && !get('editor').hidden) {
            get('custom').open = true;
            invalid.focus();
            status('Correct the media URL or clear the field.');
            return false;
        }
        if (!catalog.parse(catalog.encode(config))) {
            status('Set is too long for the OBS link. Use shorter media URLs.');
            return false;
        }
        return true;
    }
    function storeMedia(key, url) {
        config.events[current][key] = url;
        get(key).value = url;
        get(key).removeAttribute('aria-invalid');
        if (get('editor').querySelector('[aria-invalid=true]')) status('Correct the media URL or clear the field.');
        else status(url ? 'Custom media replaces the selection above.' : 'Preview plays here only.');
    }
    function setMedia(key, value) {
        var field = get(key), url = catalog.media(value, key === 'soundUrl');
        if (value && !url) {
            field.setAttribute('aria-invalid', 'true');
            status('Use a direct HTTPS ' + (key === 'soundUrl' ? 'audio' : 'image') + ' URL.');
            return;
        }
        storeMedia(key, url);
        stop();
        clearSavedSelection();
        update();
    }
    var pendingUpload;
    ['viewers', 'custom'].forEach(function (id) {
        get(id).ontoggle = function () {
            if (this.open) this.scrollIntoView({ block: 'nearest' });
        };
    });
    ['imageUrl', 'soundUrl'].forEach(function (key) {
        get(key).onchange = function () { setMedia(key, this.value.trim()); };
        get('upload-' + key).onclick = function () {
            pendingUpload = { event: config.events[current], key: key };
            send('ssn-pack-upload', key);
        };
    });
    window.addEventListener('message', function (event) {
        var data = event.data;
        if (!pendingUpload || event.source !== parent || !data || data.type !== 'ssn-pack-uploaded' ||
            data.token !== params.get('picker') || data.key !== pendingUpload.key) return;
        if (config.events[current] === pendingUpload.event) setMedia(data.key, data.url);
        else status('Event changed. Choose the file again for this event.');
        pendingUpload = null;
    });
    get('commands').onchange = function () {
        config.play = this.checked;
        clearSavedSelection();
        update();
    };
    roles.forEach(function (role, index) {
        var label = element('label'), wrap = element('span'), code = element('span'), gift = element('input');
        gift.type = 'text';
        gift.maxLength = 64;
        gift.placeholder = 'Gift name or ID';
        gift.setAttribute('aria-label', labels[role] + ' gift name or ID');
        gift.onchange = function () {
            var value = gift.value.trim();
            if (value && roles.some(function (other) {
                return other !== role && (config.events[other].gift || '').toLowerCase() === value.toLowerCase();
            })) {
                gift.value = config.events[role].gift || '';
                status('That gift already has a sticker.');
                return;
            }
            config.events[role].gift = value;
            clearSavedSelection();
        };
        wrap.append(code, gift);
        label.append(element('span'), wrap);
        rows[role].gift = gift;
        rows[role].refresh = function (item) {
            label.replaceChild(stamp(item.art, item.imageUrl), label.firstChild);
            code.textContent = (config.play ? '!play ' + (index + 1) + ' · ' : '') + labels[role];
            gift.value = item.gift || '';
            label.hidden = !item.enabled;
        };
        get('gifts').appendChild(label);
    });
    get('export').onclick = function () {
        if (!validSet()) return;
        var entry = saved[get('saved').value];
        var file = { format: 'ssn-alert-pack', version: 1, name: entry ? entry.name : config.id,
            pack: catalog.encode(config), volume: Number(get('volume').value), audio: get('audio').checked };
        var link = element('a');
        link.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
        link.download = file.name.replace(/[^a-z0-9_-]+/gi, '-') + '.json';
        link.click();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 30000);
        status('Export includes any custom media links.');
    };
    get('import').onclick = function () { get('file').click(); };
    get('file').onchange = async function () {
        var file = this.files[0];
        this.value = '';
        if (!file) return;
        try {
            if (file.size > 20000) throw new Error();
            var data = JSON.parse(await file.text());
            var next = catalog.parse(data.pack);
            if (!next || data.format !== 'ssn-alert-pack' || data.version !== 1 || typeof data.audio !== 'boolean' ||
                !Number.isInteger(data.volume) || data.volume < 0 || data.volume > 100 || data.volume % 5) throw new Error();
            var hosts = [];
            roles.forEach(function (role) {
                var item = next.events[role];
                [item.imageUrl, item.soundUrl].forEach(function (url) {
                    if (url && hosts.indexOf(new URL(url).host) < 0) hosts.push(new URL(url).host);
                });
            });
            if (hosts.length && !window.confirm('Load custom media from ' + hosts.join(', ') + '?')) return;
            get('audio').checked = data.audio;
            get('volume').value = data.volume;
            select(next);
            volume();
            get('set-name').value = String(data.name || next.id).slice(0, 45);
            status('Imported. Save a copy to keep it on this device.');
        } catch (_) { status('Choose a valid SSN alert pack JSON file.'); }
    };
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
        if (!name || !validSet()) return;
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
    get('apply').onclick = function () { if (!validSet()) return; stop(); send('ssn-alert-pack', catalog.encode(config)); };
    get('remove').onclick = function () { stop(); send('ssn-alert-pack', ''); };
    get('close').onclick = close;
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') close();
        if (event.key !== 'Tab') return;
        var controls = Array.from(document.querySelectorAll('button,input,select,summary')).filter(function (node) {
            return !node.disabled && node.getClientRects().length;
        });
        var first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    select(config || catalog.parse('honey-rush'));
    var initial = snapshot();
    volume();
    send('ssn-audio-ready');
})();
