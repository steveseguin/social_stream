// Supertonic 3, full precision. Only model data and preset styles are fetched.
import './compact-voices.js';

const base = 'https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323/';
const sampleRate = 44100, frameSize = 512 * 6, channels = 24 * 6, steps = 8;

function parseVoice(voice) {
    const match = /^([a-z]{2})-([FM][1-5])$/.exec(voice || 'na-F1');
    if (!match || !self.SSNSupertonicLanguages[match[1]]) throw new Error('Choose a Supertonic language and voice.');
    return { lang: match[1], id: match[2] };
}

function encode(text, lang, index, expressive) {
    // Only our fixed reactions can introduce model tags. Strip literal markup below first.
    if (expressive) text = text.replace(/[😂🤣]+/gu, ' haha ').replace(/[🎉🥳]+/gu, '!');
    let line = text.normalize('NFKD').replace(/[\u2010-\u2015]/g, '-').replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"').replace(/[\[\]<>|_#@/\\]/g, ' ')
        .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '');
    line = Array.from(line, c => index[c.codePointAt(0)] >= 0 ? c : ' ').join('')
        .replace(/\s+([.,?!:;])/g, '$1').replace(/\s+/g, ' ').trim();
    if (!/[\p{L}\p{N}]/u.test(line)) return null;
    if (!/[.!?;:,'")\]}。؟।]$/.test(line)) line += '.';
    if (expressive) {
        line = line.replace(/(^|\s)(?:ha){2,}(?=[.,!? ]|$)/i, '$1<laugh>')
            .replace(/(^|\s)sigh(?=[.,!? ]|$)/i, '$1<sigh>')
            .replace(/\.{3,}(?=\s+\p{L})/u, ', <breath>');
    }
    const tagged = '<' + lang + '>' + line + '</' + lang + '>';
    return BigInt64Array.from(tagged, c => BigInt(index[c.codePointAt(0)]));
}

// Generate both Gaussian samples per pair directly into the model input.
function noise(length) {
    const data = new Float32Array(channels * length);
    for (let i = 0; i < data.length; i += 2) {
        const r = Math.sqrt(-2 * Math.log(1 - Math.random())), a = Math.random() * Math.PI * 2;
        data[i] = r * Math.cos(a);
        data[i + 1] = r * Math.sin(a);
    }
    return data;
}

export async function loadSupertonic(ort, voice, device, asset, optimize = false) {
    parseVoice(voice);
    const styles = new Map(), graphs = [], embeddings = [];
    const json = async file => JSON.parse(new TextDecoder().decode(await asset(base + file)));
    const float = (data, dims) => new ort.Tensor('float32', data, dims);
    // The optimized estimator relies on these unpadded, single-sentence masks.
    const mask = length => float(new Float32Array(length).fill(1), [1, 1, length]);
    async function prepare(voice) {
        const { id } = parseVoice(voice);
        if (!styles.has(id)) {
            const style = await json('voice_styles/' + id + '.json');
            const tensor = t => float(Float32Array.from(t.data.flat(2)), t.dims);
            styles.set(id, { ttl: tensor(style.style_ttl), dp: tensor(style.style_dp) });
        }
        return styles.get(id);
    }
    async function release() {
        for (const { ttl, dp } of styles.values()) { ttl.dispose(); dp.dispose(); }
        styles.clear();
        clearEmbeddings();
        for (const graph of graphs) await graph.release();
    }
    function clearEmbeddings() {
        for (const tensors of embeddings) for (const tensor of Object.values(tensors)) tensor.dispose();
        embeddings.length = 0;
    }
    const weights = name => asset(base + 'onnx/' + name + '.onnx');
    async function load(name, provider, bytes) {
        const graph = await ort.InferenceSession.create(bytes || await weights(name), {
            executionProviders: [provider], graphOptimizationLevel: 'all',
            // Keep each of the eight intermediate results on the GPU for the next pass.
            preferredOutputLocation: name === 'vector_estimator' && provider === 'webgpu' ? 'gpu-buffer' : 'cpu'
        });
        graphs.push(graph);
        return graph;
    }
    // Fetch the optional helper alongside the weights. Older installs can
    // still load the original estimator when the helper is unavailable.
    const optimizer = optimize === true ? import('./supertonic-graph.js').catch(() => null) : null;
    let index, predictor, encoder, estimator, vocoder, setup;
    async function loadEstimator(source) {
        const name = 'vector_estimator';
        const helper = await optimizer;
        let split;
        if (helper) {
            try { split = await helper.splitEstimator(source, device === 'webgpu'); } catch (_) {}
        }
        if (!split) return load(name, device, source);
        const start = graphs.length;
        try {
            const loop = await load(name, device, split.step);
            setup = await load(name, device, split.once);
            if (split.time) {
                // The four FP32 tensors per step depend only on i and steps.
                // Keep all eight sets (128 KiB) on this session's GPU.
                const time = await load(name, device, split.time);
                for (let i = 0; i < steps; i++) {
                    const current = float([i], [1]), total = float([steps], [1]);
                    try { embeddings.push(await time.run({ current_step: current, total_step: total })); }
                    finally { current.dispose(); total.dispose(); }
                }
            }
            return loop;
        } catch (_) {
            // The splitter compacts a private copy. Retry the original from
            // the model cache if any session or time embedding fails.
            clearEmbeddings();
            setup = null;
            while (graphs.length > start) await graphs.pop().release();
            return load(name, device);
        }
    }
    const voiceReady = prepare(voice);
    try {
        // Overlap independent transfers, but never buffer the two largest
        // files together. Create sessions serially in their original order.
        const cpu = device === 'wasm';
        let first, duration;
        [index, first, duration] = await Promise.all([
            json('onnx/unicode_indexer.json'), weights(cpu ? 'vector_estimator' : 'text_encoder'),
            weights('duration_predictor'), voiceReady
        ]);
        if (cpu) {
            // Load largest first. Smaller graphs can reuse the estimator's
            // temporary space instead of growing the heap again on mobile.
            estimator = await loadEstimator(first);
            first = null;
            const [audio, text] = await Promise.all([weights('vocoder'), weights('text_encoder')]);
            vocoder = await load('vocoder', device, audio);
            encoder = await load('text_encoder', device, text);
            predictor = await load('duration_predictor', device, duration);
        } else {
            // Keep the mixed backend's CPU initialization ahead of WebGPU.
            predictor = await load('duration_predictor', 'wasm', duration);
            encoder = await load('text_encoder', 'wasm', first);
            first = null;
            estimator = await loadEstimator(await weights('vector_estimator'));
            vocoder = await load('vocoder', device);
        }
    } catch (error) {
        // A failed download can finish before the style tensors are created.
        await voiceReady.catch(() => {});
        await release();
        throw error;
    }

    async function speak(text, emit, voice, speed, expressive, onGPU) {
        const { lang } = parseVoice(voice);
        const ids = encode(text, lang, index, expressive);
        // A separate emoji or punctuation segment must not cut off the following sentence.
        if (!ids) return;
        if (ids.length > 300) return false;
        const style = await prepare(voice);
        const text_ids = new ort.Tensor('int64', ids, [1, ids.length]), text_mask = mask(ids.length);
        let duration, text_emb, latent, latent_mask, wav, total, prepared;
        try {
            ({ duration } = await predictor.run({ text_ids, text_mask, style_dp: style.dp }));
            const samples = Math.floor(duration.data[0] * sampleRate);
            if (!Number.isFinite(samples) || samples <= 0) throw new Error('Invalid speech duration.');
            if (samples > 12 * sampleRate) return false;
            ({ text_emb } = await encoder.run({ text_ids, text_mask, style_ttl: style.ttl }));
            const length = Math.ceil(samples / frameSize);
            latent = float(noise(length), [1, channels, length]);
            latent_mask = mask(length);
            const start = performance.now();
            total = float([steps], [1]);
            // Only the latent values and step number change between passes.
            const conditioning = { text_emb, style_ttl: style.ttl, text_mask };
            if (setup) {
                prepared = await setup.run({ ...conditioning, noisy_latent: latent, latent_mask, total_step: total });
            }
            const feeds = embeddings.length ? prepared : { ...(prepared || conditioning), latent_mask };
            for (let i = 0; i < steps; i++) {
                const current = embeddings[i] ? null : float([i], [1]);
                try {
                    const timing = embeddings[i] || { current_step: current, total_step: total };
                    const next = await estimator.run({ ...feeds, noisy_latent: latent, ...timing });
                    latent.dispose();
                    latent = next.denoised_latent;
                } finally { current?.dispose(); }
            }
            ({ wav_tts: wav } = await vocoder.run({ latent }));
            // Drain the GPU queue between sentences during sustained bursts of chat.
            if (device === 'webgpu') {
                await ort.env.webgpu.device.queue.onSubmittedWorkDone();
                if (onGPU) onGPU(performance.now() - start);
            }
            emit(wav.data.slice(0, samples));
        } catch (error) {
            if (device === 'webgpu') error.neuralInferenceFailure = true;
            throw error;
        } finally {
            if (prepared) for (const tensor of Object.values(prepared)) tensor.dispose();
            for (const t of [text_ids, text_mask, duration, text_emb, latent, latent_mask, wav, total]) t?.dispose();
        }
    }
    return { sampleRate, release, prepare, speak };
}

