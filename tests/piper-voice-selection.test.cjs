const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'tts.js'), 'utf8');
const implementations = ['initPiper', 'loadPiper', 'piperTTS'].map(name => {
    const start = 'TTS.' + name + ' = async function(';
    const from = source.indexOf(start);
    assert.notEqual(from, -1, name);
    const to = source.indexOf('\n};', from);
    assert.notEqual(to, -1, name);
    return source.slice(from, to + 3);
}).join('\n');

const A = 'en_US-hfc_female-medium';
const B = 'es_MX-ald-medium';

function fixture() {
    const loads = [], synthesis = [], played = [], remembered = [], errors = [], reports = [];
    let finished = 0;
    class Piper {
        constructor(voice) { this.voice = voice; }
        init() {
            return new Promise((resolve, reject) => loads.push({ voice: this.voice, resolve, reject }));
        }
        async synthesize(text) {
            synthesis.push([this.voice, text]);
            return { voice: this.voice };
        }
    }
    const TTS = {
        piperLoaded: false, piperLoads: new Map(), premiumSerial: 0,
        piperSettings: { voice: A, speed: 1 }, useNeuralWorker: () => false,
        getVoiceOverride: options => options?.voice,
        splitSpeechIntro: () => null, getPhraseClipId: () => null,
        phraseKey: (_engine, _text, [voice]) => voice,
        recallAudio: () => null,
        rememberAudio: (key, audio) => remembered.push([key, audio.voice]),
        playAudioBlobAndWait: async audio => { played.push(audio.voice); },
        reportSpeechError: (error, fallback) => reports.push([error?.message, fallback]),
        finishedAudio: () => { ++finished; }
    };
    vm.runInNewContext(implementations, {
        TTS, document: { createElement: () => ({}) },
        window: { ProperPiperTTS: Piper, ort: {}, location: { protocol: 'https:' } },
        console: { error: (...args) => errors.push(args) }
    });
    return { TTS, loads, synthesis, played, remembered, errors, reports, finished: () => finished };
}

test('a competing preload cannot supply the wrong voice or poison its audio cache', async () => {
    const { TTS, loads, synthesis, played, remembered, finished } = fixture();
    const preload = TTS.initPiper();
    const speak = TTS.piperTTS('hola', { voice: B });
    assert.deepEqual(loads.map(x => x.voice), [A, B]);
    await new Promise(resolve => setImmediate(resolve)); // Both init calls are awaiting their downloads.
    loads[1].resolve();
    loads[0].resolve();
    await Promise.all([preload, speak]);
    assert.deepEqual(synthesis, [[B, 'hola']]);
    assert.deepEqual(played, [B]);
    assert.deepEqual(remembered, [[B, B]]);
    assert.equal(finished(), 1);
});

test('same-voice preload and speech share a load and reuse the loaded instance', async () => {
    const { TTS, loads, synthesis, played } = fixture();
    const preload = TTS.initPiper();
    const speak = TTS.piperTTS('hello');
    assert.equal(loads.length, 1);
    loads[0].resolve();
    await Promise.all([preload, speak]);
    await TTS.piperTTS('again');
    assert.equal(loads.length, 1);
    assert.deepEqual(synthesis, [[A, 'hello'], [A, 'again']]);
    assert.deepEqual(played, [A, A]);
});

test('a replacement request suppresses older speech even if the older voice resolves last', async () => {
    const { TTS, loads, synthesis, played, finished } = fixture();
    const first = TTS.piperTTS('old');
    const second = TTS.piperTTS('hola', { voice: B });
    loads[1].resolve();
    await second;
    loads[0].resolve();
    await first;
    assert.deepEqual(synthesis, [[B, 'hola']]);
    assert.deepEqual(played, [B]);
    assert.equal(finished(), 1);
});

test('failed voice loads finish the queue and can be retried', async () => {
    const { TTS, loads, played, errors, reports, finished } = fixture();
    const first = TTS.piperTTS('hola', { voice: B });
    loads[0].reject(new Error('mock model download failed'));
    await first;
    assert.deepEqual(played, []);
    assert.ok(errors.length);
    assert.deepEqual(reports, [['mock model download failed', 'Piper could not start. Choose another voice.']]);
    assert.equal(finished(), 1);
    const retry = TTS.piperTTS('hola', { voice: B });
    assert.equal(loads.length, 2);
    loads[1].resolve();
    await retry;
    assert.deepEqual(played, [B]);
    assert.equal(finished(), 2);
});
