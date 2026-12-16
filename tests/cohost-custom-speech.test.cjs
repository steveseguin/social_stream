const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { setImmediate: flush } = require('node:timers/promises');
const test = require('node:test');
const vm = require('node:vm');

// Run with node --test tests/cohost-custom-speech.test.cjs. Load only the class,
// so this test neither runs page setup nor opens a network or audio device.
const html = readFileSync(join(__dirname, '..', 'cohost.html'), 'utf8');
const start = html.indexOf('class OpenAICompatiblePublisher {');
const end = html.indexOf('class ConfiguredLLMPublisher extends OpenAICompatiblePublisher', start);
assert.ok(start >= 0 && end > start, 'custom endpoint publisher source');

function fixture() {
  const requests = [];
  const utterances = [];
  const telemetry = [];
  let cancels = 0;
  let recognitionRestarts = 0;
  const Publisher = vm.runInNewContext(html.slice(start, end) + '\nOpenAICompatiblePublisher', {
    AbortController,
    URL,
    cohostOutputVolume: 1,
    BROWSER_TTS_AVAILABLE: true,
    micMuted: false,
    setTimeout: () => 0,
    clearTimeout() {},
    document: { getElementById: () => null },
    window: {
      speechSynthesis: {
        speak(utterance) {
          utterances.push(utterance);
          utterance.onstart();
        },
        cancel() { cancels++; }
      }
    },
    SpeechSynthesisUtterance: class {
      constructor(text) { this.text = text; }
    },
    fetch(url, options) {
      assert.equal(url, 'https://endpoint.invalid/v1/chat/completions');
      return new Promise(resolve => requests.push({
        signal: options.signal,
        respond(content) {
          resolve({ ok: true, text: async () => JSON.stringify({ choices: [{ message: { content } }] }) });
        }
      }));
    },
    showError(message) { assert.fail(message); },
    hasCohostSpeechInput: () => false,
    getCohostVoiceInputMode: () => 'off',
    getCohostTtsProviderLabel: () => 'System',
    resetVoiceTelemetry() {},
    updateDiagnostics() {},
    updateVoiceTelemetry: state => telemetry.push(state.outputState),
    inferAvatarEmotionFromText: () => '',
    sanitizeTextForSpeech: text => text,
    avatar: { setEmotion() {} }
  });

  const publisher = new Publisher({ getVideoTracks: () => [] }, '', 'mock-model', 'https://endpoint.invalid/v1');
  Object.assign(publisher, {
    connected: true,
    recognition: { stop() {} },
    restartRecognition() { recognitionRestarts++; },
    validateEndpointForPage: () => 'https://endpoint.invalid/v1',
    shouldUseBrowserTts: () => true,
    appendModelText() {},
    finalizeResponse() {}
  });
  return { publisher, requests, utterances, telemetry, cancels: () => cancels, restarts: () => recognitionRestarts };
}

const firstChunk = 'A'.repeat(200) + '.';
const secondChunk = 'The old second chunk should not play.';

test('replacement cancels current speech and blocks the old next chunk', async () => {
  const { publisher, requests, utterances, telemetry, cancels, restarts } = fixture();
  const oldTurn = publisher.sendPrompt('First');
  requests[0].respond(firstChunk + ' ' + secondChunk);
  await flush();
  assert.deepEqual(utterances.map(item => item.text), [firstChunk]);
  const beforeCancel = cancels();
  const newTurn = publisher.sendPrompt('Replacement');
  const old = utterances[0];
  const beforeLateEvents = telemetry.length;
  old.onstart();
  old.onend();
  await flush();
  assert.equal(requests[0].signal.aborted, true);
  assert.deepEqual(utterances.map(item => item.text), [firstChunk]);
  assert.equal(cancels(), beforeCancel + 1);
  assert.equal(telemetry.length, beforeLateEvents);
  assert.equal(restarts(), 1);

  requests[1].respond('New answer.');
  await flush();
  assert.deepEqual(utterances.map(item => item.text), [firstChunk, 'New answer.']);
  utterances[1].onend();
  await Promise.all([oldTurn, newTurn]);
});

test('reconnect does not let a delayed old speech callback affect a new turn', async () => {
  const { publisher, requests, utterances, telemetry } = fixture();
  const oldTurn = publisher.sendPrompt('First');
  requests[0].respond(firstChunk + ' ' + secondChunk);
  await flush();
  const old = utterances[0];
  assert.equal(await publisher.reconnect(), true);
  const newTurn = publisher.sendPrompt('After reconnect');
  requests[1].respond('New answer.');
  await flush();
  const beforeLateEvents = telemetry.length;
  old.onstart();
  old.onerror({ error: 'interrupted' });
  await flush();
  assert.deepEqual(utterances.map(item => item.text), [firstChunk, 'New answer.']);
  assert.equal(telemetry.length, beforeLateEvents);
  utterances[1].onend();
  await Promise.all([oldTurn, newTurn]);
});
