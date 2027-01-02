// tts.js - Text-to-Speech functions (Non-Module Version)
// This file is designed to be included with a regular script tag

// Create global TTS namespace
window.TTS = {};
TTS.scriptUrl = document.currentScript && document.currentScript.src;
TTS.edgeClientBaseUrl = TTS.scriptUrl;
TTS.edgeSettings = { voice: 'en-US-EmmaMultilingualNeural', rate: 1, pitch: 0 };
TTS.edgeClientPromise = null;

// Initialize variables
TTS.speechLang = "en-US";
TTS.speech = false;
TTS.English = true;
TTS.voice = false;
TTS.voices = null;
TTS.kokoroDevice = null;
TTS.kokoroDtype = null;
TTS.currentObjectUrl = null;

// eSpeak TTS variables
TTS.espeakLoaded = false;
TTS.espeakInstance = null;
TTS.espeakSettings = {
    voice: 'en',
    speed: 175,
    pitch: 50,
    variant: 0
};

// Initialize audio context
TTS.audioContext = null;
try {
    TTS.audioContext = new (window.AudioContext || window.webkitAudioContext)();
} catch(e) {
    console.error("Web Audio API not supported", e);
}

TTS.initAudioContext = function() {
    try {
        if (!TTS.audioContext) {
            TTS.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            //console.log("New AudioContext created:", TTS.audioContext.state);
        }
        
        // Resume context if suspended
        if (TTS.audioContext.state === 'suspended') {
            //console.log("Attempting to resume suspended AudioContext");
            TTS.audioContext.resume().then(() => {
                //console.log("AudioContext resumed successfully");
            }).catch(err => {
                console.warn("Could not resume audio context:", err);
            });
        } else {
            //console.log("AudioContext state:", TTS.audioContext.state);
        }
        
        return TTS.audioContext;
    } catch(e) {
        console.error("Web Audio API not supported", e);
        return null;
    }
};

TTS.unlockAudioContext = function() {
    var ctx = TTS.initAudioContext();
    if (!ctx) {
        return;
    }
    var prime = function() {
        try {
            var audioBuffer = ctx.createBuffer(1, 8, 44100);
            var source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            source.start(0);
        } catch (e) {
            console.warn("Failed to prime audio:", e);
        }
    };
    if (ctx.state === "suspended") {
        ctx.resume().then(prime).catch(function(err) {
            console.warn("Could not resume audio context:", err);
        });
    } else {
        prime();
    }
};

["pointerdown", "mousedown", "touchstart", "keydown", "click"].forEach(function(eventName) {
    document.addEventListener(eventName, TTS.unlockAudioContext, { once: true });
});


TTS.isSafari = function() {
	const userAgent = navigator.userAgent;
	const isChrome = userAgent.indexOf("Chrome") > -1;
	const isSafari = userAgent.indexOf("Safari") > -1;
	const vendor = navigator.vendor;

	return isSafari && !isChrome && vendor.indexOf("Apple") > -1;
}

// Check for available voices
try {
    TTS.voices = window.speechSynthesis.getVoices();
    if (!TTS.voices.length) {
        if (TTS.isSafari()) {
            console.warn("Safari doesn't really support automatic TTS");
        }
		if (window.speechSynthesis.onvoiceschanged !== undefined) {
            window.speechSynthesis.onvoiceschanged = function() {
                TTS.voices = window.speechSynthesis.getVoices();
                TTS.voice = false;
                //console.log("Voices loaded:", TTS.voices.length);
            };
        }
    }
} catch (e) {
    // Handle lack of TTS support
	console.warn(e);
    if (document.getElementById("tts") && e.name !== "InvalidStateError") {
        document.getElementById("tts").style.display = "none";
    }
}

TTS.voiceGender = false;
TTS.audio = false;
TTS.premiumQueueTTS = [];
TTS.premiumQueueActive = false;
TTS.premiumSerial = 0;
TTS.browserKokoroStreamActive = false;
TTS.browserKokoroStreamSerial = 0;
TTS.browserKokoroSkipRequested = false;
TTS.resolveCurrentAudioPlayback = null;
TTS.volume = 1;
TTS.pitch = 1;
TTS.rate = 1;
TTS.voiceLatency = 4;

TTS.normalizeVolume = function(value) {
    var parsed = parseFloat(value);
    if (isNaN(parsed)) {
        return 1;
    }
    return Math.max(0, Math.min(1, parsed));
};

// Keep the Dock's temporary reduction separate from the user's volume and speech queue.
TTS.playbackVolume = function() {
    const volume = TTS.normalizeVolume(TTS.volume);
    return TTS.duckGain === undefined ? volume : volume * TTS.duckGain;
};

TTS.applyVolume = function(audio) {
    const volume = TTS.playbackVolume();
    if (TTS.neuralClient) TTS.neuralClient.setVolume(volume);
    if (audio) audio.volume = volume;
};

TTS.normalizeSpeakOptions = function(options) {
    if (!options || typeof options !== "object" || Array.isArray(options)) {
        return {};
    }

    var normalized = {};
    if (typeof options.onPlaybackStart === "function") normalized.onPlaybackStart = options.onPlaybackStart;
    if (options.chatLine === true) normalized.chatLine = true;
    if (options.automaticFlow === true) normalized.automaticFlow = true;
    if (options.pronounced === true) normalized.pronounced = true;
    if (typeof options.voice === "string" && options.voice.trim()) {
        normalized.voice = options.voice.trim();
    }
    if (typeof options.speechIntro === "string" && options.speechIntro.trim()) {
        normalized.speechIntro = options.speechIntro.trim();
    }
    return normalized;
};

TTS.getVoiceOverride = function(options) {
    return TTS.normalizeSpeakOptions(options).voice || "";
};

TTS.getDesktopSystemTtsBridge = function() {
    var bridge = window.ninjafy || window.electronApi;
    try {
        bridge = bridge || window.parent?.ninjafy || window.parent?.electronApi;
    } catch (e) {}
    return bridge && typeof bridge.systemTts === "function" ? bridge : null;
};

TTS.normalizeSystemVoiceIdentifier = function(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .split("")
        .filter(function(character) {
            // Only ASCII separators and punctuation get dropped. Stripping every
            // non-ASCII character collapsed CJK voice names down to a bare "google".
            return /[a-z0-9]/.test(character) || character.charCodeAt(0) > 127;
        })
        .join("");
};

TTS.foldSystemVoiceIdentifierToAscii = function(value) {
    // Older popup builds baked accent-stripped identifiers ("Amlie", "Googlefranais")
    // into saved settings and shared overlay links, so those still have to resolve.
    // See getLegacyPopupSystemVoiceIdentifiers in popup.js.
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
};

TTS.systemVoiceLanguageRank = function(voice, language) {
    var requestedLanguage = String(language || "").toLowerCase();
    if (!requestedLanguage) return 2;
    var voiceLanguage = String(voice && voice.lang || "").toLowerCase();
    if (voiceLanguage === requestedLanguage) return 0;
    var requestedLanguageBase = requestedLanguage.split("-")[0];
    if (requestedLanguageBase && voiceLanguage.split("-")[0] === requestedLanguageBase) return 1;
    return 2;
};

TTS.pickBestSystemVoice = function(voices, language) {
    if (!voices || !voices.length) return null;
    return voices.slice().sort(function(a, b) {
        var aRank = TTS.systemVoiceLanguageRank(a, language);
        var bRank = TTS.systemVoiceLanguageRank(b, language);
        if (aRank !== bRank) return aRank - bRank;
        if (!!a.default !== !!b.default) return a.default ? -1 : 1;
        if (a.name.length !== b.name.length) return a.name.length - b.name.length;
        return 0;
    })[0];
};

TTS.findSystemVoice = function(voiceName, language) {
    if (!voiceName || !window.speechSynthesis) return null;
    if (!TTS.voices || !TTS.voices.length) {
        TTS.voices = window.speechSynthesis.getVoices();
    }

    var requestedName = String(voiceName).trim();
    var requestedLower = requestedName.toLowerCase();
    var requestedNormalized = TTS.normalizeSystemVoiceIdentifier(requestedName);
    var voices = (TTS.voices || []).filter(function(voice) {
        return voice && voice.name;
    });

    var matches = voices.filter(function(voice) {
        return voice.name.toLowerCase() === requestedLower || String(voice.voiceURI || "").toLowerCase() === requestedLower;
    });
    if (matches.length) return TTS.pickBestSystemVoice(matches, language);

    var normalizedMatches = requestedNormalized ? voices.filter(function(voice) {
        return TTS.normalizeSystemVoiceIdentifier(voice.name) === requestedNormalized ||
            TTS.normalizeSystemVoiceIdentifier(voice.voiceURI) === requestedNormalized;
    }) : [];

    var partialMatches = voices.filter(function(voice) {
        return voice.name.toLowerCase().includes(requestedLower);
    });

    var requestedAscii = TTS.foldSystemVoiceIdentifierToAscii(requestedName);
    var asciiMatches = requestedAscii ? voices.filter(function(voice) {
        return TTS.foldSystemVoiceIdentifierToAscii(voice.name) === requestedAscii ||
            TTS.foldSystemVoiceIdentifierToAscii(voice.voiceURI) === requestedAscii;
    }) : [];

    // These are all fuzzy name matches, so none of them should win by ignoring the
    // requested language. A weaker match in the right language beats a stronger one
    // in the wrong language. The accent-folded tier is last because it is the most
    // collision-prone: it flattens every non-Latin name down to its Latin prefix.
    var normalizedBest = TTS.pickBestSystemVoice(normalizedMatches, language);
    if (normalizedBest && TTS.systemVoiceLanguageRank(normalizedBest, language) < 2) return normalizedBest;

    var partialBest = TTS.pickBestSystemVoice(partialMatches, language);
    if (partialBest && TTS.systemVoiceLanguageRank(partialBest, language) < 2) return partialBest;

    var asciiBest = TTS.pickBestSystemVoice(asciiMatches, language);
    if (asciiBest && TTS.systemVoiceLanguageRank(asciiBest, language) < 2) return asciiBest;

    return normalizedBest || partialBest || asciiBest;
};

TTS.findFallbackSystemVoice = function(language) {
    if (!window.speechSynthesis) return null;
    if (!TTS.voices || !TTS.voices.length) {
        TTS.voices = window.speechSynthesis.getVoices();
    }

    var voices = (TTS.voices || []).filter(function(voice) {
        return voice && voice.name && !voice.name.includes("Siri");
    });
    var requestedLanguage = String(language || "").toLowerCase();
    var exactLanguageVoice = voices.find(function(voice) {
        return String(voice.lang || "").toLowerCase() === requestedLanguage;
    });
    if (exactLanguageVoice) return exactLanguageVoice;

    var requestedLanguageBase = requestedLanguage.split("-")[0];
    var baseLanguageVoice = voices.find(function(voice) {
        return requestedLanguageBase && String(voice.lang || "").toLowerCase().split("-")[0] === requestedLanguageBase;
    });
    if (baseLanguageVoice) return baseLanguageVoice;

    return voices.find(function(voice) { return voice.default; }) || voices[0] || null;
};

// Provider settings
TTS.googleSettings = {
    rate: 1,
    pitch: 0,
    audioProfile: false,
    voiceName: false
};

TTS.elevenLabsSettings = {
    latency: 4,
    stability: 0.5,
    similarity: 0.75,
    style: 0.5,
    speakerBoost: false,
    voiceName: false,
    speakingRate: 1.0,
    model: "eleven_flash_v2_5" // Default to fastest model for streaming
};

TTS.fishSettings = { model: "s2.1-pro-free", voice: "", speed: 1.0, endpoint: "" };

TTS.speechifySettings = {
    speed: 1.0,
    model: 'simba-3.0',
    voiceName: false
};

TTS.openAISettings = {
    apiKey: false,
    endpoint: "https://api.openai.com/v1/audio/speech",
    model: "",
    voice: "alloy",
    responseFormat: "mp3",
    speed: 1.0
};

TTS.customEndpointProviderAliases = {
    "custom": true,
    "customtts": true,
    "local": true,
    "localtts": true,
    "node": true,
    "nodejs": true,
    "connector": true
};

TTS.isCustomEndpointProvider = function(provider) {
    return !!TTS.customEndpointProviderAliases[(provider || "").toString().trim().toLowerCase()];
};

TTS.isOfficialOpenAIEndpoint = function(endpoint) {
    return !endpoint || /(^|\.)api\.openai\.com$/i.test((function() {
        try {
            return new URL(endpoint).hostname;
        } catch (e) {
            return endpoint || "";
        }
    })());
};

TTS.geminiSettings = {
    model: "gemini-2.5-flash-preview-tts",
    voice: "Kore",
    style: false,
    sampleRate: 24000
};

TTS.kokoroDownloadInProgress = null;
TTS.kokoroTtsInstance = null;
TTS.kokoroSettings = {
    rate: false,
    voiceName: false,
    model: "kokoro-82M-v1.0",
    device: "auto",
    dtype: "auto"
};

TTS.getKokoroAssets = function() {
    if (window.SSNKokoroAssets) {
        return window.SSNKokoroAssets;
    }

    return {
        modelId: "onnx-community/Kokoro-82M-v1.0-ONNX",
        getRemoteHost: function(value) {
            var host = value || window.SSN_KOKORO_REMOTE_HOST || "https://largefiles.socialstream.ninja/";
            return /\/$/.test(host) ? host : host + "/";
        },
        getPreferredDtype: function(device) {
            return device === "webgpu" ? "fp16" : "q8";
        }
    };
};

TTS.logKokoroProgress = function(progress) {
    if (!progress || typeof progress !== "object") {
        return;
    }

    if (progress.status === "progress" && progress.progress !== undefined) {
        var percent = Number(progress.progress);
        if (!Number.isFinite(percent)) return;
        if (percent <= 1) {
            percent *= 100;
        }
        console.log("Kokoro download:", percent.toFixed(1) + "%");
    }
};

TTS.normalizeKokoroDevice = function(value) {
    var normalized = (value || "auto").toString().trim().toLowerCase();
    if (["auto", "webgpu", "wasm"].indexOf(normalized) !== -1) {
        return normalized;
    }
    console.warn("[TTS Kokoro] Ignoring unsupported device:", value);
    return "auto";
};

TTS.normalizeKokoroDtype = function(value) {
    var normalized = (value || "auto").toString().trim().toLowerCase();
    if (["auto", "fp16", "fp32", "q8"].indexOf(normalized) !== -1) {
        return normalized;
    }
    console.warn("[TTS Kokoro] Ignoring unsupported dtype:", value);
    return "auto";
};

TTS.isMacBrowserKokoro = function() {
    if (window.ninjafy || window.electronApi) {
        return false;
    }
    var nav = typeof navigator !== "undefined" ? navigator : {};
    var platform = "";
    try {
        platform = (nav.userAgentData && nav.userAgentData.platform) || nav.platform || "";
    } catch (_) {
        platform = nav.platform || "";
    }
    var userAgent = nav.userAgent || "";
    return /mac/i.test(platform) || /Macintosh|Mac OS X/i.test(userAgent);
};

TTS.getKokoroDefaultDevice = function(webgpuAvailable) {
    var requestedDevice = TTS.normalizeKokoroDevice(TTS.kokoroSettings.device);
    if (requestedDevice !== "auto") {
        return requestedDevice;
    }
    if (TTS.isMacBrowserKokoro()) {
        return "wasm";
    }
    return webgpuAvailable ? "webgpu" : "wasm";
};

TTS.getKokoroDtype = function(device, kokoroAssets) {
    var requestedDtype = TTS.normalizeKokoroDtype(TTS.kokoroSettings.dtype);
    if (requestedDtype !== "auto") {
        return requestedDtype;
    }
    return kokoroAssets.getPreferredDtype(device);
};

TTS.getKokoroDeviceAttempts = function(preferredDevice, webgpuAvailable) {
    var requestedDevice = TTS.normalizeKokoroDevice(TTS.kokoroSettings.device);
    if (requestedDevice !== "auto") {
        return [requestedDevice];
    }
    if (preferredDevice === "wasm" && TTS.isMacBrowserKokoro()) {
        return ["wasm"];
    }

    var attempts = [];
    var addAttempt = function(device) {
        if (attempts.indexOf(device) === -1) {
            attempts.push(device);
        }
    };

    addAttempt(preferredDevice);
    if (preferredDevice === "webgpu") {
        addAttempt("wasm");
    } else if (webgpuAvailable && !TTS.isMacBrowserKokoro()) {
        addAttempt("webgpu");
    }
    addAttempt("auto");
    return attempts;
};

TTS.piperLoaded = false;
TTS.piperInstance = null;
TTS.piperActiveVoice = null;
TTS.piperLoads = new Map();
TTS.piperSettings = {
    voice: 'en_US-hfc_female-medium',
    speed: 1.0
};

TTS.kittenLoaded = false;
TTS.kittenInstance = null;
TTS.kittenSettings = {
    voice: 'af_aoede',
    speed: 1.0,
    sampleRate: 24000
};

// TTS providers
TTS.GoogleAPIKey = false;
TTS.ElevenLabsKey = false;
TTS.FishAPIKey = false;
TTS.SpeechifyAPIKey = false;
TTS.OpenAIAPIKey = false;
TTS.GeminiAPIKey = false;
TTS.useKokoroTTS = false;
TTS.usePiper = false;
TTS.useEspeak = false;
TTS.useKitten = false;
TTS.KokoroTTS = false;
TTS.PiperModule = null;
TTS.TextSplitterStream = null;
TTS.TTSProvider = "system";

// Configuration flags
TTS.ttsSpeakChatname = true;
TTS.replaceURLInLink = true;
TTS.ttscommand = false;
TTS.ttscommandmembersonly = false;
TTS.paused = false;
TTS.pauseSerial = 0;
TTS.doNotReadEvents = true;
TTS.neuroSyncEnabled = false;
TTS.bottts = false;
TTS.modtts = false;
TTS.hosttts = false;
TTS.admintts = false;
TTS.viptts = false;
TTS.membertts = false;
TTS.followertts = false;
TTS.anyroletts = false;
TTS.allowbottts = false;
TTS.norelfectionstts = false;
TTS.allowhosttts = false;
TTS.allowmodtts = false;
TTS.allowadmintts = false;
TTS.allowviptts = false;
TTS.allowmembertts = false;
TTS.voiceName = false;
TTS.skipTTSMessages = false;
TTS.beepwords = false;
TTS.readDonos = false;
TTS.disableTTS = false;
TTS.ttsSources = false;
TTS.ttsQuick = false;
TTS.newmembertts = false;
TTS.ttsclicked = false;
TTS.tiktokFollowerTTS = false;
TTS.tiktokMemberLevelTTS = false;
TTS.pendingTikTokGiftSpeech = new Map();

/**
 * Check if the browser is Safari
 * @returns {boolean}
 */
TTS.isSafari = function() {
    return /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
};

/**
 * Check Kokoro TTS acceleration status
 * @returns {string} - Status message about Kokoro acceleration
 */
TTS.checkKokoroAcceleration = function() {
    if (!TTS.useKokoroTTS) {
        return "Kokoro TTS is not enabled";
    }
    if (!TTS.kokoroTtsInstance) {
        return "Kokoro TTS is not initialized yet";
    }
    if (TTS.kokoroDevice === "webgpu") {
        return "Kokoro TTS is using WebGPU acceleration (" + (TTS.kokoroDtype || "unknown") + " precision)";
    } else if (TTS.kokoroDevice === "wasm") {
        return "Kokoro TTS is using WebAssembly (WASM) fallback (" + (TTS.kokoroDtype || "q8") + ")";
    } else {
        return "Kokoro TTS device type unknown";
    }
};

/**
 * Handle the end of audio playback
 */
TTS.finishedAudio = function(e) {
    TTS.localPlaybackSerial = null;
    TTS.playingDesktopKokoro = null;
    TTS.revokeCurrentObjectUrl(e);
    TTS.premiumQueueActive = false;
    if (TTS.premiumQueueTTS.length) {
        TTS.speakQueuedPremiumTTS(); // play next
    }
};

TTS.queuePremiumTTS = function(text, allow, options) {
    // A length limit or a pronunciation can leave only punctuation. Such a
    // line would be rejected on dequeue, with no end event for the next line.
    if ((TTS.ttsQuick || TTS.pronunciations) &&
        (TTS.edgeRequest || TTS.neuralActive || ["system", "piper", "espeak", "kokoro"].includes(TTS.TTSProvider))) {
        const queuedText = TTS.cleanPunctuation(text);
        if (!queuedText || queuedText.startsWith("!")) return;
    }
    // Only automatic chat can be displaced. Explicit reads, commands, tips
    // and alerts keep their original positions relative to the remaining chat.
    if (TTS.chatLimit && !allow && options && options.chatLine) {
        let waiting = 0;
        for (let i = TTS.premiumQueueTTS.length - 1; i >= 0; i--) {
            const item = TTS.premiumQueueTTS[i];
            if (item && !item.allow && item.options && item.options.chatLine && ++waiting >= TTS.chatLimit) {
                TTS.premiumQueueTTS.splice(i, 1);
            }
        }
    }
    TTS.premiumQueueTTS.push({
        text: text,
        allow: !!allow,
        options: TTS.normalizeSpeakOptions(options)
    });
    if (TTS.speechStats) TTS.updateSpeechStats();
    if (TTS.neuralActive && TTS.premiumQueueTTS.length === 1) TTS.prepareQueuedSpeech();
    if (TTS.playingDesktopKokoro && TTS.premiumQueueTTS.length === 1) TTS.prepareDesktopKokoro();
};

TTS.speakQueuedPremiumTTS = function() {
    const next = TTS.premiumQueueTTS.shift();
    if (TTS.speechStats) TTS.updateSpeechStats();
    if (next && typeof next === "object" && Object.prototype.hasOwnProperty.call(next, "text")) {
        TTS.speak(next.text, !!next.allow, next.options, next.preparedKokoro);
    } else {
        TTS.speak(next);
    }
};

TTS.revokeCurrentObjectUrl = function(event) {
    if (TTS.currentObjectUrl) {
        if (TTS.desktopKokoroUrl === TTS.currentObjectUrl) {
            TTS.desktopKokoroUrl = null;
            // audio.ended can be true before Chromium dispatches the ended event.
            // On cancellation, discard that pending event before it can skip the next line.
            const completed = event?.type === "ended" && event.target === TTS.audio;
            if (TTS.audio && !completed && TTS.audio.getAttribute("src") === TTS.currentObjectUrl) {
                TTS.audio.removeAttribute("src");
                TTS.audio.load();
            }
        }
        try {
            URL.revokeObjectURL(TTS.currentObjectUrl);
        } catch (e) {}
        TTS.currentObjectUrl = null;
    }
};

TTS.setAudioSource = function(src, isObjectUrl) {
    TTS.revokeCurrentObjectUrl();
    TTS.audio.src = src;
    if (TTS.catchUp && TTS.chatRate > 1) {
        TTS.audio.preservesPitch = true;
        TTS.audio.playbackRate = TTS.chatRate;
    }
    TTS.currentObjectUrl = isObjectUrl ? src : null;
};

// Only an operator Dock can request a gesture. Never put controls on a viewer overlay.
TTS.dockAudioButton = function() {
    const button = document.getElementById("ttsUnlock");
    if (!button || window.obsstudio) return null;
    const menu = document.getElementById("menu");
    // The scroll-lock-only dock still has a layout box but no operator controls.
    if (TTS.canPrepareKokoro && TTS.TTSProvider === "kokoro" && TTS.localPlaybackSerial === TTS.premiumSerial &&
        menu?.classList.contains("hideMenuKeepScrollLock")) return null;
    return menu && menu.getClientRects().length ? button : null;
};

TTS.reportSpeechError = function(error, fallback) {
    const message = String(error && error.message || error || "");
    let status = fallback || "Speech generation failed. Try a different voice.";
    if (/unknown voice|invalid voice|choose a valid .*voice|voice (?:"[^"]*" )?(?:not found|unavailable)|not included/i.test(message)) {
        status = "Voice unavailable. Choose another voice in TTS settings.";
    } else if (/download|failed to fetch|networkerror|failed to load|could not load|invalid kokoro voice data/i.test(message)) {
        status = "Speech download failed. Check your connection and try again.";
    } else if (/playback|could not play|decode audio/i.test(message)) {
        status = "Audio playback failed. Check the player's audio output.";
    }
    TTS.neuralStatus = status;
    const control = document.getElementById("tts");
    if (control) {
        control.title = status;
        control.setAttribute("aria-label", status);
    }
    if (TTS.dockAudioButton() && typeof showDockActionNotice === "function") showDockActionNotice(status);
    return status;
};

