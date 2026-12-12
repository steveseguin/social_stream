// CPU speech adapters for the shared neural worker. All executable code ships with SSN.
import { ort, phonemizeKokoro } from '../../thirdparty/neural-tts/runtime.js';
import './compact-voices.js';

const models = {
    phonon: 'gradium/phonon-31m-en/resolve/0a1604157a6c659480e779361a61f809451d0d49/',
    voices: 'gradium/phonon-voices/resolve/bedb08b99d9e5470eb17fc0005b0049c7e54f748/',
    nanoedge: 'drmhse/nano-edge-tts-standalone/resolve/4a13cf6c24be11412108a1f31d63da86137ca815/',
    kale: 'KaleComputer/kale-tts-1-nano/resolve/5421c973389b50a0100f91070157a3879e7a3889/',
    mesm: 'mesmertech/mesm-tts/resolve/1b14d5c9f905ab40a43bac50c0c80babca407b02/',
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
            if (!ids) return false;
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

async function singleGraph(engine, load, voice, voiceData, create, multilingualPhonemes) {
    const pico = engine === 'kittenpico';
    const lang = pico ? voice.slice(0, 2) : (voice === 'amy' || voice === 'jack' ? 'b' : 'a');
    const [weights, pack, config, extra] = await Promise.all([
        load(pico ? 'kitten_tts_2_pico_' + lang + '.onnx' : 'kale-tts-1-nano.onnx'),
        load(pico ? 'voices_' + lang + '.npz' : 'voices/' + voiceData + '.bin'),
        load(pico ? 'vocab.json' : 'tokenizer.json'),
        pico ? null : load('voices/' + voiceData + '.extra.bin')
    ]);
    const vocabulary = JSON.parse(new TextDecoder().decode(config));
    // Pico packs contain uncompressed, unaligned NumPy tables. Copy only the requested table.
    const styles = new Float32Array(pico ? pack.slice(voiceData, voiceData + 510 * 256 * 4) : pack);
    if (styles.length !== 510 * 256) throw new Error('Invalid speech voice table.');
    const feeds = { speed: floats(Float32Array.of(1)) };
    if (!pico) {
        const a = new Float32Array(extra);
        feeds.voice_prosody = floats(a.slice(0, 32), [1, 32]);
        feeds.voice_prosody_col = floats(a.slice(32, 64), [1, 32, 1]);
        feeds.voice_sound = floats(a.slice(64, 80), [1, 16]);
        ['pitch_floor', 'clamp_tail', 'clamp_thr', 'unvoice_hz'].forEach((name, i) => {
            feeds['voice_' + name] = floats(a.slice(80 + i, 81 + i), [1, 1]);
        });
    }
    if (pico) {
        // ONNX Runtime Web has no float64 CumSum. All eight pinned int8 graphs have
        // the same Cast before this sum. Verify the node and change DOUBLE to FLOAT.
        const bytes = new Uint8Array(weights);
        const offset = 432359;
        const cast = '/Cast_3"\x04Cast*\t\n\x02to\x18\x0b';
        if (new TextDecoder().decode(bytes.subarray(offset, offset + cast.length)) !== cast) {
            throw new Error('Unexpected Kitten Pico model.');
        }
        bytes[offset + cast.length - 1] = 1;
    }
    const graph = await create(weights);
    return async function(text, emit) {
        const ids = await tokens(text, lang === 'en' ? 'a' : lang, pico ? vocabulary : vocabulary.model.vocab, multilingualPhonemes);
        if (!ids) return false;
        if (pico) ids.splice(-1, 0, 10);
        const style = styleRow(styles, ids.length - (pico ? 1 : 3));
        const output = await graph.run({ ...feeds, input_ids: ints(ids), style });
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

async function nanoEdge(load, voice, loadKokoroVoice, create, runtime) {
    const [pack, config] = await Promise.all([loadKokoroVoice(voice), load('config.json')]);
    const styles = new Float32Array(pack);
    const { vocab, tags } = JSON.parse(new TextDecoder().decode(config));
    async function graph(name) {
        const filename = name + '.onnx';
        // The packaged decoder graph casts to float32. Its original weights stay on demand.
        const graphBytes = name === 'decoder' ? runtime('nano-decoder.onnx') : load('onnx/' + filename);
        const [weights, external] = await Promise.all([graphBytes, load('onnx/' + filename + '.data')]);
        return create(weights, [{ path: filename + '.data', data: new Uint8Array(external) }]);
    }
    const encoder = await graph('text_encoder'), frames = await graph('text_frames'), decoder = await graph('decoder');
    return async function(text, emit) {
        const ids = await tokens(text, voice[0], vocab);
        if (!ids) return false;
        const style = styleRow(styles, ids.length - 3);
        // SSN's phonemizer has no part-of-speech tagger. Use the model's unknown tag for words.
        const tagIds = ids.map(id => id === vocab[' '] ? tags['<sp>'] : 0);
        const encoded = await encoder.run({ ids: ints(ids), tags: ints(tagIds), style, speed: floats(Float32Array.of(1)) });
        const count = encoded.dur.data.reduce((sum, n) => sum + Number(n), 0);
        if (count < 1 || count > 2400) return false;
        const features = await frames.run({ ...encoded, style, frames: floats(new Float32Array(count)) });
        const output = await decoder.run({ ...features, style, ...noiseInputs(features.f0.data.length * 300) });
        emit(output.audio.data);
    };
}

export async function loadCompactVoice(options, download, runtime, kokoroBase, multilingualPhonemes) {
    const engine = options.engine;
    const catalog = self.SSNCompactVoices[engine];
    const voice = options.voice || Object.keys(catalog)[0];
    if (!Object.prototype.hasOwnProperty.call(catalog, voice)) throw new Error('Choose a valid voice for this model.');
    const data = catalog[voice][1];
    const load = (file, name = engine) => download('https://huggingface.co/' + models[name] + file);
    if (engine === 'phonon') return phonon(load, data, runtime);
    if (engine === 'mesm') return mesm(load, voice, runtime);

    const graphs = [];
    async function create(bytes, externalData) {
        const settings = { executionProviders: ['wasm'] };
        if (externalData) settings.externalData = externalData;
        const graph = await ort.InferenceSession.create(bytes, settings);
        graphs.push(graph);
        return graph;
    }
    const release = () => Promise.all(graphs.map(graph => graph.release()));
    try {
        const speak = engine === 'nanoedge'
            ? await nanoEdge(load, voice, name => download(kokoroBase + 'voices/' + name + '.bin'), create, runtime)
            : await singleGraph(engine, load, voice, data, create, multilingualPhonemes);
        return { speak, release };
    } catch (error) {
        await release();
        throw error;
    }
}
