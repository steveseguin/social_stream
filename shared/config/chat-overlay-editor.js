// Shared by the preset picker and the live gallery. Only display options
// belong in a sample frame. Connection and playback settings stay on live links.
var ChatOverlayEditor = (function () {
    "use strict";
    var display = ("style font fontfamily limit showtime light ultra reverse avatar noavatar noicon nobadges time stripmemberships " +
        "hidebots fadezone chatart staticart rail railalign railsize width align rowicons faces safe scale anchor " +
        "spotlightlook spotlightmotion spotlightstats platformcounts platformlikes nodeltas spotlightlang currency jumbo " +
        "hidecommands showonlydonos stripreplyto showdeleted hidefollows hideraids rankperiod notopdonors giftburst " +
        "viewermilestone hypehighlights noraidcards bigtip cardseconds chroma chatpagebg ln " +
        "chattext chatname chatnamesize chatshadow chatbold chatsquare chatavatar chaticonsize chatmotion " +
        "chatbg chatopacity chatgap chatpadding chatradius chatborder chatedge artheight motion physics presetoverrides " +
        "height safetop safebottom safeleft saferight namesize avatarsize square opacity radius gap padding inset " +
        "cardbg namecolor textcolor noborder bold shadow").split(" ");
    var live = ("server server2 server3 localserver localserverport v label transparent css cssb64 b64css base64css cssbase64 onlytype hidetype " +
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

    // Read a display URL as data. Its host never selects an editor or a preview frame.
    function parseLink(text) {
        var url;
        try { url = new URL(text.trim().replace(/&amp;/g, "&"), "https://socialstream.ninja/"); }
        catch (_) { return null; }
        if (!/^(https?|file|chrome-extension|moz-extension):$/.test(url.protocol)) return null;
        var match = url.pathname.match(/\/(themes\/(?:compact-(?:clean|classic|glass)|vertical-chat)\.html|stream-chat\.html)$/);
        if (!match) return null;
        var params = url.searchParams;
        var style = params.get("style");
        var host = /^https:\/\/(beta\.)?socialstream\.ninja$/.test(url.origin) && /^[a-z]+:\/\//i.test(text.trim()) ? url.host : "";
        return { host: host, path: match[1] + (style ? "?style=" + encodeURIComponent(style) : ""), params: params };
    }

    function validBackground(value) {
        return typeof value === "string" && (value === "transparent" || /^[0-9a-f]{8}$/i.test(value));
    }

    // The default makes no change, including to older links with a chroma key.
    function background(params, value) {
        if (params.has("chatpagebg")) {
            params.delete("chatpagebg");
            params.delete("transparent");
        }
        if (!validBackground(value)) return;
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

    // Bind only controls actually offered by this installed popup. Never transfer
    // a session, speech, custom code, or connection settings from the gallery.
    function popupChanges(root, path, design, current) {
        var picker = root.getElementById("overlay-preset-select");
        if (!picker || !supported(path) || !Array.prototype.some.call(picker.options, function (o) { return o.value === path; })) return null;
        var options = new URLSearchParams(design);
        var params = settings(options, false);
        var keys = options.get("fields") || "";
        var fields = keys.split(",");
        var changes = [];
        function put(key, type, value) {
            changes.push({key: key, type: type, value: value});
        }
        var spot = path.indexOf("stream-chat.html") === 0;
        var vertical = path.indexOf("themes/vertical-chat.html") === 0;
        var home = path === "themes/compact-glass.html?style=homepage";
        var config = root.getElementById(spot ? "spotlight-chat-config" : vertical ? "vertical-chat-overlay-config" : "compact-overlay-config");
        if (!config) return null;
        var time = Number(params.get("showtime") || 0);
        var font = params.get("fontfamily") || "";
        var page = params.get("chatpagebg");
        if (time < 0 || !Number.isInteger(time) || font.length > 200 || (page && !validBackground(page))) return null;
        put("overlayPreset", "optionsetting", path);
        // Some gallery links allow a longer duration than the popup supports.
        if (time <= Number(root.getElementById("theme-showtime").max)) {
            put("showtime", "param30", time > 0);
            put("showtime", "numbersetting30", time || (current.showtime && current.showtime.numbersetting30) || 30000);
        }
        var installed = chatOverlayFonts.indexOf(font) === -1;
        put("fontfamily", installed ? "optionparam30" : "textparam30", "");
        put("fontfamily", installed ? "textparam30" : "optionparam30", font);
        var backgrounds = JSON.parse(current.chatPageBackgrounds && current.chatPageBackgrounds.textsetting || "{}");
        if (page) backgrounds[path] = page;
        else delete backgrounds[path];
        put("chatPageBackgrounds", "textsetting", JSON.stringify(backgrounds));

        function control(input) {
            var type = input.dataset.param30 ? "param30" : input.dataset.optionparam30 ? "optionparam30" : "textparam30";
            var key = input.dataset[type], pair = key.split("="), name = pair[0];
            if (fields.indexOf(name) < 0 || display.indexOf(name) < 0 || name === "chroma" || name === "fontfamily") return;
            if (!home && input.closest("#homepage-chat-options")) return;
            var value = params.get(name);
            if (type === "param30") {
                put(key, type, value !== null && (pair.length === 1 || value === pair[1]));
            } else if (input.type === "number") {
                input.value = value || "";
                if (value && (!input.value || !input.validity.valid)) return;
                put(key, type, input.value);
            } else if (input.tagName === "SELECT") {
                if (value && !Array.prototype.some.call(input.options, function (o) { return o.value === value; })) return;
                put(key, type, value || "");
            }
        }
        control(root.getElementById("chat-font-px"));
        control(root.getElementById(spot ? "spotlight-limit" : vertical ? "popup-30-limit-vertical" : "popup-30-limit-compact"));
        config.querySelectorAll("[data-param30],[data-optionparam30],[data-textparam30]").forEach(control);
        // These switches are shared by the chat pages, even where the popup
        // lists them only under Compact.
        if (vertical || spot) {
            ["hidebots", "noicon"].forEach(function (key) {
                if (!config.querySelector('[data-param30="' + key + '"]') && fields.indexOf(key) !== -1) {
                    put(key, "param30", params.has(key));
                }
            });
        }
        return changes;
    }

    function openGameplay(link) {
        var url = new URL(link);
        url.searchParams.set("transparent", "");
        window.open(url.href, "_blank", "ssngamechat=1");
    }

    return { popupChanges: popupChanges, parseLink: parseLink, validBackground: validBackground, supported: supported, settings: settings, background: background, controls: controls, openGameplay: openGameplay };
})();