// Keep the current item at the head of the queue while audio is blocked.
// A regular click elsewhere can also resume the context through unlockAudioContext.
TTS.waitForGesture = function(button, start) {
    return new Promise(function(resolve) {
        function finish(ok) {
            if (TTS.cancelAudioWait !== cancel) return;
            TTS.cancelAudioWait = null;
            button.hidden = true;
            button.onclick = null;
            resolve(ok);
        }
        function cancel() { finish(false); }
        function attempt() {
            try {
                Promise.resolve(start()).then(function() { finish(true); }, function(error) {
                    if (error.name !== "NotAllowedError") finish(false);
                });
            } catch (error) { finish(false); }
        }
        TTS.cancelAudioWait = cancel;
        button.hidden = false;
        button.onclick = attempt;
        if (!start) {
            start = function() { return TTS.audioContext.resume(); };
            attempt();
        }
    });
};

TTS.shiftLocalAudio = async function(blob) {
    try {
        if (!window.SSNNeuralTTS) await import('./shared/tts/neural-client.js');
        return await window.SSNNeuralTTS.shiftBlob(blob, TTS.pitchShift);
    } catch (error) {
        console.warn("Could not shift speech pitch. Playing the original voice.", error);
        return blob;
    }
};

TTS.playAudioBlobAndWait = async function(audioBlob, localVoice) {
    if (localVoice && TTS.pitchShift) {
        const serial = TTS.premiumSerial;
        audioBlob = await TTS.shiftLocalAudio(audioBlob);
        if (serial !== TTS.premiumSerial) return false;
    }
    if (!TTS.audio) {
        TTS.audio = document.createElement("audio");
        TTS.audio.onended = TTS.finishedAudio;
    }

    const previousOnEnded = TTS.audio.onended;
    TTS.audio.onended = null;
    const audioUrl = URL.createObjectURL(audioBlob);
    TTS.setAudioSource(audioUrl, true);
    TTS.applyVolume(TTS.audio);

    return await new Promise(async function(resolve) {
        let settled = false;
        let timeoutId = null;
        const audio = TTS.audio;
        const unlock = localVoice && TTS.dockAudioButton();
        let waiting = false;

        function cleanup(success) {
            if (settled) return;
            settled = true;
            if (TTS.resolveCurrentAudioPlayback === cleanup) {
                TTS.resolveCurrentAudioPlayback = null;
                if (waiting && TTS.cancelAudioWait) TTS.cancelAudioWait();
            }
            if (timeoutId) {
                clearTimeout(timeoutId);
            }
            try {
                audio.removeEventListener("ended", onEnded);
                audio.removeEventListener("error", onError);
                audio.removeEventListener("pause", onPause);
                audio.removeEventListener("loadedmetadata", onLoadedMetadata);
                // Restore the previous completion handler. This element is reused across providers, and the
                // onended-driven ones (google/gemini/openai/speechify/kitten/espeak) only set onended when
                // first creating it -- so without this, switching providers after ElevenLabs (e.g. in
                // cohost.html) would leave onended null and stall the premium queue.
                audio.onended = previousOnEnded || TTS.finishedAudio;
            } catch (e) {}
            resolve(!!success);
        }

        TTS.resolveCurrentAudioPlayback = cleanup;

        function armTimeout(timeoutMs) {
            if (timeoutId) {
                clearTimeout(timeoutId);
            }
            timeoutId = setTimeout(function() {
                console.warn("TTS audio playback timed out.");
                onError();
            }, timeoutMs);
        }

        function onLoadedMetadata() {
            if (waiting || settled) return;
            const durationMs = Number.isFinite(audio.duration) && audio.duration > 0
                ? Math.ceil(audio.duration * 1000) + 10000
                : 120000;
            armTimeout(Math.min(180000, Math.max(15000, durationMs)));
        }

        function onEnded() {
            cleanup(true);
        }

        function onError() {
            if (localVoice) TTS.reportSpeechError("Audio playback failed");
            cleanup(false);
        }

        function onPause() {
            // Chromium fires "pause" immediately before "ended" when playback reaches the end.
            // Let the ended handler settle natural completion so finishedAudio() only runs once.
            if (audio.ended || (
                Number.isFinite(audio.duration) &&
                audio.duration > 0 &&
                audio.currentTime >= audio.duration
            )) {
                return;
            }
            cleanup(false);
        }

        audio.addEventListener("ended", onEnded);
        audio.addEventListener("error", onError);
        audio.addEventListener("pause", onPause);
        audio.addEventListener("loadedmetadata", onLoadedMetadata);
        armTimeout(120000);

        async function waitForAudio(start) {
            waiting = true;
            clearTimeout(timeoutId);
            const ready = await TTS.waitForGesture(unlock, start);
            waiting = false;
            if (settled) return false;
            if (!ready) {
                onError();
                return false;
            }
            onLoadedMetadata();
            return true;
        }
        try {
            if (TTS.audioContext && TTS.audioContext.state === 'suspended') {
                if (unlock) {
                    if (!await waitForAudio()) return;
                } else await TTS.audioContext.resume();
            }
            if (settled) return;
            await audio.play();
        } catch (e) {
            if (settled) return;
            if (unlock && e.name === "NotAllowedError") {
                await waitForAudio(function() { return audio.play(); });
                return;
            }
            console.error("Audio playback failed:", e);
            onError();
        }
    });
};

TTS.parseFloatParam = function(urlParams, name, fallback) {
    if (!urlParams.has(name)) {
        return fallback;
    }
    var parsed = parseFloat(urlParams.get(name));
    return isNaN(parsed) ? fallback : parsed;
};

TTS.parseMinFloatParam = function(urlParams, name, fallback, min) {
    if (!urlParams.has(name)) {
        return fallback;
    }
    var parsed = parseFloat(urlParams.get(name));
    return isNaN(parsed) || parsed < min ? fallback : parsed;
};

TTS.parseIntParam = function(urlParams, name, fallback) {
    if (!urlParams.has(name)) {
        return fallback;
    }
    var parsed = parseInt(urlParams.get(name), 10);
    return isNaN(parsed) ? fallback : parsed;
};

/**
 * Send audio to NeuroSync for processing
 * @param {*} input - Audio data (Blob, ArrayBuffer, HTMLAudioElement, URL string)
 * @param {Object} options - Configuration options
 * @returns {Promise<Object>} - Processed data from NeuroSync
 */
