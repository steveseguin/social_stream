const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const worker = fs.readFileSync(path.join(__dirname, '../shared/tts/neural-worker.js'), 'utf8');
const start = worker.indexOf('async function initialize(');
const end = worker.indexOf('async function loadLanguageModule(', start);
assert.ok(start >= 0 && end > start);

function fixture({ rdna4 = false, gpuFails = true, adapterAvailable = true } = {}) {
    const loads = [], messages = [];
    const environment = vm.createContext({
        navigator: {
            platform: 'Win32',
            gpu: { requestAdapter: async () => adapterAvailable ? {
                info: rdna4 ? { vendor: 'amd', architecture: 'rdna-4' } : {},
                features: new Set(['shader-f16'])
            } : null }
        },
        self: { crossOriginIsolated: false }, cpuRuntime: null,
        voices: new Map(), backup: null, session: null, modelKey: null, tokenizer: null,
        kokoroBase: 'https://assets.example.invalid/',
        AutoTokenizer: { from_pretrained: async () => ({}) },
        asset: async url => path.basename(url),
        inferenceRuntime: async gpu => ({
            InferenceSession: {
                async create(model, settings) {
                    const provider = settings.executionProviders[0];
                    loads.push([gpu, model, typeof provider === 'string' ? provider : provider.name]);
                    if (gpu && gpuFails) throw new Error('GPU session initialization failed');
                    if (!gpu && model === 'model_fp16.onnx') throw new Error('FP16 CPU session rejected');
                    return {};
                }
            }
        })
    });
    const initialize = vm.runInContext(worker.slice(start, end) + '\ninitialize;', environment);
    return {
        loads, messages,
        run: (dtype, device = 'auto', recovery) => initialize(
            { engine: 'kokoro', voice: 'af_aoede', dtype, device }, data => messages.push(data), recovery)
    };
}

for (const [name, options, expected] of [
    ['FP16 requested', { dtype: 'fp16' }, [[true, 'model_fp16.onnx', 'webgpu']]],
    ['FP16 requested on RDNA 4', { dtype: 'fp16', rdna4: true }, [[true, 'model.onnx', 'webgpu']]],
    ['FP16 retry on the full GPU graph', { dtype: 'fp16', recovery: { device: 'webgpu', dtype: 'fp32' } }, [[true, 'model.onnx', 'webgpu']]],
    ['automatic precision', { dtype: 'auto' }, [[true, 'model_fp16.onnx', 'webgpu'], [true, 'model.onnx', 'webgpu']]],
    ['Compact requested', { dtype: 'q8' }, [[true, 'model_quantized.onnx', 'webgpu']]],
    ['Full requested', { dtype: 'fp32' }, [[true, 'model.onnx', 'webgpu']]]
]) {
    test('Automatic Kokoro device keeps working when GPU initialization fails: ' + name, async () => {
        const f = fixture(options);
        await f.run(options.dtype, 'auto', options.recovery);
        const full = options.dtype === 'fp32';
        assert.deepEqual(f.loads, [...expected, [false, full ? 'model.onnx' : 'model_quantized.onnx', 'wasm']]);
        assert.equal(f.messages.at(-1).device, 'wasm');
        assert.equal(f.messages.at(-1).dtype, full ? 'fp32' : 'q8');
    });
}

test('Explicit GPU still reports its initialization failure without falling back', async () => {
    const f = fixture();
    await assert.rejects(f.run('fp16', 'webgpu'), /GPU session initialization failed/);
    assert.deepEqual(f.loads, [[true, 'model_fp16.onnx', 'webgpu']]);
});

test('Successful FP16 GPU setup does not load a CPU graph', async () => {
    const f = fixture({ gpuFails: false });
    await f.run('fp16');
    assert.deepEqual(f.loads, [[true, 'model_fp16.onnx', 'webgpu']]);
});

test('Explicit FP16 CPU is still rejected before loading a graph', async () => {
    const f = fixture();
    await assert.rejects(f.run('fp16', 'wasm'), /FP16 speech requires a compatible GPU/);
    assert.deepEqual(f.loads, []);
});

test('Automatic precision without an adapter starts directly on CPU', async () => {
    const f = fixture({ adapterAvailable: false });
    await f.run('auto');
    assert.deepEqual(f.loads, [[false, 'model_quantized.onnx', 'wasm']]);
});
