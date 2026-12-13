// CPU speech adapters for the shared neural worker. All executable code ships with SSN.
import { phonemizeKokoro } from '../../thirdparty/neural-tts/runtime.js';
import './compact-voices.js';

let ort;
const models = {
    phonon: 'gradium/phonon-31m-en/resolve/0a1604157a6c659480e779361a61f809451d0d49/',
    voices: 'gradium/phonon-voices/resolve/bedb08b99d9e5470eb17fc0005b0049c7e54f748/',
    nanoedge: 'drmhse/nano-edge-tts-standalone/resolve/4a13cf6c24be11412108a1f31d63da86137ca815/',
    kale: 'KaleComputer/kale-tts-1-nano/resolve/5421c973389b50a0100f91070157a3879e7a3889/',
    mesm: 'mesmertech/mesm-tts/resolve/1b14d5c9f905ab40a43bac50c0c80babca407b02/',
    piper: 'rhasspy/piper-voices/resolve/5e5cbfd83ff2692b1220d72e3effc4a4a62c6dd7/',
    sano: 'ampixa/sanoTTS/resolve/72ad9e997d03724e100aa0ca86200cd67ab5e8f2/',
    paradee: 'sahilmahendrakar/Paradee-8M-v1.3/resolve/b569f5efb789af5ba643a44af348427242ceb784/',
    kittenmini: 'KittenML/kitten-tts-2-mini/resolve/8e89ae2a718ee4bb893c67d67657e520e6112faf/',
    kaletiny: 'KaleComputer/kale-tts-1-tiny/resolve/ceb608294c99428dafb093b4a12613415b215720/',
    kittenpico: 'KittenML/kitten-tts-2-pico/resolve/a5632deac7d92f6178db814d933eba746a97f2dc/'
};

async function phonon(load, voiceId, runtime) {
    const wasm = await import('../../thirdparty/neural-tts/phonon_tts.js');
    await wasm.default({ module_or_path: await runtime('phonon_tts_simd_bg.wasm') });
    const [weights, tokenizer, config, voice] = await Promise.all([
        load('model.q8.gguf'), load('tokenizer.json'), load('config.json'), load('voices/' + voiceId + '.safetensors', 'voices')
    ]);
    const model = await wasm.Model.load(new Uint8Array(weights), new Uint8Array(tokenizer), new Uint8Array(config),
        'q8', 'en', undefined, undefined, 'cpu');
    try {
        const index = model.add_voice(new Uint8Array(voice));
        await model.flush();
        return {
            release: () => model.free(),
            async speak(text, emit) {
                model.start_generation(index, text, 0.3, BigInt('4242424242424242'));
                try {
                    while (model.next_chunk() !== undefined) {
                        let pcm;
                        while ((pcm = await model.generation_step()) !== undefined) emit(pcm);
                    }
                } finally { model.stop_generation(); }
            }
        };
    } catch (error) {
        model.free();
        throw error;
    }
}

// These models use the Kokoro symbol set, with slightly different IPA spellings.
async function tokens(text, language, vocab, multilingualPhonemes) {
    let ipa;
    if (language === 'a' || language === 'b') {
        ipa = await phonemizeKokoro(text, language);
        ipa = ipa.replace(/eɪ/g, 'A').replace(/aɪ/g, 'I').replace(/aʊ/g, 'W').replace(/ɔɪ/g, 'Y')
            .replace(/əʊ/g, 'Q').replace(/oʊ/g, 'O').replace(/(\S)\u0329/g, 'ᵊ$1');
        if (language === 'a') ipa = ipa.replace(/ɚ/g, 'əɹ').replace(/ɜː(?!ɹ)/g, 'ɜɹ').replace(/ː/g, '').replace(/ɾ/g, 'T');
    } else {
        const code = language === 'pt' ? 'pt-br' : language;
        ipa = (await multilingualPhonemes(text, code)).replace(/[ɭɫ]/g, 'l');
    }
    ipa = ipa.replace(/tʃ/g, 'ʧ').replace(/dʒ/g, 'ʤ').replace(/ts/g, 'ʦ').replace(/dz/g, 'ʣ');
    const ids = Array.from(ipa, ch => vocab[ch]).filter(id => id !== undefined);
    if (ids.length > 509) return null;
    if (!ids.length) throw new Error('No words found for the selected voice.');
    return [0, ...ids, 0];
}

