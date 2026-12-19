const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const html = readFileSync(join(__dirname, '../cohost.html'), 'utf8').replace(/\r\n/g, '\n');
const configured = html.slice(html.indexOf('class ConfiguredLLMPublisher extends'), html.indexOf('class RealtimePublisher {')).trim();
const bridge = html.slice(html.indexOf('function requestConfiguredLLM('), html.indexOf('function requestOpenAIRealtimeClientSecret(')).trim();
const stopHandler = html.match(/function stopCohostSpeakingNow\(\)\s*\{[\s\S]*?\n\t{3}\}/)[0];
const bindClick = html.match(/stopCohostSpeechButton\.addEventListener\("click", \(\) => \{[\s\S]*?\n\t{3}\}\);/)[0];

function latch() {
    let resolve;
    const promise = new Promise(done => resolve = done);
    return { promise, resolve };
}
async function flush() {
    for (let i = 0; i < 20; i++) await Promise.resolve();
}
function fixture({ probe, playback, preparation, toolStatus } = {}) {
    const pending = new Map(), timers = new Set(), speech = [], posts = [], states = [], statuses = [], errors = [];
    let id = 0, click, cancelCalls = 0, toolProbe;
    const scope = {
        AbortController,
        OpenAICompatiblePublisher: class {},
        document: { getElementById: () => null },
        window: { speechSynthesis: { cancel() {} }, TTS: { clearQueue() {} } },
        configuredLLMBridgePending: pending,
        probeConfiguredLLMBridge: () => probe ? probe.promise : Promise.resolve(),
        requestCohostToolStatus: options => { toolProbe = options.onProbe; return toolStatus.promise; },
        isCohostToolAvailable: () => false,
        postConfiguredLLMBridgePayload(payload) { posts.push(payload); return 1; },
        makeConfiguredLLMRequestId: () => String(++id),
        updateDiagnostics: d => states.push(d.lastEvent),
        updateVoiceTelemetry: s => statuses.push(s.outputState),
        setConfiguredLLMInfo: s => statuses.push(s),
        setTimeout: callback => { const timer = { callback }; timers.add(timer); return timer; },
        clearTimeout: timer => timers.delete(timer),
        stopCohostSpeechButton: { addEventListener(name, handler) { assert.equal(name, 'click'); click = handler; } },
        showError: e => errors.push(e)
    };
    const { Publisher, use } = new Function(...Object.keys(scope),
        'let publisher;\n' + bridge + '\n' + configured + '\n' + stopHandler + '\n' + bindClick +
        '\nreturn { Publisher: ConfiguredLLMPublisher, use: p => { publisher = p; } };'
    )(...Object.values(scope));
    const p = Object.assign(Object.create(Publisher.prototype), {
        connected: true, responseActive: false, stopped: false, stopGeneration: 0,
        stream: {}, currentResponseText: '', conversation: [],
        isConnected: () => true,
        appendModelText(text) { this.currentResponseText += text; },
        speakTextResponse: async text => { speech.push(text); if (playback) await playback.promise; },
        finalizeResponse() { this.responseActive = false; this.currentResponseText = ''; },
        cancelBrowserTts() { cancelCalls++; if (playback) playback.resolve(); },
        trimConversation() {}
    });
    if (preparation) p.buildToolAwarePromptText = () => preparation.promise;
    use(p);
    return { p, pending, timers, speech, posts, states, statuses, errors, cancelCalls: () => cancelCalls,
        send: (prompt, source = 'viewer') => p.sendPrompt(prompt, source),
        toolProbe: attempt => toolProbe(attempt),
        click: () => click(),
        lastPending: () => pending.get(posts.at(-1)?.target),
        reply(text) {
            const target = posts.at(-1).target;
            const turn = pending.get(target);
            pending.delete(target);
            timers.delete(turn.timeoutId);
            turn.resolve({ text });
        }
    };
}

