'use strict';

// Keep in sync with the offline copy in ssn_app/resources/tts-cpu-graph.js.
// CPU-only rewrite for pinned ONNX speech models. Keep all weights, scales,
// zero points, bias and floating-point operations unchanged. ONNX Runtime
// can parallelize MatMulInteger much better than its 1-D ConvInteger kernel.
// Only inspect graph nodes. Pass all other protobuf fields through verbatim.
const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Browser optimizations share these ONNX helpers with the CPU loader.
export { bytes, fields, join, node, shareEncoderWeights, varint };

function join(parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const part of parts) {
        out.set(part, offset);
        offset += part.length;
    }
    return out;
}

function varint(n) {
    const out = [];
    if (n < 0) {
        let value = BigInt.asUintN(64, BigInt(n));
        while (value >= 128n) {
            out.push(Number(value & 127n) | 128);
            value >>= 7n;
        }
        return [...out, Number(value)];
    }
    while (n >= 128) {
        out.push((n & 127) | 128);
        n >>>= 7;
    }
    return [...out, n];
}

function bytes(id, value) {
    const data = typeof value === 'string' ? encoder.encode(value) : value;
    return join([varint(id * 8 + 2), varint(data.length), data]);
}

function* fields(data) {
    let pos = 0;
    const read = () => {
        let n = 0;
        for (let shift = 0; shift < 35 && pos < data.length; shift += 7) {
            const b = data[pos++];
            n += (b & 127) * 2 ** shift;
            if (b < 128) return n;
        }
        throw Error('Unexpected speech graph varint');
    };
    while (pos < data.length) {
        const start = pos, tag = read();
        let value;
        switch (tag & 7) {
            case 0: value = read(); break;
            case 1: pos += 8; break;
            case 2: {
                const size = read();
                value = data.subarray(pos, pos + size);
                pos += size;
                break;
            }
            case 5: pos += 4; break;
            default: throw Error('Unexpected speech graph field');
        }
        if (pos > data.length) throw Error('Incomplete speech graph');
        yield { id: tag >>> 3, value, raw: data.subarray(start, pos) };
    }
}

function node(type, inputs, output, attribute, values) {
    const parts = inputs.map(input => bytes(1, input));
    parts.push(bytes(2, output), bytes(4, type));
    if (attribute) {
        const list = Array.isArray(values);
        // AttributeProto INT (field 3) or INTS (field 8).
        parts.push(bytes(5, join([bytes(1, attribute), [...varint(20 * 8), list ? 7 : 2],
            ...[].concat(values).map(v => [list ? 64 : 24, ...varint(v)])])));
    }
    return bytes(1, join(parts));
}

function rewriteGraph(graph, mode) {
    const parts = [], constants = new Map();
    let count = 0;
    let reuseCenter = mode === 'kokoro';
    function constant(...values) {
        const key = values.join(',');
        if (!constants.has(key)) {
            const id = 'ssn_const_' + constants.size;
            parts.push(node('Constant', [], id, 'value_ints', values));
            constants.set(key, id);
        }
        return constants.get(key);
    }
    for (const field of fields(graph)) {
        if (field.id !== 1) { parts.push(field.raw); continue; }
        const info = Array.from(fields(field.value));
        const type = decoder.decode(info.find(f => f.id === 4)?.value);
        // The pinned Kitten 0.8 graphs seed both noise operators by node
        // index. Only remove slices after the last one.
        if (type === 'RandomNormalLike') reuseCenter = true;
        if (type !== 'ConvInteger') {
            parts.push(field.raw);
            continue;
        }
        const attrs = {};
        for (const attr of info.filter(f => f.id === 5)) {
            const items = Array.from(fields(attr.value));
            attrs[decoder.decode(items.find(f => f.id === 1).value)] =
                items.filter(f => f.id === 8 || f.id === 3).map(f => f.value);
        }
        const width = attrs.kernel_shape[0], dilation = attrs.dilations[0], [left, right] = attrs.pads;
        if (attrs.group[0] !== 1 || attrs.strides[0] !== 1 || width === 1 ||
            left + right !== (width - 1) * dilation) {
            parts.push(field.raw);
            continue;
        }
        const [x, w, xZero, wZero] = info.filter(f => f.id === 1).map(f => f.value);
        const output = info.find(f => f.id === 2).value;
        const prefix = 'ssn_conv_' + count++ + '_';
        // Stack shifted [batch, channels, time] views along channels in
        // kernel-major order. Quantized silence is xZero, not integer zero.
        parts.push(node('Pad', [x, constant(0, 0, left, 0, 0, right), xZero], prefix + 'pad'));
        const windows = [];
        for (let i = 0; i < width; i++) {
            const start = i * dilation, end = start - left - right || 2147483647;
            // The unshifted window is exactly x.
            if (reuseCenter && start === left) {
                windows.push(x);
                continue;
            }
            const name = prefix + i;
            parts.push(node('Slice', [prefix + 'pad', constant(start), constant(end), constant(2)], name));
            windows.push(name);
        }
        parts.push(node('Concat', windows, prefix + 'x', 'axis', 1));
        // ORT constant-folds [out, channels, kernel] to [out, kernel*channels].
        parts.push(node('Transpose', [w], prefix + 'wt', 'perm', [0, 2, 1]));
        parts.push(node('Flatten', [prefix + 'wt'], prefix + 'w'));
        parts.push(node('MatMulInteger', [prefix + 'w', prefix + 'x', wZero, xZero], output));
    }
    if (!count) throw Error('No matching speech convolutions');
    return parts;
}

