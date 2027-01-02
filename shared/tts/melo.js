// MeloTTS ONNX exports use their own token IDs, language-specific tone
// offsets and a blank between each phone. Only data is downloaded.
const digits = { ja: 'ゼロ 一 二 三 四 五 六 七 八 九', ko: '영 일 이 삼 사 오 육 칠 팔 구', zh: '零 一 二 三 四 五 六 七 八 九' };
const letters = {
    ja: 'エー ビー シー ディー イー エフ ジー エイチ アイ ジェー ケー エル エム エヌ オー ピー キュー アール エス ティー ユー ブイ ダブリュー エックス ワイ ゼット',
    ko: '에이 비 씨 디 이 에프 지 에이치 아이 제이 케이 엘 엠 엔 오 피 큐 알 에스 티 유 브이 더블유 엑스 와이 제트'
};
const kana = { 'ん': 'N', 'っ': 'q', 'じ': 'j i', 'ぢ': 'j i', 'づ': 'z u', 'し': 'sh i',
    'ち': 'ch i', 'つ': 'ts u', 'ふ': 'f u', 'や': 'y a', 'ゆ': 'y u', 'よ': 'y o',
    'わ': 'w a', 'を': 'o', 'ゔ': 'v u' };
for (const [row, consonant] of Object.entries({
    'あいうえお': '', 'ぁぃぅぇぉ': '', 'かきくけこ': 'k', 'がぎぐげご': 'g',
    'さしすせそ': 's', 'ざじずぜぞ': 'z', 'たちつてと': 't', 'だぢづでど': 'd',
    'なにぬねの': 'n', 'はひふへほ': 'h', 'ばびぶべぼ': 'b', 'ぱぴぷぺぽ': 'p',
    'まみむめも': 'm', 'らりるれろ': 'r'
})) {
    Array.from(row).forEach((letter, index) => {
        if (!kana[letter]) kana[letter] = (consonant + ' ' + 'aiueo'[index]).trim();
    });
}

function readLexicon(buffer) {
    // Keep one string per entry. Split just the requested readings on demand.
    const dictionary = new Map();
    const data = new TextDecoder().decode(buffer);
    let pos = 0;
    while (pos < data.length) {
        let end = data.indexOf('\n', pos);
        if (end < 0) end = data.length;
        const space = data.indexOf(' ', pos);
        if (space > pos && space < end) dictionary.set(data.slice(pos, space), data.slice(space + 1, end).trim());
        pos = end + 1;
    }
    return dictionary;
}

function encode(text, language, dictionary, tokens, offset) {
    const phones = [0, 0, 0], tones = [0, offset, 0];
    function add(phone, tone = 0) {
        if (!tokens.has(phone)) throw new Error('This pronunciation is unavailable. Try another spelling.');
        phones.push(tokens.get(phone), 0);
        tones.push(offset + tone, 0);
    }
    // Korean has 27 final consonant spellings but the model uses seven
    // sounds in that position. Move a consonant before a following vowel.
    let initial = '';
    const finals = ' ᆨᆨᆨᆫᆫᆫᆮᆯᆨᆷᆯᆯᆯᆸᆯᆷᆸᆸᆮᆮᆼᆮᆮᆨᆮᆸᆮ';
    const liaison = ' ᄀᄁ ᄂ  ᄃᄅ       ᄆᄇ ᄉᄊ ᄌᄎᄏᄐᄑ ';
    const normalized = text.normalize('NFKC').toLowerCase()
        .replace(/[0-9]/g, d => digits[language].split(' ')[Number(d)])
        .replace(/[a-z]/g, c => letters[language] ? letters[language].split(' ')[c.charCodeAt(0) - 97] : c)
        .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
        .replace(/こんにちは/g, 'こんにちわ').replace(/こんばんは/g, 'こんばんわ')
        .replace(/[。．]/g, '.').replace(/[、，:;・]/g, ',');
    for (let i = 0; i < normalized.length;) {
        const c = normalized[i];
        if (/[.,!?]/.test(c)) { add(c); i++; continue; }
        if (language === 'ja' && kana[c]) {
            const syllable = kana[c].split(' ');
            const small = 'ゃゅょ'.indexOf(normalized[i + 1]);
            if (small >= 0 && syllable[1] === 'i') {
                const glide = syllable[0] + 'y';
                add(tokens.has(glide) ? glide : syllable[0]);
                add('auo'[small]);
                i++;
            } else if (c === 'は' && i && /[一-龯れ]/.test(normalized[i - 1]) && !kana[normalized[i + 1]]) {
                add('w'); add('a');
            } else syllable.forEach(sound => add(sound));
            i++;
            continue;
        }
        if (language === 'ja' && c === 'ー') {
            const last = phones[phones.length - 2];
            for (const vowel of 'aiueo') if (tokens.get(vowel) === last) add(vowel);
            i++;
            continue;
        }
        if (!/[\p{L}\p{N}]/u.test(c)) { i++; continue; }
        if (language === 'ko' && /[가-힣]/.test(c)) {
            const sounds = c.normalize('NFD');
            const next = (normalized[i + 1] || '').normalize('NFD')[0];
            add(initial || sounds[0]);
            add(sounds[1]);
            initial = '';
            if (sounds.length === 3) {
                const index = c.charCodeAt(0) - 0xac00;
                const moved = liaison[index % 28];
                if (next === 'ᄋ' && moved && moved !== ' ') initial = moved;
                else {
                    let sound = finals[index % 28];
                    if (next === 'ᄂ' || next === 'ᄆ') sound = { 'ᆨ': 'ᆼ', 'ᆮ': 'ᆫ', 'ᆸ': 'ᆷ' }[sound] || sound;
                    add(sound);
                }
            }
            i++;
            continue;
        }
        let end = Math.min(i + (/[a-z]/.test(c) ? 36 : 10), normalized.length);
        while (end > i && !dictionary.has(normalized.slice(i, end))) end--;
        if (end > i) {
            const entry = dictionary.get(normalized.slice(i, end)).split(' ');
            const n = entry.length / 2;
            for (let j = 0; j < n; j++) add(entry[j], Number(entry[n + j]));
            i = end;
        } else {
            throw new Error(language === 'ja' ? 'Unknown Japanese reading. Try writing the text in kana.' :
                'Unknown pronunciation. Try the selected language or a different voice.');
        }
    }
    if (phones.length <= 3) throw new Error('Enter a word in the selected language.');
    add('_');
    return { phones, tones };
}

