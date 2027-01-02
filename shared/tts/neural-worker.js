// Local neural speech. Executable dependencies are packaged; remote requests are model data only.
import { ort as gpuRuntime, env, AutoTokenizer, phonemize, phonemizeKokoro } from '../../thirdparty/neural-tts/runtime.js';
import '../utils/hostedAssets.js';
import '../ai/kokoroAssetCatalog.js';
import { splitText, chunksToWav, groupSentences } from './pcm.js';

let ort, cpuRuntime, cpuThreads = 1;
const primaryCpu = { nativeThreads: 0 };
gpuRuntime.env.wasm.numThreads = 1;
const speechAssets = self.SSNHostedAssetURL('../../thirdparty/neural-tts/', import.meta.url);
gpuRuntime.env.wasm.wasmPaths = speechAssets;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = speechAssets;
env.allowLocalModels = false;
const kokoroRevision = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';
const kokoroAssets = self.SSNKokoroAssets;
const kokoroModel = kokoroAssets.modelId;
const kokoroBase = 'https://huggingface.co/' + kokoroModel + '/resolve/' + kokoroRevision + '/';
let session, tokenizer, modelKey, device, dtype, kittenConfig, activeRequest, warmedLanguage;
const voices = new Map();
let reportProgress;
let languageModule, languageResult, kittenDictionary;

async function loadKokoroTokenizer() {
    const host = env.remoteHost;
    const fetchFile = env.fetch;
    try {
        env.remoteHost = kokoroAssets.getRemoteHost();
        // Existing offline installations can still have the pinned tokenizer.
        env.fetch = async function(url, options) {
            if (String(url).startsWith(kokoroAssets.getResolveBase())) {
                try {
                    const saved = await caches.match(kokoroBase + String(url).split('/').pop());
                    if (saved) return saved;
                } catch (_) {}
            }
            return fetchFile(url, options);
        };
        return await AutoTokenizer.from_pretrained(kokoroModel);
    } catch (error) {
        if (error.message === 'Failed to fetch') throw new Error('Kokoro tokenizer download failed. Check your connection and try again.');
        throw error;
    } finally {
        env.fetch = fetchFile;
        env.remoteHost = host;
    }
}

async function loadKokoroVoice(voice, progress) {
    const url = kokoroAssets.getVoiceUrl(voice, null, new URL('../../thirdparty/neural-tts/', import.meta.url));
    return asset(url, progress, null, kokoroBase + 'voices/' + voice + '.bin', 522240);
}

async function runtime(file) {
    const hosted = new URL(file, speechAssets);
    const local = new URL('../../thirdparty/neural-tts/' + file, import.meta.url);
    // The beta mirror carries the split GPU runtime but can lack these two
    // CPU assets. Avoid a failed round trip, keeping both origins available.
    const localFirst = file === 'ort-wasm-simd-threaded.wasm' || file === 'nano-decoder.onnx';
    const url = localFirst ? local : hosted;
    const fallback = localFirst ? hosted : local;
    let response;
    try { response = await fetch(url); } catch (_) {}
    if ((!response || !response.ok) && url.href !== fallback.href) response = await fetch(fallback);
    if (!response || !response.ok) throw new Error('Speech runtime could not load. Reload the page and try again.');
    return response.arrayBuffer();
}

async function asset(url, progress, loading, previousUrl, expectedBytes) {
    // A proxy can return an error page with HTTP 200. Older caches may
    // already contain one, including entries saved without response headers.
    function usable(bytes) {
        if (!bytes.byteLength) return false;
        const prefix = new Uint8Array(bytes, 0, Math.min(512, bytes.byteLength));
        // Some proxy pages start with one or more HTML comments. Keep the
        // check bounded, including for cached bytes without response headers.
        const text = new TextDecoder().decode(prefix).replace(/^\s*(?:<!--[\s\S]*?-->\s*)*/, '');
        return !/^<(?:!doctype\s+html|html|head|body)\b/i.test(text);
    }
    function read(response) {
        if (!loading || !response.body) return response.arrayBuffer();
        const stream = response.body.pipeThrough(new TransformStream({
            transform(chunk, controller) {
                loading.lastRead = performance.now();
                controller.enqueue(chunk);
            }
        }), { signal: loading.signal });
        return new Response(stream).arrayBuffer();
    }
    function checkCancelled() {
        if (loading?.signal.aborted) throw loading.signal.reason;
    }
    let cache;
    try {
        checkCancelled();
        cache = await caches.open('ssn-neural-tts-v1');
        checkCancelled();
        for (const key of [url, previousUrl]) {
            if (!key) continue;
            const stored = await cache.match(key);
            checkCancelled();
            if (!stored) continue;
            const bytes = await read(stored);
            checkCancelled();
            if ((!expectedBytes || bytes.byteLength === expectedBytes) && usable(bytes)) return bytes;
            if (!expectedBytes) break;
            await cache.delete(key);
            checkCancelled();
        }
    } catch (error) {
        if (loading?.signal.aborted) throw error;
    }
    checkCancelled();
    progress({ message: 'Downloading speech model or voice…' });
    let response;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            checkCancelled();
            const options = expectedBytes ? { cache: 'no-store' } : undefined;
            response = await fetch(url, loading ? { ...options, signal: loading.signal } : options);
            checkCancelled();
            if (response.ok || response.status < 500) break;
        } catch (error) {
            if (loading?.signal.aborted) throw error;
            if (attempt) throw new Error('Speech download failed. Check the connection and try again.');
        }
        if (!attempt) await new Promise(resolve => setTimeout(resolve, 350));
    }
    if (!response.ok) throw new Error('Speech download failed (' + response.status + '). Try again.');
    // Electron and OBS Browser Source can reject a large network stream.
    // Elsewhere keep writing concurrently with the inference reader.
    const buffered = String(url).startsWith('https://') &&
        (self.location.protocol === 'file:' || /\bOBS\//i.test(self.navigator?.userAgent));
    const saving = cache && !expectedBytes && !buffered && cache.put(url, response.clone()).catch(() => {});
    const bytes = await read(response);
    checkCancelled();
    // Check small voice files before saving. Keep streaming large models as before.
    if (expectedBytes && bytes.byteLength !== expectedBytes) throw new Error('Invalid Kokoro voice data');
    if (!usable(bytes)) {
        if (saving) await saving.then(() => cache.delete(url)).catch(() => {});
        throw new Error('Speech download was empty or returned a web page. Check the connection and try again.');
    }
    if (cache && (buffered || (expectedBytes && /^https?:/.test(url)))) {
        cache.put(url, new Response(bytes)).catch(() => {});
    }
    return bytes;
}