async function mesm(load, voice, runtime) {
    const { createEngine } = await import('../../thirdparty/neural-tts/pdn.mjs');
    const [weights, wasm, config] = await Promise.all([
        load(voice === 'heart' ? 'web/v2/models/v2f_lite.pdn' : 'web/voices/' + voice + '.pdn'),
        runtime('pdn.wasm'), load('tokenizer.json')
    ]);
    const engine = await createEngine(weights, { wasm, int8: true, relaxed: false });
    const vocab = JSON.parse(new TextDecoder().decode(config)).model.vocab;
    return {
        release() {},
        async speak(text, emit) {
            const ids = await tokens(text, 'a', vocab);
            if (!ids || ids.length > engine.cfg.text.max_pos) return false;
            for (const pcm of engine.stream(ids)) emit(pcm);
        }
    };
}

function ints(ids) {
    return new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
}

function floats(data, dims) {
    return new ort.Tensor('float32', data, dims || [data.length]);
}

function styleRow(styles, row) {
    const offset = Math.min(row, 509) * 256;
    return floats(styles.subarray(offset, offset + 256), [1, 256]);
}

// Keep a few speaker tables alongside the live graph, without retaining every voice tried.
function speakerTables(loadTable) {
    const tables = new Map();
    return async voice => {
        if (!tables.has(voice)) {
            const table = await loadTable(voice);
            if (tables.size >= 6) tables.delete(tables.keys().next().value);
            tables.set(voice, table);
        }
        return tables.get(voice);
    };
}

// These Piper packs use eSpeak, with a different phoneme table per voice.
// The packaged phonemizer's default numeric IDs are not interchangeable.
async function piper(load, voice, create, multilingualPhonemes) {
    const [locale, speaker, quality] = voice.split('-');
    const path = [locale.slice(0, 2), locale, speaker, quality, voice + '.onnx'].join('/');
    const [weights, metadata] = await Promise.all([load(path), load(path + '.json')]);
    const config = JSON.parse(new TextDecoder().decode(metadata));
    const map = config.phoneme_id_map;
    const { noise_scale, length_scale, noise_w } = config.inference;
    const graph = await create(weights);
    const sid = config.num_speakers > 1 ? new ort.Tensor('int64', BigInt64Array.of(BigInt(0)), [1]) : null;
    return {
        sampleRate: config.audio.sample_rate,
        async speak(text, emit, selected, speed) {
            const phonemes = await multilingualPhonemes(text, config.espeak.voice, true);
            const ids = [...map['^'], ...map['_']];
            for (const phone of phonemes) {
                if (Object.prototype.hasOwnProperty.call(map, phone)) ids.push(...map[phone], ...map['_']);
            }
            ids.push(...map['$']);
            // Limit the decoder's working memory for long messages and slow speech.
            const pace = length_scale * (speed || 1);
            if (ids.length * Math.max(1, pace) > 600) return false;
            const feeds = {
                input: ints(ids),
                input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]),
                scales: floats(Float32Array.of(noise_scale, pace, noise_w))
            };
            if (sid) feeds.sid = sid;
            const output = await graph.run(feeds);
            const audio = output[graph.outputNames[0]].data;
            // Several packs were recorded much quieter than the other voices.
            // Use a fixed boost per voice, leaving headroom on louder phrases.
            const boost = { cy: 4, et: 4, ca: 2, gu: 2 }[config.espeak.voice];
            if (boost) {
                let peak = 0;
                for (let i = 0; i < audio.length; i++) peak = Math.max(peak, Math.abs(audio[i]));
                const gain = Math.min(boost, 0.96 / Math.max(peak, 0.001));
                for (let i = 0; i < audio.length; i++) audio[i] *= gain;
            }
            emit(audio);
        }
    };
}

