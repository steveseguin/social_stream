(function (root) {
    'use strict';
    // Chat Commands: the rules shared by the host, the manager page and the tests.
    // A command is the first word of a chat message. Commands live in groups, and a
    // group's settings apply to every command in it.
    var LIMITS = { groups: 200, perGroup: 5000, total: 20000, name: 40, also: 10, chats: 40, batch: 60 };
    var WHO = ['everyone', 'members', 'vips', 'mods'];
    var starters = [
        { name: '!airhorn', sound: { name: 'Arena horn', url: './audio/catalog/sfx-arena-horn.mp3' } },
        { name: '!celebrate', sound: { name: 'Applause', url: './audio/alerts/applause.wav' }, picture: 'media/celebrate.gif' }
    ];
    var LETTER = /[\p{L}\p{N}]/u;

    function number(value, fallback, min, max) {
        var n = Math.round(Number(value));
        return value === '' || value === null || value === undefined || !Number.isFinite(n) ? fallback : Math.max(min, Math.min(max, n));
    }
    function text(value, max) {
        return String(value === null || value === undefined ? '' : value).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
    }
    function makeId(prefix) {
        var parts = root.crypto && root.crypto.getRandomValues ? Array.from(root.crypto.getRandomValues(new Uint32Array(2))) : [Math.floor(Math.random() * 4294967296), Math.floor(Math.random() * 4294967296)];
        return prefix + parts.map(function (n) { return n.toString(36); }).join('');
    }
    function validId(value) { return typeof value === 'string' && /^[a-z0-9]{2,40}$/i.test(value); }

    // "roar" and "!roar" are the same command. Another first symbol is kept as typed.
    // A leading "/" or "." is refused: chat sites read those as their own commands.
    function name(value) {
        var word = String(value === null || value === undefined ? '' : value).trim().split(/\s+/)[0] || '';
        word = word.replace(/[\u0000-\u001f\u007f]/g, '').toLowerCase();
        if (!word || /[<>&"'`\\]/.test(word) || /^[\/.]/.test(word)) return '';
        if (/^[\p{L}\p{N}]/u.test(word)) word = '!' + word;
        if (word.length < 2 || word.length > LIMITS.name || !LETTER.test(word)) return '';
        return word;
    }
    // Pull command names out of anything pasted: a plain list, a bot's export, a web page.
    function extract(input) {
        var source = String(input || ''), found = [], seen = {};
        function add(word) {
            var clean = name(word);
            if (clean && !seen[clean]) { seen[clean] = true; found.push(clean); }
        }
        var marked = /(^|[^\p{L}\p{N}!])(![\p{L}\p{N}][\p{L}\p{N}_\-]{0,38})/gu, match;
        while ((match = marked.exec(source))) add(match[2]);
        if (!found.length) {
            source.split(/[\n\r,;|\t]+/).forEach(function (item) {
                item = item.trim().replace(/^["'([{]+|["')\]}.:]+$/g, '');
                if (item && item.split(/\s+/).length <= 2) add(item);
            });
        }
        return found;
    }
    // "Dragon Roar" becomes "!dragonroar".
    function nameFromTitle(title) {
        var base = String(title || '').toLowerCase();
        if (base.normalize) base = base.normalize('NFKD').replace(/[̀-ͯ]/g, '');
        base = base.replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 30);
        return base ? '!' + base : '';
    }
    function unique(wanted, taken) {
        if (!wanted) return '';
        var candidate = wanted, count = 1;
        while (taken.has(candidate)) { count++; candidate = wanted.slice(0, LIMITS.name - String(count).length) + count; }
        return candidate;
    }
    // A packaged sound, or a file on the web.
    function mediaUrl(value) {
        var url = String(value === null || value === undefined ? '' : value).trim();
        if (!url || url.length > 2000) return '';
        if (/^\.\/audio\/[A-Za-z0-9_\-.\/]+$/.test(url) && url.indexOf('..') === -1) return url;
        return /^https:\/\/[^\s<>"'`]+$/i.test(url) ? url : '';
    }
    function slugs(list) {
        var out = [];
        (Array.isArray(list) ? list : []).forEach(function (item) {
            item = String(item || '').trim().toLowerCase();
            if (/^[a-z0-9_\-]{1,32}$/.test(item) && out.indexOf(item) === -1 && out.length < LIMITS.chats) out.push(item);
        });
        return out;
    }
    function command(input, prior) {
        input = input && typeof input === 'object' ? input : {};
        prior = prior || {};
        function pick(key) { return key in input ? input[key] : prior[key]; }
        var own = name(pick('name'));
        if (!own) return null;
        var also = [];
        (Array.isArray(pick('also')) ? pick('also') : []).forEach(function (item) {
            item = name(item);
            if (item && item !== own && also.indexOf(item) === -1 && also.length < LIMITS.also) also.push(item);
        });
        var sound = pick('sound'), soundUrl = mediaUrl(sound && typeof sound === 'object' ? sound.url : sound);
        var cost = pick('cost');
        var quantity = pick('quantity');
        if (quantity != null && (!Number.isSafeInteger(quantity) || quantity < 0)) return null;
        return {
            id: validId(prior.id) ? prior.id : validId(input.id) ? input.id : makeId('c'),
            name: own,
            on: pick('on') !== false,
            also: also,
            manual: pick('manual') === true,
            quantity: quantity == null ? null : quantity,
            label: text(pick('label'), 80),
            reply: text(pick('reply'), 500),
            sound: soundUrl ? { url: soundUrl, name: text(sound && typeof sound === 'object' ? sound.name : '', 80) } : null,
            image: (function (url) { url = mediaUrl(url); return /^https:/i.test(url) ? url : ''; })(pick('image')),
            cost: cost === null || cost === undefined || cost === '' ? null : number(cost, null, 0, 1000000)
        };
    }
    function group(input, prior) {
        input = input && typeof input === 'object' ? input : {};
        prior = prior || {};
        function pick(key) { return key in input ? input[key] : prior[key]; }
        var who = String(pick('who') || 'everyone');
        return {
            id: validId(prior.id) ? prior.id : validId(input.id) ? input.id : makeId('g'),
            name: text(pick('name'), 60) || 'Commands',
            on: pick('on') !== false,
            chats: slugs(pick('chats')),
            who: WHO.indexOf(who) === -1 ? 'everyone' : who,
            cost: number(pick('cost'), 0, 0, 1000000),
            gap: number(pick('gap'), 0, 0, 3600),
            wait: number(pick('wait'), 0, 0, 86400),
            maxStream: number(pick('maxStream'), 0, 0, 1000000),
            maxViewer: number(pick('maxViewer'), 0, 0, 1000000),
            sendTo: slugs(pick('sendTo')),
            sendArgs: pick('sendArgs') === true,
            volume: number(pick('volume'), 70, 0, 100),
            overlap: pick('overlap') === true,
            showFor: number(pick('showFor'), 5, 1, 60),
            commands: Array.isArray(prior.commands) ? prior.commands : []
        };
    }
    function config(input, prior) {
        input = input && typeof input === 'object' ? input : {};
        prior = prior || {};
        function pick(key) { return key in input ? input[key] : prior[key]; }
        var menu = pick('menu');
        return {
            paused: pick('paused') === true,
            replies: pick('replies') !== false,
            menu: menu === '' || menu === false ? '' : name(menu === undefined || menu === null ? '!commands' : menu)
        };
    }
    // Every name and extra name, pointing at its group and command. The first one listed wins.
    function index(groups) {
        var map = new Map();
        (groups || []).forEach(function (g) {
            (g.commands || []).forEach(function (c) {
                [c.name].concat(c.also || []).forEach(function (key) {
                    if (key && !map.has(key)) map.set(key, { group: g, command: c });
                });
            });
        });
        return map;
    }
    function names(groups) {
        var set = new Set();
        (groups || []).forEach(function (g) {
            (g.commands || []).forEach(function (c) {
                set.add(c.name);
                (c.also || []).forEach(function (key) { set.add(key); });
            });
        });
        return set;
    }
    function parse(message) {
        var match = String(message === null || message === undefined ? '' : message).trim().match(/^(\S+)(?:\s+([\s\S]*))?$/);
        return match ? { word: match[1].toLowerCase(), rest: (match[2] || '').trim() } : null;
    }
    function listens(g, type) {
        if (!g.chats || !g.chats.length) return true;
        type = String(type || '').toLowerCase();
        return g.chats.indexOf(type) !== -1 || (type === 'youtubeshorts' && g.chats.indexOf('youtube') !== -1);
    }
    function role(message) {
        if (!message) return 'viewer';
        if (message.host || message.admin) return 'host';
        if (message.mod) return 'mod';
        if (message.vip) return 'vip';
        if (message.membership || message.hasMembership) return 'member';
        return 'viewer';
    }
    function allowed(who, message) {
        var r = role(message);
        if (r === 'host' || who === 'everyone' || !who) return true;
        if (who === 'mods') return r === 'mod';
        if (who === 'vips') return r === 'mod' || r === 'vip';
        return r === 'mod' || r === 'vip' || r === 'member';
    }
    function price(g, c) { return c && c.cost !== null && c.cost !== undefined ? c.cost : g.cost || 0; }
    // What gets posted to another chat: the command itself, and the viewer's extra words only when asked for.
    function forwardText(g, c, rest) {
        if (!g.sendArgs || !rest) return c.name;
        var extra = String(rest).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[#@]/g, '').replace(/\.(?=\S(?!$))/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
        return extra ? c.name + ' ' + extra : c.name;
    }
    // Waits and limits. A use is counted the moment it starts and given back if it fails.
    function Gate() { this.groups = new Map(); }
    Gate.prototype.state = function (id) {
        var s = this.groups.get(id);
        if (!s) { s = { nextAt: 0, viewers: new Map(), total: 0, byViewer: new Map() }; this.groups.set(id, s); }
        return s;
    };
    Gate.prototype.begin = function (g, viewer, now, skip) {
        var s = this.state(g.id);
        skip = skip || {};
        if (!skip.limits) {
            if (g.maxStream && s.total >= g.maxStream) return { ok: false, reason: 'limit' };
            if (g.maxViewer && (s.byViewer.get(viewer) || 0) >= g.maxViewer) return { ok: false, reason: 'viewerLimit' };
        }
        if (!skip.waits) {
            if (g.gap && s.nextAt > now) return { ok: false, reason: 'gap', seconds: Math.ceil((s.nextAt - now) / 1000) };
            var until = s.viewers.get(viewer) || 0;
            if (g.wait && until > now) return { ok: false, reason: 'wait', seconds: Math.ceil((until - now) / 1000) };
        }
        var before = { nextAt: s.nextAt, until: s.viewers.get(viewer) };
        var setNext = g.gap ? now + g.gap * 1000 : s.nextAt, setUntil = g.wait ? now + g.wait * 1000 : before.until;
        s.nextAt = setNext;
        if (g.wait) s.viewers.set(viewer, setUntil);
        s.total++;
        s.byViewer.set(viewer, (s.byViewer.get(viewer) || 0) + 1);
        if (s.viewers.size > 5000) s.viewers.forEach(function (time, key) { if (time <= now) s.viewers.delete(key); });
        var done = false;
        return { ok: true, cancel: function () {
            if (done) return;
            done = true;
            if (s.nextAt === setNext) s.nextAt = before.nextAt;
            if (g.wait && s.viewers.get(viewer) === setUntil) {
                if (before.until === undefined) s.viewers.delete(viewer); else s.viewers.set(viewer, before.until);
            }
            s.total = Math.max(0, s.total - 1);
            var used = (s.byViewer.get(viewer) || 1) - 1;
            if (used > 0) s.byViewer.set(viewer, used); else s.byViewer.delete(viewer);
        } };
    };
    Gate.prototype.resetCounts = function () {
        this.groups.forEach(function (s) { s.total = 0; s.byViewer.clear(); });
    };
    Gate.prototype.forget = function (id) { this.groups.delete(id); };
    // The list a viewer gets in chat, cut into pieces a chat message can hold.
    function menu(groups, type, size) {
        var pages = [''];
        size = size || 350;
        (groups || []).forEach(function (g) {
            if (!g.on || !listens(g, type)) return;
            var first = true;
            (g.commands || []).forEach(function (c) {
                if (!c.on) return;
                var cost = price(g, c), entry = c.name + (cost !== (g.cost || 0) ? ' (' + (cost || 'free') + ')' : '');
                var head = first ? g.name + (g.cost ? ' (' + g.cost + ' points)' : '') + ': ' : '';
                var page = pages[pages.length - 1];
                if (page && page.length + head.length + entry.length + 2 > size) {
                    pages.push('');
                    page = '';
                    head = g.name + ': ';
                }
                pages[pages.length - 1] = page + (page && !head ? ', ' : page ? '. ' : '') + head + entry;
                first = false;
            });
        });
        return pages[0] ? pages : [];
    }
    var api = { LIMITS: LIMITS, WHO: WHO, starters: starters, number: number, text: text, makeId: makeId, validId: validId, name: name, extract: extract,
        nameFromTitle: nameFromTitle, unique: unique, mediaUrl: mediaUrl, slugs: slugs, command: command, group: group, config: config,
        index: index, names: names, parse: parse, listens: listens, role: role, allowed: allowed, price: price, forwardText: forwardText,
        Gate: Gate, menu: menu };
    // Only the ordinary hosted OBS link can be offered on a remote command page.
    api.defaultObsSource = function (raw, session) {
        if (!raw || !session) return '';
        try {
            var url = new URL(raw);
            if (['https://socialstream.ninja', 'https://beta.socialstream.ninja'].indexOf(url.origin) < 0 ||
                !/^\/(?:beta\/)?actions\.html$/.test(url.pathname) || url.username || url.password || url.hash ||
                url.searchParams.get('session') !== session) return '';
            for (var key of url.searchParams.keys()) {
                if (['session', 'v', 'ln'].indexOf(key) < 0 || url.searchParams.getAll(key).length !== 1) return '';
            }
            if (url.searchParams.has('v') && !/^\d+(?:\.\d+){0,3}$/.test(url.searchParams.get('v'))) return '';
            if (url.searchParams.has('ln') && !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(url.searchParams.get('ln'))) return '';
            return url.href;
        } catch (_) { return ''; }
    };
    root.SSNCommandCore = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
