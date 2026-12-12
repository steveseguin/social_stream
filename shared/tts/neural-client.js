(function(global) {
    'use strict';
    var workerURL = new URL('./neural-worker.js', import.meta.url).href;

    function startWorker() {
        const url = new URL(workerURL);
        if (!/^https?:$/.test(location.protocol) || url.origin === location.origin) {
            return new Worker(workerURL, { type: 'module' });
        }
        // An HTTPS overlay may embed tts.js from a different site. Workers require a
        // same-origin entry point. The module and model requests still follow CORS.
        const entry = new Blob(['import ' + JSON.stringify(workerURL) + ';'], { type: 'text/javascript' });
        const local = URL.createObjectURL(entry);
        try { return new Worker(local, { type: 'module' }); }
        finally { URL.revokeObjectURL(local); }
    }

    function Player(client, volume, onStart) {
        var AudioContext = global.AudioContext || global.webkitAudioContext;
        if (!AudioContext) throw new Error('Audio playback is unavailable in this browser.');
        clearTimeout(client.closeTimer);
        const previous = client.context;
        this.warm = previous && previous.state === 'running';
        this.context = client.context = previous && previous.state !== 'closed' ? previous : new AudioContext();
        this.client = client;
        this.gain = this.context.createGain();
        this.gain.connect(this.context.destination);
        this.sources = new Set();
        this.nextTime = 0;
        this.stopped = false;
        this.onStart = onStart;
        this.setVolume(volume);
        // Start the output while the model loads so OBS can open its audio stream
        // before the first word. This silent source is not part of the speech queue.
        this.warmup = this.context.createBufferSource();
        this.warmup.buffer = this.context.createBuffer(1, 128, this.context.sampleRate);
        this.warmup.loop = true;
        this.warmup.connect(this.gain);
        this.warmup.start();
        if (this.context.state === 'suspended') this.context.resume().catch(function() {});
    }
    Player.prototype.setVolume = function(volume) { this.gain.gain.value = Math.max(0, Math.min(1, Number(volume) || 0)); };
    Player.prototype.enqueue = async function(samples, sampleRate) {
        if (this.stopped) return;
        if (this.context.state === 'suspended') {
            let timer;
            try {
                await Promise.race([this.context.resume(), new Promise((_, reject) => {
                    timer = setTimeout(() => reject(new Error('Audio is blocked. Click the page to enable sound.')), 8000);
                })]);
            } finally { clearTimeout(timer); }
        }
        if (this.stopped) return;
        var buffer = this.context.createBuffer(1, samples.length, sampleRate);
        buffer.copyToChannel(samples, 0);
        var source = this.context.createBufferSource(), self = this;
        source.buffer = buffer;
        source.connect(this.gain);
        var start = Math.max(this.context.currentTime + (this.nextTime || this.warm ? 0.025 : 0.15), this.nextTime);
        this.nextTime = start + buffer.duration;
        this.sources.add(source);
        source.onended = function() {
            source.disconnect(); self.sources.delete(source);
            if (!self.sources.size && self.finish) self.finish();
        };
        source.start(start);
        if (this.onStart) this.onStart({ duration: buffer.duration, volume: this.gain.gain.value, start: start });
    };
    Player.prototype.drain = function() {
        var self = this;
        if (!this.sources.size) return Promise.resolve();
        return new Promise(function(resolve, reject) {
            const remaining = Math.max(0, self.nextTime - self.context.currentTime);
            // A suspended or discarded browser source may never deliver the last ended event.
            const timer = setTimeout(function() { reject(new Error('Audio playback stalled.')); }, remaining * 1000 + 8000);
            self.finish = function() { clearTimeout(timer); resolve(); };
        });
    };
    Player.prototype.stop = function() {
        if (this.stopped) return;
        this.stopped = true;
        this.sources.forEach(function(source) { source.onended = null; try { source.stop(); } catch (_) {} source.disconnect(); });
        this.sources.clear();
        if (this.finish) this.finish();
        try { this.warmup.stop(); } catch (_) {}
        this.warmup.disconnect();
        this.gain.disconnect();
        const client = this.client, context = this.context;
        client.closeTimer = setTimeout(function() {
            if (client.player || client.context !== context) return;
            client.context = null;
            if (context.state !== 'closed') context.close().catch(function() {});
        }, 10000);
    };

    // Exact matches only. Case, accents, punctuation, speaker and synthesis settings affect pronunciation.
    function phraseKey(o) {
        if (o.noCache || !o.text || o.text.length > 96) return '';
        return JSON.stringify([o.engine, o.model, o.voice, o.speed, o.device, o.dtype, !!o.mac,
            !!o.stream, !!o.playbackOnly, !!o.silent, o.text]);
    }

    function Client() {
        this.worker = null;
        this.nextId = this.serial = this.cacheBytes = 0;
        this.pending = this.player = this.context = null;
        this.recent = new Map();
    }
    Client.prototype.stopWorker = function(reason) {
        if (this.worker) this.worker.terminate();
        this.worker = null;
        const job = this.pending;
        this.pending = null;
        if (job) {
            clearTimeout(job.timer);
            job.reject(new Error(reason || 'Speech cancelled.'));
        }
    };
    Client.prototype.cancel = function(reason) {
        this.serial++;
        this.ready = this.speaking = false;
        if (this.pending || reason) this.stopWorker(reason);
        if (this.player) this.player.stop();
        this.player = null;
    };
    Client.prototype.setVolume = function(volume) { if (this.player) this.player.setVolume(volume); };

    Client.prototype.remember = function(job, result) {
        const bytes = job.bytes + (result.blob ? result.blob.size : 0);
        if (!job.key || !bytes || bytes > 1536 * 1024) return;
        while (this.recent.size >= 96 || this.cacheBytes + bytes > 8 * 1024 * 1024) {
            const oldest = this.recent.keys().next().value;
            this.cacheBytes -= this.recent.get(oldest).bytes;
            this.recent.delete(oldest);
        }
        this.recent.set(job.key, { result, frames: job.frames, bytes });
        this.cacheBytes += bytes;
    };

    // A real request arriving during preload waits for the same graph. It must
    // never race another model download or replay the warmup audio.
    Client.prototype.preload = function(options) {
        if (this.pending || this.player) return Promise.resolve();
        return this.generate(Object.assign({}, options, { preload: true, text: '' }), null);
    };

    Client.prototype.generate = function(options, progress) {
        const self = this, key = phraseKey(options);
        const cached = key && this.recent.get(key);
        if (cached) {
            this.recent.delete(key);
            this.recent.set(key, cached);
            if (progress) cached.frames.forEach(progress);
            return Promise.resolve(Object.assign({}, cached.result, { cached: true }));
        }
        if (this.pending) {
            // A queued message can become current before the worker finishes. Hand its
            // existing frames to playback and forward subsequent frames in order.
            if (key && this.pending.key === key && !this.pending.progress) {
                this.pending.progress = progress;
                this.pending.frames.forEach(progress);
                return this.pending.promise;
            }
            this.stopWorker();
        }
        const threads = options.threads || 1;
        if (this.worker && this.threads !== threads) this.stopWorker();
        this.threads = threads;
        if (!this.worker) {
            const worker = this.worker = startWorker();
            worker.onmessage = function(event) {
                const data = event.data, job = self.pending;
                if (self.worker !== worker || !job || data.id !== job.id) return;
                if (data.progress) {
                    if (job.key && data.progress.chunk) {
                        job.bytes += data.progress.chunk.byteLength;
                        if (job.bytes <= 1536 * 1024) job.frames.push(data.progress);
                        else if (!job.progress) return self.stopWorker('Queued speech exceeded the preload limit.');
                        else { job.key = ''; job.frames = []; }
                    }
                    if (job.progress) job.progress(data.progress);
                    return;
                }
                clearTimeout(job.timer);
                self.pending = null;
                if (data.error) job.reject(new Error(data.error));
                else {
                    self.remember(job, data.result);
                    job.resolve(data.result);
                }
            };
            worker.onerror = function() {
                if (self.worker === worker) self.stopWorker('Background speech could not load. Try another voice provider.');
            };
            worker.onmessageerror = function() {
                if (self.worker === worker) self.stopWorker('Background speech returned unreadable audio.');
            };
        }
        const job = this.pending = { key, id: ++this.nextId, preload: options.preload, progress, bytes: 0, frames: [] };
        job.promise = new Promise(function(resolve, reject) {
            job.resolve = resolve;
            job.reject = reject;
            job.timer = setTimeout(function() {
                if (self.pending === job) self.stopWorker('Speech generation timed out. Try a smaller model or another voice provider.');
            }, 300000);
            try { self.worker.postMessage({ id: job.id, options }); }
            catch (error) { clearTimeout(job.timer); self.pending = null; reject(error); }
        });
        return job.promise;
    };

    // Only the first already-queued, short local utterance. Never start a second worker.
    Client.prototype.prepare = function(options) {
        if (!this.ready || !this.player || this.pending || options.silent) return;
        for (const text of options.parts || [options.text]) {
            const part = Object.assign({}, options, { text });
            const key = phraseKey(part);
            if (!key) break;
            if (!this.recent.has(key)) {
                this.generate(part, null).catch(function() {});
                break;
            }
        }
    };

    Client.prototype.speak = async function(options, callbacks) {
        if (global.location && global.location.protocol === 'moz-extension:') throw new Error('This voice engine is not included in the Firefox extension. Select eSpeak, System TTS or a TTS service.');
        if ((this.pending && this.pending.progress) || this.player || this.speaking) throw new Error('Speech is already playing.');
        if (typeof Worker !== 'function') throw new Error('Background speech requires a browser with Web Workers. Choose Standard processing.');
        callbacks = callbacks || {};
        var self = this, serial = ++this.serial;
        var playback = Promise.resolve(), playbackError = null;
        var player = options.silent ? null : new Player(this, options.volume, callbacks.onStart);
        this.speaking = true;
        this.player = player;
        this.ready = false;
        try {
            if (this.pending && this.pending.preload) {
                await this.pending.promise.catch(function() {});
                if (serial !== this.serial) throw new Error('Speech cancelled.');
            }
            function onProgress(progress) {
                if (serial !== self.serial) return;
                try {
                    if (progress.chunk && player) {
                        playback = playback.then(function() {
                            if (serial === self.serial) return player.enqueue(progress.chunk, progress.sampleRate);
                        }).catch(function(error) { playbackError = error; if (serial === self.serial) self.cancel(); });
                    } else if (callbacks.onProgress) callbacks.onProgress(progress);
                } catch (error) { playbackError = error; self.cancel(); }
            }
            // Only split at a boundary supplied by the chat formatter. Both
            // sections share one player, one gain and one cancellation token.
            let result, chunks = 0, cachedParts = 0;
            const parts = options.stream && options.playbackOnly && options.parts || [options.text];
            for (const text of parts) {
                result = await this.generate(Object.assign({}, options, { text }), onProgress);
                if (serial !== this.serial) throw new Error('Speech cancelled.');
                if (result.cached) cachedParts++;
                chunks += result.chunks;
            }
            if (parts.length > 1) result = Object.assign({}, result, { chunks, cachedParts, cached: cachedParts === parts.length });
            if (callbacks.onGenerated) callbacks.onGenerated(result);
            if (!options.stream && player) {
                var decoded = await player.context.decodeAudioData(await result.blob.arrayBuffer());
                if (serial !== this.serial) throw new Error('Speech cancelled.');
                await player.enqueue(decoded.getChannelData(0), decoded.sampleRate);
            }
            await playback;
            if (playbackError) throw playbackError;
            if (player) {
                if (serial !== this.serial) throw new Error('Speech cancelled.');
                this.ready = true;
                if (callbacks.onReady) callbacks.onReady();
                await player.drain();
            }
            if (serial !== this.serial) throw new Error('Speech cancelled.');
            return result;
        } finally {
            if (player) player.stop();
            if (serial === this.serial) { this.player = null; this.ready = this.speaking = false; }
        }
    };
    global.SSNNeuralTTS = { Client: Client };
})(window);
