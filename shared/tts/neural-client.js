(function(global) {
    'use strict';

    function startWorker(script, type) {
        const url = new URL(script, import.meta.url);
        if (!/^https?:$/.test(location.protocol) || url.origin === location.origin) {
            return new Worker(url.href, { type });
        }
        // An HTTPS overlay may embed tts.js from a different site. Workers require a
        // same-origin entry point. Classic workers need the original URL for relative assets.
        const source = JSON.stringify(url.href);
        const entry = new Blob([type === 'module' ? 'import ' + source + ';' :
            'self.ssnWorkerURL = ' + source + '; importScripts(self.ssnWorkerURL);'], { type: 'text/javascript' });
        const local = URL.createObjectURL(entry);
        try { return new Worker(local, { type }); }
        finally { URL.revokeObjectURL(local); }
    }

    // Save greetings is always restricted to this list. Learning requires separate opt-in.
    const greetings = new Set(('hi|hello|hey|yo|hiya|welcome|good morning|good night|good game|well played|' +
        'gg|ggs|gl|glhf|wp|lol|lmao|haha|brb|afk|ok|yes|no|wow|nice|thanks|thank you|bye|w|y|l|f|' +
        'hola|gracias|bonjour|merci|salut|hallo|danke|ciao|grazie|olá|obrigado|oi|hej|tack|hei|kiitos|' +
        'merhaba|привет|спасибо|नमस्ते|مرحبا|안녕하세요|감사합니다|こんにちは|ありがとう|你好|谢谢').split('|'));
    // A separate opt-in for repeated short phrases. Store no chat text in the key.
    function canLearn(o) {
        return o.learnPhrases && !o.intro && o.text.length <= 40 && !greetings.has(o.text.toLowerCase()) &&
            /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+){1,6}[!?.]?$/u.test(o.text);
    }
    async function learnedKey(key) {
        const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
        return 'learn:' + btoa(String.fromCharCode(...new Uint8Array(hash)));
    }
    let database;
    function openGreetings() {
        if (!database) database = new Promise((resolve, reject) => {
            const request = indexedDB.open('ssn-tts-greetings', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('audio').createIndex('saved', 'saved');
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const db = request.result;
                db.onversionchange = () => { db.close(); database = null; };
                resolve(db);
            };
        });
        return database;
    }

    async function loadGreeting(key) {
        const db = await openGreetings();
        return new Promise((resolve, reject) => {
            const request = db.transaction('audio').objectStore('audio').get(key);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const value = request.result;
                const days = key.startsWith('learn:') ? 7 : 30;
                resolve(value && value.saved > Date.now() - days * 86400000 ? value : null);
            };
        });
    }

    async function saveGreeting(key, entry) {
        // One transaction across all overlays on this origin. At most 64 x 256 KiB.
        if (entry.saved || entry.result.fromDisk || entry.bytes > 256 * 1024) return;
        const db = await openGreetings();
        const store = db.transaction('audio', 'readwrite').objectStore('audio');
        entry.saved = Date.now();
        store.put(entry, key);
        const keys = store.index('saved').getAllKeys();
        keys.onsuccess = () => {
            for (const old of keys.result.slice(0, -64)) store.delete(old);
            const expired = store.index('saved').getAllKeys(IDBKeyRange.upperBound(Date.now() - 7 * 86400000));
            expired.onsuccess = () => {
                for (const old of expired.result) if (old.startsWith('learn:')) store.delete(old);
            };
        };
    }

    async function clearPhrases() {
        const db = await openGreetings();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('audio', 'readwrite');
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(tx.error);
            tx.objectStore('audio').clear();
        });
    }

    // Time-scale speech without changing its pitch. Match each overlapping window
    // to the previous tail, then crossfade. Never write into the cached PCM.
    function stretchSpeech(samples, rate, speed, shifting) {
        const output = new Float32Array(Math.ceil(samples.length / speed));
        const windowRate = shifting ? Math.min(rate, Math.min(output.length, samples.length) * 10) : rate;
        const hop = Math.round(windowRate * 0.022), overlap = Math.round(windowRate * 0.012);
        const radius = Math.round(windowRate * (shifting ? 0.009 : 0.006));
        output.set(samples.subarray(0, hop + overlap));
        for (let pos = hop; pos + overlap < output.length; pos += hop) {
            const count = Math.min(hop + overlap, output.length - pos);
            // Keep the end intact so streamed chunks still join at their original samples.
            if (pos + count === output.length) {
                const tail = samples.length - count;
                for (let j = 0; j < overlap; j++) {
                    output[pos + j] += (samples[tail + j] - output[pos + j]) * (j / overlap);
                }
                output.set(samples.subarray(tail + overlap), pos + overlap);
                break;
            }
            const target = Math.round(pos * speed);
            const first = Math.max(shifting ? 0 : pos, target - radius), last = Math.min(target + radius, samples.length - count);
            let best = Math.min(target, last), score = -Infinity;
            // Coarse search, then refine the best match to a single sample.
            for (const step of [4, 1]) {
                const start = step === 4 ? first : Math.max(first, best - 3);
                const end = step === 4 ? last : Math.min(last, best + 3);
                for (let i = start; i <= end; i += step) {
                    let dot = 0, energy = 1e-9;
                    for (let j = 0; j < overlap; j += 4) {
                        const a = output[pos + j], b = samples[i + j];
                        dot += a * b;
                        energy += a * a + b * b;
                    }
                    const similarity = dot / energy - 0.015 * Math.abs(i - target) / radius;
                    if (similarity > score) { score = similarity; best = i; }
                }
            }
            for (let j = 0; j < overlap; j++) {
                output[pos + j] += (samples[best + j] - output[pos + j]) * (j / overlap);
            }
            output.set(samples.subarray(best + overlap, best + count), pos + overlap);
        }
        return output;
    }

    // Stretch by the pitch ratio first, then resample back to the requested duration.
    // A short windowed sinc filters out high frequencies that would alias when pitching up.
    function shiftPitch(samples, rate, semitones) {
        if (!Number.isFinite(semitones) || !semitones || Math.abs(semitones) > 12 || samples.length < 64) return samples;
        const ratio = Math.pow(2, semitones / 12);
        const input = stretchSpeech(samples, rate, 1 / ratio, true);
        const output = new Float32Array(samples.length);
        const phases = 128, taps = 24, half = taps / 2;
        const cutoff = Math.min(1, 1 / ratio);
        const weights = new Float32Array(phases * taps);
        for (let phase = 0; phase < phases; phase++) {
            let sum = 0;
            const offset = phase * taps;
            for (let k = 0; k < taps; k++) {
                const x = k - half + 1 - phase / phases;
                const angle = Math.PI * x * cutoff;
                const sinc = angle ? Math.sin(angle) / angle : 1;
                weights[offset + k] = sinc * (1 + Math.cos(Math.PI * x / half));
                sum += weights[offset + k];
            }
            for (let k = 0; k < taps; k++) weights[offset + k] /= sum;
        }
        for (let i = 0; i < output.length; i++) {
            const position = Math.round(i * ratio * phases);
            const start = Math.floor(position / phases) - half + 1;
            const offset = (position % phases) * taps;
            let value = 0;
            const end = Math.min(taps, input.length - start);
            for (let k = Math.max(0, -start); k < end; k++) value += input[start + k] * weights[offset + k];
            for (let k = 0; k < -start; k++) value += input[0] * weights[offset + k];
            for (let k = end; k < taps; k++) value += input[input.length - 1] * weights[offset + k];
            output[i] = Math.max(-1, Math.min(1, value));
        }
        return output;
    }

    // Recorded local voices and SSApp replies use the same shift as streamed speech.
    async function shiftBlob(blob, semitones) {
        if (!semitones) return blob;
        const { chunksToWav } = await import('./pcm.js');
        const data = await blob.arrayBuffer();
        const header = new DataView(data);
        const wav = data.byteLength >= 44 && header.getUint32(0) === 0x52494646 && header.getUint32(12) === 0x666d7420;
        const rate = wav ? header.getUint32(24, true) : 48000;
        const Context = global.OfflineAudioContext || global.webkitOfflineAudioContext;
        const context = new Context(1, 1, rate);
        const decoded = await context.decodeAudioData(data);
        const samples = shiftPitch(decoded.getChannelData(0), decoded.sampleRate, semitones);
        return chunksToWav([samples], decoded.sampleRate, 0, false);
    }

    function Player(client, volume, onStart, speed, unlockedContext, pitchShift) {
        this.pitchShift = pitchShift;
        this.speed = speed;
        var AudioContext = global.AudioContext || global.webkitAudioContext;
        if (!AudioContext) throw new Error('Audio playback is unavailable in this browser.');
        // A page may already have an audio output unlocked by a user gesture.
        // Borrow it without taking over its lifetime or closing other audio.
        const borrowed = unlockedContext && unlockedContext.state !== 'closed';
        const previous = borrowed ? unlockedContext : client.context;
        this.warm = previous && previous.state === 'running';
        this.context = previous && previous.state !== 'closed' ? previous : new AudioContext();
        if (!borrowed) {
            clearTimeout(client.closeTimer);
            client.context = this.context;
            this.client = client;
        }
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
        if (this.speed > 1 && this.speed <= 1.15 && samples.length >= sampleRate * 0.12) {
            samples = stretchSpeech(samples, sampleRate, this.speed, false);
        }
        if (this.pitchShift) samples = shiftPitch(samples, sampleRate, this.pitchShift);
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
        if (!this.client) return;
        const client = this.client, context = this.context;
        client.closeTimer = setTimeout(function() {
            if (client.player?.context === context || client.context !== context) return;
            client.context = null;
            if (context.state !== 'closed') context.close().catch(function() {});
        }, 10000);
    };

    // Exact matches only. Case, accents, punctuation, speaker and synthesis settings affect pronunciation.
    function phraseKey(o) {
        if (o.noCache || !o.text || o.text.length > 96) return '';
        const fields = [o.engine, o.model, o.voice, o.speed, o.device, o.dtype, !!o.mac,
            !!o.stream, !!o.playbackOnly, !!o.silent, o.text];
        // Saved Mini clips from either backend can predate peak protection.
        if (o.engine === 'kittenmini') fields.push('v3');
        if (o.device !== 'wasm' && o.engine === 'kokoro') fields.push('v2');
        if (o.engine === 'kitten' || o.engine === 'kittenpico' || o.engine === 'phonon') fields.push('v2');
        if (o.expressive) fields.push('expressive');
        return JSON.stringify(fields);
    }

    // Keep classification separate from WebGPU work. Only the automatic language
    // setting starts this worker, and only after checking the audio caches.
    function identify(client, text) {
        return new Promise(resolve => {
            let detector;
            function finish(language) {
                clearTimeout(timer);
                client.stopDetector = null;
                resolve(language);
            }
            const timer = setTimeout(stop, 1500);
            function stop() {
                detector?.terminate();
                client.detector = null;
                finish('na');
            }
            try {
                detector = client.detector || startWorker('./language-worker.js', 'classic');
                client.detector = detector;
                client.stopDetector = stop;
                detector.onerror = event => { event.preventDefault(); stop(); };
                detector.onmessage = event => finish(event.data);
                detector.postMessage(text);
            } catch (_) { stop(); }
        });
    }

    function Client() {
        this.worker = null;
        this.nextId = this.serial = this.cacheBytes = 0;
        this.pending = this.player = this.context = null;
        this.recent = new Map();
        this.group = false;
        this.synthesisRatio = 0;
    }
    Client.prototype.stopWorker = function(reason) {
        if (this.stopDetector) this.stopDetector();
        if (this.detector) { this.detector.terminate(); this.detector = null; }
        if (this.worker) this.worker.terminate();
        this.worker = null;
        const job = this.pending;
        this.pending = null;
        if (job) {
            clearTimeout(job.gpuTimer);
            clearTimeout(job.timer);
            job.reject(new Error(reason || 'Speech cancelled.'));
        }
    };
    Client.prototype.cancel = function(reason) {
        this.serial++;
        this.ready = this.speaking = false;
        const job = this.pending;
        if (!reason && job?.gpuInference && this.worker) {
            // Terminating WebGPU mid-inference can freeze the renderer. Stop playback
            // immediately and let the current pass drain like a warmup. Neither a
            // skipped line nor a cancelled queued preview should populate the cache.
            job.progress = null;
            job.preload = true;
            job.key = job.diskKey = '';
            job.frames = [];
            this.worker.postMessage({ cancel: job.id });
        } else if (job || reason) this.stopWorker(reason);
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
        const entry = { result, frames: job.frames, bytes };
        this.recent.set(job.key, entry);
        if (job.diskKey && !job.learning) saveGreeting(job.diskKey, entry).catch(function() {});
        this.cacheBytes += bytes;
    };

    // A real request arriving during preload waits for the same graph. It must
    // never race another model download or replay the warmup audio.
    Client.prototype.preload = function(options) {
        if (this.pending || this.player) return Promise.resolve();
        return this.generate(Object.assign({}, options, { preload: true, text: '' }), null);
    };

    Client.prototype.ensureWorker = function(options) {
        const self = this;
        const threads = options.threads || 1;
        this.threads = threads;
        if (!this.worker) {
            const worker = this.worker = startWorker('./neural-worker.js', 'module');
            this.workerUsesGPU = false;
            worker.onmessage = function(event) {
                const data = event.data, job = self.pending;
                if (self.worker !== worker || !job || data.id !== job.id) return;
                if (data.inference) {
                    const port = event.ports[0];
                    Promise.resolve().then(() => global.ninjafy.ttsInference(data.inference))
                        .then(result => port.postMessage(result, result?.samples ? [result.samples.buffer] : []))
                        .catch(() => port.postMessage(null)).finally(() => port.close());
                    return;
                }
                if (data.progress) {
                    if (data.progress.device) self.workerUsesGPU = data.progress.device === 'webgpu';
                    if (data.progress.gpuInference) job.gpuInference = self.workerUsesGPU = true;
                    if (data.progress.gpuSection) {
                        // A stalled driver can leave the worker waiting indefinitely. Never replay
                        // a section once any audio from this job has reached the player.
                        clearTimeout(job.gpuTimer);
                        job.gpuTimer = setTimeout(() => {
                            if (self.pending !== job) return;
                            job.stalled = true;
                            self.stopWorker('GPU speech stalled.');
                        }, 15000);
                    }
                    if (data.progress.chunk) job.emitted = true;
                    if (job.key && data.progress.chunk) {
                        job.bytes += data.progress.chunk.byteLength;
                        if (job.bytes <= 1536 * 1024) job.frames.push(data.progress);
                        else if (!job.progress) return self.stopWorker('Queued speech exceeded the preload limit.');
                        else { job.key = ''; job.frames = []; }
                    }
                    if (job.progress) job.progress(data.progress);
                    return;
                }
                clearTimeout(job.gpuTimer);
                clearTimeout(job.timer);
                self.pending = null;
                if (data.error) job.reject(new Error(data.error));
                else {
                    const result = data.result;
                    if (job.adaptive && result.engine === 'supertonic' && result.audioMs > 0 && !job.preload) {
                        // Smooth isolated spikes and use different thresholds for entry and recovery.
                        const ratio = result.generationMs / result.audioMs;
                        self.synthesisRatio = self.synthesisRatio ? 0.6 * self.synthesisRatio + 0.4 * ratio : ratio;
                        if (self.synthesisRatio >= 0.7) self.group = true;
                        else if (self.synthesisRatio <= 0.45) self.group = false;
                    }
                    if (!result.missingPack) self.remember(job, result);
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
    };

    // Gate warmup, previews and queued speech before either cache or the worker is used.
    Client.prototype.generate = function(options, progress) {
        if (options.engine === 'supertonic' && !supertonicAccepted()) {
            return Promise.reject(new Error('Accept the Supertonic 3 license in TTS settings or on the Compare voices page in this browser.'));
        }
        const self = this, key = phraseKey(options);
        const learning = key && canLearn(options);
        const diskKey = key && options.savePhrases && greetings.has(options.text.toLowerCase()) ? 'v1:' + key : '';
        const cached = key && this.recent.get(key);
        if (cached) {
            this.recent.delete(key);
            this.recent.set(key, cached);
            // Another overlay may have generated this greeting without saving it.
            if (diskKey) saveGreeting(diskKey, cached).catch(function() {});
            if (progress) cached.frames.forEach(progress);
            return Promise.resolve(Object.assign({}, cached.result, { cached: true }));
        }
        if (this.pending) {
            // A queued message can become current before the worker finishes. Hand its
            // existing frames to playback and forward subsequent frames in order.
            if (key && this.pending.key === key && !this.pending.progress) {
                this.pending.progress = progress;
                if (progress) this.pending.frames.forEach(progress);
                return this.pending.promise;
            }
            this.stopWorker();
        }
        if (this.worker && this.threads !== (options.threads || 1)) this.stopWorker();
        const job = this.pending = { key, diskKey, learning, adaptive: options.adaptive, id: ++this.nextId, preload: options.preload, progress, bytes: 0, frames: [] };
        job.promise = new Promise(function(resolve, reject) {
            job.resolve = resolve;
            job.reject = reject;
            job.timer = setTimeout(function() {
                if (self.pending === job) self.stopWorker('Speech generation timed out. Try a smaller model or another voice provider.');
            }, 300000);
            async function generate() {
                if (self.pending !== job || job.started) return;
                job.started = true;
                try {
                    self.ensureWorker(options);
                    const auto = !options.preload && options.engine === 'supertonic' && /^auto-[FM][1-5]$/.test(options.voice);
                    const language = auto ? await identify(self, options.text) : undefined;
                    if (self.pending !== job) return;
                    const group = !!(options.adaptive && self.group);
                    // A warm graph can start GPU work before the first progress
                    // event reaches us. An immediate Skip or Clear must drain it
                    // through the same cancellation path as a running GPU pass.
                    job.gpuInference = self.workerUsesGPU;
                    const nativeCpu = !options.forceWasm && typeof global.ninjafy?.ttsInference === 'function';
                    self.worker.postMessage({ id: job.id, options: { ...options, group, language, nativeCpu } });
                } catch (error) { clearTimeout(job.timer); self.pending = null; reject(error); }
            }
            if (!diskKey && !learning) return generate();
            // Storage may be blocked or slow in an embedded browser. Never hold up speech.
            const fallback = setTimeout(generate, 80);
            const lookup = learning ? learnedKey(key).then(loadGreeting) : loadGreeting(diskKey);
            lookup.catch(() => null).then(entry => {
                if (self.pending !== job || job.started) return;
                clearTimeout(fallback);
                if (!entry || !entry.result || !(entry.bytes > 0 && entry.bytes <= 256 * 1024) ||
                    !Array.isArray(entry.frames) || (options.stream ? !entry.frames.length ||
                    entry.frames.some(frame => !(frame?.chunk instanceof Float32Array) || !(frame.sampleRate > 0)) :
                    !(entry.result.blob instanceof Blob))) return generate();
                clearTimeout(job.timer);
                self.pending = null;
                job.diskKey = '';
                job.frames = entry.frames;
                job.bytes = entry.bytes - (entry.result.blob?.size || 0);
                self.remember(job, { ...entry.result, fromDisk: true });
                if (job.progress) entry.frames.forEach(job.progress);
                resolve({ ...entry.result, cached: true, fromDisk: true });
            });
        });
        if (options.engine === 'supertonic' && options.device === 'auto') {
            const serial = this.serial;
            return job.promise.catch(error => {
                if (!job.stalled || job.emitted || serial !== self.serial || self.pending || !progress) throw error;
                return self.generate({ ...options, device: 'wasm' }, progress);
            });
        }
        return job.promise;
    };

    // Only the first already-queued, short local utterance. Never start a second worker.
    Client.prototype.prepare = function(options) {
        if (!this.ready || !this.player || this.pending || options.silent) return;
        for (const text of options.parts || [options.text]) {
            const part = Object.assign({}, options, { text, intro: options.intro && (!options.parts || text === options.parts[0]) });
            const key = phraseKey(part);
            if (!key) break;
            if (!this.recent.has(key)) {
                this.generate(part, null).catch(function() {});
                break;
            }
        }
    };

    Client.prototype.isLearning = function(options) {
        const entry = this.recent.get(phraseKey(options));
        return !!(entry && entry.plays && entry.plays < 3 && !entry.saved);
    };

    Client.prototype.retainLearning = function(pending) {
        this.cancel('SSApp speech idle.');
        this.group = false;
        this.synthesisRatio = 0;
        const keep = new Set(pending.map(phraseKey));
        for (const [key, entry] of this.recent) {
            if (keep.has(key)) continue;
            this.cacheBytes -= entry.bytes;
            this.recent.delete(key);
        }
    };

    Client.prototype.notePlay = function(options, repeated) {
        if (!options.learnPhrases || options.noCache || !canLearn(options)) return;
        if (options.engine === 'supertonic' && !supertonicAccepted()) return;
        const key = phraseKey(options), entry = this.recent.get(key);
        if (!entry || entry.saved || entry.result.fromDisk || entry.bytes > 256 * 1024) return;
        entry.plays = (entry.plays || 0) + (repeated ? 2 : 1);
        if (entry.plays >= 3) learnedKey(key).then(hash => saveGreeting(hash, entry)).catch(() => {});
    };

    Client.prototype.speak = async function(options, callbacks) {
        if (global.location && global.location.protocol === 'moz-extension:') throw new Error('This voice engine is not included in the Firefox extension. Select eSpeak, System TTS or a TTS service.');
        if ((this.pending && this.pending.progress) || this.player || this.speaking) throw new Error('Speech is already playing.');
        if (typeof Worker !== 'function') throw new Error('Background speech requires a browser with Web Workers. Choose Standard processing.');
        callbacks = callbacks || {};
        var self = this, serial = ++this.serial;
        var playback = Promise.resolve(), playbackError = null;
        var player = options.silent ? null : new Player(this, options.volume, callbacks.onStart, options.playbackRate, callbacks.audioContext, callbacks.pitchShift);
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
                const part = Object.assign({}, options, { text, intro: options.intro && (!options.parts || text === options.parts[0]) });
                result = await this.generate(part, onProgress);
                // Only real play requests count. Speculative queue preparation never trains the cache.
                if (!result.fromDisk) this.notePlay(part);
                if (callbacks.onPart) callbacks.onPart(result);
                if (serial !== this.serial) throw new Error('Speech cancelled.');
                if (result.cached) cachedParts++;
                chunks += result.chunks;
            }
            if (parts.length > 1) result = Object.assign({}, result, { chunks, cachedParts, cached: cachedParts === parts.length });
            if (callbacks.onGenerated) callbacks.onGenerated(result);
            if (!options.stream && player) {
                var decoded = await player.context.decodeAudioData(await result.blob.arrayBuffer());
                if (serial !== this.serial) throw new Error('Speech cancelled.');
                const samples = decoded.getChannelData(0);
                // Web Audio resamples the worker's WAV to the output rate. Interpolation
                // can create a new peak even when every original sample was in range.
                const engine = result.engine || options.engine;
                if (decoded.sampleRate !== result.sampleRate && ['kokoro', 'kitten', 'kittenmini', 'kittenpico', 'phonon'].includes(engine)) {
                    let peak = 0;
                    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
                    if (peak > 1) {
                        const scale = 0.98 / peak;
                        for (let i = 0; i < samples.length; i++) samples[i] *= scale;
                    }
                }
                await player.enqueue(samples, decoded.sampleRate);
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

    // Keep consent in the profile running inference. Never copy it into settings or overlay URLs.
    const licenseKey = 'ssn.supertonic3.license';
    const licenseRevision = '3cadd1ee6394adea1bd021217a0e650ede09a323';
    function supertonicAccepted() {
        try { return global.localStorage.getItem(licenseKey) === licenseRevision; }
        catch (_) { return false; }
    }

    function supertonicNotice(action, onAccept) {
        const notice = document.createElement('div');
        const terms = document.createElement('a');
        terms.href = 'https://huggingface.co/Supertone/supertonic-3/blob/' + licenseRevision + '/LICENSE';
        terms.target = '_blank';
        terms.rel = 'noopener noreferrer';
        terms.textContent = 'Supertonic 3 license';
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = action;
        const status = document.createElement('span');
        status.setAttribute('role', 'status');
        notice.append('I agree to the ', terms, ' and its use restrictions. I will tell my audience the speech is AI-generated. ', button, status);
        button.onclick = function() {
            try { global.localStorage.setItem(licenseKey, licenseRevision); } catch (_) {}
            if (!supertonicAccepted()) {
                status.textContent = ' Allow local storage to save your choice.';
                return;
            }
            notice.remove();
            onAccept();
        };
        return notice;
    }

    global.SSNNeuralTTS = { Client, shiftPitch, shiftBlob, clearPhrases, supertonicAccepted, supertonicNotice };
})(window);
