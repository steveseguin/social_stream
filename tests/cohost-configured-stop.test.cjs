const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'cohost.html'), 'utf8');
function extract(start, end) {
  const lo = html.indexOf(start), hi = html.indexOf(end, lo + start.length);
  assert.ok(lo >= 0 && hi > lo, 'locate exact handler: ' + start);
  return html.slice(lo, hi);
}

async function until(check, reason) {
  for (let n = 0; n < 80; n++) {
    if (check()) return;
    await Promise.resolve();
  }
  assert.fail(reason);
}

function fixture({ holdPrep = false, holdToolStatus = false } = {}) {
  const posted = [], prep = [], status = [], effects = [], history = [];
  const formatter = { speechStopped: false, finalizeMessage() { this.speechStopped = false; } };
  const browser = {
    AbortController, DOMException, console: { warn() {} }, window: {},
    document: { getElementById() { return null; } }, messageFormatter: formatter,
    OpenAICompatiblePublisher: class {
      finalizeResponse({ overlayTts = true } = {}) {
        this.responseActive = false;
        formatter.finalizeMessage({ overlayTts });
      }
    },
    configuredLLMImageSupport: 'supported', updateDiagnostics() {}, updateVoiceTelemetry() {},
    setConfiguredLLMInfo() {}, queueCohostOverlayPayload() {},
    requestConfiguredLLM(prompt, { signal }) {
      return new Promise((resolve, reject) => posted.push({ prompt, signal, resolve, reject }));
    },
    requestCohostToolStatus({ signal }) {
      return new Promise(resolve => status.push({ signal, resolve }));
    },
    requestCohostTool() { effects.push('tool'); return Promise.resolve({ success: true }); },
    isCohostToolAvailable() { return true; },
  };
  const source = extract('class ConfiguredLLMPublisher', 'class RealtimePublisher') + '\n' +
    extract('function stopCohostSpeakingNow()', 'function syncMuteButtonState(') +
    '\nthis.Prototype = ConfiguredLLMPublisher.prototype; this.pressStop = stopCohostSpeakingNow;';
  vm.runInNewContext(source, browser);
  const pub = Object.create(browser.Prototype);
  Object.assign(pub, {
    stopped: false, stopGeneration: 0, conversation: history,
    isConnected() { return true; },
    buildToolAwarePromptText(_system, prompt, _allow, signal) {
      return holdPrep && prompt === 'A'
        ? new Promise(resolve => prep.push({ signal, resolve })) : Promise.resolve(prompt);
    },
    extractCohostToolCommands(text) {
      return { text, commands: holdToolStatus && text === 'A' ? [{ tool: 'spotify', command: 'nowPlaying' }] : [] };
    },
    appendModelText(text) { effects.push('text:' + text); },
    trimConversation() {},
    async speakTextResponse(text) { if (!formatter.speechStopped) effects.push('speech:' + text); }
  });
  browser.publisher = pub;
  return { pub, stop: browser.pressStop, posted, prep, status, effects, history };
}

test('normal configured turns are serialized and preserved', async () => {
  const f = fixture();
  const a = f.pub.sendPrompt('A'), b = f.pub.sendPrompt('B');
  await until(() => f.posted.length === 1, 'A sent');
  f.posted[0].resolve({ text: 'A' });
  await a;
  await until(() => f.posted.length === 2, 'B sent');
  f.posted[1].resolve({ text: 'B' });
  await b;
  assert.deepEqual(f.effects, ['text:A', 'speech:A', 'text:B', 'speech:B']);
});

for (const stage of ['preparation', 'bridge reply', 'bridge error', 'tool permission']) {
  test('Stop retires the active turn during ' + stage + ', not the queued turn', async () => {
    const f = fixture({ holdPrep: stage === 'preparation', holdToolStatus: stage === 'tool permission' });
    let settled = false;
    const a = f.pub.sendPrompt('A').then(() => { settled = true; });
    if (stage === 'preparation') {
      await until(() => f.prep.length === 1, 'A in preparation');
    } else {
      await until(() => f.posted.length === 1, 'A waiting for reply');
      if (stage === 'tool permission') {
        f.posted[0].resolve({ text: 'A' });
        await until(() => f.status.length === 1, 'A waiting for tool permission');
      }
    }
    const b = f.pub.sendPrompt('B');
    assert.equal(f.stop(), true);
    const pending = f.prep[0] || f.status[0] || f.posted[0];
    assert.equal(pending.signal?.aborted, true, 'Stop aborts the active turn');
    await until(() => settled, 'A returned without waiting for external work');
    await a;
    await until(() => f.posted.some(x => x.prompt === 'B'), 'B starts once after Stop');
    const recheck = f.posted.find(x => x.prompt === 'B');
    assert.equal(recheck.signal.aborted, false);
    if (stage === 'preparation') f.prep[0].resolve('A');
    if (stage === 'bridge reply') f.posted[0].resolve({ text: 'A' });
    if (stage === 'bridge error') f.posted[0].reject(Error('late error'));
    if (stage === 'tool permission') f.status[0].resolve({ enabled: true });
    recheck.resolve({ text: 'B' });
    await b;
    await Promise.resolve();
    assert.equal(f.posted.filter(x => x.prompt === 'B').length, 1);
    assert.deepEqual(f.history.map(x => x.content), ['B', 'B']);
    assert.deepEqual(f.effects, stage === 'tool permission'
      ? ['text:A', 'text:B', 'speech:B'] : ['text:B', 'speech:B']);
  });
}
