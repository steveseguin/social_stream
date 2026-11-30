'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../sources/inject/whatnot-ws.js'), 'utf8');

test('a refused Whatnot companion join waits for another successful site join', () => {
  const show = '00000000-0000-0000-0000-000000000001';
  const topic = 'chat:' + show;
  const sockets = [];
  const timers = new Map();
  const messages = [];
  const handlers = new Map();
  let nextTimer = 1;
  const timer = (fn, delay) => {
    const id = nextTimer++;
    timers.set(id, {fn, delay});
    return id;
  };
  const clear = id => timers.delete(id);

  // No native socket, URL query, credentials or network access in this fixture.
  class FakeSocket {
    constructor(url) {
      this.url = url;
      this.events = new Map();
      sockets.push(this);
    }
    addEventListener(name, fn) { this.events.set(name, fn); }
    send() {}
    close() { this.closed = true; this.onclose?.(); }
    receive(frame) {
      const event = {data: JSON.stringify(frame)};
      this.events.get('message')?.(event);
      this.onmessage?.(event);
    }
  }

  const location = {
    origin: 'https://www.whatnot.com',
    hostname: 'www.whatnot.com',
    pathname: '/live/' + show,
  };
  const window = {
    location,
    WebSocket: FakeSocket,
    postMessage(message) { messages.push(message); },
    addEventListener(name, fn) { handlers.set(name, fn); },
  };
  vm.runInNewContext(source, {
    window, location, document: {addEventListener() {}}, console: {log() {}},
    setTimeout: timer, setInterval: timer, clearTimeout: clear, clearInterval: clear,
  });

  handlers.get('message')({
    source: window, origin: location.origin,
    data: {source: 'ssn-whatnot-chat-state', enabled: true},
  });
  const site = new window.WebSocket('wss://www.whatnot.com/services/live/socket/websocket');
  const reply = (socket, ref, status) => socket.receive([ref, ref, topic, 'phx_reply', {status}]);
  const siteJoin = ref => {
    site.send(JSON.stringify([ref, ref, topic, 'phx_join', {}]));
    reply(site, ref, 'ok');
  };
  const delivered = () => messages.filter(m => m.chatReaderShow === show)
    .map(m => JSON.parse(m.data)[4].id);
  siteJoin('site-1');
  assert.equal(sockets.length, 2);
  const first = sockets[1];
  first.onopen();
  reply(first, '1', 'ok');
  first.receive([null, null, topic, 'new_msg', {id: 'before-loss'}]);
  assert.deepEqual(delivered(), ['before-loss']);
  first.close();
  assert.equal(timers.size, 1);
  const [[id, retry]] = timers;
  assert.equal(retry.delay, 1000);
  timers.delete(id);
  retry.fn();
  assert.equal(sockets.length, 3);
  const retrySocket = sockets[2];
  retrySocket.onopen();
  reply(retrySocket, '1', 'error');
  assert.equal(retrySocket.closed, true);
  assert.equal(timers.size, 0, 'no automatic retry after refusal');
  assert.notEqual(site.closed, true);
  assert.deepEqual(delivered(), ['before-loss']);

  siteJoin('site-2');
  assert.equal(sockets.length, 4);
  const resumed = sockets[3];
  resumed.onopen();
  reply(resumed, '1', 'ok');
  resumed.receive([null, null, topic, 'new_msg', {id: 'after-site-rejoin'}]);
  assert.deepEqual(delivered(), ['before-loss', 'after-site-rejoin']);
});
