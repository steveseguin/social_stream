// Compact and Vertical links can carry old Spotlight settings. Only this
// overlay's own Read aloud option should start speech.
(function () {
    "use strict";
    var params = new URLSearchParams(location.search);
    var mode = params.get("chatspeech");
    if ((mode !== "chat" && mode !== "tips") || params.has("notts") || params.has("preview") || params.has("demo")) return;

    // Load after DOMContentLoaded so tts.js doesn't also configure itself.
    // Keep the first messages in order while the script loads.
    var ready = new Promise(function (resolve) {
        document.addEventListener("DOMContentLoaded", function () {
            var script = document.createElement("script");
            script.src = "../tts.js";
            script.onload = function () {
                TTS.configure(params);
                TTS.speech = true;
                resolve(TTS);
            };
            script.onerror = function () { resolve(null); };
            document.head.appendChild(script);
        }, { once: true });
    });

    window.readChatMessage = function (data) {
        if (mode === "tips" && !data.hasDonation && !data.donation) return;
        ready.then(function (tts) {
            if (tts) tts.speechMeta(data);
        });
    };
})();
