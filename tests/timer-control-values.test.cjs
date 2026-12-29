'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'timer.html'), 'utf8');

function between(startText, endText) {
  const start = html.indexOf(startText);
  const end = html.indexOf(endText, start);
  assert.ok(start >= 0 && end > start, `Could not find ${startText}`);
  return html.slice(start, end);
}

// Runs the page's own state, action and control code with a fake clock and inert fields.
function timer(query) {
  let now = 1000000;
  const field = () => ({ value: '', style: {}, removeAttribute() {} });
  const el = {};
  for (const name of ['labelInput', 'timeInput', 'modeInput', 'styleInput', 'warnInput', 'dangerInput', 'soundInput', 'doneSound']) el[name] = field();
  const context = vm.createContext({
    el,
    urlParams: new URLSearchParams(query),
    soundTriggered: false,
    soundPrimed: false,
    Date: { now: () => now },
    document: { addEventListener() {} }
  });
  vm.runInContext(
    between('function clamp(', 'function actionName(') +
    between('function controlPayload(', 'function applyCustomCss(') +
    'syncControls();', context);
  return {
    el,
    wait(ms) { now += ms; },
    apply() { context.act('settimer', context.controlPayload()); },
    act: (name, value) => context.act(name, value),
    display: () => context.fmt(context.currentValue(now)),
    current: () => context.currentValue(now),
    state: () => context.state
  };
}

test('style and label edits keep a running fractional countdown going', () => {
  const t = timer('duration=60.5&autostart');
  t.wait(25000);
  t.el.styleInput.value = 'ring';
  t.apply();
  assert.equal(t.current(), 35500);
  assert.equal(t.state().style, 'ring');
  t.wait(1000);
  t.el.labelInput.value = 'Break';
  t.apply();
  assert.equal(t.current(), 34500);
  assert.equal(t.state().durationMs, 60500);
});

test('a fractional count-up and a paused countdown keep their position', () => {
  const up = timer('mode=countup&duration=90.25&autostart');
  up.wait(25000);
  up.el.styleInput.value = 'bar';
  up.apply();
  assert.equal(up.current(), 25000);

  const paused = timer('duration=60.5&autostart');
  paused.wait(10000);
  paused.act('pausetimer');
  paused.el.labelInput.value = 'Renamed';
  paused.apply();
  assert.equal(paused.current(), 50500);
  assert.equal(paused.state().running, false);
});

test('every duration survives a round trip through the Time field', () => {
  for (const seconds of ['0', '0.001', '0.05', '59.999', '60', '90.25', '3599.5', '3600', '3661.007', '36000.1']) {
    const t = timer(`duration=${seconds}&autostart`);
    const duration = t.state().durationMs;
    t.wait(5000);
    const before = t.current();
    t.el.labelInput.value = 'Renamed';
    t.apply();
    assert.equal(t.current(), before, seconds);
    assert.equal(t.state().durationMs, duration, seconds);
  }
});

test('whole-second durations look the same and a new duration still restarts the timer', () => {
  const t = timer('duration=300&autostart');
  assert.equal(t.el.timeInput.value, '05:00');
  t.wait(5000);
  t.el.timeInput.value = '02:00';
  t.apply();
  assert.equal(t.current(), 120000);

  const fractional = timer('duration=60.5&autostart');
  assert.equal(fractional.el.timeInput.value, '01:00.500');
  assert.equal(fractional.display(), '01:00');
  fractional.wait(5000);
  fractional.el.timeInput.value = '01:00';
  fractional.apply();
  assert.equal(fractional.current(), 60000);
});

test('fractional warning thresholds survive unrelated edits and stay editable', () => {
  const t = timer('duration=60&warn=1.5&danger=0.25&autostart');
  t.el.styleInput.value = 'ring';
  t.apply();
  assert.equal(t.state().warnAtMs, 1500);
  assert.equal(t.state().dangerAtMs, 250);
  t.el.warnInput.value = '10';
  t.apply();
  assert.equal(t.state().warnAtMs, 10000);
  assert.equal(t.state().dangerAtMs, 250);
  assert.match(html, /id="warnInput"[^>]*step="any"/);
  assert.match(html, /id="dangerInput"[^>]*step="any"/);
});
