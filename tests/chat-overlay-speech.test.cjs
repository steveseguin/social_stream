'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const customizer = read('docs/js/overlay-customizer.js');
const gallerySource = read('docs/js/overlay-gallery.js');
const editorSource = read('shared/config/chat-overlay-editor.js');
const loader = read('shared/tts/chat-overlay.js');
const ttsSource = read('tts.js');
const spotlightSource = read('js/stream-chat.js');

function section(source, start, end) {
    const from = source.indexOf(start), to = source.indexOf(end, from + start.length);
    assert.ok(from >= 0 && to > from, 'source anchor missing: ' + start);
    return source.slice(from, to);
}
function fixture(presetPath, urlSettings) {
    const context = { URLSearchParams };
    const editor = vm.runInNewContext(editorSource + '\nChatOverlayEditor;', context);
    const saved = new URLSearchParams(urlSettings);
    editor.normalizeChatOptions(presetPath, saved);
    // Execute the gallery's actual pasted-link partition, not an assumed whitelist.
    const partition = section(gallerySource, 'var display = ChatOverlayEditor.settings(saved, false);', 'card.editSettings = null;');
    const parsed = vm.runInNewContext(partition + '\n({display, live});', { saved, ChatOverlayEditor: editor, URLSearchParams });
    const card = { dataset: { path: presetPath }, customSettings: parsed.display, liveSettings: parsed.live };
    const fields = {}, group = { dataset: {} };
    function Option(text, value, _default, selected) { Object.assign(this, { text, value, selected }); }
    function choose(name, _label, choices) {
        const node = {
            name, options: Object.entries(choices).map(([value, text]) => new Option(text, value)),
            value: Object.keys(choices)[0], parentNode: {}, validity: { valid: true },
            add(option) { this.options.push(option); if (option.selected) this.value = option.value; },
            get selectedIndex() { return this.options.findIndex(option => option.value === this.value); },
            set length(length) { this.options.length = length; }
        };
        return fields[name] = node;
    }
    function number(name) { return fields[name] = { name, value: '', type: 'number', parentNode: {}, validity: { valid: true }, get valueAsNumber() { return Number(this.value); } }; }
    const speechSynthesis = { getVoices: () => [{ name: 'Fixture voice', lang: 'en-US' }], addEventListener() {} };
    let links = 0;
    const source = section(customizer, '  function speechSettings() {', '  function boardSettings() {');
    vm.runInNewContext(source + '\nspeechSettings();', {
        section() {}, choose, number, group, card, URLSearchParams,
        window: { speechSynthesis }, speechSynthesis, Option,
        gallery: { updateLinks() {} }, link() { links++; }
    });
    return { card, value(name) { return fields[name].value; }, params() {
        // The actual gallery's overlayURL combines display and live settings.
        const result = new URLSearchParams(card.customSettings);
        card.liveSettings.forEach((value, key) => result.append(key, value));
        return result;
    }, edit(name, value) {
        const field = fields[name]; field.value = value;
        group.oninput({ target: field, stopPropagation() {} });
        assert.ok(links > 0, 'generated link not updated');
    }};
}

