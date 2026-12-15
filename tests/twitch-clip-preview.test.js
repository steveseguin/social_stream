const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../sources/twitch.js'), 'utf8');
const start = source.indexOf('\tfunction getAllContentNodes(');
assert(start >= 0);
const end = source.indexOf('\n\t}', start) + 4;
const text = value => ({ nodeType: 3, textContent: value });
const element = (classes, children, name = 'SPAN') => ({
    nodeType: 1, nodeName: name, dataset: {}, childNodes: children,
    classList: Object.assign(classes.split(' ').filter(Boolean), {
        contains(value) { return this.includes(value); }
    })
});

for (const textonlymode of [true, false]) {
    const context = vm.createContext({
        settings: { textonlymode }, EMOTELIST: null,
        window: { location: { protocol: 'https:', host: 'www.twitch.tv' } },
        escapeHtml: value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    });
    vm.runInContext(source.slice(start, end), context);
    for (const cardClass of ['chatCard--WlhYe', 'other chatCard--future-hash', 'chat-card']) {
        const card = element(cardClass, [text('Clip title'), text('Clipped by Someone')], 'DIV');
        const row = element('message', [text('Watch https://clips.twitch.tv/example '), card, text(' thanks!')]);
        assert.equal(context.getAllContentNodes(row), 'Watch https://clips.twitch.tv/example  thanks!', cardClass);
    }
    const literal = 'A viewer literally wrote: Clipped by Someone';
    assert.equal(context.getAllContentNodes(element('message', [text(literal)])), literal);
    assert.equal(context.getAllContentNodes(element('chat-card__title', [text('Ordinary text')])), 'Ordinary text');
    assert.equal(context.getAllContentNodes(element('chatCard--future', [text('Event body')]), 'event'), 'Event body');
}
console.log('PASS Twitch clip-preview extraction gates (plain text and HTML).');
