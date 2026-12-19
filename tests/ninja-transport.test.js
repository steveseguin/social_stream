const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

class TestCustomEvent extends Event {
  constructor(type, options) {
    super(type);
    this.detail = options && options.detail;
  }
}

class FakeSDK extends EventTarget {
  constructor(options) {
    super();
    this.options = options;
    this.state = {};
    this.connections = new Map();
    this.calls = [];
    this.sendResult = true;
  }

  async connect() {
    this.calls.push(['connect']);
  }

  async joinRoom(options) {
    this.calls.push(['joinRoom', options]);
  }

  async announce(options) {
    this.calls.push(['announce', options]);
  }

  stopPublishing() {
    this.calls.push(['stopPublishing']);
  }

  leaveRoom() {
    this.calls.push(['leaveRoom']);
  }

  disconnect() {
    this.calls.push(['disconnect']);
  }

  sendData(data, target) {
    this.calls.push(['sendData', data, target]);
    return this.sendResult;
  }

  emit(type, detail) {
    this.dispatchEvent(new TestCustomEvent(type, { detail }));
  }
}

global.CustomEvent = TestCustomEvent;
global.VDONinjaSDK = FakeSDK;
global.window = {};
require('../js/ninja-transport.js');

async function createBridge() {
  const bridge = new window.NinjaBridge();
  await bridge.init({ room: 'test-room', password: false, streamID: 'publisher-stream' });
  return bridge;
}

for (const phase of ['connect', 'joinRoom', 'announce']) {
  test('destroy cancels pending ' + phase + ' and ignores its late completion', async () => {
    const original = FakeSDK.prototype[phase];
    let finish;
    FakeSDK.prototype[phase] = function (...args) {
      this.calls.push([phase, ...args]);
      return new Promise(resolve => { finish = resolve; });
    };
    try {
      const bridge = new window.NinjaBridge();
      const initializing = bridge.init({ room: 'cancel-room', password: false });
      const sdk = bridge.vdo;
      for (let i = 0; i < 10 && !finish; i++) await new Promise(resolve => setImmediate(resolve));
      assert.equal(typeof finish, 'function');
      await bridge.destroy();
      assert.equal(await initializing, false);
      assert.equal(bridge.isReady(), false);
      const callsAtStop = sdk.calls.filter(call => ['connect', 'joinRoom', 'announce'].includes(call[0]));
      finish();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(bridge.isReady(), false);
      assert.deepEqual(sdk.calls.filter(call => ['connect', 'joinRoom', 'announce'].includes(call[0])), callsAtStop);
      assert.equal(sdk.calls[sdk.calls.length - 1][0], 'disconnect');
    } finally {
      FakeSDK.prototype[phase] = original;
    }
  });
}

test('uses only supported joinRoom options', async () => {
  const bridge = await createBridge();
  const joinCall = bridge.vdo.calls.find((call) => call[0] === 'joinRoom');
  assert.deepEqual(joinCall[1], { room: 'test-room', password: false });
});

test('authoritative labels are not overwritten by connection-time fallbacks', async () => {
  const bridge = await createBridge();
  bridge.vdo.emit('listing', { uuid: 'peer-1', label: 'dock' });
  bridge.vdo.emit('peerConnected', {
    uuid: 'peer-1',
    connection: { info: { label: 'SocialStream' } },
  });
  assert.equal(bridge.getPeers()['peer-1'], 'dock');

  bridge.vdo.emit('peerConnected', {
    uuid: 'peer-2',
    connection: { info: { label: 'SocialStream' } },
  });
  bridge.vdo.emit('listing', { uuid: 'peer-2', label: 'ticker' });
  assert.equal(bridge.getPeers()['peer-2'], 'ticker');
});

test('reconnect restores bridge readiness', async () => {
  const bridge = await createBridge();
  bridge.vdo.emit('disconnected');
  assert.equal(bridge.isReady(), false);
  bridge.vdo.emit('reconnected');
  assert.equal(bridge.isReady(), true);
});

