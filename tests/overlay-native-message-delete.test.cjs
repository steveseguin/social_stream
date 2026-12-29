const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

function extract(source, name) {
  const match = source.match(new RegExp('^([ \\t]*)function ' + name + '\\([^]*?^\\1}', 'm'));
  assert.ok(match, name + ' must exist');
  return match[0];
}

const pages = {
  'sampleoverlay.html': 'removeOverlayMessage',
  'themes/sampleoverlay_reverse.html': 'removeOverlayMessage',
  'themes/overlay-credits.html': 'redactOverlayMessage'
};

for (const [file, remove] of Object.entries(pages)) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const matching = remove.replace('OverlayMessage', 'MatchingMessages');
  // The lines that give a new message its IDs, up to the timestamp.
  const store = source.match(/^[ \t]*const messageId = getPayloadMessageId\(data\);[^]*?(?=^[ \t]*messageTimestamps\.set\()/m);
  assert.ok(store, file + ' must store the message IDs');

  function idsLeftAfter(deleteData) {
    const context = vm.createContext({ rows: [], overlayMessageCounter: 0, messageTimestamps: new Map() });
    vm.runInContext([
      extract(source, 'getPayloadMessageId'),
      extract(source, 'getNewestMessage'),
      extract(source, matching),
      extract(source, 'deleteMessages'),
      'function getOverlayMessages() { return rows.slice(); }',
      'function adjustMessageWrapperScroll() {}',
      'function ' + remove + '(message) { rows.splice(rows.indexOf(message), 1); }',
      'function render(data) { const messageDiv = { dataset: {} };\n' + store[0] + '\nrows.push(messageDiv); }'
    ].join('\n'), context);
    [
      { id: 101, type: 'tiktok', chatname: 'Ann', meta: { messageId: 'native-1' } },
      { id: 102, type: 'tiktok', chatname: 'Bob', meta: { messageId: 'native-2' } },
      { id: 103, type: 'twitch', chatname: 'Ann', meta: { messageId: 'native-3' } }
    ].forEach(context.render);
    context.deleteMessages({ delete: deleteData });
    return Array.from(context.rows, row => Number(row.id));
  }

  test(file + ' removes only the message with the native ID', () => {
    assert.deepEqual(idsLeftAfter({ type: 'tiktok', meta: { messageId: 'native-1' } }), [102, 103]);
  });

  test(file + ' keeps every message for an unknown ID or another source', () => {
    assert.deepEqual(idsLeftAfter({ type: 'tiktok', meta: { messageId: 'gone' } }), [101, 102, 103]);
    assert.deepEqual(idsLeftAfter({ type: 'tiktok', meta: { messageId: 'native-3' } }), [101, 102, 103]);
  });

  test(file + ' still deletes by internal ID, user and platform', () => {
    assert.deepEqual(idsLeftAfter({ id: 102 }), [101, 103]);
    assert.deepEqual(idsLeftAfter({ type: 'tiktok', chatname: 'Ann' }), [102, 103]);
    assert.deepEqual(idsLeftAfter({ type: 'tiktok' }), [103]);
    assert.deepEqual(idsLeftAfter({ type: 'tiktok', onlyLast: true }), [101, 103]);
  });
}
