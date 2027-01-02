// Shared by the preset picker and the live gallery. Only display options
// belong in a sample frame. Connection and playback settings stay on live links.
var ChatOverlayEditor = (function () {
    "use strict";
    var display = ("style font fontfamily limit showtime light ultra reverse avatar noavatar noicon nobadges time stripmemberships " +
        "hidebots fadezone chatart staticart rail railalign railsize width align rowicons faces safe scale anchor " +
        "spotlightlook spotlightmotion spotlightstats platformcounts platformlikes nodeltas spotlightlang currency jumbo " +
        "hidecommands showonlydonos stripreplyto showdeleted hidefollows hideraids rankperiod notopdonors giftburst " +
        "viewermilestone hypehighlights noraidcards bigtip cardseconds chroma chatpagebg ln " +
        "limitbadges monoicons chatcolors avoidcolors namecolors " +
        "chattext chatname chatnamesize chatshadow chatbold chatsquare chatavatar chaticonsize chatmotion " +
        "chatbg chatopacity chatgap chatpadding chatradius chatborder chatedge artheight motion physics presetoverrides " +
        "height safetop safebottom safeleft saferight namesize avatarsize square opacity radius gap padding inset " +
        "cardbg namecolor textcolor noborder bold shadow").split(" ");
    var live = ("server server2 server3 localserver localserverport v label transparent css cssb64 b64css base64css cssbase64 onlytype hidetype " +
        "filterevents hideallevents hideevents hideeventsfrom showonlyevents onlyfrom hidefrom " +
        "chatspeech spotlightspeech ttsprovider voice lang rate pitch espeakvoice espeakspeed espeakpitch pipervoice piperspeed volume ttsquick allowvoicecommands").split(" ");

    function supported(path) {
        return /^(themes\/(compact-(classic|clean|glass)|vertical-chat)|stream-chat)\.html(\?|$)/.test(path);
    }

    function settings(source, includeLive) {
        var result = new URLSearchParams();
        source.forEach(function (value, key) {
            if (display.indexOf(key) !== -1 || (includeLive && live.indexOf(key) !== -1) ||
                (key === "quality" && source.get("quality") === "low" && /^(studio|scene)-/.test(source.get("style")))) result.append(key, value);
        });
        return result;
    }

    // Only official display links can select the stable or beta site.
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
        var base = host ? url.origin + (url.pathname.indexOf("/beta/") === 0 ? "/beta/" : "/") : "";
        var path = match[1];
        if (style) path += "?style=" + encodeURIComponent(style);
        else if (path === "themes/compact-classic.html" && params.has("ultra")) path += "?ultra";
        return { host: host, base: base, path: path, params: params };
    }

    // Spotlight also accepts older horizontal and vertical flags. Resolve them
    // the same way as the viewer before the editor separates display and live options.
    function normalizeSpotlight(path, params) {
        if (path.split("?")[0] !== "stream-chat.html") return;
        var right = params.get("align") === "right" || params.has("alignright");
        var top = params.get("valign") === "top" || params.has("aligntop");
        if (right || top) {
            var anchor = params.get("anchor") || "";
            right = right || anchor.indexOf("right") !== -1;
            top = top || anchor.indexOf("top") !== -1;
            params.set("anchor", (top ? "top" : "bottom") + (right ? "-right" : "-left"));
            params.delete("alignright");
            params.delete("aligntop");
            params.delete("align");
            params.delete("valign");
        }
        // Older Spotlight links use these flags for the same chat icons.
        if (params.has("hidesource")) {
            if (!params.has("noicon")) params.set("noicon", "");
            params.delete("hidesource");
        }
        if (params.has("hidebadges")) {
            if (!params.has("nobadges")) params.set("nobadges", "");
            params.delete("hidebadges");
        }
        // A legacy noavatar takes precedence until the user chooses Show avatars.
        if (params.has("noavatar")) {
            params.delete("avatar");
            params.delete("noavatar");
        }
    }

    function generatesNames(mode, rules) {
        return mode === "all" || mode === "missing" || /:(all|missing)\s*(,|$)/i.test(rules);
    }

    function marginsDisabled(value) {
        return /^(0|false|off|no|none)$/i.test(value);
    }

    function normalizeChatOptions(path, params) {
        normalizeSpotlight(path, params);
        if (path.split("?")[0] === "themes/compact-classic.html") {
            if (params.has("maxbadges") && !params.has("limitbadges")) params.set("limitbadges", params.get("maxbadges"));
            if (params.get("limitbadges") === "") params.set("limitbadges", "2");
            if (params.has("randomcolorall")) params.set("chatcolors", "all");
            else if (params.has("randomcolor")) params.set("chatcolors", "missing");
            params.delete("maxbadges");
            params.delete("randomcolor");
            params.delete("randomcolorall");
        }
        var studio = path.indexOf("themes/compact-glass.html?style=studio-") === 0;
        var scene = path.indexOf("themes/compact-clean.html?style=scene-") === 0;
        if (!studio && !scene) return;

        // Match the artwork actually rendered by older Studio and Scene links.
        var low = params.get("quality") === "low" || params.get("chatart") === "low";
        var still = params.get("chatart") === "still" || params.get("motion") === "off" ||
            (scene && params.has("staticart")) || (studio && params.get("chatmotion") === "off");
        if (params.get("motion") === "off") params.delete("motion");
        if (scene) params.delete("staticart");
        if (still || low) params.set("chatart", still ? "still" : "low");
        // A still illustration can also have a lower drawing resolution.
        if (still && low) params.set("quality", "low");
        else if (params.get("quality") === "low") params.delete("quality");
    }

    // Keep the combined menu choice out of viewer URLs. Older overlays read two flags.
    function setArtwork(params, value) {
        if (value === "still-low") {
            params.set("quality", "low");
            value = "still";
        } else if (params.get("quality") === "low") params.delete("quality");
        if (value && value !== "full") params.set("chatart", value);
        else params.delete("chatart");
    }

    // Older links may spell out a default. The popup stores an explicit Standard choice for artwork.
    var defaults = {align: "left", rail: "left", railalign: "center", anchor: "bottom-left",
        spotlightstats: "both", spotlightmotion: "system", spotlightlook: "dark", chatart: "full"};
    function selectValue(key, value, control, params) {
        if (key === "chatart" && control) {
            if (!value || value === "full") return control.options[0].value;
            if (value === "still" && params && params.get("quality") === "low" && /^(studio|scene)-/.test(params.get("style")) &&
                control.querySelector('option[value="still-low"]')) return "still-low";
        }
        if (key === "align" && value && value.toLowerCase() === "right") return "right";
        return defaults[key] === value ? "" : value;
    }

    function spotlightCurrency(params) {
        var currency = (params.get("currency") || "USD").toUpperCase();
        if (!/^[A-Z]{3}$/.test(currency) || (typeof convertCurrency === "function" && !(convertCurrency("1 USD", currency) > 0))) return "USD";
        return currency;
    }

    // These values are read as decimals by the overlay. Keep the normal spinner
    // increments when possible without rejecting a more precise value.
    function allowFraction(input, key) {
        if (key !== "scale" && key !== "cardseconds" && key !== "bigtip") return;
        if (input.step === "any") input.step = key === "scale" ? "0.05" : key === "bigtip" ? "0.01" : "1";
        if (input.validity.stepMismatch) input.step = "any";
    }

    function validBackground(value) {
        return typeof value === "string" && (value === "transparent" || /^[0-9a-f]{8}$/i.test(value));
    }

    function pageBackgrounds(stored) {
        try {
            var values = JSON.parse(stored || "{}");
            if (values && typeof values === "object" && !Array.isArray(values)) return values;
        } catch (_) {}
        return {};
    }

    function updatePageBackground(stored, path, value) {
        var backgrounds = pageBackgrounds(stored);
        if (validBackground(value)) backgrounds[path] = value;
        else delete backgrounds[path];
        return JSON.stringify(backgrounds);
    }

    function needsTransparentWindow(value) {
        return validBackground(value) && (value === "transparent" || value.slice(-2).toLowerCase() !== "ff");
    }

    // The default makes no change, including to older links with a chroma key.
    function background(params, value) {
        if (params.has("chatpagebg")) {
            params.delete("chatpagebg");
            params.delete("transparent");
        }
        if (!validBackground(value)) return;
        params.set("chatpagebg", value);
        if (needsTransparentWindow(value)) params.set("transparent", "");
    }

    function controls(mode, color, opacity, value, change) {
        var custom = typeof value === "string" && /^[0-9a-f]{8}$/i.test(value);
        mode.value = custom ? "color" : value === "transparent" ? value : "";
        color.value = custom ? "#" + value.slice(0, 6) : "#151923";
        // Imported links can use all 256 alpha values. Only the slider rounds to whole percentages.
        var alpha = custom ? value.slice(-2) : "ff";
        opacity.value = Math.round(parseInt(alpha, 16) * 100 / 255);
        function show() {
            color.parentNode.hidden = opacity.parentNode.hidden = mode.value !== "color";
            var percent = alpha === "01" ? "<1%" : alpha.toLowerCase() === "fe" ? ">99%" : opacity.value + "%";
            opacity.nextElementSibling.textContent = percent;
            opacity.setAttribute("aria-valuetext", percent);
        }
        function edit(event) {
            if (event.target === opacity) alpha = ("0" + Math.round(255 * opacity.value / 100).toString(16)).slice(-2);
            show();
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
        // Ultra is a preset of Classic. Removing its built-in flag selects Classic.
        if (path === "themes/compact-classic.html?ultra" && fields.indexOf("ultra") !== -1 && !params.has("ultra")) {
            path = "themes/compact-classic.html";
        }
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
        put("chatPageBackgrounds", "textsetting", updatePageBackground(current.chatPageBackgrounds && current.chatPageBackgrounds.textsetting, path, page));

        function control(input) {
            var type = input.dataset.param30 ? "param30" : input.dataset.optionparam30 ? "optionparam30" : "textparam30";
            var key = input.dataset[type], pair = key.split("="), name = pair[0];
            if (fields.indexOf(name) < 0 || display.indexOf(name) < 0 || name === "chroma" || name === "fontfamily") return;
            if (!home && input.closest("#homepage-chat-options")) return;
            if (input.closest("#classic-chat-options") && path.split("?")[0] !== "themes/compact-classic.html") return;
            // A preset flag must not become a shared switch for other chat presets.
            if (name === "ultra" && path === "themes/compact-classic.html?ultra") return;
            var value = params.get(name);
            if (type === "param30") {
                put(key, type, value !== null && (pair.length === 1 || value === pair[1]));
            } else if (input.type === "number") {
                input.value = value || "";
                allowFraction(input, name);
                if (value && (!input.value || !input.validity.valid)) return;
                // Big-tip thresholds are denominated in the display currency.
                if (spot && name === "bigtip" && Number(input.value) > 0 && config.querySelector('[data-optionparam30="currency"]')) {
                    var currency = spotlightCurrency(params);
                    put("currency", "optionparam30", currency === "USD" ? "" : currency);
                }
                put(key, type, input.value);
            } else if (name === "chatname" && type === "textparam30") {
                if (/^#[a-f0-9]{6}$/i.test(value)) put(key, type, value);
            } else if (name === "namecolors" && type === "textparam30") {
                if (!value || (value.length <= 4096 && value.split(",").every(function (entry) {
                    return /^[a-z0-9][a-z0-9_-]*:(all|missing|[a-f0-9]{6})$/i.test(entry.trim());
                }))) put(key, type, value || "");
            } else if (name === "avoidcolors" && type === "textparam30") {
                if (!value || (value.length <= 96 && value.split(",").every(function (hex) {
                    return /^#?[a-f0-9]{6}$/i.test(hex.trim());
                }))) put(key, type, value || "");
            } else if (spot && name === "namecolor" && type === "textparam30") {
                if (!value || /^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(value)) put(key, type, value || "");
            } else if (input.tagName === "SELECT") {
                if (name === "chatcolors" && /^#[a-f0-9]{6}$/i.test(params.get("chatname"))) value = "fixed";
                value = selectValue(name, value, input, params);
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

    function syncClickThrough(input, path) {
        if (!input || typeof window.ssappGameplayClickThrough !== "function") return;
        input.closest("[data-gameplay-option]").hidden = !path;
        if (input.dataset.preset === path) return;
        if (input.dataset.preset === undefined) {
            // The preset can also be changed in the other SSApp window.
            window.addEventListener("ssapp-gameplay-changed", function () { refresh(); });
            input.addEventListener("change", function () { refresh(input.checked); });
        }
        input.dataset.preset = path;
        input.checked = false;
        refresh();

        function refresh(enabled) {
            var preset = input.dataset.preset;
            if (!preset) return;
            var checked = input.checked;
            window.ssappGameplayClickThrough(preset, enabled).catch(function () {
                return false;
            }).then(function (saved) {
                if (input.dataset.preset === preset && input.checked === checked) input.checked = saved;
            });
        }
    }

    function openGameplay(link, clickThrough) {
        var url = new URL(link);
        url.searchParams.set("transparent", "");
        window.open(url.href, "_blank", clickThrough ? "ssngamechat=1,ssnclickthrough=1" : "ssngamechat=1");
    }

    return { normalizeChatOptions: normalizeChatOptions, setArtwork: setArtwork, marginsDisabled: marginsDisabled,
        generatesNames: generatesNames, normalizeSpotlight: normalizeSpotlight, selectValue: selectValue, allowFraction: allowFraction, spotlightCurrency: spotlightCurrency,
        pageBackgrounds: pageBackgrounds, updatePageBackground: updatePageBackground, needsTransparentWindow: needsTransparentWindow,
        popupChanges: popupChanges, parseLink: parseLink, validBackground: validBackground, supported: supported, settings: settings, background: background, controls: controls, syncClickThrough: syncClickThrough, openGameplay: openGameplay };
})();
