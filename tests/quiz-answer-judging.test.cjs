'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const window = {};
const context = vm.createContext({ window });
for (const file of ['quiz-flags.js', 'quiz-kit.js']) {
	const source = path.join(__dirname, '..', 'games', file);
	vm.runInContext(fs.readFileSync(source, 'utf8'), context, { filename: file });
}
const { judge, norm } = window.SSNQuiz;
const key = text => norm(text).replace(/ /g, '');
function entry(answer, also = []) {
	return { targets: [answer, ...also].map(norm), squashed: [answer, ...also].map(key) };
}
const flags = new Map(window.SSNFlags.list.map(flag => [flag.id, entry(flag.name, flag.also)]));
const knownFlags = Object.create(null);
for (const flag of flags.values()) for (const k of flag.squashed) knownFlags[k] = true;

test('a distinct flag answer in the same pack does not win by containing the correct answer', () => {
	assert.notEqual(judge('Guinea-Bissau', flags.get('gn'), knownFlags), 2);
	assert.notEqual(judge('North Korea', flags.get('kr'), knownFlags), 2);
	assert.equal(judge('Korea', flags.get('kr'), knownFlags), 2);
	assert.equal(judge('Guinea', flags.get('gn'), knownFlags), 2);
	assert.equal(judge('guinea bissau', flags.get('gw'), knownFlags), 2);
});

test('an exact answer elsewhere in the pool cannot win by pluralizing the target', () => {
	const known = Object.assign(Object.create(null), { apple: true, apples: true });
	assert.notEqual(judge('apples', entry('Apple'), known), 2);
	assert.equal(judge('apples', entry('Apple', ['apples']), known), 2);
});

test('ordinary answer phrasing, aliases, plurals and typos still count', () => {
	assert.equal(judge('I think it is Guinea', flags.get('gn'), knownFlags), 2);
	assert.equal(judge('RSA', flags.get('za'), knownFlags), 2);
	assert.equal(judge('giraffes', entry('Giraffe'), Object.create(null)), 2);
	assert.equal(judge('Girafe', entry('Giraffe'), Object.create(null)), 2);
	assert.equal(judge('a Café', entry('Cafe'), Object.create(null)), 2);
	assert.notEqual(judge('Austria', flags.get('au'), knownFlags), 2);
});
