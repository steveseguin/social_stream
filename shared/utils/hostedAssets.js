(function (root) {
    'use strict';
    var beta = 'https://beta.socialstream.ninja';
    var mirror = 'https://cache.socialstream.ninja/beta';

    root.SSNHostedAssetURL = function (path, base) {
        var url = new URL(path, base || root.location.href);
        if (root.location.origin !== beta || url.origin !== beta) return url.href;
        // Speech runtime files are served by the beta asset route, outside the Pages mirror.
        if (/^\/thirdparty\/(?:neural-tts|piper)\//.test(url.pathname)) return url.href;
        return mirror + url.pathname + url.search + url.hash;
    };

    if (typeof document === 'undefined') return;
    var script = document.currentScript;
    if (!script) return;
    // ZIP installs have no pack recordings. The beta Pages checkout hosts them for packaged clients.
    var soundPackBase = 'https://socialstream.ninja/beta/';
    if (['https://socialstream.ninja', beta, 'https://cache.socialstream.ninja', 'https://steveseguin.github.io'].indexOf(root.location.origin) !== -1) {
        soundPackBase = new URL('../../', script.src).href;
    }
    root.SSNHostedSoundPackURL = function (path) {
        if (typeof path !== 'string' || !/^\.\/audio\/packs\/[\w-]+\/[\w-]+\.wav$/.test(path)) return path;
        // The beta site serves audio directly. Its static mirror omits the recordings.
        return new URL(path, soundPackBase).href;
    };
    if (root.location.origin === beta && script.hasAttribute('data-asset-stylesheet')) {
        // Relative images in this stylesheet resolve against the stylesheet's URL.
        var sheet = script.previousElementSibling;
        sheet.href = root.SSNHostedAssetURL(sheet.href);
    }
    if (script.hasAttribute('data-doc-media')) {
        function updateMedia() {
            document.querySelectorAll('img[data-hosted-src]').forEach(function (image) {
                // These are bundled guide images. Only the beta mirror may change their host.
                var url;
                try {
                    url = new URL(image.getAttribute('data-hosted-src'), document.baseURI);
                } catch (e) { return; }
                if (url.protocol !== root.location.protocol || url.host !== root.location.host) return;
                image.src = root.SSNHostedAssetURL(url);
                image.hidden = false;
            });
            if (root.location.origin !== beta) return;
            document.querySelectorAll('img[src], a[href], option[data-image]').forEach(function (element) {
                var attr = element.tagName === 'IMG' ? 'src' : element.tagName === 'A' ? 'href' : 'data-image';
                var value = element.getAttribute(attr);
                if (!/\.webp(?:[?#]|$)/i.test(value)) return;
                var url = new URL(value, document.baseURI);
                if (url.origin === beta && /^\/(?:docs\/images|media\/(?:site|stickers))\//.test(url.pathname)) {
                    element.setAttribute(attr, root.SSNHostedAssetURL(url));
                }
            });
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updateMedia);
        else updateMedia();
    }
})(self);
