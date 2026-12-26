// Browser-only optimizations for the pinned MeloTTS and Kitten 2 Mini graphs.
import { bytes, fields, join, node, shareEncoderWeights, varint } from './cpu-graph.js';

const decoder = new TextDecoder();
// Hash only the serialized nodes. This pins the wiring, names and constants
// without copying the entire model into Web Crypto at startup.
const melo = new Set([
    'b7783a3e83c5ea80af3ffcb6ae217fbe38b786a02b40cd64b24387cecb572ba4',
    'c2abc8571a6c91b45162e4f9d05a861c540de38b20626a6c4e67c579e9203dac',
    '75a29b3e1b0469ef384d0a13e85e88a14f63600f6079c0fcf4655a5de81743e2'
]);

// The CPU needs only the shape to generate the same random samples.
// Use a CPU placeholder to avoid downloading an entire GPU activation.
function shapeOnlyNoise(info) {
    return [
        node('Shape', [info.find(f => f.id === 1).value], 'ssn_shape'),
        bytes(1, join([bytes(1, 'ssn_shape'), bytes(2, 'ssn_zero'), bytes(3, 'ssn_zero'), bytes(4, 'ConstantOfShape')])),
        bytes(1, join(info.map(f => f.id === 1 ? bytes(1, 'ssn_zero') : f.raw)))
    ];
}

function meloNodes(graph) {
    const parts = [], deferred = [];
    // A scalar INT32 one, matching the index type below. Keep it a Constant:
    // changing the number of executable nodes changes ORT's random seed.
    const one = join([[16, 6], bytes(9, new Uint8Array([1, 0, 0, 0]))]);
    const value = bytes(5, join([bytes(1, 'value'), bytes(5, one), [160, 1, 4]]));
    for (const field of fields(graph)) {
        const info = Array.from(fields(field.value));
        const name = decoder.decode(info.find(f => f.id === 3)?.value);
        const inputs = info.filter(f => f.id === 1).map(f => f.value);
        const output = info.find(f => f.id === 2).value;
        if (/^\/sdp\/flows\.[753]\/Cast_4$/.test(name)) {
            // Sum eleven booleans and subtract one for GatherElements.
            // INT32 is exact throughout and avoids three INT64 readbacks.
            parts.push(node('Cast', inputs, output, 'to', 6));
        } else if (/^\/sdp\/flows\.[753]\/Constant_148$/.test(name)) {
            parts.push(bytes(1, join([bytes(2, output), bytes(4, 'Constant'), value])));
        } else if (name === '/MatMul_1' || name === '/Transpose_5') {
            deferred.push(field.raw);
        } else if (name === '/RandomNormalLike') {
            // Move two independent nodes past the noise generator to preserve its seed.
            parts.push(...shapeOnlyNoise(info), ...deferred);
        } else if (inputs.length === 2 && /\/Mul(?:_\d+)?$/.test(name)) {
            // Melo receives a single unpadded sentence, so both masks are all ones.
            const mask = decoder.decode(inputs[1]);
            parts.push(mask === '/Cast_2_output_0' || mask === '/enc_p/Cast_1_output_0' ?
                node('Identity', [inputs[0]], output) : field.raw);
        } else {
            parts.push(field.raw);
        }
    }
    return parts;
}

export async function prepareBrowserGraph(buffer, engine, gpu) {
    const input = new Uint8Array(buffer);
    const model = Array.from(fields(input));
    const graph = model.find(f => f.id === 7);
    let end = 0;
    for (const field of fields(graph.value)) {
        if (field.id !== 1) break;
        end += field.raw.length;
    }
    const nodes = graph.value.subarray(0, end);
    const hash = await crypto.subtle.digest('SHA-256', nodes);
    const hex = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    const mini = engine === 'kittenmini';
    if (mini ? hex !== '5610d5859cd0738600e7f86b4b372e5bdc03f582f634593330fd80d1fcbf3fe4' : !melo.has(hex)) return;
    const parts = mini ? shareEncoderWeights(nodes, 'kittenmini', gpu ? shapeOnlyNoise : null) : meloNodes(nodes);

    // Only the node prefix changes. Leave the large weight section in place
    // and keep a small backup for runtimes that reject the optimized model.
    const size = graph.value.length - end + parts.reduce((n, p) => n + p.length, 0);
    const prefix = join([input.subarray(0, graph.raw.byteOffset), [58, ...varint(size)], ...parts]);
    const offset = nodes.byteOffset + end - prefix.length;
    if (offset < 0) return;
    const original = input.slice(offset, offset + prefix.length);
    input.set(prefix, offset);
    return { data: input.subarray(offset), undo: () => input.set(original, offset) };
}
