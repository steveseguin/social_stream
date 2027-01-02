// popup.js

// Populate before the ordinary popup settings bindings run, including saved voice selection.
function setupCompactTtsVoices() {
    const voices = window.SSNCompactVoices;
    if (!voices) return;
    ['', '2', '10', '18'].forEach(suffix => {
        const anchor = document.getElementById('kittenTTS' + suffix);
        document.querySelector('select[data-optionparam' + (suffix || '1') + '="kittenmodel"]')?.addEventListener('change', () => {
            showCompactTtsVoices(document.getElementById('ttsProvider' + suffix).value, suffix);
        });
        const piper = document.getElementById('piperVoiceSelect' + suffix);
        if (piper) {
            for (const [id, [name, , size]] of Object.entries(window.SSNPiperVoices || {})) {
                const option = new Option(name + ' - Medium', id);
                option.title = size + ' MB on first use. Runs on CPU.';
                piper.add(option);
            }
            piper.addEventListener('change', () => {
                showCompactTtsVoices(document.getElementById('ttsProvider' + suffix).value, suffix);
            });
        }
        if (!anchor) return;
        const live = document.getElementById('ttsLive' + suffix);
        if (live) {
            const pitch = document.createElement('div');
            pitch.id = 'ttsPitchOption' + suffix;
            pitch.className = 'popup-range-field popup-range-standalone hidden';
            pitch.setAttribute('data-search-row', '');
            pitch.dataset.keywords = 'voice pitch shift semitones octave higher lower';
            pitch.innerHTML = `
                <label for="ttsPitch${suffix}" data-translate="tts-pitch-shift">Pitch shift (semitones)</label>
                <div class="popup-range-track">
                    <input id="ttsPitch${suffix}" type="range" min="-12" max="12" step="1" value="0"
                        data-numbersetting${suffix}="ttspitch" data-range-display="ttsPitchValue${suffix}" data-range-format="signed">
                    <div class="popup-range-labels" aria-hidden="true"><span dir="ltr">-12</span><span class="popup-range-normal">0</span><span dir="ltr">+12</span></div>
                </div>
                <output class="range-value" dir="ltr" aria-hidden="true" id="ttsPitchValue${suffix}" for="ttsPitch${suffix}">0</output>`;
            live.before(pitch);
            const advanced = document.createElement('details');
            advanced.id = 'ttsAdvanced' + suffix;
            const summary = document.createElement('summary');
            summary.textContent = 'Advanced speech';
            advanced.append(summary);
            for (const [key, text, tip] of [
                ['Adaptive', 'Adaptive speed', 'Group short sentences when generation falls behind. Keeps full quality and playback speed.'],
                ['Expressive', 'Reactions', 'Use Supertonic laughter, sighs, breaths and emphatic punctuation.'],
                ['Diagnostics', 'Show diagnostics', 'Show speech timing, queue and cache on this page. In SSApp this also shares NVIDIA load with this session.'],
                ['LearnPhrases', 'Learn phrases', 'Save audio of short chat phrases heard three times on the generating device for up to 7 days.']
            ]) {
                const row = document.createElement('div');
                row.className = 'popup-toggle-row';
                row.title = tip;
                const toggle = document.createElement('label');
                toggle.className = 'switch';
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.id = 'tts' + key + suffix;
                input.setAttribute('data-param' + (suffix || '1'), 'tts' + key.toLowerCase());
                input.setAttribute('aria-label', text);
                const slider = document.createElement('span');
                slider.className = 'slider round';
                toggle.append(input, slider);
                const label = document.createElement('label');
                label.htmlFor = input.id;
                label.textContent = text;
                row.append(toggle, label);
                advanced.append(row);
            }
            if (window.ninjafy || window.electronApi) {
                const clear = document.createElement('button');
                clear.type = 'button';
                clear.className = 'secondary-button';
                clear.textContent = 'Clear saved speech in SSApp';
                clear.onclick = async () => {
                    try {
                        await import('./shared/tts/neural-client.js');
                        await window.SSNNeuralTTS.clearPhrases();
                        clear.textContent = 'Saved speech cleared';
                    } catch (_) { clear.textContent = 'Could not clear saved speech'; }
                };
                advanced.append(clear);
            }
            live.append(advanced);
        }
        Object.keys(voices).forEach(provider => {
            const section = document.createElement('div');
            section.id = provider + 'TTS' + suffix;
            section.className = 'tts-provider-options options_group hidden';
            const field = document.createElement('div');
            field.className = 'textInputContainer';
            const label = document.createElement('label');
            const select = document.createElement('select');
            select.id = provider + 'VoiceSelect' + suffix;
            select.className = 'textInput popup-reviewed-control';
            select.setAttribute('data-optionparam' + (suffix || '1'), provider + 'voice');
            select.title = 'Downloads the selected model and voice on first use.';
            label.htmlFor = select.id;
            label.setAttribute('data-translate', 'tts-voice');
            label.textContent = 'Voice';
            Object.keys(voices[provider]).forEach(key => select.add(new Option(voices[provider][key][0], key)));
            if (provider === 'supertonic') {
                const setting = (key, name, choices) => {
                    const group = document.createElement('div');
                    group.className = field.className;
                    const title = document.createElement('label');
                    const menu = document.createElement('select');
                    menu.id = provider + key + suffix;
                    menu.className = select.className;
                    menu.setAttribute('data-optionparam' + (suffix || '1'), provider + key.toLowerCase());
                    title.htmlFor = menu.id;
                    title.textContent = name;
                    if (key === 'Lang') menu.title = 'Auto detects each message and can download a local fallback voice on first use.';
                    for (const [id, text] of Object.entries(choices)) menu.add(new Option(text, id));
                    group.append(title, menu);
                    section.appendChild(group);
                };
                setting('Lang', 'Language', { na: 'Mixed languages', auto: 'Auto + local fallback', ...window.SSNSupertonicLanguages });
                setting('Device', 'Device', { auto: 'Automatic', webgpu: 'GPU (WebGPU)', wasm: 'CPU' });
            }
            field.append(label, select);
            section.appendChild(field);
            anchor.before(section);
        });
    });
}

async function showSupertonicTerms(suffix) {
    const select = document.getElementById('ttsProvider' + suffix);
    if (!select || window.location.protocol === 'moz-extension:') return;
    if (!window.SSNNeuralTTS) await import('./shared/tts/neural-client.js');
    const client = window.SSNNeuralTTS;
    if (select.value !== 'supertonic' || client.supertonicAccepted() || document.getElementById('supertonicTerms' + suffix)) return;
    const notice = client.supertonicNotice('Accept license', () => {
        document.querySelectorAll('[id^="supertonicTerms"]').forEach(item => item.remove());
        document.getElementById('supertonicLang' + suffix)?.focus();
    });
    notice.id = 'supertonicTerms' + suffix;
    notice.className = 'tts-provider-help';
    notice.querySelector('button').className = 'popup-secondary-button';
    select.after(notice);
}

function supportsTtsPlaybackOptions(provider) {
    return !!window.SSNCompactVoices?.[provider] || ['kokoro', 'piper', 'espeak', 'kitten', 'edge'].includes(provider);
}

function supportsTtsPitchShift(provider) {
    return provider === 'speechify' || supportsTtsPlaybackOptions(provider);
}

function showCompactTtsVoices(provider, suffix) {
    const guide = document.querySelector('#ttsProvider' + suffix + 'Help a[href*="local-tts.html"]');
    if (guide) guide.hash = provider === 'supertonic' ? 'supertonic' : 'compare';
    if (provider === 'supertonic') showSupertonicTerms(suffix).catch(error => console.error('[TTS]', error));
    else document.getElementById('supertonicTerms' + suffix)?.remove();
    const worker = !!window.SSNCompactVoices?.[provider] || provider === 'kokoro' ||
        (provider === 'piper' && !!window.SSNPiperVoices?.[document.getElementById('piperVoiceSelect' + suffix)?.value]) ||
        (provider === 'kitten' && ['nano', 'micro', 'mini'].includes(document.querySelector('select[data-optionparam' + (suffix || '1') + '="kittenmodel"]')?.value));
    const queue = supportsTtsPlaybackOptions(provider);
    document.getElementById('ttsPitchOption' + suffix)?.classList.toggle('hidden', !supportsTtsPitchShift(provider));
    document.getElementById('ttsLive' + suffix)?.classList.toggle('hidden', !queue);
    document.getElementById('ttsWarm' + suffix)?.classList.toggle('hidden', !worker);
    document.getElementById('ttsAdvanced' + suffix)?.classList.toggle('hidden', !worker);
    for (const name of ['Adaptive', 'Expressive']) {
        document.getElementById('tts' + name + suffix)?.closest('.popup-toggle-row')?.classList.toggle('hidden', provider !== 'supertonic');
    }
    document.getElementById('ttsSavePhrasesOption' + suffix)?.classList.toggle('hidden', !worker);
    document.getElementById('ttsHostOption' + suffix)?.classList.toggle('hidden', !worker || !(window.ninjafy || window.electronApi));
    Object.keys(window.SSNCompactVoices || {}).forEach(key => {
        document.getElementById(key + 'TTS' + suffix)?.classList.toggle('hidden', key !== provider);
    });
}

setupCompactTtsVoices();

// Use the gallery's fields, with a separate saved setting for each game that uses time, goal, etc.
function setupGameOptions() {
	const group = document.querySelector('#games-options-wrapper .options_group.games');
	if (!group || !window.SSNGamesCatalog) return;
	window.SSNGamesCatalog.forEach(function(game) {
		if (!game.options) return;
		const section = document.createElement('div');
		section.className = 'game-config-section';
		section.id = game.id + '-config';
		section.style.display = 'none';
		game.options.forEach(function([key, text, fallback, min, max, step]) {
			const row = document.createElement('div');
			row.className = 'textInputContainer';
			const label = document.createElement('label');
			label.textContent = text;
			const choices = typeof fallback === 'object';
			const field = document.createElement(choices ? 'select' : 'input');
			field.className = 'textInput';
			field.id = label.htmlFor = game.id + '-' + key;
			field.dataset.optionparam20 = field.id;
			field.dataset.gameParam = key;
			if (choices) {
				Object.keys(fallback).forEach(value => field.add(new Option(fallback[value], value)));
			} else {
				field.type = 'number';
				field.min = min;
				field.max = max;
				field.placeholder = fallback;
				if (step) field.step = step;
			}
			row.append(label, field);
			section.appendChild(row);
		});
		group.appendChild(section);
	});
}
setupGameOptions();

document.querySelectorAll("select[data-overlay-fonts]").forEach(function (select) {
    const picks = select.id === "captions-font-family" || select.id === "poll-font-family"
        ? ["Atkinson Hyperlegible", "Open Sans", "Roboto"]
        : ["Nunito", "Poppins", "Merienda"];
    if (window.populateOverlayFonts) populateOverlayFonts(select, picks);
});


function normalizePopupTranslationLanguage(lang) {
	if (!lang || typeof lang !== "string") return "";
	const trimmed = lang.trim();
	if (!trimmed) return "";
	const lower = trimmed.toLowerCase();
	if (lower === "test") return "test";
	if (lower === "zh" || lower === "zh-cn" || lower === "zh-hans") return "zh-CN";
	if (lower === "zh-tw" || lower === "zh-hk" || lower === "zh-hant") return "zh-TW";
	if (lower === "en-gb" || lower === "en-uk") return "en-uk";
	if (lower === "en" || lower.startsWith("en-")) return "en-us";
	if (lower === "pt-br" || lower.startsWith("pt")) return "pt-br";
	if (lower.startsWith("fr")) return "fr";
	if (lower.startsWith("es")) return "es";
	if (lower === "et" || lower.startsWith("et-")) return "et";
	if (lower.startsWith("de")) return "de";
	if (lower.startsWith("cs")) return "cs";
	if (lower.startsWith("th")) return "th";
	if (lower === "ko" || lower.startsWith("ko-")) return "ko";
	if (lower.startsWith("tr")) return "tr";
	if (lower.startsWith("uk")) return "uk";
	if (lower === "ru" || lower.startsWith("ru-")) return "ru";
	const base = lower.split("-")[0];
	if (["ja", "it", "pl", "id", "vi"].includes(base)) return base;
	if (lower.startsWith("ar")) return "ar";
	return "";
}

let pendingExternalTranslationLanguage = "";
let latestExternalTranslationApply = "";
let requestedImmediateTranslationLanguage = "";
let appliedImmediateTranslationLanguage = "";

function applyPopupTextDirection(lang) {
	const normalized = normalizePopupTranslationLanguage(lang);
	const isRtl = normalized === "ar";
	document.documentElement.lang = normalized === "en-uk" ? "en-GB" : (normalized || "en");
	document.documentElement.dir = isRtl ? "rtl" : "ltr";
	if (document.body) {
		document.body.dir = document.documentElement.dir;
	}
}

function refreshPopupSettingsAfterLanguageSave() {
	if (typeof chrome === "undefined" || !chrome.runtime || typeof chrome.runtime.sendMessage !== "function") {
		return false;
	}
	chrome.runtime.sendMessage({ cmd: "getSettings" }, function(response) {
		if (response && response.settings) {
			update(response, false);
		}
	});
	return true;
}

function applyPopupTranslationLanguageImmediately(lang) {
	const normalized = normalizePopupTranslationLanguage(lang);
	if (!normalized || typeof fetch !== "function") return false;
	if (requestedImmediateTranslationLanguage === normalized) return true;
	if (!requestedImmediateTranslationLanguage && appliedImmediateTranslationLanguage === normalized) return true;
	requestedImmediateTranslationLanguage = normalized;
	const applyToken = `${normalized}:${Date.now()}:${Math.random()}`;
	latestExternalTranslationApply = applyToken;
	fetch(`./translations/${encodeURIComponent(normalized)}.json`, { cache: "no-store" })
		.then(function(response) {
			if (!response || response.status !== 200) return null;
			return response.json();
		})
		.then(function(data) {
			if (latestExternalTranslationApply !== applyToken) return;
			requestedImmediateTranslationLanguage = "";
			if (!data) return;
			const saved = lastResponse && lastResponse.settings;
			translation = desktopPopupLanguage && saved?.translationlanguage?.optionsetting === normalized && saved.translation
				? saved.translation : data;
			appliedImmediateTranslationLanguage = normalized;
			if (!desktopPopupLanguage && saved) {
				lastResponse.settings.translation = data;
			}
			applyPopupTextDirection(normalized);
			miniTranslate(document.body);
			refreshCaptionLanguageLabels();
			refreshCaptionsStatus();
			renderHandleStatus();
		})
		.catch(function(error) {
			if (latestExternalTranslationApply === applyToken) {
				requestedImmediateTranslationLanguage = "";
			}
			console.warn("Failed to apply popup translation immediately:", error && error.message ? error.message : error);
		});
	return true;
}

function savePopupTranslationLanguage(lang, options = {}) {
	const normalized = normalizePopupTranslationLanguage(lang);
	if (typeof chrome === "undefined" || !chrome.runtime || typeof chrome.runtime.sendMessage !== "function") {
		return false;
	}
	chrome.runtime.sendMessage({
		cmd: "saveSetting",
		type: "optionsetting",
		setting: "translationlanguage",
		value: normalized
	}, function() {
		console.log("Language setting saved", normalized || "default");
		if (typeof options.onSaved === "function") {
			options.onSaved(normalized);
		}
		if (options.reload !== false) {
			window.location.reload();
		} else if (options.refreshSettings !== false) {
			refreshPopupSettingsAfterLanguageSave();
		}
	});
	return true;
}

function applyExternalTranslationLanguage(lang, options = {}) {
	const normalized = normalizePopupTranslationLanguage(lang);
	const languageSelect = document.querySelector('select[data-optionsetting="translationlanguage"]');
	if (!languageSelect) return false;
	if (desktopPopupLanguage) {
		languageSelect.value = desktopPopupLanguage;
		applyPopupTranslationLanguageImmediately(desktopPopupLanguage);
		if (lastResponse?.settings && (!reportedDesktopPopupLanguage || options.checkSourceLanguage)) {
			reportedDesktopPopupLanguage = true;
			window.parent.postMessage({
				type: "ssapp:popup-language-ready",
				language: desktopPopupLanguage,
				savedLanguage: lastResponse.settings.translationlanguage?.optionsetting || ""
			}, "*");
		}
		return false;
	}
	const current = normalizePopupTranslationLanguage(languageSelect.value);
	if (current === normalized) {
		if (options.reload !== true) {
			applyPopupTranslationLanguageImmediately(normalized);
		}
		return false;
	}
	languageSelect.value = normalized;
	if (options.reload !== true && pendingExternalTranslationLanguage === normalized) return false;
	if (options.reload !== true) {
		pendingExternalTranslationLanguage = normalized;
		applyPopupTranslationLanguageImmediately(normalized);
	}
	const saveStarted = savePopupTranslationLanguage(normalized, {
		reload: options.reload === true,
		refreshSettings: true,
		onSaved: function(savedLanguage) {
			if (pendingExternalTranslationLanguage === savedLanguage) {
				pendingExternalTranslationLanguage = "";
			}
		}
	});
	if (!saveStarted && pendingExternalTranslationLanguage === normalized) {
		pendingExternalTranslationLanguage = "";
	}
	return saveStarted;
}

// Listen for language change messages from parent window
window.addEventListener('message', function(event) {
	if (event.data && event.data.type === 'changeLanguage') {
		console.log('Received language change message:', event.data.language);
		applyExternalTranslationLanguage(event.data.language, {
			reload: false,
			checkSourceLanguage: event.source === window.parent && event.data.checkSourceLanguage === true
		});
	}
});

(function (w) {
	w.URLSearchParams = w.URLSearchParams || function (searchString) {
		var self = this;
		self.searchString = searchString;
		self.get = function (name) {
			var results = new RegExp('[\?&]' + name + '=([^&#]*)').exec(self.searchString);
			if (results == null) {
				return null;
			} else {
				return decodeURI(results[1]) || 0;
			}
		};
	};

})(window);

var urlParams = new URLSearchParams(window.location.search);
const devmode = urlParams.has("devmode");
var sourcemode = getSourceModeBase(urlParams.get("sourcemode")) || false;
var ssapp = false;
if (window.SSNLinkPrivacy) SSNLinkPrivacy.install();

if (urlParams.has("ssapp")) {
	ssapp = true;
}

const desktopPopupLanguage = ssapp && urlParams.has("desktopLanguage") && normalizePopupTranslationLanguage(urlParams.get("ln"));
let reportedDesktopPopupLanguage = false;

if (ssapp) {
	document.documentElement.classList.remove("extension-popup-surface");
}

if (typeof window !== "undefined") {
	window.ssapp = ssapp;
}

var isExtensionOn = false;
var USERNAMES = [];

const HANDLE_STATUS_STATES = {
	ACTIVE: "active",
	READY: "ready",
	MISSING: "missing",
	NEEDS_PERMISSION: "needs-permission",
	ERROR: "error"
};
const HANDLE_STATUS_KEYS = ["ticker", "chatLog", "liveStats", "excelLog", "savedNames"];
const HANDLE_STATUS_LABELS = {
	ticker: ["file-status-ticker-source", "Ticker source"],
	chatLog: ["file-status-last-message", "Last message file"],
	liveStats: ["file-status-live-stats", "Live stats file"],
	excelLog: ["popup-excel-messages", "All chat messages (Excel)"],
	savedNames: ["file-status-names-log", "Names log"]
};
const popupHandleStatusState = {};
HANDLE_STATUS_KEYS.forEach((key) => {
	popupHandleStatusState[key] = createPopupHandleStatus();
});

function createPopupHandleStatus(overrides = {}) {
	return Object.assign({
		name: null,
		status: HANDLE_STATUS_STATES.MISSING,
		detail: "",
		persisted: false
	}, overrides);
}

function areHandleStatusEntriesEqual(a = {}, b = {}) {
	const fields = ["name", "status", "detail", "persisted"];
	return fields.every((field) => (a[field] || null) === (b[field] || null));
}

function mergeHandleStatusFromBackground(statusMap = {}) {
	let changed = false;
	Object.keys(statusMap || {}).forEach((key) => {
		if (!popupHandleStatusState[key]) {
			popupHandleStatusState[key] = createPopupHandleStatus();
		}
		const existing = popupHandleStatusState[key];
		const incoming = statusMap[key] || {};
		const merged = { ...existing, ...incoming };
		if (!areHandleStatusEntriesEqual(existing, merged)) {
			popupHandleStatusState[key] = merged;
			changed = true;
		}
	});
	if (changed) {
		renderHandleStatus();
	}
}

function formatPopupTranslation(key, fallback, values = {}) {
	return String(getTranslation(key, fallback)).replace(/\{(\w+)\}/g, function(match, name) {
		return Object.prototype.hasOwnProperty.call(values, name) ? values[name] : match;
	});
}

function getHandleStatusLabel(key, entry) {
	const label = HANDLE_STATUS_LABELS[key] || ["file-status-selected-file", "Selected file"];
	const fallback = formatPopupTranslation(label[0], label[1]);
	const fileName = entry.name || fallback;
	switch (entry.status) {
		case HANDLE_STATUS_STATES.ACTIVE:
			return formatPopupTranslation("file-status-active", "Active: {file}", { file: fileName });
		case HANDLE_STATUS_STATES.READY:
			return formatPopupTranslation("file-status-ready", "Ready: {file}", { file: fileName });
		case HANDLE_STATUS_STATES.NEEDS_PERMISSION:
			return entry.name
				? formatPopupTranslation("file-status-needs-permission-file", "Needs permission: {file}", { file: entry.name })
				: formatPopupTranslation("file-status-needs-permission", "Needs permission");
		case HANDLE_STATUS_STATES.ERROR:
			return entry.name
				? formatPopupTranslation("file-status-error-file", "Error: {file}", { file: entry.name })
				: formatPopupTranslation("file-status-file-error", "File error");
		default:
			return formatPopupTranslation("file-status-none", "No file selected");
	}
}

function getHandleStatusDetail(key, entry) {
	if (entry.status === HANDLE_STATUS_STATES.MISSING && key !== "ticker") return "";
	if (entry.detail) {
		return entry.detail;
	}
	if (entry.status === HANDLE_STATUS_STATES.MISSING) {
		return formatPopupTranslation("file-status-help-ticker", "Select a ticker source file to stream text");
	}
	if (!entry.persisted && (entry.status === HANDLE_STATUS_STATES.ACTIVE || entry.status === HANDLE_STATUS_STATES.READY)) {
		return formatPopupTranslation("file-status-reselect-after-reload", "Needs to be selected again after reloading.");
	}
	return "";
}

function renderHandleStatus() {
	document.querySelectorAll("[data-handle-status]").forEach((node) => {
		const key = node.dataset.handleStatus;
		const entry = popupHandleStatusState[key] || createPopupHandleStatus();
		const status = entry.status || HANDLE_STATUS_STATES.MISSING;
		node.dataset.status = status;
		node.dataset.persisted = entry.persisted ? "true" : "false";
		const labelNode = node.querySelector(".status-label");
		if (labelNode) {
			labelNode.textContent = getHandleStatusLabel(key, entry);
		}
		const detailNode = node.querySelector(".status-detail");
		if (detailNode) {
			const detailText = getHandleStatusDetail(key, entry);
			detailNode.textContent = detailText;
			detailNode.style.display = detailText ? "" : "none";
		}
	});
}

if (document.readyState === "complete" || document.readyState === "interactive") {
	renderHandleStatus();
} else {
	document.addEventListener("DOMContentLoaded", renderHandleStatus);
}

// Function to open Event Flow Editor
function openEventFlowEditor() {
    if (ssapp) {
        // Older desktop builds may acknowledge the request without opening the editor.
        function onEditorOpened(event) {
            if (event.source !== window.parent || !event.data || event.data.action !== 'switchToEventFlowEditorAck' || !event.data.opened) return;
            clearTimeout(fallback);
            window.removeEventListener('message', onEditorOpened);
        }
        const fallback = setTimeout(function() {
            window.removeEventListener('message', onEditorOpened);
            alert('In the desktop app, use the 🪤 Event Flow Editor option in the navigation menu.');
        }, 1000);
        window.addEventListener('message', onEditorOpened);
        try {
            window.parent.postMessage({ action: 'switchToEventFlowEditor' }, '*');
        } catch (e) {
            console.warn('Could not send postMessage to parent:', e);
        }
        return;
    }
    if (location.protocol === 'chrome-extension:' || location.protocol === 'moz-extension:') {
        chrome.runtime.sendMessage({ type: 'openEventFlowEditor' });
        return;
    }
    window.open('actions/index.html', '_blank');
}
// Make function available globally
window.openEventFlowEditor = openEventFlowEditor;
var WebMidi = null;
var webMidiInitialized = false;
var webMidiScriptLoaded = false;

function log(msg,a,b){
	console.log(msg,a,b);
}

function showSpotifyAuthToast(level, title, message) {
	const normalizedLevel = ['error', 'warning', 'info', 'success'].includes(level) ? level : 'info';
	try {
		if (typeof Toast !== 'undefined' && typeof Toast[normalizedLevel] === 'function') {
			Toast[normalizedLevel](title, message);
			return true;
		}
	} catch (_) {}
	try {
		if (window.parent && window.parent !== window && window.parent.Toast && typeof window.parent.Toast[normalizedLevel] === 'function') {
			window.parent.Toast[normalizedLevel](title, message);
			return true;
		}
	} catch (_) {}
	return false;
}

function getSpotifyAuthTroubleshootingText(result = null) {
	let text = 'Please ensure:\n'
		+ '1. Spotify integration is enabled\n'
		+ '2. Client ID and Secret are filled in\n'
		+ '3. Your redirect URIs are configured in Spotify app settings\n'
		+ '4. ' + getTranslation('spotify-personal-access', 'Personal apps need a Premium owner. The owner can add up to five other Spotify accounts.');
	if (result?.errorCode) {
		text += `\n5. OAuth error code: ${result.errorCode}`;
	}
	if (result?.redirectUriAttempted) {
		text += `\n6. Redirect URI attempted: ${result.redirectUriAttempted}`;
	}
	if (Array.isArray(result?.expectedRedirectUris) && result.expectedRedirectUris.length) {
		text += `\n7. Expected redirect URIs:\n- ${result.expectedRedirectUris.join('\n- ')}`;
	}
	return text;
}

function getSpotifyAuthErrorMessage(result) {
	if (!result || typeof result !== 'object') {
		return 'Unknown error';
	}
	return result.message || result.error || 'Unknown error';
}

let spotifyQuotaNoticeTimer;
let spotifyQuotaUntil = 0;

function renderSpotifyQuotaNotice() {
	const notice = document.getElementById('spotifyQuotaNotice');
	const remaining = spotifyQuotaUntil - Date.now();
	clearTimeout(spotifyQuotaNoticeTimer);
	notice.hidden = !(remaining > 0);
	if (notice.hidden) return;
	notice.textContent = getTranslation('spotify-quota', 'Spotify quota reached. Try again after {time}.')
		.replace('{time}', new Date(spotifyQuotaUntil).toLocaleString());
	spotifyQuotaNoticeTimer = setTimeout(renderSpotifyQuotaNotice, Math.min(remaining, 2147483647));
}

function setSpotifyAuthLabel(state) {
	const labels = {
		connect: ['spotify-connect', 'Connect to Spotify', '🔗\u00a0'],
		reconnect: ['spotify-reconnect', 'Reconnect to Spotify', ''],
		connecting: ['status-connecting', 'Connecting...', '⏳\u00a0'],
		waiting: ['spotify-wait-for-auth', 'Waiting for authorization...', '⏳\u00a0']
	};
	const [key, fallback, icon] = labels[state];
	const button = document.getElementById('spotifyAuthButton');
	button.querySelector('[aria-hidden]').textContent = icon;
	const label = button.querySelector('[data-translate]');
	label.dataset.translate = key;
	label.textContent = getTranslation(key, fallback);
}

let spotifySignOutExpiry;
function showSpotifyAccountActions(connected, clearSaved = false) {
	clearTimeout(spotifySignOutExpiry);
	const button = document.getElementById('spotifySignOutButton');
	const label = button.querySelector('[data-translate]');
	document.getElementById('spotifyAuthStatus').style.display = connected ? 'inline' : 'none';
	button.style.display = connected || clearSaved ? 'inline-block' : 'none';
	label.dataset.translate = clearSaved ? 'clear-saved-sign-in' : 'spotify-sign-out';
	label.textContent = getTranslation(label.dataset.translate, clearSaved ? 'Clear saved sign-in' : 'Sign Out');
	button.title = clearSaved ? label.textContent : getTranslation('sign-out-of-spotify', 'Sign out of Spotify');
}

function updateSpotifyConnectionStatus(saved) {
	const button = document.getElementById('spotifyAuthButton');
	if (!button || !saved) return;
	const hasToken = !!saved.spotifyAccessToken;
	// Spotify renews normal sessions. Only an access token without renewal ages out here.
	const expiry = !saved.spotifyRefreshToken && Number(saved.spotifyTokenExpiry);
	const connected = hasToken && (!expiry || expiry > Date.now());
	showSpotifyAccountActions(connected, !connected && (hasToken || !!saved.spotifyRefreshToken));
	if (connected && expiry) {
		spotifySignOutExpiry = setTimeout(() => updateSpotifyConnectionStatus(saved), Math.min(expiry - Date.now(), 2147483647));
	}
	if (!button.disabled && (connected || saved.spotifyReconnectNeeded)) {
		setSpotifyAuthLabel('reconnect');
	}
	const limits = saved.spotifyQuotaLimits;
	spotifyQuotaUntil = connected && limits && limits.clientId === saved.spotifyClientId?.textsetting
		? Math.max(0, ...Object.values(limits.endpoints || {})) : 0;
	renderSpotifyQuotaNotice();
}

function handleSpotifyAuthResultFromBackground(result) {
	const spotifyAuthButton = document.getElementById('spotifyAuthButton');
	if (!spotifyAuthButton) {
		return;
	}

	const callbackDiv = document.getElementById('spotifyCallbackDiv');
	const manualLinkContainer = document.getElementById('spotifyManualLinkContainer');
	const manualLinkField = document.getElementById('spotifyManualAuthUrl');
	const callbackInput = document.getElementById('spotifyCallbackInput');

	console.log('Spotify auth result from background:', result);
	if (result?.waitingForManualCallback || result?.waitingForCallback) {
		spotifyAuthButton.disabled = true;
		setSpotifyAuthLabel('waiting');

		if (callbackDiv) {
			const waitingForManual = !!result.waitingForManualCallback;
			callbackDiv.style.display = waitingForManual ? 'block' : 'none';
			if (!waitingForManual && callbackInput) {
				callbackInput.value = '';
			}
		}

		if (manualLinkContainer) {
			if (result?.manualAuthUrl && result.waitingForManualCallback) {
				manualLinkContainer.style.display = 'block';
				if (manualLinkField) {
					SSNLinkPrivacy.set(manualLinkField, result.manualAuthUrl);
				}
			} else {
				manualLinkContainer.style.display = 'none';
				if (manualLinkField) {
					if (window.SSNLinkPrivacy) SSNLinkPrivacy.set(manualLinkField, '');
				}
			}
		}

		if (result?.message) {
			console.log(result.message);
			if (result.waitingForManualCallback) {
				if (!showSpotifyAuthToast('info', 'Spotify OAuth', result.message)) {
					alert(result.message);
				}
			}
		}

		return;
	}

	spotifyAuthButton.disabled = false;
	setSpotifyAuthLabel(result?.success ? 'reconnect' : 'connect');

	if (result?.success) {
		showSpotifyAccountActions(true);
		if (callbackDiv) {
			callbackDiv.style.display = 'none';
		}
		if (callbackInput) {
			callbackInput.value = '';
		}
		if (manualLinkContainer) {
			manualLinkContainer.style.display = 'none';
		}
		if (manualLinkField) {
			if (window.SSNLinkPrivacy) SSNLinkPrivacy.set(manualLinkField, '');
		}
		console.log('Spotify connected successfully.');
        if (result?.warning) {
            alert('Spotify connected, but playback access is limited:\n\n' + result.warning);
        }
		} else {
			const errorCode = result?.errorCode || 'SPOTIFY_OAUTH_ERROR';
			const errorMsg = getSpotifyAuthErrorMessage(result);
			console.error(`Spotify auth failed (async result) [${errorCode}]:`, errorMsg, result);
			const composed = `[${errorCode}] ${errorMsg}`;
			showSpotifyAuthToast('error', 'Spotify OAuth Error', composed);
			alert('Failed to connect to Spotify. Error: ' + composed + '\n\n' + getSpotifyAuthTroubleshootingText(result));
		}
	}

window.handleSpotifyAuthResultFromBackground = handleSpotifyAuthResultFromBackground;

// MIDI-related functions
async function loadWebMidiScript(callback) {
	const script = document.createElement("script");
	script.type = "text/javascript";
	script.src = "./thirdparty/webmidi3.js";
	script.onload = callback; // Run the callback once the script loads
	script.onerror = () => {
		console.error("Failed to load WebMidi script.");
	};
	document.body.appendChild(script);
}

async function initializeMIDIDropdown() {
	try {
		await WebMidi.enable();
		console.log("WebMidi enabled!");
		webMidiInitialized = true;
		
		// Initial population of all MIDI selects
		updateAllMidiSelects();
		
		// Handle device changes
		WebMidi.addListener("connected", updateAllMidiSelects);
		WebMidi.addListener("disconnected", updateAllMidiSelects);
		
	} catch(e) {
		console.log("Failed to initialize WebMidi:", e);
	}
}

async function disableWebMidi() {
	if (webMidiInitialized && WebMidi) {
		try {
			console.log("Disabling WebMidi...");
			
			// Remove listeners
			WebMidi.removeListener("connected");
			WebMidi.removeListener("disconnected");
			
			// Disable WebMidi to release all MIDI devices
			await WebMidi.disable();
			webMidiInitialized = false;
			
			// Don't clear the MIDI device selects - preserve user's selections
			// The dropdowns will be repopulated when MIDI is re-enabled
			
			console.log("WebMidi disabled successfully");
		} catch (e) {
			console.error("Failed to disable WebMidi:", e);
		}
	}
}

async function handleMidiToggle(enabled) {
	if (enabled) {
		if (!webMidiScriptLoaded) {
			// Load WebMidi script first
			loadWebMidiScript(async () => {
				webMidiScriptLoaded = true;
				await initializeMIDIDropdown();
			});
		} else if (!webMidiInitialized) {
			// Script already loaded, just initialize
			await initializeMIDIDropdown();
		}
	} else {
		// Disable WebMidi to release devices
		await disableWebMidi();
	}
}

if (typeof(chrome.runtime)=='undefined'){
	
	chrome = {};
	chrome.browserAction = {};
	chrome.browserAction.setIcon = function(icon){}
	chrome.runtime = {}
	chrome.runtime.id = 1;
	
	// Add chrome.storage API for Electron
	chrome.storage = {
		local: {
			get: function(keys, callback) {
				// Use localStorage as a fallback for Electron
				if (typeof callback === 'function') {
					const result = {};
					const keysArray = Array.isArray(keys) ? keys : [keys];
					keysArray.forEach(key => {
						const value = localStorage.getItem('chrome_storage_' + key);
						if (value !== null) {
							try {
								result[key] = JSON.parse(value);
							} catch (e) {
								result[key] = value;
							}
						}
					});
					setTimeout(() => callback(result), 0);
				}
			},
			set: function(items, callback) {
				// Use localStorage as a fallback for Electron
				Object.keys(items).forEach(key => {
					localStorage.setItem('chrome_storage_' + key, JSON.stringify(items[key]));
				});
				if (typeof callback === 'function') {
					setTimeout(() => callback(), 0);
				}
			},
			remove: function(keys, callback) {
				const keysArray = Array.isArray(keys) ? keys : [keys];
				keysArray.forEach(key => {
					localStorage.removeItem('chrome_storage_' + key);
				});
				if (typeof callback === 'function') {
					setTimeout(() => callback(), 0);
				}
			}
		},
		sync: {
			get: function(keys, callback) {
				// Use local storage for sync in Electron
				chrome.storage.local.get(keys, callback);
			},
			set: function(items, callback) {
				// Use local storage for sync in Electron
				chrome.storage.local.set(items, callback);
			},
			remove: function(keys, callback) {
				// Use local storage for sync in Electron
				chrome.storage.local.remove(keys, callback);
			}
		}
	};
	
	log("pop up started");
	
	if (typeof require !== "undefined"){
		var { ipcRenderer, contextBridge, shell } = require("electron");
		window.shell = shell;
		
		ssapp = true;
		if (typeof window !== "undefined") {
			window.ssapp = true;
		}
		
		try {
			window.showOpenFilePicker = async function (a = null, c = null) {
				var importFile = await ipcRenderer.sendSync("showOpenDialog", "");
				return importFile;
			}; 
		} catch(e){}
	
	} else {
		var ipcRenderer = {};
		ipcRenderer.sendSync = function(){};
		ipcRenderer.invoke = function(){};
		ipcRenderer.on = function(){};
		console.warn("This isn't a functional mode; not yet at least.");
	}
	
	
	try {
		
		var onMessageCallback = function (a, b, c) {};

		chrome.runtime.onMessage = {};
		chrome.runtime.onMessage.addListener = function (callback) {
			onMessageCallback = callback;
		};

		ipcRenderer.on("fromMain", (event, ...args) => {
			log("FROM MAIN", args);
			
			var sender = {};
			sender.tab = {};
			sender.tab.id = null;

			// Check if this is a callback response
			if (args[0] && args[0].callbackId && pendingCallbacks.has(args[0].callbackId)) {
				const { callback, timeoutId } = pendingCallbacks.get(args[0].callbackId);
				clearTimeout(timeoutId);
				pendingCallbacks.delete(args[0].callbackId);
				callback(args[0]);
				return;
			}

			if (args[0] && args[0].forPopup) {
				log("for pop up");
				onMessageCallback(args[0], sender, function (response) {
					if (event.returnValue) {
						event.returnValue = response;
					}
					ipcRenderer.send("fromMainResponse", response);
				});
			} else {
				log("some returned promise probably");
				update(args[0], false);
			}
		});
		
		ipcRenderer.on("fromBackground", (event, ...args) => {
			log("FROM BACKGROUND", args);

			var sender = {};
			sender.tab = {};
			sender.tab.id = null;

			if (args[0]) {
				onMessageCallback(args[0], sender, function (response) {
					if (event.returnValue) {
						event.returnValue = response;
					}
					ipcRenderer.send("fromBackgroundResponse", response);
				});
			}
		});
		
	} catch(e){
		console.error(e);
	}
	
	// Store callbacks with unique IDs
	const pendingCallbacks = new Map();
	let callbackIdCounter = 0;
	
		chrome.runtime.sendMessage = async function(data, callback){ // every single response, is either nothing, or update()
			if (typeof(callback) == "function") {
				// Generate unique callback ID
				const callbackId = ++callbackIdCounter;
				const isGetSettingsRequest = !!(data && data.cmd === "getSettings");
				const isLLMProviderTestRequest = !!(data && (data.cmd === "testLLMProvider" || data.cmd === "testCensorModel"));
				const isAiEventRequest = !!(data && data.cmd === "aiEvent");
				const isPointsBackupRequest = !!(data && (data.cmd === "importPointsData" || data.cmd === "exportPointsData"));
				const timeoutMs = isPointsBackupRequest ? 120000 : isAiEventRequest ? 195000 : data?.cmd === "testCensorModel" ? getCensorTestTimeout(data.model) : isLLMProviderTestRequest ? 60000 : (isGetSettingsRequest ? 3000 : 500);
				
				// Create promise with timeout
				const promise = new Promise((resolve) => {
					// Store callback with timeout
					// The native file dialog completes when the user selects a file or cancels. Never resend it.
					const timeoutId = data && data.cmd === "musicSelectFile" ? null : setTimeout(() => {
						pendingCallbacks.delete(callbackId);
						if (isPointsBackupRequest) {
							// Database work may still be running. Never resend an import on timeout.
							resolve({ success: false, error: data.cmd === "importPointsData"
								? 'Points import timed out waiting for a response. It may still be running. Check your balances before importing again.'
								: 'Points export timed out waiting for a response. Please try again.' });
							return;
						}
						if (isLLMProviderTestRequest || isAiEventRequest) {
							// The provider may still be working. Never resubmit a timed-out test.
							resolve({ success: false, error: isAiEventRequest ? 'AI overlay request timed out.' : 'Connection test timed out.' });
							return;
						}
						if (isGetSettingsRequest) {
							// For startup hydration, avoid forcing a synchronous fallback from potentially stale cache.
							// Let periodic retries continue, and allow late async callback responses to update the UI.
							resolve(undefined);
							return;
						}
						// For other messages, keep sync fallback behavior.
						const response = ipcRenderer.sendSync('fromPopup', data);
						resolve(response);
					}, timeoutMs);
				
				pendingCallbacks.set(callbackId, { 
					callback: resolve, 
					timeoutId 
				});
			});
			
			// Send message with callback ID
			ipcRenderer.send('fromPopup', { ...data, callbackId });
			
			// Wait for response
			const response = await promise;
			callback(response);
		} else {
			// No callback, use sync as before
			let response = await ipcRenderer.sendSync('fromPopup',data);
		}
	};
	chrome.runtime.getManifest = function(){
		return false; // I'll need to add version info eventually
	}
	
	chrome.runtime.getURL = function(path){
		// In Electron, construct URL relative to the app's base path
		// Remove leading slash if present
		if (path.startsWith('/')) {
			path = path.substring(1);
		}
		// Get the current window location and construct relative URL
		const baseUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
		return baseUrl + path;
	}
	
	// Add chrome.tabs API for Electron
	chrome.tabs = {
		create: function(options) {
			if (options && options.url) {
				if (typeof require !== "undefined" && window.shell && !/^file:/i.test(options.url)) {
					window.shell.openExternal(options.url);
				} else {
					// Open local pages in SSApp so the OS file association is never used.
					window.open(options.url, '_blank');
				}
			}
		}
	}
	
	try {
		window.prompt = async function(title, val, message=""){
			log("window.prompt");
			return ipcRenderer.sendSync('prompt', {title, val, message}); // call if needed in the future
		};
	} catch(err) {
		console.error(err);
	}
	
	new Promise((resolve, reject) => {
	   try {
		  `+text+`
	   } catch(err) {
		   try {
		  throw { name: err.name, message: err.message, stack: err.stack }
		   } catch(e){}
	   }
	})
} else {
	window.prompt = async function(message, defaultValue = "") {
		return await new Promise(resolve => {
		  const modal = document.createElement("div");
		  modal.className = "arc-modal";
		  
		  const dialog = document.createElement("div");
		  dialog.className = "arc-dialog";
		  
		  const text = document.createElement("p");
		  text.textContent = message;
		  
		  const input = document.createElement("input");
		  input.type = "text";
		  input.value = defaultValue;
		  input.className = "arc-input";
		  
		  const buttonContainer = document.createElement("div");
		  buttonContainer.className = "arc-button-container";
		  
		  const cancelBtn = document.createElement("button");
		  cancelBtn.textContent = "Cancel";
		  cancelBtn.className = "arc-button arc-cancel-button";
		  cancelBtn.onclick = () => {
			document.body.removeChild(modal);
			resolve(null);
		  };
		  
		  const okBtn = document.createElement("button");
		  okBtn.textContent = "OK";
		  okBtn.className = "arc-button arc-ok-button";
		  okBtn.onclick = () => {
			document.body.removeChild(modal);
			resolve(input.value);
		  };
		  
		  buttonContainer.appendChild(cancelBtn);
		  buttonContainer.appendChild(okBtn);
		  
		  dialog.appendChild(text);
		  dialog.appendChild(input);
		  dialog.appendChild(buttonContainer);
		  modal.appendChild(dialog);
		  document.body.appendChild(modal);
		  
		  input.focus();
		  input.select();
		  
		  input.addEventListener("keydown", e => {
			if (e.key === "Enter") {
			  okBtn.click();
			} else if (e.key === "Escape") {
			  cancelBtn.click();
			}
		  });
		});
	}
}

async function copyStreamId(event) {
	var button = event.currentTarget;
	var sessionId = lastResponse && lastResponse.streamID;
	var originalLabel = button.innerHTML;
	button.disabled = true;
	try {
		if (!sessionId) {
			button.textContent = "[stream ID unavailable]";
			return;
		}
		await navigator.clipboard.writeText(sessionId);
		button.textContent = "[stream ID copied]";
	} catch (error) {
		button.textContent = "[copy failed; try again]";
	} finally {
		setTimeout(function() {
			button.innerHTML = originalLabel;
			button.disabled = false;
		}, 2000);
	}
}

function copyToClipboard(event) {
	var button = event.currentTarget || event.target.closest("[data-copy]");
	
	// if (event.target.parentNode.parentNode.querySelector("[data-raw] a[href]")){ // DEPRECATED data-raw
	// Find the closest link container
	const linkContainer = event.target.closest('[data-link-container], .link');
	if (!linkContainer) {
		console.error('Could not find .link container');
		return;
	}
	
	// Find the div with the .raw property within this container
	const linkOwnerDiv = linkContainer.querySelector('[data-raw]');
	if (linkOwnerDiv && linkOwnerDiv.raw) {
		navigator.clipboard.writeText(linkOwnerDiv.raw).then(function() {
			var originalLabel = button.innerHTML;
			var originalMinWidth = button.style.minWidth;
			button.style.minWidth = button.offsetWidth + "px";
			button.textContent = getTranslation("nc-audience-copied", "Copied.");
			button.disabled = true;
			setTimeout(function() {
				button.innerHTML = originalLabel;
				button.style.minWidth = originalMinWidth;
				button.disabled = false;
			}, 1200);
		}, function(err) {
			console.error('Could not copy text: ', err);
		});
	} else {
		console.error('Could not find element with raw URL to copy');
	}
}

function getEditableGeneratedLinkConfig(targetId) {
	// Only pages whose controls use an independent getTargetMap namespace belong here.
	// Template collections, games, and commerce have separate configuration flows.
	var pages = {
		dock: ["dock.html", "Main Chat"],
		overlay: ["featured.html", "Featured Chat (Classic)"],
		multialerts: ["multi-alerts.html", "Multi-Stream Alert Box"],
		eventsdashboard: ["events.html", "Activity Feed / Events"],
		reactions: ["reactions.html", "Reactions"],
		emoteswall: ["emotes.html", "Emote Wall"],
		hypemeter: ["hype.html", "Viewer Count & Chat Activity"],
		meta: ["meta.html", "Meta Bar"],
		tipjar: ["tipjar.html", "Tip Jar"],
		waitlist: ["waitlist.html", "Waitlist"],
		flowactions: ["actions.html", "Flow Actions"],
		giveaway: ["giveaway.html", "Giveaway"],
		poll: ["poll.html", "Poll"],
		map: ["map.html", "Map"],
		credits: ["credits.html", "Credits"],
		leaderboard: ["leaderboard.html", "Leaderboard"],
		scoreboard: ["scoreboard.html", "Scoreboard"],
		ticker: ["ticker.html", "Ticker"],
		wordcloud: ["wordcloud.html", "Word Cloud"],
		"custom-gif-commands": ["gif.html", "Custom GIF Commands"],
		timer: ["timer.html", "Timer"],
		spotify: ["spotify-overlay.html", "Spotify"]
	};
	var page = Object.prototype.hasOwnProperty.call(pages, targetId) ? pages[targetId] : null;
	return page ? { path: page[0], label: page[1] } : null;
}

function getPinnableOverlayLabel(id) {
	if (id === "flowactions") return "";
	if (id === "chatoverlaytemplate") return "Pre-styled chat";
	if (id === "overlay") return "Featured Chat";
	if (id === "stickeroverlay") return "Stickers";
	if (id === "hypetrain") return "Hype Train";
	if (id === "captionsoverlay") return "Captions";
	if (id === "aioverlay") return "AI Co-host";
	const config = getEditableGeneratedLinkConfig(id);
	return config ? config.label : "";
}

function normalizeEditableGeneratedLink(rawUrl, targetId) {
	var config = getEditableGeneratedLinkConfig(targetId);
	if (!config) throw new Error("This link editor is not available.");
	var trimmed = String(rawUrl || "").trim();
	if (!trimmed) {
		throw new Error("Paste an existing " + config.label + " link.");
	}

	var targetElement = document.getElementById(targetId);
	var targetBase = targetElement && targetElement.raw ? targetElement.raw : baseURL;
	var parsed;

	try {
		if (trimmed.charAt(0) === "?") {
			parsed = new URL(trimmed, targetBase);
		} else {
			parsed = new URL(trimmed);
		}
	} catch (error) {
		throw new Error("That does not look like a complete link.");
	}

	if (["http:", "https:", "file:"].indexOf(parsed.protocol) === -1) {
		throw new Error("Only web or local file links can be edited.");
	}

	var expectedFile = config.path;
	var fileName = parsed.pathname.split("/").pop().toLowerCase();
	if (!expectedFile || fileName !== expectedFile) {
		throw new Error("Paste a " + config.label + " " + expectedFile + " link here.");
	}

	if (!parsed.searchParams.get("session") && !parsed.searchParams.get("room")) {
		throw new Error("That link is missing its session ID.");
	}

	if (targetId === "giveaway") parsed.searchParams.set("managed", "");
	return parsed;
}

function decodeImportedCssParamValue(encodedValue) {
	try {
		return decodeURIComponent(atob(String(encodedValue || "").replace(/ /g, "+")));
	} catch (error) {
		return null;
	}
}

function getImportedParamCheckboxState(params, paramValue, allParamValues) {
	var parts = String(paramValue || "").split("=");
	var rawKey = parts.shift();
	var expectedValue = parts.length ? parts.join("=") : null;
	var effectiveKey = normalizeParamKey(rawKey);
	var values = params.getAll(effectiveKey);

	if (!values.length) {
		return false;
	}

	if (expectedValue !== null) {
		return values.indexOf(expectedValue) !== -1;
	}

	if (rawKey === "chromaalpha") {
		return values.some(function(value) {
			return /^(?:[0-9a-f]{4}|[0-9a-f]{8})$/i.test(String(value || "").replace("#", ""));
		});
	}
	if (rawKey === "chromacolor") {
		return /^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(values[0]) && values[0] !== "fff";
	}

	var hasFixedSibling = allParamValues.some(function(candidate) {
		var candidateParts = String(candidate || "").split("=");
		return candidateParts.length > 1 && normalizeParamKey(candidateParts[0]) === effectiveKey;
	});

	if (hasFixedSibling) {
		return values.indexOf("") !== -1;
	}

	return true;
}

function findImportedOptionValue(selectElement, paramKey, params) {
	if (paramKey === "ttsprovider" && !params.has(paramKey)) {
		return { found: true, value: "system" };
	}

	var directValue = params.get(paramKey);
	var options = Array.prototype.slice.call(selectElement.options || []);

	if (directValue !== null) {
		var exactOption = options.find(function(option) {
			return option.value === directValue;
		});
		if (exactOption) {
			return { found: true, value: exactOption.value };
		}
	}

	for (var i = 0; i < options.length; i++) {
		var option = options[i];
		if (!option.value || option.value.indexOf("=") === -1) {
			continue;
		}

		var optionParams = new URLSearchParams(option.value);
		var matched = true;
		var matchedCount = 0;
		optionParams.forEach(function(value, key) {
			matchedCount++;
			if (params.get(key) !== value) {
				matched = false;
			}
		});
		if (matched && matchedCount) {
			return { found: true, value: option.value };
		}
	}

	if (directValue !== null) {
		return { found: true, value: directValue };
	}

	return { found: false, value: "" };
}

function getImportedControlDefaultValue(element) {
	if (!element) {
		return "";
	}

	if (String(element.tagName || "").toUpperCase() === "SELECT") {
		var options = Array.prototype.slice.call(element.options || []);
		var defaultOption = options.find(function(option) {
			return option.defaultSelected;
		}) || options[0];
		return defaultOption ? String(defaultOption.value || "") : "";
	}

	return element.defaultValue === undefined || element.defaultValue === null
		? ""
		: String(element.defaultValue);
}

function saveImportedLinkControl(element, type, setting, value) {
	chrome.runtime.sendMessage({
		cmd: "saveSetting",
		type: type,
		target: element.dataset.target || null,
		setting: setting,
		value: value
	}, function() {});
}

function applyImportedGeneratedLink(targetId, parsedUrl) {
	var targetMap = getTargetMap();
	var paramNum = targetMap[targetId];
	var targetElement = document.getElementById(targetId);
	if (!paramNum || !targetElement) {
		throw new Error("This link editor is not available.");
	}

	var params = parsedUrl.searchParams;
	if (targetId === 'reactions') {
		var minInput = document.getElementById('reactions-minlikes');
		var minimum = validReactionMinimum(minInput, params.has('minlikes') ? params.get('minlikes') : minInput.defaultValue);
		if (params.has('minlikes') && minimum !== params.get('minlikes')) params.set('minlikes', minimum);
	}
	if (targetId === 'multialerts') params.forEach(function(value, key) { ensureAlertEffectForKey(key); });
	var paramType = "param" + paramNum;
	var numberType = paramNum === 1 ? "numbersetting" : "numbersetting" + paramNum;
	var textType = "textparam" + paramNum;
	var optionType = "optionparam" + paramNum;
	var checkboxSelector = "input[data-" + paramType + "]";
	var checkboxes = Array.prototype.slice.call(document.querySelectorAll(checkboxSelector));
	var allParamValues = checkboxes.map(function(element) {
		return element.dataset[paramType];
	});
	var linkOwnedNumberKeys = { ttspitch: true };
	allParamValues.forEach(function(value) {
		var rawKey = String(value || "").split("=")[0];
		linkOwnedNumberKeys[normalizeParamKey(rawKey)] = true;
	});
	var loadedControlCount = 0;

	checkboxes.forEach(function(element) {
		var nextChecked = getImportedParamCheckboxState(params, element.dataset[paramType], allParamValues);
		if (element.id === "ttsDuck") document.getElementById("ttsDuckControls").hidden = !nextChecked;
		if (nextChecked) {
			loadedControlCount++;
		}
		if (element.checked !== nextChecked) {
			element.checked = nextChecked;
			saveImportedLinkControl(element, paramType, element.dataset[paramType], nextChecked);
		}
	});

	var numberSelector = "[data-" + numberType + "]";
	Array.prototype.slice.call(document.querySelectorAll(numberSelector)).forEach(function(element) {
		var setting = element.dataset[numberType];
		var effectiveKey = normalizeParamKey(setting);
		if (paramNum === 1 && !linkOwnedNumberKeys[effectiveKey]) {
			return;
		}
		var importedValue = null;

		if (setting === "chromaalpha") {
			var chromaValue = params.get("chroma");
			if (chromaValue && /^(?:[0-9a-f]{4}|[0-9a-f]{8})$/i.test(chromaValue.replace("#", ""))) {
				importedValue = getPercentFromChromaValue(chromaValue);
			}
		} else if (params.has(effectiveKey)) {
			importedValue = params.get(effectiveKey);
		}

		if (importedValue === null || importedValue === undefined) {
			importedValue = getImportedControlDefaultValue(element);
		} else {
			loadedControlCount++;
		}

		importedValue = String(importedValue);
		if (element.value !== importedValue) {
			element.value = importedValue;
			saveImportedLinkControl(element, numberType, setting, importedValue);
		}
		updateRangeDisplay(element);
	});

	var textSelector = "[data-" + textType + "]";
	Array.prototype.slice.call(document.querySelectorAll(textSelector)).forEach(function(element) {
		var setting = element.dataset[textType];
		var importedValue = null;
		var found = false;

		if (setting === "cssb64") {
			["cssb64", "base64css", "b64css", "cssbase64"].some(function(alias) {
				if (!params.has(alias)) {
					return false;
				}
				var decoded = decodeImportedCssParamValue(params.get(alias));
				if (decoded !== null) {
					importedValue = decoded;
					found = true;
				}
				return true;
			});
		} else if (setting === "chromacolor") {
			if (getImportedParamCheckboxState(params, setting, allParamValues)) {
				importedValue = formatHexColor(parseColorValue(params.get("chroma")));
				found = true;
			}
		} else if (params.has(setting)) {
			importedValue = params.get(setting);
			found = true;
		}

		if (!found) {
			importedValue = getImportedControlDefaultValue(element);
		} else {
			loadedControlCount++;
		}

		if (element.value !== importedValue) {
			element.value = importedValue;
			saveImportedLinkControl(element, textType, setting, importedValue);
		}
		handleColorAndPalette(element);
		if (setting === "namecolors") element.dispatchEvent(new Event("namecolors-loaded"));
		if (setting === "sourceicons") element.dispatchEvent(new Event("sourceicons-loaded"));
		if (commaTagInputs.indexOf(element.id) !== -1) {
			refreshCommaTagInput(element.id);
		} else if (userTypes.indexOf(element.id) !== -1) {
			updateUsernameList(element.id);
		}
	});

	var optionSelector = "[data-" + optionType + "]";
	Array.prototype.slice.call(document.querySelectorAll(optionSelector)).forEach(function(element) {
		var setting = element.dataset[optionType];
		var imported = findImportedOptionValue(element, setting, params);
		if (!imported.found) {
			imported.value = getImportedControlDefaultValue(element);
		} else {
			loadedControlCount++;
		}

		if (element.value !== imported.value) {
			if (imported.found) {
				ensureSelectValueOption(element, imported.value);
			}
			element.value = imported.value;
			saveImportedLinkControl(element, optionType, setting, imported.value);

			if (element.dataset.optionsetting) {
				saveImportedLinkControl(element, "optionsetting", element.dataset.optionsetting, imported.value);
			}
		}
		if (element.dataset.palette) {
			syncColorHelpers(element);
		}
		if (element.dataset.optionsetting) {
			handleOptionSetting(element, false);
		}
		if (paramNum !== 1 && setting === "ttsprovider") {
			var providerSettingType = "optionsetting" + paramNum;
			if (element.dataset[providerSettingType]) {
				saveImportedLinkControl(element, providerSettingType, element.dataset[providerSettingType], imported.value);
			}
			if (paramNum === 2) handleTTSProvider2Visibility(imported.value);
			if (paramNum === 18) handleTTSProvider18Visibility(imported.value);
		}

	});

	if (targetId === "overlay") {
		var presetSelector = document.getElementById("featured-preset-select");
		if (presetSelector) {
			presetSelector.value = "";
			saveImportedLinkControl(presetSelector, "optionsetting", "featuredOverlayStyle", "");
			applyFeaturedOverlayPreset("");
		}
	}

	setGeneratedLink(targetElement, parsedUrl.href);
	if (targetId === 'hypemeter') syncStylePreview(document.getElementById('hype-display-style'));
	if (targetId === 'multialerts') syncMultiAlertsPreview();
	if (targetId === 'reactions') syncReactionStylePreview();
	if (targetId === "dock") {
		syncChatOverlayTemplateLinkFromDock();
		updateStreamElementsImporterLink();
	}

	return loadedControlCount;
}

function showImportedLinkStatus(targetId, loadedControlCount) {
	var status = document.getElementById(targetId + "-edit-status");
	if (!status) {
		return;
	}
	status.textContent = "Existing link loaded (" + loadedControlCount + " options). Customize it below, then copy the updated link.";
	status.classList.add("visible");
}

function openEditGeneratedLinkDialog(targetId, forGoalCommand = false) {
	var config = getEditableGeneratedLinkConfig(targetId);
	if (!config) return;
	var previousFocus = document.activeElement;
	var modal = document.createElement("div");
	modal.className = "arc-modal";
	modal.setAttribute("role", "dialog");
	modal.setAttribute("aria-modal", "true");
	modal.setAttribute("aria-label", "Edit an existing " + config.label + " link");

	var dialog = document.createElement("div");
	dialog.className = "arc-dialog";

	var title = document.createElement("p");
	title.textContent = "Edit an existing " + config.label + " link";

	var note = document.createElement("span");
	note.className = "edit-link-dialog-note";
	note.textContent = "Paste the old " + config.path + " link. This replaces only the " + config.label + " link controls. Other overlays and your global stream ID stay unchanged; links already in OBS are not changed.";
	if (forGoalCommand) note.textContent = "Loading this link replaces the current Tip Jar settings in this popup.";

	var input = document.createElement("input");
	input.type = "password";
	input.className = "arc-input";
	input.placeholder = "https://socialstream.ninja/" + config.path + "?session=...";
	input.autocomplete = "off";
	input.setAttribute("aria-label", "Existing " + config.label + " link");
	var currentLinkElement = document.getElementById(targetId);
	input.value = currentLinkElement && currentLinkElement.raw ? currentLinkElement.raw : "";

	var errorBox = document.createElement("div");
	errorBox.className = "edit-link-dialog-error";
	errorBox.setAttribute("role", "alert");

	var buttonContainer = document.createElement("div");
	buttonContainer.className = "arc-button-container";

	var cancelButton = document.createElement("button");
	cancelButton.type = "button";
	cancelButton.textContent = "Cancel";
	cancelButton.className = "arc-button arc-cancel-button";

	var loadButton = document.createElement("button");
	loadButton.type = "button";
	loadButton.textContent = "Load link";
	loadButton.className = "arc-button arc-ok-button";

	function closeDialog() {
		if (modal.parentNode) {
			modal.parentNode.removeChild(modal);
		}
		if (previousFocus && document.contains(previousFocus)) previousFocus.focus();
	}

	cancelButton.onclick = closeDialog;
	loadButton.onclick = function() {
		try {
			var parsedUrl = normalizeEditableGeneratedLink(input.value, targetId);
			if (forGoalCommand && (parsedUrl.searchParams.get("session") || parsedUrl.searchParams.get("room")) !== lastResponse?.streamID) {
				throw new Error("That goal belongs to a different session. Load a goal from this session.");
			}
			var loadedControlCount = applyImportedGeneratedLink(targetId, parsedUrl);
			if (targetId === "dock") updateFirstTimerUiState();
			closeDialog();
			if (forGoalCommand) {
				const feedback = document.getElementById("tipjar-command-feedback");
				feedback.querySelector('[role="status"]').textContent = "Goal settings loaded. Choose Set or Reset.";
				feedback.querySelector("button").hidden = true;
				document.querySelector('[data-action="' + feedback.pendingCommand.cmd + '"]').focus();
				return;
			}
			showImportedLinkStatus(targetId, loadedControlCount);
			showPopupToast("success", config.label + " link loaded", "Customize it below, then copy the updated link.");
		} catch (error) {
			errorBox.textContent = error && error.message ? error.message : "The link could not be loaded.";
			input.focus();
		}
	};

	modal.addEventListener("keydown", function(event) {
		if (event.key === "Enter" && event.target === input) {
			event.preventDefault();
			loadButton.click();
		} else if (event.key === "Escape") {
			event.preventDefault();
			closeDialog();
		} else if (event.key === "Tab") {
			if (event.shiftKey && document.activeElement === input) {
				event.preventDefault();
				loadButton.focus();
			} else if (!event.shiftKey && document.activeElement === loadButton) {
				event.preventDefault();
				input.focus();
			}
		}
	});

	modal.addEventListener("click", function(event) {
		if (event.target === modal) {
			closeDialog();
		}
	});

	if (window.SSNLinkPrivacy) {
		var reveal = document.createElement("button");
		reveal.type = "button";
		reveal.className = "arc-button arc-cancel-button";
		SSNLinkPrivacy.setupRevealButton(input, reveal);
		buttonContainer.appendChild(reveal);
	}
	buttonContainer.appendChild(cancelButton);
	buttonContainer.appendChild(loadButton);
	dialog.appendChild(title);
	dialog.appendChild(note);
	dialog.appendChild(input);
	dialog.appendChild(errorBox);
	dialog.appendChild(buttonContainer);
	modal.appendChild(dialog);
	document.body.appendChild(modal);
	input.focus();
	input.select();
}

var translation = {};

function getTranslation(key, value=false){ 
	if (translation.innerHTML && (key in translation.innerHTML)){ // these are the proper translations
		return translation.innerHTML[key];
	} else if (translation.miscellaneous && (key in translation.miscellaneous)){ 
		return translation.miscellaneous[key];
	} else if (value!==false){
		return value;
	} else {
		return key.replaceAll("-", " "); //
	}
}
function translatePopupAttribute(ele, attribute, values) {
	if (!ele[attribute]) return;
	// A game's numeric default (e.g. 25) can also be an unrelated translation key (2.5).
	if (attribute === "placeholder" && (ele.dataset.gameParam || ele.id === "grandprix-goal") && isFinite(ele.placeholder)) return;
	var saved = ele._popupTranslationAttributes || (ele._popupTranslationAttributes = {});
	var item = saved[attribute];
	if (!item || ele[attribute] !== item.value) {
		item = { key: ele[attribute].toLowerCase().replace(/[^a-zA-Z0-9\s\-]/g, '').replace(/[\n\t\r]/g, '').trim().replaceAll(" ", "-") };
		saved[attribute] = item;
	}
	if (item.key in values) ele[attribute] = values[item.key];
	item.value = ele[attribute];
}

function setPopupTranslatedContent(ele, html) {
	var controls = ele.querySelectorAll('input, select, textarea, button');
	if (!controls.length) {
		ele.innerHTML = html;
		return;
	}
	var template = document.createElement('template');
	template.innerHTML = html;
	var translatedControls = template.content.querySelectorAll('input, select, textarea, button');
	// Translation strings can share a label across different setting namespaces.
	// Keep the actual controls, their values, and their bound handlers.
	if (controls.length !== translatedControls.length) return;
	for (var i = 0; i < controls.length; i++) {
		if (controls[i].tagName !== translatedControls[i].tagName) return;
	}
	var focusedControl = ele.contains(document.activeElement) ? document.activeElement : null;
	for (var i = 0; i < controls.length; i++) {
		if (controls[i].tagName === 'SELECT') {
			Array.prototype.forEach.call(controls[i].options, function(option) {
				var translatedOption = Array.prototype.find.call(translatedControls[i].options, function(candidate) {
					return candidate.value === option.value;
				});
				if (translatedOption) option.textContent = translatedOption.textContent;
			});
		}
		translatedControls[i].parentNode.replaceChild(controls[i], translatedControls[i]);
	}
	ele.innerHTML = '';
	ele.appendChild(template.content);
	if (focusedControl) focusedControl.focus({ preventScroll: true });
}

function miniTranslate(ele, ident = false, direct=false) {
	
	if (ident){
		if (translation.innerHTML && (ident in translation.innerHTML)){
			if (ele.querySelector('[data-translate]')){
				setPopupTranslatedContent(ele.querySelector('[data-translate]'), translation.innerHTML[ident]);
				ele.querySelector('[data-translate]').dataset.translate = ident;
			} else {
				setPopupTranslatedContent(ele, translation.innerHTML[ident]);
				ele.dataset.translate = ident;
			}
			return;
		} else if (direct){
			if (ele.querySelector('[data-translate]')){
				setPopupTranslatedContent(ele.querySelector('[data-translate]'), direct);
				ele.querySelector('[data-translate]').dataset.translate = ident;
			} else {
				ele.dataset.translate = ident;
				setPopupTranslatedContent(ele, direct);
			}
			return;
		} else {
			log(ident + ": not found in translation file");
			
			if (!translation.miscellaneous || !(ident in translation.miscellaneous)){ 
				var value = ident.replaceAll("-", " "); // lets use the key as the translation
			} else {
				var value = translation.miscellaneous[ident]; // lets use a miscellaneous translation as backup?
			}
			
			if (ele.querySelector('[data-translate]')){
				setPopupTranslatedContent(ele.querySelector('[data-translate]'), value);
				ele.querySelector('[data-translate]').dataset.translate = ident;
			} else {
				setPopupTranslatedContent(ele, value);
				ele.dataset.translate = ident;
			}
			return;
		}
	}
	
	var allItems = ele.querySelectorAll('[data-translate]');
	allItems.forEach(function(ele2) {
		if (translation.innerHTML  && (ele2.dataset.translate in translation.innerHTML)){
			setPopupTranslatedContent(ele2, translation.innerHTML[ele2.dataset.translate]);
		} else if (translation.miscellaneous && (ele2.dataset.translate in translation.miscellaneous)){
			setPopupTranslatedContent(ele2, translation.miscellaneous[ele2.dataset.translate]);
		}
	});
	if (ele.dataset){
		if (translation.innerHTML && (ele.dataset.translate in translation.innerHTML)){
			setPopupTranslatedContent(ele, translation.innerHTML[ele.dataset.translate]);
		} else if (translation.miscellaneous && (ele.dataset.translate in translation.miscellaneous)){
			setPopupTranslatedContent(ele, translation.miscellaneous[ele.dataset.translate]);
		}
	}
	if (translation.titles){
		var allTitles = ele.querySelectorAll('[title]');
		allTitles.forEach(function(ele2) {
			translatePopupAttribute(ele2, "title", translation.titles);
		});
		translatePopupAttribute(ele, "title", translation.titles);
	}
	if (translation.placeholders){
		var allPlaceholders = ele.querySelectorAll('[placeholder]');
		allPlaceholders.forEach(function(ele2) {
			translatePopupAttribute(ele2, "placeholder", translation.placeholders);
			if (ele2.matches('.popup-user-list input[aria-label]')) ele2.setAttribute("aria-label", ele2.placeholder);
		});
		translatePopupAttribute(ele, "placeholder", translation.placeholders);
	}
	if (ele === document.body) {
		if (spotifyQuotaUntil > Date.now()) renderSpotifyQuotaNotice();
		ele.querySelectorAll(".source-list-container .remove-source[data-source-type]").forEach(translateSourceRemoveButton);
		syncReactionStylePreview();
		updateReactionSampleStatus();
	}
	var obsTransparentNotes = ele.querySelectorAll('.obs-transparent-note');
	obsTransparentNotes.forEach(function(ele2) {
		ele2.innerHTML = getTranslation(
			"obs-browser-source-is-already-transparent-by-default",
			" (OBS Browser Source is already transparent by default)"
		);
	});
	if (ele.classList && ele.classList.contains("obs-transparent-note")){
		ele.innerHTML = getTranslation(
			"obs-browser-source-is-already-transparent-by-default",
			" (OBS Browser Source is already transparent by default)"
		);
	}
	if (ele === document.body) {
		if (window.updateMonetizationLanguage) window.updateMonetizationLanguage();
		document.dispatchEvent(new Event('popup-translated'));
	}
}

if (urlParams.has("ln")) {
	const initialExternalLanguage = normalizePopupTranslationLanguage(urlParams.get("ln"));
	const initialLanguageSelect = document.querySelector('select[data-optionsetting="translationlanguage"]');
	if (initialExternalLanguage && initialLanguageSelect) {
		initialLanguageSelect.value = initialExternalLanguage;
		applyPopupTranslationLanguageImmediately(initialExternalLanguage);
	}
}

function isFontAvailable(fontName) {
    let canvas = document.createElement("canvas");
    let context = canvas.getContext("2d");

    context.font = "72px monospace"; // Use a large font size for better accuracy
    const widthMonospace = context.measureText("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789").width;

    context.font = `72px '${fontName}', monospace`;
    const widthTest = context.measureText("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789").width;

    return widthMonospace !== widthTest;
}

const popupFontCandidates = [
    'Segoe UI', 'Segoe UI Variable', 'Segoe UI Emoji', 'Segoe UI Historic', 'Segoe UI Symbol', 'Bahnschrift', 'Ebrima', 'Gadugi', 'Javanese Text', 'Leelawadee UI', 'Lucida Sans Unicode', 'Malgun Gothic', 'Meiryo', 'Microsoft Himalaya', 'Microsoft JhengHei', 'Microsoft New Tai Lue', 'Microsoft PhagsPa', 'Microsoft Sans Serif', 'Microsoft Tai Le', 'Microsoft Uighur', 'Microsoft YaHei', 'Microsoft Yi Baiti', 'MingLiU-ExtB', 'Mongolian Baiti', 'MS Gothic', 'MS PGothic', 'MS UI Gothic', 'NSimSun', 'PMingLiU-ExtB', 'SimSun', 'SimSun-ExtB', 'Yu Gothic', 'Yu Gothic UI',
    'Arial', 'Arial Black', 'Calibri', 'Cambria', 'Candara', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium', 'Gabriola', 'Georgia', 'Impact', 'Palatino Linotype', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Symbol', 'Webdings', 'Wingdings', 'Wingdings 2', 'Wingdings 3', 'Sitka Banner', 'Sitka Display', 'Sitka Heading', 'Sitka Small', 'Sitka Subheading', 'Sitka Text', 'Lucida Console',
    'Cascadia Code', 'Cascadia Mono', 'Fira Code', 'Fira Mono', 'JetBrains Mono', 'Source Code Pro', 'IBM Plex Mono', 'Ubuntu Mono', 'Inconsolata', 'Monaspace Neon', 'Monaspace Argon',
    'Inter', 'Roboto', 'Open Sans', 'Noto Sans', 'Noto Serif', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Serif JP', 'Noto Naskh Arabic', 'Lato', 'Montserrat', 'Poppins', 'Oswald', 'Raleway', 'Nunito', 'Merriweather', 'Playfair Display', 'PT Sans', 'PT Serif', 'Source Sans 3', 'Source Serif 4', 'Source Sans Pro', 'Source Serif Pro', 'IBM Plex Sans', 'IBM Plex Serif', 'Ubuntu', 'Work Sans', 'Sora', 'Avenir', 'Avenir Next', 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', 'Helvetica', 'Gill Sans',
    'Book Antiqua', 'Century Gothic', 'Garamond', 'Didot', 'Bodoni MT', 'Perpetua', 'Rockwell', 'Goudy Old Style', 'Copperplate', 'Brush Script MT'
];
var popupAvailableFontCache = null;

function getPopupAvailableFonts() {
    if (!popupAvailableFontCache) {
        popupAvailableFontCache = popupFontCandidates.filter(isFontAvailable);
    }
    return popupAvailableFontCache;
}

function populateFontDropdown(select) {
    if (!select) return;
    if (select.dataset.fontOptionsLoaded === "true") return;

    const currentValue = select.value;
    const existingValues = new Set(Array.from(select.options).map(option => option.value));
    getPopupAvailableFonts().forEach(font => {
        if (existingValues.has(font)) return;
        let option = document.createElement("option");
        option.value = font;
        option.style = "font-family:'" + font + "'";
        option.innerText = font + " abc123XYZ";
        select.appendChild(option);
    });
    if (currentValue) {
        select.value = currentValue;
    }
    select.dataset.fontOptionsLoaded = "true";
}

function setupLazyFontDropdowns() {
    document.querySelectorAll("select[data-optionparam1='font'], select[data-optionparam2='font'], select[data-optionparam4='font'], select[data-optionparam5='font'], select[data-optionparam6='font'], select[data-optionparam7='font'], select[data-optionparam13='font'], select[data-optionparam17='font'], select[data-optionparam21='font']").forEach(function(select) {
        if (select.dataset.lazyFonts === "true") return;
        select.dataset.lazyFonts = "true";
        const load = function() {
            populateFontDropdown(select);
        };
        select.addEventListener("focus", load);
        select.addEventListener("mousedown", load);
        select.addEventListener("touchstart", load);
        select.addEventListener("keydown", load);
    });
}

function normalizePopupSystemVoiceIdentifier(value) {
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
}

function popupSystemVoiceLanguageRank(voice, requestedLangLower, requestedLangBase) {
    if (!requestedLangLower) return 2;
    const voiceLang = String(voice && voice.lang || "").toLowerCase();
    if (voiceLang === requestedLangLower) return 0;
    if (requestedLangBase && voiceLang.split("-")[0] === requestedLangBase) return 1;
    return 2;
}

function getLegacyPopupSystemVoiceIdentifiers(voiceName, voicesInLang) {
    const identifiers = [];
    const words = voiceName.split(" ").filter(word => word.length > 0);

    for (let i = 0; i < words.length; i++) {
        const potentialIdentifier = words[i];
        if (voicesInLang.filter(voice => voice.name.includes(potentialIdentifier)).length === 1) {
            identifiers.push(potentialIdentifier);
            break;
        }
    }

    identifiers.push(voiceName.replace(/[^a-zA-Z0-9\s]/g, "").trim().replaceAll(" ", "_"));
    identifiers.push(voiceName.replace(/[^a-zA-Z0-9]/g, ""));
    return Array.from(new Set(identifiers.filter(Boolean)));
}

function createUniqueVoiceIdentifiers(voices) {
    const voicesByLang = voices.reduce((acc, voiceObj) => {
        if (!acc[voiceObj.lang]) {
            acc[voiceObj.lang] = [];
        }
        acc[voiceObj.lang].push(voiceObj);
        return acc;
    }, {});

    const voiceDescriptors = [];
    Object.keys(voicesByLang).forEach(lang => {
        const voicesInLang = voicesByLang[lang];
        voicesInLang.forEach(voiceObj => {
            voiceDescriptors.push({
                voice: voiceObj,
                name: voiceObj.name,
                lang: voiceObj.lang,
                default: !!voiceObj.default,
                localService: !!voiceObj.localService,
                voiceURI: voiceObj.voiceURI || "",
                code: `lang=${voiceObj.lang}&voice=${encodeURIComponent(voiceObj.name)}`,
                voiceId: voiceObj.name,
                legacyVoiceIds: getLegacyPopupSystemVoiceIdentifiers(voiceObj.name, voicesInLang),
            });
        });
    });
    return voiceDescriptors;
}

function resolvePopupSystemVoice(voices, selection, language) {
    if (!voices || !voices.length || !selection) return null;

    let requestedName = String(selection);
    let requestedLanguage = language || "";
    if (requestedName.includes("=")) {
        try {
            const params = new URLSearchParams(requestedName);
            requestedName = params.get("voice") || requestedName;
            requestedLanguage = params.get("lang") || requestedLanguage;
        } catch (_) { }
    }

    requestedName = requestedName.trim();
    if (!requestedName) return null;

    const requestedLower = requestedName.toLowerCase();
    const requestedNormalized = normalizePopupSystemVoiceIdentifier(requestedName);
    const requestedLangLower = requestedLanguage.toLowerCase();
    const requestedLangBase = requestedLangLower.split("-")[0];
    const pickBestMatch = matches => {
        if (!matches.length) return null;
        return matches.slice().sort((a, b) => {
            const aRank = popupSystemVoiceLanguageRank(a, requestedLangLower, requestedLangBase);
            const bRank = popupSystemVoiceLanguageRank(b, requestedLangLower, requestedLangBase);
            if (aRank !== bRank) return aRank - bRank;
            if (a.default !== b.default) return a.default ? -1 : 1;
            if (a.name.length !== b.name.length) return a.name.length - b.name.length;
            return 0;
        })[0];
    };

    let matches = voices.filter(voice => String(voice.name || "").toLowerCase() === requestedLower);
    if (matches.length) return pickBestMatch(matches);

    matches = voices.filter(voice => (voice.legacyVoiceIds || []).some(identifier => identifier.toLowerCase() === requestedLower));
    if (matches.length) return pickBestMatch(matches);

    const normalizedMatches = requestedNormalized
        ? voices.filter(voice => normalizePopupSystemVoiceIdentifier(voice.name) === requestedNormalized)
        : [];
    const partialMatches = voices.filter(voice => String(voice.name || "").toLowerCase().includes(requestedLower));

    // Both of these are fuzzy name matches, so neither should win by ignoring the
    // requested language. A partial match in the right language beats a normalized
    // match in the wrong one.
    const normalizedBest = pickBestMatch(normalizedMatches);
    if (normalizedBest && popupSystemVoiceLanguageRank(normalizedBest, requestedLangLower, requestedLangBase) < 2) {
        return normalizedBest;
    }

    const partialBest = pickBestMatch(partialMatches);
    if (partialBest && popupSystemVoiceLanguageRank(partialBest, requestedLangLower, requestedLangBase) < 2) {
        return partialBest;
    }

    return normalizedBest || partialBest;
}

var popupSpeechVoiceCache = null;
var popupSpeechVoiceDropdownsLoaded = false;
var popupSpeechVoiceSelectIds = ['systemLanguageSelect', 'languageSelect2', 'systemLanguageSelect10', 'systemLanguageSelect18', 'spotlight-voice'];

function getPopupSpeechVoices() {
    if (popupSpeechVoiceCache) return popupSpeechVoiceCache;
    if (!window.speechSynthesis) return [];
    const voices = speechSynthesis.getVoices();
    if (!voices || !voices.length) return [];

    popupSpeechVoiceCache = createUniqueVoiceIdentifiers(voices);
    popupSpeechVoiceCache.sort((a, b) => {
        if (a.default) return -1;
        if (b.default) return 1;
        return 0;
    });
    return popupSpeechVoiceCache;
}

function populateSystemVoiceDropdown(dropdown, voices) {
    if (!dropdown) return;
    const currentValue = dropdown.value;
    const selectedVoice = resolvePopupSystemVoice(voices, currentValue);

    if (selectedVoice) {
        Array.from(dropdown.options).forEach(option => {
            if (option.dataset.lazyStoredValue === "true") {
                option.remove();
            }
        });
    }

    const options = new Map(Array.from(dropdown.options, option => [option.value, option]));

    voices.forEach(voice => {
        const voiceText = `${voice.name} (${voice.lang})`;
        if (!options.has(voice.code)) {
            const option = document.createElement('option');
            option.textContent = voiceText;
            option.value = voice.code;
            option.code = voice.code;
            option.setAttribute('data-lang', voice.lang);
            option.setAttribute('data-name', voice.name);
            dropdown.appendChild(option);
            options.set(voice.code, option);
        }
    });

    // Offer a language-only link when this computer has no matching voice.
    // Another player opening the link can still prefer its own installed voice.
    if (dropdown.id !== 'spotlight-voice') {
        const localVoices = document.getElementById('espeakVoiceSelect');
        for (const option of Array.from(localVoices?.options || [])) {
            const lang = option.value;
            const code = 'lang=' + lang;
            const available = voices.some(v => popupSystemVoiceLanguageRank(v, lang, lang.split('-')[0]) < 2);
            let local = options.get(code);
            if (available && currentValue !== code) {
                if (local) local.remove();
                continue;
            }
            if (!local) {
                local = new Option('', code);
                dropdown.add(local);
            }
            local.textContent = option.textContent + (available ? '' : ' (eSpeak)');
            local.dataset.lang = lang;
            delete local.dataset.lazyStoredValue;
        }
    }

    if (selectedVoice) {
        dropdown.value = selectedVoice.code;
    } else if (currentValue) {
        dropdown.value = currentValue;
    }
}

function populateSystemVoiceDropdowns() {
    const voices = getPopupSpeechVoices();

    popupSpeechVoiceSelectIds.forEach(id => {
        populateSystemVoiceDropdown(document.getElementById(id), voices);
    });

    if (typeof TTSManager !== 'undefined') {
        TTSManager.voices = voices;
    }
    popupSpeechVoiceDropdownsLoaded = true;
    return voices;
}

function setupLazySystemVoiceDropdowns() {
    popupSpeechVoiceSelectIds.forEach(id => {
        const dropdown = document.getElementById(id);
        if (!dropdown || dropdown.dataset.lazySystemVoices === "true") return;
        dropdown.dataset.lazySystemVoices = "true";
        const load = function() {
            populateSystemVoiceDropdowns();
        };
        dropdown.addEventListener("focus", load);
        dropdown.addEventListener("mousedown", load);
        dropdown.addEventListener("touchstart", load);
        dropdown.addEventListener("keydown", load);
    });

    if (window.speechSynthesis) {
        speechSynthesis.onvoiceschanged = function() {
            popupSpeechVoiceCache = null;
            if (popupSpeechVoiceDropdownsLoaded) {
                populateSystemVoiceDropdowns();
            }
        };
    }
}

function getUsernameInput(type) {
  return document.getElementById(type) || document.querySelector(`[data-textsetting="${type}"], [data-textparam2="${type}"]`);
}

function saveUsernameEdit(input, entry, add) {
  if (input.id !== 'blacklistusers') return updateSettings(input);
  chrome.runtime.sendMessage({
    cmd: 'saveSetting', type: 'textsetting', setting: 'blacklistusers',
    value: input.value, blockEdit: { entry, add }
  }, function () {});
}

function addUsername(username, type='blacklistusers') {
  const input = getUsernameInput(type);
  if (!input) return;
  
  const usernames = input.value.split(',').map(u => u.trim()).filter(u => u);
  const sourceInput = document.getElementById(`new${type}Type`);
  let sourceType = readSourcePicker(sourceInput);
  if (sourceType === null) return;
  sourceType = sourceType.toLowerCase();
  
  if (sourceType == "youtubeshorts"){
	sourceType = "youtube";
  }
  
  resetSourcePicker(sourceInput);
  document.getElementById(`new${type}`).value = '';
  const newEntry = sourceType ? `${username}:${sourceType}` : username;
  
  if (!usernames.some(entry => entry.toLowerCase() === newEntry.toLowerCase())) {
    usernames.push(newEntry);
    input.value = usernames.join(', ');
    const editor = input.closest('.popup-user-list');
    const search = editor && editor.querySelector('input[type="search"]');
    if (search) search.value = '';
    updateUsernameList(type);
    saveUsernameEdit(input, newEntry, true);
    if (editor) {
      const list = document.getElementById(type + 'List');
      list.scrollTop = list.scrollHeight;
      document.getElementById('new' + type).focus({ preventScroll: true });
    }
  }
}

function removeUsername(username, sourceType='', type='blacklistusers') {
  const input = getUsernameInput(type);
  if (!input) return;
  
  const usernames = input.value.split(',').map(u => u.trim()).filter(u => u);
  const editor = input.closest('.popup-user-list');
  const index = usernames.findIndex(entry => {
    const [name, source = ''] = entry.split(':');
    // An all-sources row can coexist with a platform-specific row for the same name.
    if (editor) return name.trim() === username && source.trim() === sourceType;
    return name === username && (!sourceType || source === sourceType);
  });

  if (index > -1) {
    const removed = usernames.splice(index, 1)[0];
    input.value = usernames.join(', ');
    updateUsernameList(type);
    saveUsernameEdit(input, removed, false);
    if (editor) {
      const search = editor.querySelector('input[type="search"]');
      const field = search && search.value ? search : document.getElementById('new' + type);
      field.focus({ preventScroll: true });
    }
  }
}

// Keep the saved order, including the first host used by captions.
function renderPopupUserList(list, entries) {
  const alias = list.id === 'userDisplayAliasesList';
  const unblock = list.id === 'blacklistusersList';
  const action = unblock ? 'popup-unblock' : 'remove';
  const removeText = getTranslation(action, unblock ? 'Unblock' : 'Remove');
  const allSources = getTranslation('all-sources', 'All sources');
  list.textContent = '';
  entries.forEach(({name, sourceType}, index) => {
    const row = document.createElement('div');
    row.className = 'popup-user-row';
    const label = document.createElement('span');
    label.id = list.id + 'Name' + index;
    label.textContent = name;
    const source = document.createElement('span');
    source.className = 'popup-user-source';
    source.id = list.id + 'Source' + index;
    if (!sourceType || sourceType === '*') {
      source.dataset.translate = 'all-sources';
      source.textContent = allSources;
    } else {
      const icon = document.createElement('img');
      icon.className = 'icon';
      icon.alt = '';
      icon.addEventListener('error', () => icon.remove());
      icon.src = './sources/images/' + encodeURIComponent(sourceType.toLowerCase()) + '.png';
      source.append(icon, formatSourceLabel(sourceType));
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.id = list.id + 'Remove' + index;
    button.setAttribute('aria-labelledby', [button.id, label.id, source.id].join(' '));
    button.dataset.translate = action;
    button.textContent = removeText;
    if (alias) {
      button.className = 'remove-user-display-alias';
      button.dataset.index = index;
    } else {
      button.className = 'remove-username';
      button.dataset.username = name;
      button.dataset.sourceType = sourceType;
    }
    row.append(label, source, button);
    list.appendChild(row);
  });

  const search = list.parentElement.querySelector('input[type="search"]');
  if (search) {
    search.hidden = entries.length <= 4;
    if (search.hidden) search.value = '';
    filterPopupUserList(search);
  }
}

function filterPopupUserList(search) {
  const query = search.value.trim().toLowerCase();
  const list = document.getElementById(search.getAttribute('aria-controls'));
  let matches = 0;
  for (const row of list.children) {
    row.hidden = !!query && !row.firstElementChild.textContent.toLowerCase().includes(query)
      && !row.querySelector('.popup-user-source').textContent.toLowerCase().includes(query);
    if (!row.hidden) matches++;
  }
  const count = list.parentElement.querySelector('.popup-user-count');
  count.textContent = query ? matches + ' / ' + list.childElementCount : list.childElementCount;
}

function updateUsernameList(type = 'blacklistusers') {
	
	if (!userTypes.includes(type)) return;
	
  const input = getUsernameInput(type);
  const list = document.getElementById(`${type}List`);
  
  if (!input || !list) return;
  
  const usernames = input.value.split(',')
    .map(u => u.trim())
    .filter(u => u)
    .map(entry => {
      const parts = entry.split(':').map(part => part.trim());
      const name = parts[0];
      const sourceType = parts[1] || ''; 
      return { name, sourceType };
    });

  if (input.closest('.popup-user-list')) return renderPopupUserList(list, usernames);

  list.innerHTML = usernames.map(({ name, sourceType }) => `
    <div class="username-tag">
      <span>${escapeHtml(name)}${sourceType === '*' ? '<span class="source-type">All sources</span>' : (sourceType ? `<span class="source-type"><img class="icon" src="./sources/images/${escapeHtml(sourceType)}.png" /></span>` : '')}</span>
      <button class="remove-username" data-username="${escapeHtml(name)}" data-source-type="${escapeHtml(sourceType || '')}">×</button>
    </div>
  `).join('');
}

var userDisplayAliases = [];

function normalizeUserDisplayAliasSource(sourceType) {
  sourceType = String(sourceType || '').toLowerCase().trim();
  return sourceType === 'youtubeshorts' ? 'youtube' : sourceType;
}

function normalizeUserDisplayAliasEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const identifier = String(entry.identifier || '').trim();
  const displayName = String(entry.displayName || '').trim();
  const type = normalizeUserDisplayAliasSource(entry.type);
  if (!identifier || !displayName) return null;
  return { identifier, displayName, type };
}

function updateUserDisplayAliasesList() {
  const list = document.getElementById('userDisplayAliasesList');
  if (!list) return;

  renderPopupUserList(list, userDisplayAliases.map(entry => ({
    name: entry.identifier + ' → ' + entry.displayName,
    sourceType: entry.type
  })));
}

function saveUserDisplayAliases() {
  chrome.runtime.sendMessage({
    cmd: 'saveSetting',
    type: 'json',
    setting: 'userdisplayaliases',
    value: JSON.stringify(userDisplayAliases)
  }, function () {});
}

function addUserDisplayAlias() {
  const identifierInput = document.getElementById('newUserDisplayAliasIdentifier');
  const displayNameInput = document.getElementById('newUserDisplayAliasDisplayName');
  const sourceInput = document.getElementById('newUserDisplayAliasType');
  const sourceType = readSourcePicker(sourceInput);
  if (sourceType === null) return;
  const entry = normalizeUserDisplayAliasEntry({
    identifier: identifierInput?.value,
    displayName: displayNameInput?.value,
    type: sourceType
  });
  if (!entry) return;

  const existingIndex = userDisplayAliases.findIndex(existing =>
    existing.identifier.toLowerCase() === entry.identifier.toLowerCase() && existing.type === entry.type
  );
  if (existingIndex === -1) {
    userDisplayAliases.push(entry);
  } else {
    userDisplayAliases[existingIndex] = entry;
  }

  identifierInput.value = '';
  displayNameInput.value = '';
  resetSourcePicker(sourceInput);
  updateUserDisplayAliasesList();
  saveUserDisplayAliases();
}

function loadUserDisplayAliases(value) {
  try {
    const entries = Array.isArray(value) ? value : JSON.parse(value || '[]');
    userDisplayAliases = entries.map(normalizeUserDisplayAliasEntry).filter(Boolean);
  } catch (e) {
    console.error('Error parsing user display aliases:', e);
    userDisplayAliases = [];
  }
  updateUserDisplayAliasesList();
}

function addSourceType(sourceType, type) {
    let input = document.getElementById(type);
    if (!input) {
        input = document.querySelector(`[data-textsetting="${type}"]`);
    }
    if (!input) return;
    
    const sources = input.value.split(',').map(t => t.trim()).filter(t => t);
    
    if (!sources.includes(sourceType)) {
        sources.push(sourceType);
        input.value = sources.join(', ');
        updateSourceTypeList(type);
        updateSettings(input);
    }
}

function removeSourceType(sourceType, type) {
    let input = document.getElementById(type);
    if (!input) {
        input = document.querySelector(`[data-textsetting="${type}"]`);
    }
    if (!input) return;
    
    const sources = input.value.split(',').map(t => t.trim()).filter(t => t);
    const index = sources.indexOf(sourceType);
    
    if (index > -1) {
        sources.splice(index, 1);
        input.value = sources.join(', ');
        updateSourceTypeList(type);
        updateSettings(input);
    }
}

function translateSourceRemoveButton(button) {
    button.setAttribute("aria-label", formatPopupTranslation("captions-remove", "Remove {name}", { name: button.dataset.sourceType }));
}

function updateSourceTypeList(type) {
    let input = document.getElementById(type);
    if (!input) {
        input = document.querySelector(`[data-textsetting="${type}"]`);
    }
    const list = document.getElementById(`${type}List`);
    if (!input || !list) return;
    
    const sources = input.value.split(',')
        .map(t => t.trim())
        .filter(t => t);
    
    list.textContent = '';
    if (type === 'ttssources' && !sources.length) {
        const all = document.createElement('span');
        all.dataset.translate = 'all-sources';
        all.textContent = getTranslation('all-sources', 'All sources');
        list.appendChild(all);
    }
    sources.forEach(source => {
        const row = document.createElement('div');
        row.className = 'username-tag';
        const label = document.createElement('span');
        label.textContent = source;
        const sourceType = document.createElement('span');
        sourceType.className = 'source-type';
        const icon = document.createElement('img');
        icon.className = 'icon';
        icon.src = `./sources/images/${source}.png`;
        sourceType.appendChild(icon);
        label.appendChild(sourceType);
        const remove = document.createElement('button');
        remove.className = 'remove-source';
        remove.dataset.sourceType = source;
        translateSourceRemoveButton(remove);
        remove.textContent = '×';
        row.appendChild(label);
        row.appendChild(remove);
        list.appendChild(row);
    });
}

function normalizeCommaValues(value) {
    return value
        .split(',')
        .map(item => item.trim())
        .filter(item => item);
}

const commaTagPresetOptions = {
    events: [
        // Cross-platform
        { value: 'new_follower', label: 'new_follower - Follow' },
        { value: 'new_subscriber', label: 'new_subscriber - New sub' },
        { value: 'resub', label: 'resub - Renewal/upgrade' },
        { value: 'subscription_gift', label: 'subscription_gift - Gift subs' },
        { value: 'donation', label: 'donation - Donation/Super Chat' },
        { value: 'raid', label: 'raid - Raid' },
        // Twitch
        { value: 'cheer', label: 'cheer - Bits/Cheers (Twitch)' },
        { value: 'channel_points', label: 'channel_points - Channel points (Twitch)' },
        // YouTube
        { value: 'sponsorship', label: 'sponsorship - New member (YouTube)' },
        { value: 'membermilestone', label: 'membermilestone - Member milestone (YouTube)' },
        { value: 'giftpurchase', label: 'giftpurchase - Gift purchase (YouTube)' },
        { value: 'giftredemption', label: 'giftredemption - Gift redemption (YouTube)' },
        { value: 'supersticker', label: 'supersticker - Super Sticker (YouTube)' },
        // TikTok
        { value: 'gift', label: 'gift - Gift (TikTok/Kick DOM)' },
        { value: 'joined', label: 'joined - Join (TikTok)' },
        { value: 'liked', label: 'liked - Like (TikTok)' },
        // Status/system
        { value: 'stream_online', label: 'stream_online - Stream online' },
        { value: 'stream_offline', label: 'stream_offline - Stream offline' },
        { value: 'viewer_update', label: 'viewer_update - Viewer count' },
        { value: 'follower_update', label: 'follower_update - Follower count' },
        { value: 'subscriber_update', label: 'subscriber_update - Subscriber count' },
        { value: 'reward', label: 'reward - Redemption (Twitch/Kick DOM)' }
    ]
};

function getCommaTagInput(inputId) {
    let input = document.getElementById(inputId);
    if (!input) {
        input = document.querySelector(`[data-textsetting="${inputId}"]`);
    }
    return input;
}

function refreshCommaTagInput(inputOrKey) {
    if (!inputOrKey) {
        return;
    }
    const input = typeof inputOrKey === 'string' ? getCommaTagInput(inputOrKey) : inputOrKey;
    if (!input) {
        return;
    }
    const inputId = input.id || input.dataset.textsetting;
    if (inputId) {
        updateCommaTagList(inputId);
    }
}

function updateCommaTagList(inputId) {
    const input = getCommaTagInput(inputId);
    const list = document.getElementById(`${inputId}List`);
    if (!input || !list) return;

    const values = normalizeCommaValues(input.value);
    list.style.display = values.length ? '' : 'none';
    list.innerHTML = values.map(value => `
        <div class="username-tag">
            <span>${escapeHtml(value)}</span>
            <button class="remove-source" data-value="${escapeHtml(value)}">×</button>
        </div>
    `).join('');
}

function addCommaTagValue(inputId, value) {
    const input = getCommaTagInput(inputId);
    if (!input || !value) return;

    const trimmedValue = value.trim();
    if (!trimmedValue) return;

    const values = normalizeCommaValues(input.value);
    if (values.some(existing => existing.toLowerCase() === trimmedValue.toLowerCase())) {
        return;
    }

    values.push(trimmedValue);
    input.value = values.join(', ');
    updateCommaTagList(inputId);
    updateSettings(input);
}

function removeCommaTagValue(inputId, value) {
    const input = getCommaTagInput(inputId);
    if (!input || !value) return;

    const values = normalizeCommaValues(input.value);
    const updated = values.filter(existing => existing.toLowerCase() !== value.toLowerCase());
    input.value = updated.join(', ');
    updateCommaTagList(inputId);
    updateSettings(input);
}

function setupCommaTagInput(inputId) {
    const input = getCommaTagInput(inputId);
    if (!input) return;

    const container = input.closest('.textInputContainer');
    if (!container) return;

    container.classList.add('tag-input-container');

    if (document.getElementById(`${inputId}List`)) {
        updateCommaTagList(inputId);
        return;
    }

    input.classList.add('hidden');

    const listContainer = document.createElement('div');
    listContainer.className = 'source-list-container';
    listContainer.id = `${inputId}List`;

    const addContainer = document.createElement('div');
    addContainer.className = 'add-source-container';
    const presetOptions = commaTagPresetOptions[input.dataset.tagPresets] || [];
    const presetMarkup = presetOptions.length ? `
        <select id="preset${inputId}Tag">
            <option value="" selected>Common events</option>
            ${presetOptions.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join('')}
        </select>
        <button id="addPreset${inputId}Tag">Add preset</button>
    ` : '';
    addContainer.innerHTML = `
        <input type="text" id="new${inputId}Tag" placeholder="Add value">
        <button id="add${inputId}Tag">Add</button>
        ${presetMarkup}
    `;

    container.parentNode.classList.add('isolate');
    container.parentNode.insertBefore(listContainer, container.nextSibling);
    container.parentNode.insertBefore(addContainer, listContainer.nextSibling);

    listContainer.addEventListener('click', (event) => {
        if (event.target.classList.contains('remove-source')) {
            removeCommaTagValue(inputId, event.target.dataset.value);
        }
    });

    const addButton = addContainer.querySelector(`#add${inputId}Tag`);
    const addInput = addContainer.querySelector(`#new${inputId}Tag`);
    if (addButton && addInput) {
        addButton.addEventListener('click', () => {
            addCommaTagValue(inputId, addInput.value);
            addInput.value = '';
        });

        addInput.addEventListener('keypress', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                addCommaTagValue(inputId, addInput.value);
                addInput.value = '';
            }
        });
    }

    const addPresetButton = addContainer.querySelector(`#addPreset${inputId}Tag`);
    const presetSelect = addContainer.querySelector(`#preset${inputId}Tag`);
    if (addPresetButton && presetSelect) {
        addPresetButton.addEventListener('click', () => {
            addCommaTagValue(inputId, presetSelect.value);
            presetSelect.value = '';
        });
    }

    updateCommaTagList(inputId);
}

// Blocked words tag system functions
function updateBlockedWordsList() {
    const input = document.getElementById('blockedwordsInput');
    const list = document.getElementById('blockedwordsList');
    if (!input || !list) return;

    const words = input.value.split(',')
        .map(w => w.trim())
        .filter(w => w);

    list.innerHTML = words.map(word => `
        <div class="username-tag">
            <span>${escapeHtml(word)}</span>
            <button class="remove-blockedword" data-word="${escapeHtml(word)}">×</button>
        </div>
    `).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const DEFAULT_CUSTOM_URL_SLOT_COUNT = 9;
let highestRenderedCustomUrlSlot = DEFAULT_CUSTOM_URL_SLOT_COUNT;
let pendingCustomUrlSettings = null;

function getCustomUrlSlotFromKey(key) {
    const match = String(key || '').match(/^custom(\d+)_url(?:_newwindow)?$/);
    if (!match) return 0;
    const index = parseInt(match[1], 10);
    return Number.isFinite(index) ? index : 0;
}

function attachCustomUrlRowHandlers(row) {
    const checkbox = row.querySelector("input[type='checkbox']");
    if (checkbox) {
        checkbox.onchange = updateSettings;
    }

    const textInput = row.querySelector("input[type='text']");
    if (textInput) {
        textInput.onchange = updateSettings;
    }

    const openButton = row.querySelector("button[data-action='openchat']");
    if (openButton) {
        openButton.onclick = function(e) {
            chrome.runtime.sendMessage({
                cmd: this.dataset.action,
                ctrl: e.ctrlKey || false,
                value: this.dataset.value || null
            }, function() {
                log("ignore callback for this action");
            });
        };
    }
}

function ensureCustomUrlSlot(index) {
    index = parseInt(index, 10);
    if (!Number.isFinite(index) || index <= 0) return;
    highestRenderedCustomUrlSlot = Math.max(highestRenderedCustomUrlSlot, index);
    if (index <= DEFAULT_CUSTOM_URL_SLOT_COUNT || document.getElementById("custom" + index + "_url")) return;

    const container = document.getElementById("custom-url-dynamic-container");
    if (!container) return;

    const row = document.createElement("section");
    row.className = "custom-url-entry popup-field-row";
    row.setAttribute("data-search-row", "");
    row.dataset.customUrlIndex = String(index);
    row.innerHTML = `
        <div class="textInputContainer">
            <input type="text" id="custom${index}_url" class="textInput" autocomplete="off" placeholder="https://" data-textsetting="custom${index}_url" />
            <label id="label-custom${index}_url" for="custom${index}_url"><span class="popup-control-icon" aria-hidden="true">🔗</span>Custom URL ${index}</label>
        </div>
        <label class="switch">
            <input type="checkbox" id="custom${index}_url_newwindow" data-setting="custom${index}_url_newwindow" aria-labelledby="label-custom${index}_url newwindow${index}" />
            <span class="slider round"></span>
        </label>
        <label for="custom${index}_url_newwindow" id="newwindow${index}" data-translate="popup-new-window">New window</label>
        <button type="button" data-action="openchat" data-value="custom${index}" aria-labelledby="open-custom${index}_url label-custom${index}_url" id="open-custom${index}_url"><span data-translate="open-chat">Open chat</span></button>
    `;
    row.querySelectorAll('[data-translate]').forEach(label => {
        label.textContent = getTranslation(label.dataset.translate, label.textContent);
    });
    container.appendChild(row);
    attachCustomUrlRowHandlers(row);
}

function renderSavedCustomUrlSlots(savedSettings) {
    pendingCustomUrlSettings = savedSettings || pendingCustomUrlSettings;
    if (!document.getElementById("custom-url-dynamic-container")) return;

    let highest = DEFAULT_CUSTOM_URL_SLOT_COUNT;
    Object.keys(savedSettings || {}).forEach(function(key) {
        const index = getCustomUrlSlotFromKey(key);
        if (index > highest) highest = index;
    });
    for (let index = DEFAULT_CUSTOM_URL_SLOT_COUNT + 1; index <= highest; index++) {
        ensureCustomUrlSlot(index);
    }
}

function setupDynamicCustomUrlControls() {
    const addButton = document.getElementById("addCustomUrl");
    if (!addButton || addButton.dataset.bound) return;
    addButton.dataset.bound = "true";
    addButton.onclick = function() {
        const nextIndex = highestRenderedCustomUrlSlot + 1;
        ensureCustomUrlSlot(nextIndex);
        const input = document.getElementById("custom" + nextIndex + "_url");
        if (input) {
            input.focus();
        }
    };
    if (pendingCustomUrlSettings) {
        renderSavedCustomUrlSlots(pendingCustomUrlSettings);
    }
}

function addBlockedWord(word) {
    const input = document.getElementById('blockedwordsInput');
    if (!input || !word) return;

    const words = input.value.split(',').map(w => w.trim()).filter(w => w);
    const trimmedWord = word.trim();

    if (trimmedWord && !words.some(w => w.toLowerCase() === trimmedWord.toLowerCase())) {
        words.push(trimmedWord);
        input.value = words.join(', ');
        updateBlockedWordsList();
        updateSettings(input);
    }
}

function removeBlockedWord(word) {
    const input = document.getElementById('blockedwordsInput');
    if (!input) return;

    const words = input.value.split(',').map(w => w.trim()).filter(w => w);
    const index = words.findIndex(w => w.toLowerCase() === word.toLowerCase());

    if (index > -1) {
        words.splice(index, 1);
        input.value = words.join(', ');
        updateBlockedWordsList();
        updateSettings(input);
    }
}

function setupBlockedWordsInput() {
    const list = document.getElementById('blockedwordsList');
    const addBtn = document.getElementById('addBlockedWord');
    const newWordInput = document.getElementById('newBlockedWord');

    if (!list || !addBtn || !newWordInput) return;

    // Handle clicking remove button on tags
    list.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-blockedword')) {
            removeBlockedWord(e.target.dataset.word);
        }
    });

    // Handle add button click
    addBtn.addEventListener('click', () => {
        const word = newWordInput.value.trim();
        if (word) {
            addBlockedWord(word);
            newWordInput.value = '';
        }
    });

    // Handle Enter key in input
    newWordInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const word = newWordInput.value.trim();
            if (word) {
                addBlockedWord(word);
                newWordInput.value = '';
            }
        }
    });

    // Initialize the list from any existing value
    updateBlockedWordsList();
}

function setupSourceSelectTags(inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;

    const container = input.closest('.textInputContainer');
    if (!container || document.getElementById(`${inputId}List`)) return;

    input.classList.add('hidden');

    const listContainer = document.createElement('div');
    listContainer.className = 'source-list-container';
    listContainer.id = `${inputId}List`;

    const addContainer = document.createElement('div');
    addContainer.className = 'add-source-container';
    addContainer.innerHTML = `
        <select id="new${inputId}Type">
            <option value="" selected data-translate="captions-source">Select source</option>
        </select>
        <button id="add${inputId}" data-translate="captions-add">Add</button>
    `;

    container.parentNode.classList.add('isolate');
    // Search the label, selected sources and picker together unless the row has other settings.
    if (container.parentNode.childElementCount === 1 && !container.parentNode.matches('.options_group')) {
        container.parentNode.dataset.searchRow = 'source-picker';
    }
    container.parentNode.insertBefore(listContainer, container.nextSibling);
    container.parentNode.insertBefore(addContainer, listContainer.nextSibling);

    const select = document.getElementById(`new${inputId}Type`);
    if (inputId === 'ttssources') select.setAttribute('aria-describedby', listContainer.id);
    container.classList.add("tag-input-container");
    const label = container.querySelector("label");
    if (label) label.htmlFor = select.id;
    const allowCustom = sourceTypes.includes(inputId) || inputId.startsWith("botReplyMessageSource");
    setupSourcePicker(select, allowCustom, label || document.getElementById(inputId + "Label"));

    listContainer.addEventListener('click', function(event) {
        if (event.target.classList.contains('remove-source')) {
            removeSourceType(event.target.dataset.sourceType, inputId);
        }
    });

    document.getElementById(`add${inputId}`).addEventListener('click', function() {
        const sourceType = readSourcePicker(select);
        if (sourceType) {
            addSourceType(sourceType, inputId);
            resetSourcePicker(select);
        }
    });

    updateSourceTypeList(inputId);
}

// Captions: says where captions are going right now, and next to the room field whether SSN is
// connected to the Caption.Ninja room.
function refreshCaptionsStatus() {
    const status = document.getElementById('captionsStatus');
    const toggle = document.querySelector('input[data-setting="captionninja"]');
    const where = document.getElementById('captionsTargetsStatus');
    if (!status || !toggle) return;
    if (!toggle.checked) {
        status.textContent = '';
    }
    try {
        chrome.runtime.sendMessage({ cmd: 'getCaptionStatus' }, function(response) {
            chrome.runtime.lastError;
            const targets = response && response.targets;
            renderCaptionLanguageTags(targets && targets.languages);
            const choice = document.getElementById('captionsChoice');
            if (choice) {
                choice.hidden = !(targets && targets.on && targets.choose);
            }
            if (where && targets) {
                if (!targets.on) {
                    where.textContent = getTranslation("captions-enable", "Switch on Social Stream Ninja");
                } else if (targets.choose) {
                    // Posting is public, so it waits for the host to say so once.
                    where.textContent = "⚠️ " + getTranslation("captions-choose", "Choose where your captions go");
                } else if (targets.dockOnly) {
                    const dockLanguage = targets.languages && targets.languages.dock;
                    where.textContent = '🖥️ ' + getTranslation("captions-dock-status", "Sending captions to your dock") + (dockLanguage ? ' (' + captionLanguageName(dockLanguage.to) + ')' : '') + captionLanguageNotes(targets.languages || {});
                } else if (document.querySelector('input[data-setting="disablehost"]:checked')) {
                    where.textContent = "⚠️ " + getTranslation("captions-disabled", "Host functions are disabled in Settings");
                } else if (targets.chats && targets.chats.length) {
                    const languages = targets.languages || {};
                    const chats = targets.chats.map(function(chat) {
                        return languages[chat] ? chat + ' (' + captionLanguageName(languages[chat].to) + ')' : chat;
                    }).join(', ');
                    where.textContent = '✅ ' + formatPopupTranslation("captions-posting", "Posting to {chats}", { chats }) + (targets.failed > 0 ? ' · ' + formatPopupTranslation("captions-failed", "Not sent: {n}", { n: targets.failed }) : '') + captionLanguageNotes(languages);
                } else {
                    where.textContent = getTranslation("captions-no-chats", "No chat connected for posting");
                }
            }
            // Which captions overlays are open now, so the host can tell their OBS source connected.
            const overlayStatus = document.getElementById('captionsOverlayStatus');
            if (overlayStatus && targets) {
                const open = Array.isArray(targets.overlays) ? targets.overlays : [];
                if (!targets.on) {
                    overlayStatus.textContent = getTranslation("captions-enable", "Switch on Social Stream Ninja");
                } else if (!Array.isArray(targets.overlays)) {
                    overlayStatus.textContent = getTranslation("captions-update", "Update or reload SSN to use the overlay");
                } else if (!open.length) {
                    overlayStatus.textContent = getTranslation("captions-no-overlay", "No overlay connected");
                } else {
                    const waiting = {};
                    open.forEach(function(entry) { if (entry.to) waiting[entry.to] = entry; });
                    const names = open.map(function(entry) {
                        return entry.to ? captionLanguageName(entry.to) : getTranslation("captions-as-spoken", "As spoken");
                    }).join(', ');
                    overlayStatus.textContent = '✅ ' + formatPopupTranslation("captions-open", "Open now: {names}", { names }) + (targets.choose ? ' · ⚠️ ' + getTranslation("captions-choose", "Choose where your captions go") : captionLanguageNotes(waiting));
                }
            }
            const captions = response && response.captions;
            if (!captions || !toggle.checked) return;
            if (captions.state === 'connected') {
                const fromRoom = typeof captions.roomReceived === 'number' ? captions.roomReceived : captions.received;
                status.textContent = '✅ ' + getTranslation("captions-connected", "Connected") + (fromRoom ? ' · ' + formatPopupTranslation("captions-received", "Received: {n}", { n: fromRoom }) : '');
            } else if (captions.state === 'connecting') {
                status.textContent = "⏳ " + getTranslation("captions-connecting", "Connecting…");
            } else if (captions.state === 'noroom') {
                status.textContent = getTranslation("captions-enter-room", "Enter your room name");
            } else if (captions.state === 'problem') {
                status.textContent = '⚠️ ' + (captions.problem === "Private relay rooms are not supported."
                    ? getTranslation("captions-private-room", "Private relay rooms cannot connect here. Use a public room.")
                    : getTranslation("captions-invalid-room", "Enter a public Caption.Ninja room name or room link"));
            } else {
                status.textContent = getTranslation("captions-enable", "Switch on Social Stream Ninja");
            }
        });
    } catch (e) {
        console.warn('Unable to look up the captions status:', e);
    }
}

// Captions: a language for one destination, shown as tags such as "youtube → Spanish". The tags
// are kept in a hidden text setting as "youtube:es, dock:fr".
function captionLanguageName(code) {
    try {
        return new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'language' }).of(code) || code;
    } catch (e) {
        return code;
    }
}

// What is not ready, for the status line: "Preparing Spanish · 2 captions skipped".
function captionLanguageNotes(languages) {
    const notes = [];
    const seen = {};
    Object.keys(languages || {}).forEach(function(where) {
        const entry = languages[where];
        if (!entry || entry.state === 'ready' || seen[entry.to]) return;
        seen[entry.to] = true;
        const name = captionLanguageName(entry.to);
        let note = entry.state === 'preparing' ? formatPopupTranslation("captions-preparing", "Preparing {language}", { language: name }) : entry.state === 'unsupported' ? formatPopupTranslation("captions-unavailable", "Unavailable: {language}", { language: name }) : formatPopupTranslation("captions-retrying", "Retrying {language}", { language: name });
        if (entry.skipped > 0) note += ' · ' + formatPopupTranslation("captions-skipped", "Skipped: {n}", { n: entry.skipped });
        notes.push(note);
    });
    return notes.length ? ' · ⏳ ' + notes.join('. ') : '';
}

function readCaptionLanguageTags() {
    const input = document.getElementById('captionslanguages');
    const tags = [];
    String(input ? input.value : '').split(',').forEach(function(entry) {
        const parts = entry.split(':');
        const where = String(parts[0] || '').trim().toLowerCase();
        const to = String(parts[1] || '').trim().toLowerCase();
        if (where && /^[a-z]{2,3}$/.test(to) && !tags.some(function(tag) { return tag.where === where; })) tags.push({ where: where, to: to });
    });
    return tags;
}

function writeCaptionLanguageTags(tags) {
    const input = document.getElementById('captionslanguages');
    if (!input) return;
    input.value = tags.map(function(tag) { return tag.where + ':' + tag.to; }).join(', ');
    updateSettings(input);
    renderCaptionLanguageTags();
}

let captionLanguageTagsShown = null;
function renderCaptionLanguageTags(states) {
    const input = document.getElementById('captionslanguages');
    const list = document.getElementById('captionslanguagesList');
    if (!input || !list) return;
    const key = document.documentElement.lang + '|' + input.value + '|' + JSON.stringify(states || {});
    if (key === captionLanguageTagsShown) return;
    captionLanguageTagsShown = key;
    list.textContent = '';
    readCaptionLanguageTags().forEach(function(tag) {
        const row = document.createElement('div');
        row.className = 'username-tag';
        const label = document.createElement('span');
        const state = states && states[tag.where] ? states[tag.where].state : '';
        const place = tag.where === 'dock' ? getTranslation("captions-ssn-dock", "SSN dock") : tag.where;
        const language = captionLanguageName(tag.to);
        let description = language;
        if (state === 'preparing') description = formatPopupTranslation("captions-preparing", "Preparing {language}", { language });
        if (state === 'unsupported') description = formatPopupTranslation("captions-unavailable", "Unavailable: {language}", { language });
        if (state === 'failed') description = formatPopupTranslation("captions-retrying", "Retrying {language}", { language });
        label.textContent = place + ' → ' + description;
        if (tag.where !== 'dock') {
            const sourceType = document.createElement('span');
            sourceType.className = 'source-type';
            const icon = document.createElement('img');
            icon.className = 'icon';
            icon.alt = '';
            icon.src = './sources/images/' + tag.where + '.png';
            sourceType.appendChild(icon);
            label.appendChild(sourceType);
        }
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'remove-source';
        remove.dataset.captionLanguage = tag.where;
        remove.setAttribute('aria-label', formatPopupTranslation("captions-remove", "Remove {name}", { name: place }));
        remove.textContent = '×';
        row.appendChild(label);
        row.appendChild(remove);
        list.appendChild(row);
    });
}

function setupCaptionLanguageTags() {
    const where = document.getElementById('captionsLanguageWhere');
    const to = document.getElementById('captionsLanguageTo');
    const add = document.getElementById('captionsLanguageAdd');
    const list = document.getElementById('captionslanguagesList');
    if (!where || !to || !add || !list) return;
    setupLazySourceSelect(where, true);
    // The languages the captions page can listen in, as plain language codes. The overlay's
    // language picker offers the same ones.
    const seen = {};
    const overlayLanguage = document.getElementById('captionsOverlayLanguage');
    (window.SSN_CAPTION_LANGUAGES || []).forEach(function(entry) {
        let code = String(entry[0] || '').toLowerCase().split('-')[0];
        if (code === 'cmn' || code === 'yue') code = 'zh';
        if (!code || seen[code]) return;
        seen[code] = true;
        [to, overlayLanguage].forEach(function(select) {
            if (!select) return;
            const option = document.createElement('option');
            option.value = code;
            option.textContent = captionLanguageName(code);
            select.appendChild(option);
        });
    });
    add.addEventListener('click', function() {
        const chat = where.value.trim().toLowerCase();
        if (!chat || !to.value) return;
        const tags = readCaptionLanguageTags().filter(function(tag) { return tag.where !== chat; });
        tags.push({ where: chat, to: to.value });
        writeCaptionLanguageTags(tags);
        where.value = '';
        to.value = '';
    });
    list.addEventListener('click', function(event) {
        const chat = event.target && event.target.dataset ? event.target.dataset.captionLanguage : '';
        if (!chat) return;
        writeCaptionLanguageTags(readCaptionLanguageTags().filter(function(tag) { return tag.where !== chat; }));
    });
    renderCaptionLanguageTags();
}

// Captions: fills the page-language picker from the list the captions page itself uses.
function setupCaptionsLanguages() {
    const select = document.getElementById('captionsLanguage');
    if (!select || !Array.isArray(window.SSN_CAPTION_LANGUAGES)) return;
    const chosen = select.value;
    window.SSN_CAPTION_LANGUAGES.forEach(function(entry) {
        if (Array.prototype.some.call(select.options, function(option) { return option.value === entry[0]; })) return;
        const option = document.createElement('option');
        option.value = entry[0];
        option.textContent = captionLanguageName(entry[0]);
        select.appendChild(option);
    });
    select.value = chosen;
}

function refreshCaptionLanguageLabels() {
    if (document.body.classList.contains('hidelinks')) {
        ['captions', 'captionsoverlay'].forEach(function(id) {
            const link = document.getElementById(id + 'link');
            if (link) displayPopupLink(link, document.getElementById(id).raw);
        });
    }
    ['captionsLanguage', 'captionsLanguageTo', 'captionsOverlayLanguage'].forEach(function(id) {
        const select = document.getElementById(id);
        if (!select) return;
        Array.from(select.options).forEach(function(option) {
            if (option.value) option.textContent = captionLanguageName(option.value);
        });
    });
}

function setupCaptionsStatus() {
    if (!document.getElementById('captionsStatus')) return;
    const choosePost = document.getElementById('captionsChoosePost');
    if (choosePost) {
        choosePost.addEventListener('click', function() {
            chrome.runtime.sendMessage({ cmd: 'saveSetting', type: 'setting', setting: 'captionsposting', value: true }, function() {
                chrome.runtime.lastError;
                refreshCaptionsStatus();
            });
        });
    }
    const chooseDock = document.getElementById('captionsChooseDock');
    if (chooseDock) {
        chooseDock.addEventListener('click', function() {
            const dockOnly = document.querySelector('input[data-setting="captionsdockonly"]');
            if (dockOnly && !dockOnly.checked) dockOnly.click();
            setTimeout(refreshCaptionsStatus, 300);
        });
    }
    refreshCaptionsStatus();
    setInterval(refreshCaptionsStatus, 2000);
}

// Viewer count order: one shared setting, edited by dragging platform chips into place.
// The control appears in each overlay section that lists viewer counts; every copy edits
// the same hidden input, so they always match.
let viewerCountOrderLiveSources = [];
let viewerCountOrderLastLookup = 0;
let viewerCountOrderDrag = null;

function getViewerCountOrderInput() {
    return document.getElementById('viewerCountOrder');
}

function getViewerCountOrder() {
    const input = getViewerCountOrderInput();
    return Array.from(new Set(normalizeCommaValues(input ? input.value.toLowerCase() : '')));
}

// Placed platforms first, then any that are reporting viewers but have no position yet.
function getViewerCountOrderChips() {
    const placed = getViewerCountOrder();
    const unplaced = viewerCountOrderLiveSources.filter(type => !placed.includes(type)).sort();
    return { placed: placed, all: placed.concat(unplaced) };
}

function saveViewerCountOrder(types) {
    const input = getViewerCountOrderInput();
    if (!input) return;
    if (types.join(',') !== getViewerCountOrder().join(',')) {
        input.value = types.join(', ');
        updateSettings(input);
    }
    renderViewerCountOrder();
}

function moveViewerCountOrderChip(type, offset) {
    const order = getViewerCountOrderChips().all;
    const from = order.indexOf(type);
    const to = from + offset;
    if (from === -1 || to < 0 || to >= order.length) return;
    order.splice(to, 0, order.splice(from, 1)[0]);
    saveViewerCountOrder(order);
}

function removeViewerCountOrderChip(type) {
    saveViewerCountOrder(getViewerCountOrder().filter(placed => placed !== type));
}

function renderViewerCountOrder() {
    const chips = getViewerCountOrderChips();
    document.querySelectorAll('[data-viewer-count-order]').forEach(container => {
        const list = container.querySelector('.viewer-count-order-list');
        // Never rebuild a row while one of its chips is being dragged.
        if (!list || (viewerCountOrderDrag && viewerCountOrderDrag.list === list)) return;

        list.textContent = '';
        chips.all.forEach((type, index) => {
            const isPlaced = chips.placed.includes(type);
            const label = formatSourceLabel(type);
            const chip = document.createElement('div');
            chip.className = 'viewer-count-order-chip' + (isPlaced ? '' : ' is-unplaced');
            chip.draggable = true;
            chip.tabIndex = 0;
            chip.dataset.sourceType = type;
            chip.setAttribute('role', 'listitem');
            chip.setAttribute('aria-label', `${label}, position ${index + 1} of ${chips.all.length}. Use the left and right arrow keys to move it.`);
            chip.title = isPlaced ? 'Drag to reorder' : 'Reporting viewers, but not placed yet, so it follows the others. Drag it to give it a position.';

            const icon = document.createElement('img');
            icon.alt = '';
            icon.addEventListener('error', () => icon.remove());
            icon.src = `./sources/images/${encodeURIComponent(type)}.png`;
            chip.appendChild(icon);

            const name = document.createElement('span');
            name.textContent = label;
            chip.appendChild(name);

            if (isPlaced) {
                const remove = document.createElement('button');
                remove.type = 'button';
                remove.className = 'viewer-count-order-remove';
                remove.textContent = '×';
                remove.title = `Remove ${label} from the order`;
                remove.setAttribute('aria-label', remove.title);
                chip.appendChild(remove);
            }
            list.appendChild(chip);
        });

        const hint = container.querySelector('.viewer-count-order-hint');
        if (hint) {
            hint.textContent = (chips.all.length ? 'Drag to reorder.' : 'Add your platforms, then drag them into order.') + ' Used by every overlay that shows viewer counts.';
        }
        const reset = container.querySelector('.viewer-count-order-reset');
        if (reset) {
            reset.classList.toggle('hidden', !chips.placed.length);
        }
    });
}

// Ask the background which platforms are reporting viewers, so they can be offered without any typing.
function refreshViewerCountOrderSources() {
    if (Date.now() - viewerCountOrderLastLookup < 3000) return;
    viewerCountOrderLastLookup = Date.now();
    try {
        chrome.runtime.sendMessage({ cmd: 'getViewerCountSources' }, function(response) {
            chrome.runtime.lastError;
            if (!response || !Array.isArray(response.viewerCountSources)) return;
            const sources = Array.from(new Set(response.viewerCountSources.map(type => String(type || '').trim().toLowerCase()).filter(Boolean)));
            if (sources.join(',') === viewerCountOrderLiveSources.join(',')) return;
            viewerCountOrderLiveSources = sources;
            renderViewerCountOrder();
        });
    } catch (e) {
        console.warn('Unable to look up viewer count sources:', e);
    }
}

function setupViewerCountOrder() {
    if (!getViewerCountOrderInput()) return;

    document.querySelectorAll('[data-viewer-count-order]').forEach(container => {
        if (container.dataset.viewerCountOrderReady === 'true') return;
        container.dataset.viewerCountOrderReady = 'true';
        container.innerHTML = `
            <div class="viewer-count-order-title">
                <span><span class="popup-control-icon" aria-hidden="true">↔️</span>Viewer count order</span>
                <span class="viewer-count-order-hint"></span>
            </div>
            <div class="viewer-count-order-list" role="list" aria-label="Viewer count order"></div>
            <div class="add-source-container">
                <select aria-label="Add a platform to the viewer count order">
                    <option value="" selected>Add platform…</option>
                </select>
                <button type="button" class="viewer-count-order-reset hidden" title="Clear the order and go back to the default">Reset</button>
            </div>
        `;

        const list = container.querySelector('.viewer-count-order-list');
        const select = container.querySelector('select');
        const chipFrom = function(node) {
            return node && node.closest ? node.closest('.viewer-count-order-chip') : null;
        };

        list.addEventListener('dragstart', function(event) {
            const chip = chipFrom(event.target);
            if (!chip) return;
            viewerCountOrderDrag = { list: list, chip: chip };
            event.dataTransfer.effectAllowed = 'move';
            try {
                event.dataTransfer.setData('text/plain', chip.dataset.sourceType);
            } catch (e) {}
            // Dim the chip only after the browser has captured it as the drag image.
            setTimeout(function() {
                if (viewerCountOrderDrag && viewerCountOrderDrag.chip === chip) chip.classList.add('is-dragging');
            }, 0);
        });

        // The chip follows the pointer through the row as it is dragged.
        list.addEventListener('dragover', function(event) {
            if (!viewerCountOrderDrag || viewerCountOrderDrag.list !== list) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            const dragged = viewerCountOrderDrag.chip;
            const target = chipFrom(event.target);
            if (!target || target === dragged || target.parentNode !== list) return;
            const box = target.getBoundingClientRect();
            const reference = event.clientX > box.left + box.width / 2 ? target.nextSibling : target;
            if (reference !== dragged && reference !== dragged.nextSibling) {
                list.insertBefore(dragged, reference);
            }
        });

        list.addEventListener('drop', function(event) {
            if (!viewerCountOrderDrag || viewerCountOrderDrag.list !== list) return;
            event.preventDefault();
            viewerCountOrderDrag.dropped = true;
        });

        list.addEventListener('dragend', function() {
            if (!viewerCountOrderDrag || viewerCountOrderDrag.list !== list) return;
            viewerCountOrderDrag.chip.classList.remove('is-dragging');
            const dropped = viewerCountOrderDrag.dropped;
            viewerCountOrderDrag = null;
            if (!dropped) {
                renderViewerCountOrder();
                return;
            }
            const shown = Array.from(list.querySelectorAll('.viewer-count-order-chip')).map(chip => chip.dataset.sourceType);
            if (shown.join(',') === getViewerCountOrderChips().all.join(',')) {
                renderViewerCountOrder(); // Nothing moved.
                return;
            }
            // Whatever the row shows is what gets saved, including platforms that had no position before.
            saveViewerCountOrder(shown);
        });

        list.addEventListener('click', function(event) {
            if (!event.target.classList.contains('viewer-count-order-remove')) return;
            const chip = chipFrom(event.target);
            if (chip) removeViewerCountOrderChip(chip.dataset.sourceType);
        });

        list.addEventListener('keydown', function(event) {
            if (!event.target.classList.contains('viewer-count-order-chip')) return;
            const type = event.target.dataset.sourceType;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                moveViewerCountOrderChip(type, -1);
            } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                moveViewerCountOrderChip(type, 1);
            } else if (event.key === 'Delete' || event.key === 'Backspace') {
                removeViewerCountOrderChip(type);
            } else {
                return;
            }
            event.preventDefault();
            // The row was rebuilt; keep the keyboard on the same platform.
            const moved = Array.from(list.children).find(chip => chip.dataset.sourceType === type);
            if (moved) moved.focus();
        });

        setupLazySourceSelect(select, true);
        select.addEventListener('change', function() {
            const type = select.value.trim().toLowerCase();
            select.value = '';
            if (!type) return;
            const placed = getViewerCountOrder();
            if (!placed.includes(type)) saveViewerCountOrder(placed.concat(type));
        });

        container.querySelector('.viewer-count-order-reset').addEventListener('click', function() {
            saveViewerCountOrder([]);
        });

        container.addEventListener('pointerenter', refreshViewerCountOrderSources);
    });

    renderViewerCountOrder();
    refreshViewerCountOrderSources();
}

// Templates for different event types
const eventTemplates = {
  botReply: (id) => `
    <div class="event-container">
      <div class="popup-toggle-row">
        <label class="switch">
          <input type="checkbox" id="botReplyMessageEvent${id}" data-setting="botReplyMessageEvent${id}">
          <span class="slider round"></span>
        </label>
        <label for="botReplyMessageEvent${id}" data-translate="enable-this-command">Enable this command</label>
      </div>
      <div style="display:inline-block">
        <div class="textInputContainer" style="width: 235px">
          <input type="text" id="botReplyMessageCommand${id}" maxlength="200" class="textInput" autocomplete="off" placeholder="!discord, !ds, !disc" data-textsetting="botReplyMessageCommand${id}">
          <label for="botReplyMessageCommand${id}">Triggering command(s)</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="text" id="botReplyMessageValue${id}" maxlength="200" class="textInput" autocomplete="off" placeholder="Message to respond with" data-textsetting="botReplyMessageValue${id}">
          <label for="botReplyMessageValue${id}">Message to respond with.</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="number" id="botReplyMessageTimeout${id}" class="textInput" min="0" autocomplete="off" placeholder="Timeout needed between responses" data-numbersetting="botReplyMessageTimeout${id}">
          <label for="botReplyMessageTimeout${id}">Trigger timeout (ms)</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="text" id="botReplyMessageSource${id}" class="textInput" min="0" autocomplete="off" data-textsetting="botReplyMessageSource${id}">
          <label for="botReplyMessageSource${id}">Limit to specific sites</label>
        </div>
      </div>
      <div class="popup-toggle-row">
        <label class="switch">
          <input type="checkbox" id="botReplyAll${id}" data-setting="botReplyAll${id}">
          <span class="slider round"></span>
        </label>
        <label for="botReplyAll${id}" data-translate="reply-to-all">Reply to all instead of just the source</label>
      </div>
    </div>
  `,
  
  chatCommand: (id) => `
    <div class="event-container">
      <div class="popup-toggle-row">
        <label class="switch">
          <input type="checkbox" id="chatevent${id}" data-setting="chatevent${id}">
          <span class="slider round"></span>
        </label>
        <label for="chatevent${id}" data-translate="enable-this-command">Enable this command</label>
      </div>
      <div style="display:inline-block">
        <div class="textInputContainer" style="width: 235px">
          <input type="text" id="chatcommand${id}" class="textInput" autocomplete="off" placeholder="!someevent${id}, !alias${id}" data-textsetting="chatcommand${id}">
          <label for="chatcommand${id}">Chat Command(s)</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="password" data-private-copy id="chatwebhook${id}" class="textInput" autocomplete="off" placeholder="Provide full URL" data-textsetting="chatwebhook${id}">
          <label for="chatwebhook${id}">Webhook URL</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="number" id="chatcommandtimeout${id}" class="textInput" min="0" autocomplete="off" placeholder="Timeout between triggers" data-numbersetting="chatcommandtimeout${id}">
          <label for="chatcommandtimeout${id}">Trigger Timeout (ms)</label>
        </div>
      </div>
    </div>
  `,

  webhookRelay: (id) => {
    const suffix = id === 1 ? '' : id;
    const inputId = `webhookrelayurl${suffix}`;
    const settingKey = id === 1 ? 'webhookrelayurl' : `webhookrelayurl${id}`;

    return `
    <div class="event-container">
      <div class="textInputContainer" style="width: 235px">
        <input type="password" data-private-copy id="${inputId}" class="textInput" autocomplete="off" placeholder="https://thirdparty.com/api" data-textsetting="${settingKey}">
        <label for="${inputId}">Webhook URL</label>
      </div>
    </div>
  `;
  },
  
  timedMessage: (id) => `
    <div class="event-container">
      <div class="popup-toggle-row">
        <label class="switch">
          <input type="checkbox" id="timemessageevent${id}" data-setting="timemessageevent${id}">
          <span class="slider round"></span>
        </label>
        <label for="timemessageevent${id}" data-translate="vt-enable">Enable</label>
      </div>
      <div style="display:inline-block">
        <div class="textInputContainer" style="width: 235px">
          <input type="text" id="timemessagecommand${id}" maxlength="200" class="textInput" autocomplete="off" placeholder="Message to send to chat at an interval" data-textsetting="timemessagecommand${id}">
          <label for="timemessagecommand${id}">Message to broadcast</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="number" id="timemessageinterval${id}" class="textInput" value="15" min="0" autocomplete="off" title="Interval offset in minutes; 0 to issue just once." data-numbersetting="timemessageinterval${id}">
          <label for="timemessageinterval${id}">Interval between broadcasts in minutes</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="number" min="0" max="127" id="timemessageoffset${id}" value="0" min="0" class="textInput" autocomplete="off" title="Starting offset in minutes" data-numbersetting="timemessageoffset${id}">
          <label for="timemessageoffset${id}">Starting time offset</label>
        </div>
      </div>
    </div>
  `,
  
  midiCommand: (id) => `
    <div class="event-container">
      <div class="popup-toggle-row">
        <label class="switch">
          <input type="checkbox" id="midievent${id}" data-setting="midievent${id}">
          <span class="slider round"></span>
        </label>
        <label for="midievent${id}" data-translate="enable-this-command">Enable this command</label>
      </div>
      <div style="display:inline-block">
        <div class="textInputContainer" style="width: 235px">
          <input type="text" id="midicommand${id}" class="textInput" autocomplete="off" placeholder="!someevent${id}" data-textsetting="midicommand${id}">
          <label for="midicommand${id}">Triggering !command</label>
        </div>
        <div class="textInputContainer" style="width: 235px">
          <input type="number" id="midinote${id}" class="textInput" autocomplete="off" placeholder="MIDI Note that will be triggered; 127-velocity" data-numbersetting="midinote${id}">
          <label for="midinote${id}">MIDI Note to Trigger</label>
        </div>
		<div class="textInputContainer" style="width: 235px">
          <select id="mididevice${id}" class="textInput" autocomplete="off" placeholder="MIDI default device used if left unspecified" data-optionsetting="mididevice${id}"></select>
          <label for="mididevice${id}">MIDI Device</label>
        </div>
      </div>
    </div>
  `,
};


function initializeInputHandlers(container) {
  container.querySelectorAll('input[type="checkbox"]').forEach(input => {
    input.onchange = updateSettings;
  });

  container.querySelectorAll('input[type="text"], input[type="number"], input[type="password"], select').forEach(input => {
    input.onchange = updateSettings;
  });

  container.querySelectorAll('input[type="text"][class*="instant"]').forEach(input => {
    input.oninput = updateSettings;
  });
}

  const patterns = {
	botReply: {
	  prefixes: ['botReplyMessageEvent', 'botReplyMessageCommand', 'botReplyMessageValue', 'botReplyMessageTimeout', 'botReplyMessageSource', 'botReplyAll'],
	  type: 'botReply'
	},
	chatCommand: {
	  prefixes: ['chatevent', 'chatcommand', 'chatwebhook', 'chatcommandtimeout'],
	  type: 'chatCommand'
	},
	webhookRelay: {
	  prefixes: ['webhookrelayurl'],
	  type: 'webhookRelay'
	},
	timedMessage: {
	  prefixes: ['timemessageevent', 'timemessagecommand', 'timemessageinterval', 'timemessageoffset'],
	  type: 'timedMessage'
	},
	midiCommand: {
	  prefixes: ['midievent', 'midicommand', 'midinote', 'mididevice'],
	  type: 'midiCommand'
	},
  };
  
function findExistingEvents(eventType, response) {
  const events = new Set();
  const settings = response?.settings || {};
  const pattern = patterns[eventType];
  if (!pattern) return [];

  // Check all possible settings for this event type
  Object.keys(settings).forEach(key => {
	pattern.prefixes.forEach(prefix => {
	  if (key.startsWith(prefix)) {
		const suffix = key.slice(prefix.length);
		let eventId = 1;
		if (suffix) {
		  const parsed = parseInt(suffix, 10);
		  if (Number.isNaN(parsed)) {
			return;
		  }
		  eventId = parsed;
		}
		if (settings[key]?.setting !== undefined || 
			settings[key]?.textsetting !== undefined || 
			settings[key]?.optionsetting !== undefined || 
			settings[key]?.numbersetting !== undefined) {
		  events.add(eventId);
		}
	  }
	});
  });

  return Array.from(events).sort((a, b) => a - b);
}
function updateAllMidiSelects() {
  document.querySelectorAll("select[data-optionsetting^='mididevice'], select[data-optionsetting='midiOutputDevice']").forEach(select => {
    const currentValue = select.value;
    
    // Repopulate the select
    populateMidiDeviceSelect(select);
    
    // Restore previous selection if it was set
    if (currentValue) {
      const option = Array.from(select.options).find(opt => opt.value === currentValue);
      if (!option && currentValue) {
        // Device not found, add it as disconnected
        const disconnectedOption = document.createElement('option');
        disconnectedOption.textContent = currentValue;
        disconnectedOption.value = currentValue;
        disconnectedOption.style.color = 'red';
        select.appendChild(disconnectedOption);
        disconnectedOption.selected = true;
      } else if (option) {
        option.selected = true;
      }
    }
  });
}
function populateMidiDeviceSelect(select) {
  if (!select) return;
  
  // Clear existing options
  select.innerHTML = '';
  
  // Add default option
  const defaultOption = document.createElement('option');
  defaultOption.textContent = 'Default MIDI Device';
  defaultOption.value = '';
  select.appendChild(defaultOption);
  
  // Add available devices if WebMidi is enabled
  if (window.WebMidi?.enabled) {
    WebMidi.outputs.forEach(output => {
      const option = document.createElement('option');
      option.textContent = output.name;
      option.value = output.name;
      select.appendChild(option);
    });
  }
}
function initializeTabSystem(containerId, eventType, existingEventIds = [], response = null) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  // Create tab container structure
  const tabSystem = document.createElement('div');
  tabSystem.className = 'tab-container';
  tabSystem.innerHTML = `
    <div class="tab-header">
      <button class="add-new-tab">+ Add New</button>
    </div>
    <div class="tab-content-container"></div>
  `;
  
  container.innerHTML = '';
  container.appendChild(tabSystem);

  const tabHeader = tabSystem.querySelector('.tab-header');
  const contentContainer = tabSystem.querySelector('.tab-content-container');
  
  // Find all existing events from settings
  const activeEvents = findExistingEvents(eventType, response); 
  const deletedIds = new Set();
  let tabCount = activeEvents.length > 0 ? Math.max(...activeEvents) : 0;

	function createNewTab(tabId) {
	  const tabButton = document.createElement('div');
	  tabButton.className = 'tab-button';
	  tabButton.setAttribute('data-tab', tabId);
	  tabButton.innerHTML = `Event ${tabId}<span class="delete-tab">&times;</span>`;
	  tabHeader.insertBefore(tabButton, tabHeader.lastChild);

	  const tabContent = document.createElement('div');
	  tabContent.className = 'tab-content';
	  tabContent.setAttribute('data-tab', tabId);
	  tabContent.innerHTML = eventTemplates[eventType](tabId);

	  // Only initialize with settings if it's an existing tab being restored
	  if (response?.settings && activeEvents.includes(tabId)) {
		tabContent.querySelectorAll('input,select').forEach(input => {
		  const settingKey = input.getAttribute('data-setting') || 
							input.getAttribute('data-textsetting') || 
							input.getAttribute('data-optionsetting') || 
							input.getAttribute('data-numbersetting');
							
		  
		  if (settingKey && response.settings[settingKey]) {
			if (input.type === 'checkbox') {
			  input.checked = response.settings[settingKey]?.setting || false;
			} else if (input.type === 'text' || input.type === 'password' || input.type === 'number') {
			  input.value = response.settings[settingKey]?.textsetting || response.settings[settingKey]?.numbersetting || '';
			} else if (input.tagName === 'SELECT') {
				
				const value = response.settings[settingKey]?.optionsetting;
				
				var deviceFound = false;
				if (WebMidi && (!deviceFound && settingKey.startsWith('mididevice'))){
					const defaultOption = document.createElement("option");
					defaultOption.textContent = "Default MIDI Device";
					defaultOption.value = "";
					input.appendChild(defaultOption);
					WebMidi.outputs.forEach((output) => {
					  const option = document.createElement("option");
					  option.textContent = output.name;
					  option.value = output.name;
					  if (value === output.name){
						  option.selected = true;
						  deviceFound = true;
					  }
					  input.appendChild(option);
					});
				}
				
			  
			  if (value) {
				input.value = value;
				// Ensure MIDI device exists in dropdown
				if (!deviceFound && settingKey.startsWith('mididevice') && !Array.from(input.options).some(opt => opt.value === value)) {
				  const option = document.createElement('option');
				  option.value = value;
				  option.textContent = value;
				  option.style.color = 'red';
				  input.appendChild(option);
				  option.selected = true;
				}
			  }
			}
		  }
		});
		
	  } else {
		if (eventType === 'midiCommand') {
		  const midiSelect = tabContent.querySelector(`select#mididevice${tabId}`);
		  if (midiSelect) {
			populateMidiDeviceSelect(midiSelect);
		  }
		}
	  }

	  contentContainer.appendChild(tabContent);
	  initializeInputHandlers(tabContent);
	  if (eventType === 'botReply') setupSourceSelectTags(`botReplyMessageSource${tabId}`);
	  return { button: tabButton, content: tabContent };
	}

  tabSystem.querySelector('.add-new-tab').addEventListener('click', () => {
    // Reuse the lowest available deleted ID, or increment tabCount
    let newTabId;
    if (deletedIds.size > 0) {
      newTabId = Math.min(...deletedIds);
      deletedIds.delete(newTabId);
    } else {
      newTabId = ++tabCount;
    }
    const { button, content } = createNewTab(newTabId); 
    activateTab(newTabId);
  });

  tabSystem.addEventListener('click', (e) => {
    const tabButton = e.target.closest('.tab-button');
    if (tabButton) {
      const deleteBtn = e.target.closest('.delete-tab');
      if (deleteBtn) {
        const tabId = tabButton.getAttribute('data-tab');
        deleteTab(tabId);
      } else {
        const tabId = tabButton.getAttribute('data-tab');
        activateTab(tabId);
      }
    }
  });

	function activateTab(tabId) {
	  const previousActive = tabSystem.querySelector('.tab-button.active');
	  const newActive = tabSystem.querySelector(`.tab-button[data-tab="${tabId}"]`);
	  
	  if (previousActive === newActive) return;
	  
	  tabSystem.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
	  tabSystem.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
	  
	  newActive?.classList.add('active');
	  const newContent = tabSystem.querySelector(`.tab-content[data-tab="${tabId}"]`);
	  newContent?.classList.add('active');
	  
	  // Ensure MIDI devices are populated in the newly activated tab
	  if (eventType === 'midiCommand') {
		const midiSelect = newContent?.querySelector(`select#mididevice${tabId}`);
		if (midiSelect) {
		  populateMidiDeviceSelect(midiSelect);
		}
	  }
	}

	function deleteTab(tabId) {
	  const button = tabSystem.querySelector(`.tab-button[data-tab="${tabId}"]`);
	  const content = tabSystem.querySelector(`.tab-content[data-tab="${tabId}"]`);
	  
	  deletedIds.add(parseInt(tabId));
	  
	  if (button.classList.contains('active')) {
		const nextTab = button.nextElementSibling;
		const prevTab = button.previousElementSibling;
		if (nextTab && !nextTab.classList.contains('add-new-tab')) {
		  activateTab(nextTab.getAttribute('data-tab'));
		} else if (prevTab) {
		  activateTab(prevTab.getAttribute('data-tab'));
		}
	  }

	  // Clear all associated settings for this tab ID
	  const settingsToDelete = [];
	  const prefixes = patterns[eventType].prefixes;
	  
	  content.querySelectorAll('input').forEach(input => {
		const settingKey = input.getAttribute('data-setting') || 
						  input.getAttribute('data-textsetting') || 
						  input.getAttribute('data-optionsetting') || 
						  input.getAttribute('data-numbersetting');
		
		if (settingKey) {
		  // Remove from response settings if they exist
		  if (response?.settings?.[settingKey]) {
			delete response.settings[settingKey];
		  }
		  
		  // Clear the input value
		  if (input.type === 'checkbox') {
			input.checked = false;
		  } else {
			input.value = '';
		  }
		  
		  // Trigger change event to update settings
		  input.dispatchEvent(new Event('change'));
		}
	  });

	  button.remove();
	  content.remove();
	}
  
	 if (activeEvents.length > 0) {
		activeEvents.forEach((eventId, index) => {
		  const newTab = createNewTab(eventId);
		  if (index === 0) {
			newTab.button.classList.add('active');
			newTab.content.classList.add('active');
		  }
		});
	  } else {
		// Create initial tab if no existing events
		const newTab = createNewTab(1);
		newTab.button.classList.add('active');
		newTab.content.classList.add('active');
		tabCount = 1;
	  }
}

const sourceTypes = ['relaytargets','eventsSources','ttssources'];
const sourceSelectTagInputs = sourceTypes.concat(['hideViewerCountSources', 'captionstargets', 'hideeventsfrom']);
const commaTagInputs = ['questionKeywords', 'filtercommandscustomwords', 'bottriggerwords', 'filterevents', 'dockfilterevents', 'featuredfilterevents', 'exactblockedmessages'];
const userTypes = ['botnamesext', 'modnamesext', 'viplistusers', 'adminnames', 'hostnamesext', 'blacklistusers', 'whitelistusers', 'filterfeaturedusers'];
// These are canonical payload types that cannot be inferred reliably from a
// manifest filename. Keep them available even when a hosted/app manifest is
// temporarily unavailable.
const additionalSourceTypes = [
    'arena',
    'clouthub',
    'external',
    'instagramlive',
    'meet',
    'obs',
    'socialstreamchat',
    'stageten',
    'threads',
    'twitter',
    'velora',
    'workplace',
    'youtubeshorts',
    'zoom_poll'
];
const sourceTypeAliases = {
    cloudhub: ['clouthub'],
    facebook: ['workplace'],
    instafeed: ['instagramlive'],
    instagram: ['instagramlive'],
    meets: ['meet'],
    verticalpixelzone: ['arena'],
    x: ['twitter'],
    youtube: ['youtubeshorts'],
    zoom: ['zoom_poll']
};
const retiredSourceTypes = new Set(['dlive']);
const sourcesList = new Set(additionalSourceTypes);
var sortedSourcesListCache = null;
var sourcesManifestLoaded = false;

function formatSourceLabel(source) {
    source = String(source || "");
    if (source === "ftjmedia") return "FTJ Media";
    if (source === "retake") return "Cabal.live (Retake)";
    return source ? source.charAt(0).toUpperCase() + source.slice(1) : "";
}

function getSortedSourcesList() {
    if (!sortedSourcesListCache) {
        sortedSourcesListCache = Array.from(sourcesList).sort();
    }
    return sortedSourcesListCache;
}

function loadSourcesListFromRuntimeManifest() {
    try {
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
            const manifest = chrome.runtime.getManifest();
            if (manifest && Array.isArray(manifest.content_scripts)) {
                collectSourcesFromManifest(manifest);
                sourcesManifestLoaded = true;
                return true;
            }
        }
    } catch (error) {
        console.warn('Unable to load sources from chrome.runtime manifest:', error);
    }
    return sourcesManifestLoaded;
}

function appendSourceOptions(select) {
    if (!select || select.dataset.sourceOptionsLoaded === "true") return;
    const currentValue = select.value;
    const custom = select.querySelector('option[value="__custom__"]');
    const existingValues = new Set();
    for (let i = 0; i < select.options.length; i++) {
        existingValues.add(select.options[i].value);
    }
    getSortedSourcesList().forEach(source => {
        if (existingValues.has(source)) return;
        const option = document.createElement('option');
        option.value = source;
        option.textContent = formatSourceLabel(source);
        select.insertBefore(option, custom);
    });
    if (currentValue) {
        select.value = currentValue;
    }
    // A fill made without the manifest holds only the seeded fallback types;
    // leave the select open for a retry so a late manifest load completes it.
    select.dataset.sourceOptionsLoaded = sourcesManifestLoaded ? "true" : "partial";
    if (sourcesManifestLoaded && visibleSourceSelects) visibleSourceSelects.unobserve(select);
}

var pendingSourcesList;
function ensureLazySourcesLoaded(callback) {
    if (sourcesManifestLoaded || loadSourcesListFromRuntimeManifest()) {
        if (callback) callback();
        return Promise.resolve(true);
    }
    if (!pendingSourcesList) {
        pendingSourcesList = ensureSourcesListLoaded().finally(function() { pendingSourcesList = null; });
    }
    return pendingSourcesList.then(function(loaded) {
        if (loaded && callback) callback();
        return loaded;
    });
}

var visibleSourceSelects;
function setupLazySourceSelect(select, loadWhenVisible) {
    if (!select || select.dataset.lazySourceSelect) return;
    select.dataset.lazySourceSelect = loadWhenVisible ? "section" : "true";
    if (loadWhenVisible && typeof IntersectionObserver === "function") {
        if (!visibleSourceSelects) {
            visibleSourceSelects = new IntersectionObserver(function(entries) {
                entries.forEach(function(entry) {
                    if (!entry.isIntersecting) return;
                    ensureLazySourcesLoaded(function() { appendSourceOptions(entry.target); });
                });
            });
        }
        visibleSourceSelects.observe(select);
    }
    const load = function() {
        ensureLazySourcesLoaded(function() {
            appendSourceOptions(select);
        });
    };
    select.addEventListener("focus", load);
    select.addEventListener("mousedown", load);
    select.addEventListener("touchstart", load);
    select.addEventListener("keydown", load);
}

// A native select also works in SSApp, where text input suggestions do not open.
// Keep manual entry for pickers that previously accepted arbitrary source IDs.
function setupSourcePicker(select, allowCustom, label) {
    if (allowCustom) {
        const custom = new Option('Custom', '__custom__');
        custom.dataset.translate = 'custom';
        select.add(custom);

        const input = document.createElement('input');
        input.type = 'text';
        input.id = select.id + 'Custom';
        input.placeholder = 'Source type';
        if (select.closest('.popup-user-list')) input.setAttribute('aria-label', input.placeholder);
        input.autocomplete = 'off';
        input.hidden = true;
        select.after(input);
        select.addEventListener('change', function() {
            input.hidden = !custom.selected;
            if (custom.selected) input.focus();
            else input.value = '';
        });
    }
    miniTranslate(select.parentElement);
    if (label && label.control !== select) {
        if (!label.id) label.id = select.id + 'Label';
        select.setAttribute('aria-labelledby', label.id);
    }
    setupLazySourceSelect(select, true);
}

function readSourcePicker(select) {
    if (select.value !== '__custom__') return select.value;
    const input = document.getElementById(select.id + 'Custom');
    const value = input.value.trim();
    if (!value) {
        // An empty custom source must not turn a user rule into an all-source rule.
        input.focus();
        return null;
    }
    return value;
}

function resetSourcePicker(select) {
    if (select.value === '__custom__') {
        const input = document.getElementById(select.id + 'Custom');
        input.value = '';
        input.hidden = true;
    }
    select.value = '';
}

// The alert types share these built-in presets. Imported extra options belong only to their own picker.
const alertPresetSection = document.getElementById("wrapper-multi-alert-variants-options")?.closest(".wrapper");
const alertPresetPickers = alertPresetSection?.querySelectorAll("select[data-alert-presets]");
let pendingAlertPresets = alertPresetPickers;
let visibleAlertPresets;
function populateAlertPresets() {
    if (!pendingAlertPresets) return;
    const preset = document.getElementById("multi-alert-followstyle");
    pendingAlertPresets.forEach(function(select) {
        const value = select.value;
        for (const option of preset.options) {
            if (!option.defaultSelected && !option.dataset.lazyStoredValue) select.appendChild(option.cloneNode(true));
        }
        select.value = value;
        delete select.dataset.alertPresets;
    });
    pendingAlertPresets = null;
    if (visibleAlertPresets) visibleAlertPresets.disconnect();
}

document.getElementById("multi-alert-apply-preset")?.addEventListener("click", function() {
    populateAlertPresets();
    const follow = document.getElementById("multi-alert-followstyle");
    if (follow.selectedOptions[0]?.dataset.lazyStoredValue) {
        showPopupToast("info", "Select a built-in preset", "Imported presets apply to their own alert type.");
        return;
    }
    alertPresetPickers.forEach(function(select) {
        if (select.value === follow.value) return;
        select.value = follow.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    showPopupToast("success", "Alert presets updated", follow.selectedOptions[0].textContent.trim());
});

if (pendingAlertPresets?.length) {
    alertPresetSection.addEventListener("focusin", populateAlertPresets, { once: true });
    alertPresetSection.addEventListener("pointerdown", populateAlertPresets, { once: true });
    alertPresetSection.addEventListener("change", populateAlertPresets, { once: true });
    if (typeof IntersectionObserver === "function") {
        visibleAlertPresets = new IntersectionObserver(function(entries) {
            if (entries.some(entry => entry.isIntersecting)) populateAlertPresets();
        });
        visibleAlertPresets.observe(document.getElementById("multi-alert-followstyle"));
    }
}

function ensureSelectValueOption(select, value, label) {
    if (!select || !select.options || value === undefined || value === null || value === "") return;
    value = String(value);
    if (select.hasAttribute("data-alert-presets") && value !== select.value) populateAlertPresets();
    for (let i = 0; i < select.options.length; i++) {
        if (select.options[i].value === value) return;
    }

    const option = document.createElement("option");
    option.value = value;
    option.textContent = label || value;
    if (value.indexOf("lang=") !== -1) {
        try {
            const params = new URLSearchParams(value);
            const lang = params.get("lang");
            const voice = params.get("voice");
            if (lang) option.setAttribute("data-lang", lang);
            if (voice) option.setAttribute("data-name", voice);
        } catch (e) {}
    }
    option.dataset.lazyStoredValue = "true";
    select.appendChild(option);
}

function collectSourcesFromManifest(manifestData) {
    if (!manifestData || !Array.isArray(manifestData.content_scripts)) {
        return 0;
    }

    let added = 0;
    try {
        manifestData.content_scripts.forEach(script => {
            if (!script || !Array.isArray(script.js)) {
                return;
            }
            script.js.forEach(jsFile => {
                if (typeof jsFile !== 'string') {
                    return;
                }
                const normalized = jsFile.trim();
                if (!normalized.startsWith('./sources/') || !normalized.endsWith('.js')) {
                    return;
                }
                const relativeName = normalized.replace('./sources/', '').replace('.js', '');
                if (relativeName.startsWith('inject/')) {
                    return;
                }
                const sourceName = relativeName.split('/').pop();
                if (retiredSourceTypes.has(sourceName)) {
                    return;
                }
                const names = [sourceName].concat(sourceTypeAliases[sourceName] || []);
                names.forEach(name => {
                    if (!name) return;
                    const previousSize = sourcesList.size;
                    sourcesList.add(name);
                    if (sourcesList.size > previousSize) {
                        added++;
                    }
                });
            });
        });
    } catch (error) {
        console.warn('Failed to collect sources from manifest:', error);
    }
    if (added) {
        sortedSourcesListCache = null;
    }
    return added;
}

async function ensureSourcesListLoaded(options = {}) {
    if (sourcesManifestLoaded) {
        return true;
    }

    if (loadSourcesListFromRuntimeManifest()) {
        return true;
    }

    if (window.ssappFallback && typeof window.ssappFallback.readJson === 'function') {
        try {
            const branch = options.branch || urlParams.get('branch') || 'main';
            const manifestData = await window.ssappFallback.readJson('manifest.json', { branch });
            if (manifestData && Array.isArray(manifestData.content_scripts)) {
                collectSourcesFromManifest(manifestData);
                sourcesManifestLoaded = true;
                return true;
            }
        } catch (error) {
            console.warn('Unable to load sources via ssapp fallback manifest:', error);
        }
    }

    try {
        const manifestUrl = new URL('manifest.json', window.location.href).toString();
        const response = await fetch(manifestUrl);
        if (response.ok) {
            const manifestData = await response.json();
            if (manifestData && Array.isArray(manifestData.content_scripts)) {
                collectSourcesFromManifest(manifestData);
                sourcesManifestLoaded = true;
                return true;
            }
        }
    } catch (error) {
        console.warn('Unable to fetch manifest.json for sources list:', error);
    }

    return sourcesList.size > 0;
}


// Function to handle custom JS file upload
function uploadCustomJsFile() {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.js';
  
  fileInput.addEventListener('change', function(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Check file size before reading (1MB limit)
    if (file.size > 1 * 1024 * 1024) {
      alert('File is too large. Maximum size is 1MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
      const contents = e.target.result;
      // Limit content size
      const maxLength = 100000;
      const truncatedContents = contents.length > maxLength ? 
        contents.substring(0, maxLength) : contents;

      chrome.runtime.sendMessage({
        cmd: 'uploadCustomJs', 
        data: truncatedContents
      }, function(response) {
        if (response && response.success) {
          alert('Custom JavaScript file uploaded and activated successfully.');
          // Update the UI to show the file is now active
          document.getElementById('customJsEnabled').checked = true;
          updateSettings(document.getElementById('customJsEnabled'), true);
        } else {
          alert('Failed to upload custom JavaScript file: ' + (response && response.error ? response.error : 'Unknown error'));
        }
      });
    };
    
    reader.onerror = function() {
      alert('Error reading file.');
    };
    
    reader.readAsText(file);
  });
  
  fileInput.click();
}

function deleteCustomJsFile() {
  if (confirm('Are you sure you want to delete the custom JavaScript file?')) {
    chrome.runtime.sendMessage({cmd: 'deleteCustomJs'}, function(response) {
      if (response && response.success) {
        alert('Custom JavaScript file deleted and deactivated successfully.');
        // Update the UI to show the file is now inactive
        document.getElementById('customJsEnabled').checked = false;
        updateSettings(document.getElementById('customJsEnabled'), true);
      } else {
        alert('Failed to delete custom JavaScript file.');
      }
    });
  }
}

let tabsInitialized = false;

function createTabsFromSettings(response) {
  if (!response || !response.settings) return;

  // Clear existing tabs first
  const containers = ['webhookRelayUrls', 'botReplyMessages', 'chatCommands', 'timedMessages', 'midiCommands'];
  containers.forEach(containerId => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = ''; // Clear existing content
  });

  // Track existing events for each type
  const existingEvents = {
    webhookRelay: new Set(),
    botReply: new Set(),
    chatCommand: new Set(),
    timedMessage: new Set(),
	midiCommand: new Set()
  };

  // Scan settings for event configurations
  Object.keys(response.settings).forEach(key => {
    // Bot Reply Messages
    if (key.startsWith('botReplyMessageEvent')) {
      const id = key.replace('botReplyMessageEvent', '');
      if (response.settings[key].setting || 
          response.settings[`botReplyMessageCommand${id}`]?.textsetting ||
          response.settings[`botReplyMessageValue${id}`]?.textsetting) {
        existingEvents.botReply.add(parseInt(id));
      }
    }
    // Chat Commands
    else if (key.startsWith('chatevent')) {
      const id = key.replace('chatevent', '');
      if (response.settings[key].setting || 
          response.settings[`chatcommand${id}`]?.textsetting ||
          response.settings[`chatwebhook${id}`]?.textsetting) {
        existingEvents.chatCommand.add(parseInt(id));
      }
    }
    // Timed Messages
    else if (key.startsWith('timemessageevent')) {
      const id = key.replace('timemessageevent', '');
      if (response.settings[key].setting || response.settings[`timemessagecommand${id}`]?.textsetting) {
        existingEvents.timedMessage.add(parseInt(id));
      }
    }
	// MIDI Messages
	else if (key.startsWith('midicommandevent')) {
      const id = key.replace('midicommandevent', '');
      if (response.settings[key].setting || response.settings[`midicommand${id}`]?.textsetting || response.settings[`midinote${id}`]?.numbersetting || response.settings[`mididevice${id}`]?.optionsetting){
        existingEvents.midiCommand.add(parseInt(id));
      }
    }
    // Webhook relay destinations
    else if (key.startsWith('webhookrelayurl')) {
      const entry = response.settings[key];
      const value = typeof entry === 'string' ? entry : entry?.textsetting;
      if (typeof value === 'string' && value.trim()) {
        const suffix = key.replace('webhookrelayurl', '');
        let id = 1;
        if (suffix && /^\d+$/.test(suffix)) {
          id = parseInt(suffix, 10);
        }
        existingEvents.webhookRelay.add(id);
      }
    }
  });

  if (existingEvents.webhookRelay.size > 0) {
    initializeTabSystem('webhookRelayUrls', 'webhookRelay', Array.from(existingEvents.webhookRelay), response);
  } else {
    initializeTabSystem('webhookRelayUrls', 'webhookRelay', [1], response);
  }

  // Initialize tab systems with found events
  if (existingEvents.botReply.size > 0) {
    initializeTabSystem('botReplyMessages', 'botReply', Array.from(existingEvents.botReply), response);
  } else {
    initializeTabSystem('botReplyMessages', 'botReply', [1], response);
  }

  if (existingEvents.chatCommand.size > 0) {
    initializeTabSystem('chatCommands', 'chatCommand', Array.from(existingEvents.chatCommand), response);
  } else {
    initializeTabSystem('chatCommands', 'chatCommand', [1], response);
  }
  
  if (existingEvents.timedMessage.size > 0) {
    initializeTabSystem('timedMessages', 'timedMessage', Array.from(existingEvents.timedMessage), response);
  } else {
    initializeTabSystem('timedMessages', 'timedMessage', [1], response);
  }
  
  if (existingEvents.midiCommand.size > 0) {
    initializeTabSystem('midiCommands', 'midiCommand', Array.from(existingEvents.midiCommand), response);
  } else {
    initializeTabSystem('midiCommands', 'midiCommand', [1], response);
  }
}

var streamID = false;
var lastResponse = false;
// The Spotify command rows are filled from every settings response the background sends.
var applySpotifyCommandSettings = null;
var spotifyCommandSettingsSnapshot = null;
var cohostAccessCapability = "";

function getPopupVersionParam() {
  try {
    const manifestData = chrome.runtime.getManifest();
    if (manifestData && manifestData.version) {
      return `&v=${manifestData.version}`;
    }
  } catch (e) {
    console.error("Error getting version from manifest:", e);
  }
  return "";
}

function getLocalServerConnectionParams(params = urlParams) {
  if (!params || !params.has("localserver")) return "";

  let result = "&localserver";
  const explicitPort = SocialStreamLocalServer.getExplicitPort(params);
  if (explicitPort !== null) {
    result += "&localserverport=" + explicitPort;
  }
  return result;
}

function getAiOverlayControlValue(id, fallback = "") {
  const ele = document.getElementById(id);
  if (!ele) return fallback;
  if (ele.type === "checkbox") {
    return ele.checked;
  }
  const value = (ele.value || "").trim();
  return value || fallback;
}

function getAiOverlayPasswordParam(response) {
  let password = "";
  if (response && response.password) {
    password = "&password=" + encodeURIComponent(response.password);
  }
  password += getLocalServerConnectionParams();
  return password;
}

function updateAiOverlayGeneratedLinks(baseURL, streamID, password, versionParam = "") {
  const label = getAiOverlayControlValue("aiOverlayLabel", "cohost-overlay");
  const name = getAiOverlayControlValue("aiOverlayName", "");
  const avatar = getAiOverlayControlValue("aiOverlayAvatar", "");
  const position = getAiOverlayControlValue("aiOverlayPosition", "bottom-right");
  const scale = getAiOverlayControlValue("aiOverlayScale", "1");
  const tts = !!getAiOverlayControlValue("aiOverlayTts", false);
  const params = [
    "session=" + encodeURIComponent(streamID),
    "label=" + encodeURIComponent(label),
    "position=" + encodeURIComponent(position)
  ];
  if (password) {
    password.split("&").filter(Boolean).forEach(part => params.push(part));
  }
  if (name) params.push("name=" + encodeURIComponent(name));
  if (avatar) params.push("avatar=" + encodeURIComponent(avatar));
  if (scale && scale !== "1") params.push("scale=" + encodeURIComponent(scale));
  if (tts) params.push("tts");
  if (getAiOverlayControlValue("popup-28-hideidle", false)) params.push("hideidle");
  if (getAiOverlayControlValue("popup-28-hidebubble", false)) params.push("hidebubble");
  if (versionParam) {
    versionParam.split("&").filter(Boolean).forEach(part => params.push(part));
  }

  const overlayParams = mergeSupportedServerParamsIntoQuery(params.join("&"), "aioverlay", document.getElementById("dock"), "cohost-overlay.html");
  const overlayUrl = baseURL + "cohost-overlay.html" + (overlayParams ? "?" + overlayParams : "");
  const overlayElement = document.getElementById("aioverlay");
  const overlayLink = document.getElementById("aioverlaylink");
  if (overlayElement) overlayElement.raw = overlayUrl;
  if (overlayLink) displayPopupLink(overlayLink, overlayUrl);

  const cohostElement = document.getElementById("cohost");
  const cohostLink = document.getElementById("cohostlink");
  if (cohostElement && typeof cohostElement.raw === "string" && cohostElement.raw) {
    const cohostHashIndex = cohostElement.raw.indexOf("#");
    const cohostHash = cohostHashIndex >= 0 ? cohostElement.raw.slice(cohostHashIndex).replace(/&aioverlay=[^&]*/g, "") : "";
    let cohostUrl = removeQueryParamWithValue(cohostHashIndex >= 0 ? cohostElement.raw.slice(0, cohostHashIndex) : cohostElement.raw, "aioverlay");
    cohostUrl = updateURL("aioverlay=" + encodeURIComponent(label), cohostUrl) + cohostHash;
    cohostElement.raw = cleanURL(cohostUrl);
    if (cohostLink) {
      displayPopupLink(cohostLink, cohostElement.raw, getGeneratedLinkDisplayUrl(cohostElement, cohostElement.raw));
    }
  }
}

function updateAiOverlayLinksFromCurrentState() {
  if (!lastResponse || !lastResponse.streamID) return;
  updateAiOverlayGeneratedLinks(
    baseURL,
    lastResponse.streamID,
    getAiOverlayPasswordParam(lastResponse),
    getPopupVersionParam()
  );
}

function getSelectedTranslationLinkParam() {
  let lang = "";
  try {
    const languageSelect = document.querySelector('select[data-optionsetting="translationlanguage"]');
    lang = languageSelect && languageSelect.value ? languageSelect.value : "";
  } catch (e) {}
  try {
    if (!lang && lastResponse && lastResponse.settings && lastResponse.settings.translationlanguage) {
      lang = lastResponse.settings.translationlanguage.optionsetting || "";
    }
  } catch (e) {}
  lang = (lang || "").trim();
  return lang ? `&ln=${encodeURIComponent(lang)}` : "";
}

const DEFAULT_CHAT_OVERLAY_TEMPLATE = "sampleoverlay.html";
// Theme-specific (flavor) option sections. Only themes with a real, theme-unique
// toggle appear here. The shared common-params section is handled separately via
// CHAT_OVERLAY_COMMON_SUPPORT below.
const CHAT_OVERLAY_TEMPLATE_CONFIGS = {
  "sampleoverlay.html": "sampleoverlay-overlay-config",
  "stream-chat.html": "spotlight-chat-config",
  "themes/compact-classic.html": "compact-overlay-config",
  "themes/compact-clean.html": "compact-overlay-config",
  "themes/compact-glass.html": "compact-overlay-config",
  "themes/vertical-chat.html": "vertical-chat-overlay-config",
  "themes/overlay-neon-cyberpunk.html": "overlay-neon-cyberpunk-overlay-config",
  "themes/overlay-particles.html": "overlay-particles-overlay-config",
  "themes/overlay-typewriter.html": "overlay-typewriter-overlay-config",
  "themes/overlay-bubbles.html": "overlay-bubbles-overlay-config",
  "themes/overlay-cards.html": "overlay-cards-overlay-config",
  "themes/horizontal.html": "horizontal-overlay-config",
  "themes/overlay-ticker-news.html": "ticker-news-overlay-config",
  "themes/overlay-credits.html": "credits-overlay-config",
  "themes/overlay-danmaku.html": "danmaku-overlay-config",
  "themes/Neutron/chatOnly.html": "Neutron-overlay-config",
  "themes/Neutron/stream.html": "Neutron-overlay-config",
  "themes/Windows3.1/index.html": "Windows3-overlay-config",
  "themes/t3nk3y/index.html": "t3nk3y-overlay-config"
};

// The compact themes have their own controls for hide bots, chroma key and font size.
const CHAT_OVERLAY_COMMON_SUPPORT = new Set([
  "themes/overlay-neon-cyberpunk.html",
  "themes/overlay-particles.html",
  "themes/overlay-typewriter.html",
  "themes/overlay-bubbles.html",
  "themes/overlay-cards.html",
  "themes/overlay-comic-pop.html",
  "themes/overlay-comic-classic.html",
  "themes/horizontal.html",
  "themes/overlay-ticker-news.html",
  "themes/overlay-credits.html",
  "themes/overlay-danmaku.html",
  "themes/overlay-xacception.html",
  "themes/pretty.html",
  "themes/Windows3.1/index.html",
  "themes/deuks_overlay/overlay1.html",
  "themes/deuks_overlay/overlay2.html",
  "themes/rainbowpuke/index.html",
  "themes/t3nk3y/index.html",
  "themes/LuckyLootTube/luckyloottube.html"
]);

const SERVER_LINK_PARAM_NAMES = ["server", "server2", "server3"];
const FULL_SERVER_LINK_SUPPORT = { server: true, server2: true, server3: true };
const NO_SERVER_LINK_SUPPORT = { server: false, server2: false, server3: false };

const SERVER_PARAM_SUPPORT_BY_TARGET = {
  dock: FULL_SERVER_LINK_SUPPORT,
  emoteswall: FULL_SERVER_LINK_SUPPORT,
  multialerts: FULL_SERVER_LINK_SUPPORT,
  chatbot: FULL_SERVER_LINK_SUPPORT,
  cohost: { server: true, server2: true, server3: false },
  aioverlay: { server: true, server2: true, server3: false },
  meta: { server: true, server2: true, server3: false },
  hypetrain: FULL_SERVER_LINK_SUPPORT,
  poll: FULL_SERVER_LINK_SUPPORT,
  reactions: FULL_SERVER_LINK_SUPPORT,
  scoreboard: FULL_SERVER_LINK_SUPPORT,
  spotify: FULL_SERVER_LINK_SUPPORT,
  map: FULL_SERVER_LINK_SUPPORT,
  aiprompt: { server: true, server2: true, server3: false },
  aievent: FULL_SERVER_LINK_SUPPORT,
  hypemeter: { server: true, server2: true, server3: false },
  ticker: { server: true, server2: true, server3: false },
  tipjar: { server: true, server2: true, server3: false },
  eventsdashboard: { server: true, server2: true, server3: false },
  flowactions: FULL_SERVER_LINK_SUPPORT,
  timer: { server: true, server2: true, server3: false },
  giveaway: { server: true, server2: true, server3: false },
  credits: { server: false, server2: true, server3: true },
  leaderboard: { server: false, server2: true, server3: true },
  stickeroverlay: { server: false, server2: true, server3: true },
  waitlist: { server: true, server2: true, server3: false },
  wordcloud: { server: true, server2: true, server3: false },
  "custom-gif-commands": { server: true, server2: true, server3: false },
  captions: { server: false, server2: true, server3: true },
  privatechatbot: NO_SERVER_LINK_SUPPORT
};

const CHAT_OVERLAY_SERVER_PARAM_SUPPORT = {
  "stream-chat.html": { server: true, server2: true, server3: false },
  "sampleoverlay.html": { server: true, server2: true, server3: false },
  "themes/compact-classic.html": { server: true, server2: true, server3: false },
  "themes/compact-clean.html": { server: true, server2: true, server3: false },
  "themes/compact-glass.html": { server: true, server2: true, server3: false },
  "themes/overlay-neon-cyberpunk.html": { server: true, server2: true, server3: false },
  "themes/overlay-particles.html": { server: true, server2: true, server3: false },
  "themes/overlay-typewriter.html": { server: true, server2: true, server3: false },
  "themes/overlay-bubbles.html": { server: true, server2: true, server3: false },
  "themes/overlay-cards.html": { server: true, server2: true, server3: false },
  "themes/overlay-comic-pop.html": { server: true, server2: true, server3: false },
  "themes/overlay-comic-classic.html": { server: true, server2: true, server3: false },
  "themes/horizontal.html": { server: true, server2: true, server3: false },
  "themes/overlay-ticker-news.html": { server: true, server2: true, server3: false },
  "themes/overlay-credits.html": { server: true, server2: true, server3: false },
  "themes/overlay-danmaku.html": { server: true, server2: true, server3: false },
  "themes/overlay-xacception.html": { server: true, server2: true, server3: false },
  "themes/pretty.html": FULL_SERVER_LINK_SUPPORT,
  "themes/Neutron/chatOnly.html": FULL_SERVER_LINK_SUPPORT,
  "themes/Neutron/stream.html": FULL_SERVER_LINK_SUPPORT,
  "themes/Windows3.1/index.html": { server: true, server2: true, server3: false },
  "themes/deuks_overlay/overlay1.html": { server: true, server2: true, server3: false },
  "themes/deuks_overlay/overlay2.html": { server: true, server2: true, server3: false },
  "themes/rainbowpuke/index.html": { server: true, server2: true, server3: false },
  "themes/t3nk3y/index.html": { server: true, server2: true, server3: false }
};

const FULL_SERVER_GAME_PATHS = new Set([
  "games.html",
  "battle.html",
  "games/chickenroyale.html"
]);

function normalizeGeneratedPath(path) {
  path = (path || "").toString().replace(/\\/g, "/").split("#")[0].split("?")[0];
  if (!path) return "";
  try {
    const url = new URL(path, baseURL);
    path = url.pathname || path;
  } catch (e) {}
  const marker = "/social_stream/";
  const markerIndex = path.toLowerCase().lastIndexOf(marker);
  if (markerIndex !== -1) {
    path = path.slice(markerIndex + marker.length);
  }
  path = path.replace(/^\/+/, "").replace(/^\.\//, "");
  return path;
}

function getPathFromGeneratedUrl(rawUrl) {
  return normalizeGeneratedPath(rawUrl || "");
}

function isServerLinkParam(paramName) {
  return SERVER_LINK_PARAM_NAMES.indexOf(paramName) !== -1;
}

function getFeaturedServerParamSupport() {
  return FULL_SERVER_LINK_SUPPORT;
}

function getGameServerParamSupport(contextPath) {
  const selector = document.getElementById("games-preset-select");
  let gamePath = contextPath || (selector && selector.value) || getPathFromGeneratedUrl(document.getElementById("games")?.raw) || "games.html";
  gamePath = normalizeGeneratedPath(gamePath);
  if (FULL_SERVER_GAME_PATHS.has(gamePath)) {
    return FULL_SERVER_LINK_SUPPORT;
  }
  if (gamePath.indexOf("games/") === 0) {
    return { server: true, server2: true, server3: false };
  }
  return SERVER_PARAM_SUPPORT_BY_TARGET.games || FULL_SERVER_LINK_SUPPORT;
}

function getServerParamSupportForTarget(targetId, contextPath) {
  if (targetId === "chatoverlaytemplate") {
    if (normalizeGeneratedPath(contextPath || getSelectedChatOverlayTemplatePath()) === 'themes/LuckyLootTube/luckyloottube.html') {
      return { server: true, server2: true, server3: false };
    }
    return CHAT_OVERLAY_SERVER_PARAM_SUPPORT[normalizeGeneratedPath(contextPath || getSelectedChatOverlayTemplatePath())] || NO_SERVER_LINK_SUPPORT;
  }
  if (targetId === "overlay") {
    return getFeaturedServerParamSupport(contextPath);
  }
  if (targetId === "games") {
    return getGameServerParamSupport(contextPath);
  }
  return SERVER_PARAM_SUPPORT_BY_TARGET[targetId] || NO_SERVER_LINK_SUPPORT;
}

function targetSupportsServerParam(targetId, paramName, contextPath) {
  const support = getServerParamSupportForTarget(targetId, contextPath);
  return !!(support && support[paramName]);
}

function isBothParamChecked(paramName) {
  const checkbox = document.querySelector(`input[data-both='${paramName}']`);
  return !!(checkbox && checkbox.checked);
}

function getQueryParamTokenFromUrl(url, paramName) {
  if (!url || typeof url !== "string" || url.indexOf("?") === -1) return "";
  const query = url.split("?")[1].split("#")[0];
  const parts = query.split("&");
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (!part) continue;
    const key = part.split("=")[0];
    if (key === paramName || decodeURIComponent(key) === paramName) {
      return part;
    }
  }
  return "";
}

function collectServerParamTokens(sourceElement) {
  const tokens = {};
  SERVER_LINK_PARAM_NAMES.forEach(function(paramName) {
    tokens[paramName] = getQueryParamTokenFromUrl(sourceElement && sourceElement.raw, paramName) ||
      getQueryParamTokenFromUrl(document.getElementById("dock")?.raw, paramName) ||
      paramName;
  });
  return tokens;
}

function getServerParamToken(paramName, sourceElement, sourceTokens) {
  return (sourceTokens && sourceTokens[paramName]) ||
    getQueryParamTokenFromUrl(sourceElement && sourceElement.raw, paramName) ||
    getQueryParamTokenFromUrl(document.getElementById("dock")?.raw, paramName) ||
    paramName;
}

function mergeSupportedServerParamsIntoQuery(params, targetId, sourceElement, contextPath) {
  const sourceTokens = collectServerParamTokens(sourceElement);
  let workingUrl = "https://socialstream.invalid/" + (params ? "?" + params : "");
  SERVER_LINK_PARAM_NAMES.forEach(function(paramName) {
    workingUrl = removeQueryParamWithValue(workingUrl, paramName);
    if (isBothParamChecked(paramName) && targetSupportsServerParam(targetId, paramName, contextPath)) {
      workingUrl = updateURL(getServerParamToken(paramName, sourceElement, sourceTokens), workingUrl);
    }
  });
  return workingUrl.indexOf("?") === -1 ? "" : workingUrl.split("?")[1];
}

function syncSupportedServerParamsForTarget(targetId, targetElement, sourceElement, contextPath, sourceTokens) {
  if (!targetElement || typeof targetElement.raw !== "string") return;
  SERVER_LINK_PARAM_NAMES.forEach(function(paramName) {
    targetElement.raw = removeQueryParamWithValue(targetElement.raw, paramName);
    if (isBothParamChecked(paramName) && targetSupportsServerParam(targetId, paramName, contextPath)) {
      targetElement.raw = updateURL(getServerParamToken(paramName, sourceElement, sourceTokens), targetElement.raw);
    }
  });
  // Explicit auto-show keeps consuming captured chat, even if server is checked.
  // Manual selections are carried by Dock/Featured without adding an API opt-in.
  if (targetId === "overlay" && isBothParamChecked("server2") && new URL(targetElement.raw, baseURL).searchParams.has("autoshow")) {
    targetElement.raw = removeQueryParamWithValue(targetElement.raw, "server");
  }
	// Flow Actions has an independent command channel. An explicitly enabled
	// API receiver can carry actions even when chat forwarding is disabled.
	if (targetId === "flowactions" && !isBothParamChecked("server") && !isBothParamChecked("server2") && !isBothParamChecked("server3")
		&& document.querySelector('input[data-setting="socketserver"]')?.checked) {
		targetElement.raw = updateURL(getServerParamToken("server", sourceElement, sourceTokens), targetElement.raw);
	}
	// The captions page sends commands to SSN like the Dock does: peer-to-peer normally, or through
	// the relay when the Dock's commands go that way (server3). server2 only picks which relay
	// endpoint that uses, so on its own it means nothing to this page.
	if (targetId === "captions" && !isBothParamChecked("server3")) {
		targetElement.raw = removeQueryParamWithValue(targetElement.raw, "server2");
	}
  targetElement.raw = cleanURL(targetElement.raw);
}

// Caption.Ninja's capture page links itself to this session with &ssn=, so the captions it sends
// count as the host's. Only the session and its password go in; the page keeps them out of the
// overlay links it generates.
function buildCaptionNinjaLinkedUrl(streamId, passwordParams) {
  let url = "https://caption.ninja/?ssn=" + encodeURIComponent(streamId || "");
  const sessionPassword = new URLSearchParams(String(passwordParams || "").replace(/^&/, "")).get("password");
  if (sessionPassword) {
    url += "&ssnpassword=" + encodeURIComponent(sessionPassword);
  }
  return url;
}

function getSelectedChatOverlayTemplatePath() {
  const selector = document.getElementById("overlay-preset-select");
  if (selector && selector.value) {
    return selector.value;
  }
  return DEFAULT_CHAT_OVERLAY_TEMPLATE;
}

function getKnownSessionParamValue() {
  const sessionInput = document.getElementById("sessionid");
  if (sessionInput && sessionInput.value) {
    return encodeURIComponent(sessionInput.value);
  }
  if (lastResponse && lastResponse.streamID) {
    return encodeURIComponent(lastResponse.streamID);
  }
  return "";
}

function buildGeneratedUrl(path, params, rootUrl) {
  const targetUrl = new URL(path || "", rootUrl || baseURL);
  const incomingParams = params instanceof URLSearchParams ? params : new URLSearchParams(params || "");
  const valuesByKey = {};

  incomingParams.forEach(function(value, key) {
    if (!Object.prototype.hasOwnProperty.call(valuesByKey, key)) {
      valuesByKey[key] = [];
    }
    valuesByKey[key].push(value);
  });

  Object.keys(valuesByKey).forEach(function(key) {
    targetUrl.searchParams.delete(key);
    valuesByKey[key].forEach(function(value) {
      targetUrl.searchParams.append(key, value);
    });
  });

  return targetUrl.href;
}

function getGeneratedLinkParams(primaryElement, fallbackElement) {
  let raw = "";
  if (primaryElement && primaryElement.raw && primaryElement.raw.indexOf("?") !== -1) {
    raw = primaryElement.raw;
  } else if (fallbackElement && fallbackElement.raw && fallbackElement.raw.indexOf("?") !== -1) {
    raw = fallbackElement.raw;
  }

  if (raw) {
    let params = raw.split("?")[1] || "";
    // Some raw URLs (e.g. theme option-only states) can carry a query string without a
    // session. Always guarantee a valid session so generated overlay links work.
    if (!/(^|&)session=[^&]+/.test(params)) {
      const knownSession = getKnownSessionParamValue();
      if (knownSession) {
        params = params
          .split("&")
          .filter(function (part) { return part && part.indexOf("session=") !== 0; })
          .join("&");
        params = "session=" + knownSession + (params ? "&" + params : "");
      }
    }
    return params;
  }

  const knownSession = getKnownSessionParamValue();
  if (knownSession) {
    return "session=" + knownSession;
  }

  return "";
}

function hiddenLinkText(id) {
  if (id === "captions") return getTranslation("captions-mic", "Microphone");
  if (id === "captionsoverlay") return getTranslation("captions-overlay", "Captions overlay for OBS");
  return "Click to open link";
}

function getGeneratedLinkDisplayUrl(element, url) {
  const value = typeof url === "string" ? url : "";
  const elementId = element && element.id ? element.id : "";
  if (elementId === "cohost" || elementId === "cohostlink") {
    return value.replace(/#cohostauth=[^&\s]*/i, "#private-cohost-access");
  }
  return value;
}

function updateLinkPrivacy(settings) {
  const hide = document.querySelector('input[data-setting="hideyourlinks"]');
  const show = document.getElementById("showsessiondetails");
  if (settings) {
    // Unchecked settings are omitted, including when switching profiles.
    hide.checked = !!(settings.hideyourlinks && settings.hideyourlinks.setting);
    if (show) show.checked = !!(settings.showsessiondetails && settings.showsessiondetails.setting === true);
  }
  const visible = !!(show && show.checked && !hide.checked);
  if (show) show.disabled = hide.checked;
  document.body.classList.toggle("hidelinks", hide.checked);
  document.getElementById("sessionid").type = visible ? "text" : "password";
  document.getElementById("sessionpassword").type = visible ? "text" : "password";
  if (window.SSNLinkPrivacy) SSNLinkPrivacy.configure(hide.checked, visible);
}

function displayPopupLink(link, url, displayUrl) {
  const hidden = hiddenLinkText(link.parentElement.id);
  if (window.ssappPinOverlay && getPinnableOverlayLabel(link.parentElement.id) && !link.title) {
    link.title = "Right-click to pin this overlay over a game or app";
  }
  if (window.SSNLinkPrivacy) {
    SSNLinkPrivacy.set(link, url, displayUrl, hidden);
  } else {
    // A missing asset must never turn a private URL into visible text.
    link.href = url;
    link.textContent = hidden;
  }
}

function setPopupLaunchLink(link, url) {
  if (window.SSNLinkPrivacy) SSNLinkPrivacy.launch(link, url);
  else link.href = url;
}

function popupLaunchUrl(link) {
  return window.SSNLinkPrivacy && SSNLinkPrivacy.url(link) || link.href;
}

function generatedAnchor(element) {
  let link = element.querySelector("a");
  if (!link) {
    link = document.createElement("a");
    link.id = element.id + "link";
    element.textContent = "";
    element.appendChild(link);
  }
  link.target = "_blank";
  return link;
}

function setGeneratedLink(element, url) {
  if (!element) return;
  element.raw = cleanURL(url);
  displayPopupLink(generatedAnchor(element), element.raw, getGeneratedLinkDisplayUrl(element, element.raw));
}

function moveChatOverlayThemeOptions() {
  const templateElement = document.getElementById("chatoverlaytemplate");
  const templateSection = templateElement ? templateElement.closest(".link") : null;
  const optionsWrapper = document.getElementById("chatOverlayThemeOptionsWrapper");
  if (templateSection && optionsWrapper && optionsWrapper.previousElementSibling !== templateSection) {
    templateSection.insertAdjacentElement("afterend", optionsWrapper);
  }
  const designNote = document.querySelector(".chat-overlay-design-note");
  if (designNote && optionsWrapper && designNote.previousElementSibling !== optionsWrapper) {
    optionsWrapper.insertAdjacentElement("afterend", designNote);
  }
}

function moveHypetrainOptionsIntoMetaSection() {
  const hypetrainWrapper = document.getElementById("wrapper-hypetrain-options")?.closest(".wrapper");
  const metaWrapper = document.getElementById("wrapper-meta-options")?.closest(".wrapper");
  if (!hypetrainWrapper || !metaWrapper) return;

  let anchor = document.getElementById("hype-train-bar");
  if (!anchor) {
    anchor = document.createElement("a");
    anchor.href = "";
    anchor.id = "hype-train-bar";
  }

  if (hypetrainWrapper.previousElementSibling !== anchor) {
    metaWrapper.insertAdjacentElement("afterend", hypetrainWrapper);
    metaWrapper.insertAdjacentElement("afterend", anchor);
  }
}

function getChatOverlayFontPicks(path, look) {
  const theme = look || path.split("/").pop().replace(".html", "");
  switch (theme) {
    case "overlay-typewriter": case "studio-thermal": case "studio-blueprint":
    case "studio-switchboard": case "scene-platform": case "kinetic-phase":
      return ["JetBrains Mono", "Roboto Mono", "Source Code Pro"];
    case "arcade": case "pixel-impact": case "mecha-relay": case "overlay-neon-cyberpunk":
    case "studio-ferro": case "kinetic-alloy": case "music": case "scene-solar":
      return ["Space Grotesk", "Roboto Mono", "Rubik"];
    case "overlay-ticker-news": case "horizontal": case "broadcast-strip": case "micro":
    case "overlay-danmaku": case "studio-route":
      return ["Roboto Condensed", "Oswald", "Lato"];
    case "paper": case "overlay-credits": case "overlay-cards": case "moon-dial":
    case "studio-theatre": case "studio-darkroom": case "studio-wayfarer":
    case "studio-griffin": case "studio-moonvault": case "lunar":
      return ["Lora", "Source Serif 4", "Merienda"];
    case "cute": case "cats": case "cozy": case "spring": case "hearts":
    case "scene-bakery": case "scene-canal": case "kinetic-timber": case "studio-jacquard":
      return ["Merienda", "Nunito", "Quicksand"];
    case "overlay-comic-pop": case "overlay-comic-classic": case "overlay-bubbles":
    case "soda-pop": case "kinetic-paste": case "summer": case "scene-reef":
      return ["Fredoka", "Comic Neue", "Merienda"];
    case "compact-classic": case "vertical-chat": case "compact-clean": case "slate":
      return ["Atkinson Hyperlegible", "Open Sans", "Roboto"];
  }
  if (theme.startsWith("art-")) return ["Merienda", "Fredoka", "Nunito"];
  if (theme.startsWith("scene-") || path.includes("/Neutron/")) return ["Space Grotesk", "Montserrat", "Rubik"];
  return ["Nunito", "Poppins", "Merienda"];
}

function syncChatOverlayFonts(path, look) {
  const select = document.getElementById("chat-font-family");
  const input = document.getElementById("chat-font-name");
  const manual = document.getElementById("chat-font-custom");
  const picks = getChatOverlayFontPicks(path, look);
  if (window.populateOverlayFonts) populateOverlayFonts(select, picks);
  if (!select.value && input.value) manual.selected = true;
  input.parentElement.classList.toggle("hidden", !manual.selected);
}

function chatPageBackgrounds() {
  var stored = document.getElementById("chat-page-backgrounds");
  return ChatOverlayEditor.pageBackgrounds(stored.value);
}

function setChatPageBackground(path, value, save) {
  var stored = document.getElementById("chat-page-backgrounds");
  if (!stored || !ChatOverlayEditor.supported(path)) return;
  var next = ChatOverlayEditor.updatePageBackground(stored.value, path, value);
  var changed = stored.value !== next;
  stored.value = next;
  if (save) {
    chrome.runtime.sendMessage({
      cmd: "saveSetting", setting: stored.dataset.textsetting, type: "textsetting", value: next, chatPreset: path
    }, function () {});
  }
  if (changed && path === getSelectedChatOverlayTemplatePath()) syncChatOverlayTemplateLinkFromDock();
}

function syncChatPresetTools(path, configId) {
  var supported = ChatOverlayEditor.supported(path);
  var limits = {
    "popup-30-limit-compact": "compact-overlay-config",
    "popup-30-limit-vertical": "vertical-chat-overlay-config",
    "popup-30-limit-sample": "sampleoverlay-overlay-config",
    "spotlight-limit": "spotlight-chat-config"
  };
  Object.keys(limits).forEach(function (id) {
    document.getElementById(id).parentNode.hidden = limits[id] !== configId;
  });
  var rows = document.getElementById("popup-30-ultra");
  if (path === "themes/compact-classic.html?ultra") {
    if (!rows.checked) rows.dataset.presetUltra = "1";
    rows.checked = true;
  } else if (rows.dataset.presetUltra) {
    rows.checked = false;
    delete rows.dataset.presetUltra;
  }
  var edit = document.getElementById("chat-customize");
  edit.hidden = !supported;
  document.getElementById("chat-browse").hidden = supported;
  var preview = document.getElementById("chat-preview-button");
  preview.title = supported ? edit.textContent : getTranslation("money-preview", "Preview");
  var preset = document.getElementById("overlay-preset-select").selectedOptions[0];
  preview.setAttribute("aria-label", preset ? preview.title + " " + preset.textContent : preview.title);
  var gameplay = supported && ssapp && urlParams.has("gamechat");
  document.getElementById("chat-gameplay").hidden = !gameplay;
  if (ChatOverlayEditor.syncClickThrough) ChatOverlayEditor.syncClickThrough(document.getElementById("chat-click-through"), gameplay ? path : "");

  var group = document.getElementById("chat-background-settings");
  group.hidden = !supported;
  if (!supported) return;
  ChatOverlayEditor.controls(document.getElementById("chat-page-mode"), document.getElementById("chat-page-color"),
    document.getElementById("chat-page-opacity"), chatPageBackgrounds()[path], function (value, save) {
      setChatPageBackground(path, value, save);
    });
}

function showAppliedChatPreset(changes) {
  beginPopupLinkRefreshBatch();
  try {
    changes.forEach(function (change) {
      var fields = document.querySelectorAll('#chatOverlayThemeOptionsWrapper [data-' + change.type + '], #overlay-preset-select');
      var field = Array.prototype.find.call(fields, function (el) { return el.dataset[change.type] === change.key; });
      if (!field) return;
      if (field.id === "spotlight-currency") ensureSelectValueOption(field, change.value);
      if (field.type === "checkbox") field.checked = change.value;
      else field.value = change.value;
      if (change.key === "namecolors") field.dispatchEvent(new Event("namecolors-loaded"));
      if (change.key === "overlayPreset") syncChatOverlayTemplateConfig(change.value);
      else if (change.key !== "chatPageBackgrounds") updateSettings(field, false);
    });
    var size = document.getElementById("chat-font-size");
    size.value = "";
    syncOverlaySizeMenu(size, document.getElementById("chat-font-px"));
    syncChatOverlayTemplateLinkFromDock();
  } finally {
    endPopupLinkRefreshBatch();
  }
}

function openChatPresetEditor() {
  var path = getSelectedChatOverlayTemplatePath();
  var link = new URL(document.getElementById("overlay-gallery-link").href);
  if (link.origin !== "https://socialstream.ninja" && link.origin !== "https://beta.socialstream.ninja") return;
  var params = new URL(document.getElementById("chatoverlaytemplate").raw).searchParams;
  var fragment = new URLSearchParams();
  fragment.set("overlay", path);
  fragment.set("edit", "1");
  if (ssapp && urlParams.has("gamechat")) fragment.set("gamechat", "1");
  if (ChatOverlayEditor.supported(path)) fragment.set("settings", ChatOverlayEditor.settings(params, true).toString());
  if (params.get("session")) fragment.set("session", params.get("session"));
  if (params.get("password")) fragment.set("password", params.get("password"));
  link.hash = fragment.toString();
  window.open(link.href, "_blank", "noopener,noreferrer");
}

function openChatOverGameplay() {
  if (!ssapp || !urlParams.has("gamechat") || !ChatOverlayEditor.supported(getSelectedChatOverlayTemplatePath())) return;
  var clickThrough = document.getElementById("chat-click-through");
  ChatOverlayEditor.openGameplay(document.getElementById("chatoverlaytemplate").raw, clickThrough && clickThrough.checked);
}

function classicGeneratesNames(mode) {
  return ChatOverlayEditor.generatesNames(mode, document.getElementById("classic-platform-colors").value);
}

function syncChatOverlayTemplateConfig(templatePath) {
  moveChatOverlayThemeOptions();
  const preview = document.getElementById("chat-template-preview");
  if (preview) {
    const image = "themes/previews/chat/" + (templatePath || DEFAULT_CHAT_OVERLAY_TEMPLATE).toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".webp";
    if (preview.getAttribute("src") !== image) preview.src = image;
  }
  const optionsWrapper = document.getElementById("chatOverlayThemeOptionsWrapper");
  let activeSection = null;
  const normalizedPath = (templatePath || DEFAULT_CHAT_OVERLAY_TEMPLATE).split("?")[0];
  const configId = CHAT_OVERLAY_TEMPLATE_CONFIGS[normalizedPath] || "";
  syncChatPresetTools(templatePath, configId);

  const spotlightLook = document.getElementById("spotlight-look");
  if (spotlightLook) {
    const presetLook = normalizedPath === "stream-chat.html" && new URL(templatePath, baseURL).searchParams.has("style");
    spotlightLook.closest(".textInputContainer").style.display = presetLook ? "none" : "";
  }
  const compactLight = document.getElementById("compact-light-option");
  const compactAvatar = document.getElementById("compact-avatar-option");
  const compactNoAvatar = document.getElementById("compact-noavatar-option");
  const compactLimit = document.getElementById("popup-30-limit-compact");
  const selectedLook = new URL(templatePath || DEFAULT_CHAT_OVERLAY_TEMPLATE, baseURL).searchParams.get("style") || "";
  syncChatOverlayFonts(normalizedPath, selectedLook || (spotlightLook && normalizedPath === "stream-chat.html" ? spotlightLook.value : ""));
  const homepage = normalizedPath === "themes/compact-glass.html" && selectedLook === "homepage";
  const homeOptions = document.getElementById("homepage-chat-options");
  if (homeOptions) homeOptions.style.display = homepage ? "" : "none";
  const classic = document.getElementById("classic-chat-options");
  const isClassic = normalizedPath === "themes/compact-classic.html";
  if (classic) classic.style.display = isClassic ? "" : "none";
  if (classic && isClassic) {
    const mode = document.getElementById("classic-name-colors").value;
    document.getElementById("classic-badge-limit").parentNode.hidden = document.getElementById("popup-30-nobadges").checked;
    document.getElementById("classic-name-color").hidden = mode !== "fixed";
    document.getElementById("classic-avoid-colors").parentNode.hidden = !classicGeneratesNames(mode);
  }
  const hasArtwork = (normalizedPath === "themes/compact-glass.html" && selectedLook.startsWith("studio-")) ||
    (normalizedPath === "themes/compact-clean.html" && selectedLook.startsWith("scene-"));
  const artworkOption = document.getElementById("chat-artwork-option");
  if (artworkOption) artworkOption.style.display = hasArtwork ? "" : "none";
  if (compactLimit) {
    const glassStyle = normalizedPath === "themes/compact-glass.html" ? selectedLook : "";
    compactLimit.placeholder = homepage ? "6" : hasArtwork ? "3" : glassStyle === "kinetic-timber" ? "24" : glassStyle.startsWith("kinetic-") ? "4" : glassStyle.startsWith("liquid-") ? "2" : "";
  }
  if (compactLight) compactLight.style.display = normalizedPath === "themes/compact-classic.html" ? "none" : "";
  if (compactAvatar) compactAvatar.style.display = homepage || normalizedPath === "themes/compact-clean.html" ? "none" : "";
  if (compactNoAvatar) compactNoAvatar.style.display = normalizedPath === "themes/compact-clean.html" ? "" : "none";

  document.querySelectorAll(".overlay-config-section").forEach(function(section) {
    section.style.display = "none";
  });

  const speech = document.getElementById("chat-speech-config");
  if (speech && ChatOverlayEditor.supported(templatePath)) {
    speech.style.display = "block";
    const spotlight = normalizedPath === "stream-chat.html";
    document.getElementById("spotlight-spotlightspeech").parentNode.hidden = !spotlight;
    document.getElementById("chat-read-aloud").parentNode.hidden = spotlight;
  }

  // Show common controls only for themes that support them.
  const commonSection = document.getElementById("common-overlay-config");
  if (commonSection && CHAT_OVERLAY_COMMON_SUPPORT.has(normalizedPath)) {
    commonSection.style.display = "block";
  }

  if (configId) {
    activeSection = document.getElementById(configId);
    if (activeSection) {
      activeSection.style.display = "block";
    }
  }

  if (optionsWrapper) {
    // Auto-hide timing is available for every pre-styled chat overlay.
    optionsWrapper.style.display = "";
  }
}

function applyChatOverlayTemplatePreset(presetValue, options) {
  options = options || {};
  const templateElement = document.getElementById("chatoverlaytemplate");
  if (!templateElement) return;

  const selector = document.getElementById("overlay-preset-select");
  let templatePath = presetValue || DEFAULT_CHAT_OVERLAY_TEMPLATE;
  if (selector) {
    const hasMatchingOption = Array.prototype.some.call(selector.options, function(option) {
      return option.value === templatePath;
    });
    if (!hasMatchingOption) {
      templatePath = DEFAULT_CHAT_OVERLAY_TEMPLATE;
    }
    if (!options.previewOnly && selector.value !== templatePath) {
      selector.value = templatePath;
    }
  }

  const dockElement = document.getElementById("dock");
  let params = options.preferDockParams ? getGeneratedLinkParams(dockElement, templateElement) : getGeneratedLinkParams(templateElement, dockElement);
  params = mergeSupportedServerParamsIntoQuery(params, "chatoverlaytemplate", dockElement, templatePath);
  // Pre-styled overlays have their own auto-hide timing.
  const templateParams = new URLSearchParams(params);
  // Spotlight has separate saved fields. Switching templates must use the
  // value shown for that family, even when the previous link had a limit.
  const page = templatePath.split("?")[0];
  const spotlight = page === "stream-chat.html";
  // The Ultra preset adds its own flag. Only a manual switch follows a preset change.
  const rows = document.getElementById("popup-30-ultra");
  if (rows && (!rows.checked || rows.dataset.presetUltra)) templateParams.delete("ultra");
  // Clean and Vertical share Hide avatars. Spotlight has its own Show avatars switch.
  if (spotlight) {
    templateParams.delete("noavatar");
  } else if (page === "themes/compact-clean.html" || page === "themes/vertical-chat.html") {
    const hideAvatars = document.getElementById("popup-30-noavatar");
    if (hideAvatars && hideAvatars.checked) templateParams.set("noavatar", "");
  }
  const nameColor = document.getElementById("spotlight-name-color");
  if (nameColor && nameColor.value && !spotlight && templateParams.get("namecolor") === nameColor.value) {
    templateParams.delete("namecolor");
  }
  function useField(key, id) {
    const input = document.getElementById(id);
    if (!input) return;
    if (!options.previewOnly) ChatOverlayEditor.allowFraction(input, key);
    if (input.value) templateParams.set(key, input.value);
    else templateParams.delete(key);
  }
  if (spotlight) {
    useField("limit", "spotlight-limit");
    useField("scale", "spotlight-scale");
    useField("namecolor", "spotlight-name-color");
    useField("cardseconds", "spotlight-cardseconds");
    useField("bigtip", "spotlight-bigtip");
  } else {
    if (page === "themes/vertical-chat.html") {
      useField("limit", "popup-30-limit-vertical");
      useField("scale", "popup-30-scale-vertical");
    } else if (page === "sampleoverlay.html") {
      useField("limit", "popup-30-limit-sample");
    } else if (page.startsWith("themes/compact-")) {
      useField("limit", "popup-30-limit-compact");
    }
  }
  const motion = document.getElementById("spotlight-motion");
  if (spotlight && motion && motion.value) {
    templateParams.set("spotlightmotion", motion.value);
  } else {
    templateParams.delete("spotlightmotion");
  }
  // Old Compact and Vertical links can contain Spotlight options. Keep the
  // two Read aloud switches independent, even when switching presets.
  const readAloud = document.getElementById("chat-read-aloud");
  const chatSpeech = readAloud && !spotlight && ChatOverlayEditor.supported(templatePath);
  if (spotlight) useField("spotlightspeech", "spotlight-spotlightspeech");
  else templateParams.delete("spotlightspeech");
  if (chatSpeech && readAloud.value !== "off") templateParams.set("chatspeech", readAloud.value);
  else templateParams.delete("chatspeech");
  const allowVoiceCommands = document.getElementById("allowVoiceCommands30");
  if ((spotlight || chatSpeech) && allowVoiceCommands && allowVoiceCommands.checked) templateParams.set("allowvoicecommands", "");
  else templateParams.delete("allowvoicecommands");
  // Classic and Ultra share a renderer. Only include active controls on those two links.
  const classic = document.getElementById("classic-chat-options");
  if (classic && (page === "themes/compact-classic.html" || /\/themes\/compact-classic\.html\?/.test(templateElement.raw))) {
    ["limitbadges", "monoicons", "chatcolors", "chatname", "avoidcolors", "namecolors"].forEach(function (key) {
      templateParams.delete(key);
    });
    if (page === "themes/compact-classic.html") {
      const limit = document.getElementById("classic-badge-limit");
      if (!templateParams.has("nobadges") && limit.value && limit.validity.valid) {
        templateParams.set("limitbadges", String(limit.valueAsNumber));
      }
      if (document.getElementById("classic-mono-icons").checked) templateParams.set("monoicons", "");
      const mode = document.getElementById("classic-name-colors").value;
      if (mode === "fixed") {
        useField("chatname", "classic-name-color");
      } else if (mode === "all" || mode === "missing") {
        templateParams.set("chatcolors", mode);
      }
      useField("namecolors", "classic-platform-colors");
      if (classicGeneratesNames(mode)) useField("avoidcolors", "classic-avoid-colors");
    }
  }
  // Keep Homepage Chat's saved layout out of the other compact styles.
  const homeOptions = document.getElementById("homepage-chat-options");
  if (homeOptions) {
    const homepage = templatePath === "themes/compact-glass.html?style=homepage";
    homeOptions.querySelectorAll("[data-optionparam30], [data-param30]").forEach(function (field) {
      const pair = (field.dataset.optionparam30 || field.dataset.param30).split("=");
      const value = field.type === "checkbox" ? (field.checked ? pair[1] : "") : field.value;
      if (homepage && value) templateParams.set(pair[0], value);
      else if (homepage || templateParams.get("style") === "homepage") templateParams.delete(pair[0]);
    });
  }
  // The selected collection owns its style; do not carry the previous preset forward.
  const previousArtwork = /^(studio|scene)-/.test(templateParams.get("style"));
  if (["themes/compact-clean.html", "themes/compact-glass.html", "themes/vertical-chat.html", "stream-chat.html"].indexOf(templatePath.split("?")[0]) !== -1) {
    templateParams.delete("style");
    const selectedStyle = new URL(templatePath, baseURL).searchParams.get("style");
    if (selectedStyle) templateParams.set("style", selectedStyle);
  } else if (["outline-chat", "broadcast-strip", "pixel-impact", "moon-dial", "soda-pop", "mecha-relay", "homepage", "liquid-smoke", "liquid-sea", "liquid-opal",
    "kinetic-timber", "kinetic-phase", "kinetic-alloy", "kinetic-paste"].includes(templateParams.get("style")) ||
    /^(studio|scene)-/.test(templateParams.get("style") || "") && selector &&
    Array.from(selector.options).some(option => option.value.endsWith("?style=" + templateParams.get("style")))) {
    templateParams.delete("style");
  }
  const artPicker = document.getElementById("chat-artwork");
  let artwork = artPicker && artPicker.value;
  const scene = templatePath.startsWith("themes/compact-clean.html?style=scene-");
  if (artPicker) {
    // Old scene links used the mascot switch. Inherit it until Artwork is chosen.
    const mascot = document.querySelector('[data-param30="staticart"]');
    if (!artPicker.dataset.picked) {
      artwork = scene && mascot && mascot.checked ? "still" : "full";
      if (!options.previewOnly) artPicker.value = artwork;
    }
    if (scene) templateParams.delete("staticart");
    else if (mascot && mascot.checked) templateParams.set("staticart", "");
  }
  const hasArtwork = scene || templatePath.startsWith("themes/compact-glass.html?style=studio-");
  if (hasArtwork || previousArtwork) {
    ChatOverlayEditor.setArtwork(templateParams, hasArtwork && artPicker ? artwork : "");
  } else {
    templateParams.delete("chatart");
  }
  const autoHide = document.getElementById("theme-auto-hide");
  const showtimeInput = document.getElementById("theme-showtime");
  const showtime = parseInt(showtimeInput ? showtimeInput.value : "", 10);
  const duration = Number.isFinite(showtime) ? Math.max(1, Math.min(999999, showtime)) : 30000;
  templateParams.set("showtime", autoHide && autoHide.checked ? String(duration) : "0");
  if (document.getElementById("chat-page-backgrounds")) {
    ChatOverlayEditor.background(templateParams, ChatOverlayEditor.supported(templatePath) ? chatPageBackgrounds()[templatePath] : "");
  }
  params = templateParams.toString();
  const templateUrl = buildGeneratedUrl(templatePath || DEFAULT_CHAT_OVERLAY_TEMPLATE, params);
  // SSApp can preview another style without changing the selected OBS link.
  if (options.previewOnly) return templateUrl;

  setGeneratedLink(templateElement, templateUrl);
  syncChatOverlayTemplateConfig(templatePath);
  if (!options.skipRefresh) {
    refreshLinks();
  }
}

function syncChatOverlayTemplateLinkFromDock() {
  const templateElement = document.getElementById("chatoverlaytemplate");
  if (!templateElement) return;
  applyChatOverlayTemplatePreset(getSelectedChatOverlayTemplatePath(), {
    skipRefresh: true
  });
}

function updateViewerTriggerLinks() {
	const params = getFeaturedConnectionParams();
	if (!params.get('session')) return;
	params.delete('server');
	if (!params.has('server3')) params.delete('server2');
	const url = buildGeneratedUrl('commands.html', params);
	const manager = document.getElementById('manageViewerTriggers');
	const firstLink = !manager.hasAttribute('href');
	setPopupLaunchLink(manager, url);
	const globalShortcut = document.getElementById('globalViewerTriggers');
	if (globalShortcut) setPopupLaunchLink(globalShortcut, url);
	const soundboard = document.getElementById('openSoundboard');
	if (soundboard) setPopupLaunchLink(soundboard, buildGeneratedUrl('soundboard.html', params));
	setPopupLaunchLink(document.getElementById('forwardViewerTriggers'), url);
	if (firstLink) document.dispatchEvent(new Event('popup-viewer-triggers-ready'));
}

function rememberViewerTriggerObsSource() {
	if (!lastResponse || !lastResponse.settings || !window.SSNCommandCore || !window.SSNCommandCore.defaultObsSource) return;
	const flow = document.getElementById('flowactions');
	const source = window.SSNCommandCore.defaultObsSource(flow && flow.raw, lastResponse.streamID);
	try {
		const key = 'ssnViewerTriggerDefaultObs';
		if (source) localStorage.setItem(key, source);
		else localStorage.removeItem(key);
	} catch (_) {}
}

function updatePhraseGuessLink() {
  const link = document.getElementById('phraseguess-control-link');
  if (!link) return;
  const params = getFeaturedConnectionParams();
  const dock = document.getElementById('dock');
  appendMissingGeneratedParams(params, dock && dock.raw, ['lanonly']);
  setPopupLaunchLink(link, buildGeneratedUrl('games/phraseguess.html', params));
}

function updateStreamElementsImporterLink() {
  const link = document.getElementById("streamelements_importer_link");
  if (!link) return;
  const session = document.getElementById("sessionid").value;
  if (!session) return;
  const password = document.getElementById("sessionpassword").value;
  const params = new URLSearchParams("session=" + encodeURIComponent(session) + getPopupVersionParam());
  if (password) params.set("password", password);
  if (isBothParamChecked("server2")) {
    const dock = document.getElementById("dock");
    // A pasted Dock link can belong to a different session. Only inherit this session's relay address.
    if (dock && dock.raw) {
      const dockParams = new URL(dock.raw, baseURL).searchParams;
      if ((dockParams.get("session") || dockParams.get("room")) === session) {
        appendMissingGeneratedParams(params, dock.raw, ["server2", "localserver", "localserverport"]);
      }
    }
    if (!params.has("server2")) params.set("server2", "");
  }
  const localDefaults = params.has("localserver") ? "" : getLocalServerConnectionParams();
  setPopupLaunchLink(link, buildGeneratedUrl("streamelements-importer.html", params.toString() + localDefaults));
}

function setupPageLinks(baseURL, streamID, password) {
  const tipjarPreview = document.getElementById('tipjar-style-preview');
  if (tipjarPreview) tipjarPreview.href = new URL('tipjar-preview.html', baseURL).href;
  // Get any custom parameters from the current URL
  let customParams = getSelectedTranslationLinkParam();
  try {
    const currentUrl = new URL(window.location.href);
    
    // List of parameters to ignore (TTS-related and standard ones)
    const ignoreParams = ['session', 'password', 'cohostauth', 'localserver', 'localserverport'];
  const ttsRelatedParams = [
    'ttsprovider', 'ttslowlatency', 'ttschatlimit', 'ttspitch', 'ttscatchup', 'ttssavephrases', 'ttslearnphrases', 'ttsdiagnostics', 'ttsadaptive', 'ttsexpressive', 'ttshost', 'ttspronounce', 'melovoice', 'supertonicvoice', 'supertoniclang', 'supertonicdevice', 'lang', 'voice', 'rate', 'pitch',
    'elevenlabskey', 'elevenlabsmodel', 'elevenlabsvoice', 'elevenlatency', 'elevenstability', 
    'elevensimilarity', 'elevenstyle', 'elevenspeakerboost', 'elevenrate',
    'googleapikey', 'googlevoice', 'googleaudioprofile', 'googlerate', 'googlepitch', 'googlelang',
    'geminikey', 'geminimodel', 'voicegemini', 'geminilang', 'geministyle', 'geminiprompt',
    'fishkey', 'voicefish', 'fishmodel', 'fishspeed', 'fishendpoint',
    'speechifykey', 'speechifyvoice', 'voicespeechify', 'speechifymodel', 'speechifylang', 'speechifyspeed',
    'kokorokey', 'voicekokoro', 'kokorospeed'
  ];
    
    // Combine all params to ignore
    const allIgnoreParams = [...ignoreParams, ...ttsRelatedParams];
    
    // Add all custom parameters that are not in the ignore list
    //currentUrl.searchParams.forEach((value, key) => {
    //  if (!allIgnoreParams.includes(key)) {
   //     customParams += `&${key}=${encodeURIComponent(value)}`;
   //   }
   // });
  } catch (e) {
    console.error("Error getting custom params:", e);
  }
  
  let versionParam = getPopupVersionParam();
  
  // Configuration array with all page details
  const pages = [
    { id: "dock", path: "dock.html" },
    { id: "chatoverlaytemplate", path: getSelectedChatOverlayTemplatePath() },
    { id: "overlay", path: "featured.html" },
    { id: "multialerts", path: "multi-alerts.html" },
    { id: "stickeroverlay", path: "stickers.html" },
    { id: "emoteswall", path: "emotes.html" },
    { id: "hypemeter", path: "hype.html" },
    { id: "hypetrain", path: "meta.html", defaultParams: "&hype" },
    { id: "meta", path: "meta.html" },
    { id: "waitlist", path: "waitlist.html" },
    { id: "tipjar", path: "tipjar.html" },
	{ id: "leaderboard", path: "leaderboard.html" },
	{ id: "games", path: "games.html" },
    { id: "ticker", path: "ticker.html" },
    { id: "wordcloud", path: "wordcloud.html" },
    { id: "poll", path: "poll.html" },
    { id: "chatbot", path: "bot.html", linkPath: "chatbot.html" },
	{ id: "cohost", path: "cohost.html", capability: true },
    { id: "giveaway", path: "giveaway.html", defaultParams: "&managed" },
    { id: "credits", path: "credits.html" },
    { id: "privatechatbot", path: "chatbot.html", style: "color:lightblue;" },
    { id: "aiprompt", path: "aiprompt.html" },
    { id: "aievent", path: "aievent.html" },
    { id: "aioverlay", path: "cohost-overlay.html" },
    { id: "eventsdashboard", path: "events.html" },
	{ id: "reactions", path: "reactions.html" },
	{ id: "flowactions", path: "actions.html" },
	{ id: "custom-gif-commands", path: "gif.html" },
	{ id: "spotify", path: "spotify-overlay.html" },
	{ id: "scoreboard", path: "scoreboard.html"},
	{ id: "map", path: "map.html" },
	{ id: "timer", path: "timer.html" },
	{ id: "captions", path: "captions.html" },
	{ id: "captionsoverlay", path: "captions-overlay.html" },
	
  ];
  
  // Process all standard pages
  const serverParamTokenSource = document.getElementById("dock");
  const serverParamTokens = collectServerParamTokens(serverParamTokenSource);
  pages.forEach(page => {
    // Skip featured overlay update if a preset is selected
    if (page.id === "overlay") {
      const featuredPresetSelector = document.getElementById('featured-preset-select');
      if (featuredPresetSelector && featuredPresetSelector.value) {
        const existingOverlay = document.getElementById(page.id);
        if (existingOverlay && existingOverlay.raw) {
          setGeneratedLink(existingOverlay, existingOverlay.raw);
          return; // Preserve the active preset, but always restore its anchor.
        }
      }
    }
    
    const linkPath = page.linkPath || page.path;
    const pageDefaultParams = page.defaultParams || "";
	const capabilityFragment = page.capability && cohostAccessCapability ? `#cohostauth=${encodeURIComponent(cohostAccessCapability)}` : "";
	const generatedParams = `session=${encodeURIComponent(streamID)}${password}${customParams}${pageDefaultParams}${versionParam}`;
	const fullURL = buildGeneratedUrl(page.path, generatedParams, baseURL) + capabilityFragment;
	const displayURL = buildGeneratedUrl(linkPath, generatedParams, baseURL);
	const visibleURL = page.capability && capabilityFragment ? displayURL + "#private-cohost-access" : displayURL;
    const element = document.getElementById(page.id);
    
    if (element) {
      const link = generatedAnchor(element);
      if (page.style) link.style.cssText = page.style;
      element.raw = fullURL;
      displayPopupLink(link, fullURL, visibleURL);
      syncSupportedServerParamsForTarget(page.id, element, serverParamTokenSource, page.path, serverParamTokens);
    }
  });

  syncChatOverlayTemplateLinkFromDock();
  updatePhraseGuessLink();
  updateViewerTriggerLinks();
  if (window.updateMonetizationLinks) window.updateMonetizationLinks();
  updateAiOverlayGeneratedLinks(baseURL, streamID, password, versionParam);
  
  // Update sample overlay and remote control URLs too
  const sampleOverlay = document.getElementById("sampleoverlay");
  if (sampleOverlay) {
    sampleOverlay.href = buildGeneratedUrl("sampleoverlay.html", `session=${encodeURIComponent(streamID)}${password}${customParams}${versionParam}`, baseURL);
  }
  
  ['games_gallery_url', 'games_gallery_menu_url'].forEach(function(id) {
    const link = document.getElementById(id);
    if (link) setPopupLaunchLink(link, buildGeneratedUrl("docs/games-gallery.html", `session=${encodeURIComponent(streamID)}${password}`, baseURL));
  });

  const palsPicker = document.getElementById("pixelpals-picker");
  if (palsPicker) palsPicker.href = buildGeneratedUrl("docs/pixel-pals.html", "", baseURL);

  const remoteControlUrl = document.getElementById("remote_control_url");
  if (remoteControlUrl) {
    remoteControlUrl.href = buildGeneratedUrl("sampleapi.html", `session=${encodeURIComponent(streamID)}${password}${customParams}${versionParam}`, baseURL);
  }

  const obsControlDockUrl = document.getElementById("obs_control_dock_url");
  if (obsControlDockUrl) {
    obsControlDockUrl.href = buildGeneratedUrl("obs-control-dock.html", `session=${encodeURIComponent(streamID)}${getLocalServerConnectionParams()}`, baseURL);
  }

  const captionsCnUrl = document.getElementById("captions_cn_url");
  if (captionsCnUrl) {
    setPopupLaunchLink(captionsCnUrl, buildCaptionNinjaLinkedUrl(streamID, password));
  }

  updateStreamElementsImporterLink();

  if (window.updateMonetizationLinks) window.updateMonetizationLinks();
  syncAllOverlayPreviews();
}

const FEATURED_CONNECTION_PARAM_NAMES = [
	'session', 'password', 'v', 'ln', 'server', 'server2', 'server3', 'localserver', 'localserverport'
];

function appendMissingGeneratedParams(targetParams, rawUrl, paramNames) {
	if (!rawUrl) return;
	let sourceUrl;
	try {
		sourceUrl = new URL(rawUrl, baseURL);
	} catch (e) {
		return;
	}

	paramNames.forEach(function(paramName) {
		if (targetParams.has(paramName)) return;
		sourceUrl.searchParams.getAll(paramName).forEach(function(value) {
			targetParams.append(paramName, value);
		});
	});
}

function getFeaturedConnectionParams(rawUrl) {
	const params = new URLSearchParams();
	const dockElement = document.getElementById('dock');
	const sources = [rawUrl, dockElement && dockElement.raw];

	sources.forEach(function(sourceUrl) {
		appendMissingGeneratedParams(params, sourceUrl, FEATURED_CONNECTION_PARAM_NAMES);
	});

	if (!params.has('session')) {
		for (let i = 0; i < sources.length; i += 1) {
			if (!sources[i]) continue;
			try {
				const room = new URL(sources[i], baseURL).searchParams.get('room');
				if (room) {
					params.set('session', room);
					break;
				}
			} catch (e) {}
		}
	}

	if (!params.has('session')) {
		const sessionInput = document.getElementById('sessionid');
		const session = (sessionInput && sessionInput.value) || (lastResponse && lastResponse.streamID) || '';
		if (session) params.set('session', session);
	}

	if (!params.has('password')) {
		const passwordInput = document.getElementById('sessionpassword');
		const password = passwordInput ? passwordInput.value : ((lastResponse && lastResponse.password) || '');
		if (password) params.set('password', password);
	}

	if (!params.has('v')) {
		appendMissingGeneratedParams(params, 'https://socialstream.invalid/?' + getPopupVersionParam().replace(/^&/, ''), ['v']);
	}
	if (!params.has('ln')) {
		appendMissingGeneratedParams(params, 'https://socialstream.invalid/?' + getSelectedTranslationLinkParam().replace(/^&/, ''), ['ln']);
	}
	if (!params.has('localserver') && urlParams.has('localserver')) {
		params.set('localserver', '');
	}
	if (params.has('localserver') && !params.has('localserverport')) {
		const explicitPort = SocialStreamLocalServer.getExplicitPort(urlParams);
		if (explicitPort !== null) params.set('localserverport', String(explicitPort));
	}

	return params;
}

function getFeaturedClassicParams(rawUrl) {
	if (!rawUrl) return '';
	try {
		const params = new URL(rawUrl, baseURL).searchParams;
		FEATURED_CONNECTION_PARAM_NAMES.concat(['room']).forEach(function(paramName) {
			params.delete(paramName);
		});
		return params.toString();
	} catch (e) {
		return '';
	}
}

function syncStylePreview(select) {
	const featured = select.id === 'featured-preset-select';
	const preview = document.getElementById(featured ? 'featured-preset-preview' : 'hype-style-preview');
	if (!preview) return;
	const option = select.options[select.selectedIndex];
	// Classic and custom values from imported links have no preset image.
	preview.hidden = !option || !option.value || !!option.dataset.lazyStoredValue;
	if (preview.hidden) return;
	if (!featured) return renderHypePreview(preview, select);

	const name = option.value.replace('themes/featured-styles/featured-', '').replace('.html?style=', '-').replace('.html', '');
	const src = 'themes/previews/featured/' + name + '.webp';
	if (preview.getAttribute('src') !== src) preview.src = src;
}

function setupHypePreview() {
	const frame = document.getElementById('hype-style-preview');
	const section = frame.closest('.hyper_meter');
	const select = document.getElementById('hype-display-style');
	const sync = () => syncStylePreview(select);
	section.querySelectorAll('input[type="number"][data-textparam4]').forEach(field => {
		field.addEventListener('change', () => {
			if (field.value) field.value = Math.max(Number(field.min), Math.min(Number(field.max), Number(field.value)));
		}, true);
	});
	// Load only the packaged styles and layout helper. No session or live overlay connection.
	const observer = new IntersectionObserver(entries => {
		if (!entries[0].isIntersecting) return;
		observer.disconnect();
		frame.addEventListener('load', () => {
			sync();
			frame.contentDocument.fonts.ready.then(sync);
		}, { once: true });
		frame.srcdoc = '<html class="viewer-sample"><link rel="stylesheet" href="hype-layout.css?v=2"><script src="js/hype-layout.js?v=2"></script>' +
			'<body><div id="sample"><div id="hype"></div></div></body></html>';
		new ResizeObserver(sync).observe(frame);
	});
	observer.observe(frame);
	section.addEventListener('input', event => {
		if (event.target.matches('[data-textparam4], #hype-scale-range, #hype-opacity-range')) sync();
	});
	section.addEventListener('change', sync);
}

function renderHypePreview(frame, select) {
	const layout = frame.contentWindow && frame.contentWindow.SSNHypeLayout;
	if (!layout || !frame.clientWidth || !frame.clientHeight) return;
	const doc = frame.contentDocument;
	const parent = doc.getElementById('sample');
	const track = doc.getElementById('hype');
	const params = new URLSearchParams();
	const section = select.closest('.hyper_meter');
	section.querySelectorAll('[data-optionparam4], [data-textparam4], [data-param4]:checked').forEach(field => {
		params.set(field.dataset.optionparam4 || field.dataset.textparam4 || field.dataset.param4, field.value);
	});
	function color(key) {
		if (!section.querySelector('[data-param4="' + key + '"]').checked) return '';
		let value = (params.get(key) || '').trim();
		if (/^[0-9a-f]{3,8}$/i.test(value)) value = '#' + value;
		return CSS.supports('color', value) ? value : '';
	}

	const likes = params.get('counter') === 'likes' || params.get('counter') === 'both';
	const viewers = likes ? params.get('counter') === 'both' : !params.has('chattersonly');
	const chatters = !likes && (!params.has('viewersonly') || !viewers);
	parent.className = 'style-' + select.value;
	parent.removeAttribute('style');
	const bar = color('viewerbarbg');
	if (bar) {
		parent.classList.add('has-custom-viewerbarbg');
		parent.style.setProperty('--topbar-background', bar);
	}
	doc.body.style.backgroundColor = color('pagebg');
	doc.body.style.opacity = params.has('pageopacity') ? document.getElementById('hype-opacity-range').value : '';
	if (params.has('nooutline')) parent.style.textShadow = 'none';
	track.className = viewers && (chatters || likes) ? '' : 'short';
	track.textContent = '';
	[['kick', 94, 6, 370], ['twitch', 221, 18, 805]].forEach(([type, audience, active, hearts]) => {
		const row = doc.createElement('div');
		row.className = 'sourceStatHolder';
		const icon = doc.createElement('img');
		icon.className = 'sourceicons';
		icon.src = 'sources/images/' + type + '.png';
		icon.alt = type;
		row.appendChild(icon);
		function count(key, value) {
			const span = doc.createElement('span');
			span.dataset[key] = 'true';
			span.textContent = value;
			row.appendChild(span);
		}
		if (viewers) count('viewers', audience);
		if (chatters) count('chatters', active);
		if (likes) count('likes', hearts);
		track.appendChild(row);
	});
	const mode = layout({ params, parent, track, preview: true });
	if (mode === 'vertical' || (mode === 'grid' && params.get('viewercolumns') === '1')) track.classList.add('viewer-column');
	if (mode === 'rotate') track.lastElementChild.remove();
	frame.classList.toggle('tall', track.classList.contains('viewer-column') || select.value === 'cards' || select.value === 'default');
	const scale = params.has('scale') ? Number(document.getElementById('hype-scale-range').value) : 1;
	const multiplier = select.value === 'minimal' ? 3 : select.value === 'compact' ? 2 : 1;
	const fit = Math.min(scale * multiplier, (frame.clientWidth - 16) / parent.offsetWidth, (frame.clientHeight - 12) / parent.offsetHeight);
	parent.style.transform = 'scale(' + fit + ')';
}

function applyFeaturedOverlayPreset(presetValue) {
	const overlayDiv = document.getElementById('overlay');
	const presetSelector = document.getElementById('featured-preset-select');

	if (!overlayDiv) {
		return;
	}

	if (typeof presetValue === 'string' && presetSelector && presetSelector.value !== presetValue) {
		presetSelector.value = presetValue;
	}
	if (presetSelector) syncStylePreview(presetSelector);

	document.querySelectorAll('.preset-config-section').forEach(section => {
		section.style.display = 'none';
	});

	const toggleClassicOptions = (show) => {
		document.querySelectorAll('.wrapper').forEach(wrapper => {
			if (wrapper.querySelector('.options_group.single_message')) {
				wrapper.style.display = show ? '' : 'none';
			}
		});
	};

	if (presetValue) {
		if (normalizeGeneratedPath(overlayDiv.raw) === 'featured.html') {
			overlayDiv.classicParams = getFeaturedClassicParams(overlayDiv.raw);
		}

		const newUrl = buildGeneratedUrl(presetValue, getFeaturedConnectionParams(overlayDiv.raw), baseURL);
		setGeneratedLink(overlayDiv, newUrl);

		toggleClassicOptions(false);

		const presetType = presetValue.match(/featured-(\w+)\.html/)?.[1];
		if (presetType) {
			const presetConfigSection = document.getElementById(`preset-config-${presetType}`);
			if (presetConfigSection) {
				presetConfigSection.style.display = 'block';
			}
		}
	} else {
		const classicParams = new URLSearchParams(overlayDiv.classicParams || '');
		const connectionParams = getFeaturedConnectionParams(overlayDiv.raw);
		FEATURED_CONNECTION_PARAM_NAMES.forEach(function(paramName) {
			classicParams.delete(paramName);
			connectionParams.getAll(paramName).forEach(function(value) {
				classicParams.append(paramName, value);
			});
		});
		const classicUrl = buildGeneratedUrl('featured.html', classicParams, baseURL);
		setGeneratedLink(overlayDiv, classicUrl);

		toggleClassicOptions(true);
	}

	refreshLinks();
}

function removeTTSProviderParams(url, selectedProvider=null) {
  if (!url) return url;

  const rawSelectedProvider = (selectedProvider || "").toString().toLowerCase();
  const providerAliases = {
      custom: "openai",
      customtts: "openai",
      local: "openai",
      localtts: "openai",
      node: "openai",
      nodejs: "openai",
      connector: "openai"
  };
  
  // Map of all provider-specific parameters
    const providerParams = {
        system: ['lang', 'voice', 'rate', 'pitch'],
        elevenlabs: ['elevenlabskey', 'elevenlabsmodel', 'elevenlabsvoice', 'elevenlatency','elevenstability','elevensimilarity','elevenstyle','elevenspeakerboost','elevenrate','voice11'],
        google: ['googleapikey', 'googleAPIKey', 'ttskey', 'googlettskey', 'googlevoice', 'voicegoogle', 'googleaudioprofile', 'googlerate', 'googlepitch', 'googlelang'],
        gemini: ['geminikey', 'geminiapikey', 'geminiApiKey', 'geminimodel', 'voicegemini', 'geminilang', 'geministyle', 'geminiprompt'],
        fish: ['fishkey', 'voicefish', 'fishmodel', 'fishspeed', 'fishendpoint'],
        speechify: ['speechifykey', 'speechifyvoice','voicespeechify' ,'speechifymodel','speechifylang','speechifyspeed'],
        edge: ['voiceedge', 'edgerate', 'edgepitch'],
        kokoro: ['kokoro', 'kokorotts', 'kokorokey', 'voicekokoro', 'kokorospeed', 'korospeed', 'kokorodevice', 'kokorobackend', 'kokorodtype', 'kokoroprecision', 'kokororuntime', 'kokoroplayback', 'kokorowasm', 'kokorowebgpu'],
        phonon: ['phononvoice'],
        nanoedge: ['nanoedgevoice'],
        kale: ['kalevoice'],
        mesm: ['mesmvoice'],
        sano: ['sanovoice'],
        paradee: ['paradeevoice'],
        kaletiny: ['kaletinyvoice'],
        kittenmini: ['kittenminivoice'],
        kittenpico: ['kittenpicovoice'],
        melo: ['melovoice'],
        supertonic: ['supertonicvoice', 'supertoniclang', 'supertonicdevice', 'ttsadaptive', 'ttsexpressive'],
        kitten: ['kitten', 'kittentts', 'kittenvoice', 'kittenspeed', 'kittensamplerate', 'kittenmodel', 'kittenplayback'],
        piper: ['piper', 'pipertts', 'pipervoice', 'piperspeed'],
        espeak: ['espeak', 'espeaktts', 'espeakvoice', 'espeakspeed', 'espeakpitch', 'espeakvariant'],
        openai: ['openaikey', 'customttskey', 'localttskey', 'openaiendpoint', 'customttsendpoint', 'localttsendpoint', 'voiceopenai', 'customttsvoice', 'localttsvoice', 'openaimodel', 'customttsmodel', 'localttsmodel', 'openaispeed', 'customttsspeed', 'localttsspeed', 'openaiformat', 'customttsformat', 'localttsformat', 'openaicustomvoice', 'openaicustommodelx']
    };
  
  if (selectedProvider === null) {
    try {
      const tmpUrl = new URL(url);
      const urlParams2 = new URLSearchParams(tmpUrl.search);
      selectedProvider = urlParams2.get("ttsprovider") || "system";
      if (!selectedProvider) return url;
    } catch (e) {
      return url; // Invalid URL
    }
  }
  const selectedProviderValue = (selectedProvider || "").toString().toLowerCase();
  selectedProvider = providerAliases[selectedProviderValue] || selectedProviderValue;
  
  // Get all parameters except those for the selected provider
  const paramsToRemove = Object.keys(providerParams)
    .filter(provider => provider !== selectedProvider)
    .flatMap(provider => providerParams[provider]);
	
  if (!(window.ninjafy || window.electronApi)) paramsToRemove.push("ttshost");
  if (url.includes('ttspitch=') && !supportsTtsPitchShift(selectedProvider)) paramsToRemove.push('ttspitch');
  if (selectedProvider=="system"){
	  paramsToRemove.push("ttsprovider");
  }
  const selectedProviderForCleanup = rawSelectedProvider || selectedProviderValue;
  if (selectedProviderForCleanup !== "openai" && providerAliases[selectedProviderForCleanup] === "openai") {
	  paramsToRemove.push("openaikey");
  }
  
  // Remove each parameter
  let cleanedUrl = url;
  for (const param of paramsToRemove) {
    cleanedUrl = removeQueryParamWithValue(cleanedUrl, param);
  }
  
  return cleanedUrl;
}


function setupTtsProviders(response) {
    const getSavedTtsProvider = (paramType) => {
        const value = response.settings?.ttsprovider?.[paramType];
        return value ? value.toString().trim().toLowerCase() : "";
    };
    const inferTtsProvider = (ttsService, paramNum) => {
        if (ttsService !== "system") return ttsService;
        const textParam = `textparam${paramNum}`;
        if (response.settings?.geminikey?.[textParam]) return "gemini";
        if (response.settings?.ttskey?.[textParam]) return "google";
        if (response.settings?.googleAPIKey?.[textParam]) return "google";
        if (response.settings?.elevenlabskey?.[textParam]) return "elevenlabs";
        if (response.settings?.speechifykey?.[textParam]) return "speechify";
        if (response.settings?.openaikey?.[textParam]) return "openai";
        if (response.settings?.openaiendpoint?.[textParam]) return "customtts";
        return ttsService;
    };

    // Handle main TTS provider
    if (!response.settings?.ttsProvider?.optionsetting) {
        let ttsService = inferTtsProvider(getSavedTtsProvider("optionparam1") || "system", "1");

        if (!response.settings.ttsProvider) {
            response.settings.ttsProvider = {};
        }
        response.settings.ttsProvider.optionsetting = ttsService;
    }
    
    // Handle featured TTS provider (for param2)
    if (!response.settings?.ttsProvider?.optionsetting2) {
        let ttsService = inferTtsProvider(getSavedTtsProvider("optionparam2") || "system", "2");

        if (!response.settings.ttsProvider) {
            response.settings.ttsProvider = {};
        }
        response.settings.ttsProvider.optionsetting2 = ttsService;
    }

    // Handle secondary TTS provider (for param10)
    if (!response.settings?.ttsProvider?.optionsetting10) {
        let ttsService = inferTtsProvider(getSavedTtsProvider("optionparam10") || "system", "10");

        if (!response.settings.ttsProvider) {
            response.settings.ttsProvider = {};
        }
        response.settings.ttsProvider.optionsetting10 = ttsService;
    }

    // Handle Flow Actions TTS provider (for param18)
    if (!response.settings?.ttsProvider?.optionsetting18) {
        let ttsService = inferTtsProvider(getSavedTtsProvider("optionparam18") || "system", "18");

        if (!response.settings.ttsProvider) {
            response.settings.ttsProvider = {};
        }
        response.settings.ttsProvider.optionsetting18 = ttsService;
    }
}

// Process parameter settings from objects with a consistent approach
function processObjectSetting(key, settingObj, sync, paramNums, response) { // Added 'response'
    if ('textparam25' in settingObj || 'optionparam25' in settingObj) ensureAlertEffectForKey(key);
    // Process all the different param types dynamically using the paramNums array
    paramNums.forEach(paramNum => {
        // Process basic param settings
        const paramKey = `param${paramNum}`;
        if (paramKey in settingObj) {
            processParam(key, paramNum, settingObj, sync);
        }

        // Process number settings
        // Special case: for param 1, the stored key is 'numbersetting' and the DOM attribute is 'data-numbersetting'
        const isParamOne = String(paramNum) === '1';
        const storedNumKey = isParamOne ? 'numbersetting' : `numbersetting${paramNum}`;
        const attrNumSuffix = isParamOne ? '' : String(paramNum);
        if (storedNumKey in settingObj) {
            const ele = document.querySelector(`input[data-numbersetting${attrNumSuffix}='${key}']`);
            if (ele) {
                ele.value = settingObj[storedNumKey];
                updateSettings(ele, sync);

                const paramEle = document.querySelector(`input[data-param${paramNum}='${key}']`);
                if (paramEle && paramEle.checked) {
                    updateSettings(paramEle, false, parseFloat(settingObj[storedNumKey]));
                }
            }
        }

        // Process text parameters
        const textParamKey = `textparam${paramNum}`;
        if (textParamKey in settingObj) {
            const ele = document.querySelector(`input[data-${textParamKey}='${key}'],textarea[data-${textParamKey}='${key}']`);
            if (ele) {
                ele.value = settingObj[textParamKey];
                updateSettings(ele, sync);
                if (key === "namecolors") ele.dispatchEvent(new Event("namecolors-loaded"));
                if (key === "sourceicons") ele.dispatchEvent(new Event("sourceicons-loaded"));

                const paramEle = document.querySelector(`input[data-param${paramNum}='${key}']`);
                if (paramEle && paramEle.checked) {
                    updateSettings(paramEle, false, settingObj[textParamKey]);
                }

                // Refresh blocked words tag list if this is the blockedwords input
                if (key === 'blockedwords') {
                    updateBlockedWordsList();
                }
                if (commaTagInputs.includes(ele.id) || commaTagInputs.includes(key)) {
                    refreshCommaTagInput(ele.id || key);
                } else if (userTypes.includes(ele.id) || userTypes.includes(key)) {
                    updateUsernameList(ele.id || key);
                } else if (sourceSelectTagInputs.includes(ele.id) || sourceSelectTagInputs.includes(key)) {
                    updateSourceTypeList(ele.id || key);
                }
            }
        }

        // Process option parameters
        const optionParamKey = `optionparam${paramNum}`;
        if (optionParamKey in settingObj) {
            let ele = document.querySelector(`[data-${optionParamKey}='${key}']`);
            if (!ele && typeof key === 'string') {
                const lowerKey = key.toLowerCase();
                ele = document.querySelector(`[data-${optionParamKey}='${lowerKey}']`);
            }
            if (ele) {
                let storedValue = settingObj[optionParamKey];
                const isSelect = ele.tagName === 'SELECT';

                if (isSelect) {
                    ensureSelectValueOption(ele, storedValue);

                    // Backward compatibility: if stored value doesn't have 'lang=' prefix but contains '&voice=',
                    // it's likely an old format. Try to find a matching option.
                    if (storedValue && storedValue.includes('&voice=') && !storedValue.includes('lang=')) {
                        // Try to find an option that matches when we add the 'lang=' prefix
                        const compatValue = `lang=${storedValue}`;
                        // Check if this value exists in the options
                        const hasCompatOption = Array.from(ele.options).some(opt => opt.value === compatValue);
                        if (hasCompatOption) {
                            storedValue = compatValue;
                        }
                    }

                    ele.value = storedValue;

                    // Settings can restore the provider before its Piper voice.
                    if (key === "pipervoice") {
                        const suffix = Number(paramNum) === 1 ? '' : String(paramNum);
                        if (document.getElementById('ttsProvider' + suffix)?.value === 'piper') {
                            showCompactTtsVoices('piper', suffix);
                        }
                    }
                    if (key == "ttsprovider" && paramNum == 2) {
                        handleTTSProvider2Visibility(ele.value);
                    } else if (key == "ttsprovider" && paramNum == 10) {
                        handleTTSProvider10Visibility(ele.value);
                    } else if (key == "ttsprovider" && paramNum == 18) {
                        handleTTSProvider18Visibility(ele.value);
                    }
                } else if (storedValue !== undefined) {
                    ele.value = storedValue;
                }

                updateSettings(ele, sync);

                const paramEle = document.querySelector(`input[data-param${paramNum}='${key}']`);
                if (paramEle && paramEle.checked) {
                    updateSettings(paramEle, false, settingObj[optionParamKey]);
                }
                
                if (isSelect) {
                    // Handle OpenAI custom voice/model dropdowns
                    if (key === 'voiceopenai' && storedValue === 'custom') {
                        // Show custom voice input for the appropriate section
                        const customInputId = paramNum === 1 ? 'openaiCustomVoice' : 
                                           paramNum === 2 ? 'openaiCustomVoice2' : 
                                           paramNum === 10 ? 'openaiCustomVoice10' :
                                           paramNum === 18 ? 'openaiCustomVoice18' : null;
                        if (customInputId) {
                            const customInput = document.getElementById(customInputId);
                            if (customInput) {
                                customInput.style.display = 'inline-block';
                            }
                        }
                    } else if (key === 'openaimodel' && storedValue === 'custom') {
                        // Show custom model input for the appropriate section
                        const customInputId = paramNum === 1 ? 'openaiCustomModel' : 
                                           paramNum === 2 ? 'openaiCustomModel2' : 
                                           paramNum === 10 ? 'openaiCustomModel10' :
                                           paramNum === 18 ? 'openaiCustomModel18' : null;
                        if (customInputId) {
                            const customInput = document.getElementById(customInputId);
                            if (customInput) {
                                customInput.style.display = 'inline-block';
                            }
                        }
                    } else if (key === 'voiceopenai' && storedValue !== 'custom') {
                        const customInputId = paramNum === 1 ? 'openaiCustomVoice' : 
                                           paramNum === 2 ? 'openaiCustomVoice2' : 
                                           paramNum === 10 ? 'openaiCustomVoice10' :
                                           paramNum === 18 ? 'openaiCustomVoice18' : null;
                        if (customInputId) {
                            const customInput = document.getElementById(customInputId);
                            if (customInput) {
                                customInput.style.display = 'none';
                            }
                        }
                    } else if (key === 'openaimodel' && storedValue !== 'custom') {
                        const customInputId = paramNum === 1 ? 'openaiCustomModel' : 
                                           paramNum === 2 ? 'openaiCustomModel2' : 
                                           paramNum === 10 ? 'openaiCustomModel10' :
                                           paramNum === 18 ? 'openaiCustomModel18' : null;
                        if (customInputId) {
                            const customInput = document.getElementById(customInputId);
                            if (customInput) {
                                customInput.style.display = 'none';
                            }
                        }
                    }
                }
            }
        }
    });

    if ("both" in settingObj) {
        const ele = document.querySelector(`input[data-both='${key}']`);
        if (ele) {
            ele.checked = settingObj.both;
            updateSettings(ele, sync);
        }
    }

    if ("setting" in settingObj) {
        const ele = document.querySelector(`input[data-setting='${key}']`);
        if (ele) {
            ele.checked = key === "showsessiondetails" ? settingObj.setting === true : settingObj.setting;
            updateSettings(ele, sync);

            if (key == "sentiment") {
                handleDeprecatedSentiment();
            } else if (key == "ollamaRagEnabled") {
                document.getElementById('ragFileManagement').style.display = ele.checked ? 'block' : 'none'; // Show/hide based on check
            }
        }
    }

    if ("textsetting" in settingObj) {
        let currentKey = key; // Use a local variable for the key to query with
        let valueToSet = settingObj.textsetting;

        if (key === "mynameext") {
            if (response && response.settings && !response.settings["botnamesext"]) { // Check original response
                // If botnamesext is not in the original response, we are migrating mynameext
                if (response.settings["mynameext"]) { // Ensure mynameext exists
                    if (!response.settings["botnamesext"]) response.settings["botnamesext"] = {}; // Create if not exists
                    response.settings["botnamesext"].textsetting = response.settings["mynameext"].textsetting; // Migrate the value
                }
                currentKey = "botnamesext"; // Intend to query and update using botnamesext from now on if applicable
                                          // This change of 'currentKey' will affect the querySelector below
                                          // However, the element might still be data-textsetting='mynameext'
                                          // If the data attribute is also changing, this is more complex.
                                          // For now, let's assume the element is found by original 'key' but data is also put in 'botnamesext'
                                          // The original code would have modified `key` and thus queried for `botnamesext`.
                                          // To replicate:
                if (!response.settings["botnamesext"]) { // if still no botnamesext in modified response
                   // This logic means mynameext is processed as botnamesext
                   // The value is from settingObj.textsetting which is response.settings.mynameext.textsetting
                } else { // botnamesext was already present in the original response.settings
                  return; // skip, as per original logic's `else { continue; }`
                }
                // If we are here, it means mynameext is active, and botnamesext was not in original response.
                // The original 'key' was "mynameext"
                // The element will be found by document.querySelector(`...[data-textsetting='mynameext']`)
                // And its value set. The `response.settings.botnamesext` is also populated.
            } else if (response && response.settings && response.settings["botnamesext"]) {
                 // if original key is mynameext AND botnamesext is already in response, then we should skip mynameext
                 return;
            }
        }
        // If key was 'mynameext' and we fell through, we process 'mynameext' elements.
        // If key was 'mynameext' and we returned, this part is skipped.
        // If key was 'botnamesext' from the start, it's processed here.

        const ele = document.querySelector(`input[data-textsetting='${key}'],textarea[data-textsetting='${key}']`);
        if (ele) {
            ele.value = valueToSet; // valueToSet is settingObj.textsetting

            if (ele.dataset.palette) {
                try {
                    document.getElementById(ele.dataset.palette).value = ele.value;
                } catch (e) {
                    log(e);
                }
            }
            updateSettings(ele, sync);
            if (userTypes.includes(key)) {
                updateUsernameList(key);
            } else if (sourceSelectTagInputs.includes(key) || key.startsWith("botReplyMessageSource")) {
                updateSourceTypeList(key);
            } else if (key === 'viewerCountOrder') {
                renderViewerCountOrder();
            } else if (commaTagInputs.includes(key)) {
                updateCommaTagList(key);
            } else if (commaTagInputs.includes(ele.id)) {
                refreshCommaTagInput(ele.id);
            }
        }
    }

    if ("optionsetting" in settingObj) {
        const ele = document.querySelector(`select[data-optionsetting='${key}']`);
        if (ele) {
            if (key == "midiOutputDevice" || key.startsWith("mididevice") || key == "opencodemodel") {
                if (settingObj.optionsetting && (ele.value !== settingObj.optionsetting)) {
                    // Check if option already exists
                    let optionExists = false;
                    for (let i = 0; i < ele.options.length; i++) {
                        if (ele.options[i].value === settingObj.optionsetting) {
                            optionExists = true;
                            break;
                        }
                    }
                    if (!optionExists) {
                        const option = document.createElement("option");
                        option.textContent = settingObj.optionsetting;
                        option.value = settingObj.optionsetting;
                        ele.appendChild(option);
                    }
                    // ele.value will set it to selected below
                }
            }

            ensureSelectValueOption(ele, settingObj.optionsetting);
            ele.value = settingObj.optionsetting;
            updateSettings(ele, sync);

            if (key == "aiProvider") {
                handleAIProviderVisibility(ele.value);
            } else if (key == "ttsProvider") {
                handleTTSProviderVisibility(ele.value);
            } else if (key == "featuredOverlayStyle" ) {
				applyFeaturedOverlayPreset(ele.value);
			 } else if (key == "overlayPreset") {
				applyChatOverlayTemplatePreset(ele.value);
			 }
        }
    }

    if ("optionsetting2" in settingObj) {
        const ele = document.querySelector(`select[data-optionsetting2='${key}']`);
        if (ele) {
            ensureSelectValueOption(ele, settingObj.optionsetting2);
            ele.value = settingObj.optionsetting2;
            updateSettings(ele, sync);
            if (key == "ttsProvider") {
                handleTTSProvider2Visibility(ele.value);
            }
        }
    }

    if ("optionsetting10" in settingObj) {
        const ele = document.querySelector(`select[data-optionsetting10='${key}']`);
        if (ele) {
            ensureSelectValueOption(ele, settingObj.optionsetting10);
            ele.value = settingObj.optionsetting10;
            updateSettings(ele, sync);
            // Note: handleTTSProvider10Visibility is called from processObjectSetting's main loop for optionparam10
            // if key is "ttsprovider", which seems to be the case where optionsetting10 is used.
        }
    }

    if (key === 'customGifCommands' && settingObj.json) {
        try {
            const commands = JSON.parse(settingObj.json || '[]');
            const commandsList = document.getElementById('customGifCommandsList');
            if (commandsList) {
                commandsList.innerHTML = '';
                commands.forEach(cmd => {
                    commandsList.appendChild(createCommandEntry(cmd.command, cmd.url, cmd.id)); // Assuming createCommandEntry is defined
                });
            }
        } catch(e) { console.error("Error parsing customGifCommands JSON:", e); }
    } else if (key === 'userdisplayaliases') {
        loadUserDisplayAliases(settingObj.object || settingObj.json || []);
    } else if (key === 'savedPolls' && settingObj.json) {
        try {
            PollManager.savedPolls = JSON.parse(settingObj.json || '[]'); // Assuming PollManager is defined
            PollManager.updatePollsList();
        } catch(e) { console.error("Error parsing savedPolls JSON:", e); }
    }
}

function syncCreditsControlUi() {
	var triggerMode = document.getElementById('creditsTriggerModeSelect');
	var startButton = document.getElementById('creditsStartBtn');
	var previewButton = document.getElementById('creditsPreviewBtn');
	var testButton = document.getElementById('creditsBackgroundTestBtn');
	var hint = document.getElementById('creditsControlHint');
	var mode = triggerMode ? triggerMode.value : 'auto';
	var buttonTriggered = mode === 'manual' || mode === 'background';

	if (startButton) startButton.hidden = !buttonTriggered;
	if (previewButton) previewButton.hidden = !buttonTriggered;
	if (testButton) testButton.hidden = mode !== 'background';

	if (hint) {
		if (mode === 'background') {
			hint.textContent = 'Collects credits in the background; use Start Credits when your ending scene is ready.';
		} else if (mode === 'manual') {
			hint.textContent = 'Use Start Credits when you are ready to run the saved credits.';
		} else {
			hint.textContent = 'Starts automatically when the credits source becomes visible.';
		}
	}
}


function update(response, sync = true) {
    log("update-> response: ", response);
    
    // Skip update if we're loading a poll
    if (window.isLoadingPoll) {
        log("Skipping update during poll load");
        return;
    }
    
    if (response !== undefined) {
		if (response.cohostCapability) cohostAccessCapability = response.cohostCapability;
        if (response.settings) {
            popupPanelVisibility = (response.settings.popupPanelVisibility || {}).object || {};
            spotifyCommandSettingsSnapshot = response.settings;
            if (applySpotifyCommandSettings) applySpotifyCommandSettings(response.settings);
        }
        applyPopupBeginnerMode(getPopupBeginnerMode(response));

        // Load profiles if they weren't loaded during init (e.g., due to startup timing)
        if (typeof ProfileManager !== 'undefined' && ProfileManager.loadProfilesFromResponse) {
            ProfileManager.loadProfilesFromResponse(response);
        }

        if (response.handleStatus) {
            mergeHandleStatusFromBackground(response.handleStatus);
        }

        if (response.documents) {
            updateDocumentList(response.documents);
        }

        if (response.streamID) {
            lastResponse = response;
            if (window.updateStickerRewardSettings) window.updateStickerRewardSettings(response.settings);
            streamID = true;

            var password = "";
            if ('password' in response && response.password) {
                password = "&password=" + encodeURIComponent(response.password);
            }

            var localServer = getLocalServerConnectionParams();
            password += localServer;

            updateLinkPrivacy(response.settings);
            document.getElementById("sessionid").value = response.streamID;
            document.getElementById("sessionpassword").value = response.password || "";

            setupPageLinks(baseURL, response.streamID, password);

			
			if (document.getElementById("sampleoverlay")){
				setPopupLaunchLink(document.getElementById("sampleoverlay"), baseURL + "sampleoverlay.html?session=" + response.streamID + password);
			}
			
            setPopupLaunchLink(document.getElementById("remote_control_url"), baseURL + "sampleapi.html?session=" + response.streamID + password);
            const obsControlDockUrl = document.getElementById("obs_control_dock_url");
            if (obsControlDockUrl) {
                obsControlDockUrl.href = baseURL + "obs-control-dock.html?session=" + encodeURIComponent(response.streamID) + getLocalServerConnectionParams();
                setPopupLaunchLink(obsControlDockUrl, obsControlDockUrl.href);
            }
            const captionsCnUrl = document.getElementById("captions_cn_url");
            if (captionsCnUrl) {
                setPopupLaunchLink(captionsCnUrl, buildCaptionNinjaLinkedUrl(response.streamID, password));
            }
            refreshLinks();

            try {
                const linkIdsToClean = [
                    'docklink', 'cohostlink', 'privatechatbotlink', 'chatbotlink', 'aipromptlink', 'aieventlink', 'aioverlaylink',
                    'overlaylink', 'emoteswalllink', 'hypemeterlink', 'hypetrainlink', 'metalink', 'waitlistlink',
                    'tipjarlink', 'tickerlink', 'wordcloudlink', 'polllink', 'flowactionslink',
                    'custom-gif-commandslink', 'creditslink', 'giveawaylink', 'gameslink', 'leaderboardlink', 'scoreboard',
					'spotifylink','maplink'
                    // Add other link IDs that are generated and need cleaning
                ];

                linkIdsToClean.forEach(linkId => {
                    const linkElement = document.getElementById(linkId);
                    if (linkElement && (linkElement.parentElement.raw || linkElement.href).startsWith('http')) {
                        const originalHref = linkElement.parentElement.raw || linkElement.href;
                        const cleanedUrl = removeTTSProviderParams(originalHref);
                        displayPopupLink(linkElement, cleanedUrl, getGeneratedLinkDisplayUrl(linkElement, cleanedUrl));
                    }
                });

                // Also clean the remote_control_url if it can have TTS params (usually not)
                const remoteCtrlUrlElement = document.getElementById("remote_control_url");
                if (remoteCtrlUrlElement && remoteCtrlUrlElement.href) {
                   setPopupLaunchLink(remoteCtrlUrlElement, removeTTSProviderParams(popupLaunchUrl(remoteCtrlUrlElement)));
                }

            } catch (e) {
                console.error("Error cleaning TTS params from links:", e);
            }
        }

        if ('settings' in response && (response.streamID || ssapp)) {
            const shouldBatchLinkRefresh = sync === false;
            if (shouldBatchLinkRefresh) {
                beginPopupLinkRefreshBatch();
            }
            try {
                setupTtsProviders(response); // Handle TTS provider setting initialization
                initializeChatOverlayShowtime(response.settings);
                // An unchecked toggle is absent from storage. Reset it when reloading a profile in this menu.
                response.settings.showtime.param30 = !!response.settings.showtime.param30;
                renderSavedCustomUrlSlots(response.settings);

                const targetMap = getTargetMap(); // Assuming getTargetMap() is defined
                const paramNums = Object.values(targetMap);

                for (var key in response.settings) {
                    try {
                        if (key === "midiConfig") {
                            if (response.settings[key]) {
                                document.getElementById("midiConfig").classList.add("pressed");
                                document.getElementById("midiConfig").innerText = " Config Loaded";
                            } else {
                                document.getElementById("midiConfig").classList.remove("pressed");
                                document.getElementById("midiConfig").innerText = " Load Config";
                            }
                            continue; // Continue to next setting
                        }

                        if (typeof response.settings[key] == "object") {
                            // Pass 'response' to handle 'mynameext' correctly within processObjectSetting
                            processObjectSetting(key, response.settings[key], sync, paramNums, response);
                        } else {
                            processLegacySetting(key, response.settings[key], sync);
                        }
                    } catch (e) {
                        console.error(`Error processing setting ${key}:`, e);
                    }
                }

				syncCreditsControlUi();

                if ("translation" in response.settings && (!desktopPopupLanguage || response.settings.translationlanguage?.optionsetting === desktopPopupLanguage)) {
                    translation = response.settings["translation"];
                    applyPopupTextDirection(
                        response.settings.translationlanguage && response.settings.translationlanguage.optionsetting
                    );
                    miniTranslate(document.body);
                    refreshCaptionLanguageLabels();
                }

                createTabsFromSettings(response); // Assuming createTabsFromSettings is defined
                updateAiOverlayLinksFromCurrentState();
                if (urlParams.has("ln")) {
                    applyExternalTranslationLanguage(urlParams.get("ln"), { reload: false });
                }

                // Check if MIDI is enabled and initialize if needed
                const midiCheckbox = document.querySelector('input[data-setting="midi"]');
                if (midiCheckbox && midiCheckbox.checked) {
                    // MIDI was enabled in settings, initialize the dropdown
                    handleMidiToggle(true);
                }
                updateFirstTimerUiState();
                if (document.body.classList.contains("popup-enabled-filter")) document.dispatchEvent(new Event("popup-enabled-settings-updated"));
            } finally {
                if (shouldBatchLinkRefresh) {
                    endPopupLinkRefreshBatch();
                }
            }
        }

        if (response.streamID) {
            const gamePicker = document.getElementById('games-preset-select');
            if (gamePicker && gamePicker.value) gamePicker.dispatchEvent(new Event('change'));
        }
        if (response.streamID && response.settings) rememberViewerTriggerObsSource();
        if (("state" in response) && streamID) {
            delete document.getElementById("disableButton").dataset.restartTab;
            isExtensionOn = response.state;
            if (location.protocol === "chrome-extension:") setupDesktopChatButton(isExtensionOn);
            // Keep the translation key in sync with the current service state.
            if (isExtensionOn) {
                document.body.classList.add("extension-enabled");
                document.body.classList.remove("extension-disabled");
                miniTranslate(document.getElementById("disableButtonText"), ssapp ? "popup-service-active" : "popup-extension-active", ssapp ? "⚡ Service Active" : "⚡ Extension active");
                document.getElementById("disableButton").style.display = "";
                document.getElementById("extensionState").checked = true;
                if (typeof chrome !== 'undefined' && chrome.browserAction) {
                    chrome.browserAction.setIcon({ path: "/icons/on.png" });
                }
            } else {
                miniTranslate(document.getElementById("disableButtonText"), ssapp ? "popup-service-disabled" : "popup-extension-disabled", ssapp ? "🔌 Service Disabled" : "🔌 Extension Disabled");
                document.body.classList.remove("extension-enabled");
                document.body.classList.add("extension-disabled");
                document.getElementById("disableButton").style.display = "";
                if (typeof chrome !== 'undefined' && chrome.browserAction) {
                    chrome.browserAction.setIcon({ path: "/icons/off.png" });
                }
                document.getElementById("extensionState").checked = false; // Use false for unchecked state
            }
        }
    }
}

function processParam(key, paramNum, settingObj, sync) {
    let paramKey = `param${paramNum}`;
    let ele = document.querySelector(`input[data-${paramKey}='${key}'], select[data-${paramKey}='${key}']`);

    if (!ele && paramNum === 1 && key.startsWith('chroma=')) {
        const rawValue = key.split('=')[1] || '';
        const isTranslucentValue = /^(?:0{3}[0-9a-fA-F]|0{6}[0-9a-fA-F]{2})$/.test(rawValue);
        if (isTranslucentValue) {
            const compatKey = 'chromaalpha';
            ele = document.querySelector(`input[data-${paramKey}='${compatKey}']`);
            if (ele) {
                const slider = document.querySelector(`input[data-numbersetting='${compatKey}']`);
                if (slider) {
                    const derivedPercent = getPercentFromChromaValue(rawValue);
                    if (derivedPercent !== null) {
                        slider.value = derivedPercent;
                        updateSettings(slider, sync);
                    }
                }
            }
        }
    }

    if (!ele && paramNum === 3 && key.startsWith('limit=')) {
        const legacyValue = parseInt(key.split('=')[1], 10);
        ele = document.querySelector(`input[data-${paramKey}='limit']`);
        if (ele && !Number.isNaN(legacyValue)) {
            const suffix = paramNum === 1 ? '' : paramNum;
            const numberInput = document.querySelector(`input[data-numbersetting${suffix}='limit']`);
            if (numberInput) {
                numberInput.value = legacyValue;
            }
        }
    }

    if (!ele) return;

    if (ele.tagName && ele.tagName.toLowerCase() === 'select') {
        if (settingObj[paramKey] !== undefined) {
            ele.value = settingObj[paramKey];
        }
    } else {
        ele.checked = !!settingObj[paramKey]; // Set the checked state based on loaded setting.
    }

    // Call updateSettings with the element. handleElementParam will figure out the value.
    updateSettings(ele, sync);
}

// Handle legacy settings format
function processLegacySetting(key, value, sync) {
    // Process simple settings
    var ele = document.querySelector(`input[data-setting='${key}'], input[data-both='${key}']`);
    if (!ele) {
        ele = document.querySelector(`input[data-param1='${key}'], input[data-param2='${key}']`);
    }
    if (ele) {
        ele.checked = value;
        updateSettings(ele, sync);
    }
    
    // Process text settings
    ele = document.querySelector(`input[data-textsetting='${key}'], textarea[data-textsetting='${key}']`);
    if (!ele) {
        ele = document.querySelector(`input[data-textparam1='${key}'], textarea[data-textparam1='${key}']`);
    }
    if (ele) {
        ele.value = value;
        updateSettings(ele, sync);
        if (commaTagInputs.includes(ele.id) || commaTagInputs.includes(key)) {
            refreshCommaTagInput(ele.id || key);
        } else if (sourceSelectTagInputs.includes(ele.id) || sourceSelectTagInputs.includes(key)) {
            updateSourceTypeList(ele.id || key);
        }
    }
}

const OPENCODE_ZEN_MODELS_URL = "https://opencode.ai/zen/v1/models";
const OPENCODE_ZEN_FREE_MODEL_ORDER = [
    "nemotron-3.5-lightning-free",
    "mimo-v2.5-free",
    "ling-3.0-flash-fin-free",
    "nemotron-3-ultra-free",
    "big-pickle",
    "deepseek-v4-flash-free"
];
const OPENCODE_ZEN_MODEL_CACHE_MS = 60 * 60 * 1000;
let openCodeModelLoadInFlight = null;
let openCodeModelCache = {
    fetchedAt: 0,
    models: null
};

function isOpenCodeFreeModelId(modelId) {
    modelId = String(modelId || "").toLowerCase();
    return modelId === "big-pickle" || /-free$/.test(modelId);
}

function getOpenCodeFreeModelRank(modelId) {
    const lower = String(modelId || "").toLowerCase();
    const index = OPENCODE_ZEN_FREE_MODEL_ORDER.indexOf(lower);
    return index === -1 ? OPENCODE_ZEN_FREE_MODEL_ORDER.length : index;
}

function isOpenCodeChatCompletionsModel(modelId) {
    const value = String(modelId || "").trim().toLowerCase();
    if (value.indexOf('muse-') === 0 || value.indexOf('grok-') === 0) return false;
    if (value.indexOf('go/') === 0) return ['go/glm-5.3-flash', 'go/mimo-v2.5', 'go/deepseek-v4-flash'].indexOf(value) !== -1;
    return isOpenCodeFreeModelId(value) ||
        value === "big-pickle" ||
        value.indexOf("deepseek-") === 0 ||
        value.indexOf("minimax-") === 0 ||
        value.indexOf("glm-") === 0 ||
        value.indexOf("kimi-") === 0 ||
        value.indexOf("mimo-") === 0 ||
        value.indexOf("nemotron-") === 0 ||
        value.indexOf("grok-build") === 0;
}

function sortOpenCodeModelIds(modelIds) {
    return modelIds.slice().sort(function (a, b) {
        const aFree = isOpenCodeFreeModelId(a);
        const bFree = isOpenCodeFreeModelId(b);
        if (aFree !== bFree) return aFree ? -1 : 1;
        if (aFree && bFree) {
            const rankDiff = getOpenCodeFreeModelRank(a) - getOpenCodeFreeModelRank(b);
            if (rankDiff) return rankDiff;
        }
        return String(a).localeCompare(String(b));
    });
}

function setOpenCodeModelStatus(message, color) {
    const status = document.getElementById("opencodeModelStatus");
    if (!status) return;
    status.textContent = message || "";
    status.style.color = color || "";
}

function populateOpenCodeModelSelect(modelIds) {
    const select = document.getElementById("opencodeModelSelect");
    if (!select) return;
    const currentValue = select.value || "auto";
    select.innerHTML = "";

    const autoOption = document.createElement("option");
    autoOption.value = "auto";
    autoOption.textContent = "Auto - free models only";
    select.appendChild(autoOption);
    const goAuto = document.createElement('option');
    goAuto.value = 'go-auto';
    goAuto.textContent = 'Auto - free first, then Go subscription';
    select.appendChild(goAuto);

    sortOpenCodeModelIds((modelIds || []).filter(isOpenCodeChatCompletionsModel)).forEach(function (id) {
        if (!id) return;
        const option = document.createElement("option");
        option.value = id;
        option.textContent = id.indexOf("go/") === 0 ? id.slice(3) + " (Go subscription)" : (isOpenCodeFreeModelId(id) ? id + " (free)" : id);
        select.appendChild(option);
    });

    const hasCurrent = Array.prototype.some.call(select.options, function (option) {
        return option.value === currentValue;
    });
    select.value = hasCurrent ? currentValue : "auto";
}

function getOpenCodeApiKeyFromPopup() {
    const input = document.querySelector("[data-textsetting='opencodeApiKey']");
    return input && input.value ? input.value.trim() : "";
}

async function loadOpenCodeModels(force) {
    const providerSelect = document.getElementById("aiProvider");
    if (!force && providerSelect && providerSelect.value !== "opencode") return;
    if (openCodeModelLoadInFlight) return openCodeModelLoadInFlight;

    const now = Date.now();
    if (!force && openCodeModelCache.models && now - openCodeModelCache.fetchedAt < OPENCODE_ZEN_MODEL_CACHE_MS) {
        populateOpenCodeModelSelect(openCodeModelCache.models);
        setOpenCodeModelStatus("Loaded cached OpenCode model list.", "#7ad37a");
        return;
    }

    setOpenCodeModelStatus("Loading OpenCode models...", "#bbb");
    openCodeModelLoadInFlight = (async function () {
        try {
            const headers = { "Accept": "application/json", "x-opencode-session": "ssn-model-discovery" };
            const apiKey = getOpenCodeApiKeyFromPopup();
            if (apiKey) headers.Authorization = "Bearer " + apiKey;
            const response = await fetch(OPENCODE_ZEN_MODELS_URL, {
                method: "GET",
                headers: headers,
                cache: "no-store"
            });
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            const payload = await response.json();
            const models = Array.isArray(payload && payload.data)
                ? payload.data.map(function (entry) { return entry && entry.id ? String(entry.id) : ""; }).filter(Boolean)
                : [];
            if (!models.length) {
                throw new Error("No models returned");
            }
            const compatibleModels = models.filter(isOpenCodeChatCompletionsModel);
            try {
                const goResponse = await fetch('https://opencode.ai/zen/go/v1/models', { headers: headers });
                if (goResponse.ok) {
                    const goPayload = await goResponse.json();
                    (goPayload.data || []).forEach(function (entry) {
                        const id = 'go/' + entry.id;
                        if (isOpenCodeChatCompletionsModel(id)) compatibleModels.push(id);
                    });
                }
            } catch (error) { console.warn('[OpenCode] Go model discovery unavailable.'); }
            const modelList = compatibleModels.length ? compatibleModels : OPENCODE_ZEN_FREE_MODEL_ORDER;
            openCodeModelCache = {
                fetchedAt: Date.now(),
                models: modelList
            };
            populateOpenCodeModelSelect(modelList);
            const freeCount = compatibleModels.filter(isOpenCodeFreeModelId).length;
            setOpenCodeModelStatus("Loaded " + (compatibleModels.length || OPENCODE_ZEN_FREE_MODEL_ORDER.length) + " chat-compatible models" + (freeCount ? " (" + freeCount + " free)." : "."), "#7ad37a");
        } catch (error) {
            openCodeModelCache = {
                fetchedAt: Date.now(),
                models: OPENCODE_ZEN_FREE_MODEL_ORDER.slice()
            };
            populateOpenCodeModelSelect(OPENCODE_ZEN_FREE_MODEL_ORDER);
            setOpenCodeModelStatus("Could not load live model list; using built-in free defaults.", "#ffcc66");
            console.warn("[OpenCode Zen] Model list load failed:", error);
        } finally {
            openCodeModelLoadInFlight = null;
        }
    }());
    return openCodeModelLoadInFlight;
}

let geminiChatModels = [];
let geminiModelRequest = null;

function populateGeminiModelSelect() {
    const select = document.getElementById("geminiChatModelSelect");
    const input = document.getElementById("geminiChatModelInput");
    if (!select || !input) return;
    const manual = select.value === "custom";
    const current = input.value;
    select.textContent = "";
    select.add(new Option("Default (gemini-2.5-flash)", ""));
    if (current && geminiChatModels.indexOf(current) === -1) {
        select.add(new Option(current + " (saved)", current));
    }
    geminiChatModels.forEach(function (id) { select.add(new Option(id, id)); });
    select.add(new Option("Enter model ID...", "custom"));
    select.value = manual ? "custom" : current;
    document.getElementById("geminiChatModelCustom").classList.toggle("hidden", !manual);
}

function resetGeminiModels() {
    if (geminiModelRequest) geminiModelRequest.abort();
    geminiModelRequest = null;
    geminiChatModels = [];
    populateGeminiModelSelect();
    document.getElementById("geminiModelStatus").textContent = "";
    const button = document.getElementById("refreshGeminiModels");
    button.disabled = false;
    button.textContent = "Load models";
}

async function loadGeminiModels() {
    const keyInput = document.querySelector("[data-textsetting='geminiApiKey']");
    const status = document.getElementById("geminiModelStatus");
    const button = document.getElementById("refreshGeminiModels");
    const apiKey = keyInput.value.trim();
    if (!apiKey) {
        status.textContent = "Enter your Google API key first.";
        return;
    }
    if (geminiModelRequest) return;
    const controller = new AbortController();
    geminiModelRequest = controller;
    const timeout = setTimeout(function () { controller.abort(); }, 15000);
    button.disabled = true;
    status.textContent = "Loading...";
    try {
        const models = new Set();
        const pageTokens = new Set();
        let pageToken = "";
        do {
            const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
            url.searchParams.set("pageSize", "1000");
            if (pageToken) url.searchParams.set("pageToken", pageToken);
            const response = await fetch(url.href, {
                headers: { "x-goog-api-key": apiKey },
                cache: "no-store",
                signal: controller.signal
            });
            if (geminiModelRequest !== controller || keyInput.value.trim() !== apiKey) return;
            if (!response.ok) {
                status.textContent = "Could not load models (HTTP " + response.status + "). Check your API key and retry.";
                return;
            }
            const payload = await response.json();
            if (!Array.isArray(payload.models)) throw new Error("Invalid model list");
            payload.models.forEach(function (model) {
                if (!model || typeof model.name !== "string") return;
                const id = model.name.replace(/^models\//, "");
                // generateContent also includes specialized image and speech models.
                if (/^gemini-/.test(id) && !/(?:^|-)(?:embedding|image|tts|audio|live|robotics)(?:-|$)/i.test(id) &&
                    Array.isArray(model.supportedGenerationMethods) && model.supportedGenerationMethods.indexOf("generateContent") !== -1) {
                    models.add(id);
                }
            });
            pageToken = payload.nextPageToken || "";
            if (pageToken && pageTokens.has(pageToken)) throw new Error("Repeated model page");
            pageTokens.add(pageToken);
        } while (pageToken);
        if (geminiModelRequest !== controller || keyInput.value.trim() !== apiKey) return;
        geminiChatModels = Array.from(models).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
        populateGeminiModelSelect();
        const current = document.getElementById("geminiChatModelInput").value;
        status.textContent = !models.size ? "No text models returned. Enter a model ID manually." :
            current && !models.has(current) ? "Saved model not in Google's list." : "";
        button.textContent = "Refresh models";
    } catch (error) {
        if (geminiModelRequest === controller) {
            status.textContent = error.name === "AbortError" ? "Request timed out. Retry or enter a model ID." :
                "Could not load models. Retry or enter a model ID.";
        }
    } finally {
        clearTimeout(timeout);
        if (geminiModelRequest === controller) {
            geminiModelRequest = null;
            button.disabled = false;
        }
    }
}

// Handle AI provider visibility
function handleAIProviderVisibility(provider) {
    // Hide all provider-specific elements first
    [
        "ollamamodel", "ollamaendpoint", "chatgptApiKey", "ollamaKeepAlive",
        "geminiApiKey", "geminimodel", "xaiApiKey", "xaimodel", "chatgptmodel",
        "deepseekApiKey", "deepseekmodel", "customAIEndpoint", "customAIModel",
        "openrouterApiKey", "openroutermodel", "bedrockAccessKey", "bedrockSecretKey",
        "bedrockRegion", "bedrockmodel", "groqApiKey", "groqmodel", "customAIApiKey",
        "opencodeInfo", "opencodeApiKey", "opencodemodel",
        "localgemmahost", "localbrowserhelp", "localgemmamodel", "localqwenmodel",
        "hostedLLMInfo", "hostedLLMToken", "hostedLLMEndpoint", "hostedLLMModel"
    ].forEach(id => {
        document.getElementById(id)?.classList.add("hidden");
    });
    
    // Show elements based on selected provider
    if (provider == "ollama") {
        document.getElementById("ollamamodel").classList.remove("hidden");
        document.getElementById("ollamaKeepAlive").classList.remove("hidden");
        document.getElementById("ollamaendpoint").classList.remove("hidden");
    } else if (provider == "chatgpt") {
        document.getElementById("chatgptApiKey").classList.remove("hidden");
        document.getElementById("chatgptmodel").classList.remove("hidden");
    } else if (provider == "xai") {
        document.getElementById("xaiApiKey").classList.remove("hidden");
        document.getElementById("xaimodel").classList.remove("hidden");
    } else if (provider == "gemini") {
        document.getElementById("geminiApiKey").classList.remove("hidden");
        document.getElementById("geminimodel").classList.remove("hidden");
    } else if (provider == "deepseek") {
        document.getElementById("deepseekApiKey").classList.remove("hidden");
        document.getElementById("deepseekmodel").classList.remove("hidden");
    } else if (provider == "bedrock") {
        document.getElementById('bedrockAccessKey').classList.remove('hidden');
        document.getElementById('bedrockSecretKey').classList.remove('hidden');
        document.getElementById('bedrockRegion').classList.remove('hidden');
        document.getElementById('bedrockmodel').classList.remove('hidden');
    } else if (provider == "custom") {
        document.getElementById("customAIEndpoint").classList.remove("hidden");
        document.getElementById("customAIModel").classList.remove("hidden");
        document.getElementById("customAIApiKey").classList.remove("hidden");
    } else if (provider == "openrouter") {
        document.getElementById("openrouterApiKey").classList.remove("hidden");
        document.getElementById("openroutermodel").classList.remove("hidden");
    } else if (provider == "groq") {
        document.getElementById("groqApiKey").classList.remove("hidden");
        document.getElementById("groqmodel").classList.remove("hidden");
    } else if (provider == "opencode") {
        document.getElementById("opencodeInfo").classList.remove("hidden");
        document.getElementById("opencodeApiKey").classList.remove("hidden");
        document.getElementById("opencodemodel").classList.remove("hidden");
        loadOpenCodeModels(false);
    } else if (provider == "hostedllm") {
        document.getElementById("hostedLLMInfo").classList.remove("hidden");
        document.getElementById("hostedLLMToken").classList.remove("hidden");
        document.getElementById("hostedLLMEndpoint").classList.remove("hidden");
        document.getElementById("hostedLLMModel").classList.remove("hidden");
    } else if (provider == "localgemma") {
        document.getElementById("localgemmahost").classList.remove("hidden");
        document.getElementById("localbrowserhelp").classList.remove("hidden");
        document.getElementById("localgemmamodel").classList.remove("hidden");
    } else if (provider == "localqwen" || provider == "localqwen2b") {
        document.getElementById("localgemmahost").classList.remove("hidden");
        document.getElementById("localbrowserhelp").classList.remove("hidden");
        document.getElementById("localqwenmodel").classList.remove("hidden");
    }
}

var popupStartupSettingsHydrated = false;

function isPopupBackgroundTab(tab) {
	const url = (tab.pendingUrl || tab.url || "").split(/[?#]/)[0];
	return url === chrome.runtime.getURL("background.html");
}

function offerPopupBackgroundRestart() {
	if (ssapp || location.protocol !== "chrome-extension:") return;
	const button = document.getElementById("disableButton");
	const previous = lastResponse;
	chrome.tabs.query({}, function (tabs) {
		if (chrome.runtime.lastError || lastResponse !== previous) return;
		const hosts = tabs.filter(isPopupBackgroundTab);
		if (hosts.length !== 1 || hosts[0].status === "loading") return;
		button.dataset.restartTab = hosts[0].id;
		miniTranslate(document.getElementById("disableButtonText"), "popup-restart-background-tab", "Restart background tab");
	});
}

function hasUsablePopupSettingsResponse(response) {
	const hasSession = !!(response && response.streamID);
	const hasSettingsPayload = !!(response && response.settings);
	return hasSession || (ssapp && hasSettingsPayload);
}

function hydratePopupFromStartupSettings(response) {
	if (globalThis.SSNStoreSession && response?.sessionLocked) {
		SSNStoreSession.promptForPassword();
		return true;
	}
	if (!hasUsablePopupSettingsResponse(response)) {
		return false;
	}
	if (popupStartupSettingsHydrated) {
		return true;
	}
	popupStartupSettingsHydrated = true;
	if (globalThis.SSNStoreSession) SSNStoreSession.showReconnect(document.getElementById("sessionpassword")?.closest(".beginner-static-advanced-option"));
	updateSpotifyConnectionStatus(response.settings);
	update(response, false);
	return true;
}

function getPopupBeginnerMode(response) {
	if (!response) return false;
	if (response.beginnerMode !== undefined) {
		return !!response.beginnerMode;
	}
	return !!(response.settings && response.settings.beginnerMode && response.settings.beginnerMode.setting === true);
}

var popupPanelVisibility = {};
var popupPanelSections = null;
var popupPanelPreview = '';

function getPopupPanelSections() {
	if (popupPanelSections) return popupPanelSections;
	popupPanelSections = [];
	document.querySelectorAll('.container > [data-panel-section]').forEach(function(element) {
		var id = element.dataset.panelSection;
		var section = popupPanelSections.find(function(item) { return item.id === id; });
		if (!section) {
			section = { id: id, elements: [], heading: null };
			popupPanelSections.push(section);
		}
		section.elements.push(element);
		var heading = element.querySelector(':scope > h2');
		if (heading) section.heading = heading;
	});
	return popupPanelSections;
}

function getPopupPanelSection(element) {
	var part = element && element.closest('[data-panel-section]');
	return part ? getPopupPanelSections().find(function(section) { return section.id === part.dataset.panelSection; }) : null;
}

function getPopupPanelSectionLabel(section) {
	var label = (section.heading.querySelector('.title-group') || section.heading).cloneNode(true);
	label.querySelectorAll('a, button, label').forEach(function(action) { action.remove(); });
	label.querySelectorAll('.emoji').forEach(function(emoji) { emoji.appendChild(document.createTextNode(' ')); });
	return label.textContent.replace(/\s+/g, ' ').trim();
}

function isPopupPanelBeginnerHidden(section) {
	return document.body.classList.contains('beginner-mode') && section.heading.parentElement.classList.contains('beginner-advanced');
}

function isPopupPanelSectionShown(section) {
	if (typeof popupPanelVisibility[section.id] === 'boolean') return popupPanelVisibility[section.id];
	return !isPopupPanelBeginnerHidden(section);
}

function applyPopupPanelVisibility() {
	var changed = false;
	getPopupPanelSections().forEach(function(section) {
		var preview = popupPanelPreview === section.id;
		var hidden = popupPanelVisibility[section.id] === false && !preview;
		// Override the beginner preset for entire features it normally omits.
		var selected = (popupPanelVisibility[section.id] === true || preview) && isPopupPanelBeginnerHidden(section);
		section.elements.forEach(function(element) {
			if (element.classList.contains('popup-panel-hidden') !== hidden || element.classList.contains('popup-panel-selected') !== selected) changed = true;
			element.classList.toggle('popup-panel-hidden', hidden);
			element.classList.toggle('popup-panel-selected', selected);
			element.querySelectorAll('.beginner-advanced').forEach(function(child) {
				child.classList.toggle('popup-panel-selected', selected);
			});
		});
	});
	var notice = document.getElementById('panelPreviewNotice');
	notice.hidden = !popupPanelPreview;
	if (popupPanelPreview) {
		var section = getPopupPanelSections().find(function(item) { return item.id === popupPanelPreview; });
		document.getElementById('panelPreviewText').textContent = getTranslation('viewing-hidden-section', 'Viewing a hidden section:') + ' ' + getPopupPanelSectionLabel(section);
	}
	if (changed) document.dispatchEvent(new Event('popup-panel-visibility-changed'));
}

function setupPopupPanelEditor() {
	var dialog = document.getElementById('panelEditor');
	var list = document.getElementById('panelSectionList');
	var save = document.getElementById('savePanelSections');
	var showAll = document.getElementById('showAllPanelSections');
	var cancel = document.getElementById('cancelPanelEditor');
	var error = document.getElementById('panelEditorError');
	document.getElementById('customizePanel').addEventListener('click', function() {
		list.textContent = '';
		error.textContent = '';
		getPopupPanelSections().forEach(function(section) {
			var row = document.createElement('div');
			row.className = 'popup-toggle-row';
			var toggle = document.createElement('label');
			toggle.className = 'switch';
			var input = document.createElement('input');
			input.type = 'checkbox';
			input.id = 'panel-section-' + section.id;
			input.dataset.panelChoice = section.id;
			input.checked = isPopupPanelSectionShown(section);
			var slider = document.createElement('span');
			slider.className = 'slider round';
			toggle.appendChild(input);
			toggle.appendChild(slider);
			var label = document.createElement('label');
			label.htmlFor = input.id;
			label.textContent = getPopupPanelSectionLabel(section);
			row.appendChild(toggle);
			row.appendChild(label);
			list.appendChild(row);
		});
		dialog.showModal();
	});
	showAll.addEventListener('click', function() {
		list.querySelectorAll('input').forEach(function(input) { input.checked = true; });
	});
	cancel.addEventListener('click', function() { dialog.close(); });
	// A native dialog inside SSApp's iframe can otherwise tab into the app shell.
	dialog.addEventListener('keydown', function(event) {
		if (event.key !== 'Tab' || !document.body.classList.contains('ssapp')) return;
		var controls = Array.from(dialog.querySelectorAll('input, button')).filter(function(control) {
			return !control.matches(':disabled') && control.tabIndex >= 0 && control.getClientRects().length;
		});
		if (!controls.length) {
			event.preventDefault();
			return;
		}
		var first = controls[0];
		var last = controls[controls.length - 1];
		var index = controls.indexOf(document.activeElement);
		if ((event.shiftKey && index <= 0) || (!event.shiftKey && (index < 0 || document.activeElement === last))) {
			event.preventDefault();
			(event.shiftKey ? last : first).focus();
		}
	});
	dialog.addEventListener('cancel', function(event) { if (save.disabled) event.preventDefault(); });
	save.addEventListener('click', function() {
		var selection = Object.assign({}, popupPanelVisibility);
		list.querySelectorAll('input').forEach(function(input) { selection[input.dataset.panelChoice] = input.checked; });
		save.disabled = showAll.disabled = cancel.disabled = dialog.querySelector('fieldset').disabled = true;
		if (document.body.classList.contains('ssapp')) dialog.focus();
		error.textContent = '';
		chrome.runtime.sendMessage({ cmd: 'saveSetting', type: 'json', setting: 'popupPanelVisibility', value: JSON.stringify(selection) }, function(response) {
			save.disabled = showAll.disabled = cancel.disabled = dialog.querySelector('fieldset').disabled = false;
			if (chrome.runtime.lastError || !response || response.saved === false || response.error) {
				error.textContent = getTranslation('panel-save-failed', 'Could not save the panel. Please try again.');
				if (document.body.classList.contains('ssapp')) save.focus();
				return;
			}
			popupPanelVisibility = selection;
			popupPanelPreview = '';
			applyPopupPanelVisibility();
			dialog.close();
		});
	});
	document.getElementById('hidePanelPreview').addEventListener('click', function() {
		popupPanelPreview = '';
		applyPopupPanelVisibility();
		document.getElementById('customizePanel').focus();
	});
}

// Feature tabs: one category of sections at a time, each section collapsible to its heading row.
var popupTabState = null;
var popupTabsBySection = Object.create(null);

function getPopupTabButtons() {
	return Array.from(document.querySelectorAll('#popupTabs [role="tab"]'));
}

function savePopupTabState() {
	try {
		localStorage.setItem('popupTabState', JSON.stringify(popupTabState));
	} catch (e) {}
}

function loadPopupTabState() {
	var state = null;
	try {
		state = JSON.parse(localStorage.getItem('popupTabState'));
	} catch (e) {}
	if (!state || typeof state.tab !== 'string' || !Array.isArray(state.open)) {
		state = { tab: 'popup-tab-chat', open: ['dock'] };
	}
	return state;
}

function getPopupSectionTabs(sectionId) {
	return popupTabsBySection[sectionId] || ['popup-tab-settings'];
}

function isPopupTabSectionVisible(section) {
	return popupPanelPreview === section.id || isPopupPanelSectionShown(section);
}

function setPopupFeatureOpen(section, open) {
	var index = popupTabState.open.indexOf(section.id);
	if (open && index === -1) popupTabState.open.push(section.id);
	if (!open && index !== -1) popupTabState.open.splice(index, 1);
	showPopupFeatureOpen(section, open);
}

function showPopupFeatureOpen(section, open) {
	if (!section.heading) return;
	var head = section.heading.parentElement;
	head.classList.toggle('popup-feature-collapsed', !open);
	section.elements.forEach(function(element) {
		if (element !== head) element.classList.toggle('popup-feature-hidden', !open);
	});
	var toggle = section.heading.querySelector('.popup-feature-toggle');
	if (toggle) toggle.setAttribute('aria-expanded', String(open));
}

function applyPopupTabs() {
	if (!popupTabState) return;
	var bar = document.getElementById('popupTabs');
	var sections = getPopupPanelSections();
	var tabs = getPopupTabButtons();
	var visibleTabs = tabs.filter(function(tab) {
		tab.hidden = !sections.some(function(section) {
			return getPopupSectionTabs(section.id).includes(tab.id) && isPopupTabSectionVisible(section);
		});
		return !tab.hidden;
	});
	var active = visibleTabs.find(function(tab) { return tab.id === popupTabState.tab; }) || visibleTabs[0];
	document.getElementById('popupSearchToolbar').classList.toggle('interactive-tab-open', !!active && active.id === 'popup-tab-interactive');
	// With one category left there is nothing to switch between, so show everything.
	bar.hidden = visibleTabs.length < 2;
	tabs.forEach(function(tab) {
		tab.setAttribute('aria-selected', String(tab === active));
		tab.tabIndex = tab === active ? 0 : -1;
	});
	if (active) document.querySelector('.container').setAttribute('aria-labelledby', active.id);
	var inView = function(section) { return bar.hidden || getPopupSectionTabs(section.id).includes(active.id); };
	var shown = sections.filter(function(section) { return inView(section) && isPopupTabSectionVisible(section); });
	sections.forEach(function(section) {
		section.elements.forEach(function(element) { element.classList.toggle('popup-tab-hidden', !inView(section)); });
		// The tab bar already draws a line above the first section.
		if (section.heading) section.heading.parentElement.classList.toggle('popup-feature-first', section === shown[0]);
		// A lone section opens by itself; a collapsed row would just be an extra click.
		showPopupFeatureOpen(section, popupTabState.open.indexOf(section.id) !== -1 || (shown.length === 1 && shown[0] === section));
	});
}

function selectPopupTab(tab, focus) {
	popupTabState.tab = tab.id;
	applyPopupTabs();
	savePopupTabState();
	if (focus) tab.focus();
	// Start the new tab at its first section rather than partway down the page.
	var offset = document.querySelector('.container').getBoundingClientRect().top - document.getElementById('popupSearchToolbar').getBoundingClientRect().bottom;
	if (offset < 0) {
		var scroller = document.documentElement.classList.contains('extension-popup-surface') ? document.body : (document.scrollingElement || document.documentElement);
		scroller.scrollTop += offset;
	}
}

function revealPopupFeature(element) {
	var section = popupTabState && getPopupPanelSection(element);
	if (!section) return;
	var tabs = getPopupSectionTabs(section.id);
	if (!tabs.includes(popupTabState.tab)) popupTabState.tab = tabs[0];
	setPopupFeatureOpen(section, true);
	applyPopupTabs();
	savePopupTabState();
}

function setupPopupTabs(revealPopupSearchResult) {
	var bar = document.getElementById('popupTabs');
	var panel = document.querySelector('.container');
	if (!bar || !panel) return;
	popupTabState = loadPopupTabState();
	bar.setAttribute('aria-label', getTranslation('popup-tabs-label', 'Feature categories'));
	panel.id = panel.id || 'popupTabPanel';
	panel.setAttribute('role', 'tabpanel');
	getPopupTabButtons().forEach(function(tab) {
		(tab.dataset.popupTabSections || '').split(/\s+/).filter(Boolean).forEach(function(sectionId) {
			if (!popupTabsBySection[sectionId]) popupTabsBySection[sectionId] = [];
			popupTabsBySection[sectionId].push(tab.id);
		});
		tab.setAttribute('aria-controls', panel.id);
		tab.addEventListener('click', function() { selectPopupTab(tab); });
		// Labels are clipped in narrow panels and long translations; hovering shows the full name.
		tab.addEventListener('mouseenter', function() { tab.title = tab.querySelector('.popup-tab-icon + span').textContent.trim(); });
	});
	bar.addEventListener('keydown', function(event) {
		var tabs = getPopupTabButtons().filter(function(tab) { return !tab.hidden; });
		var index = tabs.indexOf(document.activeElement);
		var step = getComputedStyle(bar).direction === 'rtl' ? -1 : 1;
		var next = { ArrowLeft: index - step, ArrowRight: index + step, Home: 0, End: tabs.length - 1 }[event.key];
		if (index === -1 || next === undefined) return;
		event.preventDefault();
		selectPopupTab(tabs[(next + tabs.length) % tabs.length], true);
	});
	getPopupPanelSections().forEach(function(section) {
		if (!section.heading) return;
		var heading = section.heading;
		var head = heading.parentElement;
		var title = heading.querySelector(':scope > .title-group') || heading.firstElementChild;
		var toggle = document.createElement('button');
		toggle.type = 'button';
		toggle.className = 'popup-feature-toggle showalways';
		if (title) {
			title.id = title.id || 'popup-feature-title-' + section.id;
			toggle.setAttribute('aria-labelledby', title.id);
		}
		heading.insertBefore(toggle, heading.firstChild);
		// Group the heading links so, when space runs out, they drop under the title together instead of squeezing it.
		var actions = document.createElement('span');
		actions.className = 'popup-feature-actions';
		while (title && title.nextSibling) actions.appendChild(title.nextSibling);
		if (actions.textContent.trim()) heading.appendChild(actions);
		head.classList.add('popup-feature-head');
		heading.addEventListener('click', function(event) {
			var control = event.target.closest('a, button, label, input, select, textarea');
			if (control && control !== toggle) {
				// Copying works from the collapsed row; help, edit and jump links need the section open.
				if (!control.matches('[data-copy], #copy-stream-id')) revealPopupFeature(heading);
				return;
			}
			setPopupFeatureOpen(section, head.classList.contains('popup-feature-collapsed'));
			savePopupTabState();
		});
	});
	// In-page links may point into another tab or a collapsed section.
	document.addEventListener('click', function(event) {
		var link = event.target.closest && event.target.closest('a[href^="#"]');
		var target = link && link.getAttribute('href').length > 1 && document.getElementById(link.getAttribute('href').slice(1));
		if (!target) return;
		if (link.closest('.popup-user-links')) {
			event.preventDefault();
			revealPopupSearchResult({ element: target.closest('.popup-user-list'), wrapper: target.closest('.wrapper') });
			return;
		}
		revealPopupFeature(target);
		var group = target.closest('.wrapper');
		var groupToggle = group && group.querySelector('input.collapsible-input');
		if (groupToggle) groupToggle.checked = true;
	}, true);
	document.addEventListener('popup-beginner-mode-changed', applyPopupTabs);
	document.addEventListener('popup-panel-visibility-changed', applyPopupTabs);
	applyPopupTabs();
}

var BEGINNER_ADVANCED_OPTION_SELECTORS = {
	"wrapper-additional-chat-services-options": [
		'[data-setting="xcapture"]',
		'[data-setting="openai"]',
		'[data-textsetting="customdiscordchannel"]',
		'[data-setting="customtwitchstate"]',
		'[data-textsetting="customtwitchaccount"]',
		'[data-setting="customtiktokstate"]',
		'[data-textsetting="customtiktokaccount"]',
		'[data-setting="collecttwitchpoints"]',
		'[data-setting="twichadmute"]',
		'[data-setting="twichadannounce"]',
		'[data-setting="detweet"]',
		'[data-setting="streamlabsExclusive"]',
		'[data-setting="vdoninjadiscord"]',
		'[data-setting="flipYoutube"]',
		'[data-setting="youtubeAudioPicker"]',
		'[data-setting="kickchatroomscout"]',
		'[data-setting="hidePaidPromotion"]',
		'#custominject'
	],
	"wrapper-chat-overlay-options": [
		'[data-param1="opacity"]',
		'[data-param1="chromaalpha"]',
		'[data-param1="chroma=fff"]',
		'[data-param1="showbitrate"]',
		'[data-param1="viewerbarbg"]',
		'[data-textparam1="viewerbarbg"]',
		'[data-param1="remote"]'
	],
	"wrapper-chat-message-mechanics-options": [
		'[data-param1="debug"]',
		'[data-param1="deleteonlylast"]',
		'[data-param1="alignbottom"]',
		'[data-param1="dropdown"]',
		'[data-param1="reverse"]',
		'[data-param1="random"]',
		'[data-param1="alignright"]',
		'[data-param1="rtl"]',
		'[data-param1="dissolve"]',
		'[data-param1="beepfirsttime"]',
		'[data-textparam1="custombeep"]',
		'[data-param1="btkeepalive"]',
		'[data-param1="overlapbeep"]',
		'[data-param1="reload"]',
		'[data-param1="altselect"]',
		'[data-param1="stripdonations"]',
		'[data-param1="skipdonations"]',
		'[data-textsetting="customDonationThankYou"]',
		'[data-param1="autoshowdonos"]',
		'[data-param1="autoshowmembers"]',
		'[data-param1="autoshowcontentimages"]',
		'[data-param1="autoyoutubememberchat"]',
		'[data-param1="autopinquestions"]',
		'[data-param1="autoqueuequestions"]',
		'[data-param1="autopindonations"]',
		'[data-param1="autoqueuedonations"]',
		'[data-param1="autoqueuememberships"]',
		'[data-param1="sync"]',
		'[data-param1="featuredmode"]',
		'[data-param1="pinnedonly"]',
		'[data-param1="cycle"]',
		'[data-param1="viewonly"]',
		'[data-param1="chatmode"]',
		'[data-param1="helpermode"]',
		'[data-param1="lanonly"]',
		'[data-textparam1="selfqueue"]'
	],
	"wrapper-chat-message-styling-options": [
		'[data-param1="inline"]',
		'[data-param1="donationright"]',
		'[data-param1="nooutline"]',
		'[data-param1="bolder"]',
		'[data-param1="thinner"]',
		'[data-textparam1="fontweight"]',
		'[data-textparam1="outlinecolor"]',
		'[data-textparam1="outlinewidth"]',
		'[data-textparam1="strokecolor"]',
		'[data-textparam1="strokewidth"]',
		'[data-param1="textglow"]',
		'[data-textparam1="glowcolor"]',
		'[data-textparam1="glowwidth"]',
		'[data-param1="split"]',
		'[data-param1="namebubble"]',
		'[data-textparam1="namebubblecolor"]',
		'[data-textparam1="namebubbletext"]',
		'[data-textparam1="namebubbleradius"]',
		'[data-textparam1="namebubblepadding"]',
		'[data-param1="bubbleopacity"]',
		'[data-param1="horizontal"]',
		'[data-param1="horizontalreverse"]',
		'[data-param1="trim=200"]',
		'[data-param1="normalize"]',
		'[data-param1="fixed"]',
		'[data-textparam1="cssb64"]',
		'[data-textparam1="jsb64"]',
		'[data-textparam1="googlefont"]'
	],
	"wrapper-chat-history-options": [
		'[data-setting="disableDB"]',
		'[data-setting="unlimitedDB"]'
	],
	"wrapper-global-mechanics-options": [
		'[data-setting="notiktoklinks"]',
		'[data-setting="capturejoinedevent"]',
		'[data-setting="capturelikeevent"]',
		'[data-setting="captureliketotals"]',
		'[data-setting="notiktokdonations"]',
		'[data-setting="disabletiktokpoke"]',
		'[data-setting="blockpremiumshorts"]',
		'[data-setting="delayyoutube"]',
		'[data-setting="delaykick"]',
		'[data-setting="delaytwitch"]',
		'[data-setting="pronounscombined"]',
		'[data-setting="discordmemberships"]',
		'[data-setting="limitedyoutubememberchat"]',
		'[data-setting="limitedtwitchmemberchat"]',
		'[data-setting="addkarma"]',
		'[data-setting="pumpTheNumbers"]',
		'[data-textsetting="printerName"]',
		'[data-numbersetting="printerPaperWidth"]',
		'[data-numbersetting="printerLabelHeight"]',
		'[data-numbersetting="printerMarginLeft"]',
		'[data-numbersetting="printerMarginRight"]',
		'[data-numbersetting="printerMarginTop"]',
		'[data-numbersetting="printerMarginBottom"]',
		'[data-numbersetting="printerFeed"]',
		'[data-optionsetting="printerMarginMode"]',
		'[data-setting="sharestreamid"]',
		'[data-setting="disableRelayThrottle"]',
		'[data-setting="disablehost"]',
		'[data-setting="socketserver"]',
		'[data-setting="server2additivedelivery"]',
		'[data-setting="lanonly"]',
		'[data-setting="videostatspoller"]',
		'[data-textsetting="videostatsurl"]',
		'[data-textsetting="videostatspublisher"]',
		'[data-textsetting="videostatsapplication"]',
		'[data-textsetting="videostatskey"]',
		'[data-textsetting="videostatsapikey"]',
		'[data-textsetting="videostatsusername"]',
		'[data-textsetting="videostatspassword"]',
		'[data-numbersetting="videostatsinterval"]',
		'[data-textsetting="videostatslabel"]',
		'[data-setting="streamerbot"]',
		'[data-textsetting="streamerbotendpoint"]',
		'[data-textsetting="streamerbotpassword"]',
		'[data-textsetting="streamerbotactionid"]',
		'[data-setting="tvoverlay"]',
		'[data-textsetting="tvoverlayaddress"]',
		'[data-setting="h2r"]',
		'[data-textsetting="h2rserver"]',
		'[data-setting="post"]',
		'[data-textsetting="postserver"]',
		'[data-setting="postalldiscord"]',
		'[data-textsetting="postallserverdiscord"]',
		'[data-setting="postallserverdiscordsimple"]',
		'[data-setting="postdiscord"]',
		'[data-textsetting="postserverdiscord"]',
		'[data-setting="webhookrelay"]',
		'[data-setting="enablePointsSystem"]',
		'[data-numbersetting="pointsPerEngagement"]',
		'[data-numbersetting="engagementWindow"]',
		'[data-setting="enablePointsCommand"]',
		'[data-setting="enableLeaderboardCommand"]',
		'[data-setting="enableRewardsCommand"]',
		'[data-setting="autohi"]',
		'[data-setting="relaydonos"]',
		'[data-setting="relayall"]',
		'[data-setting="blockChannelPointRelays"]',
		'[data-textsetting="relaytargets"]',
		'[data-textsetting="relayaccountroles"]',
		'[data-textsetting="blockrelayaccountroles"]',
		'[data-textsetting="botreplyaccountroles"]',
		'[data-setting="nosaid"]',
		'[data-setting="relayhostonly"]',
		'[data-setting="nohostreflections"]',
		'[data-setting="hostFirstSimilarOnly"]',
		'[data-setting="forwardcommands2twitch"]',
		'[data-setting="forwardcommands2kick"]',
		'[data-setting="forwardcommands2youtube"]',
		'[data-setting="limitcharactersstate"]',
		'[data-numbersetting="limitcharacters"]',
		'[data-setting="joke"]',
		'[data-action="tellajoke"]',
		'[data-setting="dice"]',
		'[data-setting="questionKeywords"]',
		'[data-textsetting="questionKeywords"]',
		'[data-setting="customJsEnabled"]',
		'[data-setting="allowExternalGifs"]',
		'[data-setting="hideExternalGifUrl"]',
		'[data-setting="giphy"]',
		'[data-setting="tenor"]',
		'[data-setting="giphy2"]',
		'[data-setting="hidegiphytrigger"]',
		'[data-setting="randomgif"]',
		'[data-textsetting="giphyKey"]',
		'[data-textsetting="tenorKey"]',
		'[data-setting="chatwebhookpost"]',
		'[data-setting="chatwebhookstrict"]',
		'#chatCommands',
		'#timedMessages',
		'[data-setting="dynamictiming"]',
		'[data-setting="botReplyMessageFull"]',
		'#botReplyMessages',
		'[data-setting="midi"]',
		'#midiConfig',
		'#midiCommands'
	],
	"wrapper-global-message-processing-options": [
		'[data-setting="pronounscombined"]',
		'[data-setting="discordmemberships"]',
		'[data-setting="limitedyoutubememberchat"]',
		'[data-setting="limitedtwitchmemberchat"]',
		'[data-setting="addkarma"]',
		'[data-setting="pumpTheNumbers"]'
	],
	"wrapper-global-connections-integrations-options": [
		'[data-textsetting="printerName"]',
		'[data-numbersetting="printerPaperWidth"]',
		'[data-numbersetting="printerLabelHeight"]',
		'[data-numbersetting="printerMarginLeft"]',
		'[data-numbersetting="printerMarginRight"]',
		'[data-numbersetting="printerMarginTop"]',
		'[data-numbersetting="printerMarginBottom"]',
		'[data-numbersetting="printerFeed"]',
		'[data-optionsetting="printerMarginMode"]',
		'[data-setting="sharestreamid"]',
		'[data-setting="disableRelayThrottle"]',
		'[data-setting="disablehost"]',
		'[data-setting="socketserver"]',
		'[data-setting="server2additivedelivery"]',
		'[data-setting="lanonly"]',
		'[data-setting="videostatspoller"]',
		'[data-textsetting="videostatsurl"]',
		'[data-textsetting="videostatspublisher"]',
		'[data-textsetting="videostatsapplication"]',
		'[data-textsetting="videostatskey"]',
		'[data-textsetting="videostatsapikey"]',
		'[data-textsetting="videostatsusername"]',
		'[data-textsetting="videostatspassword"]',
		'[data-numbersetting="videostatsinterval"]',
		'[data-textsetting="videostatslabel"]',
		'[data-setting="streamerbot"]',
		'[data-textsetting="streamerbotendpoint"]',
		'[data-textsetting="streamerbotpassword"]',
		'[data-textsetting="streamerbotactionid"]',
		'[data-setting="tvoverlay"]',
		'[data-textsetting="tvoverlayaddress"]',
		'[data-setting="h2r"]',
		'[data-textsetting="h2rserver"]',
		'[data-setting="post"]',
		'[data-textsetting="postserver"]',
		'[data-setting="postalldiscord"]',
		'[data-textsetting="postallserverdiscord"]',
		'[data-setting="postallserverdiscordsimple"]',
		'[data-setting="postdiscord"]',
		'[data-textsetting="postserverdiscord"]',
		'[data-setting="webhookrelay"]'
	],
	"wrapper-global-message-visibility-options": [
		'[data-setting="hideallreplies"]',
		'[data-setting="firstsourceonly"]',
		'[data-setting="thissourceonly"]',
		'[data-setting="noduplicates"]',
		'[data-setting="ignorealternatives"]',
		'[data-setting="goodwordslist"]',
		'[data-setting="memberchatonly"]',
		'[data-setting="filtercommandscustomtoggle"]',
		'[data-textsetting="filtercommandscustomwords"]',
		'[data-setting="textonlymode"]',
		'[data-setting="emoteonlymode"]'
	],
	"wrapper-global-message-styling-options": [
		'[data-setting="colorofsourcebg"]',
		'[data-setting="randomcolorall"]',
		'[data-numbersetting="totalcolors"]',
		'[data-numbersetting="colorseed"]',
		'[data-setting="nosubcolor"]',
		'[data-textsetting="highlightword"]',
		'[data-textsetting="defaultavatar"]'
	]
};

var BEGINNER_ADVANCED_OPTION_HEADINGS = {
	"wrapper-chat-message-styling-options": ["Text Glow"],
	"wrapper-global-connections-integrations-options": ["Printer control"]
};

var BEGINNER_ADVANCED_OPTION_HEADING_SECTIONS = {
	"wrapper-global-message-visibility-options": ["Message doubling / echos / duplicates / relayed"],
	"wrapper-global-mechanics-options": [
		"Custom JavaScript",
		"Giphy/Tenor support",
		"Trigger webhook URL by a !command",
		"Send fixed messages at intervals",
		"Auto-responder",
		"Trigger MIDI note on command"
	]
};

function markBeginnerAdvancedOptionRow(element, scope) {
	if (!element || !element.closest) return;
	var row = element.closest(".colorInputRow");
	if (!row) row = element.closest(".alphaInput");
	if (!row) row = element.closest(".textInputContainer");
	if (!row) row = element.closest("div");
	if (row && row.classList.contains("textInputContainer") && row.parentElement && row.parentElement.tagName === "DIV" && !row.parentElement.classList.contains("options_group") && !row.parentElement.classList.contains("colorInputRow")) {
		row = row.parentElement;
	}
	if (row && row !== scope) {
		row.classList.add("beginner-advanced-option");
	}
}

function markBeginnerAdvancedOptions() {
	document.querySelectorAll(".beginner-advanced-option").forEach(function(element) {
		element.classList.remove("beginner-advanced-option");
	});

	Object.keys(BEGINNER_ADVANCED_OPTION_SELECTORS).forEach(function(wrapperId) {
		var wrapperInput = document.getElementById(wrapperId);
		var scope = wrapperInput && wrapperInput.closest ? wrapperInput.closest(".wrapper") : null;
		if (!scope) return;

		BEGINNER_ADVANCED_OPTION_SELECTORS[wrapperId].forEach(function(selector) {
			scope.querySelectorAll(selector).forEach(function(element) {
				markBeginnerAdvancedOptionRow(element, scope);
			});
		});

		var headingLabels = BEGINNER_ADVANCED_OPTION_HEADINGS[wrapperId] || [];
		if (headingLabels.length) {
			scope.querySelectorAll("h3").forEach(function(heading) {
				var text = (heading.textContent || "").replace(/\s+/g, " ").trim();
				if (headingLabels.indexOf(text) !== -1) {
					heading.classList.add("beginner-advanced-option");
				}
			});
		}

		var sectionHeadingLabels = BEGINNER_ADVANCED_OPTION_HEADING_SECTIONS[wrapperId] || [];
		if (sectionHeadingLabels.length) {
			scope.querySelectorAll("h3").forEach(function(heading) {
				var text = (heading.textContent || "").replace(/\s+/g, " ").trim();
				if (sectionHeadingLabels.indexOf(text) === -1) return;
				heading.classList.add("beginner-advanced-option");
				var sibling = heading.nextElementSibling;
				while (sibling && sibling.tagName !== "H3") {
					sibling.classList.add("beginner-advanced-option");
					sibling = sibling.nextElementSibling;
				}
			});
		}
	});
}

function markBeginnerAdvancedSections() {
	document.querySelectorAll(".beginner-basic").forEach(function(section) {
		if (section) section.classList.remove("beginner-advanced");
	});
	document.querySelectorAll(".wrapper:not(.beginner-basic)").forEach(function(wrapper) {
		if (wrapper) wrapper.classList.add("beginner-advanced");
	});
	document.querySelectorAll(".link:not(.beginner-basic), .generic_category_title:not(.beginner-basic)").forEach(function(section) {
		section.classList.add("beginner-advanced");
	});
	markBeginnerAdvancedOptions();
}

function applyPopupBeginnerMode(enabled) {
	var modeChanged = document.body.classList.contains("beginner-mode") !== !!enabled;
	markBeginnerAdvancedSections();
	document.body.classList.toggle("beginner-mode", !!enabled);
	applyPopupPanelVisibility();
	if (typeof checkImportantChanges === "function" && popupImportantChangesReady === true) {
		checkImportantChanges();
	}
	if (modeChanged) {
		document.dispatchEvent(new Event("popup-beginner-mode-changed"));
	}
}

function disablePopupBeginnerMode() {
	applyPopupBeginnerMode(false);
	chrome.runtime.sendMessage({
		cmd: "saveSetting",
		type: "setting",
		setting: "beginnerMode",
		value: false
	}, function () {});
}

function sendRuntimeCommandMessage(message, timeout, proxyToBackground) {
    return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
            reject(new Error('Response timeout'));
        }, timeout);

        chrome.runtime.sendMessage(proxyToBackground ? { type: 'toBackground', data: message } : message, response => {
            clearTimeout(timeoutId);
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message || String(chrome.runtime.lastError)));
            } else {
                resolve(response);
            }
        });
    });
}

function isBackgroundProxyError(response) {
    const message = response && response.error ? String(response.error) : "";
    return /background page|background service|communicate with background|open background/i.test(message);
}

async function sendPopupBackgroundCommand(message, timeout = 45000) {
    let directError = null;
    try {
        const directResponse = await sendRuntimeCommandMessage(message, timeout, false);
        if (directResponse && !isBackgroundProxyError(directResponse)) {
            return directResponse;
        }
    } catch (error) {
        directError = error;
    }

    const proxyResponse = await sendRuntimeCommandMessage(message, timeout, true);
    if (!proxyResponse && directError) {
        throw directError;
    }
    return proxyResponse;
}

function collectLLMProviderTestSettings() {
    const override = {
        aiProvider: {
            optionsetting: document.getElementById('aiProvider')?.value || 'ollama'
        }
    };

    [
        'ollamaendpoint', 'ollamamodel', 'chatgptApiKey', 'chatgptmodel',
        'geminiApiKey', 'geminimodel', 'xaiApiKey', 'xaimodel',
        'deepseekApiKey', 'deepseekmodel', 'groqApiKey', 'groqmodel',
        'openrouterApiKey', 'openroutermodel', 'opencodeApiKey', 'customAIEndpoint',
        'customAIModel', 'customAIApiKey', 'bedrockAccessKey',
        'bedrockSecretKey', 'bedrockRegion', 'bedrockmodel',
        'localgemmahost', 'localgemmamodel', 'localqwenmodel',
        'hostedLLMToken', 'hostedLLMEndpoint', 'hostedLLMModel'
    ].forEach(key => {
        const input = document.querySelector(`[data-textsetting='${key}']`);
        if (input) {
            override[key] = { textsetting: input.value.trim() };
        }
    });

    const opencodeModelSelect = document.querySelector("[data-optionsetting='opencodemodel']");
    if (opencodeModelSelect) {
        override.opencodemodel = { optionsetting: opencodeModelSelect.value || "auto" };
    }

    const keepAliveInput = document.querySelector("[data-numbersetting='ollamaKeepAlive']");
    if (keepAliveInput) {
        override.ollamaKeepAlive = { numbersetting: keepAliveInput.value };
    }

    return override;
}

function formatLLMProviderTestError(error) {
    if (!error) {
        return 'Unknown error';
    }
    if (typeof error === 'string') {
        return error;
    }

    const parts = [];
    if (error.provider) {
        parts.push(`Provider: ${error.provider}`);
    }
    if (error.status !== undefined && error.status !== null) {
        parts.push(`Status: ${error.status}`);
    }
    if (error.code) {
        parts.push(`Code: ${error.code}`);
    }
    if (error.missingScope) {
        parts.push(`Missing scope: ${error.missingScope}`);
    }
    if (error.message) {
        parts.push(`Message: ${error.message}`);
    }
    if (error.requestId) {
        parts.push(`Request ID: ${error.requestId}`);
    }
    if (error.organization) {
        parts.push(`OpenAI organization: ${error.organization}`);
    }
    if (error.project) {
        parts.push(`OpenAI project: ${error.project}`);
    }
    if (error.hint) {
        parts.push(`Hint: ${error.hint}`);
    }

    return parts.join('\n') || 'Unknown error';
}

function updateCensorModelHelp() {
    const mode = document.getElementById('censorModel')?.value || 'main';
    const help = document.getElementById('censorModelRequirements');
    if (!help) return;
    help.textContent = mode === 'ibm'
        ? 'English-only. About 41 MB of included model data, loaded on demand. Runs on the CPU; no GPU required. Checks rapid split words from the same identified user.'
        : mode === 'qwen'
            ? 'Requires WebGPU. Downloads and caches the Qwen 0.8B model on first use; download progress appears below. Uses a separate model for censoring.'
            : 'Uses the model and connection settings from Configure LLM Service Provider.';
    const status = document.getElementById('censorModelStatus');
    if (status) status.textContent = '';
}

async function refreshCensorModelStatus() {
    const status = document.getElementById('censorModelStatus');
    if (!status || (!document.getElementById('wrapper-chatbot-Censor-options')?.checked && !document.getElementById('testCensorModel')?.disabled)) return;
    try {
        const response = await sendRuntimeCommandMessage({ cmd: 'getCensorModelStatus' }, 3000, false);
        if (response && response.mode === document.getElementById('censorModel')?.value) status.textContent = response.text || '';
    } catch (_error) {}
}

function getCensorTestTimeout(mode) {
    // Qwen permits 30 minutes to initialize and 5 minutes to generate; IBM permits 2 minutes.
    return mode === 'qwen' ? 2160000 : mode === 'ibm' ? 130000 : 60000;
}

async function testSelectedCensorModel() {
    const button = document.getElementById('testCensorModel');
    const output = document.getElementById('censorTestResult');
    if (!button || !output) return;
    button.disabled = true;
    output.textContent = 'Testing…';
    const mode = document.getElementById('censorModel').value;
    try {
        const response = await sendRuntimeCommandMessage({
            cmd: 'testCensorModel', model: mode,
            text: document.getElementById('censorTestText').value,
            settingsOverride: collectLLMProviderTestSettings()
        }, getCensorTestTimeout(mode), false);
        output.textContent = response?.success ? response.text : 'Unavailable: ' + (response?.error || 'No response. Model loading may still be in progress.');
    } catch (error) {
        output.textContent = 'Unavailable: ' + (error.message || String(error));
    } finally {
        button.disabled = false;
        refreshCensorModelStatus();
    }
}

async function testSelectedLLMProvider() {
    const button = document.getElementById('testSelectedLLMProvider');
    const status = document.getElementById('testSelectedLLMProviderStatus');
    const output = document.getElementById('testSelectedLLMProviderOutput');
    if (!button || !status || !output) {
        return;
    }

    const originalLabel = button.querySelector('span')?.textContent || button.textContent;
    const providerLabel = document.getElementById('aiProvider')?.selectedOptions?.[0]?.textContent || 'selected provider';

    button.disabled = true;
    if (button.querySelector('span')) {
        button.querySelector('span').textContent = 'Testing...';
    } else {
        button.textContent = 'Testing...';
    }
    status.textContent = `Testing ${providerLabel}...`;
    status.style.color = '#bbb';
    output.style.display = 'none';
    output.textContent = '';

    try {
        // Submit once: the generic background-command fallback can repeat a slow request.
        const response = await sendRuntimeCommandMessage({
            cmd: 'testLLMProvider',
            prompt: 'Reply with one short sentence confirming this chatbot connection works.',
            settingsOverride: collectLLMProviderTestSettings()
        }, 60000, false);

        if (response && response.success) {
            status.textContent = 'Connected';
            status.style.color = '#7ad37a';
            output.textContent = response.response || 'The provider replied without any text.';
        } else {
            status.textContent = 'Failed';
            status.style.color = '#ff8a8a';
            output.textContent = formatLLMProviderTestError(response?.error || response?.message || response);
            console.error('[LLM Test] Provider test failed:', response?.error || response?.message || response);
        }
    } catch (error) {
        status.textContent = 'Failed';
        status.style.color = '#ff8a8a';
        output.textContent = error?.message === 'Response timeout' ? 'Connection test timed out.' : (error?.message || String(error));
        console.error('[LLM Test] Provider test threw:', error);
    } finally {
        output.style.display = 'block';
        button.disabled = false;
        if (button.querySelector('span')) {
            button.querySelector('span').textContent = originalLabel;
        } else {
            button.textContent = originalLabel;
        }
    }
}

function isOpenAITTSProvider(provider) {
    provider = (provider || "").toString().toLowerCase();
    return provider === "openai" || provider === "customtts" || provider === "custom" || provider === "localtts" || provider === "local" || provider === "node" || provider === "nodejs" || provider === "connector";
}

// Handle TTS provider visibility
function handleTTSProviderVisibility(provider) {
    showCompactTtsVoices(provider, '');
    // Hide all TTS elements
    ["edgeTTS", "systemTTS", "elevenlabsTTS", "googleTTS", "geminiTTS", "fishTTS", "speechifyTTS", "kokoroTTS", "kittenTTS", "openaiTTS", "piperTTS", "espeakTTS"].forEach(id => {
        document.getElementById(id)?.classList.add("hidden");
    });
    
    // Show element based on selected provider
    if (provider == "edge") {
        document.getElementById("edgeTTS").classList.remove("hidden");
        loadEdgeVoices("");
    } else if (provider == "system") {
        document.getElementById("systemTTS").classList.remove("hidden");
    } else if (provider == "elevenlabs") {
        document.getElementById("elevenlabsTTS").classList.remove("hidden");
    } else if (provider == "google") {
        document.getElementById("googleTTS").classList.remove("hidden");
    } else if (provider == "gemini") {
        document.getElementById("geminiTTS").classList.remove("hidden");
    } else if (provider == "fish") {
        document.getElementById("fishTTS").classList.remove("hidden");
    } else if (provider == "speechify") {
        document.getElementById("speechifyTTS").classList.remove("hidden");
    } else if (provider == "kokoro") {
        document.getElementById("kokoroTTS").classList.remove("hidden");
    } else if (provider == "kitten") {
        document.getElementById("kittenTTS").classList.remove("hidden");
    } else if (isOpenAITTSProvider(provider)) {
        document.getElementById("openaiTTS").classList.remove("hidden");
    } else if (provider == "piper") {
        document.getElementById("piperTTS").classList.remove("hidden");
    } else if (provider == "espeak") {
        document.getElementById("espeakTTS").classList.remove("hidden");
    }
}

// Handle secondary TTS provider visibility
function handleTTSProvider10Visibility(provider) {
    showCompactTtsVoices(provider, '10');
    // Hide all TTS10 elements
    ["edgeTTS10", "systemTTS10", "elevenlabsTTS10", "googleTTS10", "geminiTTS10", "fishTTS10", "speechifyTTS10", "kokoroTTS10", "kittenTTS10", "openaiTTS10", "piperTTS10", "espeakTTS10"].forEach(id => {
        document.getElementById(id)?.classList.add("hidden");
    });
    
    // Show element based on selected provider
    if (provider == "edge") {
        document.getElementById("edgeTTS10").classList.remove("hidden");
        loadEdgeVoices("10");
    } else if (provider == "system") {
        document.getElementById("systemTTS10").classList.remove("hidden");
    } else if (provider == "elevenlabs") {
        document.getElementById("elevenlabsTTS10").classList.remove("hidden");
    } else if (provider == "google") {
        document.getElementById("googleTTS10").classList.remove("hidden");
    } else if (provider == "gemini") {
        document.getElementById("geminiTTS10").classList.remove("hidden");
    } else if (provider == "fish") {
        document.getElementById("fishTTS10").classList.remove("hidden");
    } else if (provider == "speechify") {
        document.getElementById("speechifyTTS10").classList.remove("hidden");
    } else if (provider == "kokoro") {
        document.getElementById("kokoroTTS10").classList.remove("hidden");
    } else if (provider == "kitten") {
        document.getElementById("kittenTTS10").classList.remove("hidden");
    } else if (isOpenAITTSProvider(provider)) {
        document.getElementById("openaiTTS10").classList.remove("hidden");
    } else if (provider == "piper") {
        document.getElementById("piperTTS10").classList.remove("hidden");
    } else if (provider == "espeak") {
        document.getElementById("espeakTTS10").classList.remove("hidden");
    }
}

// Handle featured TTS provider visibility (param2)
function handleTTSProvider2Visibility(provider) {
    showCompactTtsVoices(provider, '2');
    // Hide all TTS2 elements
    ["edgeTTS2", "systemTTS2", "elevenlabsTTS2", "googleTTS2", "geminiTTS2", "fishTTS2", "speechifyTTS2", "kokoroTTS2", "kittenTTS2", "openaiTTS2", "piperTTS2", "espeakTTS2"].forEach(id => {
        document.getElementById(id)?.classList.add("hidden");
    });
    
    // Show element based on selected provider
    if (provider == "edge") {
        document.getElementById("edgeTTS2").classList.remove("hidden");
        loadEdgeVoices("2");
    } else if (provider == "system") {
        document.getElementById("systemTTS2").classList.remove("hidden");
    } else if (provider == "elevenlabs") {
        document.getElementById("elevenlabsTTS2").classList.remove("hidden");
    } else if (provider == "google") {
        document.getElementById("googleTTS2").classList.remove("hidden");
    } else if (provider == "gemini") {
        document.getElementById("geminiTTS2").classList.remove("hidden");
    } else if (provider == "fish") {
        document.getElementById("fishTTS2").classList.remove("hidden");
    } else if (provider == "speechify") {
        document.getElementById("speechifyTTS2").classList.remove("hidden");
    } else if (provider == "kokoro") {
        document.getElementById("kokoroTTS2").classList.remove("hidden");
    } else if (provider == "kitten") {
        document.getElementById("kittenTTS2").classList.remove("hidden");
    } else if (isOpenAITTSProvider(provider)) {
        document.getElementById("openaiTTS2").classList.remove("hidden");
    } else if (provider == "piper") {
        document.getElementById("piperTTS2").classList.remove("hidden");
    } else if (provider == "espeak") {
        document.getElementById("espeakTTS2").classList.remove("hidden");
    }
}

// Handle Flow Actions TTS provider visibility (param18)
function handleTTSProvider18Visibility(provider) {
    showCompactTtsVoices(provider, '18');
    // Hide all TTS18 elements
    ["edgeTTS18", "systemTTS18", "elevenlabsTTS18", "googleTTS18", "geminiTTS18", "fishTTS18", "speechifyTTS18", "kokoroTTS18", "kittenTTS18", "openaiTTS18", "piperTTS18", "espeakTTS18"].forEach(id => {
        document.getElementById(id)?.classList.add("hidden");
    });

    // Show element based on selected provider
    if (provider == "edge") {
        document.getElementById("edgeTTS18").classList.remove("hidden");
        loadEdgeVoices("18");
    } else if (provider == "system") {
        document.getElementById("systemTTS18")?.classList.remove("hidden");
    } else if (provider == "elevenlabs") {
        document.getElementById("elevenlabsTTS18")?.classList.remove("hidden");
    } else if (provider == "google") {
        document.getElementById("googleTTS18")?.classList.remove("hidden");
    } else if (provider == "gemini") {
        document.getElementById("geminiTTS18")?.classList.remove("hidden");
    } else if (provider == "fish") {
        document.getElementById("fishTTS18").classList.remove("hidden");
    } else if (provider == "speechify") {
        document.getElementById("speechifyTTS18")?.classList.remove("hidden");
    } else if (provider == "kokoro") {
        document.getElementById("kokoroTTS18")?.classList.remove("hidden");
    } else if (provider == "kitten") {
        document.getElementById("kittenTTS18")?.classList.remove("hidden");
    } else if (isOpenAITTSProvider(provider)) {
        document.getElementById("openaiTTS18")?.classList.remove("hidden");
    } else if (provider == "piper") {
        document.getElementById("piperTTS18")?.classList.remove("hidden");
    } else if (provider == "espeak") {
        document.getElementById("espeakTTS18")?.classList.remove("hidden");
    }
}

// Handle the deprecated sentiment setting
function handleDeprecatedSentiment() {
    try {
        var ele1 = document.querySelector("input[data-param1='badkarma']");
        if (ele1 && !ele1.checked) {
            ele1.checked = true;
            updateSettings(ele1, true);
        }
        chrome.runtime.sendMessage({cmd: "saveSetting", type: "setting", setting: "sentiment", "value": false}, function (response) {});
    } catch(e) {
        console.error(e);
    }
}

function compareVersions(a, b) { // https://stackoverflow.com/a/6832706
    if (a === b) {
       return 0;
    }

    var a_components = a.split(".");
    var b_components = b.split(".");

    var len = Math.min(a_components.length, b_components.length);

    // loop while the components are equal
    for (var i = 0; i < len; i++) {
        // A bigger than B
        if (parseInt(a_components[i]) > parseInt(b_components[i])) {
            return 1;
        }

        // B bigger than A
        if (parseInt(a_components[i]) < parseInt(b_components[i])) {
            return -1;
        }
    }

    // If one's a prefix of the other, the longer one is greater.
    if (a_components.length > b_components.length) {
        return 1;
    }

    if (a_components.length < b_components.length) {
        return -1;
    }

    // Otherwise they are the same.
    return 0;
}

var Beta = false;
var cachedManifestData = null; // Store the last successful manifest data

async function checkVersion() {
    const WEBSTORE_ID = "cppibjhfemifednoimlblfcmjgfhfjeg"; // our webstore ID
    
    if (chrome.runtime.id === WEBSTORE_ID) { // don't show version info if the webstore version
        document.getElementById("newVersion").classList.remove('show');
        document.getElementById("newVersion").innerHTML = "";
        return;
    }
    
    try {
        const manifestData = chrome.runtime.getManifest();
        
        // Try to load cached manifest from localStorage on startup
        if (!cachedManifestData) {
            try {
                const storedManifest = localStorage.getItem('cachedManifestData');
                if (storedManifest) {
                    cachedManifestData = JSON.parse(storedManifest);
                    console.log("Loaded cached manifest data from localStorage");
                }
            } catch (e) {
                console.error("Error loading cached manifest:", e);
                localStorage.removeItem('cachedManifestData'); // Clear invalid cache
            }
        }
        
        // Try to fetch the latest manifest
        fetch('https://socialstream.ninja/manifest.json')
        .then(response => {
            if (!response.ok) {
                throw new Error(`GitHub API returned ${response.status}: ${response.statusText}`);
            }
            return response.json();
        })
        .then(data => {
            // Cache the successfully fetched manifest
            cachedManifestData = data;
            localStorage.setItem('cachedManifestData', JSON.stringify(data));
            processManifestData(data, manifestData);
        })
        .catch(error => {
            console.warn("Error fetching manifest:", error.message);
            
            // Use the cached data if fetch failed
            if (cachedManifestData) {
                console.log("Using cached manifest data");
                processManifestData(cachedManifestData, manifestData);
                
                // Add a note that we're using cached data
                const versionElement = document.getElementById("newVersion");
                if (versionElement.classList.contains('show')) {
                    versionElement.insertAdjacentHTML('beforeend', `<small class="cache-note" style="display:block;opacity:0.7"><br>⚠️ Using cached version info - couldn't check for updates</small>`);
                } else {
                    versionElement.classList.add('show');
                    versionElement.innerHTML = `<small class="cache-note" style="display:block;opacity:0.7">⚠️ Couldn't check for new versions - using cached data</small>`;
                }
            } else {
                // No cache available - show error
                document.getElementById("newVersion").classList.add('show');
                document.getElementById("newVersion").innerHTML = `<small class="error-note" style="display:block;color:#f44336">⚠️ Couldn't check for updates: ${error.message}</small>`;
                console.warn("No cached manifest data available");
            }
        });
    } catch(e) {
        console.error("Version check error:", e);
        document.getElementById("newVersion").classList.add('show');
        document.getElementById("newVersion").innerHTML = `<small class="error-note" style="display:block;color:#f44336">⚠️ Error checking version: ${escapeHtml(e.message)}</small>`;
    }
}

async function showExtensionChangeLog(event) {
    const panel = event.currentTarget;
    if (!panel.open || panel.dataset.loading) return;
    const status = panel.querySelector('[role="status"]');
    const list = panel.querySelector('ul');
    const cacheKey = 'extensionMainCommits';
    const freshFor = 6 * 60 * 60 * 1000;
    let saved;
    let retryAt = 0;
    try {
        retryAt = Number(localStorage.getItem(cacheKey + 'RetryAt'));
        const data = JSON.parse(localStorage.getItem(cacheKey));
        if (data && Number.isFinite(data.updated) && Array.isArray(data.titles) &&
            data.titles.length && data.titles.length <= 10 && data.titles.every(title => typeof title === 'string')) {
            saved = data;
        }
    } catch (e) {}

    function displayTitles() {
        list.textContent = '';
        for (const title of saved.titles) {
            const item = document.createElement('li');
            item.textContent = title;
            list.appendChild(item);
        }
        status.textContent = 'Last updated ' + new Date(saved.updated).toLocaleString();
    }

    if (saved) {
        displayTitles();
        if (Date.now() - saved.updated < freshFor) return;
    }
    if (Date.now() < retryAt) {
        status.textContent = saved ? 'Showing saved commits from ' + new Date(saved.updated).toLocaleString() : 'GitHub is temporarily unavailable.';
        return;
    }

    panel.dataset.loading = 'true';
    if (!saved) status.textContent = 'Loading recent commits...';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
        const response = await fetch('https://api.github.com/repos/steveseguin/social_stream/commits?sha=main&per_page=10', {
            credentials: 'omit', signal: controller.signal
        });
        if (!response.ok) {
            if (response.status === 403 || response.status === 429) {
                let waitUntil = Date.now() + Math.max(60, Number(response.headers.get('Retry-After')) || 0) * 1000;
                if (response.headers.get('X-RateLimit-Remaining') === '0') {
                    waitUntil = Math.max(waitUntil, Number(response.headers.get('X-RateLimit-Reset')) * 1000 || 0);
                }
                try { localStorage.setItem(cacheKey + 'RetryAt', String(waitUntil)); } catch (e) {}
            }
            throw new Error('GitHub returned ' + response.status);
        }
        const commits = await response.json();
        const titles = commits.slice(0, 10).map(entry => entry.commit.message.split('\n')[0].trim());
        if (!titles.length || titles.some(title => !title)) throw new Error('Missing commit titles');
        saved = { updated: Date.now(), titles };
        displayTitles();
        try { localStorage.setItem(cacheKey, JSON.stringify(saved)); } catch (e) {}
    } catch (e) {
        status.textContent = saved ? 'Showing saved commits from ' + new Date(saved.updated).toLocaleString() : 'Could not load recent commits.';
    } finally {
        clearTimeout(timeout);
        delete panel.dataset.loading;
    }
}

// Function to process the manifest data (extracted to avoid code duplication)
function processManifestData(data, manifestData) {
    if (!data || !("version" in data)) {
        console.error("Invalid manifest data:", data);
        document.getElementById("newVersion").classList.add('show');
        document.getElementById("newVersion").innerHTML = `<small class="error-note" style="display:block;color:#f44336">⚠️ Invalid manifest data received</small>`;
        return;
    }
    
    try {
        if (manifestData && (compareVersions(manifestData.version, data.version) == -1)) {
            document.getElementById("newVersion").classList.add('show');
            document.getElementById("newVersion").innerHTML = `There's a <a target='_blank' class='downloadLink' title="Download the latest version as a zip" href='https://github.com/steveseguin/social_stream/archive/refs/heads/main.zip'>new version available 💾</a><p class="installed"><span>Installed: ${escapeHtml(manifestData.version)}</span><span>Available: ${escapeHtml(data.version)}</span></p>
                <details id="extensionChangeLog"><summary>Change log</summary>
                    <small role="status"></small><ul></ul>
                    <a href="https://github.com/steveseguin/social_stream/commits/main" target="_blank" rel="noopener">View history on GitHub</a>
                </details>`;
            document.getElementById('extensionChangeLog').addEventListener('toggle', showExtensionChangeLog);
        } else if (manifestData && (compareVersions(manifestData.version, data.version) == 1)) { // beta
            document.getElementById("newVersion").classList.add('show');
            document.getElementById("newVersion").innerHTML = `You're using a BETA version. Thank you!<small><br><br>ℹ️ Note: The below overlay links point to their newest beta versions</small>`;
            Beta = true;
            if (Beta) {
                if (baseURL == "https://socialstream.ninja/") {
                    baseURL = "https://beta.socialstream.ninja/";
                    updateStudioLinks();
                    if (lastResponse) {
                        update(lastResponse, false);
                    }
                }
            }
        } else {
            document.getElementById("newVersion").classList.remove('show');
            document.getElementById("newVersion").innerHTML = "";
        }
        
        collectSourcesFromManifest(manifestData);
    } catch (e) {
        console.error("Error processing manifest data:", e);
        document.getElementById("newVersion").classList.add('show');
        document.getElementById("newVersion").innerHTML = `<small class="error-note" style="display:block;color:#f44336">⚠️ Error processing version info: ${escapeHtml(e.message)}</small>`;
    }
}

// Important Changes Notification System
var popupImportantChangesReady = false;
const importantChanges = [];
popupImportantChangesReady = true;

function shouldShowBeginnerChromeVideoGuide() {
    try {
        return !ssapp && typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getManifest === "function" && !!chrome.runtime.getManifest();
    } catch (e) {
        return false;
    }
}

function renderBeginnerWelcomeBanner(container) {
    container = container || document.getElementById("importantChanges");
    if (!container) return;

    const videoGuideText = shouldShowBeginnerChromeVideoGuide()
        ? getTranslation("beginner-video-guide", ` If stuck getting started, check out this <a href="https://www.youtube.com/watch?v=Zql6Q5H2Eqw" target="_blank" rel="noopener noreferrer">video guide</a>.`)
        : "";

    container.classList.add('show', 'beginner-welcome');
    container.innerHTML = `
        <div class="beginner-welcome-card">
            <strong data-translate="welcome-to-social-stream-ninja">${getTranslation("welcome-to-social-stream-ninja", "Welcome to Social Stream Ninja")}</strong>
            <small><span data-translate="beginner-mode-description">${getTranslation("beginner-mode-description", "You are in beginner mode, so only the most common setup options are shown.")}</span>${videoGuideText ? `<span data-translate="beginner-video-guide">${videoGuideText}</span>` : ""}</small>
            <button type="button" id="beginnerWelcomeAdvanced" data-translate="switch-to-full-mode">${getTranslation("switch-to-full-mode", "Switch to full mode")}</button>
        </div>
    `;

    const advancedButton = document.getElementById("beginnerWelcomeAdvanced");
    if (advancedButton) {
        advancedButton.addEventListener('click', function() {
            disablePopupBeginnerMode();
        });
    }
}

function checkImportantChanges() {
    const container = document.getElementById("importantChanges");
    if (!container) return;

    // Get current extension version
    let currentVersion = "0.0.0";
    try {
        const manifestData = chrome.runtime.getManifest();
        if (manifestData && manifestData.version) {
            currentVersion = manifestData.version;
        }
    } catch (e) {
        console.error("Error getting extension version:", e);
        return; // Can't determine version, don't show notifications
    }

    // Get dismissed changes from localStorage
    let dismissedChanges = [];
    try {
        const stored = localStorage.getItem('dismissedImportantChanges');
        if (stored) {
            dismissedChanges = JSON.parse(stored);
        }
    } catch (e) {
        console.error("Error loading dismissed changes:", e);
    }

    // Filter changes: not dismissed AND user's version >= minVersion
    const activeChanges = importantChanges.filter(change => {
        if (dismissedChanges.includes(change.id)) return false;
        if (change.minVersion && compareVersions(currentVersion, change.minVersion) < 0) return false;
        return true;
    });

    if (activeChanges.length === 0) {
        if (document.body.classList.contains("beginner-mode")) {
            renderBeginnerWelcomeBanner(container);
            return;
        }
        container.classList.remove('show', 'beginner-welcome');
        container.innerHTML = '';
        return;
    }

    // Build notification HTML (dismiss button now at bottom right)
    let html = '';
    activeChanges.forEach(change => {
        html += `
            <div class="important-change" data-change-id="${change.id}">
                <strong>${change.title}</strong><br>
                <small>${change.message}</small><br>
                <a href="#" class="change-action-link" data-target-section="${change.targetSection}" data-target-setting="${change.targetSetting}">${change.actionText}</a>
                <button class="dismiss-btn" data-change-id="${change.id}" title="Dismiss">&times;</button>
            </div>
        `;
    });

    container.innerHTML = html;
    container.classList.remove('beginner-welcome');
    container.classList.add('show');

    // Add event listeners for dismiss buttons
    container.querySelectorAll('.dismiss-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const changeId = this.dataset.changeId;
            dismissImportantChange(changeId);
        });
    });

    // Add event listeners for action links
    container.querySelectorAll('.change-action-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetSection = this.dataset.targetSection;
            const targetSetting = this.dataset.targetSetting;
            scrollToSetting(targetSection, targetSetting);
        });
    });
}

function dismissImportantChange(changeId) {
    let dismissedChanges = [];
    try {
        const stored = localStorage.getItem('dismissedImportantChanges');
        if (stored) {
            dismissedChanges = JSON.parse(stored);
        }
    } catch (e) {
        console.error("Error loading dismissed changes:", e);
    }

    if (!dismissedChanges.includes(changeId)) {
        dismissedChanges.push(changeId);
        localStorage.setItem('dismissedImportantChanges', JSON.stringify(dismissedChanges));
    }

    // Re-check to update the display
    checkImportantChanges();
}

function scrollToSetting(targetSection, targetSetting) {
    // Find the collapsible section
    const sectionCheckbox = document.getElementById(targetSection);
    if (sectionCheckbox) {
        // Expand the collapsible if collapsed
        sectionCheckbox.checked = true;
    }

    // Find the setting element
    const settingElement = document.querySelector(`[data-setting="${targetSetting}"]`);
    if (settingElement) {
        revealPopupFeature(settingElement);
        // Scroll to the setting
        settingElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Add a brief highlight effect
        const parentDiv = settingElement.closest('div');
        if (parentDiv) {
            parentDiv.style.transition = 'background-color 0.3s';
            parentDiv.style.backgroundColor = 'rgba(255, 193, 7, 0.3)';
            setTimeout(() => {
                parentDiv.style.backgroundColor = '';
            }, 2000);
        }
    }
}

// Language parameter handling removed - use the translation dropdown instead


function setupDesktopChatButton(enabled) {
	const row = document.getElementById("desktop-chat");
	if (!row) return;
	const button = row.querySelector("button");
	const status = row.querySelector('[role="status"]');
	row.hidden = !enabled;
	if (!enabled || button.desktopPort) return;
	chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
		const tab = tabs && tabs[0];
		if (chrome.runtime.lastError || !tab || !/^https?:/.test(tab.url)) {
			row.hidden = true;
			return;
		}
		if (row.hidden || button.desktopPort) return;
		const port = chrome.runtime.connect({ name: "ssn-desktop-chat" });
		button.desktopPort = port;
		let active = false;
		button.disabled = true;
		port.onMessage.addListener(function (state) {
			active = state.active;
			button.disabled = false;
			button.textContent = active ? "Stop sending this tab" : "Send this tab to SSN Desktop";
			status.textContent = state.status || "";
		});
		port.onDisconnect.addListener(function () {
			chrome.runtime.lastError;
			button.desktopPort = null;
			button.disabled = true;
			status.textContent = "Reopen the extension to connect.";
		});
		button.onclick = function () {
			button.disabled = true;
			port.postMessage({ action: active ? "stop" : "start", tabId: tab.id });
		};
		port.postMessage({ action: "status", tabId: tab.id });
	});
}

var baseURL = "https://socialstream.ninja/";

function getSourceModeBase(value) {
	if (!value) return "";
	try {
		const parsed = new URL(value);
		if (!["http:", "https:", "file:", "chrome-extension:", "moz-extension:"].includes(parsed.protocol)) return "";
		return value;
	} catch (e) {
		return "";
	}
}

function normalizeGeneratedLinkBase(value) {
	if (!value || typeof value !== "string") return "";
	try {
		const parsed = new URL(value);
		const allowedHosts = new Set(["socialstream.ninja", "beta.socialstream.ninja"]);
		if (parsed.protocol !== "https:" || !allowedHosts.has(parsed.hostname.toLowerCase())) return "";
		return `${parsed.protocol}//${parsed.host}/`;
	} catch (e) {
		return "";
	}
}

/**
 * Keep SSApp history under the app's file:// top-level page. Chromium partitions storage
 * for the remotely loaded popup/background frames by their top-level site, so a separate
 * BrowserWindow cannot see that IndexedDB even when it loads the same remote URL.
 */
function isSsappUnlimitedDBSettingEnabled(value) {
	return value === true || !!(value && typeof value === "object" && value.setting === true);
}

function readSsappUnlimitedDBSetting() {
	const checkboxValue = () => {
		const input = document.querySelector('[data-setting="unlimitedDB"]');
		return !!(input && input.checked);
	};

	if (popupStartupSettingsHydrated) return Promise.resolve(checkboxValue());
	if (typeof chrome === "undefined" || !chrome.runtime || typeof chrome.runtime.sendMessage !== "function") {
		return Promise.resolve(checkboxValue());
	}

	return new Promise(resolve => {
		let settled = false;
		let timeout = null;
		const finish = value => {
			if (settled) return;
			settled = true;
			if (timeout !== null) clearTimeout(timeout);
			resolve(value);
		};
		timeout = setTimeout(() => finish(checkboxValue()), 3500);

		try {
			chrome.runtime.sendMessage({ cmd: "getSettings" }, response => {
				if (chrome.runtime.lastError || !response || !response.settings) {
					finish(checkboxValue());
					return;
				}
				finish(isSsappUnlimitedDBSettingEnabled(response.settings.unlimitedDB));
			});
		} catch (error) {
			finish(checkboxValue());
		}
	});
}

function setupSsappChatHistoryPanel() {
	const historyLink = document.getElementById("chathistory");
	if (!historyLink) return;

	const configureHistoryLink = () => {
		const currentHistoryLink = document.getElementById("chathistory");
		if (!currentHistoryLink) return;
		currentHistoryLink.href = "#";
		currentHistoryLink.target = "_self";
	};
	configureHistoryLink();

	const databaseSettingsRow = document.getElementById("databaseSettingsRow");
	if (databaseSettingsRow && !databaseSettingsRow.__ssappHistoryLinkObserver) {
		databaseSettingsRow.__ssappHistoryLinkObserver = new MutationObserver(configureHistoryLink);
		databaseSettingsRow.__ssappHistoryLinkObserver.observe(databaseSettingsRow, { childList: true, subtree: true });
	}

	document.addEventListener("click", async event => {
		const clickedLink = event.target && event.target.closest ? event.target.closest("#chathistory") : null;
		if (!clickedLink) return;
		event.preventDefault();
		if (clickedLink.getAttribute("aria-busy") === "true") return;
		clickedLink.setAttribute("aria-busy", "true");
		try {
			const unlimited = await readSsappUnlimitedDBSetting();
			try {
				await ipcRenderer.invoke("history:open", unlimited);
			} catch (error) {
				// Only older desktop builds need the Settings database.
				if (!String(error.message).includes("No handler registered")) throw error;
				const { createHistoryUrl } = await import("./shared/history-snapshot.js");
				const blobUrl = await createHistoryUrl(location.href, unlimited);
				let registered = false;
				try { registered = await ipcRenderer.invoke("history:register", blobUrl + "#ssapp-history"); } catch (_) {}
				window.open(registered ? blobUrl + "#ssapp-history" : blobUrl, "_blank");
			}
		} catch (error) {
			console.error("Unable to open the SSApp chat history:", error);
			window.alert(error && error.message ? error.message : "Unable to open the local message database.");
		} finally {
			clickedLink.removeAttribute("aria-busy");
		}
	});
}

// First check if we're on a beta URL (either subdomain or path)
if (location.href.includes("/beta/") || location.hostname === "beta.socialstream.ninja"){
    Beta = true;
    baseURL = "https://beta.socialstream.ninja/";
}

if (sourcemode){
	baseURL = sourcemode;
} else if (devmode) {
    if (location.protocol === "file:") {
        baseURL = location.href.substring(0, location.href.lastIndexOf('/') + 1);
    } else {
        baseURL = "file:///C:/Users/steve/Code/social_stream/";
    }
} else if (location.hostname === "cache.socialstream.ninja") {
    baseURL = Beta ? "https://beta.socialstream.ninja/" : "https://socialstream.ninja/";
} else if (location.protocol !== "chrome-extension:" && location.protocol !== "moz-extension:" && !Beta) {
    // Installed extensions share hosted overlay URLs.
    baseURL = `${location.protocol}//${location.host}/`;
}

const generatedLinkBaseOverride = normalizeGeneratedLinkBase(urlParams.get("generatedlinkbase"));
if (generatedLinkBaseOverride) {
	baseURL = generatedLinkBaseOverride;
}

function streamInfoLinkOptions() {
	const params = new URLSearchParams();
	const dock = document.getElementById("dock");
	const current = new URL(dock?.raw || document.getElementById("docklink").href, baseURL);
	["server2", "server3", "localserver", "localserverport"].forEach(name => {
		if (current.searchParams.has(name)) params.set(name, current.searchParams.get(name));
	});
	return { base: baseURL, params: params.toString() };
}
window.addEventListener("message", event => {
	if (parent !== window && event.source === parent && event.data?.streamInfoLink && event.ports[0]) {
		event.ports[0].postMessage(streamInfoLinkOptions());
	}
});
document.getElementById("open-stream-info")?.addEventListener("click", () => {
	if (parent !== window) return parent.postMessage({ openStreamInfo: true }, "*");
	const link = new URL(chrome.runtime.getURL("stream-info.html"));
	const options = streamInfoLinkOptions();
	link.search = options.params;
	if (Beta) link.searchParams.set("beta", "1");
	chrome.tabs.create({ url: link.href });
});

// Studio and gallery links follow the overlay host so beta users can see new presets.
function openGalleryWithSession(event) {
	var link = event.currentTarget;
	if (event.button > 1 || !lastResponse || !lastResponse.streamID) return;
	var url = new URL(link.href);
	if (url.origin !== "https://socialstream.ninja" && url.origin !== "https://beta.socialstream.ninja") return;
	if (["/overlays/", "/overlays/index.html", "/docs/overlay-gallery.html"].indexOf(url.pathname) < 0) return;
	var publicUrl = url.href;
	var fragment = new URLSearchParams(url.hash.slice(1));
	fragment.set("session", lastResponse.streamID);
	if (lastResponse.password) fragment.set("password", lastResponse.password);
	url.hash = fragment.toString();
	// Let the browser open the link normally. Hover and Copy link address use the public URL.
	link.href = url.href;
	setTimeout(function () { if (link.href === url.href) link.href = publicUrl; }, 0);
}

function updateStudioLinks() {
	var betaStudio = baseURL.indexOf("https://beta.socialstream.ninja/") === 0;
	var links = document.querySelectorAll('.misc-links a[href*="socialstream.ninja/overlays/"], a.studio-link, #overlay-gallery-link, #chat-browse, #footer-overlay-gallery-link, ' +
		'a[href*="socialstream.ninja/tts-compare.html"], a[href*="socialstream.ninja/docs/local-tts.html"]');
	for (var i = 0; i < links.length; i++) {
		var link = links[i];
		if (link.origin !== "https://socialstream.ninja" && link.origin !== "https://beta.socialstream.ninja") continue;
		link.hostname = betaStudio ? "beta.socialstream.ninja" : "socialstream.ninja";
		if (link.pathname === "/tts-compare.html" || link.pathname === "/docs/local-tts.html") continue;
		if (link.pathname === "/overlays/" || link.pathname === "/overlays/index.html") {
			link.pathname = betaStudio ? "/overlays/index.html" : "/overlays/";
		}
		link.addEventListener("click", openGalleryWithSession);
		link.addEventListener("auxclick", openGalleryWithSession);
	}
}
updateStudioLinks();




function updateURL(param, href) {
    href = href.replace("??", "?");
    var arr = href.split('?');
    var newurl;
    if (arr.length > 1 && arr[1] !== '') {
        newurl = href + '&' + param;
    } else {
        newurl = href + '?' + param;
    }
    newurl = newurl.replace("?&", "?");
    return newurl;
}

function removeQueryParamWithValue(url, paramWithValue) {
    if (typeof url !== "string") {
        url = url ? String(url) : "";
    }
    if (!url) {
        return "";
    }
    let [baseUrl, queryString] = url.split('?');
    if (!queryString) {
        return url;
    }
    let [param, value] = paramWithValue.includes('=') ? paramWithValue.split('=') : [paramWithValue, null];
    let queryParams = queryString.split('&');
    queryParams = queryParams.filter(qp => {
        let [key, val] = qp.split('=');
        return !(key === param && (value === null || val === value));
    });
    let modifiedQueryString = queryParams.join('&');
    let modifiedUrl = baseUrl + (modifiedQueryString ? '?' + modifiedQueryString : '');
    return modifiedUrl;
}

function cleanURL(url) {
    return url.replace("&&", "&").replace("?&", "?");
}

function getTargetMap() {
    return {
        'dock': 1,
        'chatoverlaytemplate': 30,
        'overlay': 2,
        'emoteswall': 3,
        'hypemeter': 4,
        'waitlist': 5,
        'ticker': 6,
        'wordcloud': 7,
        'custom-gif-commands': 9,
        'chatbot': 10,
        'cohost': 11,
        'aioverlay': 28,
        'tipjar': 12,
        'credits': 13,
        'giveaway': 14,
		'leaderboard': 19,
		'games': 20,
        'privatechatbot': 15,
		'poll': 16,
		'eventsdashboard': 17,
		'flowactions': 18,
		'scoreboard': 21,
		'spotify': 22,
        'map': 23,
        'meta': 24,
        'multialerts': 25,
        'timer': 26,
		'reactions': 27,
        'hypetrain': 29,
        'aiprompt': 31,
        'aievent': 32,
        'stickeroverlay': 33,
        'captions': 34,
        'captionsoverlay': 35,
    };
}

function showPopupToast(level, title, message) {
    const normalizedLevel = ['error', 'warning', 'info', 'success'].includes(level) ? level : 'info';
    try {
        if (typeof Toast !== 'undefined' && typeof Toast[normalizedLevel] === 'function') {
            Toast[normalizedLevel](title, message);
            return true;
        }
    } catch (_) {}
    try {
        if (window.parent && window.parent !== window && window.parent.Toast && typeof window.parent.Toast[normalizedLevel] === 'function') {
            window.parent.Toast[normalizedLevel](title, message);
            return true;
        }
    } catch (_) {}
    return false;
}

function updateFirstTimerUiState() {
    const disableDb = document.querySelector("input[data-setting='disableDB']");
    const firstTimers = document.querySelector("input[data-setting='firsttimers']");
    const dockBeep = document.querySelector("input[data-param1='beepfirsttime']");
    const dockWarning = document.getElementById("firstTimerDockBeepWarning");
    const returningHighlight = document.querySelector("input[data-param1='returninghighlight']");
    const returningBadge = document.querySelector("input[data-setting='returningbadge']");

    const databaseDisabled = !!(disableDb && disableDb.checked);
    const trackingEnabled = !!(firstTimers && firstTimers.checked);
    const dockBeepEnabled = !!(dockBeep && dockBeep.checked);
    const needsTracking = !trackingEnabled || databaseDisabled;

    document.getElementById("enableReturningHighlightRequirements").hidden = !databaseDisabled || !returningHighlight.checked;
    document.getElementById("enableReturningBadgeHistory").hidden = !databaseDisabled || !returningBadge.checked;
    document.getElementById("returningAfterDockRow").hidden = databaseDisabled || !returningHighlight.checked;
    document.getElementById("returningAfterBadgeRow").hidden = databaseDisabled || !returningBadge.checked;
    if (dockWarning) {
        dockWarning.style.display = dockBeepEnabled && needsTracking ? "inline" : "none";
    }
}

function enableFirstTimerDatabase(sync) {
    const disableDb = document.querySelector("input[data-setting='disableDB']");
    if (disableDb && disableDb.checked) {
        disableDb.checked = false;
        updateSettings(disableDb, sync);
        showPopupToast("info", "Chat history", "Local message database enabled.");
    }
    updateFirstTimerUiState();
}

function ensureFirstTimerTrackingForBeep(sync) {
    if (!sync) {
        updateFirstTimerUiState();
        return true;
    }

    const firstTimers = document.querySelector("input[data-setting='firsttimers']");
    if (firstTimers && !firstTimers.checked) {
        firstTimers.checked = true;
        updateSettings(firstTimers, sync);
    }

    enableFirstTimerDatabase(sync);
    updateFirstTimerUiState();
    return true;
}

function setupFirstTimerControls() {
    document.querySelectorAll("#enableFirstTimerDockRequirements, #enableReturningHighlightRequirements, #enableReturningBadgeHistory").forEach(function (enableRequirements) {
        enableRequirements.onclick = function (event) {
            event.preventDefault();
            if (enableRequirements.id === "enableFirstTimerDockRequirements") ensureFirstTimerTrackingForBeep(true);
            else enableFirstTimerDatabase(true);
        };
    });

    const showDatabaseSetting = document.getElementById("showFirstTimerDockDatabaseSetting");
    if (showDatabaseSetting) {
        showDatabaseSetting.onclick = function (event) {
            event.preventDefault();
            scrollToSetting("wrapper-chat-history-options", "disableDB");
        };
    }

    updateFirstTimerUiState();
}

function syncDuplicateParamCheckboxes(ele, paramType, paramValue) {
    document.querySelectorAll(`input[data-${paramType}]`).forEach(function(peer) {
        if (peer !== ele && peer.dataset[paramType] === paramValue) {
            peer.checked = ele.checked;
        }
    });
}

function syncDuplicateParamValues(ele, paramType, paramValue) {
    document.querySelectorAll(`[data-${paramType}]`).forEach(function(peer) {
        if (peer !== ele && peer.dataset[paramType] === paramValue && 'value' in peer) {
            peer.value = ele.value;
            if (peer.dataset.rangeDisplay) {
                updateRangeDisplay(peer);
            }
        }
    });
}

function saveParamCheckboxState(ele, paramType, paramValue, checked) {
    chrome.runtime.sendMessage({
        cmd: "saveSetting",
        type: paramType,
        target: ele.dataset.target || null,
        setting: paramValue,
        value: checked
    }, function (response) {});
}

function handleElementParam(ele, targetId, paramType, sync, value = null) {
    const paramAttr = `data-${paramType}`;
    const paramValue = ele.dataset[paramType]; // e.g., 'scale=0.77' or 'darkmode'
    if (!paramValue) return false;

    const targetElement = document.getElementById(targetId);
    if (!targetElement) return false;

    const paramNum = paramType.match(/\d+$/) ? paramType.match(/\d+$/)[0] : '';
    const parts = paramValue.split('=');
    const keyOnly = parts[0]; // e.g., 'scale' or 'darkmode'
    const valueInAttr = parts.length > 1 ? parts[1] : undefined; // e.g., '0.77' or undefined
    const effectiveKey = normalizeParamKey(keyOnly);
    const isDockChroma = paramType === 'param1' && effectiveKey === 'chroma';
    if (targetId === 'reactions' && keyOnly === 'minlikes' && ele.checked) {
        const input = document.getElementById('reactions-minlikes');
        input.value = validReactionMinimum(input, input.value);
    }
    if (targetId === 'reactions') syncReactionStylePreview();

    syncDuplicateParamCheckboxes(ele, paramType, paramValue);
    if (ele.id === "ttsDuck") {
        const controls = document.getElementById("ttsDuckControls");
        controls.hidden = !ele.checked;
        controls.querySelectorAll("select").forEach(select => handleOptionParam(select, "dock", "optionparam1", false));
    }

    if (ele.checked) {
        // Remove any existing instance of this parameter based on the key part
        targetElement.raw = removeQueryParamWithValue(targetElement.raw, effectiveKey);

        if (valueInAttr !== undefined) {
            // If the value is embedded in the data attribute (like 'scale=0.77'), use the full paramValue
            if (keyOnly === 'chromaalpha') {
                targetElement.raw = updateURL(`${effectiveKey}=${valueInAttr}`, targetElement.raw);
            } else {
                targetElement.raw = updateURL(paramValue, targetElement.raw);
            }
        } else {
			 // Determine the correct suffix for associated input attributes.
			// Only numbersetting strips the '1' (e.g., "data-numbersetting" not "data-numbersetting1")
			// textparam and optionparam keep the number (e.g., "data-textparam1", "data-optionparam1")
			const numberSettingSuffix = paramNum === '1' ? '' : paramNum;
			const otherSuffix = paramNum || '';

			const numberSettingSelector = `[data-numbersetting${numberSettingSuffix}='${keyOnly}']`;
			const optionSettingSelector = `[data-optionparam${otherSuffix}='${keyOnly}']`;
			const textSettingSelector = `[data-textparam${otherSuffix}='${keyOnly}']`;

			// Query for each type and take the first one found.
			const associatedNumberInput = document.querySelector(numberSettingSelector);
			const associatedOptionInput = document.querySelector(optionSettingSelector);
			const associatedTextInput = document.querySelector(textSettingSelector);

			const associatedInput = associatedNumberInput || associatedOptionInput || associatedTextInput;

            // Check if this is a select element with language/voice options
            if (associatedInput && associatedInput.tagName === 'SELECT' && associatedInput.selectedOptions.length > 0) {
                const selectedOption = associatedInput.selectedOptions[0];
                
                // Check if this is a language dropdown with voice data
                if (selectedOption.hasAttribute('data-lang') && selectedOption.value && selectedOption.value.includes('=')) {
                    // Parse the value to extract language and voice
                    const params = new URLSearchParams(selectedOption.value);
                    const langValue = params.get('lang') || selectedOption.getAttribute('data-lang');
                    const voiceValue = params.get('voice');
                    
                    // Handle language parameters specially
                    if (keyOnly === 'googlelang') {
                        // Remove existing parameters first to avoid duplicates
                        targetElement.raw = removeQueryParamWithValue(targetElement.raw, 'googlelang');
                        targetElement.raw = removeQueryParamWithValue(targetElement.raw, 'voicegoogle');
                        // Add new parameters
                        targetElement.raw = updateURL(`googlelang=${langValue}`, targetElement.raw);
                        targetElement.raw = updateURL(`voicegoogle=${voiceValue}`, targetElement.raw);
                    } else if (keyOnly === 'lang' || keyOnly === 'systemlang') {
                        // Remove existing parameters first to avoid duplicates
                        targetElement.raw = removeQueryParamWithValue(targetElement.raw, 'lang');
                        targetElement.raw = removeQueryParamWithValue(targetElement.raw, 'voice');
                        // Add new parameters
                        targetElement.raw = updateURL(`lang=${langValue}`, targetElement.raw);
                        if (voiceValue) targetElement.raw = updateURL(`voice=${encodeURIComponent(voiceValue)}`, targetElement.raw);
                    } else if (keyOnly === 'speechifylang') {
                        targetElement.raw = updateURL(`speechifylang=${langValue}`, targetElement.raw);
                        if (voiceValue) targetElement.raw = updateURL(`voicespeechify=${voiceValue}`, targetElement.raw);
                    } else if (keyOnly.endsWith('lang')) {
                        // Generic handling for other *lang parameters
                        const prefix = keyOnly.slice(0, -4);
                        // Remove existing parameters first
                        targetElement.raw = removeQueryParamWithValue(targetElement.raw, keyOnly);
                        targetElement.raw = removeQueryParamWithValue(targetElement.raw, `voice${prefix}`);
                        // Add new parameters
                        targetElement.raw = updateURL(`${keyOnly}=${langValue}`, targetElement.raw);
                        targetElement.raw = updateURL(`voice${prefix}=${voiceValue}`, targetElement.raw);
                    } else {
                        // Not a language parameter, use standard handling
                        const valueToUse = keyOnly === 'chromaalpha'
                            ? formatChromaValueFromPercent((value !== null && value !== undefined) ? value : associatedInput.value)
                            : associatedInput.value;
                        targetElement.raw = updateURL(`${effectiveKey}=${encodeURIComponent(valueToUse)}`, targetElement.raw);
                    }
                } else {
                    // Standard select without language/voice data
                    const valueToUse = keyOnly === 'chromaalpha'
                        ? formatChromaValueFromPercent((value !== null && value !== undefined) ? value : associatedInput.value)
                        : associatedInput.value;
                    targetElement.raw = updateURL(`${effectiveKey}=${encodeURIComponent(valueToUse)}`, targetElement.raw);
                }
            } else if (associatedInput && associatedInput.code !== undefined && associatedInput.code !== '') {
                targetElement.raw = updateURL(`${effectiveKey}=${associatedInput.code}`, targetElement.raw);
            } else if (associatedInput && associatedInput.value !== undefined && associatedInput.value !== '') {
                let associatedValue = associatedInput.value;
                if (keyOnly === 'chromaalpha') {
                    const percentSource = (value !== null && value !== undefined) ? value : associatedValue;
                    associatedValue = formatChromaValueFromPercent(percentSource);
                } else if (keyOnly === 'chromacolor') {
                    associatedValue = associatedValue.slice(1);
                }
                targetElement.raw = updateURL(`${effectiveKey}=${encodeURIComponent(associatedValue)}`, targetElement.raw);
            } else {
                // Simple flag parameter
                targetElement.raw = updateURL(effectiveKey, targetElement.raw);
            }
        }

        // Handle related number settings (e.g., rotate checkbox with rotatecount/rotatetime)
        const relatedSettingsAttr = `relatedSettings${paramNum}`;
        const relatedSettings = ele.dataset[relatedSettingsAttr];
        if (relatedSettings) {
            const numSuffix = paramNum === '1' ? '' : paramNum;
            relatedSettings.split(',').forEach(settingName => {
                const relatedInput = document.querySelector(`[data-numbersetting${numSuffix}='${settingName}']`);
                if (relatedInput && relatedInput.value) {
                    targetElement.raw = updateURL(`${settingName}=${encodeURIComponent(relatedInput.value)}`, targetElement.raw);
                }
            });
        }

        // Handle special case exclusions
        handleExclusiveCases(ele, paramType, paramValue, sync);
    } else { // ele.checked is false
        // An inactive dock background preset can load after the active one.
        if (!isDockChroma || !document.querySelector('input[data-param1^="chroma"]:checked')) {
            targetElement.raw = removeQueryParamWithValue(targetElement.raw, effectiveKey);
        }

        // Remove related settings when checkbox is unchecked
        const relatedSettingsAttr = `relatedSettings${paramNum}`;
        const relatedSettings = ele.dataset[relatedSettingsAttr];
        if (relatedSettings) {
            relatedSettings.split(',').forEach(settingName => {
                targetElement.raw = removeQueryParamWithValue(targetElement.raw, settingName);
            });
        }
        
        // Special handling for language parameters - also remove associated voice parameter
        if (keyOnly === 'googlelang') {
            targetElement.raw = removeQueryParamWithValue(targetElement.raw, 'voicegoogle');
        } else if (keyOnly === 'lang' || keyOnly === 'systemlang') {
            targetElement.raw = removeQueryParamWithValue(targetElement.raw, 'voice');
        } else if (keyOnly === 'speechifylang') {
            // Speechify voice ID is independent of the optional language override.
        } else if (keyOnly.endsWith('lang')) {
            // Generic handling for other *lang parameters
            const prefix = keyOnly.slice(0, -4);
            targetElement.raw = removeQueryParamWithValue(targetElement.raw, `voice${prefix}`);
        }
    }

    targetElement.raw = cleanURL(targetElement.raw);

    if (sync) {
        // Still save the checkbox state using the full paramValue
        saveParamCheckboxState(ele, paramType, paramValue, ele.checked);

        // Save associated text/number/option value if applicable, using the key part
        const numberSettingSuffixSave = paramNum === '1' ? '' : paramNum;
        const associatedInput = document.querySelector(
            `[data-numbersetting${numberSettingSuffixSave}='${keyOnly}'], ` +
            `[data-optionparam${paramNum}='${keyOnly}'], ` +
            `[data-textparam${paramNum}='${keyOnly}']`
        );
        if (associatedInput && (associatedInput.value !== undefined || associatedInput.code !== undefined)) {
            const isNum = associatedInput.hasAttribute(`data-numbersetting${numberSettingSuffixSave}`);
            const isOpt = associatedInput.hasAttribute(`data-optionparam${paramNum}`);
            const inputType = isNum
                ? (paramNum === '1' ? 'numbersetting' : `numbersetting${paramNum}`)
                : (isOpt ? `optionparam${paramNum}` : `textparam${paramNum}`);
            chrome.runtime.sendMessage({
                cmd: "saveSetting",
                type: inputType,
                target: ele.dataset.target || null,
                setting: keyOnly,
                value: associatedInput.code || associatedInput.value
            }, function (response) {});
        }
    }

    // Handle "siblings" with the same param prefix
    // Only uncheck related toggles that control the same key (e.g., opacity=..., scale=...)
    const paramPrefixRaw = paramValue.split('=')[0];
    const normalizedPrefix = normalizeParamKey(paramPrefixRaw);
    // Only handle siblings if the param contains '=' (like scale=2, opacity=0.3) or the bare key itself
    if (ele.checked && (paramValue.includes('=') || paramValue === paramPrefixRaw)) {
        // Select only inputs that control the same key for this param group, excluding the current element
        const selector = isDockChroma ? 'input[data-param1^="chroma"]' :
            `input[data-${paramType}^='${normalizedPrefix}='], input[data-${paramType}='${normalizedPrefix}'], input[data-${paramType}='${paramPrefixRaw}']`;
        document.querySelectorAll(selector).forEach(ele1 => {
            if (ele1 === ele || ele1.dataset[paramType] === paramValue) {
                return;
            }
            if (ele1.checked) {
                ele1.checked = false;
                if (sync) {
                    saveParamCheckboxState(ele1, paramType, ele1.dataset[paramType], false);
                }
            }
        });
    }

    if (paramType === "param1" && (paramValue === "beepfirsttime" || paramValue === "returninghighlight")) {
        updateFirstTimerUiState();
    }

    return true;
}
function handleExclusiveCases(ele, paramType, paramValue, sync) {
    const exclusiveTypes = ['param1', 'param2', 'param3', 'param4', 'param5', 'param12', 'param13', 'param24', 'param25'];
    if (!exclusiveTypes.includes(paramType)) return;

    // Handle exclusive settings like darkmode/lightmode
    const exclusiveMap = {
        param1: {
            // Preserve imported links that explicitly combine transparency and chroma.
            'transparent': sync && 'chromacolor',
            'chromacolor': sync && 'transparent',
            'aligncenter': ['alignright', 'split', 'inline', 'largeavatar', 'horizontal'],
            'alignright': 'aligncenter',
            'split': 'aligncenter',
            'inline': 'aligncenter',
            'largeavatar': 'aligncenter',
            'horizontal': 'aligncenter',
            'includeprivate': 'privateonly',
            'privateonly': 'includeprivate',
            'nobeepmod': 'beeponlymod',
            'beeponlymod': 'nobeepmod',
            'darkmode': 'lightmode',
            'lightmode': 'darkmode',
            'onlytwitch': 'hidetwitch',
            'hidetwitch': 'onlytwitch',
            'color': ['randomcolor', 'randomcolorall'],
            'randomcolor': ['color', 'randomcolorall'],
            'randomcolorall': ['color', 'randomcolor']
        },
        param2: {
            'fade': 'swipe',
            'swipe': 'fade',
            'transparent': 'chroma',
            'chroma': 'transparent'
        },
        param3: {
            'transparent': 'pagebg',
            'pagebg': 'transparent',
            'darkmode': 'lightmode',
            'lightmode': 'darkmode'
        },
        param4: {
            'darkmode': 'lightmode',
            'lightmode': 'darkmode',
            'alignright': 'align=center',
            'align=center': 'alignright',
            'transparent': 'pagebg',
            'pagebg': 'transparent'
        },
        param5: {
            'darkmode': 'lightmode',
            'lightmode': 'darkmode',
            'alignright': 'aligncenter',
            'aligncenter': 'alignright',
            'transparent': 'pagebg',
            'pagebg': 'transparent'
        },
        param12: {
            'subvalues': sync && 'hype',
            'hype': sync && 'subvalues',
            'resetoncomplete': 'noresetoncomplete',
            'noresetoncomplete': 'resetoncomplete'
        },
        param13: {
            'nobg': 'pagebg',
            'pagebg': 'nobg'
        },
        param24: {
            'alignright': 'align=center',
            'align=center': 'alignright'
        },
        param25: {
            'alignright': 'align=center',
            'align=center': 'alignright',
            'transparent': ['pagebg', 'chroma=00ff00'],
            'pagebg': 'transparent',
            'chroma=00ff00': 'transparent'
        }
    };

    if (exclusiveMap[paramType] && exclusiveMap[paramType][paramValue]) {
        const oppositeKeys = [].concat(exclusiveMap[paramType][paramValue]);
        oppositeKeys.forEach(oppositeKey => {
            const oppositeEle = document.querySelector(`input[data-${paramType}='${oppositeKey}']`);
            if (oppositeEle && oppositeEle.checked) {
                oppositeEle.checked = false;
                updateSettings(oppositeEle, sync);
            }
        });
    }
    
    // Handle special case for 'badkarma'
    if (paramValue === 'badkarma') {
        const karmaEle = document.querySelector("input[data-setting='addkarma']");
        if (karmaEle && !karmaEle.checked) {
            karmaEle.checked = true;
            updateSettings(karmaEle, sync);
        }
    }
    
    // Handle compact sync
    if (paramValue === 'compact') {
        document.querySelectorAll("input[data-param1='compact']").forEach(el => {
            el.checked = ele.checked;
        });
    }
}

function handleTextParam(ele, targetId, paramType, sync) {
    const targetElement = document.getElementById(targetId);
    if (!targetElement) return false;
    
    const paramValue = ele.dataset[paramType];
    if (!paramValue) return false;

    syncDuplicateParamValues(ele, paramType, paramValue);
    
    // Get the param number (e.g., "10" from "textparam10")
    const paramNum = paramType.match(/\d+$/) ? paramType.match(/\d+$/)[0] : '';
    
    // Check if there's a corresponding checkbox
    const checkboxSelector = `input[data-param${paramNum}='${paramValue}']`;
    const checkbox = document.querySelector(checkboxSelector);

    if (paramType === 'textparam1' && paramValue === 'chromacolor' && checkbox) {
        if (sync) checkbox.checked = true;
        if (checkbox.checked) handleElementParam(checkbox, targetId, 'param1', sync);
        return true;
    }

    // For color text params with paired checkboxes, auto-toggle so users don't need two steps.
    if (sync && checkbox && (paramValue === 'viewerbarbg' || paramValue === 'pagebg' || paramValue === 'bgcolor')) {
        const hasTextValue = Boolean((ele.value || '').trim());
        if (checkbox.checked !== hasTextValue) {
            checkbox.checked = hasTextValue;
            updateSettings(checkbox, sync);
        }
    }
    
    // Only modify URL if there's no checkbox, or if checkbox exists and is checked
    if (!checkbox || checkbox.checked) {
        // First remove any existing instance of this parameter
        if (paramValue === 'cssb64') {
            ['base64css', 'b64css', 'cssbase64', 'cssb64'].forEach(function(alias) {
                targetElement.raw = removeQueryParamWithValue(targetElement.raw, alias);
            });
        } else {
            targetElement.raw = removeQueryParamWithValue(targetElement.raw, paramValue);
        }
        
        if (ele.value) {
            // If there's a value, add the parameter with value
            if (paramValue === 'cssb64') {
                const encodedCss = encodeURIComponent(btoa(encodeURIComponent(ele.value)));
                targetElement.raw = updateURL(`${paramValue}=${encodedCss}`, targetElement.raw);
            } else if (paramType === 'textparam30' && ['ttsquick', 'espeakspeed', 'espeakpitch'].includes(paramValue) && ele.validity.valid) {
                // tts.js reads these as integer digits. A valid input like 1e2 means 100.
                targetElement.raw = updateURL(`${paramValue}=${ele.valueAsNumber}`, targetElement.raw);
            } else {
                const isAlertSound = paramType === 'textparam25' && (paramValue === 'custombeep' || paramValue.endsWith('sound'));
                const linkValue = isAlertSound ? window.SSNHostedSoundPackURL(ele.value) : ele.value;
                targetElement.raw = updateURL(`${paramValue}=${encodeURIComponent(linkValue)}`, targetElement.raw);
            }
        } else if (checkbox && checkbox.checked) {
            // If value is empty but checkbox is checked, add the parameter without a value
            targetElement.raw = updateURL(paramValue, targetElement.raw);
        }
        
        targetElement.raw = cleanURL(targetElement.raw);
    }
    
    // Always save the text parameter value regardless of checkbox state
    if (sync) {
        chrome.runtime.sendMessage({
            cmd: "saveSetting",
            type: paramType,
            target: ele.dataset.target || null,
            setting: paramValue,
            value: ele.value
        }, function (response) {});
    }
    
    // Keep any linked color picker synchronized with the text value
    handleColorAndPalette(ele);
    
    return true;
}

function refreshTtsProviderParamControls(paramNum, providerValue) {
    paramNum = paramNum || '1';
    const suffix = paramNum === '1' ? '' : String(paramNum);
    const providerKey = isOpenAITTSProvider(providerValue) ? 'openai' : providerValue;
    const section = document.getElementById(`${providerKey}TTS${suffix}`);
    if (!section) return;

    if (typeof beginPopupLinkRefreshBatch === "function") {
        beginPopupLinkRefreshBatch();
    }
    try {
        section.querySelectorAll(`input[data-param${paramNum}]`).forEach(function(input) {
            if (input.checked) {
                updateSettings(input, false);
            }
        });
        section.querySelectorAll(`input[data-textparam${paramNum}], textarea[data-textparam${paramNum}], select[data-optionparam${paramNum}]`).forEach(function(input) {
            updateSettings(input, false);
        });
    } finally {
        if (typeof endPopupLinkRefreshBatch === "function") {
            endPopupLinkRefreshBatch();
        } else {
            refreshLinks();
        }
    }
}

function handleOptionParam(ele, targetId, paramType, sync) {
    const targetElement = document.getElementById(targetId);
    if (!targetElement) return false;
    
    const paramValue = ele.dataset[paramType];
    if (!paramValue) return false;
    if (ele.id === 'chat-artwork') ele.dataset.picked = '1';
    if (sync && targetId === 'reactions' && paramValue === 'likestyle' && ele.value !== 'platform' && reactionPreviewSample && !reactionPreviewSample.isLike) reactionPreviewSample = null;
    if (targetId === 'reactions') syncReactionStylePreview();
    if (ele.id === 'hype-display-style' && !sync) syncStylePreview(ele);
    if (sync && targetId === 'hypemeter' && paramValue === 'counter' && ['both', 'likes'].includes(ele.value)) {
        const capture = document.querySelector('input[data-setting="captureliketotals"]');
        if (capture && !capture.checked) capture.click();
    }

    syncDuplicateParamValues(ele, paramType, paramValue);
    
    const isMapTarget = targetId === 'map';
    const paramKey = targetId === 'games' && ele.dataset.gameParam ? ele.dataset.gameParam :
        isMapTarget ? paramValue.toLowerCase() : paramValue;

    // Remove both the original and normalized keys to avoid duplicates
    targetElement.raw = removeQueryParamWithValue(targetElement.raw, paramValue);
    if (paramKey !== paramValue) {
        targetElement.raw = removeQueryParamWithValue(targetElement.raw, paramKey);
    }
    
    // Check if this option should be active based on its related checkbox
    // Extract the number from paramType (e.g., "10" from "optionparam10")
    const paramNum = paramType.match(/\d+$/) ? paramType.match(/\d+$/)[0] : '';
    const preEleSelector = ele.id === "ttsDuckMic" || ele.id === "ttsDuckSensitivity"
        ? "#ttsDuck" : `[data-param${paramNum}='${paramValue}']`;
    const preEle = document.querySelector(preEleSelector);
    let refreshVoice = false;
    
    if (ele.value && (!preEle || preEle.checked)) {
        // Remove any conflicting parameters first
        ele.value.split("&").forEach(rem => {
            if (rem.includes("=")) {
                targetElement.raw = removeQueryParamWithValue(targetElement.raw, rem.split("=")[0]);
            }
        });
        
        // Special handling for TTS provider
        if (paramValue === 'ttsprovider') {
            // Clean TTS provider-specific parameters when changing providers
            targetElement.raw = removeTTSProviderParams(targetElement.raw, ele.value);

            // Handle visibility for TTS provider options based on paramNum
            if (paramNum === '30') {
                ['system', 'espeak', 'piper'].forEach(function (provider) {
                    const section = document.getElementById(provider + 'TTS30');
                    if (section) section.hidden = provider !== ele.value;
                });
            } else if (paramNum === '18') {
                handleTTSProvider18Visibility(ele.value);
            } else if (paramNum === '10') {
                handleTTSProvider10Visibility(ele.value);
            } else if (paramNum === '2') {
                handleTTSProvider2Visibility(ele.value);
            } else if (paramNum === '' || paramNum === '1') {
                handleTTSProviderVisibility(ele.value);
            }
            // A refresh before ttsprovider is in the link removes the selected voice as inactive.
            refreshVoice = supportsTtsPitchShift(ele.value) || ele.value === 'google' || ele.value === 'supertonic';
            if (!refreshVoice) refreshTtsProviderParamControls(paramNum || '1', ele.value);
        }
        
        // Check if this is a select element with language/voice options
        if (ele.tagName === 'SELECT' && ele.selectedOptions.length > 0) {
            const selectedOption = ele.selectedOptions[0];
            
            // Check if this is a language dropdown with voice data
            if (selectedOption.hasAttribute('data-lang') && selectedOption.value && selectedOption.value.includes('=')) {
                // Parse the value to extract language and voice
                const params = new URLSearchParams(selectedOption.value);
                const langValue = params.get('lang') || selectedOption.getAttribute('data-lang');
                const voiceValue = params.get('voice');
            
                // Determine the correct parameter names based on the paramValue
                if (paramValue === 'googlelang') {
                    targetElement.raw = updateURL(`googlelang=${langValue}`, targetElement.raw);
                    targetElement.raw = updateURL(`voicegoogle=${voiceValue}`, targetElement.raw);
                } else if (paramValue === 'speechifylang') {
                    targetElement.raw = updateURL(`speechifylang=${langValue}`, targetElement.raw);
                    if (voiceValue) targetElement.raw = updateURL(`voicespeechify=${voiceValue}`, targetElement.raw);
                } else if (paramValue === 'lang' || paramValue === 'systemlang') {
                    // A language-only selection must not carry over a previous voice.
                    targetElement.raw = removeQueryParamWithValue(targetElement.raw, 'voice');
                    targetElement.raw = updateURL(`lang=${langValue}`, targetElement.raw);
                    if (voiceValue) targetElement.raw = updateURL(`voice=${encodeURIComponent(voiceValue)}`, targetElement.raw);
                } else if (paramValue.endsWith('lang')) {
                    // Generic handling for other *lang parameters
                    const prefix = paramValue.slice(0, -4);
                    targetElement.raw = updateURL(`${paramKey}=${langValue}`, targetElement.raw);
                    targetElement.raw = updateURL(`voice${prefix}=${voiceValue}`, targetElement.raw);
                } else {
                    // Not a language parameter, use standard value
                    targetElement.raw = updateURL(`${paramKey}=${encodeURIComponent(ele.value)}`, targetElement.raw);
                }
            } else {
                // Standard select without language/voice data
                targetElement.raw = updateURL(`${paramKey}=${encodeURIComponent(ele.value)}`, targetElement.raw);
            }
        } else {
            // Not a select element, use standard value
            targetElement.raw = updateURL(`${paramKey}=${encodeURIComponent(ele.value)}`, targetElement.raw);
        }
    }
    
    if (refreshVoice) refreshTtsProviderParamControls(paramNum || '1', ele.value);
    if (refreshVoice && supportsTtsPitchShift(ele.value)) {
        const pitch = document.getElementById('ttsPitch' + (paramNum === '1' ? '' : paramNum));
        if (pitch && pitch.value !== '0') updateSettings(pitch, false);
    }
    if (paramValue === 'ttsprovider' && ele.value === 'supertonic') {
        const suffix = paramNum === '1' ? '' : paramNum;
        for (const key of ['Adaptive', 'Expressive']) {
            const toggle = document.getElementById('tts' + key + suffix);
            if (toggle?.checked) updateSettings(toggle, false);
        }
    }
    targetElement.raw = cleanURL(targetElement.raw);
    
    if (sync) {
        chrome.runtime.sendMessage({
            cmd: "saveSetting",
            type: paramType,
            target: ele.dataset.target || null,
            setting: paramValue,
            value: ele.value
        }, function (response) {});
    }
    
    if (ele.dataset.palette) {
        syncColorHelpers(ele);
    }
    return true;
}


function handleDelParam(ele, sync) {
    // Get the target map to determine which indices are valid
    const targetMap = getTargetMap();
    const invertedMap = {};
    
    // Create an inverted map to look up target by index
    Object.entries(targetMap).forEach(([target, index]) => {
        invertedMap[index] = target;
    });
    
    // Handle data-del1, data-del2, etc. attributes
    const lastIndex = Math.max(...Object.values(targetMap));
    for (let i = 1; i <= lastIndex; i++) {
        const delAttr = `del${i}`;
        if (ele.dataset[delAttr]) {
            const targetId = invertedMap[i];
            
            if (targetId) {
                ele.dataset[delAttr].split(",").forEach(target => {
                    document.getElementById(targetId).raw = removeQueryParamWithValue(
                        document.getElementById(targetId).raw, target.trim()
                    );
                });
                return true;
            }
        }
    }
    return false;
}

function handleBothParam(ele, sync) {
    if (!ele.dataset.both) return false;

    if (isServerLinkParam(ele.dataset.both)) {
        const sourceElement = document.getElementById("dock");
        const sourceTokens = collectServerParamTokens(sourceElement);
        Object.keys(getTargetMap()).forEach(id => {
            syncSupportedServerParamsForTarget(id, document.getElementById(id), sourceElement, null, sourceTokens);
        });
		// Shops/Breaks links derive their connection parameters from the updated Dock URL.
		if (window.updateMonetizationLinks) window.updateMonetizationLinks();

        if (sync) {
            chrome.runtime.sendMessage({
                cmd: "saveSetting",
                type: "both",
                target: ele.dataset.target || null,
                setting: ele.dataset.both,
                value: ele.checked
            }, function (response) {});
        }

        return true;
    }
    
    // Use the same list of targets as defined in the targetMap
    const elements = Object.keys(getTargetMap());

    elements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.raw = ele.checked 
                ? updateURL(ele.dataset.both, element.raw)
                : removeQueryParamWithValue(element.raw, ele.dataset.both);
                
            element.raw = cleanURL(element.raw);
        }
    });

    if (sync) {
        chrome.runtime.sendMessage({
            cmd: "saveSetting",
            type: "both",
            target: ele.dataset.target || null,
            setting: ele.dataset.both,
            value: ele.checked
        }, function (response) {});
    }
    
    return true;
}

function updateVideoStatsSettingsVisibility(sourceValue) {
    const sourceSelect = document.querySelector('select[data-optionsetting="videostatssource"]');
    const source = sourceValue || (sourceSelect ? sourceSelect.value : "srt-live-server");
    const usesPublisher = source === "srt-live-server" || source === "belabox-cloud";
    const usesAppKey = source === "nginx-rtmp" || source === "node-media-server";
    const usesApiKey = source === "srt-live-server";
    const usesBasicAuth = source === "node-media-server";

    document.querySelectorAll(".video-stats-publisher-field").forEach(ele => {
        ele.classList.toggle("hidden", !usesPublisher);
    });
    document.querySelectorAll(".video-stats-app-field").forEach(ele => {
        ele.classList.toggle("hidden", !usesAppKey);
    });
    document.querySelectorAll(".video-stats-api-key-field").forEach(ele => {
        ele.classList.toggle("hidden", !usesApiKey);
    });
    document.querySelectorAll(".video-stats-basic-auth-field").forEach(ele => {
        ele.classList.toggle("hidden", !usesBasicAuth);
    });
}

function handleSetting(ele, sync) {
    if (!ele.dataset.setting) return false;
    
    // Handle special cases for settings
    if (ele.dataset.setting === "addkarma" && !ele.checked) {
        const ele1 = document.querySelector("input[data-param1='badkarma']");
        if (ele1 && ele1.checked) {
            ele1.checked = false;
            updateSettings(ele1, sync);
        }
    }
    
    if (ele.dataset.setting === "drawmode") {
        if (ele.checked) {
            document.getElementById("drawmode").classList.remove("hidden");
            document.getElementById("queuemode").classList.add("hidden");
        } else {
            document.getElementById("drawmode").classList.add("hidden");
            document.getElementById("queuemode").classList.remove("hidden");
        }
    }
    
    if (ele.dataset.setting === "waitlistmode") {
        if (ele.checked) {
            document.getElementById("waitlistbuttons").classList.remove("hidden");
        } else {
            document.getElementById("waitlistbuttons").classList.add("hidden");
        }
    }
    
    if (ele.dataset.setting === "socketserver") {
        syncSupportedServerParamsForTarget("flowactions", document.getElementById("flowactions"), document.getElementById("dock"), "actions.html");
        refreshLinks();
    }
    if (ele.dataset.setting === "hideyourlinks" || ele.dataset.setting === "showsessiondetails") {
        updateLinkPrivacy();
    }

    if (["aiOverlayTts", "aiOverlayHideIdle", "aiOverlayHideBubble"].includes(ele.dataset.setting)) {
        updateAiOverlayLinksFromCurrentState();
    }
    
    // Handle MIDI toggle
    if (ele.dataset.setting === "midi") {
        handleMidiToggle(ele.checked);
    }

    if (ele.dataset.setting === "videostatspoller") {
        updateVideoStatsSettingsVisibility();
    }

    if (ele.dataset.setting === "firsttimers" && ele.checked && sync) {
        enableFirstTimerDatabase(sync);
    }

    if ((ele.dataset.setting === "beepreturning" || ele.dataset.setting === "firsttimerbadge") && ele.checked && !ensureFirstTimerTrackingForBeep(sync)) {
        ele.checked = false;
        return true;
    }
    
    if (sync) {
        chrome.runtime.sendMessage({
            cmd: "saveSetting",
            type: "setting",
            target: ele.dataset.target || null,
            setting: ele.dataset.setting,
            value: ele.checked
        }, function (response) {});
    }

    if (ele.dataset.setting === "disableDB" || ele.dataset.setting === "firsttimers" || ele.dataset.setting === "returningbadge" || ele.dataset.setting === "beepreturning" || ele.dataset.setting === "firsttimerbadge") {
        updateFirstTimerUiState();
    }
    
    return true;
}

function replaceGeneratedConnectionParam(rawUrl, paramName, value) {
    if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
    let updatedUrl = removeQueryParamWithValue(rawUrl, paramName);
    if (paramName === 'session') {
        updatedUrl = removeQueryParamWithValue(updatedUrl, 'room');
    }
    if (value !== null && value !== undefined && value !== '') {
        updatedUrl = updateURL(paramName + '=' + encodeURIComponent(value), updatedUrl);
    }
    return cleanURL(updatedUrl);
}

function refreshGeneratedConnectionLinks(paramName, value) {
    if (!lastResponse || typeof lastResponse !== 'object') {
        lastResponse = {};
    }
    if (paramName === 'session') {
        lastResponse.streamID = value;
    } else if (paramName === 'password') {
        lastResponse.password = value || '';
    }

    document.querySelectorAll('[data-raw]').forEach(function(element) {
        if (typeof element.raw !== 'string' || !element.raw) return;
        setGeneratedLink(element, replaceGeneratedConnectionParam(element.raw, paramName, value));
    });

    ['sampleoverlay', 'remote_control_url', 'obs_control_dock_url', 'games_gallery_url', 'games_gallery_menu_url'].forEach(function(elementId) {
        const link = document.getElementById(elementId);
        if (!link || !link.href) return;
        setPopupLaunchLink(link, replaceGeneratedConnectionParam(popupLaunchUrl(link), paramName, value));
    });

    refreshLinks();
    if (window.updateMonetizationLinks) window.updateMonetizationLinks();
}

function handleSpecialSettings(ele, sync) {
    if (!ele.dataset.special) return false;
    
    if (ele.dataset.special === "session") {
        let xsx = validateRoomId(ele.value);
        if (!xsx) {
            alert("Invalid session ID.");
        } else {
            ele.value = xsx;
            refreshGeneratedConnectionLinks('session', xsx);
            if (!globalThis.SSNStoreSession && chrome && chrome.storage && chrome.storage.sync && chrome.storage.sync.set) {
                chrome.storage.sync.set({ streamID: xsx });
            }
            chrome.runtime.sendMessage({
                cmd: "sidUpdated",
                target: ele.dataset.target || null,
                streamID: xsx
            }, function (response) { 
				log("Password updated");
				if (response && (response.streamID || response.password || response.cohostCapability)){
					update(response, false);
				}
			});
        }
    } else if (ele.dataset.special === "password") {
        if (!globalThis.SSNStoreSession) refreshGeneratedConnectionLinks('password', ele.value || '');
        if (!globalThis.SSNStoreSession && chrome && chrome.storage && chrome.storage.sync && chrome.storage.sync.set) {
            chrome.storage.sync.set({ password: ele.value });
        }
        chrome.runtime.sendMessage({
            cmd: "sidUpdated",
            target: ele.dataset.target || null,
            password: ele.value || ""
        }, function (response) {
			if (globalThis.SSNStoreSession && (!response || response.error || response.sessionLocked)) {
				alert(response?.error || "Couldn't save the session password.");
				location.reload();
				return;
			}
			log("Password updated");
			if (response && (response.streamID || response.password || response.cohostCapability)){
				update(response, false);
			}
		});
    }
    
    return true;
}

function handleOptionSetting(ele, sync) {
    if (!ele.dataset.optionsetting && !ele.dataset.optionsetting2 && !ele.dataset.optionsetting10 && !ele.dataset.optionsetting18) return false;
    
    const settingType = ele.dataset.optionsetting ? 'optionsetting' : 
                       (ele.dataset.optionsetting2 ? 'optionsetting2' :
                       (ele.dataset.optionsetting10 ? 'optionsetting10' : 'optionsetting18'));
    const settingValue = ele.dataset[settingType];
    if (settingValue === 'censorModel') updateCensorModelHelp();
    if (settingValue === "aiTranslateEngine") {
        const sourceField = document.getElementById("localTranslateSourceField");
        if (sourceField) sourceField.classList.toggle("hidden", ele.value !== "local");
        const contextToggle = document.getElementById("aiAutoTranslateContext");
        if (contextToggle) contextToggle.disabled = ele.value === "local";
    }
    
    // Handle poll type
    if (settingValue === "pollType") {
        if (ele.value === "multiple") {
            document.getElementById("multipleChoiceOptions").classList.remove("hidden");
        } else {
            document.getElementById("multipleChoiceOptions").classList.add("hidden");
        }
    }

    if (settingValue === "videostatssource") {
        updateVideoStatsSettingsVisibility(ele.value);
    }

    if (settingValue === "aiOverlayPosition") {
        updateAiOverlayLinksFromCurrentState();
    }
    
    // Handle AI Provider settings
    if (settingValue === "aiProvider") {
        // Hide all AI provider-specific elements
		const aiProviderElements = [
			'bedrockAccessKey', 'bedrockSecretKey', 'bedrockRegion', 'bedrockmodel',
			'chatgptApiKey', 'geminiApiKey', 'geminimodel', 'xaiApiKey', 'xaimodel',
			'chatgptmodel', 'deepseekApiKey', 'deepseekmodel', 'customAIEndpoint',
			'customAIModel', 'ollamamodel', 'ollamaendpoint', 'ollamaKeepAlive',
			'openrouterApiKey', 'openroutermodel', 'groqApiKey', 'groqmodel',
			'opencodeInfo', 'opencodeApiKey', 'opencodemodel',
			'customAIApiKey', 'localgemmahost', 'localbrowserhelp', 'localgemmamodel', 'localqwenmodel',
			'hostedLLMInfo', 'hostedLLMToken', 'hostedLLMEndpoint', 'hostedLLMModel'
		];
        
        aiProviderElements.forEach(id => {
            document.getElementById(id).classList.add("hidden");
        });
        
		// Show elements relevant to the selected AI provider
        switch (ele.value) {
            case 'ollama':
                document.getElementById("ollamamodel").classList.remove("hidden");
                document.getElementById("ollamaendpoint").classList.remove("hidden");
                document.getElementById("ollamaKeepAlive").classList.remove("hidden");
                break;
            case 'chatgpt':
                document.getElementById("chatgptApiKey").classList.remove("hidden");
                document.getElementById("chatgptmodel").classList.remove("hidden");
                break;
            case 'gemini':
                document.getElementById("geminiApiKey").classList.remove("hidden");
                document.getElementById("geminimodel").classList.remove("hidden");
                break;
            case 'deepseek':
                document.getElementById("deepseekApiKey").classList.remove("hidden");
                document.getElementById("deepseekmodel").classList.remove("hidden");
                break;
            case 'xai':
                document.getElementById("xaiApiKey").classList.remove("hidden");
                document.getElementById("xaimodel").classList.remove("hidden");
                break;
            case 'bedrock':
                document.getElementById('bedrockAccessKey').classList.remove('hidden');
                document.getElementById('bedrockSecretKey').classList.remove('hidden');
                document.getElementById('bedrockRegion').classList.remove('hidden');
                document.getElementById('bedrockmodel').classList.remove('hidden');
                break;
			case 'openrouter':
				document.getElementById("openrouterApiKey").classList.remove("hidden");
				document.getElementById("openroutermodel").classList.remove("hidden");
				break;
            case 'groq':
                document.getElementById("groqApiKey").classList.remove("hidden");
                document.getElementById("groqmodel").classList.remove("hidden");
                break;
            case 'opencode':
                document.getElementById("opencodeInfo").classList.remove("hidden");
                document.getElementById("opencodeApiKey").classList.remove("hidden");
                document.getElementById("opencodemodel").classList.remove("hidden");
                loadOpenCodeModels(false);
                break;
            case 'hostedllm':
                document.getElementById("hostedLLMInfo").classList.remove("hidden");
                document.getElementById("hostedLLMToken").classList.remove("hidden");
                document.getElementById("hostedLLMEndpoint").classList.remove("hidden");
                document.getElementById("hostedLLMModel").classList.remove("hidden");
                break;
            case 'localgemma':
                document.getElementById("localgemmahost").classList.remove("hidden");
                document.getElementById("localbrowserhelp").classList.remove("hidden");
                document.getElementById("localgemmamodel").classList.remove("hidden");
                break;
            case 'localqwen':
            case 'localqwen2b':
                document.getElementById("localgemmahost").classList.remove("hidden");
                document.getElementById("localbrowserhelp").classList.remove("hidden");
                document.getElementById("localqwenmodel").classList.remove("hidden");
                break;
            case 'custom':
                document.getElementById("customAIEndpoint").classList.remove("hidden");
                document.getElementById("customAIModel").classList.remove("hidden");
                document.getElementById("customAIApiKey").classList.remove("hidden");
                break;
        }
    }
    
    // Handle TTS Provider settings
    if (settingValue === "ttsProvider") {
		
        const suffix = settingType === 'optionsetting2' ? '2' : (settingType === 'optionsetting10' ? '10' : (settingType === 'optionsetting18' ? '18' : ''));
        showCompactTtsVoices(ele.value, suffix);
        const ttsProviderElements = [
            `systemTTS${suffix}`, `elevenlabsTTS${suffix}`, `googleTTS${suffix}`, `geminiTTS${suffix}`,
            `edgeTTS${suffix}`, `fishTTS${suffix}`, `speechifyTTS${suffix}`, `kokoroTTS${suffix}`, `kittenTTS${suffix}`, `openaiTTS${suffix}`, `piperTTS${suffix}`, `espeakTTS${suffix}`
        ];
        
        ttsProviderElements.forEach(id => {
            if (document.getElementById(id)) {
                document.getElementById(id).classList.add("hidden");
            }
        });
        
        // Show elements relevant to the selected TTS provider
        const providerKey = isOpenAITTSProvider(ele.value) ? "openai" : ele.value;
        const selectedProvider = `${providerKey}TTS${suffix}`;
        if (providerKey === "edge") loadEdgeVoices(suffix);
        if (document.getElementById(selectedProvider)) {
            document.getElementById(selectedProvider).classList.remove("hidden");
        }
    }
    
    if (sync) {
        chrome.runtime.sendMessage({
            cmd: "saveSetting",
            type: settingType,
            target: ele.dataset.target || null,
            setting: settingValue,
            value: ele.value
        }, function (response) {});
    }
    
    return true;
}

function updateRangeDisplay(ele) {
    if (!ele || ele.type !== 'range') {
        return;
    }

    const displayId = ele.dataset.rangeDisplay;
    if (!displayId) {
        return;
    }

    const displayEle = document.getElementById(displayId);
    if (!displayEle) {
        return;
    }

    const suffix = ele.dataset.rangeSuffix || '';
    const rawValue = parseFloat(ele.value);
    if (Number.isNaN(rawValue)) {
        return;
    }

    let formattedValue;
    if (ele.dataset.rangeFormat === 'signed') {
        formattedValue = (rawValue > 0 ? '+' : '') + rawValue;
    } else if (suffix === '%') {
        formattedValue = `${Math.round(rawValue)}${suffix}`;
    } else {
        formattedValue = rawValue.toFixed(2);
        if (suffix) {
            formattedValue += suffix;
        }
    }
	if (formattedValue){
		displayEle.textContent = formattedValue;
	}
}

function formatChromaValueFromPercent(percentValue) {
    const numericValue = parseFloat(percentValue);
    if (Number.isNaN(numericValue)) {
        return '0000';
    }

    const clampedPercent = Math.max(0, Math.min(100, numericValue));
    const alphaNibble = Math.round((clampedPercent / 100) * 15);
    return `000${alphaNibble.toString(16)}`;
}

function getPercentFromChromaValue(chromaValue) {
    if (!chromaValue) {
        return null;
    }

    const sanitized = chromaValue.replace('#', '').trim();
    if (!sanitized) {
        return null;
    }

    let alphaHex;
    let divisor;

    if (sanitized.length >= 8) {
        alphaHex = sanitized.slice(-2);
        divisor = 255;
    } else {
        alphaHex = sanitized.slice(-1);
        divisor = 15;
    }

    const alphaDecimal = parseInt(alphaHex, 16);
    if (Number.isNaN(alphaDecimal)) {
        return null;
    }

    const percent = Math.round((alphaDecimal / divisor) * 100);
    return Math.max(0, Math.min(100, percent));
}

function normalizeParamKey(key) {
    return key === 'chromaalpha' || key === 'chromacolor' ? 'chroma' : key;
}

function handleNumberSetting(ele, sync) {
    // Get the target map to determine which indices are valid
    const targetMap = getTargetMap();
    const invertedMap = {};

    // Create an inverted map to look up target by index
    Object.entries(targetMap).forEach(([target, index]) => {
        invertedMap[index] = target;
    });
    
    // Handle numbersetting, numbersetting2, etc.
    const lastIndex = Math.max(...Object.values(targetMap));
    for (let i = 1; i <= lastIndex; i++) {
        const settingType = i === 1 ? 'numbersetting' : `numbersetting${i}`;
        if (!ele.dataset[settingType]) continue;
        
        const settingValue = ele.dataset[settingType];
        if (settingValue === 'returningafter' && Number(ele.value) < 0) ele.value = '0';

        if (settingType === 'numbersetting27') {
            if (settingValue === 'minlikes') ele.value = validReactionMinimum(ele, ele.value);
            syncReactionStylePreview();
        }
        syncDuplicateParamValues(ele, settingType, settingValue);
        
        if (sync) {
            chrome.runtime.sendMessage({
                cmd: "saveSetting",
                type: settingType,
                target: ele.dataset.target || null,
                setting: settingValue,
                value: ele.value
            }, function (response) {});
        }
        
        // Get corresponding target element from the map
        const targetId = invertedMap[i];
        if (!targetId) continue;
        
        const paramAttr = `data-param${i}`;

        // Update URL parameter if corresponding checkbox is checked
        let checkbox = document.querySelector(`input[${paramAttr}='${settingValue}']`);

        // If no direct checkbox, check for a parent checkbox that has this as a related setting
        if (!checkbox) {
            const relatedAttr = `data-related-settings${i}`;
            checkbox = document.querySelector(`input[${relatedAttr}*='${settingValue}']`);
        }

        // These standalone controls have no enable checkbox.
        const isStandaloneNumber = settingValue === 'ttspitch' || (targetId === 'scoreboard' && settingValue === 'maxusers') ||
            (targetId === 'leaderboard' && (settingValue === 'updateinterval' || settingValue === 'rotateinterval'));
        if (isStandaloneNumber || (checkbox && checkbox.checked)) {
            const targetElement = document.getElementById(targetId);
            const effectiveKey = normalizeParamKey(settingValue);
            targetElement.raw = removeQueryParamWithValue(targetElement.raw, effectiveKey);
            let valueForParam = ele.value;
            if (settingValue === 'chromaalpha') {
                valueForParam = formatChromaValueFromPercent(valueForParam);
            }
            if (settingValue !== 'ttspitch' || valueForParam !== '0') {
                targetElement.raw = updateURL(`${effectiveKey}=${encodeURIComponent(valueForParam)}`, targetElement.raw);
            }
        }
        
        if (ele.type === 'range') {
            ele.dataset.rangePrevValue = ele.value;
        }
        updateRangeDisplay(ele);
        return true;
    }
    
    return false;
}

function clampAlphaPercent(alphaValue, fallback = 100) {
    const numeric = parseFloat(alphaValue);
    if (Number.isNaN(numeric)) {
        return fallback;
    }
    return Math.max(0, Math.min(100, numeric));
}

function toHexComponent(value) {
    const clamped = Math.max(0, Math.min(255, Math.round(value)));
    return clamped.toString(16).padStart(2, '0');
}

function parseColorValue(colorValue) {
    if (!colorValue) {
        return null;
    }
    const normalized = String(colorValue).trim();
    const hexMatch = normalized.match(/^#?([a-fA-F0-9]{3,4}|[a-fA-F0-9]{6}|[a-fA-F0-9]{8})$/);
    if (hexMatch) {
        let hex = hexMatch[1];
        if (hex.length === 3 || hex.length === 4) {
            hex = hex.split('').map((ch) => ch + ch).join('');
        }
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return { r, g, b, a };
    }

    const rgbaMatch = normalized.match(/^rgba?\(\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})(?:\s*,\s*([0-9]*\.?[0-9]+))?\s*\)$/i);
    if (rgbaMatch) {
        const r = Math.max(0, Math.min(255, parseInt(rgbaMatch[1], 10)));
        const g = Math.max(0, Math.min(255, parseInt(rgbaMatch[2], 10)));
        const b = Math.max(0, Math.min(255, parseInt(rgbaMatch[3], 10)));
        const a = rgbaMatch[4] !== undefined ? Math.max(0, Math.min(1, parseFloat(rgbaMatch[4]))) : 1;
        return { r, g, b, a };
    }

    return null;
}

function formatHexColor(rgbColor) {
    if (!rgbColor) {
        return null;
    }
    return `#${toHexComponent(rgbColor.r)}${toHexComponent(rgbColor.g)}${toHexComponent(rgbColor.b)}`;
}

function mergeColorWithAlpha(baseColor, alphaPercent) {
    const parsedBase = parseColorValue(baseColor);
    if (!parsedBase) {
        return null;
    }
    const alphaByte = Math.round((clampAlphaPercent(alphaPercent) / 100) * 255);
    const baseHex = formatHexColor(parsedBase);
    if (!baseHex) {
        return null;
    }
    return alphaByte >= 255 ? baseHex : `${baseHex}${toHexComponent(alphaByte)}`;
}

function getAlphaSliderForInput(inputEle) {
    if (!inputEle?.id) {
        return null;
    }
    return document.querySelector(`input[type='range'][data-alpha-target='${inputEle.id}']`);
}

function getLinkedPaletteElement(inputEle) {
    if (!inputEle?.dataset?.palette) {
        return null;
    }
    return document.getElementById(inputEle.dataset.palette);
}

function resolveBaseColor(inputEle, paletteEle) {
    const parsed = parseColorValue(inputEle?.value);
    if (parsed) {
        return formatHexColor(parsed);
    }
    if (paletteEle && paletteEle.value) {
        return paletteEle.value;
    }
    return '#000000';
}

function syncColorHelpers(inputEle, parsedColor = null) {
    if (!inputEle) {
        return;
    }
    const paletteEle = getLinkedPaletteElement(inputEle);
    const sliderEle = getAlphaSliderForInput(inputEle);
    const colorInfo = parsedColor || parseColorValue(inputEle.value);
    if (paletteEle && colorInfo) {
        paletteEle.value = formatHexColor(colorInfo);
    }
    if (sliderEle && colorInfo) {
        const alphaPercent = clampAlphaPercent(Math.round(colorInfo.a * 100));
        sliderEle.value = alphaPercent;
        sliderEle.dataset.rangePrevValue = alphaPercent;
        updateRangeDisplay(sliderEle);
    }
}

function handleColorAndPalette(ele) {
    if (ele.dataset.alphaTarget) {
        const targetInput = document.getElementById(ele.dataset.alphaTarget);
        if (targetInput) {
            const paletteEle = getLinkedPaletteElement(targetInput);
            const mergedColor = mergeColorWithAlpha(resolveBaseColor(targetInput, paletteEle), ele.value);
            if (mergedColor) {
                targetInput.value = mergedColor;
            }
            syncColorHelpers(targetInput);
            updateSettings(targetInput, true);
            return true;
        }
    }
    if (ele.dataset.color) {
        const colorEle = document.getElementById(ele.dataset.color);
        if (colorEle) {
            const sliderEle = getAlphaSliderForInput(colorEle);
            const currentColor = parseColorValue(colorEle.value);
            const alphaValue = sliderEle ? sliderEle.value : (currentColor ? currentColor.a * 100 : 100);
            const mergedColor = mergeColorWithAlpha(ele.value, alphaValue);
            colorEle.value = mergedColor || ele.value;
            syncColorHelpers(colorEle);
            updateSettings(colorEle, true);
            return true;
        }
    } else if (ele.dataset.palette) {
        syncColorHelpers(ele);
        return true;
    }
    
    return false;
}

const CUSTOM_GIF_COMMAND_LIMIT = 20;

function getCustomGifCommandEntryId(command, url, id) {
    if (id) return String(id);
    const source = String(command || '') + '|' + String(url || '');
    if (source === '|') {
        return 'gif_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    }
    let hash = 0;
    for (let i = 0; i < source.length; i++) {
        hash = ((hash << 5) - hash + source.charCodeAt(i)) | 0;
    }
    return 'gif_' + Math.abs(hash);
}

function getCustomGifCommandAliases(command) {
    return String(command || '').split(',').map(alias => alias.trim()).filter(Boolean);
}

function getCustomGifCommandSourceUrl(entry) {
    const sourceDiv = document.getElementById('custom-gif-commands');
    let url = sourceDiv && sourceDiv.raw ? sourceDiv.raw : '';
    if (!url) {
        alert('Main GIF overlay link is not ready yet.');
        return '';
    }

    const commandInput = entry?.querySelector('.custom-command');
    const mediaUrlInput = entry?.querySelector('.custom-media-url');
    const command = commandInput?.value?.trim() || '';
    const id = getCustomGifCommandEntryId(command, mediaUrlInput?.value?.trim() || '', entry?.dataset.commandId);
    if (entry) entry.dataset.commandId = id;

    url = removeQueryParamWithValue(url, 'gifid');
    url = removeQueryParamWithValue(url, 'gifcommand');
    url = updateURL('gifid=' + encodeURIComponent(id), url);
    const aliases = getCustomGifCommandAliases(command);
    if (aliases.length) {
        url = updateURL('gifcommand=' + encodeURIComponent(aliases.join(',')), url);
    }
    return cleanURL(url);
}

function copyCustomGifCommandSource(entry, button) {
    const command = entry?.querySelector('.custom-command')?.value?.trim() || '';
    if (!command) {
        alert('Add a chat command first.');
        entry?.querySelector('.custom-command')?.focus();
        return;
    }

    const url = getCustomGifCommandSourceUrl(entry);
    if (!url) return;

    navigator.clipboard.writeText(url).then(function() {
        button?.classList.add('flashing');
        setTimeout(() => button?.classList.remove('flashing'), 500);
    }, function(err) {
        console.error('Could not copy text: ', err);
    });
}

function handleCustomGifCommand(ele, sync) {
    if (!ele.closest('.custom-gif-command-entry')) return false;
    
    const commands = Array.from(document.querySelectorAll('.custom-gif-command-entry')).map(entry => {
        const command = entry.querySelector('.custom-command')?.value?.trim() || '';
        const url = entry.querySelector('.custom-media-url')?.value?.trim() || '';
        const id = getCustomGifCommandEntryId(command, url, entry.dataset.commandId);
        entry.dataset.commandId = id;
        return { id, command, url };
    });
    
    if (sync) {
        chrome.runtime.sendMessage({
            cmd: "saveSetting", 
            type: "json", 
            setting: "customGifCommands", 
            value: JSON.stringify(commands)
        }, function (response) {});
    }
    
    return true;
}

function handlePollSettings(ele, sync) {
    if (!ele.closest('.options_group.poll') || !sync || !PollManager.currentPollId || window.isLoadingPoll) return;

    const poll = PollManager.savedPolls.find(p => p.id === PollManager.currentPollId);
    if (poll) {
        poll.settings = PollManager.getCurrentSettings();
        PollManager.savePollsToStorage();
    }
}

function updateSettings(ele, sync = true, value = null) {
    if (ele.target) {
        ele = this;
    }

    if (window.SSNLinkPrivacy) SSNLinkPrivacy.protectUrlInput(ele);
    if (ele.id === "popup-30-ultra") delete ele.dataset.presetUltra;

    if (ele.dataset.gameParam) {
        if (ele.closest('.game-config-section').style.display === 'none') return;
        if (sync && !ele.reportValidity()) return;
    }
    // Restore the fields on startup. Only the selected game or chat preset owns their URL options.
    if ((ele.dataset.param20 || ele.dataset.optionparam20 || ele.dataset.textparam20 || ele.dataset.param30 || ele.dataset.optionparam30 || ele.dataset.textparam30) && ele.closest) {
        const group = ele.closest("#turbobluff-config, #echokeep-config, #honeycomb-config, #lanternlake-config, #fossilclub-config, #shuttersafari-config, #break-puzzles-config, #chat-races-config, #rotation-config, #pixelpals-config, #homepage-chat-options, #classic-chat-options");
        if (group && group.style.display === "none") return;
    }
    // Keep the existing simpletts2 setting while presenting a positive name switch.
    if (ele.dataset.readSender) {
        const stored = document.querySelector('[data-param' + ele.dataset.readSender + '="simpletts2"]');
        if (stored) {
            stored.checked = !ele.checked;
            updateSettings(stored, sync);
        }
        return;
    }
    [1, 2, 10].forEach(function(index) {
        if (ele.dataset['param' + index] === 'simpletts2') {
            const toggle = document.getElementById('readSenderName' + index);
            if (toggle) toggle.checked = !ele.checked;
        }
    });
	
    
    const target = ele.dataset.target || null;
	
    // Handle custom gif commands
    if (handleCustomGifCommand(ele, sync)) return;
	
    // Handle poll settings
    handlePollSettings(ele, sync);
	
    // Handle delete parameters
    if (handleDelParam(ele, sync)) {
        // Continue with other settings
    }
    
    // Get all targets with their indices
    const targetMap = getTargetMap();
    
    // Auto-generate parameter targets from the map
    const paramTargets = Object.entries(targetMap).map(([targetName, index]) => ({
        type: `param${index}`,
        target: targetName
    }));
    
    // Try all regular parameter handlers
    for (const { type, target } of paramTargets) {
        if (handleElementParam(ele, target, type, sync, value)) {
            refreshLinks();
            return;
        }
    }
    
    // Auto-generate text parameter targets for all targets
    // This ensures we support all potential text params, even if they're not currently used
    const textParamTargets = Object.entries(targetMap).map(([targetName, index]) => ({
        type: `textparam${index}`,
        target: targetName
    }));
    
    for (const { type, target } of textParamTargets) {
        if (handleTextParam(ele, target, type, sync)) {
            refreshLinks();
            return;
        }
    }
    
    // Auto-generate option parameter targets for all targets
    // This ensures we support all potential options, even if they're not currently used
    const optionParamTargets = Object.entries(targetMap).map(([targetName, index]) => ({
        type: `optionparam${index}`,
        target: targetName
    }));
    
    for (const { type, target } of optionParamTargets) {
        if (handleOptionParam(ele, target, type, sync)) {
            refreshLinks();
            //return;
        }
    }
    
    // Handle "both" parameters (apply to all targets)
    if (handleBothParam(ele, sync)) {
        refreshLinks();
        return;
    }
    
    // Handle setting toggle
    if (handleSetting(ele, sync)) {
        return;
    }
    
    // Handle option settings (for UI controls)
    if (handleOptionSetting(ele, sync)) {
        return;
    }
    
    // Keep the Gemini picker on the existing text setting used by all chatbot callers.
    if (ele.dataset.textsetting === "geminimodel") populateGeminiModelSelect();

    // Handle text settings
    if (ele.dataset.textsetting && sync) {
        chrome.runtime.sendMessage({
            cmd: "saveSetting",
            type: "textsetting",
            target: target,
            setting: ele.dataset.textsetting,
            value: ele.value
        }, function (response) {});
        if (/^aiOverlay/.test(ele.dataset.textsetting)) {
            updateAiOverlayLinksFromCurrentState();
        }
        return;
    }
    
    // Handle number settings
    if (handleNumberSetting(ele, sync)) {
        if (ele.dataset.numbersetting === "aiOverlayScale") {
            updateAiOverlayLinksFromCurrentState();
        }
        refreshLinks();
        return;
    }
    
    // Handle special settings
    if (handleSpecialSettings(ele, sync)) {
        return;
    }
    
    // Handle color and palette settings
    if (handleColorAndPalette(ele)) {
        return;
    }
    
    refreshLinks();
}

function validateRoomId(roomId) {
	if (roomId == null || roomId === '') {
		return false;
	}
	let sanitizedId = String(roomId).trim();

	if (sanitizedId.length < 1) {
		return false;
	}
	const reservedValues = [
		'undefined',
		'null',
		'false',
		'true',
		'NaN',
		'default',
		'room',
		'lobby',
		'test',
		'nothing',
		'0',
		'1',
		'none'
	];
	if (reservedValues.includes(sanitizedId.toLowerCase())) {
		return false;
	}
	sanitizedId = sanitizedId.replace(/[^a-zA-Z0-9]/g, '_');
	if (/^_+$/.test(sanitizedId)) {
		return false;
	}
	if (sanitizedId.length < 2) {
		return false;
	}
	const MAX_LENGTH = 80;
	if (sanitizedId.length > MAX_LENGTH) {
		return false;
	}
	// throw new Error('Invalid room ID');
	return sanitizedId;
}

let overlayPreviewSequence = 0;

function multiAlertSoundVolume() {
    const enabled = document.querySelector('[data-param25="beepvolume"]');
    const volume = document.querySelector('[data-numbersetting25="beepvolume"]');
    return enabled && enabled.checked && volume ? Number(volume.value) / 100 : 0.35;
}

function setMultiAlertSound(input, value) {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const enabled = document.querySelector('[data-param25="beep"]');
    if (enabled && !enabled.checked) {
        enabled.checked = true;
        enabled.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

function attachMultiAlertSoundLibrary(inputId, alertType) {
    const input = document.getElementById(inputId);
    if (!input || !window.SSNSoundLibrary || document.getElementById(inputId + '-library')) return;
    const container = document.createElement('div');
    container.className = 'ssn-sound-host';
    const custom = document.createElement('details');
    custom.className = 'ssn-sound-custom';
    const summary = document.createElement('summary');
    summary.textContent = '📎 Custom sound URL / upload';
    custom.appendChild(summary);
    const inputRow = input.parentElement;
    const inputLabel = inputRow.querySelector('label');
    if (inputLabel) inputLabel.htmlFor = inputId;
    inputRow.insertAdjacentElement('beforebegin', container);
    inputRow.insertAdjacentElement('beforebegin', custom);
    custom.appendChild(inputRow);
    const picker = window.SSNSoundLibrary.attach({
        deferQuickPicks: true,
        get recommendFor() {
            const type = typeof alertType === 'string' ? alertType : alertType && alertType.value;
            if (isAmountAlertEffect(type)) return 'donation';
            if (type === 'auction') return 'victory';
            return type === 'like' ? 'reaction' : type;
        },
        container, input, id: inputId, label: ({
            'multi-alert-custombeep': 'Default alert sound',
            'multi-alert-likesound': 'Like sound',
            'multi-alert-followsound': 'Follow sound',
            'multi-alert-subsound': 'Subscription sound',
            'multi-alert-donosound': 'Donation sound',
            'multi-alert-bitssound': 'Bits / cheer sound',
            'multi-alert-raidsound': 'Raid sound',
            'multi-alert-auctionsound': 'Auction win sound',
            'multi-alert-hypesound': 'Hype train sound',
            'multi-alert-purchasesound': 'Purchase sound',
            'multi-alert-raidonlysound': 'Incoming raid sound',
            'multi-alert-newsubsound': 'New subscriber sound',
            'multi-alert-resubsound': 'Returning member sound',
            'multi-alert-giftsubsound': 'Gifted subscription sound',
            'multi-alert-superchatsound': 'Super Chat sound',
            'multi-alert-superstickersound': 'Super Sticker sound',
            'multi-alert-paidgiftsound': 'Paid gift sound'
        })[inputId] || '🔊 Sound (optional)',
        getValue: () => input.value,
        setValue: value => setMultiAlertSound(input, value),
        getChoices: () => SSNAlertPacks.soundChoices(input.value),
        setChoices: urls => {
            const value = SSNAlertPacks.encodeChoices(urls);
            if (value) setMultiAlertSound(input, value);
        },
        getPreview: () => SSNAlertPacks.pickSound(input.value),
        getSelectedLabel: () => {
            const count = SSNAlertPacks.soundChoices(input.value).length;
            return count ? 'Random set (' + count + ')' : '';
        },
        getVolume: multiAlertSoundVolume
    });
    if (alertType && typeof alertType !== 'string') alertType.addEventListener('change', picker.sync);
}

const overlayPreviewConfigs = Object.freeze({
    multialerts: {
        frameId: 'multi-alerts-preview-frame',
        divId: 'multialerts',
        localPath: 'multi-alerts.html',
        previewUrlSource: 'local',
        messageKey: 'multiAlertsPreview'
    }
});

const overlayPreviewState = {
    multialerts: { pending: null, timer: null, muted: false, loading: false, playOnLoad: false }
};

function getLocalOverlayUrl(path) {
    try {
        if (chrome?.runtime?.getURL) {
            return chrome.runtime.getURL(path);
        }
    } catch (error) {
        console.warn('Unable to build local overlay URL via chrome.runtime.getURL', error);
    }
    try {
        return new URL(path, window.location.href).toString();
    } catch (error) {
        console.warn('Unable to build local overlay URL via URL()', error);
        return path;
    }
}

function nextOverlayPreviewId(prefix) {
    overlayPreviewSequence += 1;
    return `${prefix}_${Date.now()}_${overlayPreviewSequence}`;
}

function createPreviewAvatarDataUri(label, bgColor, textColor = '#ffffff') {
    const source = String(label || 'SS');
    const initials = source
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('') || 'SS';
    const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">',
        `<rect width="128" height="128" rx="64" fill="${bgColor}"/>`,
        `<text x="64" y="76" text-anchor="middle" font-family="Arial, sans-serif" font-size="46" font-weight="700" fill="${textColor}">${initials}</text>`,
        '</svg>'
    ].join('');
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function createPreviewMediaDataUri(label, bgColor) {
    const safeLabel = String(label || 'Preview').slice(0, 18);
    const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">',
        '<defs>',
        `<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">`,
        `<stop offset="0%" stop-color="${bgColor}" stop-opacity="0.95"/>`,
        '<stop offset="100%" stop-color="#05070d" stop-opacity="1"/>',
        '</linearGradient>',
        '</defs>',
        '<rect width="320" height="180" rx="22" fill="url(#bg)"/>',
        '<circle cx="58" cy="46" r="18" fill="rgba(255,255,255,0.18)"/>',
        '<circle cx="112" cy="124" r="26" fill="rgba(255,255,255,0.12)"/>',
        '<path d="M240 42l34 18v30l-34 18-34-18V60z" fill="rgba(255,255,255,0.18)"/>',
        '<rect x="28" y="122" width="126" height="14" rx="7" fill="rgba(255,255,255,0.18)"/>',
        '<rect x="28" y="144" width="176" height="10" rx="5" fill="rgba(255,255,255,0.12)"/>',
        `<text x="214" y="138" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#ffffff">${safeLabel}</text>`,
        '</svg>'
    ].join('');
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function buildChatOverlayPreviewPayload(kind, overrides = {}) {
    const presetMap = {
        chat: {
            type: 'youtube',
            platform: 'youtube',
            chatname: 'SapheusOwO',
            chatmessage: 'This is how your overlay styling reads during a live chat moment.',
            subtitle: 'First time chatter',
            accent: '#ff4e45'
        },
        donation: {
            type: 'twitch',
            platform: 'twitch',
            chatname: 'campa',
            chatmessage: 'Keep up the great work!',
            hasDonation: '$10.00',
            subtitle: 'Sent from Twitch',
            accent: '#14b8a6'
        },
        member: {
            type: 'youtube',
            platform: 'youtube',
            chatname: 'steve',
            chatmessage: 'Happy to be here for another stream.',
            membership: 'New Member',
            subtitle: 'Tier 1 membership',
            accent: '#8b5cf6'
        },
        image: {
            type: 'kick',
            platform: 'kick',
            chatname: 'pixelbot',
            chatmessage: 'Media attachments and GIF-style content will appear like this.',
            contentimg: createPreviewMediaDataUri('HYPE', '#38bdf8'),
            subtitle: 'Shared a media reaction',
            accent: '#38bdf8'
        }
    };

    const preset = presetMap[kind] || presetMap.chat;
    const accent = overrides.accent || preset.accent;
    return {
        id: overrides.id || nextOverlayPreviewId(kind),
        timestamp: Date.now(),
        chatimg: overrides.chatimg || createPreviewAvatarDataUri(overrides.chatname || preset.chatname, accent),
        ...preset,
        ...overrides
    };
}

function buildOverlayPreviewPayload(previewKey, descriptor) {
    if (descriptor === false) {
        return false;
    }

    if (previewKey === 'multialerts') {
        if (descriptor && descriptor.countRule) return { category: descriptor.category, overrides: descriptor.overrides };
        return descriptor;
    }

    const normalizedDescriptor =
        typeof descriptor === 'string'
            ? { kind: descriptor }
            : descriptor || { kind: 'chat' };

    return buildChatOverlayPreviewPayload(
        normalizedDescriptor.kind || normalizedDescriptor.type || 'chat',
        normalizedDescriptor.overrides || {}
    );
}

function buildOverlayPreviewUrl(previewKey) {
    const config = overlayPreviewConfigs[previewKey];
    if (!config) {
        return '';
    }

    const sourceDiv = document.getElementById(config.divId);
    const rawUrl = typeof sourceDiv?.raw === 'string' ? sourceDiv.raw : '';
    let rawPreviewUrl = null;
    let rawParams = new URLSearchParams();

    if (rawUrl) {
        try {
            rawPreviewUrl = new URL(rawUrl, window.location.href);
            rawParams = new URLSearchParams(rawPreviewUrl.search);
        } catch (error) {
            console.warn('Unable to parse overlay preview raw URL', rawUrl, error);
        }
    }

    let previewUrl = null;
    if (config.previewUrlSource === 'raw' && rawPreviewUrl) {
        previewUrl = new URL(rawPreviewUrl.toString());
    } else {
        previewUrl = new URL(getLocalOverlayUrl(config.localPath));
    }

    rawParams.set('preview', '1');
    rawParams.set('embedded', '1');
    if (!rawParams.get('session')) {
        rawParams.set('session', 'preview');
    }

    previewUrl.hash = '';
    previewUrl.search = rawParams.toString();
    return previewUrl.toString();
}

function ensureAlertEffectForKey(key) {
    const match = /^effect([1-9]\d*)(?:enabled|type|media|sound|min|max)$/.exec(key);
    if (match && Number.isSafeInteger(Number(match[1]))) ensureAlertEffectRow(Number(match[1]));
}

function ensureAlertEffectRow(index) {
    const prefix = 'multi-alert-effect' + index;
    const existing = document.getElementById(prefix);
    if (existing) return existing;

    const list = document.getElementById('multi-alert-effect-list');
    const row = document.createElement('details');
    row.id = prefix;
    row.dataset.effectIndex = index;
    row.open = index === 1;
    row.style.cssText = 'width: 95%; margin-top: 6px;';
    row.innerHTML = document.getElementById('multi-alert-effect-template').innerHTML.replace(/\{n\}/g, index);
    // The original three slots have individually translated titles.
    if (index <= 3) row.querySelector('summary > span').dataset.translate = 'popup-alert-' + index;
    const next = Array.from(list.children).find(other => Number(other.dataset.effectIndex) > index);
    list.insertBefore(row, next || null);
    miniTranslate(row);
    attachAlertEffectControls(index);
    initializeInputHandlers(row);
    document.dispatchEvent(new Event('popup-alert-effects-changed'));
    return row;
}

function setupAlertEffectRows() {
    [1, 2, 3].forEach(ensureAlertEffectRow);
    document.getElementById('multi-alert-add').onclick = function() {
        let index = 4;
        while (document.getElementById('multi-alert-effect' + index)) index++;
        const row = ensureAlertEffectRow(index);
        row.open = true;
        row.querySelector('select[id$="-type"]').focus();
    };
}

const alertCountUnits = { raidonly: 'viewers', giftsub: 'gifted subs', paidgift: 'gifts', resub: 'months' };

function validAlertLimits(type, min, max) {
    if (min === null && max === null) return true;
    if (min !== null && max !== null && min > max) return false;
    if (alertCountUnits[type]) return [min, max].every(n => n === null || (Number.isSafeInteger(n) && n > 0));
    return isAmountAlertEffect(type) && [min, max].every(n => n === null || (Number.isFinite(n) && n >= 0));
}

function syncAlertLimitLabels(row, type) {
    const unit = alertCountUnits[type] || '';
    if ((row.dataset.countUnit || '') === unit) return;
    row.dataset.countUnit = unit;
    const limits = row.querySelector('.ssn-effect-advanced');
    const icon = { raidonly: '👥', giftsub: '🎁', paidgift: '🎁', resub: '📅' }[type];
    const title = limits.querySelector('summary');
    if (!title.dataset.original) title.dataset.original = title.textContent;
    title.textContent = unit ? 'Limits (' + unit + ')' : title.dataset.original;
    ['min', 'max'].forEach(key => {
        const input = document.getElementById(row.id + '-' + key);
        const field = limits.querySelector('label[for="' + input.id + '"]');
        field.querySelector('.popup-control-icon').textContent = icon || '💵';
        const label = field.querySelector('span:last-child');
        if (!label.dataset.original) label.dataset.original = label.textContent;
        label.textContent = unit ? (key === 'min' ? 'Minimum ' : 'Maximum ') + unit : label.dataset.original;
        input.inputMode = unit ? 'numeric' : 'decimal';
        if (key === 'min') input.placeholder = unit ? 'Any count' : 'Any amount';
    });
}

function isAmountAlertEffect(category) {
    return category === 'donation' || category === 'bits' || category === 'cheers-kicks';
}

function attachAlertEffectControls(index) {
	const prefix = 'multi-alert-effect' + index;
	const enabled = document.getElementById(prefix + '-enabled');
	const savedState = document.getElementById(prefix + '-state');
	const status = document.getElementById(prefix + '-status');
	const setField = function(key, value) {
		const input = document.getElementById(prefix + '-' + key);
		input.value = value;
		input.dispatchEvent(new Event('change', { bubbles: true }));
	};
	document.getElementById(prefix + '-clear-sound').addEventListener('click', function() {
		if (window.SSNSoundLibrary) window.SSNSoundLibrary.stop();
		setField('sound', '');
		status.textContent = 'Sound cleared. Default alert audio still applies.';
	});
	document.getElementById(prefix + '-reset').addEventListener('click', function() {
		if (window.SSNSoundLibrary) window.SSNSoundLibrary.stop();
		['media', 'sound', 'min', 'max', 'state'].forEach(key => setField(key, ''));
		setField('type', 'donation');
		status.textContent = 'Alert reset. Other alerts are unchanged.';
	});
	['type', 'media', 'sound', 'min', 'max', 'state'].forEach(function(key) {
		document.getElementById(prefix + '-' + key).addEventListener('input', syncAlertEffectSummaries);
		document.getElementById(prefix + '-' + key).addEventListener('change', syncAlertEffectSummaries);
	});
	enabled.addEventListener('change', function() {
		savedState.value = enabled.checked ? '' : 'false';
		savedState.dispatchEvent(new Event('change', { bubbles: true }));
		status.textContent = enabled.checked ? 'Alert enabled.' : 'Alert paused. Settings kept.';
	});
	document.getElementById(prefix + '-preset').addEventListener('click', function() {
		const values = { type: 'donation', min: '100', max: '100', state: '' };
		if (!document.getElementById(prefix + '-sound').value.trim()) values.sound = './audio/catalog/voice-en-friendly-thanks-donation.mp3';
		Object.keys(values).forEach(function(key) {
			const input = document.getElementById(prefix + '-' + key);
			input.value = values[key];
			input.dispatchEvent(new Event('change', { bubbles: true }));
		});
		const audio = document.querySelector('[data-param25="beep"]');
		if (!audio.checked) { audio.checked = true; audio.dispatchEvent(new Event('change', { bubbles: true })); }
		document.getElementById(prefix + '-min').closest('details').open = true;
		status.textContent = 'Exactly $100 USD. Sound ready; add media if you like.';
	});
	document.getElementById(prefix + '-test').addEventListener('click', function() {
		if (!enabled.checked) { status.textContent = 'Enable this alert before testing.'; enabled.focus(); return; }
		const category = document.getElementById(prefix + '-type').value || 'donation';
		const minText = document.getElementById(prefix + '-min').value.trim();
		const maxText = document.getElementById(prefix + '-max').value.trim();
		const min = minText ? Number(minText) : null;
		const max = maxText ? Number(maxText) : null;
		if (!validAlertLimits(category, min, max)) {
			alert(alertCountUnits[category] ? 'Use positive whole numbers in order, or leave the limits blank.' : 'Use a valid USD range for donations or bits. Leave limits blank for other events.');
			return;
		}
		const amount = min !== null ? min : max;
		const descriptor = buildMultiAlertPreviewDescriptor(category, amount);
		if (category === 'donation' || category === 'bits') {
			const testAmount = amount !== null ? amount : 100;
			descriptor.overrides.hasDonation = category === 'bits' ? String(testAmount * 100) + ' bits' : '$' + testAmount + ' USD';
			descriptor.overrides.donoValue = testAmount;
		}
		document.getElementById('wrapper-multi-alert-preview-options').checked = true;
		const preview = document.getElementById('multi-alerts-preview-frame');
		preview.scrollIntoView({ block: 'center' });
		preview.focus({ preventScroll: true });
		sendOverlayPreview('multialerts', descriptor);
	});
	['Media', 'Sound'].forEach(function(kind) {
		if (kind === 'Sound') attachMultiAlertSoundLibrary(prefix + '-sound', document.getElementById(prefix + '-type'));
		const btnId = 'uploadMultiEffect' + index + kind + 'Btn';
		document.getElementById(btnId).onclick = function() {
			openHostedMediaUploadForInput(document.getElementById('multi-alert-effect' + index + '-' + kind.toLowerCase()), btnId);
		};
	});
}

function syncAlertEffectSummaries() {
    document.querySelectorAll('#multi-alert-effect-list > details').forEach(row => {
        const prefix = row.id;
        const summary = document.getElementById(prefix + '-summary');
        const value = key => document.getElementById(prefix + '-' + key).value.trim();
        const media = value('media'), sound = value('sound');
        const parts = [];
        syncAlertLimitLabels(row, value('type'));
        const paused = value('state') === 'false';
        document.getElementById(prefix + '-enabled').checked = !paused;
        const configured = !!(media || sound);
        summary.dataset.activeEffect = String(configured && !paused);
        if (paused) parts.push('Paused');
        if (!configured) parts.push('Not configured');
        else {
            const type = document.getElementById(prefix + '-type');
            parts.push(type.options[type.selectedIndex].textContent);
            const min = value('min'), max = value('max');
            if (min || max) {
                const unit = alertCountUnits[type.value];
                if (!validAlertLimits(type.value, min ? Number(min) : null, max ? Number(max) : null)) parts.push('Check limits');
                else if (unit) parts.push((min && max ? min === max ? min : min + '-' + max : min ? min + '+' : 'up to ' + max) + ' ' + unit);
                else parts.push(min && max && Number(min) === Number(max) ? 'exactly $' + Number(min) + ' USD' : (min && max ? '$' + Number(min) + '–$' + Number(max) + ' USD' : min ? '$' + Number(min) + '+ USD' : 'up to $' + Number(max) + ' USD'));
            }
            if (media) parts.push('Media');
            if (sound) {
                const entry = window.SSNSoundLibrary && window.SSNSoundLibrary.sounds.find(item => item.url === sound);
                const count = SSNAlertPacks.soundChoices(sound).length;
                parts.push(count ? 'Random set (' + count + ')' : entry ? entry.name : 'Custom sound');
            } else parts.push('Default sound');
        }
        summary.textContent = parts.join(' · ');
    });
}

function syncOverlayPreview(previewKey, force = false) {
    if (previewKey === 'multialerts' && window.SSNAlertPacks) {
        const config = SSNAlertPacks.parse(document.getElementById('multi-alert-pack').value);
        const pack = config && SSNAlertPacks.packs.find(item => item.id === config.id);
        document.getElementById('multi-alert-pack-name').textContent = pack ? ' · ' + pack.name : '';
    }
    syncAlertEffectSummaries();
    if (window.SSNSoundLibrary) window.SSNSoundLibrary.syncAll();
    const config = overlayPreviewConfigs[previewKey];
    if (!config) {
        return;
    }

    const frame = document.getElementById(config.frameId);
    if (!frame) {
        return;
    }

    // The closed preview should not parse an overlay or create an AudioContext
    // on every menu opening. Once loaded, keep it in sync even when collapsed.
    const section = frame.closest('.collapsible');
    const toggle = section && section.querySelector('input.collapsible-input');
    if (!force && !frame.dataset.currentPreviewUrl && toggle && !toggle.checked) return;

    const nextUrl = buildOverlayPreviewUrl(previewKey);
    if (frame.dataset.currentPreviewUrl === nextUrl) {
        replayOverlayPreview(previewKey, { silent: true });
        return;
    }

    frame.dataset.currentPreviewUrl = nextUrl;
    overlayPreviewState[previewKey].loading = true;
    frame.src = nextUrl;
}

function replayOverlayPreview(previewKey, options = {}) {
    const config = overlayPreviewConfigs[previewKey];
    const state = overlayPreviewState[previewKey];
    if (!config || !state) {
        return;
    }

    const frame = document.getElementById(config.frameId);
    if (!frame || !frame.contentWindow || state.pending === null) {
        return;
    }

    if (state.timer) {
        clearTimeout(state.timer);
        state.timer = null;
    }

    const payload = buildOverlayPreviewPayload(previewKey, state.pending);
    frame.contentWindow.postMessage({ [config.messageKey]: false }, '*');
    state.timer = setTimeout(() => {
        if (frame.contentWindow) {
            const messagePayload =
                payload === false
                    ? false
                    : {
                        __multiAlertsPreviewEnvelope: true,
                        payload,
                        silent: Boolean(options.silent) || Boolean(state.muted)
                    };
            frame.contentWindow.postMessage({ [config.messageKey]: messagePayload }, '*');
        }
        state.timer = null;
    }, 40);
}

function sendOverlayPreview(previewKey, descriptor) {
    const config = overlayPreviewConfigs[previewKey];
    const state = overlayPreviewState[previewKey];
    if (!config || !state) {
        return;
    }

    const frame = document.getElementById(config.frameId);
    if (!frame) {
        return;
    }

    state.pending = descriptor;
    if (descriptor === false) {
        state.playOnLoad = false;
        if (state.timer) {
            clearTimeout(state.timer);
            state.timer = null;
        }
        if (frame.contentWindow) {
            frame.contentWindow.postMessage({ [config.messageKey]: false }, '*');
        }
        return;
    }

    syncOverlayPreview(previewKey, true);
    if (state.loading) {
        // Keep an explicit first test (including its sound) until the lazy frame
        // is ready. Ordinary settings refreshes still replay silently.
        state.playOnLoad = true;
        return;
    }
    replayOverlayPreview(previewKey, { silent: false });
}

function syncMultiAlertsPreview() {
    syncOverlayPreview('multialerts');
}

function replayMultiAlertsPreview() {
    replayOverlayPreview('multialerts');
}

function sendMultiAlertsPreview(payload) {
    sendOverlayPreview('multialerts', payload);
}

const MULTI_ALERT_PREVIEW_PLATFORMS = Object.freeze({
    tiktok: {
        type: 'tiktok',
        platform: 'tiktok',
        accent: '#fe2c55',
        avatarLabel: 'RW',
        chatname: 'Riftwalker',
        subscriptionLabel: 'Creator Subscriber',
        subscriptionSubtitle: 'Subscriber badge unlocked',
        donationAmount: '100 Diamonds',
        donationValue: 0.5,
        donationMessage: 'Sent Rose x100',
        donationMediaLabel: 'ROSE',
        bitsAmount: '350 Diamonds',
        bitsMessage: 'Diamond shower incoming!',
        raidMessage: 'Dropped in with 42 viewers!'
    },
    twitch: {
        type: 'twitch',
        platform: 'twitch',
        accent: '#9146ff',
        avatarLabel: 'TW',
        chatname: 'CaptainSquawk',
        subscriptionLabel: 'Tier 1',
        subscriptionSubtitle: 'Tier 1 subscription',
        donationAmount: '$10.00',
        donationValue: 10,
        donationMessage: 'Keep up the great work!',
        donationMediaLabel: 'HYPE',
        bitsAmount: '500 bits',
        bitsMessage: 'Cheer train incoming!',
        raidMessage: 'Raiding with 42 viewers!'
    },
    youtube: {
        type: 'youtube',
        platform: 'youtube',
        accent: '#ff3b30',
        avatarLabel: 'YT',
        chatname: 'StudioPixel',
        subscriptionLabel: 'New Member',
        subscriptionSubtitle: 'Channel membership joined',
        donationAmount: '$10.00',
        donationValue: 10,
        donationMessage: 'Sent a Super Chat to support the stream!',
        donationMediaLabel: 'LIVE',
        bitsAmount: '500 cheers',
        bitsMessage: 'The live chat is popping off!',
        raidMessage: 'Sending 42 viewers over from live chat!'
    },
    kick: {
        type: 'kick',
        platform: 'kick',
        accent: '#53fc18',
        avatarLabel: 'KK',
        chatname: 'GreenRoom',
        subscriptionLabel: 'Kick Subscriber',
        subscriptionSubtitle: 'Channel support renewed',
        donationAmount: '$10.00',
        donationValue: 10,
        donationMessage: 'Tipped to keep the stream rolling!',
        donationMediaLabel: 'TIP',
        bitsAmount: '500 hype',
        bitsMessage: 'Hype meter kicked up a notch!',
        raidMessage: 'Rolling in with 42 viewers!'
    }
});

function getMultiAlertPreviewPlatformKey() {
    return document.getElementById('multi-alert-preview-platform')?.value || 'tiktok';
}

function formatCustomEventTranslation(settingKey, fallback, values = {}) {
    const input = document.querySelector(`[data-textsetting="${settingKey}"]`);
    let template = input && typeof input.value === 'string' && input.value.trim() ? input.value.trim() : fallback;
    Object.keys(values).forEach((key) => {
        template = template.replace(new RegExp(`\\{${key}\\}`, 'g'), String(values[key] ?? ''));
    });
    return template;
}

function buildMultiAlertPreviewDescriptor(category, amount) {
    if (alertCountUnits[category]) {
        const count = amount || (category === 'raidonly' ? 42 : 5);
        const base = category === 'raidonly' ? 'raid' : category === 'paidgift' ? 'donation' : 'subscription';
        const descriptor = buildMultiAlertPreviewDescriptor(base);
        descriptor.countRule = { category, count };
        const sample = descriptor.overrides;
        if (category === 'raidonly') {
            sample.meta = { viewers: count };
            sample.chatmessage = 'Raiding with ' + count + ' viewers!';
        } else if (category === 'paidgift') {
            sample.event = 'gift';
            sample.meta = { repeatCount: count };
            sample.title = 'Rose';
            sample.hasDonation = 'Rose x' + count;
            delete sample.donoValue;
            sample.chatmessage = 'Sent a gift';
        } else {
            sample.event = category === 'resub' ? 'resub' : 'subscription_gift';
            sample.meta = category === 'resub' ? { cumulativeMonths: count } : { total: count };
            sample.subtitle = count + ' ' + alertCountUnits[category];
            sample.chatmessage = sample.subtitle;
        }
        return descriptor;
    }
    const platformKey = getMultiAlertPreviewPlatformKey();
    const profile = MULTI_ALERT_PREVIEW_PLATFORMS[platformKey] || MULTI_ALERT_PREVIEW_PLATFORMS.tiktok;
    const commonOverrides = {
        type: profile.type,
        platform: profile.platform,
        chatname: profile.chatname,
        chatimg: createPreviewAvatarDataUri(profile.avatarLabel, profile.accent)
    };
    const followMessage = platformKey === 'twitch'
        ? formatCustomEventTranslation('customTwitchFollowMessage', `${profile.chatname} has started following`, { name: profile.chatname })
        : `${profile.chatname} has started following`;
    const subscriptionMessage = platformKey === 'twitch'
        ? formatCustomEventTranslation('customTwitchSubscribedAtTierMessage', `${profile.chatname} has subscribed at tier 1`, { name: profile.chatname, tier: '1' })
        : `${profile.chatname} has subscribed`;

    switch (category) {
        case 'purchase':
            return { category, overrides: { chatname: profile.chatname, chatimg: commonOverrides.chatimg } };
        case 'cheers-kicks':
            if (Number.isFinite(amount)) commonOverrides.donoValue = amount;
            return { category, overrides: commonOverrides };
        case 'like':
            return { category, overrides: { ...commonOverrides, event: 'liked' } };
        case 'follow':
            return {
                category,
                overrides: {
                    ...commonOverrides,
                    event: 'new_follower',
                    chatmessage: followMessage
                }
            };
        case 'subscription':
            return {
                category,
                overrides: {
                    ...commonOverrides,
                    event: 'new_subscriber',
                    membership: profile.subscriptionLabel,
                    subtitle: profile.subscriptionSubtitle,
                    chatmessage: subscriptionMessage
                }
            };
        case 'donation':
            return {
                category,
                overrides: {
                    ...commonOverrides,
                    event: platformKey === 'tiktok' ? 'gift' : 'donation',
                    hasDonation: profile.donationAmount,
                    donoValue: profile.donationValue,
                    chatmessage: profile.donationMessage,
                    contentimg: createPreviewMediaDataUri(profile.donationMediaLabel, profile.accent),
                    title: platformKey === 'tiktok' ? 'Rose' : ''
                }
            };
        case 'bits':
            return {
                category,
                overrides: {
                    ...commonOverrides,
                    event: 'cheer',
                    hasDonation: profile.bitsAmount,
                    chatmessage: profile.bitsMessage,
                    contentimg: createPreviewMediaDataUri('500', profile.accent),
                    meta: { bits: 500 }
                }
            };
        case 'raid':
            return {
                category,
                overrides: {
                    ...commonOverrides,
                    event: 'raid',
                    chatmessage: profile.raidMessage,
                    contentimg: createPreviewMediaDataUri('RAID', profile.accent),
                    meta: { viewers: 42 }
                }
            };
        case 'auction':
            // Auction wins come from live-shopping platforms; the overlay mock fills in the meta snapshot.
            return {
                category,
                overrides: {
                    type: 'whatnot',
                    platform: 'whatnot',
                    chatname: profile.chatname
                }
            };
        case 'hype':
            return {
                category,
                overrides: {
                    type: 'twitch',
                    platform: 'twitch'
                }
            };
        default:
            return null;
    }
}

function buildTestAlertPayload(category, overrides = {}) {
    if (category === 'hype') {
        return {
            type: 'twitch',
            event: 'hype_train',
            meta: {
                id: nextOverlayPreviewId('test-hype'),
                testMessage: true,
                phase: 'progress',
                level: 3,
                progress: 120,
                goal: 400,
                total: 1320,
                trainType: 'regular'
            }
        };
    }

    const payloads = {
        like: {
            type: 'tiktok',
            event: 'liked',
            chatname: 'Jess',
            chatmessage: 'sent a like'
        },
        follow: {
            type: 'twitch',
            event: 'new_follower',
            chatname: 'Jess',
            chatimg: 'https://socialstream.ninja/media/user1.jpg',
            chatmessage: 'Jess has started following'
        },
        subscription: {
            type: 'twitch',
            event: 'new_subscriber',
            chatname: 'Markus',
            chatimg: 'https://socialstream.ninja/media/user2.jpg',
			chatmessage: 'Markus has subscribed at tier 1',
            membership: 'Tier 1',
            subtitle: 'Tier 1 subscription'
        },
        donation: {
            type: 'twitch',
            event: 'donation',
            chatname: 'Priya',
            chatimg: 'https://socialstream.ninja/media/user3.jpg',
            chatmessage: 'Keep up the great work!',
            hasDonation: '$10.00'
        },
        bits: {
            type: 'twitch',
            event: 'cheer',
            chatname: 'Ava',
            chatimg: 'https://socialstream.ninja/media/user4.png',
            chatmessage: 'Cheer train incoming!',
            hasDonation: '500 bits',
            meta: { bits: 500 }
        },
        raid: {
            type: 'twitch',
            event: 'raid',
            chatname: 'CaptainSquawk',
            chatimg: 'https://socialstream.ninja/media/user5.jpg',
            chatmessage: 'Raiding with 42 viewers!',
            meta: { viewers: 42 }
        }
    };
    const payload = payloads[category];
    if (!payload) {
        return null;
    }

    return {
        ...payload,
        ...overrides,
        meta: {
            ...(payload.meta || {}),
            ...(overrides.meta || {})
        }
    };
}

function buildTipJarTestDonationPayload(kind) {
    const payloads = {
        'facebook-stars': {
            type: 'facebook',
            platform: 'facebook',
            chatname: 'Star Supporter',
            chatmessage: 'Testing Facebook Stars',
            hasDonation: '500 Stars',
            donoValue: 5,
            chatimg: createPreviewAvatarDataUri('FB', '#1877f2')
        },
        'youtube-superchat': {
            type: 'youtube',
            platform: 'youtube',
            event: 'superchat',
            chatname: 'SuperChat Fan',
            chatmessage: 'Testing a Super Chat donation',
            hasDonation: '$10.00',
            donoValue: 10,
            chatimg: createPreviewAvatarDataUri('YT', '#ff0033')
        },
        'twitch-bits': {
            type: 'twitch',
            platform: 'twitch',
            event: 'cheer',
            chatname: 'Bits Tester',
            chatmessage: 'Testing Twitch bits',
            hasDonation: '500 bits',
            donoValue: 5,
            chatimg: createPreviewAvatarDataUri('TW', '#9146ff'),
            meta: { bits: 500 }
        },
        'tiktok-hearts': {
            type: 'tiktok',
            platform: 'tiktok',
            event: 'gift',
            chatname: 'Heart Sender',
            chatmessage: 'Testing TikTok hearts',
            hasDonation: '100 hearts',
            donoValue: 1,
            chatimg: createPreviewAvatarDataUri('TT', '#fe2c55'),
            meta: { giftName: 'Hearts', giftCount: 100 }
        }
    };

    const payload = payloads[kind];
    if (!payload) {
        return null;
    }

    return {
        ...payload,
        id: nextOverlayPreviewId('tipjar_test'),
        timestamp: Date.now()
    };
}

function attachTipJarTestDonationButtons() {
    document.querySelectorAll('[data-tipjar-test]').forEach(function(button) {
        button.addEventListener('click', function() {
            const payload = buildTipJarTestDonationPayload(button.getAttribute('data-tipjar-test'));
            if (!payload) {
                return;
            }
            chrome.runtime.sendMessage({ cmd: 'testAlert', payload }, function() {
                log('ignore callback for this action');
            });
        });
    });
}

var reactionPreviewSample = null;
var reactionTestFeedback = null;

function reactionSampleLabel(sample) {
    // Keep a Latin platform name separate from a translated label beginning with a number.
    const label = (source, name) => source + ' · ' + (document.documentElement.dir === 'rtl' ? '\u2068' + name + '\u2069' : name);
    if (sample.button) {
        const source = sample.button.closest('.reaction-sample-row').querySelector('strong').textContent.trim();
        return label(source, sample.button.textContent.trim());
    }
    if (sample.type === 'youtube') return label('YouTube Live', getTranslation('reaction-thumb', 'Thumbs-up'));
    const count = sample.taps[0];
    return label('TikTok', count ? formatPopupTranslation('reaction-taps', 'Taps: {count}', { count }) : getTranslation('reaction-page', 'Page like'));
}

function reactionSampleCaption(sample, minimum) {
    const label = reactionSampleLabel(sample);
    if (!minimum || sample.type !== 'tiktok' || !sample.isLike) return label;
    const previous = sample.previousTaps || 0;
    const taps = sample.taps.reduce((sum, batch) => sum + batch, previous);
    if (!taps) return label + ' · ' + getTranslation('reaction-needs-count', 'Requires counted taps');
    if (taps < minimum) return label + ' · ' + formatPopupTranslation('reaction-taps', 'Taps: {count}', { count: taps + '/' + minimum });
    if (previous >= minimum) return label + ' · ' + getTranslation('reaction-triggered', 'Combo already triggered');
    return label;
}

function updateReactionSampleStatus() {
    const status = document.getElementById('reactions-sample-status');
    if (!status || !reactionTestFeedback) return;
    const { sample, minimum, sent } = reactionTestFeedback;
    const message = sent ? getTranslation('reaction-sent', 'Test requested for your open overlay.')
        : getTranslation('reaction-enable', 'Turn on Social Stream Ninja to test the open overlay.');
    const feedback = reactionSampleCaption(sample, minimum) + ' · ' + message;
    if (status.textContent !== feedback) status.textContent = feedback;
}

function validReactionMinimum(input, raw) {
    const count = Number(raw);
    if (Number.isInteger(count) && count >= Number(input.min) && count <= Number(input.max)) {
        input.dataset.validMinimum = String(count);
    }
    return input.dataset.validMinimum || input.defaultValue;
}

function syncReactionStylePreview() {
    const motion = document.getElementById('reactions-motion-preview');
    if (!motion) return;
    const checked = key => document.querySelector('input[data-param27="' + key + '"]').checked;
    const number = (key, fallback) => checked(key) ? Number(document.querySelector('[data-numbersetting27="' + key + '"]').value) || fallback : fallback;
    const minimum = number('minlikes', 0);
    const sample = reactionPreviewSample || { isLike: true, type: 'tiktok', taps: [minimum], icon: '❤️' };
    const select = document.getElementById('reactions-like-style');
    const option = select.options[select.selectedIndex] || select.options[0];
    const quantity = document.getElementById('reactions-quantity').value;
    const configuredBurst = Math.floor(number('burst', 6));
    const burst = configuredBurst > 0 ? configuredBurst : 6;
    const configuredLimit = Math.floor(number('limit', 60));
    const limit = configuredLimit >= 10 ? configuredLimit : 60;
    let taps = sample.previousTaps || 0;
    let count = 0;
    for (const batch of sample.taps) {
        const previous = taps;
        taps += batch;
        const filtered = minimum && sample.type === 'tiktok' && sample.isLike;
        if (filtered && (previous >= minimum || taps < minimum)) continue;
        count += getReactionIconCount(sample.isLike, filtered ? taps : 0, quantity, burst, checked('triple'), limit);
    }
    const caption = document.getElementById('reactions-preview-source');
    const platformExamples = option.value === 'platform' && !reactionPreviewSample && !minimum && count >= 3
        ? [{ type: 'tiktok', name: 'TikTok', icon: '❤️' }, { type: 'youtube', name: 'YouTube Live', icon: '👍' }, { type: 'zoom', name: 'Zoom', icon: '👏' }]
        : null;
    const label = platformExamples ? platformExamples.map(example => example.name).join(' · ') : reactionSampleCaption(sample, minimum);
    caption.textContent = label;
    const fall = document.getElementById('reactions-direction').value === 'fall';
    const align = checked('align') ? document.getElementById('reactions-align-select').value : '';
    const corner = align === 'left-corner' || align === 'right-corner';
    const layout = checked('layout') ? document.getElementById('reactions-layout-select').value : 'spread';
    const center = checked('centerorigin');
    const scale = number('scale', 1), speed = number('speed', 1);
    const style = sample.isLike ? option.value : 'platform';
    const key = JSON.stringify([label, count, style, sample.icon, fall, align, layout, center, scale, speed, limit]);
    const description = [label, formatPopupTranslation('reaction-icons', 'Icons: {count}', { count }),
        document.getElementById('reactions-direction').selectedOptions[0].textContent];
    if (corner) description.push(document.getElementById('reactions-align-select').selectedOptions[0].textContent);
    motion.setAttribute('aria-label', description.join(' · '));
    if (motion.dataset.previewKey === key) return;
    motion.dataset.previewKey = key;
    motion.dataset.direction = fall ? 'fall' : 'rise';
    motion.toggleAttribute('data-corner', corner);
    motion.style.setProperty('--preview-size', (24 * scale) + 'px');
    motion.style.setProperty('--preview-duration', (2.6 / speed) + 's');
    const stage = motion.firstElementChild;
    stage.textContent = '';
    const icons = style === 'emoji' ? ['❤️', '🎉', '👏', '🔥', '👍', '✨'] : ['❤️', '🧡', '💛', '💚', '💙', '💖'];
    const anchor = align === 'left' ? 20 : align === 'right' ? 80 : 50;
    const spread = center ? 0 : layout === 'spread' ? (align ? 26 : 75) : 12;
    // The thumbnail shows the visible part of the burst. Imported links can specify larger limits.
    const visible = Math.min(count, limit, 90);
    for (let i = 0; i < visible; i++) {
        const icon = document.createElement('span');
        if (style === 'platform') {
            const example = platformExamples ? platformExamples[i % platformExamples.length] : sample;
            icon.textContent = example.icon;
            const heartSource = getReactionHeartSource(example.type, example.icon);
            if (heartSource) icon.dataset.heartSource = heartSource;
        }
        else if (option.hasAttribute('data-art')) {
            icon.className = 'reaction-art';
            icon.dataset.art = style;
        } else if (style === 'pixel') icon.className = 'pixel-heart';
        else icon.textContent = icons[i % icons.length];
        const part = (i * 0.618 + 0.15) % 1;
        let left = center ? 50 : anchor;
        if (corner) left = align === 'right-corner' ? 95 : 5;
        else if (visible > 1) left += (part - 0.5) * spread;
        icon.style.left = left + '%';
        const drift = corner ? (align === 'right-corner' ? -1 : 1) * (8 + part * (layout === 'column' ? 8 : 54)) : (part - 0.5) * (layout === 'fountain' ? 75 : 16);
        icon.style.setProperty('--preview-drift', drift + 'px');
        const stillY = visible === 1 ? 50 : 20 + (i * 37) % 60;
        icon.style.setProperty('--preview-still-y', (fall ? 100 - stillY : stillY) + '%');
        icon.style.animationDelay = (-(0.8 + (i * 0.32) % 2.6) / speed) + 's';
        stage.appendChild(icon);
    }
    motion.hidden = false;
}

function reactionSampleImage(emoji) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 72;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.font = '60px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 36, 38);
    return canvas.toDataURL('image/png');
}

function attachReactionSourceTests() {
    const panel = document.getElementById('wrapper-reactions-samples');
    if (!panel) return;
    let tapViewer;
    let lastTapAt = 0, tapCount = 0;
    let lastTapMinimum;
    let latestSample;
    panel.addEventListener('click', function(event) {
        const button = event.target.closest('button[data-reaction-sample]');
        if (!button) return;
        const sample = button.dataset.reactionSample;
        const id = nextOverlayPreviewId('reaction-test');
        const type = sample.split('-')[0];
        const message = { id, type, event: 'liked', chatname: 'Test viewer', textonly: true, meta: { source: 'popup_test' } };
        let messages = [message];
        let icon = '❤️';
        let previousTaps = 0;
        switch (sample) {
            case 'tiktok-page':
                break;
            case 'tiktok-tap':
            case 'tiktok-combo': {
                const combo = sample === 'tiktok-combo';
                if (!combo && !tapViewer) tapViewer = id;
                if (!combo) {
                    const now = Date.now();
                    const minimum = document.querySelector('input[data-param27="minlikes"]').checked ? document.getElementById('reactions-minlikes').value : '';
                    previousTaps = minimum === lastTapMinimum && now - lastTapAt < 10000 ? tapCount : 0;
                    tapCount = previousTaps + 1;
                    lastTapAt = now;
                    lastTapMinimum = minimum;
                }
                messages = (combo ? [4, 6] : [1]).map(function(count, i) {
                    const batchId = id + '-' + i;
                    return { ...message, id: batchId, userid: combo ? id : tapViewer,
                        meta: { ...message.meta, roomId: 'ssn-reaction-samples', messageId: batchId, likeCount: count } };
                });
                break;
            }
            case 'youtube-like':
            case 'youtube-heart':
            case 'zoom-clap':
            case 'zoom-celebrate':
            case 'zoom-star': {
                const youtube = type === 'youtube';
                const emoji = { 'youtube-like': '👍', 'youtube-heart': '❤️', 'zoom-clap': '👏', 'zoom-celebrate': '🎉', 'zoom-star': '⭐' }[sample];
                icon = emoji;
                const image = reactionSampleImage(emoji);
                message.event = 'reaction';
                message.chatname = youtube ? 'YouTube Live' : '';
                message.textonly = !image;
                message.chatmessage = image ? '<img src="' + image + '" alt="' + emoji + '">' : emoji;
                if (youtube) {
                    message.contentimg = image;
                    message.meta.reactionType = emoji;
                    message.meta.reactionImage = image;
                }
                break;
            }
            case 'ebay-heart':
            case 'meetme-heart':
                message.event = 'reaction';
                message.chatname = type === 'ebay' ? 'eBay Live' : 'MeetMe';
                message.meta.reactionType = 'heart';
                break;
            case 'meetme-liked':
                message.meta.reactionType = 'heart';
                break;
            case 'instagram-like':
                break;
            default:
                return;
        }
        const preview = { button, type, icon, previousTaps,
            isLike: message.event === 'liked', taps: messages.map(payload => payload.meta.likeCount || 0) };
        reactionPreviewSample = preview;
        syncReactionStylePreview();
        const minimum = document.querySelector('input[data-param27="minlikes"]').checked ? Number(document.getElementById('reactions-minlikes').value) : 0;
        latestSample = id;
        messages.forEach(function(payload) {
            chrome.runtime.sendMessage({ target: 'reactions', message: payload }, function(response) {
                const error = chrome.runtime.lastError;
                if (latestSample !== id) return;
                const sent = !error && !!response && response.state !== false;
                if (!sent) latestSample = null;
                reactionTestFeedback = { sample: preview, minimum, sent };
                updateReactionSampleStatus();
            });
        });
    });
}

function attachReactionTestButton() {
    var button = document.getElementById('test-reaction-button');
    if (!button) {
        return;
    }
    syncReactionStylePreview();
    button.addEventListener('click', function() {
        const minLikes = document.querySelector('input[data-param27="minlikes"]');
        const style = document.getElementById('reactions-like-style');
        const previewLike = style && style.value !== 'platform' &&
            (style.value || document.getElementById('reactions-quantity').value || document.getElementById('reactions-direction').value);
        if ((minLikes && minLikes.checked) || previewLike) {
            const count = minLikes && minLikes.checked ? Number(document.getElementById('reactions-minlikes').value) : 1;
            reactionPreviewSample = { type: 'tiktok', isLike: true, taps: [count], icon: '❤️' };
            syncReactionStylePreview();
            const sample = Date.now().toString();
            chrome.runtime.sendMessage({ target: 'reactions', message: {
                type: 'tiktok', event: 'liked', chatname: 'Test viewer', userid: 'sample-' + sample,
                meta: { source: 'popup_test', likeCount: count, messageId: sample }
            } }, function() {});
            return;
        }
        reactionPreviewSample = { type: 'youtube', isLike: false, taps: [0], icon: '👍' };
        syncReactionStylePreview();
        chrome.runtime.sendMessage({
            message: {
                chatname: 'YouTube Live',
                chatmessage: '<span class="reaction-heart">👍</span>',
                chatimg: '',
                contentimg: '',
                // Chat body representation only: true is literal text without added HTML; false permits sanitized HTML. This is not a trust flag for other fields.
                textonly: false,
                platform: 'youtube',
                type: 'youtube',
                event: 'reaction',
                meta: {
                    reactionType: '👍',
                    source: 'popup_test'
                }
            },
            target: 'reactions'
        }, function() {
            log('ignore callback for this action');
        });
    });
}

function attachOverlayPreviewControls(previewKey, buttonConfigs = []) {
    const config = overlayPreviewConfigs[previewKey];
    if (!config) {
        return;
    }

    const frame = document.getElementById(config.frameId);
    if (frame) {
        const section = frame.closest('.collapsible');
        const toggle = section && section.querySelector('input.collapsible-input');
        if (toggle) toggle.addEventListener('change', () => {
            if (toggle.checked) syncOverlayPreview(previewKey);
        });
        frame.addEventListener('load', () => {
            const state = overlayPreviewState[previewKey];
            state.loading = false;
            const silent = !state.playOnLoad;
            state.playOnLoad = false;
            replayOverlayPreview(previewKey, { silent });
        });
    }

    buttonConfigs.forEach(({ id, descriptor }) => {
        const button = document.getElementById(id);
        if (!button) {
            return;
        }
        button.addEventListener('click', () => {
            const resolvedDescriptor =
                typeof descriptor === 'function'
                    ? descriptor()
                    : descriptor;

            sendOverlayPreview(previewKey, resolvedDescriptor);
            if (previewKey === 'multialerts') {
                if (resolvedDescriptor && resolvedDescriptor.category) {
                    const payload = buildTestAlertPayload(resolvedDescriptor.category, resolvedDescriptor.overrides || {});
                    if (payload) {
                        chrome.runtime.sendMessage({ cmd: 'testAlert', payload });
                    }
                } else if (resolvedDescriptor === false) {
                    chrome.runtime.sendMessage({ cmd: 'clearAlerts' });
                }
            }
        });
    });
}

function syncAllOverlayPreviews() {
    syncOverlayPreview('multialerts');
}

var popupLinkRefreshBatchDepth = 0;
var popupLinkRefreshPending = false;

function beginPopupLinkRefreshBatch() {
	popupLinkRefreshBatchDepth++;
}

function endPopupLinkRefreshBatch() {
	if (popupLinkRefreshBatchDepth > 0) {
		popupLinkRefreshBatchDepth--;
	}
	if (popupLinkRefreshBatchDepth === 0 && popupLinkRefreshPending) {
		popupLinkRefreshPending = false;
		refreshLinks();
	}
}

function refreshLinks(){
  if (popupLinkRefreshBatchDepth > 0) {
    popupLinkRefreshPending = true;
    return;
  }

  // Also recalculate after changing auto-show/presets, not just transport toggles.
  const selectionSource = document.getElementById("dock");
  const selectionTokens = collectServerParamTokens(selectionSource);
  ["dock", "overlay"].forEach(function(targetId) {
    syncSupportedServerParamsForTarget(targetId, document.getElementById(targetId), selectionSource, null, selectionTokens);
  });
  const captionsCnLink = document.getElementById("captions_cn_url");
  if (captionsCnLink && lastResponse && lastResponse.streamID) {
    setPopupLaunchLink(captionsCnLink, buildCaptionNinjaLinkedUrl(lastResponse.streamID, lastResponse.password ? "&password=" + encodeURIComponent(lastResponse.password) : ""));
  }

  syncChatOverlayTemplateLinkFromDock();
  document.querySelectorAll("select[data-font-size-input]").forEach(function (select) {
    if (window.syncOverlaySizeMenu) syncOverlaySizeMenu(select, document.getElementById(select.dataset.fontSizeInput));
  });
  updatePhraseGuessLink();
  updateViewerTriggerLinks();
  updateStreamElementsImporterLink();
  try {
    const linkIdToDivIdMap = {
      'docklink': 'dock',
      'chatoverlaytemplatelink': 'chatoverlaytemplate',
      'overlaylink': 'overlay',
      'multialertslink': 'multialerts',
      'stickeroverlaylink': 'stickeroverlay',
      'emoteswalllink': 'emoteswall',
      'hypemeterlink': 'hypemeter',
      'hypetrainlink': 'hypetrain',
      'metalink': 'meta',
      'waitlistlink': 'waitlist',
      'tipjarlink': 'tipjar',
	  'leaderboardlink': 'leaderboard',
	  'gameslink': 'games',
      'tickerlink': 'ticker',
      'wordcloudlink': 'wordcloud',
      'polllink': 'poll',
      'flowactionslink': 'flowactions',
      'chatbotlink': 'chatbot',
      'cohostlink': 'cohost',
      'aioverlaylink': 'aioverlay',
      'giveawaylink': 'giveaway',
      'creditslink': 'credits',
      'privatechatbotlink': 'privatechatbot',
      'aipromptlink': 'aiprompt',
      'aieventlink': 'aievent',
      'eventsdashboardlink': 'eventsdashboard',
      'reactionslink': 'reactions',
      'custom-gif-commandslink': 'custom-gif-commands',
	  'scoreboardlink': 'scoreboard',
	  'spotifylink': 'spotify',
	  'maplink': 'map',
	  'timerlink': 'timer',
	  'captionslink': 'captions',
	  'captionsoverlaylink': 'captionsoverlay'
    };
    const linkIdsToClean = Object.keys(linkIdToDivIdMap);

    linkIdsToClean.forEach(linkId => {
      const linkElement = document.getElementById(linkId);
      const divId = linkIdToDivIdMap[linkId];
      const divElement = document.getElementById(divId);

      if (linkElement && divElement && typeof divElement.raw === 'string' && (divElement.raw.startsWith('http') || divElement.raw.startsWith('file://'))) {
        const urlToClean = divElement.raw; // Use .raw as the source of truth
        const cleanedUrl = removeTTSProviderParams(urlToClean);

        divElement.raw = cleanedUrl; // Update the .raw property
        displayPopupLink(linkElement, cleanedUrl, getGeneratedLinkDisplayUrl(divElement, cleanedUrl));
      }
    });

    const remoteCtrlUrlElement = document.getElementById("remote_control_url");
    if (remoteCtrlUrlElement && remoteCtrlUrlElement.href) {
      setPopupLaunchLink(remoteCtrlUrlElement, removeTTSProviderParams(popupLaunchUrl(remoteCtrlUrlElement)));
    }
    const obsControlDockUrlElement = document.getElementById("obs_control_dock_url");
    if (obsControlDockUrlElement && obsControlDockUrlElement.href) {
      setPopupLaunchLink(obsControlDockUrlElement, removeTTSProviderParams(popupLaunchUrl(obsControlDockUrlElement)));
    }
  } catch (e) {
    console.error("Error cleaning TTS params from links:", e);
  }

  rememberViewerTriggerObsSource();
  if (window.updateMonetizationLinks) window.updateMonetizationLinks();
  syncAllOverlayPreviews();
}

const customCssSelector = "textarea[data-textparam1='cssb64'], textarea[data-textparam2='cssb64'], textarea[data-textparam12='cssb64'], textarea[data-textparam30='cssb64']";

function flushDeferredCustomCssSettings() {
	const cssTextareas = document.querySelectorAll(customCssSelector);
	for (var i = 0; i < cssTextareas.length; i++) {
		const ele = cssTextareas[i];
		if (ele.dataset.pendingSave !== "1") {
			continue;
		}
		const paramType = Object.keys(ele.dataset).find(key => /^textparam\d+$/.test(key) && ele.dataset[key] === "cssb64");
		const setting = paramType ? ele.dataset[paramType] : null;
		if (!paramType || !setting) {
			continue;
		}
		try {
			chrome.runtime.sendMessage({
				cmd: "saveSetting",
				type: paramType,
				target: ele.dataset.target || null,
				setting: setting,
				value: ele.value || ""
			});
			ele.dataset.lastCommittedValue = ele.value || "";
			delete ele.dataset.pendingSave;
		} catch (e) {
			console.warn("Failed to flush deferred custom CSS setting", e);
		}
	}
}

function setupDeferredCustomCssFlush() {
	const cssTextareas = document.querySelectorAll(customCssSelector);
	for (var i = 0; i < cssTextareas.length; i++) {
		const ele = cssTextareas[i];
		ele.addEventListener("input", function () {
			this.dataset.pendingSave = "1";
		});
		ele.addEventListener("change", function () {
			this.dataset.lastCommittedValue = this.value || "";
			delete this.dataset.pendingSave;
		});
	}

	window.addEventListener("pagehide", flushDeferredCustomCssSettings);
	window.addEventListener("beforeunload", flushDeferredCustomCssSettings);
	document.addEventListener("visibilitychange", function () {
		if (document.hidden) {
			flushDeferredCustomCssSettings();
		}
	});
}

function handleRangeInput(event) {
    const rangeEle = event?.target || this;
    if (!rangeEle) {
        return;
    }

    updateRangeDisplay(rangeEle);

    const currentValue = rangeEle.value;
    const lastValue = rangeEle.dataset.rangePrevValue;
    const shouldSync = !event || event.type !== 'change' || lastValue !== currentValue;

    if (shouldSync) {
        updateSettings.call(rangeEle, event);
    }

    rangeEle.dataset.rangePrevValue = currentValue;
}

if (!chrome.browserAction){
	chrome.browserAction = {};
	
	if (chrome.action && chrome.action.setIcon){
		chrome.browserAction.setIcon = chrome.action.setIcon
	} else {
		chrome.browserAction.setIcon = function (icon) {};
	}
	
	function sendMessageToBackground(message, timeout = 15000) {
	  return sendPopupBackgroundCommand(message, timeout);
	}

		sendMessageToBackground({cmd: "getSettings"}, 20000).then(response => {
			log("Received response:", response);
			hydratePopupFromStartupSettings(response);
		  })
		  .catch(error => {
			console.error("Error:", error);
		  });
	  
}


async function refreshRAGSearchStatus() {
    const status = document.getElementById('ragSearchStatus');
    if (!status || !document.getElementById('ollamaRagEnabled')?.checked) return;
    try {
        const response = await sendRuntimeCommandMessage({ cmd: 'getRAGSearchStatus' }, 3000, false);
        if (response?.text && status.textContent !== response.text) status.textContent = response.text;
    } catch (error) {}
}

function updateDocumentList(documents = []) {
    const fileList = document.getElementById('ragFileList');
    if (!fileList) return;
    const active = document.activeElement;
    const focusedId = fileList.contains(active) ? active.dataset.id : null;
    const existingRows = new Map();
    Array.from(fileList.children).forEach(row => {
        if (row.ragDocumentState) existingRows.set(row.ragDocumentState[0], row);
    });
    let nextRow = fileList.firstElementChild;
    const placeRow = row => {
        if (row === nextRow) nextRow = nextRow.nextElementSibling;
        else fileList.insertBefore(row, nextRow);
    };
    const clearButton = document.querySelector('[data-action="clearRag"]');
    if (clearButton) clearButton.disabled = documents.length === 0;
    if (!documents.length) {
        const empty = document.createElement('p');
        empty.className = 'popup-help-text';
        empty.textContent = 'No files added yet.';
        placeRow(empty);
    }
    documents.forEach(doc => {
        const state = [doc.id, doc.title, doc.status, doc.progress, doc.error];
        const existing = existingRows.get(doc.id);
        if (existing && state.every((value, index) => value === existing.ragDocumentState[index])) {
            placeRow(existing);
            return;
        }
        const title = doc.title || 'Imported document';
        const row = document.createElement('div');
        row.ragDocumentState = state;
        row.className = 'rag-document';
        row.setAttribute('role', 'listitem');
        const info = document.createElement('div');
        const name = document.createElement('span');
        name.className = 'rag-document-title';
        name.textContent = title;
        info.appendChild(name);
        const status = document.createElement('span');
        status.className = 'rag-document-status';
        status.setAttribute('role', 'status');
        status.textContent = doc.status === 'Processed' ? 'Ready' : doc.status;
        info.appendChild(status);
        row.appendChild(info);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.dataset.action = 'deleteDocument';
        remove.dataset.id = doc.id;
        remove.textContent = doc.status === 'Deleting' ? 'Removing...' : 'Remove';
        remove.disabled = doc.status === 'Deleting';
        remove.setAttribute('aria-label', 'Remove ' + title);
        remove.addEventListener('click', function () {
            chrome.runtime.sendMessage({cmd: 'deleteRAGfile', docId: doc.id});
        });
        row.appendChild(remove);
        if (doc.error) {
            const error = document.createElement('div');
            error.className = 'rag-document-error';
            error.textContent = doc.error;
            row.appendChild(error);
        }
        if (['Queued', 'Uploading', 'Preprocessing', 'Chunking', 'Processing', 'Summarizing', 'Indexing'].includes(doc.status)) {
            const progress = document.createElement('progress');
            progress.max = 100;
            if (Number.isFinite(doc.progress)) progress.value = Math.max(0, Math.min(100, doc.progress));
            progress.setAttribute('aria-label', title + ' import progress');
            row.appendChild(progress);
        }
        placeRow(row);
    });
    while (nextRow) {
        const unused = nextRow;
        nextRow = nextRow.nextElementSibling;
        unused.remove();
    }
    if (focusedId && document.activeElement !== active) {
        const buttons = Array.from(fileList.querySelectorAll('button'));
        const target = buttons.find(button => button.dataset.id === focusedId && !button.disabled) ||
            buttons.find(button => !button.disabled) || document.querySelector('[data-action="uploadRAGfile"]');
        if (target) target.focus({preventScroll: true});
    }
}

try {
	chrome.runtime.onMessage.addListener(
		function(request, sender, sendResponse) {
			log("INCOMING MESSAGE--------------------------");
		if (request.forPopup) {
			log("Message received in popup:", request.forPopup);
			if (request.forPopup.documents){
				updateDocumentList(request.forPopup.documents);
			}

			if (request.forPopup.handleStatus) {
				mergeHandleStatusFromBackground(request.forPopup.handleStatus);
			}

			if (request.forPopup.spotifyConnectionChanged) {
				chrome.runtime.sendMessage({ cmd: "getOnOffState" }, response => {
					if (!chrome.runtime.lastError) updateSpotifyConnectionStatus(response?.settings);
				});
			}
			if (request.forPopup.spotifyAuthResult) {
				handleSpotifyAuthResultFromBackground(request.forPopup.spotifyAuthResult);
			}

			const edit = request.forPopup.chatBackgroundEdit;
			const alertPreset = request.forPopup.alertPresetApplied;
			if (ssapp && alertPreset && /^(follow|like|sub|dono|bits)style$/.test(alertPreset.key)) {
				populateAlertPresets();
				const picker = document.getElementById("multi-alert-" + alertPreset.key);
				if (picker && Array.from(picker.options).some(option => option.value === alertPreset.value)) {
					picker.value = alertPreset.value;
					updateSettings(picker, false);
				}
			}
			const blocked = request.forPopup.blockedUsers;
			if ((request.forPopup.chatPresetApplied || edit || blocked) &&
				(ssapp || (sender && sender.url && sender.url.split("?")[0] === chrome.runtime.getURL("background.html")))) {
				if (blocked) {
					const input = getUsernameInput("blacklistusers");
					document.getElementById("blacklistuserstoggle").checked = blocked.enabled;
					if (input.value !== blocked.value) {
						input.value = blocked.value;
						updateUsernameList("blacklistusers");
					}
				} else if (edit) setChatPageBackground(edit.path, edit.value, false);
				else showAppliedChatPreset(request.forPopup.chatPresetApplied);
			}
            if (request.forPopup.settingsImported) {
				sendResponse({status: "Reloading popup after settings import"});
				setTimeout(function() {
					window.location.reload();
				}, 0);
				return;
			}
			
			if (request.forPopup.alert){
				alert(request.forPopup.alert);
			}
				// Handle the message data here
				sendResponse({status: "Message received in popup"});
			}
		}
	);
} catch(e){
	log(e);
}

function applyHostedMediaUploadResult(inputElement, uploadData, onUploaded, acceptUpload) {
    const uploadedUrl = typeof uploadData === 'string' ? uploadData : uploadData && uploadData.url;
    if (!inputElement || !uploadedUrl || (acceptUpload && !acceptUpload(uploadData))) {
        return false;
    }

    inputElement.value = uploadedUrl;
    inputElement.dispatchEvent(new Event('input', { bubbles: true }));
    inputElement.dispatchEvent(new Event('change', { bubbles: true }));
    if (typeof onUploaded === 'function') {
        onUploaded(uploadedUrl, uploadData);
    }
    return true;
}

async function openHostedMediaUploadForInput(inputElement, popupName = 'uploadMedia', onUploaded, acceptUpload) {
    if (!inputElement) {
        return;
    }

    if (window.ninjafy && typeof window.ninjafy.startMediaUpload === 'function') {
        try {
            const result = await window.ninjafy.startMediaUpload({ popupName });
            if (result && result.success && result.url) {
                applyHostedMediaUploadResult(inputElement, result, onUploaded, acceptUpload);
            }
        } catch (error) {
            console.warn('Hosted media upload failed:', error && error.message ? error.message : error);
        }
        return;
    }

    const uploadWindow = window.open('https://fileuploads.socialstream.ninja/popup/upload', popupName, 'width=640,height=640');

    const handler = (event) => {
        if (event.origin !== 'https://fileuploads.socialstream.ninja') return;
        if (uploadWindow && event.source !== uploadWindow) return;
        if (!event.data || event.data.type !== 'media-uploaded' || !event.data.url) return;

        applyHostedMediaUploadResult(inputElement, event.data, onUploaded, acceptUpload);
        window.removeEventListener('message', handler);
    };

    window.addEventListener('message', handler);
}

function setupDockBeepPreview() {
    const button = document.getElementById('dock-loud-beep-preview');
    const status = document.getElementById('dock-loud-beep-status');
    if (!button || !status) return;
    let audio = null;
    button.onclick = function() {
        if (!audio) audio = new Audio('./audio/tone-loud.wav');
        const enabled = document.querySelector('[data-param1="beepvolume"]');
        const volume = document.getElementById('dock-beep-volume-range');
        const requestedVolume = enabled && enabled.checked && volume ? parseInt(volume.value, 10) / 100 : 1;
        audio.volume = Number.isFinite(requestedVolume) ? Math.min(1, Math.max(0, requestedVolume)) : 1;
        audio.currentTime = 0;
        button.disabled = true;
        function finish(message) {
            button.disabled = false;
            status.textContent = message;
        }
        audio.onended = function() { finish('Preview finished.'); };
        audio.onerror = function() { finish('Could not play the beep preview.'); };
        status.textContent = 'Playing preview at ' + Math.round(audio.volume * 100) + '% volume.';
        audio.play().catch(function() { finish('Could not play the beep preview.'); });
    };
    window.addEventListener('pagehide', function() {
        if (audio) audio.pause();
    });
}

function triggerCustomGifPreview(entry) {
    const commandInput = entry?.querySelector('.custom-command');
    const mediaUrlInput = entry?.querySelector('.custom-media-url');
    const command = commandInput?.value?.trim() || '!preview';
    const mediaUrl = mediaUrlInput?.value?.trim();
    const id = getCustomGifCommandEntryId(command, mediaUrl, entry?.dataset.commandId);
    if (entry) entry.dataset.commandId = id;

    if (!mediaUrl) {
        alert('Add or upload a GIF, image, or video URL first.');
        mediaUrlInput?.focus();
        return;
    }

    const payload = {
        cmd: 'previewCustomGif',
        target: 'gif',
        type: 'popup',
        chatname: 'GIF Test',
        chatmessage: command,
        contentimg: mediaUrl,
        meta: {
            customGifCommandId: id,
            customGifCommand: getCustomGifCommandAliases(command)[0] || command,
            customGifCommands: getCustomGifCommandAliases(command)
        }
    };
    chrome.runtime.sendMessage(payload, function () {});
    chrome.runtime.sendMessage(Object.assign({}, payload, { target: id }), function () {});
}

function createCommandEntry(command = '', url = '', id = '') {
    function encodeHTML(str) {
        return String(str ?? '').replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;')
                  .replace(/'/g, '&#039;');
    }

    const entry = document.createElement('div');
    entry.className = 'custom-gif-command-entry';
    entry.dataset.commandId = getCustomGifCommandEntryId(command, url, id);
    entry.innerHTML = `
        <div class="textInputContainer" style="width: 90%;">
            <input type="text" class="textInput custom-command" value="${encodeHTML(command)}" autocomplete="off" placeholder="!command, !alias" data-textsetting="customGifCommand" />
            <label><span data-translate="chat-command">Chat Command(s)</span></label>
        </div>
        <div class="textInputContainer" style="width: 90%;">
            <input type="text" class="textInput custom-media-url" value="${encodeHTML(url)}" autocomplete="off" placeholder="https://media.giphy.com/media/..." data-textsetting="customGifUrl" />
            <label><span data-translate="media-url">Media URL (GIF, image, or video)</span></label>
        </div>
        <div class="custom-gif-command-actions">
            <button class="uploadCustomGifMedia" type="button" title="Upload your own GIF, image, or video file">
                <span>Upload</span>
            </button>
            <button class="testCustomGifCommand" type="button" title="Preview this media in the gif.html overlay">
                <span>Test</span>
            </button>
            <button class="copyCustomGifCommandSource" type="button" title="Copy a browser-source link for only this command">
                <span>Copy Source</span>
            </button>
            <button class="removeCustomGifCommand" type="button">
                <span data-translate="remove">Remove</span>
            </button>
        </div>
    `;
    
    entry.querySelector('.uploadCustomGifMedia').addEventListener('click', function() {
        openHostedMediaUploadForInput(entry.querySelector('.custom-media-url'), 'uploadCustomGifMedia');
    });

    entry.querySelector('.testCustomGifCommand').addEventListener('click', function() {
        triggerCustomGifPreview(entry);
    });

    entry.querySelector('.copyCustomGifCommandSource').addEventListener('click', function() {
        copyCustomGifCommandSource(entry, this);
    });

    entry.querySelector('.removeCustomGifCommand').addEventListener('click', function() {
        entry.remove();
        updateSettings(entry, true);
    });
    
    entry.querySelectorAll('input').forEach(input => {
        input.addEventListener('input', function() {
            updateSettings(this, true);
        });
    });
    
    return entry;
}

//bad words upload code
/// Add these functions to handle file upload and deletion
function uploadBadwordsFile() {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.txt';
  fileInput.onchange = (event) => {
    const file = event.target.files[0];
    if (file) {
      // Check file size before reading (5MB limit)
      if (file.size > 5 * 1024 * 1024) {
        alert('File is too large. Maximum size is 5MB.');
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (e) => {
        const contents = e.target.result;
        // Limit content size
        const maxLength = 500000;
        const truncatedContents = contents.length > maxLength ? 
          contents.substring(0, maxLength) : contents;
          
        chrome.runtime.sendMessage({cmd: 'uploadBadwords', data: truncatedContents}, (response) => {
          if (response.success) {
				alert('Badwords file uploaded successfully.');
          } else if (response.streamID) {
			  // derp.
          } else {
			  alert('Failed to upload badwords file.');
		  }
        });
      };
      reader.readAsText(file);
    }
  };
  fileInput.click();
}

function deleteBadwordsFile() {
  if (confirm('Are you sure you want to delete the custom badwords file?')) {
    chrome.runtime.sendMessage({cmd: 'deleteBadwords'}, (response) => {
      if (response.success) {
        alert('Badwords file deleted successfully.');
	  } else if (response.streamID) {
	    // derp.
      } else {
        alert('Failed to delete badwords file.');
      }
    });
  }
}

const TTSManager = {  // this is for testing the audio I think; not for managing settings
    audio: null,
    speech: false,
    voice: null,
    voices: null,
    premiumQueueActive: false,
    currentTtsSection: "",
    feedbackTimeouts: {},
    kokoroCacheDownloads: {},
    cancelRequested: false,
    activeAudioElement: null,
    activeAudioUrl: null,
    
    init(voices) {
        this.voices = voices;
        if (!this.audio) {
            this.audio = document.createElement("audio");
            this.audio.onended = () => this.finishedAudio();
        }
        this.addTestButton("");
        this.addTestButton("2");
        this.addTestButton("10");
        this.addTestButton("18");
		
		const listElevenLabsVoicesBtn = document.getElementById("listElevenLabsVoicesBtn");
		if (listElevenLabsVoicesBtn && !listElevenLabsVoicesBtn.dataset.ttsListenerAttached){
			listElevenLabsVoicesBtn.dataset.ttsListenerAttached = "true";
			listElevenLabsVoicesBtn.addEventListener('click', async (e) => {
				this.listElevenLabsVoices();
			});
		}
        
        // Add styles if they don't exist
        if (!document.getElementById('ttsFeedbackStyles')) {
            const style = document.createElement('style');
            style.id = 'ttsFeedbackStyles';
            style.textContent = `
                .tts-test-container {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    margin: 10px 0;
                }
                .tts-feedback {
                    padding: 8px 12px;
                    border-radius: 4px;
                    font-size: 14px;
                    transition: opacity 0.3s ease;
                }
                .tts-feedback.hidden {
                    display: none;
                    opacity: 0;
                }
                .tts-feedback.info {
                    background: #fff3cd;
                    border: 1px solid #ffeeba;
                    color: #856404;
                }
                .tts-feedback.warning {
                    background: #fff3cd;
                    border: 1px solid #ffeeba;
                    color: #856404;
                }
                .tts-feedback.error {
                    background: #f8d7da;
                    border: 1px solid #f5c6cb;
                    color: #721c24;
                }
                .tts-feedback.success {
                    background: #d4edda;
                    border: 1px solid #c3e6cb;
                    color: #155724;
                }
                .tts-test-actions {
                    display: flex;
                    gap: 8px;
                    flex-wrap: wrap;
                }
                .tts-test-button[disabled],
                .tts-test-cancel-button[disabled] {
                    opacity: 0.7;
                    cursor: not-allowed;
                }
                .tts-test-cancel-button.hidden {
                    display: none;
                }
                .tts-kokoro-cache-controls {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    padding: 8px;
                    border: 1px solid rgba(0, 0, 0, 0.12);
                    border-radius: 4px;
                    background: rgba(0, 0, 0, 0.03);
                }
                .tts-kokoro-cache-controls.hidden {
                    display: none;
                }
                .tts-cache-actions {
                    display: flex;
                    gap: 8px;
                    flex-wrap: wrap;
                }
                .tts-cache-button,
                .tts-cache-cancel-button,
                .tts-cache-clear-button {
                    padding: 3px 8px 2px 6px;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                    color: white;
                    background-color: #5b667a;
                }
                .tts-cache-button {
                    background-color: #198754;
                }
                .tts-cache-cancel-button {
                    background-color: #dc3545;
                }
                .tts-cache-clear-button {
                    background-color: #6c757d;
                }
                .tts-cache-button[disabled],
                .tts-cache-cancel-button[disabled],
                .tts-cache-clear-button[disabled] {
                    opacity: 0.7;
                    cursor: not-allowed;
                }
                .tts-cache-cancel-button.hidden {
                    display: none;
                }
                .tts-cache-status {
                    font-size: 13px;
                    line-height: 1.35;
                    color: inherit;
                }
                .tts-cache-status.error {
                    color: #721c24;
                }
                .tts-cache-status.success {
                    color: #155724;
                }
            `;
            document.head.appendChild(style);
        }

        this.updateAllKokoroCacheControls();
    },
	
	getSectionKey(section) {
        return section ? String(section) : "1";
    },

    getFeedbackId(section) {
        return section ? `ttsFeedback${section}` : 'ttsFeedback';
    },

    getProviderSelect(section) {
        return document.getElementById(`ttsProvider${section || ""}`);
    },

    isOpenAICompatibleProvider(provider) {
        return typeof isOpenAITTSProvider === "function" ? isOpenAITTSProvider(provider) : provider === "openai";
    },

    isOfficialOpenAIEndpoint(endpoint) {
        const value = (endpoint || "https://api.openai.com/v1/audio/speech").trim();
        try {
            return new URL(value).hostname.toLowerCase() === "api.openai.com";
        } catch (e) {
            return value.toLowerCase().indexOf("api.openai.com") !== -1;
        }
    },

    addTestButton(section) {
        const provider = this.getProviderSelect(section);
        if (!provider) return;

        const containerId = section ? `ttsTestContainer${section}` : 'ttsTestContainer';
        if (document.getElementById(containerId)) return;

        let menuWrapper = document.querySelector(`#ttsButton${section || ""}`);
        if (!menuWrapper) {
            menuWrapper = document.createElement('div');
            menuWrapper.id = `ttsButton${section || ""}`;
            const providerWrapper = provider.closest('.textInputContainer') || provider.parentElement;
            if (!providerWrapper) return;
            providerWrapper.insertAdjacentElement('afterend', menuWrapper);
        }

        const container = document.createElement('div');
        container.className = 'tts-test-container';
        container.id = containerId;
        
        const testButton = document.createElement('button');
        testButton.textContent = "Test";
        testButton.className = "tts-test-button";
        testButton.onclick = () => this.testTTS(section);

        const cancelButton = document.createElement('button');
        cancelButton.textContent = "Cancel";
        cancelButton.className = "tts-test-cancel-button hidden";
        cancelButton.onclick = () => this.cancelTest(section);

        const actions = document.createElement('div');
        actions.className = 'tts-test-actions';
        actions.appendChild(testButton);
        actions.appendChild(cancelButton);
        
        const feedback = document.createElement('div');
        feedback.className = 'tts-feedback hidden';
        feedback.id = this.getFeedbackId(section);

        const kokoroCacheControls = this.createKokoroCacheControls(section);
        
        container.appendChild(actions);
        container.appendChild(feedback);
        container.appendChild(kokoroCacheControls);
        menuWrapper.replaceWith(container);

        if (!provider.dataset.kokoroCacheListenerAttached) {
            provider.dataset.kokoroCacheListenerAttached = "true";
            provider.addEventListener('change', () => this.updateKokoroCacheControls(section));
        }

        const voiceSelect = document.getElementById(`kokoroVoiceSelect${section || ""}`);
        if (voiceSelect && !voiceSelect.dataset.kokoroCacheListenerAttached) {
            voiceSelect.dataset.kokoroCacheListenerAttached = "true";
            voiceSelect.addEventListener('change', () => this.refreshKokoroCacheState(section));
        }

        this.updateKokoroCacheControls(section);
        updateEdgeTtsAvailability(section);
    },

    getTestContainer(section = "") {
        return document.getElementById(section ? `ttsTestContainer${section}` : 'ttsTestContainer');
    },

    getTestButton(section = "") {
        const container = this.getTestContainer(section);
        return container ? container.querySelector('.tts-test-button') : null;
    },

    getCancelButton(section = "") {
        const container = this.getTestContainer(section);
        return container ? container.querySelector('.tts-test-cancel-button') : null;
    },

    setTestRunning(section = "", running = false, label = "") {
        const testButton = this.getTestButton(section);
        const cancelButton = this.getCancelButton(section);
        if (testButton) {
            testButton.disabled = !!running || (this.getProviderSelect(section)?.value === 'edge' && !getEdgeTtsBridge());
            testButton.textContent = running ? (label || "Testing...") : "Test";
        }
        if (cancelButton) {
            cancelButton.classList.toggle('hidden', !running);
            cancelButton.disabled = !running;
        }
    },

    createKokoroCacheControls(section = "") {
        const container = document.createElement('div');
        container.className = 'tts-kokoro-cache-controls hidden';
        container.dataset.section = section || "";

        const actions = document.createElement('div');
        actions.className = 'tts-cache-actions';

        const cacheButton = document.createElement('button');
        cacheButton.type = "button";
        cacheButton.textContent = "Cache Kokoro model";
        cacheButton.className = "tts-cache-button";
        cacheButton.onclick = () => this.cacheKokoroModel(section);

        const cancelButton = document.createElement('button');
        cancelButton.type = "button";
        cancelButton.textContent = "Cancel download";
        cancelButton.className = "tts-cache-cancel-button hidden";
        cancelButton.onclick = () => this.cancelKokoroCacheDownload(section);

        const clearButton = document.createElement('button');
        clearButton.type = "button";
        clearButton.textContent = "Clear Kokoro cache";
        clearButton.className = "tts-cache-clear-button";
        clearButton.onclick = () => this.clearKokoroCache(section);

        const status = document.createElement('div');
        status.className = 'tts-cache-status';
        status.textContent = "Kokoro can be cached before testing to avoid a large first-use download.";

        actions.appendChild(cacheButton);
        actions.appendChild(cancelButton);
        actions.appendChild(clearButton);
        container.appendChild(actions);
        container.appendChild(status);

        return container;
    },

    getKokoroCacheControls(section = "") {
        const container = this.getTestContainer(section)?.querySelector('.tts-kokoro-cache-controls');
        if (!container) return null;
        return {
            container,
            cacheButton: container.querySelector('.tts-cache-button'),
            cancelButton: container.querySelector('.tts-cache-cancel-button'),
            clearButton: container.querySelector('.tts-cache-clear-button'),
            status: container.querySelector('.tts-cache-status')
        };
    },

    getKokoroSelectedVoice(section = "") {
        return document.getElementById(`kokoroVoiceSelect${section || ""}`)?.value || "af_aoede";
    },

    getKokoroCacheDtype() {
        const assets = getKokoroAssets();
        const device = navigator.gpu ? "webgpu" : "wasm";
        return typeof assets.getPreferredDtype === "function" ? assets.getPreferredDtype(device) : (device === "webgpu" ? "fp16" : "q8");
    },

    getKokoroDtypeLabel(dtype) {
        if (dtype === "fp16") return "fp16 model (~156 MB)";
        if (dtype === "q8") return "q8 model (~88 MB)";
        if (dtype === "fp32") return "fp32 model";
        return dtype + " model";
    },

    getKokoroCacheAssets(section = "") {
        const assets = getKokoroAssets();
        const dtype = this.getKokoroCacheDtype(section);
        const resolveBase = typeof assets.getResolveBase === "function" ? assets.getResolveBase() : "https://largefiles.socialstream.ninja/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/";
        const modelFile = typeof assets.getModelFile === "function" ? assets.getModelFile(dtype) : (dtype === "q8" ? "onnx/model_quantized.onnx" : `onnx/model_${dtype}.onnx`);
        const voice = this.getKokoroSelectedVoice(section);
        const modelUrl = typeof assets.getModelUrl === "function" ? assets.getModelUrl(dtype) : resolveBase + modelFile;
        const voiceUrl = typeof assets.getVoiceUrl === "function" ? assets.getVoiceUrl(voice) : resolveBase + "voices/" + voice + ".bin";

        return {
            dtype,
            dtypeLabel: this.getKokoroDtypeLabel(dtype),
            voice,
            files: [
                { url: resolveBase + "config.json", cacheName: "transformers-cache", label: "config.json" },
                { url: resolveBase + "tokenizer.json", cacheName: "transformers-cache", label: "tokenizer.json" },
                { url: resolveBase + "tokenizer_config.json", cacheName: "transformers-cache", label: "tokenizer_config.json" },
                { url: modelUrl, cacheName: "transformers-cache", label: modelFile },
                // Extension and desktop packages already contain their local voices.
                ...(/^https?:/.test(voiceUrl) ? [{ url: voiceUrl, cacheName: "kokoro-voices", label: voice + ".bin", bytes: 522240 }] : [])
            ]
        };
    },

    setKokoroCacheStatus(section = "", message = "", type = "") {
        const controls = this.getKokoroCacheControls(section);
        if (!controls?.status) return;
        controls.status.textContent = message;
        controls.status.className = `tts-cache-status${type ? " " + type : ""}`;
    },

    setKokoroCacheBusy(section = "", busy = false) {
        const controls = this.getKokoroCacheControls(section);
        if (!controls) return;
        if (controls.cacheButton) controls.cacheButton.disabled = !!busy;
        if (controls.clearButton) controls.clearButton.disabled = !!busy;
        if (controls.cancelButton) {
            controls.cancelButton.classList.toggle('hidden', !busy);
            controls.cancelButton.disabled = !busy;
        }

        const testButton = this.getTestButton(section);
        if (testButton && !this.premiumQueueActive) {
            testButton.disabled = !!busy;
        }
    },

    updateAllKokoroCacheControls() {
        ["", "2", "10", "18"].forEach(section => this.updateKokoroCacheControls(section));
    },

    updateKokoroCacheControls(section = "") {
        const controls = this.getKokoroCacheControls(section);
        if (!controls) return;
        const provider = this.getProviderSelect(section)?.value || "system";
        const showControls = provider === "kokoro" && !ssapp &&
            document.getElementById('kokororuntimeSelect' + section)?.value !== 'worker' &&
            document.getElementById('kokoroplaybackSelect' + section)?.value !== 'stream' &&
            document.getElementById('kokorodtypeSelect' + section)?.value !== 'fp32';
        controls.container.classList.toggle('hidden', !showControls);
        if (showControls) {
            this.refreshKokoroCacheState(section);
        }
    },

    async refreshKokoroCacheState(section = "") {
        const sectionKey = this.getSectionKey(section);
        if (this.kokoroCacheDownloads[sectionKey]) return;

        const controls = this.getKokoroCacheControls(section);
        if (!controls || controls.container.classList.contains('hidden')) return;

        if (!("caches" in window)) {
            this.setKokoroCacheStatus(section, "Browser cache storage is unavailable here. Kokoro will download during first use.", "error");
            if (controls.cacheButton) controls.cacheButton.disabled = true;
            if (controls.clearButton) controls.clearButton.disabled = true;
            return;
        }

        try {
            const assetSet = this.getKokoroCacheAssets(section);
            let cached = 0;
            for (const file of assetSet.files) {
                const cache = await caches.open(file.cacheName);
                if (await this.hasKokoroAsset(cache, file)) {
                    cached++;
                }
            }

            if (controls.cacheButton) controls.cacheButton.disabled = false;
            if (controls.clearButton) controls.clearButton.disabled = cached === 0;

            if (cached === assetSet.files.length) {
                this.setKokoroCacheStatus(section, `Kokoro ${assetSet.dtypeLabel} and ${assetSet.voice} voice are cached locally.`, "success");
            } else if (cached > 0) {
                this.setKokoroCacheStatus(section, `Kokoro cache is partial (${cached}/${assetSet.files.length}). Cache again to finish the current model and voice.`);
            } else {
                this.setKokoroCacheStatus(section, `Not cached yet. First Kokoro use will download the ${assetSet.dtypeLabel} and selected voice.`);
            }
        } catch (error) {
            console.error("Failed to check Kokoro cache:", error);
            this.setKokoroCacheStatus(section, "Unable to check the Kokoro cache state.", "error");
        }
    },

    async requestKokoroPersistentStorage(section = "") {
        if (!navigator.storage?.persist) return;
        try {
            const persisted = await navigator.storage.persist();
            if (!persisted) {
                this.setKokoroCacheStatus(section, "Downloading Kokoro model. Browser storage may still be cleared automatically later.");
            }
        } catch (error) {
            console.warn("Unable to request persistent Kokoro storage:", error);
        }
    },

    cloneResponseHeaders(response) {
        const headers = new Headers();
        try {
            response.headers.forEach((value, key) => {
                if (/^(content-encoding|content-length|transfer-encoding)$/i.test(key)) {
                    return;
                }
                headers.set(key, value);
            });
        } catch (_) { }
        return headers;
    },

    formatKokoroBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes <= 0) return "";
        if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
        if (bytes >= 1024) return (bytes / 1024).toFixed(1) + " KB";
        return bytes + " B";
    },

    async hasKokoroAsset(cache, file) {
        const stored = await cache.match(file.url);
        if (!stored) return false;
        if (!file.bytes || (await stored.arrayBuffer()).byteLength === file.bytes) return true;
        await cache.delete(file.url);
        return false;
    },

    async fetchAndCacheKokoroAsset(file, signal, onProgress) {
        const cache = await caches.open(file.cacheName);
        if (await this.hasKokoroAsset(cache, file)) {
            return { skipped: true, loaded: 0, total: 0 };
        }

        const response = await fetch(file.url, file.bytes ? { signal, cache: "no-store" } : { signal });
        if (!response.ok) {
            throw new Error(`Download failed for ${file.label} (${response.status})`);
        }

        const total = parseInt(response.headers.get("content-length") || "0", 10) || 0;
        let loaded = 0;
        let blob = null;

        if (response.body?.getReader) {
            const reader = response.body.getReader();
            const chunks = [];
            while (true) {
                const result = await reader.read();
                if (result.done) break;
                chunks.push(result.value);
                loaded += result.value?.byteLength || 0;
                if (onProgress) onProgress(loaded, total);
            }
            blob = new Blob(chunks);
        } else {
            blob = await response.blob();
            loaded = blob.size || total;
            if (onProgress) onProgress(loaded, total);
        }

        if (signal.aborted) {
            throw new DOMException("Download cancelled", "AbortError");
        }

        if (file.bytes && blob.size !== file.bytes) throw new Error("Invalid Kokoro voice data");
        await cache.put(file.url, new Response(blob, {
            status: response.status,
            statusText: response.statusText,
            headers: this.cloneResponseHeaders(response)
        }));

        return { skipped: false, loaded, total };
    },

    async cacheKokoroModel(section = "") {
        if (!("caches" in window)) {
            this.setKokoroCacheStatus(section, "Browser cache storage is unavailable here. Kokoro will download during first use.", "error");
            return;
        }

        const sectionKey = this.getSectionKey(section);
        if (this.kokoroCacheDownloads[sectionKey]) {
            this.setKokoroCacheStatus(section, "Kokoro model download is already running.");
            return;
        }

        const controller = new AbortController();
        this.kokoroCacheDownloads[sectionKey] = controller;
        this.setKokoroCacheBusy(section, true);
        let wasCancelled = false;

        try {
            await this.requestKokoroPersistentStorage(section);
            const assetSet = this.getKokoroCacheAssets(section);
            this.setKokoroCacheStatus(section, `Caching Kokoro ${assetSet.dtypeLabel} and ${assetSet.voice} voice...`);

            for (let i = 0; i < assetSet.files.length; i++) {
                const file = assetSet.files[i];
                const prefix = `Caching ${i + 1}/${assetSet.files.length}: ${file.label}`;
                this.setKokoroCacheStatus(section, prefix + "...");
                const result = await this.fetchAndCacheKokoroAsset(file, controller.signal, (loaded, total) => {
                    if (total) {
                        this.setKokoroCacheStatus(section, `${prefix} ${Math.round((loaded / total) * 100)}% (${this.formatKokoroBytes(loaded)} / ${this.formatKokoroBytes(total)})`);
                    } else {
                        this.setKokoroCacheStatus(section, `${prefix} ${this.formatKokoroBytes(loaded)}`);
                    }
                });

                if (result.skipped) {
                    this.setKokoroCacheStatus(section, `${prefix} already cached.`);
                }
            }

            this.setKokoroCacheStatus(section, `Kokoro ${assetSet.dtypeLabel} and ${assetSet.voice} voice are cached locally.`, "success");
        } catch (error) {
            if (error?.name === "AbortError") {
                wasCancelled = true;
                this.setKokoroCacheStatus(section, "Kokoro model download cancelled.");
            } else {
                console.error("Failed to cache Kokoro model:", error);
                this.setKokoroCacheStatus(section, "Kokoro model cache failed: " + (error?.message || error), "error");
            }
        } finally {
            delete this.kokoroCacheDownloads[sectionKey];
            this.setKokoroCacheBusy(section, false);
            if (!wasCancelled) {
                this.refreshKokoroCacheState(section);
            }
        }
    },

    cancelKokoroCacheDownload(section = "") {
        const controller = this.kokoroCacheDownloads[this.getSectionKey(section)];
        if (controller) {
            controller.abort();
        }
    },

    async clearKokoroCache(section = "") {
        if (!("caches" in window)) {
            this.setKokoroCacheStatus(section, "Browser cache storage is unavailable here.", "error");
            return;
        }

        const sectionKey = this.getSectionKey(section);
        if (this.kokoroCacheDownloads[sectionKey]) {
            this.cancelKokoroCacheDownload(section);
        }

        try {
            const assetSet = this.getKokoroCacheAssets(section);
            for (const file of assetSet.files) {
                const cache = await caches.open(file.cacheName);
                await cache.delete(file.url);
            }
            this.setKokoroCacheStatus(section, `Cleared Kokoro ${assetSet.dtypeLabel} and ${assetSet.voice} voice cache.`);
            this.refreshKokoroCacheState(section);
        } catch (error) {
            console.error("Failed to clear Kokoro cache:", error);
            this.setKokoroCacheStatus(section, "Unable to clear the Kokoro cache.", "error");
        }
    },

    getSettings(section = "") {
        const sectionKey = this.getSectionKey(section);
        const numberSuffix = section ? section : "";
        const getId = (base) => document.getElementById(`${base}${section || ""}`);
        const getParam = (key) => document.querySelector(`input[data-param${sectionKey}="${key}"]`)?.checked;
        const getNumber = (key, fallback) => {
            let ele = document.querySelector(`input[data-numbersetting${numberSuffix}="${key}"]`);
            if (!ele && section) {
                ele = document.querySelector(`input[data-numbersetting="${key}"]`);
            }
            const value = parseFloat(ele?.value);
            return Number.isFinite(value) ? value : fallback;
        };
        const getInt = (key, fallback) => {
            let ele = document.querySelector(`input[data-numbersetting${numberSuffix}="${key}"]`);
            if (!ele && section) {
                ele = document.querySelector(`input[data-numbersetting="${key}"]`);
            }
            const value = parseInt(ele?.value);
            return Number.isFinite(value) ? value : fallback;
        };
        const getOption = (key, fallback = "") => {
            const ele = document.querySelector(`[data-optionparam${sectionKey}="${key}"]`);
            return ele ? ele.value : fallback;
        };
        const getText = (key, fallback = "") => {
            const ele = document.querySelector(`input[data-textparam${sectionKey}="${key}"],textarea[data-textparam${sectionKey}="${key}"]`);
            return ele ? ele.value : fallback;
        };
        const getTextAny = (keys, fallback = "") => {
            for (let i = 0; i < keys.length; i++) {
                const value = getText(keys[i]);
                if (value) return value;
            }
            return fallback;
        };
        const getOptionAny = (keys, fallback = "") => {
            for (let i = 0; i < keys.length; i++) {
                const value = getOption(keys[i]);
                if (value) return value;
            }
            return fallback;
        };
        const systemLanguageSelect = section === "2" ? document.getElementById('languageSelect2') : getId('systemLanguageSelect');
        const systemLanguageEnabled = getParam('lang');
        const provider = this.getProviderSelect(section)?.value || "system";
        const openaiVoiceSelect = getId('openaiVoiceSelect');
        const openaiModelSelect = document.querySelector(`[data-optionparam${sectionKey}="openaimodel"]`);
        const settings = {
            // Global settings
            speech: getParam('speech'),
            volume: getParam('volume') ? getNumber('volume', 1.0) : 1.0,
            service: provider,
            edge: { voice: getOption("voiceedge", "en-US-EmmaMultilingualNeural"), rate: Number(getOption("edgerate", "1")) },
            
            // System TTS settings
            system: {
                languageEnabled: systemLanguageEnabled,
                lang: systemLanguageEnabled ? systemLanguageSelect?.selectedOptions[0]?.dataset.lang || 'en-US' : 'en-US',
                voice: systemLanguageEnabled ? systemLanguageSelect?.selectedOptions[0]?.dataset.name : null,
                rate: getParam('rate') ? getNumber('rate', 1.0) : 1.0,
                pitch: getParam('pitch') ? getNumber('pitch', 1.0) : 1.0
            },
			
			// Kokoro TTS settings
            kokoro: {
                voice: getId('kokoroVoiceSelect')?.selectedOptions[0]?.value || "af_aoede",
                rate: getParam('kokorospeed') ? getNumber('kokorospeed', 1.0) : 1.0,
                background: getOption('kokororuntime') === 'worker',
                stream: getOption('kokoroplayback') === 'stream',
                device: getOption('kokorodevice', 'auto') || 'auto',
                dtype: getOption('kokorodtype', 'auto') || 'auto',
            },
            
            espeak: {
                voice: getId('espeakVoiceSelect')?.value || 'en',
                speed: getParam('espeakspeed') ? getNumber('espeakspeed', 140) : 140
            },
            piper: {
                voice: getId('piperVoiceSelect')?.value,
                stream: !!window.SSNPiperVoices?.[getId('piperVoiceSelect')?.value],
                speed: getParam('piperspeed') ? getNumber('piperspeed', 1.0) : 1.0
            },

            lowLatency: !!getParam('ttslowlatency'),
            pitchShift: supportsTtsPitchShift(provider) ? getNumber('ttspitch', 0) : 0,
            compact: provider === 'supertonic' ? {
                voice: getOption('supertoniclang', 'na') + '-' + getOption('supertonicvoice', 'F1'),
                device: getOption('supertonicdevice', 'auto'), stream: true, expressive: !!getParam('ttsexpressive')
            } : window.SSNCompactVoices?.[provider] ? { voice: getOption(provider + 'voice'), stream: true } : null,
            // Kitten TTS settings
            kitten: {
                voice: getId('kittenVoiceSelect')?.selectedOptions[0]?.value || "expr-voice-4-f",
                model: getOption('kittenmodel', 'legacy') || 'legacy',
                stream: getOption('kittenplayback') === 'stream',
                speed: getParam('kittenspeed') ? getNumber('kittenspeed', 1.0) : 1.0,
                sampleRate: 24000  // Fixed value - not configurable in new library
            },
            
            // Google Cloud TTS settings
            google: {
                key: getId('googleAPIKey')?.value || getText('ttskey') || document.getElementById('ttskey')?.value,
                voice: getId('googleVoiceName')?.value || getText('voicegoogle'),
                lang: getParam('googlelang') ? getOption('googlelang', 'en-US') : false,
                rate: getParam('googlerate') ? getNumber('googlerate', 1.0) : 1.0,
                pitch: getParam('googlepitch') ? getNumber('googlepitch', 0) : 0,
                audioProfile: getParam('googleaudioprofile') ? getOption('googleaudioprofile', false) : false
            },

            // Gemini TTS settings
            gemini: {
                key: getId('geminiAPIKey')?.value || getText('geminikey'),
                model: getId('geminiModelSelect')?.value || getOption('geminimodel', 'gemini-2.5-flash-preview-tts'),
                voice: getId('geminiVoiceSelect')?.value || getOption('voicegemini', 'Kore'),
                lang: getId('geminiLangSelect')?.value || getOption('geminilang', ''),
                style: getId('geminiStyleInstructions')?.value || getText('geministyle'),
                sampleRate: 24000
            },
            
            // ElevenLabs settings
			elevenLabs: {
				key: getId('elevenLabsKey')?.value || getText('elevenlabskey'),
				voice: getId('elevenLabsVoiceID')?.value || getText('voice11'),
				model: getParam('elevenlabsmodel') ? getOption('elevenlabsmodel', 'eleven_multilingual_v2') : 'eleven_multilingual_v2',
				latency: getParam(section === "2" ? 'latency' : 'elevenlatency') ? getInt(section === "2" ? 'latency' : 'elevenlatency', 0) : 4,
				stability: getParam('elevenstability') ? getNumber('elevenstability', 0.5) : 0.5,
				similarityBoost: getParam('elevensimilarity') ? getNumber('elevensimilarity', 0.75) : 0.75,
				style: getParam('elevenstyle') ? getNumber('elevenstyle', 0.5) : 0.5,
				speakerBoost: getParam('elevenspeakerboost') || false,
				speakingRate: getParam('elevenrate') ? getNumber('elevenrate', 1.0) : 1.0
			},
            
            fish: {
                endpoint: (getId('fishEndpoint')?.value || getText('fishendpoint') || '').trim(),
                key: (getId('fishAPIKey')?.value || getText('fishkey') || '').trim(),
                voice: (getId('fishVoiceID')?.value || getText('voicefish') || '').trim(),
                model: getOption('fishmodel', 's2.1-pro-free'),
                speed: getParam('fishspeed') ? Math.max(0.5, Math.min(2, getNumber('fishspeed', 1))) : 1
            },
            // Speechify settings
            speechify: {
                key: getId('speechifyAPIKey')?.value || getText('speechifykey'),
                voice: getId('speechifyVoiceID')?.value || getText('voicespeechify'),
                lang: getParam('speechifylang') ? getOption('speechifylang', 'en-US') : undefined,
                speed: getParam('speechifyspeed') ? getNumber('speechifyspeed', 1.0) : 1.0,
                model: getParam('speechifymodel') ? getOption('speechifymodel', 'simba-3.0') : 'simba-3.0'
            },
            
            // OpenAI settings
            openai: {
                key: getId('openaiAPIKey')?.value || getTextAny(['openaikey', 'customttskey', 'localttskey']),
                endpoint: getId('openaiEndpoint')?.value || getTextAny(['openaiendpoint', 'customttsendpoint', 'localttsendpoint'], "https://api.openai.com/v1/audio/speech"),
                voice: (() => {
                    if (openaiVoiceSelect?.value === 'custom') {
                        const customVoice = getId('openaiCustomVoice')?.value || getTextAny(['openaicustomvoice', 'customttsvoice', 'localttsvoice']);
                        return customVoice || 'alloy';
                    }
                    return openaiVoiceSelect?.value || getOptionAny(['voiceopenai', 'customttsvoice', 'localttsvoice'], 'alloy');
                })(),
                model: (() => {
                    if (getParam('openaimodel') || getParam('customttsmodel') || getParam('localttsmodel')) {
                        if (openaiModelSelect?.value === 'custom') {
                            const customModel = getId('openaiCustomModel')?.value || getTextAny(['openaicustommodelx', 'customttsmodel', 'localttsmodel']);
                            return customModel || 'tts-1';
                        }
                        return openaiModelSelect?.value || getOptionAny(['openaimodel', 'customttsmodel', 'localttsmodel'], 'tts-1');
                    }
                    return '';
                })(),
                speed: getParam('openaispeed') ? getNumber('openaispeed', 1.0) : 1.0,
                format: getParam('openaiformat') ? getOptionAny(['openaiformat', 'customttsformat', 'localttsformat'], 'mp3') : 'mp3'
            }
        };
        
        return settings;
    },

    showFeedback(message, type = 'info', section = this.currentTtsSection || "", autoHideMs = 5000) {
        const feedback = document.getElementById(this.getFeedbackId(section));
        if (feedback) {
            feedback.textContent = message;
            feedback.className = `tts-feedback ${type}`;
            
            const sectionKey = this.getSectionKey(section);
            if (this.feedbackTimeouts[sectionKey]) {
                clearTimeout(this.feedbackTimeouts[sectionKey]);
                this.feedbackTimeouts[sectionKey] = null;
            }
            
            if (autoHideMs > 0) {
                this.feedbackTimeouts[sectionKey] = setTimeout(() => {
                    feedback.className = 'tts-feedback hidden';
                    this.feedbackTimeouts[sectionKey] = null;
                }, autoHideMs);
            }
        }
    },
	
    getServiceName(section = "") {
        const settings = this.getSettings(section);
		if (settings.service) {
            const provider = this.getProviderSelect(section);
            if (provider && provider.selectedIndex >= 0) {
                return provider.options[provider.selectedIndex].innerText;
            }
        }
        if (settings.google.key) return 'Google Cloud TTS';
        if (settings.elevenLabs.key) return 'ElevenLabs TTS';
        if (settings.speechify.key) return 'Speechify TTS';
        if (settings.openai.key) return 'OpenAI TTS';
        return 'System TTS';
    },
    
    testTTS(section = "") {
        const provider = this.getProviderSelect(section)?.value || "system";
        if (provider === 'supertonic' && window.location.protocol !== 'moz-extension:' &&
                !window.SSNNeuralTTS?.supertonicAccepted()) {
            showSupertonicTerms(section).then(() => document.querySelector('#supertonicTerms' + section + ' button')?.focus())
                .catch(error => this.showFeedback(error.message, 'error', section));
            return;
        }
        if (provider === 'system') populateSystemVoiceDropdowns();
        const settings = this.getSettings(section);
        const voiceSelect = document.getElementById(provider + "VoiceSelect" + section);
        const filter = document.getElementById(provider + "VoiceSelect" + section + "Language");
        if (filter?.value && voiceSelect && localTtsVoiceLanguage(voiceSelect, voiceSelect.value) !== filter.value) {
            this.showFeedback("Select a voice for " + filter.options[filter.selectedIndex].text + " first.", "warning", section);
            voiceSelect.focus();
            return;
        }
        const testPhrase = getLocalTtsSample(provider,
            provider === 'system' ? settings.system.lang :
                document.getElementById((provider === 'supertonic' ? 'supertonicLang' : provider + 'VoiceSelect') + section)?.value,
            document.getElementById('piperVoiceSelect' + section)?.value,
            document.getElementById('espeakVoiceSelect' + section)?.value,
            document.getElementById('googleVoiceName' + section)?.value ||
                (document.querySelector('[data-param' + (section || '1') + '="googlelang"]')?.checked
                    ? document.getElementById('googleLanguageSelect' + section)?.value : ''));
        if (provider === 'edge' && !getEdgeTtsBridge()) {
            updateEdgeTtsAvailability(section);
            return;
        }
        if (window.location.protocol === "moz-extension:" && (["kokoro", "kitten", "piper"].includes(provider) || window.SSNCompactVoices?.[provider])) {
            this.showFeedback("This voice engine is not included in the Firefox extension. Select eSpeak, System TTS or a TTS service.", 'error', section, 0);
            return;
        }
        const serviceName = this.getServiceName(section);
        
        // Check if the provider supports testing
        if (this.premiumQueueActive) {
            this.showFeedback("A TTS test is already running. Cancel it before starting another test.", 'warning', section, 0);
            return;
        }
        if (provider === 'piper' && this.piperPreviewBusy) {
            this.showFeedback("Piper is finishing the previous test. Try again in a moment.", 'info', section);
            return;
        }
        
        if (provider === 'kitten' || provider === 'kokoro') {
            let warningMsg = getTranslation("tts-test-limited", "Testing for {provider} requires significant browser resources. Works best during streaming.");
            warningMsg = warningMsg.replace('{provider}', serviceName);
            this.showFeedback(warningMsg, 'warning', section, provider === 'kokoro' ? 0 : 5000);
            // Continue with test despite warning
        }
        
        this.cancelRequested = false;
        this.showFeedback(`Testing ${serviceName}...`, 'info', section, provider === 'kokoro' ? 0 : 5000);
        
        const originalOnEnded = this.audio?.onended;

        // Add success feedback after audio plays
        if (this.audio) {
            this.audio.onended = () => {
                this.showFeedback(`Audio played here. Check OBS playback separately.`, 'success', section);
                this.audio.onended = originalOnEnded;
                this.finishedAudio();
            };
        }

        try {
            if (settings.volume <= 0) {
                throw new Error("TTS volume is set to 0. Increase it under More TTS options before testing.");
            }
            // Check for required API keys if using premium services
            if (provider === 'google' && !settings.google.key) {
                throw new Error('Google Cloud API key is required');
            }
            if (provider === 'elevenlabs' && !settings.elevenLabs.key) {
                throw new Error('ElevenLabs API key is required');
            }
            if (provider === 'fish' && !settings.fish.key && !settings.fish.endpoint) {
                throw new Error('Fish Audio API key is required');
            }
            if (provider === 'speechify' && !settings.speechify.key) {
                throw new Error('Speechify API key is required');
            }
            if (provider === 'gemini' && !settings.gemini.key) {
                throw new Error('Gemini API key is required');
            }
            if (this.isOpenAICompatibleProvider(provider) && this.isOfficialOpenAIEndpoint(settings.openai.endpoint) && !settings.openai.key) {
                if (provider !== 'openai') {
                    throw new Error('Enter a Custom / Local TTS Endpoint URL or run the local TTS bridge first');
                }
                throw new Error('OpenAI API key is required');
            }

            this.speak(testPhrase, true, section);
        } catch (error) {
            this.showFeedback(`${serviceName} Error: ${error.message}`, 'error', section);
            console.error(error);
        }
    },
	
	async speak(text, allow = false, section = "") {
        this.currentTtsSection = section;
        const settings = this.getSettings(section);
        
        if (!settings.speech && !allow) return;
        if (!text) return;
        
        try {
            if ((settings.service == "google") && settings.google.key) {
                if (!this.premiumQueueActive) {
                    await this.googleTTS(text, settings, section);
                } 
            } else if ((settings.service == "elevenlabs") && settings.elevenLabs.key) {
                if (!this.premiumQueueActive) {
                    await this.elevenLabsTTS(text, settings, section);
                } 
            } else if (settings.service === "fish" && (settings.fish.key || settings.fish.endpoint)) {
                if (!this.premiumQueueActive) await this.fishTTS(text, settings, section);
            } else if ((settings.service == "speechify") && settings.speechify.key) {
                if (!this.premiumQueueActive) {
                    await this.speechifyTTS(text, settings, section);
                }
            } else if (this.isOpenAICompatibleProvider(settings.service) && (settings.openai.key || !this.isOfficialOpenAIEndpoint(settings.openai.endpoint))) {
                if (!this.premiumQueueActive) {
                    await this.openaiTTS(text, settings, section);
                }
            } else if ((settings.service == "gemini") && settings.gemini.key) {
                if (!this.premiumQueueActive) {
                    await this.geminiTTS(text, settings, section);
                }
			} else if (settings.service === "edge") {
                if (!this.premiumQueueActive) await this.edgeTTS(text, settings, section);
            } else if (settings.service == "kokoro") {
                if (!this.premiumQueueActive) {
                    if (settings.lowLatency || settings.kokoro.background || settings.kokoro.stream || settings.kokoro.dtype === 'fp32' ||
                        /^[fih][fm]_/.test(settings.kokoro.voice)) await this.neuralTTS(text, settings, section);
                    else await this.kokoroTTS(text, settings, section);
                }
            } else if (settings.service == "espeak") {
                await this.espeakTTS(text, settings, section);
            } else if (settings.service == "piper") {
                if (settings.piper.stream) await this.neuralTTS(text, settings, section);
                else await this.piperTTS(text, settings, section);
            } else if (window.SSNCompactVoices?.[settings.service]) {
                if (!this.premiumQueueActive) await this.neuralTTS(text, settings, section);
            } else if (settings.service == "kitten") {
                if (!this.premiumQueueActive) {
                    if (settings.kitten.model !== 'legacy') await this.neuralTTS(text, settings, section);
                    else await this.kittenTTS(text, settings, section);
                }
            } else if (!settings.service || (settings.service == "system")) {
                await this.systemTTS(text, settings, section);
            } else if (allow) {
                this.showFeedback(`${this.getServiceName(section)} is not configured for testing`, 'error', section);
                this.finishedAudio();
            }
        } catch (error) {
            this.showFeedback(`Error: ${error.message}`, 'error', section);
            this.finishedAudio();
            console.error(error);
        }
    },
    
    async shiftPreview(blob, semitones) {
        if (!window.SSNNeuralTTS) await import('./shared/tts/neural-client.js');
        return window.SSNNeuralTTS.shiftBlob(blob, semitones);
    },

    async neuralTTS(text, settings, section = "") {
        const token = {};
        this.neuralTest = token;
        this.premiumQueueActive = true;
        this.setTestRunning(section, true, "Generating...");
        try {
            if (!window.SSNNeuralTTS) await import('./shared/tts/neural-client.js');
            if (this.neuralTest !== token) return;
            if (!this.neuralClient) this.neuralClient = new window.SSNNeuralTTS.Client();
            const local = settings.compact || settings[settings.service];
            const started = performance.now();
            let firstAudio;
            const result = await this.neuralClient.speak({
                engine: settings.service, text, voice: local.voice, model: local.model || 'nano', expressive: local.expressive,
                speed: local.rate || local.speed || 1, device: local.device || 'auto', dtype: local.dtype || 'auto',
                mac: /Mac/i.test(navigator.platform || navigator.userAgent), stream: !!local.stream || settings.lowLatency,
                playbackOnly: !!local.stream || settings.lowLatency, volume: settings.volume,
                // Reuse the same Supertonic worker when previewing panels with different warmup settings.
                threads: settings.lowLatency || settings.service === 'supertonic' ? 4 : 1
            }, {
                pitchShift: settings.pitchShift,
                onProgress: progress => { if (this.neuralTest === token && progress.message) this.showFeedback(progress.message, 'info', section, 0); },
                onStart: () => {
                    if (this.neuralTest !== token || firstAudio !== undefined) return;
                    firstAudio = Math.round(performance.now() - started);
                    this.setTestRunning(section, true, "Playing...");
                }
            });
            if (this.neuralTest === token) {
                const device = result.device === 'webgpu' ? 'GPU' : 'CPU';
                const timing = result.cached ? 'Replayed from memory.' : 'First audio ready in ' + firstAudio + ' ms.';
                this.showFeedback('Audio played here on ' + device + '. ' + timing + ' Check OBS playback separately.', 'success', section);
            }
        } catch (error) {
            if (this.neuralTest === token) this.showFeedback(error.message, 'error', section, 0);
        } finally {
            if (this.neuralTest === token) this.finishedAudio(section);
        }
    },

    async systemTTS(text, settings, section = this.currentTtsSection || "") {
        let desktopBridge = window.ninjafy || window.electronApi;
        try {
            desktopBridge = desktopBridge || window.parent?.ninjafy || window.parent?.electronApi;
        } catch (_) {}

        const language = String(settings.system.lang || '').toLowerCase();
        const base = language.split('-')[0];
        const local = Array.from(document.getElementById('espeakVoiceSelect')?.options || []);
        const fallback = settings.system.languageEnabled &&
            (local.find(o => o.value === language) || local.find(o => o.value.split('-')[0] === base));
        const playFallback = () => {
            this.lastDesktopSystemTts = { voice: "eSpeak", lang: settings.system.lang, fallback: true };
            return this.espeakTTS(text, settings, section, fallback.value);
        };
        const voices = this.voices && this.voices.length ? this.voices : populateSystemVoiceDropdowns();
        let matchingVoice = resolvePopupSystemVoice(voices, settings.system.voice, language);
        const missing = !matchingVoice && !voices.some(v => popupSystemVoiceLanguageRank(v, language, base) < 2);
        if (ssapp && /Linux/i.test(navigator.platform || "") && !window.speechSynthesis?.getVoices().length) {
            return this.espeakTTS(text, settings, section, fallback?.value || settings.system.lang || "en");
        }

        if (ssapp && desktopBridge && typeof desktopBridge.systemTts === "function") {
            try {
                this.premiumQueueActive = true;
                this.setTestRunning(section, true, "Generating...");
                const response = await desktopBridge.systemTts(text, {
                    voice: settings.system.voice,
                    lang: settings.system.lang,
                    rate: settings.system.rate,
                    pitch: settings.system.pitch
                });
                this.lastDesktopSystemTts = {
                    voice: response?.voice || "",
                    lang: response?.lang || ""
                };
                if (this.cancelRequested) return;
                if (fallback && response?.lang && popupSystemVoiceLanguageRank(response, language, base) === 2 &&
                    (!matchingVoice || popupSystemVoiceLanguageRank(matchingVoice, language, base) < 2)) {
                    if (missing) return playFallback();
                    throw new Error("No Windows voice for " + language);
                }

                const wavBuffer = response?.wavBuffer || response;
                const audioBlob = new Blob([wavBuffer], { type: "audio/wav" });
                const audioElement = document.createElement("audio");
                this.activeAudioElement = audioElement;
                this.activeAudioUrl = URL.createObjectURL(audioBlob);
                audioElement.src = this.activeAudioUrl;
                audioElement.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
                audioElement.onended = () => {
                    this.showFeedback("Audio played here. Check OBS playback separately.", "success", section);
                    this.finishedAudio(section);
                };
                audioElement.onerror = () => {
                    this.showFeedback("System TTS audio could not be played", "error", section);
                    this.finishedAudio(section);
                };
                this.setTestRunning(section, true, "Playing...");
                await audioElement.play();
                return;
            } catch (error) {
                console.warn("Desktop System TTS failed; falling back to Web Speech:", error);
                this.finishedAudio(section);
            }
        }

        if (missing && fallback) return playFallback();
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
            throw new Error("System speech is unavailable here. Choose another TTS provider.");
        }
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = settings.system.lang;
        utterance.rate = settings.system.rate;
        utterance.volume = settings.volume;
        utterance.pitch = settings.system.pitch;
        
        if (!voices.length) {
            throw new Error("No system voices are available yet. Retry, or choose another TTS provider.");
        }
        if (!matchingVoice) {
            // Match TTS.findFallbackSystemVoice: use browser order, not the dropdown's default-first order.
            const availableVoices = window.speechSynthesis.getVoices().filter(voice =>
                voice && voice.name && !voice.name.includes("Siri"));
            matchingVoice = availableVoices.find(voice => String(voice.lang || "").toLowerCase() === language) ||
                availableVoices.find(voice => base && String(voice.lang || "").toLowerCase().split("-")[0] === base) ||
                availableVoices.find(voice => voice.default) || availableVoices[0];
        }
        if (matchingVoice) {
            utterance.voice = matchingVoice.voice || matchingVoice;
        }
        
        this.activeSystemUtterance = utterance;
        this.premiumQueueActive = true;
        this.setTestRunning(section, true, "Generating...");
        utterance.onstart = () => {
            if (this.activeSystemUtterance === utterance) this.setTestRunning(section, true, "Playing...");
        };
        utterance.onend = () => {
            if (this.activeSystemUtterance !== utterance) return;
            this.showFeedback("Browser reported speech complete. Check OBS playback separately.", "success", section);
            this.finishedAudio(section);
        };
        utterance.onerror = (event) => {
            if (this.activeSystemUtterance !== utterance) return;
            this.showFeedback("System voice could not speak (" + (event.error || "unknown error") + "). Try another voice or provider.", "error", section);
            this.finishedAudio(section);
        };
        window.speechSynthesis.speak(utterance);
    },
	
    async edgeTTS(text, settings, section) {
        const bridge = getEdgeTtsBridge();
        if (!bridge) {
            this.showFeedback("Edge Natural needs an updated SSApp desktop app.", "error", section, 0);
            return;
        }
        const token = {};
        this.audioFetchToken = token;
        this.cancelRequested = false;
        this.premiumQueueActive = true;
        this.setTestRunning(section, true, "Generating...");
        try {
            const result = await bridge.edgeTts(text, settings.edge);
            if (this.cancelRequested || this.audioFetchToken !== token) return;
            const bytes = Uint8Array.from(atob(result.audio), c => c.charCodeAt(0));
            let blob = new Blob([bytes], { type: "audio/mpeg" });
            if (settings.pitchShift) blob = await this.shiftPreview(blob, settings.pitchShift);
            if (this.cancelRequested || this.audioFetchToken !== token) return;
            const audio = document.createElement("audio");
            this.activeAudioElement = audio;
            this.activeAudioUrl = URL.createObjectURL(blob);
            audio.src = this.activeAudioUrl;
            audio.volume = Math.max(0, Math.min(1, settings.volume));
            audio.onended = () => { this.showFeedback("Audio played here. Check OBS playback separately.", "success", section); this.finishedAudio(section); };
            audio.onerror = () => { this.showFeedback("Edge audio could not play.", "error", section); this.finishedAudio(section); };
            this.setTestRunning(section, true, "Playing...");
            await audio.play();
        } catch (error) {
            if (this.audioFetchToken !== token) return;
            this.showFeedback(error.message || "Edge Natural failed.", "error", section, 0);
            this.finishedAudio(section);
        }
    },
	async kokoroTTS(text, settings, section = this.currentTtsSection || "") {
        const token = {};
        this.audioFetchToken = token;
        const current = () => this.audioFetchToken === token && !this.cancelRequested;
        const failed = error => {
            if (!current()) return;
            this.showFeedback(this.localSpeechError(error, "Kokoro audio could not play. Check your audio output."), "error", section, 0);
            this.finishedAudio(section);
        };
		try {
            this.premiumQueueActive = true;
            this.cancelRequested = false;
            this.setTestRunning(section, true, "Loading...");
			if (ssapp && !/^(ef_dora|em_alex|em_santa|pf_dora|pm_alex|pm_santa)$/.test(settings.kokoro.voice)){
				try {
                    this.setTestRunning(section, true, "Generating...");
                    this.showFeedback("Generating Kokoro test audio in the desktop app...", 'info', section, 0);
					// Get WAV buffer directly from main process
					
					const wavBuffer = await ipcRenderer.invoke("tts", {text, settings: (settings?.kokoro || {} )});
                    if (!current()) {
                        return;
                    }
					
					// Create blob from buffer
					let audioBlob = new Blob([wavBuffer], { type: "audio/wav" });
                    if (settings.pitchShift) audioBlob = await this.shiftPreview(audioBlob, settings.pitchShift);
                    if (!current()) return;
					
					// Play the audio
					const audioElement = document.createElement("audio");
					this.activeAudioElement = audioElement;
                    this.activeAudioUrl = URL.createObjectURL(audioBlob);
					audioElement.src = this.activeAudioUrl;
					audioElement.onerror = failed;
					audioElement.onended = () => {
                        if (!current()) return;
                        this.showFeedback("Audio played here. Check OBS playback separately.", 'success', section);
                        this.finishedAudio(section);
                    };
					
					audioElement.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
					
					await audioElement.play();
					return;
			  } catch (error) {
				console.error("Error playing TTS:", error);
				throw error;
			  }
			}
			
			if (!kokoroTtsInstance) {
                this.showFeedback("Loading Kokoro TTS. First use may download a large model and can take a while.", 'warning', section, 0);
				const initialized = await initKokoro(true);
                if (!current()) {
                    return;
                }
				if (!initialized) {
                    this.showFeedback(this.localSpeechError(kokoroLoadError, "Kokoro could not load. Retry, or choose Piper for a lighter voice."), "error", section, 0);
					this.finishedAudio(section);
					return;
				}
			}
            this.setTestRunning(section, true, "Generating...");
            this.showFeedback("Generating Kokoro test audio...", 'info', section, 0);
			const streamer = new TextSplitterStream();
			streamer.push(text);
			streamer.close();
			
			const audioElement = document.createElement("audio");
            this.activeAudioElement = audioElement;
			audioElement.onerror = failed;
			audioElement.onended = () => {
                if (!current()) return;
                this.showFeedback("Audio played here. Check OBS playback separately.", 'success', section);
                this.finishedAudio(section);
            };
			
			const stream = kokoroTtsInstance.stream(streamer, { 
				voice: settings.kokoro.voice || "af_aoede",
				speed: settings.kokoro.rate || 1.0,
				streamAudio: false 
			});

			for await (const { audio } of stream) {
                if (!current()) {
                    return;
                }
				if (!audio) throw new Error("Kokoro returned no audio.");
				
                let audioBlob = audio.toBlob();
                if (settings.pitchShift) audioBlob = await this.shiftPreview(audioBlob, settings.pitchShift);
                if (!current()) return;
                if (this.activeAudioUrl) {
                    try {
                        URL.revokeObjectURL(this.activeAudioUrl);
                    } catch (e) {}
                }
                this.activeAudioUrl = URL.createObjectURL(audioBlob);
				audioElement.src = this.activeAudioUrl;
				audioElement.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
				
				try {
                    this.setTestRunning(section, true, "Playing...");
					await audioElement.play();
				} catch (e) {
					failed(e);
                    return;
				}
			}
            if (!this.activeAudioUrl && current()) throw new Error("Kokoro returned no audio.");
		} catch (e) {
            if (!current()) return;
			console.error("Kokoro TTS error:", e);
            this.showFeedback(this.localSpeechError(e, "Kokoro could not generate speech. Try another voice."), "error", section, 0);
			this.finishedAudio(section);
		}
	},
    
    async espeakTTS(text, settings, section = "", fallbackLanguage = "") {
        const token = {};
        this.audioFetchToken = token;
        this.premiumQueueActive = true;
        this.setTestRunning(section, true, "Loading...");
        try {
            if (!window.RealESpeakTTS) {
                await new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = './thirdparty/espeak-ng-real.js';
                    script.onload = resolve;
                    script.onerror = () => { script.remove(); reject(new Error('Could not load eSpeak')); };
                    document.head.appendChild(script);
                });
            }
            if (!this.espeakPreview) this.espeakPreview = new window.RealESpeakTTS();
            await this.espeakPreview.init();
            if (this.audioFetchToken !== token) return;
            const wav = await this.espeakPreview.speak(text, {
                voice: fallbackLanguage || settings.espeak.voice,
                speed: fallbackLanguage ? Math.max(80, Math.min(450, 140 * (Number(settings.system.rate) || 1))) : settings.espeak.speed,
                pitch: fallbackLanguage ? Math.max(0, Math.min(99, 50 * settings.system.pitch)) : 50, amplitude: 100
            });
            if (this.audioFetchToken !== token) return;
            let blob = new Blob([wav], {type: 'audio/wav'});
            if (settings.pitchShift) blob = await this.shiftPreview(blob, settings.pitchShift);
            if (this.audioFetchToken !== token) return;
            const audio = document.createElement('audio');
            this.activeAudioElement = audio;
            this.activeAudioUrl = URL.createObjectURL(blob);
            audio.src = this.activeAudioUrl;
            audio.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
            audio.onended = () => {
                if (this.audioFetchToken !== token) return;
                this.showFeedback("Audio played here. Check OBS playback separately.", 'success', section);
                this.finishedAudio(section);
            };
            audio.onerror = () => {
                if (this.audioFetchToken !== token) return;
                this.showFeedback("eSpeak audio could not be played", 'error', section);
                this.finishedAudio(section);
            };
            this.setTestRunning(section, true, "Playing...");
            await audio.play();
        } catch (error) {
            if (this.audioFetchToken !== token) return;
            console.error("eSpeak preview failed", error);
            this.showFeedback(this.localSpeechError(error, "eSpeak could not generate speech. Try another voice."), 'error', section);
            this.finishedAudio(section);
        }
    },

    localSpeechError(error, fallback) {
        const message = error && error.message || "";
        if (error && error.name === "NotAllowedError") return "Audio blocked. Click Test to allow playback.";
        if (/unknown voice|invalid voice|choose a valid .*voice|voice (?:"[^"]*" )?(?:not found|unavailable)|not included/i.test(message)) {
            return "Voice unavailable. Choose another voice.";
        }
        if (/download|failed to fetch|networkerror|failed to load|could not load|invalid kokoro voice data/i.test(message)) {
            return "Speech download failed. Check your connection and try again.";
        }
        if (error && error.name === "NotSupportedError") return "Audio could not play. Try another voice.";
        return fallback;
    },

    async piperTTS(text, settings, section = "") {
        const token = {};
        this.localPiperTest = token;
        this.piperPreviewBusy = true;
        this.premiumQueueActive = true;
        this.setTestRunning(section, true, "Loading...");
        this.showFeedback("Loading Piper. First use downloads the selected voice.", 'info', section, 0);
        try {
            if (!window.ProperPiperTTS) {
                await new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = './thirdparty/piper/piper-tts-proper.js';
                    script.onload = resolve;
                    script.onerror = () => { script.remove(); reject(new Error('Could not load Piper')); };
                    document.head.appendChild(script);
                });
            }
            if (!window.ort) {
                await new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = './thirdparty/ort.min.js';
                    script.onload = resolve;
                    script.onerror = () => { script.remove(); reject(new Error('Could not load the speech runtime')); };
                    document.head.appendChild(script);
                });
            }
            const voice = document.getElementById('piperVoiceSelect' + section)?.value || 'en_US-hfc_female-medium';
            if (!this.piperPreview || this.piperPreview.voiceId !== voice) {
                if (this.piperPreview?.session?.release) await this.piperPreview.session.release();
                this.piperPreview = new window.ProperPiperTTS(voice);
            }
            const instance = this.piperPreview;
            await instance.init();
            if (this.localPiperTest !== token) return;
            this.setTestRunning(section, true, "Generating...");
            this.showFeedback('Generating Piper preview...', 'info', section, 0);
            let blob = await instance.synthesize(text, settings.piper?.speed || 1.0);
            if (settings.pitchShift) blob = await this.shiftPreview(blob, settings.pitchShift);
            if (this.localPiperTest !== token) return;
            const audio = document.createElement('audio');
            this.activeAudioElement = audio;
            this.activeAudioUrl = URL.createObjectURL(blob);
            audio.src = this.activeAudioUrl;
            audio.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
            audio.onended = () => {
                if (this.localPiperTest !== token) return;
                this.showFeedback("Audio played here. Check OBS playback separately.", 'success', section);
                this.finishedAudio(section);
            };
            audio.onerror = () => {
                if (this.localPiperTest !== token) return;
                this.showFeedback("Piper audio could not be played", 'error', section);
                this.finishedAudio(section);
            };
            this.setTestRunning(section, true, "Playing...");
            this.showFeedback('Playing Piper preview...', 'info', section, 0);
            await audio.play();
        } catch (error) {
            if (this.localPiperTest !== token) return;
            console.error("Piper preview failed", error);
            this.showFeedback(this.localSpeechError(error, "Piper could not generate speech. Try another voice."), 'error', section, 0);
            this.finishedAudio(section);
        } finally {
            this.piperPreviewBusy = false;
        }
    },

    async kittenTTS(text, settings) {
        const token = {};
        this.audioFetchToken = token;
        this.premiumQueueActive = true;
        try {
            const baseUrl = chrome.runtime.getURL('');

            // Load ONNX Runtime first if not loaded
            if (typeof ort === 'undefined') {
                const ortScript = document.createElement('script');
                ortScript.src = './thirdparty/ort.min.js';
                await new Promise((resolve, reject) => {
                    ortScript.onload = resolve;
                    ortScript.onerror = reject;
                    document.head.appendChild(ortScript);
                });
            }

            // Configure WASM paths now that ONNX Runtime is available
            if (typeof ort !== 'undefined' && ort.env && ort.env.wasm) {
                ort.env.wasm.wasmPaths = baseUrl + 'thirdparty/kitten-tts/';
                ort.env.wasm.numThreads = 1;
                ort.env.wasm.simd = false;
                console.log("Configured ONNX Runtime WASM paths for popup");
            }

            // Load Kitten TTS module if not loaded
            if (!window.kittenTtsInstance) {
                // Use absolute URL for chrome extension context
                const moduleUrl = baseUrl + 'thirdparty/kitten-tts/kitten-tts-lib.js';

                const { KittenTTS } = await import(moduleUrl);

                window.kittenTtsInstance = new KittenTTS();

                // Initialize with model, voices, and explicit WASM path using absolute URLs
                const modelBase = location.origin === 'https://beta.socialstream.ninja' ? 'https://cache.socialstream.ninja/beta/' : baseUrl;
                const modelUrl = modelBase + 'thirdparty/kitten-tts/kitten_tts_nano_v0_1.onnx';
                const voicesUrl = baseUrl + 'thirdparty/kitten-tts/voices.json';
                const wasmPaths = { wasm: baseUrl + 'thirdparty/kitten-tts/ort-wasm-simd-threaded.jsep.wasm' };
                await window.kittenTtsInstance.init(modelUrl, voicesUrl, wasmPaths);
            }
            
            if (this.audioFetchToken !== token) return;
            
            // Generate speech with selected voice and speed
            let audioBlob = await window.kittenTtsInstance.generateSpeech(
                text, 
                settings.kitten.voice || 'expr-voice-4-f',
                settings.kitten.speed || 1.0
            );
            
            if (settings.pitchShift) audioBlob = await this.shiftPreview(audioBlob, settings.pitchShift);
            if (this.audioFetchToken !== token) return;

            // Play audio
            if (!this.audio) {
                this.audio = document.createElement("audio");
                this.audio.onended = () => this.finishedAudio();
            }
            
            this.activeAudioUrl = URL.createObjectURL(audioBlob);
            this.activeAudioElement = this.audio;
            this.audio.src = this.activeAudioUrl;
            this.audio.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
            
            await this.audio.play().catch(e => {
                if (this.audioFetchToken !== token) return;
                console.error("Audio playback failed:", e);
                this.finishedAudio();
            });
            
        } catch (error) {
            if (this.audioFetchToken !== token) return;
            console.error("Kitten TTS error:", error);
            this.showFeedback(`Kitten TTS Error: ${error.message}`, 'error');
            this.finishedAudio();
        }
    },
    
    googleTTS(text, settings) {
        this.premiumQueueActive = true;
        this.setTestRunning(this.currentTtsSection || "", true);
        const url = `https://texttospeech.googleapis.com/v1beta1/text:synthesize?key=${settings.google.key}`;
        
        const voiceName = settings.google.voice || (settings.google.lang ? undefined : "en-GB-Standard-A");
        const voiceMatch = voiceName && voiceName.match(/^([a-z]{2,3}-(?:[a-z]{2}|[0-9]{3}))-/i);
        const languageCode = voiceMatch ? voiceMatch[1] : (settings.google.lang || "en-GB");
        const data = {
            input: { text },
            voice: {
                languageCode: languageCode,
                name: voiceName
            },
            audioConfig: {
                audioEncoding: "MP3"
            }
        };

        if (/-Chirp3-HD-/i.test(voiceName || "")) {
            data.audioConfig.speakingRate = Math.max(0.25, Math.min(2, Number(settings.google.rate) || 1));
            const pitch = settings.google.pitch;
            if (Number.isFinite(pitch) && pitch) {
                const signed = (pitch > 0 ? '+' : '') + pitch;
                data.input = { ssml: '<speak><prosody pitch="' + signed + 'st">' + escapeHtml(text) + '</prosody></speak>' };
            }
        } else {
            data.audioConfig.speakingRate = settings.google.rate;
            data.audioConfig.pitch = settings.google.pitch;
        }

        if (settings.google.audioProfile) {
            data.audioConfig.effectsProfileId = [settings.google.audioProfile];
        }
        
        this.fetchAudioContent(url, {
            method: "POST",
            headers: { "content-type": "application/json; charset=UTF-8" },
            body: JSON.stringify(data)
        }, 'base64');
    },

    buildGeminiTtsText(text, settings) {
        const style = (settings.gemini.style || "").trim();
        if (!style) {
            return text;
        }
        return style + "\n\n" + text;
    },

    pcm16ToWav(pcmBytes, sampleRate = 24000, numChannels = 1) {
        const bytesPerSample = 2;
        const blockAlign = numChannels * bytesPerSample;
        const byteRate = sampleRate * blockAlign;
        const dataLength = pcmBytes.length;
        const buffer = new ArrayBuffer(44);
        const view = new DataView(buffer);
        const writeString = function(offset, string) {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };

        writeString(0, 'RIFF');
        view.setUint32(4, 36 + dataLength, true);
        writeString(8, 'WAVE');
        writeString(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, byteRate, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bytesPerSample * 8, true);
        writeString(36, 'data');
        view.setUint32(40, dataLength, true);

        return new Blob([view.buffer, pcmBytes], { type: "audio/wav" });
    },

    async geminiTTS(text, settings) {
        this.premiumQueueActive = true;
        const token = {};
        this.audioFetchToken = token;
        const model = settings.gemini.model || "gemini-2.5-flash-preview-tts";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const speechConfig = {
            voiceConfig: {
                prebuiltVoiceConfig: {
                    voiceName: settings.gemini.voice || "Kore"
                }
            }
        };

        if (settings.gemini.lang) {
            speechConfig.languageCode = settings.gemini.lang;
        }

        const data = {
            model,
            contents: [{ parts: [{ text: this.buildGeminiTtsText(text, settings) }]}],
            generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig
            }
        };

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "content-type": "application/json; charset=UTF-8",
                    "x-goog-api-key": settings.gemini.key
                },
                body: JSON.stringify(data)
            });

            if (!response.ok) {
                const contentType = response.headers.get("content-type") || "";
                if (contentType.includes("application/json")) {
                    const errorData = await response.json();
                    throw new Error(errorData?.error?.message || errorData?.message || `Gemini TTS HTTP ${response.status}`);
                }
                throw new Error(`Gemini TTS HTTP ${response.status} ${response.statusText}`);
            }

            const json = await response.json();
            const inlinePart = json?.candidates?.[0]?.content?.parts?.find(part => part.inlineData && part.inlineData.data);
            const base64Audio = inlinePart?.inlineData?.data;
            const mimeType = inlinePart?.inlineData?.mimeType || "";
            if (!base64Audio) {
                throw new Error("No audio content returned from Gemini");
            }

            const pcmBytes = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
            const audioBlob = mimeType.includes("wav")
                ? new Blob([pcmBytes], { type: mimeType })
                : this.pcm16ToWav(pcmBytes, settings.gemini.sampleRate || 24000, 1);
            if (this.audioFetchToken !== token) return;
            const blobUrl = URL.createObjectURL(audioBlob);
            this.playAudio(blobUrl);
        } catch (error) {
            if (this.audioFetchToken !== token) return;
            this.showFeedback(`Gemini TTS Error: ${error.message}`, 'error');
            console.error("Gemini TTS error:", error);
            this.finishedAudio();
        }
    },
    
	elevenLabsTTS(text, settings) {
		this.premiumQueueActive = true;
		const voiceId = settings.elevenLabs.voice || "VR6AewLTigWG4xSOukaG";
		const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream?optimize_streaming_latency=${settings.elevenLabs.latency}`;
		
		const data = {
			text,
			model_id: settings.elevenLabs.model,
			voice_settings: {
				stability: settings.elevenLabs.stability,
				similarity_boost: settings.elevenLabs.similarityBoost,
				style: settings.elevenLabs.style,
				use_speaker_boost: settings.elevenLabs.speakerBoost,
				speed: settings.elevenLabs.speakingRate
			}
		};
		
		this.fetchAudioContent(url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"xi-api-key": settings.elevenLabs.key,
				"accept": "*/*"
			},
			body: JSON.stringify(data)
		}, 'blob');
	},
		
	async getElevenLabsVoices(settings) {
		if (!settings?.elevenLabs?.key) {
			console.error("No ElevenLabs API key provided");
			console.log(settings);
			return [];
		}
		
		try {
			const response = await fetch("https://api.elevenlabs.io/v1/voices", {
				headers: {
					"xi-api-key": settings.elevenLabs.key,
					"accept": "application/json"
				}
			});
			
			if (!response.ok) {
				throw new Error(`API error: ${response.status} ${response.statusText}`);
			}
			
			const data = await response.json();
			return data.voices || [];
		} catch (error) {
			console.error("Failed to fetch ElevenLabs voices:", error);
			return [];
		}
	},

	listElevenLabsVoices() {
		const settings = this.getSettings();
		if (!settings?.elevenLabs?.key) {
			this.showFeedback("No ElevenLabs API key provided. Please enter your API key first.", 'error');
			return;
		}
		
		const voicesList = document.getElementById('elevenLabsVoicesList');
		if (!voicesList) return;
		
		voicesList.innerHTML = '<div style="text-align:center">Loading voices...</div>';
		voicesList.style.display = 'block';
		
		this.getElevenLabsVoices(settings).then(voices => {
			if (!voices || voices.length === 0) {
				voicesList.innerHTML = '<div style="text-align:center">No voices found in your ElevenLabs account</div>';
				return;
			}
			
			voicesList.innerHTML = '';
			
			voices.forEach(voice => {
				const voiceItem = document.createElement('div');
				voiceItem.className = 'voice-item';
				voiceItem.style.padding = '8px';
				voiceItem.style.borderBottom = '1px solid #444';
				voiceItem.style.cursor = 'pointer';
				voiceItem.style.transition = 'background-color 0.2s';
				
				voiceItem.innerHTML = `
					<div style="font-weight:bold">${escapeHtml(voice.name)}</div>
					<div style="font-size:0.9em;opacity:0.8">ID: ${escapeHtml(voice.voice_id)}</div>
					<div style="font-size:0.9em;opacity:0.8">Category: ${escapeHtml(voice.category || 'Unknown')}</div>
				`;
				
				voiceItem.addEventListener('mouseover', () => {
					voiceItem.style.backgroundColor = 'rgba(255,255,255,0.1)';
				});
				
				voiceItem.addEventListener('mouseout', () => {
					voiceItem.style.backgroundColor = 'transparent';
				});
				
				voiceItem.addEventListener('click', () => {
					document.getElementById('elevenLabsVoiceID').value = voice.voice_id;
					this.showFeedback(`Voice "${voice.name}" selected`, 'success');
					voicesList.style.display = 'none';
				});
				
				voicesList.appendChild(voiceItem);
			});
		}).catch(err => {
			voicesList.innerHTML = `<div style="text-align:center;color:#f8d7da">Error: ${escapeHtml(err.message)}</div>`;
			console.error("Error fetching voices:", err);
		});
	},

    
    async fishTTS(text, settings, section = this.currentTtsSection || "") {
        this.premiumQueueActive = true;
        this.setTestRunning(section, true, "Generating...");
        const audio = document.createElement("audio");
        this.activeAudioElement = audio;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30000);
        try {
            const bridge = settings.fish.endpoint;
            const data = bridge
                ? { input: text, voice: settings.fish.voice || "", model: settings.fish.model, response_format: "mp3", speed: settings.fish.speed }
                : { text: text, format: "mp3", prosody: { speed: settings.fish.speed } };
            if (!bridge && settings.fish.voice) data.reference_id = settings.fish.voice;
            const headers = { "Content-Type": "application/json", "Accept": "audio/mpeg" };
            if (settings.fish.key) headers.Authorization = "Bearer " + settings.fish.key;
            if (!bridge) headers.model = settings.fish.model;
            const response = await fetch(bridge || "https://api.fish.audio/v1/tts", {
                method: "POST", headers: headers,
                body: JSON.stringify(data), signal: controller.signal
            });
            if (!response.ok) throw new Error("Fish Audio request failed with HTTP " + response.status);
            const blob = await response.blob();
            if (!blob.size) throw new Error("Fish Audio returned empty audio");
            if (this.activeAudioElement !== audio) return;
            this.activeAudioUrl = URL.createObjectURL(blob);
            audio.src = this.activeAudioUrl;
            audio.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
            audio.onended = () => {
                if (this.activeAudioElement !== audio) return;
                this.showFeedback("Audio played here. Check OBS playback separately.", "success", section);
                this.finishedAudio(section);
            };
            audio.onerror = () => {
                if (this.activeAudioElement !== audio) return;
                this.showFeedback("Fish Audio playback failed.", "error", section);
                this.finishedAudio(section);
            };
            this.setTestRunning(section, true, "Playing...");
            await audio.play();
        } catch (error) {
            if (this.activeAudioElement !== audio) return;
            this.showFeedback(error.name === "AbortError" ? "Fish Audio request timed out. Try again." : error.message, "error", section);
            this.finishedAudio(section);
        } finally {
            clearTimeout(timeout);
        }
    },

    speechifyTTS(text, settings) {
        this.premiumQueueActive = true;
        const url = "https://api.speechify.ai/v1/audio/speech";
        // Speechify uses SSML percentage adjustments, not a top-level speed field.
        const speed = Math.max(0.5, Math.min(3, parseFloat(settings.speechify.speed) || 1));
        const rate = Math.round((speed - 1) * 100);
        const escapedText = String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
        const percent = Math.round((Math.pow(2, (settings.pitchShift || 0) / 12) - 1) * 100);
        const pitch = percent ? ' pitch="' + (percent > 0 ? '+' : '') + percent + '%"' : '';
        const input = '<speak><prosody rate="' + (rate >= 0 ? '+' : '') + rate + '%"' + pitch + '>' + escapedText + '</prosody></speak>';
        
        const data = {
            input: input,
            voice_id: settings.speechify.voice || "henry",
            model: settings.speechify.model,
            audio_format: "mp3",
            language: settings.speechify.lang
        };
        
        return this.fetchAudioContent(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${settings.speechify.key}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        }, 'base64');
    },
    
    async openaiTTS(text, settings) {
        this.premiumQueueActive = true;
        const url = settings.openai.endpoint || "https://api.openai.com/v1/audio/speech";
        const headers = {
            "Content-Type": "application/json"
        };
        
        const data = {
            model: settings.openai.model || "tts-1",
            input: text,
            voice: settings.openai.voice,
            response_format: settings.openai.format,
            speed: settings.openai.speed
        };

        if (/^https:\/\/api\.openai\.com(?::443)?\/v1\/audio\/speech\/?$/i.test(url) &&
                window.SSNOpenAIRealtime.useRealtime(settings.openai.model, data.voice)) {
            const request = new AbortController();
            this.audioFetchToken = request;
            this.openAIRequest = request;
            try {
                const pcm = await window.SSNOpenAIRealtime.synthesize(settings.openai.key, data, request);
                if (this.audioFetchToken !== request) return;
                this.playAudio(URL.createObjectURL(this.pcm16ToWav(pcm)), Math.max(1, data.speed / 1.5));
            } catch (error) {
                if (this.audioFetchToken !== request) return;
                this.showFeedback(error.message, 'error');
                this.finishedAudio();
            } finally {
                if (this.openAIRequest === request) this.openAIRequest = null;
            }
            return;
        }

        if (settings.openai.key) {
            headers.Authorization = `Bearer ${settings.openai.key}`;
        }
        
        this.fetchAudioContent(url, {
            method: "POST",
            headers,
            body: JSON.stringify(data)
        }, 'blob');
    },
    
    async fetchAudioContent(url, options, type) {
        const token = {};
        this.audioFetchToken = token;
        const fetchOptions = Object.assign({}, options || {});
        let timeoutId = null;
        if (typeof AbortController !== "undefined" && !fetchOptions.signal) {
            const controller = new AbortController();
            fetchOptions.signal = controller.signal;
            timeoutId = setTimeout(() => controller.abort(), 8000);
        }

		try {
			const response = await fetch(url, fetchOptions);
			
			if (!response.ok) {
				//console.log(response);
				// Try to get detailed error message from response
				const contentType = response.headers.get("content-type");
				//console.log(contentType);
				if (contentType && contentType.includes("application/json")) {
					const errorData = await response.json();
					//console.log(errorData);
					throw new Error(errorData?.message || errorData?.detail?.message || errorData?.error?.message || errorData?.error || `HTTP error! status: ${response.status}`);
				}
				throw new Error(`HTTP error! status: ${response.status}`);
			}
			
			if (type === 'base64') {
				const json = await response.json();
				if (!json.audioContent && !json.audio_data) {
					throw new Error('No audio data received');
				}
                if (this.audioFetchToken !== token) return;
				this.playAudio(`data:audio/mp3;base64,${json.audioContent || json.audio_data}`);
			} else if (type === 'blob') {
				const blob = await response.blob();
                if (this.audioFetchToken !== token) return;
				const blobUrl = URL.createObjectURL(blob);
				this.playAudio(blobUrl);
			}
		} catch (error) {
            if (this.audioFetchToken !== token) return;
			const message = error && error.name === "AbortError" ? "Request timed out. Check that the TTS server is running." : error.message;
			this.showFeedback(`Audio fetch error: ${message}`, 'error');
			console.error("Error fetching audio:", error);
			this.finishedAudio();
		} finally {
            if (timeoutId) {
                clearTimeout(timeoutId);
            }
		}
	},
    
    playAudio(src, playbackRate) {
        const token = this.audioFetchToken;
        if (!this.audio) {
            this.audio = document.createElement("audio");
            this.audio.onended = () => this.finishedAudio();
        }
        
        this.activeAudioElement = this.audio;
        this.activeAudioUrl = src.startsWith('blob:') ? src : null;
        this.audio.src = src;
        if (playbackRate !== undefined) this.audio.playbackRate = playbackRate;
        this.audio.volume = this.getSettings(this.currentTtsSection || "").volume;
        
        try {
            this.audio.play().catch(e => {
                if (this.audioFetchToken !== token) return;
                console.error("Audio playback failed:", e);
                this.finishedAudio();
            });
        } catch (e) {
            console.error("Audio playback failed:", e);
            this.finishedAudio();
        }
    },

    cancelTest(section = this.currentTtsSection || "") {
        if (!this.premiumQueueActive) return;
        this.cancelRequested = true;
        if (this.neuralTest && this.neuralClient) this.neuralClient.cancel();
        if (this.activeSystemUtterance) {
            this.activeSystemUtterance.onstart = null;
            this.activeSystemUtterance.onend = null;
            this.activeSystemUtterance.onerror = null;
            this.activeSystemUtterance = null;
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        try {
            if (this.activeAudioElement) {
                this.activeAudioElement.pause();
                this.activeAudioElement.currentTime = 0;
            }
        } catch (e) {}
        try {
            if (this.audio) {
                this.audio.pause();
                this.audio.currentTime = 0;
            }
        } catch (e) {}
        this.showFeedback("TTS test cancelled. If Kokoro is still loading, the browser may finish its current model step first.", 'warning', section);
        this.finishTtsTest(section, true);
    },

    finishTtsTest(section = this.currentTtsSection || "", keepCancelFlag = false) {
        if (this.openAIRequest) {
            this.openAIRequest.abort();
            this.openAIRequest = null;
        }
        this.neuralTest = null;
        this.localPiperTest = null;
        this.audioFetchToken = null;
        if (this.activeSystemUtterance) {
            this.activeSystemUtterance.onstart = null;
            this.activeSystemUtterance.onend = null;
            this.activeSystemUtterance.onerror = null;
            this.activeSystemUtterance = null;
        }
        if (this.activeAudioUrl) {
            try {
                URL.revokeObjectURL(this.activeAudioUrl);
            } catch (e) {}
        }
        this.activeAudioElement = null;
        this.activeAudioUrl = null;
        this.premiumQueueActive = false;
        if (!keepCancelFlag) {
            this.cancelRequested = false;
        }
        this.setTestRunning(section, false);
    },

    finishedAudio(section = this.currentTtsSection || "") {
        this.finishTtsTest(section);
    },
};

var TextSplitterStream = null;
var KokoroTTS = false;
var kokoroDownloadInProgress  = null;
var kokoroTtsInstance = null;
var kokoroLoadError = null;

function getKokoroAssets() {
	return window.SSNKokoroAssets || {
		modelId: "onnx-community/Kokoro-82M-v1.0-ONNX",
		getRemoteHost: function() {
			return "https://largefiles.socialstream.ninja/";
		},
		getPreferredDtype: function(device) {
			return device === "wasm" ? "q8" : "fp32";
		}
	};
}

function logKokoroProgress(progress) {
	if (!progress) {
		return;
	}
	let percentage = null;
	if (typeof progress.progress === "number") {
		percentage = progress.progress <= 1 ? progress.progress * 100 : progress.progress;
	} else if ((progress.status === "progress_total" || progress.status === "progress") && progress.total) {
		percentage = (progress.loaded / progress.total) * 100;
	}
	if (percentage !== null) {
		console.log("Kokoro download:", percentage.toFixed(1) + "%");
        if (typeof TTSManager !== "undefined" && TTSManager.premiumQueueActive) {
            TTSManager.setTestRunning(TTSManager.currentTtsSection || "", true, "Downloading...");
            TTSManager.showFeedback("Downloading Kokoro model... " + percentage.toFixed(1) + "%", 'info', TTSManager.currentTtsSection || "", 0);
        }
	}
}

async function createKokoroTtsInstance(device) {
	const kokoroAssets = getKokoroAssets();
	return KokoroTTS.from_pretrained(kokoroAssets.modelId, {
		dtype: kokoroAssets.getPreferredDtype(device),
		device,
		progress_callback: logKokoroProgress
	});
}

async function initKokoroWithFallback(preferredDevice) {
	const attempts = [preferredDevice];
	let lastError = null;

	if (preferredDevice === "webgpu") {
		attempts.push("wasm", "auto");
	}

	for (const device of attempts) {
		try {
			console.log("Initializing Kokoro TTS with device:", device);
			return await createKokoroTtsInstance(device);
		} catch (error) {
			lastError = error;
			console.error(error);
		}
	}

	throw lastError || new Error("Unable to initialize Kokoro TTS");
}

async function initKokoro(browserOnly = false) {
	if (ssapp && !browserOnly) return false;
	if (kokoroDownloadInProgress) return false;
	
	if (!KokoroTTS || !kokoroTtsInstance) {
		try {
			const kokoroAssets = getKokoroAssets();
			kokoroDownloadInProgress = true;
			window.SSN_KOKORO_REMOTE_HOST = kokoroAssets.getRemoteHost();
			console.log("Loading Kokoro dependencies...");
			console.log("Using Kokoro asset host:", window.SSN_KOKORO_REMOTE_HOST);
			let module;
			if (location.protocol === 'chrome-extension:') {
				module = await import('./thirdparty/kokoro-bundle.es.ext.js');
			} else {
				module = await import('./thirdparty/kokoro-bundle.es.js');
			}
			KokoroTTS = module.KokoroTTS;
			TextSplitterStream = module.TextSplitterStream;
			const detectWebGPU = module.detectWebGPU;
			let device = (await detectWebGPU()) ? "webgpu" : "wasm";
			console.log("Using device:", device);
			kokoroTtsInstance = await initKokoroWithFallback(device);
			
			console.log("Kokoro TTS ready!");
			kokoroDownloadInProgress = false;
			return true;
		} catch (error) {
			kokoroLoadError = error;
			console.error('Failed to initialize Kokoro:', error);
			kokoroDownloadInProgress = false;
			return false;
		}
	}
	return true;
}

const PollManager = {
    savedPolls: [],
    currentPollId: null,

    init() {
        // Add event delegation for the savedPollsList
        document.getElementById('savedPollsList').addEventListener('click', (e) => {
            const target = e.target;
            if (target.classList.contains('delete-poll')) {
                const pollItem = target.closest('.saved-poll-item');
                const pollId = parseInt(pollItem.dataset.pollId);
                if (confirm('Are you sure you want to delete this preset?')) {
                    this.savedPolls = this.savedPolls.filter(p => p.id !== pollId);
                    if (this.currentPollId === pollId) {
                        this.currentPollId = null;
                    }
                    this.updatePollsList();
                    this.savePollsToStorage();
                }
            } else {
                const pollItem = target.closest('.saved-poll-item');
                if (!pollItem) return;
                const pollId = parseInt(pollItem.dataset.pollId);
                this.loadPoll(pollId);
            }
        });
    },

    getCurrentSettings() {
        return {
            pollType: document.querySelector('[data-optionsetting="pollType"]').value,
            pollQuestion: document.querySelector('[data-textsetting="pollQuestion"]').value,
            multipleChoiceOptions: document.querySelector('[data-textsetting="multipleChoiceOptions"]').value,
            pollMatchMode: document.querySelector('[data-optionsetting="pollMatchMode"]')?.value || 'exact',
            pollStyle: document.querySelector('[data-optionsetting="pollStyle"]').value,
            pollFontFamily: document.getElementById('poll-font-family').value,
            pollFontSize: document.querySelector('[data-numbersetting="pollFontSize"]').value,
            pollTimer: document.querySelector('[data-numbersetting="pollTimer"]').value,
            pollTimerState: document.querySelector('[data-setting="pollTimerState"]').checked,
            pollTally: document.querySelector('[data-setting="pollTally"]').checked,
            pollSpam: document.querySelector('[data-setting="pollSpam"]').checked,
            pollDonationWeighted: document.querySelector('[data-setting="pollDonationWeighted"]')?.checked || false
        };
    },

    async saveCurrentPoll() {
		const pollName = await prompt("Enter a name for this poll preset:", document.querySelector('[data-textsetting="pollQuestion"]').value.trim());
		
        if (!pollName) return;

        const newPoll = {
            id: Date.now(),
            name: pollName,
            settings: this.getCurrentSettings()
        };

        this.savedPolls.push(newPoll);
        this.currentPollId = newPoll.id;
        this.updatePollsList();
        this.savePollsToStorage();
    },

    createNewPoll() {
        this.currentPollId = null;
        const defaultSettings = {
            pollType: 'freeform',
            pollQuestion: '',
            multipleChoiceOptions: '',
            pollMatchMode: 'exact',
            pollStyle: 'default',
            pollFontFamily: '',
            pollFontSize: 100,
            pollTimer: 60,
            pollTimerState: false,
            pollTally: false,
            pollSpam: false,
            pollDonationWeighted: false
        };

        const elements = {
            '[data-optionsetting="pollType"]': defaultSettings.pollType,
            '[data-textsetting="pollQuestion"]': defaultSettings.pollQuestion,
            '[data-textsetting="multipleChoiceOptions"]': defaultSettings.multipleChoiceOptions,
            '[data-optionsetting="pollMatchMode"]': defaultSettings.pollMatchMode,
            '[data-optionsetting="pollStyle"]': defaultSettings.pollStyle,
            '[data-optionsetting="pollFontFamily"]': defaultSettings.pollFontFamily,
            '[data-numbersetting="pollFontSize"]': defaultSettings.pollFontSize,
            '[data-numbersetting="pollTimer"]': defaultSettings.pollTimer,
            '[data-setting="pollTimerState"]': defaultSettings.pollTimerState,
            '[data-setting="pollTally"]': defaultSettings.pollTally,
            '[data-setting="pollSpam"]': defaultSettings.pollSpam,
            '[data-setting="pollDonationWeighted"]': defaultSettings.pollDonationWeighted
        };

        for (const [selector, value] of Object.entries(elements)) {
            const element = document.querySelector(selector);
            if (element) {
                if (element.type === 'checkbox') {
                    element.checked = value;
                } else {
                    element.value = value;
                }
                updateSettings(element, true);
            }
        }

        this.updatePollsList();
    },

    loadPoll(pollId) {
        const poll = this.savedPolls.find(p => p.id === pollId);
        if (!poll) return;

        // Set flag to prevent update() from reverting values
        window.isLoadingPoll = true;

        // Update all form elements with the poll's settings
        const elements = {
            '[data-optionsetting="pollType"]': poll.settings.pollType,
            '[data-textsetting="pollQuestion"]': poll.settings.pollQuestion,
            '[data-textsetting="multipleChoiceOptions"]': poll.settings.multipleChoiceOptions,
            '[data-optionsetting="pollMatchMode"]': poll.settings.pollMatchMode || 'exact',
            '[data-optionsetting="pollStyle"]': poll.settings.pollStyle,
            '[data-optionsetting="pollFontFamily"]': poll.settings.pollFontFamily || '',
            '[data-numbersetting="pollFontSize"]': poll.settings.pollFontSize || 100,
            '[data-numbersetting="pollTimer"]': poll.settings.pollTimer,
            '[data-setting="pollTimerState"]': poll.settings.pollTimerState,
            '[data-setting="pollTally"]': poll.settings.pollTally,
            '[data-setting="pollSpam"]': poll.settings.pollSpam,
            '[data-setting="pollDonationWeighted"]': poll.settings.pollDonationWeighted || false
        };

        for (const [selector, value] of Object.entries(elements)) {
            const element = document.querySelector(selector);
            if (element) {
                if (element.type === 'checkbox') {
                    element.checked = value;
                } else {
                    element.value = value;
                }
                updateSettings(element, true);
            }
        }

        this.currentPollId = pollId;
        this.updatePollsList();
        
        // Clear flag after a short delay to ensure all updates have been processed
        setTimeout(() => {
            window.isLoadingPoll = false;
        }, 500);
    },

    updatePollsList() {
        const container = document.getElementById('savedPollsList');
        container.innerHTML = '';

        this.savedPolls.forEach(poll => {
            const pollElement = document.createElement('div');
            pollElement.className = 'saved-poll-item';
            pollElement.dataset.pollId = poll.id;
            pollElement.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding: 5px; margin: 5px 0; background: rgba(0,0,0,0.1); border-radius: 4px; cursor: pointer;';
            
            if (this.currentPollId === poll.id) {
                pollElement.style.background = 'rgba(0,255,0,0.1)';
            }

            pollElement.innerHTML = `
                <div class="poll-name" style="flex-grow: 1;"></div>
                <button class="delete-poll" style="background: none; border: none; color: #ff4444; cursor: pointer; padding: 0 5px;">×</button>
            `;
            pollElement.querySelector('.poll-name').textContent = poll.name;
            container.appendChild(pollElement);
        });
    },

    savePollsToStorage() {
        chrome.runtime.sendMessage({
            cmd: "saveSetting",
            type: "json",
            setting: "savedPolls",
            value: JSON.stringify(this.savedPolls)
        });
    }
};

// Hotkey system for quick actions
const DEFAULT_HOTKEYS = {
    'Ctrl+Shift+E': 'closepoll',
    'Ctrl+Shift+W': 'selectwinner',
    'Ctrl+Shift+S': 'stopentries',
    'Ctrl+Shift+R': 'resetpoll',
    'Ctrl+Shift+X': 'resetwaitlist',
    'Ctrl+Shift+C': 'cleardock'
};

function buildKeyCombo(e) {
    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    if (e.key.length === 1) parts.push(e.key.toUpperCase());
    else parts.push(e.key);
    return parts.join('+');
}

function initHotkeys() {
    chrome.storage.sync.get(['hotkeys'], (result) => {
        const hotkeys = result.hotkeys || DEFAULT_HOTKEYS;

        document.addEventListener('keydown', (e) => {
            // Don't trigger if typing in input/textarea/select
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
            if (e.target.isContentEditable) return;

            const combo = buildKeyCombo(e);
            const action = hotkeys[combo];
            if (action) {
                e.preventDefault();
                chrome.runtime.sendMessage({ cmd: action });
            }
        });
    });
}

function reorderGlobalSettingsSections() {
    const globalAnchor = document.getElementById('global-settings-and-tools-options');
    const globalContainer = globalAnchor?.parentNode;
    if (!globalContainer) return;

    const commonSectionIds = [
        'wrapper-profiles-options',
        'wrapper-blocked-users-options',
        'wrapper-privhostbot-options-ext',
        'wrapper-session-options',
        'wrapper-export-options',
        'wrapper-chat-files-options'
    ];
    let insertionPoint = globalAnchor;
    commonSectionIds.forEach((id) => {
        const wrapper = document.getElementById(id)?.closest('.wrapper');
        if (!wrapper || wrapper.parentNode !== globalContainer) return;
        globalContainer.insertBefore(wrapper, insertionPoint.nextSibling);
        insertionPoint = wrapper;
    });

    const translationWrapper = document.getElementById('wrapper-custom-translation-options')?.closest('.wrapper');
    const quickOpenWrapper = document.getElementById('wrapper-quick-open-chats-options')?.closest('.wrapper');
    if (translationWrapper && quickOpenWrapper && translationWrapper.parentNode === quickOpenWrapper.parentNode) {
        quickOpenWrapper.parentNode.insertBefore(translationWrapper, quickOpenWrapper.nextSibling);
    }
}

function getThermalPrinterOptionsFromPopup() {
	const getNumber = function (setting, fallback) {
		const value = Number(document.querySelector(`[data-numbersetting="${setting}"]`)?.value);
		return Number.isFinite(value) ? value : fallback;
	};
	const labelHeight = getNumber('printerLabelHeight', 0);
	const options = {
		printerName: document.getElementById('printerName')?.value?.trim() || '',
		width: `${getNumber('printerPaperWidth', 58)}mm`,
		marginLeft: `${getNumber('printerMarginLeft', 2)}mm`,
		marginRight: `${getNumber('printerMarginRight', 2)}mm`,
		marginTop: `${getNumber('printerMarginTop', 0)}mm`,
		marginBottom: `${getNumber('printerMarginBottom', 0)}mm`,
		feed: `${getNumber('printerFeed', 1)}mm`,
		marginType: document.querySelector('[data-optionsetting="printerMarginMode"]')?.value || 'printableArea'
	};
	if (labelHeight > 0) options.height = `${labelHeight}mm`;
	return options;
}

function setThermalPrinterStatus(message, isError) {
	const status = document.getElementById('thermalPrinterStatus');
	if (!status) return;
	status.textContent = message;
	status.style.color = isError ? '#c62828' : '';
}

async function refreshThermalPrinterList() {
	if (!window.ninjafy || typeof window.ninjafy.listThermalPrinters !== 'function') {
		setThermalPrinterStatus('Printer discovery is available in SSApp.', true);
		return [];
	}
	setThermalPrinterStatus('Finding printers...', false);
	try {
		const response = await window.ninjafy.listThermalPrinters();
		const printers = Array.isArray(response) ? response : [];
		const datalist = document.getElementById('thermalPrinterNames');
		if (datalist) {
			datalist.replaceChildren(...printers.map(function (printer) {
				const option = document.createElement('option');
				option.value = printer.name;
				option.label = `${printer.displayName || printer.name}${printer.isDefault ? ' (default)' : ''}`;
				return option;
			}));
		}
		setThermalPrinterStatus(printers.length ? `${printers.length} printer${printers.length === 1 ? '' : 's'} found.` : 'No printers found.', !printers.length);
		return printers;
	} catch (error) {
		setThermalPrinterStatus(error?.message || 'Could not list printers.', true);
		return [];
	}
}

async function testThermalPrinterAlignment() {
	if (!window.ninjafy || typeof window.ninjafy.printThermal !== 'function') {
		setThermalPrinterStatus('Silent test printing is available in SSApp.', true);
		return;
	}
	const button = document.getElementById('testThermalPrinter');
	if (button) button.disabled = true;
	setThermalPrinterStatus('Sending alignment test...', false);
	try {
		const html = '<div style="border:1px solid #000;padding:1mm;font-size:8pt;line-height:1.2">' +
			'<div style="display:flex;justify-content:space-between;font-size:8pt"><b>| LEFT</b><b>RIGHT |</b></div>' +
			'<div style="font-size:10pt;font-weight:bold;text-align:center;margin:1mm 0">SAFE WIDTH TEST</div>' +
			'<div style="text-align:center">Both side borders should be visible.</div></div>';
		const result = await window.ninjafy.printThermal(html, getThermalPrinterOptionsFromPopup());
		setThermalPrinterStatus(result?.success ? 'Alignment test sent.' : (result?.error || 'Print failed.'), !result?.success);
	} catch (error) {
		setThermalPrinterStatus(error?.message || 'Print failed.', true);
	} finally {
		if (button) button.disabled = false;
	}
}

document.addEventListener("DOMContentLoaded", async function(event) {
    if (window.setupNameColorPicker) {
        document.querySelectorAll("details.name-color-picker").forEach(function (panel) {
            setupNameColorPicker(panel, panel.querySelector("input"), updateSettings);
        });
    }
    ['espeak', 'piper'].forEach(function (provider) {
        const original = document.getElementById(provider + 'VoiceSelect');
        const spotlight = document.getElementById('spotlight-' + provider + 'voice');
        if (!original || !spotlight) return;
        Array.from(original.options).forEach(function (voice) {
            if (!Array.from(spotlight.options).some(function (entry) { return entry.value === voice.value; })) {
                spotlight.add(voice.cloneNode(true));
            }
        });
    });
    setupPopupPanelEditor();
    setupPopupTabs(revealPopupSearchResult);
    reorderGlobalSettingsSections();
    ensureLazySourcesLoaded();
	setupDynamicCustomUrlControls();
	setupAlertEffectRows();
	document.getElementById('refreshThermalPrinters')?.addEventListener('click', refreshThermalPrinterList);
	document.getElementById('testThermalPrinter')?.addEventListener('click', testThermalPrinterAlignment);
	if (window.ninjafy && typeof window.ninjafy.listThermalPrinters === 'function') {
		refreshThermalPrinterList();
	}

    // Initialize hotkey system
    initHotkeys();
	// Add event listener for Event Flow Editor link
	const eventFlowLink = document.getElementById('open-event-flow-editor-link');
	if (eventFlowLink) {
		eventFlowLink.addEventListener('click', function(e) {
			e.preventDefault();
			openEventFlowEditor();
			return false;
		});
	}

	if (!ssapp && navigator.brave && !window.showSaveFilePicker) {
		document.getElementById('braveFileHelp').hidden = false;
	}

	// Initialize ProfileManager after DOM is ready
	ProfileManager.init();

	// Initialize blocked words tag input
	setupBlockedWordsInput();
	sourceSelectTagInputs.forEach(setupSourceSelectTags);
	setupViewerCountOrder();
	setupCaptionsLanguages();
	setupCaptionLanguageTags();
	setupCaptionsStatus();
	commaTagInputs.forEach((inputId) => {
		setupCommaTagInput(inputId);
	});

	// Add event listener for save profile button
	const saveProfileBtn = document.querySelector('button[data-action="saveProfile"]');
	if (saveProfileBtn) {
		saveProfileBtn.addEventListener('click', function() {
			ProfileManager.saveCurrentProfile();
		});
	}

	// Add event listeners for credits roll buttons and trigger mode
	const creditsStartBtn = document.getElementById('creditsStartBtn');
	const creditsPreviewBtn = document.getElementById('creditsPreviewBtn');
	const creditsBackgroundTestBtn = document.getElementById('creditsBackgroundTestBtn');
	const creditsResetBtn = document.getElementById('creditsResetBtn');
	const creditsTriggerMode = document.getElementById('creditsTriggerModeSelect');
	const creditsOptionsGroup = document.querySelector('.options_group.credits');
	const setCreditsPresetParams = function(paramsToEnable, paramsToDisable) {
		const findCreditsParamInput = function(paramName) {
			const selector = `input[data-param13="${paramName}"]`;
			return (creditsOptionsGroup && creditsOptionsGroup.querySelector(selector)) || document.querySelector(selector);
		};
		if (typeof beginPopupLinkRefreshBatch === "function") {
			beginPopupLinkRefreshBatch();
		}
		try {
			(paramsToDisable || []).forEach(function(paramName) {
				const input = findCreditsParamInput(paramName);
				if (input && input.checked) {
					input.checked = false;
					updateSettings(input, true);
				}
			});
			(paramsToEnable || []).forEach(function(paramName) {
				const input = findCreditsParamInput(paramName);
				if (input && !input.checked) {
					input.checked = true;
					updateSettings(input, true);
				}
			});
		} finally {
			if (typeof endPopupLinkRefreshBatch === "function") {
				endPopupLinkRefreshBatch();
			} else {
				refreshLinks();
			}
		}
	};

	document.querySelectorAll('[data-credits-preset]').forEach(function(button) {
		button.addEventListener('click', function() {
			const preset = button.getAttribute('data-credits-preset');
			if (preset === 'supporters') {
				setCreditsPresetParams(
					['loop', 'persistcredits', 'onlysupporters', 'donationpriority', 'showamounts'],
					['onlydonors']
				);
			} else if (preset === 'donors') {
				setCreditsPresetParams(
					['loop', 'persistcredits', 'onlydonors', 'showamounts'],
					['onlysupporters', 'donationpriority']
				);
			}
		});
	});

	if (creditsStartBtn) {
		creditsStartBtn.addEventListener('click', function() {
			chrome.runtime.sendMessage({ cmd: "creditsStart" });
		});
	}

	if (creditsPreviewBtn) {
		creditsPreviewBtn.addEventListener('click', function() {
			chrome.runtime.sendMessage({ cmd: "creditsPreview" });
		});
	}

	if (creditsBackgroundTestBtn) {
		creditsBackgroundTestBtn.addEventListener('click', function() {
			const label = creditsBackgroundTestBtn.querySelector('span');
			const originalLabel = label ? label.textContent : creditsBackgroundTestBtn.textContent;
			creditsBackgroundTestBtn.disabled = true;
			if (label) label.textContent = 'Testing...';
			chrome.runtime.sendMessage({ cmd: "creditsBackgroundTest" }, function(response) {
				const delivered = !!(response && response.success);
				if (label) label.textContent = delivered ? 'Test sent' : 'No credits source connected';
				setTimeout(function() {
					creditsBackgroundTestBtn.disabled = false;
					if (label) label.textContent = originalLabel;
				}, 2000);
			});
		});
	}

	if (creditsResetBtn) {
		creditsResetBtn.addEventListener('click', function() {
			chrome.runtime.sendMessage({ cmd: "creditsReset" });
		});
	}

	if (creditsTriggerMode) {
		creditsTriggerMode.addEventListener('change', syncCreditsControlUi);
	}
	syncCreditsControlUi();

	// Add event listeners for OpenAI custom voice/model dropdowns
	const setupOpenAICustomInputs = (voiceSelectId, modelSelectId, customVoiceId, customModelId) => {
		const voiceSelect = document.getElementById(voiceSelectId);
		const modelSelect = document.getElementById(modelSelectId);
		const customVoiceInput = document.getElementById(customVoiceId);
		const customModelInput = document.getElementById(customModelId);
		
		if (voiceSelect && customVoiceInput) {
			voiceSelect.addEventListener('change', function() {
				if (this.value === 'custom') {
					customVoiceInput.style.display = 'inline-block';
					customVoiceInput.focus();
				} else {
					customVoiceInput.style.display = 'none';
					customVoiceInput.value = '';
				}
				updateSettings();
			});
			
			customVoiceInput.addEventListener('input', updateSettings);
		}
		
		if (modelSelect && customModelInput) {
			modelSelect.addEventListener('change', function() {
				if (this.value === 'custom') {
					customModelInput.style.display = 'inline-block';
					customModelInput.focus();
				} else {
					customModelInput.style.display = 'none';
					customModelInput.value = '';
				}
				updateSettings();
			});
			
			customModelInput.addEventListener('input', updateSettings);
		}
	};
	
	// Setup for all four sections
	setupOpenAICustomInputs('openaiVoiceSelect', 'openaiModelSelect', 'openaiCustomVoice', 'openaiCustomModel');
	setupOpenAICustomInputs('openaiVoiceSelect2', 'openaiModelSelect2', 'openaiCustomVoice2', 'openaiCustomModel2');
	setupOpenAICustomInputs('openaiVoiceSelect10', 'openaiModelSelect10', 'openaiCustomVoice10', 'openaiCustomModel10');
	setupOpenAICustomInputs('openaiVoiceSelect18', 'openaiModelSelect18', 'openaiCustomVoice18', 'openaiCustomModel18');
	
	// Language selector handling
	const languageIcon = document.getElementById('languageIcon');
	const languageSelector = document.getElementById('language-selector-container');
	
	// The standalone app owns language selection; the extension popup keeps this control.
	if (ssapp || urlParams.has("ln")) {
		if (languageIcon) {
			languageIcon.style.display = 'none';
		}
		if (languageSelector) {
			languageSelector.style.display = 'none';
		}
	} else {
		// Add click handler for language icon
		if (languageIcon) {
			languageIcon.addEventListener('click', function(e) {
				e.stopPropagation();
				if (languageSelector.style.display === 'none' || languageSelector.style.display === '') {
					languageSelector.style.display = 'block';
				} else {
					languageSelector.style.display = 'none';
				}
			});
		}
		
		// Hide language selector when clicking outside
		document.addEventListener('click', function(e) {
			if (languageSelector && !languageSelector.contains(e.target) && e.target !== languageIcon) {
				languageSelector.style.display = 'none';
			}
		});
	}
	if (urlParams.has("ln")) {
		applyExternalTranslationLanguage(urlParams.get("ln"), { reload: false });
	}
	// A warm background can report its state before DOMContentLoaded.
	const stateLabel = document.getElementById("disableButtonText");
	if (stateLabel.dataset.translate === "toggle-on-off") {
		miniTranslate(stateLabel, ssapp ? "popup-service-loading" : "popup-extension-loading", ssapp ? "🔌 Services Loading" : "🔌 Extension Loading");
		document.getElementById("extensionState").checked = false;
	}
	if (ssapp) setupSsappChatHistoryPanel();
	
	if (ssapp && urlParams.get("ssapp")){
		document.body.classList.add('ssapp');
	}
	if (ssapp){
		const style = document.createElement('style');
		style.textContent = 'body .ssapp { display: none !important; }';
		style.id = 'hide-ssapp-style';
		document.head.appendChild(style);
	}

	
	const uploadCustomJsButton = document.getElementById('uploadCustomJsButton');
	const deleteCustomJsButton = document.getElementById('deleteCustomJsButton');

	if (uploadCustomJsButton) {
	  uploadCustomJsButton.addEventListener('click', uploadCustomJsFile);
	}

	if (deleteCustomJsButton) {
	  deleteCustomJsButton.addEventListener('click', deleteCustomJsFile);
	}
	
	//document.body.className = "extension-disabled";
	document.getElementById("disableButton").style.display = "";
	//chrome.browserAction.setIcon({path: "/icons/off.png"});
	
	document.getElementById("disableButton").onclick = function(event){
		event.stopPropagation()
		const button = this;
		if (button.dataset.restartTab) {
			const tabId = Number(button.dataset.restartTab);
			button.disabled = true;
			chrome.tabs.get(tabId, function (tab) {
				if (chrome.runtime.lastError || !isPopupBackgroundTab(tab) || !button.dataset.restartTab) {
					button.disabled = false;
					if (button.dataset.restartTab) location.reload();
					return;
				}
				chrome.tabs.reload(tabId, function () {
					button.disabled = false;
					if (!chrome.runtime.lastError) location.reload();
				});
			});
			return false;
		}
		chrome.runtime.sendMessage({cmd: "setOnOffState", data: {value: !isExtensionOn}}, function (response) {
			chrome.runtime.lastError;
			if (!ssapp && location.protocol === "chrome-extension:" &&
				(!response || response.error || (!response.tryAgain && typeof response.state !== "boolean"))) {
				offerPopupBackgroundRestart();
				return;
			}
			update(response, false);
		});
		return false;
	};
	if (!ssapp) {
		const sourceSelector = document.getElementById('source-selector');
		
		if (!sourceSelector) {
		  console.error("Could not find source-selector element");
		} else {
			setupLazySourceSelect(sourceSelector);
		}
		
		const customInject = document.getElementById("custominject");
		if (customInject) {
			customInject.classList.remove("hidden");
		}
		const injectButton = document.getElementById('inject-button');
		if (injectButton) {
			injectButton.addEventListener('click', function() {
			  const sourceDropdown = document.getElementById('source-selector');
			  ensureLazySourcesLoaded(function() {
				  appendSourceOptions(sourceDropdown);
				  const source = sourceDropdown ? sourceDropdown.value : '';

				  chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
					chrome.runtime.sendMessage({
					  type: 'injectCustomSource',
					  source: source,
					  tabId: tabs[0].id
					});
				  });
			  });
			});
		}
	}
	
	document.getElementById('addCustomGifCommand').addEventListener('click', function() {
		const commandsList = document.getElementById('customGifCommandsList');
		if (commandsList && commandsList.querySelectorAll('.custom-gif-command-entry').length >= CUSTOM_GIF_COMMAND_LIMIT) {
			alert('Custom GIF Commands are limited to 20 entries.');
			return;
		}
		const newCommandEntry = createCommandEntry();
		commandsList.appendChild(newCommandEntry);
		updateSettings(newCommandEntry, true);
	});
	
	document.getElementById("copy-stream-id").onclick = copyStreamId;

	document.querySelectorAll("[data-copy]").forEach(ele=>{
		ele.onclick = copyToClipboard;
	});

	document.querySelectorAll(".help-link[for]").forEach(function(element) {
		element.onkeydown = function(event) {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				element.click();
			}
		};
	});

	document.querySelectorAll("[data-edit-link]").forEach(function(element) {
		element.onclick = function(event) {
			event.preventDefault();
			openEditGeneratedLinkDialog(element.dataset.editLink, !!element.closest("#tipjar-command-feedback"));
		};
	});

	moveChatOverlayThemeOptions();
	syncChatOverlayTemplateConfig(getSelectedChatOverlayTemplatePath());
	moveHypetrainOptionsIntoMetaSection();

	setupHypePreview();
	attachOverlayPreviewControls('multialerts', [
		{ id: 'multi-alert-preview-like', descriptor: () => buildMultiAlertPreviewDescriptor('like') },
		{ id: 'multi-alert-preview-follow', descriptor: () => buildMultiAlertPreviewDescriptor('follow') },
		{ id: 'multi-alert-preview-sub', descriptor: () => buildMultiAlertPreviewDescriptor('subscription') },
		{ id: 'multi-alert-preview-dono', descriptor: () => buildMultiAlertPreviewDescriptor('donation') },
		{ id: 'multi-alert-preview-purchase', descriptor: () => buildMultiAlertPreviewDescriptor('purchase') },
		{ id: 'multi-alert-preview-bits', descriptor: () => buildMultiAlertPreviewDescriptor('bits') },
		{ id: 'multi-alert-preview-raid', descriptor: () => buildMultiAlertPreviewDescriptor('raid') },
		{ id: 'multi-alert-preview-auction', descriptor: () => buildMultiAlertPreviewDescriptor('auction') },
		{ id: 'multi-alert-preview-hype', descriptor: () => buildMultiAlertPreviewDescriptor('hype') },
		{ id: 'multi-alert-preview-clear', descriptor: false }
	]);
	attachTipJarTestDonationButtons();
	attachReactionTestButton();
	attachReactionSourceTests();

	var previewPlatformSelect = document.getElementById('multi-alert-preview-platform');
	if (previewPlatformSelect) {
		previewPlatformSelect.addEventListener('change', function() {
			var state = overlayPreviewState.multialerts;
			if (state?.pending && state.pending.category) {
				const rule = state.pending.countRule;
				sendOverlayPreview('multialerts', rule
					? buildMultiAlertPreviewDescriptor(rule.category, rule.count)
					: buildMultiAlertPreviewDescriptor(state.pending.category, state.pending.overrides?.donoValue));
			}
		});
	}

	var muteBtn = document.getElementById('multi-alert-preview-mute');
	if (muteBtn) {
		muteBtn.addEventListener('click', function() {
			var state = overlayPreviewState.multialerts;
			state.muted = !state.muted;
			muteBtn.textContent = state.muted ? '🔇' : '🔊';
			muteBtn.style.opacity = state.muted ? '1' : '0.6';
		});
	}
	
	
	try {
		
		
		userTypes.forEach(id => {
			const input = getUsernameInput(id);
			if (!input) return;
			const editor = input.closest('.popup-user-list');
			const container = editor || input.closest('.textInputContainer');
			if (!container) return;
			input.classList.add('hidden');

			const listContainer = document.createElement('div');
			listContainer.className = 'username-list-container';
			listContainer.id = `${id}List`;

			const addContainer = document.createElement('div');
			addContainer.className = 'add-username-container';
			addContainer.innerHTML = `
				<input type="text" id="new${id}" placeholder="${editor ? 'Username or user ID' : 'Add username'}">
				<select id="new${id}Type"><option value="" selected data-translate="all-sources">All sources</option></select>
				<button type="button" id="add${id}" data-translate="captions-add">Add</button>
			`;

			const label = container.querySelector('[data-translate]');
			if (editor) {
				const field = addContainer.querySelector('input');
				field.autocomplete = 'off';
				label.id = id + 'Label';
				field.setAttribute('aria-labelledby', label.id);
				if (editor.classList.contains('popup-toggle-row')) {
					const count = document.createElement('span');
					count.className = 'popup-user-count';
					count.setAttribute('role', 'status');
					const search = document.createElement('input');
					search.type = 'search';
					search.placeholder = 'Find by name or source';
					search.setAttribute('aria-label', search.placeholder);
					search.setAttribute('aria-controls', listContainer.id);
					search.addEventListener('input', () => filterPopupUserList(search));
					editor.append(count, addContainer, search, listContainer);
				} else {
					editor.append(addContainer, listContainer);
				}
			} else {
				// Featured chat uses the original picker and tag layout.
				container.parentNode.classList.add('isolate');
				container.after(listContainer, addContainer);
			}
			const sourceInput = document.getElementById(`new${id}Type`);
			setupSourcePicker(sourceInput, input.dataset.userSourceSelect !== 'true', label);
		});

		userTypes.forEach(type => {
		  try {
			document.getElementById(`${type}List`).addEventListener('click', (e) => {
			  if (e.target.classList.contains('remove-username')) {
				removeUsername(
				  e.target.dataset.username,
				  e.target.dataset.sourceType,
				  type
				);
			  }
			});

			document.getElementById(`add${type}`).addEventListener('click', () => {
			  const input = document.getElementById(`new${type}`);
			  const username = input.value.trim();
			  if (username) {
				addUsername(username, type);
			  }
			});

			document.getElementById(`new${type}`).addEventListener('keypress', (e) => {
			  if (e.key === 'Enter') {
				e.preventDefault();
				document.getElementById(`add${type}`).click();
			  }
			});
			updateUsernameList(type);
		  } catch(e) {
			console.error(e);
		  }
		});

		const userDisplayAliasList = document.getElementById('userDisplayAliasesList');
		const addUserDisplayAliasButton = document.getElementById('addUserDisplayAlias');
		const userDisplayAliasSource = document.getElementById('newUserDisplayAliasType');
		if (userDisplayAliasSource) {
			setupSourcePicker(userDisplayAliasSource, true, document.getElementById('userDisplayAliasesLabel'));
		}
		if (userDisplayAliasList) {
			userDisplayAliasList.addEventListener('click', function(e) {
				if (!e.target.classList.contains('remove-user-display-alias')) return;
				const index = parseInt(e.target.dataset.index, 10);
				if (!Number.isInteger(index) || index < 0 || index >= userDisplayAliases.length) return;
				userDisplayAliases.splice(index, 1);
				updateUserDisplayAliasesList();
				saveUserDisplayAliases();
			});
		}
		if (addUserDisplayAliasButton) {
			addUserDisplayAliasButton.addEventListener('click', addUserDisplayAlias);
		}
		document.getElementById('newUserDisplayAliasDisplayName')?.addEventListener('keypress', function(e) {
			if (e.key === 'Enter') {
				e.preventDefault();
				addUserDisplayAlias();
			}
		});
		updateUserDisplayAliasesList();
		
	} catch(e){
		console.error(e);
	}

	setupLazyFontDropdowns();
	setTimeout(function(){
		if (typeof PollManager !== 'undefined') {
			PollManager.init();
		}
	},1000);
	
	if (typeof TTSManager !== 'undefined') {
		try {
			TTSManager.init([]);
		} catch(e){
			console.error(e);
		}
	}

	setupLazySystemVoiceDropdowns();

	var popupSearchInput = document.getElementById('searchInput');
	var popupSearchResults = document.getElementById('popupSearchResults');
	var popupSearchHiddenClass = 'popup-search-hidden';
	var popupSearchOpenState = null;
	var popupSearchLockedWidth = null;
	var popupSearchIndex = null;
	var popupSearchTimer = null;
	var popupSearchUserToggles = null;
	var popupSearchAnchor = null;
	var popupSearchScrollY = null;
	var popupSearchHiddenElements = new Set();
	var popupSearchMatchedElements = new Set();

	function getPopupScrollElement() {
		if (document.documentElement.classList.contains('extension-popup-surface') && document.body) {
			return document.body;
		}
		return document.scrollingElement || document.documentElement;
	}

	function getPopupScrollTop() {
		return getPopupScrollElement().scrollTop || 0;
	}

	function restorePopupScrollTop(scrollTop) {
		var scrollElement = getPopupScrollElement();
		var previousBehavior = scrollElement.style.scrollBehavior;
		scrollElement.style.scrollBehavior = 'auto';
		scrollElement.scrollTop = scrollTop;
		scrollElement.style.scrollBehavior = previousBehavior || '';
	}

	function normalizePopupSearchText(value) {
		return String(value || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().replace(/[_\-\u2010-\u2015]+/g, ' ').replace(/\s+/g, ' ').trim();
	}

	function getPopupSearchTerms(value) {
		var normalized = normalizePopupSearchText(value);
		return normalized ? normalized.split(' ') : [];
	}

	function addPopupSearchPart(parts, value) {
		value = normalizePopupSearchText(value);
		if (value) {
			parts.push(value);
		}
	}

	function addPopupSearchVisibleText(parts, element) {
		if (!element) {
			return;
		}
		var walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
		var node;
		while ((node = walker.nextNode())) {
			// Indentation adds no search terms. Skip it before walking the row's ancestors.
			if (!/\S/.test(node.nodeValue)) continue;
			if (node.parentElement && !shouldSkipPopupSearchText(node.parentElement) && !isPopupSearchExplicitlyHidden(node.parentElement)) {
				addPopupSearchPart(parts, node.nodeValue);
			}
		}
	}

	function shouldSkipPopupSearchText(element) {
		if (!element) {
			return true;
		}
		if (/^(script|style|template|option|br)$/i.test(element.tagName || '')) {
			return true;
		}
		return !!(element.closest && element.closest('.link-help-content, .popup-user-links, .popup-user-row, option, script, style, template'));
	}

	function addPopupSearchSynonyms(parts) {
		var text = parts.join(' ');
		var synonyms = [];
		if (/\bstroke\b|\boutline\b|\bborder\b|\bline\b/.test(text)) {
			synonyms.push('stroke outline border line edge');
		}
		if (/\bshadow\b|\bglow\b|\bhalo\b|\bdepth\b/.test(text)) {
			synonyms.push('shadow glow halo depth');
		}
		if (/\bcolor\b|\bcolour\b|\bhue\b|\bbackground\b|\bpagebg\b|\bchroma\b|\btextcolor\b|\bnamecolor\b|\bstroke\b|\bglow\b/.test(text)) {
			synonyms.push('color colour hue background foreground fill text page chroma stroke glow');
		}
        // Expand specific concepts only, so generic searches do not match every row.
        var aliases = [
            [/\btts\b|\btext to speech\b/, 'tts text to speech read aloud read chat speech synthesis'],
            [/\bfont\b/, 'font typeface typography lettering'],
            [/\bfont size\b|\bfontsize\b/, 'text size lettering size bigger text smaller text'],
            [/\bopacity\b|\btransparent\b|\btransparency\b/, 'opacity transparency transparent see through'],
            [/\bprofanity\b|\bswear\b|\bbad words\b/, 'profanity swear swearing bad words cursing language filter'],
            [/\bblacklist\b|\bblocklist\b/, 'blacklist blocklist blocked denylist'],
            [/\bwhitelist\b|\ballowlist\b/, 'whitelist allowlist allowed'],
            [/\bavatar\b|\bprofile picture\b|\bprofile image\b/, 'avatar profile picture profile image user picture'],
            [/\btimestamp\b|\btime stamp\b/, 'timestamp time stamp message time'],
            [/\bemotes?\b|\bemoticons?\b/, 'emote emotes emoticon emoticons']
        ];
        aliases.forEach(function(alias) {
            if (alias[0].test(text)) {
                synonyms.push(alias[1]);
            }
        });
		if (synonyms.length) {
			parts.push(synonyms.join(' '));
		}
	}

	function addPopupSearchAttributes(parts, element) {
		if (!element || !element.attributes) {
			return;
		}
		for (var i = 0; i < element.attributes.length; i++) {
			var attr = element.attributes[i];
			if (!attr || attr.name === 'style' || attr.name === 'class') {
				continue;
			}
			if (attr.name === 'data-keywords' || attr.name === 'data-search') {
				addPopupSearchPart(parts, attr.value);
				continue;
			}
			if (/^data-(?:setting(?:-old)?|textsetting|numbersetting|optionsetting|both|param\d+|textparam\d+|numberparam\d+|optionparam\d+)$/.test(attr.name)) {
				addPopupSearchPart(parts, attr.value);
				continue;
			}
			if (attr.name === 'title' || attr.name === 'aria-label' || attr.name === 'alt' || attr.name === 'placeholder') {
				if (attr.name === 'title' && /(must first interact|lookup first)/i.test(attr.value || '')) {
					continue;
				}
				addPopupSearchPart(parts, attr.value);
			}
		}
	}

	function addPopupSearchSelectOptions(parts, element) {
		if (!element || !element.querySelectorAll) {
			return;
		}
		var selects = [];
		if (element.tagName && element.tagName.toLowerCase() === 'select') {
			selects.push(element);
		}
		element.querySelectorAll('select').forEach(function(select) {
			selects.push(select);
		});
		selects.forEach(function(select) {
			// Unopened source pickers still match searches for their platforms.
			if (select.dataset.lazySourceSelect === "section" && select.dataset.sourceOptionsLoaded !== "true") {
				addPopupSearchPart(parts, getSortedSourcesList().join(" "));
			}
			select.querySelectorAll('option').forEach(function(option) {
				addPopupSearchPart(parts, option.textContent);
				addPopupSearchPart(parts, option.value);
			});
		});
	}

	function getPopupSectionSearchText(wrapper) {
		var parts = [];
		var label = wrapper ? wrapper.querySelector('.collapsible-label') : null;
		if (label) {
			addPopupSearchPart(parts, label.textContent);
			addPopupSearchAttributes(parts, label);
		}
		return parts.join(' ');
	}

	function popupSearchEscapeRegex(value) {
		return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	}

	function popupSearchTextHasTerm(searchText, term) {
		if (/^[a-z0-9]+$/.test(term)) {
			return new RegExp('(^|[^a-z0-9])' + popupSearchEscapeRegex(term)).test(searchText);
		}
		return searchText.indexOf(term) !== -1;
	}

	function popupSearchTextMatches(searchText, terms) {
		for (var i = 0; i < terms.length; i++) {
			if (!popupSearchTextHasTerm(searchText, terms[i])) {
				return false;
			}
		}
		return true;
	}

	function clearPopupSearchHidden() {
		popupSearchHiddenElements.forEach(function(element) {
			element.classList.remove(popupSearchHiddenClass);
		});
		popupSearchHiddenElements.clear();
	}

	function setPopupSearchHidden(element, hidden) {
		if (!element) {
			return;
		}
		if (hidden) {
			element.classList.add(popupSearchHiddenClass);
			popupSearchHiddenElements.add(element);
		} else {
			element.classList.remove(popupSearchHiddenClass);
			popupSearchHiddenElements.delete(element);
		}
	}

	function clearPopupSearchMatches() {
		popupSearchMatchedElements.forEach(function(element) {
			element.classList.remove('popup-search-match');
		});
		popupSearchMatchedElements.clear();
	}

	function setPopupSearchMatch(element) {
		if (!element) {
			return;
		}
		element.classList.add('popup-search-match');
		popupSearchMatchedElements.add(element);
	}

	function clearPopupSearchResults() {
		if (popupSearchResults) {
			popupSearchResults.textContent = '';
		}
	}

	function getPopupSearchResultLabel(element) {
		if (element && element.dataset.translate === 'popup-reactions-overlay') return element.textContent.trim();
		if (element && (element.id === 'manageViewerTriggers' || element.id === 'openSoundboard' || element.id === 'copyFlowActionsObs')) return element.textContent.trim();
		if (!element) {
			return 'Open matching option';
		}
		if (element.matches('.popup-user-list')) {
			const label = element.querySelector('.popup-user-label [data-translate]') || document.getElementById('userDisplayAliasesLabel');
			return label.textContent.trim();
		}
		// A composite control (chips, pickers) names itself instead of listing its contents.
		var explicitLabel = element.getAttribute('data-search-label');
		if (explicitLabel) {
			return explicitLabel;
		}
		// A platform search matches the picker row, whose only visible text is the Add button.
		if (element.matches('.add-source-container, .add-username-container, [data-search-row="source-picker"]')) {
			var picker = element.querySelector('select[data-lazy-source-select]');
			if (picker) element = picker.labels[0] || document.getElementById(picker.getAttribute('aria-labelledby')) || element;
		}
		// Read the complete row: its first span may be an icon or an empty switch slider.
		var parts = [];
		var walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
		var node;
		while ((node = walker.nextNode())) {
			var parent = node.parentElement;
			if (parent && !shouldSkipPopupSearchText(parent) && !parent.closest('.switch, .popup-control-icon, [aria-hidden="true"]') && !isPopupSearchExplicitlyHidden(parent)) {
				parts.push(node.nodeValue);
			}
		}
		var label = parts.join(' ').replace(/\s+/g, ' ').trim() || element.getAttribute('aria-label') || element.getAttribute('title') || element.getAttribute('placeholder') || '';
		if (!label && /^(input|select|textarea)$/i.test(element.tagName || '')) {
			var controlLabel = element.labels && element.labels[0];
			var previous = element.previousElementSibling;
			if (!controlLabel && previous && /^(label|span)$/i.test(previous.tagName) && !isPopupSearchExplicitlyHidden(previous)) {
				controlLabel = previous;
			}
			label = controlLabel ? controlLabel.textContent : normalizePopupSearchText(getPopupSearchTargetKeys(element).split('|')[0]);
		}
		label = String(label).replace(/\s+/g, ' ').trim();
		if (!label) {
			label = 'Open matching option';
		}
		return label.length > 180 ? label.slice(0, 177) + '...' : label;
	}

	function getPopupSearchResultSection(wrapper, element) {
		var label = wrapper ? wrapper.querySelector('.collapsible-label') : null;
		if (!label || label === element) return '';
		var section = label.textContent.replace(/\s+/g, ' ').trim();
		var effect = element.closest('#multi-alert-effect-list > details');
		if (effect) {
			var name = effect.querySelector('summary > span');
			if (name) section += ' · ' + name.textContent.trim();
		}
		var tab = element.closest('.tab-content[data-tab]');
		if (tab) {
			var heading = tab.closest('.tab-container').parentElement.previousElementSibling;
			while (heading && heading.tagName !== 'H3') heading = heading.previousElementSibling;
			if (heading) section += ' · ' + heading.textContent.trim() + ' ' + tab.dataset.tab;
		}
		return section;
	}

	function getPopupSearchTargetKeys(element) {
		if (!element) {
			return '';
		}
		var keys = [];
		var seen = new Set();
		var controls = [element];
		if (element.querySelectorAll) {
			element.querySelectorAll('input, select, textarea, button, [id]').forEach(function(control) {
				controls.push(control);
			});
		}
		controls.forEach(function(control) {
			if (control.id && !seen.has(control.id)) {
				seen.add(control.id);
				keys.push(control.id);
			}
			if (!control.attributes) {
				return;
			}
			for (var i = 0; i < control.attributes.length; i++) {
				var attr = control.attributes[i];
				if (attr && /^data-(?:setting|textsetting|numbersetting|optionsetting|both|param\d+|textparam\d+|numberparam\d+|optionparam\d+)$/.test(attr.name) && attr.value && !seen.has(attr.value)) {
					seen.add(attr.value);
					keys.push(attr.value);
				}
			}
		});
		return keys.join('|');
	}

	var openGameSearch;
	function revealPopupSearchResult(record) {
		var target = record && record.element;
		var wrapper = record && record.wrapper;
		if (target && (target.id === 'manageViewerTriggers' || target.id === 'openSoundboard') && target.href) {
			target.click();
			return;
		}
		var gameQuery = target && target.matches('.link[data-panel-section="games"]') && popupSearchInput && popupSearchInput.value.trim();
		closePopupSearch();
		// Search covers all settings; leave the enabled-only view before revealing one.
		setPopupEnabledFilter(false);
		var panelSection = getPopupPanelSection(target);
		popupPanelPreview = panelSection && !isPopupPanelSectionShown(panelSection) ? panelSection.id : '';
		applyPopupPanelVisibility();
		revealPopupFeature(target || wrapper);
		if (wrapper) {
			openPopupSearchSection(wrapper);
		}
		if (!target || !document.contains(target)) {
			return;
		}
		// Reveal optional subsections as well as the outer menu accordion.
		var section = target;
		while (section && section !== document.body) {
			if (section.tagName === 'DETAILS') section.open = true;
			section = section.parentElement;
		}
		if (gameQuery && openGameSearch) openGameSearch(gameQuery);
		setPopupSearchMatch(target);
		if (target.classList.contains('popup-user-list')) {
			// Centering a long list can leave its controls under the sticky toolbar.
			var start = target.previousElementSibling ? target : wrapper;
			var offset = start.getBoundingClientRect().top - document.getElementById('popupSearchToolbar').getBoundingClientRect().bottom;
			restorePopupScrollTop(getPopupScrollTop() + offset - 6);
			target.querySelector('.add-username-container input').focus({ preventScroll: true });
		} else {
			target.scrollIntoView({block: 'center'});
		}
		if (target.id === 'copyFlowActionsObs') target.focus();
		setTimeout(function() {
			target.classList.remove('popup-search-match');
			popupSearchMatchedElements.delete(target);
		}, 2500);
	}

	function renderPopupSearchResults(records, totalMatches) {
		clearPopupSearchResults();
        var toolbar = document.getElementById('popupSearchToolbar');
        if (toolbar && popupSearchResults) {
            popupSearchResults.style.top = Math.ceil(toolbar.getBoundingClientRect().bottom + 4) + 'px';
        }

		if (!popupSearchResults) {
			return;
		}
		if (!totalMatches) {
			var empty = document.createElement('div');
			empty.className = 'popup-search-result-summary';
			var emptySource = document.getElementById('popupSearchNoResults');
			empty.textContent = emptySource ? emptySource.textContent : 'No matching options found';
			popupSearchResults.appendChild(empty);
			return;
		}
		var summary = document.createElement('div');
		summary.className = 'popup-search-result-summary';
		var count = totalMatches > records.length ? records.length + '/' + totalMatches : String(totalMatches);
		summary.textContent = getTranslation('popup-search-results', 'Search results') + ' (' + count + ')';
		popupSearchResults.appendChild(summary);
		records.forEach(function(record) {
			var button = document.createElement('button');
			button.type = 'button';
			button.className = 'popup-search-result';
			button.setAttribute('role', 'listitem');
			button.setAttribute('data-search-targets', getPopupSearchTargetKeys(record.element));
			var panelSection = getPopupPanelSection(record.element);
			var isPanel = panelSection && panelSection.heading && panelSection.heading.parentElement === record.element;
			button.textContent = isPanel ? getPopupPanelSectionLabel(panelSection) : getPopupSearchResultLabel(record.element);
			var threshold = record.element.closest('.donationColorThreshold');
			if (threshold) {
				var thresholds = threshold.parentElement.querySelectorAll('.donationColorThreshold');
				button.textContent += ' ' + (Array.prototype.indexOf.call(thresholds, threshold) + 1);
			}
			var sectionText = getPopupSearchResultSection(record.wrapper, record.element);
			if (!isPanel && panelSection && panelSection.heading && record.element.dataset.translate !== 'popup-reactions-overlay') {
				sectionText = getPopupPanelSectionLabel(panelSection) + (sectionText ? ' · ' + sectionText : '');
			}
			if (panelSection && record.element.id !== 'manageViewerTriggers' && record.element.id !== 'openSoundboard' && !isPopupPanelSectionShown(panelSection)) {
				sectionText += (sectionText ? ' · ' : '') + getTranslation('hidden-section', 'Hidden section');
			}
			if (sectionText) {
				var section = document.createElement('span');
				section.className = 'popup-search-result-section';
				section.textContent = sectionText;
				button.appendChild(section);
			}
			button.addEventListener('click', function() {
				revealPopupSearchResult(record);
			});
			popupSearchResults.appendChild(button);
		});
	}

	function isPopupSearchControl(element) {
		if (!element || !element.id) {
			return false;
		}
		return element.id === 'searchInput' ||
			element.id === 'popupSearchToolbar' ||
			element.id === 'popupSearchNoResults' ||
			element.id === 'popupSearchResults' ||
			element.id === 'panelEditor' ||
			element.id === 'activeIcon' ||
			element.id === 'languageIcon' ||
			element.id === 'language-selector-container';
	}

	function isPopupSearchNormallyHidden(element) {
		var node = element;
		while (node && node !== document.body) {
			if (node.classList && node.classList.contains(popupSearchHiddenClass)) {
				node = node.parentElement;
				continue;
			}
			if (window.getComputedStyle(node).display === 'none') {
				return true;
			}
			node = node.parentElement;
		}
		return false;
	}

	function isPopupSearchExplicitlyHidden(element) {
		var node = element;
		var beginnerMode = document.body && document.body.classList.contains('beginner-mode');
		while (node && node !== document.body) {
			if ((node.classList && node.classList.contains('hidden')) ||
				node.hidden ||
				node.getAttribute('aria-hidden') === 'true' ||
				(node.style && node.style.display === 'none')) {
				return true;
			}
			// User-hidden sections can be previewed from a search result.
			if (beginnerMode && node.classList &&
				((node.classList.contains('beginner-advanced') && !node.classList.contains('popup-panel-selected')) ||
					node.classList.contains('beginner-advanced-option') ||
					node.classList.contains('beginner-static-advanced-option'))) {
				return true;
			}
			node = node.parentElement;
		}
		return false;
	}

	function savePopupSearchOpenState() {
		if (popupSearchOpenState) {
			return;
		}
		popupSearchOpenState = [];
		popupSearchUserToggles = null;
		popupSearchAnchor = null;
		popupSearchScrollY = getPopupScrollTop();
		document.querySelectorAll('input.collapsible-input').forEach(function(input) {
			popupSearchOpenState.push({
				input: input,
				checked: input.checked
			});
		});
	}

	function recordPopupSearchToggle(input) {
		if (!popupSearchUserToggles) {
			popupSearchUserToggles = [];
		}
		for (var i = 0; i < popupSearchUserToggles.length; i++) {
			if (popupSearchUserToggles[i].input === input) {
				popupSearchUserToggles[i].checked = input.checked;
				return;
			}
		}
		popupSearchUserToggles.push({
			input: input,
			checked: input.checked
		});
	}

	function getPopupSearchUserToggle(input, fallback) {
		if (popupSearchUserToggles) {
			for (var i = 0; i < popupSearchUserToggles.length; i++) {
				if (popupSearchUserToggles[i].input === input) {
					return popupSearchUserToggles[i].checked;
				}
			}
		}
		return fallback;
	}

	function openPopupSearchSection(wrapper) {
		var input = wrapper ? wrapper.querySelector('input.collapsible-input') : null;
		if (input) {
			input.checked = true;
		}
	}

	function restorePopupSearchOpenState() {
		if (!popupSearchOpenState) {
			return;
		}
		popupSearchOpenState.forEach(function(state) {
			if (state.input) {
				state.input.checked = getPopupSearchUserToggle(state.input, state.checked);
			}
		});
		popupSearchOpenState = null;
	}

	function restorePopupSearchScrollContext() {
		var anchor = popupSearchAnchor;
		var scrollY = popupSearchScrollY;
		popupSearchAnchor = null;
		popupSearchScrollY = null;
		popupSearchUserToggles = null;
		if (anchor && document.contains(anchor) && !isPopupSearchNormallyHidden(anchor)) {
			var sectionInput = anchor.querySelector('input.collapsible-input');
			if (sectionInput) {
				sectionInput.checked = true;
			}
			var target = anchor.querySelector('.collapsible-label') || anchor;
			target.scrollIntoView({block: 'start'});
		} else if (typeof scrollY === 'number') {
			restorePopupScrollTop(scrollY);
		}
	}

	function getPopupSearchFollowingWrapper(startNode) {
		var node = startNode;
		while (node && node.nextElementSibling) {
			node = node.nextElementSibling;
			if (node.classList && node.classList.contains('wrapper') && !isPopupSearchNormallyHidden(node)) {
				return node;
			}
		}
		return null;
	}

	function setPopupSearchAnchorFromEvent(e) {
		if (!document.body.classList.contains('popup-searching')) {
			return;
		}
		var target = e.target;
		if (!target || !target.closest) {
			return;
		}
		var optionsLink = target.closest('a.options-link[href^="#"]');
		if (optionsLink) {
			var hash = (optionsLink.getAttribute('href') || '').slice(1);
			var named = hash ? document.getElementById(hash) : null;
			if (named) {
				var section = named.closest('.wrapper');
				if (!section) {
					section = getPopupSearchFollowingWrapper(named);
				}
				if (!section) {
					var linkContainer = optionsLink.closest('.container > .link, .generic_category_title');
					section = getPopupSearchFollowingWrapper(linkContainer);
				}
				if (section) {
					popupSearchAnchor = section;
					return;
				}
			}
		}
		var container = target.closest('.wrapper, .container > .link');
		if (container) {
			popupSearchAnchor = container;
		}
	}

	function lockPopupSearchWidth() {
		if (popupSearchLockedWidth) {
			return;
		}
		popupSearchLockedWidth = Math.ceil(document.documentElement.getBoundingClientRect().width || document.body.getBoundingClientRect().width);
		if (popupSearchLockedWidth) {
			document.documentElement.style.minWidth = popupSearchLockedWidth + 'px';
			document.body.style.minWidth = popupSearchLockedWidth + 'px';
		}
	}

	function unlockPopupSearchWidth() {
		if (!popupSearchLockedWidth) {
			return;
		}
		document.documentElement.style.minWidth = '';
		document.body.style.minWidth = '';
		popupSearchLockedWidth = null;
	}

	function getPopupControlRow(control, wrapper) {
		// [data-search-row] marks a composite control whose inner buttons and selects are one result.
		var row = control.closest('.colorInputRow, .textInputContainer, .popup-toggle-row, [data-search-row]');
		if (!row || !wrapper.contains(row)) {
			row = control.parentElement;
			if (row && row.classList.contains('switch')) row = row.parentElement;
			if (!row || row === wrapper ||
				!row.matches('div, p, li, label, span') ||
				row.matches('.options, .options_group, .collapsible-text, .popup-settings-panel') ||
				row.querySelector(':scope > div input, :scope > div select, :scope > div textarea, details, .options_group') ||
				row.querySelectorAll('select, textarea, label.switch').length > 1) {
				row = control;
			}
		}
		return row;
	}

	function getPopupSearchRows(wrapper) {
		var rows = wrapper.querySelectorAll('.options_group > *, .options_group > span > *, .options > :not(.options_group), .options > .overlay-config-section > *, .options_group > .game-config-section > *, .collapsible-text > :not(.options), .popup-toggle-row');
		var filtered = [];
		var seen = new Set();
		function addRow(row) {
			row = row.closest('[data-search-row="source-picker"], [data-search-row="tv-overlay"]') || row;
			if (!row.classList || row.classList.contains('options_group') || row.classList.contains('options') || /^(script|style|template|br)$/i.test(row.tagName || '')) {
				return;
			}
			if (!seen.has(row)) {
				seen.add(row);
				filtered.push(row);
			}
		}
		rows.forEach(addRow);
		wrapper.querySelectorAll('.options_group > div').forEach(function(container) {
			if (container.querySelector(':scope > label.switch')) {
				return;
			}
			container.querySelectorAll(':scope > div, :scope > h3, :scope > p, :scope > span').forEach(addRow);
		});
		// Discover fields at any depth, including controls inside closed details.
		// Keep a complete toggle/field row, but never promote it to a settings panel.
		wrapper.querySelectorAll('input:not(.collapsible-input):not([type="hidden"]), select, textarea, button').forEach(function(control) {
			addRow(getPopupControlRow(control, wrapper));
		});
		return filtered;
	}

	function createPopupSearchIndex() {
		populateAlertPresets();
		// Sounds in unopened sections must match by name and URL too.
		if (window.SSNSoundLibrary && window.SSNSoundLibrary.prepareQuickPicks) window.SSNSoundLibrary.prepareQuickPicks();
		// Resolve explicit and wrapping labels once, in document order, for this search.
		var labelsByControl = new Map();
		document.querySelectorAll('label').forEach(function(label) {
			var control = label.control;
			if (!control) return;
			var labels = labelsByControl.get(control);
			if (labels) labels.push(label);
			else labelsByControl.set(control, [label]);
		});

		function getPopupSearchText(element) {
			var parts = [];
			if (!element) {
				return '';
			}
			addPopupSearchVisibleText(parts, element);
			addPopupSearchAttributes(parts, element);
			if (/^(input|select|textarea)$/i.test(element.tagName || '')) {
				// Some fields have a label beside them rather than a dedicated row.
				(labelsByControl.get(element) || []).forEach(function(label) {
					addPopupSearchVisibleText(parts, label);
				});
				var previous = element.previousElementSibling;
				if (previous && /^(label|span)$/i.test(previous.tagName) && !isPopupSearchExplicitlyHidden(previous)) {
					addPopupSearchVisibleText(parts, previous);
				}
			}

			var searchable = element.querySelectorAll('[title], [aria-label], [alt], [data-keywords], [data-search], input, textarea, select, label, img');
			searchable.forEach(function(child) {
				addPopupSearchAttributes(parts, child);
			});
			addPopupSearchSelectOptions(parts, element);
			addPopupSearchSynonyms(parts);
			return parts.join(' ');
		}

		var index = {
			links: [],
			wrappers: [],
			topLevel: []
		};

		document.querySelectorAll('.link, #money-breaks').forEach(function(link) {
			if (!isPopupSearchExplicitlyHidden(link)) {
				index.links.push({
					element: link,
					text: getPopupSearchText(link)
				});
			}
		});

		document.querySelectorAll('.wrapper').forEach(function(wrapper) {
			if (isPopupSearchExplicitlyHidden(wrapper)) {
				return;
			}
			var rowElements = getPopupSearchRows(wrapper).filter(function(row) {
				return !isPopupSearchExplicitlyHidden(row);
			});
			var rowElementSet = new Set(rowElements);
			var containerOnlyElements = new Set();
			rowElements.forEach(function(row) {
				var parent = row.parentElement;
				while (parent && parent !== wrapper) {
					if (rowElementSet.has(parent)) {
						containerOnlyElements.add(parent);
					}
					parent = parent.parentElement;
				}
			});
			var rows = rowElements.map(function(row) {
				var containerOnly = containerOnlyElements.has(row);
				return {
					element: row,
					text: getPopupSearchText(row),
					containerOnly: containerOnly
				};
			});
			index.wrappers.push({
				element: wrapper,
				sectionText: getPopupSectionSearchText(wrapper),
				rows: rows,
				rowElementSet: rowElementSet
			});
		});

		document.querySelectorAll('.container > *').forEach(function(element) {
			if (isPopupSearchControl(element)) {
				return;
			}
			if (element.classList && (element.classList.contains('wrapper') || element.classList.contains('link'))) {
				return;
			}
			if (!isPopupSearchExplicitlyHidden(element)) {
				getPopupSearchRows(element).forEach(function(row) {
					if (!isPopupSearchExplicitlyHidden(row)) {
						index.topLevel.push({element: row, text: getPopupSearchText(row)});
					}
				});
				index.topLevel.push({
					element: element,
					text: getPopupSearchText(element)
				});
			}
		});

		return index;
	}

	function popupSearchRecordMatches(record, terms) {
		return popupSearchTextMatches(record.text || '', terms);
	}

	function updatePopupSearchTopLevel(terms) {
		if (!popupSearchIndex) {
			return 0;
		}
		var matched = 0;
		popupSearchIndex.topLevel.forEach(function(record) {
			var isMatch = popupSearchRecordMatches(record, terms);
			setPopupSearchHidden(record.element, !isMatch);
			if (isMatch) {
				matched += 1;
			}
		});
		return matched;
	}

	function setPopupSearchActive(active, empty) {
		document.body.classList.toggle('popup-searching', !!active);
		document.body.classList.toggle('popup-search-empty', !!active && !!empty);
	}

	function applyPopupSearchNow(value) {
		var terms = getPopupSearchTerms(value);
		clearPopupSearchMatches();
		clearPopupSearchResults();

		if (!terms.length) {
			setPopupSearchActive(false, false);
			return;
		}

		setPopupSearchActive(true, false);
		if (!popupSearchIndex) {
			popupSearchIndex = createPopupSearchIndex();
		}

		var matches = [];
		var matchedElements = new Set();
		var resultLimit = 60;
		function addResult(element, wrapper) {
			if (!element || matchedElements.has(element)) {
				return;
			}
			matchedElements.add(element);
			matches.push({element: element, wrapper: wrapper || null});
		}

		var reactionsTitle = document.querySelector('[data-translate="popup-reactions-overlay"]');
		if (reactionsTitle && normalizePopupSearchText(value) === normalizePopupSearchText(reactionsTitle.textContent)
			&& !isPopupPanelSectionShown(getPopupPanelSection(reactionsTitle))) {
			addResult(reactionsTitle, null);
		}
		// The editor can open directly even when the full-mode overlay section is hidden.
		var board = document.getElementById('openSoundboard');
		if (board && board.href && popupSearchTextMatches(normalizePopupSearchText(board.textContent + ' ' + board.dataset.keywords), terms)) addResult(board, null);
		var manager = document.getElementById('manageViewerTriggers');
		if (manager && manager.href) {
			var actions = [manager.textContent, manager.dataset.keywords, getTranslation('vt-media', 'Sound or GIF'), getTranslation('vt-reply', 'Chat reply'), getTranslation('vt-forward', 'Forward to bot')];
			if (popupSearchTextMatches(normalizePopupSearchText(actions.join(' ')), terms)) addResult(manager, null);
		}
		var overlay = document.getElementById('flowactions');
		var copy = document.getElementById('copyFlowActionsObs');
		if (copy && overlay && overlay.raw) {
			var overlayTerms = getTranslation('flowactions', 'Flow Actions') + ' ' + getTranslation('vt-copy-obs', 'Copy OBS browser source link') + ' Flow Actions OBS browser source';
			if (popupSearchTextMatches(normalizePopupSearchText(overlayTerms), terms)) addResult(copy, null);
		}
		popupSearchIndex.wrappers.forEach(function(wrapperRecord) {
			var wrapper = wrapperRecord.element;
			var rows = wrapperRecord.rows;
			var sectionMatches = popupSearchTextMatches(wrapperRecord.sectionText, terms);
			var label = sectionMatches && wrapper.querySelector('.collapsible-label');
			rows.forEach(function(rowRecord) {
				if (!popupSearchRecordMatches(rowRecord, terms)) return;
				var row = rowRecord.element;
				// Some sections repeat the menu heading above the first control.
				if (label && row.matches('h3') && !row.querySelector('a, button, input, select, textarea') &&
					row.textContent.replace(/\s/g, '') === label.textContent.replace(/\s/g, '')) return;
				addResult(row, wrapper);
			});
			if (sectionMatches) {
				addResult(label || wrapper, wrapper);
			}
		});

		popupSearchIndex.links.forEach(function(record) {
			if (popupSearchRecordMatches(record, terms)) {
				addResult(record.element, null);
			}
		});

		popupSearchIndex.topLevel.forEach(function(record) {
			if (popupSearchRecordMatches(record, terms)) {
				addResult(record.element, null);
			}
		});

		// A nested match must not also produce a result for its entire panel.
		// Apply this across all sections before limiting the number of results.
		var matchingContainers = new Set();
		matches.forEach(function(record) {
			var parent = record.element.parentElement;
			while (parent && parent !== document.body) {
				if (matchedElements.has(parent)) matchingContainers.add(parent);
				parent = parent.parentElement;
			}
		});
		matches = matches.filter(function(record) {
			return !matchingContainers.has(record.element);
		});
		matchingContainers.forEach(function(element) { matchedElements.delete(element); });
		matches = matches.slice(0, resultLimit);
		renderPopupSearchResults(matches, matchedElements.size);
		setPopupSearchActive(true, matchedElements.size === 0);
	}

	function applyPopupSearch(value) {
		if (popupSearchTimer) {
			clearTimeout(popupSearchTimer);
		}
		popupSearchTimer = setTimeout(function() {
			popupSearchTimer = null;
			applyPopupSearchNow(value);
		}, 200);
	}

	function closePopupSearch() {
		if (popupSearchTimer) {
			clearTimeout(popupSearchTimer);
			popupSearchTimer = null;
		}
		if (popupSearchInput) {
			popupSearchInput.value = '';
		}
		clearPopupSearchHidden();
		clearPopupSearchMatches();
		clearPopupSearchResults();
		setPopupSearchActive(false, false);
		restorePopupSearchOpenState();
		unlockPopupSearchWidth();
		restorePopupSearchScrollContext();
		popupSearchIndex = null;
	}

	function refreshPopupSearchIndex() {
		popupSearchIndex = null;
		if (popupSearchTimer) {
			clearTimeout(popupSearchTimer);
			popupSearchTimer = null;
		}
		if (popupSearchInput && popupSearchInput.value.trim()) {
			applyPopupSearchNow(popupSearchInput.value);
		}
	}
	document.addEventListener('popup-translated', refreshPopupSearchIndex);
	document.addEventListener('popup-beginner-mode-changed', refreshPopupSearchIndex);
	document.addEventListener('popup-panel-visibility-changed', refreshPopupSearchIndex);
	document.addEventListener('popup-alert-effects-changed', refreshPopupSearchIndex);
	document.addEventListener('popup-viewer-triggers-ready', refreshPopupSearchIndex);

	if (popupSearchInput) {
		popupSearchInput.addEventListener('input', function() {
			applyPopupSearch(this.value);
		});
		popupSearchInput.addEventListener('keyup', function(e) {
			if (e.key === 'Escape') {
				closePopupSearch();
			}
		});
	}

	document.addEventListener('change', function(e) {
		if (!document.body.classList.contains('popup-searching')) {
			return;
		}
		var input = e.target;
		if (input && input.classList && input.classList.contains('collapsible-input')) {
			recordPopupSearchToggle(input);
		}
	}, true);

	document.addEventListener('click', setPopupSearchAnchorFromEvent, true);

	function openPopupSearch() {
		var searchInput = popupSearchInput || document.getElementById('searchInput');
		if (!searchInput) {
			return;
		}
		searchInput.focus();
		searchInput.select();
	}

	document.addEventListener('keydown', function(e) {
		if (document.getElementById('panelEditor').open) return;
		if (e.key === 'Tab' && !e.defaultPrevented && document.documentElement.classList.contains('toolbar-popup')) {
			// Let the browser move focus first. It can leave the new control under the sticky toolbar.
			requestAnimationFrame(function() {
				var control = document.activeElement;
				if (!control || control === e.target || !control.closest('#popupTabPanel') || control.closest('dialog')) return;
				// Measure the visible label or switch instead of its hidden checkbox.
				if (control.classList.contains('collapsible-input')) control = control.nextElementSibling || control;
				control = control.closest('.switch') || control;
				var offset = control.getBoundingClientRect().top - document.getElementById('popupSearchToolbar').getBoundingClientRect().bottom;
				if (offset < 0) restorePopupScrollTop(getPopupScrollTop() + offset - 6);
			});
		}
		if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'f' || e.key === 'F')) {
			e.preventDefault();
			openPopupSearch();
		} else if (e.key === 'Escape') {
			var searchInput = popupSearchInput || document.getElementById('searchInput');
			if (searchInput && (document.activeElement === searchInput || document.body.classList.contains('popup-searching'))) {
				e.preventDefault();
				closePopupSearch();
			}
		}
	});


	var activeToggle = false;
	var activeToggleOpenState = new Map();
	var activeToggleScrollY = 0;

	function refreshPopupEnabledFilter() {
		if (!activeToggle) return;
		var panel = document.querySelector('.container');
		var checkbox = 'input[type="checkbox"]:not(.collapsible-input)';
		var matches = new Set();
		var rows = new Set();
		var hidden = new Set();

		function include(element) {
			while (element && element !== panel && !matches.has(element)) {
				matches.add(element);
				element = element.parentElement;
			}
		}
		function keepRow(row) {
			rows.add(row);
			include(row);
		}
		function includeSetting(control) {
			if (control.parentElement.closest('.hidden, [hidden]')) return;
			var owner = control.closest('[data-enabled-filter-requires]');
			if (owner && !document.getElementById(owner.dataset.enabledFilterRequires)?.checked) return;
			var row = getPopupControlRow(control, control.closest('.wrapper'));
			if (row === control && control.closest('.switch')) row = control.closest('.switch');
			include(control);
			keepRow(row);
			// Some fields have a separate label beside the input.
			Array.from(control.labels || []).forEach(keepRow);
		}

		// Each alert slot is enabled by default. Its existing summary describes the configured effect.
		panel.querySelectorAll('.ssn-alert-setup .ssn-effect-summary').forEach(function(summary) {
			if (summary.dataset.activeEffect === 'true') includeSetting(summary.closest('details').querySelector(checkbox));
		});
		// The sender-name switch mirrors the stored simpletts2 flag.
		panel.querySelectorAll('.wrapper ' + checkbox + ':checked:not([data-read-sender])').forEach(function(control) {
			if (!control.closest('.ssn-alert-setup')) includeSetting(control);
		});
		panel.querySelectorAll('.wrapper select').forEach(function(select) {
			if (!select.value || select.disabled || select.closest('.ssn-alert-setup')) return;
			if (select.value === getImportedControlDefaultValue(select)) return;
			var binding = Object.keys(select.dataset).find(function(key) { return /^optionparam\d+$/.test(key); });
			if (!binding && !select.dataset.optionsetting) return;
			for (var node = select; node && node !== panel; node = node.parentElement) {
				if (node.hidden || node.classList.contains('hidden') || node.style.display === 'none') return;
			}
			if (binding) {
				// Match the switch used by handleOptionParam for optional URL settings.
				var toggle = panel.querySelector('input[data-' + binding.replace('optionparam', 'param') + '="' + CSS.escape(select.dataset[binding]) + '"]');
				if (toggle && !toggle.checked) return;
			}
			includeSetting(select);
		});
		panel.querySelectorAll('.wrapper input[type="text"], .wrapper input[type="password"], .wrapper input[type="number"]').forEach(function(field) {
			if (field.dataset.special === 'session' || field.readOnly || !field.value.trim() || field.value === field.defaultValue || field.closest('.ssn-alert-setup')) return;
			var row = field.closest('.options_group > div, .options_group > details') || field.parentElement;
			if (!row.querySelector(checkbox)) includeSetting(field);
		});
		getPopupPanelSections().forEach(function(section) {
			if (section.heading && section.elements.some(function(element) { return matches.has(element); })) {
				var toggle = section.heading.querySelector('.popup-feature-toggle');
				keepRow(toggle && toggle.nextElementSibling || section.heading);
			}
		});

		// Keep only the branches leading to matching rows. Preserve each row's labels and paired fields.
		function filterChildren(parent) {
			var hasFollowingSetting = false;
			for (var child = parent.lastElementChild; child; child = child.previousElementSibling) {
				var matched = matches.has(child);
				var show = matched || child.matches('summary, legend, .collapsible-input, .collapsible-label');
				if (child.matches('h2, h3, h4')) {
					show = matched || hasFollowingSetting;
					hasFollowingSetting = false;
				} else if (matched) {
					hasFollowingSetting = true;
				}
				if (!show) hidden.add(child);
				if (matched && !rows.has(child)) filterChildren(child);
			}
		}
		filterChildren(panel);
		document.body.classList.toggle('popup-enabled-filter-empty', !matches.size);
		panel.querySelectorAll('.popup-enabled-filter-hidden').forEach(function(element) {
			if (!hidden.has(element)) element.classList.remove('popup-enabled-filter-hidden');
		});
		hidden.forEach(function(element) { element.classList.add('popup-enabled-filter-hidden'); });
		// Reveal only the matching paths through customized panels and beginner mode.
		panel.querySelectorAll('.popup-panel-hidden, .beginner-advanced, .beginner-advanced-option, .beginner-static-advanced-option').forEach(function(element) {
			element.classList.toggle('popup-enabled-filter-match', matches.has(element));
		});
		panel.querySelectorAll('details, input.collapsible-input').forEach(function(control) {
			var native = control.tagName === 'DETAILS';
			if (!(native ? matches.has(control) : matches.has(control.parentElement))) return;
			var property = native ? 'open' : 'checked';
			if (!activeToggleOpenState.has(control)) activeToggleOpenState.set(control, control[property]);
			control[property] = true;
		});
	}

	function setPopupEnabledFilter(enabled) {
		if (activeToggle === enabled) return;
		if (enabled) activeToggleScrollY = getPopupScrollTop();
		activeToggle = enabled;
		document.getElementById('activeIcon').setAttribute('aria-pressed', String(enabled));
		document.body.classList.toggle('popup-enabled-filter', enabled);
		if (enabled) {
			refreshPopupEnabledFilter();
			restorePopupScrollTop(0);
		} else {
			document.querySelectorAll('.popup-enabled-filter-hidden, .popup-enabled-filter-match').forEach(function(element) {
				element.classList.remove('popup-enabled-filter-hidden', 'popup-enabled-filter-match');
			});
			activeToggleOpenState.forEach(function(open, control) {
				if (control.tagName === 'DETAILS') control.open = open;
				else control.checked = open;
			});
			activeToggleOpenState.clear();
			document.body.classList.remove('popup-enabled-filter-empty');
			restorePopupScrollTop(activeToggleScrollY);
		}
	}

	document.querySelector('.container').addEventListener('change', function(event) {
		if (activeToggle && event.target.matches('input:not(.collapsible-input), select, textarea')) refreshPopupEnabledFilter();
	});
	document.addEventListener('popup-enabled-settings-updated', refreshPopupEnabledFilter);

	document.getElementById('activeIcon').addEventListener('click', function() {
		setPopupEnabledFilter(!activeToggle);
	});
	
	const uploadBadwordsButton = document.getElementById('uploadBadwordsButton');
	const deleteBadwordsButton = document.getElementById('deleteBadwordsButton');
	if (uploadBadwordsButton) {
		uploadBadwordsButton.addEventListener('click', uploadBadwordsFile);
	}
	if (deleteBadwordsButton) {
		deleteBadwordsButton.addEventListener('click', deleteBadwordsFile);
	}

	const testSelectedLLMProviderButton = document.getElementById('testSelectedLLMProvider');
    const testCensorModelButton = document.getElementById('testCensorModel');
    if (testCensorModelButton) {
        testCensorModelButton.addEventListener('click', testSelectedCensorModel);
        updateCensorModelHelp();
        setInterval(refreshCensorModelStatus, 2000);
    }
	if (testSelectedLLMProviderButton) {
		testSelectedLLMProviderButton.addEventListener('click', testSelectedLLMProvider);
	}
	const refreshOpenCodeModelsButton = document.getElementById('refreshOpenCodeModels');
	const refreshGeminiModelsButton = document.getElementById('refreshGeminiModels');
	if (refreshGeminiModelsButton) {
		refreshGeminiModelsButton.addEventListener('click', loadGeminiModels);
		document.querySelector("[data-textsetting='geminiApiKey']").addEventListener('input', resetGeminiModels);
		document.getElementById('geminiChatModelSelect').addEventListener('change', function() {
			const manual = this.value === 'custom';
			document.getElementById('geminiChatModelCustom').classList.toggle('hidden', !manual);
			const input = document.getElementById('geminiChatModelInput');
			if (manual) {
				input.focus();
			} else {
				input.value = this.value;
				updateSettings(input);
				document.getElementById('geminiModelStatus').textContent = '';
			}
		});
		populateGeminiModelSelect();
	}
	if (refreshOpenCodeModelsButton) {
		refreshOpenCodeModelsButton.addEventListener('click', function() {
			loadOpenCodeModels(true);
		});
	}
	const opencodeApiKeyInput = document.querySelector("[data-textsetting='opencodeApiKey']");
	if (opencodeApiKeyInput) {
		opencodeApiKeyInput.addEventListener('change', function() {
			loadOpenCodeModels(true);
		});
	}
	
	const ragEnabledCheckbox = document.getElementById('ollamaRagEnabled');
	const ragFileManagement = document.getElementById('ragFileManagement');
    refreshRAGSearchStatus();
    setInterval(refreshRAGSearchStatus, 2000);

	ragEnabledCheckbox.addEventListener('change', function() {
		ragFileManagement.style.display = this.checked ? 'block' : 'none';
	});

	// Points System button handlers
	const manageUserPointsBtn = document.getElementById('manageUserPoints');
	if (manageUserPointsBtn) {
		manageUserPointsBtn.addEventListener('click', async function() {
			const username = await prompt("Enter username to manage points for:");
			if (!username) return;
			const platform = await prompt("Enter platform/source type (for example: youtube, twitch, or default):");
			if (!platform || !platform.trim()) return;
			const type = platform.trim();
			
			const action = await prompt("Enter action (add/subtract/set):");
			if (!action || !['add', 'subtract', 'set'].includes(action.toLowerCase())) {
				alert("Invalid action. Please use 'add', 'subtract', or 'set'.");
				return;
			}
			
			const pointsStr = await prompt(`Enter points to ${action}:`);
			const points = parseInt(pointsStr);
			if (isNaN(points)) {
				alert("Invalid points value. Please enter a number.");
				return;
			}
			
				if (confirm(`Are you sure you want to ${action} ${points} points ${action === 'subtract' ? 'from' : 'to'} ${username} (${type})?`)) {
					chrome.runtime.sendMessage({
						cmd: "manageUserPoints",
						username: username,
						type: type,
						action: action.toLowerCase(),
						points: points
					}, function(response) {
						if (response && response.success) {
							const available = Number.isFinite(response?.available) ? response.available : undefined;
							const total = Number.isFinite(response?.points) ? response.points : undefined;
							let summary = `Successfully ${action === 'set' ? 'set' : action + 'ed'} ${points} points ${action === 'subtract' ? 'from' : 'for'} ${username} (${type}).`;
							if (available !== undefined) summary += ` Available: ${available}`;
							if (total !== undefined) summary += ` | Total: ${total}`;
							alert(summary);
						} else {
							alert(response.error || 'Failed to manage points. Please try again.');
						}
					});
				}
		});
	}

		const viewPointsLeaderboardBtn = document.getElementById('viewPointsLeaderboard');
		if (viewPointsLeaderboardBtn) {
			viewPointsLeaderboardBtn.addEventListener('click', function() {
				const leaderboardLink = document.getElementById('leaderboardlink');
				const leaderboardContainer = document.getElementById('leaderboard');
				const fallbackUrl = chrome.runtime.getURL('leaderboard.html');
				const baseHref = leaderboardContainer?.raw || leaderboardLink?.getAttribute('href') || fallbackUrl;
				let resolvedUrl;

				try {
					resolvedUrl = new URL(baseHref, fallbackUrl);
				} catch (error) {
					resolvedUrl = new URL(fallbackUrl);
				}

				resolvedUrl.searchParams.set('rankby', 'loyalty');
				if (!resolvedUrl.searchParams.has('title')) {
					resolvedUrl.searchParams.set('title', 'Points Leaderboard');
				}

				chrome.tabs.create({
					url: resolvedUrl.toString()
				});
			});
		}

		const resetPointsBtn = document.getElementById('resetPoints');
	if (resetPointsBtn) {
		resetPointsBtn.addEventListener('click', async function() {
			if (confirm('Are you sure you want to reset all user points? This cannot be undone.')) {
				chrome.runtime.sendMessage({
					cmd: "resetAllPoints"
				}, function(response) {
					if (response && response.success) {
						alert('All user points have been reset.');
					} else {
						alert('Failed to reset points. Please try again.');
					}
				});
			}
		});
	}

	const resetLeaderboardBtn = document.getElementById('resetLeaderboard');
	if (resetLeaderboardBtn) {
		resetLeaderboardBtn.addEventListener('click', function() {
			if (confirm('Reset leaderboard data in open leaderboard overlays? This cannot be undone.')) {
				chrome.runtime.sendMessage({
					cmd: "resetleaderboard"
				}, function(response) {
					if (response && response.success) {
						alert('Leaderboard data reset command sent.');
					} else {
						alert('Failed to send leaderboard reset command. Please try again.');
					}
				});
			}
		});
	}

	// Export Points Data
	const exportPointsBtn = document.getElementById('exportPointsData');
	if (exportPointsBtn) {
		exportPointsBtn.addEventListener('click', async function() {
			exportPointsBtn.disabled = true;
			exportPointsBtn.textContent = 'Exporting...';

			chrome.runtime.sendMessage({
				cmd: "exportPointsData"
			}, function(response) {
				exportPointsBtn.disabled = false;
				exportPointsBtn.textContent = 'Export Points';

				if (response && response.success && response.data) {
					// Create and trigger download
					const blob = new Blob([response.data], { type: 'application/json' });
					const url = URL.createObjectURL(blob);
					const a = document.createElement('a');
					a.href = url;
					a.download = `points-backup-${new Date().toISOString().split('T')[0]}.json`;
					document.body.appendChild(a);
					a.click();
					document.body.removeChild(a);
					URL.revokeObjectURL(url);

					const data = JSON.parse(response.data);
					alert(`Exported ${data.userCount} users successfully!`);
				} else {
					alert('Failed to export points data: ' + (response?.error || 'Unknown error'));
				}
			});
		});
	}

	// Import Points Data
	const importPointsBtn = document.getElementById('importPointsData');
	const importPointsFile = document.getElementById('importPointsFile');

	if (importPointsBtn && importPointsFile) {
		importPointsBtn.addEventListener('click', function() {
			importPointsFile.click();
		});

		importPointsFile.addEventListener('change', async function(e) {
			const file = e.target.files[0];
			if (!file) return;

			// Ask for import mode
			const mode = confirm(
				'Import Mode:\n\n' +
				'OK = Merge (keep higher point values)\n' +
				'Cancel = Replace (overwrite all data)\n\n' +
				'Choose your import mode:'
			) ? 'merge' : 'replace';

			if (mode === 'replace') {
				if (!confirm('WARNING: Replace mode will overwrite all existing points data. Are you sure?')) {
					importPointsFile.value = '';
					return;
				}
			}

			importPointsBtn.disabled = true;
			importPointsBtn.textContent = 'Importing...';

			const reader = new FileReader();
			reader.onload = function(event) {
				chrome.runtime.sendMessage({
					cmd: "importPointsData",
					data: event.target.result,
					mode: mode
				}, function(response) {
					importPointsBtn.disabled = false;
					importPointsBtn.textContent = 'Import Points';
					importPointsFile.value = '';

					if (response && response.success) {
						alert(`Import complete!\n\nImported: ${response.imported}\nSkipped: ${response.skipped}\nErrors: ${response.errors || 0}`);
					} else {
						alert('Failed to import points data: ' + (response?.error || response?.message || 'Unknown error'));
					}
				});
			};

			reader.onerror = function() {
				importPointsBtn.disabled = false;
				importPointsBtn.textContent = 'Import Points';
				importPointsFile.value = '';
				alert('Failed to read file');
			};

			reader.readAsText(file);
		});
	}

	// Music: show the fields for the selected source and report the host status while the panel is open.
	const musicSource = document.getElementById('musicSource');
	if (musicSource) {
		const musicStatus = document.getElementById('musicStatus');
		const updateMusicFields = () => {
			document.getElementById('musicWnpFields').hidden = musicSource.value !== 'wnp';
			document.getElementById('musicFileFields').hidden = musicSource.value !== 'file';
			document.getElementById('musicExpiryFields').hidden = musicSource.value === 'spotify';
		};
		const describeMusicStatus = response => {
			if (response.enabled === false) return 'Music is off.';
			if (response.message) return response.message;
			const status = response.music && response.music.status;
			if (response.summary) return ({ paused: 'Paused: ', stopped: 'Stopped: ' }[status] || 'Now playing: ') + response.summary;
			return status === 'stopped' ? 'Nothing is playing.' : 'Waiting for a track.';
		};
		const refreshMusicStatus = () => {
			// Saved settings are applied to the selector without a change event.
			updateMusicFields();
			const panelOpen = document.getElementById('wrapper-music').checked && musicSource.getClientRects().length;
			if (document.hidden || !panelOpen) return;
			chrome.runtime.sendMessage({ cmd: 'musicStatus' }, response => {
				if (chrome.runtime.lastError || !response) return;
				const text = describeMusicStatus(response);
				// Leave an unchanged live region alone so it is not announced again.
				if (musicStatus.textContent !== text) musicStatus.textContent = text;
				document.getElementById('musicChooseFile').disabled = !response.fileAvailable;
				document.getElementById('musicFileName').textContent = response.fileName || '';
			});
		};
		musicSource.addEventListener('change', updateMusicFields);
		document.getElementById('musicEnabled').addEventListener('change', () => setTimeout(refreshMusicStatus, 100));
		document.getElementById('wrapper-music').addEventListener('change', refreshMusicStatus);
		document.getElementById('musicChooseFile').addEventListener('click', () => {
			chrome.runtime.sendMessage({ cmd: 'musicSelectFile' }, result => {
				if (chrome.runtime.lastError || !result || result.canceled) return;
				musicStatus.textContent = result.error || result.name || '';
				if (result.name) document.getElementById('musicFileName').textContent = result.name;
			});
		});
		setInterval(refreshMusicStatus, 2000);
		refreshMusicStatus();
	}

	// Initialize Spotify section inputs and handle manual saving
	const spotifyClientIdInput = document.getElementById('spotifyClientId');
	const spotifyClientSecretInput = document.getElementById('spotifyClientSecret');
	
	// Manual save function for Spotify credentials
	function saveSpotifyCredentials() {
		const clientId = spotifyClientIdInput?.value?.trim();
		const clientSecret = spotifyClientSecretInput?.value?.trim();
		
		if (clientId || clientSecret) {
			chrome.runtime.sendMessage({
				cmd: "saveSetting",
				type: "textsetting",
				setting: "spotifyClientId",
				value: clientId
			});
			
			chrome.runtime.sendMessage({
				cmd: "saveSetting",  
				type: "textsetting",
				setting: "spotifyClientSecret",
				value: clientSecret
			});
			
			console.log('Spotify credentials saved');
		}
	}

	function sendSpotifyCommand(message, timeout = 20000) {
		return new Promise((resolve) => {
			let resolved = false;
			const skipTimeout = message?.cmd === 'spotifyAuth';
			let timer = null;
			if (!skipTimeout && typeof timeout === 'number' && timeout > 0) {
				timer = setTimeout(() => {
					if (!resolved) {
						resolved = true;
						resolve({ success: false, error: 'Command timed out' });
					}
				}, timeout);
			}

			chrome.runtime.sendMessage({ type: 'toBackground', data: message }, (response) => {
				if (!resolved) {
					resolved = true;
					if (timer) {
						clearTimeout(timer);
					}
					if (chrome.runtime.lastError) {
						console.error('Spotify command failed:', chrome.runtime.lastError);
						resolve({ success: false, error: chrome.runtime.lastError.message });
					} else {
						resolve(response);
					}
				}
			});
		});
	}

	// Save on input change
	if (spotifyClientIdInput) {
		spotifyClientIdInput.addEventListener('change', saveSpotifyCredentials);
		spotifyClientIdInput.addEventListener('blur', saveSpotifyCredentials);
	}
	
	if (spotifyClientSecretInput) {
		spotifyClientSecretInput.addEventListener('change', saveSpotifyCredentials);
		spotifyClientSecretInput.addEventListener('blur', saveSpotifyCredentials);
	}

	// Spotify Command Permissions
	let spotifyCommandSettingsLoaded = false;
	function initSpotifyCommandSettings() {
		const commandRows = document.querySelectorAll('.spotify-command-row');
		if (!commandRows.length) return;

		// Show the saved settings. They come from the background: the desktop app menu has no settings storage of its own.
		applySpotifyCommandSettings = function(settings) {
			// Settings stored as { json: string, object: parsed } - access .object
			const permissions = settings?.spotifyCommandPermissions?.object || {};
			const disabledCommands = Array.isArray(settings?.spotifyDisabledCommands?.object) ? settings.spotifyDisabledCommands.object : [];
			const customTriggers = settings?.spotifyCommandTriggers?.object || {};

			commandRows.forEach(row => {
				const command = row.dataset.command;
				const enabledCheckbox = row.querySelector('.spotify-cmd-enabled');
				const roleCheckboxes = row.querySelectorAll('.spotify-cmd-roles input[type="checkbox"]');
				const triggerInput = row.querySelector('.spotify-cmd-trigger');

				// Apply enabled state (default enabled unless explicitly disabled)
				if (enabledCheckbox) {
					enabledCheckbox.checked = !disabledCommands.includes(command);
				}

				// Apply role permissions (defaults from data attribute when not saved)
				const savedRoles = permissions[command] && permissions[command].length > 0 ? permissions[command] : null;
				const defaultRoles = row.dataset.defaultRoles ? row.dataset.defaultRoles.split(',') : [];
				const rolesToApply = savedRoles || defaultRoles;
				roleCheckboxes.forEach(cb => {
					cb.checked = rolesToApply.includes(cb.value);
				});

				// Apply custom triggers (fallback to default command), leaving a name that is being typed alone
				if (triggerInput && triggerInput !== document.activeElement) {
					triggerInput.value = customTriggers[command] || command;
				}
			});
			spotifyCommandSettingsLoaded = true;
		};
		if (spotifyCommandSettingsSnapshot) applySpotifyCommandSettings(spotifyCommandSettingsSnapshot);

		// Save on change
		commandRows.forEach(row => {
			const enabledCheckbox = row.querySelector('.spotify-cmd-enabled');
			const roleCheckboxes = row.querySelectorAll('.spotify-cmd-roles input[type="checkbox"]');
			const triggerInput = row.querySelector('.spotify-cmd-trigger');

			if (enabledCheckbox) {
				enabledCheckbox.addEventListener('change', () => saveSpotifyCommandSettings());
			}
			roleCheckboxes.forEach(cb => {
				cb.addEventListener('change', () => saveSpotifyCommandSettings());
			});

			// Handle trigger input changes
			if (triggerInput) {
				const defaultTrigger = row.dataset.command;

				// On blur: revert to default if empty, then save
				triggerInput.addEventListener('blur', () => {
					const value = triggerInput.value.trim();
					if (!value) {
						triggerInput.value = defaultTrigger;
					}
					saveSpotifyCommandSettings();
				});

				// On Enter key: blur to trigger save
				triggerInput.addEventListener('keydown', (e) => {
					if (e.key === 'Enter') {
						triggerInput.blur();
					}
				});
			}
		});
	}

	function saveSpotifyCommandSettings() {
		// Until the saved values are shown the rows still hold defaults, and saving those would erase the real ones.
		if (!spotifyCommandSettingsLoaded) return;
		const commandRows = document.querySelectorAll('.spotify-command-row');
		const permissions = {};
		const disabledCommands = [];
		const customTriggers = {};

		commandRows.forEach(row => {
			const command = row.dataset.command;
			const enabledCheckbox = row.querySelector('.spotify-cmd-enabled');
			const roleCheckboxes = row.querySelectorAll('.spotify-cmd-roles input[type="checkbox"]:checked');
			const triggerInput = row.querySelector('.spotify-cmd-trigger');

			if (enabledCheckbox && !enabledCheckbox.checked) {
				disabledCommands.push(command);
			}

			// Collect all checked roles
			const roles = [];
			roleCheckboxes.forEach(cb => roles.push(cb.value));

			// If no roles selected, use default from data attribute
			if (roles.length === 0) {
				const defaultRoles = row.dataset.defaultRoles;
				if (defaultRoles) {
					roles.push(...defaultRoles.split(','));
				}
			}

			permissions[command] = roles;

			// Collect custom triggers (normalize: trim, lowercase, handle comma-separated)
			if (triggerInput) {
				const triggerValue = triggerInput.value.trim();
				// Only store if different from default
				if (triggerValue && triggerValue !== command) {
					customTriggers[command] = triggerValue;
				}
			}
		});

		// Save to storage
		chrome.runtime.sendMessage({
			cmd: "saveSetting",
			type: "json",
			setting: "spotifyCommandPermissions",
			value: JSON.stringify(permissions)
		});

		chrome.runtime.sendMessage({
			cmd: "saveSetting",
			type: "json",
			setting: "spotifyDisabledCommands",
			value: JSON.stringify(disabledCommands)
		});

		chrome.runtime.sendMessage({
			cmd: "saveSetting",
			type: "json",
			setting: "spotifyCommandTriggers",
			value: JSON.stringify(customTriggers)
		});

		console.log('Spotify command settings saved:', { permissions, disabledCommands, customTriggers });
	}

	// Initialize on page load
	initSpotifyCommandSettings();

	// Spotify Auth Button
	const spotifyAuthButton = document.getElementById('spotifyAuthButton');
	const spotifyAuthStatus = document.getElementById('spotifyAuthStatus');
	const spotifySignOutButton = document.getElementById('spotifySignOutButton');
	
	if (spotifyAuthButton) {

		// Manual callback helper (SSAPP primary, extension fallback when chrome.identity is unavailable)
		const callbackDiv = document.createElement('div');
		callbackDiv.style.marginTop = '10px';
		callbackDiv.style.display = 'none';
		callbackDiv.id = 'spotifyCallbackDiv';
		callbackDiv.innerHTML = `
			<p class="spotify-callback-helper" style="margin:6px 0; color:#bbb; font-size:0.9em;">
				If the authorization window doesn't close automatically, copy the entire URL you were redirected to (it contains <code>code=</code>) and paste it below.
			</p>
			<input type="password" data-private-copy autocomplete="off" id="spotifyCallbackInput" placeholder="Paste callback URL here" style="width: 100%; padding: 5px; margin: 5px 0;">
			<button id="spotifyCallbackSubmit" class="button">Complete Auth</button>
			<div id="spotifyManualLinkContainer" style="display:none; margin-top:10px;">
				<p style="color:#bbb; font-size:0.85em; margin-bottom:6px;">
					If no browser opened, copy this login link into Chrome/Edge, finish signing in, then paste the callback URL above:
				</p>
				<textarea id="spotifyManualAuthUrl" readonly style="width:100%; min-height:60px; resize:vertical; padding:5px; font-size:0.85em;"></textarea>
				<button id="spotifyManualCopy" type="button" class="button" style="margin-top:6px;">Copy Login Link</button>
			</div>
		`;
		spotifyAuthButton.parentElement.appendChild(callbackDiv);
		
		// Handle callback submission
		document.getElementById('spotifyCallbackSubmit')?.addEventListener('click', function() {
			const callbackUrl = document.getElementById('spotifyCallbackInput').value;
			if (callbackUrl && callbackUrl.includes('code=')) {
				let redirectUri = null;
				try {
					const parsed = new URL(callbackUrl);
					redirectUri = `${parsed.origin}${parsed.pathname}`;
				} catch (e) {
					console.warn('Failed to parse redirect URI from callback', e);
				}
				sendSpotifyCommand({
					cmd: "spotifyManualCallback",
					url: callbackUrl,
					redirectUri
					}).then(response => {
						console.log("Manual callback result:", response);
						if (response && response.success) {
							showSpotifyAccountActions(true);
							setSpotifyAuthLabel('reconnect');
							callbackDiv.style.display = 'none';
							document.getElementById('spotifyCallbackInput').value = '';
							showSpotifyAuthToast('success', 'Spotify Connected', 'Spotify callback completed successfully.');
							alert('Spotify connected successfully!');
						} else {
							const errorCode = response?.errorCode || 'SPOTIFY_OAUTH_ERROR';
							const errorMsg = getSpotifyAuthErrorMessage(response);
							console.error(`Manual Spotify callback failed [${errorCode}]:`, errorMsg, response);
							const composed = `[${errorCode}] ${errorMsg}`;
							showSpotifyAuthToast('error', 'Spotify Callback Error', composed);
							alert('Failed to process callback: ' + composed + '\n\n' + getSpotifyAuthTroubleshootingText(response));
						}
					});
			} else {
				alert('Please paste the complete callback URL');
			}
		});
		
		const manualCopyButton = document.getElementById('spotifyManualCopy');
		if (manualCopyButton) {
			manualCopyButton.addEventListener('click', async () => {
				const manualUrlField = document.getElementById('spotifyManualAuthUrl');
				if (!manualUrlField || !manualUrlField.value) {
					alert('A manual login link is not available yet. Try reconnecting first.');
					return;
				}
				try {
					if (navigator.clipboard && navigator.clipboard.writeText) {
						await navigator.clipboard.writeText(SSNLinkPrivacy.url(manualUrlField));
					} else {
						manualUrlField.select();
						document.execCommand('copy');
					}
					alert('Login link copied! Paste it into your regular browser to continue.');
				} catch (err) {
					console.error('Failed to copy Spotify login link:', err);
					alert('Copy failed. Please select and copy the link manually.');
				}
			});
		}
		
		spotifyAuthButton.addEventListener('click', async function() {
			// Prevent multiple clicks
			if (spotifyAuthButton.disabled) {
				console.log('Spotify auth already in progress');
				return;
			}
			
			// Disable button during auth
			spotifyAuthButton.disabled = true;
			setSpotifyAuthLabel('connecting');
			
			console.log('Attempting Spotify auth...');
			
			const response = await sendSpotifyCommand({ cmd: "spotifyAuth" });
			handleSpotifyAuthResponse(response);
			
				function handleSpotifyAuthResponse(response) {
					console.log('Spotify auth response received:', response);
					spotifyAuthButton.disabled = false;
					const callbackDiv = document.getElementById('spotifyCallbackDiv');
					const manualLinkContainer = document.getElementById('spotifyManualLinkContainer');
					const manualLinkField = document.getElementById('spotifyManualAuthUrl');

					if (response && response.success) {
						showSpotifyAccountActions(true);
						setSpotifyAuthLabel('reconnect');

						if (callbackDiv) {
							callbackDiv.style.display = 'none';
							document.getElementById('spotifyCallbackInput').value = '';
							if (manualLinkContainer) {
								manualLinkContainer.style.display = 'none';
							}
							if (manualLinkField) {
								if (window.SSNLinkPrivacy) SSNLinkPrivacy.set(manualLinkField, '');
							}
						}

						if (response.alreadyConnected) {
							console.log('Already connected to Spotify');
						} else if (response.message && response.message.includes('authorization')) {
							// For SSAPP, the OAuth window opened - wait for callback.
							console.log('OAuth window opened - waiting for authorization');
							setSpotifyAuthLabel('waiting');
							if (window.ssapp && callbackDiv) {
								setTimeout(() => {
									if (!spotifyAuthStatus.style.display || spotifyAuthStatus.style.display === 'none') {
										callbackDiv.style.display = 'block';
										console.log('If the authorization window is stuck, you can paste the callback URL manually.');
									}
								}, 5000);
							}
						}

						if (response?.warning) {
							alert('Spotify connected, but playback access is limited:\n\n' + response.warning);
						}
					} else if (response?.waitingForManualCallback || response?.waitingForCallback) {
						spotifyAuthButton.disabled = true;
						const waitingForManual = !!response.waitingForManualCallback;
						setSpotifyAuthLabel('waiting');

						if (callbackDiv) {
							callbackDiv.style.display = waitingForManual ? 'block' : 'none';
							if (!waitingForManual) {
								const callbackInput = document.getElementById('spotifyCallbackInput');
								if (callbackInput) {
									callbackInput.value = '';
								}
							}
						}

						if (manualLinkContainer) {
							if (response?.manualAuthUrl && waitingForManual) {
								manualLinkContainer.style.display = 'block';
								if (manualLinkField) {
									SSNLinkPrivacy.set(manualLinkField, response.manualAuthUrl);
								}
							} else {
								manualLinkContainer.style.display = 'none';
								if (manualLinkField) {
									if (window.SSNLinkPrivacy) SSNLinkPrivacy.set(manualLinkField, '');
								}
							}
						}

						const waitMessage = response.message || (waitingForManual
							? 'After authorizing Spotify in the browser window, paste the callback URL into Social Stream Ninja.'
							: 'Please finish the Spotify login in the newly opened tab.');

						console.log(waitMessage);
						showSpotifyAuthToast('info', 'Spotify OAuth', waitMessage);
						if (waitingForManual) {
							alert(waitMessage);
						}
					} else {
						setSpotifyAuthLabel('connect');
						const errorCode = response?.errorCode || 'SPOTIFY_OAUTH_ERROR';
						const errorMsg = getSpotifyAuthErrorMessage(response);
						console.error(`Spotify auth failed [${errorCode}]:`, errorMsg, response);

						// Show manual callback input if the background specifically asked for manual completion.
						if (callbackDiv && (response?.needsManualCallback || response?.waitingForManualCallback)) {
							callbackDiv.style.display = 'block';
							console.log('Please paste the callback URL manually.');
						}

						if (manualLinkContainer) {
							if (response?.manualAuthUrl) {
								manualLinkContainer.style.display = 'block';
								if (manualLinkField) {
									SSNLinkPrivacy.set(manualLinkField, response.manualAuthUrl);
								}
							} else {
								manualLinkContainer.style.display = 'none';
								if (manualLinkField) {
									if (window.SSNLinkPrivacy) SSNLinkPrivacy.set(manualLinkField, '');
								}
							}
						}

						if (errorMsg !== 'Already connected') {
							const composed = `[${errorCode}] ${errorMsg}`;
							showSpotifyAuthToast('error', 'Spotify OAuth Error', composed);
							alert('Failed to connect to Spotify. Error: ' + composed + '\n\n' + getSpotifyAuthTroubleshootingText(response));
						}
					}
				}
			});
	}
	
	// Spotify Sign Out Button
	if (spotifySignOutButton) {
		spotifySignOutButton.addEventListener('click', function() {
			const clearSaved = !!spotifySignOutButton.querySelector('[data-translate="clear-saved-sign-in"]');
			if (confirm(clearSaved ? 'Clear the saved Spotify sign-in?' : 'Are you sure you want to sign out of Spotify?')) {
				// Send message to background script to clear Spotify tokens
				sendSpotifyCommand({ cmd: "spotifySignOut" }).then(response => {
					if (response && response.success) {
						// Update UI
						setSpotifyAuthLabel('connect');
						
						updateSpotifyConnectionStatus({});

						// Clear any manual callback inputs if present
						const callbackDiv = document.getElementById('spotifyCallbackDiv');
						if (callbackDiv) {
							callbackDiv.style.display = 'none';
							const callbackInput = document.getElementById('spotifyCallbackInput');
							if (callbackInput) {
								callbackInput.value = '';
							}
						}
						
						alert(clearSaved ? 'Saved Spotify sign-in cleared.' : 'Successfully signed out of Spotify');
					} else {
						alert((clearSaved ? 'Could not clear saved sign-in: ' : 'Failed to sign out: ') + (response?.error || 'Unknown error'));
					}
				});
			}
		});
	}
	
	// Spotify Setup Guide Button
	const spotifySetupGuide = document.getElementById('spotifySetupGuide');
	if (spotifySetupGuide) {
		spotifySetupGuide.addEventListener('click', function() {
			// Open spotify.html in a new tab to show setup instructions
			const spotifyGuideUrl = chrome.runtime.getURL('spotify.html') + getSelectedTranslationLinkParam().replace(/^&/, '?');
			chrome.tabs.create({ url: spotifyGuideUrl });
		});
	}

	let retryCount = 0;
	const MAX_RETRIES = 60; // 30 seconds at 500ms intervals

	let initialSetup = setInterval(()=>{
		if (retryCount++ > MAX_RETRIES) {
			clearInterval(initialSetup);
			log("getSettings gave up after max retries");
			return;
		}
		if (retryCount === 10 && !popupStartupSettingsHydrated) offerPopupBackgroundRestart();
		log("pop up asking main for settings yet again..");
		chrome.runtime.sendMessage({cmd: "getSettings"}, (response) => {
			chrome.runtime.lastError;
			log("getSettings response",response);
			if (!hydratePopupFromStartupSettings(response)){
				// keep polling
			} else {
				clearInterval(initialSetup);
			}
		});
	}, 500);
	
	log("pop up asking main for settings");
	chrome.runtime.sendMessage({cmd: "getSettings"}, (response) => {
		chrome.runtime.lastError;
		log("getSettings response",response);
		if (!hydratePopupFromStartupSettings(response)){
			
		} else {
			clearInterval(initialSetup);
		}
	});

	//botReplyAll
	var iii = document.querySelectorAll("input[type='checkbox']:not(#chat-click-through)");
	for (var i=0;i<iii.length;i++){
		iii[i].onchange = updateSettings;
	}

	var iii = document.querySelectorAll("input[type='text'],textarea");
	for (var i=0;i<iii.length;i++){
		iii[i].onchange = updateSettings;
	}
	// Update the link while typing so wrapping it on blur cannot move the next switch under the pointer.
	var iii = document.querySelectorAll("input[type='text'][class*='instant'], #tipjar-sub-values textarea, #tipjar-sub-values input[type='number']");
	for (var i=0;i<iii.length;i++){
		iii[i].oninput = updateSettings;
	}
	
	var iii = document.querySelectorAll("input[type='range']");
	for (var i=0;i<iii.length;i++){
		updateRangeDisplay(iii[i]);
		iii[i].dataset.rangePrevValue = iii[i].value;
		iii[i].oninput = handleRangeInput;
		iii[i].onchange = handleRangeInput;
	}
	
	var iii = document.querySelectorAll("input[type='number']");
	for (var i=0;i<iii.length;i++){
		iii[i].onchange = updateSettings;
	}
	var iii = document.querySelectorAll("input[type='password']");
	for (var i=0;i<iii.length;i++){
		iii[i].onchange = updateSettings;
	}
	var iii = document.querySelectorAll("input[type='color']");
	for (var i=0;i<iii.length;i++){
		iii[i].onchange = updateSettings; 
	}
	
	var iii = document.querySelectorAll("select");
	for (var i=0;i<iii.length;i++){
		iii[i].onchange = updateSettings;
	}

    ["", "2", "10", "18"].forEach(function(section) {
        var processing = document.getElementById('kokororuntimeSelect' + section);
        if (!processing) return;
        var controls = ['kokorodeviceSelect', 'kokorodtypeSelect', 'kokoroplaybackSelect'].map(function(id) {
            return document.getElementById(id + section);
        });
        controls.forEach(function(control) {
            if (!control) return;
            control.addEventListener('change', function() {
                if (control.value && processing.value !== 'worker') {
                    processing.value = 'worker';
                    updateSettings(processing, true);
                }
                TTSManager.updateKokoroCacheControls(section);
            });
        });
        processing.addEventListener('change', function() {
            if (!processing.value) controls.forEach(function(control) {
                if (control && control.value) { control.value = ''; updateSettings(control, true); }
            });
            TTSManager.updateKokoroCacheControls(section);
        });
    });

	updateVideoStatsSettingsVisibility();
	setupFirstTimerControls();

	setupDeferredCustomCssFlush();
	
	// Override the language selector handler to reload the page
	const languageSelectOverride = document.querySelector('select[data-optionsetting="translationlanguage"]');
	if (languageSelectOverride) {
		console.log("Language selector found, attaching handler");
		languageSelectOverride.onchange = function(e) {
			console.log("Language changed to:", this.value);
			// Show a message that the page needs to reload
			const small = this.parentElement.querySelector('small');
			if (small) {
				small.style.color = '#ff0';
				small.style.fontWeight = 'bold';
			}
			savePopupTranslationLanguage(this.value);
		};
	} else {
		console.log("Language selector NOT found!");
	}
	
	// Handle featured preset selector
	const presetSelector = document.getElementById('featured-preset-select');
	if (presetSelector) {
		presetSelector.addEventListener('change', function() {
			applyFeaturedOverlayPreset(this.value);
		});
	}

	// Keep the native selector as the source of the link and Game Options.
	// Browsing only changes the preview until a row is chosen.
	function setupGamePicker(select) {
		const picker = document.getElementById('game-picker');
		if (!picker || !window.SSNGamesCatalog) return;
		const toggle = document.getElementById('game-search-toggle');
		const filters = document.getElementById('game-filters');
		const search = document.getElementById('game-search');
		const category = document.getElementById('game-category');
		const list = document.getElementById('game-results');
		const empty = document.getElementById('game-empty');
		const preview = document.getElementById('game-preview');
		const shot = document.getElementById('game-shot');
		const title = document.getElementById('game-title');
		const description = document.getElementById('game-description');
		const command = document.getElementById('game-command');
		const demo = document.getElementById('game-demo');

		const catalog = new Map(window.SSNGamesCatalog.map(game => [game.path, game]));
		catalog.set('phraseguess', {
			title: 'Phrase Guess', image: 'images/games/phraseguess.jpg',
			description: 'Enter secret phrases in the host tool. Viewers guess in chat and the Dock shows the results.',
			path: 'games/phraseguess.html', demo: true
		});
		select.querySelectorAll('optgroup').forEach(group => category.add(new Option(group.label, group.label)));
		category.options[0].text += ' (' + (select.options.length - 1) + ')';
		let matches = [];
		let active;
		let hoverTimer;
		const entries = Array.from(select.options, option => {
			const game = catalog.get(option.value);
			const group = option.parentElement.label || '';
			const row = document.createElement('li');
			row.id = 'game-choice-' + option.index;
			row.setAttribute('role', 'option');
			const icon = document.createElement('span');
			icon.className = 'popup-control-icon';
			icon.setAttribute('aria-hidden', 'true');
			icon.textContent = option.value ? option.text.split(' ')[0] : '↩';
			const name = option.value ? option.text.slice(icon.textContent.length + 1) : 'General game settings';
			row.append(icon, name);
			if (group) row.setAttribute('aria-label', name + ', ' + group);
			const words = [name, group, option.title];
			if (game) words.push(game.id, game.category, game.description, game.command, ...(game.aliases || []));
			const entry = { option, game, group, row, name: normalizePopupSearchText(name), terms: normalizePopupSearchText(words.join(' ')) };
			// Ignore rows crossed on the way to the preview buttons.
			row.addEventListener('mousemove', function() {
				clearTimeout(hoverTimer);
				if (active !== entry) hoverTimer = setTimeout(() => highlight(entry), 120);
			});
			row.addEventListener('mouseleave', () => clearTimeout(hoverTimer));
			row.addEventListener('click', () => choose(entry));
			return entry;
		});

		function showPreview(entry) {
			const game = entry && entry.game;
			preview.hidden = !game;
			if (!game) return;
			const image = 'docs/' + game.image;
			if (shot.getAttribute('src') !== image) {
				shot.parentElement.hidden = false;
				shot.src = image;
			}
			shot.classList.toggle('walking-avatars', entry.option.parentElement.hasAttribute('data-avatars'));
			title.textContent = game.title;
			description.textContent = entry.option.title || game.description;
			command.classList.toggle('chat-example', game.category !== 'Points');
			command.textContent = game.category === 'Points' ? 'Run from Giveaway Options.' : game.command || '';
			updateGameDemo(game);
		}

		function updateGameDemo(game) {
			demo.hidden = !game.demo;
			if (!game.demo) {
				demo.removeAttribute('href');
				return;
			}
			const params = new URLSearchParams();
			if (game.options || game.id === 'grandprix') {
				const section = document.getElementById(game.id + '-config');
				section.querySelectorAll('[data-optionparam20]').forEach(function(field) {
					if (field.value && field.validity.valid) params.set(field.dataset.gameParam || field.dataset.optionparam20, field.value);
				});
			}
			const query = params.toString();
			demo.href = game.path + '?demo' + (query ? '&' + query : '');
			if (game.id === 'grandprix') document.getElementById('grandprix-preview').href = demo.href;
		}
		shot.onerror = () => { shot.parentElement.hidden = true; };

		function highlight(entry, scroll) {
			clearTimeout(hoverTimer);
			if (active) active.row.classList.remove('is-highlighted');
			active = entry;
			showPreview(entry);
			if (!entry) {
				search.removeAttribute('aria-activedescendant');
				list.removeAttribute('aria-activedescendant');
				return;
			}
			const row = entry.row;
			row.classList.add('is-highlighted');
			search.setAttribute('aria-activedescendant', row.id);
			list.setAttribute('aria-activedescendant', row.id);
			// Scroll only the list. Scrolling the whole popup moves it under the toolbar.
			if (scroll) {
				const bottom = row.offsetTop + row.offsetHeight;
				if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
				else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
			}
		}

		function filterGames() {
			const words = getPopupSearchTerms(search.value);
			const names = [];
			const details = [];
			entries.forEach(entry => {
				if (!entry.option.value && !select.value) return;
				if (category.value && entry.group !== category.value) return;
				if (popupSearchTextMatches(entry.name, words)) names.push(entry);
				else if (popupSearchTextMatches(entry.terms, words)) details.push(entry);
			});
			matches = names.concat(details);
			list.textContent = '';
			let group = '';
			matches.forEach(entry => {
				if (!words.length && !category.value && group !== entry.group) {
					group = entry.group;
					const heading = document.createElement('li');
					heading.setAttribute('aria-hidden', 'true');
					heading.textContent = group;
					list.appendChild(heading);
				}
				entry.row.setAttribute('aria-selected', String(entry.option.selected));
				list.appendChild(entry.row);
			});
			empty.hidden = !!matches.length;
			list.hidden = !matches.length;
			search.setAttribute('aria-expanded', String(!!matches.length));
			list.scrollTop = 0;
			const selected = !words.length && matches.find(entry => entry.option.selected);
			highlight(selected || matches[0], true);
		}

		function browse(open, query) {
			toggle.setAttribute('aria-expanded', String(open));
			picker.classList.toggle('browsing', open);
			filters.hidden = list.hidden = !open;
			search.value = query || '';
			category.value = '';
			if (open) {
				filterGames();
			} else {
				empty.hidden = true;
				highlight(null);
				showPreview(entries[select.selectedIndex]);
			}
		}

		function choose(entry) {
			select.value = entry.option.value;
			select.dispatchEvent(new Event('change'));
			select.focus();
		}

		toggle.addEventListener('click', function() {
			browse(filters.hidden);
			if (!filters.hidden) search.focus();
		});
		document.addEventListener('click', function(event) {
			if (!filters.hidden && !picker.contains(event.target)) browse(false);
		}, true);
		document.getElementById('game-choose').addEventListener('click', () => choose(active));
		search.addEventListener('input', filterGames);
		category.addEventListener('change', filterGames);
		picker.addEventListener('keydown', function(event) {
			if (event.isComposing) return;
			if (event.key === 'Escape' && !filters.hidden) {
				event.preventDefault();
				browse(false);
				toggle.focus();
			} else if ((event.target === search || event.target === list) && active) {
				if (event.key === 'Enter') {
					event.preventDefault();
					choose(active);
				} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
					event.preventDefault();
					const next = matches[matches.indexOf(active) + (event.key === 'ArrowDown' ? 1 : -1)];
					if (next) highlight(next, true);
				}
			}
		});
		document.getElementById('games-options-wrapper').addEventListener('input', function(event) {
			if (event.target.dataset.gameParam || event.target.closest('#grandprix-config')) {
				const game = catalog.get(select.value);
				if (game) updateGameDemo(game);
			}
		});
		// A rejected edit leaves the last valid link intact. Don't copy or launch it as the new one.
		picker.closest('.link').addEventListener('click', function(event) {
			if (!event.target.closest('[data-copy], #gameslink, #game-demo')) return;
			const game = catalog.get(select.value);
			if (!game || !game.options) return;
			if (event.target.closest('#game-demo') && active && active.game !== game) return;
			const invalid = document.getElementById(game.id + '-config').querySelector('[data-game-param]:invalid');
			if (!invalid) return;
			event.preventDefault();
			event.stopPropagation();
			const toggle = document.getElementById('wrapper-games-general-options');
			if (!toggle.checked) toggle.click();
			invalid.reportValidity();
		}, true);
		select.addEventListener('change', () => browse(false));
		select.addEventListener('focus', () => {
			if (!filters.hidden) browse(false);
		});
		toggle.hidden = false;
		browse(false);
		return function(query) {
			const words = getPopupSearchTerms(query);
			if (entries.some(entry => entry.game && popupSearchTextMatches(entry.terms, words))) {
				browse(true, query);
				search.focus({ preventScroll: true });
			}
		};
	}

	// Games preset selector handler
	const gamesSelector = document.getElementById('games-preset-select');
	if (gamesSelector) {
		const packSelect = document.getElementById('game-stream-pack');
		if (packSelect && window.SSNStreamPacks) {
			window.SSNStreamPacks.addOptions(packSelect);
			packSelect.onchange = function () { gamesSelector.dispatchEvent(new Event('change')); };
		}
		const palsConfig = document.getElementById('pixelpals-config');
		const crowdConfig = document.getElementById('walking-crowd-config');
		const palsTheme = document.getElementById('pixelpals-theme');
		function usesConsolePals() {
			return palsTheme.value === 'nes' || palsTheme.value === 'n64' || palsTheme.value === 'crossover';
		}
		function activePalsField(field) {
			if (field.closest('#pixelpals-crossover-options')) return palsTheme.value === 'crossover';
			if (field.id === 'pixelpals-sprites') return !usesConsolePals();
			return usesConsolePals() || !field.closest('#pixelpals-console-options');
		}
		function updatePalsPreview() {
			const preview = new URL('games/pixelpals.html?demo', location.href);
			[palsConfig, crowdConfig].forEach(function(group) {
				group.querySelectorAll('[data-optionparam20], [data-textparam20]').forEach(function(field) {
					if (!activePalsField(field)) return;
					if (field.value && field.checkValidity()) preview.searchParams.set(field.dataset.optionparam20 || field.dataset.textparam20, field.value);
				});
			});
			if (document.getElementById('pixelpals-noauto').checked) preview.searchParams.set('noauto','');
			document.getElementById('pixelpals-preview').href = preview.href;
			const picker = document.getElementById('pixelpals-picker');
			const link = new URL(picker.href);
			const theme = preview.searchParams.get('theme');
			const consoleTheme = usesConsolePals();
			document.getElementById('pixelpals-console-options').hidden = !consoleTheme;
			document.getElementById('pixelpals-crossover-options').hidden = theme !== 'crossover';
			document.getElementById('pixelpals-sprites').parentElement.hidden = consoleTheme;
			link.search = '';
			if (theme) link.searchParams.set('theme', theme);
			const pack = consoleTheme ? 'palpack' : 'sprites';
			if (preview.searchParams.has(pack)) link.searchParams.set(pack, preview.searchParams.get(pack));
			if (theme === 'crossover' && preview.searchParams.has('palfavorites')) link.searchParams.set('palfavorites',preview.searchParams.get('palfavorites'));
			picker.href = link.href;
		}
		if (palsConfig && crowdConfig) {
			palsConfig.addEventListener('input', updatePalsPreview);
			palsConfig.addEventListener('change', function(event) {
				if (event.target === palsTheme && gamesSelector.value === 'games/pixelpals.html') gamesSelector.dispatchEvent(new Event('change'));
				else updatePalsPreview();
			});
			crowdConfig.addEventListener('input', updatePalsPreview);
		}
		openGameSearch = setupGamePicker(gamesSelector);
		gamesSelector.addEventListener('change', function() {
			const overlayDiv = document.getElementById('games');
			const overlayLink = document.getElementById('gameslink');
			
			if (!overlayDiv || !overlayLink) return;
			
			// Hide all game config sections
			document.querySelectorAll('.game-config-section').forEach(section => {
				section.style.display = 'none';
			});

			const battleOptionsWrapper = document.getElementById('battle-options-wrapper');
			const gamesOptionsWrapper = document.getElementById('games-options-wrapper');
			const packParam = packSelect && window.SSNStreamPacks && window.SSNStreamPacks.parameterFor(this.value);
			if (packSelect) document.getElementById('game-stream-pack-row').style.display = packParam ? '' : 'none';
			const phraseGuessSelected = this.value === 'phraseguess';
			const battleSelected = this.value === 'battle.html';
			const gameType = this.value.match(/^games\/(\w+)\.html$/);
			let configSection = null;
			if (!this.value) configSection = document.getElementById('general-game-config');
			else if (this.value === 'games.html') configSection = document.getElementById('game-config');
			else if (gameType && ['chatcrowd', 'monstermob', 'bitbunch', 'petparade', 'pixelheroes', 'botsquad', 'moonwalkers'].includes(gameType[1])) configSection = document.getElementById('walking-crowd-config');
			else if (gameType && ['vowelvault', 'linkword', 'mirrorflip', 'wiretrail', 'gemmath'].includes(gameType[1])) configSection = document.getElementById('break-puzzles-config');
			else if (gameType && ['lanternlift', 'reefrush', 'skiweave', 'orbitdash'].includes(gameType[1])) configSection = document.getElementById('chat-races-config');
			else if (gameType) configSection = document.getElementById(gameType[1] + '-config');
			if (configSection) configSection.style.display = 'block';
			gamesOptionsWrapper.style.display = configSection ? '' : 'none';
			battleOptionsWrapper.style.display = battleSelected ? 'block' : 'none';
			document.getElementById('phraseguess-control-link').style.display = phraseGuessSelected ? '' : 'none';
			document.getElementById('weather-press-host-link').style.display = this.value === 'games/backseatmanual.html' ? '' : 'none';
			overlayDiv.style.display = phraseGuessSelected ? 'none' : '';
			document.querySelector('.games_mode_title [data-copy]').style.display = phraseGuessSelected ? 'none' : '';
			if (phraseGuessSelected) return;

			const getGameBaseParams = function(rawUrl, gamePath) {
				const keepParams = ['session', 'room', 'password', 'v', 'ln', 'localserver', 'localserverport'];
				const cleanParams = new URLSearchParams();
				if (rawUrl && rawUrl.includes('?')) {
					const params = new URLSearchParams(rawUrl.split('?')[1]);
					keepParams.forEach(function(key) {
						params.getAll(key).forEach(function(value) {
							cleanParams.append(key, value);
						});
					});
				}
				return mergeSupportedServerParamsIntoQuery(cleanParams.toString(), 'games', document.getElementById('dock'), gamePath);
			};

			const applyCheckedGameParams = function(container) {
				if (!container) return;
				container.querySelectorAll('input[data-param20]:checked').forEach(function(input) {
					const paramValue = input.dataset.param20;
					if (!paramValue) return;
					const paramKey = normalizeParamKey(paramValue.split('=')[0]);
					overlayDiv.raw = removeQueryParamWithValue(overlayDiv.raw, paramKey);
					overlayDiv.raw = updateURL(paramValue, overlayDiv.raw);
				});
				container.querySelectorAll('input[data-optionparam20], select[data-optionparam20], input[data-textparam20]').forEach(function(input) {
					if (container === palsConfig && !activePalsField(input)) return;
					if (!input.value || !input.checkValidity()) return;
					const paramKey = input.dataset.gameParam || input.dataset.optionparam20 || input.dataset.textparam20;
					overlayDiv.raw = removeQueryParamWithValue(overlayDiv.raw, paramKey);
					overlayDiv.raw = updateURL(paramKey + '=' + encodeURIComponent(input.value), overlayDiv.raw);
				});
			};
			
			const gamePath = this.value || 'games.html';
			const params = getGameBaseParams(overlayDiv.raw, gamePath);
			overlayDiv.raw = buildGeneratedUrl(gamePath, params);
			if (packParam && packSelect.value) overlayDiv.raw = updateURL(packParam + '=' + encodeURIComponent(packSelect.value), overlayDiv.raw);
			applyCheckedGameParams(battleSelected ? battleOptionsWrapper : configSection);
			if (palsConfig && configSection === palsConfig) {
				crowdConfig.style.display = 'block';
				applyCheckedGameParams(crowdConfig);
				updatePalsPreview();
			}
			setGeneratedLink(overlayDiv, overlayDiv.raw);
		});
	}

	// Overlay preset selector handler
	document.getElementById("chat-preview-button").onclick = openChatPresetEditor;
	document.getElementById("chat-customize").onclick = openChatPresetEditor;
	document.getElementById("chat-gameplay").onclick = openChatOverGameplay;
	syncChatOverlayTemplateConfig(getSelectedChatOverlayTemplatePath());
	const spotlightPreview = document.getElementById('spotlight-preview');
	if (spotlightPreview) spotlightPreview.addEventListener('click', openSpotlightChatPreview);
	const spotlightReset = document.getElementById('spotlight-reset-ranking');
	if (spotlightReset) spotlightReset.addEventListener('click', function () {
		const period = document.getElementById('spotlight-rankperiod');
		const status = document.getElementById('spotlight-reset-status');
		const question = getTranslation('spotlight-reset-confirm', 'Reset the Spotlight donor ranking for "{period}"?');
		if (!confirm(question.replace('{period}', period.selectedOptions[0].textContent))) return;
		spotlightReset.disabled = true;
		status.textContent = getTranslation('spotlight-reset-wait', 'Waiting for Spotlight Chat...');
		chrome.runtime.sendMessage({ cmd: 'resetSpotlightRanking', period: period.value || 'stream' }, function (response) {
			spotlightReset.disabled = false;
			status.textContent = response && response.success ? getTranslation('spotlight-reset-done', 'Spotlight Chat confirmed the reset.')
				: getTranslation('spotlight-reset-unconfirmed', 'No confirmation. Open Spotlight Chat and try again.');
		});
	});
	document.querySelectorAll("select[data-font-size-input]").forEach(function (select) {
		const input = document.getElementById(select.dataset.fontSizeInput);
		if (window.setupOverlaySizeMenu) setupOverlaySizeMenu(select, input, updateSettings);
	});
	document.getElementById("chat-font-family").onchange = function() {
		const input = document.getElementById("chat-font-name");
		const manual = document.getElementById("chat-font-custom").selected;
		// Older profiles can have both the dropdown and a Spotlight font name saved.
		if (!manual && input.value) {
			input.value = "";
			saveImportedLinkControl(input, "textparam30", "fontfamily", "");
		}
		updateSettings(this);
		if (manual) {
			if (input.value) updateSettings(input, false);
			input.focus();
		}
	};
	const overlaySelector = document.getElementById('overlay-preset-select');
	if (overlaySelector) {
		overlaySelector.addEventListener('change', function() {
			applyChatOverlayTemplatePreset(this.value);
		});
		document.getElementById('popup-30-ultra').onchange = function () {
			if (!this.checked && overlaySelector.value === 'themes/compact-classic.html?ultra') {
				overlaySelector.value = 'themes/compact-classic.html';
				overlaySelector.dispatchEvent(new Event('change', {bubbles: true}));
			}
			updateSettings(this);
		};
	}

	var serverFallbackUndoState = null;
	var serverFallbackHealthCheckTimer = null;
	var serverFallbackAutoClearTimer = null;
	var serverFallbackAutoClearUntil = 0;

	function getServerFallbackInputState() {
		return {
			server2: !!(document.getElementById("server2") && document.getElementById("server2").checked),
			server3: !!(document.getElementById("server3") && document.getElementById("server3").checked)
		};
	}

	function setServerFallbackInputState(state) {
		["server2", "server3"].forEach(function (id) {
			var input = document.getElementById(id);
			if (input && input.checked !== !!state[id]) {
				input.checked = !!state[id];
				updateSettings(input, true);
			}
		});
		refreshLinks();
	}

	function undoServerFallbackForDockLinks() {
		if (!serverFallbackUndoState) {
			return;
		}
		setServerFallbackInputState(serverFallbackUndoState);
		serverFallbackUndoState = null;
		showServerFallbackBanner(null, "Server Fallback was undone. Your previous dock/overlay link settings are restored.", true);
	}

	function enableServerFallbackForDockLinks() {
		if (!confirm("Server Fallback changes your dock and overlay links. After enabling, copy the updated links into OBS or reload/re-add those sources. Continue?")) {
			return;
		}
		serverFallbackUndoState = getServerFallbackInputState();
		["server2", "server3"].forEach(function (id) {
			var input = document.getElementById(id);
			if (input && !input.checked) {
				input.checked = true;
				updateSettings(input, true);
			}
		});
		refreshLinks();
		showServerFallbackBanner(null, "Server Fallback is enabled. Copy the updated dock/overlay links into OBS, then reload those sources.", true, false, true);
	}

	function getServerFallbackBanner() {
		var banner = document.getElementById("serverFallbackTestNotice");
		if (!banner) {
			return null;
		}
		return banner;
	}

	function hideServerFallbackBanner() {
		var banner = getServerFallbackBanner();
		if (banner) {
			banner.classList.remove("show");
			banner.classList.remove("success");
		}
		if (serverFallbackAutoClearTimer) {
			clearTimeout(serverFallbackAutoClearTimer);
			serverFallbackAutoClearTimer = null;
		}
	}

	function requestDockTransportHealth(callback) {
		if (typeof chrome === "undefined" || !chrome.runtime || typeof chrome.runtime.sendMessage !== "function") {
			return;
		}
		chrome.runtime.sendMessage({ cmd: "getDockTransportHealth" }, function (response) {
			if (typeof callback === "function") {
				callback(response);
			}
		});
	}

	function scheduleServerFallbackAutoClear() {
		if (serverFallbackAutoClearTimer) {
			clearTimeout(serverFallbackAutoClearTimer);
		}
		serverFallbackAutoClearUntil = Date.now() + 30000;
		serverFallbackAutoClearTimer = setTimeout(function checkDockTransport() {
			requestDockTransportHealth(function (response) {
				var health = response && response.dockTransportHealth;
				if (health && health.fakeMessageTransportReady) {
					hideServerFallbackBanner();
					return;
				}
				if (Date.now() < serverFallbackAutoClearUntil) {
					serverFallbackAutoClearTimer = setTimeout(checkDockTransport, 2000);
				} else {
					serverFallbackAutoClearTimer = null;
				}
			});
		}, 2000);
	}

	function showServerFallbackBanner(health, customMessage, success, hideEnableButton, showUndoButton) {
		var banner = getServerFallbackBanner();
		if (!banner) {
			return;
		}
		var messageNode = banner.querySelector('[data-role="message"]');
		var enableButton = banner.querySelector('[data-role="enable"]');
		var undoButton = banner.querySelector('[data-role="undo"]');
		var dismissButton = banner.querySelector('[data-role="dismiss"]');
		var message = customMessage || (health && !health.webRTCSupported
			? "This browser does not appear to support WebRTC. If the fake test message did not appear, Server Fallback may help."
			: "No active WebRTC dock or overlay connection was found. If the fake test message did not appear, Server Fallback may help.");

		if (messageNode) {
			messageNode.textContent = message;
		}
		if (enableButton) {
			enableButton.style.display = success || hideEnableButton ? "none" : "";
			if (!enableButton.dataset.boundServerFallback) {
				enableButton.dataset.boundServerFallback = "1";
				enableButton.onclick = function () {
					enableServerFallbackForDockLinks();
				};
			}
		}
		if (undoButton) {
			undoButton.style.display = showUndoButton && serverFallbackUndoState ? "" : "none";
			if (!undoButton.dataset.boundServerFallback) {
				undoButton.dataset.boundServerFallback = "1";
				undoButton.onclick = function () {
					undoServerFallbackForDockLinks();
				};
			}
		}
		if (dismissButton) {
			var dismissLabel = dismissButton.querySelector("span") || dismissButton;
			dismissLabel.textContent = success ? "OK" : "Not now";
			if (!dismissButton.dataset.boundServerFallback) {
				dismissButton.dataset.boundServerFallback = "1";
				dismissButton.onclick = function () {
					banner.classList.remove("show");
				};
			}
		}
		if (success) {
			banner.classList.add("success");
		} else {
			banner.classList.remove("success");
		}
		banner.classList.add("show");
		if (!success) {
			scheduleServerFallbackAutoClear();
		}
	}

	function maybePromptServerFallbackAfterFakeMessage(response, afterGrace) {
		var health = response && response.dockTransportHealth;
		if (!health) {
			return;
		}
		if (!health.extensionOn) {
			showServerFallbackBanner(health, "The extension is currently disabled. Enable it first, then press the fake test message button again.", false, true);
			return;
		}
		if (health.fakeMessageTransportReady) {
			hideServerFallbackBanner();
			return;
		}
		if (!afterGrace) {
			if (serverFallbackHealthCheckTimer) {
				clearTimeout(serverFallbackHealthCheckTimer);
			}
			serverFallbackHealthCheckTimer = setTimeout(function () {
				requestDockTransportHealth(function (updatedResponse) {
					maybePromptServerFallbackAfterFakeMessage(updatedResponse, true);
				});
			}, 3000);
			return;
		}
		if (health.serverFallbackEnabled) {
			showServerFallbackBanner(health, "Server Fallback is enabled, but the fallback connection is not ready yet. Wait a moment, then reload your dock/overlays and test again.", false, true);
			return;
		}

		if (health.canOfferServerFallback) {
			showServerFallbackBanner(health, "A dock or overlay was detected on signaling, but WebRTC is not connected. If the fake test message did not appear, Server Fallback may help.");
			return;
		}
		if (!health.webRTCSupported) {
			showServerFallbackBanner(health, "This browser does not appear to support WebRTC. Open or reload your dock/overlay link first; Server Fallback is only offered after SSN detects an overlay.", false, true);
			return;
		}
		if (health.recentP2PFailure) {
			showServerFallbackBanner(health, "A WebRTC failure was detected, but no dock or overlay is currently visible on signaling. Reload your dock/overlay link, then test again.", false, true);
			return;
		}
		if (health.everHadP2PPeer) {
			showServerFallbackBanner(health, "A dock or overlay was connected before, but none are connected now. Reload your dock or overlay, then test again.", false, true);
			return;
		}

		showServerFallbackBanner(health, "No dock or overlay connection was found. Open or reload your dock/overlay link, then press the fake test message button again.", false, true);
	}

	var iii = document.querySelectorAll("button[data-action]");
	for (var i=0;i<iii.length;i++){
		iii[i].onclick = function(e){
			var msg = {};
			msg.cmd = this.dataset.action;
			msg.ctrl = e.ctrlKey || false;
			
			if (this.dataset.target){
				msg.target = this.dataset.target;
			}
			
			msg.value = this.dataset.value || null;
			if (this.dataset.valueSource){
				var valueSource = document.getElementById(this.dataset.valueSource);
				msg.value = valueSource ? valueSource.value : null;
			}
			if (msg.cmd == "fakemsg"){
				chrome.runtime.sendMessage(msg, function (response) {
					maybePromptServerFallbackAfterFakeMessage(response);
				});
			} else if (msg.cmd == "fakemeta"){
				chrome.runtime.sendMessage(msg, function (response) {
					// actions have callbacks? maybe
				});
			} else if (msg.cmd == "uploadRAGfile"){
				chrome.runtime.sendMessage({cmd: "uploadRAGfile", enhancedProcessing: document.getElementById('enhancedProcessing').checked}, function (response) {
				});
			} else if (msg.cmd == "savePoll"){
				
				PollManager.saveCurrentPoll();
			} else if (msg.cmd == "createNewPoll"){
				
				PollManager.createNewPoll();
			} else if (msg.cmd == "bigwipe"){
				var confirmit = confirm(getTranslation("popup-confirm-reset", "Reset settings?") + "\n\n" + document.getElementById("resetSettingsNote").textContent);
				if (confirmit){
					chrome.runtime.sendMessage(msg, function (response) { // actions have callbacks? maybe
						setTimeout(function(){
							window.location.reload();
						},100);
					});
				}
			} else if (msg.cmd == "resetmetastats"){
				if (confirm("Reset the connected stream stats to 0?")){
					chrome.runtime.sendMessage(msg, function (response) {
						log("ignore callback for this action");
					});
				}
			} else if (msg.cmd == "resetversus"){
				if (confirm("Start a new Versus race at 0 for your side?")){
					chrome.runtime.sendMessage(msg, function (response) {
						log("ignore callback for this action");
					});
				}
			} else if (msg.cmd == "setversuscount"){
				var versusCount = parseFloat(msg.value);
				if (isNaN(versusCount) || versusCount < 0){
					alert("Enter your count first.");
					return;
				}
				chrome.runtime.sendMessage(msg, function (response) {
					log("ignore callback for this action");
				});
			} else if (msg.cmd === "resettipjar" || msg.cmd === "settipjaramount") {
				if (msg.cmd === "resettipjar") {
					if (!confirm("Reset the connected Tip Jar/Goal to 0?")) return;
				} else {
					const amount = parseFloat(msg.value);
					if (!Number.isFinite(amount) || amount < 0) {
						alert("Enter a current amount first.");
						return;
					}
				}
				msg.selectedGoal = {
					hype: !!document.querySelector('[data-param12="hype"]')?.checked,
					subValues: !!document.querySelector('[data-param12="subvalues"]')?.checked,
					excludeJewels: !!document.querySelector('[data-param12="excludejewels"]')?.checked,
					excludeGiftPurchase: !!document.querySelector('[data-param12="excludegiftpurchase"]')?.checked
				};
				var tipjarSourceSelect = document.querySelector('[data-optionparam12="tipjarsource"]');
				var tipjarTypeSelect = document.querySelector('[data-optionparam12="tipjartype"]');
				var tipjarMetricSelect = document.querySelector('[data-optionparam12="goalmetric"]');
				var tipjarEventSelect = document.querySelector('[data-optionparam12="tipjarevent"]');
				if (tipjarSourceSelect && tipjarSourceSelect.value) {
					msg.tipjarsource = tipjarSourceSelect.value;
				}
				if (tipjarTypeSelect && tipjarTypeSelect.value) {
					msg.tipjartype = tipjarTypeSelect.value;
				}
				if (tipjarMetricSelect) {
					const followerPreset = document.querySelector('[data-param12="followergoal"]');
					msg.goalmetric = tipjarMetricSelect.value || "value";
					if (followerPreset && followerPreset.checked && msg.goalmetric !== "subscribers") {
						msg.goalmetric = "followers";
					}
				}
				if (tipjarEventSelect && tipjarEventSelect.value) {
					msg.tipjarevent = tipjarEventSelect.value;
				}
				const feedback = document.getElementById("tipjar-command-feedback");
				const status = feedback.querySelector('[role="status"]');
				const loadLink = feedback.querySelector("button");
				feedback.hidden = false;
				feedback.pendingCommand = msg;
				loadLink.hidden = true;
				status.textContent = "Waiting for the goal...";
				chrome.runtime.sendMessage(msg, function (response) {
					if (feedback.pendingCommand !== msg) return;
					const failed = chrome.runtime.lastError;
					if (response?.goalApplied) {
						status.textContent = msg.cmd === "resettipjar" ? "Goal reset." : "Goal amount updated.";
					} else if (failed || !response) {
						status.textContent = "Could not reach Social Stream Ninja. Reopen the popup and try again.";
					} else if (response.state === false) {
						status.textContent = "Turn on Social Stream Ninja and open your goal, then try again.";
					} else {
						status.textContent = "Change unconfirmed. Check the amount before retrying. If needed, refresh the goal or load its link.";
						loadLink.hidden = false;
					}
				});
			} else {
				//console.log(msg);
				chrome.runtime.sendMessage(msg, function (response) { // actions have callbacks? maybe
					log("ignore callback for this action");
					// update(response);  
				});
			}
		};
	}


	document.getElementById("ytcopy").onclick = async function(){
		document.getElementById("ytcopy").innerHTML = "📎";
		var YoutubeChannel = document.querySelector('input[data-textsetting="youtube_username"]').value;
		if (!YoutubeChannel){return;}

		if (!YoutubeChannel.startsWith("@")){
			YoutubeChannel = "@"+YoutubeChannel;
		}

		fetch("https://www.youtube.com/c/"+YoutubeChannel+"/live").then((response) => response.text()).then((data) => {
			document.getElementById("ytcopy").innerHTML = "🔄";
			try{
				var videoID = data.split('{"videoId":"')[1].split('"')[0];
				log(videoID);
				if (videoID){
					navigator.clipboard.writeText(videoID).then(() => {
						document.getElementById("ytcopy").innerHTML = "✔️"; // Video ID copied to clipboard
						setTimeout(function(){
							document.getElementById("ytcopy").innerHTML = "📎";
						},1000);
					}, () => {
						document.getElementById("ytcopy").innerHTML = "❌"; // Failed to copy to clipboard
					});
				}
			} catch(e){
				document.getElementById("ytcopy").innerHTML = "❓"; // Video not found
			}
		});
	};

	checkVersion();
	checkImportantChanges();

	document.body.classList.add('loaded');

    // Don't automatically initialize WebMidi - wait for user to enable it
	console.log("WebMidi initialization deferred until MIDI hotkeys are enabled");
	
	// Handle games selector initial state
	const gamesSelectorInit = document.getElementById('games-preset-select');
	if (gamesSelectorInit && gamesSelectorInit.value) {
		// Trigger change event to show correct config
		gamesSelectorInit.dispatchEvent(new Event('change'));
	} else {
		// Show general config by default
		const generalConfig = document.getElementById('general-game-config');
		if (generalConfig) {
			generalConfig.style.display = 'block';
		}
	}


	setupDockBeepPreview();

	// Handle custom beep upload buttons
	const uploadBeepBtn = document.getElementById('uploadBeepBtn');
	if (uploadBeepBtn) {
		uploadBeepBtn.onclick = function() {
			openHostedMediaUploadForInput(document.getElementById('custombeep'), 'uploadBeep');
		};
	}

	// Handle second custom beep upload button
	const uploadBeepBtn2 = document.getElementById('uploadBeepBtn2');
	if (uploadBeepBtn2) {
		uploadBeepBtn2.onclick = function() {
			openHostedMediaUploadForInput(document.getElementById('custombeep2'), 'uploadBeep2');
		};
	}

	const uploadTimerSoundBtn = document.getElementById('uploadTimerSoundBtn');
	if (uploadTimerSoundBtn) {
		uploadTimerSoundBtn.onclick = function() {
			openHostedMediaUploadForInput(document.getElementById('timerCustomSound'), 'uploadTimerSound');
		};
	}

	// Handle per-type alert sound upload buttons
	const alertSoundUploads = [
		{ btnId: 'uploadMultiAlertSoundBtn', inputId: 'multi-alert-custombeep' },
		{ btnId: 'uploadLikeSoundBtn', inputId: 'multi-alert-likesound', alertType: 'like' },
		{ btnId: 'uploadFollowSoundBtn', inputId: 'multi-alert-followsound', alertType: 'follow' },
		{ btnId: 'uploadSubSoundBtn', inputId: 'multi-alert-subsound', alertType: 'subscription' },
		{ btnId: 'uploadDonoSoundBtn', inputId: 'multi-alert-donosound', alertType: 'donation' },
		{ btnId: 'uploadBitsSoundBtn', inputId: 'multi-alert-bitssound', alertType: 'bits' },
		{ btnId: 'uploadRaidSoundBtn', inputId: 'multi-alert-raidsound', alertType: 'raid' },
		{ btnId: 'uploadAuctionSoundBtn', inputId: 'multi-alert-auctionsound', alertType: 'auction' },
		{ btnId: 'uploadHypeSoundBtn', inputId: 'multi-alert-hypesound', alertType: 'hype' },
		{ btnId: 'uploadPurchaseSoundBtn', inputId: 'multi-alert-purchasesound', alertType: 'purchase' },
		{ btnId: 'uploadRaidonlySoundBtn', inputId: 'multi-alert-raidonlysound', alertType: 'raidonly' },
		{ btnId: 'uploadNewsubSoundBtn', inputId: 'multi-alert-newsubsound', alertType: 'newsub' },
		{ btnId: 'uploadResubSoundBtn', inputId: 'multi-alert-resubsound', alertType: 'resub' },
		{ btnId: 'uploadGiftsubSoundBtn', inputId: 'multi-alert-giftsubsound', alertType: 'giftsub' },
		{ btnId: 'uploadSuperchatSoundBtn', inputId: 'multi-alert-superchatsound', alertType: 'superchat' },
		{ btnId: 'uploadSuperstickerSoundBtn', inputId: 'multi-alert-superstickersound', alertType: 'supersticker' },
		{ btnId: 'uploadPaidgiftSoundBtn', inputId: 'multi-alert-paidgiftsound', alertType: 'paidgift' }
	];
	alertSoundUploads.forEach(({ btnId, inputId, alertType }) => {
		attachMultiAlertSoundLibrary(inputId, alertType);
		const btn = document.getElementById(btnId);
		if (btn) {
			btn.onclick = function() {
				openHostedMediaUploadForInput(document.getElementById(inputId), btnId);
			};
		}
	});

	const packButton = document.getElementById('multi-alert-packs');
	if (packButton && window.SSNSoundLibrary && window.SSNAlertPacks) {
		packButton.addEventListener('click', function () {
			const input = document.getElementById('multi-alert-pack');
			const status = document.getElementById('multi-alert-pack-status');
			const audio = document.querySelector('[data-param25="beep"]');
			const config = SSNAlertPacks.parse(input.value);
			const overrides = {};
			const fields = { follow: 'follow', subscription: 'sub', donation: 'dono', bits: 'bits', raid: 'raid' };
			const params = new URL(document.getElementById('multialerts').raw, location.href).searchParams;
			Object.keys(fields).forEach(function (role) {
				const field = fields[role];
				const skip = role === 'bits' ? 'disablebits' : 'disable' + field + 's';
				if (params.has(skip)) overrides[role] = 'Skipped';
				else if (params.get(field + 'style') && params.get(field + 'style') !== 'twitch') overrides[role] = 'Custom preset';
				else if (params.get(field + 'sound') || params.get('custombeep')) overrides[role] = 'Custom sound';
			});
			const rules = Array.from(params.keys()).some(key => /^effect\d+(media|sound)$/.test(key));
			if (rules) overrides.rules = true;
			status.textContent = '';
			window.SSNSoundLibrary.browseThemes({
				pack: config ? input.value : '',
				getVolume: multiAlertSoundVolume,
				audio: audio.checked || (!config && !Object.keys(overrides).length),
				still: params.has('staticart') || params.get('animation') === 'none',
				overrides,
				upload: function (done) {
					openHostedMediaUploadForInput(document.createElement('input'), 'uploadAlertPackMedia', done);
				},
				openRewards: function (id) {
					const target = document.getElementById('sticker-alert-packs');
					const wrapper = target.closest('.wrapper');
					revealPopupSearchResult({ element: target, wrapper: wrapper });
					// Points is normally hidden in beginner mode. Reveal just this accordion.
					wrapper.classList.add('popup-panel-selected');
					const master = document.getElementById('sticker-enabled');
					const focus = master.checked ? document.getElementById('sticker-pack-' + id) : master;
					(focus ? focus.closest('.popup-toggle-row') : target).scrollIntoView({ block: 'center' });
					(focus || target.querySelector('summary')).focus({ preventScroll: true });
				},
				setPack: function (pack, enabled, volume) {
					input.value = pack;
					input.dispatchEvent(new Event('change', { bubbles: true }));
					if (pack && audio.checked !== enabled) {
						audio.checked = enabled;
						audio.dispatchEvent(new Event('change', { bubbles: true }));
					}
					if (pack && Math.round(multiAlertSoundVolume() * 100) !== volume) {
						const slider = document.querySelector('[data-numbersetting25="beepvolume"]');
						const toggle = document.querySelector('[data-param25="beepvolume"]');
						slider.value = volume;
						if (!toggle.checked) {
							toggle.checked = true;
							toggle.dispatchEvent(new Event('change', { bubbles: true }));
						}
						slider.dispatchEvent(new Event('change', { bubbles: true }));
					}
					status.textContent = 'Copy the updated link into OBS.';
				}
			}, packButton, status);
		});
	}

	const themeButton = document.getElementById('multi-alert-sound-themes');
	if (themeButton && window.SSNSoundLibrary) {
		themeButton.addEventListener('click', () => {
			const status = document.getElementById('multi-alert-theme-status');
			status.textContent = '';
			const inputs = {};
			alertSoundUploads.forEach(({inputId, alertType}) => {
				if (alertType) inputs[alertType] = document.getElementById(inputId);
			});
			window.SSNSoundLibrary.browseThemes({
				assigned: Object.keys(inputs).filter(type => inputs[type].value),
				getVolume: multiAlertSoundVolume,
				setTheme: values => {
					Object.keys(values).forEach(type => setMultiAlertSound(inputs[type], values[type]));
					status.textContent = 'Sounds updated. Copy the updated Multi-Alerts link into OBS.';
				}
			}, themeButton, status);
		});
	}

	const hostedMediaUploads = [
		{ btnId: 'uploadDefaultAvatarBtn', inputId: 'default_avatar' },
		{ btnId: 'uploadAiOverlayAvatarBtn', inputId: 'aiOverlayAvatar' },
		{ btnId: 'uploadStreamGoalJarImageBtn', inputId: 'streamGoalJarImage' },
		{ btnId: 'uploadWaitlistSoundBtn', inputId: 'customsound' }
	];
	hostedMediaUploads.forEach(({ btnId, inputId }) => {
		const btn = document.getElementById(btnId);
		if (btn) {
			btn.onclick = function() {
				openHostedMediaUploadForInput(document.getElementById(inputId), btnId);
			};
		}
	});

	const uploadFeaturedFallbackBtn = document.getElementById('uploadFeaturedFallbackBtn');
	if (uploadFeaturedFallbackBtn) {
		uploadFeaturedFallbackBtn.onclick = function() {
			openHostedMediaUploadForInput(document.getElementById('featuredFallbackImage'), 'uploadFeaturedFallback', function() {
				const fallbackToggle = document.querySelector('input[data-param2="fallbackimg"]');
				if (fallbackToggle && !fallbackToggle.checked) {
					fallbackToggle.checked = true;
					fallbackToggle.dispatchEvent(new Event('change', { bubbles: true }));
				}
			});
		};
	}

	const clearBotOverlayButton = document.getElementById('clearBotOverlayButton');
	if (clearBotOverlayButton) {
		clearBotOverlayButton.onclick = function() {
			chrome.runtime.sendMessage({ cmd: 'clearBotOverlay' }, function() {});
		};
	}
});

function getLocalTtsSample(provider, selectedVoice, piperVoice, espeakVoice, googleVoice) {
    if (provider === 'system') {
        const language = String(selectedVoice || '').toLowerCase().split(/[-_]/)[0];
        const pack = Object.entries(window.SSNPiperVoices || {}).find(([key]) => key.startsWith(language + '_'));
        if (pack?.[1][1]) return pack[1][1];
        provider = 'espeak';
        espeakVoice = /^pt[-_]pt$/i.test(selectedVoice) ? 'pt-PT' : language;
    }
    if (['sano', 'paradee', 'kittenmini', 'kittenpico', 'kokoro', 'espeak', 'melo', 'piper', 'supertonic'].includes(provider)) {
        const id = (provider === 'espeak' ? espeakVoice : provider === 'piper' ? piperVoice : selectedVoice) || '';
        if (provider === 'piper' && window.SSNPiperVoices?.[id]?.[1]) return window.SSNPiperVoices[id][1];
        const lang = provider === 'kokoro' ? { f: 'fr', h: 'hi', i: 'it' }[id[0]] : id.split(/[-_]/)[0];
        if (provider === 'supertonic') {
            if (lang === 'na' || lang === 'auto') return 'Hello everyone! Bienvenue sur le stream. こんにちは。';
            if (lang === 'en') return 'Hello everyone! Thanks for joining the stream.';
            if (lang === 'hr') return 'Pozdrav svima. Hvala što gledate. Što igramo danas?';
            if (lang === 'lt') return 'Sveiki visi. Ačiū, kad žiūrite. Ką šiandien žaisime?';
            const pack = Object.entries(window.SSNPiperVoices || {}).find(([key]) => key.startsWith(lang + '_'));
            if (pack?.[1][1]) return pack[1][1];
        }
        const samples = {
            ja: 'こんにちは。今日は何をしますか。',
            ko: '안녕하세요. 오늘은 무엇을 할까요?',
            zh: '大家好。今天我们玩什么游戏？',
            ar: 'مَرْحَبًا بِكُمْ فِي الْبَثِّ الْمُبَاشِرِ.',
            is: 'Góðan daginn. Takk fyrir að horfa á.',
            de: 'Hallo, vielen Dank fürs Zuschauen. Was spielen wir heute?',
            fr: 'Bonjour tout le monde, comment allez-vous ?',
            hi: 'नमस्ते, आज हम कौन सा खेल खेलेंगे?',
            it: 'Ciao, grazie per aver partecipato. A cosa giochiamo oggi?',
            pt: 'Olá, obrigado por participar. O que vamos jogar hoje?',
            ru: 'Привет, спасибо за участие. Во что играем сегодня?',
            ca: 'Bon dia a tothom. Gràcies per participar. A què juguem avui?',
            cs: 'Ahoj všichni. Děkuji za sledování. Co si dnes zahrajeme?',
            da: 'Godmorgen alle sammen. Tak fordi du ser med. Hvad spiller vi i dag?',
            fi: 'Hyvää huomenta kaikille. Kiitos kun tulit mukaan. Mitä tänään pelataan?',
            el: 'Καλημέρα σε όλους. Σας ευχαριστώ που βλέπετε. Τι θα παίξουμε σήμερα;',
            hu: 'Sziasztok! Köszönöm, hogy itt vagytok. Mit játszunk ma?',
            id: 'Selamat pagi semua. Terima kasih sudah menonton. Hari ini kita main apa?',
            no: 'Hei alle sammen. Takk for at dere ser på. Hva spiller vi i dag?',
            ro: 'Bună ziua tuturor. Mulțumesc pentru participare. Ce jucăm astăzi?',
            sv: 'Hej allihopa. Tack för att ni tittar. Vad spelar vi idag?',
            nl: 'Hallo allemaal, bedankt voor het kijken. Wat spelen we vandaag?',
            pl: 'Witam wszystkich. Dziękuję za oglądanie. W co dzisiaj gramy?',
            ne: 'नमस्ते, आज हामी के खेल्दैछौं?',
            sw: 'Habari, asante kwa kujiunga nasi.',
            vi: 'Xin chào, cảm ơn bạn đã tham gia.',
            tr: 'Herkese merhaba. Bugün ne oynuyoruz?'
        };
        if (samples[lang] && !(['piper', 'espeak'].includes(provider) && lang === 'pt')) return samples[lang];
    }
    const voice = ['sano', 'paradee', 'kittenmini', 'kittenpico', 'edge', 'kokoro', 'supertonic'].includes(provider) ? selectedVoice :
        provider === 'piper' ? piperVoice : provider === 'espeak' ? espeakVoice : '';
    if (/^(e[fm]_|es(?:$|[_-]))/i.test(voice || '')) return 'Hola, gracias por participar. ¿Qué jugamos hoy?';
    if (/^(p[fm]_|pt(?:$|[_-]BR))/i.test(voice || '')) return 'Olá, obrigado por participar. O que vamos jogar hoje?';
    if (/^pt[_-]PT/.test(voice || '')) return 'Olá, obrigado por participares. O que vamos jogar hoje?';
    if (/^et(?:$|[_-])/i.test((provider === 'google' ? googleVoice : voice) || '')) return 'Tere! Aitäh, et liitusid vestlusega. Mida me täna mängime?';
    return 'The quick brown fox jumps over the lazy dog';
}
function localTtsVoiceLanguage(voices, id) {
    const codes = { a: 'en', b: 'en', e: 'es', p: 'pt', f: 'fr', i: 'it', h: 'hi' };
    return /^[a-z][fm]_/.test(id) && voices.id.startsWith('kokoro') ? codes[id[0]] : id.slice(0, 2);
}
function setupLocalTtsLanguageFilters() {
    document.querySelectorAll('select[id^="kokoroVoiceSelect"], select[id^="piperVoiceSelect"], select[id^="kittenpicoVoiceSelect"], select[id^="paradeeVoiceSelect"], select[id^="kittenminiVoiceSelect"], select[id^="sanoVoiceSelect"]').forEach(function(voices) {
        if (document.getElementById(voices.id + 'Language')) return;
        const filter = document.createElement('select');
        filter.id = voices.id + 'Language';
        filter.setAttribute('aria-label', 'Filter voices by language');
        filter.style.cssText = 'display:block;max-width:100%;margin:6px 0';
        const languageOf = id => localTtsVoiceLanguage(voices, id);
        const names = { en: 'English', ar: 'Arabic', da: 'Danish', fi: 'Finnish', is: 'Icelandic', no: 'Norwegian', sv: 'Swedish', fr: 'French', de: 'German', hi: 'Hindi', it: 'Italian', pt: 'Portuguese', ru: 'Russian', es: 'Spanish',
            cs: 'Czech', id: 'Indonesian', ko: 'Korean', zh: 'Mandarin Chinese', ne: 'Nepali', nl: 'Dutch',
            ro: 'Romanian', sw: 'Swahili', tr: 'Turkish', vi: 'Vietnamese' };
        if (voices.id.startsWith('piper')) {
            for (const [id, [name]] of Object.entries(window.SSNPiperVoices || {})) names[languageOf(id)] = name;
        }
        const available = new Set(Array.from(voices.options, option => languageOf(option.value)));
        const entries = Object.entries(names).filter(([id]) => available.has(id));
        if (voices.id.startsWith('piper')) entries.sort((a, b) => a[1].localeCompare(b[1]));
        const choices = [['', 'All languages'], ...entries];
        choices.forEach(function(choice) { filter.add(new Option(choice[1], choice[0])); });
        voices.parentNode.insertBefore(filter, voices);
        voices.addEventListener('change', function() { filter.dispatchEvent(new Event('change')); });
        filter.addEventListener('change', function() {
            Array.prototype.forEach.call(voices.options, function(option) {
                const id = option.value;
                const language = languageOf(id);
                // Preserve the saved voice even if it is outside the current filter.
                option.hidden = !!filter.value && language !== filter.value && !option.selected;
            });
            voices.querySelectorAll('optgroup').forEach(function(group) {
                group.hidden = Array.prototype.every.call(group.children, function(option) { return option.hidden; });
            });
        });
    });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupLocalTtsLanguageFilters);
else setupLocalTtsLanguageFilters();


function openSpotlightChatPreview() {
    const link = document.getElementById("chatoverlaytemplate");
    const live = new URL(link.raw || "stream-chat.html", window.location.href);
    const preview = new URL(getLocalOverlayUrl("stream-chat.html"));
    const options = ["style", "spotlightlook", "spotlightmotion", "spotlightstats", "platformcounts", "notopdonors", "rankperiod", "noraidcards", "cardseconds", "bigtip",
        "hidefollows", "hideraids", "showdeleted", "stripreplyto", "hidebots", "hidecommands", "showonlydonos", "stripmemberships",
        "noicon", "nobadges", "limit", "showtime", "font", "jumbo", "spotlightspeech", "voice", "volume", "ttsquick", "allowvoicecommands",
        "onlytype", "hidetype", "namecolor", "lang", "ln", "spotlightlang", "currency", "platformlikes", "nodeltas",
        "giftburst", "viewermilestone", "hypehighlights", "fontfamily", "scale", "anchor", "avatar", "chroma", "chatpagebg", "cssb64",
        "ttsprovider", "rate", "pitch", "pipervoice", "piperspeed", "espeakvoice", "espeakspeed", "espeakpitch"];
    options.forEach(function (key) {
        if (live.searchParams.has(key)) preview.searchParams.set(key, live.searchParams.get(key));
    });
    preview.searchParams.set("preview", "1");
    window.open(preview.href, "_blank");
}

function attachEventBoardControls() {
    function link(surface) {
        var div = document.getElementById(surface === 'alerts' ? 'multialerts' : 'eventsdashboard');
        return new URL(div && div.raw || (surface === 'alerts' ? 'multi-alerts.html' : 'events.html'), window.location.href);
    }
    document.querySelectorAll('[data-board-preview]').forEach(function (button) {
        button.addEventListener('click', function () {
            var surface = button.dataset.boardPreview, current = link(surface);
            var preview = new URL(getLocalOverlayUrl(surface === 'alerts' ? 'multi-alerts.html' : 'events.html'));
            preview.search = current.search;
            ['session', 'password', 'server', 'server2', 'server3', 'localserver', 'operator', 'remember'].forEach(function (key) { preview.searchParams.delete(key); });
            preview.searchParams.set('demo', '1'); preview.searchParams.set('preview', '1');
            window.open(preview.toString(), '_blank');
        });
    });
    document.querySelectorAll('[data-board-command]').forEach(function (button) {
        button.addEventListener('click', function () {
            var surface = button.dataset.boardSurface;
            if (surface === 'alerts' && !link(surface).searchParams.has('stack') && ['pin', 'unpin', 'remove'].indexOf(button.dataset.boardCommand) !== -1) {
                document.getElementById('board-alerts-status').textContent = getTranslation('event-board-stack-required', 'Enable multiple alerts to pin or remove cards.'); return;
            }
            chrome.runtime.sendMessage({ message: { action: 'eventOverlayControl', surface: surface,
                board: link(surface).searchParams.get('board') || 'default', command: button.dataset.boardCommand },
                target: surface === 'alerts' ? 'alerts' : 'dock' });
            document.getElementById('board-' + surface + '-status').textContent = getTranslation('event-board-command-sent', '{command} command sent').replace('{command}', button.textContent);
        });
    });
    document.querySelectorAll('[data-board-preset]').forEach(function (button) {
        button.addEventListener('click', function () {
            var surface = button.dataset.boardPreset, n = surface === 'alerts' ? 25 : 17;
            var values = surface === 'alerts' ? { stack: true, keep: true, limit: '3', compact: true, transparent: true, hidemedia: true, hideprogress: true, layout: '', order: '' } : { audience: true, maxevents: '3', style: 'compact', layout: '', order: '', eventduration: '', operator: false };
            if (button.dataset.timed) {
                var seconds = Number(button.dataset.timed);
                values = surface === 'alerts' ? { stack: true, keep: false, showtime: String(seconds * 1000) } : { eventduration: String(seconds) };
            }
            beginPopupLinkRefreshBatch();
            Object.keys(values).forEach(function (param) {
                document.querySelectorAll('[data-param' + n + '="' + param + '"], [data-optionparam' + n + '="' + param + '"], [data-numbersetting' + n + '="' + param + '"]').forEach(function (input) {
                    if (input.type === 'checkbox') input.checked = values[param] !== false && values[param] !== '';
                    else input.value = values[param];
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                });
            });
            endPopupLinkRefreshBatch();
        });
    });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attachEventBoardControls);
else attachEventBoardControls();

var edgeVoiceListPromise = null;
function getEdgeTtsBridge() {
    const bridge = window.ninjafy || window.electronApi;
    return ssapp && bridge && typeof bridge.edgeTts === 'function' && typeof bridge.edgeTtsVoices === 'function' ? bridge : null;
}
function updateEdgeTtsAvailability(section) {
    const provider = document.getElementById('ttsProvider' + section);
    const option = provider && provider.querySelector('option[value="edge"]');
    if (!option) return;
    const available = !!getEdgeTtsBridge();
    const message = ssapp ? 'Update SSApp to use Edge Natural.' : 'Edge Natural requires the standalone SSApp desktop app.';
    option.disabled = !available;
    option.title = available ? 'Requires an internet connection. Choose a voice for your language.' : message;
    let help = document.getElementById('edgeAvailability' + section);
    if (!help) {
        help = document.createElement('p');
        help.id = 'edgeAvailability' + section;
        help.className = 'tts-provider-help';
        const text = document.createElement('small');
        const link = document.createElement('a');
        link.className = 'downloadLink';
        link.href = 'https://github.com/steveseguin/social_stream/releases';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        text.appendChild(document.createTextNode(''));
        text.appendChild(link);
        help.appendChild(text);
        provider.insertAdjacentElement('afterend', help);
        const descriptions = (provider.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (!descriptions.includes(help.id)) descriptions.push(help.id);
        provider.setAttribute('aria-describedby', descriptions.join(' '));
    }
    help.classList.toggle('hidden', available);
    help.firstChild.firstChild.textContent = message + ' ';
    help.querySelector('a').textContent = ssapp ? 'Download the updated app' : 'Download SSApp';
    const panel = document.getElementById('edgeTTS' + section);
    if (panel) panel.querySelectorAll('select, button').forEach(control => { control.disabled = !available; });
    const test = document.querySelector('#ttsTestContainer' + section + ' .tts-test-button');
    if (test && provider.value === 'edge') { test.disabled = !available || TTSManager.premiumQueueActive; test.dataset.edgeUnavailable = available ? '' : 'true'; }
    else if (test && test.dataset.edgeUnavailable) { test.disabled = TTSManager.premiumQueueActive; delete test.dataset.edgeUnavailable; }
}
function setupEdgeTtsAvailability() {
    ['', '2', '10', '18'].forEach(section => {
        updateEdgeTtsAvailability(section);
        const provider = document.getElementById('ttsProvider' + section);
        if (provider) provider.addEventListener('change', () => updateEdgeTtsAvailability(section));
    });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupEdgeTtsAvailability);
else setupEdgeTtsAvailability();

async function loadEdgeVoices(section, refresh) {
    const select = document.getElementById('edgeVoiceSelect' + section);
    const status = document.getElementById('edgeVoiceStatus' + section);
    const bridge = getEdgeTtsBridge();
    updateEdgeTtsAvailability(section);
    if (!select || !status) return;
    if (!bridge || typeof bridge.edgeTtsVoices !== 'function') { status.textContent = 'Voice discovery needs an updated SSApp desktop app.'; return; }
    if (select.dataset.loaded && !refresh) return;
    status.textContent = 'Loading voices...';
    try {
        if (!edgeVoiceListPromise || refresh) edgeVoiceListPromise = bridge.edgeTtsVoices(refresh === true).catch(error => { edgeVoiceListPromise = null; throw error; });
        const voices = await edgeVoiceListPromise;
        const selected = select.value;
        // Preserve a saved voice even when it is temporarily absent from the service.
        voices.sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
        const old = Array.from(select.options).find(option => option.value === selected);
        select.textContent = '';
        if (selected && !voices.some(voice => voice.name === selected) && old) select.appendChild(old);
        voices.forEach(voice => { const option = document.createElement('option'); option.value = voice.name; option.textContent = voice.lang + ' — ' + voice.label; select.appendChild(option); });
        select.value = selected || 'en-US-EmmaMultilingualNeural';
        select.dataset.loaded = 'true';
        status.textContent = voices.length + ' voices available.';
    } catch (error) { status.textContent = error.message || 'Could not load voices. Try again.'; }
}
document.addEventListener('click', function(event) {
    const button = event.target.closest('.edge-voices-refresh');
    if (button) loadEdgeVoices(button.dataset.section || '', true);
});
