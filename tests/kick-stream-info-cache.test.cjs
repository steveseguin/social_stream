const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.resolve(__dirname, '../sources/websocket/kick.js'), 'utf8');
const core = fs.readFileSync(path.resolve(__dirname, '../providers/kick/core.js'), 'utf8');

function functionSource(code, name) {
    const start = code.search(new RegExp('^(?:export )?(?:async )?function ' + name + '\\(', 'm'));
    assert.ok(start >= 0, 'Missing function: ' + name);
    const end = code.indexOf('\n}', start);
    assert.ok(end > start, 'Missing function body: ' + name);
    return code.slice(start, end + 2).replace(/^export /, '');
}

// Run only the real cache/display/read helpers and the real normalization.
// Inject deterministic public stream metadata; do not load the capture script,
// browser, auth storage, API, remote write paths or any network.
function fixture({
    channel = null,
    site = null,
    selected = 'demo',
    authenticatedSlug = 'demo',
    authenticated = true,
    cachedSlug = 'demo',
    dashboard = true,
    bySlug = null
} = {}) {
    const state = {
        channelSlug: selected,
        channelId: null,
        authUser: authenticatedSlug ? { slug: authenticatedSlug, id: 42 } : null,
        tokens: authenticated ? { access_token: 'inert-test-marker' } : null,
        streamInfoCache: { slug: cachedSlug, title: 'Old Title', category: 'Old Cat', updatedAt: 1, source: 'fixture' }
    };
    const saved = [];
    const rows = [];
    const input = () => ({ value: '', labels: [{ textContent: '' }], dataset: {} });
    const els = { streamTitle: input(), streamCategory: input(), streamDetailsPreview: { textContent: '' } };
    const editor = dashboard ? {
        snapshot: () => null,
        loaded(id, slug, fields, a, b, unavailable) {
            rows.push({ id, slug, fields: { ...fields }, unavailable: unavailable && [...unavailable] });
        }
    } : null;
    const names = [
        'pickFirstString', 'extractKickChannelSlug', 'normalizeKickNumericId',
        'extractKickStreamEditorValues', 'sanitizeKickStreamInfoCache',
        'getKickStreamInfoCacheForSlug', 'rememberKickStreamInfo',
        'resolveKickStreamEditorValues', 'updateKickStreamDetailsPreview',
        'updateKickStreamEditorFields', 'mergeKickChannelInfo',
        'getAuthenticatedKickChannelIdentity', 'cachedKickChannel',
        'fetchCurrentKickChannelInfo', 'refreshKickStreamInfo',
        'matchesKickStreamUpdate'
    ];
    const helpers = functionSource(core, 'normalizeChannel') + '\n' +
        names.map(name => functionSource(source, name)).join('\n');
    const mock = {
        state, els, kickEditor: editor,
        persistConfig() { saved.push({ ...state.streamInfoCache }); },
        isTokenExpired: () => false,
        fetchAuthenticatedKickChannelInfo: async () => channel,
        fetchKickSiteStreamInfoBySlug: async () => site,
        fetchKickChannelBySlug: async () => bySlug,
        apiFetch() { throw new Error('Unexpected API path in offline fixture'); },
        log() {}
    };
    const run = new Function(...Object.keys(mock),
        'let kickInfoGeneration = 0, kickInfoSavedAt = 0, kickStreamTagsToken = null;\n' +
        'const KICK_INFO_CACHE_MS = 1000;\n' + helpers +
        '\nreturn { refreshKickStreamInfo, rememberKickStreamInfo, matchesKickStreamUpdate };');
    const methods = run(...Object.values(mock));
    return { ...methods, state, els, saved, rows };
}

test('dashboard partial read retains the same normalized channel title with unavailable flag', async () => {
    const f = fixture({ channel: { slug: '@DEMO', broadcaster_user_id: 42, category: { name: 'New Cat' } } });
    const raw = await f.refreshKickStreamInfo();
    assert.deepEqual(f.rows[0].fields, { title: 'Old Title', category: 'New Cat' });
    assert.deepEqual(f.rows[0].unavailable, ['title']);
    assert.equal(f.saved[0].title, 'Old Title');
    assert.equal(f.saved[0].category, 'New Cat');
    // The actual response is not filled from cache, so it cannot confirm a
    // write to the unavailable field.
    assert.equal(f.matchesKickStreamUpdate(raw, { stream_title: 'Old Title' }, ''), false);
});

