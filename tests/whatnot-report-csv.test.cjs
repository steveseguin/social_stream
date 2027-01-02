'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../shared/monetization/whatnot-report.js'), 'utf8');
const start = source.indexOf('function delimiterFor(');
const end = source.indexOf('function matchColumns(', start);
assert.ok(start >= 0 && end > start, 'CSV parser is present');
const parse = vm.runInNewContext(source.slice(start, end) + '\nparseReport;');

for (const [name, delimiter] of [['comma', ','], ['semicolon', ';'], ['tab', '\t']]) {
  test(name + ' report detects headers after blank leading lines', () => {
    const data = ['Buyer', 'Order number', 'Item'].join(delimiter) + '\r\n' +
      ['seller1', '00025', '"Blue, red; and ""gold""\r\nedition"'].join(delimiter) + '\r\n';
    const expected = [['Buyer', 'Order number', 'Item'], ['seller1', '00025', 'Blue, red; and "gold"\r\nedition']];
    for (const prefix of ['', '\uFEFF', '\r\n', '\uFEFF \t\r\n\n']) {
      // Normalize arrays created in the VM before comparing.
      assert.deepEqual(Array.from(parse(prefix + data), row => Array.from(row)), expected);
    }
  });
}

test('continues rejecting incomplete quotes, mismatched widths and missing headings', () => {
  assert.throws(() => parse('\r\nBuyer;Item\r\nname;"incomplete'), /quoted field is incomplete/);
  assert.throws(() => parse('\r\nBuyer;Item\r\nname;item;extra'), /different number of columns/);
  assert.throws(() => parse('\r\n \t\r\n'), /column headings/);
});
