function loadScript(src) {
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
    const scripts = [
        '../currency.js',
        '../shared/utils/hostedAssets.js',
        '../shared/alerts/sound-library.js',
        'EventFlowSystem.js',
        'EventFlowEditor.js',
        'EventFlowFormat.js',
        'EventFlowTemplates.js',
        'EventFlowTransfer.js',
        'interface.js'
    ];
    
    for (const src of scripts) {
        try {
            await loadScript(src);
            console.log(`Successfully loaded: ${src}`);
        } catch (error) {
            console.error(`Error in script loading sequence at: ${src}`);
            // To stop on first error, uncomment the next line:
            // break;
        }
    }
}

document.addEventListener('DOMContentLoaded', loadScriptsInOrder);
