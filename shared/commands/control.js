(function () {
    'use strict';
    // The Chat Commands page. Everything it shows and changes lives on the SSN host; the page
    // asks for it over the session's own connection, or directly when it is the packaged page.
    var core = window.SSNCommandCore;
    var params = new URLSearchParams(location.search);
    var session = params.get('session') || params.get('s') || params.get('id') || '';
    var packaged = /^(chrome|moz)-extension:$/.test(location.protocol) && typeof chrome !== 'undefined' && !!chrome.runtime && !!chrome.runtime.sendMessage;
    var CARRIED = ['password', 'server', 'server3', 'server2', 'localserver', 'localserverport'];
    var connection = null, connected = false, pending = {}, counter = 0, pollTimer = null;
    var view = { state: null, open: {}, settings: {}, panel: {}, rows: {}, picked: {}, editing: {}, status: {}, seen: [], seenPicked: {}, seq: 0, activity: [], found: null };
    var catalog = null, preview = null, library = null, findTimer = null;
    var showSetup = null, testStarter = '', savingStarter = false, testingStarter = false, starting = 0, startTimer = null;
    var lastSetupGroup = '';
    var hostReady = false, legacyMedia = {}, libraryTest = null;
    var searchPage = 0, searchTotal = 0, searchRevision = '', searchQuery = '', searchRequest = 0;
    var searchAll = false, searchIds = new Set(), searchBusy = false;
    var pageSize = 40;
    var requests = { manualVersion: '', waiting: 0 };
    var CHAT_NAMES = { twitch: 'Twitch', youtube: 'YouTube', youtubeshorts: 'YouTube Shorts', kick: 'Kick', tiktok: 'TikTok', facebook: 'Facebook', instagram: 'Instagram',
        x: 'X', rumble: 'Rumble', altstream: 'Altstream', discord: 'Discord', telegram: 'Telegram', whatnot: 'Whatnot', linkedin: 'LinkedIn', dlive: 'DLive', odysee: 'Odysee',
        picarto: 'Picarto', zoom: 'Zoom', teams: 'Teams', slack: 'Slack', chzzk: 'CHZZK', bilibili: 'Bilibili', sooplive: 'SOOP', locals: 'Locals', patreon: 'Patreon',
        restream: 'Restream', twitcasting: 'TwitCasting', vkvideo: 'VK Video', parti: 'Parti', substack: 'Substack', nimo: 'Nimo', bigo: 'Bigo', loco: 'Loco', joystick: 'Joystick',
        kwai: 'Kwai', owncast: 'Owncast', peertube: 'PeerTube', vimeo: 'Vimeo', webex: 'Webex', younow: 'YouNow', floatplane: 'Floatplane' };
    var USUAL = ['twitch', 'youtube', 'kick', 'tiktok'];
    var RESULTS = { played: 'played', sent: 'sent', gap: 'waiting', wait: 'waiting', points: 'not enough points', limit: 'group limit reached', viewerLimit: 'viewer limit reached',
        overlay: 'overlay not open', role: 'not allowed', pointsOff: 'points are off', returned: 'did not go through, points returned', unsettled: 'played, payment not confirmed',
        nochat: 'that chat is not open', failed: 'the chat did not take it', unconfirmed: 'typed, but it did not show up in that chat',
        unproven: 'sent, not charged: SSN cannot tell which account posts in that chat', refundFailed: 'failed, and the refund failed' };
    // Why the overlay did not play something.
    var WHY = { offline: 'overlay not open', silent: 'overlay did not answer', blocked: 'sound is blocked in that browser', hidden: 'overlay is hidden in OBS',
        busy: 'too many sounds waiting', load: 'could not load', stopped: 'stopped', late: 'arrived too late' };
    var TEST = { blocked: 'That browser is blocking sound. Click the overlay page once, or use it in OBS.',
        hidden: 'The overlay is hidden in OBS. Show its source and try again.', busy: 'Too many sounds are waiting. Try again in a moment.',
        load: 'The sound or picture could not load. Check its link.', stopped: 'It was stopped before it played.',
        late: 'It reached the overlay too late. If the overlay runs on another computer, check that both clocks are set right.' };
    function $(id) { return document.getElementById(id); }
    function t(key, fallback, values) {
        if (window.SSNPageI18n) return window.SSNPageI18n.t(key, fallback, values);
        return values ? fallback.replace(/\{(\w+)\}/g, function (match, name) { return name in values ? values[name] : match; }) : fallback;
    }
    function el(tag, props, kids) {
        var node = document.createElement(tag);
        Object.keys(props || {}).forEach(function (key) {
            var value = props[key];
            if (key === 'class') node.className = value;
            else if (key === 'text') node.textContent = value;
            else if (key.slice(0, 2) === 'on') node.addEventListener(key.slice(2), value);
            else if (key === 'value' || key === 'checked' || key === 'disabled' || key === 'hidden' || key === 'open') node[key] = value;
            else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value === true ? '' : value);
        });
        (kids || []).forEach(function (kid) { if (kid) node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid); });
        return node;
    }
    function chatName(slug) { return CHAT_NAMES[slug] || slug.charAt(0).toUpperCase() + slug.slice(1); }
    function chatList(list) { return list.map(chatName).join(', '); }
    function plural(count, word) { return count + ' ' + word + (count === 1 ? '' : 's'); }
    function say(text, success) {
        $('message').textContent = text || '';
        $('message').classList.toggle('success', !!success);
        $('message').hidden = !text;
    }
    function failed(error) { say(error && error.message || 'That did not work.'); }
    function commandError(message) {
        var conflict = /^(\S+) is already used by another command\.$/.exec(message);
        return new Error(conflict ? conflict[1] + ' · ' + t('vt-occupied', 'Already used by another command') : message || 'That did not work.');
    }
    function unanswered() { var error = new Error('SSN did not answer. Check that it is switched on.'); error.unanswered = true; return error; }

    // ---- talking to the host -------------------------------------------------
    // wait: how long the host may take to answer, for the few requests that are not answered at once.
    function call(op, data, wait) {
        var value = Object.assign({ op: op }, data || {});
        return new Promise(function (resolve, reject) {
            if (packaged) {
                chrome.runtime.sendMessage({ cmd: 'ssnCommands', value: value }, function (reply) {
                    if (chrome.runtime.lastError || !reply || reply.tryAgain) reject(unanswered());
                    else if (reply.ok) resolve(reply);
                    else reject(commandError(reply.error));
                });
                return;
            }
            if (!connection || !connected) { reject(new Error('Not connected to SSN.')); return; }
            var id = 'commands-' + Date.now().toString(36) + '-' + (++counter);
            var timer = setTimeout(function () { delete pending[id]; reject(unanswered()); }, wait || 12000);
            pending[id] = function (result) {
                clearTimeout(timer);
                delete pending[id];
                if (result && result.ok !== false && result.payload && result.payload.ok) resolve(result.payload);
                else reject(commandError(result && result.error && result.error.message));
            };
            try { connection.send({ action: 'commands', value: value, protocol: 2, apiid: session, get: id, replyFormat: 'commandResult' }); }
            catch (error) { clearTimeout(timer); delete pending[id]; reject(new Error('Not connected to SSN.')); }
        });
    }
    // Replies come back either as a commandResult or as a callback envelope.
    function receive(data) {
        if (data && data.type === 'commandResult') data = { callback: { get: data.get || (data.result && data.result.request), result: data.result } };
        if (!data || !data.callback || !data.callback.get) return;
        var done = pending[String(data.callback.get)];
        if (done) done(data.callback.result);
    }
    // The soundboard uses the same private Viewer Triggers client. Only connect when its settings open.
    if (window.SSNSoundboard && window.SSNSoundboard.setupCommands) {
        window.SSNSoundboard.setupCommands(session, call, function (notify) {
            if (packaged) { notify(true); return; }
            if (!session) { notify(false); return; }
            connection = window.SSNOperatorConnection(params, session, receive, function (ready) {
                connected = !!ready;
                notify(connected);
            });
        });
        return;
    }
    function showHostStatus(answered) {
        $('mode').textContent = answered ? t('captions-connected', 'Connected') : connected ? t('vt-waiting', 'Waiting for SSN') : t('captions-offline', 'Not connected');
        $('mode').className = answered ? '' : 'off';
        $('connect').hidden = answered || packaged;
        $('waiting').hidden = answered || (!session && !packaged);
        if (hostReady !== answered) {
            hostReady = answered;
            renderStarters();
        }
    }
    function setConnected(value) {
        connected = !!value;
        showHostStatus(false);
        renderStarters();
        starting++;
        clearTimeout(startTimer);
        clearTimeout(pollTimer);
        if (connected) start();
    }
    // The relay connects before SSN is switched on, so the first answer can take a while. Keep asking.
    function start() {
        var attempt = ++starting;
        clearTimeout(startTimer);
        call('state', null, 6000).then(function (reply) {
            if (attempt !== starting) return;
            show(reply);
            poll(attempt);
        }, function (error) {
            if (attempt !== starting || !(packaged || connected)) return;
            // Silence means SSN is off or still loading. A refusal says why, so it is shown.
            if (error && !error.unanswered) say(error.message);
            startTimer = setTimeout(start, 3000);
        });
    }
    function show(reply) {
        view.state = reply.snapshot;
        showHostStatus(packaged || connected);
        say('');
        render();
        if (view.state.seen) loadSeen();
        if (showSetup && !view.state.starters) readLegacyMedia(view.state);
    }
    async function readLegacyMedia(state) {
        if (!state.groups.length) { legacyMedia = {}; return; }
        var listed = {};
        try {
            for (var i = 0; i < core.starters.length; i++) {
                var name = core.starters[i].name;
                var result = await call('find', { q: name });
                var hit = result.found.find(function (item) { return item.command.name === name || item.command.also.indexOf(name) !== -1; });
                if (hit) listed[name] = { group: hit.group, id: hit.command.id, media: !!(hit.command.sound || hit.command.image) };
            }
            if (view.state === state) { legacyMedia = listed; renderStarters(); }
        } catch (error) { /* The host still checks for duplicate names when adding a row. */ }
    }
    function refresh() { return call('state').then(show); }
    function poll(attempt) {
        function next() { if (attempt === starting) pollTimer = setTimeout(function () { poll(attempt); }, 3000); }
        if (attempt !== starting) return;
        if (document.hidden) { next(); return; }
        call('status', { since: view.seq, manualVersion: view.state.canManual ? requests.manualVersion : undefined, manualPage: requests.page }, 6000).then(function (reply) {
            if (attempt !== starting) return;
            if (!packaged) showHostStatus(true);
            view.seq = reply.seq;
            if (view.state) {
                var seenChanged = view.state.seen !== reply.seen;
                view.state.overlay = reply.overlay;
                view.state.canCopyObs = reply.canCopyObs;
                view.state.points = reply.points;
                view.state.config.paused = reply.paused;
                view.state.seen = reply.seen;
                renderLive();
                renderNotices();
                if (seenChanged) loadSeen();
            }
            if (reply.requests) renderRequests(reply);
            if (reply.activity.length) {
                view.activity = view.activity.concat(reply.activity).slice(-40);
                renderActivity();
            }
        }, function () {
            if (attempt === starting && !packaged) showHostStatus(false);
        }).then(next, next);
    }
    function group(id) { return view.state.groups.filter(function (g) { return g.id === id; })[0]; }

    function renderStarters() {
        var state = view.state, hasGroups = !!(state && state.groups.length);
        if (state && showSetup === null) showSetup = !hasGroups;
        $('app').hidden = !hostReady || !state || !!showSetup;
        $('starters').hidden = !hostReady || !state || !showSetup;
        $('find').hidden = $('live').hidden = $('viewers').hidden = !hasGroups;
        $('activityBox').hidden = !hasGroups && !view.activity.length && !requests.waiting;
        $('requestJump').hidden = !hostReady || !requests.waiting;
        $('manualTab').hidden = !state || !state.canManual;
        $('manualQuantityField').hidden = !state || !state.canLimitRewards;
        $('manualQuantity').placeholder = t('vt-unlimited', 'Unlimited');
        $('manualQuantity').title = quantityHint();
        $('starterTabs').classList.toggle('manual', !$('manualTab').hidden);
        if (state && !state.canManual && !$('manualSetup').hidden) selectStarterTab($('mediaTab'));
        if ($('starters').hidden) return;
        var ready = !savingStarter;
        var saved = state.starters || legacyMedia;
        var box = $('starterSounds');
        box.textContent = '';
        core.starters.forEach(function (s) {
            var existing = saved[s.name];
            if (existing && existing.media && !saved[testStarter]) testStarter = s.name;
            var picture = s.picture && el('img', { class: 'starterPreview', alt: 'Confetti animation', hidden: true });
            var previewButton = soundButton(s.sound.url, 0.7, s.name, t('money-preview', 'Preview'), function () {
                if (picture) { picture.src = s.picture; picture.hidden = false; }
            });
            box.appendChild(el('div', { class: 'starterRow' }, [
                el('div', {}, [el('strong', {}, [el('bdi', { text: s.name })]), el('small', { text: s.sound.name + (s.picture ? ' + confetti GIF' : '') })]), previewButton,
                el('button', { type: 'button', class: existing ? '' : 'primary', text: existing ? t('vt-edit', 'Edit') : t('vt-enable', 'Enable'), disabled: !ready,
                    title: existing ? t('vt-listed', 'Already listed') : '', 'aria-label': (existing ? t('vt-edit', 'Edit') : t('vt-enable', 'Enable')) + ' ' + s.name,
                    onclick: function () { if (existing) editListed(existing).catch(failed); else enableStarter(s.name); } }), picture
            ]));
        });
        var select = $('starterDestination'), previous = select.value;
        if (state) {
            select.length = 1;
            Array.from(new Set(USUAL.concat(state.chats, Object.keys(CHAT_NAMES)))).forEach(function (slug) {
                select.appendChild(el('option', { value: slug, text: chatName(slug) }));
            });
            select.value = previous;
        }
        select.disabled = !ready;
        ['replyName', 'replyText', 'starterName'].forEach(function (id) { $(id).readOnly = !ready; });
        $('starterReply').hidden = !!state && !state.canReply;
        $('replyUpdate').hidden = !$('starterReply').hidden;
        updateReplyButton();
        updateManualButton();
        updateForwardButton();
        $('finishSetup').disabled = !ready;
        var canTest = ready && (libraryTest || (saved[testStarter] && saved[testStarter].media));
        $('setupTest').disabled = !canTest || testingStarter;
        $('setupTestName').textContent = canTest ? (libraryTest ? libraryTest.name : testStarter) : t('vt-enable-first', 'Enable a command first');
    }
    async function editListed(saved) {
        stopListening();
        showSetup = false;
        clearTimeout(findTimer);
        $('find').value = '';
        await find('');
        view.open[saved.group] = true;
        view.editing[saved.id] = true;
        renderStarters();
        await loadRows(saved.group, true);
        var rows = view.rows[saved.group];
        // A preset can have been moved below the first page of a large group.
        for (var offset = rows.offset; offset < rows.total && !$('cmd-' + saved.id);) {
            var page = await call('commands', { group: saved.group, offset: offset, limit: 100 });
            if (view.rows[saved.group] !== rows || !page.commands.length || showSetup) return;
            var match = page.commands.find(function (c) { return c.id === saved.id; });
            if (match) { rows.pinned = match.id; rows.list.unshift(match); renderGroups(); break; }
            offset += page.commands.length;
        }
        var field = $('cmd-' + saved.id);
        if (field) field.focus();
    }
    // Older hosts can save a group and add rows, but do not have the one-step starter action.
    async function groupForSoundsOrBot(destination) {
        var prefix = destination ? 'vtOldBot' : 'vtLibrary';
        var prior = view.state.groups.find(function (g) {
            return (g.id.indexOf(prefix) === 0 || (!destination && g.id === 'vtSounds')) && g.sendTo.join() === destination && g.on;
        });
        if (prior) return prior;
        var reply = await call('saveGroup', { group: { id: core.makeId(prefix), name: destination ? 'Bot commands (' + chatName(destination) + ')' : t('vt-sound-library', 'Sound library'), sendTo: destination ? [destination] : [] } });
        view.state.groups.push(reply.group);
        return reply.group;
    }
    async function addLegacyStarter(options) {
        var media = core.starters.find(function (s) { return s.name === options.starter; });
        var name = media ? media.name : core.name(options.name);
        var checked = await call('check', { names: [name] });
        if (checked.taken.length) throw new Error(t('vt-duplicate', '{name} is already listed.', { name: name }));
        var g = await groupForSoundsOrBot(media ? '' : options.destination);
        var cmd = { name: name };
        if (media) {
            cmd.sound = media.sound;
            if (media.picture) cmd.image = 'https://socialstream.ninja/' + (options.beta ? 'beta/' : '') + media.picture;
        }
        var result = await call('addCommands', { group: g.id, commands: [cmd] });
        if (!result.added.length) throw new Error(result.skipped.length ? t('vt-duplicate', '{name} is already listed.', { name: name }) : 'Command limit reached.');
        if (media) legacyMedia[name] = { group: g.id, id: result.added[0].id, media: true };
        return { group: g, command: result.added[0] };
    }
    function enableStarter(starter) {
        if (savingStarter || !hostReady) return;
        var options = { starter: starter, name: $('starterName').value, destination: $('starterDestination').value,
            beta: location.hostname === 'beta.socialstream.ninja' || location.pathname.indexOf('/beta/') === 0 };
        if (starter === 'reply') { options.name = $('replyName').value; options.reply = $('replyText').value; }
        if (starter === 'manual') {
            options.name = $('manualName').value;
            options.cost = Number($('manualPrice').value);
            if (view.state.canLimitRewards && $('manualQuantity').value !== '') options.quantity = $('manualQuantity').valueAsNumber;
            options.groupName = t('vt-manual-group', 'Manual rewards');
        }
        savingStarter = true;
        renderStarters();
        var save = (view.state.starters || starter === 'reply') ? call('enableStarter', options) : addLegacyStarter(options);
        save.then(function (reply) {
            var id = reply.group.id;
            lastSetupGroup = id;
            if (starter === 'reply') { $('replyName').value = ''; $('replyText').value = ''; }
            else if (starter === 'manual') {
                $('manualName').value = '';
                $('manualQuantity').value = '';
                clearTimeout(findTimer);
                $('find').value = '';
                find('');
                showSetup = false;
                view.open[id] = true;
            }
            else if (starter === 'forward') $('starterName').value = '';
            else { libraryTest = null; testStarter = starter; }
            return refresh().then(function () {
                return loadRows(id, true);
            }).then(function () {
                say(t('vt-added', '{name} added.', { name: reply.command.name }), true);
                if (starter === 'reply') $('replyName').focus();
                if (starter === 'forward') $('starterName').focus();
                if (starter === 'manual') ($('open-' + reply.command.id) || $('open-' + id)).focus();
            });
        }).catch(failed).then(function () { savingStarter = false; renderStarters(); });
    }
    function updateReplyButton() {
        var ready = view.state && view.state.canReply && hostReady && !savingStarter;
        $('enableReply').disabled = !ready || !core.name($('replyName').value) || !$('replyText').value.trim();
    }
    function updateManualButton() {
        var ready = view.state && view.state.canManual && hostReady && !savingStarter;
        $('manualName').readOnly = $('manualPrice').readOnly = $('manualQuantity').readOnly = !ready;
        $('manualQuantity').disabled = !view.state || !view.state.canLimitRewards;
        $('enableManual').disabled = !ready || !core.name($('manualName').value) || !$('manualPrice').validity.valid;
    }
    function updateForwardButton() {
        $('enableForward').disabled = !hostReady || savingStarter || !core.name($('starterName').value) || !$('starterDestination').value;
    }
    var starterTabs = Array.from($('starterTabs').querySelectorAll('[role="tab"]'));
    function selectStarterTab(tab) {
        stopListening();
        starterTabs.forEach(function (item) {
            var selected = item === tab;
            item.setAttribute('aria-selected', String(selected));
            item.tabIndex = selected ? 0 : -1;
            $(item.getAttribute('aria-controls')).hidden = !selected;
        });
    }
    starterTabs.forEach(function (tab, index) {
        tab.addEventListener('click', function () { selectStarterTab(tab); });
        tab.addEventListener('keydown', function (event) {
            var next = index, count = $('manualTab').hidden ? starterTabs.length - 1 : starterTabs.length;
            if (event.key === 'ArrowRight') next = (index + 1) % count;
            else if (event.key === 'ArrowLeft') next = (index + count - 1) % count;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = count - 1;
            else return;
            event.preventDefault();
            selectStarterTab(starterTabs[next]);
            starterTabs[next].focus();
        });
    });
    $('starterForward').addEventListener('input', updateForwardButton);
    $('starterDestination').addEventListener('change', updateForwardButton);
    $('starterReply').addEventListener('input', updateReplyButton);
    $('starterManual').addEventListener('input', updateManualButton);
    $('starterManual').addEventListener('submit', function (event) { event.preventDefault(); enableStarter('manual'); });
    $('starterReply').addEventListener('submit', function (event) { event.preventDefault(); enableStarter('reply'); });
    $('starterForward').addEventListener('submit', function (event) { event.preventDefault(); enableStarter('forward'); });
    $('setupTest').addEventListener('click', function () {
        var name = libraryTest ? libraryTest.name : testStarter;
        var saved = libraryTest || (view.state.starters || legacyMedia)[name];
        testingStarter = true;
        $('setupTest').disabled = true;
        call('control', { do: 'test', group: saved.group, id: saved.id }, 20000).then(function (reply) {
            say(reply.played ? name + ' played on the overlay.' : overlayTestError(reply.reason), reply.played);
        }).catch(failed).then(function () { testingStarter = false; renderStarters(); });
    });
    $('browseSounds').addEventListener('click', function () { openLibrary({}); });
    $('finishSetup').addEventListener('click', function () {
        stopListening();
        say('');
        libraryTest = null;
        showSetup = false;
        if (lastSetupGroup && group(lastSetupGroup)) {
            view.open = {};
            view.open[lastSetupGroup] = true;
            if (!view.rows[lastSetupGroup]) loadRows(lastSetupGroup, true);
            renderGroups();
        }
        renderStarters();
        $('showStarters').focus();
    });
    $('showStarters').addEventListener('click', function () {
        lastSetupGroup = '';
        showSetup = true;
        renderStarters();
        $('starterTabs').querySelector('[aria-selected="true"]').focus();
        refresh().catch(failed);
    });
    // ---- top of the page ------------------------------------------------------
    function overlaySetupHint() {
        return t('vt-obs-source-menu', 'In SSN, search for Flow Actions. Paste its link into an OBS Browser Source.');
    }
    $('setupCopy').addEventListener('click', async function () {
        var button = this;
        button.disabled = true;
        try {
            var reply = await call('defaultObsSource', { session: session });
            var source = core.defaultObsSource(reply.source, session);
            if (!hostReady || !source) {
                view.state.canCopyObs = false;
                renderLive();
                return;
            }
            await navigator.clipboard.writeText(source);
            say(t('captions-copied', 'Link copied'), true);
        } catch (_) {
            say(overlaySetupHint());
        } finally { button.disabled = false; }
    });
    function overlayTestError(reason) {
        return reason === 'offline' ? overlaySetupHint() : TEST[reason] || 'The overlay did not answer. Check that its source is visible in OBS.';
    }
    function renderLive() {
        var state = view.state, overlay = $('overlay');
        $('paused').checked = state.config.paused;
        overlay.textContent = state.overlay === 'on' ? t('vt-overlay-on', 'Overlay connected') : state.overlay === 'relay' ? t('vt-overlay-relay', 'Overlay through the relay') : t('vt-overlay-off', 'Overlay not open');
        overlay.className = 'dot' + (state.overlay === 'on' ? '' : state.overlay === 'relay' ? ' warn' : ' off');
        overlay.title = state.overlay === 'off' ? overlaySetupHint() : '';
        var canCopy = hostReady && !!session && state.overlay !== 'on' && state.canCopyObs === true &&
            !!(navigator.clipboard && navigator.clipboard.writeText);
        $('setupCopy').hidden = !canCopy;
        $('setupOverlay').textContent = state.overlay === 'on' ? overlay.textContent :
            canCopy ? t('vt-obs', 'Add Flow Actions to OBS') : overlaySetupHint();
        $('replies').checked = state.config.replies;
        if (document.activeElement !== $('menu')) $('menu').value = state.config.menu;
    }
    function renderNotices() {
        var box = $('notices'), state = view.state;
        box.textContent = '';
        if (!state.groups.length) return;
        ['twitch', 'kick', 'youtube'].forEach(function (chat) {
            if (!state.allCommands[chat]) return;
            box.appendChild(el('div', { class: 'notice' }, [
                el('span', { text: chatName(chat) + ' still gets every !command from your other chats, listed here or not.' }),
                el('button', { type: 'button', text: 'Send listed commands only', onclick: function () {
                    call('allCommands', { chat: chat, on: false }).then(refresh).catch(failed);
                } })
            ]));
        });
        if (!state.points && state.groups.some(function (g) { return (g.prices ? g.prices.max : g.cost) > 0; })) {
            box.appendChild(el('div', { class: 'notice' }, [el('span', { text: t('vt-paid-off', 'Enable the Points System in SSN to run paid commands.') })]));
        }
    }
    $('requestJump').addEventListener('click', function () {
        if (showSetup) $('finishSetup').click();
        $('requestTitle').focus();
        $('activityBox').scrollIntoView({ block: 'start' });
    });
    function refreshRequests(page) {
        if (page !== undefined) {
            requests.page = page;
            requests.manualVersion = '';
            $('requestStatus').hidden = true;
        }
        clearTimeout(pollTimer);
        poll(++starting);
    }
    $('requestPrev').addEventListener('click', function () { refreshRequests(requests.page - 1); });
    $('requestNext').addEventListener('click', function () { refreshRequests(requests.page + 1); });
    function renderRequests(reply) {
        var list = $('requests'), active = document.activeElement, focused = list.contains(active);
        requests = reply;
        if (reply.quantities) {
            // Update just the stock fields. Rebuilding the editor would discard unsaved input.
            function syncQuantity(c) {
                if (!c.manual) return;
                var total = reply.quantities[c.id], oldValue = c.quantity == null ? '' : String(c.quantity);
                c.quantity = Number.isSafeInteger(total) ? total : null;
                var input = $('quantity-' + c.id);
                if (input && (input !== active || input.value === oldValue)) input.value = c.quantity == null ? '' : c.quantity;
            }
            Object.keys(view.rows).forEach(function (key) { view.rows[key].list.forEach(syncQuantity); });
            if (view.found) view.found.forEach(function (item) { syncQuantity(item.command); });
        }
        document.querySelectorAll('[data-stock-id]').forEach(function (node) {
            if (reply.quantities) {
                var total = reply.quantities[node.dataset.stockId];
                node.dataset.quantity = Number.isSafeInteger(total) ? total : '';
            }
            updateStock(node);
        });
        $('recent').hidden = reply.waiting && !view.activity.length;
        $('manualBox').hidden = !reply.waiting;
        $('requestJump').hidden = !hostReady || !reply.waiting;
        if (reply.waiting) $('activityBox').hidden = false;
        $('requestTitle').textContent = $('requestJump').textContent = t('vt-requests', 'Requests ({count})', { count: reply.waiting });
        $('requestPages').hidden = !reply.last;
        $('requestPrev').disabled = !reply.page;
        $('requestNext').disabled = reply.page === reply.last;
        $('requestPage').textContent = (reply.page + 1) + ' / ' + (reply.last + 1);
        var previous = Array.from(list.children);
        previous.forEach(function (node) {
            if (!reply.requests.some(function (item) { return item.id === node.dataset.receipt; })) node.remove();
        });
        reply.requests.forEach(function (item, i) {
            var row = previous.find(function (node) { return node.dataset.receipt === item.id; });
            if (!row) row = requestRow(item);
            if (list.children[i] !== row) list.insertBefore(row, list.children[i] || null);
        });
        if (focused && !active.isConnected) (reply.waiting ? $('requestTitle') : $('activityBox')).focus();
    }
    function requestRow(item) {
        var when = new Date(item.expires);
        var complete = el('button', { type: 'button', class: 'primary', text: t('vt-complete', 'Complete'), onclick: function () { decide('complete'); } });
        var refund = el('button', { type: 'button', text: item.amount ? t('vt-refund', 'Refund') : t('vt-dismiss', 'Dismiss'), onclick: function () { decide('refund'); } });
        function decide(action) {
            complete.disabled = refund.disabled = true;
            var status = $('requestStatus');
            status.hidden = true;
            call('settleManual', { id: item.id, action: action }).then(function (result) {
                if (result.settled !== action) {
                    status.textContent = t('vt-closed', 'This request is already closed.');
                    status.hidden = false;
                    status.scrollIntoView({ block: 'nearest' });
                }
                if (document.activeElement === document.body) $('activityBox').focus({ preventScroll: true });
                refreshRequests();
            }).catch(function (error) {
                status.textContent = error.message;
                status.hidden = complete.disabled = refund.disabled = false;
                status.scrollIntoView({ block: 'nearest' });
            });
        }
        var locale = document.documentElement.lang.replace(/^en-uk$/i, 'en-GB');
        var expiry = t('vt-expires', 'Expires {time}', { time: when.toLocaleString(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) });
        return el('li', { 'data-receipt': item.id }, [
            el('div', { class: 'requestBody' }, [
                el('bdi', { text: item.viewer }), ' · ', el('strong', {}, [el('bdi', { text: item.name })]),
                item.text ? el('div', { class: 'requestText', dir: 'auto', text: item.text }) : null,
                el('div', { class: 'requestInfo' }, [el('bdi', { text: chatName(item.chat) }), ' · ',
                    el('bdi', { text: item.amount ? t('vt-points-count', '{count} pts', { count: item.amount }) : t('vt-free', 'free') }),
                    ' · ', el('time', { datetime: when.toISOString(), text: expiry })])
            ]),
            el('div', { class: 'requestButtons', role: 'group', 'aria-label': item.viewer + ' ' + item.name }, [complete, refund])
        ]);
    }
    function renderActivity() {
        var list = $('activity');
        $('recent').hidden = requests.waiting && !view.activity.length;
        list.textContent = '';
        view.activity.slice().reverse().forEach(function (item) {
            var settled = ['completed', 'refunded', 'dismissed'].indexOf(item.result) !== -1;
            var good = item.result === 'played' || item.result === 'sent';
            var detail = (item.result === 'gap' || item.result === 'wait') && item.detail ? ' ' + item.detail + ' s' : '';
            var label = item.result === 'overlay' && WHY[item.detail] ? WHY[item.detail] : RESULTS[item.result] || item.result;
            if (item.result === 'occupied') label = t('vt-occupied', 'Already used by another command');
            if (item.result === 'soldOut') label = t('vt-sold-out', 'Sold out');
            if (item.result === 'completed') label = t('vt-completed', 'Completed');
            if (item.result === 'refunded') label = t('vt-refunded', 'Refunded');
            if (item.result === 'dismissed') label = t('vt-dismissed', 'Dismissed');
            list.appendChild(el('li', {}, [
                el('time', { text: new Date(item.at).toLocaleTimeString() }),
                item.viewer + ' · ' + item.name + ' · ',
                el('span', { class: settled ? 'settled' : good ? '' : 'no', text: label + detail })
            ]));
        });
    }

    // ---- picking chats ---------------------------------------------------------
    function chatPicker(selected, noneLabel, change) {
        var box = el('div', { class: 'chats' });
        var shown = [];
        view.state.chats.concat(selected, USUAL).forEach(function (slug) { if (shown.indexOf(slug) === -1) shown.push(slug); });
        function toggle(slug) {
            var next = selected.slice(), at = next.indexOf(slug);
            if (at === -1) next.push(slug); else next.splice(at, 1);
            change(next);
        }
        shown.forEach(function (slug) {
            var icon = el('img', { src: 'sources/images/' + slug + '.png', alt: '' });
            icon.addEventListener('error', function () { icon.remove(); });
            box.appendChild(el('button', { type: 'button', class: 'chat', 'aria-pressed': selected.indexOf(slug) !== -1 ? 'true' : 'false', onclick: function () { toggle(slug); } }, [icon, chatName(slug)]));
        });
        var more = el('select', { 'aria-label': 'Add another chat' }, [el('option', { value: '', text: 'Another chat…' })]);
        Object.keys(CHAT_NAMES).filter(function (slug) { return shown.indexOf(slug) === -1; }).sort(function (a, b) { return chatName(a).localeCompare(chatName(b)); })
            .forEach(function (slug) { more.appendChild(el('option', { value: slug, text: chatName(slug) })); });
        more.appendChild(el('option', { value: '+', text: 'One not listed…' }));
        var other = el('input', { type: 'text', hidden: true, maxlength: '32', placeholder: 'source name', 'aria-label': 'Source name', spellcheck: 'false' });
        var add = el('button', { type: 'button', hidden: true, text: 'Add', onclick: function () {
            var slug = core.slugs([other.value])[0];
            if (slug) toggle(slug);
        } });
        more.addEventListener('change', function () {
            if (more.value === '+') { other.hidden = add.hidden = false; other.focus(); }
            else if (more.value) toggle(more.value);
        });
        other.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); add.click(); } });
        box.appendChild(more);
        box.appendChild(other);
        box.appendChild(add);
        if (!selected.length) box.appendChild(el('span', { class: 'none', text: noneLabel }));
        return box;
    }

    // ---- groups ----------------------------------------------------------------
    function describe(g) {
        var parts = [g.count === 1 ? '1 ' + t('vt-command', 'Command').toLocaleLowerCase() : t('vt-total', '{count} commands', { count: g.count })];
        parts.push(g.chats.length ? t('vt-in-chat', 'typed in {chat}', { chat: chatList(g.chats) }) : t('vt-any', 'any chat'));
        if (g.sendTo.length && !g.onlyManual) parts.push(t('vt-sent-to', 'sent to {chat}', { chat: chatList(g.sendTo) }));
        var cost = g.prices ? g.prices.min === g.prices.max ? g.prices.max : g.prices.min + '-' + g.prices.max : g.cost;
        parts.push(cost ? t('vt-points-count', '{count} pts', { count: cost }) : t('vt-free', 'free'));
        if (g.gap) parts.push(g.gap + ' s apart');
        if (g.wait) parts.push(g.wait + ' s per viewer');
        if (g.who !== 'everyone') parts.push({ members: 'members', vips: 'VIPs', mods: 'mods' }[g.who] + ' only');
        return parts.join(' · ');
    }
    function saveGroup(g, patch) {
        return call('saveGroup', { id: g.id, group: patch }).then(function (reply) {
            view.state.groups[view.state.groups.indexOf(group(g.id))] = reply.group;
            setStatus(g.id, '');
            renderGroups();
            renderNotices();
        }).catch(function (error) { setStatus(g.id, error.message); });
    }
    function setStatus(id, text) {
        view.status[id] = text || '';
        var node = document.querySelector('[data-status="' + id + '"]');
        if (node) node.textContent = view.status[id];
    }
    function numberField(g, key, max, unit, title) {
        var input = el('input', { type: 'number', min: '0', max: String(max), value: String(g[key]), title: title || '', 'aria-label': title || key });
        var rewardPrice = key === 'cost' && g.prices;
        if (rewardPrice) input.className = 'rewardPrice';
        input.addEventListener('change', function () {
            if (rewardPrice && !input.reportValidity()) return;
            var patch = {};
            patch[key] = input.value;
            saveGroup(g, patch);
        });
        return el('span', { class: 'inline' }, [input, unit ? el('span', { class: 'hint', text: unit }) : null]);
    }
    function switchField(checked, text, title, change, id) {
        var input = el('input', { type: 'checkbox', id: id, checked: checked, 'aria-label': text || title });
        input.addEventListener('change', function () { change(input.checked); });
        return el('label', { class: 'toggle', title: title || '' }, [input, el('span', { class: 'track', 'aria-hidden': 'true' }), text ? el('span', { text: text }) : null]);
    }
    function groupSettings(g) {
        var name = el('input', { type: 'text', maxlength: '60', value: g.name, id: 'name-' + g.id });
        name.addEventListener('change', function () { saveGroup(g, { name: name.value }); });
        var who = el('select', { id: 'who-' + g.id }, [['everyone', 'Everyone'], ['members', 'Members and subs'], ['vips', 'VIPs and mods'], ['mods', 'Mods only']].map(function (item) {
            return el('option', { value: item[0], text: item[1] });
        }));
        who.value = g.who;
        who.addEventListener('change', function () { saveGroup(g, { who: who.value }); });
        var volume = el('input', { type: 'range', min: '0', max: '100', value: String(g.volume), 'aria-label': 'Sound volume' });
        var volumeText = el('span', { class: 'hint', text: g.volume + '%' });
        volume.addEventListener('input', function () { volumeText.textContent = volume.value + '%'; });
        volume.addEventListener('change', function () { saveGroup(g, { volume: volume.value }); });
        var index = view.state.groups.indexOf(g);
        var fields = el('div', { class: 'fields' }, [
            el('label', { for: 'name-' + g.id, text: 'Name' }), name,
            el('label', { text: 'Viewers type in' }), chatPicker(g.chats, 'Any chat', function (list) { saveGroup(g, { chats: list }); }),
            el('label', { text: 'Gets sent to', title: 'SSN posts the command in that chat from your own account' }),
            el('div', {}, [chatPicker(g.sendTo, 'Nowhere', function (list) { saveGroup(g, { sendTo: list }); }),
                g.sendTo.length ? el('div', { class: 'row' }, [switchField(g.sendArgs, 'With the words typed after it', 'Off: only the command itself is posted. On: what the viewer typed after it is posted too.', function (on) { saveGroup(g, { sendArgs: on }); })]) : null]),
            el('label', { for: 'who-' + g.id, text: 'Who can use it' }), el('div', {}, [who]),
            el('label', { text: 'Costs' }), numberField(g, 'cost', 1000000, 'points', 'Price in points. 0 is free.'),
            el('label', { text: 'Waits' }), el('span', { class: 'inline' }, [numberField(g, 'gap', 3600, 'seconds between commands', 'Seconds between any two commands in this group'),
                numberField(g, 'wait', 86400, 'seconds for each viewer', 'Seconds one viewer waits before their next command in this group')]),
            el('label', { text: 'Per stream', title: '0 means no limit' }), el('span', { class: 'inline' }, [numberField(g, 'maxStream', 1000000, 'in total', 'Most uses of this group in one stream. 0 is no limit.'),
                numberField(g, 'maxViewer', 1000000, 'for each viewer', 'Most uses by one viewer in one stream. 0 is no limit.')]),
            el('label', { text: 'Sound' }), el('span', { class: 'inline' }, [volume, volumeText,
                switchField(!g.overlap, 'One at a time', 'On: sounds wait their turn. Off: they play on top of each other.', function (on) { saveGroup(g, { overlap: !on }); })]),
            el('label', { text: 'Picture stays' }), numberField(g, 'showFor', 60, 'seconds', 'Seconds a picture stays up')
        ]);
        return el('details', { open: !!view.settings[g.id], ontoggle: function () { view.settings[g.id] = this.open; } }, [
            el('summary', { text: t('vt-settings', 'Group settings') }), fields,
            el('div', { class: 'row' }, [
                el('button', { type: 'button', text: 'Move up', disabled: index === 0, onclick: function () { moveGroup(g, -1); } }),
                el('button', { type: 'button', text: 'Move down', disabled: index === view.state.groups.length - 1, onclick: function () { moveGroup(g, 1); } }),
                el('span', { class: 'grow' }),
                el('button', { type: 'button', class: 'danger', text: 'Delete group', onclick: function () { deleteGroup(g, this); } })
            ])
        ]);
    }
    function moveGroup(g, by) {
        call('moveGroup', { id: g.id, by: by }).then(function (reply) {
            view.state.groups.sort(function (a, b) { return reply.order.indexOf(a.id) - reply.order.indexOf(b.id); });
            renderGroups();
        }).catch(failed);
    }
    // Deleting takes a second press, so a slip does not lose a few hundred commands.
    function deleteGroup(g, button) {
        if (button.dataset.sure !== '1') {
            button.dataset.sure = '1';
            button.textContent = g.count ? 'Delete it and its ' + plural(g.count, 'command') + '?' : 'Delete it?';
            setTimeout(function () { button.dataset.sure = ''; button.textContent = 'Delete group'; }, 4000);
            return;
        }
        call('deleteGroup', { id: g.id }).then(refresh).catch(failed);
    }
    function groupCard(g) {
        var open = !!view.open[g.id];
        var head = el('div', { class: 'groupHead' }, [
            switchField(g.on, '', 'Enable group ' + g.name, function (on) { saveGroup(g, { on: on }); }, 'enable-' + g.id),
            el('button', { type: 'button', class: 'open', id: 'open-' + g.id, 'aria-expanded': open ? 'true' : 'false', onclick: function () {
                view.open[g.id] = !open;
                if (!open && !view.rows[g.id]) loadRows(g.id, true);
                renderGroups();
            } }, [el('h3', { text: g.name }), el('span', { class: 'summary', text: describe(g) }),
                el('span', { class: 'caret', 'aria-hidden': 'true', text: open ? '▾' : '▸' })])
        ]);
        var card = el('div', { class: 'group' + (g.on ? '' : ' off'), 'data-group': g.id }, [head]);
        if (!open) return card;
        var rows = view.rows[g.id] || { list: [], total: g.count, loading: true };
        var picked = pickedIn(g.id, rows.list);
        var body = el('div', { class: 'groupBody' }, [
            groupSettings(g),
            el('div', { class: 'tools' }, [
                el('button', { type: 'button', text: t('vt-paste', 'Paste a list'), 'aria-pressed': view.panel[g.id] === 'paste' ? 'true' : 'false', onclick: function () { togglePanel(g.id, 'paste'); } }),
                el('button', { type: 'button', text: t('vt-library', 'Browse sound library'), onclick: function () { openLibrary({ group: g.id }); } }),
                el('button', { type: 'button', text: t('vt-one', 'Add one'), 'aria-pressed': view.panel[g.id] === 'one' ? 'true' : 'false', onclick: function () { togglePanel(g.id, 'one'); } })
            ]),
            view.panel[g.id] === 'paste' ? pastePanel(g) : view.panel[g.id] === 'one' ? onePanel(g) : null,
            picked.length ? bulkBar(g, picked) : null,
            el('ul', { class: 'list' }, rows.list.map(function (c) { return rowItem(g, c); })),
            rows.list.length < rows.total ? el('div', { class: 'row' }, [el('button', { type: 'button', text: rows.loading ? 'Loading…' : 'Show more (' + (rows.total - rows.list.length) + ' left)', disabled: !!rows.loading, onclick: function () {
                this.disabled = true;
                this.textContent = 'Loading…';
                loadRows(g.id, false);
            } })]) : null,
            !rows.loading && !rows.total ? el('p', { class: 'hint', text: 'No commands yet. Paste your list, or add sounds from the library.' }) : null,
            el('p', { class: 'status', role: 'status', 'data-status': g.id, text: view.status[g.id] || '' })
        ]);
        card.appendChild(body);
        return card;
    }
    function renderGroups() {
        var box = $('groups'), y = window.scrollY, focus = document.activeElement && document.activeElement.id;
        box.textContent = '';
        box.hidden = !!$('find').value.trim();
        if (!box.hidden && view.state.groups.length) {
            box.appendChild(el('h2', { class: 'sr', text: 'Command groups' }));
            view.state.groups.forEach(function (g) { box.appendChild(groupCard(g)); });
        } else if (!box.hidden) box.appendChild(el('p', { class: 'hint', text: t('vt-empty', 'No commands yet.') }));
        var select = $('seenGroup'), chosen = select.value;
        select.textContent = '';
        view.state.groups.forEach(function (g) { select.appendChild(el('option', { value: g.id, text: g.name })); });
        if (chosen && group(chosen)) select.value = chosen;
        if (focus && $(focus)) $(focus).focus();
        window.scrollTo(0, y);
        renderSeenButtons();
    }
    function togglePanel(id, name) {
        view.panel[id] = view.panel[id] === name ? '' : name;
        renderGroups();
        var field = document.querySelector('[data-group="' + id + '"] .panel textarea, [data-group="' + id + '"] .panel input');
        if (field) field.focus();
    }

    // ---- a group's commands ------------------------------------------------------
    function loadRows(id, reset) {
        var rows = view.rows[id];
        if (!reset && rows && rows.loading) return Promise.resolve();
        if (!rows || reset) rows = view.rows[id] = { list: [], total: 0 };
        rows.loading = true;
        return call('commands', { group: id, offset: rows.offset || 0, limit: pageSize }).then(function (reply) {
            if (view.rows[id] !== rows) return;
            rows.loading = false;
            rows.total = reply.total;
            rows.offset = (rows.offset || 0) + reply.commands.length;
            rows.list = rows.list.concat(reply.commands.filter(function (c) { return c.id !== rows.pinned; }));
            var g = group(id);
            if (g) g.count = reply.total;
            renderGroups();
        }).catch(function (error) {
            if (view.rows[id] !== rows) return;
            rows.loading = false;
            setStatus(id, error.message);
            renderGroups();
        });
    }
    function pickedIn(id, list) {
        var picked = view.picked[id] || {};
        return list.filter(function (c) { return picked[c.id]; });
    }
    function does(g, c) {
        var parts = [];
        if (c.manual) parts.push(t('vt-manual', 'Manual reward'));
        else {
            if (c.sound) parts.push(c.sound.name || c.label ? t('vt-plays', 'plays {sound}', { sound: c.sound.name || c.label }) : t('vt-plays-sound', 'plays a sound'));
            if (c.image) parts.push(t('vt-shows', 'shows a picture'));
            if (c.reply) parts.push(t('vt-does-reply', 'replies in chat'));
            if (g.sendTo.length) parts.push(t('vt-sent-to', 'sent to {chat}', { chat: chatList(g.sendTo) }));
        }
        if (c.cost !== null && c.cost !== undefined) parts.push(c.cost ? t('vt-points-count', '{count} pts', { count: c.cost }) : t('vt-free', 'free'));
        if (c.also.length) parts.push(t('vt-aliases', 'also {names}', { names: c.also.join(' ') }));
        return parts.length ? parts.join(' · ') : t('vt-no-action', 'No action set');
    }
    function replaceRow(id, next) {
        Object.keys(view.rows).forEach(function (key) {
            view.rows[key].list = view.rows[key].list.map(function (c) { return c.id === next.id ? next : c; });
        });
        if (view.found) view.found = view.found.map(function (item) { return item.command.id === next.id ? { group: item.group, command: next } : item; });
        renderGroups();
        renderFound();
    }
    function saveCommand(g, c, patch) {
        return call('saveCommand', { group: g.id, id: c.id, command: patch }).then(function (reply) {
            if (reply.group) {
                view.state.groups[view.state.groups.indexOf(group(g.id))] = reply.group;
                renderNotices();
            }
            view.status[c.id] = '';
            ownEdit(reply, g.id + '/' + c.id, matchesSearch(reply.command));
            replaceRow(g.id, reply.command);
            if ('manual' in patch && $('manual-' + c.id)) $('manual-' + c.id).focus();
            if (searchQuery) return find(searchQuery, searchPage);
        }).catch(function (error) {
            view.status[c.id] = error.message;
            if ('manual' in patch && $('manual-' + c.id)) $('manual-' + c.id).checked = c.manual;
            var node = document.querySelector('[data-status="' + c.id + '"]');
            if (node) node.textContent = error.message;
        });
    }
    function quantityHint() {
        return t('vt-stock-help', 'Leave blank for unlimited. Pending and completed requests count toward this total.');
    }
    function updateStock(node) {
        if (!requests.claimed) return;
        if (node.dataset.quantity === '') { node.textContent = ''; return; }
        var used = Number(requests.claimed[node.dataset.stockId]) || 0;
        var left = Math.max(0, Number(node.dataset.quantity) - used);
        node.textContent = left ? t('vt-stock-left', '{count} left', { count: left }) : t('vt-sold-out', 'Sold out');
        node.classList.toggle('soldOut', !left);
    }
    function rowItem(g, c, withGroup) {
        var picked = view.picked[g.id] || (view.picked[g.id] = {});
        var searchId = g.id + '/' + c.id;
        var pick = el('input', { type: 'checkbox', id: 'pick-' + c.id, checked: withGroup ? searchIds.has(searchId) !== searchAll : !!picked[c.id],
            disabled: withGroup && (searchBusy || !searchRevision), 'aria-label': t('vt-select-command', 'Select {name}', { name: c.name }) });
        pick.addEventListener('change', function () {
            if (withGroup) {
                say('');
                if (pick.checked !== searchAll) searchIds.add(searchId);
                else searchIds.delete(searchId);
                renderSearchActions();
            } else { picked[c.id] = pick.checked; renderGroups(); }
        });
        var stock;
        if (c.manual && view.state.canLimitRewards) {
            stock = el('span', { class: 'stock', 'data-stock-id': c.id,
                'data-quantity': c.quantity == null ? '' : c.quantity, 'aria-live': 'polite' });
            updateStock(stock);
        }
        var item = el('div', { class: 'item' + (c.on ? '' : ' off') + (c.manual ? ' manual' : '') }, [
            pick,
            el('button', { type: 'button', class: 'name', id: 'open-' + c.id, 'aria-expanded': view.editing[c.id] ? 'true' : 'false', onclick: function () {
                view.editing[c.id] = !view.editing[c.id];
                renderGroups();
                renderFound();
            } }, [el('b', {}, [el('bdi', { text: c.name })]), el('span', { class: 'does', text: (withGroup ? g.name + ' · ' : '') + does(g, c) })]),
            stock, c.uses ? el('span', { class: 'uses', text: t('vt-uses', 'Uses ({count})', { count: c.uses }) }) : null,
            switchField(c.on, '', t('vt-enable-command', 'Enable {name}', { name: c.name }), function (on) { saveCommand(g, c, { on: on }); }, 'enable-' + c.id)
        ]);
        return el('li', {}, [item, view.editing[c.id] ? commandEditor(g, c) : null]);
    }
    function commandEditor(g, c) {
        var name = el('input', { type: 'text', maxlength: '40', value: c.name, dir: 'auto', spellcheck: 'false', id: 'cmd-' + c.id });
        name.addEventListener('change', function () { saveCommand(g, c, { name: name.value }); });
        var extra = el('input', { type: 'text', maxlength: '40', placeholder: t('vt-alternate', 'Another name'), dir: 'auto', spellcheck: 'false', id: 'also-' + c.id });
        function addExtra() {
            var clean = core.name(extra.value);
            if (clean) saveCommand(g, c, { also: c.also.concat([clean]) });
        }
        extra.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); addExtra(); } });
        var soundLink = el('input', { type: 'url', placeholder: 'or a link to a sound file (https)', value: c.sound && /^https:/i.test(c.sound.url) ? c.sound.url : '', 'aria-label': 'Link to a sound file' });
        soundLink.addEventListener('change', function () {
            var url = soundLink.value.trim();
            if (url && !core.mediaUrl(url)) { view.status[c.id] = 'Use a link that starts with https://'; replaceRow(g.id, c); return; }
            saveCommand(g, c, { sound: url ? { url: url, name: '' } : null });
        });
        var image = el('input', { type: 'url', placeholder: 'link to a GIF or image (https)', value: c.image, id: 'img-' + c.id });
        image.addEventListener('change', function () {
            var url = image.value.trim();
            if (url && !/^https:/i.test(core.mediaUrl(url))) { view.status[c.id] = 'Use a link that starts with https://'; replaceRow(g.id, c); return; }
            saveCommand(g, c, { image: url });
        });
        var cost = el('input', { type: 'number', min: '0', max: '1000000', value: c.cost === null || c.cost === undefined ? '' : String(c.cost), placeholder: String(g.cost), id: 'cost-' + c.id, title: t('vt-group-price', 'Leave empty to use the group price') });
        if (c.manual) cost.className = 'rewardPrice';
        var replyText = el('input', { type: 'text', id: 'reply-' + c.id, maxlength: '500', value: c.reply || '', placeholder: 'Text to post in chat' });
        replyText.addEventListener('change', function () { saveCommand(g, c, { reply: replyText.value }); });
        cost.addEventListener('change', function () {
            if (c.manual && !cost.reportValidity()) return;
            saveCommand(g, c, { cost: cost.value === '' ? null : cost.value });
        });
        var quantity;
        if (c.manual && view.state.canLimitRewards) {
            quantity = el('input', { type: 'number', min: '0', max: Number.MAX_SAFE_INTEGER, step: '1', value: c.quantity == null ? '' : c.quantity,
                id: 'quantity-' + c.id, class: 'quantity', placeholder: t('vt-unlimited', 'Unlimited'), title: quantityHint() });
            quantity.addEventListener('change', function () {
                if (!quantity.reportValidity()) return;
                saveCommand(g, c, { quantity: quantity.value === '' ? null : quantity.valueAsNumber });
            });
        }
        var test = el('button', { type: 'button', text: 'Test on stream', disabled: !c.sound && !c.image, title: 'Play it on the overlay now, on top of anything that is playing. It costs nothing and ignores waits.', onclick: function () {
            test.disabled = true;
            call('control', { do: 'test', group: g.id, id: c.id }, 20000).then(function (reply) {
                view.status[c.id] = reply.played ? '' : overlayTestError(reply.reason);
            }).catch(function (error) { view.status[c.id] = error.message; }).then(function () { replaceRow(g.id, c); });
        } });
        var manual = view.state.canManual && switchField(c.manual, t('vt-fulfill', 'Fulfill manually'),
            t('vt-manual-tip', 'Pause automatic actions and forwarding for this command. Unfinished requests expire after 24 hours.'),
            function (on) { saveCommand(g, c, { manual: on }); }, 'manual-' + c.id);
        return el('div', { class: 'edit' }, [
            el('div', { class: 'fields' }, [
                el('label', { for: 'cmd-' + c.id, text: t('vt-command', 'Command') }), name,
                el('label', { for: extra.id, text: t('vt-also', 'Also answers to') }), el('div', { class: 'inline' }, c.also.map(function (item) {
                    return el('span', { class: 'chip' }, [item, el('button', { type: 'button', 'aria-label': t('commerce-remove', 'Remove') + ' ' + item, text: '×', onclick: function () {
                        saveCommand(g, c, { also: c.also.filter(function (other) { return other !== item; }) });
                    } })]);
                }).concat([extra, el('button', { type: 'button', text: t('captions-add', 'Add'), onclick: addExtra })])),
                manual ? el('div', { class: 'manualChoice' }, [manual]) : null
            ].concat(c.manual ? [] : [
                el('label', { text: 'Sound' }), el('div', {}, [
                    el('div', { class: 'inline' }, [
                        el('span', { text: c.sound ? c.sound.name || 'A sound from a link' : 'None' }),
                        el('button', { type: 'button', text: 'Choose from library', onclick: function () { openLibrary({ group: g.id, command: c }); } }),
                        c.sound ? soundButton(c.sound.url, g.volume / 100, c.sound.name || c.name) : null,
                        c.sound ? el('button', { type: 'button', text: 'Remove', onclick: function () { saveCommand(g, c, { sound: null }); } }) : null
                    ]),
                    el('div', { class: 'row' }, [soundLink])
                ]),
                el('label', { for: 'img-' + c.id, text: 'Picture' }), el('div', { class: 'inline' }, [
                    image, el('a', { href: 'https://fileuploads.socialstream.ninja/popup/upload', target: '_blank', rel: 'noopener noreferrer', text: 'Upload an image and copy its URL' })
                ]),
                view.state.canReply ? el('label', { for: replyText.id, text: 'Chat reply' }) : null, view.state.canReply ? replyText : null
            ], [
                el('label', { for: 'cost-' + c.id, text: t('vt-own-price', 'Own price') }), el('span', { class: 'inline' }, [cost, el('span', { class: 'hint', text: t('vt-points-unit', 'points') })]),
                quantity ? el('label', { for: quantity.id, text: t('vt-stock-total', 'Total quantity') }) : null, quantity
            ])),
            el('div', { class: 'row' }, [c.manual ? null : test, el('span', { class: 'grow' }),
                el('button', { type: 'button', class: 'danger', text: t('vt-delete-command', 'Delete command'), onclick: function () {
                    if (!window.confirm(t('vt-delete', 'Delete') + ' ' + c.name + '?')) return;
                    call('deleteCommands', { group: g.id, ids: [c.id] }).then(function (reply) { ownEdit(reply, g.id + '/' + c.id, false); afterRowsChanged(g.id); }).catch(failed);
                } })]),
            el('p', { class: 'status', role: 'status', 'data-status': c.id, text: view.status[c.id] || '' })
        ]);
    }
    function afterRowsChanged(id, other) {
        view.picked[id] = {};
        var jobs = [call('state').then(function (reply) { view.state = reply.snapshot; })];
        [id, other].forEach(function (key) { if (key && view.rows[key]) { jobs.push(loadRows(key, true)); } });
        if (view.found) jobs.push(find($('find').value, searchPage));
        return Promise.all(jobs).then(function () { render(); }).catch(failed);
    }
    function bulkReply(count, apply) {
        var input = el('input', { maxlength: '500', 'aria-label': t('vt-selected-reply', 'Reply for selected commands'), placeholder: t('vt-empty-reply', 'Leave empty to remove replies') });
        return el('details', {}, [el('summary', { text: t('vt-set-reply', 'Set chat reply') }), el('form', { class: 'row', onsubmit: function (event) {
            event.preventDefault();
            apply(input.value);
        } }, [input, el('button', { type: 'submit', text: t('vt-apply-count', 'Apply ({count})', { count: count }) })])]);
    }
    function bulkBar(g, picked) {
        var ids = picked.map(function (c) { return c.id; });
        var move = el('select', { 'aria-label': t('vt-move-selected', 'Move selected commands to group') }, [el('option', { value: '', text: t('vt-move-to', 'Move to...') })].concat(view.state.groups.filter(function (other) { return other.id !== g.id; })
            .map(function (other) { return el('option', { value: other.id, text: other.name }); })));
        move.addEventListener('change', function () {
            if (move.value) { var to = move.value; call('moveCommands', { from: g.id, to: to, ids: ids }).then(function () { return afterRowsChanged(g.id, to); }).catch(function (error) { setStatus(g.id, error.message); }); }
        });
        function set(patch) { call('setCommands', { group: g.id, ids: ids, patch: patch }).then(function () { return afterRowsChanged(g.id); }).catch(function (error) { setStatus(g.id, error.message); }); }
        return el('div', { class: 'panel row' }, [
            el('span', { text: t('vt-selected-count', 'Selected ({count})', { count: ids.length }) }),
            el('button', { type: 'button', text: t('vt-enable', 'Enable'), onclick: function () { set({ on: true }); } }),
            el('button', { type: 'button', text: t('vt-disable', 'Disable'), onclick: function () { set({ on: false }); } }),
            move,
            view.state.canReply ? bulkReply(ids.length, function (text) { set({ reply: text }); }) : null,
            el('button', { type: 'button', class: 'danger', text: t('vt-delete', 'Delete'), onclick: function () {
                if (!window.confirm(t('vt-delete-selected', 'Delete selected commands ({count})?', { count: ids.length }))) return;
                call('deleteCommands', { group: g.id, ids: ids }).then(function () { return afterRowsChanged(g.id); }).catch(function (error) { setStatus(g.id, error.message); });
            } }),
            el('button', { type: 'button', class: 'plain', text: t('vt-clear-selection', 'Clear selection'), onclick: function () { view.picked[g.id] = {}; renderGroups(); } })
        ]);
    }

    // ---- adding commands -----------------------------------------------------------
    function addMany(id, list, rename, progress) {
        var added = 0, skipped = [], at = 0, full = false, first = null;
        function next() {
            if (at >= list.length || full) return Promise.resolve({ added: added, skipped: skipped, full: full, first: first });
            var batch = list.slice(at, at + core.LIMITS.batch);
            at += batch.length;
            return call('addCommands', { group: id, commands: batch, rename: rename === true }).then(function (reply) {
                added += reply.added.length;
                if (!first && reply.added.length) first = reply.added[0];
                skipped = skipped.concat(reply.skipped);
                full = reply.full;
                if (progress) progress(Math.min(at, list.length), list.length);
                return next();
            });
        }
        return next();
    }
    function checkNames(names) {
        var taken = {}, at = 0;
        function next() {
            if (at >= names.length) return Promise.resolve(taken);
            var part = names.slice(at, at + 1500);
            at += part.length;
            return call('check', { names: part }).then(function (reply) { reply.taken.forEach(function (name) { taken[name] = true; }); return next(); });
        }
        return next();
    }
    function pastePanel(g) {
        var area = el('textarea', { placeholder: 'Paste your commands here: one per line, or anything that has them in it.', 'aria-label': 'Commands to add', spellcheck: 'false' });
        var info = el('p', { class: 'hint', text: '' }), chips = el('div', { class: 'chips' });
        var add = el('button', { type: 'button', class: 'primary', text: 'Add', disabled: true });
        var fresh = [], timer, version = 0;
        function look(request) {
            var names = core.extract(area.value);
            if (!names.length) { fresh = []; info.textContent = area.value.trim() ? 'No commands found in that.' : ''; chips.textContent = ''; add.disabled = true; add.textContent = 'Add'; return; }
            checkNames(names).then(function (taken) {
                if (request !== version) return;
                fresh = names.filter(function (name) { return !taken[name]; });
                var old = names.filter(function (name) { return taken[name]; });
                info.textContent = fresh.length + ' new' + (old.length ? ' · ' + old.length + ' already listed' : '');
                chips.textContent = '';
                fresh.slice(0, 80).forEach(function (name) { chips.appendChild(el('span', { class: 'chip', text: name })); });
                if (fresh.length > 80) chips.appendChild(el('span', { class: 'hint', text: 'and ' + (fresh.length - 80) + ' more' }));
                old.slice(0, 20).forEach(function (name) { chips.appendChild(el('span', { class: 'chip skip', text: name })); });
                add.disabled = !fresh.length;
                add.textContent = fresh.length ? 'Add ' + plural(fresh.length, 'command') : 'Add';
            }).catch(function (error) { if (request === version) info.textContent = error.message; });
        }
        area.addEventListener('input', function () {
            clearTimeout(timer);
            version++;
            add.disabled = true;
            add.textContent = 'Add';
            info.textContent = '';
            chips.textContent = '';
            timer = setTimeout(look, 300, version);
        });
        add.addEventListener('click', function () {
            add.disabled = true;
            area.readOnly = true;
            addMany(g.id, fresh.map(function (name) { return { name: name }; }), false, function (done, all) { info.textContent = 'Adding ' + done + ' of ' + all + '…'; }).then(function (result) {
                view.panel[g.id] = '';
                view.status[g.id] = result.full ? 'This group is full. ' + result.added + ' were added.' : '';
                return afterRowsChanged(g.id);
            }).catch(function (error) { info.textContent = error.message; area.readOnly = false; add.disabled = false; });
        });
        return el('div', { class: 'panel' }, [area, info, chips, el('div', { class: 'row' }, [add])]);
    }
    function onePanel(g) {
        var input = el('input', { type: 'text', maxlength: '40', placeholder: '!command', dir: 'auto', spellcheck: 'false', 'aria-label': 'New command' });
        var info = el('span', { class: 'hint' });
        function add() {
            var clean = core.name(input.value);
            if (!clean) { info.textContent = 'Use a name like !roar.'; return; }
            call('addCommands', { group: g.id, commands: [{ name: clean }] }).then(function (reply) {
                if (!reply.added.length) { info.textContent = reply.full ? 'Command limit reached.' : clean + ' is already listed.'; return; }
                var command = reply.added[0];
                view.editing[command.id] = true;
                return afterRowsChanged(g.id).then(function () {
                    var rows = view.rows[g.id];
                    if (!rows || !view.open[g.id] || searchQuery) return;
                    // Keep the new editor in reach even if the command was added past the first page.
                    if (!rows.list.some(function (c) { return c.id === command.id; })) {
                        rows.pinned = command.id;
                        rows.list.unshift(command);
                        renderGroups();
                    }
                    var field = $('cmd-' + command.id);
                    if (field) field.focus();
                });
            }).catch(function (error) { info.textContent = error.message; });
        }
        input.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); add(); } });
        return el('div', { class: 'panel row' }, [input, el('button', { type: 'button', class: 'primary', text: 'Add', onclick: add }), info]);
    }

    // ---- sound library ---------------------------------------------------------------
    function loadCatalog() {
        if (catalog) return Promise.resolve(catalog);
        return new Promise(function (resolve, reject) {
            var script = document.createElement('script');
            script.src = 'shared/alerts/audio-catalog.js';
            script.onload = function () { catalog = Array.isArray(window.SSNAudioCatalog) ? window.SSNAudioCatalog : []; resolve(catalog); };
            script.onerror = function () { reject(new Error('The sound library could not load.')); };
            document.head.appendChild(script);
        });
    }
    function paintPreview(button) {
        var active = !!preview && preview.dataset.url === button.dataset.preview;
        var action = active ? t('captions-stop', 'Stop') : button.dataset.idle;
        button.textContent = action;
        button.setAttribute('aria-label', action + ' ' + button.dataset.sound);
        button.setAttribute('aria-pressed', String(active));
    }
    function paintPreviews() { document.querySelectorAll('button[data-preview]').forEach(paintPreview); }
    function soundButton(url, volume, name, label, onStart) {
        var button = el('button', { type: 'button', 'data-preview': url, 'data-sound': name, 'data-idle': label || t('vt-listen', 'Listen'), onclick: function () {
            var same = preview && preview.dataset.url === url;
            stopListening();
            if (same) return;
            var player = new Audio();
            player.dataset.url = url;
            preview = player;
            function failure() {
                if (preview !== player) return;
                stopListening();
                var message = t('vt-audio-error', 'Could not play this sound.');
                if ($('library').open) $('libraryPicked').textContent = message;
                else say(message);
            }
            player.onended = player.onpause = function () { if (preview === player) stopListening(); };
            player.onerror = failure;
            try {
                player.src = new URL(window.SSNHostedSoundPackURL(url), location.href).href;
                player.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.5));
                var started = player.play();
                if (started && started.catch) started.catch(failure);
                var errorMessage = t('vt-audio-error', 'Could not play this sound.');
                if ($('message').textContent === errorMessage) say('');
                if ($('library').open && $('libraryPicked').textContent === errorMessage) libraryCount();
                paintPreviews();
                if (onStart) onStart();
            } catch (error) { failure(); }
        } });
        paintPreview(button);
        return button;
    }
    function stopListening() {
        if (!preview) return;
        var player = preview;
        preview = null;
        player.pause();
        $('starterSounds').querySelectorAll('img[src]').forEach(function (picture) { picture.hidden = true; picture.removeAttribute('src'); });
        paintPreviews();
    }
    function soundTitle(sound) {
        if (sound.category === 'Voice + effects') return sound.name + ' · ' + sound.group;
        return sound.name + (sound.language ? ' · ' + sound.language : '') + (sound.style ? ' · ' + sound.style : '');
    }
    function commandSound(sound) {
        var name = sound.language && sound.group !== 'Speech' ? soundTitle(sound) : sound.name;
        return { url: sound.url, name: name };
    }
    function openLibrary(target) {
        stopListening();
        library = { group: target.group, command: target.command || null, picked: {} };
        $('libraryTitle').textContent = library.command ? 'Choose a sound for ' + library.command.name : t('vt-add-sounds', 'Add sounds as commands');
        $('librarySearch').value = '';
        $('libraryAdd').hidden = !!library.command;
        $('libraryList').textContent = 'Loading…';
        $('library').showModal();
        loadCatalog().then(renderLibrary).catch(function (error) { $('libraryList').textContent = error.message; });
    }
    function renderLibrary() {
        if (!catalog) return;
        var box = $('libraryList'), q = $('librarySearch').value.trim(), g = group(library.group), sections = {};
        var matches = window.SSNAudioSearch(q);
        box.textContent = '';
        catalog.forEach(function (sound) {
            var groupName = sound.group || sound.category;
            if (!matches(sound)) return;
            (sections[groupName] || (sections[groupName] = [])).push(sound);
        });
        Object.keys(sections).sort(function (a, b) { return a === 'Speech' ? 1 : b === 'Speech' ? -1 : a.localeCompare(b); }).forEach(function (groupName) {
            var list = sections[groupName];
            var all = library.command ? null : el('input', { type: 'checkbox', 'aria-label': 'Select all in ' + groupName });
            function syncGroupCheckbox() {
                var selected = list.filter(function (sound) { return library.picked[sound.id]; }).length;
                all.checked = selected === list.length;
                all.indeterminate = selected > 0 && selected < list.length;
            }
            if (all) {
                syncGroupCheckbox();
                all.addEventListener('change', function () {
                    list.forEach(function (sound) { library.picked[sound.id] = all.checked; });
                    pack.querySelectorAll('.sound input').forEach(function (input) { input.checked = all.checked; });
                    libraryCount();
                });
            }
            var details = el('details', { open: !!q || !!library.opened && library.opened[groupName] }, [
                el('summary', {}, [el('span', { class: 'grow', text: groupName }), el('span', { class: 'hint', text: String(list.length) })])
            ]);
            details.addEventListener('toggle', function () { (library.opened || (library.opened = {}))[groupName] = details.open; if (details.open && !details.dataset.filled) fill(); });
            function fill() {
                details.dataset.filled = '1';
                list.forEach(function (sound) {
                    var control;
                    if (library.command) {
                        control = el('button', { type: 'button', text: 'Use', onclick: function () {
                            stopListening();
                            $('library').close();
                            saveCommand(g, library.command, { sound: commandSound(sound), label: library.command.label || sound.name });
                        } });
                    } else {
                        control = el('input', { type: 'checkbox', checked: !!library.picked[sound.id], id: 'snd-' + sound.id });
                        control.addEventListener('change', function () {
                            library.picked[sound.id] = control.checked;
                            syncGroupCheckbox();
                            libraryCount();
                        });
                    }
                    details.appendChild(el('div', { class: 'sound' }, [
                        library.command ? null : control,
                        el('label', { for: 'snd-' + sound.id }, [el('span', { text: sound.language && groupName !== 'Speech' ? sound.name : soundTitle(sound) }), el('span', { class: 'len', text: Number(sound.duration).toFixed(sound.duration < 0.1 ? 2 : 1) + ' s' })]),
                        soundButton(sound.url, g ? g.volume / 100 : 0.5, soundTitle(sound)),
                        library.command ? control : null
                    ]));
                });
            }
            if (details.open) fill();
            var pack = el('div', { class: 'pack' }, [all, details]);
            box.appendChild(pack);
        });
        if (!box.firstChild) box.appendChild(el('p', { class: 'hint', text: t('vt-no-sounds', 'No matching sounds.') }));
        libraryCount();
    }
    function libraryCount() {
        var count = Object.keys(library.picked).filter(function (id) { return library.picked[id]; }).length;
        $('libraryPicked').textContent = count ? t('vt-select-sounds', 'Sounds selected: {count}', { count: count }) : '';
        $('libraryAdd').disabled = !!library.saving || !count;
        $('libraryAdd').textContent = count ? t('vt-add-count', 'Add ({count})', { count: count }) : t('captions-add', 'Add');
    }
    async function addFromLibrary() {
        if ($('libraryAdd').disabled || library.saving) return;
        var selection = library, id = selection.group, used = {};
        var list = catalog.filter(function (sound) { return library.picked[sound.id]; }).map(function (sound) {
            var name = core.nameFromTitle(sound.name) || core.nameFromTitle(sound.id), count = (used[name] = (used[name] || 0) + 1);
            return { name: count > 1 ? name.slice(0, 38) + count : name, label: sound.name, sound: commandSound(sound) };
        });
        $('libraryAdd').disabled = true;
        selection.saving = true;
        $('library').querySelector('.dialogHead button').disabled = true;
        try {
            if (!id) id = (await groupForSoundsOrBot('')).id;
            var result = await addMany(id, list, true, function (done, all) { $('libraryPicked').textContent = 'Adding ' + done + ' of ' + all + '…'; });
            stopListening();
            if (library === selection && $('library').open) $('library').close();
            view.status[id] = result.full ? 'This group is full. ' + result.added + ' were added.' : '';
            if (!selection.group && result.first) {
                lastSetupGroup = id;
                libraryTest = { group: id, id: result.first.id, name: result.first.name };
            }
            await afterRowsChanged(id);
            if (!selection.group) say(view.status[id] || t('vt-sounds-added', 'Commands added: {count}', { count: result.added }), !result.full);
        } catch (error) {
            if (library === selection && $('library').open) $('libraryPicked').textContent = error.message;
            else failed(error);
        } finally {
            selection.saving = false;
            $('library').querySelector('.dialogHead button').disabled = false;
            if (library === selection && $('library').open) $('libraryAdd').disabled = false;
        }
    }

    // ---- new in chat -----------------------------------------------------------------
    function loadSeen() {
        return call('seen').then(function (reply) { view.seen = reply.seen; renderSeen(); }).catch(function () {});
    }
    function renderSeen() {
        var box = $('seen');
        box.textContent = '';
        $('seenBox').hidden = !view.seen.length || !view.state.groups.length;
        $('seenCount').textContent = view.seen.length ? '(' + view.seen.length + ')' : '';
        view.seen.forEach(function (item) {
            var input = el('input', { type: 'checkbox', checked: !!view.seenPicked[item.name] });
            input.addEventListener('change', function () { view.seenPicked[item.name] = input.checked; renderSeenButtons(); });
            box.appendChild(el('label', { class: 'chip', title: item.chats.length ? 'Typed in ' + chatList(item.chats) : '' }, [input, item.name + (item.count > 1 ? ' ×' + item.count : '')]));
        });
        renderSeenButtons();
    }
    function seenNames() { return view.seen.map(function (item) { return item.name; }).filter(function (name) { return view.seenPicked[name]; }); }
    function renderSeenButtons() {
        var none = !seenNames().length;
        $('seenAdd').disabled = none || !$('seenGroup').value;
        $('seenHide').disabled = none;
    }

    // ---- find ---------------------------------------------------------------------------
    function clearSearchSelection() {
        searchAll = false;
        searchIds.clear();
    }
    function matchesSearch(c) {
        var q = searchQuery;
        return !!q && (c.name.indexOf(q) !== -1 || String(c.label || '').toLowerCase().indexOf(q) !== -1 || (c.also || []).some(function (alias) { return alias.indexOf(q) !== -1; }));
    }
    // One row changed from this page: the other ticked search results stay ticked.
    function ownEdit(reply, searchId, stillFound) {
        if (!reply || !reply.revision || reply.was !== searchRevision) return;
        searchRevision = reply.revision;
        if (!stillFound) searchIds.delete(searchId);
    }
    function find(text, page) {
        var query = core.text(text, 60).toLowerCase(), request = ++searchRequest;
        if (query !== searchQuery) clearSearchSelection();
        searchQuery = query;
        searchPage = page || 0;
        if (!query) { view.found = null; renderFound(); return Promise.resolve(); }
        return call('find', { q: query, offset: searchPage * pageSize, limit: pageSize }).then(async function (reply) {
            if (request !== searchRequest) return;
            if (reply.revision && reply.revision !== view.state.revision) {
                var latest = await call('state');
                if (request !== searchRequest) return;
                view.state = latest.snapshot;
                if (reply.revision !== view.state.revision) return find(query, searchPage);
            }
            if (searchRevision !== reply.revision) clearSearchSelection();
            searchRevision = reply.revision;
            searchTotal = typeof reply.total === 'number' ? reply.total : reply.found.length;
            var last = Math.max(0, Math.ceil(searchTotal / pageSize) - 1);
            if (searchPage > last) return find(query, last);
            view.found = reply.found;
            renderFound();
        }).catch(function (error) { if (request === searchRequest) failed(error); });
    }
    function changeSearchSelection(action, to, replyText) {
        var count = searchAll ? searchTotal - searchIds.size : searchIds.size;
        if (searchBusy || !count || !searchRevision) return;
        if (action === 'delete' && !window.confirm(t('vt-delete-selected', 'Delete selected commands ({count})?', { count: count }))) return;
        var options = { q: searchQuery, revision: searchRevision, all: searchAll, ids: Array.from(searchIds), change: action, to: to };
        if (action === 'reply') options.reply = replyText;
        searchBusy = true;
        renderFound();
        call('changeFound', options).then(function (reply) {
            return reloadSearch().then(function () { say(t('vt-changed-count', 'Commands updated ({count})', { count: reply.changed })); });
        }, function (error) {
            return reloadSearch().then(function () { failed(error); });
        }).catch(failed).then(function () { searchBusy = false; renderFound(); });
    }
    function reloadSearch() {
        clearSearchSelection();
        view.rows = {};
        view.picked = {};
        return refresh().then(function () {
            var jobs = [find($('find').value, searchPage)];
            view.state.groups.forEach(function (g) { if (view.open[g.id]) jobs.push(loadRows(g.id, true)); });
            return Promise.all(jobs);
        });
    }
    function renderSearchActions() {
        var bar = $('searchActions');
        if (!bar) return;
        bar.textContent = '';
        var count = searchAll ? searchTotal - searchIds.size : searchIds.size;
        bar.appendChild(el('button', { type: 'button', text: t('vt-select-matches', 'Select all {count} matching', { count: searchTotal }), disabled: searchBusy || count === searchTotal,
            onclick: function () { say(''); searchAll = true; searchIds.clear(); renderFound(); } }));
        if (!count) return;
        bar.appendChild(el('span', { text: t('vt-selected-count', 'Selected ({count})', { count: count }) }));
        [['on', t('vt-enable', 'Enable')], ['off', t('vt-disable', 'Disable')]].forEach(function (action) {
            bar.appendChild(el('button', { type: 'button', text: action[1], disabled: searchBusy, onclick: function () { changeSearchSelection(action[0]); } }));
        });
        var move = el('select', { 'aria-label': t('vt-move-selected', 'Move selected commands to group'), disabled: searchBusy }, [el('option', { value: '', text: t('vt-move-to', 'Move to...') })]);
        view.state.groups.forEach(function (g) { move.appendChild(el('option', { value: g.id, text: g.name })); });
        move.addEventListener('change', function () { if (move.value) changeSearchSelection('move', move.value); });
        bar.appendChild(move);
        if (view.state.canReply && !searchBusy) bar.appendChild(bulkReply(count, function (text) { changeSearchSelection('reply', '', text); }));
        bar.appendChild(el('button', { type: 'button', class: 'danger', text: t('vt-delete', 'Delete'), disabled: searchBusy, onclick: function () { changeSearchSelection('delete'); } }));
        bar.appendChild(el('button', { type: 'button', text: t('vt-clear-selection', 'Clear selection'), disabled: searchBusy, onclick: function () { clearSearchSelection(); renderFound(); } }));
    }
    function renderFound() {
        var box = $('found'), focus = box.contains(document.activeElement) && document.activeElement.id;
        box.hidden = !view.found;
        box.textContent = '';
        if (!view.found) return;
        box.appendChild(el('h2', { text: t('popup-search-results', 'Search results') + ' (' + searchTotal + ')' }));
        if (searchTotal && searchRevision) {
            box.appendChild(el('div', { class: 'row', id: 'searchActions' }));
            renderSearchActions();
        } else if (searchTotal) box.appendChild(el('p', { class: 'hint', text: t('vt-update-search', 'Update SSN to select commands across search results.') }));
        box.appendChild(el('ul', { class: 'list' }, view.found.map(function (item) {
            var g = group(item.group);
            return g ? rowItem(g, item.command, true) : null;
        })));
        if (searchRevision && searchTotal > pageSize) {
            var first = searchPage * pageSize;
            box.appendChild(el('div', { class: 'row' }, [
                el('button', { type: 'button', text: t('vt-previous', 'Previous'), disabled: searchBusy || !first, onclick: function () { find(searchQuery, searchPage - 1); } }),
                el('bdi', { text: (first + 1) + ' - ' + (first + view.found.length) + ' / ' + searchTotal, dir: 'ltr' }),
                el('button', { type: 'button', text: t('commerce-dock-next', 'Next'), disabled: searchBusy || first + view.found.length >= searchTotal, onclick: function () { find(searchQuery, searchPage + 1); } })
            ]));
        }
        if (focus && $(focus)) $(focus).focus({ preventScroll: true });
    }

    // ---- for viewers --------------------------------------------------------------------
    function everything() {
        var out = [], at = 0, groups = view.state.groups.filter(function (g) { return g.on && g.count; });
        function nextGroup() {
            if (at >= groups.length) return Promise.resolve(out);
            var g = groups[at++], list = [];
            function page() {
                return call('commands', { group: g.id, offset: list.length, limit: 100 }).then(function (reply) {
                    list = list.concat(reply.commands);
                    return list.length < reply.total && reply.commands.length ? page() : null;
                });
            }
            return page().then(function () {
                out.push({ name: g.name, cost: g.cost, chats: g.chats, commands: list.filter(function (c) { return c.on; }).map(function (c) {
                    return { name: c.name, label: c.label || (!c.manual && c.sound && c.sound.name) || '', cost: core.price(g, c) };
                }) });
                return nextGroup();
            });
        }
        return nextGroup();
    }
    function listText(groups) {
        return groups.map(function (g) {
            return g.name + (g.cost ? ' (' + plural(g.cost, 'point') + ')' : '') + (g.chats.length ? ' — ' + chatList(g.chats) : '') + '\n' + g.commands.map(function (c) {
                return c.name + (c.cost !== g.cost ? ' (' + (c.cost ? plural(c.cost, 'point') : t('vt-free', 'free')) + ')' : '') + (c.label ? ' — ' + c.label : '');
            }).join('\n');
        }).join('\n\n');
    }
    function listPage(groups) {
        var data = JSON.stringify(groups).replace(/</g, '\\u003c');
        return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chat commands</title>\n' +
            '<style>body{margin:0;background:#e7e7e7;color:#362e26;font:15px/1.45 "Segoe UI",Tahoma,Roboto,Arial,sans-serif}main{max-width:720px;margin:0 auto;padding:16px}' +
            'input{width:100%;box-sizing:border-box;font:inherit;padding:8px 10px;border:1px solid #c9d1d9;border-radius:4px}section{margin:12px 0;padding:14px;background:#f6f8fa;border:1px solid #c9d1d9;border-radius:6px}' +
            'h1{font-size:18px}h2{font-size:15px;margin:0 0 8px}ul{margin:0;padding:0;list-style:none}li{padding:3px 0}b{font-weight:600}span{color:#57606a}' +
            '@media(prefers-color-scheme:dark){body{background:#0d1117;color:#c9d1d9}section{background:#161b22;border-color:#30363d}input{background:#0d1117;color:#c9d1d9;border-color:#30363d}span{color:#8b949e}}</style></head>\n' +
            '<body><main><h1>Chat commands</h1><p>Type one of these in chat.</p><input id="q" type="search" placeholder="Find a command" aria-label="Find a command"><div id="list"></div></main>\n' +
            '<script>var groups=' + data + ';function draw(){var q=document.getElementById("q").value.trim().toLowerCase(),box=document.getElementById("list");box.textContent="";' +
            'groups.forEach(function(g){var rows=g.commands.filter(function(c){return !q||(c.name+" "+c.label).toLowerCase().indexOf(q)!==-1});if(!rows.length)return;' +
            'var s=document.createElement("section"),h=document.createElement("h2"),u=document.createElement("ul");h.textContent=g.name+(g.cost?" · "+g.cost+" points":"");s.appendChild(h);' +
            'rows.forEach(function(c){var li=document.createElement("li"),b=document.createElement("b"),t=document.createElement("span");b.textContent=c.name;' +
            't.textContent=(c.label?" "+c.label:"")+(c.cost!==g.cost?" · "+(c.cost?c.cost+" points":"free"):"");li.appendChild(b);li.appendChild(t);u.appendChild(li)});s.appendChild(u);box.appendChild(s)})}' +
            'document.getElementById("q").addEventListener("input",draw);draw();<\/script></body></html>\n';
    }
    function flash(button, text) {
        var before = button.textContent;
        button.textContent = text;
        setTimeout(function () { button.textContent = before; }, 1500);
    }

    // ---- start ---------------------------------------------------------------------------
    function render() {
        renderStarters();
        renderLive();
        renderNotices();
        renderGroups();
        renderSeen();
        renderFound();
        renderActivity();
    }
    function sessionFrom(text) {
        text = String(text || '').trim();
        if (!text) return null;
        if (/^https?:\/\//i.test(text) || text.indexOf('session=') !== -1) {
            try {
                var link = new URL(/^https?:\/\//i.test(text) ? text : 'https://x/?' + text.replace(/^[^?]*\?/, '')).searchParams;
                var id = link.get('session') || link.get('s') || link.get('id');
                if (!id) return null;
                var carried = {};
                CARRIED.forEach(function (name) { if (link.has(name)) carried[name] = link.get(name); });
                if (!('server3' in carried)) delete carried.server2;
                return { session: id, carried: carried, fromLink: true, language: link.get('ln') };
            } catch (error) { return null; }
        }
        return /^[A-Za-z0-9_\-]{3,80}$/.test(text) ? { session: text } : null;
    }
    $('sessionForm').addEventListener('submit', function (event) {
        event.preventDefault();
        var entered = sessionFrom($('sessionInput').value);
        if (!entered) {
            $('sessionHint').textContent = t('vt-invalid', 'Enter a session ID or an SSN link.');
            $('sessionInput').setAttribute('aria-invalid', 'true');
            $('sessionInput').focus();
            return;
        }
        params.set('session', entered.session);
        if (entered.language) params.set('ln', entered.language);
        if (entered.fromLink) CARRIED.forEach(function (name) { params.delete(name); if (name in entered.carried) params.set(name, entered.carried[name]); });
        location.search = params.toString();
    });
    $('sessionInput').addEventListener('input', function () {
        this.removeAttribute('aria-invalid');
        $('sessionHint').textContent = t('vt-session-hint', 'Open Viewer Triggers from the SSN menu, or paste your session ID or SSN link here.');
    });
    $('paused').addEventListener('change', function () {
        call('config', { config: { paused: $('paused').checked } }).then(function (reply) { view.state.config = reply.config; renderLive(); }).catch(failed);
    });
    $('replies').addEventListener('change', function () {
        call('config', { config: { replies: $('replies').checked } }).then(function (reply) { view.state.config = reply.config; renderLive(); }).catch(failed);
    });
    $('menu').addEventListener('change', function () {
        call('config', { config: { menu: $('menu').value.trim() } }).then(function (reply) { view.state.config = reply.config; $('menu').value = reply.config.menu; }).catch(failed);
    });
    $('skip').addEventListener('click', function () { call('control', { do: 'skip' }).catch(failed); });
    $('stop').addEventListener('click', function () { call('control', { do: 'stop' }).catch(failed); });
    $('resetCounts').addEventListener('click', function () { var button = this; call('resetCounts').then(function () { flash(button, 'Done'); }).catch(failed); });
    $('newGroup').addEventListener('click', function () {
        call('saveGroup', { group: { name: 'New group' } }).then(function (reply) {
            showSetup = false;
            clearTimeout(findTimer);
            $('find').value = '';
            find('');
            view.open[reply.group.id] = true;
            view.settings[reply.group.id] = true;
            view.rows[reply.group.id] = { list: [], total: 0 };
            return refresh().then(function () {
                var field = $('name-' + reply.group.id);
                if (field) { field.focus(); field.select(); }
            });
        }).catch(failed);
    });
    $('find').addEventListener('input', function () {
        clearTimeout(findTimer);
        var text = this.value;
        searchQuery = core.text(text, 60).toLowerCase();
        searchPage = 0;
        if ($('groups').hidden !== !!text.trim()) renderGroups();
        searchRequest++;
        clearSearchSelection();
        view.found = null;
        renderFound();
        findTimer = setTimeout(function () { find(text); }, 250);
    });
    $('seenGroup').addEventListener('change', renderSeenButtons);
    $('seenAdd').addEventListener('click', function () {
        var id = $('seenGroup').value, names = seenNames();
        addMany(id, names.map(function (name) { return { name: name }; })).then(function () {
            view.seenPicked = {};
            return afterRowsChanged(id);
        }).then(loadSeen).catch(failed);
    });
    $('seenHide').addEventListener('click', function () {
        call('hideSeen', { names: seenNames() }).then(function () { view.seenPicked = {}; return loadSeen(); }).catch(failed);
    });
    $('copyList').addEventListener('click', function () {
        var button = this;
        everything().then(function (groups) { return navigator.clipboard.writeText(listText(groups)); }).then(function () { flash(button, 'Copied'); }).catch(failed);
    });
    $('saveList').addEventListener('click', function () {
        everything().then(function (groups) {
            var link = el('a', { href: URL.createObjectURL(new Blob([listPage(groups)], { type: 'text/html' })), download: 'chat-commands.html' });
            document.body.appendChild(link);
            link.click();
            setTimeout(function () { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
        }).catch(failed);
    });
    $('librarySearch').addEventListener('input', renderLibrary);
    $('libraryStop').addEventListener('click', stopListening);
    $('libraryAdd').addEventListener('click', addFromLibrary);
    $('library').addEventListener('close', stopListening);
    $('library').addEventListener('cancel', function (event) { if (library && library.saving) event.preventDefault(); });
    window.addEventListener('pagehide', stopListening);
    window.addEventListener('ssn-page-language-changed', function () {
        $('replyText').placeholder = t('vt-invite', 'Your Discord invite link');
        $('find').placeholder = t('vt-find', 'Find a command');
        $('librarySearch').placeholder = t('vt-search-sounds', 'Search sounds');
        $('library').querySelector('.dialogHead button').setAttribute('aria-label', t('vt-close', 'Close'));
        showHostStatus(hostReady);
        if (view.state) {
            renderLive();
            renderStarters();
            // Open editors and paste forms can still contain unsaved text.
            if (requests.waiting) {
                $('requests').textContent = '';
                renderRequests(requests);
            }
            renderActivity();
            renderNotices();
            if (!$('groups').querySelector('.groupBody')) renderGroups();
            var replyDraft = $('found').querySelector('#searchActions form input');
            if (!$('found').querySelector('.edit, details[open]') && !(replyDraft && replyDraft.value)) renderFound();
        }
    });

    renderStarters();
    if (packaged) {
        $('mode').hidden = true;
        start();
    } else if (session && typeof window.SSNOperatorConnection === 'function') {
        $('sessionInput').value = session;
        showHostStatus(false);
        connection = window.SSNOperatorConnection(params, session, receive, setConnected);
    } else {
        $('connect').hidden = false;
        $('waiting').hidden = true;
    }
})();
