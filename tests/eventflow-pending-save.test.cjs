'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'actions', 'EventFlowEditor.js'), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const settle = () => new Promise(resolve => setImmediate(resolve));

function element(extra) {
  const classes = new Set();
  return {
    value: '', checked: true, dataset: {}, classes,
    classList: {
      add: name => classes.add(name),
      remove: name => classes.delete(name),
      toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name); }
    },
    ...extra
  };
}

function flow(id, name, code) {
  return { id, name, active: true, order: 0, nodes: [
    { id: 't', type: 'trigger', triggerType: 'anyMessage', config: {} },
    { id: 'a', type: 'action', actionType: 'customJs', config: { code } }
  ], connections: [{ from: 't', to: 'a' }] };
}

// The real editor with inert page elements and a store whose writes finish when the test says so.
function setup(flows) {
  const store = new Map(flows.map(item => [item.id, plain(item)]));
  const writes = [];
  const lookups = [];
  const alerts = [];
  const confirms = [];
  let holdLookups = false;
  let nextId = 1;
  const system = {
    flows: [...store.values()],
    getFlowById: async id => store.get(id),
    getAllFlows() {
      if (!holdLookups) return Promise.resolve([...store.values()]);
      return new Promise(resolve => lookups.push(() => resolve([...store.values()])));
    },
    saveFlow(data) {
      return new Promise((resolve, reject) => writes.push({
        data,
        finish() {
          if (!data.id) data.id = `new-${nextId++}`;
          store.set(data.id, plain(data));
          resolve(data);
        },
        fail: () => reject(new Error('disk full'))
      }));
    }
  };
  const elements = { 'flow-name': element(), 'save-flow-btn': element(), 'flow-active': element() };
  let items = [];
  const context = vm.createContext({
    console: { ...console, error() {}, warn() {} },
    alert: message => alerts.push(message),
    confirm: message => { confirms.push(message); return true; },
    document: {
      getElementById: id => elements[id] || null,
      querySelectorAll: selector => selector.startsWith('.flow-item') ? items : []
    }
  });
  vm.runInContext(`${source}\nglobalThis.Editor = EventFlowEditor;`, context);
  const editor = Object.create(context.Editor.prototype);
  Object.assign(editor, {
    eventFlowSystem: system, currentFlow: null, unsavedChanges: false,
    renderFlow() {}, selectNode() {}, toggleFlowHelpBanner() {}, showNotification() {},
    notifyParentToReloadFlows() {}, getNodeTitle: node => node.type,
    loadFlowList: async () => {
      items = [...store.keys()].map(id => element({ dataset: { id } }));
      items.forEach(item => item.classList.toggle('selected-flow', !!editor.currentFlow && item.dataset.id === editor.currentFlow.id));
    }
  });
  return {
    editor, store, writes, lookups, alerts, confirms, nameInput: elements['flow-name'],
    holdLookups(value) { holdLookups = value; },
    selected: () => items.filter(item => item.classes.has('selected-flow')).map(item => item.dataset.id),
    // Same steps as the page's flow-name input handler
    typeName(value) {
      elements['flow-name'].value = value;
      editor.currentFlow.name = value;
      if (editor.currentFlow.id && value !== editor.originalFlowName) editor.markUnsavedChanges(true);
    },
    editCode(code) {
      editor.currentFlow.nodes.find(node => node.id === 'a').config.code = code;
      editor.markUnsavedChanges(true);
    }
  };
}

test('an ordinary save stores the flow and clears the unsaved state', async () => {
  const page = setup([flow('A', 'Alpha', 'old')]);
  await page.editor.loadFlow('A');
  page.editCode('new');
  const saving = page.editor.saveCurrentFlow();
  await settle();
  page.writes[0].finish();
  assert.equal(await saving, true);
  assert.equal(page.store.get('A').nodes[1].config.code, 'new');
  assert.equal(page.editor.unsavedChanges, false);
  assert.deepEqual(page.selected(), ['A']);
});

test('opening another flow during a save leaves that flow with its own ID, name and edits', async () => {
  const page = setup([flow('A', 'Alpha', 'a1'), flow('B', 'Beta', 'b1')]);
  await page.editor.loadFlow('A');
  page.editCode('a2');
  const savingA = page.editor.saveCurrentFlow();
  await settle();
  await page.editor.loadFlow('B');
  page.editCode('b2');
  page.writes[0].finish();
  assert.equal(await savingA, true);
  assert.equal(page.editor.currentFlow.id, 'B');
  assert.equal(page.editor.currentFlow.name, 'Beta');
  assert.equal(page.nameInput.value, 'Beta');
  assert.equal(page.editor.unsavedChanges, true);
  assert.deepEqual(page.selected(), ['B']);

  const savingB = page.editor.saveCurrentFlow();
  await settle();
  page.writes[1].finish();
  await savingB;
  assert.equal(page.store.get('A').nodes[1].config.code, 'a2');
  assert.equal(page.store.get('B').nodes[1].config.code, 'b2');
  assert.equal(page.store.size, 2);
});

