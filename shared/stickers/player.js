(function () {
    'use strict';
    var params = new URLSearchParams(location.search);
    var standalone = document.body.hasAttribute('data-sticker-overlay');
    if (!standalone && !params.has('stickers')) return;
    var scriptUrl = document.currentScript.src, rootUrl = new URL('../../', scriptUrl);
    var style = document.createElement('link');
    style.rel = 'stylesheet'; style.href = new URL('player.css', scriptUrl).href; document.head.appendChild(style);
    var stage = document.createElement('div'); stage.className = 'ssn-sticker-stage';
    if (params.get('motion') === 'off') { stage.dataset.motion = 'off'; stage.classList.add('static-art'); }
    document.body.appendChild(stage);
    var bridge, socket, busy = false, queue = [], seen = new Set();
    var obsVisible = true, obsActive = true, clearCurrent;
    function canDisplay() { return !window.obsstudio || (obsVisible && obsActive); }
    // OBS can keep a hidden source running with document.hidden === false.
    // Its source events describe visibility changes; ordinary browser tabs keep
    // their existing behavior. OBS does not send an initial state on page reload.
    function visibilityChanged() {
        if (!canDisplay() && clearCurrent) clearCurrent();
    }
    window.addEventListener('obsSourceVisibleChanged', function (event) {
        if (!window.obsstudio || !event.detail || typeof event.detail.visible !== 'boolean') return;
        obsVisible = event.detail.visible; visibilityChanged();
    });
    window.addEventListener('obsSourceActiveChanged', function (event) {
        if (!window.obsstudio || !event.detail || typeof event.detail.active !== 'boolean') return;
        obsActive = event.detail.active; visibilityChanged();
    });
    var client = 'sticker-' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    var catalog = SSNStickers;
    var muted = false, audio;
    if (!standalone) {
        catalog.setMuted = function (value) {
            muted = value;
            if (muted && audio) audio.pause();
        };
    }
    var builtIns = catalog.rewards({ packs: catalog.allPacks.map(function (pack) { return pack.id; }) });
    var sheets;
    function loadPackStyles() {
        if (!sheets) sheets = Promise.all(['themes/illustrated-packs/spotlight.css', 'shared/alerts/packs.css'].map(function (path) {
            return new Promise(function (resolve, reject) {
                var link = document.querySelector('link[rel="stylesheet"][href$="' + path + '"]');
                if (link && link.sheet) { resolve(); return; }
                if (!link) {
                    link = document.createElement('link');
                    link.rel = 'stylesheet';
                    link.href = new URL(path, rootUrl).href;
                }
                link.addEventListener('load', resolve, { once: true });
                link.addEventListener('error', function () { link.remove(); reject(); }, { once: true });
                if (!link.parentNode) document.head.appendChild(link);
            });
        }));
        return sheets;
    }
    function receipt(item, uuid, success) {
        if (uuid === client) {
            if (socket && socket.readyState === 1) socket.send(JSON.stringify({ action: 'stickerReceipt', stickerClient: client,
                meta: { sticker: { redemptionId: item.redemptionId, success: success } } }));
            return;
        }
        if (!bridge || !uuid) return;
        bridge.contentWindow.postMessage({ sendData: { overlayNinja: { action: 'stickerReceipt',
            meta: { sticker: { redemptionId: item.redemptionId, success: success } } } }, type: 'rpcs', UUID: uuid }, '*');
    }
    function show(payload, uuid) {
        if (!payload || payload.event !== 'sticker' || !payload.meta || !payload.meta.sticker) return;
        var item = payload.meta.sticker;
        if (typeof item.redemptionId !== 'string' || seen.has(item.redemptionId)) return;
        if (!canDisplay() || !Number.isFinite(item.expiresAt) || item.expiresAt < Date.now() || busy || queue.length) { receipt(item, uuid, false); return; }
        var reward = builtIns.find(function (r) { return r.id === item.id; });
        var url = reward ? catalog.builtInImage(reward.image, rootUrl) : catalog.mediaUrl(payload.contentimg);
        if (!url) { receipt(item, uuid, false); return; }
        seen.add(item.redemptionId);
        if (seen.size > 100) seen.delete(seen.values().next().value);
        queue.push({ url: url, art: reward && reward.art, item: item, uuid: uuid, name: String(payload.chatname || '').slice(0, 100) });
        next();
    }
    function next() {
        if (busy || !queue.length) return;
        var data = queue.shift();
        if (data.item.expiresAt < Date.now()) { next(); return; }
        busy = true;
        var card = document.createElement('div'), img = document.createElement('img'), caption = document.createElement('p');
        card.className = 'ssn-sticker'; card.dataset.motion = catalog.motions.indexOf(data.item.motion) >= 0 ? data.item.motion : 'still';
        card.style.width = catalog.number(params.get('size'), 520, 100, 1000) + 'px'; card.style.maxWidth = '85vw';
        img.alt = String(data.item.name || 'Sticker').slice(0, 100); img.referrerPolicy = 'no-referrer';
        caption.textContent = data.name ? data.name + ' · ' + img.alt : img.alt;
        if (!data.art) {
            card.appendChild(img);
            if (!params.has('hidecaption')) card.appendChild(caption);
        }
        stage.appendChild(card);
        var finished = false, confirmed = false, timer = setTimeout(clear, 5000);
        clearCurrent = clear;
        function clear() {
            if (finished) return; finished = true; clearTimeout(timer); img.onload = img.onerror = null;
            if (audio) { audio.pause(); audio = null; }
            if (!confirmed) receipt(data.item, data.uuid, false);
            clearCurrent = null; card.remove(); busy = false; next();
        }
        img.onload = async function () {
            if (data.art) {
                try { await loadPackStyles(); } catch (_) { sheets = null; clear(); return; }
                if (finished) return;
            }
            if (!canDisplay() || data.item.expiresAt < Date.now()) { clear(); return; }
            if (data.art) {
                var clip = SSNAlertPacks.clips[data.art];
                var motion = params.get('motion') === 'on' ? 'animate' : '';
                var sticker = SSNAlertPacks.sticker({ art: data.art }, params.has('hidecaption') ? '' : caption.textContent, '', null, motion);
                sticker.style.setProperty('--art', 'url("' + data.url + '")');
                sticker.style.setProperty('--drawing', 'min(65vh,65vw,' + catalog.number(params.get('size'), 220, 100, 1000) + 'px)');
                card.appendChild(sticker);
                var volume = catalog.number(params.get('beepvolume'), 35, 0, 100);
                if (!muted && volume && (standalone || params.has('beep'))) {
                    var src = window.SSNHostedSoundPackURL ? window.SSNHostedSoundPackURL(clip.url) : new URL(clip.url, rootUrl).href;
                    audio = new Audio(src);
                    audio.volume = Math.min(1, volume / 100 * clip.gain);
                    audio.play().catch(function () {});
                }
            }
            clearTimeout(timer); card.classList.add('is-visible');
            confirmed = true; receipt(data.item, data.uuid, true);
            timer = setTimeout(clear, catalog.number(data.item.duration, 6, 2, 15) * 1000);
        };
        img.onerror = clear; img.src = data.url;
    }
    var demo = params.get('demo');
    if (demo && standalone) {
        var reward = builtIns.find(function (r) { return r.id === demo; });
        if (reward) show({ event: 'sticker', chatname: 'Preview', meta: { sticker: Object.assign({}, reward, { redemptionId: 'preview', expiresAt: Date.now() + 30000 }) } });
        return; // Public previews never connect to a session or spend points.
    }
    var session = params.get('session') || params.get('s') || params.get('id');
    if (!session) {
        if (standalone) {
            var help = document.createElement('p'); help.textContent = 'Add the session link from SSN → Points System → Sticker rewards.';
            help.style.cssText = 'font:18px system-ui;color:white;background:#111827;padding:24px'; document.body.appendChild(help);
        }
        return;
    }
    // Embedded stickers cannot infer host API permission from their parent display's server flag.
    var parameter = params.has('server2') ? 'server2' : params.has('server3') ? 'server3' : standalone && params.has('server') ? 'server' : null;
    if (parameter) {
        var retry, heartbeat, stopped = false;
        function connect() {
            if (stopped) return;
            var endpoint = SocialStreamLocalServer.getRelayUrl(params, parameter, parameter === 'server' ? 'wss://io.socialstream.ninja/api' : 'wss://io.socialstream.ninja/extension');
            try { socket = new WebSocket(endpoint); } catch (_) { return; }
            function presence() { if (socket.readyState === 1) socket.send(JSON.stringify({ action: 'stickerPresence', stickerClient: client })); }
            socket.onopen = function () {
                socket.send(JSON.stringify({ join: session.split(',')[0], out: parameter === 'server' ? 1 : 3, in: 17 }));
                presence(); heartbeat = setInterval(presence, 5000);
            };
            socket.onmessage = function (event) {
                try { var data = JSON.parse(event.data); if (data.stickerClient === client) show(data, client); } catch (_) {}
            };
            socket.onerror = function () { socket.close(); };
            socket.onclose = function () { clearInterval(heartbeat); if (!stopped) retry = setTimeout(connect, 2000); };
        }
        window.addEventListener('beforeunload', function () { stopped = true; clearTimeout(retry); clearInterval(heartbeat); if (socket) socket.close(); });
        connect();
        return;
    }
    bridge = document.createElement('iframe');
    bridge.style.cssText = 'width:0;height:0;border:0;position:fixed;left:-100px;top:-100px';
    bridge.title = 'Social Stream Ninja sticker connection';
    bridge.src = 'https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=' + encodeURIComponent(params.get('password') || 'false') +
        '&push&label=stickers&view=' + encodeURIComponent(session) + '&vd=0&ad=0&novideo&noaudio&autostart&cleanoutput&room=' + encodeURIComponent(session);
    window.addEventListener('message', function (event) {
        if (event.source !== bridge.contentWindow) return;
        var payload = event.data && event.data.dataReceived && event.data.dataReceived.overlayNinja;
        if (Array.isArray(payload)) payload.forEach(function (item) { show(item, event.data.UUID); }); else show(payload, event.data.UUID);
    });
    document.body.appendChild(bridge);
})();
