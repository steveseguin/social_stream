/* Host-only domain service. No DOM, transport, or server dependency.
 * Schema v1: one IndexedDB transaction owns wallet changes, rounds and receipts.
 * Reserved funds are already included in pointsSpent; never subtract them twice.
 */
(function (root) {
    'use strict';
    var LIMIT = 1000000;
    // Points games. STAKED: a bet is a number of points on one choice, one point per ticket. HOUSE: paid from a table, not a pot.
    var GAMES = ['predict', 'derby', 'jackpot', 'crash', 'slots', 'duel'], STAKED = ['predict', 'derby', 'crash'], HOUSE = ['crash', 'slots'];
    var TIMED = ['giveaway', 'trivia', 'predict', 'derby', 'jackpot', 'crash'], LOOPED = ['derby', 'jackpot', 'crash'];
    // Slots: [multiplier, chances in a million at a 100% return]. The six rows return exactly the stake on average; a lower
    // return setting scales every chance down by the same share.
    var SLOTS = [[50, 400], [25, 1600], [10, 10000], [5, 40000], [3, 80000], [2, 200000]];
    var DUEL_SECONDS = 60;
    function fail(message) { throw new Error(message); }
    function integer(value, min, max, name) {
        if (!Number.isSafeInteger(value) || value < min || value > max)
            fail(name + ' must be a whole number from ' + min + ' to ' + max + '.');
        return value;
    }
    function isPlainGuess(text) {
        return /^(?:[1-9]\d?|100)$/.test(text);
    }
    function identifier(value) {
        value = String(value || 'default');
        if (!/^[a-zA-Z0-9_-]{1,64}$/.test(value))
            fail('Use a giveaway ID with letters, numbers, - or _ (up to 64 characters).');
        return value;
    }
    function request(req) {
        return new Promise(function (resolve, reject) { req.onsuccess = function () { resolve(req.result); }; req.onerror = function () { reject(req.error); }; });
    }
    function unique() {
        var values = new Uint32Array(4);
        if (!root.crypto || !root.crypto.getRandomValues)
            fail('Secure random selection is unavailable.');
        root.crypto.getRandomValues(values);
        return Array.from(values).map(function (v) { return v.toString(16); }).join('-');
    }
    function random(count) {
        integer(count, 1, LIMIT, 'Ticket total');
        var array = new Uint32Array(1), limit = 4294967296 - 4294967296 % count;
        if (!root.crypto || !root.crypto.getRandomValues)
            fail('Secure random selection is unavailable.');
        do {
            root.crypto.getRandomValues(array);
        } while (array[0] >= limit);
        return array[0] % count;
    }
    function config(value) {
        value = value || {};
        var keyword = String(value.keyword === undefined ? '!enter' : value.keyword || '').trim();
        if (!keyword || keyword.length > 80)
            fail('Enter a keyword between 1 and 80 characters.');
        var match = value.match || 'exact';
        if (['exact', 'word'].indexOf(match) < 0)
            fail('Choose exact or word matching.');
        var kind = value.kind || 'giveaway';
        ['membersOnly','removeWinner'].forEach(function(key){if(value[key]!==undefined && typeof value[key]!=='boolean')fail(key+' must be true or false.');});
        if (['giveaway', 'coin', 'number', 'guessnumber', 'trivia'].indexOf(kind) < 0 && GAMES.indexOf(kind) < 0)
            fail('Unknown game type.');
        var question = String(value.triviaQuestion || '').trim(), answer = String(value.triviaAnswer || '').trim();
        if (kind === 'trivia' && (!question || question.length > 300 || !answer || answer.length > 160))
            fail('Trivia needs a question (up to 300 characters) and an answer (up to 160 characters).');
        var duration = integer(value.durationSeconds === undefined ? 0 : value.durationSeconds, 0, 86400, 'Draw timer');
        if (duration && TIMED.indexOf(kind) < 0) fail('This game type has no timer.');
        if (kind === 'trivia' && value.ticketCost) fail('Trivia entries are free. Set points per ticket to 0.');
        var result = { keyword: keyword, match: match, membersOnly: value.membersOnly === true, removeWinner: value.removeWinner !== false,
            title: String(value.title || 'Giveaway').slice(0, 160), ticketCost: integer(value.ticketCost === undefined ? 0 : value.ticketCost, 0, 10000, 'Ticket cost'),
            maxTickets: integer(value.maxTickets === undefined ? 100 : value.maxTickets, 1, 10000, 'Ticket limit'),
            prizePoints: integer(value.prizePoints === undefined ? 0 : value.prizePoints, 0, LIMIT, 'Point prize'),
            winnerCount: integer(value.winnerCount === undefined ? 1 : value.winnerCount, 1, 20, 'Winner count'), kind: kind,
            durationSeconds: duration, triviaQuestion: kind === 'trivia' ? question : '', triviaAnswer: kind === 'trivia' ? answer : '' };
        if (kind === 'guessnumber') result.announce = value.announce === true;
        // The points games carry a few rules of their own. Older game types keep exactly the settings they always had.
        if (GAMES.indexOf(kind) >= 0) {
            var options = Array.isArray(value.options) ? value.options : String(value.options || '').split(/[,\n|]/);
            options = options.map(function (o) { return String(o).trim(); }).filter(Boolean);
            if (kind === 'predict' && (options.length < 2 || options.length > 6 || options.some(function (o) { return o.length > 40; })))
                fail('A prediction needs 2 to 6 answers of up to 40 characters each.');
            if (value.loop !== undefined && typeof value.loop !== 'boolean') fail('loop must be true or false.');
            result.options = kind === 'predict' ? options : [];
            // A prediction's title is its question, and the host may leave it out.
            if (kind === 'predict') result.title = String(value.title || '').replace(/\s+/g, ' ').trim().slice(0, 160);
            result.lanes = kind === 'derby' ? integer(value.lanes === undefined ? 6 : value.lanes, 2, 8, 'Racers') : 0;
            result.rtp = HOUSE.indexOf(kind) >= 0 ? integer(value.rtp === undefined ? 95 : value.rtp, 50, 100, 'Return to players') : 0;
            result.loop = LOOPED.indexOf(kind) >= 0 && value.loop === true;
            if (result.loop && !duration) fail('A game that runs itself needs a betting time in seconds.');
        }
        return result;
    }
    // A link to a chatter's picture, kept only if it is an ordinary web address.
    function picture(value) { return typeof value === 'string' && value.length <= 2000 && /^https?:\/\//i.test(value) ? value : ''; }
    function face(e) { return { id: e.id, name: e.name, platform: e.platform, img: e.img || '' }; }
    // Whether a new sighting of a viewer is the entrant already in the round. Same wallet, and nothing known about both that
    // disagrees. (An entry made before user IDs were kept, under an ID that is not just its name, is only itself.)
    function sameViewer(e, actor, walletKey) {
        if (e.accountKey !== walletKey) return false;
        if (e.userid && actor.userid) return String(e.userid) === String(actor.userid);
        if (e.username && actor.username) return String(e.username).toLowerCase() === String(actor.username).toLowerCase();
        if (!e.userid && !e.username && e.id !== JSON.stringify([e.platform, String(e.name)]) && (actor.userid || actor.username)) return false;
        return true;
    }
    // Winnings first give back what this account has lost on earlier wagers. Only what is won beyond that counts as newly
    // earned points, so trading wins and losses back and forth cannot inflate anyone's lifetime total.
    function credit(user, amount) {
        var back = Math.max(0, Math.min(amount, -(user.wagerNet || 0), user.pointsSpent - (user.pointsReserved || 0)));
        user.pointsSpent -= back;
        user.points += amount - back;
        user.wagerNet = (user.wagerNet || 0) + amount;
    }
    // A loss first gives back what this account had won: those points come off the lifetime total they were added to
    // instead of sitting on the spent side, so winning, losing and winning again counts the same points once. The lost
    // stake must already be in pointsSpent and no longer held when this is called.
    function debit(user, amount) {
        var back = Math.max(0, Math.min(amount, user.wagerNet || 0, user.points));
        user.points -= back; user.pointsSpent -= back; user.wagerNet = (user.wagerNet || 0) - amount;
    }
    function gameState(round) {
        var kind = round.config.kind, state = { pot: 0, pools: {}, result: round.result || null };
        round.entries.forEach(function (e) {
            var stake = e.reserved + (e.paid || 0) + (e.returned || 0) + (e.refunded || 0);
            state.pot += stake;
            if (e.side) { var pool = state.pools[e.side] || (state.pools[e.side] = { stake: 0, count: 0 }); pool.stake += stake; pool.count++; }
        });
        // The host's bonus joins the pot once there is a contest: nobody collects it by playing alone.
        if (kind === 'jackpot' && round.entries.length > 1) state.pot += round.config.prizePoints;
        if (kind === 'slots') { state.spins = round.spins || []; state.staked = round.staked || 0; state.paid = round.paidOut || 0; }
        if (kind === 'duel') {
            state.pending = (round.duels || []).map(function (d) { return { id: d.id, from: face(d.from), to: d.toName, stake: d.stake, expiresAt: d.expiresAt }; });
            state.results = round.results || [];
        }
        return state;
    }
    function snapshot(round) {
        var publicConfig = Object.assign({}, round.config);
        delete publicConfig.triviaAnswer;
        var game = GAMES.indexOf(round.config.kind) >= 0;
        var state = { version: 2, giveawayId: round.giveawayId, roundId: round.roundId, epoch: round.roundId, generation:round.generation || (round.roundId ? 1 : 0),
            revision: round.revision, draw: round.winners.length, open: round.status === 'open', status: round.status,
            keyword: round.config.keyword, count: round.entries.length, ticketCount: round.entries.reduce(function (n, e) { return n + e.tickets; }, 0),
            config: publicConfig, endsAt: round.endsAt || null, entrants: round.entries.slice(0, 120).map(function (e) {
                // In a points game the bets are part of the show: who is on what, and for how much.
                return game ? { id: e.id, name: e.name, platform: e.platform, tickets: e.tickets, img: e.img || '', side: e.side || null, target: e.target || 0, stake: e.reserved + (e.paid || 0) + (e.returned || 0) + (e.refunded || 0), won: e.won || 0 } :
                    { id: e.id, name: e.name, platform: e.platform, tickets: e.tickets };
            }),
            winners: round.winners.slice().reverse().slice(0, 20), outcome: round.outcome || null,
            number: round.config.kind === 'number' || round.config.kind === 'guessnumber' ? { low: round.low || 1, high: round.high || 100, guesses: round.guesses || [] } : null };
        if (game) state.game = gameState(round);
        return state;
    }
    function Service(points, session) { this.points = points; this.session = String(session || ''); }
    function summary(round) { var state = snapshot(round); state.entrants = []; return { id: 'summary:' + round.id, state: state }; }
    Service.prototype.transaction = async function (work, readonly) {
        var system = this.points, db = await system.ensureDB();
        return new Promise(function (resolve, reject) {
            var tx = db.transaction([system.storeName, 'economyRecords'], readonly ? 'readonly' : 'readwrite');
            var error, result;
            var context = { records: tx.objectStore('economyRecords'), users: tx.objectStore(system.storeName), get: request };
            tx.oncomplete = function () { system.cache.clear(); resolve(result); };
            tx.onabort = function () { system.cache.clear(); reject(error || tx.error || new Error('Economy transaction aborted; no changes committed.')); };
            tx.onerror = function () { }; // abort is the authoritative failure callback
            Promise.resolve().then(function () { return work(context); }).then(function (value) { result = value; }, function (e) { error = e; try {
                tx.abort();
            }
            catch (_) {
                reject(e);
            } });
        });
    };
    Service.prototype.key = function (id) { return 'giveaway:' + JSON.stringify([this.session, identifier(id)]); };
    Service.prototype.account = async function (tx, entry) {
        var account = await tx.get(tx.users.get(entry.accountKey));
        if (!account)
            account = this.points.createDefaultUserData(entry.name, entry.platform);
        if (account.userKey !== entry.accountKey)
            fail('Account identity is ambiguous.');
        return account;
    };
    Service.prototype.saveAccount = function (tx, user) {
        if (!Number.isFinite(user.points) || !Number.isFinite(user.pointsSpent) || Math.abs(user.points) > Number.MAX_SAFE_INTEGER ||
            user.pointsSpent < 0 || user.pointsSpent > Number.MAX_SAFE_INTEGER || (user.pointsReserved || 0) < 0)
            fail('Invalid points balance.');
        user.revision = (user.revision || 0) + 1;
        tx.users.put(user);
    };
    // Who is playing, checked the same way a ticket buyer is: a real captured viewer, not a bot, a replay or a test message.
    Service.prototype.viewer = function (round, actor) {
        if (!actor || typeof actor.chatname !== 'string' || !actor.chatname.trim() || !actor.type)
            fail('A captured viewer identity is required.');
        if (actor.bot || actor.private || actor.history || actor.replay || actor.reflection || actor.reload || actor.meta && actor.meta.economyTest)
            fail('Test, replay, private, and bot messages cannot play.');
        if (typeof actor.type !== 'string' || actor.type.length > 80 || actor.chatname.length > 160)
            fail('Invalid viewer identity.');
        if (round.config.membersOnly && !(actor.membership || actor.hasMembership))
            fail('This game is for members only.');
        return { id: JSON.stringify([actor.type, String(actor.userid || actor.username || actor.chatname)]), name: actor.chatname, platform: actor.type,
            accountKey: this.points.getUserKey(actor.chatname, actor.type), img: picture(actor.chatimg) };
    };
    // Ends the hold on one stake. won >= 0: the stake goes back with that much on top. won < 0: the stake is lost.
    Service.prototype.settleEntry = async function (tx, entry, won) {
        var user = await this.account(tx, entry), stake = entry.reserved;
        user.pointsReserved = (user.pointsReserved || 0) - stake;
        if (won >= 0) {
            user.pointsSpent -= stake;
            if (won) credit(user, won);
            entry.returned = (entry.returned || 0) + stake;
            entry.won = stake + won;
        }
        else {
            debit(user, stake);
            entry.paid = (entry.paid || 0) + stake;
        }
        entry.reserved = 0;
        this.saveAccount(tx, user);
    };
    // A shared pot: the winners get their stakes back and split the losing stakes by stake size. Whole points only, so
    // leftovers go to the largest remainders, then to whoever bet first. With no winner, every stake goes back.
    Service.prototype.sharePot = async function (tx, round, victors) {
        var self = this, pot = round.entries.reduce(function (n, e) { return n + e.reserved; }, 0), stake = victors.reduce(function (n, e) { return n + e.reserved; }, 0), n;
        if (!stake) {
            for (n = 0; n < round.entries.length; n++) await self.settleEntry(tx, round.entries[n], 0);
            round.result.refunded = true;
            return;
        }
        var allocations = victors.map(function (e, i) { var exact = (pot - stake) * e.reserved; return { entry: e, extra: Math.floor(exact / stake), remainder: exact % stake, order: i }; });
        var left = pot - stake - allocations.reduce(function (sum, a) { return sum + a.extra; }, 0);
        allocations.slice().sort(function (a, b) { return b.remainder - a.remainder || a.order - b.order; }).slice(0, left).forEach(function (a) { a.extra++; });
        var won = new Set(victors);
        for (n = 0; n < round.entries.length; n++)
            if (!won.has(round.entries[n])) await self.settleEntry(tx, round.entries[n], -1);
        // Smallest first, so the newest entries in the winners list are the biggest payouts.
        allocations.sort(function (a, b) { return a.entry.reserved + a.extra - b.entry.reserved - b.extra || b.order - a.order; });
        for (n = 0; n < allocations.length; n++) {
            var e = allocations[n].entry;
            round.winners.push({ id: e.id, name: e.name, platform: e.platform, img: e.img || '', drawnAt: Date.now(), points: e.reserved + allocations[n].extra });
            await self.settleEntry(tx, e, allocations[n].extra);
        }
    };
    Service.prototype.refundDuels = async function (tx, round, which) {
        var kept = [], count = 0;
        for (var d of round.duels || []) {
            if (!which(d)) { kept.push(d); continue; }
            var user = await this.account(tx, d.from);
            user.pointsSpent -= d.stake;
            user.pointsReserved = (user.pointsReserved || 0) - d.stake;
            this.saveAccount(tx, user);
            count++;
        }
        if (round.duels) round.duels = kept;
        return count;
    };
    // What a captured chat message was answering, written down the first time it tries to spend points and never changed:
    // which rounds were open when it arrived, and for a duel reply which challenge it was replying to. It is kept in the
    // wallet's own store, beside the message's claim, so the same message arriving again after the host page has reloaded
    // is still held to it even though the host's memory of the arrival is gone.
    // With mark, it also notes that the chat handler has now answered this message, and says whether it already had.
    Service.sourceKey = function (sourceId) {
        return 'operation:' + JSON.stringify(['source', String(sourceId).slice(0, 600)]);
    };
    Service.prototype.bind = function (sourceId, rounds, mark) {
        // Not kept per session: a chat message is the same message whichever session ID the host is using.
        var key = Service.sourceKey(sourceId);
        return this.transaction(async function (tx) {
            var record = await tx.get(tx.records.get(key)), repeat = !!(record && record.chat);
            if (record && Array.isArray(record.rounds) && (!mark || repeat)) return { rounds: record.rounds, route: record.route, repeat: repeat };
            record = Object.assign({ id: key, version: 1, createdAt: Date.now() }, record || {});
            if (!Array.isArray(record.rounds)) record.rounds = (Array.isArray(rounds) ? rounds : []).slice(0, 500);
            if (mark) record.chat = true;
            tx.records.put(record);
            return { rounds: record.rounds, route: record.route, repeat: repeat };
        });
    };
    // Keeps a refusal with its operation, where a receipt would have gone. A message that was told no (not enough points,
    // round gone, game closed) is not given another go when it turns up again, by the same route and action; a different
    // action for the same message has its own operation and is not affected.
    Service.prototype.refuse = function (operationId, error) {
        if (!operationId) return Promise.resolve(false);
        var key = 'operation:' + JSON.stringify([this.session, String(operationId)]);
        return this.transaction(async function (tx) {
            if (await tx.get(tx.records.get(key))) return false;
            tx.records.put({ id: key, version: 1, refused: true, error: String(error || 'Refused. No points spent.').slice(0, 300), createdAt: Date.now() });
            return true;
        });
    };
    // What earlier versions of the host recorded for chat messages, listed by message. The first version filed a chat
    // operation under the message, the viewer's user ID and the round, and kept nothing for the message itself, so the same
    // message seen without that user ID, in a later round, or brought by the other route (chat or a saved flow) looked new.
    // [[source type, message key, 'chat' or 'flow', whether points were charged], ...]
    Service.prototype.earlierMessages = async function () {
        var flowReceipts = new Map(), currentSession = this.session;
        var messages = await this.transaction(async function (tx) {
            var found = [];
            for (var session of await receiptSessions(tx.records)) {
                var prefix = 'operation:[' + JSON.stringify(session) + ',';
                var chatPrefix = prefix + '"chat:[', flowPrefix = prefix + '"flow:[';
                var receipts = (await tx.get(tx.records.getAll(IDBKeyRange.bound(chatPrefix, chatPrefix + '\uffff'))))
                    .concat(await tx.get(tx.records.getAll(IDBKeyRange.bound(flowPrefix, flowPrefix + '\uffff'))));
                var prices = null, roundCosts = new Map();
                for (var receipt of receipts) {
                    if (receipt.refused || typeof receipt.fingerprint !== 'string') continue;
                    var operation, parts;
                    try {
                        operation = JSON.parse(receipt.id.slice(10))[1];
                        parts = JSON.parse(operation.slice(5));
                    } catch (_) { continue; }
                    if (!Array.isArray(parts) || parts.length !== 4) continue;
                    var chat = operation.startsWith('chat:'), tickets = receipt.fingerprint.startsWith('["buygiveawaytickets"');
                    if (!chat && !tickets) continue;
                    var paid = tickets && receipt.pointsCharged > 0;
                    if (tickets && typeof receipt.pointsCharged !== 'number') {
                        if (!prices) prices = await earlierTicketPrices(tx, prefix);
                        paid = await chargedForTickets(tx, receipt, prices, roundCosts);
                    }
                    if (chat) {
                        found.push([parts[0], parts[2], 'chat', paid]);
                        var capture = /^capture:[^:]*:([\s\S]{16,})$/.exec(parts[2]);
                        if (capture) found.push([parts[0], 'native:' + capture[1], 'chat', paid]);
                    } else {
                        var messageId = String(parts[2]);
                        var local = /^\d{10,}-[\d.]+(?:e[+-]?\d+)?:([\s\S]*)$/i.exec(messageId);
                        if (local) {
                            if (local[1].length < 16) continue; // Only a page-local counter.
                            messageId = local[1];
                        }
                        found.push([parts[3], 'native:' + messageId, 'flow', paid]);
                        var canonical = 'flow:' + JSON.stringify([parts[0], parts[1], messageId, parts[3]]);
                        if (session !== currentSession || canonical !== operation) flowReceipts.set(canonical, receipt.id);
                    }
                }
            }
            return found;
        }, true);
        this.earlierFlowReceipts = flowReceipts;
        return messages;
    };
    // Seek directly to the next session instead of loading a key for every chat message in the wallet.
    function receiptSessions(records) {
        return new Promise(function (resolve, reject) {
            var sessions = [], scan = records.openKeyCursor(IDBKeyRange.bound('operation:["', 'operation:["\uffff'));
            scan.onerror = function () { reject(scan.error); };
            scan.onsuccess = function () {
                var cursor = scan.result;
                if (!cursor) { resolve(sessions); return; }
                var session;
                try { session = JSON.parse(cursor.key.slice(10))[0]; } catch (_) { cursor.continue(); return; }
                var prefix = 'operation:[' + JSON.stringify(session) + ',';
                if (!cursor.key.startsWith(prefix)) { cursor.continue(); return; }
                sessions.push(session);
                cursor.continue(prefix + '\uffff');
            };
        });
    }
    async function earlierTicketPrices(tx, prefix) {
        // An older host could reopen an empty round at a new price without changing its ID.
        // Its Open receipts preserve the price at the time of each purchase.
        var prices = new Map();
        var receipts = await tx.get(tx.records.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff')));
        for (var opening of receipts) {
            if (typeof opening.fingerprint !== 'string' || !opening.fingerprint.startsWith('["startgiveaway"')) continue;
            var rules;
            try { rules = JSON.parse(opening.fingerprint)[3]; } catch (_) { continue; }
            if (!rules) continue;
            if (!prices.has(opening.roundId)) prices.set(opening.roundId, []);
            prices.get(opening.roundId).push({at: opening.createdAt, cost: rules.ticketCost || 0});
        }
        for (var changes of prices.values()) changes.sort(function (a, b) { return b.at - a.at || b.cost - a.cost; });
        return prices;
    }
    async function chargedForTickets(tx, receipt, prices, roundCosts) {
        var freeAtPurchase = false;
        for (var change of prices.get(receipt.roundId) || []) {
            if (change.at > receipt.createdAt) continue;
            // The older receipt has only milliseconds. If a price changed in that same millisecond,
            // either price could have applied; protect a possible debit.
            if (change.at < receipt.createdAt || change.cost > 0) return change.cost > 0;
            freeAtPurchase = true;
        }
        if (freeAtPurchase) return false;
        if (!roundCosts.has(receipt.roundId)) {
            var round = typeof receipt.roundKey === 'string' && await tx.get(tx.records.get(receipt.roundKey));
            if (!round || round.roundId !== receipt.roundId) round = await tx.get(tx.records.get('archive:' + receipt.roundId));
            // A receipt without its rules still protects the wallet against another debit.
            roundCosts.set(receipt.roundId, round && round.config ? round.config.ticketCost : null);
        }
        return roundCosts.get(receipt.roundId) !== 0;
    }
    // The arrival log the previous version kept in this store. It has a database of its own now (arrivals.js). Read when the
    // host starts after an upgrade, so that nothing it noted is lost; forget then clears it from here.
    Service.prototype.earlierArrivals = function (newerThan) {
        var prefix = 'operation:["arrived",', cutoff = Date.now() - newerThan;
        return this.transaction(async function (tx) {
            return (await tx.get(tx.records.getAll(IDBKeyRange.bound(prefix + '0', prefix + ':', false, true)))).filter(function (batch) { return batch.createdAt > cutoff && Array.isArray(batch.entries) && Array.isArray(batch.sets); });
        }, true);
    };
    // Notes about messages that never went on to spend anything are only needed while the message could still turn up
    // again. Older ones are dropped; a note that carries a spend is the message's claim and stays.
    Service.prototype.forget = function (olderThan, copiedBatches) {
        var prefix = 'operation:["source",', cutoff = Date.now() - olderThan;
        return this.transaction(async function (tx) {
            var notes = await tx.get(tx.records.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff'))), removed = 0;
            for (var note of notes) if (!note.route && !(note.createdAt > cutoff)) { tx.records.delete(note.id); removed++; }
            // Arrival batches have a numeric timestamp here. A receipt for a session named "arrived" has a quoted operation ID.
            var arrived = 'operation:["arrived",';
            if (Math.floor(cutoff) > 0) tx.records.delete(IDBKeyRange.bound(arrived + '0', arrived + Math.floor(cutoff), false, true));
            for (var batch of copiedBatches || []) tx.records.delete(batch.id);
            return removed;
        });
    };
    Service.prototype.run = async function (action, value, actor) {
        value = Object.assign({}, value);
        // A choice sent as the number 1 is the same choice as "1": it is stored, compared and paid as text.
        if (typeof value.side === 'number') value.side = String(value.side);
        if (typeof value.outcome === 'number') value.outcome = String(value.outcome);
        var self = this, id = identifier(value.giveawayId), key = this.key(id);
        var operationId = String(value.operationId || unique());
        if (operationId.length > 400)
            fail('Operation ID is too long.');
        var receiptKey = 'operation:' + JSON.stringify([this.session, operationId]);
        var fingerprintParts = [action, id, value.roundId || null, value.config || null, value.count || null, value.side || null, value.guess === undefined ? null : value.guess, value.entryId || null,
            // Who: the wallet being played from. Not the user ID or login, which one capture of a chat may know and another not.
            actor ? (typeof actor.chatname === 'string' && actor.type ? ['wallet', this.points.getUserKey(actor.chatname, actor.type)] : [actor.type, actor.userid || actor.username || actor.chatname, actor.chatname]) : null];
        if (value.answer !== undefined || value.endsAt !== undefined) fingerprintParts.push(value.answer || null, value.endsAt || null);
        if (value.outcome !== undefined || value.target !== undefined || value.to !== undefined) fingerprintParts.push('game', value.outcome || null, value.target || null, value.to || null);
        var newNumberRound = action === 'startgiveaway' && value.newRound === true && value.config && value.config.kind === 'guessnumber';
        if (newNumberRound) fingerprintParts.push('newRound');
        var fingerprint = JSON.stringify(fingerprintParts);
        // A receipt names the request it answered. For a viewer's message brought by chat or by a saved flow, the operation ID
        // already says which message and which action it is, so the same operation is the same request if its action,
        // giveaway and amounts match. The round and the way the viewer is named are left out of that comparison: the earlier
        // version's flows sent no round, it named viewers by user ID, and one capture of a chat knows a user ID another does not.
        var fromChat = /^(chat|flow):/.test(operationId);
        // Any request: the same, with the viewer named the way the earlier version named them.
        var earlierParts = fingerprintParts.slice();
        earlierParts[8] = actor ? [actor.type, actor.userid || actor.username || actor.chatname, actor.chatname] : null;
        var earlierFingerprint = JSON.stringify(earlierParts);
        function sameRequest(stored) {
            if (stored === fingerprint || stored === earlierFingerprint) return true;
            if (!fromChat) return false;
            try {
                var earlier = JSON.parse(stored);
                return Array.isArray(earlier) && earlier.length === fingerprintParts.length && earlier.every(function (part, index) { return index === 2 || index === 8 || JSON.stringify(part) === JSON.stringify(fingerprintParts[index]); });
            } catch (_) { return false; }
        }
        return this.transaction(async function (tx) {
            var prior = await tx.get(tx.records.get(receiptKey));
            if (!prior && value.source && value.source.route === 'flow' && self.earlierFlowReceipts) {
                var oldKey = self.earlierFlowReceipts.get(operationId);
                if (oldKey) prior = await tx.get(tx.records.get(oldKey));
            }
            if (prior) {
                // It was refused then. That was the answer, and it is the answer now.
                if (prior.refused) fail(prior.error || 'This message was already answered. No points spent.');
                if (!sameRequest(prior.fingerprint))
                    fail('This operation ID was already used for a different action.');
                if (oldKey && prior.roundKey !== key) return { ok: true, operationId: operationId, duplicate: true, giveaway: null };
                var previousRound = await tx.get(tx.records.get(prior.roundKey));
                if (!previousRound || previousRound.roundId !== prior.roundId)
                    previousRound = await tx.get(tx.records.get('archive:' + prior.roundId));
                return { ok: true, operationId: operationId, duplicate: true, giveaway: previousRound ? snapshot(previousRound) : null };
            }
            var round = await tx.get(tx.records.get(key));
            if (!round && action === 'getgiveawaystate')
                return { ok: true, giveaway: snapshot({ giveawayId: id, roundId: '', revision: 0, status: 'draft', config: config(), entries: [], winners: [] }) };
            if (!round)
                round = { id: key, session: self.session, version: 1, giveawayId: id, roundId: unique(), revision: 0, config: config(), entries: [], winners: [], won: [], status: 'draft', createdAt: Date.now() };
            if (value.roundId && value.roundId !== round.roundId)
                fail('The round changed. Refresh before trying again.');
            // One captured chat message spends points once, in one giveaway, whichever route brings it first: the chat
            // handler, or an automation that may run earlier or later. The other route's attempt, here or in any other
            // giveaway, is answered as already done. (The same route repeating itself is caught by its own operation
            // receipt above; a free entry or grant spends nothing and is not counted.)
            var paid = action === 'spingiveaway' || action === 'duelgiveaway' || action === 'acceptduel' || action === 'buygiveawaytickets' && round.config.ticketCost > 0;
            var claimKey = paid && value.source && value.source.id && value.source.route ? Service.sourceKey(value.source.id) : null;
            var claim = claimKey ? await tx.get(tx.records.get(claimKey)) : null;
            if (claim && claim.route && claim.route !== value.source.route)
                return { ok: true, duplicate: true, giveaway: snapshot(round) };
            if (action === 'getgiveawaystate')
                return { ok: true, giveaway: snapshot(round) };
            var previousStatus = round.status, previousDraw = round.winners.length;
            function resetRound() {
                if (round.entries.some(function (e) { return e.reserved > 0; }) || (round.duels || []).length)
                    fail('Cancel and refund this paid round before creating a new one.');
                tx.records.put(Object.assign({}, round, { id: 'archive:' + round.roundId }));
                round = { id: key, session: self.session, version: 1, giveawayId: id, roundId: unique(), generation:(round.generation || 1)+1, revision: 0, config: round.config, entries: [], winners: [], won: [], status: 'draft', createdAt: Date.now() };
            }
            if (action === 'expiregiveaway') {
                if (round.status !== 'open' || !round.endsAt || round.endsAt !== value.endsAt || Date.now() < round.endsAt)
                    return {ok:true, duplicate:true, giveaway:snapshot(round)};
                round.expiredAt = round.endsAt;
                action = 'closegiveaway';
            }
            if (action === 'startgiveaway') {
                // Keep the last result visible if the next game fails validation. Both writes commit together.
                if (newNumberRound) {
                    if (!value.roundId || (round.status !== 'completed' && round.status !== 'cancelled'))
                        fail('The round changed. Refresh before trying again.');
                    resetRound();
                }
                if (['completed', 'cancelled'].indexOf(round.status) >= 0 || round.winners.length)
                    fail('Create a new round before opening entries again.');
                var nextInput = Object.assign({}, value.config || round.config);
                if (nextInput.kind === 'trivia' && nextInput.triviaAnswer === undefined) nextInput.triviaAnswer = round.config.triviaAnswer;
                var next = config(nextInput);
                if (round.status !== 'draft' && next.kind !== round.config.kind && (next.kind === 'guessnumber' || round.config.kind === 'guessnumber'))
                    fail('This giveaway ID is in use. Choose a new ID or start a new round.');
                if (next.kind === 'guessnumber' && round.status !== 'draft' && nextInput.numberSecret !== undefined)
                    fail('This round already has a number. Start a new round to change it.');
                var rulesBefore = '';
                try { rulesBefore = JSON.stringify(config(round.config)); } catch (_) {}
                if (round.entries.length && JSON.stringify(next) !== rulesBefore)
                    fail('Entry rules are locked. Cancel this round or keep its existing rules.');
                // A challenge waiting in a duel arena holds its stake under these rules, just as a ticket does.
                if ((round.duels || []).length && JSON.stringify(next) !== rulesBefore)
                    fail('A duel challenge is still waiting here. Close or cancel the arena before changing its rules.');
                // A round is its rules. Changed before anyone has entered (a prediction closed, given new answers and reopened), it
                // is a different round: it gets a new ID, so an entry or bet still on its way to the old one is refused.
                if (JSON.stringify(next) !== rulesBefore) {
                    if (round.spinCount) {
                        tx.records.put(Object.assign({}, round, { id: 'archive:' + round.roundId }));
                        delete round.spinCount;
                        delete round.spins;
                        delete round.staked;
                        delete round.paidOut;
                    }
                    round.roundId = unique();
                    round.generation = (round.generation || 1) + 1;
                }
                if ((next.kind === 'giveaway' && !next.ticketCost) || next.kind === 'guessnumber') {
                    // Check in this transaction so simultaneous starts cannot claim the same chat message.
                    var prefix = 'summary:giveaway:' + JSON.stringify([self.session]).slice(0, -1) + ',';
                    var rounds = await tx.get(tx.records.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff')));
                    for (var i = 0; i < rounds.length; i++) {
                        var other = rounds[i].state;
                        if (other.giveawayId === id || !other.open) continue;
                        var free = other.config.kind === 'giveaway' && !other.config.ticketCost;
                        if (next.kind === 'guessnumber' && (other.config.kind === 'guessnumber' || (free && isPlainGuess(other.keyword))))
                            fail('Close giveaway "' + other.giveawayId + '" first. It already accepts numbers in chat.');
                        if (next.kind === 'giveaway' && other.config.kind === 'guessnumber' && isPlainGuess(next.keyword))
                            fail('Guess My Number is open. Choose a different keyword or close that game first.');
                        if (next.kind === 'giveaway' && free && other.keyword.toLowerCase() === next.keyword.toLowerCase())
                            fail('Giveaway "' + other.giveawayId + '" already uses this keyword. Close its entries or choose another keyword.');
                    }
                }
                if (next.kind === 'coin' && (next.ticketCost !== 1 || next.prizePoints || next.winnerCount !== 1))
                    fail('Coin Flip Pot uses one point per stake, no extra prize, and one outcome.');
                if (next.kind === 'number' && (next.ticketCost || next.winnerCount !== 1))
                    fail('Number Hunt is free to enter and has one winner.');
                if (next.kind === 'guessnumber' && (next.ticketCost || next.winnerCount !== 1))
                    fail('Guess My Number is free to enter and has one winner.');
                if (next.kind === 'jackpot' && (!next.ticketCost || next.winnerCount !== 1))
                    fail('A jackpot needs a ticket price and has one winner.');
                // A bonus is new points. A round that restarts itself would hand them out with nobody watching.
                if (next.kind === 'jackpot' && next.loop && next.prizePoints)
                    fail('A self-running jackpot cannot add bonus points. Set the bonus to 0, or start each round yourself.');
                if (GAMES.indexOf(next.kind) >= 0 && next.kind !== 'jackpot' && (next.ticketCost !== 1 || next.prizePoints || next.winnerCount !== 1))
                    fail('This game uses one point per stake, no extra prize, and one result.');
                // Keep the secret on the host. A reset copies the rules, never the answer.
                if ((next.kind === 'number' || next.kind === 'guessnumber') && !round.numberSecret) {
                    round.numberSecret = next.kind === 'guessnumber' ? integer(nextInput.numberSecret, 1, 100, 'Your number') : random(100) + 1;
                    round.low = 1;
                    round.high = 100;
                    round.guesses = [];
                }
                if (round.status !== 'open' || next.kind !== round.config.kind || next.durationSeconds !== round.config.durationSeconds) {
                    // A race, jackpot or crash round starts its countdown with the first bet, not when it is opened.
                    round.endsAt = next.durationSeconds && (LOOPED.indexOf(next.kind) < 0 || round.entries.length) ? Date.now() + next.durationSeconds * 1000 : null;
                    round.expiredAt = null;
                }
                round.config = next;
                round.status = 'open';
            }
            else if (action === 'closegiveaway') {
                round.endsAt = null;
                // Closing the arena hands back every stake still waiting for an opponent.
                if ((round.duels || []).length) await self.refundDuels(tx, round, function () { return true; });
                if (round.status === 'open')
                    round.status = 'locked';
            }
            else if (action === 'resetgiveaway') {
                resetRound();
            }
            else if (action === 'removegiveawayentry') {
                if (round.winners.length || !['open', 'locked'].includes(round.status))
                    fail('Entries can only be removed before a result is committed.');
                var removed = round.entries.find(function (e) { return e.id === value.entryId; });
                if (!removed)
                    fail('That entry is no longer present. Refresh the list.');
                if (removed.reserved) {
                    var removedAccount = await self.account(tx, removed);
                    removedAccount.pointsSpent -= removed.reserved;
                    removedAccount.pointsReserved = (removedAccount.pointsReserved || 0) - removed.reserved;
                    self.saveAccount(tx, removedAccount);
                }
                round.entries = round.entries.filter(function (e) { return e.id !== value.entryId; });
            }
            else if (action === 'cancelgiveaway') {
                round.endsAt = null;
                if (round.winners.length || round.status === 'completed')
                    fail('The result is committed. A completed draw cannot be cancelled.');
                for (var e of round.entries) {
                    if (e.reserved) {
                        var refund = await self.account(tx, e);
                        refund.pointsSpent -= e.reserved;
                        refund.pointsReserved = (refund.pointsReserved || 0) - e.reserved;
                        self.saveAccount(tx, refund);
                        e.refunded = (e.refunded || 0) + e.reserved;
                        e.reserved = 0;
                    }
                }
                await self.refundDuels(tx, round, function () { return true; });
                round.status = 'cancelled';
            }
            else if (action === 'expireduels') {
                // Run by the host's own timer: a challenge nobody took is handed back.
                if (!await self.refundDuels(tx, round, function (d) { return d.expiresAt <= Date.now(); }))
                    return { ok: true, duplicate: true, giveaway: snapshot(round) };
            }
            else if (action === 'spingiveaway' || action === 'duelgiveaway' || action === 'acceptduel' || action === 'declineduel') {
                if (round.status !== 'open')
                    fail('This game is closed.');
                var me = self.viewer(round, actor), playing = round.config.kind;
                if (action === 'spingiveaway') {
                    if (playing !== 'slots')
                        fail('This is not a slot machine.');
                    var bet = integer(value.count, 1, round.config.maxTickets, 'Bet'), spinner = await self.account(tx, me);
                    if (spinner.points - spinner.pointsSpent < bet)
                        fail('Not enough points. This spin needs ' + bet + ' points.');
                    // One secure draw decides the spin. The reels shown are picked to match it, not the other way round.
                    var roll = random(1000000), multiplier = 0, edge = 0, symbol;
                    for (symbol = 0; symbol < SLOTS.length; symbol++) {
                        edge += Math.floor(SLOTS[symbol][1] * round.config.rtp / 100);
                        if (roll < edge) { multiplier = SLOTS[symbol][0]; break; }
                    }
                    var reels = multiplier ? [symbol, symbol, symbol] : [random(6), random(6), random(6)];
                    if (!multiplier && reels[0] === reels[1] && reels[1] === reels[2]) reels[2] = (reels[2] + 1 + random(5)) % 6;
                    if (multiplier) credit(spinner, bet * multiplier - bet);
                    else { spinner.pointsSpent += bet; debit(spinner, bet); }
                    self.saveAccount(tx, spinner);
                    round.spinCount = (round.spinCount || 0) + 1;
                    round.staked = (round.staked || 0) + bet;
                    round.paidOut = (round.paidOut || 0) + bet * multiplier;
                    round.spins = [{ n: round.spinCount, id: me.id, name: me.name, platform: me.platform, img: me.img, stake: bet, mult: multiplier, payout: bet * multiplier, reels: reels, at: Date.now() }].concat(round.spins || []).slice(0, 8);
                }
                else if (playing !== 'duel')
                    fail('This is not a duel arena.');
                else if (action === 'duelgiveaway') {
                    round.duels = round.duels || [];
                    var wager = integer(value.count, 1, round.config.maxTickets, 'Stake'), rival = String(value.to || '').trim().replace(/^@/, '').slice(0, 160);
                    if (round.duels.some(function (d) { return d.from.accountKey === me.accountKey; }))
                        fail('You already have a challenge waiting.');
                    if (round.duels.length >= 20)
                        fail('Too many challenges are waiting. Try again in a moment.');
                    if (rival.toLowerCase() === me.name.toLowerCase())
                        fail('You cannot challenge yourself.');
                    var challenger = await self.account(tx, me);
                    if (challenger.points - challenger.pointsSpent < wager)
                        fail('Not enough points. This duel needs ' + wager + ' points.');
                    challenger.pointsSpent += wager;
                    challenger.pointsReserved = (challenger.pointsReserved || 0) + wager;
                    self.saveAccount(tx, challenger);
                    round.duelCount = (round.duelCount || 0) + 1;
                    round.duels.push({ id: round.duelCount, from: me, to: rival.toLowerCase(), toName: rival, stake: wager, expiresAt: Date.now() + DUEL_SECONDS * 1000 });
                }
                else {
                    var mine = me.name.toLowerCase(), moment = Date.now(), waiting = (round.duels || []).filter(function (d) {
                        if (d.expiresAt <= moment) return false;
                        // Declining: a challenge sent to me, or my own that I am taking back. Accepting: one sent to me, or open to anyone.
                        return action === 'declineduel' ? d.to === mine || d.from.accountKey === me.accountKey : d.from.accountKey !== me.accountKey && (d.to === mine || !d.to);
                    }).sort(function (x, y) { return (x.to ? 0 : 1) - (y.to ? 0 : 1) || x.id - y.id; });
                    // A reply from chat names the challenge it was answering: the one waiting when the message arrived. If that one
                    // has gone, the reply is not passed on to whatever challenge is waiting now, for whatever stake.
                    var duel = value.duelId === undefined ? waiting[0] : waiting.find(function (d) { return d.id === value.duelId; });
                    if (!duel)
                        fail(value.duelId === undefined ? 'There is no challenge waiting for you.' : 'That challenge is no longer waiting. No points spent.');
                    round.duels = round.duels.filter(function (d) { return d !== duel; });
                    var first = await self.account(tx, duel.from);
                    first.pointsReserved = (first.pointsReserved || 0) - duel.stake;
                    if (action === 'declineduel') {
                        first.pointsSpent -= duel.stake;
                        self.saveAccount(tx, first);
                    }
                    else {
                        var second = await self.account(tx, me);
                        if (second.points - second.pointsSpent < duel.stake)
                            fail('Not enough points. This duel needs ' + duel.stake + ' points.');
                        // Even odds, decided here. The loser's stake goes to the winner; nothing is created or taken.
                        var firstWins = random(2) === 0;
                        if (firstWins) { first.pointsSpent -= duel.stake; credit(first, duel.stake); second.pointsSpent += duel.stake; debit(second, duel.stake); }
                        else { debit(first, duel.stake); credit(second, duel.stake); }
                        self.saveAccount(tx, first);
                        self.saveAccount(tx, second);
                        round.results = [{ n: duel.id, a: face(duel.from), b: face(me), stake: duel.stake, winner: firstWins ? 'a' : 'b', at: Date.now() }].concat(round.results || []).slice(0, 6);
                    }
                }
            }
            else if (action === 'entergiveaway' || action === 'buygiveawaytickets' || action === 'grantgiveawaytickets' || action === 'guessgiveaway') {
                if (round.status !== 'open')
                    fail('Entries are closed.');
                if (round.endsAt && Date.now() >= round.endsAt) fail('The entry deadline has passed.');
                if (round.config.kind === 'trivia' && (action !== 'entergiveaway' ||
                    String(value.answer || '').trim().replace(/\s+/g, ' ').toLowerCase() !== round.config.triviaAnswer.trim().replace(/\s+/g, ' ').toLowerCase()))
                    fail('That answer does not qualify for this trivia draw.');
                if (!actor || typeof actor.chatname !== 'string' || !actor.chatname.trim() || !actor.type)
                    fail('A captured viewer identity is required.');
                if (actor.bot || actor.private || actor.history || actor.replay || actor.reflection || actor.reload || actor.meta && actor.meta.economyTest)
                    fail('Test, replay, private, and bot messages cannot enter this round.');
                if (typeof actor.type !== 'string' || actor.type.length > 80 || actor.chatname.length > 160)
                    fail('Invalid viewer identity.');
                if (round.config.membersOnly && !(actor.membership || actor.hasMembership))
                    fail('This giveaway is for members only.');
                var identity = JSON.stringify([actor.type, String(actor.userid || actor.username || actor.chatname)]);
                var walletKey = self.points.getUserKey(actor.chatname, actor.type);
                var entry = round.entries.find(function (e) { return e.id === identity; });
                if (entry && entry.accountKey !== walletKey)
                    fail('Your account name changed during this round. Ask the host to review it.');
                // One viewer can reach the host through two captures of the same chat: one that knows their user ID, one that
                // knows only their name. That is one entrant. Two entrants are different people who share a name only when
                // something both captures know (the user ID, or the login) disagrees.
                if (!entry) entry = round.entries.find(function (e) { return sameViewer(e, actor, walletKey); });
                if (round.entries.some(function (e) { return e !== entry && e.accountKey === walletKey; }))
                    fail('More than one source identity matches this wallet. Ask the host to review it.');
                if (entry) {
                    identity = entry.id;
                    if (actor.userid && !entry.userid) entry.userid = String(actor.userid).slice(0, 200);
                    if (actor.username && !entry.username) entry.username = String(actor.username).slice(0, 200);
                }
                if (round.config.removeWinner && round.won.indexOf(identity) >= 0)
                    fail('This viewer already won in this round.');
                var playKind = round.config.kind;
                var allIn = action === 'buygiveawaytickets' && value.count === 'all' && value.source && value.source.route === 'chat' &&
                    (playKind === 'jackpot' || STAKED.indexOf(playKind) >= 0);
                // Check room and funds for one ticket before expanding an all-in bet to the affordable quantity.
                var count = allIn ? 1 : integer(value.count === undefined ? 1 : value.count, 1, 10000, 'Ticket count');
                if (playKind === 'guessnumber' && action !== 'guessgiveaway')
                    fail('Enter Guess My Number with a number from 1 to 100.');
                if (round.config.kind === 'number' && action !== 'guessgiveaway')
                    fail('Enter Number Hunt with a guess.');
                if (action === 'guessgiveaway') {
                    if (playKind !== 'number' && playKind !== 'guessnumber')
                        fail('This is not a number guessing round.');
                    integer(value.guess, round.low, round.high, 'Guess');
                    if (playKind === 'number' && entry && Date.now() - entry.lastGuessAt < 5000)
                        fail('Wait 5 seconds between guesses.');
                    count = entry ? 0 : 1;
                }
                if (action === 'entergiveaway') {
                    if (round.config.ticketCost)
                        fail('This round requires tickets. Use Buy tickets.');
                    if (entry)
                        return { ok: true, giveaway: snapshot(round), duplicate: true };
                    count = 1;
                }
                if (round.entries.length >= 10000 && !entry)
                    fail('The participant limit has been reached.');
                if ((entry ? entry.tickets : 0) + count > round.config.maxTickets)
                    fail(GAMES.indexOf(round.config.kind) < 0 ? 'That exceeds the per-viewer ticket limit.' : 'The most you can bet here is ' + round.config.maxTickets + (round.config.ticketCost === 1 ? ' points' : ' tickets') + (entry ? ', and you already have ' + entry.tickets + ' in.' : '.'));
                var totalTickets = round.entries.reduce(function (n, e) { return n + e.tickets; }, 0);
                if (totalTickets + count > LIMIT)
                    fail('The total ticket limit has been reached.');
                var cost = action === 'grantgiveawaytickets' ? 0 : count * round.config.ticketCost;
                if (round.config.kind === 'coin' && (cost !== count || ['heads', 'tails'].indexOf(value.side) < 0))
                    fail('Choose heads or tails and pay one point per stake.');
                if (playKind === 'slots' || playKind === 'duel')
                    fail('This game is not played with tickets.');
                if (GAMES.indexOf(playKind) >= 0 && action !== 'buygiveawaytickets')
                    fail('Bets in this game are paid for with points.');
                if ((playKind === 'predict' || playKind === 'derby') && (!/^[1-9]$/.test(String(value.side || '')) || +value.side > (playKind === 'derby' ? round.config.lanes : round.config.options.length)))
                    fail(playKind === 'derby' ? 'Pick a racer from 1 to ' + round.config.lanes + '.' : 'Pick an answer from 1 to ' + round.config.options.length + '.');
                if (playKind === 'crash') {
                    integer(value.target, 101, 10000, 'Cash-out');
                    if (value.side) fail('A crash bet is an amount and a cash-out point.');
                    if (entry && entry.target !== value.target) fail('You cannot change your cash-out after betting.');
                }
                if (entry && entry.side !== (value.side || null))
                    fail('You cannot change sides after entering.');
                if (!entry) {
                    entry = { id: identity, name: actor.chatname, platform: actor.type, accountKey: walletKey, tickets: 0, reserved: 0, side: value.side || null };
                    if (actor.userid) entry.userid = String(actor.userid).slice(0, 200);
                    if (actor.username) entry.username = String(actor.username).slice(0, 200);
                    if (GAMES.indexOf(playKind) >= 0) { entry.img = picture(actor.chatimg); entry.target = playKind === 'crash' ? value.target : 0; }
                    round.entries.push(entry);
                }
                if (cost) {
                    var user = await self.account(tx, entry);
                    var available = user.points - user.pointsSpent;
                    if (available < cost)
                        fail('Not enough points. This ' + (GAMES.indexOf(playKind) < 0 ? 'purchase' : 'bet') + ' needs ' + cost + ' points.');
                    if (allIn) {
                        count = Math.min(Math.floor(available / round.config.ticketCost), round.config.maxTickets - entry.tickets, LIMIT - totalTickets);
                        cost = count * round.config.ticketCost;
                    }
                    user.pointsSpent += cost;
                    user.pointsReserved = (user.pointsReserved || 0) + cost;
                    self.saveAccount(tx, user);
                    entry.reserved += cost;
                }
                entry.tickets += count;
                // The first bet of a race, jackpot or crash round starts its countdown.
                if (LOOPED.indexOf(playKind) >= 0 && round.config.durationSeconds && !round.endsAt)
                    round.endsAt = Date.now() + round.config.durationSeconds * 1000;
                if (action === 'guessgiveaway') {
                    entry.lastGuessAt = Date.now();
                    var answer = value.guess === round.numberSecret;
                    var hint = playKind === 'guessnumber' ? 'Incorrect' : value.guess < round.numberSecret ? 'Higher' : 'Lower';
                    round.guesses.unshift({ name: entry.name, guess: value.guess, hint: answer ? 'Correct' : hint });
                    round.guesses = round.guesses.slice(0, 6);
                    if (answer) {
                        if (round.config.prizePoints) {
                            var solver = await self.account(tx, entry);
                            solver.points += round.config.prizePoints;
                            self.saveAccount(tx, solver);
                        }
                        round.winners.push({ id: entry.id, name: entry.name, platform: entry.platform, drawnAt: Date.now(), points: round.config.prizePoints });
                        round.status = 'completed';
                    }
                    else if (playKind === 'number') {
                        if (value.guess < round.numberSecret) round.low = value.guess + 1;
                        else round.high = value.guess - 1;
                    }
                }
            }
            else if (action === 'drawgiveaway') {
                if (value.endsAt && (round.status !== 'locked' || round.expiredAt !== value.endsAt))
                    return {ok:true, duplicate:true, giveaway:snapshot(round)};
                round.endsAt = null;
                if (round.config.kind === 'number')
                    fail('Number Hunt awards its prize automatically to the first correct guess.');
                if (round.config.kind === 'guessnumber')
                    fail('The first correct guess wins Guess My Number automatically.');
                if (round.status !== 'open' && round.status !== 'locked')
                    fail('This round is not ready to draw.');
                if (round.config.kind === 'slots' || round.config.kind === 'duel')
                    fail('This game has no draw. Close entries to stop it.');
                if (!round.entries.length)
                    fail('There are no eligible entries.');
                if (GAMES.indexOf(round.config.kind) >= 0) {
                    // Every points game is decided here, with the secure source, and stored before anything is shown.
                    var game = round.config.kind, n, stakes = round.entries.reduce(function (sum, e) { return sum + e.reserved; }, 0);
                    if (game === 'predict') {
                        var pick = String(value.outcome || '');
                        if (!/^[1-9]$/.test(pick) || +pick > round.config.options.length)
                            fail('Choose the winning answer.');
                        round.result = { side: pick, label: round.config.options[pick - 1], seconds: 10 };
                        await self.sharePot(tx, round, round.entries.filter(function (e) { return e.side === pick; }));
                    }
                    else if (game === 'derby') {
                        var order = [];
                        for (n = 1; n <= round.config.lanes; n++) order.push(String(n));
                        // The whole finishing order is drawn now; the display only replays it.
                        for (n = order.length - 1; n > 0; n--) { var swap = random(n + 1), held = order[n]; order[n] = order[swap]; order[swap] = held; }
                        round.result = { side: order[0], label: 'Racer ' + order[0], order: order, seconds: 20 };
                        await self.sharePot(tx, round, round.entries.filter(function (e) { return e.side === order[0]; }));
                    }
                    else if (game === 'jackpot') {
                        var tickets = round.entries.reduce(function (sum, e) { return sum + e.tickets; }, 0), pull = random(tickets), lucky;
                        for (n = 0; n < round.entries.length; n++) { pull -= round.entries[n].tickets; if (pull < 0) { lucky = round.entries[n]; break; } }
                        // One ticket holder takes every stake, plus the host's bonus if one was set. Playing alone only
                        // returns the stake: the bonus needs a second player.
                        var bonus = round.entries.length > 1 ? round.config.prizePoints : 0;
                        for (n = 0; n < round.entries.length; n++)
                            await self.settleEntry(tx, round.entries[n], round.entries[n] === lucky ? stakes - lucky.reserved + bonus : -1);
                        round.winners.push({ id: lucky.id, name: lucky.name, platform: lucky.platform, img: lucky.img || '', drawnAt: Date.now(), points: stakes + bonus });
                        round.result = { side: null, label: lucky.name, seconds: 12 };
                        if (round.entries.length === 1) round.result.refunded = true;
                    }
                    else {
                        // Crash: the share of rounds that reach a multiplier is the return setting divided by that multiplier,
                        // so every cash-out point has the same expected return. The rest of the edge is an instant crash at 1.00x.
                        var crash = Math.min(10000, Math.max(100, Math.floor(round.config.rtp * 1000000 / (random(1000000) + 1))));
                        var safe = round.entries.filter(function (e) { return e.target <= crash; }).sort(function (x, y) { return x.reserved * x.target - y.reserved * y.target; });
                        for (n = 0; n < round.entries.length; n++)
                            if (round.entries[n].target > crash) await self.settleEntry(tx, round.entries[n], -1);
                        for (n = 0; n < safe.length; n++) {
                            // Whole points only. The odd hundredths are settled by a fair draw (1.99 points pays 2 points
                            // 99 times in 100, otherwise 1), so a one-point bet returns what a large one does.
                            var owed = safe[n].reserved * safe[n].target, paid = Math.floor(owed / 100);
                            if (owed % 100 && random(100) < owed % 100) paid++;
                            round.winners.push({ id: safe[n].id, name: safe[n].name, platform: safe[n].platform, img: safe[n].img || '', drawnAt: Date.now(), points: paid });
                            await self.settleEntry(tx, safe[n], paid - safe[n].reserved);
                        }
                        round.result = { side: null, crash: crash, label: (crash / 100).toFixed(2) + 'x', seconds: Math.ceil(Math.log(crash / 100) / 0.23) + 9 };
                    }
                    if (game !== 'jackpot') round.outcome = round.result.label;
                    // When it was decided, so a display that loads later knows how old the result is.
                    round.result.at = Date.now();
                    round.status = 'completed';
                }
                else if (round.config.kind === 'coin') {
                    var heads = round.entries.filter(function (e) { return e.side === 'heads'; }), tails = round.entries.filter(function (e) { return e.side === 'tails'; });
                    if (!heads.length || !tails.length)
                        fail('Both sides need a participant. Cancel to refund the stakes.');
                    round.outcome = random(2) ? 'heads' : 'tails';
                    var victors = round.outcome === 'heads' ? heads : tails;
                    var pot = round.entries.reduce(function (n, e) { return n + e.reserved; }, 0), stake = victors.reduce(function (n, e) { return n + e.reserved; }, 0);
                    var allocations = victors.map(function (e, i) { var exact = (pot - stake) * e.reserved; return { entry: e, extra: Math.floor(exact / stake), remainder: exact % stake, order: i }; });
                    var left = pot - stake - allocations.reduce(function (n, a) { return n + a.extra; }, 0);
                    allocations.slice().sort(function (a, b) { return b.remainder - a.remainder || a.order - b.order; }).slice(0, left).forEach(function (a) { a.extra++; });
                    for (var a of allocations) {
                        round.winners.push({ id: a.entry.id, name: a.entry.name, platform: a.entry.platform, drawnAt: Date.now(), points: a.entry.reserved + a.extra });
                        await self.settleEntry(tx, a.entry, a.extra);
                    }
                    round.status = 'completed';
                }
                else {
                    var total = round.entries.reduce(function (n, e) { return n + e.tickets; }, 0), choice = random(total), selected;
                    for (var candidate of round.entries) {
                        choice -= candidate.tickets;
                        if (choice < 0) {
                            selected = candidate;
                            break;
                        }
                    }
                    if (round.config.prizePoints) {
                        var payee = await self.account(tx, selected);
                        payee.points += round.config.prizePoints;
                        self.saveAccount(tx, payee);
                    }
                    round.winners.push({ id: selected.id, name: selected.name, platform: selected.platform, drawnAt: Date.now(), points: round.config.prizePoints });
                    round.won.push(selected.id);
                    round.status = round.winners.length >= round.config.winnerCount ? 'completed' : 'locked';
                }
                for (var participant of round.entries) {
                    if (participant.reserved) {
                        var settled = await self.account(tx, participant);
                        settled.pointsReserved = (settled.pointsReserved || 0) - participant.reserved;
                        // Only the losing side of a coin flip still holds a stake here.
                        if (round.config.kind === 'coin') debit(settled, participant.reserved);
                        self.saveAccount(tx, settled);
                        participant.paid = (participant.paid || 0) + participant.reserved;
                        participant.reserved = 0;
                    }
                }
                if (selected && round.config.removeWinner)
                    round.entries = round.entries.filter(function (e) { return e.id !== selected.id; });
            }
            else
                fail('Unknown giveaway action.');
            round.revision++;
            round.updatedAt = Date.now();
            tx.records.put(round);
            tx.records.put(summary(round));
            var result = { ok: true, operationId: operationId, giveaway: snapshot(round), previousStatus: previousStatus, previousDraw: previousDraw };
            var receipt = { id: receiptKey, version: 1, fingerprint: fingerprint, roundKey: key, roundId: round.roundId, createdAt: Date.now() };
            if (action === 'buygiveawaytickets') receipt.pointsCharged = cost;
            tx.records.put(receipt);
            if (claimKey && !(claim && claim.route)) tx.records.put(Object.assign({ id: claimKey, version: 1, createdAt: Date.now() }, claim || {}, { route: String(value.source.route).slice(0, 20), roundId: round.roundId }));
            return result;
        });
    };
    Service.prototype.list = function (full) {
        var prefix = (full ? '' : 'summary:') + 'giveaway:' + JSON.stringify([this.session]).slice(0, -1) + ',';
        return this.transaction(async function (tx) {
            var records = await tx.get(tx.records.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff')));
            return full ? records.map(snapshot) : records.map(function (r) { return r.state; });
        }, true);
    };
    Service.prototype.recoverRounds = function () {
        var prefix = 'giveaway:' + JSON.stringify([this.session]).slice(0, -1) + ',';
        var self = this;
        return this.transaction(async function (tx) { var rounds = await tx.get(tx.records.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff'))); for (var r of rounds) {
            var kind = r.config && r.config.kind;
            // A slot machine or duel arena has no round to review, so it stays open. Duel stakes still waiting go back.
            if ((r.duels || []).length) {
                await self.refundDuels(tx, r, function () { return true; });
                r.revision++;
                tx.records.put(r);
            }
            if (r.status === 'open' && kind !== 'slots' && kind !== 'duel') {
                r.status = 'locked';
                r.endsAt = null;
                r.revision++;
                tx.records.put(r);
            }
            tx.records.put(summary(r));
        } });
    };
    Service.prototype.entries = function (id, page) {
        var key = this.key(id);
        page = integer(page || 1, 1, 10000, 'Page');
        return this.transaction(async function (tx) { var round = await tx.get(tx.records.get(key)); return { ok: true, roundId: round ? round.roundId : '', page: page, total: round ? round.entries.length : 0, entries: round ? round.entries.slice((page - 1) * 100, page * 100).map(function (e) { return { id: e.id, name: e.name, platform: e.platform, tickets: e.tickets, reserved: e.reserved }; }) : [] }; }, true);
    };
    Service.prototype.history = function () {
        var selfSession = this.session;
        var prefix = 'giveaway:' + JSON.stringify([this.session]).slice(0, -1) + ',';
        return this.transaction(async function (tx) {
            var records = await tx.get(tx.records.getAll(IDBKeyRange.bound('archive:', 'archive:\uffff')));
            records = records.concat(await tx.get(tx.records.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff'))));
            return records.filter(function (r) { return (r.id.indexOf(prefix) === 0 || r.id.indexOf('archive:') === 0 && r.session === selfSession) && r.winners; }).map(function (r) { return { giveawayId: r.giveawayId, roundId: r.roundId, status: r.status, winners: r.winners, updatedAt: r.updatedAt }; });
        }, true);
    };
    root.SSNGiveawayService = Service;
    root.SSNGiveawayService.isPlainGuess = isPlainGuess;
    root.SSNGiveawayService.operationId = unique;
})(typeof window !== 'undefined' ? window : globalThis);
