(function () {
    'use strict';
    var core = window.SSNCommandCore;
    var catalog = new Map(SSNAudioCatalog.map(function (s) { return [s.id, s]; }));
    var pads = [], players = new Map(), editing, db, picker, active = 'pads';
    var maxPads = 48, maxAudio = 48 * 1024 * 1024;
    function $(id) { return document.getElementById(id); }
    function say(message, bad) {
        var field = document.querySelector('.toolbar .ssn-copy-url');
        if (field) field.remove();
        $('feedback').textContent = message;
        $('feedback').classList.toggle('error', !!bad);
    }
    async function copy(value, message) {
        try { await navigator.clipboard.writeText(value); say(message); }
        catch (_) {
            say('Select and copy the link below.');
            SSNLinkPrivacy.selectForCopy($('feedback'), value);
        }
    }
    function download(blob, name) {
        var link = document.createElement('a');
        link.download = name;
        link.href = URL.createObjectURL(blob);
        link.click();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 30000);
    }
    // Store the button order and local WAVs together. No session or viewer data is saved with them.
    var saving = false, ready = false, revision = 0;
    var storageWarning = 'Could not save changes. Export the board before closing.';
    // Read and write in one transaction. A volume change in another tab must not
    // write that tab's old list of buttons over a newer board.
    function save(preference) {
        return new Promise(function (resolve) {
            function failed() {
                say(storageWarning, true);
                resolve(storageWarning);
            }
            if (!db || !ready) { failed(); return; }
            try {
                var tx = db.transaction('boards', 'readwrite');
                var store = tx.objectStore('boards');
                var read = store.get('current'), conflict = false;
                read.onsuccess = function () {
                    var data = read.result || { pads: pads, volume: $('master').value, keys: $('keys').checked };
                    if (preference === 'volume') data.volume = $('master').value;
                    else if (preference === 'keys') data.keys = $('keys').checked;
                    else {
                        if ((data.revision || 0) !== revision) { conflict = true; return; }
                        data.pads = pads;
                        data.revision = revision + 1;
                    }
                    store.put(data, 'current');
                };
                tx.oncomplete = function () {
                    if (conflict) {
                        resolve('Buttons changed in another tab. Export these edits before reloading the newer board.');
                        return;
                    }
                    if (!preference) revision++;
                    resolve('');
                };
                tx.onabort = failed;
            } catch (_) { failed(); }
        });
    }
    function initialize(data) {
        if (data && Array.isArray(data.pads)) {
            pads = data.pads;
            revision = data.revision || 0;
            $('master').value = data.volume;
            $('keys').checked = data.keys;
        } else {
            ['sfx-small-applause','sfx-arena-horn','voice-broadcast-incoming-raid','voice-cozy-thank-you',
             'sfx-drumroll-reveal','fx-awkward-crickets','legacy-record-scratch','sfx-cash-register'].forEach(function (id, i) {
                if (catalog.has(id)) pads.push(makePad(id, catalog.get(id).name, String(i + 1)));
            });
        }
        level();
        draw();
        ready = true;
        document.querySelector('main').inert = false;
        $('add').disabled = false;
        if (!db) say('Storage unavailable. Export the board before closing.', true);
    }
    function openBoard() {
        var request;
        try { request = indexedDB.open('ssnSoundboard', 1); }
        catch (_) { initialize(); return; }
        request.onupgradeneeded = function () { request.result.createObjectStore('boards'); };
        request.onerror = function () { initialize(); };
        request.onsuccess = function () {
            var store = request.result;
            var read = store.transaction('boards').objectStore('boards').get('current');
            read.onsuccess = function () { db = store; initialize(read.result); };
            read.onerror = function () { initialize(); };
        };
    }
    function makePad(id, title, key) {
        return { id: id, title: title, key: key || '', volume: 100, loop: false, fade: false };
    }
    function room(list) {
        return list.length <= maxPads && list.reduce(function (n, pad) { return n + (pad.blob ? pad.blob.size : 0); }, 0) <= maxAudio;
    }
    async function add(pad) {
        if (saving || !ready) return;
        if (!room(pads.concat(pad))) { say('Board full. Keep up to 48 buttons and 48 MB of local audio.', true); return; }
        pads.push(pad);
        await changed('Added ' + pad.title);
        $('grid').lastElementChild.firstElementChild.focus();
    }
    async function changed(message) {
        saving = true;
        say('Saving...');
        var warning = await save();
        saving = false;
        tab('pads');
        draw();
        say(warning || message, !!warning);
    }
    function libraryMessage(type) {
        if (picker) $('picker').contentWindow.postMessage({ type: type, token: picker, volume: $('master').value }, location.origin === 'null' ? '*' : location.origin);
    }
    function level() {
        libraryMessage('ssn-preview-volume');
        $('level').textContent = $('master').value + '%';
        players.forEach(function (item) { item.adjust(); });
    }
    function finish(pad) {
        var item = players.get(pad);
        if (!item) return;
        players.delete(pad);
        clearInterval(item.timer);
        item.audio.onended = item.audio.onerror = null;
        item.audio.pause();
        item.audio.removeAttribute('src');
        if (item.url) URL.revokeObjectURL(item.url);
        if (item.button) state(item.button, pad);
        if (item.done) item.done();
    }
    function play(pad, button, done) {
        if (players.has(pad)) { finish(pad); return; }
        say('');
        var local = pad.blob && URL.createObjectURL(pad.blob);
        var a = new Audio(local || SSNHostedSoundPackURL(catalog.get(pad.id).url));
        var item = { audio: a, button: button, url: local, done: done };
        players.set(pad, item);
        if (button) state(button, pad);
        a.loop = pad.loop;
        item.adjust = function () {
            var gain = pad.volume * Number($('master').value) / 10000;
            if (pad.fade) {
                var tail = isFinite(a.duration) ? a.duration - a.currentTime : 1;
                gain *= Math.max(0, Math.min(1, a.currentTime / 0.2, tail / 0.25));
            }
            a.volume = gain;
        };
        item.adjust();
        if (pad.fade) item.timer = setInterval(item.adjust, 20);
        function failed() {
            if (players.get(pad) !== item) return;
            finish(pad);
            say('Could not play ' + pad.title + '. Check audio permissions or try another clip.', true);
        }
        a.onended = function () { finish(pad); };
        a.onerror = failed;
        a.play().catch(failed);
    }
    function stop() {
        players.forEach(function (_, pad) { finish(pad); });
        libraryMessage('ssn-stop-preview');
    }
    function state(button, pad) {
        var playing = players.has(pad);
        button.setAttribute('aria-pressed', String(playing));
        button.setAttribute('aria-label', (playing ? 'Stop ' : 'Play ') + pad.title);
        button.querySelector('small').textContent = playing ? '■ Stop' : pad.loop ? '↻ Loop' : '▶ Play';
    }
    function draw() {
        var grid = $('grid');
        grid.textContent = '';
        $('empty').hidden = pads.length !== 0;
        $('customize').hidden = true;
        editing = null;
        $('fromPad').textContent = '';
        pads.forEach(function (pad, index) {
            var box = document.createElement('div'), button = document.createElement('button'), edit = document.createElement('button');
            box.className = 'pad';
            button.className = 'trigger';
            var name = document.createElement('strong');
            name.textContent = pad.title;
            button.title = pad.title + (pad.loop ? ' (loop)' : '');
            var icon = document.createElement('span');
            var sound = catalog.get(pad.id);
            icon.className = 'tile';
            icon.setAttribute('aria-hidden', 'true');
            var tile = sound ? sound.art || 0 : 17;
            if (pad.id === 'voice-broadcast-incoming-raid') tile = 19;
            if (pad.id === 'voice-cozy-thank-you') tile = 32;
            if (tile >= 9) {
                icon.classList.add('effects');
                tile -= 9;
                icon.style.backgroundPosition = tile % 4 * 100 / 3 + '% ' + Math.floor(tile / 4) * 100 / 11 + '%';
            } else icon.style.backgroundPosition = tile % 3 * 50 + '% ' + Math.floor(tile / 3) * 50 + '%';
            if (pad.key) {
                var key = document.createElement('kbd');
                key.textContent = pad.key;
                button.appendChild(key);
                showKey(key);
            }
            button.append(icon, name, document.createElement('small'));
            button.onclick = function () { play(pad, button); };
            if (players.has(pad)) players.get(pad).button = button;
            state(button, pad);
            edit.className = 'editPad';
            edit.title = 'Edit ' + pad.title;
            edit.setAttribute('aria-label', edit.title);
            edit.textContent = '•••';
            edit.onclick = function () {
                editing = pad;
                $('title').value = pad.title;
                $('gain').value = pad.volume;
                $('key').value = pad.key;
                $('loop').checked = pad.loop;
                $('fade').checked = pad.fade;
                $('position').value = index + 1;
                $('position').max = pads.length;
                $('customize').hidden = false;
                $('title').focus();
            };
            box.append(button, edit);
            grid.appendChild(box);
            $('fromPad').add(new Option(pad.title, index));
        });
        $('fromPad').disabled = $('loadPad').disabled = !pads.length;
    }
    $('customize').onsubmit = async function (e) {
        e.preventDefault();
        if (saving) return;
        var pad = editing, key = $('key').value.toUpperCase(), name = $('title').value.trim();
        if (!name) { $('title').focus(); return; }
        if (key && pads.some(function (p) { return p !== pad && p.key === key; })) {
            say('Another button uses ' + key + '.', true);
            $('key').focus(); return;
        }
        finish(pad);
        Object.assign(pad, { title: name, key: key, volume: Number($('gain').value), loop: $('loop').checked, fade: $('fade').checked });
        pads.splice(pads.indexOf(pad), 1);
        pads.splice(Number($('position').value) - 1, 0, pad);
        await changed('Button saved.');
        $('grid').children[pads.indexOf(pad)].firstChild.focus();
    };
    $('cancel').onclick = function () {
        $('customize').hidden = true;
        $('grid').children[pads.indexOf(editing)].lastChild.focus();
        editing = null;
    };
    $('remove').onclick = function () {
        if (saving || !confirm('Remove ' + editing.title + ' from this board?')) return;
        finish(editing);
        pads.splice(pads.indexOf(editing), 1);
        changed('Button removed.');
    };
    function showKey(key) {
        key.hidden = !$('keys').checked;
        if (key.hidden) key.parentNode.removeAttribute('aria-keyshortcuts');
        else key.parentNode.setAttribute('aria-keyshortcuts', key.textContent);
    }
    $('keys').onchange = function () {
        $('grid').querySelectorAll('kbd').forEach(showKey);
        save('keys');
    };
    $('master').oninput = level;
    $('master').onchange = function () { save('volume'); };
    $('silence').onclick = stop;
    $('dock').onclick = function () { copy(location.href, 'Private OBS dock link copied.'); };
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { stop(); return; }
        if (active !== 'pads' || saving || editing || !$('keys').checked || e.ctrlKey || e.altKey || e.metaKey ||
            e.repeat || e.isComposing || e.target.matches('input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable]')) return;
        var at = pads.findIndex(function (pad) { return pad.key && pad.key === e.key.toUpperCase(); });
        if (at >= 0) { e.preventDefault(); $('grid').children[at].firstChild.click(); }
    });
    window.addEventListener('pagehide', stop);

    var tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    function tab(id) {
        if (active === id || saving || !ready) return;
        if (active === 'editor' && !board.editor.leave()) return;
        if (active === 'libraryPanel') { picker = null; $('picker').src = 'about:blank'; }
        active = id;
        document.querySelector('main').classList.toggle('onBoard', id === 'pads');
        say('');
        tabs.forEach(function (btn) {
            var panel = btn.getAttribute('aria-controls');
            $(panel).hidden = panel !== id;
            btn.setAttribute('aria-selected', String(panel === id));
            btn.tabIndex = panel === id ? 0 : -1;
            if (panel === id) btn.focus();
        });
        if (id === 'libraryPanel') {
            picker = core.makeId('board');
            $('picker').src = 'audio-library.html?board=1&picker=' + picker + '&volume=' + Number($('master').value) / 100;
        }
        if (id === 'viewers') board.viewers();
    }
    tabs.forEach(function (btn, i) {
        btn.onclick = function () { tab(btn.getAttribute('aria-controls')); };
        btn.onkeydown = function (e) {
            var j = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
            if (typeof j === 'number') { e.preventDefault(); tabs[(j + tabs.length) % tabs.length].click(); }
        };
    });
    $('add').onclick = function () { tab('libraryPanel'); };
    window.addEventListener('message', function (e) {
        if (!picker || e.origin !== location.origin || e.source !== $('picker').contentWindow || !e.data || e.data.token !== picker) return;
        if (e.data.type === 'ssn-audio-close') tab('pads');
        if (e.data.type === 'ssn-stop-board') stop();
        if (e.data.type === 'ssn-audio-select') {
            var sound = catalog.get(e.data.id);
            if (sound) add(makePad(sound.id, sound.text || sound.name));
        }
    });

    function asData(blob) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () { resolve(reader.result); };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }
    $('exportBoard').onclick = async function () {
        try {
            var rows = await Promise.all(pads.map(async function (pad) {
                return Object.assign({}, pad, { blob: pad.blob ? await asData(pad.blob) : null });
            }));
            download(new Blob([JSON.stringify({ soundboard: 1, pads: rows })], { type: 'application/json' }), 'soundboard.json');
        } catch (_) { say('Could not export this board.', true); }
    };
    $('importBoard').onclick = function () { $('boardFile').click(); };
    $('boardFile').onchange = async function () {
        var file = this.files[0];
        this.value = '';
        if (!file) return;
        try {
            if (file.size > maxAudio * 1.4) throw new Error();
            var input = JSON.parse(await file.text()), keys = new Set();
            if (input.soundboard !== 1 || !Array.isArray(input.pads) || input.pads.length > maxPads) throw new Error();
            var list = input.pads.map(function (row) {
                var pad = makePad(row.id, core.text(row.title, 60), core.text(row.key, 1).toUpperCase());
                if (!pad.title || !/^[A-Z0-9]?$/.test(pad.key) || (pad.key && keys.has(pad.key))) throw new Error();
                keys.add(pad.key);
                pad.volume = core.number(row.volume, 100, 0, 100);
                pad.loop = row.loop === true;
                pad.fade = row.fade === true;
                if (!pad.id && typeof row.blob === 'string' && row.blob.indexOf('data:audio/wav;base64,') === 0) {
                    var raw = atob(row.blob.split(',')[1]);
                    if (raw.slice(0,4) !== 'RIFF' || raw.slice(8,12) !== 'WAVE') throw new Error();
                    var bytes = new Uint8Array(raw.length);
                    for (var i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
                    pad.blob = new Blob([bytes], { type: 'audio/wav' });
                } else if (!catalog.has(pad.id)) throw new Error();
                return pad;
            });
            if (!room(list)) throw new Error();
            if (saving || (pads.length && !confirm('Replace your current buttons with ' + list.length + ' imported buttons?'))) return;
            stop();
            pads = list;
            changed('Board imported.');
        } catch (_) { say('Choose a valid soundboard export with up to 48 buttons and 48 MB of audio.', true); }
    };
    var board = window.SSNSoundboard = {
        catalog: catalog, pads: function () { return pads; }, editing: function () { return editing; },
        tab: tab, say: say, copy: copy, download: download, play: play, finish: finish,
        addClip: function (name, blob) { add(Object.assign(makePad('', name), { blob: blob })); }
    };
    document.querySelector('main').inert = true;
    $('add').disabled = true;
    openBoard();
})();
