const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(
  join(__dirname, '../thirdparty/piper/piper-tts-proper.js'), 'utf8'
);
const overrideUrl = 'https://voices.example/piper';
const mirrorUrl = 'https://largefiles.socialstream.ninja/piper';
const voices = ['es_MX-ald-medium', 'es_ES-davefx-medium'];

function fixture(voice, { custom, staticUrl, extension, cache = false, rejected = [] } = {}) {
  const assets = new Map();
  const requests = [];
  const sessions = [], cacheReads = [], cacheWrites = [], cacheDeletes = [];
  const saved = new Map();
  const configData = revision => ({revision, espeak:{voice:'fixture'}, phoneme_id_map:{_:[0]}});
  const ort = {
    env: { wasm: {} },
    InferenceSession: {
      async create(buffer) {
        const revision = new Uint8Array(buffer)[0];
        sessions.push(revision);
        if (rejected.includes(revision)) throw new Error('Damaged fixture model');
        return {};
      }
    }
  };
  const window = {
    location: { protocol: 'https:', href: 'https://beta.socialstream.ninja/' },
    SSN_PIPER_REMOTE_BASE: custom,
    ort
  };
  vm.runInNewContext(source, {
    window, URL, ort, Response,
    caches: cache ? { async open() { return {
      async match(url) {
        cacheReads.push(url);
        if (!saved.has(url)) return undefined;
        return { json: async () => configData(saved.get(url)), arrayBuffer: async () => Uint8Array.of(saved.get(url)).buffer };
      },
      async delete(url) { cacheDeletes.push(url); saved.delete(url); },
      async put(url, body) { cacheWrites.push([url, url.endsWith('.json') ? (await body.json()).revision : new Uint8Array(await body.arrayBuffer())[0]]); }
    }; } } : undefined,
    chrome: extension ? { runtime: { getURL: () => 'chrome-extension://fixture/' } } : undefined,
    console: { log() {}, warn() {}, error() {} },
    async fetch(url, options) {
      requests.push([url, options.cache, options.mode]);
      if (!assets.has(url)) return { ok: false, status: 404 };
      const value = assets.get(url);
      return {
        ok: true,
        async json() {
          if (value === 'malformed') throw new SyntaxError('Invalid JSON');
          return configData(value);
        },
        async arrayBuffer() { return Uint8Array.of(value).buffer; }
      };
    }
  });
  if (staticUrl) window.ProperPiperTTS.setRemoteBaseUrl(staticUrl);
  const piper = new window.ProperPiperTTS(voice);
  piper.loadPhonemizer = async () => {};
  const configs = piper.voiceConfigCandidates;
  const models = piper.voiceModelCandidates;
  const upstream = models.findIndex(url => url.startsWith('https://huggingface.co/'));
  const mirror = models.findIndex(url => url.startsWith(mirrorUrl + '/'));
  const customIndex = models.findIndex(url => url.startsWith(overrideUrl + '/'));
  const ext = models.findIndex(url => url.startsWith('chrome-extension:'));
  const pair = (at, version) => {
    assets.set(configs[at], version);
    assets.set(models[at], version);
  };
  function assertSelection(configIndex, modelIndex, configVersion, modelVersion) {
    assert.equal(piper.voiceConfig.revision, configVersion);
    assert.equal(piper.voiceConfigPath, configs[configIndex]);
    assert.equal(piper.voiceModelPath, models[modelIndex]);
    assert.deepEqual(sessions, [modelVersion]);
    assert.ok(requests.every(([url, cache, mode]) =>
      cache === 'no-store' && mode === (url.startsWith('chrome-extension:') ? undefined : 'cors')));
  }
  return { piper, assets, requests, sessions, configs, models, upstream, mirror, customIndex, ext, pair, assertSelection, saved, cacheReads, cacheWrites, cacheDeletes };
}