// The CPU build skips the GPU bridge and loads one smaller WASM binary.
// Keep the original runtime available for WebGPU and older installations.
async function inferenceRuntime(gpu, nativeCandidate = false) {
    if (!gpu) {
        // Native inference only needs the JS tensor constructors. Defer the
        // 14 MB WASM binary until a browser session is actually required.
        if (!cpuRuntime && nativeCandidate && activeRequest.nativeCpu) {
            try { return await import('../../thirdparty/neural-tts/ort.wasm.min.mjs'); } catch (_) {}
        }
        if (!cpuRuntime) {
            try {
                const [cpu, binary] = await Promise.all([
                    import('../../thirdparty/neural-tts/ort.wasm.min.mjs'), runtime('ort-wasm-simd-threaded.wasm')
                ]);
                cpu.env.wasm.numThreads = cpuThreads;
                cpu.env.wasm.wasmBinary = binary;
                cpuRuntime = cpu;
            } catch (_) { cpuRuntime = gpuRuntime; }
        }
        if (cpuRuntime !== gpuRuntime) return cpuRuntime;
    }
    if (!gpuRuntime.env.wasm.wasmBinary) {
        const parts = await Promise.all([1, 2].map(i => runtime('ort-wasm-simd-threaded.asyncify.part' + i + '.bin')));
        const binary = new Uint8Array(parts[0].byteLength + parts[1].byteLength);
        binary.set(new Uint8Array(parts[0]));
        binary.set(new Uint8Array(parts[1]), parts[0].byteLength);
        gpuRuntime.env.wasm.wasmBinary = binary.buffer;
    }
    return gpuRuntime;
}

let backup;
async function automaticVoice(options, progress) {
    if (!options.language || options.language === 'na') return;
    await import('./compact-voices.js');
    try { return await multilingualVoice(options, progress); }
    catch (_) {
        // A missing fallback pack should not take the main voice offline.
        options.missingPack = true;
        progress({ message: 'Fallback unavailable. Using mixed-language speech.' });
    }
}

// Keep the main GPU graphs hot when a message needs a different alphabet.
// Bound extra memory to one compact CPU model. Only catalog voices can be selected.
async function multilingualVoice(options, progress) {
    const lang = options.language || 'na';
    const speaker = options.voice.slice(3);
    if (Object.prototype.hasOwnProperty.call(self.SSNSupertonicLanguages, lang)) {
        options.voice = lang + '-' + speaker;
        return;
    }
    const sano = { zh: 'zh-chinese', ne: 'ne-nepali' }[lang];
    const voice = sano || { sw: 'sw-zawadi', is: 'is_IS-bui-medium', no: 'no_NO-talesyntese-medium' }[lang] ||
        Object.keys(self.SSNPiperVoices).find(key => key.startsWith(lang + '_'));
    if (!voice) return;
    const engine = sano ? 'sano' : lang === 'sw' ? 'kittenmini' : 'piper';
    // Use the same verified desktop models as explicit voice selection.
    // Classic Piper packs and Sano have no desktop graph.
    const nativeCpu = !!options.nativeCpu && (engine === 'kittenmini' || Object.prototype.hasOwnProperty.call(self.SSNPiperVoices, voice));
    if (backup?.voice === voice && backup.nativeCpu === nativeCpu) return backup;
    if (backup) { await backup.session.release(); backup = null; }
    progress({ message: 'Loading ' + engine + ' for ' + lang + '…' });
    // The fallback can outlive a reload of the main graph or switch to WASM
    // mid-sentence. Keep its backend state separate from the primary voice.
    const alternate = { engine, voice, nativeCpu, nativeThreads: 0 };
    alternate.session = await openCompactVoice({ engine, voice, fallback: true, nativeCpu }, 'wasm', alternate);
    alternate.dtype = alternate.session.dtype || (engine === 'kittenmini' ? 'int8' : 'fp32');
    backup = alternate;
    return backup;
}

// Only these pinned uint8 CPU graphs have been validated with this
// layout. Keep the unmodified model in Cache Storage and as a fallback.
const cpuModels = {
    kokoro: 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
    nano: 'f7b0afcbee92870b32b8e0276d855b954dc25470c9f051b376ac7eee537c76fc',
    micro: '95481626fee1ba70ce683e69c534fc7cb38433c46ce42d3abbeafb4b9f1a4123',
    mini: '0f5bbae4fc4800c98dbc544a87ecfa79510de2fb8222db30d12e5bfe9177df91'
};
// Same pinned revision as kokoroBase. A warm SSApp worker has already
// verified these weights, so another dock needn't read the whole file.
const kokoroDigests = {
    q8: cpuModels.kokoro,
    fp32: '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb'
};

// These names belong to Kokoro 1939ad2 and Kitten Mini 8e89ae2. The
// recurrent layers launch one small GPU job per timestep and direction.
// Dequantize Mini's constant weights on the CPU too, avoiding twelve
// extra large GPU readbacks per line.
const kokoroLstm = [
    '/encoder/text_encoder/lstm/LSTM', '/encoder/predictor/text_encoder/lstms.0/LSTM',
    '/encoder/predictor/text_encoder/lstms.2/LSTM', '/encoder/predictor/text_encoder/lstms.4/LSTM',
    '/encoder/predictor/lstm/LSTM', '/encoder/shared/LSTM'
];
const miniLstm = [
    '/lstm/LSTM', '/lstms.0/LSTM', '/lstms.2/LSTM', '/lstms.4/LSTM', '/lstm_1/LSTM', '/shared/LSTM',
    ...[5670, 5671, 5918, 5919, 5963, 5964, 6008, 6009, 6053, 6054, 6101, 6102].map(id => 'onnx::LSTM_' + id + '_DQ')
];

// SSApp can run these same graphs on the desktop CPU. Use a separate
// reply port for each call so a late reply can never reach the next line.
function desktopRequest(data) {
    return new Promise(resolve => {
        const { port1, port2 } = new MessageChannel();
        const finish = result => {
            clearTimeout(timer);
            port1.close();
            resolve(result);
        };
        const timer = setTimeout(() => finish(null), 15000);
        port1.onmessage = event => finish(event.data);
        port1.onmessageerror = () => finish(null);
        self.postMessage({ id: activeRequest.id, inference: data }, data.bytes ? [port2, data.bytes] : [port2]);
    });
}

// Overlap the next IPC transfer with the current acknowledgement. Keep at
// most two 2 MiB chunks in flight, even when opening a full 325 MB model.
async function uploadWeights(model, bytes, offset) {
    const size = 2 * 1024 * 1024;
    const send = start => desktopRequest({ model, offset: start, bytes: bytes.slice(start, start + size) });
    let current = send(offset);
    for (let next = offset + size; next < bytes.byteLength; next += size) {
        const ahead = send(next);
        const status = await current;
        if (status?.offset !== next || status.pending) {
            // Another dock took over, or the desktop declined a chunk. Drain
            // the outstanding reply before polling or falling back locally.
            const last = await ahead;
            return last?.ready ? last : status;
        }
        current = ahead;
    }
    return current;
}

