// sanoTTS worker adapter, based on sanotts-web 0.3.0. Only the selected voice's
// weights are downloaded. The synthesizers and pronunciation data ship with SSN.
const MAX_IDS = 1024;
const ARENA_BYTES = 16 * 1024 * 1024;

// Use the packaged binary even when the host serves the worker and assets from different paths.
async function instantiate(create, bytes, data) {
    const module = await WebAssembly.compile(bytes);
    return create({
        getPreloadedPackage: () => data,
        instantiateWasm(imports, ready) {
            const instance = new WebAssembly.Instance(module, imports);
            ready(instance);
            return instance.exports;
        }
    });
}

async function pronunciation(runtime) {
    const [{ default: create }, wasm, data] = await Promise.all([
        import('../../thirdparty/neural-tts/sano/snt_g2p.js'),
        runtime('sano/snt_g2p.wasm'), runtime('sano/snt_g2p.data')
    ]);
    const g = await instantiate(create, wasm, data);
    if (g._snt_g2p_init() !== 0) throw new Error('Cannot initialize sanoTTS pronunciation.');
    return g;
}

async function synthesizer(voice, runtime) {
    const heart = voice === 'heart', nano = voice === 'heartnano';
    const [{ default: create }, wasm] = await Promise.all([
        nano ? import('../../thirdparty/neural-tts/sano/snt_nano_heartnano.js') :
        heart ? import('../../thirdparty/neural-tts/sano/snt_nano_heart.js') :
            import('../../thirdparty/neural-tts/sano/snt_voice.js'),
        runtime('sano/snt_' + (nano || heart ? 'nano_' + voice : 'voice') + '.wasm')
    ]);
    return instantiate(create, wasm);
}

function allocate(module, bytes) {
    const ptr = module._malloc(bytes);
    if (!ptr) throw new Error('Not enough memory for this voice.');
    return ptr;
}

// Some voices store half-precision weights following an unchanged binary header.
// Expand directly into the decoder's memory once, when loading the voice.
function install(module, bytes, meta, part) {
    if (bytes.byteLength !== meta[part + '_bytes']) throw new Error('Incomplete sanoTTS voice data.');
    if (meta.weights !== 'f16') {
        const ptr = allocate(module, bytes.byteLength);
        module.HEAPU8.set(new Uint8Array(bytes), ptr);
        return ptr;
    }
    const { meta_bytes: header, weight_floats: count } = meta[part + '_dims'];
    if (header + 2 * count !== bytes.byteLength || header % 4) throw new Error('Invalid sanoTTS weights.');
    const ptr = allocate(module, header + count * 4);
    module.HEAPU8.set(new Uint8Array(bytes, 0, header), ptr);
    const at = (ptr + header) >> 2;
    if (typeof Float16Array !== 'undefined') {
        module.HEAPF32.set(new Float16Array(bytes, header), at);
    } else {
        // Older OBS browser sources do not have Float16Array.
        const words = new Uint16Array(bytes, header);
        const scales = Array.from({ length: 32 }, (_, i) => Math.pow(2, Math.max(1, i) - 25));
        for (let i = 0; i < count; i++) {
            const bits = words[i], exponent = (bits >> 10) & 31;
            const magnitude = ((bits & 1023) + (exponent ? 1024 : 0)) * scales[exponent];
            module.HEAPF32[at + i] = bits & 32768 ? -magnitude : magnitude;
        }
    }
    return ptr;
}

async function weights(load, voice) {
    const base = 'web/voices/' + voice + '/';
    const meta = JSON.parse(new TextDecoder().decode(await load(base + 'meta.json')));
    if (meta.key !== voice || ![22050, 24000].includes(meta.sample_rate)) throw new Error('Invalid sanoTTS voice.');
    const files = [meta.front || 'front_f32.bin', meta.dec || 'dec_f32.bin'];
    if (!files.every(name => /^(front|dec|model)_(q8|f16|f32)\.bin$/.test(name))) throw new Error('Invalid sanoTTS file.');
    return [meta, ...await Promise.all(files.map(name => load(base + name)))];
}

