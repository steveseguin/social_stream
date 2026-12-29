const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const page = fs.readFileSync(path.resolve(__dirname, '..', 'wordcloud.html'), 'utf8');

// Runs the page's own addWord and updateWordCloud with drawing replaced by a stub.
function wordCloud() {
    const source = page.slice(page.indexOf('function updateWordCloud()'), page.indexOf('function ticked()'));
    const addWord = page.slice(page.indexOf('function addWord('), page.indexOf('function processData('));
    const drawing = new Proxy(function () {}, { get: () => drawing, apply: () => drawing });
    const context = vm.createContext({ drawing });
    vm.runInContext(`
        const maxWords = 100, scale = 1, width = 800, height = 600;
        const activeStyle = { fontSizes: { base: 10, maxIncrease: 10 }, rotate: () => 0, colors: ['red'] };
        const d3 = {
            max: (list, get) => Math.max(...list.map(get)),
            min: (list, get) => Math.min(...list.map(get))
        };
        const getTextWidth = (text, size) => text.length * size;
        const simulation = drawing, wordGroup = drawing;
        let words = {}, nodes = [];
        ${source}
        ${addWord}
    `, context);
    return {
        add(word, times = 1) {
            context.word = word;
            for (let i = 0; i < times; i++) vm.runInContext('addWord(word)', context);
        },
        update() {
            vm.runInContext('updateWordCloud()', context);
            return vm.runInContext('nodes', context);
        }
    };
}

test('words pushed out of the top 100 are removed and can return', () => {
    const cloud = wordCloud();
    for (let i = 0; i < 100; i++) cloud.add('old' + i);
    const before = [...cloud.update()];
    assert.equal(before.length, 100);

    for (let i = 0; i < 40; i++) cloud.add('new' + i, 2);
    const after = [...cloud.update()];
    assert.equal(after.length, 100);
    assert.equal(after.filter(node => node.text.startsWith('new')).length, 40);
    assert.ok(!after.some(node => node.text === 'old99'));

    // Words that stay keep their node, and with it their position.
    const kept = before.find(node => node.text === 'old0');
    assert.ok(after.includes(kept));

    // The count of a removed word goes on from where it was.
    cloud.add('old99', 2);
    const back = [...cloud.update()].find(node => node.text === 'old99');
    assert.equal(back.frequency, 3);
});
