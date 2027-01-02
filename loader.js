// loader.js (for background.html)
function loadScript(src) {
    if (window.ssappFallback && typeof window.ssappFallback.fetchBackgroundScript === 'function'
        && location.protocol === 'https:') {
        return window.ssappFallback.fetchBackgroundScript(src).then(function (result) {
            // Execute once, only after a complete download has passed the app's
            // JavaScript parser. An aborted/late response never inserts a script.
            const script = document.createElement('script');
            const sourceUrl = new URL(src, location.href).href;
            // Preserve currentScript.src for libraries resolving their own assets,
            // without setting a src attribute and starting a second download.
            Object.defineProperty(script, 'src', { value: sourceUrl });
            script.textContent = result.text + '\n;document.currentScript.dataset.ssappExecuted = "1";\n//# sourceURL=' + sourceUrl;
            let executionError = '';
            const captureError = event => {
                if (event.filename === sourceUrl) executionError = event.message || 'Unknown execution error';
            };
            window.addEventListener('error', captureError);
            try {
                document.body.appendChild(script);
            } finally {
                window.removeEventListener('error', captureError);
            }
            if (script.dataset.ssappExecuted !== '1') {
                throw new Error('Script execution failed: ' + src + (executionError ? ': ' + executionError : ''));
            }
        });
    }
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = (error) => {
            console.error(`Failed to load script: ${src}`, error);
            reject(error);
        };
        document.body.appendChild(script);
    });
}

async function loadScriptsInOrder() {
    // background.js defines its own loadScript for on-demand scripts. Keep SSApp's
    // mirror retries and validation for the rest of the startup list.
    const ssappLoader = window.ssappFallback && typeof window.ssappFallback.fetchBackgroundScript === 'function'
        && location.protocol === 'https:' ? loadScript : null;
    const loadState = window.ssappBackgroundLoadState = { status: 'loading', currentScript: '', failures: [] };
    let onloadAtBrowserLoad = null;
    window.addEventListener('load', function () { onloadAtBrowserLoad = window.onload; }, { once: true });
    // The optional script in background.html can be missing on the static mirror.
    // Use SSApp's verified retries once, without delaying settings or imports.
    if (ssappLoader && !window.WebMidi) {
        window.ssappWebMidiReady = ssappLoader('./thirdparty/webmidi3.js').catch(error => {
            console.warn('[MIDI] Could not load WebMidi:', error);
        });
    }

    // Core app scripts; SDK is now lazily loaded by background.js when needed

    const scripts = [
		'./shared/ai/browserModelCatalog.js?v=1',
		'./shared/ai/localBrowserLLM.js?v=1',
        './shared/ai/censorPrefilter.js?v=1',
        './shared/ai/censorModels.js?v=1',
        './shared/ai/ragSemanticCache.js?v=1',
        './shared/ai/ragSemanticSearch.js?v=1',
		'./actions/EventFlowSystem.js?v=4',
        './shared/utils/hostedAssets.js',
        './shared/alerts/sound-library.js',
        './actions/EventFlowEditor.js?v=5',
        './actions/EventFlowFormat.js?v=3',
        './actions/EventFlowTemplates.js?v=2',
        './actions/EventFlowTransfer.js?v=3',
		'./actions/interface.js',
		'./dashboard.js',
        './libs/objects.js?v=2',
        './libs/colours.js?v=1',
        './shared/music.js',
        './spotify.js?v=1',
        './js/streamdeck-remote-control.js?v=3',
        './shared/monetization/core.js',
        './shared/monetization/boards.js',
        './shared/monetization/breaks-core.js',
        './shared/monetization/breaks-access.js',
        './shared/stream-info/host.js',
        './shared/giveaway/core.js',
        './shared/versus.js',
        './background.js?v=11',
        ...(location.protocol === 'chrome-extension:' ? ['./js/desktop-chat.js'] : []),
        './shared/music-host.js',
        './shared/versus-host.js',
        './shared/audience-room/connector.js',
        './shared/audience-room/background.js',
        './shared/captions/background.js',
        './db.js?v=6',
        './ai.js?v=2',
        './shared/aiEventOverlay/core.js',
        './shared/aiEventOverlay/relay.js',
        './shared/aiEventOverlay/background.js',
        './points.js?v=54',
        './shared/giveaway/service.js?v=2d39187a9dd9',
        './shared/giveaway/games-host.js',
        './shared/giveaway/arrivals.js',
        './pointsactions.js?v=2',
        './shared/alerts/packs.js',
        './shared/stickers/catalog.js',
        './shared/stickers/rewards.js',
        './shared/stickers/background.js',
        './shared/commands/core.js?v=f1d3a320b517',
        './shared/commands/background.js?v=2c9c33ba2a9f',

        './shared/monetization/ebay-service.js',
        './shared/monetization/ninja-service.js',
        './shared/monetization/shopify-service.js',
        './shared/monetization/patreon-service.js',
        './shared/monetization/background.js'

    ];

    for (const src of scripts) {
        loadState.currentScript = src;
        try {
            await (ssappLoader || loadScript)(src);
            console.log(`Successfully loaded: ${src}`);
        } catch (error) {
            loadState.failures.push({ script: src, error: String(error && error.message || error) });
            console.error(`Error in script loading sequence at: ${src}`, error);
            // Keep the existing page/storage origin. SSApp offers an explicit
            // retry rather than executing the rest of an incomplete background.
            if (ssappLoader) {
                loadState.status = 'failed';
                return;
            }
        }
    }
    // After all scripts are loaded, specifically initialize the editor and UI logic from dashboard.js
    try {
        if (typeof window.initDashboardAndEditor === 'function') {
            window.initDashboardAndEditor();
        }
        loadState.status = 'initializing';
        if (ssappLoader) {
            if (typeof window.initializeBackgroundSettings === 'function') {
                await window.initializeBackgroundSettings();
            } else if (document.readyState === 'complete' && typeof window.onload === 'function'
                && window.onload !== onloadAtBrowserLoad) {
                // Compatibility with an older background.js from a web cache.
                await window.onload();
            }
        }
    } catch (error) {
        loadState.failures.push({ script: 'initialization', error: String(error && error.message || error) });
    }
    loadState.status = loadState.failures.length ? 'failed' : 'ready';
    loadState.currentScript = '';
}

if (document.readyState === "complete" || document.readyState === "interactive") {
    loadScriptsInOrder();
} else {
    document.addEventListener("DOMContentLoaded", loadScriptsInOrder);
}