// Keep the first reader's turn while bytes are arriving. After a stall,
// watch for a replacement dock without blocking it from taking over.
async function readDesktopWeights(model, loadId, getBytes) {
    const controller = new AbortController();
    const loading = { signal: controller.signal, lastRead: performance.now() };
    let busy = false;
    let idleTimer;
    let idleError;
    const noProgressMs = 30000;
    const stopped = new Promise(resolve => {
        loading.signal.addEventListener('abort', resolve, { once: true });
    });
    function checkIdle() {
        const remaining = noProgressMs - (performance.now() - loading.lastRead);
        if (remaining > 0) {
            idleTimer = setTimeout(checkIdle, remaining);
            return;
        }
        if (loading.signal.aborted) return;
        idleError = new Error('No speech model data received for 30 seconds. Check the connection and try again.');
        controller.abort(idleError);
    }
    idleTimer = setTimeout(checkIdle, noProgressMs);
    const timer = setInterval(async () => {
        if (busy || loading.signal.aborted) return;
        busy = true;
        const stalled = performance.now() - loading.lastRead > 8000;
        const status = await desktopRequest({ model, loadId, stalled });
        if (status?.pending || status?.ready) controller.abort(status);
        busy = false;
    }, 400);
    try {
        // Cache Storage can ignore AbortSignal while it looks up a response.
        // Stop waiting, then let asset() discard any late result before fetching.
        const bytes = await Promise.race([getBytes(loading), stopped]);
        clearTimeout(idleTimer);
        if (idleError) throw idleError;
        if (loading.signal.aborted) return { status: loading.signal.reason };
        // Another dock might have finished between the last poll and this read.
        return { bytes, status: await desktopRequest({ model, loadId }) };
    } catch (error) {
        if (loading.signal.aborted && !idleError) return { status: loading.signal.reason };
        // Release the failed read. A waiting dock can still supply this line.
        clearInterval(timer);
        clearTimeout(idleTimer);
        if (idleError) {
            let releaseTimer;
            try {
                const status = await Promise.race([
                    desktopRequest({ model, loadId, stalled: true }).catch(() => null),
                    new Promise(resolve => { releaseTimer = setTimeout(resolve, 1000); })
                ]);
                if (status?.pending || status?.ready) return { status, error: idleError };
            } finally {
                clearTimeout(releaseTimer);
            }
            throw idleError;
        }
        let status = await desktopRequest({ model, loadId, stalled: true });
        if (status?.loadId === loadId) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            status = await desktopRequest({ model, stalled: true });
        }
        if (status?.pending || status?.ready) return { status, error };
        throw error;
    } finally {
        clearTimeout(idleTimer);
        clearInterval(timer);
    }
}

async function desktopSession(model, getBytes, backend, createLocal, cpu) {
    async function prepare(status) {
        // A second dock opening the same voice can join an in-progress
        // transfer without reading another copy of the weights into memory.
        let lastProgress = performance.now();
        let offset = -1;
        let readError;
        while (Number.isSafeInteger(status?.offset)) {
            if (status.pending) {
                if (status.reading) lastProgress = performance.now();
                if (performance.now() - lastProgress >= 15000) break;
                await new Promise(resolve => setTimeout(resolve, status.reading ? 250 : 75));
                status = await desktopRequest(readError ? { model, stalled: true } : { model });
                continue;
            }
            let bytes;
            if (status.loadId) {
                ({ bytes, status, error: readError } = await readDesktopWeights(model, status.loadId, getBytes));
                // Time spent reading our own file doesn't count against a replacement reader.
                lastProgress = performance.now();
                if (!Number.isSafeInteger(status?.offset) || status.pending) continue;
            } else bytes = await getBytes();
            if (status.offset <= offset || status.offset >= bytes.byteLength) return false;
            offset = status.offset;
            status = await uploadWeights(model, bytes, offset);
        }
        if (readError && !status?.ready) throw readError;
        return status?.ready && status.threads;
    }
    cpu.nativeThreads = await prepare(await desktopRequest({ model })) || 0;
    if (!cpu.nativeThreads) return createLocal();
    let local;
    return {
        get outputNames() { return local ? local.outputNames : ['waveform']; },
        release() { return local?.release(); },
        async run(feeds) {
            if (!local) {
                const request = { model, ids: Array.from((feeds.input_ids || feeds.input || feeds.x).data, Number) };
                if (feeds.tones) {
                    request.tones = Array.from(feeds.tones.data, Number);
                    request.speaker = Number(feeds.sid.data[0]);
                } else if (feeds.scales) {
                    // Piper uses the same three float32 noise and pacing values on both runtimes.
                    request.scales = Array.from(feeds.scales.data);
                } else {
                    request.speed = feeds.speed.data[0];
                    if (feeds.voice) request.speaker = Number(feeds.voice.data[0]);
                    else request.style = Array.from(feeds.style.data);
                }
                if (feeds.voice_sound) {
                    // Preserve Kale's .extra.bin layout. Tiny replaces the two
                    // Nano prosody inputs with word-level sentence context.
                    request.extra = [...feeds.voice_sound.data,
                        feeds.voice_pitch_floor.data[0], feeds.voice_clamp_tail.data[0],
                        feeds.voice_clamp_thr.data[0], feeds.voice_unvoice_hz.data[0]];
                    if (feeds.ettin_ids) {
                        request.ettinIds = Array.from(feeds.ettin_ids.data, Number);
                        request.wordIndices = Array.from(feeds.widx.data, Number);
                        request.wordWeights = feeds.wavg.data;
                    } else {
                        request.extra.unshift(...feeds.voice_prosody.data, ...feeds.voice_prosody_col.data);
                    }
                }
                let result = await desktopRequest(request);
                // The shared session may have expired or been evicted by another dock.
                if (await prepare(result)) result = await desktopRequest(request);
                if (result?.samples instanceof Float32Array && result.samples.length) {
                    const output = feeds.tones ? 'y' : 'waveform';
                    return { [output]: new backend.Tensor('float32', result.samples, [result.samples.length]) };
                }
                // No samples have been emitted yet. Retry this section once in the browser.
                cpu.nativeThreads = 0;
                local = await createLocal();
            }
            return local.run(feeds);
        }
    };
}

