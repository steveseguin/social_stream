(function (root) {
    'use strict';
    // Plays what a chat command asks for on the Flow Actions overlay: a sound, a picture, or both.
    // Requests keep the order they arrived in. The host is told when one is in line. When its turn
    // comes the player asks the host first and only starts once the host says go, which it does only
    // while the viewer's points are still held. Then the host is told that it really started, or that
    // it will not play. So points are only kept for what was heard or seen, and nothing plays unpaid.
    var line = [], current = null, extra = [], seen = [], stage = null, stopping = false;
    // The host waits a little longer than this for a request to start, then returns the points. Nothing
    // may start after it, so nothing plays that was not paid for.
    var START_WITHIN = 60000, MOST_AHEAD = 45, GO_WITHIN = 4000;
    var client = 'display-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    var obsVisible = true, obsActive = true;
    function canPlay() { return !root.obsstudio || (obsVisible && obsActive); }
    // OBS reports when its source is hidden or out of the program scene. It sends nothing on reload.
    root.addEventListener('obsSourceVisibleChanged', function (event) {
        if (!root.obsstudio || !event.detail || typeof event.detail.visible !== 'boolean') return;
        obsVisible = event.detail.visible;
        if (!canPlay()) stop('hidden');
    });
    root.addEventListener('obsSourceActiveChanged', function (event) {
        if (!root.obsstudio || !event.detail || typeof event.detail.active !== 'boolean') return;
        obsActive = event.detail.active;
        if (!canPlay()) stop('hidden');
    });
    function soundUrl(value) {
        value = typeof value === 'string' ? value.trim() : '';
        if (/^\.\/audio\/[A-Za-z0-9_\-.\/]+$/.test(value) && value.indexOf('..') === -1) return new URL(root.SSNHostedSoundPackURL(value), root.location.href).href;
        return /^https:\/\/[^\s<>"'`]+$/i.test(value) ? value : '';
    }
    function imageUrl(value) {
        value = typeof value === 'string' ? value.trim() : '';
        return /^https:\/\/[^\s<>"'`]+$/i.test(value) ? value : '';
    }
    function prompt(show) {
        var element = root.document.getElementById('audio-unlock-prompt');
        if (element) element.hidden = !show;
    }
    function ensureStage() {
        if (stage) return stage;
        stage = root.document.createElement('div');
        stage.setAttribute('aria-hidden', 'true');
        stage.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:9997';
        root.document.body.appendChild(stage);
        return stage;
    }
    // Load both parts. A sound that cannot load fails the whole request; a picture that cannot load
    // is left out when there is a sound to play.
    function prepare(entry, sound, image) {
        var waiting = 0, finished = false;
        var timer = setTimeout(finish, 5000);
        function finish() {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            var audio = entry.loadingAudio && entry.loadingAudio.ssnReady ? entry.loadingAudio : null;
            var img = entry.loadingImage && entry.loadingImage.ssnReady ? entry.loadingImage : null;
            if (entry.loadingAudio && !audio) entry.loadingAudio.removeAttribute('src');
            entry.loadingAudio = entry.loadingImage = null;
            // Stopped while it was loading: it must not start afterwards.
            if (entry.state !== 'loading') { if (audio) audio.removeAttribute('src'); return; }
            if ((sound && !audio) || (!audio && !img)) { fail(entry, 'load'); return; }
            entry.audio = audio;
            entry.img = img;
            entry.length = Math.min(120, Math.max(audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0, img ? entry.seconds : 0, 1));
            entry.state = 'ready';
            if (entry.overlap) ask(entry); else next();
        }
        function part() { waiting--; if (waiting <= 0) finish(); }
        if (sound) {
            waiting++;
            var audio = entry.loadingAudio = new Audio();
            audio.preload = 'auto';
            audio.oncanplay = function () { audio.oncanplay = audio.onerror = null; audio.ssnReady = true; part(); };
            audio.onerror = function () { audio.oncanplay = audio.onerror = null; part(); };
            audio.src = sound;
        }
        if (image) {
            waiting++;
            var img = entry.loadingImage = new Image();
            img.referrerPolicy = 'no-referrer';
            img.alt = '';
            img.onload = function () { img.onload = img.onerror = null; img.ssnReady = true; part(); };
            img.onerror = function () { img.onload = img.onerror = null; part(); };
            img.src = image;
        }
        if (!waiting) finish();
    }
    function remove(entry) {
        var at = line.indexOf(entry);
        if (at !== -1) line.splice(at, 1);
        at = extra.indexOf(entry);
        if (at !== -1) extra.splice(at, 1);
        clearTimeout(entry.timer);
        clearTimeout(entry.deadline);
        clearTimeout(entry.asking);
        if (entry.audio) { entry.audio.onended = entry.audio.onerror = null; entry.audio.pause(); entry.audio.removeAttribute('src'); }
        if (entry.loadingAudio) { entry.loadingAudio.oncanplay = entry.loadingAudio.onerror = null; entry.loadingAudio.removeAttribute('src'); }
        if (entry.img && entry.img.parentNode) entry.img.parentNode.removeChild(entry.img);
        var wasCurrent = current === entry;
        if (wasCurrent) current = null;
        entry.state = 'done';
        if (wasCurrent || !current) next();
    }
    // It will not play. The host is told once, unless it was already told that it started.
    function fail(entry, reason) {
        if (entry.state === 'done') return;
        if (!entry.told) { entry.told = true; entry.tell({ success: false, reason: reason }); }
        remove(entry);
    }
    function started(entry) {
        if (entry.told) return;
        entry.told = true;
        entry.tell({ success: true });
    }
    // Its turn has come. The host is asked, and the answer has a few seconds to arrive.
    function ask(entry) {
        if (!canPlay()) { fail(entry, 'hidden'); return; }
        if (Date.now() > entry.startBy) { fail(entry, 'late'); return; }
        clearTimeout(entry.deadline);
        entry.state = 'asking';
        entry.tell({ ready: true });
        entry.asking = setTimeout(function () { if (entry.state === 'asking') fail(entry, 'late'); }, GO_WITHIN);
    }
    function find(id) {
        return (current ? [current] : []).concat(line, extra).filter(function (entry) { return entry.id === id; })[0];
    }
    function start(entry) {
        clearTimeout(entry.asking);
        if (!canPlay()) { fail(entry, 'hidden'); return; }
        // The answer took a while to arrive, and the minute may have run out meanwhile.
        if (Date.now() > entry.startBy) { fail(entry, 'late'); return; }
        entry.state = 'playing';
        var startedAt = entry.startedAt = Date.now();
        if (entry.img) {
            entry.img.style.cssText = 'max-width:60vw;max-height:60vh;object-fit:contain';
            ensureStage().appendChild(entry.img);
        }
        if (!entry.audio) {
            started(entry);
            entry.timer = setTimeout(function () { remove(entry); }, entry.seconds * 1000);
            return;
        }
        entry.audio.volume = entry.volume;
        // The picture stays for its own time, or until the sound ends if that is longer.
        entry.audio.onended = function () {
            var left = entry.img ? entry.seconds * 1000 - (Date.now() - startedAt) : 0;
            clearTimeout(entry.timer);
            if (left > 0) entry.timer = setTimeout(function () { remove(entry); }, left);
            else remove(entry);
        };
        entry.audio.onerror = function () { fail(entry, 'load'); };
        entry.timer = setTimeout(function () { remove(entry); }, 120000);
        var playing;
        try { playing = entry.audio.play(); } catch (error) { fail(entry, 'load'); return; }
        if (!playing || !playing.then) { started(entry); return; }
        playing.then(function () { if (entry.state === 'playing') started(entry); }, function (error) {
            if (entry.state !== 'playing') return;
            // An ordinary browser tab needs one click before it may play sound. OBS does not.
            var blocked = !!error && error.name === 'NotAllowedError';
            if (blocked) prompt(true);
            fail(entry, blocked ? 'blocked' : 'load');
        });
    }
    function next() {
        if (stopping || current || !line.length || line[0].state !== 'ready') return;
        current = line.shift();
        ask(current);
    }
    // Seconds of sound already waiting, so a request that could not start in time is turned away.
    function ahead() {
        var total = 0;
        if (current) total += Math.max(0, current.length - (Date.now() - (current.startedAt || Date.now())) / 1000);
        line.forEach(function (entry) { total += entry.length; });
        return total;
    }
    function skip() {
        var target = current || extra[0];
        if (!target) return;
        // One that has not started yet is reported as not played.
        if (target.told) remove(target); else fail(target, 'stopped');
    }
    // Everything goes: what is playing, what is waiting, and what is still loading.
    function stop(reason) {
        // Nothing waiting may start while the line is being emptied.
        stopping = true;
        line.slice().forEach(function (entry) { fail(entry, reason || 'stopped'); });
        extra.slice().forEach(function (entry) { fail(entry, reason || 'stopped'); });
        if (current) fail(current, reason || 'stopped');
        stopping = false;
        prompt(false);
    }
    function handle(payload, reply) {
        if (!payload) return;
        if (payload.actionType === 'command_control') {
            var named = typeof payload.id === 'string' ? find(payload.id) : null;
            if (payload.op === 'skip') skip();
            else if (payload.op === 'stop') stop('stopped');
            // The host's go-ahead, for the display that asked.
            else if (payload.op === 'go' && named && named.state === 'asking' && (!payload.client || payload.client === client)) start(named);
            // The host has given up on it (and returned the points): it must not play.
            else if (payload.op === 'cancel' && named) fail(named, 'stopped');
            return;
        }
        if (payload.actionType !== 'command_play' || typeof payload.id !== 'string' || seen.indexOf(payload.id) !== -1) return;
        seen.push(payload.id);
        if (seen.length > 200) seen.shift();
        var volume = Number(payload.sound && payload.sound.volume), seconds = Number(payload.image && payload.image.seconds);
        var entry = { id: payload.id, state: 'loading', overlap: payload.overlap === true, told: false, audio: null, img: null, timer: null, deadline: null, asking: null, length: 5,
            startBy: Date.now() + START_WITHIN, startedAt: 0,
            volume: Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.7,
            seconds: Number.isFinite(seconds) ? Math.max(1, Math.min(60, seconds)) : 5,
            tell: function (packet) {
                packet.action = 'commandReceipt';
                packet.id = payload.id;
                packet.client = client;
                try { reply(packet); } catch (error) {}
            } };
        var sound = soundUrl(payload.sound && payload.sound.url), image = imageUrl(payload.image && payload.image.url);
        if (!canPlay()) { entry.state = 'done'; entry.tell({ success: false, reason: 'hidden' }); return; }
        if (!Number.isFinite(payload.expiresAt) || payload.expiresAt < Date.now()) { entry.state = 'done'; entry.tell({ success: false, reason: 'late' }); return; }
        if (!sound && !image) { entry.state = 'done'; entry.tell({ success: false, reason: 'load' }); return; }
        // A picture holds the line for its own time. A sound's length is only known once it has loaded.
        if (image && !sound) entry.length = entry.seconds;
        if (entry.overlap ? extra.length >= 30 : line.length >= 30 || ahead() > MOST_AHEAD) { entry.state = 'done'; entry.tell({ success: false, reason: 'busy' }); return; }
        // Its place is taken now, so a slow download cannot let a later request play first.
        if (entry.overlap) extra.push(entry); else line.push(entry);
        entry.tell({ queued: true });
        // Still waiting when its time is up: it is dropped, and the host is told so.
        entry.deadline = setTimeout(function () { if (entry.state === 'loading' || entry.state === 'ready') fail(entry, 'late'); }, START_WITHIN);
        prepare(entry, sound, image);
    }
    root.document.addEventListener('click', function () { prompt(false); });
    root.addEventListener('pagehide', function () { stop('stopped'); });
    root.SSNCommandPlayer = { handle: handle, skip: skip, stop: function () { stop('stopped'); } };
})(window);