async function paradee(load, create, multilingualPhonemes) {
    const [weights, config] = await Promise.all([load('onnx/paradee_int8.onnx'), load('config.json')]);
    const { voices, vocab } = JSON.parse(new TextDecoder().decode(config));
    const graph = await create(weights);
    const speed = floats(Float32Array.of(1));
    return async function(text, emit, voice) {
        const index = self.SSNCompactVoices.paradee[voice][1];
        const lang = voice.startsWith('en-') ? voices[index][0] : voice.slice(0, 2);
        const ids = await tokens(text, lang, vocab, multilingualPhonemes);
        if (!ids) return false;
        const speaker = new ort.Tensor('int64', BigInt64Array.of(BigInt(index)), [1]);
        const output = await graph.run({ input_ids: ints(ids), speed, voice: speaker });
        emit(output.waveform.data);
    };
}

async function singleGraph(engine, load, firstVoice, create, multilingualPhonemes, native) {
    const mini = engine === 'kittenmini';
    const kitten = mini || engine === 'kittenpico';
    let language = firstVoice.slice(0, 2);
    const graphFile = mini ? 'kitten_tts_2_mini.onnx' :
        kitten ? 'kitten_tts_2_pico_' + language + '.onnx' : 'kale-tts-1-nano.onnx';
    const loadPack = lang => load('voices_' + lang + '.npz');
    let pack;
    const table = speakerTables(async voice => {
        const data = self.SSNCompactVoices[engine][voice][1];
        // Mini shares one graph across languages. Keep only the current language pack.
        const lang = voice.slice(0, 2);
        if (mini && lang !== language) {
            pack = await loadPack(lang);
            language = lang;
        }
        const [style, extra] = kitten ? [pack.slice(data, data + 510 * 256 * 4)] :
            await Promise.all([load('voices/' + data + '.bin'), load('voices/' + data + '.extra.bin')]);
        const styles = new Float32Array(style);
        if (styles.length !== 510 * 256) throw new Error('Invalid speech voice table.');
        const feeds = { speed: floats(Float32Array.of(1)) };
        if (!kitten) {
            const a = new Float32Array(extra);
            feeds.voice_prosody = floats(a.slice(0, 32), [1, 32]);
            feeds.voice_prosody_col = floats(a.slice(32, 64), [1, 32, 1]);
            feeds.voice_sound = floats(a.slice(64, 80), [1, 16]);
            ['pitch_floor', 'clamp_tail', 'clamp_thr', 'unvoice_hz'].forEach((name, i) => {
                feeds['voice_' + name] = floats(a.slice(80 + i, 81 + i), [1, 1]);
            });
        }
        return { styles, feeds };
    });
    async function loadWeights() {
        const weights = await load(graphFile);
        if (!kitten) return weights;
        // ONNX Runtime Web has no float64 CumSum. The pinned int8 graphs have
        // the same Cast before this sum. Verify the node and change DOUBLE to FLOAT.
        const bytes = new Uint8Array(weights);
        const offset = mini ? 454023 : 432359;
        const cast = '/Cast_3"\x04Cast*\t\n\x02to\x18\x0b';
        if (new TextDecoder().decode(bytes.subarray(offset, offset + cast.length)) !== cast) {
            throw new Error('Unexpected Kitten TTS 2 model.');
        }
        bytes[offset + cast.length - 1] = 1;
        return weights;
    }
    // A second desktop dock can reuse the verified Mini graph without reading
    // another 83 MB. The digest includes the existing CumSum adjustment.
    const [weights, config, firstPack] = await Promise.all([
        native && mini ? {
            digest: '96a06a7066bc7f2f7619decc3071287fd139ecf1959cb8fe0a0ae887979b2a36',
            load: loadWeights
        } : loadWeights(),
        load(kitten ? 'vocab.json' : 'tokenizer.json'), kitten ? loadPack(language) : table(firstVoice)
    ]);
    const vocabulary = JSON.parse(new TextDecoder().decode(config));
    if (kitten) pack = firstPack;
    const graph = await create(weights);
    return async function(text, emit, voice) {
        const lang = kitten && !voice.startsWith('en-') ? voice.slice(0, 2) : (voice === 'amy' || voice === 'jack' ? 'b' : 'a');
        if (mini && lang === 'hi') text = text.replace(/[।॥]/g, '.');
        const [{ styles, feeds }, ids] = await Promise.all([
            table(voice), tokens(text, lang, kitten ? vocabulary : vocabulary.model.vocab, multilingualPhonemes)
        ]);
        if (!ids) return false;
        if (kitten) ids.splice(-1, 0, 10);
        const style = styleRow(styles, ids.length - (kitten ? 1 : 3));
        let output;
        try { output = await graph.run({ ...feeds, input_ids: ints(ids), style }); }
        catch (error) { error.neuralInferenceFailure = true; throw error; }
        emit(output.waveform.data);
    };
}

