'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'scoreboard.html'), 'utf8');
const { convertToUSD } = require('../currency.js');

function functionSource(name) {
  const start = html.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `Missing ${name}`);
  let depth = 0;
  for (let i = html.indexOf('{', start); i < html.length; i += 1) {
    if (html[i] === '{') depth += 1;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error(`Unclosed ${name}`);
}

// Loads whatever local currency script the page itself references, then its real scoring code.
function scoreboard(flags = { showLocalDonationPoints: true }) {
  const rows = {};
  const context = vm.createContext({
    showLocalChatPoints: false,
    showLocalDonationPoints: false,
    showCustomScores: false,
    localScores: {},
    setEntries(entries) { for (const entry of entries) rows[entry.chatname] = entry.points; },
    ...flags
  });
  if (/<script src="\.?\/?currency\.js"><\/script>/.test(html)) {
    vm.runInContext(fs.readFileSync(path.join(root, 'currency.js'), 'utf8'), context);
  }
  const helpers = ['safeText', 'normalizePlatform', 'addLocalScore'];
  if (html.includes('function parseDonationAmount(')) helpers.push('parseDonationAmount');
  vm.runInContext(helpers.map(functionSource).join('\n'), context);
  return { rows, add: data => context.addLocalScore({ chatname: 'Ava', type: 'youtube', ...data }) };
}

function points(data) {
  const board = scoreboard();
  board.add(data);
  return board.rows.Ava;
}

test('USD labels keep scoring 100 points per dollar', () => {
  assert.equal(points({ hasDonation: '$2.50' }), 250);
  assert.equal(points({ hasDonation: '$1,000' }), 100000);
});

test('a source USD value wins over the label, including a deliberate zero', () => {
  assert.equal(points({ hasDonation: '100 coins', donoValue: 1.25 }), 125);
  assert.equal(points({ hasDonation: '100 coins', donoValue: '1.25' }), 125);
  assert.equal(points({ hasDonation: '100 coins', donoValue: 0 }), undefined);
});

test('an unusable source value falls back to the label', () => {
  for (const donoValue of [undefined, null, '', NaN, '10 coins']) {
    assert.equal(points({ hasDonation: '$2.50', donoValue }), 250);
  }
});

test('foreign and platform currencies are converted before ranking', () => {
  assert.equal(points({ hasDonation: '€10' }), Math.round(convertToUSD('€10', 'youtube') * 100));
  assert.equal(points({ type: 'twitch', hasDonation: '500 bits' }), 500);
  assert.equal(points({ hasDonation: 'tip', meta: { amount: 10, currency: 'CAD' } }), Math.round(convertToUSD('10 CAD') * 100));

  const board = scoreboard();
  board.add({ chatname: 'Yen', hasDonation: '¥500' });
  board.add({ chatname: 'Dollar', hasDonation: '$20' });
  assert.ok(board.rows.Dollar > board.rows.Yen, JSON.stringify(board.rows));
});

test('donation, chat and custom scoring stay independent', () => {
  const message = { chatmessage: 'hi', hasDonation: '$1', meta: { score: 25 } };
  let board = scoreboard({ showLocalChatPoints: true });
  board.add(message);
  assert.equal(board.rows.Ava, 1);
  board = scoreboard({ showCustomScores: true });
  board.add(message);
  assert.equal(board.rows.Ava, 25);
  board = scoreboard({ showLocalChatPoints: true, showLocalDonationPoints: true, showCustomScores: true });
  board.add(message);
  assert.equal(board.rows.Ava, 126);
  board = scoreboard();
  board.add({ donoValue: 5 });
  assert.deepEqual(board.rows, {}, 'A value without hasDonation is not a donation');
});
