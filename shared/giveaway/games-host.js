/* Host adapter for the points games (predictions, derby, jackpot, crash, slots, duels): the chat commands viewers type,
 * the timers that keep a self-running game going, and what is said in chat. No wallet logic lives here. Every bet, spin
 * and duel goes through SSNGiveawayService, which holds the stake, decides the result and pays it in one transaction.
 */
(function (root) {
    'use strict';
    var GAMES = ['predict', 'derby', 'jackpot', 'crash', 'slots', 'duel'], BETS = ['predict', 'derby', 'jackpot', 'crash'];
    var ACTIONS = ['spingiveaway', 'duelgiveaway', 'acceptduel', 'declineduel', 'expireduels'];
    var api = null, loopTimers = new Map(), duelTimers = new Map(), lastSpin = new Map(), quietStart = {};
    function isGame(kind) { return GAMES.indexOf(kind) >= 0; }
    function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
    // Jackpot resolves an all-in ticket count in the transaction that holds the points.
    async function amount(word, message, round) {
        if (/^\d{1,7}$/.test(word)) return Number(word);
        if (!/^(all|max)$/i.test(word)) return 0;
        if (round.config.kind === 'jackpot') return 'all';
        var have = Math.floor(await api.balance(message));
        return Math.max(0, Math.min(have, round.config.maxTickets));
    }
    function usage(round) {
        var kind = round.config.kind, id = round.giveawayId === kind ? '' : round.giveawayId + ' ';
        return kind === 'predict' ? '!bet ' + id + 'POINTS ANSWER, for example !bet ' + id + '50 1' :
            kind === 'derby' ? '!bet ' + id + 'POINTS RACER, for example !bet ' + id + '50 3' :
            kind === 'crash' ? '!bet ' + id + 'POINTS MULTIPLIER, for example !bet ' + id + '50 2.5' :
            kind === 'jackpot' ? (round.config.ticketCost === 1 ? '!bet ' + id + 'POINTS, for example !bet ' + id + '50' : '!bet ' + id + 'TICKETS, for example !bet ' + id + '5') :
            kind === 'slots' ? '!spin ' + id + 'POINTS, for example !spin ' + id + '10' : '!duel ' + id + '@NAME POINTS, for example !duel ' + id + '@friend 50';
    }
    var H = {
        actions: ACTIONS,
        isGame: isGame,
        isAction: function (action) { return ACTIONS.indexOf(action) >= 0; },
        // hooks: run(action, value, message), reply(message, text), say(text), operation(message), key(message), balance(message), seen(message)
        init: function (hooks) { api = hooks; },
        // A new session: nothing from the old one may fire into it.
        reset: function () {
            loopTimers.forEach(function (t) { clearTimeout(t.handle); }); loopTimers.clear();
            duelTimers.forEach(function (t) { clearTimeout(t); }); duelTimers.clear();
            lastSpin.clear(); quietStart = {};
        },
        // The parts of a game's rules that are not the host's to choose are filled in here, so a game can be opened with
        // whatever happens to be in the ticket fields.
        rules: function (config) {
            if (!config || !isGame(config.kind)) return config;
            config.ticketCost = config.kind === 'jackpot' ? Math.max(1, Number(config.ticketCost) || 1) : 1;
            if (config.kind !== 'jackpot') config.prizePoints = 0;
            config.winnerCount = 1;
            if (config.kind === 'slots' || config.kind === 'duel') config.durationSeconds = 0;
            if (['derby', 'jackpot', 'crash'].indexOf(config.kind) < 0) config.loop = false;
            return config;
        },
        // Called before every giveaway action. Anything the host does to a round by hand (close, cancel, new round, open)
        // stops it from starting itself again, whether or not the action is then accepted: cancelling a round that has
        // just been paid is refused, and still means stop.
        before: function (action, value) {
            var id = String(value && value.giveawayId || 'default').trim(), timer = loopTimers.get(id);
            // A request aimed at an earlier round is not about the one waiting to restart, and the host will refuse it.
            if (timer && (!value.roundId || value.roundId === timer.roundId) && ['closegiveaway', 'cancelgiveaway', 'resetgiveaway', 'startgiveaway'].indexOf(action) >= 0 && String(value && value.operationId || '').indexOf('loop:') !== 0) {
                clearTimeout(timer.handle);
                loopTimers.delete(id);
            }
        },
        // Called after every committed action on a game.
        after: function (action, value, result) {
            var state = result && result.ok && result.giveaway, id, soonest = 0, previous;
            if (!state || !state.config || !isGame(state.config.kind)) return;
            id = state.giveawayId;
            // A self-running game: once its timer has drawn a round and the result has had its time on screen, start the next.
            // A round the host drew by hand does not restart, which is how a host stops the loop.
            if (action === 'drawgiveaway' && value && value.endsAt && state.status === 'completed' && state.config.loop) {
                previous = loopTimers.get(id);
                if (!previous || previous.roundId !== state.roundId) {
                    if (previous) clearTimeout(previous.handle);
                    loopTimers.set(id, { roundId: state.roundId, handle: setTimeout(function () { H.next(id, state); }, Math.max(5, state.game && state.game.result && state.game.result.seconds || 15) * 1000) });
                }
            }
            if (state.config.kind === 'duel') {
                if (duelTimers.has(id)) clearTimeout(duelTimers.get(id));
                duelTimers.delete(id);
                (state.game && state.game.pending || []).forEach(function (d) { if (!soonest || d.expiresAt < soonest) soonest = d.expiresAt; });
                if (soonest && state.open) duelTimers.set(id, setTimeout(function () { duelTimers.delete(id); api.run('expireduels', { giveawayId: id }); }, Math.max(250, soonest - Date.now() + 250)));
            }
        },
        next: async function (id, state) {
            var timer = loopTimers.get(id), reset;
            if (!timer || timer.roundId !== state.roundId) return;
            loopTimers.delete(id);
            reset = await api.run('resetgiveaway', { giveawayId: id, roundId: state.roundId, operationId: 'loop:' + state.roundId + ':reset' });
            if (!reset || !reset.ok) return;
            quietStart[id] = true;
            try { await api.run('startgiveaway', { giveawayId: id, config: state.config, operationId: 'loop:' + state.roundId + ':start' }); }
            finally { delete quietStart[id]; }
        },
        // What to say in chat about a game, or '' for nothing. Only used when the host has "Announce in chat" on.
        announce: function (action, result) {
            var round = result.giveaway, kind = round.config.kind, game = round.game || {}, r = game.result, top = round.winners[0];
            if (action === 'startgiveaway' && result.previousStatus !== 'open') {
                if (quietStart[round.giveawayId]) return '';
                if (kind === 'predict') return (round.config.title ? round.config.title + ' ' : '') + round.config.options.map(function (o, i) { return (i + 1) + ') ' + o; }).join('  ') + '. Bet with ' + usage(round) + '.';
                if (kind === 'derby') return 'Derby bets are open, racers 1 to ' + round.config.lanes + '. Type ' + usage(round) + '.';
                if (kind === 'jackpot') return 'Jackpot open: one winner takes the whole pot, and a bigger bet is a bigger chance. Type ' + usage(round) + '.';
                if (kind === 'crash') return 'Crash bets are open. Pick where to cash out: ' + usage(round) + '.';
                if (kind === 'slots') return 'The slot machine is on. Type ' + usage(round) + '.';
                return 'Duels are open. Type ' + usage(round) + ', then your opponent types !accept.';
            }
            if ((action === 'closegiveaway' || action === 'expiregiveaway') && result.previousStatus === 'open') return kind === 'slots' || kind === 'duel' ? 'Closed for now.' : 'Bets are closed.';
            if (action === 'cancelgiveaway' && result.previousStatus !== 'cancelled') return 'Cancelled. Every bet was returned.';
            if (action === 'drawgiveaway' && round.draw > result.previousDraw || action === 'drawgiveaway' && r && result.previousStatus !== 'completed') {
                // A game that runs round after round would fill chat; its display shows the results.
                if (round.config.loop) return '';
                if (r && r.refunded) return 'Result: ' + r.label + '. Nobody had it, so every bet was returned.';
                if (kind === 'predict') return 'Result: ' + r.label + '. ' + plural(round.draw, 'winner') + ' shared ' + plural(game.pot, 'point') + (top ? '; ' + top.name + ' got ' + top.points + '.' : '.');
                if (kind === 'derby') return r.label + ' wins! ' + plural(round.draw, 'winner') + ' shared ' + plural(game.pot, 'point') + '.';
                if (kind === 'crash') return 'Crashed at ' + r.label + '. ' + plural(round.draw, 'player') + ' got out in time.';
                if (kind === 'jackpot' && top) return top.name + ' wins the jackpot: ' + plural(top.points, 'point') + '!';
            }
            if (action === 'acceptduel' && game.results && game.results[0]) {
                var d = game.results[0];
                return (d.winner === 'a' ? d.a.name : d.b.name) + ' beat ' + (d.winner === 'a' ? d.b.name : d.a.name) + ' in a duel and won ' + plural(d.stake, 'point') + '.';
            }
            if (action === 'spingiveaway' && game.spins && game.spins[0] && game.spins[0].mult >= 10) return game.spins[0].name + ' hit ' + game.spins[0].mult + 'x on the slots and won ' + plural(game.spins[0].payout, 'point') + '!';
            return '';
        },
        // A chat message that might be a game command. Resolves true when it was one (handled or answered), false to let
        // the ordinary giveaway commands have it.
        chat: async function (message, rounds, text) {
            var m = /^!(bet|spin|slots|duel|accept|decline)(?:\s+([\s\S]*))?$/i.exec(text), command, words, kinds, open, round, kind, value, action, result, target, n, choice, pick, other, handled;
            if (!m || !api) return false;
            command = m[1].toLowerCase(); words = (m[2] || '').trim().split(/\s+/).filter(Boolean).slice(0, 12);
            kinds = command === 'bet' ? BETS : command === 'spin' || command === 'slots' ? ['slots'] : ['duel'];
            open = rounds.filter(function (r) { return r.open && r.config && kinds.indexOf(r.config.kind) >= 0; });
            if (!open.length) return false;
            // This is a command for a points game, sent while such a game was open. It is answered once. The wallet notes now
            // that it has been seen and what it was answering, whatever happens to it next (even a reply from here that never
            // reaches the wallet). The same message seen again, as a second capture of the same chat line or arriving once
            // more after the host has reloaded, is not a new command and gets no second answer.
            if (api.seen && await api.seen(message)) return true;
            handled = message.meta && Array.isArray(message.meta.giveawayHandled) ? message.meta.giveawayHandled : [];
            // The game's ID can come first, and has to when more than one of these games is open.
            round = words.length ? open.find(function (r) { return r.giveawayId.toLowerCase() === words[0].toLowerCase(); }) : null;
            if (round) words.shift();
            else if (open.length === 1) round = open[0];
            // Which game is meant is unclear. If an Event Flow action dealt with this message for one of them, that was the answer.
            else if (open.some(function (r) { return handled.indexOf(r.giveawayId) >= 0; })) return true;
            else { api.reply(message, 'More than one game is open. Name the one you mean, for example !' + command + ' ' + open[0].giveawayId + ' ...'); return true; }
            // An Event Flow action that dealt with this message for this game has placed (or been refused) its bet, so it is
            // not placed here as well. A flow that dealt with it for another game says nothing about this one.
            if (handled.indexOf(round.giveawayId) >= 0) return true;
            kind = round.config.kind;
            // The receipt is the message itself, whatever round or game it reaches, so a message that turns up again is never a
            // new bet. The round ID is the round the viewer was answering: if it is replaced while this is being worked out
            // (an "all in" waits for a balance), the host refuses the bet instead of placing it on a different question.
            value = { giveawayId: round.giveawayId, roundId: round.roundId, operationId: api.operation(message) };
            if (!value.operationId) { api.reply(message, 'This source did not provide a message ID. No points spent.'); return true; }
            if (command === 'accept' || command === 'decline') action = command === 'accept' ? 'acceptduel' : 'declineduel';
            else if (kind === 'duel') {
                // "!duel @name 50", "!duel 50 @name" or "!duel 50" for anyone.
                n = words.findIndex(function (w) { return /^(\d{1,7}|all|max)$/i.test(w); });
                if (n < 0) { api.reply(message, 'Type ' + usage(round) + '.'); return true; }
                value.count = await amount(words[n], message, round);
                words.splice(n, 1);
                value.to = words.join(' ').slice(0, 160);
                action = 'duelgiveaway';
            }
            else if (kind === 'slots') {
                // A short pause between spins keeps one viewer from flooding the machine.
                n = api.key(message);
                if (lastSpin.has(n) && Date.now() - lastSpin.get(n) < 3000) return true;
                if (lastSpin.size > 5000) lastSpin.clear();
                lastSpin.set(n, Date.now());
                value.count = words.length ? await amount(words[0], message, round) : Math.min(10, round.config.maxTickets);
                action = 'spingiveaway';
            }
            else {
                value.count = words.length ? await amount(words[0], message, round) : 0;
                choice = words.slice(1).join(' ');
                action = 'buygiveawaytickets';
                if (kind === 'crash') {
                    target = /^x?(\d{1,3}(?:\.\d{1,2})?)x?$/i.exec(choice);
                    value.target = target ? Math.round(parseFloat(target[1]) * 100) : 0;
                    if (!value.count || value.target < 101 || value.target > 10000) { api.reply(message, 'Pick a multiplier from 1.01 to 100. Type ' + usage(round) + '.'); return true; }
                }
                else if (kind !== 'jackpot') {
                    // A number, or for a prediction the answer itself.
                    pick = /^\d$/.test(choice) ? choice : '';
                    if (!pick && kind === 'predict' && choice) {
                        other = round.config.options.map(function (o) { return o.toLowerCase(); });
                        n = other.indexOf(choice.toLowerCase());
                        if (n < 0) { n = other.findIndex(function (o) { return o.indexOf(choice.toLowerCase()) === 0; }); if (n >= 0 && other.filter(function (o) { return o.indexOf(choice.toLowerCase()) === 0; }).length > 1) n = -1; }
                        if (n >= 0) pick = String(n + 1);
                    }
                    value.side = pick;
                    if (!value.count || !pick) { api.reply(message, 'Type ' + usage(round) + '.'); return true; }
                }
            }
            if (action !== 'acceptduel' && action !== 'declineduel' && !value.count) { api.reply(message, 'Type ' + usage(round) + '.'); return true; }
            result = await api.run(action, value, message);
            // A message seen before is answered by its receipt. If its details no longer match (an "all in" worked out from a
            // balance that has since changed), the host refuses it, and there is nothing to tell the viewer.
            if (result && !result.ok && /^This operation ID was already used/.test(result.error || '')) return true;
            if (result && !result.ok && /^The round changed/.test(result.error || '')) { api.reply(message, 'That round just ended. No points spent.'); return true; }
            if (!result || !result.ok) api.reply(message, result && result.error || 'That did not go through. No points spent.');
            // The one message a duel cannot do without: telling the other chatter they have been called out.
            else if (action === 'duelgiveaway' && !result.duplicate) api.say((value.to ? '@' + value.to.replace(/^@/, '') + ', ' : '') + message.chatname + (value.to ? ' challenges you to a duel for ' : ' wants a duel for ') + plural(value.count, 'point') + '. Type !accept' + (value.to ? ' or !decline.' : ' to take it.'));
            return true;
        }
    };
    root.SSNPointsGamesHost = H;
})(typeof window !== 'undefined' ? window : globalThis);
