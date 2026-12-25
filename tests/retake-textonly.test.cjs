const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'sources/retake.js'), 'utf8');
const dock = fs.readFileSync(path.join(root, 'dock.html'), 'utf8');
// Extract the actual dock display-copy encoding function and text-only branch.
const escapeStart = dock.indexOf('function escapeHtml(unsafe) {');
const escapeEnd = dock.indexOf('function colorReplyLabel', escapeStart);
const displayStart = dock.indexOf('if (data.textonly) {', dock.indexOf('// textonly=true: escape only the local display copy'));
const displayEnd = dock.indexOf('\n\t\t\t\t\t}', displayStart);
assert.ok(escapeStart >= 0 && escapeEnd > escapeStart && displayStart >= 0 && displayEnd > displayStart);
function dockDisplay(data) {
  const scope = vm.createContext({data, chatmessage: data.chatmessage});
  vm.runInContext(dock.slice(escapeStart, escapeEnd) + '\n' + dock.slice(displayStart, displayEnd + '\n\t\t\t\t\t}'.length), scope);
  return scope.chatmessage;
}

const text = value => ({nodeType: 3, nodeName: '#text', textContent: value, childNodes: []});
function body(...children) {
  return {nodeType: 1, nodeName: 'P', childNodes: children, textContent: children.map(child => child.textContent).join('')};
}
const img = () => ({nodeType: 1, nodeName: 'IMG', src: 'https://example.invalid/emote.png',
  childNodes: [], textContent: '', outerHTML: '<img src="https://example.invalid/emote.png">'});
function row(message, tip = false) {
  const author = {textContent: 'Viewer'};
  return {nodeType: 1, isConnected: true, querySelector(selector) {
    if (selector === 'p.text-xs.font-bold') return author;
    if (selector === 'p.break-words') return tip ? null : message;
    if (selector === 'a p.text-xs.font-semibold') return tip ? message : null;
    return null;
  }};
}
function harness(textonlymode) {
  let getSettings, observer;
  const delivered = [], intervals = [], timers = [];
  const container = {isConnected: true};
  class MutationObserver {
    constructor(callback) { this.callback = callback; observer = this; }
    observe(target) { assert.equal(target, container); }
    disconnect() {}
  }
  const document = {querySelector(selector) {
    return selector === '.comments-section' ? container : null;
  }};
  const runtime = {
    id: 'offline', onMessage: {addListener() {}},
    sendMessage(_id, request, callback) {
      if (request.getSettings) getSettings = callback;
      else if (request.message) { delivered.push({...request.message}); callback?.({id: delivered.length}); }
    }
  };
  const window = {MutationObserver, addEventListener() {}};
  vm.runInNewContext(source, {window, document, location: {hostname: 'retake.tv'}, chrome: {runtime},
    console: {log() {}, error() {}}, setInterval(callback, delay) { intervals.push({callback, delay}); return intervals.length; },
    clearInterval() {}, setTimeout(callback, delay) { assert.equal(delay, 300); timers.push(callback); return timers.length; }});
  getSettings({state: true, settings: {textonlymode}});
  intervals.find(entry => entry.delay === 2000).callback();
  function capture(...rows) {
    observer.callback([{addedNodes: rows}]);
    while (timers.length) timers.shift()();
    return delivered.at(-1);
  }
  return {capture, delivered};
}

test('Retake literal text preserves typed markup and both literal entity spellings', () => {
  const h = harness(true);
  const value = 'A & B <i> &amp; &nbsp; \u00a0X';
  const captured = h.capture(row(body(text(value))));
  assert.equal(captured.type, 'retake');
  assert.equal(captured.chatname, 'Viewer');
  assert.equal(captured.textonly, true);
  assert.equal(captured.chatmessage, value);
  assert.equal(dockDisplay(captured), 'A &amp; B &lt;i&gt; &amp;amp; &amp;nbsp; \u00a0X');
});

test('Retake literal leaf fallback preserves characters', () => {
  const h = harness(true);
  const value = 'literal <tag> &amp; &nbsp;';
  const captured = h.capture(row({nodeType: 1, nodeName: 'P', childNodes: [], textContent: value}));
  assert.equal(captured.textonly, true);
  assert.equal(captured.chatmessage, value);
});

test('Retake nested literal text retains existing spaces and excludes image markup', () => {
  const h = harness(true);
  const captured = h.capture(row(body(text('A &'), body(text('<i> &nbsp;')), img(), text('tail\u00a0X'))));
  assert.equal(captured.chatmessage, 'A & <i> &nbsp; tail\u00a0X');
  assert.equal(captured.textonly, true);
});

test('Retake HTML mode still encodes text and preserves image markup', () => {
  const h = harness(false);
  const captured = h.capture(row(body(text('A &'), body(text('<i> &nbsp;')), img(), text('tail\u00a0X'))));
  assert.equal(captured.textonly, false);
  assert.equal(captured.chatmessage, 'A &amp; &lt;i&gt; &amp;nbsp; <img src="https://example.invalid/emote.png">tail\u00a0X');
  assert.equal(dockDisplay(captured), captured.chatmessage);
});

test('Retake plain normal-space policy, tip fallback and DOM row dedup are unchanged', () => {
  for (const mode of [false, true]) {
    const h = harness(mode);
    const value = row(body(text('Tipped 5 SOL')), true);
    const captured = h.capture(value);
    assert.equal(captured.chatmessage, 'Tipped 5 SOL');
    assert.equal(captured.hasDonation, '5 SOL');
    assert.equal(captured.textonly, mode);
    h.capture(value);
    assert.equal(h.delivered.length, 1);
    assert.equal(h.capture(row(body(text('two  spaces')))).chatmessage, 'two spaces');
  }
});
