const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const tts = fs.readFileSync(path.join(root, 'tts.js'), 'utf8');
const adapter = fs.readFileSync(path.join(root, 'shared/tts/openai-realtime.js'), 'utf8');
const official = 'https://api.openai.com/v1/audio/speech';
function assignment(name) {
    const start = tts.indexOf('TTS.' + name + ' = ');
    const end = tts.indexOf('\n};', start);
    assert.ok(start >= 0 && end > start, name + ' exists');
    return tts.slice(start, end + 3);
}
async function dispatch(endpoint, expected, options = {}) {
    const calls = [];
    const model = options.model || 'tts-1';
    const apiKey = options.keyless ? false : 'synthetic-key';
    const TTS = {
        premiumSerial: 0,
        openAISettings: { endpoint, apiKey, model, voice: 'alloy', responseFormat: 'mp3', speed: 1 },
        getVoiceOverride() {},
        finishedAudio() { calls.push({ kind: 'finished' }); },
        pcm16ToWav() { return 'mock-handoff'; },
        getAudioMimeType() { return 'application/octet-stream'; },
        async playAudioBlob() {}
    };
    const window = {};
    const Date = { UTC: global.Date.UTC, now: () => global.Date.UTC(2027, 0, options.beforeCutoff ? 5 : 6) };
    const context = { TTS, window, Date, URL, AbortController, Blob,
        console: { error() {} },
        fetch(url, request) {
            calls.push({ kind: 'http', url, model: JSON.parse(request.body).model, key: request.headers.Authorization });
            return Promise.resolve({ ok: true, headers: { get() { return 'application/octet-stream'; } }, async blob() { return 'mock-response'; } });
        }
    };
    vm.runInNewContext(adapter, context);
    window.SSNOpenAIRealtime.synthesize = async (key, data) => {
        calls.push({ kind: 'realtime', model: data.model, key });
        return 'mock-result';
    };
    vm.runInNewContext(assignment('isOfficialOpenAIEndpoint') + '\n' + assignment('openAITTS'), context);
    await TTS.openAITTS('synthetic caption');
    assert.deepEqual(calls, expected === 'realtime'
        ? [{ kind: 'realtime', model, key: apiKey }]
        : expected === 'http'
            ? [{ kind: 'http', url: endpoint, model, key: apiKey ? 'Bearer ' + apiKey : undefined }]
            : [{ kind: 'finished' }]);
}
for (const suffix of ['', '/', '?', '?format=mp3', '#saved', '?format=mp3#saved', '/?format=mp3#saved']) {
    test('OpenAI speech URL ' + (suffix || '(plain)') + ' migrates on cutoff', () => dispatch(official + suffix, 'realtime'));
}
test('Explicit default HTTPS port remains official', () => dispatch('https://api.openai.com:443/v1/audio/speech?x=1', 'realtime'));
test('Explicit Realtime model before cutoff works with query', () => dispatch(official + '?x=1', 'realtime', { model: 'gpt-realtime-2.1-mini', beforeCutoff: true }));
test('Explicit legacy model remains HTTP before cutoff', () => dispatch(official + '?x=1', 'http', { beforeCutoff: true }));
test('Official endpoint with query still requires a key', () => dispatch(official + '?x=1', 'blocked', { keyless: true }));
for (const endpoint of ['http://localhost:8880/v1/audio/speech?x=1', 'https://speech.example/v1/audio/speech#saved', 'https://api.openai.com.example/v1/audio/speech?x=1']) {
    test('Keyless custom endpoint remains HTTP: ' + endpoint, () => dispatch(endpoint, 'http', { keyless: true }));
}
for (const endpoint of ['https://api.openai.com:8443/v1/audio/speech?x=1', 'https://api.openai.com/v1/custom/speech?x=1', 'https://api.openai.com/v1/audio/speech/more?x=1', 'http://api.openai.com/v1/audio/speech?x=1', 'https://custom.api.openai.com/v1/audio/speech?x=1']) {
    test('Distinct origin or path remains HTTP: ' + endpoint, () => dispatch(endpoint, 'http'));
}
