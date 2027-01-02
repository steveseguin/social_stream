(function () {
    'use strict';
    // Chat Commands on the host: keeps the groups, decides whether a chat message is a
    // listed command, and carries it out (points, waits, the overlay, other chats).
    var core = window.SSNCommandCore;
    var DB_NAME = 'ssnCommandsDB';
    var state = { ready: false, config: core.config({}), groups: [] };
    var lookup = new Map(), taken = new Set();
    var gate = new core.Gate();
    var claims = new Map(), handled = new Map(), replies = new Map(), pending = new Map(), played = new Map();
    var posted = [], echoOf = new WeakMap(), activity = [], activitySeq = 0;
    var seen = new Map(), ignored = new Set(), uses = {};
    var lastUse = 0, saveTimer = null, dirty = {};
    var BUILT_IN = ['!sticker', '!stickers', '!points', '!leaderboard', '!rewards', '!spend'];
    var MANUAL_HOLD = 24 * 60 * 60 * 1000;
    var manualHost = core.makeId('m');
    var db = null;
    var revision = core.makeId('v'), editQueue = Promise.resolve();

    // ---- storage -------------------------------------------------------------
    function request(req) {
        return new Promise(function (resolve, reject) {
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error || new Error('Storage failed')); };
        });
    }
    function open() {
        return new Promise(function (resolve, reject) {
            var req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = function () {
                if (!req.result.objectStoreNames.contains('groups')) req.result.createObjectStore('groups', { keyPath: 'id' });
                if (!req.result.objectStoreNames.contains('meta')) req.result.createObjectStore('meta', { keyPath: 'key' });
            };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error || new Error('Storage unavailable')); };
        });
    }
    function store(name, mode) { return db.transaction(name, mode).objectStore(name); }
    function put(name, value) { return request(store(name, 'readwrite').put(value)); }
    function saveMeta(key, value) { return put('meta', { key: key, value: value }); }
    function rebuild() {
        lookup = core.index(state.groups);
        taken = core.names(state.groups);
        revision = core.makeId('v');
    }
    async function load() {
        try {
            db = await open();
            var rows = await request(store('groups', 'readonly').getAll());
            var meta = {};
            (await request(store('meta', 'readonly').getAll())).forEach(function (row) { meta[row.key] = row.value; });
            rows.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
            state.groups = rows.map(function (row) {
                var g = core.group(row, { id: row.id });
                g.order = Number(row.order) || 0;
                g.commands = (Array.isArray(row.commands) ? row.commands : []).map(function (c) { return core.command(c, { id: c && c.id }); }).filter(Boolean);
                return g;
            });
            state.config = core.config(meta.config || {});
            (Array.isArray(meta.seen) ? meta.seen : []).forEach(function (item) {
                if (item && core.name(item.name) === item.name) seen.set(item.name, { count: Number(item.count) || 1, last: Number(item.last) || 0, chats: Array.isArray(item.chats) ? item.chats.slice(0, 12) : [] });
            });
            (Array.isArray(meta.ignored) ? meta.ignored : []).forEach(function (item) { if (typeof item === 'string') ignored.add(item); });
            if (meta.uses && typeof meta.uses === 'object') uses = meta.uses;
            rebuild();
            state.ready = true;
        } catch (error) {
            console.warn('Chat Commands could not load:', error);
        }
    }
    var loading = load();
    editQueue = loading;
    // Counts and the "seen in chat" list change often, so they are written a few seconds later, together.
    function later(key) {
        dirty[key] = true;
        if (saveTimer || !db) return;
        saveTimer = setTimeout(function () {
            saveTimer = null;
            var keys = dirty;
            dirty = {};
            if (keys.seen) saveMeta('seen', Array.from(seen).map(function (entry) { return { name: entry[0], count: entry[1].count, last: entry[1].last, chats: entry[1].chats }; })).catch(function () {});
            if (keys.ignored) saveMeta('ignored', Array.from(ignored)).catch(function () {});
            if (keys.uses) saveMeta('uses', uses).catch(function () {});
        }, 5000);
    }

    // ---- helpers -------------------------------------------------------------
    function groupById(id) { return state.groups.find(function (g) { return g.id === id; }); }
    function total() { return state.groups.reduce(function (sum, g) { return sum + g.commands.length; }, 0); }
    function pointsOn() { return isExtensionOn && typeof getBooleanSettingValue === 'function' && getBooleanSettingValue('enablePointsSystem', false); }
    function peers() {
        var result = typeof connectedPeers === 'object' && connectedPeers || {};
        if (typeof ninjaBridge !== 'undefined' && ninjaBridge && ninjaBridge.isReady()) result = Object.assign({}, result, ninjaBridge.getPeers());
        return result;
    }
    function overlayPeers() {
        var connected = peers();
        return Object.keys(connected).filter(function (key) { return connected[key] === 'actions'; });
    }
    // A relay display cannot say it is there before something is sent to it.
    function relayOpen() {
        return !!(((settings.server2 || settings.server3) && typeof socketserverDock !== 'undefined' && socketserverDock && socketserverDock.readyState === 1) ||
            (settings.socketserver && typeof socketserver !== 'undefined' && socketserver && socketserver.readyState === 1));
    }
    function overlayState() { return overlayPeers().length ? 'on' : relayOpen() ? 'relay' : 'off'; }
    function plain(message) {
        var value = message && typeof message.chatmessage === 'string' ? message.chatmessage : '';
        if (!value || message.textonly || (value.indexOf('<') === -1 && value.indexOf('&') === -1)) return value;
        var template = document.createElement('template');
        template.innerHTML = value;
        template.content.querySelectorAll('script,style,noscript,template').forEach(function (node) { node.remove(); });
        return template.content.textContent || '';
    }
    function note(message, c, result, detail) {
        activity.push({ seq: ++activitySeq, at: Date.now(), viewer: String(message && message.chatname || '').slice(0, 60), chat: String(message && message.type || '').slice(0, 32),
            name: c ? c.name : '', result: result, detail: detail || '' });
        if (activity.length > 100) activity.shift();
    }
    function prune(map, now) { map.forEach(function (until, key) { if (until <= now) map.delete(key); }); }
    function row(c) { return Object.assign({}, c, { uses: uses[c.id] || 0 }); }
    function summary(g) {
        var out = {};
        Object.keys(g).forEach(function (key) { if (key !== 'commands') out[key] = g[key]; });
        out.count = g.commands.length;
        out.active = g.commands.reduce(function (sum, c) { return sum + (c.on ? 1 : 0); }, 0);
        if (g.commands.length && (g.id === 'vtManual' || g.commands.some(function (c) { return c.manual; }))) {
            var prices = g.commands.map(function (c) { return core.price(g, c); });
            out.prices = { min: Math.min.apply(null, prices), max: Math.max.apply(null, prices) };
            out.onlyManual = g.commands.every(function (c) { return c.manual; });
        }
        return out;
    }

    // ---- seen in chat --------------------------------------------------------
    function sawUnlisted(word, type) {
        if (word.charAt(0) !== '!' || ignored.has(word) || BUILT_IN.indexOf(word) !== -1 || core.name(word) !== word) return;
        var entry = seen.get(word);
        if (!entry) {
            if (seen.size >= 300) {
                var oldest = null;
                seen.forEach(function (item, key) { if (!oldest || item.last < seen.get(oldest).last) oldest = key; });
                seen.delete(oldest);
            }
            entry = { count: 0, last: 0, chats: [] };
            seen.set(word, entry);
        }
        entry.count++;
        entry.last = Date.now();
        type = String(type || '').toLowerCase().slice(0, 32);
        if (type && entry.chats.indexOf(type) === -1 && entry.chats.length < 12) entry.chats.push(type);
        later('seen');
    }

    // ---- what this page posted, coming back -----------------------------------
    function norm(text) { return String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim().toLowerCase(); }
    function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    // A post made here is only remembered while it is on its way out and while its copy is awaited.
    // For that time, a message with the same words from the same chat tab is one of four things:
    //
    //   "own"    SSN's post. Not shown, not run again.
    //   "viewer" Someone else's. Shown and run like any other message.
    //   "seen"   May be either. Shown, but not run again: a reward never plays twice for one command,
    //            and a viewer never vanishes.
    //   ""       Nothing to do with a command post. The host's usual rules for their own replies apply.
    //
    // Who wrote it decides, by what is known about the one account SSN posts with in that chat:
    //   - The chat's source signed in and said which account that is (author "own" or "other"). Sure.
    //   - The streamer named exactly one host for that platform. A message from that name is the post.
    //     A message from anyone else is not, but since a list can be out of date it is only "seen".
    //   - Several hosts are named. One of them wrote it, and nobody can say whether SSN did: "seen".
    //   - Nothing is known (most chat pages). The first identical message within a few seconds of the
    //     post is taken for it ("own"); after that, one is "seen". Either way the next is a viewer's.
    //
    // Only a message from the posting account proves that a post went out. Nothing else confirms a charge.
    // A message seen before the post could have appeared, or when the sender then says it posted
    // nothing, is a viewer's. The same words sent to that chat some other way (the dock, a relay)
    // stay the host's business: a copy that may be theirs is never called a viewer's.
    // Answers one of the four, or a promise of one.
    var PRESUME = 4000, WAIT_COPY = 8000, LATE_COPY = 20000, SEND_TIMEOUT = 15000, proofBy = '';
    // "own", "other", "maybe" (one of several named hosts), "notposter" (hosts are named and this is
    // none of them) or "unknown".
    function author(message) {
        try {
            var signed = window.ssnCaptions && typeof window.ssnCaptions.accountSent === 'function' ? window.ssnCaptions.accountSent(message) : 'unknown';
            // How an "own" answer was reached is kept for the caller: the sign-in, the one named host, or the source's host flag.
            if (signed === 'own' || signed === 'other') { proofBy = 'account'; return signed; }
            var type = String(message.type || '').toLowerCase();
            if (type === 'youtubeshorts') type = 'youtube';
            var names = typeof getSettingTextValue === 'function' ? getSettingTextValue('hostnamesext') : '';
            var hosts = names && typeof getCachedRoleList === 'function' ? getCachedRoleList(names).filter(function (entry) { return !entry.type || entry.type === type; }) : [];
            var listed = hosts.some(function (entry) { return matchesConfiguredUser(entry, message, type); });
            var flagged = message.host === true;
            if (listed && hosts.length === 1) { proofBy = 'name'; return 'own'; }
            if (flagged && !hosts.length) { proofBy = 'flag'; return 'own'; }
            if (listed || flagged) return 'maybe';
            if (hosts.length) return 'notposter';
        } catch (error) {}
        return 'unknown';
    }
    function retainTabs(tabs) {
        if (!flagProof.size) return;
        var open = new Set(tabs.map(function (tab) { return String(tab.id); }));
        flagProof.forEach(function (_, id) { if (!open.has(id)) flagProof.delete(id); });
    }
    function returned(message, tab) {
        if (!message || typeof message !== 'object') return '';
        if (echoOf.has(message)) return echoOf.get(message);
        function answer(kind) { echoOf.set(message, kind); return kind; }
        var from = message.tid !== undefined && message.tid !== null ? message.tid : tab && tab.id;
        if (from === undefined || from === null || !posted.length) return answer('');
        var raw = plain(message), text = norm(raw), url = tab && chatCommandChatUrl(tab.url), who = '', by = '';
        // Not SSN's command post. A viewer's, unless the host sent the same words there some other way.
        function theirs(raw) {
            return typeof hasOtherSendOfChatCommandText === 'function' && hasOtherSendOfChatCommandText(from, raw) ? '' : 'viewer';
        }
        // 'held' is the text of the post this message was kept waiting for, when it was.
        function look(held) {
            var matching = posted.filter(function (item) { return String(item.tab) === String(from) && item.text === text && (!url || item.url === url); });
            if (!matching.length) return held === null ? '' : theirs(held);
            var mine = matching.filter(function (item) { return !item.late; });
            if (!who) { who = author(message); by = proofBy; }
            if (who === 'other' && mine.length) return 'viewer';
            var open = mine.find(function (item) { return item.began && !item.settled; });
            var sure = mine.find(function (item) { return item.began && item.ok && !item.proved; });
            if (who === 'own') {
                // Match the older send when the copy arrives. A slow answer from the current sender
                // must not turn that older copy into proof for the new viewer.
                var older = matching.find(function (item) {
                    return item.late && Date.now() < item.lateUntil && (!item.candidate || author(item.candidate) !== 'own');
                });
                if (older && (open || sure || theirs(raw) === 'viewer')) {
                    forget(older);
                    var current = open || sure;
                    if (current) {
                        current.ambiguous = true;
                        current.presumed = true;
                        current.hint('presumed');
                        return 'own';
                    }
                    if (older.ambiguous) return 'own';
                }
            }
            if (!mine.length) return held === null ? '' : theirs(held);
            // The post is going out and its sender has not answered yet: wait, then look again.
            if (open) {
                return new Promise(function (resolve) {
                    open.waiters.push(function () {
                        resolve(answer(look(open.raw)));
                    });
                });
            }
            if (who === 'own') {
                // Written by the account SSN posts with: this is the post, also when another message
                // was taken for it a moment ago.
                if (!sure) return theirs(mine[0].raw);
                sure.back = true;
                sure.proved = true;
                sure.prove('own');
                // A source that marks the host's own messages has shown that it does, in this chat.
                if (by === 'flag') {
                    flagProof.set(String(sure.tab), Date.now());
                    if (flagProof.size > 200) flagProof.delete(flagProof.keys().next().value);
                }
                forget(sure);
                return 'own';
            }
            // A post that may be in the chat by now and has not been matched to anything yet.
            var live = mine.filter(function (item) { return item.began && item.ok && !item.back; })[0];
            if (!live) return theirs(mine[0].raw);
            // Hosts are named for this chat and the writer is none of them. The post stays open for its own copy.
            if (who === 'notposter') return 'seen';
            // From here on the words may well be the post. That is worth noting, and proves nothing.
            live.presumed = true;
            live.hint('presumed');
            // One of several named hosts. The post stays open in case its proof is still to come.
            if (who === 'maybe') return 'seen';
            // Nobody can say who wrote it. This one message stands in for the post.
            live.back = true;
            live.candidate = message;
            return Date.now() - live.beganAt <= PRESUME ? 'own' : 'seen';
        }
        return answer(look(null));
    }
    // The post is accounted for. It is taken out here and out of the host's record of sent messages.
    function clearReplyRecord(record) {
        if (record.tracked) {
            forgetChatCommandPost(record.tab, record.tracked);
            record.tracked = null;
        }
    }
    function forget(record) {
        if (record.gone) return;
        record.gone = true;
        var at = posted.indexOf(record);
        if (at !== -1) posted.splice(at, 1);
        clearReplyRecord(record);
        advance(record.key);
    }
    function expireLate(record) {
        if (record.gone) return;
        var remaining = record.lateUntil - Date.now();
        if (remaining > 0) setTimeout(function () { expireLate(record); }, remaining);
        else forget(record);
    }
    // Whether a message may be SSN's own command post coming back ("seen" above). Other features that
    // would send a message on somewhere ask this first, so one command never goes out twice.
    function copy(message, tab) {
        return returned(message, tab) === 'seen';
    }

    // ---- one at a time ----------------------------------------------------------------------------
    // Where a copy coming back is what proves a post, two identical posts in the air at once cannot be
    // told apart: the chat gives no message number, so a copy would be credited to whichever was sent
    // first. There, an identical post that points depend on waits until the one before it is proven or
    // given up, and nothing identical overtakes it. Chats that cannot prove a post are left alone,
    // since nothing is charged on them, and so are chats whose source answers for each post itself.
    var lines = new Map(), flagProof = new Map(), LINE_WAIT = 20000, pauseVersion = 0;
    function provable(tab, platform) {
        try {
            // The chat's source has signed in and said which account it posts with. (Asked with a made-up
            // writer: any answer but "unknown" means an account is on record for that tab.)
            if (window.ssnCaptions && typeof window.ssnCaptions.accountSent === 'function' && window.ssnCaptions.accountSent({ tid: tab.id, userid: '\u0001', username: '\u0001' }) !== 'unknown') return true;
            // The source marked a host's message as this chat's own post within the last half hour.
            var flagAt = flagProof.get(String(tab.id));
            if (flagAt && Date.now() - flagAt < 1800000) return true;
            // Or the streamer named exactly one host for this chat site.
            var names = typeof getSettingTextValue === 'function' ? getSettingTextValue('hostnamesext') : '';
            var type = String(platform || '').toLowerCase();
            return !!names && typeof getCachedRoleList === 'function' && getCachedRoleList(names).filter(function (entry) { return !entry.type || entry.type === type; }).length === 1;
        } catch (error) { return false; }
    }
    // A post of these words to that chat whose proof is still open. 'paidOnly' looks only at ones points depend on.
    function busy(key, paidOnly) {
        return posted.some(function (item) { return item.key === key && !item.sent && (!item.late || item.ambiguous) && (!paidOnly || item.needProof); });
    }
    function advance(key) {
        var line = lines.get(key);
        if (!line) return;
        while (line.length) {
            if (busy(key, !line[0].needProof)) return;
            line.shift().start();
        }
        lines.delete(key);
    }
    // Resolves true when the post may go out, having put its record on the list; false if its turn never came.
    function turn(tab, platform, record) {
        function enter() {
            posted.push(record);
        }
        var line = lines.get(record.key);
        if (!provable(tab, platform) || (!line && !busy(record.key, !record.needProof))) { enter(); return Promise.resolve(true); }
        return new Promise(function (resolve) {
            if (!line) { line = []; lines.set(record.key, line); }
            var entry = { needProof: record.needProof,
                start: function () { clearTimeout(timer); enter(); resolve(true); },
                cancel: function () { clearTimeout(timer); resolve(false); } };
            var timer = setTimeout(function () {
                var at = line.indexOf(entry);
                if (at !== -1) line.splice(at, 1);
                if (!line.length && lines.get(record.key) === line) lines.delete(record.key);
                resolve(false);
                advance(record.key);
            }, LINE_WAIT);
            line.push(entry);
        });
    }

    // ---- reading chat --------------------------------------------------------
    // Called for every captured message, before relays run. It only looks the first word up;
    // the command itself runs later, once the message has passed the host's filters.
    function decide(message, tab) {
        if (!state.ready || !state.groups.length || !isExtensionOn) return null;
        if (!message || !message.chatmessage || !message.type || message.event || message.bot || message.private) return null;
        var parsed = core.parse(plain(message));
        if (!parsed) return null;
        var type = String(message.type).toLowerCase(), hit = lookup.get(parsed.word);
        var kind = returned(message, tab);
        // Still being worked out by the capture step, which is the one that waits for it.
        if (kind && typeof kind.then === 'function') kind = '';
        // The copy SSN posted for a viewer, back from that chat: it is not shown or run again.
        if (kind === 'own') return { hide: true };
        // The same words while that post is still unaccounted for, from someone who may or may not be SSN: it is
        // shown like any message, and the command is not run a second time.
        if (kind === 'seen') return null;
        // Some other post of SSN's coming back. Only a message known to be a viewer's goes on.
        if (message.reflection && kind !== 'viewer') return null;
        if (state.config.paused) return null;
        var now = Date.now();
        if (state.config.menu && parsed.word === state.config.menu && !hit) {
            return { menu: true, rest: parsed.rest, sendTo: [], at: now };
        }
        if (!hit) { sawUnlisted(parsed.word, type); return null; }
        if (!hit.group.on || !hit.command.on || !core.listens(hit.group, type)) return null;
        return { group: hit.group.id, command: hit.command.id, manual: hit.command.manual, word: parsed.word,
            price: hit.command.manual ? core.price(hit.group, hit.command) : null,
            reply: hit.command.manual ? '' : hit.command.reply, replyWord: !hit.command.manual && hit.command.reply ? parsed.word : '',
            sourceTabId: tab && tab.id, rest: parsed.rest, tabUrl: tab && tab.url || '',
            sendTo: hit.group.sendTo.filter(function (target) { return target !== type; }), at: now };
    }
    // Two platforms can supply the same message ID while both commands are waiting on a flow.
    function claimKey(message) { return JSON.stringify([message.type, message.id]); }
    function claim(message, tab) {
        var entry = decide(message, tab);
        if (!entry || entry.hide) return entry;
        if (message.id === undefined || message.id === null) return null;
        if (claims.size > 500) claims.forEach(function (item, key) { if (Date.now() - item.at > 60000) claims.delete(key); });
        claims.set(claimKey(message), entry);
        return entry;
    }
    // The flow sees the message between claim and run. Keep its charge and skip the new manual reward.
    function markSpent(message) {
        var entry = message && claims.get(claimKey(message));
        if (entry && entry.manual) entry.spent = true;
    }
    function run(message) {
        if (!claims.size || !message || message.id === undefined || message.id === null) return;
        var key = claimKey(message), entry = claims.get(key);
        if (!entry) return;
        claims.delete(key);
        execute(entry, message).catch(function (error) { console.warn('Chat command failed:', error); });
    }
    // "Hide chat commands" drops the message before anything else sees it. A listed command
    // still works: it gets the same user filters and roles as any other message first.
    function hidden(message, tab) {
        if (!state.ready || !state.groups.length || !isExtensionOn || !message || !message.type) return;
        var parsed = core.parse(plain(message));
        if (!parsed) return;
        var echo = typeof checkExactDuplicateAlreadyReceived === 'function' ? checkExactDuplicateAlreadyReceived(message.chatmessage, message.textonly, message.tid, message.type) : false;
        var listed = lookup.has(parsed.word) || parsed.word === state.config.menu;
        Promise.resolve(returned(message, tab)).then(async function (kind) {
            if (kind === 'own' || kind === 'seen' || ((echo || echo === null) && kind !== 'viewer')) return;
            if (!listed) { sawUnlisted(parsed.word, message.type); return; }
            var copy = await applyBotActions(Object.assign({}, message), tab || false, true);
            if (!copy) return;
            // What was worked out for the message holds for this copy of it.
            echoOf.set(copy, kind);
            // Points are kept under the name the dock shows.
            if (copy.chatname && typeof filterXSS === 'function') copy.chatname = filterXSS(copy.chatname);
            var entry = decide(copy, tab);
            if (!entry || entry.hide) return;
            await execute(entry, copy);
        }).catch(function (error) { console.warn('Chat command failed:', error); });
    }

    // ---- carrying a command out ---------------------------------------------
    function reply(message, viewer, text) {
        var now = Date.now();
        prune(replies, now);
        if (!state.config.replies || message.tid === undefined || message.tid === null || replies.has(viewer)) return;
        replies.set(viewer, now + 20000);
        sendMessageToTabs({ response: '@' + message.chatname + ', ' + text, tid: message.tid, bot: true }, false);
    }
    function refusal(c, reason, a, b) {
        if (reason === 'gap' || reason === 'wait') return c.name + ' is ready in ' + a + (a === 1 ? ' second.' : ' seconds.');
        if (reason === 'points') return c.name + ' costs ' + a + ' points. You have ' + b + '.';
        if (reason === 'soldOut') return c.name + ' · ' + (settings.translation && settings.translation.innerHTML && settings.translation.innerHTML['vt-sold-out'] || 'Sold out');
        if (reason === 'limit') return c.name + ' has reached its limit for this stream.';
        if (reason === 'viewerLimit') return 'you have used all your turns for this stream.';
        if (reason === 'overlay') return c.name + ' is not available right now. No points spent.';
        if (reason === 'returned') return c.name + ' did not go through. Your points were returned.';
        if (reason === 'role') return c.name + ' is not open to everyone.';
        return '';
    }
    function sendMenu(entry, message) {
        var pages = core.menu(state.groups, message.type);
        if (!pages.length || message.tid === undefined || message.tid === null || !message.chatname) return;
        var page = core.number(entry.rest, 1, 1, pages.length), now = Date.now();
        var key = 'menu:' + String(message.type + ':' + (message.userid || message.username || message.chatname)).toLowerCase() + ':' + page;
        prune(replies, now);
        if (replies.has(key)) return;
        replies.set(key, now + 15000);
        sendMessageToTabs({ response: pages[page - 1] + (page < pages.length ? '. More: ' + state.config.menu + ' ' + (page + 1) : ''), tid: message.tid, bot: true }, false);
    }
    function media(g, c, message, id) {
        return { actionType: 'command_play', id: id, expiresAt: Date.now() + 7000,
            sound: c.sound ? { url: window.SSNHostedSoundPackURL ? window.SSNHostedSoundPackURL(c.sound.url) : c.sound.url, volume: g.volume / 100 } : null,
            image: c.image ? { url: c.image, seconds: g.showFor } : null,
            overlap: g.overlap === true, name: c.name, by: String(message && message.chatname || '').slice(0, 100) };
    }
    // Resolves once a display says the sound or picture has started, or once no display will play it.
    // Several displays can be open at once (two OBS sources, or one hidden). One of them refusing never
    // settles it while another has it in line or has not answered yet. No display is picked: each one
    // asks when its turn comes and is told to go, so whichever is on screen is the one that plays it.
    var FIRST_ANSWER = 8000, GO_ANSWER = 10000;
    function deliver(payload, limit) {
        return new Promise(function (resolve) {
            var id = payload.id, timer = null;
            function done(ok, reason) {
                if (!pending.has(id)) return;
                pending.delete(id);
                clearTimeout(timer);
                if (ok === true) {
                    // It has started somewhere. A display that reaches it later may play it too.
                    var now = Date.now();
                    played.forEach(function (item, key) { if (now - item.at > 120000) played.delete(key); });
                    played.set(id, { at: now, session: done.session });
                } else if (done.holding.size) {
                    // Given up while a display still has it: that display is told to drop it.
                    Promise.resolve().then(function () { return sendTargetP2P({ overlayNinja: { actionType: 'command_control', op: 'cancel', id: id } }, 'actions', { retry: false }); }).catch(function () {});
                }
                resolve({ ok: ok === true, reason: ok === true ? '' : reason || 'silent' });
            }
            done.wait = function (ms) {
                clearTimeout(timer);
                timer = setTimeout(function () { done(false, done.holding.size ? 'late' : done.reason || 'silent'); }, ms);
            };
            // How long to keep waiting follows from who has the request right now: a display with it in line
            // gets until its turn could have come, and a display told to go gets a few seconds to say it started.
            // One display dropping out never shortens the time another one was given.
            done.rearm = function () {
                var inLine = done.holding.size > done.going.size;
                var by = Math.max(inLine ? done.until : 0, done.going.size ? done.goBy : 0);
                if (by) done.wait(Math.max(0, by - Date.now()));
            };
            done.refused = function (reason) {
                if (done.holding.size) { done.rearm(); return; }
                // No display has it. One that has not answered yet may still, and displays on the relay cannot be
                // counted: the request stays open for the rest of its first eight seconds before the points go back.
                var left = FIRST_ANSWER - (Date.now() - done.sentAt);
                if (left <= 0 || (!done.relay && !done.unheard.size)) { done(false, reason); return; }
                done.reason = reason;
                done.wait(left);
            };
            done.session = streamID;
            done.unheard = new Set(overlayPeers());
            done.relay = relayOpen();
            done.holding = new Set();
            done.limit = limit || 75000;
            done.reason = '';
            done.going = new Set();
            done.until = 0;
            done.goBy = 0;
            done.sentAt = Date.now();
            pending.set(id, done);
            done.wait(FIRST_ANSWER);
            // 'Not sent' only ends it when there was no display to send to. Over the relay the request has gone
            // out even if its quick acknowledgement has not come back yet, so it keeps its eight seconds.
            function unsent() { if (!done.relay && !done.unheard.size) done(false, 'offline'); }
            Promise.resolve().then(function () { return sendTargetP2P({ overlayNinja: payload }, 'actions', { retry: false }); })
                .then(function (sent) { if (!sent) unsent(); }, unsent);
        });
    }
    // Tells a display that asked to go ahead.
    function sendGo(id, client) {
        Promise.resolve().then(function () {
            return sendTargetP2P({ overlayNinja: { actionType: 'command_control', op: 'go', id: id, client: client } }, 'actions', { retry: false });
        }).catch(function () {});
    }
    function settle(packet, peer) {
        var client = typeof packet.client === 'string' ? packet.client.slice(0, 80) : '';
        var done = pending.get(packet.id);
        if (!done) {
            // Already started on another display, so it is paid for: this display may play it as well.
            // Anything else that is no longer open here gets no answer, and the display drops it.
            var before = played.get(packet.id);
            if (packet.ready === true && before && before.session === streamID && Date.now() - before.at < 120000) sendGo(packet.id, client);
            return;
        }
        if (done.session !== streamID) return;
        var display = peer ? 'peer:' + peer : 'relay:' + client;
        if (peer) done.unheard.delete(peer);
        if (packet.success === true) { done(true); return; }
        if (packet.ready === true) {
            // The display is about to start and asks first. It is told to go only while the points are still
            // held here, so nothing starts after they have been returned.
            done.holding.add(display);
            done.going.add(display);
            done.goBy = Date.now() + GO_ANSWER;
            done.rearm();
            sendGo(packet.id, client);
            return;
        }
        if (packet.queued === true) {
            // A display has it in line. What is ahead of it may take a while, so the wait is longer.
            done.until = Math.max(done.until, Date.now() + done.limit);
            done.holding.add(display);
            done.rearm();
            return;
        }
        // This display will not play it (its scene was switched away, say). Any other display that has it
        // in line, or was told to go, still can.
        done.holding.delete(display);
        done.going.delete(display);
        done.refused(typeof packet.reason === 'string' ? packet.reason.slice(0, 20) : 'failed');
    }
    // A display's answer over the peer connection.
    function receipt(packet, uuid) {
        if (!packet || typeof packet.id !== 'string' || !uuid || peers()[uuid] !== 'actions') return;
        settle(packet, uuid);
    }
    // The same answer from a display that is connected through the relay server.
    function relay(packet) {
        if (!packet || packet.action !== 'commandReceipt') return false;
        if (!isExtensionOn || settings.disablehost || typeof packet.id !== 'string') return true;
        settle(packet);
        return true;
    }
    // Posts the command into one chat tab, and waits to learn whether that chat took it. It is proven
    // when the chat's source says it sent it, or when the posting account's own copy shows up there.
    // Identical words that prove nothing are counted apart, as 'presumed'. When points depend on the
    // post (needProof), the wait for proof runs its full length whatever else turns up meanwhile.
    async function postOne(tab, text, result, needProof, platform, version, sourceReply) {
        result.tabs++;
        var normalized = norm(text), url = chatCommandChatUrl(tab.url);
        var record = { tab: tab.id, url: url, text: normalized, raw: text, key: String(tab.id) + '\n' + url + '\n' + normalized, needProof: needProof === true,
            began: false, beganAt: 0, settled: false, ok: false, sent: false, back: false, presumed: false, proved: false, gone: false,
            late: false, lateUntil: 0, ambiguous: false, candidate: null, tracked: null, prove: null, hint: null, waiters: [] };
        var proved = new Promise(function (resolve) { record.prove = resolve; });
        var hinted = new Promise(function (resolve) { record.hint = resolve; });
        // It waits here if an identical post to that chat is still unproven. A turn that never comes posts nothing.
        if (!(await turn(tab, platform, record))) return;
        var outcome = 'skipped', timer, timedOut = false;
        try {
            // The sender calls back at the moment the post can first appear in that chat. An identical
            // message seen before then cannot be this post.
            if (version === pauseVersion && !state.config.paused) {
                var deadline = new Promise(function (resolve) {
                    timer = setTimeout(function () { timedOut = true; resolve('timeout'); }, SEND_TIMEOUT);
                });
                var send = postChatCommandToTab(tab, text, function () {
                    if (timedOut) return;
                    record.began = true;
                    record.beganAt = Date.now();
                    // A repeat already sent inside the late window stays ambiguous until its own sender
                    // answers. Only the original deadline can admit a repeat, so this never rolls forward.
                    posted.forEach(function (older) {
                        if (older.late && older.key === record.key && record.beganAt < older.beganAt + LATE_COPY) {
                            older.lateUntil = Math.max(older.lateUntil, record.beganAt + SEND_TIMEOUT);
                        }
                    });
                }, async function () {
                    return !timedOut && await isCurrentChatCommandTarget(tab, platform, sourceReply) && !timedOut && version === pauseVersion && !state.config.paused;
                }, { deadline: deadline, sourceReply: sourceReply, onTracked: function (entry) {
                    record.tracked = entry;
                    if (record.gone || record.late) clearReplyRecord(record);
                } });
                outcome = await Promise.race([send, deadline]);
            }
        } catch (error) {
            outcome = 'failed';
            console.warn('Chat command post failed:', error);
        } finally {
            clearTimeout(timer);
        }
        record.ok = outcome === 'sent' || outcome === 'typed' || (timedOut && record.began);
        record.settled = true;
        // Messages held until the sender answered are looked at again now.
        record.waiters.splice(0).forEach(function (look) { look(); });
        if (!record.ok) {
            // The sender says nothing was posted. That stands, whatever turned up in the chat meanwhile,
            // and with the held messages dealt with there is nothing left to remember.
            forget(record);
            return;
        }
        // After refunding, keep the original send only until its own late-copy deadline. If two sends
        // shared one possible copy, let a second copy arrive or this deadline pass before posting again.
        var end = sleep(Math.max(0, WAIT_COPY - (Date.now() - record.beganAt))).then(function () {
            if (!record.gone) {
                record.late = true;
                record.lateUntil = record.beganAt + LATE_COPY;
                clearReplyRecord(record);
                advance(record.key);
                expireLate(record);
            }
            return '';
        });
        // The source's own word is enough, so nothing waits on the copy, and the next identical post may go.
        if (outcome === 'sent') { record.sent = true; advance(record.key); result.confirm(); return; }
        await Promise.race(needProof ? [proved, end] : [proved, hinted, end]);
        if (timedOut) result.unsure++;
        else if (record.proved) result.confirm();
        else if (record.presumed) result.presumed++;
        else result.unsure++;
    }
    function postText(text, platform) {
        var out = typeof limitMessageForPlatform === 'function' ? limitMessageForPlatform(text, platform) : text;
        if (settings.limitcharactersstate && typeof limitString === 'function') out = limitString(out, Number(settings.limitcharacters && settings.limitcharacters.numbersetting) || 200);
        return out;
    }
    async function postReply(entry, type, text, result, needProof, version) {
        if (!entry.tabUrl || entry.sourceTabId === undefined || entry.sourceTabId === null) return;
        var source = await currentChatCommandTab({ id: entry.sourceTabId, url: entry.tabUrl });
        if (source) await postOne(source, postText(text, type), result, needProof, type, version, true);
    }
    // Replies go to the originating chat. Forwarding posts the command to the group's other chats.
    async function postActions(g, c, entry, message, targets, replyText, needProof, version, onConfirmed) {
        var text = core.forwardText(g, c, entry.rest), result = { tabs: 0, confirmed: 0, presumed: 0, unsure: 0 };
        result.confirm = function () {
            result.confirmed++;
            if (onConfirmed) onConfirmed(result);
        };
        if (typeof getChatCommandPostTabs !== 'function' || typeof postChatCommandToTab !== 'function') return result;
        var replying = replyText && postReply(entry, message.type, replyText, result, needProof, version).catch(function (error) { console.warn('Chat command reply failed:', error); });
        for (var i = 0; i < targets.length; i++) {
            if (version !== pauseVersion || state.config.paused) break;
            var tabs = [];
            try { tabs = await getChatCommandPostTabs(targets[i], message.tid, entry.tabUrl); } catch (error) { console.warn('Chat command tabs failed:', error); }
            // Shortened here the way the sender would shorten it, so the post that comes back is recognised.
            var out = postText(text, targets[i]);
            var platform = targets[i];
            if (version !== pauseVersion || state.config.paused) break;
            await Promise.all(tabs.map(function (tab) { return postOne(tab, out, result, needProof, platform, version); }));
        }
        if (replying) await replying;
        return result;
    }
    // Points Actions runs separately, during message storage. Leave it in charge of its own words,
    // even if an action was added or switched back on after this trigger was saved.
    async function manualConflict(names) {
        var active = await window.pointsActions.getCommands();
        return names.find(function (name) {
            return name === state.config.menu || BUILT_IN.indexOf(name) !== -1 ||
                /^!(ticket|guess|answer|bet|spin|slots|duel|accept|decline)$/.test(name) ||
                active.some(function (action) { return action.commandName.toLowerCase() === name; });
        });
    }
    function occupied(word) { return fail(word + ' is already used by another command.'); }
    async function receiptKey(id) {
        if (id.length <= 600) return id;
        var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
        return 'command-sha256-' + Array.from(new Uint8Array(digest), function (byte) { return byte.toString(16).padStart(2, '0'); }).join('');
    }
    async function execute(entry, message) {
        if (!isExtensionOn || !state.ready || state.config.paused || !message.chatname) return;
        var version = pauseVersion;
        if (entry.menu) { sendMenu(entry, message); return; }
        var g = groupById(entry.group), c = g && g.commands.find(function (item) { return item.id === entry.command; });
        if (!g || !c || !g.on || !c.on || !!entry.manual !== !!c.manual) return;
        if (c.manual) {
            if (message.history || message.replay || message.reload || message.reflection || (message.meta && message.meta.economyTest)) return;
            if (entry.spent || await manualConflict([entry.word])) { note(message, c, 'occupied'); return; }
        }
        var now = Date.now(), type = String(message.type).toLowerCase();
        // After a long quiet spell the next command starts a new stream's counts.
        if (lastUse && now - lastUse > 6 * 3600000) gate.resetCounts();
        lastUse = now;
        var nativeId = message.meta && message.meta.messageId;
        // Sources such as Twitch put their native ID directly in id. The host's numeric capture counter is local to one run.
        if (nativeId === undefined || nativeId === null || nativeId === '') {
            nativeId = typeof message.id === 'string' && message.id.length >= 16 ? message.id : null;
        }
        if (nativeId !== null) {
            var once = type + ':' + nativeId + ':' + c.id;
            prune(handled, now);
            if (handled.has(once)) return;
            if (handled.size >= 1000) handled.delete(handled.keys().next().value);
            handled.set(once, now + 600000);
        }
        var who = core.role(message), host = who === 'host', viewer = (type + ':' + (message.userid || message.username || message.chatname)).toLowerCase();
        if (!core.allowed(g.who, message)) { note(message, c, 'role'); reply(message, viewer, refusal(c, 'role')); return; }
        var hold = gate.begin(g, viewer, now, { waits: host || who === 'mod', limits: host });
        if (!hold.ok) { note(message, c, hold.reason, hold.seconds ? String(hold.seconds) : ''); reply(message, viewer, refusal(c, hold.reason, hold.seconds)); return; }
        // Where it goes was settled when the message arrived. A change made since can only take a chat away.
        var wantsMedia = !c.manual && !!(c.sound || c.image), targets = (entry.sendTo || []).filter(function (target) { return target !== type && g.sendTo.indexOf(target) !== -1; });
        var replyText = c.reply && c.reply === entry.reply ? c.reply : '';
        if (!c.manual && !wantsMedia && !targets.length && !replyText) { hold.cancel(); return; }
        if (wantsMedia && overlayState() === 'off') { hold.cancel(); note(message, c, 'overlay', 'offline'); reply(message, viewer, refusal(c, 'overlay')); return; }
        var cost = host ? 0 : core.price(g, c), system = null, operationId = '', spent = false, done = false, failure = '', why = '';
        var runId = 'command-' + Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
        try {
            if (cost > 0 || c.manual) {
                if (cost && !pointsOn()) { hold.cancel(); note(message, c, 'pointsOff'); return; }
                await window.pointsSystemReady();
                system = window.pointsSystem;
                if (c.manual && nativeId === null && typeof giveawayMessageKey === 'function') nativeId = giveawayMessageKey(message);
                var manual = null;
                operationId = nativeId !== null ? 'command-' + JSON.stringify([type, nativeId, c.id]) : runId;
                if (c.manual) {
                    manual = { name: c.name, text: core.text(entry.rest, 500), rewardId: c.id, quantity: c.quantity };
                    if (nativeId !== null) {
                        // A new command with the same name must not charge the original chat message again.
                        var messageKey = 'command-' + JSON.stringify([type, nativeId]);
                        var prefix = 'redemption:' + messageKey.slice(0, -1) + ',';
                        manual.previous = IDBKeyRange.bound(prefix, prefix + '\uffff');
                        // Leave room for any valid command ID. A long ID has to be hashed without the command.
                        if (messageKey.length + 43 > 600) {
                            if (operationId.length > 600) manual.previous = 'redemption:' + await receiptKey(operationId);
                            operationId = messageKey;
                        }
                    }
                    if (cost && typeof giveawayMessageIdentity === 'function') {
                        var source = giveawayMessageIdentity(message);
                        if (source && source.length <= 600) manual.claimKey = SSNGiveawayService.sourceKey(source);
                    }
                }
                if (operationId.length > 600) operationId = await receiptKey(operationId);
                if (manual) {
                    // An Event Flow can delay a message while the operator edits its reward.
                    var current = lookup.get(entry.word);
                    if (!current || current.command !== c || current.group !== g || !core.listens(g, type) || cost > entry.price) {
                        hold.cancel();
                        return;
                    }
                }
                // Media waits for its display. Text may need to try each destination in turn before one confirms.
                var holdMs = wantsMedia ? 120000 : 45000 * Math.max(1, targets.length);
                var debit = c.manual ? await system.pointRedemption(message.chatname, message.type, cost, operationId, 'reserve', MANUAL_HOLD, manual)
                    : await system.spendPoints(message.chatname, message.type, cost, operationId, holdMs);
                if (debit.occupied) { hold.cancel(); note(message, c, 'occupied'); return; }
                if (debit.duplicate) { hold.cancel(); return; }
                if (!debit.success) {
                    hold.cancel();
                    if (debit.soldOut) {
                        note(message, c, 'soldOut');
                        reply(message, viewer, refusal(c, 'soldOut'));
                        return;
                    }
                    note(message, c, 'points', String(cost));
                    reply(message, viewer, refusal(c, 'points', cost, Math.max(0, Math.floor(Number(debit.available) || 0))));
                    return;
                }
                if (c.manual) {
                    done = true;
                    uses[c.id] = (uses[c.id] || 0) + 1;
                    later('uses');
                    if (cost && window.requestPointsLeaderboardBroadcast) window.requestPointsLeaderboardBroadcast('command', { immediate: true });
                    return;
                }
                spent = true;
            }
            var playing = wantsMedia ? deliver(media(g, c, message, runId)) : null;
            var onConfirmed, needProof = spent && !wantsMedia;
            var firstConfirmed = needProof && new Promise(function (resolve) { onConfirmed = resolve; });
            var posting = targets.length || replyText ? postActions(g, c, entry, message, targets, replyText, needProof, version, onConfirmed) : null;
            if (wantsMedia) {
                var shown;
                if (spent && posting) {
                    posting.catch(function (error) { console.warn('Chat command forwarding failed:', error); });
                    shown = await playing;
                } else {
                    shown = (await Promise.all([playing, posting]))[0];
                }
                if (!shown.ok) { failure = 'overlay'; why = shown.reason; }
            } else {
                // One proven post earns the charge. The other destinations still finish forwarding.
                var sent = await (needProof ? Promise.race([firstConfirmed, posting]) : posting);
                if (!sent.confirmed) {
                    if (sent.presumed) { if (spent) failure = 'unproven'; }
                    else failure = !sent.tabs ? 'nochat' : sent.unsure ? 'unconfirmed' : 'failed';
                }
            }
            if (!failure) {
                done = true;
                if (spent && system.pointRedemption && !(await system.pointRedemption(message.chatname, message.type, cost, operationId, 'complete')).success) {
                    // The held payment is returned on its own when its hold runs out.
                    note(message, c, 'unsettled');
                    return;
                }
                uses[c.id] = (uses[c.id] || 0) + 1;
                later('uses');
                note(message, c, wantsMedia ? 'played' : 'sent', cost ? String(cost) : '');
                if (spent && window.requestPointsLeaderboardBroadcast) window.requestPointsLeaderboardBroadcast('command', { immediate: true });
                return;
            }
        } catch (error) {
            console.warn('Chat command failed:', error);
            if (done) { note(message, c, 'unsettled'); return; }
            failure = failure || (wantsMedia ? 'overlay' : 'failed');
        }
        // Something was typed into a chat that never showed it, or showed it in a way that proves nothing:
        // the viewer keeps their wait, not their points.
        if (failure !== 'unconfirmed' && failure !== 'unproven') hold.cancel();
        if (spent) {
            try {
                await system.refundPoints(message.chatname, message.type, cost, operationId);
                if (failure === 'unproven') {
                    // It most likely went out, so it counts as a use and the viewer is not told it failed.
                    uses[c.id] = (uses[c.id] || 0) + 1;
                    later('uses');
                    note(message, c, 'unproven', String(cost));
                    return;
                }
                note(message, c, 'returned', failure);
                reply(message, viewer, refusal(c, 'returned'));
            } catch (refundError) {
                console.error('Chat command refund failed', refundError);
                note(message, c, 'refundFailed', String(cost));
            }
            return;
        }
        note(message, c, failure, why);
        if (failure === 'overlay') reply(message, viewer, refusal(c, 'overlay'));
    }

    // ---- the manager page ----------------------------------------------------
    function fail(message) { return { ok: false, error: message }; }
    async function chatTypes() {
        try { return typeof getPostableChatTypes === 'function' ? await getPostableChatTypes() : []; } catch (error) { return []; }
    }
    function defaultObsSource() {
        if (!isExtensionOn || typeof password === 'undefined' || password || settings.socketserver || settings.server === true || settings.server2 || settings.server3) return '';
        try {
            var source = core.defaultObsSource(localStorage.getItem('ssnViewerTriggerDefaultObs'), streamID);
            if (!source) return '';
            var params = new URL(source).searchParams;
            var language = settings.translationlanguage && settings.translationlanguage.optionsetting;
            if (language && params.get('ln') !== language) return '';
            if (params.has('v')) {
                var manifest = chrome.runtime.getManifest();
                if (manifest && params.get('v') !== manifest.version) return '';
            }
            // Settings can be imported while the popup is closed.
            var customized = Object.keys(settings).some(function (key) {
                var entry = settings[key];
                return entry && (entry.both || entry.param18 || entry.textparam18 || entry.optionparam18);
            });
            return customized ? '' : source;
        } catch (_) { return ''; }
    }
    async function snapshot() {
        var starters = {};
        core.starters.forEach(function (s) {
            var hit = lookup.get(s.name);
            if (hit) starters[s.name] = { group: hit.group.id, id: hit.command.id, media: !hit.command.manual && !!(hit.command.sound || hit.command.image) };
        });
        return { config: state.config, groups: state.groups.map(summary), total: total(), limits: core.LIMITS, starters: starters, canReply: true, canManual: true, canLimitRewards: true, revision: revision,
            points: !!pointsOn(), overlay: overlayState(), canCopyObs: !!defaultObsSource(), chats: await chatTypes(), seen: seen.size, seq: activitySeq,
            allCommands: { twitch: !!settings.forwardcommands2twitch, kick: !!settings.forwardcommands2kick, youtube: !!settings.forwardcommands2youtube } };
    }
    function clash(wanted, ownId) {
        for (var i = 0; i < state.groups.length; i++) {
            for (var j = 0; j < state.groups[i].commands.length; j++) {
                var c = state.groups[i].commands[j];
                if (c.id === ownId) continue;
                for (var k = 0; k < wanted.length; k++) {
                    if (c.name === wanted[k] || c.also.indexOf(wanted[k]) !== -1) return { name: wanted[k], group: state.groups[i].name };
                }
            }
        }
        return null;
    }
    function pickIds(g, ids) {
        if (ids === 'all') return g.commands.slice();
        var wanted = new Set(Array.isArray(ids) ? ids : []);
        return g.commands.filter(function (c) { return wanted.has(c.id); });
    }
    function matches(c, q) {
        return c.name.indexOf(q) !== -1 || c.label.toLowerCase().indexOf(q) !== -1 || c.also.some(function (alias) { return alias.indexOf(q) !== -1; });
    }
    function writeGroups(groups, deleteId) {
        return new Promise(function (resolve, reject) {
            var tx = db.transaction('groups', 'readwrite');
            tx.oncomplete = resolve;
            tx.onabort = function () { reject(tx.error || new Error('Could not save commands.')); };
            var store = tx.objectStore('groups');
            groups.forEach(function (g) { store.put(g); });
            if (deleteId) store.delete(deleteId);
        });
    }
    async function replaceCommands(g, commands) {
        await writeGroups([Object.assign({}, g, { commands: commands })]);
        g.commands = commands;
        rebuild();
    }
    async function changeFound(value) {
        var q = core.text(value.q, 60).toLowerCase();
        if (!q || value.revision !== revision) return fail('Commands changed. Search again and review your selection.');
        var action = value.change, target = groupById(value.to);
        if (['on', 'off', 'move', 'delete', 'reply'].indexOf(action) === -1 || (action === 'move' && !target)) return fail('Choose a bulk action and destination.');
        if (action === 'reply' && typeof value.reply !== 'string') return fail('Enter the reply to use.');
        var replyText = core.text(value.reply, 500);
        var ids = new Set(Array.isArray(value.ids) ? value.ids : []);
        var copies = new Map(), moved = [], removed = [], count = 0;
        state.groups.forEach(function (g) {
            var commands = [], changed = false;
            g.commands.forEach(function (c) {
                var listed = ids.has(g.id + '/' + c.id);
                var selected = value.all === true ? !listed : listed;
                if (!selected || !matches(c, q) || (action === 'move' && g === target) || (action === 'on' && c.on) || (action === 'off' && !c.on) || (action === 'reply' && c.reply === replyText)) {
                    commands.push(c);
                } else {
                    changed = true;
                    count++;
                    if (action === 'move') moved.push(c);
                    else if (action === 'delete') removed.push(c);
                    else if (action === 'reply') commands.push(Object.assign({}, c, { reply: replyText }));
                    else commands.push(Object.assign({}, c, { on: action === 'on' }));
                }
            });
            if (changed) {
                copies.set(g, Object.assign({}, g, { commands: commands }));
            }
        });
        if (moved.length) {
            if (target.commands.length + moved.length > core.LIMITS.perGroup) return fail('That group is full.');
            copies.set(target, Object.assign({}, target, { commands: target.commands.concat(moved) }));
        }
        if (copies.size) {
            await writeGroups(Array.from(copies.values()));
            state.groups = state.groups.map(function (g) { return copies.get(g) || g; });
            removed.forEach(function (c) { delete uses[c.id]; });
            if (removed.length) later('uses');
            rebuild();
        }
        return { ok: true, changed: count };
    }
    async function enableStarter(value) {
        var dest = core.slugs([value.destination])[0];
        var starter = core.starters.find(function (s) { return s.name === value.starter; });
        var name = starter ? starter.name : core.name(value.name);
        var isReply = value.starter === 'reply', replyText = isReply ? core.text(value.reply, 500) : '';
        var manual = value.starter === 'manual';
        if (manual && (!name || !Number.isSafeInteger(value.cost) || value.cost < 0 || value.cost > 1000000)) return fail('Enter a command and a point price from 0 to 1000000.');
        if (manual && await manualConflict([name])) return occupied(name);
        if (isReply && (!name || !replyText)) return fail('Enter a command and the reply viewers should see.');
        if (!starter && !isReply && !manual && (value.starter !== 'forward' || !dest || !name)) return fail('Choose a command and the chat your bot reads.');
        if (taken.has(name)) return fail(name + ' is already listed. Find it to edit it.');
        var sendTo = value.starter === 'forward' ? [dest] : [];
        var groupName = manual ? core.text(value.groupName, 60) || 'Manual rewards' : isReply ? 'Chat replies' : starter ? 'Sounds' : 'Bot commands';
        var groupId = manual ? 'vtManual' : isReply ? 'vtReplies' : starter ? 'vtSounds' : 'vtBot' + dest.replace(/-/g, 'H').replace(/_/g, 'U');
        var prior = groupById(groupId);
        if (sendTo.length && !prior && state.groups.some(function (g) { return g.name === groupName; })) groupName += ' (' + dest + ')';
        if (prior && (prior.sendTo.join() !== sendTo.join() || !prior.on)) return fail('Open ' + prior.name + ' to add this command with its current settings.');
        if ((!prior && state.groups.length >= core.LIMITS.groups) || total() >= core.LIMITS.total || (prior && prior.commands.length >= core.LIMITS.perGroup)) return fail('The command list is full.');
        var g = prior || core.group({ id: groupId, name: groupName, sendTo: sendTo });
        if (!prior) g.order = state.groups.reduce(function (max, item) { return Math.max(max, item.order || 0); }, 0) + 1;
        var base = value.beta === true ? 'https://socialstream.ninja/beta/' : 'https://socialstream.ninja/';
        var cmd = core.command({ name: name, manual: manual, cost: manual ? value.cost : null, quantity: manual ? value.quantity : null,
            reply: replyText, sound: starter && starter.sound, image: starter && starter.picture ? base + starter.picture : '' });
        if (!cmd) return fail('Enter a whole quantity of zero or more.');
        g = Object.assign({}, g, { commands: g.commands.concat(cmd) });
        await writeGroups([g]);
        if (prior) state.groups[state.groups.indexOf(prior)] = g;
        else state.groups.push(g);
        if (seen.delete(name)) later('seen');
        rebuild();
        return { ok: true, group: summary(g), command: row(cmd) };
    }
    // Keep the IDs used by the wallet, along with the rules for requesting each reward.
    // A points backup never imports sounds, bot replies or forwarding destinations.
    function rewardGroup(g) {
        var group = { id: g.id, name: g.name, on: g.on, who: g.who, chats: g.chats, cost: g.cost,
            gap: g.gap, wait: g.wait, maxStream: g.maxStream, maxViewer: g.maxViewer, commands: [] };
        g.commands.forEach(function (c) {
            if (c.manual) group.commands.push({ id: c.id, name: c.name, also: c.also, label: c.label, cost: c.cost, quantity: c.quantity });
        });
        return group;
    }
    async function backupRewards() {
        await loading;
        if (!state.ready) throw new Error('Could not read manual rewards.');
        return state.groups.map(rewardGroup).filter(function (g) { return g.commands.length; });
    }
    function restoreRewards(groups, saveWallet) {
        return queueEdit(async function () {
            if (!state.ready) throw new Error('Could not open manual rewards.');
            var invalid = new Error('Invalid manual rewards in backup.');
            if (!Array.isArray(groups) || groups.length > core.LIMITS.groups) throw invalid;
            var ids = new Set(), names = new Set(taken), additions = [], count = total(), order = 0;
            state.groups.forEach(function (g) {
                ids.add(g.id);
                order = Math.max(order, g.order || 0);
                g.commands.forEach(function (c) { ids.add(c.id); });
            });
            groups.forEach(function (item) {
                if (!item || !core.validId(item.id) || !Array.isArray(item.commands) || !item.commands.length || item.commands.length > core.LIMITS.perGroup) throw invalid;
                var g = core.group(Object.assign({}, item, { sendTo: [], sendArgs: false }));
                // Defaults are fine for a new group, but a damaged backup must not drop a restriction or a price.
                if (['name', 'on', 'who', 'cost', 'gap', 'wait', 'maxStream', 'maxViewer'].some(function (key) { return g[key] !== item[key]; }) ||
                    JSON.stringify(g.chats) !== JSON.stringify(item.chats)) throw invalid;
                item.commands.forEach(function (row) {
                    if (!row || !core.validId(row.id)) throw invalid;
                    var c = core.command({ id: row.id, name: row.name, also: row.also, label: row.label,
                        cost: row.cost, quantity: row.quantity, manual: true, on: false });
                    if (!c || c.name !== row.name || c.cost !== row.cost || c.quantity !== row.quantity ||
                        JSON.stringify(c.also) !== JSON.stringify(row.also)) throw invalid;
                    g.commands.push(c);
                });
                var prior = groupById(g.id);
                // Recovery can resume after the commands were saved but before the wallet marker was cleared.
                if (prior && JSON.stringify(rewardGroup(prior)) === JSON.stringify(rewardGroup(g))) return;
                if (ids.has(g.id)) throw new Error('The backup conflicts with an existing command group. Use a fresh host.');
                ids.add(g.id);
                g.commands.forEach(function (c) {
                    if (ids.has(c.id)) throw invalid;
                    ids.add(c.id);
                    [c.name].concat(c.also).forEach(function (name) {
                        if (names.has(name)) throw new Error(name + ' is already listed. Use a fresh host.');
                        names.add(name);
                    });
                });
                count += g.commands.length;
                if (count > core.LIMITS.total || state.groups.length + additions.length >= core.LIMITS.groups) throw invalid;
                g.order = ++order;
                additions.push(g);
            });
            var result = saveWallet && await saveWallet();
            if (additions.length) {
                try { await writeGroups(additions); }
                catch (error) { throw new Error('Points recovered. Restart SSN to retry restoring manual rewards.'); }
                if (result) result.rewards = count - total();
                state.groups = state.groups.concat(additions);
                manualHost = core.makeId('m');
                rebuild();
            }
            return result;
        });
    }
    // Group changes from two open dashboards must see each other's committed edits.
    function queueEdit(work) {
        var result = editQueue.then(work);
        editQueue = result.catch(function () {});
        return result;
    }
    function handle(value) {
        if (value && ['enableStarter', 'changeFound', 'saveGroup', 'deleteGroup', 'moveGroup', 'addCommands', 'saveCommand', 'setCommands', 'moveCommands', 'deleteCommands'].indexOf(value.op) !== -1) {
            return queueEdit(function () { return handleRequest(value); });
        }
        return handleRequest(value);
    }
    // Read the wallet only when the open page needs a fresh list. Decisions use the original
    // receipt, even after a rename, price change or deletion of the command.
    async function manualRequests(previous, page) {
        await window.pointsSystemReady();
        var system = window.pointsSystem, version = manualHost + ':' + (system.manualRevision || 0);
        if (previous === version) return {};
        // Other open managers need the new limits only when an operator edits stock.
        var quantities;
        if (previous.split(':')[0] !== manualHost) {
            quantities = Object.create(null);
            state.groups.forEach(function (g) {
                g.commands.forEach(function (c) { if (c.manual && c.quantity != null) quantities[c.id] = c.quantity; });
            });
        }
        var claimed = Object.create(null);
        var requests = system.manualRevision ? (await system.pendingRedemptions(null, claimed)).filter(function (r) { return r.manual && r.expiresAt > Date.now(); }) : [];
        requests.sort(function (a, b) { return a.expiresAt - b.expiresAt; });
        var size = 20, last = Math.max(0, Math.ceil(requests.length / size) - 1);
        page = core.number(page, 0, 0, last);
        return { manualVersion: version, quantities: quantities, claimed: claimed, page: page, last: last, waiting: requests.length, requests: requests.slice(page * size, (page + 1) * size).map(function (r) {
            return { id: r.id, viewer: r.username, chat: r.type, amount: r.amount, name: r.manual.name, text: r.manual.text, expires: r.expiresAt };
        }) };
    }
    async function settleRequest(value) {
        if (typeof value.id !== 'string' || !value.id.startsWith('redemption:command-') ||
            (value.action !== 'complete' && value.action !== 'refund')) return fail('Invalid reward.');
        await window.pointsSystemReady();
        var system = window.pointsSystem, receipt = (await system.pendingRedemptions(value.id))[0];
        if (!receipt || !receipt.manual) return { ok: true, settled: false };
        var result = await system.pointRedemption(receipt.username, receipt.type, receipt.amount, value.id.slice(11), value.action, undefined, receipt.manual);
        if (result.duplicate) return { ok: true, settled: false };
        note({ chatname: receipt.username, type: receipt.type }, receipt.manual, result.action === 'complete' ? 'completed' : receipt.amount ? 'refunded' : 'dismissed');
        if (receipt.amount && window.requestPointsLeaderboardBroadcast) window.requestPointsLeaderboardBroadcast('command', { immediate: true });
        return { ok: true, settled: result.action };
    }
    async function handleRequest(value) {
        await loading;
        if (!state.ready) return fail('Viewer Triggers could not open its storage.');
        value = value && typeof value === 'object' ? value : {};
        // The list as this request found it. A page that sees its own edit take it from there to the
        // next revision knows nothing else changed in between.
        var g, list, changed, was = revision;
        switch (value.op) {
            case 'state':
                return { ok: true, snapshot: await snapshot() };
            case 'defaultObsSource':
                return { ok: true, source: value.session === streamID ? defaultObsSource() : '' };
            case 'status':
                var since = Number(value.since) || 0;
                var manual = typeof value.manualVersion === 'string' ? await manualRequests(value.manualVersion, value.manualPage) : {};
                return Object.assign({ ok: true, paused: state.config.paused, overlay: overlayState(), canCopyObs: !!defaultObsSource(), points: !!pointsOn(), seen: seen.size, seq: activitySeq,
                    activity: activity.filter(function (item) { return item.seq > since; }) }, manual);
            case 'settleManual': return settleRequest(value);
            case 'commands':
                g = groupById(value.group);
                if (!g) return fail('That group is gone.');
                var offset = core.number(value.offset, 0, 0, core.LIMITS.perGroup), limit = core.number(value.limit, 100, 1, 100);
                return { ok: true, group: g.id, offset: offset, total: g.commands.length, commands: g.commands.slice(offset, offset + limit).map(row) };
            case 'find':
                var q = core.text(value.q, 60).toLowerCase(), found = [], count = 0;
                var start = core.number(value.offset, 0, 0, core.LIMITS.total), size = core.number(value.limit, 60, 1, 60);
                if (q) state.groups.forEach(function (item) {
                    item.commands.forEach(function (c) {
                        if (!matches(c, q)) return;
                        if (count >= start && found.length < size) found.push({ group: item.id, command: row(c) });
                        count++;
                    });
                });
                return { ok: true, q: q, found: found, total: count, revision: revision };
            case 'enableStarter': return enableStarter(value);
            case 'changeFound': return changeFound(value);
            case 'check':
                // Which of these names are already listed, so a paste can be previewed before it is added.
                var asked = (Array.isArray(value.names) ? value.names : []).slice(0, 2000);
                return { ok: true, taken: asked.filter(function (item) { return typeof item === 'string' && taken.has(item); }), room: core.LIMITS.total - total() };
            case 'saveGroup':
                g = value.id ? groupById(value.id) : null;
                if (value.id && !g) return fail('That group is gone.');
                if (!g && state.groups.length >= core.LIMITS.groups) return fail('That is the most groups this page keeps.');
                var cleaned = core.group(value.group, g || {});
                if (g) {
                    cleaned.order = g.order;
                } else {
                    cleaned.order = state.groups.reduce(function (max, item) { return Math.max(max, item.order || 0); }, 0) + 1;
                    cleaned.commands = [];
                }
                await writeGroups([cleaned]);
                if (g) state.groups[state.groups.indexOf(g)] = cleaned;
                else state.groups.push(cleaned);
                rebuild();
                return { ok: true, group: summary(cleaned) };
            case 'deleteGroup':
                g = groupById(value.id);
                if (!g) return { ok: true };
                await writeGroups([], g.id);
                state.groups.splice(state.groups.indexOf(g), 1);
                g.commands.forEach(function (c) { delete uses[c.id]; });
                gate.forget(g.id);
                rebuild();
                later('uses');
                return { ok: true };
            case 'moveGroup':
                g = groupById(value.id);
                if (!g) return fail('That group is gone.');
                var from = state.groups.indexOf(g), to = Math.max(0, Math.min(state.groups.length - 1, from + (value.by < 0 ? -1 : 1)));
                if (from !== to) {
                    var reordered = state.groups.slice();
                    reordered.splice(from, 1);
                    reordered.splice(to, 0, g);
                    reordered = reordered.map(function (item, position) { return Object.assign({}, item, { order: position + 1 }); });
                    await writeGroups(reordered);
                    state.groups = reordered;
                    rebuild();
                }
                return { ok: true, order: state.groups.map(function (item) { return item.id; }) };
            case 'addCommands':
                g = groupById(value.group);
                if (!g) return fail('That group is gone.');
                list = Array.isArray(value.commands) ? value.commands.slice(0, core.LIMITS.batch) : [];
                var added = [], skipped = [], room = Math.min(core.LIMITS.perGroup - g.commands.length, core.LIMITS.total - total());
                var names = new Set(taken);
                list.forEach(function (item) {
                    var c = core.command(item, {});
                    if (!c) { skipped.push(core.text(item && item.name, 40)); return; }
                    c.also = c.also.filter(function (extra) { return !names.has(extra); });
                    // Sounds added in bulk get a number when their name is already used.
                    if (value.rename === true && names.has(c.name)) c.name = core.unique(c.name, names);
                    if (names.has(c.name) || added.length >= room) { skipped.push(c.name); return; }
                    names.add(c.name);
                    c.also.forEach(function (extra) { names.add(extra); });
                    added.push(c);
                });
                for (var manualCommand of added) {
                    if (!manualCommand.manual) continue;
                    var conflict = await manualConflict([manualCommand.name].concat(manualCommand.also));
                    if (conflict) return occupied(conflict);
                }
                if (added.length) {
                    await replaceCommands(g, g.commands.concat(added));
                    added.forEach(function (c) { if (seen.delete(c.name)) later('seen'); });
                }
                return { ok: true, added: added.map(row), skipped: skipped, total: g.commands.length, full: added.length >= room && list.length > added.length };
            case 'saveCommand':
                g = groupById(value.group);
                var prior = g && g.commands.find(function (c) { return c.id === value.id; });
                if (!prior) return fail('That command is gone.');
                var next = core.command(value.command, prior);
                if (!next && value.command && value.command.quantity != null) return fail('Enter a whole quantity of zero or more.');
                if (!next) return fail('Use a name like !roar.');
                var busy = clash([next.name].concat(next.also), prior.id);
                if (busy) return fail(busy.name + ' is already in ' + busy.group + '.');
                if (next.manual && next.on) {
                    var blocked = await manualConflict([next.name].concat(next.also));
                    if (blocked) return occupied(blocked);
                }
                var commands = g.commands.slice();
                commands[commands.indexOf(prior)] = next;
                await replaceCommands(g, commands);
                if (prior.quantity !== next.quantity) manualHost = core.makeId('m');
                return { ok: true, command: row(next), group: summary(g), was: was, revision: revision };
            case 'setCommands':
                g = groupById(value.group);
                if (!g) return fail('That group is gone.');
                var patch = value.patch && typeof value.patch === 'object' ? value.patch : {}, allowed = {};
                if (typeof patch.on === 'boolean') allowed.on = patch.on;
                if ('cost' in patch) allowed.cost = patch.cost;
                if (typeof patch.reply === 'string') allowed.reply = patch.reply;
                changed = pickIds(g, value.ids);
                if (changed.length) {
                    var selected = new Set(changed);
                    await replaceCommands(g, g.commands.map(function (c) { return selected.has(c) ? core.command(allowed, c) : c; }));
                }
                return { ok: true, changed: changed.length };
            case 'moveCommands':
                g = groupById(value.from);
                var target = groupById(value.to);
                if (!g || !target || g === target) return fail('Pick another group.');
                changed = pickIds(g, value.ids);
                if (target.commands.length + changed.length > core.LIMITS.perGroup) return fail('That group is full.');
                if (changed.length) {
                    var moving = new Set(changed);
                    var remaining = g.commands.filter(function (c) { return !moving.has(c); });
                    var combined = target.commands.concat(changed);
                    await writeGroups([Object.assign({}, g, { commands: remaining }), Object.assign({}, target, { commands: combined })]);
                    g.commands = remaining;
                    target.commands = combined;
                    rebuild();
                }
                return { ok: true, moved: changed.length };
            case 'deleteCommands':
                g = groupById(value.group);
                if (!g) return { ok: true, removed: 0 };
                changed = pickIds(g, value.ids);
                if (changed.length) {
                    var removing = new Set(changed);
                    await replaceCommands(g, g.commands.filter(function (c) { return !removing.has(c); }));
                    changed.forEach(function (c) { delete uses[c.id]; });
                    later('uses');
                }
                return { ok: true, removed: changed.length, was: was, revision: revision };
            case 'config':
                state.config = core.config(value.config, state.config);
                if (value.config && value.config.paused === true) {
                    pauseVersion++;
                    lines.forEach(function (line) { line.forEach(function (entry) { entry.cancel(); }); });
                    lines.clear();
                }
                await saveMeta('config', state.config);
                return { ok: true, config: state.config };
            case 'seen':
                return { ok: true, seen: Array.from(seen).map(function (item) { return { name: item[0], count: item[1].count, last: item[1].last, chats: item[1].chats }; })
                    .sort(function (a, b) { return b.count - a.count || b.last - a.last; }).slice(0, 150) };
            case 'hideSeen':
                (Array.isArray(value.names) ? value.names : []).slice(0, 300).forEach(function (item) {
                    if (typeof item !== 'string' || !seen.delete(item)) return;
                    if (ignored.size >= 1000) ignored.delete(ignored.values().next().value);
                    ignored.add(item);
                });
                later('seen');
                later('ignored');
                return { ok: true, seen: seen.size };
            case 'resetCounts':
                gate.resetCounts();
                return { ok: true };
            case 'control':
                if (value.do === 'skip' || value.do === 'stop') {
                    return { ok: true, sent: await sendTargetP2P({ overlayNinja: { actionType: 'command_control', op: value.do } }, 'actions', { retry: false }) };
                }
                if (value.do === 'test') {
                    g = groupById(value.group);
                    var chosen = g && g.commands.find(function (c) { return c.id === value.id; });
                    if (!chosen) return fail('That command is gone.');
                    if (!chosen.sound && !chosen.image) return fail('This command has no sound or picture to test.');
                    if (overlayState() === 'off') return { ok: true, played: false, reason: 'offline', overlay: 'off' };
                    var testId = 'command-test-' + Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-');
                    // A test does not wait in line: it plays at once, and the page is answered within ten seconds.
                    var trial = media(g, chosen, { chatname: 'Test' }, testId);
                    trial.overlap = true;
                    var tried = await deliver(trial, 10000);
                    return { ok: true, played: tried.ok, reason: tried.reason, overlay: overlayState() };
                }
                return fail('Unknown control.');
            case 'allCommands':
                // The older "forward every !command" switch for one chat site.
                var key = { twitch: 'forwardcommands2twitch', kick: 'forwardcommands2kick', youtube: 'forwardcommands2youtube' }[value.chat];
                if (!key) return fail('Unknown chat.');
                if (value.on === true) settings[key] = { setting: true }; else delete settings[key];
                chrome.storage.local.set({ settings: settings });
                return { ok: true, chat: value.chat, on: value.on === true };
            default:
                return fail('Unknown request.');
        }
    }

    window.ssnCommands = { claim: claim, run: run, markSpent: markSpent, hidden: hidden, returned: returned, copy: copy, retainTabs: retainTabs, receipt: receipt, relay: relay, handle: handle,
        backupRewards: backupRewards, restoreRewards: restoreRewards, ready: function () { return loading; } };
    if (window.pointsSystem && window.pointsSystem.resumeRewards) loading = window.pointsSystem.resumeRewards();
})();
