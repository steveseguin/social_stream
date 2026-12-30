(function () {
    'use strict';
    var catalog = new Map(SSNAudioCatalog.map(function (sound) { return [sound.id, sound]; }));
    var current, active;
    function $(id) { return document.getElementById(id); }
    function stop() {
        if (current) {
            current.pause();
            current.removeAttribute('src');
            active.textContent = 'Preview';
            active.setAttribute('aria-pressed', 'false');
            current = null;
        }
    }
    function row(entry) {
        if (entry.length !== 3 || !/^\d+$/.test(entry[2])) return;
        var sound = catalog.get(entry[0]), name = entry[1], cost = Number(entry[2]);
        if (!sound || typeof name !== 'string' || !/^![\p{L}\p{N}_-]{1,39}$/u.test(name) ||
            !Number.isSafeInteger(cost) || cost < 0 || cost > 1000000) return;
        var item = document.createElement('section'), title = document.createElement('h3'), meta = document.createElement('p');
        title.textContent = sound.text || sound.name;
        meta.textContent = name + ' · ' + (cost ? cost + ' pts' : 'Free');
        var listen = document.createElement('button'), copy = document.createElement('button');
        var buttons = document.createElement('div');
        buttons.className = 'row';
        listen.textContent = 'Preview';
        listen.setAttribute('aria-label', 'Preview ' + name);
        listen.setAttribute('aria-pressed', 'false');
        listen.onclick = function () {
            var same = current && active === listen;
            stop();
            if (same) return;
            var a = current = new Audio(SSNHostedSoundPackURL(sound.url));
            a.volume = 0.5;
            active = listen;
            active.textContent = 'Stop';
            active.setAttribute('aria-pressed', 'true');
            a.onended = function () { if (a === current) stop(); };
            a.play().catch(function () {
                if (current === a) { stop(); $('feedback').textContent = 'Preview unavailable.'; }
            });
        };
        copy.className = 'primary';
        copy.textContent = 'Copy command';
        copy.setAttribute('aria-label', 'Copy ' + name);
        copy.onclick = async function () {
            try {
                await navigator.clipboard.writeText(name);
                $('feedback').textContent = 'Paste ' + name + ' in the stream chat.';
            } catch (_) { window.prompt('Copy this command into the stream chat', name); }
        };
        buttons.append(listen, copy);
        item.append(title, meta, buttons);
        item.dataset.key = (name + ' ' + title.textContent + ' ' + sound.name).toLowerCase();
        $('sounds').appendChild(item);
    }
    $('findSound').oninput = function () {
        var q = this.value.trim().toLowerCase();
        stop();
        Array.from($('sounds').children).forEach(function (card) { card.hidden = card.dataset.key.indexOf(q) === -1; });
        $('feedback').textContent = $('sounds').querySelector('section:not([hidden])') ? '' : 'No sounds found.';
    };
    $('stop').onclick = stop;
    window.addEventListener('pagehide', stop);
    function load() {
        stop();
        $('sounds').textContent = $('feedback').textContent = $('findSound').value = '';
        try {
            if (location.hash.length <= 40000) {
                decodeURIComponent(location.hash.slice(1)).split(',').slice(0, 48).forEach(function (item) { row(item.split(':')); });
            }
        } catch (_) {}
        if (!$('sounds').children.length) $('feedback').textContent = 'Open the viewer link shared by the streamer.';
    }
    window.addEventListener('hashchange', load);
    load();
})();
