'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Execute the exact broker and browser session builder without loading a UI,
// audio, credentials, bridge, peer connection or a provider.
const bg = fs.readFileSync(path.join(__dirname, '../background.js'), 'utf8');
const cohost = fs.readFileSync(path.join(__dirname, '../cohost.html'), 'utf8');
function section(source, start, end) {
    const from = source.indexOf(start), to = source.indexOf(end, from + start.length);
    assert.ok(from >= 0 && to > from, 'session source anchor missing');
    return source.slice(from, to);
}
function broker({ compatibilityError = false } = {}) {
    const requests = [];
    const source = section(bg, 'function supportsOpenAIRealtimeReasoning(model)', 'let videoStatsPollTimer');
    const create = vm.runInNewContext(source + '\ncreateOpenAIRealtimeClientSecret;', {
        settings: { chatgptApiKey: { textsetting: 'fixture-key' } },
        getOpenAIRealtimeSafetyIdentifier: async () => 'fixture-identifier',
        fetchWithTimeout: async (url, options, timeout) => {
            requests.push({ url, options, timeout, body: JSON.parse(options.body) });
            if (compatibilityError && requests.length === 1) {
                return { ok: false, status: 400, json: async () => ({error: { param: 'reasoning', message: 'unsupported' }}) };
            }
            return { ok: true, status: 200, json: async () => ({ value: 'fixture-secret', expires_at: 123456 }) };
        }
    });
    return { create, requests };
}
function browser({ modality = 'audio', eagerness = 'medium', reasoning = 'low' } = {}) {
    const source = section(cohost, 'createSessionUpdate(options = {}) {', 'updatePerformanceSettings() {');
    const builder = vm.runInNewContext('({' + source + '})', {
        document: { getElementById: id => ({ value: id === 'responseType' ? modality : 'fixture instructions' }) },
        getOpenAIRealtimeReasoningEffort: () => reasoning,
        getOpenAIRealtimeVadEagerness: () => eagerness
    });
    let counter = 0;
    return { ...builder, reasoningSupported: true, nextEventId: prefix => prefix + '-' + ++counter };
}
const json = x => JSON.parse(JSON.stringify(x));
function checkInput(session, eagerness, transcription = true) {
    const input = session.audio.input;
    assert.deepEqual(json(input.turn_detection), {
        type: 'semantic_vad', eagerness, create_response: false, interrupt_response: true
    });
    if (transcription) assert.deepEqual(json(input.transcription), { model: 'gpt-transcribe' });
    else assert.equal(Object.hasOwn(input, 'transcription'), false);
}
test('broker defaults preserve Realtime conversation, manual response and transcription together', async () => {
    const f = broker();
    const reply = await f.create();
    assert.equal(f.requests.length, 1);
    const request = f.requests[0], session = request.body.session;
    assert.equal(request.url, 'https://api.openai.com/v1/realtime/client_secrets');
    assert.equal(request.options.method, 'POST');
    assert.equal(request.options.headers.Authorization, 'Bearer fixture-key');
    assert.equal(request.options.headers['OpenAI-Safety-Identifier'], 'fixture-identifier');
    assert.equal(request.timeout, 15000);
    assert.equal(reply.model, 'gpt-realtime-2.1');
    assert.equal(session.model, 'gpt-realtime-2.1');
    assert.equal(session.type, 'realtime');
    assert.deepEqual(json(session.output_modalities), ['audio']);
    assert.equal(session.audio.output.voice, 'marin');
    assert.equal(session.max_output_tokens, 512);
    checkInput(session, 'auto');
});
test('broker text mode and compatibility retry keep the replacement and VAD in both requests', async () => {
    const f = broker({ compatibilityError: true });
    const reply = await f.create({ model: 'gpt-realtime-2.1', instructions: 'fixture', outputModalities: 'text', vadEagerness: 'high', reasoningEffort: 'low' });
    assert.equal(f.requests.length, 2);
    assert.equal(reply.reasoning_supported, false);
    assert.deepEqual(json(f.requests[0].body.session.reasoning), { effort: 'low' });
    assert.equal(Object.hasOwn(f.requests[1].body.session, 'reasoning'), false);
    for (const {body: {session}} of f.requests) {
        assert.deepEqual(json(session.output_modalities), ['text']);
        assert.equal(session.instructions, 'fixture');
        checkInput(session, 'high');
    }
});
test('full browser updates for initial session and reconnect use the replacement', () => {
    // The production onopen handler sends this same builder; reconnect calls
    // super.reconnect(), which awaits this.connect() and reopens that channel.
    assert.ok(cohost.includes('channel.send(JSON.stringify(this.createSessionUpdate()));'));
    assert.ok(section(cohost, 'async reconnect() {', 'async start() {').includes('await this.connect();'));
    assert.ok(cohost.includes('return super.reconnect();'));
    const client = browser({ modality: 'audio', eagerness: 'low' });
    const first = client.createSessionUpdate(), later = client.createSessionUpdate();
    assert.notEqual(first.event_id, later.event_id);
    for (const event of [first, later]) {
        assert.equal(event.type, 'session.update');
        assert.deepEqual(json(event.session.output_modalities), ['audio']);
        assert.equal(event.session.instructions, 'fixture instructions');
        assert.equal(event.session.max_output_tokens, 512);
        checkInput(event.session, 'low');
    }
});
test('browser text response and reasoning-disabled full updates still transcribe committed turns', () => {
    const client = browser({ modality: 'text', eagerness: 'auto' });
    client.reasoningSupported = false;
    const session = client.createSessionUpdate().session;
    assert.deepEqual(json(session.output_modalities), ['text']);
    assert.equal(Object.hasOwn(session, 'reasoning'), false);
    checkInput(session, 'auto');
});
test('performance-only update never changes transcription or full-session controls', () => {
    const client = browser({ eagerness: 'high', reasoning: 'low' });
    const session = client.createSessionUpdate({performanceOnly: true}).session;
    checkInput(session, 'high', false);
    assert.deepEqual(json(session.reasoning), {effort: 'low'});
    for (const key of ['instructions', 'output_modalities', 'max_output_tokens']) assert.equal(Object.hasOwn(session, key), false);
});
test('reasoning compatibility performance update omits reasoning and transcription', () => {
    const client = browser();
    const session = client.createSessionUpdate({performanceOnly: true, includeReasoning: false}).session;
    checkInput(session, 'medium', false);
    assert.equal(Object.hasOwn(session, 'reasoning'), false);
});