async function createSession(source, provider, cpuModel, backend = ort, preferNative = false, cpu = primaryCpu) {
    // Nano Edge owns three browser sessions and their original files. Only
    // assemble the combined upload when a desktop session needs the bytes.
    if (cpuModel === 'nanoedge') {
        const local = async () => source.createLocal(await inferenceRuntime(false));
        return source.digest ? desktopSession(source.digest, source.load, backend, local, cpu) : local();
    }
    const settings = { executionProviders: [provider], graphOptimizationLevel: 'all' };
    if (cpuModel === 'piper') settings.enableMemPattern = false;
    // Some adapters supply their pinned digest up front. Others pass final
    // graph bytes, including any compatibility edits.
    let bytes = source.load ? null : source, digest;
    async function getBytes(loading) {
        if (!bytes) bytes = await source.load(loading);
        return bytes;
    }
    async function checksum() {
        if (digest || !self.crypto?.subtle) return digest;
        try {
            const hash = await crypto.subtle.digest('SHA-256', await getBytes());
            digest = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
        } catch (_) {}
        return digest;
    }
    if ((provider === 'wasm' || preferNative) && cpuModel && activeRequest.nativeCpu) {
        const model = source.digest || await checksum();
        if (model) {
            const graph = await desktopSession(model, getBytes, backend, createLocal, cpu);
            if (cpu.nativeThreads && preferNative) device = 'wasm';
            return graph;
        }
    }
    return createLocal();

    async function createLocal() {
        if (preferNative) {
            // A running native job can fall back mid-sentence. Tell Skip and
            // Clear to drain the WebGPU pass before it starts.
            if (device !== 'webgpu') reportProgress({ device: 'webgpu', gpuInference: true });
            device = 'webgpu';
            backend = await inferenceRuntime(true);
        }
        await getBytes();
        if (provider === 'wasm' && !cpuRuntime) backend = await inferenceRuntime(false);
        // Pico has a separate pinned graph per language. On the selected
        // WebGPU adapters Kokoro's integer convolutions also run on CPU.
        const pico = cpuModel === 'kittenpico';
        const expected = pico || cpuModel === 'paradee' ? source.digest : cpuModels[cpuModel];
        if ((provider !== 'wasm' && cpuModel !== 'kokoro') || !expected || await checksum() !== expected) {
            return backend.InferenceSession.create(bytes, settings);
        }
        try {
            const { optimizeSpeechGraph } = await import('./cpu-graph.js');
            const graph = optimizeSpeechGraph(new Uint8Array(bytes), pico ? 'kitten2' : cpuModel);
            return await backend.InferenceSession.create(graph, settings);
        } catch (error) {
            console.warn('[TTS] Falling back to the original speech graph:', error.message);
            return backend.InferenceSession.create(bytes, settings);
        }
    }
}

// Load the optional graph helper alongside the weights. Keep the original
// session settings and bytes available if the optimized graph is rejected.
function browserGraph(backend, engine, provider) {
    const helper = import('./browser-graph.js').catch(() => null);
    return async (buffer, settings) => {
        const gpu = provider !== 'wasm';
        let graph;
        try {
            const module = await helper;
            if (module) graph = await module.prepareBrowserGraph(buffer, engine, gpu);
            if (graph) {
                const options = gpu ? { ...settings, executionProviders: [
                    { ...provider, forceCpuNodeNames: [...provider.forceCpuNodeNames, 'ssn_zero'] },
                    ...settings.executionProviders.slice(1)
                ] } : settings;
                return await backend.InferenceSession.create(graph.data, options);
            }
        } catch (error) {
            if (graph) graph.undo();
            console.warn('[TTS] Using the original speech graph:', error.message);
        }
        return backend.InferenceSession.create(buffer, settings);
    };
}

async function openCompactVoice(options, provider, alternate, optimizeMini = false) {
    const { engine } = options;
    async function open() {
        const onnx = !['mesm', 'phonon', 'sano'].includes(engine);
        const [{ loadCompactVoice }, backend] = await Promise.all([
            import('./compact-engines.js'), onnx ? inferenceRuntime(provider !== 'wasm', options.nativeCpu) : null
        ]);
        const create = alternate ? source => createSession(source, 'wasm', engine, backend, false, alternate) : createSession;
        return loadCompactVoice(options, (url, previousUrl) => asset(url, reportProgress, null, previousUrl), runtime, kokoroBase, multilingualPhonemes, backend, provider, create,
            optimizeMini ? browserGraph(backend, engine, provider) : undefined);
    }
    // Piper and automatic Swahili need eSpeak. Start the independent model
    // transfer immediately, but don't orphan a session if pronunciation fails.
    const needsSpeech = engine === 'piper' || (alternate && engine === 'kittenmini');
    if (!needsSpeech || languageModule) return open();
    const [voice, speech] = await Promise.allSettled([open(), loadLanguageModule()]);
    if (voice.status === 'rejected') throw voice.reason;
    if (speech.status === 'rejected') {
        await voice.value.release();
        throw speech.reason;
    }
    return voice.value;
}

