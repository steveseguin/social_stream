(function (root) {
    'use strict';
    var pending = Object.create(null), socket = null, frame = null, connecting = null, stopped = false;
    var hostPeer = null;
    var serial = 0, prefix = 'edge-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    function send(job, request) {
        if (socket && socket.readyState === 1) {
            socket.send(JSON.stringify(request));
        } else if (frame && hostPeer && frame.contentWindow) {
            job.peer = hostPeer;
            frame.contentWindow.postMessage({ sendData: { overlayNinja: request }, type: 'rpcs', UUID: hostPeer }, 'https://vdo.socialstream.ninja');
        } else throw new Error('SSApp is not connected for speech.');
    }
    function checkGaps(id) {
        const job = pending[id];
        if (!job) return;
        if (job.repairs >= 2) return finish(id, new Error('Incomplete SSApp speech audio. Check the connection to SSApp.'));
        const missing = [];
        for (let i = 0; i < job.total; i++) if (job.parts[i] === undefined) missing.push(i);
        try { send(job, { action: 'edgeTtsRepair', target: id, missing }); }
        catch (error) { finish(id, error); return; }
        job.repairs++;
        job.gapTimer = setTimeout(function() { checkGaps(id); }, 3000);
    }
    function receive(packet, peer) {
        var part = packet && packet.edgeTtsResponse;
        var job = part && pending[part.target];
        if (!job || (peer && job.peer && job.peer !== peer)) return;
        if (job.local && frame && (!job.peer || peer !== job.peer)) return;
        if (part.error) return finish(part.target, new Error(part.error));
        if (job.preload) {
            if (part.ready === true) finish(part.target, null, { ready: true });
            return;
        }
        if (!Number.isInteger(part.total) || part.total < 1 || part.total > 600 ||
            !Number.isInteger(part.index) || part.index < 0 || part.index >= part.total ||
            typeof part.audio !== 'string' || !part.audio.length || part.audio.length > 12000 || (job.total && job.total !== part.total)) {
            return finish(part.target, new Error('Invalid SSApp speech audio response.'));
        }
        job.total = part.total;
        if (job.parts[part.index] !== undefined) {
            if (job.parts[part.index] !== part.audio) finish(part.target, new Error('Conflicting SSApp speech audio chunks.'));
            return;
        }
        if (job.local && part.index === 0 && part.stats) job.stats = part.stats;
        job.parts[part.index] = part.audio;
        job.count++;
        clearTimeout(job.gapTimer);
        if (job.count === job.total) {
            const audio = job.parts.join('');
            finish(part.target, null, { audio, target: part.target, stats: job.stats, mimeType: job.local ? 'audio/wav' : 'audio/mpeg' });
        }
        else {
            // If the end of a local WAV arrived, give reordered packets a short
            // grace period before asking for a small hole. Keep the normal retry budget.
            const nearEnd = job.local && !job.repairs && job.parts[job.total - 1] && job.total - job.count <= 3;
            job.gapTimer = setTimeout(function() { checkGaps(part.target); }, nearEnd ? 350 : 2000);
        }
    }
    function finish(id, error, value) {
        var job = pending[id];
        if (!job) return;
        clearTimeout(job.timer);
        clearTimeout(job.gapTimer);
        clearTimeout(job.peerTimer);
        if (job.signal) job.signal.removeEventListener('abort', job.abort);
        delete pending[id];
        if (error) job.reject(error); else job.resolve(value);
    }
    function disconnected(id) {
        const error = new Error('SSApp disconnected before speech completed.');
        error.disconnected = true;
        finish(id, error);
    }
    function connect() {
        if (stopped) return Promise.reject(new Error('The TTS overlay has closed.'));
        if (socket && socket.readyState === 1) return Promise.resolve();
        if (frame && connecting === null) return Promise.resolve();
        if (connecting) return connecting;
        connecting = new Promise(function (resolve, reject) {
            var params = new URLSearchParams(location.search), room = (params.get('session') || '').split(',')[0];
            if (!room) return reject(new Error('Open this overlay using its session link from SSApp.'));
            var key = params.get('server') ? 'server' : params.has('server2') ? 'server2' : params.has('server3') ? 'server3' : params.has('server') ? 'server' : '';
            var timer = setTimeout(function () {
                if (socket) socket.close();
                if (frame) { frame.remove(); frame = null; hostPeer = null; }
                reject(new Error('SSApp is not connected. Keep the desktop app open for speech.'));
            }, 15000);
            if (key) {
                var fallback = key === 'server' ? 'wss://io.socialstream.ninja/api' : 'wss://io.socialstream.ninja/extension';
                var endpoint = root.SocialStreamLocalServer ? root.SocialStreamLocalServer.getRelayUrl(params, key, fallback) : params.get(key) || fallback;
                var connection;
                try { connection = new WebSocket(endpoint); }
                catch (error) { clearTimeout(timer); reject(error); return; }
                socket = connection;
                connection.onopen = function () { clearTimeout(timer); connection.send(JSON.stringify({ join: room, out: key === 'server' ? 1 : 3, in: 7 })); resolve(); };
                connection.onmessage = function (event) { if (socket !== connection) return; try { receive(JSON.parse(event.data)); } catch (_) {} };
                connection.onerror = function () { connection.close(); };
                connection.onclose = function () {
                    clearTimeout(timer);
                    if (socket !== connection) return;
                    connecting = null; socket = null;
                    reject(new Error('The SSApp speech connection closed.'));
                    Object.keys(pending).forEach(function (id) { disconnected(id); });
                };
            } else {
                frame = document.createElement('iframe'); frame.hidden = true;
                frame.src = 'https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&notmobile&password=' + encodeURIComponent(params.get('password') || 'false') +
                    '&label=edge-tts&room=' + encodeURIComponent(room) + '&novideo&noaudio&cleanoutput&solo&view=' + encodeURIComponent(room);
                frame.onload = function () { clearTimeout(timer); resolve(); };
                document.body.appendChild(frame);
            }
        }).then(function () { connecting = null; }, function (error) { connecting = null; throw error; });
        return connecting;
    }
    root.addEventListener('message', function (event) {
        if (!frame || event.source !== frame.contentWindow || event.origin !== 'https://vdo.socialstream.ninja') return;
        receive(event.data && event.data.dataReceived && event.data.dataReceived.overlayNinja, event.data && event.data.UUID);
    });
    async function synthesize(text, settings, signal, local) {
        try {
            return await requestAudio(text, settings, signal, local);
        } catch (error) {
            // A local synthesis has no external effects. Retry once, only while waiting
            // for the complete WAV. A new target keeps late chunks out of this attempt.
            if (!local || !error.disconnected || stopped || signal?.aborted) throw error;
            await new Promise(resolve => setTimeout(resolve, 300));
            if (stopped || signal?.aborted) throw error;
            return requestAudio(text, settings, signal, local);
        }
    }
    async function requestAudio(text, settings, signal, local) {
        var bridge = root.ninjafy || root.electronApi;
        if (!local && bridge && typeof bridge.edgeTts === 'function') return bridge.edgeTts(text, settings);
        await connect();
        if (signal && signal.aborted) throw new Error('Speech cancelled.');
        return new Promise(function (resolve, reject) {
            const id = (local ? 'local-' : '') + prefix + '-' + (++serial);
            const request = { action: local ? 'localTts' : 'edgeTts', target: id, repair: true, value: Object.assign({}, settings, { text: text }) };
            const job = pending[id] = { resolve, reject, local, preload: local && settings.preload, parts: [], count: 0, repairs: 0, signal, timer: setTimeout(function () {
                finish(id, new Error(local ? 'SSApp speech timed out. Check the model and session.' : 'Edge Natural timed out. Keep SSApp open and check its internet connection.'));
            }, local ? 120000 : 90000) };
            if (signal) {
                job.abort = function() { finish(id, new Error('Speech cancelled.')); };
                signal.addEventListener('abort', job.abort, { once: true });
            }
            if (frame && !hostPeer) {
                job.request = request;
                job.peerTimer = setTimeout(function() {
                    finish(id, new Error('Cannot reach SSApp. Check the session and password.'));
                    if (frame && !hostPeer && !Object.keys(pending).length) { frame.remove(); frame = null; }
                }, 15000);
                return;
            }
            try { send(job, request); } catch (error) { finish(id, error); }
        });
    }
    // The standard bridge reports peer connections through push-connection-info.
    root.addEventListener('message', function (event) {
        if (!frame || event.source !== frame.contentWindow || event.origin !== 'https://vdo.socialstream.ninja') return;
        var data = event.data;
        if (!data || !data.UUID) return;
        if ((data.action === 'push-connection' || data.action === 'view-connection') && !data.value && data.UUID === hostPeer) {
            hostPeer = null;
            Object.keys(pending).forEach(function(id) {
                if (pending[id].peer === data.UUID) disconnected(id);
            });
            return;
        }
        if (data.action !== 'push-connection-info' && data.action !== 'view-connection-info') return;
        if (!data.value || data.value.label !== 'SocialStream') return;
        hostPeer = data.UUID;
        Object.keys(pending).forEach(function (id) {
            var job = pending[id]; if (!job.request) return;
            clearTimeout(job.peerTimer);
            try { send(job, job.request); } catch (error) { finish(id, error); }
            job.request = null;
        });
    });
    root.addEventListener('beforeunload', function () {
        stopped = true;
        Object.keys(pending).forEach(function (id) { finish(id, new Error('TTS overlay closed.')); });
        if (socket) socket.close();
        if (frame) frame.remove();
    });
    function repeated(target) {
        // Best effort. No chat, new synthesis, reconnect or audio response.
        try { send({}, { action: 'localTts', target, repeated: true }); } catch (_) {}
    }
    root.SSNEdgeTts = { synthesize, repeated };
})(window);