async function spokenMessages(path, params) {
    const spoken = [], listeners = [];
    const speechSynthesis = { getVoices: () => [{ name: 'Fixture voice', lang: 'en-US' }] };
    const window = { location: { protocol: 'https:', search: params.toString() }, speechSynthesis,
        AudioContext: function () { this.state = 'running'; } };
    const document = {
        currentScript: { src: 'https://fixture.invalid/tts.js' },
        addEventListener(name, fn) { if (name === 'DOMContentLoaded') listeners.push(fn); },
        getElementById() { return null; }, createElement(tag) { return { tag }; }, body: null,
        head: { appendChild(script) { script.onload(); } }
    };
    const context = { window, document, location: window.location, URLSearchParams,
        navigator: { userAgent: 'Chrome', vendor: '', language: 'en' },
        console: { log() {}, warn() {}, info() {}, error(error) { throw error; } } };
    const state = vm.createContext(context);
    vm.runInContext(ttsSource.replace('window.TTS = {};', 'window.TTS = {}; var TTS=window.TTS;'), state);
    const TTS = window.TTS;
    // Intercept the final text dispatch before any provider/audio path.
    TTS.speak = text => { spoken.push(text); };
    const chat = { type: 'youtube', chatname: 'Fixture', chatmessage: 'ordinary message', textonly: true, id: 1 };
    const tip = { ...chat, chatmessage: 'tip message', hasDonation: '$5', id: 2 };
    if (path === 'stream-chat.html') {
        TTS.configure(params);
        const mode = section(spotlightSource, 'var speech = params.get("spotlightspeech");', 'var statMode =');
        const speech = vm.runInNewContext(mode + '\nspeech;', {params});
        TTS.speech = speech === 'chat' || speech === 'tips';
        const dispatch = section(spotlightSource, 'if (speech === "chat" || (speech === "tips" && worth.label)) {', '\n    }');
        for (const data of [chat, tip]) vm.runInNewContext(dispatch, { TTS, speech, data, worth: { label: data.hasDonation } });
    } else {
        vm.runInContext(loader, state);
        if (window.readChatMessage) {
            window.readChatMessage(chat);
            listeners.at(-1)(); // script load after DOMContentLoaded, as in the theme
            window.readChatMessage(tip);
            await Promise.resolve(); await Promise.resolve();
        }
    }
    return { spoken, lang: TTS.speechLang };
}

test('Compact imported donation flag stops filtering ordinary chat after explicit Chat and tips', async () => {
    const path = 'themes/compact-glass.html', f = fixture(path, 'ttsdonos=es-ES&ttsprovider=system&ttssources=youtube');
    f.edit('chatspeech', 'chat');
    const params = f.card.liveSettings, result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 2);
    assert.equal(params.has('ttsdonos'), false);
    assert.equal(result.lang, 'es-ES');
    assert.equal(params.get('ttssources'), 'youtube');
});
test('Vertical explicit Tips only retains the owner legacy flag and explicit language', async () => {
    const path = 'themes/vertical-chat.html', f = fixture(path, 'ttsdonos=fr-FR&ttsprovider=system&lang=de-DE');
    f.edit('chatspeech', 'tips');
    const params = f.card.liveSettings, result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 1);
    assert.equal(params.get('ttsdonos'), 'fr-FR');
    assert.equal(result.lang, 'de-DE');
});
test('unrelated speech edit leaves legacy filters unchanged', async () => {
    const path = 'themes/compact-clean.html', f = fixture(path, 'ttsdonos=es-ES&ttsprovider=system&chatspeech=chat&rate=1');
    f.edit('rate', '1.2');
    assert.equal(f.card.liveSettings.get('ttsdonos'), 'es-ES');
    assert.equal(f.card.liveSettings.get('rate'), '1.2');
    assert.equal((await spokenMessages(path, f.params())).spoken.length, 1);
});
test('Spotlight explicit mode preserves the legacy language hint', async () => {
    const path = 'stream-chat.html', f = fixture(path, 'ttsdonos=pt-BR&ttsprovider=system');
    f.edit('spotlightspeech', 'chat');
    const params = f.card.liveSettings, result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 2);
    assert.equal(params.has('ttsdonos'), false);
    assert.equal(result.lang, 'pt-BR');
});
test('empty legacy donation flag does not override UI language fallback', async () => {
    const path = 'themes/compact-classic.html', f = fixture(path, 'ttsdonos=&ttsprovider=system&ln=fr');
    f.edit('chatspeech', 'chat');
    const result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 2);
    assert.equal(f.card.liveSettings.has('lang'), false);
    assert.equal(result.lang, 'fr');
});
test('Off stays silent with notts and other settings retained', async () => {
    const path = 'themes/compact-glass.html', f = fixture(path, 'ttsdonos=es-ES&ttsprovider=system&chatspeech=chat&notts');
    f.edit('chatspeech', 'off');
    assert.equal((await spokenMessages(path, f.params())).spoken.length, 0);
    assert.equal(f.card.liveSettings.has('notts'), true);
    assert.equal(f.card.liveSettings.get('chatspeech'), 'off');
});
test('modern link without legacy filter continues reading chat and tips', async () => {
    const path = 'themes/compact-glass.html', f = fixture(path, 'ttsprovider=system&lang=en-US');
    f.edit('chatspeech', 'chat');
    const result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 2);
    assert.equal(result.lang, 'en-US');
});