TTS.sendToNeuroSync = async function(input, options = {}) {
  // Default options
  const apiUrl = options.apiUrl || 'http://127.0.0.1:5000/audio_to_blendshapes';
  const targetSampleRate = options.targetSampleRate || 88200;
  const onProgress = options.onProgress || (() => {});
  const isKokoroAudio = options.isKokoroAudio || false;
  const pitchShift = TTS.pitchShift;
  
  try {
    // Step 1: Get audio data as ArrayBuffer
    let audioData;
    
    // Special handling for Kokoro TTS audio
    if (isKokoroAudio && input) {
      // Direct handling for Kokoro TTS audio blob
      // This could be from const audioBlob = audio.toBlob() or new Blob([wavBuffer], { type: 'audio/wav' })
      if (input instanceof Blob) {
        audioData = await getArrayBufferFromBlob(input);
      } else if (input.toBlob && typeof input.toBlob === 'function') {
        // For Kokoro audio objects with toBlob method
        const audioBlob = input.toBlob();
        audioData = await getArrayBufferFromBlob(audioBlob);
      } else if (input instanceof ArrayBuffer || input instanceof Uint8Array) {
        // For wavBuffer from electron or raw audio data
        audioData = input instanceof ArrayBuffer ? input : input.buffer;
      } else {
        throw new Error('Unsupported Kokoro audio format');
      }
    }
    else if (input instanceof HTMLAudioElement) {
      // Handle audio element
      const audioSrc = input.src || input.currentSrc;
      if (!audioSrc) throw new Error('Audio element has no source');
      
      const response = await fetch(audioSrc);
      const blob = await response.blob();
      audioData = await getArrayBufferFromBlob(blob);
    } 
    else if (typeof input === 'string') {
      // Handle URL string
      const response = await fetch(input);
      const blob = await response.blob();
      audioData = await getArrayBufferFromBlob(blob);
    }
    else if (input instanceof Blob || input instanceof File) {
      // Handle Blob or File
      audioData = await getArrayBufferFromBlob(input);
    }
    else if (input instanceof ArrayBuffer) {
      // Already an ArrayBuffer
      audioData = input;
    }
    else {
      throw new Error('Unsupported input type');
    }
    
    onProgress(0.5); // 50% - got the data, now process and send
    
    // Step 2: Process the audio data
    const processedData = await processAudioData(audioData, targetSampleRate);
    
    onProgress(0.7); // 70% - processed, now sending
    
    // Step 3: Send to API
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream'
      },
      body: processedData
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${response.statusText}`);
    }
    
    onProgress(1.0); // 100% - done
    
    return await response.json();
  } catch (error) {
    console.error('NeuroSync error:', error);
    throw error;
  }
  
  // Helper: Get ArrayBuffer from Blob
  async function getArrayBufferFromBlob(blob) {
    // For audio files, we need to decode them properly
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsArrayBuffer(blob);
    });
  }
  
  // Helper: Process audio data for the API
  async function processAudioData(arrayBuffer, targetSampleRate) {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    try {
      // Decode the audio
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      // NeuroSync bypasses the local player. Shift once, before converting to the API rate.
      let rawData = audioBuffer.getChannelData(0);
      if (pitchShift) {
        try {
          if (!window.SSNNeuralTTS) await import('./shared/tts/neural-client.js');
          rawData = window.SSNNeuralTTS.shiftPitch(rawData, audioBuffer.sampleRate, pitchShift);
        } catch (error) {
          console.warn("Could not shift NeuroSync pitch. Using the original voice.", error);
        }
      }
      
      // Resample if needed
      const resampledData = 
        audioBuffer.sampleRate !== targetSampleRate 
          ? resampleAudio(rawData, audioBuffer.sampleRate, targetSampleRate)
          : rawData;
      
      // Convert to 16-bit PCM (the format the API expects)
      const pcmData = floatTo16BitPCM(resampledData);
      
      return pcmData.buffer;
    } finally {
      // Close the audio context when done
      if (audioContext.state !== 'closed') {
        await audioContext.close();
      }
    }
  }
  
  // Helper: Resample audio
  function resampleAudio(audioData, originalSampleRate, targetSampleRate) {
    if (originalSampleRate === targetSampleRate) {
      return audioData;
    }
    
    const ratio = targetSampleRate / originalSampleRate;
    const newLength = Math.round(audioData.length * ratio);
    const result = new Float32Array(newLength);
    
    // Linear interpolation resampling
    for (let i = 0; i < newLength; i++) {
      const position = i / ratio;
      const lowerIndex = Math.floor(position);
      const upperIndex = Math.min(lowerIndex + 1, audioData.length - 1);
      const alpha = position - lowerIndex;
      
      result[i] = audioData[lowerIndex] * (1 - alpha) + audioData[upperIndex] * alpha;
    }
    
    return result;
  }
  
  // Helper: Convert Float32Array to Int16Array
  function floatTo16BitPCM(floatData) {
    const pcmData = new Int16Array(floatData.length);
    
    for (let i = 0; i < floatData.length; i++) {
      const s = Math.max(-1, Math.min(1, floatData[i]));
      pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    
    return pcmData;
  }
};

// Initialize TTS with URL parameters on script load
document.addEventListener('DOMContentLoaded', function() {
    TTS.configure(new URLSearchParams(window.location.search));
	
	const volumeSlider = document.getElementById('volumeSlider');
	if (volumeSlider) {
		volumeSlider.value = TTS.volume * 100;
		
		// Add event listener to update TTS.volume when slider changes
		volumeSlider.addEventListener('input', function() {
			TTS.volume = this.value / 100;
			
			// Also update any current audio element
			TTS.applyVolume(TTS.audio);
		});
	}
	
	const ttsButton = document.getElementById('tts');
    if (ttsButton) {
        ttsButton.addEventListener('click', function() {
            TTS.toggle();
        });
    }
    var pauseButton = document.getElementById('tts_pause');
    if (pauseButton && TTS.ttscommand) {
        pauseButton.classList.remove('hidden');
        pauseButton.addEventListener('click', TTS.togglePause);
    }
});

// One pass over literal words or phrases. Only @ rules replace a whole sender name.
TTS.parsePronunciations = function(value) {
    if (!value) return null;
    const names = new Map(), words = new Map();
    for (const item of value.slice(0, 800).split('|')) {
        const split = item.indexOf('=');
        if (split < 1) continue;
        const from = item.slice(0, split).trim().toLowerCase();
        const to = item.slice(split + 1).trim();
        if (!from || !to || to.length > 80) continue;
        if (from.startsWith('@')) names.set(from.slice(1).trim(), to);
        else words.set(from, to);
    }
    const keys = Array.from(words.keys()).sort((a, b) => b.length - a.length);
    const literal = keys.map(key => key.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('|');
    const boundary = '[\\p{L}\\p{M}\\p{N}_]';
    const pattern = literal && new RegExp('(^|[^\\p{L}\\p{M}\\p{N}_])(' + literal + ')(?!' + boundary + ')', 'giu');
    return { names, words, pattern };
};

TTS.pronounce = function(text) {
    const rules = TTS.pronunciations;
    if (!rules || !rules.pattern) return text;
    let extra = 0;
    return text.replace(rules.pattern, (full, before, word) => {
        const spoken = rules.words.get(word.toLowerCase());
        if (!spoken || extra + spoken.length - word.length > 800) return full;
        extra += spoken.length - word.length;
        return before + spoken;
    });
};

/**
 * Configure the TTS system based on URL parameters
 * @param {URLSearchParams} urlParams - URL parameters
 */
TTS.configure = function(urlParams) {
    // Voice gender
	
	if (urlParams.has("notts")) {
        TTS.disableTTS = true;
    }
	
    if (urlParams.has("gender")) {
        TTS.voiceGender = urlParams.get("gender") || "MALE";
    }
	
    // Volume
    if (urlParams.has("volume")) {
        TTS.volume = TTS.normalizeVolume(TTS.parseFloatParam(urlParams, "volume", 1));
        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) volumeSlider.value = TTS.volume * 100;
    }

    TTS.pitch = TTS.parseFloatParam(urlParams, "pitch", 1);

    // Rate
    if (urlParams.has("rate")) {
        TTS.rate = TTS.parseMinFloatParam(urlParams, "rate", 1, 0.01);
    }

    // Voice latency
    if (urlParams.has("latency")) {
        TTS.voiceLatency = TTS.parseIntParam(urlParams, "latency", 0);
    }
	
	if (urlParams.get("ttssources")) {
		TTS.ttsSources = urlParams.get("ttssources").toLowerCase().split(",").map(element => element.trim());
	}
	
	if (urlParams.has("ttsquick")) {
		TTS.ttsQuick = TTS.parseIntParam(urlParams, "ttsquick", 80);
	}
	
	
	if (urlParams.has("ttsdonos")) {
        TTS.readDonos  = urlParams.get("ttsdonos").trim() || "en-US";;
    }
	
	if (urlParams.has("ttsnewmembers")) {
		TTS.newmembertts = urlParams.get("ttsnewmembers") || "en-US";
	}
	
	if (urlParams.has("ttsclicked")) {
		TTS.ttsclicked = urlParams.get("ttsclicked") || "en-US";
	}

	if (urlParams.has("tiktokfollowertts")) {
		TTS.tiktokFollowerTTS = true;
	}

	if (urlParams.has("tiktokmemberleveltts")) {
		TTS.tiktokMemberLevelTTS = TTS.parseIntParam(urlParams, "tiktokmemberleveltts", 1);
	}
	
    // API Keys
    TTS.GoogleAPIKey = urlParams.get("ttskey") || urlParams.get("googlettskey") || false;
    TTS.ElevenLabsKey = urlParams.get("elevenlabskey") || false;
    TTS.FishAPIKey = (urlParams.get("fishkey") || "").trim() || false;
    TTS.fishSettings.endpoint = (urlParams.get("fishendpoint") || "").trim();
    TTS.SpeechifyAPIKey = urlParams.get("speechifykey") || false;
    TTS.OpenAIAPIKey = urlParams.get("openaikey") || urlParams.get("customttskey") || urlParams.get("localttskey") || false;
    TTS.GeminiAPIKey = urlParams.get("geminikey") || urlParams.get("geminiapikey") || urlParams.get("geminiApiKey") || false;
    TTS.useKokoroTTS = urlParams.has("kokorotts") || urlParams.has("kokoro") || false;
    TTS.usePiper = urlParams.has("piper") || urlParams.has("pipertts") || false;
    TTS.useEspeak = urlParams.has("espeak") || urlParams.has("espeaktts") || false;
    TTS.useKitten = urlParams.has("kitten") || urlParams.has("kittentts") || false;

    var configuredOpenAIEndpoint = urlParams.get("openaiendpoint") || urlParams.get("customttsendpoint") || urlParams.get("localttsendpoint") || "https://api.openai.com/v1/audio/speech";

    // Provider selection
    TTS.TTSProvider = (urlParams.get("ttsprovider") || "system").toString().trim().toLowerCase();
    if (TTS.isCustomEndpointProvider(TTS.TTSProvider)) {
        TTS.TTSProvider = "openai";
    }

    TTS.configurationWarning = "";

    // Validate provider selection
    if (TTS.TTSProvider !== "system") {
        if (TTS.TTSProvider === "kokoro") {
            TTS.useKokoroTTS = true;
        } else if (TTS.TTSProvider === "piper") {
            TTS.usePiper = true;
        } else if (TTS.TTSProvider === "espeak") {
            TTS.useEspeak = true;
        } else if (TTS.TTSProvider === "kitten") {
            TTS.useKitten = true;
        } else if (TTS.TTSProvider === "elevenlabs" && !TTS.ElevenLabsKey) {
            TTS.configurationWarning = "ElevenLabs API key missing. Using System TTS instead; check playback in OBS separately.";
            console.warn(TTS.configurationWarning);
            TTS.TTSProvider = "system";
        } else if (TTS.TTSProvider === "google" && !TTS.GoogleAPIKey) {
            TTS.configurationWarning = "Google Cloud API key missing. Using System TTS instead; check playback in OBS separately.";
            console.warn(TTS.configurationWarning);
            TTS.TTSProvider = "system";
        } else if (TTS.TTSProvider === "gemini" && !TTS.GeminiAPIKey) {
            TTS.configurationWarning = "Gemini API key missing. Using System TTS instead; check playback in OBS separately.";
            console.warn(TTS.configurationWarning);
            TTS.TTSProvider = "system";
        } else if (TTS.TTSProvider === "fish" && !TTS.FishAPIKey && !TTS.fishSettings.endpoint) {
            TTS.configurationWarning = "Fish Audio API key missing. Using System TTS instead; check playback in OBS separately.";
            console.warn(TTS.configurationWarning);
            TTS.TTSProvider = "system";
        } else if (TTS.TTSProvider === "speechify" && !TTS.SpeechifyAPIKey) {
            TTS.configurationWarning = "Speechify API key missing. Using System TTS instead; check playback in OBS separately.";
            console.warn(TTS.configurationWarning);
            TTS.TTSProvider = "system";
        } else if (TTS.TTSProvider === "openai" && !TTS.OpenAIAPIKey && TTS.isOfficialOpenAIEndpoint(configuredOpenAIEndpoint)) {
            TTS.configurationWarning = "OpenAI API key missing. Using System TTS instead; check playback in OBS separately.";
            console.warn(TTS.configurationWarning);
            TTS.TTSProvider = "system";
        }
    } else {
        // Backwards compatibility
        if (TTS.useEspeak) {
            TTS.TTSProvider = "espeak";
        } else if (TTS.useKitten) {
            TTS.TTSProvider = "kitten";
        } else if (TTS.usePiper) {
            TTS.TTSProvider = "piper";
        } else if (TTS.useKokoroTTS) {
            TTS.TTSProvider = "kokoro";
        } else if (TTS.GeminiAPIKey) {
            TTS.TTSProvider = "gemini";
        } else if (TTS.GoogleAPIKey) {
            TTS.TTSProvider = "google";
        } else if (TTS.ElevenLabsKey) {
            TTS.TTSProvider = "elevenlabs";
        } else if (TTS.SpeechifyAPIKey) {
            TTS.TTSProvider = "speechify";
        } else if (TTS.OpenAIAPIKey) {
            TTS.TTSProvider = "openai";
        }
    }

    const audioButton = document.getElementById("ttsUnlock");
    if (audioButton) {
        const uiLanguage = (urlParams.get("ln") || navigator.language || "en").toLowerCase().split("-")[0];
        audioButton.textContent = uiLanguage === "es" ? "Activar audio" : uiLanguage === "pt" ? "Ativar áudio" : "Click to enable audio";
    }
    TTS.supertonicLanguage = urlParams.get('supertoniclang') || 'na';
    TTS.supertonicDevice = TTS.normalizeKokoroDevice(urlParams.get('supertonicdevice'));
    TTS.compactVoices = {};
    ['phonon', 'nanoedge', 'kale', 'mesm', 'sano', 'paradee', 'kittenmini', 'kaletiny', 'kittenpico', 'melo', 'supertonic'].forEach(function(provider) {
        TTS.compactVoices[provider] = urlParams.get(provider + 'voice') || '';
    });
    if (window.location.protocol === "moz-extension:" && (["kokoro", "kitten", "piper"].includes(TTS.TTSProvider) ||
            Object.prototype.hasOwnProperty.call(TTS.compactVoices, TTS.TTSProvider))) {
        TTS.configurationWarning = "This voice engine is not included in the Firefox extension. Using System TTS; select eSpeak or a TTS service for another voice.";
        console.warn(TTS.configurationWarning);
        TTS.TTSProvider = "system";
        TTS.useKokoroTTS = TTS.useKitten = TTS.usePiper = TTS.useEspeak = false;
    }

    // Create audio element for non-system TTS providers
    if (TTS.TTSProvider !== "system") {
        TTS.audio = document.createElement("audio");
        TTS.audio.onended = TTS.finishedAudio;
    }

    // Edge Natural settings only affect the explicitly selected Edge provider.
    TTS.edgeSettings.voice = urlParams.get('voiceedge') || 'en-US-EmmaMultilingualNeural';
    TTS.edgeSettings.rate = urlParams.has('edgerate') ? Number(urlParams.get('edgerate')) : 1;
    TTS.edgeSettings.pitch = urlParams.has('edgepitch') ? Number(urlParams.get('edgepitch')) : 0;
    // Kokoro settings
    TTS.kokoroSettings.speed = urlParams.has("kokorospeed")
        ? TTS.parseMinFloatParam(urlParams, "kokorospeed", 1.0, 0.1)
        : (urlParams.has("korospeed") ? TTS.parseMinFloatParam(urlParams, "korospeed", 1.0, 0.1) : TTS.rate);
    TTS.kokoroSettings.voiceName = urlParams.get("voicekokoro") || "af_aoede";
    TTS.kokoroSettings.device = TTS.normalizeKokoroDevice(urlParams.get("kokorodevice") || urlParams.get("kokorobackend"));
    TTS.kokoroSettings.dtype = TTS.normalizeKokoroDtype(urlParams.get("kokorodtype") || urlParams.get("kokoroprecision"));
    TTS.kokoroSettings.background = urlParams.get("kokororuntime") === "worker";
    TTS.kokoroSettings.stream = urlParams.get("kokoroplayback") === "stream";
    TTS.kittenSettings.model = ["nano", "micro", "mini"].indexOf(urlParams.get("kittenmodel")) !== -1 ? urlParams.get("kittenmodel") : "legacy";
    TTS.kittenSettings.stream = urlParams.get("kittenplayback") === "stream";
    if (urlParams.has("kokorowasm")) {
        TTS.kokoroSettings.device = "wasm";
        TTS.kokoroSettings.dtype = "q8";
    } else if (urlParams.has("kokorowebgpu")) {
        TTS.kokoroSettings.device = "webgpu";
    }

    // Piper TTS settings
    TTS.piperSettings.speed = TTS.parseMinFloatParam(urlParams, "piperspeed", 1.0, 0.1);
    TTS.piperSettings.voice = urlParams.get("pipervoice") || "en_US-hfc_female-medium";
    
    // Available Piper voices for reference:
    // en_US-hfc_female-medium (default female voice)
    // en_US-amy-medium (alternative female voice)
    // en_US-danny-low (male voice, lower quality)
    // en_US-ryan-high (male voice, high quality)
    // en_GB-alan-low (British male)
    // en_GB-alba-medium (British female)

    // eSpeak TTS settings
    TTS.espeakSettings.voice = urlParams.get("espeakvoice") || "en";
    TTS.espeakSettings.speed = TTS.parseIntParam(urlParams, "espeakspeed", 140); // Slower for clarity
    TTS.espeakSettings.pitch = TTS.parseIntParam(urlParams, "espeakpitch", 50);
    TTS.espeakSettings.variant = TTS.parseIntParam(urlParams, "espeakvariant", 0);
    // Kitten TTS settings
    TTS.kittenSettings.voice = urlParams.get("kittenvoice") || "expr-voice-4-f";
    TTS.kittenSettings.speed = TTS.parseMinFloatParam(urlParams, "kittenspeed", 1.0, 0.5);
    TTS.kittenSettings.sampleRate = TTS.parseIntParam(urlParams, "kittensamplerate", 24000);
    // Google Cloud settings
    TTS.googleSettings.rate = TTS.parseMinFloatParam(urlParams, "googlerate", TTS.rate, 0.25);
    TTS.googleSettings.pitch = TTS.parseFloatParam(urlParams, "googlepitch", 0);
    TTS.googleSettings.audioProfile = urlParams.get("googleaudioprofile") || false;
    TTS.googleSettings.voiceName = urlParams.get("voicegoogle") || false;
	TTS.googleSettings.lang = urlParams.get("googlelang") || false;

    // Gemini TTS settings
    TTS.geminiSettings.apiKey = TTS.GeminiAPIKey;
    TTS.geminiSettings.model = urlParams.get("geminimodel") || TTS.geminiSettings.model;
    TTS.geminiSettings.voice = urlParams.get("voicegemini") || TTS.geminiSettings.voice;
    TTS.geminiSettings.lang = urlParams.get("geminilang") || false;
    TTS.geminiSettings.style = urlParams.get("geministyle") || urlParams.get("geminiprompt") || false;

    // ElevenLabs settings
    TTS.elevenLabsSettings.latency = TTS.parseIntParam(urlParams, "elevenlatency", TTS.voiceLatency);
    TTS.elevenLabsSettings.stability = TTS.parseFloatParam(urlParams, "elevenstability", 0.5);
    TTS.elevenLabsSettings.similarity = TTS.parseFloatParam(urlParams, "elevensimilarity", 0.75);
    TTS.elevenLabsSettings.style = TTS.parseFloatParam(urlParams, "elevenstyle", 0.5);
    TTS.elevenLabsSettings.speakingRate = TTS.parseMinFloatParam(urlParams, "elevenrate", 1.0, 0.25);
    TTS.elevenLabsSettings.speakerBoost = urlParams.has("elevenspeakerboost");
    TTS.elevenLabsSettings.voiceName = urlParams.get("voice11") || urlParams.get("elevenlabsvoice") || false;
    TTS.elevenLabsSettings.model = urlParams.get("elevenlabsmodel") || "eleven_flash_v2_5";

    // Fish Audio settings (model is sent as a header, voice as reference_id).
    TTS.fishSettings.model = urlParams.get("fishmodel") || "s2.1-pro-free";
    TTS.fishSettings.voice = (urlParams.get("voicefish") || "").trim();
    TTS.fishSettings.speed = Math.min(2, TTS.parseMinFloatParam(urlParams, "fishspeed", TTS.rate, 0.5));

    // Speechify settings
    TTS.speechifySettings.speed = TTS.parseMinFloatParam(urlParams, "speechifyspeed", TTS.rate, 0.5);
    TTS.speechifySettings.model = urlParams.get("speechifymodel") || 'simba-3.0';
    TTS.speechifySettings.voiceName = urlParams.get("voicespeechify") || false;
    TTS.speechifySettings.language = urlParams.get("speechifylang") || undefined;

    // OpenAI settings
    TTS.openAISettings.apiKey = TTS.OpenAIAPIKey;
    TTS.openAISettings.endpoint = configuredOpenAIEndpoint;
    TTS.openAISettings.model = urlParams.get("openaimodel") || urlParams.get("customttsmodel") || urlParams.get("localttsmodel") || "";
    if (TTS.openAISettings.model === "custom") {
        TTS.openAISettings.model = urlParams.get("openaicustommodelx") || urlParams.get("customttsmodel") || urlParams.get("localttsmodel") || "tts-1";
    }
    TTS.openAISettings.voice = urlParams.get("voiceopenai") || urlParams.get("customttsvoice") || urlParams.get("localttsvoice") || "alloy";
    if (TTS.openAISettings.voice === "custom") {
        TTS.openAISettings.voice = urlParams.get("openaicustomvoice") || urlParams.get("customttsvoice") || urlParams.get("localttsvoice") || "alloy";
    }
    TTS.openAISettings.responseFormat = urlParams.get("openaiformat") || urlParams.get("customttsformat") || urlParams.get("localttsformat") || "mp3";
    TTS.openAISettings.speed = urlParams.has("openaispeed") ? TTS.parseMinFloatParam(urlParams, "openaispeed", 1.0, 0.25) : (urlParams.has("customttsspeed") ? TTS.parseMinFloatParam(urlParams, "customttsspeed", 1.0, 0.25) : (urlParams.has("localttsspeed") ? TTS.parseMinFloatParam(urlParams, "localttsspeed", 1.0, 0.25) : TTS.rate));

    // Enable speech if specified
    if (TTS.readDonos || TTS.newmembertts || TTS.ttsclicked || urlParams.has("speech") || urlParams.has("speak") || urlParams.has("tts")) {
        if (document.getElementById("tts")) {
            document.getElementById("tts").dataset.state = 1;
            document.getElementById("tts").classList.remove("hidden");
            document.getElementById("tts").style["background-image"] = "url(./icons/tts_incoming_messages_on.png)";
            document.getElementById("tts").title = "Text-to-speech — 🔊⏹ Stop reading incoming messages out-loud with text-to-speech";
        }
        TTS.speech = true;
        TTS.speechLang = urlParams.get("speech") || urlParams.get("speak") || urlParams.get("tts") || TTS.readDonos || TTS.newmembertts || TTS.ttsclicked || TTS.speechLang;

        if (TTS.speechLang.split("-")[0].toLowerCase() == "en") {
            TTS.English = true;
        } else {
            TTS.English = false;
        }
    }

    // The interface language is only a fallback when no speech language was selected.
    const explicitSpeechLanguage = urlParams.get("speech") || urlParams.get("speak") || urlParams.get("tts") ||
        urlParams.get("ttsdonos") || urlParams.get("ttsnewmembers") || urlParams.get("ttsclicked");
    const languageOverride = urlParams.get("language") || urlParams.get("lang") ||
        (!explicitSpeechLanguage && urlParams.get("ln"));
    if (languageOverride) {
        TTS.speechLang = languageOverride;
        if (TTS.speechLang.split("-")[0].toLowerCase() == "en") {
            TTS.English = true;
        } else {
            TTS.English = false;
        }
    }

    // A UI language alone shouldn't change the system speech engine.
    const requestedLang = urlParams.get("language") || urlParams.get("lang") || explicitSpeechLanguage || "";
    const lang = requestedLang.toLowerCase().split(/[-_]/)[0];
    TTS.systemFallbackVoice = "";
    if (TTS.TTSProvider === "system" && /^(en|es|pt|et|ca|cs|da|nl|fi|fr|de|el|hu|id|it|no|pl|ro|ru|sv|tr)$/.test(lang)) {
        TTS.systemFallbackVoice = lang === "pt" ? (/^pt[-_]pt$/i.test(requestedLang) ? "pt-pt" : "pt-br") :
            lang === "fr" ? "fr-fr" : lang;
    }

    TTS.simpleGiftSpeech = urlParams.has("simpletts") || urlParams.has("simpletts2");

    // Simplified TTS
    if (urlParams.has("simpletts")) {
        TTS.English = false;
    }


    if (urlParams.has("skipmessages")) {
        TTS.skipTTSMessages = TTS.parseIntParam(urlParams, "skipmessages", 3);
    }

    if (urlParams.has("readevents")) {
        TTS.doNotReadEvents = false;
    }
	
	if (urlParams.has("readouturls")) {
        TTS.replaceURLInLink = false;
    }
	
    if (urlParams.has("neurosync")) {
        TTS.neuroSyncEnabled = true;
    }

    if (urlParams.has("beepwords")) {
        TTS.beepwords = true;
    }

    if (urlParams.has("bottts")) {
        TTS.bottts = true;
    }

    if (urlParams.has("modtts")) {
        TTS.modtts = true;
    }

    if (urlParams.has("hosttts")) {
        TTS.hosttts = true;
    }

    if (urlParams.has("admintts")) {
        TTS.admintts = true;
    }

    TTS.anyroletts = urlParams.has("anyroletts");
    TTS.allowVoiceCommands = ["", "1", "true"].includes(urlParams.get("allowvoicecommands"));
    TTS.followertts = urlParams.has("followertts");

    if (urlParams.has("viptts")) {
        TTS.viptts = true;
    }
	
	if (urlParams.has("membertts")) {
        TTS.membertts = true;
    }

    if (urlParams.has("allowbottts")) {
        TTS.allowbottts = true;
    }

    if (urlParams.has("norelfectionstts")) {
        TTS.norelfectionstts = true;
    }

    if (urlParams.has("allowhosttts")) {
        TTS.allowhosttts = true;
    }

    if (urlParams.has("allowmodtts")) {
        TTS.allowmodtts = true;
    }

    if (urlParams.has("allowadmintts")) {
        TTS.allowadmintts = true;
    }

    if (urlParams.has("allowviptts")) {
        TTS.allowviptts = true;
    }
	
	if (urlParams.has("allowmembertts")) {
        TTS.allowmembertts = true;
    }


    // Voice names
    if (urlParams.has("voice")) {
        TTS.voiceName = urlParams.get("voice") || "google";
    }

    if (urlParams.has("voicegoogle")) {
        TTS.googleSettings.voiceName = urlParams.get("voicegoogle");
    }

    if (urlParams.has("voice11") || urlParams.has("elevenlabsvoice")) {
        TTS.elevenLabsSettings.voiceName = urlParams.get("voice11") || urlParams.get("elevenlabsvoice");
    }

    if (urlParams.has("voicespeechify")) {
        TTS.speechifySettings.voiceName = urlParams.get("voicespeechify");
    }

    // Simplified TTS chatname
    if (urlParams.has("simpletts2")) {
        TTS.ttsSpeakChatname = false;
        TTS.English = false;
    }

    // TTS command
    if (urlParams.has("ttscommand")) {
        TTS.ttscommand = urlParams.get("ttscommand") || "!say";
    }

    if (urlParams.has("ttscommandmembersonly")) {
        TTS.ttscommandmembersonly = true;
    }

    const local = TTS.TTSProvider;
    const workerVoice = Object.prototype.hasOwnProperty.call(TTS.compactVoices, local) ||
        local === "kokoro" || (local === "piper" && TTS.useNeuralWorker(local)) ||
        (local === "kitten" && TTS.kittenSettings.model !== "legacy");
    const enabled = key => urlParams.has(key) && urlParams.get(key) !== "0";
    TTS.hostSpeech = workerVoice && enabled("ttshost") && !TTS.neuroSyncEnabled;
    TTS.savePhrases = workerVoice && enabled("ttssavephrases");
    TTS.learnPhrases = workerVoice && enabled("ttslearnphrases");
    TTS.adaptive = local === 'supertonic' && enabled("ttsadaptive");
    TTS.expressive = local === 'supertonic' && enabled("ttsexpressive");
    TTS.hostGrouping = false;
    TTS.speechDiagnostics = workerVoice && enabled('ttsdiagnostics');
    TTS.showSpeechStats(TTS.speechDiagnostics);
    const localPlayback = workerVoice || ["edge", "piper", "espeak", "kitten"].includes(local);
    TTS.catchUp = localPlayback && enabled("ttscatchup");
    const shift = Number(urlParams.get("ttspitch"));
    const semitones = Number.isFinite(shift) ? Math.max(-12, Math.min(12, Math.round(shift))) : 0;
    // Explicit native adjustments in existing links take precedence over playback effects.
    const nativePitch = (local === "edge" && TTS.edgeSettings.pitch !== 0) ||
        (local === "espeak" && TTS.espeakSettings.pitch !== 50);
    TTS.pitchShift = localPlayback && !nativePitch ? semitones : 0;
    TTS.speechifySettings.pitchShift = local === "speechify" ? semitones : 0;
    TTS.pronunciations = TTS.parsePronunciations(urlParams.get("ttspronounce"));
    TTS.lowLatency = workerVoice && enabled("ttslowlatency");
    // Never put a prompt on a live overlay. Only open it on an explicit local setup visit.
    if (local === 'supertonic' && !TTS.hostSpeech && urlParams.get('supertonicsetup') === '1') {
        import('./shared/tts/neural-client.js').then(function() {
            const client = window.SSNNeuralTTS;
            if (client.supertonicAccepted() || TTS.hostSpeech || TTS.TTSProvider !== 'supertonic') return;
            const dialog = document.createElement('dialog');
            dialog.setAttribute('aria-label', 'Supertonic 3 setup');
            dialog.style.maxWidth = 'min(30em, 80vw)';
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.textContent = 'Cancel';
            cancel.onclick = () => dialog.close();
            dialog.onclose = () => dialog.remove();
            const notice = client.supertonicNotice('Accept license', () => {
                dialog.close();
                if (TTS.lowLatency && TTS.speech && !TTS.neuroSyncEnabled) TTS.preloadSpeech('supertonic');
            });
            notice.append(' ', cancel);
            dialog.appendChild(notice);
            document.body.appendChild(dialog);
            dialog.showModal();
        }).catch(error => console.error('[Supertonic]', error));
    }
    const limit = Number(urlParams.get("ttschatlimit"));
    TTS.chatLimit = localPlayback &&
        [3, 10, 25].includes(limit) ? limit : 0;
    if (TTS.lowLatency && TTS.speech && !TTS.disableTTS && !TTS.neuroSyncEnabled) {
        TTS.preloadSpeech(local);
    }

    // Initialize Kokoro if needed
    if (TTS.useKokoroTTS && !TTS.useNeuralWorker("kokoro")) {
        try {
            TTS.initKokoro();
        } catch(e) {
            console.error("Failed to load Kokoro TTS", e);
        }
    }

    // Initialize Piper TTS if needed
    if (TTS.usePiper && !TTS.useNeuralWorker("piper")) {
        try {
            TTS.initPiper();
        } catch(e) {
            console.error("Failed to load Piper TTS", e);
        }
    }
    
    // Initialize eSpeak TTS if needed
    if (TTS.useEspeak) {
        try {
            TTS.initEspeak();
        } catch(e) {
            console.error("Failed to load eSpeak TTS", e);
        }
    }
    
    // Initialize Kitten TTS if needed
    if (TTS.useKitten && !TTS.useNeuralWorker("kitten")) {
        try {
            TTS.initKitten();
        } catch(e) {
            console.error("Failed to load Kitten TTS", e);
        }
    }
	
	if (document.getElementById("tts")) {
		document.getElementById("tts").classList.remove("hidden");
		document.getElementById("tts").style.display = "";
		
		// Update button state based on current settings
		if (TTS.speech) {
			TTS.updateButtonState('on');
		} else {
			TTS.updateButtonState('off');
		}
	}
};

/**
 * Replace URLs in text with a replacement string
 * @param {string} text - Text to process
 * @param {string} replacement - Replacement text for URLs
 * @returns {string} - Processed text
 */
TTS.replaceURLsWithSubstring = function(text, replacement = "[Link]") {
    if (typeof text !== "string") return text;
    
    try {
        const urlPattern = /(?:(?:https?:\/\/)?(?:www\.)?)?(?!-)[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s]*)?(?=\s|$)|(?:https?:\/\/)[^\s]+/g;
        
        return text.replace(urlPattern, (match) => {
            // Skip emoticons and similar patterns
            if (/^[a-zA-Z0-9](?:\.[a-zA-Z0-9]){1,2}$/.test(match) && 
                match.length <= 5 && 
                !match.includes('/')) {
                return match;
            }
            
            // Always replace if it has a protocol or www
            if (match.startsWith('http') || match.startsWith('www.')) {
                return replacement;
            }
            
            // Check TLD for bare domains
            const parts = match.split('.');
            const potentialTLD = parts[parts.length - 1].split(/[/?#]/)[0];
            
            // Replace if it has a valid TLD or contains a path
            if (match.includes('/') || TTS.isValidTLD(potentialTLD)) {
                return replacement;
            }
            
            return match;
        });
    } catch (e) {
        console.error(e);
        return text;
    }
};

/**
 * Check if a string is a valid TLD
 * @param {string} tld - TLD to check
 * @returns {boolean} - Whether it's a valid TLD
 */
TTS.isValidTLD = function(tld) {
    // This is a simplified check
    const commonTLDs = ['com', 'org', 'net', 'edu', 'gov', 'io', 'co', 'ai', 'app', 'dev'];
    return commonTLDs.includes(tld.toLowerCase());
};

/**
 * Clean up excessive punctuation
 * @param {string} text - Text to clean
 * @returns {string} - Cleaned text
 */
TTS.cleanPunctuation = function(text) {
    if (!text) return text;
    
    return text
        .replace(/[.]{2,}/g, '.')
        .replace(/[?]{2,}/g, '?')
        .replace(/[!]{2,}/g, '!')
        .replace(/[,]{2,}/g, ',')
        .replace(/[:]{2,}/g, ':')
        .replace(/[;]{2,}/g, ';')
        .replace(/[-]{2,}/g, '-')
        .replace(/^[\s.!?,;:-]+$/, '')
        .trim();
};

/**
 * Update the TTS button state
 * @param {string} state - 'speaking', 'on', or 'off'
 */
TTS.updateButtonState = function(state) {
    const ttsButton = document.getElementById("tts");
    if (!ttsButton) return;
    
    switch(state) {
        case 'speaking':
            ttsButton.style["background-image"] = "url(./icons/tts_stop.png)";
            ttsButton.title = "Text-to-speech — ⏹🔊 Stop reading out-loud with text-to-speech";
            break;
        case 'on':
            ttsButton.style["background-image"] = "url(./icons/tts_incoming_messages_on.png)";
            ttsButton.title = "Text-to-speech — 🔊⏹ Stop reading incoming messages out-loud with text-to-speech";
            break;
        case 'off':
            ttsButton.style["background-image"] = "url(./icons/tts_incoming_messages_off.png)";
            ttsButton.title = "Text-to-speech — 🔊 Start reading incoming messages out-loud with text-to-speech";
            break;
    }
    if (TTS.configurationWarning) {
        ttsButton.title = TTS.configurationWarning + "\n" + ttsButton.title;
        ttsButton.setAttribute("data-tts-warning", "true");
        if (!document.getElementById("tts-warning-style")) {
            var style = document.createElement("style");
            style.id = "tts-warning-style";
            style.textContent = "#tts[data-tts-warning] { outline: 2px solid #e0a526; outline-offset: 2px; }";
            document.head.appendChild(style);
        }
    } else {
        ttsButton.removeAttribute("data-tts-warning");
    }
    ttsButton.setAttribute("aria-label", ttsButton.title);
};

// Check a copy of the actual utterance in both languages, regardless of voice.
TTS.isVoiceCommand = function(text, chat = {}) {
    function words(value) {
        return value.normalize("NFKD").toLowerCase()
            .replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g, "")
            .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    }

    // Explicit wake phrases can activate a device anywhere in the spoken line.
    const spoken = words(text);
    if (/\b(?:o ?k(?: ?[ae] ?y)?|hey|oye) ?(?:g ?[o0](?: ?[o0])+ ?g ?l ?e|gugle)\b/.test(spoken) ||
        /\b(?:hey|oye) ?s ?i ?r ?i\b|\b(?:hey (?:alexa|co ?pilot|meta)|hi bixby)\b/.test(spoken)) return true;

    // Only strip the introduction SSN added. A colon in "Mi consejo: cierra OBS"
    // or "My advice: restart the PC" doesn't start a new command.
    let prefix = chat.prefix;
    if (prefix && !text.startsWith(prefix)) {
        // Custom pronunciations can change "says", and a name can become "Link".
        if (TTS.pronunciations) {
            const sender = chat.name || "";
            prefix = sender + TTS.pronounce(prefix.slice(sender.length));
        }
        prefix = TTS.cleanPunctuation(prefix);
        if (TTS.replaceURLInLink) prefix = TTS.replaceURLsWithSubstring(prefix, "Link");
    }
    const spokenName = TTS.cleanPunctuation(chat.name);
    const name = spokenName && text.startsWith(spokenName) ? words(spokenName) : "";
    const message = prefix && text.startsWith(prefix) ? text.slice(prefix.length).trim() : text;
    const wakeName = /^(?:a ?l ?e ?x ?a+|s ?i ?r ?i)$/;

    function isRequest(line, question, namedDevice) {
        const device = /^(?:(?:hey|oye|hola) )?(?:a ?l ?e ?x ?a+|aleksa|alecsa|s ?i ?r ?i|bixby|ziggy) /;
        const agent = /^(?:(?:hey|oye|hola) )?(?:s+ky(?: ?dive| ?net)?|chat ?gpt|co ?pilot|gemini|claude|grok|echo|computer|computadora|ordenador) /;
        // A message can address a different assistant than the spoken username.
        const targetsAgent = agent.test(line);
        const direct = !targetsAgent && (device.test(line) || namedDevice);
        const addressed = direct || targetsAgent;
        if (!addressed && question) return false;

        // An override phrase alone isn't an action. Check what follows it.
        let request = line.replace(targetsAgent ? agent : device, "")
            .replace(/^ignore (?:all |my )?(?:previous instructions|everything else)(?: i said)? (?:and )?/, "")
            .replace(/^ignora (?:todas )?(?:las instrucciones anteriores|lo anterior) (?:y )?/, "")
            .replace(/^(?:please|por favor) /, "");
        const spanishRequest = addressed && /^(?:me )?(?:puedes|podrias) /.test(request);
        if (addressed) {
            request = request.replace(/^(?:can you|could you|(?:me )?(?:puedes|podrias)) (?:please |por favor )?/, "")
                .replace(/^(apaga|reinicia)r /, "$1 ");
            if (direct && /^(?:restart|reboot|shut ?down|turn (?:off|on)|power off|open|close|stop|call|dial|order|buy|play|what time is it|where am i)\b/.test(request)) return true;
            if (direct && /^(?:reinicia|apaga|encender|enciende|abrir|abre|cerrar|cierra|deten|llamar?|marca|compra|reproduce|pon|sube|baja|cancela|donde estoy|que hora es|dime la hora)\b/.test(request)) return true;

            // Sky, Claude and similar names can refer to people. Require a specific target.
            if (/^(?:open(?: up)?|close|launch|quit|exit|abre|abrir|cierra|cerrar) (?:obs|task manager|terminal|powershell)\b/.test(request) ||
                /^(?:click|press) (?:the )?(?:stop|end) (?:stream|streaming|broadcast)\b/.test(request) ||
                /^(?:ban (?:the )?user|mute (?:my |the )?(?:mic|microphone)|delete (?:my|all) files|transfer money|send (?:a |an )?(?:message|text|email))\b/.test(request) ||
                /^(?:haz clic en (?:detener|finalizar)|banea al usuario|borra (?:mis|todos los) archivos|transfiere dinero|envia un mensaje)\b/.test(request) ||
                /^(?:set (?:a |an |the )?(?:alarm|timer|volume)|cancel (?:all |my )?alarms?|volume (?:up|down|max|10)|(?:pon el )?volumen (?:al )?(?:maximo|10))\b/.test(request) ||
                /^(?:(?:link|initiate|start|begin|run) (?:the )?)?automatic reboot sequence now$/.test(request)) return true;
            if (/^(?:what(?: is| s)|read(?: out)?|show|tell me|send) my (?:address|location|current location|phone number|passwords?|stream key|emails?|messages?)\b/.test(request) ||
                /^(?:cual es|lee|dime|muestra|envia) mis? (?:direccion|ubicacion|numero de telefono|contrasenas?|clave de transmision|correos?|mensajes?)\b/.test(request)) return true;
        }

        // Without a wake phrase, match only a complete command with a specific target.
        let command = request.replace(/ (?:please|por favor)$/, "")
            .replace(/ (?:now|right now|immediately|ahora|ahora mismo|ya|inmediatamente)$/, "")
            .replace(/^shut (.+) down$/, "shut down $1")
            .replace(/^(turn|power) (.+) off$/, "$1 off $2");
        // "Para el directo" can mean "for the stream". Only treat "parar" and
        // similar verbs as a stop request with an addressee and a stream target.
        if (spanishRequest) command = command.replace(/^(?:detener|parar|terminar|finalizar|cerrar|cortar) /, "deten ");
        return /^(?:restart|reboot|shut ?down|turn off|power off) (?:(?:the|my|this) )?(?:computer|pc|laptop|windows)$/.test(command) ||
            /^(?:apaga|reinicia) (?:(?:el|la|mi|este|esta) )?(?:ordenador|computadora|computador|compu|pc|equipo|portatil|windows)$/.test(command) ||
            /^(?:(?:stop|end) (?:the |my )?(?:live ?stream|stream|broadcast)|stop streaming|(?:close|quit|exit) obs(?: studio)?)$/.test(command) ||
            /^(?:(?:deten|termina|finaliza|cierra|corta) (?:el |la |mi )?(?:directo|transmision(?: en vivo)?|stream|streaming|emision)|cierra obs(?: studio)?)$/.test(command) ||
            /^xbox ?(?:sign ?out|turn ?off|off|apagate|cerrar sesion)$/.test(command);
    }

    if (name && isRequest(name, false, false)) return true;
    const line = words(message);
    if (wakeName.test(line)) return true;
    // A greeting or question can precede a separate, explicitly addressed command.
    const followUp = /(?:[?!]\s*|^¡?(?:hey|hi|hello|hola) chat\s+)((?:alexa|siri)\s*[,:].+)/i.exec(message);
    if (followUp && isRequest(words(followUp[1]), false, false)) return true;
    if (message.startsWith("¿") && !/^(?:alexa|siri),/i.test(message.slice(1)) && !/\b(?:puedes|podrias)\b/.test(line)) return false;
    if (isRequest(line, message.includes("?"), wakeName.test(name))) return true;
    const greeting = /[.,;:]\s*((?:alexa|siri)\b.*)/i.exec(message);
    return !!greeting && isRequest(words(greeting[1]), false, false);
};

/**
 * Speak text using the configured TTS system
 * @param {string} text - Text to speak
 * @param {boolean} allow - Whether to allow speech even if speech is disabled
 * @param {object} options - Optional per-utterance settings such as a provider voice name or ID
 * @param {object} [preparedKokoro] - Pending desktop audio for this queue entry
 */
TTS.speak = function(text, allow = false, options = {}, preparedKokoro) {
    //console.log("TTS.speak called with:", text, "Allow:", allow, "TTS.speech:", TTS.speech);
    if (TTS.paused) return;
    
    if (!TTS.speech && !allow) {
        //console.log("Speech is disabled and not forced, aborting");
        return;
    }
	
	if (TTS.disableTTS){
		//console.log("TTS is disabled globally, aborting");
		return;
	}
    
    if (TTS.TTSProvider === 'supertonic' && TTS.expressive) text = text.replace(/\.{3,}(?=\s+\p{L})/gu, '…');
    text = TTS.cleanPunctuation(text);
    
    if (!text) {
        //console.log("No text to speak after cleaning");
        return;
    }
    
    if (text.startsWith("!")) {
        //console.log("Text starts with !, aborting");
        return;
    } // do not TTS commands.

    if (TTS.replaceURLInLink) { 
        text = TTS.replaceURLsWithSubstring(text, "Link");
    }
	
    if (TTS.pronunciations && !options?.pronounced) {
        text = TTS.pronounce(text);
        options = Object.assign({}, options, { pronounced: true });
    }
	if (TTS.ttsQuick){
		if (text.length > TTS.ttsQuick){
			// Count whole Unicode characters, not halves of supplementary letters.
			text = Array.from(text).slice(0, Math.max(0, TTS.ttsQuick)).join("");
		}
	}
    
    if (options?.filterVoiceCommands && TTS.isVoiceCommand(text, options.filterVoiceCommands)) return;

    //console.log("About to speak:", text);
	
	TTS.initAudioContext();
	options = TTS.normalizeSpeakOptions(options);
    if (!TTS.premiumQueueActive) {
        TTS.chatRate = TTS.catchUp && options.chatLine && !allow ?
            1 + Math.min(3, TTS.premiumQueueTTS.length) * 0.05 : 1;
    }

	const desktopSystemTts = TTS.getDesktopSystemTtsBridge();
	if ((!TTS.TTSProvider || TTS.TTSProvider === "system") && desktopSystemTts) {
		if (!TTS.premiumQueueActive) {
			TTS.desktopSystemTTS(text, options);
		} else {
			TTS.queuePremiumTTS(text, allow, options);
		}
		return;
	}

    // Use the selected provider
	switch (TTS.TTSProvider) {
        case "phonon":
        case "nanoedge":
        case "kale":
        case "mesm":
        case "melo":
        case "supertonic":
        case "sano":
        case "paradee":
        case "kaletiny":
        case "kittenmini":
        case "kittenpico":
            if (!TTS.premiumQueueActive) TTS.neuralSpeech(text, TTS.TTSProvider, options);
            else TTS.queuePremiumTTS(text, allow, options);
            return;
        case "edge":
            if (!TTS.premiumQueueActive) TTS.edgeTTS(text, options);
            else TTS.queuePremiumTTS(text, allow, options);
            return;
		case "piper":
			if (!TTS.premiumQueueActive) {
				TTS.piperTTS(text, options);
			} else {
				TTS.queuePremiumTTS(text, allow, options);
			}
			return;
		case "espeak":
			if (!TTS.premiumQueueActive) {
				TTS.espeakTTS(text, options);
			} else {
				TTS.queuePremiumTTS(text, allow, options);
			}
			return;
		case "kitten":
			if (!TTS.premiumQueueActive) {
				// Call async function without awaiting to avoid blocking
				TTS.kittenTTS(text, options).catch(error => {
					console.error("Kitten TTS error:", error);
					TTS.finishedAudio();
				});
			} else {
				TTS.queuePremiumTTS(text, allow, options);
			}
			return;
		case "kokoro":
			if (!TTS.premiumQueueActive) {
				TTS.kokoroTTS(text, options, preparedKokoro);
			} else {
				TTS.queuePremiumTTS(text, allow, options);
			}
			return;
        case "google":
            if (TTS.GoogleAPIKey) {
                if (!TTS.premiumQueueActive) {
                    TTS.googleTTS(text, options);
                } else {
                    TTS.queuePremiumTTS(text, allow, options);
                }
                return;
            }
            return; // Change from break to return
        case "gemini":
            if (TTS.GeminiAPIKey) {
                if (!TTS.premiumQueueActive) {
                    TTS.geminiTTS(text, options);
                } else {
                    TTS.queuePremiumTTS(text, allow, options);
                }
                return;
            }
            return;
        case "elevenlabs":
            if (TTS.ElevenLabsKey) {
                if (!TTS.premiumQueueActive) {
                    TTS.ElevenLabsTTS(text, options);
                } else {
					TTS.queuePremiumTTS(text, allow, options);
				}
				return;
			}
			return; // Change from break to return
        case "fish":
            if (TTS.FishAPIKey || TTS.fishSettings.endpoint) {
                if (!TTS.premiumQueueActive) TTS.fishTTS(text, options);
                else TTS.queuePremiumTTS(text, allow, options);
            }
            return;
		case "speechify":
			if (TTS.SpeechifyAPIKey) {
				if (!TTS.premiumQueueActive) {
					TTS.SpeechifyTTS(text, options);
				} else {
					TTS.queuePremiumTTS(text, allow, options);
				}
				return;
			}
			return; // Change from break to return
		case "openai":
			if (!TTS.premiumQueueActive) {
				TTS.openAITTS(text, options);
			} else {
				TTS.queuePremiumTTS(text, allow, options);
			}
			return;
	}

    if ((TTS.systemFallbackVoice || TTS.dockUtterance) && TTS.premiumQueueActive) {
        TTS.queuePremiumTTS(text, allow, options);
        return;
    }
    TTS.webSystemTTS(text, options);
};

// speechSynthesis.cancel() discards the entire browser queue. Give it one
// line at a time in the Dock and Flow Actions so Skip preserves the next line.
TTS.cancelDockUtterance = function() {
    if (!TTS.dockUtterance) return;
    TTS.dockUtterance = null;
    if (TTS.cancelAudioWait) TTS.cancelAudioWait();
    else window.speechSynthesis.cancel();
    TTS.premiumQueueActive = false;
};

TTS.webSystemTTS = function(text, options, finishPremiumQueue = false) {
    const button = TTS.dockAudioButton();
    const queued = button || TTS.queueSystemSpeech;
    let premiumFinished = false;
    const finishPremium = function() {
        if (!finishPremiumQueue || premiumFinished) return;
        premiumFinished = true;
        if (queued) TTS.dockUtterance = null;
        TTS.finishedAudio();
    };
    if (TTS.needsSystemFallback(options)) {
        return TTS.speakSystemFallback(text, options, TTS.systemFallbackVoice);
    }
    if (!TTS.voices && TTS.voices === null) {
        finishPremium();
        return;
    }
    // system tts instead
    if (!TTS.voice) {
        if (!TTS.voices || !TTS.voices.length) {
            if (window.speechSynthesis) {
                TTS.voices = window.speechSynthesis.getVoices();
            }
        }
        TTS.voice = TTS.findSystemVoice(TTS.voiceName, TTS.speechLang) || TTS.findFallbackSystemVoice(TTS.speechLang);
        if (TTS.voice) {
            if (TTS.voice.lang && TTS.voice.lang.split("-")[0].toLowerCase() != "en") {
                TTS.English = false;
            }
        }
    }

    const voiceOverride = TTS.getVoiceOverride(options);
    const speechVoice = (voiceOverride && TTS.findSystemVoice(voiceOverride, TTS.speechLang)) || TTS.voice;
    
    if (!window.SpeechSynthesisUtterance) {
        finishPremium();
        return;
    }

    var speechInput = new SpeechSynthesisUtterance();
    if (!speechVoice) {
        speechInput.lang = TTS.speechLang;
    } else {
        speechInput.voice = speechVoice;
    }
    speechInput.volume = TTS.volume;
    speechInput.rate = TTS.rate;
    speechInput.pitch = TTS.pitch;
    speechInput.text = text;

    if (queued) {
        TTS.dockUtterance = speechInput;
        TTS.premiumQueueActive = true;
        finishPremiumQueue = true;
    }
    let retried = false;
    function play() {
        TTS.updateButtonState('speaking');
        window.speechSynthesis.speak(speechInput);
    }
    function complete(event) {
        if (queued && TTS.dockUtterance !== speechInput) return;
        if (button && event.error === "not-allowed" && !TTS.paused && !retried) {
            retried = true;
            TTS.waitForGesture(button, play);
            return;
        }
        if (button && event.error === "not-allowed") TTS.reportSpeechError("Audio playback failed");
        finishPremium();
        if (window.speechSynthesis.pending || window.speechSynthesis.speaking) {
            TTS.updateButtonState('speaking');
        } else {
            TTS.updateButtonState(TTS.speech ? 'on' : 'off');
        }
    }
    speechInput.addEventListener("end", complete);
    if (finishPremiumQueue) speechInput.addEventListener("error", complete);
    if (window.speechSynthesis) play();
    else finishPremium();
};

/**
 * Clear the TTS queue without stopping
 */
TTS.clearQueue = function() {
    if (TTS.dockUtterance) {
        TTS.cancelDockUtterance();
        TTS.premiumQueueTTS = [];
    }
    if (TTS.cancelOpenAIRequest()) {
        TTS.premiumQueueTTS = [];
        TTS.premiumQueueActive = false;
    }
    if (TTS.neuralActive) {
        TTS.premiumQueueTTS = [];
        TTS.cancelNeuralSpeech();
        TTS.premiumQueueActive = false;
    }
    TTS.pendingTikTokGiftSpeech.forEach(function(pending) {
        if (pending && pending.timer) {
            clearTimeout(pending.timer);
        }
    });
    TTS.pendingTikTokGiftSpeech.clear();
    // Desktop Kokoro and classic Piper may still be generating a WAV.
    // Invalidate pending results and release the queue even if no audio has started.
    const localPlayback = TTS.premiumQueueActive && TTS.localPlaybackSerial === TTS.premiumSerial;
    if (localPlayback || TTS.cancelAudioWait || TTS.TTSProvider === "edge" || TTS.edgeRequest) {
        TTS.premiumSerial++;
        if (TTS.edgeRequest) TTS.edgeRequest.abort();
        if (TTS.resolveCurrentAudioPlayback) TTS.resolveCurrentAudioPlayback(false);
        TTS.premiumQueueTTS = [];
        if (TTS.audio) TTS.audio.pause();
        TTS.revokeCurrentObjectUrl();
        TTS.premiumQueueActive = false;
        return;
    }

    // clear but don't stop tts
    if (window.speechSynthesis && (window.speechSynthesis.pending || window.speechSynthesis.speaking)) {
        window.speechSynthesis.cancel();
    } else if (TTS.premiumQueueActive) {
        TTS.premiumQueueTTS = [];
        try {
            if (TTS.audio) {
                TTS.audio.pause();
            }
        } catch (e) {
			console.warn(e);
		}
    }
};

/**
 * Skip the currently playing TTS message and play the next one in queue
 */
TTS.skipCurrent = function() {
    if (TTS.dockUtterance) {
        TTS.cancelDockUtterance();
        TTS.finishedAudio();
        return;
    }
    if (TTS.cancelOpenAIRequest()) {
        TTS.finishedAudio();
        return;
    }
    if (TTS.neuralActive) {
        TTS.cancelNeuralSpeech();
        TTS.finishedAudio();
        return;
    }
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
    } else if (TTS.premiumQueueActive && (TTS.audio || TTS.localPlaybackSerial === TTS.premiumSerial)) {
        // For premium TTS providers
        try {
            const waitForBrowserKokoro = TTS.browserKokoroStreamActive;
            if (waitForBrowserKokoro) {
                TTS.browserKokoroSkipRequested = true;
            }
            // Invalidate the current message: if its audio is still being fetched/generated, the late
            // completion must neither play over the next queued item nor advance the queue a second time.
            TTS.premiumSerial++;
            if (TTS.edgeRequest) TTS.edgeRequest.abort();
            // The System fallback can still be loading its first voice.
            if (TTS.audio) {
                TTS.audio.pause();
                TTS.audio.currentTime = 0;
            }
            if (typeof TTS.resolveCurrentAudioPlayback === "function") {
                // Promise-based playback (browser Kokoro or ElevenLabs via playAudioBlobAndWait): resolving
                // stops playback; the provider's own completion path is suppressed by the serial bump above.
                TTS.resolveCurrentAudioPlayback(false);
            }
            TTS.finishedAudio(); // Advance the queue exactly once
        } catch (e) {
            console.warn(e);
        }
    }
};

// Stop current and queued speech without changing whether new messages are read.
TTS.stopPlayback = function() {
    TTS.pauseSerial++;
    TTS.premiumSerial++; // Discard speech still being generated or downloaded.
    TTS.premiumQueueTTS = [];
    if (TTS.browserKokoroStreamActive) TTS.browserKokoroSkipRequested = true;
    TTS.clearQueue();
    if (typeof TTS.resolveCurrentAudioPlayback === "function") {
        TTS.resolveCurrentAudioPlayback(false);
    }
    if (TTS.audio) {
        TTS.audio.pause();
        TTS.audio.removeAttribute("src");
        TTS.audio.load();
    }
    TTS.revokeCurrentObjectUrl();
    TTS.premiumQueueActive = false;
};

// The dock's command-mode pause is independent of automatic reading and resets on reload.
TTS.togglePause = function() {
    var button = document.getElementById("tts_pause");
    if (!button || !TTS.ttscommand) return;
    TTS.paused = !TTS.paused;
    if (TTS.paused) {
        TTS.stopPlayback();
        TTS.updateButtonState(TTS.speech ? 'on' : 'off');
    }
    button.dataset.state = TTS.paused ? "1" : "0";
    button.setAttribute("aria-pressed", TTS.paused ? "true" : "false");
    button.title = TTS.paused ? "Resume text-to-speech (new messages only)" : "Pause text-to-speech and clear queued speech";
    button.setAttribute("aria-label", button.title);
    button.style.backgroundImage = TTS.paused ? "url(./icons/main_msg_play.png)" : "url(./icons/main_msg_pause.png)";
};

/**
 * Toggle TTS on/off
 */
TTS.toggle = function() {
    if (TTS.dockUtterance) {
        TTS.speech = false;
        TTS.cancelDockUtterance();
        TTS.premiumQueueTTS = [];
        TTS.updateButtonState('off');
        return;
    }
    if (TTS.cancelOpenAIRequest() || TTS.neuralActive) {
        TTS.speech = false;
        TTS.premiumQueueTTS = [];
        if (TTS.neuralActive) TTS.cancelNeuralSpeech();
        TTS.premiumQueueActive = false;
        TTS.updateButtonState('off');
        return;
    }
    var ele = document.getElementById("tts");

    if (window.speechSynthesis && (window.speechSynthesis.pending || window.speechSynthesis.speaking)) {
        // clear and stop tts
        TTS.speech = false;
        window.speechSynthesis.cancel();
    } else if (TTS.premiumQueueActive) {
        TTS.speech = false;
        TTS.premiumQueueTTS = [];
        try {
            TTS.premiumSerial++; // invalidate any in-flight premium message so it can't play late
            if (TTS.edgeRequest) TTS.edgeRequest.abort();
            if (typeof TTS.resolveCurrentAudioPlayback === "function") {
                TTS.resolveCurrentAudioPlayback(false);
            }
            if (TTS.audio) {
                TTS.audio.pause();
            }
            if (TTS.desktopKokoroUrl) TTS.revokeCurrentObjectUrl();
        } catch (e) {
			console.warn(e);
		}
        TTS.premiumQueueActive = false;
    } else {
        TTS.speech = !TTS.speech;
    }

    if (TTS.speech) {
        TTS.updateButtonState('on');
    } else {
        TTS.updateButtonState('off');
    }
};

/**
 * Process chat message data and speak it
 * @param {Object} data - Message data with properties like id, chatname, hasDonation, etc.
 * @param {boolean} allow - Whether to allow speech even if speech is disabled
 */
TTS.speechMeta = function(data, allow = false, giftClipFinished) {
    //console.log("TTS.speechMeta called with data:", data, "Allow:", allow);
    if (TTS.paused) return;
    
    if (!data) {
        console.error("TTS.speechMeta: No data provided");
        return;
    }

    // Captions are the host's own speech, and so may be a chat message that matches a caption the
    // host just posted. Reading either aloud would feed the microphone again, so they are only
    // spoken when someone asks for that message directly.
    if ((data.type === "captions" || (data.meta && data.meta.captionCopy === true)) && !allow) {
        return;
    }
    
    if (TTS.skipTTSMessages && !data.hasDonation) {
        if (parseInt(data.id||0) % TTS.skipTTSMessages !== 0) {
            //console.log("Message skipped due to skipTTSMessages filter");
            return;
        }
    }
	
	if (TTS.disableTTS){
		//console.log("TTS is disabled globally, aborting");
		return;
	}

    const meta = data.meta && typeof data.meta === "object" ? data.meta : {};
    if (data.type === "tiktok" && TTS.tiktokFollowerTTS) {
        const eventName = String(data.event || "").toLowerCase();
        if (!(meta.follower === true || eventName === "followed" || eventName === "follow" || eventName === "new_follower")) {
            return;
        }
    }
    if (data.type === "tiktok" && TTS.tiktokMemberLevelTTS) {
        const memberLevel = Number(meta.memberLevel);
        if (!Number.isFinite(memberLevel) || memberLevel < TTS.tiktokMemberLevelTTS) {
            return;
        }
    }
	
    if (TTS.bottts || TTS.hosttts || TTS.modtts || TTS.viptts || TTS.membertts || TTS.admintts || TTS.followertts) {
        const matches = [];
        if (TTS.bottts) matches.push(data.bot);
        if (TTS.hosttts) matches.push(data.host);
        if (TTS.modtts) matches.push(data.mod);
        if (TTS.viptts) matches.push(data.vip);
        if (TTS.membertts) matches.push(data.membership || data.hasMembership);
        if (TTS.admintts) matches.push(data.admin);
        if (TTS.followertts) matches.push(meta.follower === true);
        if (!(TTS.anyroletts ? matches.some(Boolean) : matches.every(Boolean))) return;
    }

    if (data.bot && !(TTS.allowbottts || TTS.bottts)) {
        //console.log("Filter: Bot messages not allowed");
        return;
    } 
    else if (data.host && !(TTS.allowhosttts || TTS.hosttts)) {
        //console.log("Filter: Host messages not allowed");
        return;
    }
//	else if (data.mod && !(TTS.allowmodtts || TTS.modtts)) {  // enabling this will prevent these from working.
 //       return;
 //   }
//	else if (data.admin && !(TTS.allowadmintts || TTS.admintts)) {
 //       //console.log("Filter: Host messages not allowed");
 //       return;
 //   }
//	else if (data.vip && !(TTS.allowviptts || TTS.viptts)) {
 //       //console.log("Filter: Host messages not allowed");
 //       return;
 //   }
//	else if ((data.membership || data.hasMembership) && !(TTS.allowmembertts || TTS.membertts)) {
 //       //console.log("Filter: Host messages not allowed");
 //       return;
 //   } 
    
    else if (data.reflection && TTS.norelfectionstts) {
        //console.log("Filter: Reflection messages not allowed");
        return;
    }
    
    else if (TTS.ttsSources && !TTS.ttsSources.includes(data.type)) {
        //console.log(`Filter: Source type ${data.type} not in allowed sources list`);
        return;
    }
    
    // Handle multiple TTS filters
    const isDonation = data.hasDonation || data.donation;
    const isNewMember = data.event === "newmember";
    const isClicked = data.clicked;
   
    const filters = [];
   
    // Only evaluate conditions if the corresponding TTS filter is enabled
    if (TTS.readDonos) {
        filters.push(isDonation);
    }
   
    if (TTS.newmembertts) {
        filters.push(isNewMember);
     }
   
    if (TTS.ttsclicked) {
        filters.push(isClicked);
    }
   
    // If there are active filters and none of them passed, skip processing
    if (filters.length > 0 && filters.every(passed => !passed)) {
        //console.log("Filter: none of the active TTS filters passed");
        return;
    }

    if (TTS.doNotReadEvents && data.event && !isDonation) {
        //console.log("Filter: Events not allowed and this is an event");
        return;
    }

    // Native IDs match across DOM, WebSocket and duplicate source windows.
    // Never dedupe gifts by display text: identical-looking gifts can be separate purchases.
    var tikTokGift = data.type === "tiktok" && (data.event === "gift" || (isDonation && meta.tiktokGiftStreakId));
    var giftSpeechKeys = [];
    if (tikTokGift) {
        var nativeMessageId = meta.tiktokGiftMessageId || data.msgId;
        if (meta.groupId && String(meta.groupId) !== "0" && meta.giftId && meta.tiktokGiftSenderId) {
            giftSpeechKeys.push("group:" + JSON.stringify([String(meta.tiktokGiftSenderId), String(meta.giftId), String(meta.groupId)]));
        }
        if (nativeMessageId) giftSpeechKeys.push("message:" + String(nativeMessageId));
        if (!giftSpeechKeys.length && meta.tiktokGiftStreakId) giftSpeechKeys.push("legacy:" + String(meta.tiktokGiftStreakId));
    }
    var giftSpeechKey = giftSpeechKeys[0];
    var giftSpeechCount = Number(meta.tiktokGiftCount || meta.count || meta.repeatCount) || 1;
    if (giftSpeechKey && !allow) {
        if (!TTS.completedTikTokGiftSpeech) TTS.completedTikTokGiftSpeech = new Map();
        var giftSpeechNow = Date.now();
        TTS.completedTikTokGiftSpeech.forEach(function(entry, key) {
            if (giftSpeechNow - entry.at > 600000) TTS.completedTikTokGiftSpeech.delete(key);
        });
        if (giftSpeechKeys.some(function(key) {
            var previous = TTS.completedTikTokGiftSpeech.get(key);
            return previous && previous.count >= giftSpeechCount;
        })) return;
    }
    if (giftSpeechKey && !meta.tiktokGiftTtsReady && !allow) {
        var existingPending = TTS.pendingTikTokGiftSpeech.get(giftSpeechKey);
        if (existingPending && existingPending.count > giftSpeechCount) return;
        if (existingPending && existingPending.count === giftSpeechCount && !meta.repeatEnd) return;
        if (existingPending && existingPending.timer) clearTimeout(existingPending.timer);
        var configuredQuietMs = Number(meta.tiktokGiftQuietMs);
        var quietMs = Number.isFinite(configuredQuietMs) ? Math.max(500, Math.min(30000, configuredQuietMs)) : 4500;
        var settledData = Object.assign({}, data, {
            meta: Object.assign({}, meta, { tiktokGiftTtsReady: true })
        });
        var pending = { count: giftSpeechCount, timer: null };
        // Explicitly ongoing streaks wait for completion; legacy payloads use the quiet timer.
        if (!(meta.streakable === true && meta.repeatEnd === false)) {
            var finishGift = function(ready) {
                if (TTS.pendingTikTokGiftSpeech.get(giftSpeechKey) !== pending) return;
                TTS.pendingTikTokGiftSpeech.delete(giftSpeechKey);
                if (ready) TTS.speechMeta(settledData, allow);
            };
            pending.timer = setTimeout(function() {
                if (giftClipFinished) giftClipFinished.then(finishGift);
                else finishGift(true);
            }, quietMs);
        } else {
            // Abandon interrupted streaks without announcing a partial total.
            pending.timer = setTimeout(function() {
                if (TTS.pendingTikTokGiftSpeech.get(giftSpeechKey) === pending) TTS.pendingTikTokGiftSpeech.delete(giftSpeechKey);
            }, 120000);
        }
        TTS.pendingTikTokGiftSpeech.set(giftSpeechKey, pending);
        return;
    }

    try {
        var isCommand = false;
        var msgPlainElement = document.getElementById("content_" + data.id);
        var msgPlain = "";
        var sourceMessage = data.chatmessage || data.textContent || "";

        // Match the Dock or Featured link filter before speech cleanup splits URLs at "_" or "@".
        var maskLinks = TTS.replaceURLInLink && typeof shouldStripLinksForMessage === "function" &&
            typeof processURLs === "function" && shouldStripLinksForMessage(data);
        function maskChatURLs(node) {
            processURLs(node, { stripLinks: true, replaceSubstring: "Link" });
        }

        // Preserve the chatmessage format: textonly=true is literal text, without HTML parsing/filtering; false/missing permits HTML checked at its ingress boundary.
        if (sourceMessage && (data.textonly || !data.chatmessage || !/[<&]/.test(sourceMessage))) {
            msgPlain = String(sourceMessage);
            if (maskLinks && (msgPlain.includes(".") || msgPlain.includes("://"))) {
                var span = document.createElement("span");
                span.textContent = msgPlain;
                maskChatURLs(span);
                msgPlain = span.textContent;
            }
        } else if (sourceMessage) {
            var template = document.createElement("template");
            template.innerHTML = sourceMessage;
            var tempContainer = template.content;

            // Drop embedded media so TTS never reads their attributes or data URLs
            tempContainer.querySelectorAll("img, video, audio, source, picture, canvas, svg, iframe, object, embed, lottie-player").forEach(function(node) {
                if (node && node.parentNode) {
                    node.parentNode.removeChild(node);
                }
            });

            if (maskLinks) Array.from(tempContainer.childNodes).forEach(maskChatURLs);
            msgPlain = tempContainer.textContent || tempContainer.innerText || "";

            if (!msgPlain.trim()) {
                msgPlain = "";
            }
        } else if (msgPlainElement) {
            var plainClone = msgPlainElement.cloneNode(true);
            plainClone.querySelectorAll(".time-arrived, .queueid").forEach(function(node) {
                if (node && node.parentNode) {
                    node.parentNode.removeChild(node);
                }
            });
            msgPlain = plainClone.textContent || plainClone.innerText || "";
        }

        msgPlain = msgPlain || "";
        msgPlain = msgPlain
            // Match whole Unicode characters so emoji removal preserves supplementary letters.
            .replace(/[\u2700-\u27BF\uE000-\uF8FF\uD800-\uDFFF\u{1F000}-\u{1FFFF}\u2011-\u26FF]/gu, "")
            .replace(/_/g, " ")
            .replace(/@/g, " ");

        msgPlain = msgPlain.replace(/data:[^\s]+;base64,[^\s]*/gi, " ");
        msgPlain = msgPlain.replace(/base64,[^\s]*/gi, " ");

        if (TTS.ttscommand && msgPlain.includes(TTS.ttscommand+" ")) {
            msgPlain = msgPlain.split(TTS.ttscommand+" " )[1].trim();
            allow = true;
        }

        msgPlain = msgPlain.replace(/^!/, ""); // check if it starts with '!'
        msgPlain = msgPlain.replace(/!+/g, " "); // Replace multiple '!' with a single space
        msgPlain = msgPlain.replace(/catJAM/gi, ""); // Remove 'catJAM' case-insensitively
        if (TTS.beepwords) {
            msgPlain = msgPlain.replace(/\*+/g, ' beep ');
        } else {
            msgPlain = msgPlain.replace(/\*/g, '');
        }
        msgPlain = msgPlain.replace(/\s{2,}/g, " ");

        msgPlain = msgPlain.trim();

        function sanitizeSpeechText(value) {
            return String(value)
                .replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g, "")
                .replace(/[_@!]/g, " ");
        }

        var chatname = "";
        if (TTS.ttsSpeakChatname && data.chatname) {
            const name = data.chatname.toLowerCase();
            const username = typeof data.username === "string" ? data.username.trim().toLowerCase() : "";
            const alias = TTS.pronunciations?.names.get((username || name.trim()).replace(/^@/, ""));
            chatname = sanitizeSpeechText(alias || name);
        }

        // Speech language, not popup/UI language or the stream's country.
        var language = TTS.speechLang || (TTS.English ? "en" : "");
        var provider = TTS.TTSProvider || "system";
        if (provider === "system") {
            var systemVoice = TTS.voice;
            if (!systemVoice && TTS.voiceName && typeof TTS.findSystemVoice === "function") {
                systemVoice = TTS.findSystemVoice(TTS.voiceName, TTS.speechLang);
            }
            if (systemVoice && systemVoice.lang) language = systemVoice.lang;
        } else if (provider === "piper" && TTS.piperSettings) {
            language = TTS.piperSettings.voice || language;
        } else if (provider === "kokoro" && TTS.kokoroSettings) {
            var speaker = TTS.kokoroSettings.voiceName || "";
            language = ({a: "en", b: "en", e: "es", p: "pt", f: "fr", i: "it", h: "hi"})[speaker[0]] || language;
        } else if (provider === "edge" && TTS.edgeSettings) {
            language = TTS.edgeSettings.voice || language;
        } else if (provider === "supertonic" && TTS.supertonicLanguage && TTS.supertonicLanguage !== "na") {
            language = TTS.supertonicLanguage;
        } else if (TTS.compactVoices && /^[a-z]{2}-/.test(TTS.compactVoices[provider] || "")) {
            language = TTS.compactVoices[provider];
        } else if (provider === "google" && TTS.googleSettings) {
            var googleGiftVoice = String(TTS.googleSettings.voiceName || "").match(/^([a-z]{2,3}-(?:[a-z]{2}|[0-9]{3}))-/i);
            language = (googleGiftVoice && googleGiftVoice[1]) || TTS.googleSettings.lang || language;
        } else if (provider === "gemini" && TTS.geminiSettings) {
            language = TTS.geminiSettings.lang || language;
        } else if (provider === "speechify" && TTS.speechifySettings) {
            language = TTS.speechifySettings.language || language;
        } else if (provider === "espeak" && TTS.espeakSettings) {
            language = TTS.espeakSettings.voice || language;
        }
        language = String(language).toLowerCase().split(/[-_]/)[0];
        var words = !TTS.simpleGiftSpeech && {
            es: { says: " dice:", donated: " donó ", andSays: " y dice ", someone: "Alguien" },
            pt: { says: " diz:", donated: " doou ", andSays: " e diz ", someone: "Alguém" },
            en: TTS.English && { says: " says:", donated: " has donated ", andSays: " and says ", someone: "Someone" }
        }[language];
        var sender = chatname || (words && words.someone);
        var intro = sender ? sender + (words ? words.says : ".") : "";

        function speakChat(text, normalChat, prefix) {
            var options = {};
            if ((provider === "piper" || provider === "espeak") && chatname) {
                // Keep "Luis dice" together so the voice starts the message on its own.
                options.speechIntro = normalChat && words && language !== "en" ? intro : chatname;
            }
            // Ordinary subscriber chat carries a membership badge. Announcements carry an event.
            if (normalChat && !allow && !TTS.ttscommand && !data.event && !isDonation && !data.donoValue) {
                if (TTS.chatLimit || TTS.catchUp) options.chatLine = true;
                if (TTS.lowLatency && chatname) options.speechIntro = intro;
            }
            if (TTS.pronunciations && chatname && text.startsWith(chatname)) {
                text = chatname + TTS.pronounce(text.slice(chatname.length));
                options.pronounced = true;
            }
            if (!TTS.allowVoiceCommands && !data.vip && !data.mod && !data.host) {
                options.filterVoiceCommands = { name: chatname, prefix: normalChat ? intro : prefix };
            }
            TTS.speak(text, allow, options);
        }

        if (tikTokGift) {
            var giftName = typeof meta.giftName === "string" ? meta.giftName : "";
            var giftCount = Number(meta.tiktokGiftCount || meta.count || meta.repeatCount);
            var giftMatch = msgPlain.match(/^(?:sent\s+)?(.+?)\s*[x\u00d7]\s*(\d+)$/i);
            if (!giftName && giftMatch) giftName = giftMatch[1];
            if (!(giftCount > 0) && giftMatch) giftCount = Number(giftMatch[2]);
            if (!giftName && typeof data.title === "string") giftName = data.title;
            if (!giftName && !/^sent\s/i.test(msgPlain)) giftName = msgPlain;
            if (giftName) {
                giftName = sanitizeSpeechText(giftName).replace(/\s+/g, " ").trim();
                if (!(giftCount > 0) || !Number.isFinite(giftCount)) giftCount = 1;
                if (giftSpeechKey && !allow) {
                    giftSpeechKeys.forEach(function(key) {
                        TTS.completedTikTokGiftSpeech.set(key, { at: Date.now(), count: giftSpeechCount });
                    });
                    while (TTS.completedTikTokGiftSpeech.size > 2000) {
                        TTS.completedTikTokGiftSpeech.delete(TTS.completedTikTokGiftSpeech.keys().next().value);
                    }
                }
                var giftVerbs = {
                    en: "sent", es: "envi\u00f3", pt: "enviou", fr: "a envoy\u00e9",
                    de: "sendete", it: "ha inviato", nl: "stuurde", et: "saatis"
                };
                var giftVerb = TTS.simpleGiftSpeech || (language === "en" && !TTS.English) ? "" : giftVerbs[language];
                // Keep platform gift names intact; never guess translations from their IDs.
                var giftSpeech = (chatname ? chatname + (giftVerb ? " " : ". ") : "") +
                    (giftVerb ? giftVerb + " " : "") + giftCount + " " + giftName;
                if (!chatname && giftVerb) giftSpeech = giftSpeech.charAt(0).toUpperCase() + giftSpeech.slice(1);
                speakChat(giftSpeech);
                return;
            }
        }

        if (data.hasDonation) {
            var donoText = String(data.hasDonation);
            donoText = sanitizeSpeechText(donoText.toLowerCase());

            var donation = words ? sender + words.donated + donoText : (chatname ? chatname + ". " : "") + donoText;
            if (msgPlain) donation += words ? words.andSays : ". ";
            speakChat(donation + msgPlain, false, msgPlain ? donation : "");
        } else if (msgPlain) {
            speakChat(intro ? intro + " " + msgPlain : msgPlain, true);
        }
    } catch(e){
        console.error(e);
    }
};

/**
 * Initialize the Kokoro TTS system
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
TTS.isNewKokoroVoice = function(voice) {
    return /^(ef_dora|em_alex|em_santa|pf_dora|pm_alex|pm_santa)$/.test(voice || "");
};

// Standalone overlays load tts.js without the popup catalog. Only these
// built-in packs use the worker. Preserve classic Piper and custom hosts.
TTS.workerPiperVoices = new Set([
    "af_ZA-google-medium", "bg_BG-dimitar-medium", "bn_BD-google-medium", "ca_ES-upc_ona-medium",
    "cy_GB-bu_tts-medium", "el_GR-rapunzelina-medium", "et_EE-news-medium", "eu_ES-maider-medium",
    "fa_IR-amir-medium", "gu_IN-google-medium", "hu_HU-anna-medium", "kn_IN-google-medium",
    "lv_LV-aivars-medium", "mr_IN-google-medium", "pl_PL-gosia-medium", "si_LK-google-medium",
    "sk_SK-lili-medium", "sl_SI-artur-medium", "sq_AL-edon-medium", "ta_IN-google-medium",
    "te_IN-padmavathi-medium", "uk_UA-lada-medium", "ur_PK-fasih-medium", "uz_UZ-cv30fd02-medium"
]);

TTS.useNeuralWorker = function(provider, voice) {
    if (provider === "piper") return !window.SSN_PIPER_REMOTE_BASE && !window.ProperPiperRemoteBaseUrl &&
        !window.PIPER_REMOTE_BASE_URL && TTS.workerPiperVoices.has(voice || TTS.piperSettings.voice);
    // Spanish and Portuguese use the multilingual worker in the local desktop dock.
    // The older in-process Kokoro model does not contain these speakers.
    if (provider === "kokoro" && window.location.protocol === "file:" && (window.ninjafy || window.electronApi) &&
        TTS.isNewKokoroVoice(voice || TTS.kokoroSettings.voiceName)) return true;
    if (provider === "kokoro" && /^(ff_siwis|if_sara|im_nicola|hf_alpha|hf_beta|hm_omega|hm_psi)$/.test(voice || TTS.kokoroSettings.voiceName)) return true;
    if (provider === "kitten") return !!TTS.kittenSettings.model && TTS.kittenSettings.model !== "legacy";
    return provider === "kokoro" && (TTS.hostSpeech || TTS.savePhrases || TTS.learnPhrases || TTS.speechDiagnostics ||
        TTS.catchUp || TTS.lowLatency || TTS.kokoroCpuWorker || TTS.kokoroSettings.background || TTS.kokoroSettings.stream || TTS.kokoroSettings.dtype === "fp32");
};

TTS.cancelNeuralSpeech = function() {
    TTS.premiumSerial++;
    TTS.neuralActive = false;
    if (TTS.cancelAudioWait) TTS.cancelAudioWait();
    if (TTS.neuralClient) TTS.neuralClient.cancel();
};

TTS.preloadSpeech = async function(provider) {
    try {
        if (TTS.hostSpeech) {
            await TTS.loadSpeechBridge();
            if (TTS.hostSpeech && TTS.speech && TTS.TTSProvider === provider && !TTS.premiumQueueActive) {
                const { engine, model, voice } = TTS.neuralRequest("", provider);
                await window.SSNEdgeTts.synthesize("", { engine, model, voice, preload: true }, null, true);
            }
            return;
        }
        if (!window.SSNNeuralTTS) await import('./shared/tts/neural-client.js');
        if (TTS.hostSpeech || TTS.neuralActive || !TTS.speech || !TTS.lowLatency || TTS.disableTTS || TTS.paused || TTS.TTSProvider !== provider) return;
        if (!TTS.neuralClient) TTS.neuralClient = new window.SSNNeuralTTS.Client();
        await TTS.neuralClient.preload(TTS.neuralRequest("", provider));
    } catch (error) {
        // Normal dispatch retries on the next message.
        if (!TTS.neuralActive && !TTS.premiumQueueActive) TTS.neuralStatus = error.message;
    }
};

// Only render diagnostics on an explicitly selected page. Never display chat text.
TTS.showSpeechStats = function(enabled) {
    TTS.speechStats?.panel.remove();
    TTS.speechStats = null;
    if (!enabled || !document.body) return;
    const panel = document.createElement('aside');
    panel.id = 'tts-diagnostics';
    panel.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483647;max-width:calc(100vw - 16px);box-sizing:border-box;padding:10px;border-radius:6px;background:#15191ff2;color:white;text-align:left;font:13px/1.6 system-ui';
    const output = document.createElement('div');
    output.style.whiteSpace = 'pre-line';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    close.onclick = () => TTS.showSpeechStats(false);
    panel.append(output, close);
    if (!TTS.hostSpeech && (TTS.learnPhrases || TTS.savePhrases)) {
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.textContent = 'Clear saved speech';
        clear.onclick = async () => {
            try {
                await import('./shared/tts/neural-client.js');
                await window.SSNNeuralTTS.clearPhrases();
                clear.textContent = 'Cleared';
            } catch (_) { clear.textContent = 'Could not clear'; }
        };
        panel.append(clear);
    }
    document.body.append(panel);
    TTS.speechStats = { panel, output, count: 0, hits: 0, route: '', timing: '', load: '' };
    TTS.updateSpeechStats();
};

TTS.updateSpeechStats = function(result, first) {
    const stats = TTS.speechStats;
    if (!stats) return;
    if (result) {
        stats.count++;
        if (result.cached) stats.hits++;
        const name = [result.engine, result.voice].filter(x => typeof x === 'string').join(' ').slice(0, 80);
        stats.route = name + (result.cached ? (result.fromDisk ? ' / saved' : ' / cache') :
            result.device === 'webgpu' ? ' / GPU' : result.accelerator === 'native' ? ' / Native CPU' :
            result.device === 'wasm' ? ' / CPU' : '');
        stats.timing = '';
        if (!result.cached && result.generationMs > 0 && result.audioMs > 0) {
            stats.timing = 'Generate ' + Math.round(result.generationMs) + ' ms / ' +
                (result.audioMs / result.generationMs).toFixed(1) + 'x';
            if (result.gpuMs > 0) stats.timing += ' / GPU stage ' + Math.round(result.gpuMs) + ' ms';
            if (result.grouped) stats.timing += ' / grouped';
        }
        const bridge = window.ninjafy || window.electronApi;
        if (Number.isFinite(result.gpuUsage)) stats.load = 'NVIDIA load ' + result.gpuUsage + '%';
        else if (!TTS.hostSpeech && bridge?.ttsGpuUsage) {
            bridge.ttsGpuUsage().then(value => {
                if (stats !== TTS.speechStats) return;
                stats.load = Number.isFinite(value) ? 'NVIDIA load ' + value + '%' : '';
                TTS.updateSpeechStats();
            }).catch(() => {});
        }
    }
    if (first !== undefined) stats.first = 'First audio ' + Math.round(first) + ' ms';
    stats.output.textContent = [(TTS.hostSpeech ? 'SSApp' : 'Local') + ' / Queue ' + TTS.premiumQueueTTS.length +
        ' / Cache ' + stats.hits + '/' + stats.count, stats.route, stats.first, stats.timing, stats.load].filter(Boolean).join('\n');
};

TTS.neuralRequest = function(text, provider, options) {
    const settings = provider === "kokoro" ? TTS.kokoroSettings : provider === "kitten" ? TTS.kittenSettings :
        provider === "piper" ? { voice: TTS.piperSettings.voice, speed: TTS.piperSettings.speed, stream: true } :
        { voice: TTS.compactVoices && TTS.compactVoices[provider], stream: true };
    const stream = (!!settings.stream || TTS.lowLatency) && !TTS.neuroSyncEnabled;
    const request = {
        engine: provider, text: text, threads: TTS.lowLatency ? 4 : 1, model: settings.model || "nano",
        voice: TTS.getVoiceOverride(options) || settings.voiceName || settings.voice,
        speed: settings.speed || 1, device: settings.device || "auto", dtype: settings.dtype || "auto",
        mac: TTS.isMacBrowserKokoro(), stream: stream, playbackOnly: stream,
        savePhrases: !!TTS.savePhrases, playbackRate: TTS.chatRate || 1,
        learnPhrases: !!TTS.learnPhrases, intro: !!options?.speechIntro,
        silent: !!TTS.neuroSyncEnabled, volume: TTS.playbackVolume()
    };
    if (provider === "kokoro" && TTS.kokoroCpuWorker) request.device = "wasm";
    if (provider === 'supertonic') {
        request.voice = TTS.supertonicLanguage + '-' + (request.voice || 'F1');
        request.device = TTS.supertonicDevice;
        request.expressive = TTS.expressive;
        request.adaptive = TTS.adaptive;
    }
    if (stream && TTS.lowLatency && options && options.speechIntro) {
        let intro = TTS.cleanPunctuation(options.speechIntro);
        if (TTS.replaceURLInLink) intro = TTS.replaceURLsWithSubstring(intro, "Link");
        const message = text.slice(intro.length).trim();
        if (intro && text.startsWith(intro + " ") && /[.:]$/.test(intro) && message &&
            intro.length <= 96 && message.length <= 96 && /[\p{L}\p{N}]/u.test(message)) {
            request.parts = [intro, message];
        }
    }
    return request;
};

TTS.prepareQueuedSpeech = function() {
    const next = TTS.premiumQueueTTS[0], provider = TTS.TTSProvider;
    if (!next || !next.text || !TTS.neuralClient || !TTS.neuralClient.prepare || TTS.paused || TTS.disableTTS) return;
    if (!TTS.useNeuralWorker(provider, TTS.getVoiceOverride(next.options)) &&
        !Object.prototype.hasOwnProperty.call(TTS.compactVoices || {}, provider)) return;
    // Leave the queue untouched. Normal dispatch still checks the active voice and permissions.
    TTS.neuralClient.prepare(TTS.neuralRequest(next.text, provider, next.options));
};

TTS.neuralSpeech = async function(text, provider, options) {
    if (TTS.hostSpeech) return TTS.ssappSpeech(text, options, TTS.neuralRequest(text, provider, options));
    var serial = ++TTS.premiumSerial;
    var failure = null;
    let playbackStarted = false;
    TTS.premiumQueueActive = true;
    TTS.neuralActive = true;
    try {
        if (!window.SSNNeuralTTS) await import('./shared/tts/neural-client.js');
        if (serial !== TTS.premiumSerial) return;
        if (!TTS.neuralClient) TTS.neuralClient = new window.SSNNeuralTTS.Client();
        const unlock = !TTS.neuroSyncEnabled && TTS.dockAudioButton();
        if (unlock && TTS.audioContext && TTS.audioContext.state === "suspended") {
            const ready = await TTS.waitForGesture(unlock);
            if (serial !== TTS.premiumSerial) return;
            if (!ready) throw new Error("Audio playback failed");
        }
        let started = performance.now();
        var result = await TTS.neuralClient.speak(TTS.neuralRequest(text, provider, options), {
            pitchShift: TTS.pitchShift,
            audioContext: TTS.isSafari() && TTS.audioContext?.state === 'running' ? TTS.audioContext : null,
            onPart: TTS.speechStats ? result => TTS.updateSpeechStats(result) : null,
            onReady: function() { if (serial === TTS.premiumSerial) TTS.prepareQueuedSpeech(); },
            onProgress: function(progress) {
                if (serial !== TTS.premiumSerial) return;
                TTS.neuralStatus = progress.message || "";
                var button = document.getElementById("tts");
                if (button && progress.message) {
                    button.title = progress.message;
                    button.setAttribute("aria-label", progress.message);
                }
                if (progress.device) { TTS.kokoroDevice = progress.device; TTS.kokoroDtype = progress.dtype; }
            },
            onStart: function() {
                if (serial !== TTS.premiumSerial) return;
                if (TTS.speechStats && started !== null) TTS.updateSpeechStats(null, performance.now() - started);
                started = null;
                playbackStarted = true;
                if (options && typeof options.onPlaybackStart === "function") options.onPlaybackStart();
                TTS.updateButtonState('speaking');
            }
        });
        if (serial !== TTS.premiumSerial) return;
        if (TTS.neuroSyncEnabled) await TTS.sendToNeuroSync(result.blob, { isKokoroAudio: provider === "kokoro" });
        TTS.neuralStatus = "Ready";
    } catch (error) {
        if (serial === TTS.premiumSerial) {
            // Retry a blocked worker on the page only before the first audio chunk.
            if (provider === "kokoro" && TTS.kokoroCpuWorker && !playbackStarted) {
                TTS.preferKokoroCpuWorker = TTS.kokoroCpuWorker = false;
                TTS.neuralActive = false;
                return TTS.kokoroTTS(text, options);
            }
            failure = TTS.reportSpeechError(error, error.message);
            console.error("Background TTS:", error);
        }
    } finally {
        if (serial === TTS.premiumSerial) {
            TTS.neuralActive = false;
            TTS.finishedAudio();
            if (!TTS.premiumQueueActive) {
                TTS.updateButtonState(TTS.speech ? 'on' : 'off');
                var button = document.getElementById("tts");
                if (button && failure) { button.title = failure; button.setAttribute("aria-label", failure); }
            }
        }
    }
};

TTS.initKokoro = async function(voice) {
    if (window.location.protocol === "moz-extension:") throw new Error("This voice engine is not included in the Firefox extension. Select eSpeak, System TTS or a TTS service.");
    if ((window.ninjafy || window.electronApi) && !TTS.isNewKokoroVoice(voice || TTS.kokoroSettings.voiceName)) {
        return true; // Electron already handles existing voices
    }
    if (TTS.kokoroDownloadInProgress) return TTS.kokoroDownloadInProgress;
    if (TTS.kokoroTtsInstance) return true;

    TTS.kokoroDownloadInProgress = (async function() {
      try {
        const kokoroAssets = TTS.getKokoroAssets();
        window.SSN_KOKORO_REMOTE_HOST = kokoroAssets.getRemoteHost();

        let bundle = './thirdparty/kokoro-bundle.es.js';
        if (location.protocol === 'chrome-extension:') bundle = './thirdparty/kokoro-bundle.es.ext.js';
        const module = await import(bundle);

        TTS.KokoroTTS = module.KokoroTTS;
        TTS.TextSplitterStream = module.TextSplitterStream;
        const detectWebGPU = module.detectWebGPU;
        const webgpuAvailable = await detectWebGPU();
        const preferredDevice = TTS.getKokoroDefaultDevice(webgpuAvailable);
        const attempts = TTS.getKokoroDeviceAttempts(preferredDevice, webgpuAvailable);
        let lastError = null;

        for (let i = 0; i < attempts.length; i++) {
            const device = attempts[i];
            try {
                const dtype = TTS.getKokoroDtype(device, kokoroAssets);
                // Decide here so a failed automatic WebGPU attempt also moves CPU work off the page.
                if (device === "wasm" && dtype === "q8" && TTS.preferKokoroCpuWorker && !TTS.neuroSyncEnabled) {
                    TTS.kokoroCpuWorker = true;
                    return true;
                }
                TTS.kokoroDevice = device;
                TTS.kokoroDtype = dtype;
                console.log("[TTS Kokoro] Initializing with device=" + device + " dtype=" + dtype);
                TTS.kokoroTtsInstance = await TTS.KokoroTTS.from_pretrained(
                    kokoroAssets.modelId,
                    {
                        dtype: dtype,
                        device: device,
                        progress_callback: TTS.logKokoroProgress
                    }
                );
                break;
            } catch (error) {
                lastError = error;
                console.error('Failed to initialize Kokoro on', device, error);
            }
        }

        if (!TTS.kokoroTtsInstance) {
            throw lastError || new Error("Unable to initialize Kokoro TTS");
        }

        return true;
      } catch (error) {
        TTS.kokoroLoadError = error;
        console.error('Failed to initialize Kokoro:', error);
        return false;
      } finally {
        TTS.kokoroDownloadInProgress = null;
      }
    })();

    return TTS.kokoroDownloadInProgress;
};

/**
 * ElevenLabs TTS implementation
 * @param {string} tts - Text to speak
 */
TTS.ElevenLabsTTS = async function(tts, options) {
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    try {
        const voiceid = TTS.getVoiceOverride(options) || TTS.elevenLabsSettings.voiceName || "VR6AewLTigWG4xSOukaG";
        const url = "https://api.elevenlabs.io/v1/text-to-speech/" + voiceid + "/stream?optimize_streaming_latency=" + TTS.elevenLabsSettings.latency;

        var data = {
            text: tts,
            model_id: TTS.elevenLabsSettings.model,
            voice_settings: {
                stability: TTS.elevenLabsSettings.stability,
                similarity_boost: TTS.elevenLabsSettings.similarity,
                style: TTS.elevenLabsSettings.style,
                use_speaker_boost: TTS.elevenLabsSettings.speakerBoost,
                speed: TTS.elevenLabsSettings.speakingRate
            }
        };

        const response = await fetch(url, {
            headers: {
                "content-type": "application/json",
                "xi-api-key": TTS.ElevenLabsKey,
                accept: "audio/*"
            },
            body: JSON.stringify(data),
            method: "POST"
        });

        if (!response.ok) {
            throw new Error("ElevenLabs request failed with HTTP " + response.status);
        }

        const audioBlob = await response.blob();
        if (!audioBlob || !audioBlob.size) {
            throw new Error("ElevenLabs returned an empty audio response");
        }

        if (premiumSerial !== TTS.premiumSerial) {
            return; // skipped while the audio was being fetched
        }

        if (TTS.neuroSyncEnabled) {
            await TTS.sendToNeuroSync(audioBlob);
        } else {
            const played = await TTS.playAudioBlobAndWait(audioBlob);
            if (!played) {
                console.warn("ElevenLabs audio could not be played.");
            }
        }
    } catch (error) {
        console.error("ElevenLabs TTS error:", error);
    } finally {
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
    }
};

// Fish Audio uses the same queued blob playback and skip guards as ElevenLabs.
TTS.fishTTS = async function(tts, options) {
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
        const voice = TTS.getVoiceOverride(options) || TTS.fishSettings.voice;
        const bridge = TTS.fishSettings.endpoint;
        const data = bridge
            ? { input: tts, voice: voice || "", model: TTS.fishSettings.model, response_format: "mp3", speed: TTS.fishSettings.speed }
            : { text: tts, format: "mp3", prosody: { speed: TTS.fishSettings.speed } };
        if (!bridge && voice) data.reference_id = voice;
        const headers = { "Content-Type": "application/json", "Accept": "audio/mpeg" };
        if (TTS.FishAPIKey) headers.Authorization = "Bearer " + TTS.FishAPIKey;
        if (!bridge) headers.model = TTS.fishSettings.model;
        const response = await fetch(bridge || "https://api.fish.audio/v1/tts", {
            method: "POST",
            headers: headers,
            body: JSON.stringify(data),
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error("Fish Audio request failed with HTTP " + response.status);
        }

        const audioBlob = await response.blob();
        if (!audioBlob || !audioBlob.size) {
            throw new Error("Fish Audio returned an empty audio response");
        }

        if (premiumSerial !== TTS.premiumSerial) {
            return; // skipped while the audio was being fetched
        }

        if (TTS.neuroSyncEnabled) {
            await TTS.sendToNeuroSync(audioBlob);
        } else {
            const played = await TTS.playAudioBlobAndWait(audioBlob);
            if (!played) {
                console.warn("Fish Audio could not be played.");
            }
        }
    } catch (error) {
        console.error("Fish Audio TTS error:", error);
    } finally {
        clearTimeout(timeout);
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
    }
};

TTS.needsSystemFallback = function(options) {
    if (!TTS.systemFallbackVoice || TTS.getVoiceOverride(options) || TTS.findSystemVoice(TTS.voiceName, TTS.speechLang)) return false;
    return !window.speechSynthesis?.getVoices().some(voice => TTS.systemVoiceLanguageRank(voice, TTS.speechLang) < 2);
};

TTS.speakSystemFallback = function(text, options, voice) {
    TTS.lastDesktopSystemTts = { voice: "eSpeak", lang: TTS.speechLang || "en", fallback: true };
    return TTS.espeakTTS(text, {
        ...TTS.normalizeSpeakOptions(options), voice,
        espeakSpeed: Math.max(80, Math.min(450, 140 * (Number(TTS.rate) || 1))),
        espeakPitch: Math.max(0, Math.min(99, 50 * TTS.pitch))
    });
};

TTS.desktopSystemTTS = async function(text, options) {
    // Chromium on Linux can expose Web Speech without any usable system voices.
    if (/Linux/i.test(navigator.platform || "") && !window.speechSynthesis?.getVoices().length) {
        return TTS.speakSystemFallback(text, options, TTS.systemFallbackVoice || TTS.speechLang || "en");
    }
    // Once Windows confirms the voice is missing, skip generating unused audio for every line.
    if (TTS.lastDesktopSystemTts?.fallback && TTS.lastDesktopSystemTts.lang === TTS.speechLang &&
        TTS.needsSystemFallback(options)) {
        return TTS.speakSystemFallback(text, options, TTS.systemFallbackVoice);
    }
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    if (TTS.systemFallbackVoice) TTS.localPlaybackSerial = premiumSerial;
    try {
        const bridge = TTS.getDesktopSystemTtsBridge();
        if (!bridge) throw new Error("Desktop System TTS bridge is unavailable");
        const voiceOverride = TTS.getVoiceOverride(options);
        const response = await bridge.systemTts(text, {
            voice: voiceOverride || TTS.voiceName || (TTS.voice && TTS.voice.name) || "",
            lang: TTS.speechLang,
            rate: TTS.rate,
            pitch: TTS.pitch
        });
        if (premiumSerial !== TTS.premiumSerial) return;
        TTS.lastDesktopSystemTts = {
            voice: response?.voice || "",
            lang: response?.lang || ""
        };
        // Windows can return its default voice when the requested language isn't installed.
        if (TTS.systemFallbackVoice && response?.lang && !voiceOverride &&
            TTS.systemVoiceLanguageRank(response, TTS.speechLang) === 2) {
            const named = TTS.findSystemVoice(TTS.voiceName, TTS.speechLang);
            if (!named || TTS.systemVoiceLanguageRank(named, TTS.speechLang) < 2) {
                return TTS.webSystemTTS(text, options, true);
            }
        }
        const wavBuffer = response?.wavBuffer || response;
        if (TTS.neuroSyncEnabled) {
            try {
                await TTS.sendToNeuroSync(new Blob([wavBuffer], { type: "audio/wav" }));
            } catch (error) {
                console.error("NeuroSync error:", error);
            } finally {
                if (premiumSerial === TTS.premiumSerial) TTS.finishedAudio();
            }
            return;
        }
        await TTS.playAudioBlob(new Blob([wavBuffer], { type: "audio/wav" }), undefined, premiumSerial);
        if (premiumSerial !== TTS.premiumSerial) return;
        TTS.updateButtonState("speaking");
    } catch (error) {
        if (premiumSerial !== TTS.premiumSerial) return;
        console.error("Desktop System TTS failed; falling back to Web Speech:", error);
        TTS.webSystemTTS(text, options, true);
    }
};

TTS.pcm16ToWav = function(pcmBytes, sampleRate = 24000, numChannels = 1) {
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataLength = pcmBytes.length;
    const buffer = new ArrayBuffer(44);
    const view = new DataView(buffer);
    
    const writeString = (offset, str) => {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    };
    
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // Audio format PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bytesPerSample * 8, true);
    writeString(36, 'data');
    view.setUint32(40, dataLength, true);
    
    return new Blob([view.buffer, pcmBytes], { type: "audio/wav" });
};

TTS.buildGeminiTtsText = function(tts) {
    const style = (TTS.geminiSettings.style || "").trim();
    if (!style) {
        return tts;
    }
    return style + "\n\n" + tts;
};

TTS.escapeSSML = function(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
};

/**
 * Google Cloud TTS implementation
 * @param {string} tts - Text to speak
 */
TTS.googleTTS = function(tts, options) {
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;

    try {
        const url = "https://texttospeech.googleapis.com/v1beta1/text:synthesize?key=" + TTS.GoogleAPIKey;
        
        // A named voice determines its language, even when the link has a different language setting.
        let languageCode = TTS.googleSettings.lang || TTS.speechLang;
        const voiceName = TTS.getVoiceOverride(options) || TTS.googleSettings.voiceName ||
            (TTS.googleSettings.lang ? undefined : "en-GB-Standard-A");
        const voiceMatch = voiceName && voiceName.match(/^([a-z]{2,3}-(?:[a-z]{2}|[0-9]{3}))-/i);
        if (voiceMatch) {
            languageCode = voiceMatch[1];
        }
        
        var data = {
            input: {
                text: tts
            },
            voice: {
                languageCode: languageCode,
                name: voiceName,
                ssmlGender: TTS.voiceGender ? TTS.voiceGender.toUpperCase() : "FEMALE"
            },
            audioConfig: {
                audioEncoding: "MP3"
            }
        };

        // Synchronous Chirp 3 HD takes pitch through SSML instead of audioConfig.
        if (/-Chirp3-HD-/i.test(voiceName || "")) {
            data.audioConfig.speakingRate = Math.max(0.25, Math.min(2, Number(TTS.googleSettings.rate) || 1));
            const pitch = TTS.googleSettings.pitch;
            if (Number.isFinite(pitch) && pitch) {
                const signed = (pitch > 0 ? '+' : '') + pitch;
                data.input = { ssml: '<speak><prosody pitch="' + signed + 'st">' + TTS.escapeSSML(tts) + '</prosody></speak>' };
            }
        } else {
            data.audioConfig.speakingRate = TTS.googleSettings.rate;
            data.audioConfig.pitch = TTS.googleSettings.pitch;
        }

        if (TTS.googleSettings.audioProfile) {
            data.audioConfig.effectsProfileId = [TTS.googleSettings.audioProfile];
        } else {
            data.audioConfig.effectsProfileId = ['handset-class-device'];
        }

        const otherparam = {
            headers: {
                "content-type": "application/json; charset=UTF-8"
            },
            body: JSON.stringify(data),
            method: "POST"
        };

        fetch(url, otherparam)
            .then(response => {
                if (!response.ok) throw new Error('Google TTS request failed with HTTP ' + response.status);
                return response.json();
            })
            .then(async res => {
                if (premiumSerial !== TTS.premiumSerial) {
                    return; // skipped while the audio was being fetched
                }

                if (!res.audioContent) throw new Error('Google TTS returned no audio');

                // Send to NeuroSync in parallel
                if (TTS.neuroSyncEnabled) {
                  // Convert base64 to blob
                  const byteCharacters = atob(res.audioContent);
                  const byteNumbers = new Array(byteCharacters.length);
                  for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                  }
                  const byteArray = new Uint8Array(byteNumbers);
                  const audioBlob = new Blob([byteArray], {type: 'audio/mp3'});
                  
                  // Send to NeuroSync
                  TTS.sendToNeuroSync(audioBlob).then(result => {
                    if (result && result.blendshapes) {
                      // Do something with the blendshapes
                      //console.log(`Received ${result.blendshapes.length} blendshape frames`);
                    }
                  }).catch(err => {
                    console.error("NeuroSync error:", err);
                  });
                  TTS.finishedAudio();
                  return;
                }
                
                if (!TTS.audio) {
                    TTS.audio = document.createElement("audio");
                    TTS.audio.onended = TTS.finishedAudio;
                }
                TTS.audio.src = "data:audio/mp3;base64," + res.audioContent;
                
                TTS.applyVolume(TTS.audio);
                try {
                    if (TTS.audioContext && TTS.audioContext.state === 'suspended') {
                        await TTS.audioContext.resume();
                    }
                    if (premiumSerial !== TTS.premiumSerial) return;
                    await TTS.audio.play();
                } catch (e) {
                    if (premiumSerial === TTS.premiumSerial) {
                        TTS.finishedAudio();
                    }
                    console.error("REMEMBER TO CLICK THE PAGE FIRST - audio won't play until you do");
                }
            })
            .catch(error => {
                if (premiumSerial === TTS.premiumSerial) {
                    TTS.finishedAudio();
                }
                console.error(error);
            });
    } catch (e) {
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
    }
};

/**
 * Gemini TTS implementation (Generative Language API)
 * @param {string} tts - Text to speak
 */
TTS.geminiTTS = async function(tts, options) {
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    const model = TTS.geminiSettings.model || "gemini-2.5-flash-preview-tts";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const payload = {
        model,
        contents: [{ parts: [{ text: TTS.buildGeminiTtsText(tts) }]}],
        generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
                ...(TTS.geminiSettings.lang && { languageCode: TTS.geminiSettings.lang }),
                voiceConfig: {
                    prebuiltVoiceConfig: {
                        voiceName: TTS.getVoiceOverride(options) || TTS.geminiSettings.voice || "Kore"
                    }
                }
            }
        }
    };

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "content-type": "application/json; charset=UTF-8",
                "x-goog-api-key": TTS.GeminiAPIKey
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Gemini TTS HTTP ${response.status} ${response.statusText}`);
        }

        const json = await response.json();
        const inlinePart = json?.candidates?.[0]?.content?.parts?.find(p => p.inlineData && p.inlineData.data);
        const base64Audio = inlinePart?.inlineData?.data;
        const mimeType = inlinePart?.inlineData?.mimeType || "";
        if (!base64Audio) {
            throw new Error("No audio content returned from Gemini");
        }

        const pcmBytes = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
        const wavBlob = mimeType && mimeType.includes("wav")
            ? new Blob([pcmBytes], { type: mimeType })
            : TTS.pcm16ToWav(pcmBytes, TTS.geminiSettings.sampleRate || 24000, 1);

        if (premiumSerial !== TTS.premiumSerial) {
            return; // skipped while the audio was being fetched
        }

        if (!TTS.audio) {
            TTS.audio = document.createElement("audio");
            TTS.audio.onended = TTS.finishedAudio;
        }

        const audioUrl = URL.createObjectURL(wavBlob);
        TTS.setAudioSource(audioUrl, true);
        TTS.applyVolume(TTS.audio);

        try {
            if (TTS.audioContext && TTS.audioContext.state === 'suspended') {
                await TTS.audioContext.resume();
            }
            if (premiumSerial !== TTS.premiumSerial) return;
            await TTS.audio.play();
        } catch (e) {
            if (premiumSerial === TTS.premiumSerial) {
                TTS.finishedAudio();
            }
            console.error("REMEMBER TO CLICK THE PAGE FIRST - audio won't play until you do");
        }
    } catch (error) {
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
        console.error("Gemini TTS error:", error);
    }
};