for (const voice of voices) {
  test(voice + ': skips an earlier config whose model is missing', async () => {
    const f = fixture(voice);
    f.assets.set(f.configs[0], 1);
    f.pair(f.upstream, 2);
    await f.piper.init();
    f.assertSelection(f.upstream, f.upstream, 2, 2);
  });

  test(voice + ': never downloads the earlier model if its config is invalid', async () => {
    const f = fixture(voice);
    f.assets.set(f.configs[0], 'malformed');
    f.assets.set(f.models[0], 1);
    f.pair(f.upstream, 2);
    await f.piper.init();
    f.assertSelection(f.upstream, f.upstream, 2, 2);
    assert.ok(!f.requests.some(([url]) => url === f.models[0]));
  });

  test(voice + ': complete first choice fetches only two files', async () => {
    const f = fixture(voice);
    f.pair(0, 1);
    f.pair(f.upstream, 2);
    await f.piper.init();
    f.assertSelection(0, 0, 1, 1);
    assert.deepEqual(f.requests.map(([url]) => url), [f.configs[0], f.models[0]]);
  });

  test(voice + ': split mirrors fail without partial state, then retry cleanly', async () => {
    const f = fixture(voice);
    f.assets.set(f.configs[0], 1);
    f.assets.set(f.models[f.upstream], 2);
    await assert.rejects(f.piper.init(), /Failed to fetch/);
    assert.equal(f.piper.initialized, false);
    assert.equal(f.piper.initPromise, null);
    assert.equal(f.piper.voiceConfig, null);
    assert.equal(f.piper.voiceConfigPath, null);
    assert.equal(f.piper.voiceModelPath, null);
    assert.deepEqual(f.sessions, []);
    f.pair(f.upstream, 2);
    await f.piper.init();
    f.assertSelection(f.upstream, f.upstream, 2, 2);
  });

  test(voice + ': same host, different flat and nested bases still cannot mix', async () => {
    const f = fixture(voice);
    assert.equal(new URL(f.models[0]).origin, new URL(f.models[1]).origin);
    f.assets.set(f.configs[0], 1);
    f.assets.set(f.models[1], 2);
    await assert.rejects(f.piper.init(), /Failed to fetch/);
    assert.deepEqual(f.sessions, []);
  });

  for (const setting of [{ custom: overrideUrl }, { staticUrl: overrideUrl, custom: 'https://ignored.example' }]) {
    test(voice + ': explicit ' + (setting.staticUrl ? 'static' : 'window') + ' override keeps split fallback', async () => {
      const f = fixture(voice, setting);
      f.assets.set(f.configs[f.customIndex], 3);
      f.assets.set(f.models[f.mirror], 1);
      f.pair(f.upstream, 2);
      await f.piper.init();
      f.assertSelection(f.customIndex, f.mirror, 3, 1);
    });
  }

  test(voice + ': explicitly setting the default URL still preserves legacy split fallback', async () => {
    const f = fixture(voice, { custom: ' ' + mirrorUrl + '/ ' });
    f.assets.set(f.configs[0], 1);
    f.assets.set(f.models[f.upstream], 2);
    await f.piper.init();
    f.assertSelection(0, f.upstream, 1, 2);
  });

  test(voice + ': a complete packaged extension pair keeps its original fetch mode', async () => {
    const f = fixture(voice, { extension: true });
    assert.ok(f.ext >= 0);
    f.pair(f.ext, 3);
    f.pair(f.upstream, 2);
    await f.piper.init();
    f.assertSelection(f.ext, f.ext, 3, 3);
  });

  test(voice + ': a same-base pair is not a guarantee of matching revisions', async () => {
    const f = fixture(voice);
    f.assets.set(f.configs[0], 1);
    f.assets.set(f.models[0], 2);
    await f.piper.init();
    f.assertSelection(0, 0, 1, 2);
  });
}

for (const voice of voices) {
  test(voice + ': damaged cached model retries config and model together from the next base', async () => {
    const f = fixture(voice, {cache: true, rejected: [99]});
    assert.equal(f.mirror, 0);
    f.saved.set(f.configs[0], 1);
    f.saved.set(f.models[0], 99);
    f.pair(f.upstream, 2);
    await f.piper.init();
    assert.equal(f.piper.voiceConfig.revision, 2);
    assert.equal(f.piper.voiceConfigPath, f.configs[f.upstream]);
    assert.equal(f.piper.voiceModelPath, f.models[f.upstream]);
    assert.deepEqual(f.sessions, [99, 2]);
    assert.deepEqual(f.cacheDeletes, [f.models[0]]);
    assert.deepEqual(f.cacheWrites, []);
    assert.ok(f.requests.some(([url]) => url === f.configs[0]));
  });

  test(voice + ': same-base recovery refetches both assets and caches only the accepted pair', async () => {
    const f = fixture(voice, {cache: true, rejected: [99]});
    f.saved.set(f.configs[0], 1);
    f.saved.set(f.models[0], 99);
    f.pair(0, 3);
    await f.piper.init();
    assert.equal(f.piper.voiceConfig.revision, 3);
    assert.deepEqual(f.sessions, [99, 3]);
    assert.deepEqual(f.requests.map(([url]) => url), [f.configs[0], f.models[0]]);
    assert.deepEqual(f.cacheWrites, [[f.models[0], 3], [f.configs[0], 3]]);
  });

  test(voice + ': healthy hosted cached pair still needs no network', async () => {
    const f = fixture(voice, {cache: true});
    f.saved.set(f.configs[0], 3);
    f.saved.set(f.models[0], 3);
    await f.piper.init();
    f.assertSelection(0, 0, 3, 3);
    assert.deepEqual(f.requests, []);
    assert.deepEqual(f.cacheWrites, []);
  });
}