export async function loadMelo(ort, language, device, download, createGraph, createLocal) {
    const base = 'https://huggingface.co/MiaoMint/MeloTTS-ONNX/resolve/7a50512ba14a067701943e18b6636a6a18e7c69a/';
    // Probe the desktop's verified session before reading a second 170 MB
    // copy. Keep these digests paired with the pinned model revision above.
    const digest = {
        ja: 'ec2ace54bb2343ea78a4db94f5dab01a8ad1c110b696ed8cdb50a41f67e7d657',
        ko: '137350733443bd77e05934c043c2753856dbb0c9649f1a6681f91a225e8d849b',
        zh: '13a8a5a771fd58e5de0fa1e04295937664a1a4d2ef9456035cbb3c97b17070d6'
    }[language];
    const load = file => download(base + 'onnx_exports/' + language + '/' + file);
    const weights = () => load('model.onnx');
    const [source, vocabulary, lexicon, meta] = await Promise.all([
        createGraph ? { digest, load: weights } : weights(),
        load('tokens.txt'), language === 'ko' ? null : load('lexicon.txt'), load('metadata.json')
    ]);
    const config = JSON.parse(new TextDecoder().decode(meta));
    const tokens = new Map(new TextDecoder().decode(vocabulary).trim().split(/\r?\n/).map(line => {
        const i = line.lastIndexOf(' ');
        return [line.slice(0, i), Number(line.slice(i + 1))];
    }));
    const dictionary = lexicon ? readLexicon(lexicon) : new Map();
    const settings = { executionProviders: [device], graphOptimizationLevel: 'all' };
    const graph = createGraph ? await createGraph(source) :
        createLocal ? await createLocal(source, settings) : await ort.InferenceSession.create(source, settings);
    const integer = (values, dims) => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), dims);
    const scalar = value => new ort.Tensor('float32', [value], [1]);
    return {
        sampleRate: config.sample_rate,
        release: () => graph.release(),
        async speak(text, emit) {
            const { phones, tones } = encode(text, language, dictionary, tokens, config.tone_start);
            if (phones.length > 320) return false;
            const dims = [1, phones.length];
            const feeds = {
                x: integer(phones, dims), x_lengths: integer([phones.length], [1]), tones: integer(tones, dims),
                sid: integer([config.speaker_id], [1]), noise_scale: scalar(0.6), length_scale: scalar(1), noise_scale_w: scalar(0.8)
            };
            let output;
            try {
                try { output = await graph.run(feeds); }
                catch (error) { error.neuralInferenceFailure = true; throw error; }
                emit(output.y.data.slice());
            } finally {
                Object.values(feeds).forEach(t => t.dispose());
                if (output) output.y.dispose();
            }
        }
    };
}