// The Nano Edge decoder expects white breath noise and slow pitch jitter at 24 kHz.
function noiseInputs(length) {
    const noise = new Float32Array(length), jitter = new Float32Array(length);
    let slow = 0;
    for (let i = 0; i < length; i += 2) {
        const radius = Math.sqrt(-2 * Math.log(1 - Math.random()));
        const angle = 2 * Math.PI * Math.random();
        noise[i] = radius * Math.cos(angle);
        noise[i + 1] = radius * Math.sin(angle);
        slow += 0.00652 * (Math.random() + Math.random() - 1 - slow);
        jitter[i] = jitter[i + 1] = slow * 2;
    }
    return { noise: floats(noise, [1, length]), jitter: floats(jitter, [1, length]) };
}

async function nanoEdge(load, loadKokoroVoice, create, runtime, createCpuSession) {
    const table = speakerTables(async voice => new Float32Array(await loadKokoroVoice(voice)));
    async function graphData(name) {
        const filename = name + '.onnx';
        // The packaged decoder graph casts to float32. Its original weights stay on demand.
        const graphBytes = name === 'decoder' ? runtime('nano-decoder.onnx') : load('onnx/' + filename);
        const [weights, external] = await Promise.all([graphBytes, load('onnx/' + filename + '.data')]);
        return [weights, [{ path: filename + '.data', data: new Uint8Array(external) }]];
    }
    // A warm desktop session already has all three graph/data pairs.
    let files;
    const graphs = () => files ||= Promise.all(['text_encoder', 'text_frames', 'decoder'].map(graphData));
    const [config] = await Promise.all([load('config.json'), createCpuSession ? null : graphs()]);
    const { vocab, tags } = JSON.parse(new TextDecoder().decode(config));
    async function createLocal(backend = ort) {
        ort = backend;
        // Initialize sequentially on one WASM heap. The parent owns all three sessions.
        const [encoderData, frameData, decoderData] = await graphs();
        const encoder = await create(...encoderData);
        const frames = await create(...frameData);
        const decoder = await create(...decoderData);
        return {
            async run({ input_ids: ids, style, speed }) {
                // SSN has no part-of-speech tagger. Use the model's unknown tag for words.
                const tagIds = Array.from(ids.data, id => Number(id) === vocab[' '] ? tags['<sp>'] : 0);
                const encoded = await encoder.run({ ids, tags: ints(tagIds), style, speed });
                const count = encoded.dur.data.reduce((sum, n) => sum + Number(n), 0);
                if (count < 1 || count > 2400) return false;
                const features = await frames.run({ ...encoded, style, frames: floats(new Float32Array(count)) });
                const output = await decoder.run({ ...features, style, ...noiseInputs(features.f0.data.length * 300) });
                return { waveform: output.audio };
            }
        };
    }
    const session = createCpuSession ? await createCpuSession({
        // The desktop encoder uses this revision's space ID and tag.
        digest: vocab[' '] === 16 && tags['<sp>'] === 1 ?
            'b408844964560e019a60614736f526425cba70aeead6ebbf8c5eef62498c965f' : null,
        async load() {
            const pairs = await graphs();
            return new Blob(pairs.flatMap(([graph, external]) => [graph, external[0].data])).arrayBuffer();
        },
        createLocal
    }, 'wasm', 'nanoedge', ort) : await createLocal();
    return async function(text, emit, voice) {
        const [styles, ids] = await Promise.all([table(voice), tokens(text, voice[0], vocab)]);
        if (!ids) return false;
        const style = styleRow(styles, ids.length - 3);
        const output = await session.run({ input_ids: ints(ids), style, speed: floats(Float32Array.of(1)) });
        if (!output) return false;
        emit(output.waveform.data);
    };
}

