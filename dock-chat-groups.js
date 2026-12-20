var dockChatGroups = (function () {
    'use strict';
    var dialog = document.getElementById('chatGroupDialog');
    var fields = document.getElementById('chatGroupFields');
    var choices = document.getElementById('chatGroupChoices');
    var nameInput = document.getElementById('chatGroupName');
    var status = document.getElementById('chatGroupStatus');
    var refresh = document.getElementById('chatGroupRefresh');
    var sourceRoom = Symbol('dock chat room');
    var room, user, relay, pending, timer;

    // History rows may be copied before display. A symbol follows the copy
    // without putting an operator's session in exported messages.
    function rememberRoom(packet, source) {
        var row = packet.content || packet;
        if (row && typeof row === 'object' && row.type) row[sourceRoom] = source;
        ['recentHistory', 'userHistory', 'historyBefore'].forEach(function (field) {
            if (Array.isArray(packet[field])) packet[field].forEach(function (item) {
                if (item && typeof item === 'object') item[sourceRoom] = source;
            });
        });
    }

    function fail(message) {
        clearTimeout(timer);
        pending = null;
        status.textContent = message;
        fields.disabled = true;
        refresh.hidden = false;
    }

    function receive(packet, peer) {
        if (!pending || !packet || packet.type !== 'commandResult' || packet.action !== 'chatGroups' ||
            pending.id !== packet.get || pending.peer !== peer || !packet.result || packet.result.request !== pending.id) return;
        var result = packet.result;
        if (result.ok !== true || !result.payload || !Array.isArray(result.payload.groups) ||
            !result.payload.groups.every(group => group && typeof group.name === 'string' && typeof group.member === 'boolean')) {
            fail(result.error && result.error.message || 'Could not load chat groups.');
            return;
        }
        var change = pending.value;
        if (change.op === 'set') {
            var assigned = result.payload.groups.some(group => group.member && group.name.toLowerCase() === change.name.toLowerCase());
            if (assigned !== change.member) {
                fail('The group change was not confirmed. Refresh to check.');
                return;
            }
        }
        clearTimeout(timer);
        pending = null;
        choices.textContent = '';
        var changedCheckbox;
        result.payload.groups.forEach(function (group) {
            var label = document.createElement('label');
            var check = document.createElement('input');
            check.type = 'checkbox';
            check.checked = group.member;
            if (change.name && group.name.toLowerCase() === change.name.toLowerCase()) changedCheckbox = check;
            check.addEventListener('change', function () {
                check.checked = group.member;
                request({ op: 'set', name: group.name, member: !group.member });
            });
            label.append(check, document.createTextNode(' ' + group.name));
            choices.appendChild(label);
        });
        fields.disabled = false;
        refresh.hidden = true;
        status.textContent = change.op === 'set' ? (change.member ? 'Added to ' : 'Removed from ') + change.name + '.' : '';
        if (change.op === 'set') nameInput.value = '';
        if (changedCheckbox) changedCheckbox.focus();
    }

    function request(value) {
        if (!dialog.open || pending) return;
        fields.disabled = true;
        refresh.hidden = true;
        var id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
        var packet = { protocol: 2, action: 'chatGroups', operatorRelay: true, replyFormat: 'commandResult',
            get: id, value: Object.assign({ user: user }, value) };
        pending = { id: id, value: value, peer: null };
        status.textContent = value.op === 'set' ? 'Saving...' : 'Loading groups...';
        timer = setTimeout(function () { fail('No confirmation from Social Stream Ninja. Refresh to check the groups.'); }, 10000);
        try {
            if (relay) {
                relay.send(packet);
                return;
            }
            var frame = document.getElementById('frame_' + room);
            var peer = frame && Object.keys(frame.connectedPeers).find(function (key) { return frame.connectedPeers[key] === 'SocialStream'; });
            if (peer) {
                pending.peer = peer;
                if (send2Extension(packet, peer, false, true)) return;
            }
        } catch (_) {}
        fail('Cannot reach Social Stream Ninja. Check the connection and refresh.');
    }

    function open(element) {
        if (blockMessageSelecting || blockMessageSelecting3) return;
        var raw = element.rawContents || {};
        var firstRoom = roomID.split(',')[0].trim();
        room = raw[sourceRoom] || firstRoom;
        user = { type: element.dataset.sourceType, userid: element.dataset.userid || raw.userid,
            username: element.dataset.username || raw.username, chatname: element.dataset.chatname || raw.chatname };
        document.getElementById('chatGroupTitle').textContent = 'Chat groups for ' + (user.chatname || user.username || user.userid);
        choices.textContent = '';
        nameInput.value = '';
        fields.disabled = true;
        refresh.hidden = true;
        status.textContent = 'Connecting...';
        dialog.showModal();
        if (server3 && room === firstRoom) {
            // Operator replies use channel 16, separate from captured chat.
            timer = setTimeout(function () { fail('Cannot reach Social Stream Ninja. Check the connection and refresh.'); }, 10000);
            relay = SSNOperatorConnection(urlParams, room, function (packet) { receive(packet, null); }, function (connected) {
                if (connected && dialog.open && !pending) {
                    clearTimeout(timer);
                    request({ op: 'list' });
                }
                if (!connected && dialog.open) fail('Connection lost. Refresh to check the groups.');
            });
        } else {
            request({ op: 'list' });
        }
    }

    document.getElementById('chatGroupAdd').addEventListener('submit', function (event) {
        event.preventDefault();
        var name = nameInput.value.trim();
        if (name) request({ op: 'set', name: name, member: true });
    });
    refresh.addEventListener('click', function () { request({ op: 'list' }); });
    document.getElementById('chatGroupClose').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('close', function () {
        clearTimeout(timer);
        pending = null;
        if (relay) relay.close();
        relay = null;
    });
    return { open: open, receive: receive, rememberRoom: rememberRoom };
})();
