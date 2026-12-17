// Specialize only the pinned Supertonic 3 estimator for one unpadded sentence.
// Share the small ONNX protobuf reader with the CPU speech optimizations.
import { bytes, fields, join, varint } from './cpu-graph.js';

const decoder = new TextDecoder();
const attention = '/vector_estimator/vector_field/main_blocks.3/attn/';

export async function splitEstimator(buffer, precompute = false) {
    if (buffer.byteLength !== 256534781) return;
    const input = new Uint8Array(buffer);
    const model = Array.from(fields(input));
    const graph = model.find(f => f.id === 7);
    const parts = Array.from(fields(graph.value));

    // Pin the entire node list (including attributes and wiring) without
    // copying the 256 MB of weights into Web Crypto on every model load.
    const start = parts.find(f => f.id !== 1).raw.byteOffset;
    const hash = await crypto.subtle.digest('SHA-256', input.subarray(0, start));
    const hex = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    if (hex !== '6dbcd6548395f89fa643227f943ac0ec9adc4bf8a93339430e53f3b40ccb4893') return;

    const setup = { parts: [], inputs: new Set(), outputs: new Set() };
    const time = { parts: [], inputs: new Set(), outputs: new Set() };
    const step = { parts: [], inputs: new Set(), outputs: new Set(['noisy_latent']) };
    // The two-session form also supports older callers that supply the
    // counters and the final mask on every pass.
    (precompute ? time : step).outputs.add('current_step');
    const ones = new Set(['latent_mask', 'text_mask']);
    const zeros = new Set();
    let identities = 0;
    for (const field of parts) {
        if (field.id !== 1) break;
        const node = Array.from(fields(field.value));
        const names = id => node.filter(f => f.id === id).map(f => decoder.decode(f.value));
        const [op] = names(4), outputs = names(2);
        let inputs = names(1), raw = field.raw;

        // mask() is all ones at the actual sequence length. Tiling and
        // reshaping it preserve those ones, so equality to zero is false.
        if (ones.has(inputs[0])) {
            if (op === 'Tile' || op === 'Transpose' || op === 'Unsqueeze') ones.add(outputs[0]);
            if (op === 'Equal' && inputs[1] === attention + 'Constant_56_output_0') zeros.add(outputs[0]);
        }
        if ((op === 'Mul' && ones.has(inputs[1]) && (precompute || inputs[1] !== 'latent_mask')) ||
            (op === 'Where' && zeros.has(inputs[0]))) {
            inputs = [op === 'Mul' ? inputs[0] : inputs[2]];
            raw = bytes(1, join([bytes(1, inputs[0]), bytes(2, outputs[0]), bytes(4, 'Identity')]));
            identities++;
        }

        // Refinement changes the latent values but never their dimensions.
        const shape = op === 'Shape' && inputs[0] === 'noisy_latent';
        // The time embeddings depend only on the two step counters. Each
        // of the four additions joins one embedding to a changing latent.
        const target = !shape && inputs.some(x => step.outputs.has(x)) ? step :
            inputs.some(x => time.outputs.has(x)) ? time : setup;
        target.parts.push(raw);
        for (const x of inputs) target.inputs.add(x);
        for (const x of outputs) target.outputs.add(x);
    }
    if (setup.parts.length !== 221 || step.parts.length + time.parts.length !== 783) return;
    if (identities !== (precompute ? 127 : 126) || time.parts.length !== (precompute ? 29 : 0)) return;

    // Retain the original initializers, types and dynamic dimensions.
    // Intermediate values crossing the boundary become explicit I/O.
    const links = new Set([...setup.outputs].filter(x => step.inputs.has(x)));
    const timeLinks = new Set([...time.outputs].filter(x => step.inputs.has(x)));
    if (links.size !== 19 || timeLinks.size !== (precompute ? 4 : 0)) return;
    const metadata = new Map();
    let zero = false;
    for (const { id, raw, value } of parts) {
        if (id === 1) continue;
        if (id === 2) { setup.parts.push(raw); time.parts.push(raw); step.parts.push(raw); continue; }
        if (id === 12) { step.parts.push(raw); continue; }
        if (id !== 5 && id !== 11 && id !== 13) return;
        const info = Array.from(fields(value));
        const name = decoder.decode(info.find(f => f.id === (id === 5 ? 8 : 1)).value);
        if (id === 5 && name === attention + 'Constant_56_output_0') {
            const data = info.find(f => f.id === 9).value;
            zero = data.length === 4 && data.every(x => x === 0);
        }
        if (id === 13 && (links.has(name) || timeLinks.has(name))) {
            metadata.set(name, value);
        } else {
            const used = id === 13 ? 'outputs' : 'inputs';
            for (const target of [setup, time, step]) if (target[used].has(name)) target.parts.push(raw);
        }
    }
    if (!zero || metadata.size !== links.size + timeLinks.size) return;
    for (const [name, value] of metadata) {
        (timeLinks.has(name) ? time : setup).parts.push(bytes(12, value));
        step.parts.push(bytes(11, value));
    }

    function serialize(parts) {
        const size = parts.reduce((n, p) => n + p.length, 0);
        return model.flatMap(f => f === graph ? [[58, ...varint(size)], ...parts] : [f.raw]);
    }
    const once = join(serialize(setup.parts));
    const timing = precompute ? join(serialize(time.parts)) : null;
    // asset() supplies a fresh, private buffer. Compact the remaining model
    // forward in source order instead of allocating another 250 MB copy.
    const loop = serialize(step.parts);
    let length = 0;
    for (const part of loop) {
        if (part.buffer === input.buffer && length > part.byteOffset) return;
        length += part.length;
    }
    if (length > input.length) return;
    let offset = 0;
    for (const part of loop) {
        input.set(part, offset);
        offset += part.length;
    }
    return { once, time: timing, step: input.subarray(0, length) };
}
