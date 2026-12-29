'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function system() {
    const context = vm.createContext({ window: {}, console, setTimeout, clearTimeout });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../actions/EventFlowSystem.js'), 'utf8') + '\nglobalThis.EFS = EventFlowSystem;', context);
    const stored = new Map();
    const store = {
        put(value) {
            stored.set(value.id, structuredClone(value));
            const request = {};
            queueMicrotask(() => request.onsuccess && request.onsuccess());
            return request;
        },
        delete(id) {
            stored.delete(id);
            const request = {};
            queueMicrotask(() => request.onsuccess && request.onsuccess());
            return request;
        }
    };
    const db = {
        transaction() {
            const tx = { objectStore: () => store };
            setImmediate(() => tx.oncomplete && tx.oncomplete());
            return tx;
        }
    };
    const engine = Object.create(context.EFS.prototype);
    Object.assign(engine, { flows: [], ensureDB: async () => db });
    for (const method of ['notifyFlowsChanged', 'reconcileFlowState', 'checkMIDIRequirement', 'setupMIDIListeners', 'cleanupStateNodes', 'deletePersistentUserMemoriesForFlow']) {
        engine[method] = () => {};
    }
    for (const id of ['a', 'b', 'c']) await engine.saveFlow({ id, name: id, active: true, nodes: [] });
    const order = () => Object.fromEntries([...stored.values()].map(flow => [flow.id, flow.order]));
    return { engine, stored, order };
}

test('Saving a copy opened before a reorder keeps the new position', async () => {
    const { engine, stored, order } = await system();
    const draft = structuredClone(engine.flows.find(flow => flow.id === 'a'));
    await engine.updateFlowsOrder(['b', 'c', 'a']);
    draft.name = 'edited';
    draft.active = false;
    const saved = await engine.saveFlow(draft);
    assert.equal(saved.order, 2);
    assert.deepEqual(order(), { a: 2, b: 0, c: 1 });
    assert.equal(stored.get('a').name, 'edited');
    assert.equal(stored.get('a').active, false);
    assert.deepEqual(Array.from(engine.flows, flow => flow.id), ['b', 'c', 'a']);
});

test('New flows are appended and deleting still renumbers the rest', async () => {
    const { engine, order } = await system();
    await engine.saveFlow({ id: null, name: 'copy', nodes: [] });
    assert.equal(engine.flows[3].order, 3);
    await engine.deleteFlow('a');
    await new Promise(setImmediate);
    assert.deepEqual(Object.values(order()).sort(), [0, 1, 2]);
    assert.equal(order().b, 0);
    assert.equal(order().c, 1);
});