test('ordinary configured reply still speaks once and leaves no bridge timer', async () => {
    const f = fixture(), a = f.send('A');
    await flush();
    f.reply('answer A');
    await a;
    assert.deepEqual(f.speech, ['answer A']);
    assert.deepEqual(f.p.conversation.map(m => m.content), ['A', 'answer A']);
    assert.equal(f.pending.size, 0);
    assert.equal(f.timers.size, 0);
});

test('Stop during bridge probe releases the turn and prevents the later post', async () => {
    const probe = latch(), f = fixture({ probe });
    let returned = false;
    const a = f.send('A').then(() => { returned = true; });
    await flush();
    f.click();
    await flush();
    assert.equal(returned, true, 'manual Send must be released before the probe finishes');
    assert.equal(f.p.responseActive, false);
    probe.resolve();
    await a;
    await flush();
    assert.deepEqual(f.posts, []);
    assert.deepEqual(f.speech, []);
    assert.deepEqual(f.errors, []);
});

test('Stop during prompt preparation does not send or speak later', async () => {
    const preparation = latch(), f = fixture({ preparation });
    const a = f.send('A');
    await flush();
    f.click();
    assert.equal(f.p.responseActive, false);
    preparation.resolve('prepared A');
    await a;
    await flush();
    assert.deepEqual(f.posts, []);
    assert.deepEqual(f.speech, []);
});

for (const rejection of [false, true]) {
    test('Stop after dispatch retires the old bridge ' + (rejection ? 'error' : 'reply') + ' and allows a fresh reply', async () => {
        const f = fixture();
        const a = f.send('A'); await flush();
        const old = f.lastPending();
        assert.ok(old);
        f.click();
        await a;
        assert.equal(f.statuses.at(-1), 'Stopped by streamer');
        assert.equal(f.p.responseActive, false);
        assert.equal(f.p.connected, true);
        assert.equal(f.pending.size, 0);
        assert.equal(f.timers.size, 0);
        const b = f.send('B'); await flush();
        const live = f.lastPending(), priorState = f.states.at(-1);
        const statuses = f.statuses.slice();
        old.onChunk?.('old chunk');
        if (rejection) old.reject(new Error('old failure')); else old.resolve({ text: 'old reply' });
        await flush();
        assert.deepEqual(f.statuses, statuses);
        assert.equal(f.states.at(-1), priorState);
        assert.deepEqual(f.speech, []);
        assert.deepEqual(f.p.conversation, []);
        assert.equal(f.p.responseActive, true);
        assert.equal(f.pending.size, 1);
        assert.equal(f.lastPending(), live);
        f.reply('answer B');
        await b;
        assert.deepEqual(f.speech, ['answer B']);
        assert.deepEqual(f.p.conversation.map(m => m.content), ['B', 'answer B']);
        assert.equal(f.pending.size, 0);
        assert.equal(f.timers.size, 0);
    });
}

test('the same button still hands off to the existing active speech cancellation', async () => {
    const playback = latch(), f = fixture({ playback });
    const a = f.send('A'); await flush();
    f.reply('answer A'); await flush();
    assert.deepEqual(f.speech, ['answer A']);
    f.click();
    await a;
    assert.equal(f.cancelCalls(), 1);
    assert.equal(f.p.responseActive, false);
    assert.deepEqual(f.speech, ['answer A']);
    assert.deepEqual(f.p.conversation.map(m => m.content), ['A', 'answer A']);
});

test('a delayed tool-availability probe cannot overwrite the stopped status', async () => {
    const toolStatus = latch(), f = fixture({ toolStatus });
    const a = f.send('What song is playing?', 'streamer_text');
    await flush();
    f.toolProbe(1);
    assert.match(f.statuses.at(-1), /Checking co-host tool permissions/);
    f.click();
    f.toolProbe(2);
    assert.equal(f.statuses.at(-1), 'Stopped by streamer');
    toolStatus.resolve({});
    await a;
    await flush();
    assert.deepEqual(f.posts, []);
    assert.deepEqual(f.speech, []);
});