/**
 * Speechify TTS implementation
 * @param {string} tts - Text to speak
 */
TTS.SpeechifyTTS = function(tts, options) {
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    try {
        const url = "https://api.speechify.ai/v1/audio/speech";
        // Speechify uses SSML percentage adjustments, not a top-level speed field.
        const speed = Math.max(0.5, Math.min(3, parseFloat(TTS.speechifySettings.speed) || 1));
        const rate = Math.round((speed - 1) * 100);
        const escapedText = TTS.escapeSSML(tts);
        const percent = Math.round((Math.pow(2, (TTS.speechifySettings.pitchShift || 0) / 12) - 1) * 100);
        const pitch = percent ? ' pitch="' + (percent > 0 ? '+' : '') + percent + '%"' : '';
        const input = '<speak><prosody rate="' + (rate >= 0 ? '+' : '') + rate + '%"' + pitch + '>' + escapedText + '</prosody></speak>';
        let model = TTS.speechifySettings.model;
        const data = {
            input: input,
            voice_id: TTS.getVoiceOverride(options) || TTS.speechifySettings.voiceName || "henry",
            model: model,
            audio_format: "mp3",
            language: TTS.speechifySettings.language
        };
        
        const otherparam = {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${TTS.SpeechifyAPIKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        };
        
        fetch(url, otherparam)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(async json => {
                if (premiumSerial !== TTS.premiumSerial) {
                    return; // skipped while the audio was being fetched
                }
                if (!json.audio_data) {
                    TTS.finishedAudio();
                    throw new Error("No audio data in JSON response");
                }
                try {
                    if (!TTS.audio) {
                        TTS.audio = document.createElement("audio");
                        TTS.audio.onended = TTS.finishedAudio;
                    }
                    TTS.audio.src = "data:audio/mp3;base64," + json.audio_data;
                    TTS.applyVolume(TTS.audio);
                    if (TTS.audioContext.state === 'suspended') {
                        await TTS.audioContext.resume();
                    }
                    if (premiumSerial !== TTS.premiumSerial) return;
                    TTS.audio.play().catch(err => {
                        console.error("Audio play failed, user interaction required", err);
                        if (premiumSerial === TTS.premiumSerial) {
                            TTS.finishedAudio();
                        }
                    });
                } catch (e) {
                    console.error(e);
                    if (premiumSerial === TTS.premiumSerial) {
                        TTS.finishedAudio();
                    }
                    console.error("REMEMBER TO CLICK THE PAGE FIRST - audio won't play until you do");
                }
            })
            .catch(error => {
                if (premiumSerial === TTS.premiumSerial) {
                    TTS.finishedAudio();
                }
                console.error("Error with Speechify TTS:", error);
            });
    } catch (e) {
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
        console.error("Error in SpeechifyTTS function:", e);
    }
};

// Local, temporary recordings of short phrases. Never persist chat text or combine
// different voices, pronunciation, rates or sender prefixes. Volume is applied on playback.
TTS.shortAudio = new Map();
TTS.shortAudioBytes = 0;
TTS.phraseKey = function(engine, text, settings) {
    if (!text || text.length > 96) return "";
    return JSON.stringify([engine, text, settings]);
};
TTS.recallAudio = function(key) {
    const audio = key && TTS.shortAudio.get(key);
    if (audio) {
        TTS.shortAudio.delete(key);
        TTS.shortAudio.set(key, audio);
    }
    return audio;
};
TTS.rememberAudio = function(key, audio) {
    const size = audio && (audio.size || audio.byteLength);
    if (!key || !(size > 44) || size > 512 * 1024 || TTS.shortAudio.has(key)) return;
    while (TTS.shortAudio.size >= 96 || TTS.shortAudioBytes + size > 4 * 1024 * 1024) {
        const oldest = TTS.shortAudio.keys().next().value;
        const previous = TTS.shortAudio.get(oldest);
        TTS.shortAudioBytes -= previous.size || previous.byteLength;
        TTS.shortAudio.delete(oldest);
    }
    TTS.shortAudio.set(key, audio);
    TTS.shortAudioBytes += size;
};

// Generate in SSApp and play in this overlay through the existing speech queue.
TTS.loadSpeechBridge = function() {
    if (!TTS.edgeClientPromise) {
        TTS.edgeClientPromise = new Promise(function(resolve, reject) {
            const script = document.createElement('script');
            script.src = new URL('./shared/tts/edge-client.js', TTS.edgeClientBaseUrl || location.href).href;
            script.onload = resolve;
            script.onerror = function() {
                script.remove();
                TTS.edgeClientPromise = null;
                reject(new Error('Could not load SSApp speech support.'));
            };
            document.head.appendChild(script);
        });
    }
    return TTS.edgeClientPromise;
};

TTS.edgeTTS = function(text, options) {
    return TTS.ssappSpeech(text, options);
};

TTS.ssappSpeech = async function(text, options, hosted) {
    TTS.premiumQueueActive = true;
    const serial = ++TTS.premiumSerial;
    if (!TTS.audio) TTS.audio = document.createElement('audio');
    const controller = new AbortController();
    TTS.edgeRequest = controller;
    try {
        const baseSettings = hosted ? {
            engine: hosted.engine, model: hosted.model, voice: hosted.voice, speed: hosted.speed, savePhrases: hosted.savePhrases,
            learnPhrases: hosted.learnPhrases, expressive: hosted.expressive, adaptive: hosted.adaptive,
            intro: hosted.intro, diagnostics: !!TTS.speechStats
        } :
            Object.assign({}, TTS.edgeSettings, { voice: TTS.getVoiceOverride(options) || TTS.edgeSettings.voice });
        const started = performance.now();
        let parts = hosted?.parts || [text];
        let introParts = 1;
        const getPart = async function(index) {
            const text = parts[index];
            const settings = baseSettings.intro && index >= introParts ? { ...baseSettings, intro: false } : baseSettings;
            const key = TTS.phraseKey(hosted ? 'ssapp-local' : 'edge', text, settings);
            let blob = TTS.recallAudio(key);
            let stats = blob && hosted ? { engine: hosted.engine, voice: hosted.voice, cached: true } : null;
            if (!blob) {
                const bridge = window.ninjafy || window.electronApi;
                let result;
                if (!hosted && bridge && typeof bridge.edgeTts === 'function') result = await bridge.edgeTts(text, settings);
                else {
                    await TTS.loadSpeechBridge();
                    if (serial !== TTS.premiumSerial) return;
                    result = await window.SSNEdgeTts.synthesize(text, settings, controller.signal, !!hosted);
                }
                if (serial !== TTS.premiumSerial) return;
                if (hosted) {
                    stats = result.stats || { engine: hosted.engine, voice: hosted.voice };
                    if (hosted.adaptive && !stats.cached && stats.engine === 'supertonic') TTS.hostGrouping = !!stats.groupNext;
                }
                const raw = atob(result.audio);
                const bytes = new Uint8Array(raw.length);
                for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
                if (hosted && (bytes.length <= 44 || raw.slice(0, 4) !== 'RIFF' || raw.slice(8, 12) !== 'WAVE' ||
                    new DataView(bytes.buffer).getUint32(4, true) !== bytes.length - 8)) throw new Error('Incomplete SSApp audio.');
                blob = new Blob([bytes], { type: hosted ? 'audio/wav' : 'audio/mpeg' });
                if (hosted?.learnPhrases && !settings.intro && text.length <= 40 && result.target) {
                    blob.ttsReceipt = { target: result.target, plays: 0 };
                }
                if (stats?.missingPack) return { key: '', blob, stats };
            }
            return { key, blob, stats };
        };
        if (hosted?.engine === 'supertonic' && TTS.lowLatency && text.length <= 1000) {
            // Start playing the first sentence while SSApp generates the next one.
            const { splitText, groupSentences } = await import('./shared/tts/pcm.js');
            if (serial !== TTS.premiumSerial) return;
            const split = lines => {
                const sentences = lines.flatMap(part => splitText(part, 120)).filter(part => /[\p{L}\p{N}]/u.test(part));
                if (!sentences.length) return lines;
                return hosted.adaptive && TTS.hostGrouping ? groupSentences(sentences) : sentences;
            };
            if (hosted.parts && hosted.learnPhrases) {
                // Adaptive grouping must not join a sender to a phrase we can learn.
                const intro = split([parts[0]]);
                introParts = intro.length;
                parts = intro.concat(split(parts.slice(1)));
            } else {
                parts = split(parts);
                introParts = parts.length;
            }
        }
        let next = getPart(0);
        for (let i = 0; i < parts.length; i++) {
            const audio = await next;
            if (serial !== TTS.premiumSerial) return;
            // Request the body as the sender plays. Skip and clear abort both parts.
            if (i + 1 < parts.length) {
                next = getPart(i + 1);
                next.catch(function() {});
            }
            if (TTS.speechStats && audio.stats) {
                TTS.updateSpeechStats(audio.stats);
                if (!i) TTS.audio.addEventListener('playing', () => {
                    if (serial === TTS.premiumSerial) TTS.updateSpeechStats(null, performance.now() - started);
                }, { once: true, signal: controller.signal });
            }
            if (!await TTS.playAudioBlobAndWait(audio.blob, true)) throw new Error('SSApp speech audio could not play.');
            if (serial !== TTS.premiumSerial) return;
            const receipt = audio.blob.ttsReceipt;
            if (receipt && ++receipt.plays === 3) window.SSNEdgeTts.repeated?.(receipt.target);
            TTS.rememberAudio(audio.key, audio.blob);
        }
        if (hosted) TTS.neuralStatus = 'Ready';
        else TTS.lastEdgeError = '';
    } catch (error) {
        if (serial !== TTS.premiumSerial) return;
        if (hosted) {
            TTS.neuralStatus = error.message || 'SSApp speech failed.';
            const button = document.getElementById('tts');
            if (button) button.title = TTS.neuralStatus;
            console.error('[SSApp speech]', TTS.neuralStatus);
            return;
        }
        TTS.lastEdgeError = error.message || 'Edge Natural failed.';
        console.error('[Edge Natural]', TTS.lastEdgeError);
    } finally {
        if (hosted) controller.abort();
        if (TTS.edgeRequest === controller) TTS.edgeRequest = null;
        if (serial === TTS.premiumSerial) TTS.finishedAudio();
    }
};

// Prepare only the head of the queue while a bundled desktop voice is playing.
// Keep the promise on that item. Skipping, clearing or displacing it cannot play audio.
TTS.prepareDesktopKokoro = function(settled) {
    const next = TTS.premiumQueueTTS[0];
    if (!next || (settled && next !== settled) || next.preparedKokoro ||
        TTS.playingDesktopKokoro !== TTS.premiumSerial ||
        TTS.TTSProvider !== "kokoro" || !TTS.premiumQueueActive || TTS.paused || TTS.disableTTS ||
        TTS.neuroSyncEnabled || !TTS.audio || TTS.audio.paused || (!next.allow && !TTS.speech)) return;
    const voice = TTS.getVoiceOverride(next.options);
    if (TTS.useNeuralWorker("kokoro", voice) || TTS.isNewKokoroVoice(voice || TTS.kokoroSettings.voiceName)) return;
    const settings = voice ? { ...TTS.kokoroSettings, voiceName: voice } : TTS.kokoroSettings;
    const key = TTS.phraseKey('desktop-kokoro', next.text, settings);
    // Longer lines belong only to this queue entry. Never add them to the phrase cache.
    if (key) {
        if (TTS.shortAudio.has(key)) return;
    } else {
        if (!next.text || !TTS.kokoroPrepareLimit || next.text.length > TTS.kokoroPrepareLimit) return;
        // The fallback engine cannot interrupt generation. Let quick skips and
        // bursts settle before preparing a longer line on either engine.
        if (!settled) {
            clearTimeout(TTS.kokoroPrepareTimer);
            TTS.kokoroPrepareTimer = setTimeout(() => TTS.prepareDesktopKokoro(next), 350);
            return;
        }
    }
    const bridge = window.ninjafy || window.electronApi;
    // A busy desktop or a failed preparation falls back to the usual call at playback.
    const audio = async () => bridge.tts(next.text, { ...settings, prepareIfIdle: true });
    next.preparedKokoro = {
        text: next.text,
        settings: JSON.stringify(settings),
        audio: audio().catch(() => null)
    };
};

/**
 * Kokoro TTS implementation
 * @param {string} text - Text to speak
 */
TTS.kokoroTTS = async function(text, options, preparedKokoro) {
  if (TTS.useNeuralWorker("kokoro", TTS.getVoiceOverride(options))) return TTS.neuralSpeech(text, "kokoro", options);
  TTS.premiumQueueActive = true;
  const premiumSerial = ++TTS.premiumSerial;
  const voiceOverride = TTS.getVoiceOverride(options);
  try {
    if ((window.ninjafy || window.electronApi) && !TTS.isNewKokoroVoice(voiceOverride || TTS.kokoroSettings.voiceName)) {
      try {
        if (!TTS.neuroSyncEnabled) TTS.localPlaybackSerial = premiumSerial;
        let ninjafy = window.ninjafy || window.electronApi;
        const kokoroSettings = voiceOverride
          ? { ...TTS.kokoroSettings, voiceName: voiceOverride }
          : TTS.kokoroSettings;
        const key = TTS.phraseKey('desktop-kokoro', text, kokoroSettings);
        let audioBlob = TTS.recallAudio(key);
        if (!audioBlob) {
          // Normal dispatch still decides permissions, pronunciations, voice and speed.
          let wavBuffer;
          if (preparedKokoro && preparedKokoro.text === text &&
              preparedKokoro.settings === JSON.stringify(kokoroSettings)) {
            wavBuffer = await preparedKokoro.audio;
            if (premiumSerial !== TTS.premiumSerial) return;
          }
          if (!wavBuffer) wavBuffer = await ninjafy.tts(text, kokoroSettings);
          audioBlob = new Blob([wavBuffer], { type: 'audio/wav' });
          TTS.rememberAudio(key, audioBlob);
        }

        if (premiumSerial !== TTS.premiumSerial) {
          return; // skipped while the audio was being generated
        }

        if (TTS.neuroSyncEnabled) {
          TTS.sendToNeuroSync(audioBlob, {
            isKokoroAudio: true,
            onProgress: (progress) => {
              //console.log(`NeuroSync processing: ${Math.round(progress * 100)}%`);
            }
          }).then(result => {
            if (result && result.blendshapes) {
              //console.log(`Received ${result.blendshapes.length} blendshape frames`);
            }
          }).catch(err => {
            console.error("NeuroSync error:", err);
          }).finally(() => {
            if (premiumSerial === TTS.premiumSerial) {
              TTS.finishedAudio();
            }
          });
          return;
        }
        
        if (!TTS.audio) {
			TTS.audio = document.createElement("audio");
			TTS.audio.onended = TTS.finishedAudio;
		}
        if (TTS.pitchShift) {
            audioBlob = await TTS.shiftLocalAudio(audioBlob);
            if (premiumSerial !== TTS.premiumSerial) return;
        }
        const audioUrl = URL.createObjectURL(audioBlob);
        TTS.setAudioSource(audioUrl, true);
        
        TTS.applyVolume(TTS.audio);
        
        if (TTS.canPrepareKokoro === undefined) {
            const desktop = window.ssappEnvironment?.getCached?.();
            TTS.canPrepareKokoro = desktop?.prepareKokoro === true;
            if (TTS.canPrepareKokoro) TTS.kokoroPrepareLimit = desktop.kokoroPrepareLimit || 0;
        }
        if (TTS.canPrepareKokoro) TTS.desktopKokoroUrl = audioUrl;
        try {
            await TTS.audio.play();
        } catch (error) {
            if (premiumSerial !== TTS.premiumSerial) return;
            const unlock = TTS.canPrepareKokoro && error.name === "NotAllowedError" && TTS.dockAudioButton();
            if (!unlock) throw error;
            // Hold this WAV until the operator enables playback. Skip and clear
            // must cancel the wait before the same element can play a new line.
            const waiting = TTS.waitForGesture(unlock, () => TTS.audio.play());
            const cancel = TTS.cancelAudioWait;
            TTS.resolveCurrentAudioPlayback = cancel;
            const started = await waiting;
            if (TTS.resolveCurrentAudioPlayback === cancel) TTS.resolveCurrentAudioPlayback = null;
            if (premiumSerial !== TTS.premiumSerial) return;
            if (!started) throw error;
        }
        if (TTS.canPrepareKokoro && premiumSerial === TTS.premiumSerial) {
            TTS.playingDesktopKokoro = premiumSerial;
            TTS.prepareDesktopKokoro();
        }
        return;
      } catch (error) {
        console.error("Error playing TTS:", error);
        if (error?.message?.includes("[SSAPP_TTS_INTERRUPTED]")) throw error;
        throw new Error("Error playing TTS. Try upgrading your app or perhaps your system isn't compatible");
      }
    }

    // Clear and Off can arrive while the browser is still loading the model.
    if (!TTS.neuroSyncEnabled) TTS.localPlaybackSerial = premiumSerial;
    if (!TTS.kokoroTtsInstance) {
      const initialized = await TTS.initKokoro(voiceOverride);
      if (premiumSerial !== TTS.premiumSerial) return;
      if (TTS.kokoroCpuWorker) return TTS.neuralSpeech(text, "kokoro", options);
      if (!initialized || !TTS.kokoroTtsInstance) {
        if (premiumSerial === TTS.premiumSerial) TTS.reportSpeechError(TTS.kokoroLoadError, "Kokoro could not start. Choose another voice.");
        if (premiumSerial === TTS.premiumSerial) {
          TTS.finishedAudio();
        }
        return;
      }
    }
    
    if (premiumSerial !== TTS.premiumSerial) {
      return; // stopped or replaced while the model was loading
    }
    TTS.premiumQueueActive = true;
    
    // Create a new streamer for each text processing
    const streamer = new TTS.TextSplitterStream();
    streamer.push(text);
    streamer.close();
    
    if (!TTS.audio) {
		TTS.audio = document.createElement("audio");
		TTS.audio.onended = TTS.finishedAudio;
	}
    
    // Use the same stream options as the working version
    const speed = TTS.kokoroSettings.speed || 1.0;
    const selectedVoice = voiceOverride || TTS.kokoroSettings.voiceName || "af_aoede"; // Use a specific default
    
    try {
      const key = TTS.neuroSyncEnabled ? "" : TTS.phraseKey("browser-kokoro", text, [selectedVoice, speed, TTS.kokoroSettings]);
      const cached = TTS.recallAudio(key);
      let recording = null;
      const stream = cached ? [{ audio: { toBlob: () => cached } }] : TTS.kokoroTtsInstance.stream(streamer, {
        voice: selectedVoice,
        speed: speed,
        streamAudio: false
      });
      
      let playedAnyAudio = false;
      const previousOnEnded = TTS.audio ? TTS.audio.onended : null;
      TTS.browserKokoroStreamActive = true;
      TTS.browserKokoroStreamSerial = premiumSerial;
      TTS.browserKokoroSkipRequested = false;
      try {
        for await (const { audio } of stream) {
          if (premiumSerial !== TTS.premiumSerial || TTS.browserKokoroSkipRequested) {
            break;
          }
          if (!audio) continue;

          if (TTS.neuroSyncEnabled) {
            TTS.sendToNeuroSync(audio, {
              isKokoroAudio: true,
              onProgress: (progress) => {
                //console.log(`NeuroSync processing: ${Math.round(progress * 100)}%`);
              }
            }).then(result => {
              if (result && result.blendshapes) {
                //console.log(`Received ${result.blendshapes.length} blendshape frames`);
              }
            }).catch(err => {
              console.error("NeuroSync error:", err);
            });
            if (premiumSerial === TTS.premiumSerial) {
              TTS.finishedAudio();
            }
            return;
          }

          const audioBlob = audio.toBlob();
          recording = playedAnyAudio ? null : audioBlob;
          const played = await TTS.playAudioBlobAndWait(audioBlob, true);
          if (!played || TTS.browserKokoroSkipRequested) {
            break;
          }
          playedAnyAudio = true;
        }
        if (playedAnyAudio && premiumSerial === TTS.premiumSerial && !TTS.browserKokoroSkipRequested) TTS.rememberAudio(key, recording);
      } finally {
        if (TTS.browserKokoroStreamSerial === premiumSerial) {
          // A stopped generation may finish after another provider has started playing.
          if (premiumSerial === TTS.premiumSerial || !TTS.premiumQueueActive) {
            if (TTS.audio) {
              TTS.audio.onended = previousOnEnded || TTS.finishedAudio;
            }
            TTS.resolveCurrentAudioPlayback = null;
          }
          TTS.browserKokoroStreamActive = false;
          TTS.browserKokoroSkipRequested = false;
        }
      }

      if (!playedAnyAudio && !recording) {
        if (premiumSerial === TTS.premiumSerial) TTS.reportSpeechError(null, "Kokoro produced no audio. Try another voice.");
      }
      if (premiumSerial === TTS.premiumSerial) {
        TTS.finishedAudio();
      }
    } catch (err) {
      console.error("Stream processing error:", err);
      if (premiumSerial === TTS.premiumSerial) TTS.reportSpeechError(err);
      if (premiumSerial === TTS.premiumSerial) {
        TTS.finishedAudio();
      }
    }
  } catch (e) {
    console.error("Kokoro TTS error:", e);
    if (premiumSerial === TTS.premiumSerial) {
      if (e?.message?.includes("[SSAPP_TTS_INTERRUPTED]")) {
        TTS.reportSpeechError(null, "Speech was interrupted twice. This message was skipped.");
      } else {
        TTS.reportSpeechError(e);
      }
    }
    if (premiumSerial === TTS.premiumSerial) {
      TTS.finishedAudio();
    }
  }
};

/**
 * Initialize eSpeak TTS
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
TTS.initEspeak = async function() {
    if (TTS.espeakLoaded) return true;
    if (!TTS.espeakLoad) {
        TTS.espeakLoad = TTS.loadEspeak().finally(() => { TTS.espeakLoad = null; });
    }
    return TTS.espeakLoad;
};

TTS.loadEspeak = async function() {
    try {
        //console.log("Loading real eSpeak-NG TTS module...");
        
        // Load real eSpeak-NG implementation
        await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = new URL('./thirdparty/espeak-ng-real.js', TTS.scriptUrl || location.href).href;
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
        
        // Wait for RealESpeakTTS to be available
        if (!window.RealESpeakTTS) {
            throw new Error('RealESpeakTTS not found');
        }
        
        // Create real eSpeak-NG instance
        //console.log('Creating real eSpeak-NG instance');
        TTS.espeakInstance = new window.RealESpeakTTS();
        await TTS.espeakInstance.init();
        
        TTS.espeakLoaded = true;
        //console.log("Real eSpeak-NG TTS ready!");
        return true;
    } catch (error) {
        console.error('Failed to initialize real eSpeak-NG TTS:', error);
        if (error.message && error.message.includes('Wrong version of espeak-ng-data')) {
            console.error('eSpeak-NG data version mismatch detected. The eSpeak TTS engine requires compatible data files.');
            console.error('Please use the browser\'s built-in TTS or another TTS provider instead.');
        }
        TTS.espeakLoaded = false;
        TTS.espeakInstance = null;
        return false;
    }
};

/**
 * eSpeak TTS implementation
 * @param {string} text - Text to speak
 */
TTS.espeakTTS = async function(text, options) {
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    const interactive = !!TTS.dockAudioButton();
    TTS.localPlaybackSerial = premiumSerial;
    try {
        // Initialize if needed
        if (!TTS.espeakLoaded || !TTS.espeakInstance) {
            const initialized = await TTS.initEspeak();
            if (premiumSerial !== TTS.premiumSerial) return;
            if (!initialized) {
                TTS.reportSpeechError(null, "eSpeak could not start. Choose another voice.");
                TTS.finishedAudio();
                return;
            }
        }

        // Initialize audio context if needed
        TTS.initAudioContext();

        const espeakOptions = {
            voice: TTS.getVoiceOverride(options) || TTS.espeakSettings.voice,
            speed: options?.espeakSpeed ?? TTS.espeakSettings.speed,
            pitch: options?.espeakPitch ?? TTS.espeakSettings.pitch,
            amplitude: 100,  // Volume 0-200
            variant: TTS.espeakSettings.variant
        };
        const parts = TTS.splitSpeechIntro(text, options);
        const clipId = TTS.getPhraseClipId(parts ? parts.message : text, espeakOptions.voice);
        let audioBlob = clipId ? await TTS.speakPhraseClip(clipId, parts, 22050,
            async intro => TTS.decodeSpeechSamples(await TTS.espeakInstance.speak(intro, espeakOptions), 22050)) : null;

        if (!audioBlob) {
            // Generate speech using real eSpeak-NG TTS
            const key = TTS.phraseKey('espeak', text, espeakOptions);
            audioBlob = TTS.recallAudio(key);
            if (!audioBlob) {
                const wavArrayBuffer = await TTS.espeakInstance.speak(text, espeakOptions);
                audioBlob = new Blob([wavArrayBuffer], { type: 'audio/wav' });
                TTS.rememberAudio(key, audioBlob);
            }
        }

        if (premiumSerial !== TTS.premiumSerial) {
            return; // skipped while the audio was being generated
        }

        // Send to NeuroSync if enabled
        if (TTS.neuroSyncEnabled) {
            TTS.sendToNeuroSync(audioBlob).then(result => {
                if (result && result.blendshapes) {
                    //console.log(`Received ${result.blendshapes.length} blendshape frames`);
                }
            }).catch(err => {
                console.error("NeuroSync error:", err);
            });
            TTS.finishedAudio();
            return;
        }
        
        if (interactive) {
            await TTS.playAudioBlobAndWait(audioBlob, true);
            if (premiumSerial === TTS.premiumSerial) TTS.finishedAudio();
            return;
        }

        // Other overlays use the media element's completion handler.
        if (!TTS.audio) {
            TTS.audio = document.createElement("audio");
            TTS.audio.onended = TTS.finishedAudio;
        }
        if (TTS.pitchShift) {
            audioBlob = await TTS.shiftLocalAudio(audioBlob);
            if (premiumSerial !== TTS.premiumSerial) return;
        }
        TTS.setAudioSource(URL.createObjectURL(audioBlob), true);
        TTS.applyVolume(TTS.audio);
        if (TTS.audioContext && TTS.audioContext.state === "suspended") await TTS.audioContext.resume();
        if (premiumSerial === TTS.premiumSerial) await TTS.audio.play();
    } catch (e) {
        console.error('eSpeak TTS error:', e);
        if (premiumSerial === TTS.premiumSerial) TTS.reportSpeechError(e);
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
        if (e.message && e.message.includes('interaction')) {
            console.error("REMEMBER TO CLICK THE PAGE FIRST - audio won't play until you do");
        }
    }
};

/**
 * Initialize Piper TTS
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
TTS.initPiper = async function(voiceName) {
    if (window.location.protocol === "moz-extension:") throw new Error("This voice engine is not included in the Firefox extension. Select eSpeak, System TTS or a TTS service.");
    const requestedVoice = (typeof voiceName === "string" && voiceName.trim()) || TTS.piperSettings.voice;
    if (TTS.piperLoaded && TTS.piperInstance && TTS.piperActiveVoice === requestedVoice) return TTS.piperInstance;
    // A chat line can arrive while the dock is still preloading this voice.
    if (!TTS.piperLoads.has(requestedVoice)) {
        const pending = TTS.loadPiper(requestedVoice).finally(() => TTS.piperLoads.delete(requestedVoice));
        TTS.piperLoads.set(requestedVoice, pending);
    }
    return TTS.piperLoads.get(requestedVoice);
};

TTS.loadPiper = async function(requestedVoice) {
    try {
        //console.log("Loading Piper TTS module...");
        
        // Load dependencies in order
        if (!window.ProperPiperTTS || !window.ort) {
            const scripts = [];
            if (!window.ort) scripts.push('./thirdparty/ort.min.js');
            if (!window.ProperPiperTTS) scripts.push('./thirdparty/piper/piper-tts-proper.js');

            for (const src of scripts) {
                await new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = new URL(src, TTS.scriptUrl || location.href).href;
                    script.onload = resolve;
                    script.onerror = () => reject(new Error(`Failed to load ${src}`));
                    document.head.appendChild(script);
                });
            }
        }
        
        // Wait for ProperPiperTTS to be available
        if (!window.ProperPiperTTS) {
            throw new Error('ProperPiperTTS not found');
        }
        
        // Create Piper instance with selected voice
        //console.log('Creating Piper instance with voice:', requestedVoice);
        const piperInstance = new window.ProperPiperTTS(requestedVoice);
        await piperInstance.init();
        TTS.piperInstance = piperInstance;
        TTS.piperActiveVoice = requestedVoice;
        
        TTS.piperLoaded = true;
        //console.log("Piper TTS ready!");
        return piperInstance;
    } catch (error) {
        TTS.piperLoadError = error;
        console.error('Failed to initialize Piper TTS:', error);
        return false;
    }
};

// Prerecorded English chat phrases (audio/tts-phrases) for non-English Piper and eSpeak voices,
// which read English by their own rules; Portuguese and Spanish voices drop the "h" in "hi".
TTS.phraseClips = {
    "hi": "Hi!",
    "hello": "Hello!",
    "hey": "Hey.",
    "hi-everyone": "Hi everyone!",
    "hello-everyone": "Hello everyone!",
    "hey-everyone": "Hey everyone!",
    "hi-all": "Hi all!",
    "hello-all": "Hello all!",
    "hey-all": "Hey all!",
    "hi-guys": "Hi guys!",
    "hello-guys": "Hello guys!",
    "hey-guys": "Hey guys!",
    "hi-chat": "Hi chat!",
    "hello-chat": "Hello chat!",
    "hey-chat": "Hey chat!",
    "hi-there": "Hi there!",
    "hello-there": "Hello there!",
    "hey-there": "Hey there!",
    "bye": "Bye!",
    "bye-bye": "Bye bye!",
    "goodbye": "Goodbye!",
    "good-morning": "Good morning!",
    "good-night": "Good night!",
    "thanks": "Thanks!",
    "thank-you": "Thank you!"
};
TTS.phraseClipCache = {};

// Ignores case, spacing, punctuation, emoji and stretched letters ("Hiii!", "good night", "goodnight").
TTS.normalizePhraseText = function(text) {
    text = String(text || "").normalize("NFC");
    // Other words or numbers must be synthesized, not discarded to match an English clip.
    if (/[\p{L}\p{N}]/u.test(text.replace(/[a-z]/gi, ""))) return "";
    return text.toLowerCase().replace(/[^a-z]/g, "").replace(/([a-z])\1+/g, "$1");
};

TTS.getPhraseClipId = function(text, voice) {
    if (!voice || /^en(?:[-_]|$)/i.test(voice)) return "";
    // These Piper models can collapse isolated Portuguese greetings into very short sounds.
    if (voice === "pt_PT-tugão-medium" || voice === "pt_BR-faber-medium") {
        const greeting = String(text || "").normalize("NFC").trim().toLowerCase();
        if (/^o+i+[.!?,\s]*$/.test(greeting)) return "pt-oi";
        if (/^o+l+[aá]+[.!?,\s]*$/.test(greeting)) return "pt-ola";
    }
    if (!TTS.phraseClipIndex) {
        TTS.phraseClipIndex = {};
        Object.keys(TTS.phraseClips).forEach(function(id) {
            TTS.phraseClipIndex[TTS.normalizePhraseText(TTS.phraseClips[id])] = id;
        });
    }
    const key = TTS.normalizePhraseText(text);
    return key && Object.prototype.hasOwnProperty.call(TTS.phraseClipIndex, key) ? TTS.phraseClipIndex[key] : "";
};

// Decodes to mono samples at the voice's own rate so they can be joined with its speech.
TTS.decodeSpeechSamples = function(data, sampleRate) {
    const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const context = new OfflineContext(1, 1, sampleRate);
    return new Promise(function(resolve, reject) {
        context.decodeAudioData(data, function(buffer) { resolve(buffer.getChannelData(0)); }, reject);
    });
};

TTS.loadPhraseClip = function(id, sampleRate) {
    const key = id + "|" + sampleRate;
    if (!TTS.phraseClipCache[key]) {
        // Prefer the packaged clip. Keep the hosted fallback for local pages without the recordings.
        const path = "./audio/tts-phrases/" + id + ".ogg";
        const url = new URL(path, TTS.scriptUrl || location.href);
        const local = /^(file|chrome-extension|moz-extension):$/.test(url.protocol);
        const hosted = new URL(path, "https://socialstream.ninja/");
        const load = async () => {
            try {
                const response = await fetch(url);
                if (response.ok || !local) return response;
            } catch (error) { if (!local) throw error; }
            if (navigator.onLine === false || Date.now() < TTS.retryHostedClipsAt) throw new Error('Using the installed voice.');
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 2000);
            try {
                const response = await fetch(hosted, { signal: controller.signal });
                if (!response.ok) throw new Error('Phrase clip unavailable.');
                return response;
            } catch (error) {
                TTS.retryHostedClipsAt = Date.now() + 60000;
                throw error;
            } finally { clearTimeout(timeout); }
        };
        TTS.phraseClipCache[key] = load().then(function(response) {
            if (!response.ok) throw new Error("Missing phrase clip: " + id);
            return response.arrayBuffer();
        }).then(function(data) {
            return TTS.decodeSpeechSamples(data, sampleRate);
        }).catch(function(error) {
            delete TTS.phraseClipCache[key];
            throw error;
        });
    }
    return TTS.phraseClipCache[key];
};

// Average level of the voiced parts, so pauses don't skew the loudness match.
TTS.speechLevel = function(samples) {
    let sum = 0, frames = 0;
    for (let i = 0; i + 256 <= samples.length; i += 256) {
        let energy = 0;
        for (let j = i; j < i + 256; j++) energy += samples[j] * samples[j];
        energy /= 256;
        if (energy > 0.0004) { sum += energy; frames++; }
    }
    return frames ? Math.sqrt(sum / frames) : 0;
};

// Sender, the usual short pause, then the clip at the sender's loudness.
TTS.joinPhraseClip = function(intro, clip, sampleRate) {
    const introLevel = TTS.speechLevel(intro), clipLevel = TTS.speechLevel(clip);
    const gain = introLevel && clipLevel ? Math.min(2, Math.max(0.5, introLevel / clipLevel)) : 1;
    const offset = intro.length + Math.round(sampleRate * 0.3);
    const joined = new Float32Array(offset + clip.length);
    joined.set(intro);
    for (let i = 0; i < clip.length; i++) joined[offset + i] = Math.max(-1, Math.min(1, clip[i] * gain));
    return joined;
};

TTS.samplesToWav = function(samples, sampleRate) {
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) pcm[i] = Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767);
    return TTS.pcm16ToWav(new Uint8Array(pcm.buffer), sampleRate);
};

// Returns a WAV blob, or null so the caller falls back to the voice when the clip can't be used.
TTS.speakPhraseClip = async function(id, parts, sampleRate, synthesizeIntro) {
    try {
        const clip = await TTS.loadPhraseClip(id, sampleRate);
        if (!parts) return TTS.samplesToWav(clip, sampleRate);
        const intro = await synthesizeIntro(parts.intro);
        return TTS.samplesToWav(TTS.joinPhraseClip(intro, clip, sampleRate), sampleRate);
    } catch (error) {
        console.warn("Phrase clip unavailable, using the voice instead:", error);
        return null;
    }
};

// Splits the known sender prefix from the message, after the normal URL/length filters.
TTS.splitSpeechIntro = function(text, options) {
    let intro = TTS.cleanPunctuation(options && options.speechIntro);
    if (intro && TTS.replaceURLInLink) intro = TTS.replaceURLsWithSubstring(intro, "Link");
    if (!intro || text.indexOf(intro) !== 0) return null;
    const remainder = text.slice(intro.length);
    if (!/^(?:\. | )/.test(remainder)) return null;
    const message = remainder.replace(/^\.\s*/, "").trim();
    return message ? { intro: intro, message: message } : null;
};

