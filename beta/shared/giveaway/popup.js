(function() {
    'use strict';
    document.addEventListener('DOMContentLoaded', function() {
        var status = document.getElementById('giveaway-control-status');
        var idField = document.getElementById('giveaway-id');
        var kindField = document.getElementById('giveaway-kind');
        var secretField = document.getElementById('giveaway-secret');
        var guessAnnounce = document.getElementById('giveaway-guess-announce');
        var guessOptions = document.getElementById('giveaway-guess-options');
        var guessRules = document.getElementById('giveaway-guess-rules');
        var conflict = document.getElementById('giveaway-round-conflict');
        var members = document.querySelector('[data-setting="giveawayMembersOnly"]');
        var tickets = document.getElementById('giveaway-cost').closest('details');
        // Keep this popup preference independent of the other giveaways and the round being viewed.
        try { guessAnnounce.checked = localStorage.getItem('giveawayGuessAnnounce') !== 'false'; } catch (_) {}
        var lastNumberMode = '';
        var state = null, busy = false, refreshing = false, actionVersion = 0, statusError = false;
        var GAME_KINDS = ['predict', 'derby', 'jackpot', 'crash', 'slots', 'duel'];
        var sample = document.getElementById('giveaway-game-help');
        var theme = document.getElementById('giveaway-theme');
        var styleSample = document.getElementById('giveaway-style-sample');
        function updateStyleSample() {
            if (styleSample.dataset.theme === theme.value) return;
            styleSample.dataset.theme = theme.value;
            styleSample.hidden = !theme.value || !theme.selectedOptions[0].closest('[data-illustrated]');
            if (!styleSample.hidden) styleSample.firstElementChild.src = 'shared/giveaway/styles/' + theme.value + '.webp';
        }
        theme.addEventListener('change', updateStyleSample);
        var keyword = document.getElementById('giveaway-keyword');
        var price = document.getElementById('giveaway-cost');
        var prizes = document.getElementById('giveaway-winners');
        var bonus = document.getElementById('giveaway-prize');
        var maxBet = document.getElementById('giveaway-maxbet');
        var lanes = document.getElementById('giveaway-lanes');
        var openGames = [];
        function gameKind() { return GAME_KINDS.indexOf(kindField.value) !== -1 ? kindField.value : ''; }
        function gamePage(kind) {
            return (window.SSNGamesCatalog || []).find(function(g) { return g.id === (kind === 'predict' ? 'predictions' : kind); });
        }
        // Each points game keeps a round of its own, named after the game unless the host typed an ID.
        function giveawayId() { return idField.value.trim() || gameKind() || 'default'; }
        function gameCommand(kind) { return kind === 'slots' ? '!spin' : kind === 'duel' ? '!duel' : '!bet'; }
        // Show an example of the selected setup. Never read the host's answer or secret number.
        function updateExample() {
            var kind = kindField.value, id = giveawayId(), entry = '', rule = '', reply = '', hint = '';
            if (kind === 'trivia') {
                entry = '!answer ' + id + ' Paris';
                rule = 'Ask a question like "What is the capital of France?" Correct answers enter a draw.';
                if (price.valueAsNumber > 0) hint = 'Set Points per ticket to 0';
            } else if (kind === 'number') {
                entry = '!guess ' + id + ' 50';
                rule = 'SSN picks the number. Each miss narrows the range. First correct guess wins.';
            } else if (kind === 'guessnumber') {
                entry = '42';
                rule = 'You pick the number. First correct guess wins.';
            } else if (kind === 'coin') {
                entry = '!ticket ' + id + ' 1 heads';
                rule = 'Bet points on heads or tails. The winning side splits the pot.';
                if (price.valueAsNumber !== 1) hint = 'Set Points per ticket to 1';
                else if (prizes.valueAsNumber !== 1) hint = 'Set Number of prizes to 1';
                else if (bonus.valueAsNumber !== 0) hint = 'Set Point prize per winner to 0';
            } else if (gameKind()) {
                var command = gameCommand(kind);
                var needsId = id !== kind || openGames.some(function(round) {
                    return round.giveawayId !== id && gameCommand(round.config.kind) === command;
                });
                var amount = Math.min(kind === 'slots' ? 10 : 50, maxBet.validity.valid && maxBet.valueAsNumber || 100);
                entry = command + ' ' + (needsId ? id + ' ' : '');
                if (kind === 'duel') {
                    entry += '@Avery ' + amount;
                    reply = '!accept' + (needsId ? ' ' + id : '');
                    rule = 'One viewer challenges another. A coin flip decides who wins both stakes.';
                } else {
                    entry += amount;
                    if (kind === 'predict') {
                        entry += ' 1';
                        rule = 'Viewers bet on an answer. You pick the correct one. Its backers split the pot.';
                    } else if (kind === 'derby') {
                        entry += lanes.valueAsNumber === 2 ? ' 2' : ' 3';
                        rule = 'Viewers bet on a racer. Backers of the winning racer split the pot.';
                    } else if (kind === 'jackpot') {
                        rule = 'One viewer wins the whole pot. Bigger bets improve the odds.';
                    } else if (kind === 'crash') {
                        entry += ' 2.5';
                        rule = 'Viewers pick a multiplier. Reach it before the crash to win.';
                    } else {
                        rule = 'Each spin costs points. Three matching symbols win.';
                    }
                }
                var page = gamePage(kind);
                setExampleText('giveaway-game-display', 'For OBS, choose ' + (page ? page.title : kind) + ' under Interactive Games.');
            } else if (price.valueAsNumber > 0) {
                entry = '!ticket ' + id + ' 1';
                rule = 'Each ticket costs ' + price.value + (price.valueAsNumber === 1 ? ' point' : ' points') + ' and adds a chance to win.';
            } else {
                entry = keyword.value.trim() || '!enter';
                rule = 'Type the keyword to enter the draw. One entry per viewer.';
            }
            setExampleText('giveaway-guess-example', entry);
            setExampleText('giveaway-sample-rule', rule);
            setExampleText('giveaway-ticket-settings', kind === 'number' || kind === 'guessnumber' ? 'Point prize' :
                'Tickets and point prizes' + (hint ? ' (' + hint + ')' : ''));
            setExampleText('giveaway-style-preview', gameKind() ? '\u25b6 Preview giveaway style' : '\u25b6 Preview display');
            var second = document.getElementById('giveaway-reply');
            second.hidden = !reply;
            if (reply && second.lastElementChild.textContent !== reply) second.lastElementChild.textContent = reply;
        }
        function setExampleText(id, text) {
            var el = document.getElementById(id);
            if (el.textContent !== text) el.textContent = text;
        }
        function validateGiveawayId(report) {
            var valid = /^[a-zA-Z0-9_-]{1,64}$/.test(giveawayId());
            idField.setCustomValidity(valid ? '' : getTranslation('giveaway-id-invalid', 'Use up to 64 characters: A-Z, a-z, 0-9, - or _. No spaces.'));
            idField.setAttribute('aria-invalid', String(!valid));
            if (!valid && report) {
                idField.scrollIntoView({block:'center'});
                idField.focus();
                idField.reportValidity();
            }
            return valid;
        }
        function updateButtons() {
            var current = state && state.giveawayId === giveawayId() ? state : null;
            var game = current ? (GAME_KINDS.indexOf(current.config.kind) !== -1 ? current.config.kind : '') : gameKind();
            // A round that can still be drawn takes precedence over the setup for the next one.
            var live = current && (current.open || current.status === 'locked');
            var roundType = live ? current.config.kind : kindField.value;
            var hostNumber = roundType === 'guessnumber';
            var selected = kindField.value === 'guessnumber';
            var mismatch = live && selected !== hostNumber;
            conflict.hidden = !mismatch;
            sample.hidden = !!mismatch;
            if (mismatch) {
                var label = Array.prototype.find.call(kindField.options, function(option) { return option.value === roundType; });
                conflict.textContent = 'This ID is in use. Select ' + (label ? label.textContent : roundType) + ' or change the Giveaway ID.';
            }
            // Resume uses the original rules. Do not offer edits that only affect the next game.
            guessOptions.hidden = !selected || mismatch;
            secretField.parentElement.style.display = selected && live ? 'none' : '';
            members.closest('div').hidden = tickets.hidden = !!(selected && live);
            guessAnnounce.closest('div').hidden = !selected || live;
            guessRules.hidden = !(selected && live && hostNumber);
            if (!guessRules.hidden) {
                secretField.value = '';
                var rules = current.config;
                guessRules.textContent = (rules.membersOnly ? 'Members only. ' : '') +
                    (rules.prizePoints ? rules.prizePoints + (rules.prizePoints === 1 ? ' point. ' : ' points. ') : '') +
                    (rules.announce ? 'Chat announcements on.' : 'Chat announcements off.');
            }
            var labels = {
                startgiveaway: [current && current.open, '\u25b6 Open entries', '\u25cf Entries open'],
                closegiveaway: [current && current.status === 'locked', '\u23f8 Close entries', '\u23f8 Entries closed'],
                drawgiveaway: [current && current.status === 'completed', '\ud83c\udfc6 Draw winner', '\u2713 Draw complete'],
                cancelgiveaway: [current && current.status === 'cancelled', '\u25a0 Cancel and refund', '\u25a0 Cancelled']
            };
            if (hostNumber) {
                var announce = live ? current.config.announce : guessAnnounce.checked;
                labels.startgiveaway = [current && current.open, (live ? 'Resume' : 'Start') + (announce ? ' & announce' : ' giveaway'), 'Game open'];
                labels.closegiveaway = [current && current.status === 'locked', 'Pause', 'Paused'];
                labels.cancelgiveaway = [current && current.status === 'cancelled', 'Cancel game', 'Cancelled'];
            } else if (game) {
                labels.startgiveaway = [current && current.open, '\u25b6 Open game', '\u25cf Game open'];
                labels.closegiveaway = [current && current.status === 'locked', '\u23f8 Close bets', '\u23f8 Bets closed'];
                labels.drawgiveaway = [current && current.status === 'completed', game === 'derby' ? '\u25b6 Start the race' : game === 'crash' ? '\u25b6 Launch' : '\ud83c\udfc6 Draw winner', '\u2713 Paid out'];
            }
            document.querySelectorAll('[data-giveaway-action]').forEach(function(button) {
                var label = labels[button.dataset.giveawayAction];
                if (button.dataset.giveawayAction === 'startgiveaway') button.hidden = !!mismatch;
                button.disabled = busy || !!(hostNumber && current && current.open && button.dataset.giveawayAction === 'startgiveaway');
                if (['closegiveaway', 'cancelgiveaway', 'resetgiveaway'].indexOf(button.dataset.giveawayAction) !== -1)
                    button.hidden = hostNumber && !live;
                button.classList.toggle('giveaway-current', !!(label && label[0]));
                if (label) button.textContent = label[label[0] ? 2 : 1];
                if (button.dataset.giveawayAction === 'drawgiveaway') button.style.display = hostNumber || roundType === 'number' || ['predict', 'slots', 'duel'].indexOf(game) !== -1 ? 'none' : '';
            });
            status.setAttribute('aria-busy', String(busy));
            updateOutcomes(current);
        }
        function updateFields() {
            updateStyleSample();
            var kind = kindField.value;
            var game = GAME_KINDS.indexOf(kind) !== -1, repeat = document.querySelector('[data-setting="giveawayRepeatWinners"]').closest('div');
            var hostNumber = kind === 'guessnumber', numberGame = hostNumber || kind === 'number';
            // Saved settings can restore the round type without a change event.
            var numberMode = numberGame ? kind : '';
            if (numberMode !== lastNumberMode) {
                lastNumberMode = numberMode;
                if (!hostNumber) secretField.value = '';
                document.querySelector('[data-setting="giveawayAnnounce"]').closest('div').hidden = hostNumber;
                ['giveaway-cost', 'giveaway-limit', 'giveaway-winners'].forEach(function(id) {
                    document.getElementById(id).parentElement.style.display = numberGame ? 'none' : '';
                });
                tickets.querySelector('p').hidden = numberGame;
                updateButtons();
            }
            updateExample();
            document.getElementById('giveaway-trivia-options').hidden = kind !== 'trivia';
            document.getElementById('giveaway-keyword').parentElement.style.display = kind === 'trivia' || numberGame || game ? 'none' : '';
            document.getElementById('giveaway-match').parentElement.style.display = kind === 'trivia' || numberGame || game ? 'none' : '';
            document.getElementById('giveaway-duration').parentElement.style.display = ['giveaway', 'trivia', 'predict', 'derby', 'jackpot', 'crash'].indexOf(kind) === -1 ? 'none' : '';
            document.querySelector('label[for="giveaway-duration"]').textContent = game ? 'Betting time (seconds, 0 = you close it)' : 'Auto-draw after (seconds)';
            document.getElementById('giveaway-game-options').hidden = !game;
            document.querySelectorAll('#giveaway-game-options [data-giveaway-for]').forEach(function(row) { row.style.display = row.getAttribute('data-giveaway-for').split(' ').indexOf(kind) === -1 ? 'none' : ''; });
            tickets.style.display = game ? 'none' : '';
            repeat.style.display = game || numberGame ? 'none' : '';
            if (repeat.nextElementSibling && repeat.nextElementSibling.tagName === 'P') repeat.nextElementSibling.style.display = game || numberGame ? 'none' : '';
            idField.placeholder = game ? kind : 'default';
        }
        kindField.addEventListener('change', updateFields);
        [idField, keyword, price, prizes, bonus, maxBet, lanes].forEach(function(field) { field.addEventListener('input', updateExample); });
        guessAnnounce.addEventListener('change', function() {
            try { localStorage.setItem('giveawayGuessAnnounce', String(guessAnnounce.checked)); } catch (_) {}
            updateButtons();
        });
        function gameStatus(s) {
            var g = s.game, kind = s.config.kind, text = s.open ? 'Open' : s.status === 'locked' ? 'Bets closed' : s.status === 'completed' ? 'Finished' : s.status === 'cancelled' ? 'Cancelled; every bet was returned' : 'Not started';
            if (kind === 'slots') return text + ' - ' + (g.staked || 0) + ' points played, ' + (g.paid || 0) + ' paid out.';
            if (kind === 'duel') return text + ' - ' + (g.pending || []).length + ' waiting for an opponent.';
            return text + ' - ' + s.count + (s.count === 1 ? ' player, ' : ' players, ') + g.pot + ' points in.' + (g.result ? ' Result: ' + g.result.label + (g.result.refunded ? ' (nobody had it; bets returned).' : '.') : '');
        }
        // A prediction is settled by the host choosing the answer that came true. Paying out cannot be undone, so each
        // button asks once more before it sends.
        var outcomes = document.createElement('div'), armed = null, armTimer = null;
        outcomes.className = 'giveaway-actions';
        outcomes.id = 'giveaway-outcomes';
        outcomes.style.display = 'none';
        document.querySelector('[data-giveaway-action="getgiveawaystate"]').parentElement.insertAdjacentElement('afterend', outcomes);
        updateFields();
        updateButtons();
        function updateOutcomes(current) {
            var live = current && current.config.kind === 'predict' && (current.open || current.status === 'locked') && current.count ? current : null;
            var key = live ? live.roundId + '|' + live.config.options.join('|') : '';
            outcomes.style.display = live ? '' : 'none';
            if (outcomes.dataset.key !== key) {
                outcomes.dataset.key = key;
                outcomes.textContent = '';
                armed = null;
                (live ? live.config.options : []).forEach(function(option, index) {
                    var button = document.createElement('button'), label = 'Pay out ' + (index + 1) + ': ' + option;
                    button.type = 'button';
                    button.textContent = label;
                    button.addEventListener('click', function() {
                        if (busy) return;
                        if (armed !== button) {
                            if (armed) armed.textContent = armed.dataset.label;
                            armed = button;
                            button.dataset.label = label;
                            button.textContent = 'Confirm ' + (index + 1) + ': ' + option + '?';
                            clearTimeout(armTimer);
                            armTimer = setTimeout(function() { if (armed === button) { armed = null; button.textContent = label; } }, 5000);
                            return;
                        }
                        armed = null;
                        actionVersion++;
                        busy = true;
                        updateButtons();
                        chrome.runtime.sendMessage({cmd:'drawgiveaway', value:{giveawayId:live.giveawayId, roundId:live.roundId, outcome:String(index + 1), operationId:Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')}}, function(response) {
                            busy = false;
                            updateButtons();
                            show(response);
                        });
                    });
                    outcomes.appendChild(button);
                });
            }
            Array.prototype.forEach.call(outcomes.children, function(button) { button.disabled = busy; });
        }
        function show(response) {
            if (!response || !response.ok) { statusError = true; status.classList.add('giveaway-error'); status.textContent = response && response.error || 'Giveaway host is unavailable. Refresh before retrying.'; return; }
            if (response.giveaway.giveawayId !== giveawayId()) return;
            state = response.giveaway;
            updateButtons();
            statusError = false;
            status.classList.remove('giveaway-error');
            if (state.number) {
                var players = state.count + (state.count === 1 ? ' player.' : ' players.');
                if (state.winners.length && state.config.kind === 'guessnumber') status.textContent = state.winners[0].name + ' won! The number was ' + state.number.guesses[0].guess + '.';
                else if (state.config.kind === 'guessnumber' && state.status === 'locked') status.textContent = 'Game paused. ' + players;
                else if (state.config.kind === 'guessnumber' && state.status === 'cancelled') status.textContent = 'Game cancelled.';
                else if (state.winners.length) status.textContent = state.winners[0].name + ' won! ' + players;
                else if (state.open) status.textContent = 'Entries open. ' + players + ' Guess from ' + state.number.low + ' to ' + state.number.high + '.';
                else status.textContent = (state.status === 'cancelled' ? 'Round cancelled. ' : 'Entries closed. ') + players;
                return;
            }
            status.textContent = (state.open ? 'Entries open' : 'Entries closed') + ' - ' + state.count + ' eligible entries.' +
                (state.ticketCount ? ' ' + state.ticketCount + ' tickets.' : '') + (state.winners.length ? ' Latest winner: ' + state.winners[0].name : '') +
                (state.status === 'cancelled' ? ' Cancelled; reserved points refunded.' : '');
            if (state.game) status.textContent = gameStatus(state);
            if (state.open && state.endsAt) status.textContent += ' Draw in ' + Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000)) + 's.';
        }
        function refreshStatus() {
            updateFields();
            if (busy || refreshing || document.hidden || !status.getClientRects().length) return;
            if (!statusError && state && state.open && state.endsAt) show({ok:true,giveaway:state});
            var requestedId = giveawayId(), version = actionVersion;
            refreshing = true;
            chrome.runtime.sendMessage({cmd:'listgiveaways'}, function(response) {
                refreshing = false;
                if (busy || version !== actionVersion || requestedId !== giveawayId() || !response || !response.ok) return;
                openGames = response.giveaways.filter(function(round) { return round.open && GAME_KINDS.indexOf(round.config.kind) !== -1; });
                if (gameKind()) updateExample();
                var current = response.giveaways.find(function(round) { return round.giveawayId === requestedId; });
                if (current && (!state || state.roundId !== current.roundId || state.revision !== current.revision)) show({ok:true,giveaway:current});
            });
        }
        var refreshTimer = setInterval(refreshStatus, 1000);
        document.addEventListener('visibilitychange', refreshStatus);
        window.addEventListener('beforeunload', function() { clearInterval(refreshTimer); });
        document.querySelectorAll('[data-giveaway-action]').forEach(function(button) {
            button.addEventListener('click', function() {
                var action = button.dataset.giveawayAction;
                if (busy) return;
                if (!validateGiveawayId(true)) return;
                actionVersion++;
                var value = {giveawayId:giveawayId(), operationId:Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')};
                if (state && state.giveawayId === value.giveawayId) value.roundId = state.roundId;
                if (action === 'startgiveaway') value.config = {
                    keyword: document.getElementById('giveaway-keyword').value,
                    match: document.getElementById('giveaway-match').value,
                    membersOnly: members.checked,
                    removeWinner: !document.querySelector('[data-setting="giveawayRepeatWinners"]').checked,
                    ticketCost:Number(document.getElementById('giveaway-cost').value), maxTickets:Number(document.getElementById('giveaway-limit').value),
                    prizePoints:Number(document.getElementById('giveaway-prize').value), winnerCount:Number(document.getElementById('giveaway-winners').value),
                    kind:kindField.value,
                    durationSeconds:['giveaway','trivia'].indexOf(kindField.value) !== -1 ? Number(document.getElementById('giveaway-duration').value) : 0,
                    triviaQuestion:document.getElementById('giveaway-question').value,
                    triviaAnswer:document.getElementById('giveaway-answer').value
                };
                if (action === 'startgiveaway' && value.config.kind === 'guessnumber') {
                    if (value.roundId && state.config.kind === 'guessnumber' && (state.open || state.status === 'locked')) {
                        value.config = state.config;
                    } else {
                        if (!secretField.value || !secretField.validity.valid) {
                            secretField.focus();
                            show({ok:false, error:'Enter a whole number from 1 to 100.'});
                            return;
                        }
                        value.config = {kind:'guessnumber', numberSecret:secretField.valueAsNumber, announce:guessAnnounce.checked,
                            membersOnly:value.config.membersOnly, prizePoints:value.config.prizePoints};
                        if (value.roundId && (state.status === 'completed' || state.status === 'cancelled')) value.newRound = true;
                    }
                }
                // Number Hunt is always free with one winner. Keep saved ticket settings for other rounds.
                if (action === 'startgiveaway' && value.config.kind === 'number') {
                    value.config.ticketCost = 0;
                    value.config.winnerCount = 1;
                    // Reopening a round must keep its locked rules, including fields hidden in this mode.
                    if (value.roundId && state.number && state.count) {
                        ['keyword', 'match', 'maxTickets', 'removeWinner'].forEach(function(key) { value.config[key] = state.config[key]; });
                    } else {
                        if (!value.config.keyword.trim()) delete value.config.keyword;
                        if (!value.config.maxTickets || !document.getElementById('giveaway-limit').validity.valid) delete value.config.maxTickets;
                    }
                }
                if (action === 'startgiveaway' && gameKind()) Object.assign(value.config, {
                    ticketCost:1, winnerCount:1, maxTickets:Number(document.getElementById('giveaway-maxbet').value),
                    prizePoints:gameKind() === 'jackpot' ? Number(document.getElementById('giveaway-bonus').value) : 0,
                    durationSeconds:['slots', 'duel'].indexOf(gameKind()) === -1 ? Number(document.getElementById('giveaway-duration').value) : 0,
                    title:document.getElementById('giveaway-prediction').value, options:document.getElementById('giveaway-options').value,
                    lanes:Number(document.getElementById('giveaway-lanes').value), rtp:Number(document.getElementById('giveaway-rtp').value), loop:document.querySelector('[data-setting="giveawayLoop"]').checked
                });
                busy = true;
                updateButtons();
                // Archive the finished round before starting another game.
                if (action === 'startgiveaway' && gameKind() && state && state.giveawayId === value.giveawayId && (state.status === 'completed' || state.status === 'cancelled')) {
                    chrome.runtime.sendMessage({cmd:'resetgiveaway', value:{giveawayId:value.giveawayId, roundId:value.roundId, operationId:value.operationId + '-new'}}, function(reset) {
                        if (!reset || !reset.ok) { busy = false; updateButtons(); show(reset); return; }
                        value.roundId = reset.giveaway.roundId;
                        chrome.runtime.sendMessage({cmd:action, value:value}, function(response) { busy = false; updateButtons(); show(response); });
                    });
                    return;
                }
                chrome.runtime.sendMessage({cmd:action, value:value}, function(response) {
                    busy = false;
                    updateButtons();
                    show(response);
                });
            });
        });
        function previewDisplay(styleOnly) {
            var game = gameKind();
            if (game && !styleOnly) {
                var page = gamePage(game);
                if (page && page.demo) window.open(new URL(page.path + '?demo', location.href).href, '_blank', 'noopener');
                return;
            }
            var preview = new URL('giveaway.html', location.href);
            preview.searchParams.set('session', 'test');
            preview.searchParams.set('managed', '');
            var presentation = document.getElementById('giveaway-presentation').value;
            preview.searchParams.set('preview', game && presentation !== 'gift' && presentation !== 'tickets' ? 'style' : 'round');
            if (!game) {
                preview.searchParams.set('kind', kindField.value);
                if (kindField.value === 'giveaway') {
                    if (price.valueAsNumber > 0) preview.searchParams.set('tickets', '1');
                    else if (styleOnly && keyword.value.trim()) preview.searchParams.set('keyword', keyword.value.trim());
                }
                if (idField.validity.valid) preview.searchParams.set('giveaway', giveawayId());
            }
            preview.searchParams.set('presentation', presentation);
            preview.searchParams.set('theme', theme.value);
            preview.searchParams.set('title', document.getElementById('giveaway-title').value || 'Giveaway');
            preview.searchParams.set('backdrop', document.getElementById('giveaway-backdrop').value);
            var font = document.getElementById('giveaway-font-family').value;
            var size = document.getElementById('giveaway-font-px').value;
            if (font) preview.searchParams.set('fontfamily', font);
            if (size) preview.searchParams.set('fontsize', size);
            window.open(preview.href, '_blank', 'noopener');
        }
        document.getElementById('giveaway-preview').addEventListener('click', function() { previewDisplay(false); });
        document.getElementById('giveaway-style-preview').addEventListener('click', function() { previewDisplay(true); });
        styleSample.addEventListener('click', function() { previewDisplay(true); });
        document.getElementById('giveaway-manage').addEventListener('click',function() {
            if (!validateGiveawayId(true)) return;
            var url = new URL('giveaway-control.html',location.href); url.searchParams.set('giveaway',giveawayId());
            if (typeof getSelectedTranslationLinkParam === 'function') url.search += getSelectedTranslationLinkParam();
            var raw=document.getElementById('giveaway').raw;
            if(raw){try{
                var dock = document.getElementById('dock');
                var source=new URL(dock && dock.raw || raw);
                ['session','password','localserver','localserverport','server','server2','server3'].forEach(function(key){
                    if(source.searchParams.has(key))url.searchParams.set(key,source.searchParams.get(key));
                });
                // The audience's server flag does not grant host API permission.
                url.searchParams.delete('server');
                if (typeof lastResponse !== 'undefined' && lastResponse && lastResponse.password) url.searchParams.set('password', lastResponse.password);
            }catch(_) {}}
            window.open(url.href,'_blank','noopener');
        });
        function followId() {
            actionVersion++;
            state = null;
            updateButtons();
            validateGiveawayId(false);
            statusError = false;
            status.classList.remove('giveaway-error');
            status.textContent = kindField.value === 'guessnumber' ? '' : 'Refresh to inspect this giveaway.';
            refreshStatus();
        }
        idField.addEventListener('input', followId);
        // With no ID typed, choosing another game is choosing another round.
        kindField.addEventListener('change', function() { if (!idField.value.trim()) followId(); });
    });
})();
