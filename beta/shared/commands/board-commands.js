(function (board) {
    'use strict';
    var core = SSNCommandCore, call, connect, session, snapshot;
    var started = false, ready = false, saving = false, revision = 0, request = 0;
    var byUrl = new Map(SSNAudioCatalog.map(function (sound) { return [sound.url, sound]; }));
    function $(id) { return document.getElementById(id); }
    function status(message) { $('connection').textContent = message; }
    function error(e) { board.say(e.unanswered ? 'No reply. Refresh before trying again.' : e.message, true); }

    board.setupCommands = function (id, rpc, start) {
        session = id;
        call = rpc;
        connect = start;
        SSNLinkPrivacy.launch($('manage'), new URL('commands.html' + location.search, location.href).href);
    };
    function show() {
        var choose = $('choosePad'), last = choose.value;
        choose.textContent = '';
        var ids = new Set();
        board.pads().forEach(function (pad) {
            if (!pad.id || ids.has(pad.id)) return;
            ids.add(pad.id);
            choose.add(new Option(pad.title, pad.id));
        });
        if (ids.has(last)) choose.value = last;
        if (!ids.size) choose.add(new Option('Add a library sound first', ''));
        choose.onchange();
        if (!started) {
            started = true;
            status('Connecting to SSN...');
            connect(function (connected) {
                ready = connected;
                if (ready) { refresh(); return; }
                revision++;
                request++;
                $('settings').hidden = true;
                status('Open Soundboard from the SSN menu with SSN switched on.');
            });
        } else if (ready) refresh();
        else status('Waiting for SSN. Open Soundboard from the SSN menu.');
    }
    board.viewers = show;
    $('refresh').onclick = show;
    $('choosePad').onchange = function () {
        var sound = board.catalog.get(this.value);
        $('command').value = sound ? core.nameFromTitle(sound.name) : '';
        $('enable').disabled = !sound || saving;
    };

    async function refresh(focus) {
        var token = ++revision;
        request++;
        $('settings').hidden = true;
        status('Waiting for SSN...');
        try {
            var reply = await call('state');
            if (token !== revision) return;
            snapshot = reply.snapshot;
            var select = $('group'), preferred = focus || select.value;
            select.textContent = '';
            snapshot.groups.forEach(function (group) {
                if (!group.on || !group.active || group.onlyManual || group.sendTo.length) return;
                select.add(new Option(group.name, group.id));
                if (group.id === preferred || (!preferred && group.id.indexOf('vtBoard') === 0)) select.value = group.id;
            });
            $('price').disabled = !snapshot.points;
            if (!snapshot.points) $('price').value = 0;
            $('obs').hidden = !snapshot.canCopyObs;
            $('settings').hidden = false;
            var info = snapshot.overlay === 'on' ? 'Flow Actions connected.' : 'Add Flow Actions as an OBS Browser Source for chat sounds.';
            if (!snapshot.points) info += ' Enable Points System to set prices.';
            status(snapshot.config.paused ? 'Commands paused. Resume in Viewer Triggers.' : info);
            load();
        } catch (e) {
            if (token === revision) status('No reply. Check that SSN is on, then refresh.');
        }
    }
    $('obs').onclick = async function () {
        try {
            var reply = await call('defaultObsSource', { session: session });
            var url = core.defaultObsSource(reply.source, session);
            if (!url) { board.say('Copy the Flow Actions link in the SSN menu.', true); return; }
            board.copy(url, 'Flow Actions OBS link copied.');
        } catch (e) { error(e); }
    };
    $('newCommand').onsubmit = async function (e) {
        e.preventDefault();
        if (saving || !ready) return;
        var sound = board.catalog.get($('choosePad').value), name = core.name($('command').value);
        if (!sound || !name || !/^![\p{L}\p{N}_-]+$/u.test(name) || /\s/.test($('command').value.trim())) {
            board.say('Use a single command like !airhorn.', true); return;
        }
        var price = Number($('price').value);
        var command = { name: name, sound: { name: sound.name, url: sound.url }, cost: price };
        saving = $('enable').disabled = true;
        try {
            var checked = await call('check', { names: [name] });
            if (checked.taken.length) throw new Error(name + ' is in use. Choose a different command.');
            var g = snapshot.groups.find(function (group) {
                return group.id.indexOf('vtBoard') === 0 && group.on && !group.sendTo.length && !group.onlyManual;
            });
            if (!g) {
                var created = await call('saveGroup', { group: { id: core.makeId('vtBoard'), name: 'Soundboard', gap: 3, wait: 15 } });
                g = created.group;
                snapshot.groups.push(g);
            }
            var result = await call('addCommands', { group: g.id, commands: [command] });
            if (!result.added.length) throw new Error('Command not added. Check names and group limits in Viewer Triggers.');
            board.say('Added ' + name + ' to ' + g.name + '.');
            await refresh(g.id);
        } catch (e) { error(e); }
        finally { saving = $('enable').disabled = false; }
    };

    // Only published catalog IDs, chat commands and display prices go into a public link.
    // The viewer has no host connection. The real chat message goes through the normal loyalty checks.
    function link() {
        var choices = Array.from($('options').querySelectorAll('input:checked'));
        $('all').textContent = choices.length ? 'Clear selection' : $('options').querySelectorAll('input:enabled').length > 48 ? 'Select first 48' : 'Select all';
        var preview = $('see');
        $('share').disabled = preview.hidden = !choices.length || choices.length > 48;
        preview.removeAttribute('href');
        if (choices.length > 48) { board.say('Select up to 48 commands.', true); return; }
        if (!choices.length) return;
        var base = /^https?:$/.test(location.protocol) ? location.href : 'https://socialstream.ninja/beta/';
        var url = new URL('soundboard-viewer.html', base);
        url.hash = choices.map(function (box) { return box.entry.join(':'); }).join(',');
        preview.href = url.href;
    }
    async function load() {
        var selected = $('group').value, list = $('options'), token = ++request;
        list.textContent = '';
        $('group').disabled = !selected;
        $('all').disabled = true;
        link();
        if (!selected) { list.textContent = 'Add a command above to get started.'; return; }
        list.textContent = 'Loading commands...';
        try {
            var offset = 0, items = [];
            do {
                var result = await call('commands', { group: selected, offset: offset, limit: 100 });
                if (token !== request) return;
                items = items.concat(result.commands);
                offset += result.commands.length;
            } while (result.commands.length && offset < result.total);
            var group = snapshot.groups.find(function (g) { return g.id === selected; });
            list.textContent = '';
            items.forEach(function (cmd) {
                var sound = cmd.sound && byUrl.get(cmd.sound.url);
                if (!cmd.on || cmd.manual || cmd.reply || !sound || !/^![\p{L}\p{N}_-]+$/u.test(cmd.name)) return;
                var price = core.price(group, cmd);
                var label = document.createElement('label'), box = document.createElement('input');
                box.type = 'checkbox';
                box.entry = [sound.id, cmd.name, price];
                box.disabled = snapshot.config.paused || (!!price && !snapshot.points);
                var cost = document.createElement('span');
                cost.textContent = price ? price + ' pts' : 'Free';
                label.append(box, document.createTextNode(cmd.name + ' · ' + (sound.text || sound.name)), cost);
                list.append(label);
            });
            if (!list.children.length) list.textContent = 'Choose a group with active library sounds.';
            link();
            $('all').disabled = !list.querySelector('input:enabled');
        } catch (e) {
            if (token === request) { list.textContent = ''; error(e); }
        }
    }
    $('group').onchange = load;
    $('options').onchange = function () { board.say(''); link(); };
    $('all').onclick = function () {
        var check = !$('options').querySelector('input:checked');
        $('options').querySelectorAll('input:enabled').forEach(function (box, i) { box.checked = check && i < 48; });
        board.say('');
        link();
    };
    $('share').onclick = function () {
        if ($('see').hasAttribute('href')) board.copy($('see').href, 'Viewer link copied.');
    };
})(window.SSNSoundboard);
