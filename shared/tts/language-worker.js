'use strict';

// Share the bundled fastText runtime, model and attribution with chat translation.
// This worker only returns a language code. No chat is sent to a translation service.
importScripts('../ai/english-translation-worker.js');

self.onmessage = async function(event) {
    let language = 'na';
    try {
        await loadLanguageClassifier();
        const scores = classifier.predict(event.data, 2, 0);
        try {
            const best = scores.size() && scores.get(0);
            const next = scores.size() > 1 ? scores.get(1)[0] : 0;
            if (best && best[0] >= 0.7 && best[0] - next >= 0.25) language = best[1].replace(/^__label__/, '');
        } finally { scores.delete(); }
    } catch (_) { loading = null; }
    self.postMessage(language);
};