async function arabicVowels(download) {
    const base = 'https://raw.githubusercontent.com/Ampixa/sanoTTS/aa1deb1e3914cf53e64cd4958d7acc9a4b31ce5a/web/tashkeel/';
    const [{ TashkeelDiacritizer }, config, weights] = await Promise.all([
        import('../../thirdparty/neural-tts/sano/tashkeel.js'),
        download(base + 'tashkeel.json'), download(base + 'tashkeel-q16.bin')
    ]);
    return new TashkeelDiacritizer(JSON.parse(new TextDecoder().decode(config)), weights);
}

export async function loadSano(load, voice, runtime, download) {
    const nano = voice === 'heartnano' || voice === 'heart';
    const [g, v, [meta, frontBytes, decBytes], vowels] = await Promise.all([
        pronunciation(runtime), synthesizer(voice, runtime), weights(load, voice),
        voice === 'arabic' && arabicVowels(download),
        nano && import('../../thirdparty/neural-tts/sano/trellis_frontend.js')
    ]);
    let frontend;
    if (nano) {
        if ((v._snt_nano_wasm_weight_format() === 1) !== (meta.weights === 'f32')) throw new Error('Wrong sanoTTS precision.');
        frontend = self.SaanoTrellisFrontend.createFrontend({ module: g });
    } else {
        const setVoice = g.cwrap('snt_g2p_set_voice', 'number', ['string', 'number']);
        if (setVoice(meta.espeak_voice, meta.g2p_voice_slot) !== 0) throw new Error('Cannot select sanoTTS language.');
    }

    const front = install(v, frontBytes, meta, 'front'), dec = install(v, decBytes, meta, 'dec');
    const capacity = meta.sample_rate * 30;
    const out = allocate(v, capacity * 4), ids = allocate(v, MAX_IDS * 4);
    const source = nano ? v : g;
    const input = nano ? 0 : allocate(g, MAX_IDS * 4);
    const arena = nano ? allocate(v, ARENA_BYTES) : 0, seed = nano ? allocate(v, 8) : 0;

    return {
        sampleRate: meta.sample_rate,
        dtype: meta.weights === 'int8' ? 'int8' : 'fp32',
        release() {
            for (const ptr of [front, dec, out, ids, arena, seed]) if (ptr) v._free(ptr);
            if (input) g._free(input);
        },
        speak(text, emit) {
            if (vowels) text = vowels.diacritize(text);
            const size = source.lengthBytesUTF8(text) + 1;
            const ptr = allocate(source, size);
            try {
                source.stringToUTF8(text, ptr, size);
                let count;
                if (nano) {
                    const tokens = frontend.textToIds(text).ids;
                    v.HEAP32.set(tokens, ids >> 2);
                    if (v._snt_nano_wasm_seed_from_text(ptr, seed) !== 0) throw new Error('Cannot prepare sanoTTS text.');
                    count = v._snt_nano_wasm_synthesize(front, dec, ids, tokens.length, 0, v.HEAPU32[seed >> 2],
                        v.HEAPU32[(seed >> 2) + 1], arena, ARENA_BYTES, out, capacity);
                } else {
                    const n = g._snt_g2p_text_to_ids(ptr, input, MAX_IDS);
                    if (n > meta.front_dims.d_max_tokens || n >= MAX_IDS) return false;
                    if (n <= 0) throw new Error('No words found for this voice.');
                    v.HEAP32.set(g.HEAP32.subarray(input >> 2, (input >> 2) + n), ids >> 2);
                    count = v._snt_voice_synthesize(front, dec, ids, n, meta.length_scale, out, capacity);
                }
                if (count >= capacity) return false;
                if (count <= 0) throw new Error('sanoTTS could not synthesize this text (' + count + ').');
                emit(v.HEAPF32.slice(out >> 2, (out >> 2) + count));
            } catch (error) {
                if (error.kind === 'too_long') return false;
                throw error;
            } finally {
                source._free(ptr);
            }
        }
    };
}
