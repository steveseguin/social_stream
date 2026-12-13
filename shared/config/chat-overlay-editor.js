// Shared by the preset picker and the live gallery. Only display options
// belong in a sample frame. Connection and playback settings stay on live links.
var ChatOverlayEditor = (function () {
    "use strict";
    var display = ("style font fontfamily limit showtime light ultra reverse avatar noavatar noicon nobadges time stripmemberships " +
        "hidebots fadezone chatart staticart rail railalign railsize width align rowicons faces safe scale anchor " +
        "spotlightlook spotlightmotion spotlightstats platformcounts platformlikes nodeltas spotlightlang currency jumbo " +
        "hidecommands showonlydonos stripreplyto showdeleted hidefollows hideraids rankperiod notopdonors giftburst " +
        "viewermilestone hypehighlights noraidcards bigtip cardseconds chroma chatpagebg ln").split(" ");
    var live = ("server server2 server3 localserver localserverport v label transparent cssb64 onlytype hidetype " +
        "spotlightspeech ttsprovider voice lang rate pitch espeakvoice espeakspeed espeakpitch pipervoice piperspeed volume ttsquick").split(" ");

    function supported(path) {
        return /^(themes\/(compact-(classic|clean|glass)|vertical-chat)|stream-chat)\.html(\?|$)/.test(path);
    }

    function settings(source, includeLive) {
        var result = new URLSearchParams();
        source.forEach(function (value, key) {
            if (display.indexOf(key) !== -1 || (includeLive && live.indexOf(key) !== -1)) result.append(key, value);
        });
        return result;
    }

    // The default makes no change, including to older links with a chroma key.
    function background(params, value) {
        if (params.has("chatpagebg")) {
            params.delete("chatpagebg");
            params.delete("transparent");
        }
        if (typeof value !== "string" || (value !== "transparent" && !/^[0-9a-f]{8}$/i.test(value))) return;
        params.set("chatpagebg", value);
        if (value === "transparent" || value.slice(-2) !== "ff") params.set("transparent", "");
    }

    function controls(mode, color, opacity, value, change) {
        var custom = typeof value === "string" && /^[0-9a-f]{8}$/i.test(value);
        mode.value = custom ? "color" : value === "transparent" ? value : "";
        color.value = custom ? "#" + value.slice(0, 6) : "#151923";
        opacity.value = custom ? Math.round(parseInt(value.slice(-2), 16) * 100 / 255) : 100;
        function show() {
            color.parentNode.hidden = opacity.parentNode.hidden = mode.value !== "color";
            opacity.nextElementSibling.textContent = opacity.value + "%";
        }
        function edit(event) {
            show();
            var alpha = ("0" + Math.round(255 * opacity.value / 100).toString(16)).slice(-2);
            change(mode.value === "color" ? color.value.slice(1) + alpha : mode.value, event.type === "change");
        }
        show();
        mode.onchange = color.onchange = opacity.onchange = edit;
        color.oninput = opacity.oninput = edit;
    }

    function openGameplay(link) {
        var url = new URL(link);
        url.searchParams.set("transparent", "");
        window.open(url.href, "_blank", "ssngamechat=1");
    }

    return { supported: supported, settings: settings, background: background, controls: controls, openGameplay: openGameplay };
})();