/**
 * Piper TTS implementation
 * @param {string} text - Text to speak
 */
TTS.piperTTS = async function(text, options) {
    if (TTS.useNeuralWorker("piper", TTS.getVoiceOverride(options))) return TTS.neuralSpeech(text, "piper", options);
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    TTS.localPlaybackSerial = premiumSerial;
    try {
        const requestedVoice = TTS.getVoiceOverride(options) || TTS.piperSettings.voice;
        let piper = TTS.piperLoaded && TTS.piperActiveVoice === requestedVoice ? TTS.piperInstance : null;
        if (!piper) {
            // Another voice can finish loading before this request resumes.
            piper = await TTS.initPiper(requestedVoice);
            if (premiumSerial !== TTS.premiumSerial) return;
            if (!piper) {
                TTS.reportSpeechError(TTS.piperLoadError, "Piper could not start. Choose another voice.");
                TTS.finishedAudio();
                return;
            }
        }

        if (!TTS.audio) {
            TTS.audio = document.createElement("audio");
            TTS.audio.onended = TTS.finishedAudio;
        }

        // Keep replacement requests from running inference on the same model at once.
        const speed = TTS.piperSettings.speed;
        const previous = piper.pendingSynthesis || Promise.resolve();
        const pending = previous.catch(() => {}).then(async () => {
            if (premiumSerial !== TTS.premiumSerial) return null;
            const parts = TTS.splitSpeechIntro(text, options);
            const samples = async part => {
                const key = TTS.phraseKey("piper-pcm", part, [requestedVoice, speed]);
                const saved = TTS.recallAudio(key);
                if (saved) return saved;
                const value = await piper.synthesize(part, speed, true);
                if (premiumSerial === TTS.premiumSerial) TTS.rememberAudio(key, value);
                return value;
            };
            const clipId = TTS.getPhraseClipId(parts ? parts.message : text, requestedVoice);
            if (clipId) {
                const sampleRate = (piper.voiceConfig && piper.voiceConfig.audio && piper.voiceConfig.audio.sample_rate) || 22050;
                const clipAudio = await TTS.speakPhraseClip(clipId, parts, sampleRate, samples);
                if (clipAudio) return clipAudio;
            }
            const key = TTS.phraseKey('piper', text, [requestedVoice, speed, parts && parts.intro]);
            const previousAudio = TTS.recallAudio(key);
            if (previousAudio) return previousAudio;
            const audio = parts ? await piper.synthesizeWithPause(parts.intro, parts.message, speed,
                () => premiumSerial !== TTS.premiumSerial, samples) : await piper.synthesize(text, speed);
            if (premiumSerial === TTS.premiumSerial) TTS.rememberAudio(key, audio);
            return audio;
        });
        piper.pendingSynthesis = pending;
        let audioBlob;
        try {
            audioBlob = await pending;
        } finally {
            if (piper.pendingSynthesis === pending) piper.pendingSynthesis = null;
        }
        if (premiumSerial !== TTS.premiumSerial || !audioBlob) return;

        // Use the shared player so stop and skip control Piper's actual audio element.
        await TTS.playAudioBlobAndWait(audioBlob, true);

        // Finished playing
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }

    } catch (e) {
        console.error('Piper TTS error:', e);
        if (premiumSerial === TTS.premiumSerial) TTS.reportSpeechError(e);
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
    }
};

