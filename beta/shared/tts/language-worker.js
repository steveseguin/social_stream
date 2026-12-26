'use strict';

// Share the bundled fastText runtime, model and attribution with chat translation.
// This worker only returns a language code. No chat is sent to a translation service.
importScripts(new URL('../ai/english-translation-worker.js', self.ssnWorkerURL || self.location.href).href);

function classify(line) {
    const scores = classifier.predict(line, 2, 0);
    try {
        if (!scores.size()) return 'na';
        const [probability, label] = scores.get(0);
        const other = scores.size() > 1 ? scores.get(1)[0] : 0;
        if ((probability >= 0.7 && probability - other >= 0.25) ||
            (line.length >= 30 && probability >= 0.55 && probability - other >= 0.35)) return label.slice(9);
        return 'na';
    } finally { scores.delete(); }
}

async function detectLanguage(text) {
    const line = text.replace(/https?:\/\/\S+|www\.\S+|@[\p{L}\p{N}_]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000);
    const letters = line.match(/\p{L}/gu) || [];
    if (letters.length < 2) return 'na';
    const latin = letters.filter(c => /\p{Script=Latin}/u.test(c)).length;
    if (latin >= 8 && letters.length - latin >= 4) return 'na';
    // Distinctive scripts also work for short greetings. Avoid guessing from names or slang.
    for (const [lang, script] of [
        ['ja', /\p{Script=Hiragana}|\p{Script=Katakana}/u], ['ko', /\p{Script=Hangul}/u],
        ['el', /\p{Script=Greek}/u], ['bn', /\p{Script=Bengali}/u], ['gu', /\p{Script=Gujarati}/u],
        ['kn', /\p{Script=Kannada}/u], ['si', /\p{Script=Sinhala}/u], ['ta', /\p{Script=Tamil}/u],
        ['te', /\p{Script=Telugu}/u]
    ]) {
        if (letters.filter(c => script.test(c)).length >= Math.min(4, Math.ceil(letters.length / 2))) return lang;
    }
    // Long all-Han messages without kana are normally Mandarin. Short names and
    // kanji compounds need the classifier. Nepali and Hindi share Devanagari.
    if (letters.length >= 7 && letters.every(c => /\p{Script=Han}/u.test(c))) return 'zh';
    if (/(?:^|\s)(?:हामी|तपाईं|तिमी|हाम्रो|आफ्नो|गर्नु|हुन्छ|छन्|छौं|छैन)(?=$|[\s।,!?])/u.test(line)) return 'ne';
    if (letters.length < 8 && !/\p{Script=Han}/u.test(line)) return 'na';
    await loadLanguageClassifier();
    const code = classify(line);
    if (code !== 'na') return code;
    // Punctuation and capitalization can throw off the compressed language model.
    const words = line.toLowerCase().replace(/[^\p{L}\p{M} ]/gu, ' ');
    return words === line ? 'na' : classify(words);
}

self.onmessage = async function(event) {
    try { self.postMessage(await detectLanguage(event.data)); }
    catch (_) { loading = null; self.postMessage('na'); }
};