async function initialize(options, progress, recovery) {
    const smart = options.engine === 'supertonic' && /^auto-[FM][1-5]$/.test(options.voice);
    if (smart) options.voice = 'na-' + options.voice.slice(5);
    // Only already isolated pages can share WASM memory. No changes to
    // the page's COOP/COEP policies are needed for single-thread operation.
    if (!cpuRuntime && self.crossOriginIsolated && typeof SharedArrayBuffer === 'function') {
        cpuThreads = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2), Math.floor(options.threads || 1)));
    }
    const compact = ['phonon', 'nanoedge', 'kale', 'mesm', 'kittenpico', 'kittenmini', 'paradee', 'sano', 'kaletiny', 'piper'].includes(options.engine);
    // Pico has one graph per language. Mini, Paradee, Nano Edge and Kale share one across all voices.
    let model = options.model;
    if (options.engine === 'kittenpico') model = (options.voice || 'en').slice(0, 2);
    if (['mesm', 'sano', 'piper', 'melo'].includes(options.engine)) model = options.voice;
    const key = [options.engine, model, options.device, options.dtype, !!options.mac, !!options.nativeCpu].join(':');
    if (session && modelKey === key && !recovery) {
        if (smart && !options.preload) return automaticVoice(options, progress);
        if (options.engine !== 'phonon' || session.canSelectVoice?.(options.voice)) return;
    }
    if (backup && options.engine !== 'supertonic') { await backup.session.release(); backup = null; }
    if (session) await session.release();
    session = null;
    primaryCpu.nativeThreads = 0;
    modelKey = null;
    warmedLanguage = null;
    voices.clear();
    device = 'wasm';
    dtype = 'q8';
    let adapter, rdna4 = false, xeLpg = false, turing = false, preferCpu = false;
    if (options.engine === 'kokoro' || options.engine === 'melo' || options.engine === 'kittenmini' || options.engine === 'supertonic') {
        const requestedDevice = recovery ? recovery.device : options.device;
        if (requestedDevice !== 'wasm' && !(options.mac && requestedDevice === 'auto')) {
            try { adapter = navigator.gpu && await navigator.gpu.requestAdapter(); } catch (_) {}
        }
        // Software WebGPU can stall the first utterance under encoder load.
        // Leave explicit GPU selection alone, including precision requirements.
        if (requestedDevice === 'auto' && adapter &&
            (adapter.info?.isFallbackAdapter || adapter.isFallbackAdapter ||
             /swiftshader|llvmpipe|lavapipe/i.test(adapter.info?.architecture || ''))) {
            adapter = null;
        }
        if (requestedDevice === 'webgpu' && !adapter) throw new Error('GPU speech is unavailable. Choose Automatic or CPU.');
        if (adapter && /^Win/.test(navigator.platform)) {
            const { vendor, architecture } = adapter.info || {};
            rdna4 = vendor === 'amd' && architecture === 'rdna-4';
            xeLpg = vendor === 'intel' && architecture === 'xe-lpg';
            turing = vendor === 'nvidia' && architecture === 'turing';
        }
        // Compact is faster even on WASM on these adapters. The native
        // desktop CPU also beats Xe-LPG for Full and Kitten 2 Mini.
        const kokoro = options.engine === 'kokoro';
        const compactKokoro = kokoro && (recovery?.dtype || options.dtype) === 'q8';
        preferCpu = requestedDevice === 'auto' && navigator.hardwareConcurrency >= 8 &&
            ((compactKokoro && (xeLpg || turing)) || (xeLpg && options.nativeCpu && (kokoro || options.engine === 'kittenmini')));
        // Compact Kokoro on RDNA 4 is slower on the GPU and can return bad samples.
        if (rdna4 && compactKokoro) {
            progress({ message: 'Using CPU for Compact on this AMD GPU.' });
        } else if (preferCpu) {
            progress({ message: 'Using CPU for faster speech.' });
        } else if (adapter) device = 'webgpu';
    }
    // A first line in a fallback language only needs its own voice. Leave
    // the main graph uninitialized until a supported line or explicit preload.
    if (smart && !options.preload) {
        const alternate = await automaticVoice(options, progress);
        if (alternate) {
            device = 'wasm';
            dtype = alternate.dtype;
            progress({ device, dtype, message: 'Ready: CPU (' + dtype + ').' });
            return alternate;
        }
    }
    const provider = () => {
        if (device !== 'webgpu' || !(rdna4 || xeLpg || turing)) return device;
        if (options.engine === 'melo') {
            // All three pinned Melo graphs use the same masks for NonZero.
            // Transfer each boolean mask once and build its other views on CPU.
            const forceCpuNodeNames = [];
            for (const flow of [7, 5, 3]) {
                const prefix = '/sdp/flows.' + flow + '/';
                forceCpuNodeNames.push(prefix + 'Not', prefix + 'Expand_28', prefix + 'Expand_29');
            }
            return { name: 'webgpu', forceCpuNodeNames };
        }
        const mini = options.engine === 'kittenmini';
        if (!mini && !(options.engine === 'kokoro' && dtype === 'fp32')) return device;
        const forceCpuNodeNames = (mini ? miniLstm : kokoroLstm).slice();
        // Kitten 2 Mini builds frame indices from rounded durations. Keep
        // this integer work together to avoid two extra GPU readbacks.
        if (mini && (turing || rdna4)) {
            forceCpuNodeNames.push('/Clip', '/Cast', '/LessOrEqual', '/Cast_2', '/ReduceSum_1');
        }
        // Keep the rounded duration indices and the 20-element window mask
        // with their CPU consumers. This avoids two GPU readbacks per section.
        if (!mini && (turing || rdna4)) {
            forceCpuNodeNames.push('/encoder/Clip', '/encoder/Cast',
                '/decoder/decoder/generator/istft/stft/Slice_1', '/decoder/decoder/generator/istft/stft/Greater');
        }
        // RDNA 4 also needs this upsampler on CPU to avoid finite noise, even in FP32.
        if (rdna4) forceCpuNodeNames.push(mini ? '/ups.1/ConvTranspose' : '/decoder/decoder/generator/ups.1/ConvTranspose');
        return { name: 'webgpu', forceCpuNodeNames };
    };
    if (compact) {
        const load = () => {
            const optimizeMini = options.engine === 'kittenmini' && (device === 'webgpu' ?
                rdna4 || turing : !options.nativeCpu && /^Win/.test(navigator.platform) && cpuThreads === 1);
            return openCompactVoice(options, provider(), undefined, optimizeMini);
        };
        try { session = await load(); }
        catch (error) {
            if (device !== 'webgpu' || options.device !== 'auto') throw error;
            device = 'wasm';
            session = await load();
        }
        dtype = { phonon: 'q8', nanoedge: 'fp32', kale: 'int8', mesm: 'int8', kittenpico: 'int8',
            kittenmini: 'int8', paradee: 'int8', kaletiny: 'int8', piper: 'fp32', sano: session.dtype }[options.engine];
    } else if (options.engine === 'melo' || options.engine === 'supertonic') {
        const melo = options.engine === 'melo';
        const voice = options.voice || (melo ? 'ja' : 'na-F1');
        if (melo && !['ja', 'ko', 'zh'].includes(voice)) throw new Error('Choose Japanese, Korean or Mandarin.');
        const factory = melo ? (await import('./melo.js')).loadMelo : (await import('./supertonic.js')).loadSupertonic;
        dtype = 'fp32';
        const load = async () => {
            // Melo runs faster on the desktop CPU than on Xe-LPG. Keep WebGPU
            // as the fallback on older builds and when a native session fails.
            const preferNative = melo && device === 'webgpu' && xeLpg && options.device === 'auto' &&
                options.nativeCpu && navigator.hardwareConcurrency >= 8;
            // Native Melo only needs tensor constructors. Defer loading
            // the GPU runtime binary until the browser actually needs it.
            const backend = preferNative ? gpuRuntime : await inferenceRuntime(device === 'webgpu', melo);
            const target = melo ? provider() : device;
            const create = melo && options.nativeCpu && (preferNative || device === 'wasm') ?
                source => createSession(source, target, 'melo', backend, preferNative) : undefined;
            const download = url => asset(url, reportProgress);
            if (melo) {
                const createLocal = !create && target.name === 'webgpu' ?
                    browserGraph(backend, 'melo', target) : undefined;
                return factory(backend, voice, target, download, create, createLocal);
            }
            const optimizeEstimator = device === 'webgpu' ? rdna4 || xeLpg || turing :
                /^Win/.test(navigator.platform) && cpuThreads === 1;
            return factory(backend, voice, target, download, optimizeEstimator);
        };
        try { session = await load(); }
        catch (error) {
            if (device !== 'webgpu' || options.device !== 'auto') throw error;
            device = 'wasm';
            session = await load();
        }
    } else if (options.engine === 'kokoro') {
        // These adapters advertise shader-f16 but return invalid Kokoro samples.
        const invalidHalf = rdna4 || xeLpg || turing;
        const requestedDtype = recovery ? recovery.dtype : options.dtype;
        dtype = requestedDtype;
        if (dtype === 'auto') {
            // Moving Automatic from Xe-LPG to the CPU must preserve its full-precision weights.
            dtype = device === 'webgpu' || preferCpu ? 'fp32' : 'q8';
            if (device === 'webgpu' && !invalidHalf && adapter.features.has('shader-f16')) dtype = 'fp16';
        } else if (dtype === 'fp16' && invalidHalf) {
            dtype = 'fp32';
            progress({ message: 'Using full precision to avoid invalid GPU audio.' });
        }
        if (device === 'wasm' && dtype === 'fp16') throw new Error('FP16 speech requires a compatible GPU. Choose Automatic, Compact or Full quality.');
        if (device === 'webgpu' && dtype === 'fp16' && !adapter.features.has('shader-f16')) {
            throw new Error('This GPU cannot use FP16. Choose Automatic or Full quality.');
        }
        const load = async () => {
            // Keep the old URL as a cache key for previously downloaded models.
            const previous = kokoroBase + kokoroAssets.getModelFile(dtype);
            const weights = loading => asset(kokoroAssets.getModelUrl(dtype), reportProgress, loading, previous);
            const [backend, bytes] = await Promise.all([
                inferenceRuntime(device === 'webgpu', true),
                device === 'wasm' && activeRequest.nativeCpu ? { digest: kokoroDigests[dtype], load: weights } : weights()
            ]);
            ort = backend;
            // Keep WebGPU as the provider. Only specialize the CPU portion
            // of Compact on adapters tested with the same integer kernels.
            const cpuModel = dtype === 'q8' ? 'kokoro' : 'full';
            const useCpuGraph = device === 'wasm' || (dtype === 'q8' && (turing || xeLpg));
            return createSession(bytes, provider(), useCpuGraph ? cpuModel : null);
        };
        const openGraph = async () => {
            try { return await load(); }
            catch (error) {
                if (device === 'webgpu' && dtype === 'fp16' && options.dtype === 'auto') {
                    dtype = 'fp32';
                    progress({ message: 'Trying full precision on the GPU…' });
                    try { return await load(); } catch (fallbackError) { error = fallbackError; }
                }
                if (device !== 'webgpu' || options.device === 'webgpu') throw error;
                device = 'wasm';
                // Match the inference-time fallback: the CPU voice cannot use FP16.
                dtype = ['auto', 'fp16'].includes(options.dtype) ? 'q8' : options.dtype;
                progress({ message: 'GPU unavailable; loading the CPU voice…' });
                return load();
            }
        };
        // A native model transfer can start while the tokenizer and style
        // download. Only graph failures should trigger a change of backend.
        const voice = options.voice || 'af_aoede';
        const [graph, encoder, style] = await Promise.allSettled([
            openGraph(), tokenizer || loadKokoroTokenizer(),
            kokoroVoice.test(voice) ? loadKokoroVoice(voice, progress) : null
        ]);
        if (graph.status === 'rejected') throw graph.reason;
        if (encoder.status === 'rejected' || style.status === 'rejected') {
            await graph.value.release();
            throw encoder.status === 'rejected' ? encoder.reason : style.reason;
        }
        session = graph.value;
        tokenizer = encoder.value;
        if (style.value) voices.set(voice, new Float32Array(style.value));
    } else {
        const models = JSON.parse(new TextDecoder().decode(await runtime('kitten-models.json')));
        kittenConfig = models[options.model] || models.nano;
        dtype = options.model === 'nano' ? 'int8' : 'fp32';
        const url = kittenConfig.base + kittenConfig.config.model_file;
        const weights = () => asset(url, reportProgress);
        const digest = ['nano', 'micro', 'mini'].includes(options.model) && cpuModels[options.model];
        const [backend, bytes] = await Promise.all([
            inferenceRuntime(false, true),
            activeRequest.nativeCpu && digest ? { digest, load: weights } : weights()
        ]);
        ort = backend;
        session = await createSession(bytes, 'wasm', options.model);
    }
    modelKey = key;
    progress({ device, dtype, message: 'Ready: ' + (device === 'webgpu' ? 'GPU' : 'CPU') + ' (' + dtype + ').' });
}