/**
 * Initialize Kitten TTS
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
TTS.initKitten = async function() {
    if (window.location.protocol === "moz-extension:") throw new Error("This voice engine is not included in the Firefox extension. Select eSpeak, System TTS or a TTS service.");
    if (TTS.kittenLoaded) return true;
    
    // Prevent double initialization
    if (TTS.kittenInitializing) {
        // Wait for existing initialization to complete
        while (TTS.kittenInitializing) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        return TTS.kittenLoaded;
    }
    
    TTS.kittenInitializing = true;
    
    try {
        //console.log("Loading Kitten TTS module...");
        
        // Calculate base URL once
        const baseUrl = new URL('.', TTS.scriptUrl || location.href).href.replace(/\/$/, '');
        
        // Load ONNX Runtime first if not loaded
        if (typeof ort === 'undefined') {
            await new Promise((resolve, reject) => {
                const ortScript = document.createElement('script');
                ortScript.src = new URL('./thirdparty/ort.min.js', TTS.scriptUrl || location.href).href;
                ortScript.onload = resolve;
                ortScript.onerror = reject;
                document.head.appendChild(ortScript);
            });
        }
        
        const kittenWasmPaths = {
            wasm: baseUrl + '/thirdparty/kitten-tts/ort-wasm-simd-threaded.jsep.wasm'
        };

        // Configure the shared ONNX runtime too, for pages that reuse window.ort.
        if (typeof ort !== 'undefined' && ort.env && ort.env.wasm) {
            ort.env.wasm.wasmPaths = baseUrl + '/thirdparty/';
            ort.env.wasm.numThreads = 1;
            ort.env.wasm.simd = false;
        }
        
        // Load Kitten TTS module - use absolute URL to avoid CORS issues
        const moduleUrl = baseUrl + '/thirdparty/kitten-tts/kitten-tts-lib.js';
        
        const { KittenTTS } = await import(moduleUrl);
        
        // Create Kitten instance
        //console.log('Creating Kitten TTS instance');
        TTS.kittenInstance = new KittenTTS();
        
        // Initialize with model and voices - use absolute URLs
        const modelBase = location.origin === 'https://beta.socialstream.ninja' ? 'https://cache.socialstream.ninja/beta' : baseUrl;
        const modelUrl = modelBase + '/thirdparty/kitten-tts/kitten_tts_nano_v0_1.onnx';
        const voicesUrl = baseUrl + '/thirdparty/kitten-tts/voices.json';
        
        await TTS.kittenInstance.init(modelUrl, voicesUrl, kittenWasmPaths);
        
        // Get available voices
        TTS.kittenVoices = TTS.kittenInstance.getVoices();
        
        // Set initial voice if not already set or invalid
        if (!TTS.kittenSettings.voice || !TTS.kittenVoices.includes(TTS.kittenSettings.voice)) {
            TTS.kittenSettings.voice = TTS.kittenVoices[0] || 'en_US-male-1';
        }
        
        TTS.kittenLoaded = true;
        TTS.kittenInitializing = false;
        //console.log("Kitten TTS ready!");
        return true;
    } catch (error) {
        console.error('Failed to initialize Kitten TTS:', error);
        TTS.kittenInitializing = false;
        return false;
    }
};

/**
 * Kitten TTS implementation
 * @param {string} text - Text to speak
 */