export async function loadCompactVoice(options, download, runtime, kokoroBase, multilingualPhonemes, backend, provider, createCpuSession) {
    ort = backend;
    const engine = options.engine;
    const catalog = engine === 'piper' ? self.SSNPiperVoices : self.SSNCompactVoices[engine];
    const voice = options.voice || (engine === 'piper' ? '' : Object.keys(catalog)[0]);
    // Two classic Piper packs also work in the worker. Keep their manual playback path unchanged.
    const classic = options.fallback && engine === 'piper' && ['is_IS-bui-medium', 'no_NO-talesyntese-medium'].includes(voice);
    if (!classic && !Object.prototype.hasOwnProperty.call(catalog, voice)) throw new Error('Choose a valid voice for this model.');
    const data = catalog[voice]?.[1];
    const load = (file, name = engine) => download('https://huggingface.co/' + models[name] + file);
    if (engine === 'phonon') return phonon(load, data, runtime);
    if (engine === 'mesm') return mesm(load, voice, runtime);

    if (engine === 'sano') {
        const { loadSano } = await import('./sano.js');
        return loadSano(load, data, runtime, download);
    }

    const graphs = [];
    const native = options.nativeCpu && provider === 'wasm' && createCpuSession;
    async function create(bytes, externalData) {
        const settings = { executionProviders: provider === 'wasm' ? ['wasm'] : [provider, 'wasm'], graphOptimizationLevel: 'all' };
        if (engine === 'piper') settings.enableMemPattern = false;
        if (externalData) settings.externalData = externalData;
        // Nano Edge manages its three browser sessions as one desktop model.
        const graph = native && engine !== 'nanoedge' ?
            await native(bytes, provider, engine, backend) : await ort.InferenceSession.create(bytes, settings);
        graphs.push(graph);
        return graph;
    }
    const release = () => Promise.all(graphs.map(graph => graph.release()));
    try {
        if (engine === 'piper') return { release, ...await piper(load, voice, create, multilingualPhonemes) };
        let speak;
        if (engine === 'nanoedge') {
            speak = await nanoEdge(load, name => download(kokoroBase + 'voices/' + name + '.bin'), create, runtime, native);
        } else if (engine === 'paradee') {
            speak = await paradee(load, create, multilingualPhonemes);
        } else if (engine === 'kaletiny') {
            const { loadKale } = await import('../../thirdparty/neural-tts/kale/kale-tts.js');
            const model = await loadKale(ort, create, name => native && name === 'kale-tts-1-tiny.onnx' ? {
                digest: '8f255ef6f2b22c130cce15bdf92c5d420a821b2e5e39dbdef34064d52d6dc495',
                load: () => load(name)
            } : load(name));
            await model.preload(data);
            speak = async (text, emit, name) => {
                for await (const part of model.stream(text, { voice: catalog[name][1] })) emit(part.audio);
            };
        } else {
            speak = await singleGraph(engine, load, voice, create, multilingualPhonemes, native);
        }
        return {
            release,
            speak(text, emit, selected) {
                const name = selected || Object.keys(catalog)[0];
                if (!Object.prototype.hasOwnProperty.call(catalog, name)) throw new Error('Choose a valid voice for this model.');
                return speak(text, emit, name);
            }
        };
    } catch (error) {
        await release();
        throw error;
    }
}