async function loadLanguageModule() {
    if (!languageModule) {
        const { createPiperPhonemize } = await import('../../thirdparty/piper/piper-o91UDS6e.js');
        languageModule = await createPiperPhonemize({
            locateFile: name => self.SSNHostedAssetURL('../../thirdparty/piper/' + name, import.meta.url),
            print: line => { if (languageResult) languageResult(line); },
            printErr: line => {
                // When the default vocabulary lacks a symbol (e.g. Sinhala ⁿ),
                // Piper sends the full phonemes here instead of stdout. The
                // selected voice supplies its own mapping in compact-engines.
                if (languageResult && typeof line === 'string' && line.startsWith('Missing phoneme: ')) {
                    const start = line.indexOf('{"phoneme_ids":');
                    if (start >= 0) return languageResult(line.slice(start));
                }
                console.warn(line);
            }
        });
    }
}

// Pronunciation depends on the language and exact input, not the speaker.
// Keep a small, worker-local set of short lines for previews and repeated chat.
const recentPhonemes = new Map();
async function multilingualPhonemes(text, language, raw = false) {
    const key = text.length <= 120 ? language + '\0' + text : null;
    let phones = key && recentPhonemes.get(key);
    if (!phones) {
        for (let attempt = 0; ; attempt++) {
            if (!languageModule) await loadLanguageModule();
            try {
                phones = await readPhonemes(text, language);
                break;
            } catch (error) {
                // The packaged Piper runtime has a fixed heap. Like classic
                // Piper, replace a failed instance and retry this line once.
                if (!(error instanceof WebAssembly.RuntimeError) && !/^Aborted\(/.test(error.message)) throw error;
                languageModule = null;
                if (attempt || activeRequest?.cancelled) throw error;
            }
        }
        if (key) {
            if (recentPhonemes.size >= 32) recentPhonemes.delete(recentPhonemes.keys().next().value);
            recentPhonemes.set(key, phones);
        }
    }
    if (raw) return phones.slice();
    return phones.join('').replace(/d\u0292/g, '\u02a4').replace(/t\u0283/g, '\u02a7').replace(/dz/g, '\u02a3').replace(/ts/g, '\u02a6').replace(/-/g, '').trim();
}

function readPhonemes(text, language) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { languageResult = null; reject(new Error('Speech pronunciation timed out.')); }, 15000);
        languageResult = line => {
            try {
                const value = JSON.parse(line);
                if (!Array.isArray(value.phonemes)) return;
                clearTimeout(timer); languageResult = null; resolve(value.phonemes);
            } catch (_) {}
        };
        try { languageModule.callMain(['-l', language, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']); }
        catch (error) { clearTimeout(timer); languageResult = null; reject(error); }
    });
}