// Kitten 2 and Paradee each reuse six matrices across their encoder layers.
// ORT duplicates a DequantizeLinear with multiple consumers. A shape-only
// Flatten gives it one consumer, so the layers share the same float values.
function shareEncoderWeights(graph, mode, noise = null) {
    const paradee = mode === 'paradee';
    const weightName = paradee ? /^onnx::MatMul_(?:3674|3681|3682|3688|3689|3690)$/ :
        /^onnx::MatMul_(?:5680|5690|5691|5693|5694|5695|5357|5367|5368|5370|5371|5372)_dq$/;
    const decoderWeight = paradee ? /^head\.s[tb]\.(?:fwd|inv|w2)$/ : /^m\.decoder\.generator\.noise_/;
    const parts = [], deferred = [];
    const moves = noise ? 8 : 6;
    let shared = 0, foundNoise = false;
    for (const field of fields(graph)) {
        if (field.id !== 1) { parts.push(field.raw); continue; }
        const info = Array.from(fields(field.value));
        const type = decoder.decode(info.find(f => f.id === 4)?.value);
        if (type === 'DequantizeLinear' || (paradee && (type === 'Cast' || type === 'Unsqueeze'))) {
            const output = info.find(f => f.id === 2);
            const name = decoder.decode(output.value);
            if (type === 'DequantizeLinear' && weightName.test(name)) {
                const weight = 'ssn_weight_' + shared++;
                parts.push(bytes(1, join(info.map(f => f === output ? bytes(2, weight) : f.raw))));
                parts.push(node('Flatten', [weight], output.value));
                continue;
            }
            // ORT seeds RandomNormalLike by node index. Move one independent
            // decoder weight past it for each view we added, before its first use.
            if (!foundNoise && deferred.length < moves && decoderWeight.test(name)) {
                // Drop only optional node names so Mini's new nodes fit before
                // the weights in the original browser buffer.
                deferred.push(mode === 'kittenmini' ?
                    bytes(1, join(info.filter(f => f.id !== 3).map(f => f.raw))) : field.raw);
                continue;
            }
        }
        if (type === 'RandomNormalLike') {
            if (foundNoise || shared !== 6 || deferred.length !== moves) throw Error('Unexpected speech noise layout');
            if (noise) parts.push(...noise(info));
            else parts.push(field.raw);
            parts.push(...deferred);
            foundNoise = true;
        } else parts.push(field.raw);
    }
    if (!foundNoise || shared !== 6) throw Error('Unexpected encoder weight layout');
    return parts;
}

export function optimizeSpeechGraph(input, mode) {
    const parts = [];
    for (const field of fields(input)) {
        if (field.id !== 7) { parts.push(field.raw); continue; }
        const graph = mode === 'kitten2' || mode === 'paradee' ?
            shareEncoderWeights(field.value, mode) : rewriteGraph(field.value, mode);
        parts.push([58, ...varint(graph.reduce((n, b) => n + b.length, 0))], ...graph);
    }
    return join(parts);
}