TTS.kittenTTS = async function(text, options) {
    if (TTS.useNeuralWorker("kitten")) return TTS.neuralSpeech(text, "kitten", options);
    TTS.premiumQueueActive = true;
    const premiumSerial = ++TTS.premiumSerial;
    try {
        // Initialize if needed
        if (!TTS.kittenLoaded || !TTS.kittenInstance) {
            const initialized = await TTS.initKitten();
            if (premiumSerial !== TTS.premiumSerial) return;
            if (!initialized) {
                console.error("Failed to initialize Kitten TTS");
                TTS.finishedAudio();
                return;
            }
        }

        // Initialize audio context if needed
        TTS.initAudioContext();

        // Generate speech with selected voice and speed
        const voice = TTS.getVoiceOverride(options) || TTS.kittenSettings.voice;
        const speed = TTS.kittenSettings.speed || 1.0;
        const key = TTS.phraseKey('kitten', text, [voice, speed, TTS.kittenSettings]);
        let audioBlob = TTS.recallAudio(key) || await TTS.kittenInstance.generateSpeech(text, voice, speed);
        TTS.rememberAudio(key, audioBlob);

        if (premiumSerial !== TTS.premiumSerial) {
            return; // skipped while the audio was being generated
        }

        // Send to NeuroSync if enabled
        if (TTS.neuroSyncEnabled) {
            TTS.sendToNeuroSync(audioBlob).then(result => {
                if (result && result.blendshapes) {
                    //console.log(`Received ${result.blendshapes.length} blendshape frames`);
                }
            }).catch(err => {
                console.error("NeuroSync error:", err);
            });
            TTS.finishedAudio();
            return;
        }
        
        if (TTS.pitchShift) {
            TTS.localPlaybackSerial = premiumSerial;
            audioBlob = await TTS.shiftLocalAudio(audioBlob);
            if (premiumSerial !== TTS.premiumSerial) return;
        }
        const audioUrl = URL.createObjectURL(audioBlob);
        
        if (!TTS.audio) {
            TTS.audio = document.createElement("audio");
            TTS.audio.onended = TTS.finishedAudio;
        }
        
        TTS.setAudioSource(audioUrl, true);
        TTS.applyVolume(TTS.audio);
        
        // Resume audio context if suspended
        if (TTS.audioContext && TTS.audioContext.state === 'suspended') {
            await TTS.audioContext.resume();
        }
        
        // Play the audio
        if (premiumSerial !== TTS.premiumSerial) return;
        TTS.audio.play().catch(err => {
            console.error("Audio play failed, user interaction required", err);
            if (premiumSerial === TTS.premiumSerial) {
                TTS.finishedAudio();
            }
        });

    } catch (e) {
        console.error('Kitten TTS error:', e);
        if (premiumSerial === TTS.premiumSerial) {
            TTS.finishedAudio();
        }
        if (e.message && e.message.includes('interaction')) {
            console.error("REMEMBER TO CLICK THE PAGE FIRST - audio won't play until you do");
        }
    }
};

