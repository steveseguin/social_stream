(function () {
    'use strict';
    const get = id => document.getElementById(id);
    const language = get('language'), device = get('device'), phrase = get('phrase');
    const volume = get('volume'), status = get('status'), run = get('run'), stop = get('stop');
    const catalog = window.SSNCompactVoices;
    const languages = {
        na: ["Mixed languages", "Hello everyone! Bienvenue sur le stream. こんにちは。"],
        hr: ["Croatian", "Pozdrav svima. Hvala što gledate. Što igramo danas?"],
        lt: ["Lithuanian", "Sveiki visi. Ačiū, kad žiūrite. Ką šiandien žaisime?"],
        ar: ["Arabic", "مَرْحَبًا بِكُمْ فِي الْبَثِّ الْمُبَاشِرِ."],
        ca: ["Catalan", "Bon dia a tothom. Gràcies per participar. A què juguem avui?"],
        cs: ["Czech", "Ahoj všichni. Děkuji za sledování. Co si dnes zahrajeme?"],
        da: ["Danish", "Godmorgen alle sammen. Tak fordi du ser med."],
        de: ["German", "Hallo, vielen Dank fürs Zuschauen. Was spielen wir heute?"],
        el: ["Greek", "Καλημέρα σε όλους. Σας ευχαριστώ που βλέπετε. Τι θα παίξουμε σήμερα;"],
        en: ["English", "Hello everyone! Thanks for joining the stream."],
        es: ["Spanish", "Hola, gracias por participar. ¿Qué jugamos hoy?"],
        et: ["Estonian", "Tere! Aitäh, et liitusid vestlusega. Mida me täna mängime?"],
        fi: ["Finnish", "Hyvää huomenta kaikille. Kiitos kun tulit mukaan."],
        fr: ["French", "Bonjour tout le monde, comment allez-vous ?"],
        hi: ["Hindi", "नमस्ते दोस्तों, आज हम कौन सा खेल खेलेंगे?"],
        hu: ["Hungarian", "Sziasztok! Köszönöm, hogy itt vagytok. Mit játszunk ma?"],
        id: ["Indonesian", "Selamat pagi semua. Terima kasih sudah menonton. Hari ini kita main apa?"],
        is: ["Icelandic", "Góðan daginn. Takk fyrir að horfa á."],
        it: ["Italian", "Ciao, grazie per aver partecipato. A cosa giochiamo oggi?"],
        ja: ["Japanese", "こんにちは。今日は何をしますか。"],
        ko: ["Korean", "안녕하세요. 오늘은 무엇을 할까요?"],
        ne: ["Nepali", "नमस्ते, आज हामी के खेल्दैछौं?"],
        nl: ["Dutch", "Hallo allemaal, bedankt voor het kijken. Wat spelen we vandaag?"],
        no: ["Norwegian", "Hei alle sammen. Takk for at dere ser på."],
        pl: ["Polish", "Witam wszystkich. Dziękuję za oglądanie. W co dzisiaj gramy?"],
        pt: ["Portuguese", "Olá, obrigado por participar. O que vamos jogar hoje?"],
        ro: ["Romanian", "Bună ziua tuturor. Mulțumesc pentru participare. Ce jucăm astăzi?"],
        ru: ["Russian", "Привет, спасибо за участие. Во что играем сегодня?"],
        sv: ["Swedish", "Hej allihopa. Tack för att ni tittar."],
        sw: ["Swahili", "Habari, asante kwa kujiunga nasi."],
        tr: ["Turkish", "Herkese merhaba. Bugün ne oynuyoruz?"],
        vi: ["Vietnamese", "Xin chào, cảm ơn bạn đã tham gia."],
        zh: ["Mandarin Chinese", "大家好。今天我们玩什么游戏？"]
    };
    const classic = {
        espeak: [
            ["en", "English", "en"],
            ["es", "Spanish", "es"],
            ["et", "Estonian (Eesti)", "et"],
            ["ca", "Catalan", "ca"],
            ["cs", "Czech", "cs"],
            ["da", "Danish", "da"],
            ["nl", "Dutch", "nl"],
            ["fi", "Finnish", "fi"],
            ["fr-fr", "French", "fr"],
            ["de", "German", "de"],
            ["el", "Greek", "el"],
            ["hu", "Hungarian", "hu"],
            ["id", "Indonesian", "id"],
            ["it", "Italian", "it"],
            ["no", "Norwegian", "no"],
            ["pl", "Polish", "pl"],
            ["ro", "Romanian", "ro"],
            ["ru", "Russian", "ru"],
            ["sv", "Swedish", "sv"],
            ["tr", "Turkish", "tr"],
            ["pt-br", "Portuguese Brazil", "pt"],
            ["pt-pt", "Portuguese Portugal", "pt"]
        ],
        piper: [
            ["en_US-hfc_female-medium", "English US Female (HFC) - Medium", "en"],
            ["es_ES-davefx-medium", "Spanish Spain (DaveFX) - Medium", "es"],
            ["es_MX-ald-medium", "Spanish Mexico (Ald) - Medium", "es"],
            ["pt_BR-faber-medium", "Brazilian Portuguese (Faber) - Medium", "pt"],
            ["pt_BR-edresson-low", "Brazilian Portuguese (Edresson) - Low", "pt"],
            ["pt_PT-tugão-medium", "Portuguese Portugal (Tugao) - Medium", "pt"],
            ["ar_JO-clartts-medium", "Arabic (ClArTTS) - Medium", "ar"],
            ["da_DK-talesyntese-medium", "Danish (Talesyntese) - Medium", "da"],
            ["fi_FI-harri-medium", "Finnish (Harri) - Medium", "fi"],
            ["is_IS-bui-medium", "Icelandic (Bui) - Medium", "is"],
            ["no_NO-talesyntese-medium", "Norwegian (Talesyntese) - Medium", "no"],
            ["sv_SE-nst-medium", "Swedish (NST) - Medium", "sv"]
        ],
        kitten: [
            ["expr-voice-2-m", "Voice 2 (Male)", "en"],
            ["expr-voice-2-f", "Voice 2 (Female)", "en"],
            ["expr-voice-3-m", "Voice 3 (Male)", "en"],
            ["expr-voice-3-f", "Voice 3 (Female)", "en"],
            ["expr-voice-4-m", "Voice 4 (Male)", "en"],
            ["expr-voice-4-f", "Voice 4 (Female)", "en"],
            ["expr-voice-5-m", "Voice 5 (Male)", "en"],
            ["expr-voice-5-f", "Voice 5 (Female)", "en"]
        ],
        kokoro: [
            ["af_heart", "Heart (American Female)", "en"],
            ["af_alloy", "Alloy (American Female)", "en"],
            ["af_aoede", "Aoede (American Female)", "en"],
            ["af_bella", "Bella (American Female)", "en"],
            ["af_jessica", "Jessica (American Female)", "en"],
            ["af_kore", "Kore (American Female)", "en"],
            ["af_nicole", "Nicole (American Female)", "en"],
            ["af_nova", "Nova (American Female)", "en"],
            ["af_river", "River (American Female)", "en"],
            ["af_sarah", "Sarah (American Female)", "en"],
            ["af_sky", "Sky (American Female)", "en"],
            ["am_adam", "Adam (American Male)", "en"],
            ["am_echo", "Echo (American Male)", "en"],
            ["am_eric", "Eric (American Male)", "en"],
            ["am_fenrir", "Fenrir (American Male)", "en"],
            ["am_liam", "Liam (American Male)", "en"],
            ["am_michael", "Michael (American Male)", "en"],
            ["am_onyx", "Onyx (American Male)", "en"],
            ["am_puck", "Puck (American Male)", "en"],
            ["am_santa", "Santa (American Male)", "en"],
            ["bf_emma", "Emma (British Female)", "en"],
            ["bf_isabella", "Isabella (British Female)", "en"],
            ["bm_george", "George (British Male)", "en"],
            ["bm_lewis", "Lewis (British Male)", "en"],
            ["bf_alice", "Alice (British Female)", "en"],
            ["bf_lily", "Lily (British Female)", "en"],
            ["bm_daniel", "Daniel (British Male)", "en"],
            ["bm_fable", "Fable (British Male)", "en"],
            ["ff_siwis", "Siwis (French)", "fr"],
            ["hf_alpha", "Alpha (Hindi)", "hi"],
            ["hf_beta", "Beta (Hindi)", "hi"],
            ["hm_omega", "Omega (Hindi)", "hi"],
            ["hm_psi", "Psi (Hindi)", "hi"],
            ["if_sara", "Sara (Italian)", "it"],
            ["im_nicola", "Nicola (Italian)", "it"],
            ["ef_dora", "Dora (Spanish)", "es"],
            ["em_alex", "Alex (Spanish)", "es"],
            ["em_santa", "Santa (Spanish)", "es"],
            ["pf_dora", "Dora (Brazilian Portuguese)", "pt"],
            ["pm_alex", "Alex (Brazilian Portuguese)", "pt"],
            ["pm_santa", "Santa (Brazilian Portuguese)", "pt"]
        ]
    };
    const piperPacks = window.SSNPiperVoices || {};
    for (const [id, [name, sample]] of Object.entries(piperPacks)) {
        const lang = id.slice(0, 2);
        if (!languages[lang]) languages[lang] = [name, sample];
        classic.piper.push([id, name + ' - Medium', lang]);
    }
    const engines = [
        ['mesm', 'mesm-tts'], ['phonon', 'Phonon 31M'], ['nanoedge', 'Nano Edge'], ['kale', 'Kale Nano'],
        ['sano', 'sanoTTS'], ['paradee', 'Paradee'], ['kaletiny', 'Kale Tiny'], ['kittenmini', 'Kitten 2 Mini'],
        ['kittenpico', 'Kitten 2 Pico'], ['piper', 'Piper'], ['kokoro', 'Kokoro'],
        ['kitten', 'Kitten Nano', 'nano'], ['kitten', 'Kitten Micro', 'micro'], ['kitten', 'Kitten Mini', 'mini'],
        ['melo', 'MeloTTS'], ['espeak', 'eSpeak'], ['supertonic', 'Supertonic 3']
    ];
    let client, player, active, rows = [];
    const volumeValue = () => Number(volume.value) / 100;

    function voiceList(engine) {
        const lang = language.value;
        if (engine === 'supertonic') {
            return window.SSNSupertonicLanguages[lang] ?
                Object.entries(catalog[engine]).map(([id, [name]]) => [lang + '-' + id, name]) : [];
        }
        if (classic[engine]) return classic[engine].filter(item => item[2] === lang);
        return Object.keys(catalog[engine]).filter(key => {
            if (engine === 'melo') return lang === key;
            if (['sano', 'paradee', 'kittenmini', 'kittenpico'].includes(engine)) return lang === key.slice(0, 2);
            return lang === 'en';
        }).map(key => [key, catalog[engine][key][0]]);
    }

    function update() {
        const count = rows.filter(row => row.check.checked).length;
        run.disabled = !!active || !count;
        run.textContent = count ? 'Compare selected (' + count + ')' : 'Compare selected';
        stop.disabled = !active || active.stopped;
        for (const control of document.querySelectorAll('select, #phrase, #voices input, #voices button')) control.disabled = !!active;
    }

    // Hardware hints are a starting point. Prefer completed, comparable trials on this device.
    const threads = navigator.hardwareConcurrency || 0, memory = navigator.deviceMemory || 0;
    let gpuAvailable = false;
    // Ratings belong to a voice and language, never to the typed sample.
    const scores = new Map();
    function scoreFor(row, voice = row.select.value) {
        const key = ['ssn.tts.rating', language.value, row.engine, row.model, voice].join(':');
        if (!scores.has(key)) {
            let score;
            try { score = JSON.parse(localStorage.getItem(key)); } catch (_) {}
            scores.set(key, { key, pronunciation: 0, naturalness: 0, plays: 0, attempts: 0, ...score });
        }
        return scores.get(key);
    }
    function ratingControls(row, played) {
        const score = scoreFor(row);
        const rating = row.rating;
        const save = () => {
            const label = rating.querySelector('summary');
            label.textContent = 'Rate voice / ' + score.plays + ' of ' + score.attempts + ' played';
            try {
                const { pronunciation, naturalness, plays, attempts } = score;
                localStorage.setItem(score.key, JSON.stringify({ pronunciation, naturalness, plays, attempts }));
            } catch (_) {}
        };
        if (played !== undefined) {
            score.attempts++;
            if (played) score.plays++;
        }
        rating.hidden = !score.attempts;
        rating.replaceChildren();
        if (rating.hidden) return;
        rating.append(document.createElement('summary'));
        save();
        if (!score.plays) return;
        for (const name of ['Pronunciation', 'Naturalness']) {
            const field = name.toLowerCase();
            const label = document.createElement('label');
            label.textContent = name;
            const menu = document.createElement('select');
            menu.add(new Option('Unrated', '0'));
            for (let i = 1; i <= 5; i++) menu.add(new Option(i + ' / 5', i));
            menu.value = score[field];
            menu.onchange = () => { score[field] = Number(menu.value); save(); suggest(); };
            label.append(menu);
            rating.append(label);
        }
    }
    function suggest() {
        const rated = [];
        for (const row of rows) {
            for (const choice of row.select.options) {
                const score = scoreFor(row, choice.value);
                if (!score.pronunciation || !score.naturalness || !score.plays) continue;
                const quality = (score.pronunciation + score.naturalness) / 2;
                rated.push({ name: row.name + ' / ' + choice.text, quality, rank: quality * score.plays / score.attempts });
            }
        }
        const favorite = rated.sort((a, b) => b.rank - a.rank)[0];
        get('favorite').textContent = favorite ? 'Your pick for ' + languages[language.value][0] + ' is ' +
            favorite.name + ' (' + favorite.quality.toFixed(1) + '/5).' : '';
        const measured = rows.filter(row => row.ratio).sort((a, b) => b.ratio - a.ratio);
        const label = get('suggestion');
        if (measured.length) {
            const best = measured[0];
            const name = best.name + ' / ' + best.select.selectedOptions[0].text;
            label.textContent = (measured.length > 1 ? 'Fastest tested here is ' : 'Tested here with ') +
                name + ' (' + best.ratio.toFixed(2) + 'x). ' +
                (best.ratio < 1 ? 'Try a lighter voice or shorter messages.' : 'Fast enough for real-time playback on this sample.');
            return;
        }
        const gpu = gpuAvailable && ['auto', 'gpu'].includes(device.value);
        const small = (threads && threads <= 2) || (memory && memory <= 2);
        const preferred = small ? (language.value === 'en' ? ['sano', 'mesm'] : ['paradee', 'espeak', 'kittenpico', 'sano', 'piper']) :
            ['mesm', 'paradee', 'kittenpico', 'sano', 'piper', ...(gpu ? ['kokoro', 'kittenmini'] : []), 'espeak'];
        const first = preferred.map(engine => rows.find(row => row.engine === engine)).find(Boolean) || rows[0];
        const hardware = [threads && threads + ' CPU threads', gpu && 'WebGPU available'].filter(Boolean).join(', ');
        label.textContent = first ? (hardware ? hardware + '. ' : '') + 'Try ' + first.name +
            ' for ' + languages[language.value][0] + '. Compare voices to find the fastest here.' : '';
    }

    function render() {
        get('voices').textContent = '';
        phrase.value = languages[language.value][1];
        rows = [];
        for (const [engine, name, model] of engines) {
            const choices = voiceList(engine);
            if (!choices.length) continue;
            const element = document.createElement('section');
            element.className = 'voice';
            element.dataset.engine = engine;
            element.innerHTML = '<label><input type="checkbox"><span><b></b><small></small></span></label>' +
                '<select></select><output aria-label="Load"></output><output aria-label="First audio"></output>' +
                '<output aria-label="Speed"></output><button>Play</button><div class="failure" hidden></div>';
            const [load, first, speed] = element.querySelectorAll('output');
            const select = element.querySelector('select'), check = element.querySelector('input');
            const row = { engine, name, model, select, check, element, load, first, speed,
                info: element.querySelector('small'), failure: element.querySelector('.failure') };
            row.rating = document.createElement('details');
            row.rating.className = 'rating';
            element.append(row.rating);
            element.querySelector('b').textContent = name;
            select.setAttribute('aria-label', name + ' voice');
            choices.forEach(([id, label]) => select.add(new Option(label, id)));
            if (engine === 'kitten') select.value = 'expr-voice-4-f';
            check.checked = rows.length < 2 && (engine !== 'supertonic' || !rows.length);
            check.onchange = () => {
                update();
                if (engine === 'supertonic') {
                    if (check.checked) showTerms(row);
                    else row.terms?.remove();
                }
            };
            select.onchange = () => { reset(row); suggest(); };
            element.querySelector('button').onclick = () => compare([row]);
            rows.push(row);
            get('voices').appendChild(element);
            reset(row);
        }
        suggest();
        update();
    }

    function reset(row) {
        row.ratio = 0;
        ratingControls(row);
        row.load.textContent = row.first.textContent = row.speed.textContent = '-';
        row.speed.className = '';
        row.failure.hidden = true;
        row.info.textContent = row.engine === 'sano' ? (row.select.value === 'en-heartnano' ? '0.35 MB' : '3 to 9 MB') :
            row.engine === 'paradee' ? '8.5 MB' : row.engine === 'kaletiny' ? '88 MB' :
            row.engine === 'supertonic' ? '398 MB, GPU recommended' :
            row.engine === 'kittenmini' ? '84 to 90 MB, GPU recommended' : row.engine === 'melo' ? '171 MB' :
            row.engine === 'kokoro' ? '92 to 326 MB' : row.engine === 'piper' ?
            (piperPacks[row.select.value] ? piperPacks[row.select.value][2] + ' MB' : 'Per voice') :
            row.engine === 'espeak' ? 'Built in' : 'CPU';
    }

    async function useClassic(row, job) {
        if (!window.TTS) {
            await new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = './tts.js';
                script.onload = resolve;
                script.onerror = () => reject(new Error('Unable to load the speech engine.'));
                document.head.appendChild(script);
            });
        }
        const piper = row.engine === 'piper';
        const voice = row.select.value;
        if (!(await (piper ? TTS.initPiper(voice) : TTS.initEspeak()))) throw new Error('Unable to load this voice.');
        if (job.stopped) return;
        const start = performance.now();
        row.load.textContent = time(start - job.start);
        const blob = piper ? await TTS.piperInstance.synthesize(job.text, 1) :
            new Blob([await TTS.espeakInstance.speak(job.text, { voice, speed: 140, pitch: 50, amplitude: 100 })], { type: 'audio/wav' });
        if (job.stopped) return;
        const elapsed = performance.now() - start;
        const url = URL.createObjectURL(blob);
        try {
            player = new Audio(url);
            player.volume = volumeValue();
            await new Promise((resolve, reject) => {
                job.endAudio = resolve;
                player.onended = resolve;
                player.onerror = () => reject(new Error('This audio could not play.'));
                player.onplaying = () => {
                    row.first.textContent = time(elapsed);
                    measure(row, player.duration, elapsed);
                };
                player.play().catch(reject);
            });
        } catch (error) {
            // On iOS the first voice download can outlast the tap. Retry only
            // a refused start, using the output unlocked by that same tap.
            if (error.name !== 'NotAllowedError' || !output || output.state !== 'running') throw error;
            if (job.stopped) return;
            const buffer = await output.decodeAudioData(await blob.arrayBuffer());
            if (job.stopped) return;
            const source = output.createBufferSource();
            const gain = output.createGain();
            source.buffer = buffer;
            gain.gain.value = volumeValue();
            job.gain = gain;
            source.connect(gain);
            gain.connect(output.destination);
            try {
                await new Promise(resolve => {
                    job.endAudio = resolve;
                    source.onended = resolve;
                    source.start();
                    row.first.textContent = time(elapsed);
                    measure(row, buffer.duration, elapsed);
                });
            } finally {
                job.gain = null;
                if (job.stopped) source.stop();
                source.disconnect();
                gain.disconnect();
            }
        } finally {
            player.pause();
            player = null;
            job.endAudio = null;
            URL.revokeObjectURL(url);
        }
    }

    const time = ms => ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(2) + ' s';
    function measure(row, duration, elapsed) {
        const ratio = 1000 * duration / elapsed;
        if (!Number.isFinite(ratio) || ratio <= 0) return;
        row.ratio = ratio;
        row.speed.textContent = ratio.toFixed(2) + 'x';
        row.speed.className = ratio >= 1 ? 'fast' : 'slow';
    }

    function usesWorker(row) {
        return row.engine !== 'espeak' && (row.engine !== 'piper' || !!piperPacks[row.select.value]);
    }

    // Safari needs playback to start inside the tap, before imports and model
    // downloads. Keep one output for the entire comparison, including retries.
    let output, closeOutput;
    function unlockOutput() {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        clearTimeout(closeOutput);
        if (!output || output.state === 'closed') output = new Context();
        if (output.state !== 'running') output.resume().catch(() => {});
        const silence = output.createBufferSource();
        silence.buffer = output.createBuffer(1, 128, output.sampleRate);
        silence.connect(output.destination);
        silence.start();
    }

    async function useWorker(row, job) {
        if (!client) {
            await import('./neural-client.js');
            client = new window.SSNNeuralTTS.Client();
        }
        if (job.stopped) return;
        const gpu = ['kokoro', 'melo', 'kittenmini', 'supertonic'].includes(row.engine);
        const options = {
            engine: row.engine, voice: row.select.value, model: row.model || 'nano', text: job.text, speed: 1,
            device: !gpu || device.value === 'cpu' || device.value === 'single' ? 'wasm' : device.value === 'gpu' ? 'webgpu' : 'auto',
            forceWasm: device.value === 'single',
            mac: /Mac/i.test(navigator.platform || navigator.userAgent), dtype: 'auto',
            threads: device.value === 'single' ? 1 : 4, stream: true, playbackOnly: true, noCache: true
        };
        await client.preload(options);
        if (job.stopped) return;
        const start = performance.now();
        row.load.textContent = time(start - job.start);
        let duration = 0, elapsed;
        options.volume = volumeValue();
        const result = await client.speak(options, {
            audioContext: output,
            onStart(data) {
                if (!duration) row.first.textContent = time(performance.now() - start);
                duration += data.duration;
            },
            onGenerated() { elapsed = performance.now() - start; }
        });
        row.info.textContent = result.device === 'webgpu' ? 'GPU ' + result.dtype.toUpperCase() :
            (result.accelerator === 'native' ? 'Native CPU' : 'CPU') + (result.threads > 1 ? ' / ' + result.threads + ' threads' : '');
        measure(row, duration, elapsed);
    }

    async function showTerms(row, action) {
        try {
            if (!window.SSNNeuralTTS) await import('./neural-client.js');
            if (!row.element.isConnected || active || (!action && !row.check.checked)) return;
            row.terms?.remove();
            const client = window.SSNNeuralTTS;
            if (client.supertonicAccepted()) {
                if (action) compare(action === 'play' ? [row] : rows.filter(item => item.check.checked));
                return;
            }
            const label = !action ? 'Accept license' : action === 'play' ? 'Accept and play' : 'Accept and compare';
            row.terms = client.supertonicNotice(label, () => {
                if (action) compare(action === 'play' ? [row] : rows.filter(item => item.check.checked));
                else row.element.querySelector('button').focus();
            });
            row.terms.className = 'note';
            row.element.after(row.terms);
            if (action) row.terms.querySelector('button').focus();
        } catch (error) { status.textContent = error.message; }
    }

    async function compare(list) {
        if (active || !list.length) return;
        if (!phrase.value.trim()) { phrase.focus(); status.textContent = 'Enter a sample message.'; return; }
        const supertonic = list.find(row => row.engine === 'supertonic');
        if (supertonic && !window.SSNNeuralTTS?.supertonicAccepted()) return showTerms(supertonic, list.length > 1 ? 'compare' : 'play');
        const job = active = { text: phrase.value.trim(), stopped: false };
        update();
        let failed = 0;
        try {
            if (list.some(usesWorker) || /iPhone|iPad|iPod/.test(navigator.userAgent) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
                // If priming fails, the normal player can still try on demand.
                try { unlockOutput(); } catch (_) {}
            }
            for (const row of list) {
                if (job.stopped) break;
                reset(row);
                row.element.classList.add('active');
                job.start = performance.now();
                status.textContent = 'Testing ' + row.name + ' on this device...';
                try {
                    if (usesWorker(row)) await useWorker(row, job);
                    else await useClassic(row, job);
                } catch (error) {
                    if (!job.stopped) {
                        failed++;
                        row.failure.textContent = error.message || 'Unable to play this voice.';
                        row.failure.hidden = false;
                    }
                } finally {
                    if (job.stopped || !row.failure.hidden) row.ratio = 0;
                    if (!job.stopped) ratingControls(row, row.failure.hidden);
                    row.element.classList.remove('active');
                    suggest();
                }
            }
        } finally {
            if (output) {
                clearTimeout(closeOutput);
                closeOutput = setTimeout(() => {
                    if (output.state !== 'closed') output.close().catch(() => {});
                    output = null;
                }, 10000);
            }
            status.textContent = job.stopped ? 'Stopped.' : failed ? 'Some voices could not play. Check the results below.' :
                'Finished. Change the voice or message to try again.';
            active = null;
            update();
        }
    }
    stop.onclick = () => {
        if (!active) return;
        active.stopped = true;
        if (client) client.cancel('Stopped.');
        if (active.endAudio) active.endAudio();
        status.textContent = 'Stopping...';
        update();
    };
    run.onclick = () => compare(rows.filter(row => row.check.checked));
    volume.oninput = () => {
        if (active?.gain) active.gain.gain.value = volumeValue();
        else if (player) player.volume = volumeValue();
        if (client) client.setVolume(volumeValue());
    };
    if (window.crossOriginIsolated || typeof window.ninjafy?.ttsInference === 'function') {
        device.add(new Option('CPU / one thread', 'single'));
    }
    device.onchange = phrase.oninput = () => { rows.forEach(reset); suggest(); };
    Object.keys(languages).sort((a, b) => languages[a][0].localeCompare(languages[b][0])).forEach(id => {
        language.add(new Option(languages[id][0], id));
    });
    const start = new URLSearchParams(location.search).get('lang');
    language.value = Object.hasOwnProperty.call(languages, start) ? start : 'en';
    language.onchange = render;
    render();
    if (navigator.gpu?.requestAdapter) {
        navigator.gpu.requestAdapter().then(adapter => {
            gpuAvailable = !!adapter && !adapter.info?.isFallbackAdapter;
            suggest();
        }).catch(() => {});
    }
})();
