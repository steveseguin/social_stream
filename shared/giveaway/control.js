(function () {
    'use strict';
    var params = new URLSearchParams(location.search), field = document.getElementById('giveaway'), status = document.getElementById('status');
    field.value = params.get('giveaway') || 'default';
    var native = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage, bridge, peer, pending = new Map(), state = null, history = [], entryPage = 1;
    var busy = false, refreshing = false, actionVersion = 0, entriesLoaded = false, statusError = false;
    function updateButtons() {
        var current = state && state.giveawayId === (field.value.trim() || 'default') ? state : null;
        var labels = {
            startgiveaway: [current && current.open, 'Open entries', '\u25cf Entries open'],
            closegiveaway: [current && current.status === 'locked', 'Close entries', '\u23f8 Entries closed'],
            drawgiveaway: [current && current.status === 'completed', 'Draw winner', '\u2713 Draw complete'],
            cancelgiveaway: [current && current.status === 'cancelled', 'Cancel and refund', '\u25a0 Cancelled']
        };
        var hostNumber = current && current.config.kind === 'guessnumber';
        if (hostNumber) {
            labels.startgiveaway = [current.open, current.config.announce ? 'Resume & announce' : 'Resume', 'Game open'];
            labels.closegiveaway = [current.status === 'locked', 'Pause', 'Paused'];
            labels.cancelgiveaway = [current.status === 'cancelled', 'Cancel game', 'Cancelled'];
        }
        document.querySelectorAll('[data-action]').forEach(function(button) {
            var label = labels[button.dataset.action];
            if (button.dataset.action === 'drawgiveaway') button.hidden = !!current && (hostNumber || current.config.kind === 'number');
            if (button.dataset.action === 'startgiveaway') button.hidden = !!hostNumber && current.status !== 'locked';
            button.classList.toggle('giveaway-current', !!(label && label[0]));
            if (label) button.textContent = label[label[0] ? 2 : 1];
        });
    }
    // server3 authorizes upstream commands. server2 alone keeps the P2P command path.
    var upstream = params.has('server3'), relayMode = upstream || params.has('server'), socket, retry, refreshRetry, stopped = false;
    function id() { return Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'); }
    function call(action, value) {
        return new Promise(function (resolve, reject) {
            var key = id(), timer = setTimeout(function () { pending.delete(key); reject(new Error('Host did not answer. ' + (relayMode && !upstream && !native ? 'Enable remote API control of extension in the SSN popup. ' : '') + 'Refresh to check whether the action committed.')); }, 10000);
            function done(reply) { clearTimeout(timer); pending.delete(key); if (!reply || !reply.ok)
                reject(new Error(reply && (reply.error && reply.error.message || reply.error) || 'Host unavailable.'));
            else
                resolve(reply); }
            if (native) {
                chrome.runtime.sendMessage({ cmd: action, value: value }, done);
                return;
            }
            if (relayMode) {
                if (!socket || socket.readyState !== WebSocket.OPEN) {
                    done({ ok: false, error: 'Waiting for the relay connection. Check the server address and connection settings.' });
                    return;
                }
                pending.set(key, done);
                socket.send(JSON.stringify({ protocol: 2, action: action, value: value, get: key, replyFormat: 'commandResult', operatorRelay: upstream }));
                return;
            }
            if (!peer) {
                clearTimeout(timer);
                reject(new Error('Waiting for your SSN host. Open the controller from the popup.'));
                return;
            }
            pending.set(key, done);
            bridge.contentWindow.postMessage({ sendData: { overlayNinja: { protocol: 2, action: action, value: value, get: key } }, type: 'rpcs', UUID: peer }, '*');
        });
    }
    function describe(s) {
        if (s.giveawayId !== (field.value.trim() || 'default')) return;
        state = s;
        updateButtons();
        statusError = false;
        if (s.config.kind === 'number' || s.config.kind === 'guessnumber') {
            var range = s.number ? s.number.low + ' to ' + s.number.high : '1 to 100';
            var roundStatus = s.config.kind === 'guessnumber' && s.status === 'locked' ? 'paused' : s.status;
            status.textContent = s.giveawayId + ' - ' + roundStatus + ' - ' + s.count + (s.count === 1 ? ' player.' : ' players.');
            if (s.winners.length) status.textContent += ' ' + s.winners[0].name + ' won!';
            var rules = 'SSN picks the number. The first correct guess wins. Viewers type !guess ' + s.giveawayId + ' NUMBER in chat. Guess from ' + range + ' once every 5 seconds.';
            if (s.config.kind === 'guessnumber') {
                rules = s.status === 'draft' ? 'Set your secret number in Giveaway Options.' : 'Guess My Number. Type just a number from 1 to 100 in chat. First correct guess wins.';
                if (s.winners.length) status.textContent += ' The number was ' + s.number.guesses[0].guess + '.';
            }
            document.getElementById('rules').textContent = rules + (s.config.prizePoints ? ' Prize of ' + s.config.prizePoints + (s.config.prizePoints === 1 ? ' point.' : ' points.') : '');
            showOutcomes(s);
            return;
        }
        status.textContent = s.giveawayId + ': ' + s.status + ' — ' + s.count + ' viewers, ' + s.ticketCount + ' tickets.' + (s.outcome ? ' ' + s.outcome + ' wins.' : '');
        if (s.open && s.endsAt) status.textContent += ' Draw in ' + Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000)) + 's.';
        document.getElementById('rules').textContent = s.config.kind === 'trivia' ? s.config.triviaQuestion + ' Answer with !answer ' + s.giveawayId + ' YOUR ANSWER. Correct answers earn one entry per viewer.' :
            s.config.kind === 'coin' ? '!ticket ' + s.giveawayId + ' COUNT heads (or tails) — 1 point per stake. Winners split the pot.' :
            s.config.ticketCost ? '!ticket ' + s.giveawayId + ' COUNT — ' + s.config.ticketCost + ' points per ticket; maximum ' + s.config.maxTickets + ' per viewer; ' + s.config.prizePoints + ' point prize per winner.' :
                s.keyword + ' — one free entry per viewer; ' + s.config.prizePoints + ' point prize per winner.';
        if (s.game) {
            status.textContent = s.giveawayId + ': ' + s.status + ' - ' + (s.config.kind === 'slots' ? (s.game.staked || 0) + ' points played, ' + (s.game.paid || 0) + ' paid out.' : s.config.kind === 'duel' ? (s.game.pending || []).length + ' waiting for an opponent.' :
                s.count + ' players, ' + s.game.pot + ' points in.' + (s.game.result ? ' Result: ' + s.game.result.label + (s.game.result.refunded ? ' (nobody had it; bets returned).' : '.') : ''));
            if (s.open && s.endsAt) status.textContent += ' Bets close in ' + Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000)) + 's.';
            document.getElementById('rules').textContent = gameRules(s);
        }
        showOutcomes(s);
    }
    function gameRules(s) {
        var c = s.config, k = c.kind, limit = ' Biggest bet: ' + c.maxTickets + ' points.';
        var jackpotBet = '!bet POINTS';
        if (k === 'jackpot' && c.ticketCost > 1) {
            jackpotBet = '!bet TICKETS';
            limit = ' Tickets cost ' + c.ticketCost + ' points each, up to ' + c.maxTickets + ' per viewer.';
        }
        return k === 'predict' ? (c.title ? c.title + ' ' : '') + c.options.map(function (o, i) { return (i + 1) + ') ' + o; }).join('  ') + '. Viewers type !bet POINTS ANSWER; the winners share the losing bets.' + limit :
            k === 'derby' ? 'Viewers type !bet POINTS RACER (1 to ' + c.lanes + '). The winner is drawn at random and its backers share the pot.' + limit :
            k === 'jackpot' ? 'Viewers type ' + jackpotBet + '. One player wins the whole pot' + (c.prizePoints ? ' plus ' + c.prizePoints + ' bonus points' : '') + '; a bigger bet is a bigger chance.' + limit :
            k === 'crash' ? 'Viewers type !bet POINTS MULTIPLIER (1.01 to 100). ' + c.rtp + '% of bets come back as winnings over time.' + limit :
            k === 'slots' ? 'Viewers type !spin POINTS. Three matching symbols pay 2x to 50x; ' + c.rtp + '% of bets come back as winnings over time.' + limit :
            'Viewers type !duel @NAME POINTS and the other viewer types !accept. An even flip decides who takes both stakes.' + limit;
    }
    // A prediction is settled by choosing the answer that came true. Paying out cannot be undone, so each button asks once more.
    var outcomes = document.createElement('div');
    outcomes.className = 'giveaway-actions';
    document.querySelector('.giveaway-actions').insertAdjacentElement('afterend', outcomes);
    field.addEventListener('input', function () { showOutcomes(null); });
    function showOutcomes(s) {
        var live = s && s.config.kind === 'predict' && (s.open || s.status === 'locked') && s.count ? s : null;
        var key = live ? live.giveawayId + '|' + live.roundId + '|' + live.config.options.join('|') : '';
        if (outcomes.dataset.key === key) return;
        outcomes.dataset.key = key;
        outcomes.textContent = '';
        (live ? live.config.options : []).forEach(function (option, index) {
            var b = document.createElement('button'), label = 'Pay out ' + (index + 1) + ': ' + option, sure = false;
            b.textContent = label;
            b.onclick = function () {
                if (!sure) { sure = true; b.textContent = 'Confirm ' + (index + 1) + ': ' + option + '?'; setTimeout(function () { sure = false; b.textContent = label; }, 5000); return; }
                run(async function () { describe((await call('drawgiveaway', { giveawayId: live.giveawayId, roundId: live.roundId, outcome: String(index + 1), operationId: id() })).giveaway); await loadHistory(); });
            };
            outcomes.appendChild(b);
        });
    }
    async function refresh() {
        describe((await call('getgiveawaystate', { giveawayId: field.value })).giveaway);
        var rounds = (await call('listgiveaways', {})).giveaways, area = document.getElementById('rounds');
        area.textContent = '';
        rounds.forEach(function (r) { var b = document.createElement('button'); b.textContent = r.giveawayId + ' · ' + r.status; b.onclick = function () { field.value = r.giveawayId; run(refresh); }; area.appendChild(b); });
    }
    async function loadHistory() {
        history = (await call('getgiveawayhistory', {})).history;
        var target = document.getElementById('history');
        target.textContent = '';
        var table = document.createElement('table'), head = document.createElement('tr');
        ['Giveaway', 'Winner', 'Platform', 'Points', 'Drawn'].forEach(function (s) { var th = document.createElement('th'); th.textContent = s; head.appendChild(th); });
        table.appendChild(head);
        history.slice().reverse().forEach(function (round) { round.winners.forEach(function (w) { var row = document.createElement('tr'); [round.giveawayId, w.name, w.platform, w.points || 0, new Date(w.drawnAt).toLocaleString()].forEach(function (s) { var td = document.createElement('td'); td.textContent = s; row.appendChild(td); }); table.appendChild(row); }); });
        target.appendChild(table);
    }
    async function loadEntries() {
        var requestedId = field.value, requestedPage = entryPage, version = actionVersion;
        var reply = await call('getgiveawayentries', { giveawayId: requestedId, page: requestedPage }), area = document.getElementById('entries');
        if (requestedId !== field.value || requestedPage !== entryPage || version !== actionVersion) return;
        entriesLoaded = true;
        area.textContent = 'Page ' + entryPage + ' · ' + reply.total + ' participants';
        var list = document.createElement('ul');
        reply.entries.forEach(function (e) { var item = document.createElement('li'); item.textContent = e.name + ' (' + e.platform + ') — ' + e.tickets + ' tickets, ' + e.reserved + ' points reserved. '; var remove = document.createElement('button'); remove.textContent = 'Remove and refund'; remove.onclick = function () { run(async function () { await call('removegiveawayentry', { giveawayId: field.value, roundId: reply.roundId, entryId: e.id, operationId: id() }); await loadEntries(); await refresh(); }); }; item.appendChild(remove); list.appendChild(item); });
        area.appendChild(list);
    }
    function download(name, text) { var url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); }
    async function run(work) { busy = true; actionVersion++; document.querySelectorAll('button').forEach(function (b) { b.disabled = true; }); try {
        await work();
    }
    catch (e) {
        statusError = true;
        status.textContent = e.message;
    }
    finally {
        busy = false;
        document.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
    } }
    document.getElementById('refresh').onclick = function () { run(refresh); };
    document.getElementById('entries-refresh').onclick = function () { entryPage = 1; run(loadEntries); };
    document.getElementById('entries-prev').onclick = function () { entryPage = Math.max(1, entryPage - 1); run(loadEntries); };
    document.getElementById('entries-next').onclick = function () { entryPage++; run(loadEntries); };
    document.getElementById('history-refresh').onclick = function () { run(loadHistory); };
    document.getElementById('export').onclick = function () { run(async function () { await loadHistory(); download('ssn-giveaway-winners.json', JSON.stringify({ version: 1, exportedAt: Date.now(), history: history }, null, 2)); }); };
    document.getElementById('backup').onclick = function () {
        if (!native) {
            document.getElementById('backup-status').textContent = 'Use the popup Points section on the host to export a complete backup.';
            return;
        }
        chrome.runtime.sendMessage({ cmd: 'exportPointsData' }, function (reply) { if (reply && reply.success && reply.data) {
            download('ssn-economy-backup.json', reply.data);
            document.getElementById('backup-status').textContent = 'Backup saved.';
        }
        else
            document.getElementById('backup-status').textContent = reply && reply.error || 'Backup unavailable.'; });
    };
    document.querySelectorAll('[data-action]').forEach(function (b) { b.onclick = function () { run(async function () { var value = { giveawayId: field.value, operationId: id() }; if (state && state.giveawayId === field.value)
        value.roundId = state.roundId; if (b.dataset.action === 'startgiveaway' && state)
        value.config = state.config; describe((await call(b.dataset.action, value)).giveaway); if (entriesLoaded) await loadEntries(); await loadHistory(); }); }; });
    field.oninput = function () { actionVersion++; state = null; updateButtons(); entriesLoaded = false; entryPage = 1; document.getElementById('entries').textContent = ''; status.textContent = 'Refresh to inspect this giveaway.'; };
    async function refreshStatus() {
        if (busy || refreshing || document.hidden || (!native && (relayMode ? !socket || socket.readyState !== WebSocket.OPEN : !peer))) return;
        if (!statusError && state && state.open && state.endsAt) describe(state);
        var requestedId = field.value.trim() || 'default', version = actionVersion;
        refreshing = true;
        try {
            var rounds = (await call('listgiveaways', {})).giveaways;
            if (busy || version !== actionVersion || requestedId !== (field.value.trim() || 'default')) return;
            var current = rounds.find(function(round) { return round.giveawayId === requestedId; });
            if (current && (!state || state.roundId !== current.roundId || state.revision !== current.revision)) {
                describe(current);
                if (entriesLoaded) await loadEntries();
            }
        } catch (_) { /* Keep action errors visible; connection handlers report disconnects. */ }
        finally { refreshing = false; }
    }
    var refreshTimer = setInterval(refreshStatus, 1000);
    document.addEventListener('visibilitychange', refreshStatus);
    window.addEventListener('beforeunload', function() { clearInterval(refreshTimer); });
    document.getElementById('recover').onchange = function (event) {
        var input = event.target, file = input.files[0];
        if (!file) return;
        var notice = document.getElementById('recovery-status'), review = document.getElementById('review-rewards');
        review.hidden = true;
        if (!native) {
            notice.textContent = status.textContent = 'Complete recovery must run on the host.';
            return;
        }
        run(async function () {
            input.disabled = true;
            notice.textContent = '';
            try {
                var data = await file.text();
                var reply = await new Promise(function (resolve) { chrome.runtime.sendMessage({ cmd: 'recoverEconomyBackup', data: data }, resolve); });
                if (!reply || !reply.success) throw new Error(reply && reply.error || 'Recovery failed.');
                notice.textContent = window.SSNPageI18n.t('vt-recovered-accounts', 'Recovered accounts ({count})', {count:reply.users});
                if (reply.sessions && reply.sessions.length) {
                    notice.textContent += ' Review closed rounds before reopening. Set the popup stream ID to the original backup session: ' + reply.sessions.join(', ');
                }
                status.textContent = notice.textContent;
                if (reply.rewards && /^(chrome|moz)-extension:$/.test(location.protocol)) {
                    review.href = 'commands.html?ln=' + encodeURIComponent(window.SSNPageI18n.getLanguage());
                    review.hidden = false;
                }
            } catch (error) {
                notice.textContent = status.textContent = error.message;
                input.value = '';
            } finally {
                input.disabled = false;
            }
        });
    };
    if (native) {
        run(refresh);
        return;
    }
    if (!params.get('session')) {
        status.textContent = 'Open this controller from the SSN popup to connect to your host.';
        return;
    }
    if (relayMode) {
        // The relay can accept connections before the host has rejoined after
        // a restart. Retry only reads; never replay an unconfirmed control.
        function refreshRelay() {
            run(async function () {
                try { await refresh(); }
                catch (error) {
                    if (!stopped && socket.readyState === WebSocket.OPEN) refreshRetry = setTimeout(refreshRelay, 2000);
                    throw error;
                }
            });
        }
        function connect() {
            if (stopped) return;
            try { socket = new WebSocket(SocialStreamLocalServer.getRelayUrl(params, upstream ? (params.has('server2') ? 'server2' : 'server3') : 'server', upstream ? 'wss://io.socialstream.ninja/extension' : 'wss://io.socialstream.ninja/api')); }
            catch (error) { status.textContent = 'Invalid relay address.'; return; }
            socket.onopen = function () {
                socket.send(JSON.stringify({ join: params.get('session').split(',')[0], out: upstream ? 3 : 1, in: upstream ? 16 : 2 }));
                clearTimeout(refreshRetry);
                refreshRelay();
            };
            socket.onmessage = function (event) {
                try {
                    var packet = JSON.parse(event.data);
                    var callback = packet.callback || (packet.type === 'commandResult' && packet.result
                        ? { get: packet.result.request, result: packet.result } : null);
                    if (callback && pending.has(callback.get)) {
                        var reply = callback.result;
                        // Other display pages can acknowledge the same API token.
                        // Only a structured host result can resolve a giveaway request.
                        if (!reply || typeof reply !== 'object' || typeof reply.ok !== 'boolean') return;
                        pending.get(callback.get)(reply && reply.payload || reply);
                    }
                } catch (error) { console.warn('[Giveaway] Invalid host reply', error); }
            };
            socket.onerror = function () { socket.close(); };
            socket.onclose = function () {
                clearTimeout(refreshRetry);
                pending.forEach(function (done) { done({ ok: false, error: 'Relay connection lost. Refresh after reconnecting to check whether the action committed.' }); });
                if (!stopped) {
                    status.textContent = 'Relay disconnected. Reconnecting...';
                    retry = setTimeout(connect, 2000);
                }
            };
        }
        window.addEventListener('beforeunload', function () {
            stopped = true;
            clearTimeout(retry);
            clearTimeout(refreshRetry);
            if (socket) socket.close();
        });
        connect();
        return;
    }
    bridge = document.createElement('iframe');
    bridge.hidden = true;
    bridge.src = 'https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=' + encodeURIComponent(params.get('password') || 'false') + '&solo&view=' + encodeURIComponent(params.get('session')) + '&novideo&noaudio&label=giveaway&cleanoutput&room=' + encodeURIComponent(params.get('session'));
    window.addEventListener('message', function (event) {
        if (event.source !== bridge.contentWindow)
            return;
        var data = event.data || {};
        if ((data.action === 'push-connection-info' || data.action === 'view-connection-info') && data.value && data.value.label === 'SocialStream') {
            peer = data.UUID;
            run(refresh);
        }
        var reply = data.dataReceived && data.dataReceived.overlayNinja;
        if (reply && reply.callback && pending.has(reply.callback.get)) {
            var result = reply.callback.result;
            if (result && typeof result.ok === 'boolean')
                pending.get(reply.callback.get)(result.payload || result);
        }
        else if (reply && reply.get && pending.has(reply.get))
            pending.get(reply.get)(reply.payload || reply);
    });
    document.body.appendChild(bridge);
})();