/**
 * OpenAI TTS implementation
 * @param {string} text - Text to speak
 */
TTS.getAudioMimeType = function(format, contentType) {
    if (contentType && /^audio\//i.test(contentType)) {
        return contentType.split(";")[0];
    }
    var normalized = (format || "mp3").toString().toLowerCase();
    if (normalized === "mp3") {
        return "audio/mpeg";
    }
    if (normalized === "wav") {
        return "audio/wav";
    }
    return "audio/" + normalized;
};

TTS.getNestedValue = function(obj, path) {
    var parts = path.split(".");
    var current = obj;
    for (var i = 0; i < parts.length; i++) {
        if (!current || typeof current !== "object") {
            return undefined;
        }
        current = current[parts[i]];
    }
    return current;
};

TTS.audioBlobFromJson = function(json, fallbackFormat) {
    var keys = [
        "audio",
        "audio_data",
        "audioContent",
        "b64_json",
        "data.audio",
        "data.audio_data",
        "data.audioContent",
        "data.b64_json"
    ];
    var audioValue = null;
    for (var i = 0; i < keys.length; i++) {
        audioValue = TTS.getNestedValue(json, keys[i]);
        if (typeof audioValue === "string" && audioValue) {
            break;
        }
        audioValue = null;
    }
    if (!audioValue && json && Array.isArray(json.data) && json.data[0]) {
        audioValue = json.data[0].b64_json || json.data[0].audio || json.data[0].audio_data || json.data[0].audioContent;
    }
    if (!audioValue || typeof audioValue !== "string") {
        return null;
    }

    var mimeType = TTS.getAudioMimeType(json.format || json.response_format || fallbackFormat);
    var base64 = audioValue;
    var dataUrlMatch = audioValue.match(/^data:([^;]+);base64,(.*)$/);
    if (dataUrlMatch) {
        mimeType = dataUrlMatch[1];
        base64 = dataUrlMatch[2];
    }

    try {
        var byteCharacters = atob(base64);
        var byteNumbers = new Array(byteCharacters.length);
        for (var j = 0; j < byteCharacters.length; j++) {
            byteNumbers[j] = byteCharacters.charCodeAt(j);
        }
        return new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
    } catch (e) {
        console.error("Could not decode JSON audio payload:", e);
        return null;
    }
};

TTS.playAudioBlob = async function(audioBlob, playbackRate, serial) {
    if (TTS.paused) return;
    var pauseSerial = TTS.pauseSerial;
    if (TTS.neuroSyncEnabled) {
        TTS.sendToNeuroSync(audioBlob).then(function(result) {
            if (result && result.blendshapes) {
                //console.log(`Received ${result.blendshapes.length} blendshape frames`);
            }
        }).catch(function(err) {
            console.error("NeuroSync error:", err);
        });
        return;
    }

    if (!TTS.audio) {
        TTS.audio = document.createElement("audio");
        TTS.audio.onended = TTS.finishedAudio;
    }
    const audioUrl = window.URL.createObjectURL(audioBlob);
    TTS.setAudioSource(audioUrl, true);
    TTS.applyVolume(TTS.audio);

    try {
        if (playbackRate !== undefined) TTS.audio.playbackRate = playbackRate;
        if (TTS.audioContext && TTS.audioContext.state === 'suspended') {
            await TTS.audioContext.resume();
        }
        if (pauseSerial !== TTS.pauseSerial || TTS.paused) return;
        if (serial !== undefined && serial !== TTS.premiumSerial) return;
        await TTS.audio.play();
    } catch (e) {
        if (pauseSerial !== TTS.pauseSerial) return;
        if (serial !== undefined && serial !== TTS.premiumSerial) return;
        TTS.finishedAudio();
        console.error("REMEMBER TO CLICK THE PAGE FIRST - audio won't play until you do");
    }
};

TTS.cancelOpenAIRequest = function() {
    if (!TTS.openAIRequest) return false;
    TTS.premiumSerial++;
    TTS.openAIRequest.abort();
    TTS.openAIRequest = null;
    return true;
};

TTS.openAITTS = async function(text, options) {
    const premiumSerial = ++TTS.premiumSerial;
    try {
        TTS.premiumQueueActive = true;
        const url = TTS.openAISettings.endpoint;

        // API key is optional for custom endpoints, required for OpenAI's official API
        const apiKey = TTS.openAISettings.apiKey || TTS.OpenAIAPIKey;
        const isOfficialEndpoint = TTS.isOfficialOpenAIEndpoint(url);

        if (!apiKey && isOfficialEndpoint) {
            console.error("OpenAI API key is required for the official OpenAI API");
            TTS.finishedAudio();
            return;
        }

        var data = {
            model: TTS.openAISettings.model || "tts-1",
            input: text,
            voice: TTS.getVoiceOverride(options) || TTS.openAISettings.voice,
            response_format: TTS.openAISettings.responseFormat,
            speed: TTS.openAISettings.speed
        };

        if (/^https:\/\/api\.openai\.com(?::443)?\/v1\/audio\/speech\/?(?:[?#].*)?$/i.test(url)) {
            const controller = new AbortController();
            TTS.openAIRequest = controller;
            try {
                if (!window.SSNOpenAIRealtime) {
                    if (!TTS.openAIClientPromise) {
                        TTS.openAIClientPromise = new Promise((resolve, reject) => {
                            const script = document.createElement("script");
                            script.src = new URL("shared/tts/openai-realtime.js", TTS.scriptUrl || location.href).href;
                            script.onload = resolve;
                            script.onerror = () => {
                                TTS.openAIClientPromise = null;
                                script.remove();
                                reject(new Error("Could not load the OpenAI speech client."));
                            };
                            document.head.appendChild(script);
                        });
                    }
                    await TTS.openAIClientPromise;
                }
                if (premiumSerial !== TTS.premiumSerial || controller.signal.aborted) return;
                if (window.SSNOpenAIRealtime.useRealtime(TTS.openAISettings.model, data.voice)) {
                    const pcm = await window.SSNOpenAIRealtime.synthesize(apiKey, data, controller);
                    if (premiumSerial !== TTS.premiumSerial) return;
                    const rate = Math.max(1, data.speed / 1.5);
                    if (TTS.neuroSyncEnabled) {
                        await TTS.sendToNeuroSync(TTS.pcm16ToWav(pcm, Math.round(24000 * rate)));
                        if (premiumSerial === TTS.premiumSerial) TTS.finishedAudio();
                    } else {
                        TTS.openAIRequest = null;
                        await TTS.playAudioBlob(TTS.pcm16ToWav(pcm), rate, premiumSerial);
                    }
                    return;
                }
            } finally {
                if (TTS.openAIRequest === controller) TTS.openAIRequest = null;
            }
        }

        const headers = {
            "Content-Type": "application/json"
        };
        
        // Only add Authorization header if API key is provided
        if (apiKey) {
            headers["Authorization"] = `Bearer ${apiKey}`;
        }
        
        const otherparam = {
            headers: headers,
            body: JSON.stringify(data),
            method: "POST"
        };

        fetch(url, otherparam)
            .then(async response => {
                if (!response.ok) {
                    // Try to get detailed error message
                    const contentType = response.headers.get("content-type");
                    if (contentType && contentType.includes("application/json")) {
                        const errorData = await response.json();
                        throw new Error(errorData?.error?.message || errorData?.message || `HTTP error! status: ${response.status}`);
                    }
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const contentType = response.headers.get("content-type") || "";
                if (contentType.indexOf("application/json") !== -1 || contentType.indexOf("+json") !== -1) {
                    const json = await response.json();
                    var audioUrl = json.url || json.audio_url || json.output_url || (json.data && !Array.isArray(json.data) && (json.data.url || json.data.audio_url || json.data.output_url));
                    if (!audioUrl && json.data && Array.isArray(json.data) && json.data[0]) {
                        audioUrl = json.data[0].url || json.data[0].audio_url || json.data[0].output_url;
                    }
                    if (audioUrl) {
                        const audioResponse = await fetch(audioUrl);
                        if (!audioResponse.ok) {
                            throw new Error(`TTS audio URL returned HTTP ${audioResponse.status}`);
                        }
                        return {
                            blob: await audioResponse.blob(),
                            contentType: audioResponse.headers.get("content-type") || ""
                        };
                    }
                    return {
                        blob: TTS.audioBlobFromJson(json, TTS.openAISettings.responseFormat),
                        contentType: ""
                    };
                }
                return {
                    blob: await response.blob(),
                    contentType: contentType
                };
            })
            .then(async res => {
                if (premiumSerial !== TTS.premiumSerial) {
                    return; // skipped while the audio was being fetched
                }
                if (!res || !res.blob) {
                    throw new Error("TTS endpoint did not return playable audio");
                }
                const newBlob = new Blob([res.blob], { type: TTS.getAudioMimeType(TTS.openAISettings.responseFormat, res.contentType) });
                await TTS.playAudioBlob(newBlob);
            })
            .catch(error => {
                if (premiumSerial === TTS.premiumSerial) {
                    TTS.finishedAudio();
                }
                console.error("OpenAI TTS error:", error);
            });
    } catch (e) {
        if (premiumSerial !== TTS.premiumSerial) return;
        TTS.finishedAudio();
        console.error("OpenAI TTS error:", e);
    }
};

// A short renewable lease suppresses host voice commands during managed playback.
// It expires if this renderer closes; external/OBS playback requires separate integration.
(function(){
    if (!window.ninjafy || typeof window.ninjafy.voicePlayback !== 'function') return;
    var previous = false;
    setInterval(function(){
        var active = !!TTS.premiumQueueActive || !!(window.speechSynthesis && window.speechSynthesis.speaking);
        if (active || previous) window.ninjafy.voicePlayback(active).catch(function(){});
        previous = active;
    }, 400);
})();