test('standalone partial read retains last-known category and labels it unavailable', async () => {
    const f = fixture({ dashboard: false, channel: { slug: 'demo', broadcaster_user_id: 42, stream_title: 'New Title' } });
    await f.refreshKickStreamInfo();
    assert.equal(f.els.streamTitle.value, 'New Title');
    assert.equal(f.els.streamCategory.value, 'Old Cat');
    assert.equal(f.els.streamCategory.labels[0].textContent, 'Category (last known)');
    assert.equal(f.els.streamCategory.placeholder, 'Current category unavailable');
    assert.equal(f.els.streamDetailsPreview.textContent, 'New Title · Last known: Old Cat');
    assert.equal(f.saved[0].category, 'Old Cat');
});

test('full fresh read replaces both fields and does not label either unavailable', async () => {
    const f = fixture({ channel: { slug: 'demo', broadcaster_user_id: 42, title: 'New Title', category: 'New Cat' } });
    await f.refreshKickStreamInfo();
    assert.deepEqual(f.rows[0].fields, { title: 'New Title', category: 'New Cat' });
    assert.deepEqual(f.rows[0].unavailable, []);
});

test('both fields absent leaves previous cache untouched and both unavailable', async () => {
    const f = fixture({ channel: { slug: 'demo', broadcaster_user_id: 42 } });
    await f.refreshKickStreamInfo();
    assert.deepEqual(f.rows[0].fields, { title: 'Old Title', category: 'Old Cat' });
    assert.deepEqual(f.rows[0].unavailable, ['title', 'category']);
    assert.equal(f.saved.length, 0);
    assert.equal(f.state.streamInfoCache.updatedAt, 1);
});

test('different authenticated channel does not inherit previous channel fields', async () => {
    const f = fixture({ authenticatedSlug: 'other', channel: { slug: 'other', broadcaster_user_id: 43, title: 'Other title' } });
    await f.refreshKickStreamInfo();
    assert.deepEqual(f.rows[0].fields, { title: 'Other title', category: '' });
    assert.deepEqual(f.rows[0].unavailable, ['category']);
    assert.equal(f.saved[0].slug, 'other');
    assert.equal(f.saved[0].category, '');
});

test('selected-channel fallback alone does not authorize merging an ambiguous authenticated read', async () => {
    const f = fixture({ authenticatedSlug: '', channel: { broadcaster_user_id: 43, category: 'Other Cat' } });
    await f.refreshKickStreamInfo();
    assert.deepEqual(f.rows[0].fields, { title: '', category: 'Other Cat' });
    assert.equal(f.saved[0].title, '');
});

test('contradictory returned slug and authenticated identity do not merge', async () => {
    const f = fixture({ authenticatedSlug: 'other', channel: { slug: 'demo', broadcaster_user_id: 43, category: 'New Cat' } });
    await f.refreshKickStreamInfo();
    assert.deepEqual(f.rows[0].fields, { title: '', category: 'New Cat' });
    assert.equal(f.saved[0].title, '');
});

test('explicitly slug-addressed read can retain a known matching field without authenticated identity', async () => {
    const f = fixture({ authenticated: false, authenticatedSlug: '', dashboard: false, bySlug: { category: 'New Cat' } });
    await f.refreshKickStreamInfo();
    assert.equal(f.els.streamTitle.value, 'Old Title');
    assert.equal(f.els.streamCategory.value, 'New Cat');
    assert.equal(f.saved[0].title, 'Old Title');
});

test('cache with unknown slug cannot be merged with a known channel', async () => {
    const f = fixture({ cachedSlug: '', channel: { slug: 'demo', broadcaster_user_id: 42, category: 'New Cat' } });
    await f.refreshKickStreamInfo();
    assert.deepEqual(f.rows[0].fields, { title: '', category: 'New Cat' });
});

test('contradictory explicit slug is not treated as a matching read', () => {
    const f = fixture();
    f.rememberKickStreamInfo({ slug: 'other', category: 'Other Cat' }, { slug: 'demo', source: 'stream-info' });
    assert.equal(f.saved[0].title, '');
});

test('cache-only refresh cannot satisfy the expected-owner confirmation guard', async () => {
    const f = fixture({ authenticated: false, authenticatedSlug: '' });
    const result = await f.refreshKickStreamInfo('kick:42:');
    assert.equal(result, null);
    assert.equal(f.rows.length, 0);
    assert.equal(f.saved.length, 0);
});

test('legacy patch cache path stays unchanged', () => {
    const f = fixture();
    f.rememberKickStreamInfo({ title: 'Changed title' }, { slug: 'demo', source: 'patch' });
    assert.equal(f.saved[0].title, 'Changed title');
    assert.equal(f.saved[0].category, '');
});