test('normalizes one SDK data event into one bridge event', async () => {
  const bridge = await createBridge();
  const received = [];
  bridge.addEventListener('data', (event) => received.push(event.detail));
  bridge.vdo.emit('dataReceived', {
    uuid: 'peer-1',
    data: { overlayNinja: { chatmessage: 'hello' } },
  });
  assert.deepEqual(received, [{ uuid: 'peer-1', data: { chatmessage: 'hello' } }]);
});

test('does not duplicate fallback packets emitted under canonical and legacy event names', async () => {
  const bridge = await createBridge();
  const received = [];
  bridge.addEventListener('data', (event) => received.push(event.detail));
  const payload = { overlayNinja: { action: 'timer-update' } };

  bridge.vdo.emit('dataReceived', { uuid: 'peer-1', data: payload, fallback: true });
  bridge.vdo.emit('data', { UUID: 'peer-1', data: { pipe: payload } });

  assert.deepEqual(received, [{ uuid: 'peer-1', data: { action: 'timer-update' } }]);
});

test('send reports an unsuccessful SDK send', async () => {
  const bridge = await createBridge();
  bridge.vdo.sendResult = false;

  assert.equal(await bridge.send({ action: 'timer-update' }, 'peer-1'), false);
  assert.equal(await bridge.send({ action: 'timer-update' }), false);
});

test('sendToLabel reports an unsuccessful SDK send', async () => {
  const bridge = await createBridge();
  bridge.vdo.emit('listing', { uuid: 'peer-1', label: 'dock' });
  bridge.vdo.sendResult = false;

  assert.equal(await bridge.sendToLabel({ action: 'waitlist-update' }, 'dock'), false);
});

test('background consumes only the normalized bridge data event', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert.doesNotMatch(source, /ninjaBridge\.vdo\.addEventListener\(["']data(?:Received)?["']/);
});

test('production loader uses the official vendored SDK', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
  assert.match(source, /loadScript\(["']\.\/thirdparty\/vdoninja-sdk\.js["']\)/);
  assert.doesNotMatch(source, /sources\/grabvideo\.js/);
});

test('Discord video capture uses the official vendored SDK', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
  const captureEntry = manifest.content_scripts.find((entry) =>
    Array.isArray(entry.js) && entry.js.includes('./sources/capturevideo.js')
  );
  assert.deepEqual(captureEntry.js, ['./thirdparty/vdoninja-sdk.js', './sources/capturevideo.js']);

  const source = fs.readFileSync(path.join(__dirname, '..', 'sources', 'capturevideo.js'), 'utf8');
  assert.doesNotMatch(source, /class VDONinjaSDK/);
  assert.match(source, /joinRoom\(\{ room: ROOM_ID \}\)/);
});

test('Discord video capture uses runtime settings when chrome.storage is unavailable', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'sources', 'capturevideo.js'), 'utf8');
  let settingsRequested = false;
  let messageListenerRegistered = false;

  function FakePeerConnection() {}
  FakePeerConnection.prototype.addEventListener = function () {};

  const context = {
    VDONinjaSDK: FakeSDK,
    chrome: {
      runtime: {
        id: 1,
        sendMessage(_id, message, callback) {
          settingsRequested = message && message.getSettings === true;
          callback({ settings: { vdoninjadiscord: false } });
        },
        onMessage: {
          addListener() {
            messageListenerRegistered = true;
          },
        },
      },
    },
    console: { log() {}, warn() {}, error() {} },
    document: {
      readyState: 'loading',
      addEventListener() {},
    },
  };
  context.window = context;
  context.window.RTCPeerConnection = FakePeerConnection;
  context.window.addEventListener = function () {};

  vm.runInNewContext(source, context);

  assert.equal(settingsRequested, true);
  assert.equal(messageListenerRegistered, true);
});

test('destroy closes the SDK signaling connection', async () => {
  const bridge = await createBridge();
  const sdk = bridge.vdo;
  await bridge.destroy();
  assert.equal(sdk.calls.some((call) => call[0] === 'disconnect'), true);
  assert.equal(bridge.isReady(), false);
});