test('owner initial mode normalization shows Tips when an imported chat mode still has a donation flag', async () => {
    const path = 'themes/compact-glass.html', f = fixture(path, 'chatspeech=chat&ttsdonos=es-ES&ttsprovider=system');
    assert.equal(f.value('chatspeech'), 'tips');
    f.edit('volume', '0.5');
    assert.equal(f.card.liveSettings.get('ttsdonos'), 'es-ES');
    assert.equal(f.card.liveSettings.get('chatspeech'), 'chat');
    assert.equal((await spokenMessages(path, f.params())).spoken.length, 1);
});
test('owner provider inference and explicit switch preserve active voice, remove inactive settings', () => {
    const path = 'themes/compact-glass.html', f = fixture(path,
        'chatspeech=chat&ttsprovider=system&piper&pipervoice=en_US-hfc_female-medium&piperspeed=1.2&voice=Fixture%20voice&lang=es-ES');
    assert.equal(f.value('ttsprovider'), 'piper');
    f.edit('ttsprovider', 'system');
    const p = f.card.liveSettings;
    assert.equal(p.get('ttsprovider'), 'system');
    assert.equal(p.has('piper'), false);
    assert.equal(p.has('pipervoice'), false);
    assert.equal(p.has('piperspeed'), false);
    assert.equal(p.get('voice'), 'Fixture voice');
    assert.equal(p.get('lang'), 'es-ES');
});
test('explicit language survives legacy flag deletion on Compact Chat and tips', async () => {
    const path = 'themes/compact-glass.html', f = fixture(path, 'ttsdonos=fr-FR&ttsprovider=system&lang=de-DE');
    f.edit('chatspeech', 'chat');
    const result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 2);
    assert.equal(result.lang, 'de-DE');
    assert.equal(f.card.liveSettings.has('ttsdonos'), false);
});
test('explicit speech language flag retains priority over former donation language', async () => {
    const path = 'themes/compact-glass.html', f = fixture(path, 'ttsdonos=es-ES&ttsprovider=system&speech=fr-FR');
    f.edit('chatspeech', 'chat');
    const result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 2);
    assert.equal(result.lang, 'fr-FR');
    assert.equal(f.card.liveSettings.has('lang'), false);
});
test('Spotlight Tips only keeps its language when owner removes the legacy gate', async () => {
    const path = 'stream-chat.html', f = fixture(path, 'ttsdonos=es-ES&ttsprovider=system');
    f.edit('spotlightspeech', 'tips');
    const result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 1);
    assert.equal(result.lang, 'es-ES');
    assert.equal(f.card.liveSettings.has('ttsdonos'), false);
});
test('Compact Tips and Off keep the owner legacy flag until Chat selection, then retain its language', async () => {
    const path = 'themes/compact-glass.html', f = fixture(path, 'ttsdonos=es-ES&ttsprovider=system');
    f.edit('chatspeech', 'tips');
    assert.equal(f.card.liveSettings.get('ttsdonos'), 'es-ES');
    assert.equal((await spokenMessages(path, f.params())).spoken.length, 1);
    f.edit('chatspeech', 'off');
    assert.equal(f.card.liveSettings.get('ttsdonos'), 'es-ES');
    assert.equal((await spokenMessages(path, f.params())).spoken.length, 0);
    f.edit('chatspeech', 'chat');
    const result = await spokenMessages(path, f.params());
    assert.equal(result.spoken.length, 2);
    assert.equal(result.lang, 'es-ES');
    assert.equal(f.card.liveSettings.has('ttsdonos'), false);
});