function prepareAudio(samples, gpu, limitPeak, phonon) {
    // Scan four samples at a time. Math.max propagates NaN, so the
    // final peak check catches both invalid samples and GPU spikes.
    if (samples.length) {
        let peak = 0, i = 0;
        for (; i + 3 < samples.length; i += 4) {
            peak = Math.max(peak, Math.abs(samples[i]), Math.abs(samples[i + 1]),
                Math.abs(samples[i + 2]), Math.abs(samples[i + 3]));
        }
        for (; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
        if (peak < (gpu ? 4 : Infinity)) {
            // Use one gain for a whole phrase, preserving its dynamics.
            if (limitPeak && peak > 1) {
                const gain = 0.98 / peak;
                for (let j = 0; j < samples.length; j++) samples[j] *= gain;
            } else if (phonon && peak > 0.98) {
                // Phonon streams continuous 80 ms blocks. A separate gain per
                // block would cause jumps. Round off just the highest peaks.
                for (let j = 0; j < samples.length; j++) {
                    const magnitude = Math.abs(samples[j]);
                    if (magnitude > 0.98) {
                        samples[j] = Math.sign(samples[j]) * (0.98 + 0.019 * Math.tanh((magnitude - 0.98) / 0.019));
                    }
                }
            }
            return;
        }
    }
    const error = new Error('Speech model returned invalid audio.');
    if (gpu) error.neuralInferenceFailure = true;
    throw error;
}

// Kitten v0.8 emits 24 kHz audio with variable padding.
function kittenAudio(samples) {
    const quiet = 0.003;
    let start = 0, end = samples.length;
    if (end < 24000) {
        // The usual 5000-sample tail can contain most of a short word.
        const limit = Math.max(1, end - 5000);
        while (end > limit && Math.abs(samples[end - 1]) < quiet) end--;
        end = Math.min(samples.length, end + 480);
    } else {
        // Skip up to 540 ms of leading silence, retaining a 60 ms lead-in.
        while (start < 14400 && Math.abs(samples[start]) < quiet) start++;
        start = Math.max(0, start - 1440);
        // Some voices are still speaking at the usual cut. Follow the word
        // through 20 ms of quiet without bringing back noise at the very end.
        end -= 5000;
        let last = end;
        for (let i = end; i < samples.length && i - last < 480; i++) {
            if (Math.abs(samples[i]) >= quiet) last = i + 1;
        }
        if (last > end) end = Math.min(samples.length, last + 480);
    }
    return samples.slice(start, end);
}

const kokoroVoice = /^(?:[abep][fm]_[a-z]+|ff_siwis|if_sara|im_nicola|hf_alpha|hf_beta|hm_omega|hm_psi)$/;

// Speakers using the same graph and pronunciation rules share compiled shaders.
// Keep a full warmup on model, device or language changes, including GPU recovery.
function warmupLanguage(options) {
    const voice = options.voice || '';
    if (!voice) return ''; // Repeated requests for the engine's default speaker.
    if (options.engine === 'kokoro') return kokoroVoice.test(voice) ? voice[0] : null;
    if (options.engine === 'kittenmini') {
        return Object.prototype.hasOwnProperty.call(self.SSNCompactVoices.kittenmini, voice) ? voice.slice(0, 2) : null;
    }
    return voice;
}

// False means the text must be split before any audio can be emitted.
async function synthesize(text, options, progress, emit) {
    if (session.speak) return (await session.speak(text, emit, options.voice, options.speed, options.expressive, ms => { options.gpuMs += ms; })) !== false;
    let feeds, output;
    if (options.engine === 'kokoro') {
        const voice = options.voice || 'af_aoede';
        if (!kokoroVoice.test(voice)) throw new Error('Choose a valid Kokoro voice.');
        const lang = { e: 'es', p: 'pt-br', f: 'fr', i: 'it', h: 'hi' }[voice[0]];
        const phonemes = lang ? await multilingualPhonemes(text, lang) : await phonemizeKokoro(text, voice[0]);
        const encoded = tokenizer(phonemes, { truncation: false }).input_ids;
        if (encoded.dims[encoded.dims.length - 1] > 510) return false;
        const ids = new ort.Tensor('int64', encoded.data, encoded.dims);
        if (!voices.has(voice)) voices.set(voice, new Float32Array(await loadKokoroVoice(voice, progress)));
        const offset = 256 * Math.min(Math.max(encoded.dims[1] - 2, 0), 509);
        const style = voices.get(voice).slice(offset, offset + 256);
        feeds = { input_ids: ids, style: new ort.Tensor('float32', style, [1, 256]), speed: new ort.Tensor('float32', [options.speed], [1]) };
    } else {
        const voice = kittenConfig.config.voice_aliases[options.voice] || options.voice;
        const table = kittenConfig.voices[voice];
        if (!table) throw new Error('Choose a valid Kitten voice.');
        if (!voices.has(voice)) voices.set(voice, new Float32Array(await asset(new URL(table.file, speechAssets).href, progress)));
        if (!kittenDictionary) {
            const symbols = '$' + ';:,.!?¡¿—…"«»"" ' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' + "ɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘'̩'ᵻ";
            kittenDictionary = new Map(Array.from(symbols, (symbol, index) => [symbol, index]));
        }
        const dictionary = kittenDictionary;
        const phonemes = (await phonemize(text, 'en-us')).join(' ');
        const normalized = (phonemes.match(/[\p{L}\p{N}_]+|[^\p{L}\p{N}_\s]/gu) || []).join(' ');
        const ids = Array.from(normalized).filter(char => dictionary.has(char)).map(char => dictionary.get(char));
        // With no surrounding words Kitten can drop the initial H or truncate
        // the vowel. Give these isolated greetings an explicit word boundary.
        const greeting = /^(hi|hey|hello)[.!?,…]*$/i.test(text);
        const tokens = greeting ? [0, dictionary.get(' '), ...ids, dictionary.get(' '), 0] : [0, ...ids, 10, 0];
        const width = table.shape[table.shape.length - 1], row = Math.min(Array.from(text).length, table.shape[0] - 1);
        feeds = { input_ids: new ort.Tensor('int64', BigInt64Array.from(tokens.map(BigInt)), [1, tokens.length]),
            style: new ort.Tensor('float32', voices.get(voice).slice(row * width, (row + 1) * width), [1, width]),
            speed: new ort.Tensor('float32', [options.speed * (kittenConfig.config.speed_priors[voice] || 1)], [1]) };
    }
    try {
        try { output = await session.run(feeds); }
        catch (error) { error.neuralInferenceFailure = true; throw error; }
        const samples = output[session.outputNames[0]].data;
        // Check even the discarded tail for a bad GPU result before committing any audio.
        if (device === 'webgpu') prepareAudio(samples, true, options.engine === 'kokoro');
        emit(options.engine === 'kitten' ? kittenAudio(samples) : samples.slice());
        return true;
    } finally {
        Object.values(feeds).forEach(tensor => tensor.dispose());
        if (output) Object.values(output).forEach(tensor => tensor.dispose());
    }
}

self.onmessage = async function(event) {
    const { id, options, cancel } = event.data;
    if (cancel != null) {
        if (activeRequest?.id === cancel) activeRequest.cancelled = true;
        return;
    }
    if (activeRequest) { self.postMessage({ id, error: 'Speech is already generating.' }); return; }
    activeRequest = { id, cancelled: false, nativeCpu: options.nativeCpu };
    const progress = data => self.postMessage({ id, progress: data }, data.chunk ? [data.chunk.buffer] : []);
    try {
        reportProgress = progress;
        const alternate = await initialize(options, progress);
        const cpu = alternate || primaryCpu;
        const threads = () => cpu.nativeThreads || ((alternate || device === 'wasm') && cpuRuntime && cpuRuntime !== gpuRuntime &&
            !['mesm', 'phonon', 'sano'].includes(options.engine) ? cpuThreads : 1);
        if (options.preload) {
            if (options.engine === 'kokoro') {
                const voice = options.voice || 'af_aoede';
                if (/^[a-z][fm]_[a-z]+$/.test(voice) && !voices.has(voice)) {
                    voices.set(voice, new Float32Array(await loadKokoroVoice(voice, progress)));
                }
            } else if (options.engine === 'kitten') {
                const voice = kittenConfig.config.voice_aliases[options.voice] || options.voice;
                const table = kittenConfig.voices[voice];
                if (table && !voices.has(voice)) voices.set(voice, new Float32Array(await asset(new URL(table.file, speechAssets).href, progress)));
            }
            if (session.prepare) await session.prepare(options.voice);
            // Style data is speaker-specific even when a second shader warmup is unnecessary.
            if (device !== 'webgpu' || (options.engine === 'supertonic' && session.warmedUp) ||
                (warmedLanguage !== null && warmedLanguage === warmupLanguage(options))) {
                self.postMessage({ id, result: { device, dtype, threads: threads(), accelerator: cpu.nativeThreads ? 'native' : undefined } });
                return;
            }
            // Run the first GPU pass before chat starts to compile the shaders.
            // Discard the output. It must never reach the player or the phrase cache.
            if (options.engine === 'kittenmini') {
                const lang = (options.voice || 'en').slice(0, 2);
                options.text = ({ hi: 'हाँ', ko: '네', ru: 'да' })[lang] || 'Hi.';
            } else options.text = options.engine === 'melo' ? ({ ja: 'はい', ko: '네', zh: '好' }[options.voice] || 'はい') : 'Hi.';
        }
        const sampleRate = (alternate?.session || session).sampleRate || 24000;
        let parts = splitText(options.text, options.stream ? 120 : 240);
        const initialCount = parts.length;
        if (options.group && !alternate && options.engine === 'supertonic') parts = groupSentences(parts);
        // Avoid a playback gap if Compact GPU inference is slower than the first sentence.
        if (options.stream && options.engine === 'kokoro' && dtype === 'q8' && device === 'webgpu' &&
            parts.length === 2 && options.text.length <= 64) parts = groupSentences(parts);
        const grouped = parts.length < initialCount;
        const chunks = [], started = performance.now();
        options.gpuMs = 0;
        let samplesOut = 0;
        const playbackOnly = options.playbackOnly && options.stream && !options.silent;
        let count = 0;
        // Mini can also supply Swahili audio in Supertonic's automatic mode.
        const engine = alternate?.engine || options.engine;
        const limitPeak = engine === 'kokoro' || engine === 'kittenpico' || engine === 'kittenmini' || engine === 'kitten';
        const emit = samples => {
            if (activeRequest.cancelled) throw new Error('Speech cancelled.');
            if (device !== 'webgpu' || session.speak) {
                prepareAudio(samples, !alternate && device === 'webgpu', limitPeak, engine === 'phonon');
            }
            samplesOut += samples.length;
            if (!alternate && options.engine === 'supertonic') session.warmedUp = true;
            if (device === 'webgpu' && (options.engine === 'kokoro' || options.engine === 'kittenmini' || options.engine === 'melo')) {
                warmedLanguage = warmupLanguage(options);
            }
            if (options.preload) { count++; return; }
            if (!playbackOnly) chunks.push(samples);
            // Transfer owned PCM directly when nobody requested a second copy as a WAV.
            if (options.stream) {
                const owned = playbackOnly && samples.byteLength === samples.buffer.byteLength;
                progress({ chunk: owned ? samples : samples.slice(), sampleRate, index: count });
            }
            count++;
        };
        for (let i = 0; i < parts.length; i++) {
            progress({ gpuInference: !alternate && device === 'webgpu',
                gpuSection: !alternate && options.engine === 'supertonic' && device === 'webgpu',
                message: 'Generating speech ' + (i + 1) + '/' + parts.length + '…' });
            let generated;
            // GPU shader errors can occur on the first run, after model loading succeeded.
            // Retry only the unfinished section; already played sections must not repeat.
            while (true) {
                if (alternate) {
                    generated = (await alternate.session.speak(parts[i], emit, alternate.voice, 1)) !== false;
                    break;
                }
                try { generated = await synthesize(parts[i], options, progress, emit); break; }
                catch (error) {
                    // A skipped GPU pass may still finish with invalid samples before emit checks cancellation.
                    if (activeRequest.cancelled) throw new Error('Speech cancelled.');
                    if (!error.neuralInferenceFailure || device !== 'webgpu') throw error;
                    if (dtype === 'fp16') {
                        progress({ message: 'Trying full precision on the GPU…' });
                        await initialize(options, progress, { device: 'webgpu', dtype: 'fp32' });
                    } else if (options.device === 'auto') {
                        progress({ message: 'GPU unavailable; loading the CPU voice…' });
                        await initialize(options, progress, { device: 'wasm', dtype: ['auto', 'fp16'].includes(options.dtype) ? 'q8' : options.dtype });
                    } else { throw error; }
                }
            }
            if (!generated) {
                const length = Array.from(parts[i]).length;
                if (length < 2) throw new Error('Speech cannot fit in the model.');
                parts.splice(i, 1, ...splitText(parts[i], Math.floor(length / 2)));
                i--;
            }
        }
        if (!count) throw new Error('No speech was generated.');
        const generationMs = performance.now() - started;
        const fadeEdges = options.engine !== 'phonon' && options.engine !== 'mesm';
        const blob = playbackOnly || options.preload ? null : chunksToWav(chunks, sampleRate, 0, fadeEdges);
        self.postMessage({ id, result: {
            blob, device: alternate ? 'wasm' : device, dtype: alternate ? alternate.dtype : dtype,
            threads: alternate?.engine === 'sano' ? 1 : threads(), accelerator: cpu.nativeThreads ? 'native' : undefined,
            chunks: count, generationMs, gpuMs: options.gpuMs,
            audioMs: samplesOut * 1000 / sampleRate, sampleRate, engine,
            voice: alternate?.voice || options.voice, grouped: !!grouped, missingPack: options.missingPack
        } });
    } catch (error) { self.postMessage({ id, error: error.message || String(error) }); }
    finally { reportProgress = null; activeRequest = null; }
};