test('edits and a rename made during a save are kept and still marked unsaved', async () => {
  const page = setup([flow('A', 'Alpha', 'a1')]);
  await page.editor.loadFlow('A');
  page.editCode('a2');
  const saving = page.editor.saveCurrentFlow();
  await settle();
  page.editCode('a3');
  page.typeName('Alpha renamed');
  page.writes[0].finish();
  await saving;
  assert.equal(page.store.get('A').nodes[1].config.code, 'a2');
  assert.equal(page.editor.currentFlow.nodes[1].config.code, 'a3');
  assert.equal(page.editor.currentFlow.name, 'Alpha renamed');
  assert.equal(page.nameInput.value, 'Alpha renamed');
  assert.equal(page.editor.unsavedChanges, true);
});

test('undoing a rename is an unsaved change, during the save or after it', async () => {
  const page = setup([flow('A', 'Alpha', 'a1')]);
  await page.editor.loadFlow('A');
  page.typeName('Gamma');
  let saving = page.editor.saveCurrentFlow();
  await settle();
  page.typeName('Alpha');
  page.writes[0].finish();
  await saving;
  assert.equal(page.store.get('A').name, 'Gamma');
  assert.equal(page.editor.currentFlow.name, 'Alpha');
  assert.equal(page.editor.unsavedChanges, true);

  saving = page.editor.saveCurrentFlow();
  await settle();
  page.writes[1].finish();
  await saving;
  assert.equal(page.editor.unsavedChanges, false);
  page.typeName('Gamma');
  assert.equal(page.editor.unsavedChanges, true);
});

test('saving a new draft twice creates one flow and keeps edits made in between', async () => {
  const page = setup([]);
  page.editor.currentFlow = flow(null, 'Draft', 'd1');
  page.nameInput.value = 'Draft';
  const first = page.editor.saveCurrentFlow();
  const second = page.editor.saveCurrentFlow();
  await settle();
  assert.equal(page.writes.length, 1, 'The second save waits for the first');
  page.editCode('d2');
  page.writes[0].finish();
  await first;
  await settle();
  assert.equal(page.writes[1].data.id, 'new-1');
  page.writes[1].finish();
  await second;
  assert.equal(page.store.size, 1);
  assert.equal(page.store.get('new-1').nodes[1].config.code, 'd2');
  assert.equal(page.editor.unsavedChanges, false);
});

test('starting a new flow during a draft save does not give it the saved ID', async () => {
  const page = setup([]);
  page.editor.currentFlow = flow(null, 'Draft', 'd1');
  page.nameInput.value = 'Draft';
  const saving = page.editor.saveCurrentFlow();
  await settle();
  page.editor.createNewFlow();
  page.writes[0].finish();
  await saving;
  assert.equal(page.editor.currentFlow.id, null);
  assert.equal(page.editor.currentFlow.name, 'New Flow');
  assert.equal(page.store.get('new-1').name, 'Draft');
});

test('the name lookup uses the flow being saved and does not replace a typed name', async () => {
  const page = setup([flow('A', 'Alpha', 'a1'), flow('B', 'Beta', 'b1')]);
  await page.editor.loadFlow('A');
  page.typeName('');
  page.holdLookups(true);
  let saving = page.editor.saveCurrentFlow();
  await settle();
  await page.editor.loadFlow('B');
  page.holdLookups(false);
  page.lookups.shift()();
  await settle();
  assert.equal(page.editor.currentFlow.name, 'Beta');
  assert.equal(page.nameInput.value, 'Beta');
  assert.equal(page.writes[0].data.id, 'A');
  assert.equal(page.writes[0].data.nodes[1].config.code, 'a1');
  assert.ok(page.writes[0].data.name && page.writes[0].data.name !== 'Beta');
  page.writes[0].finish();
  await saving;

  await page.editor.loadFlow('B');
  page.typeName('');
  page.holdLookups(true);
  saving = page.editor.saveCurrentFlow();
  await settle();
  page.typeName('Typed');
  page.holdLookups(false);
  page.lookups.shift()();
  await settle();
  assert.equal(page.writes[1].data.name, 'Typed');
  page.writes[1].finish();
  await saving;
  assert.equal(page.nameInput.value, 'Typed');
});

test('a failed save keeps the changes unsaved and does not block the next save', async () => {
  const page = setup([flow('A', 'Alpha', 'a1')]);
  await page.editor.loadFlow('A');
  page.editCode('a2');
  let saving = page.editor.saveCurrentFlow();
  await settle();
  page.writes[0].fail();
  assert.equal(await saving, false);
  assert.equal(page.alerts.length, 1);
  assert.equal(page.editor.unsavedChanges, true);

  saving = page.editor.saveCurrentFlow();
  await settle();
  page.writes[1].finish();
  assert.equal(await saving, true);
  assert.equal(page.store.get('A').nodes[1].config.code, 'a2');
  assert.equal(page.editor.unsavedChanges, false);
});
