// Optional settings for Compact, Vertical and Spotlight chat. Leave the theme's
// own rules in charge of any property the viewer hasn't chosen.
(function applyChatStyle(params, style) {
    "use strict";
    var preset = params.get("style") || "";
    var spotlight = !!document.getElementById("overlay");
    var row = spotlight ? "#chat .row" : "#message-list-wrapper .message";
    var text = row + (spotlight ? " .body" : " .text");
    var name = row + (spotlight ? " .sender" : " .name");
    var icon = row + (spotlight ? " .source" : " .source-icon");
    var css = "";

    function set(selector, property, value) {
        if (value) css += selector + "{" + property + ":" + value + " !important}";
    }
    function color(key) {
        var value = params.get(key);
        if (spotlight && key === "namecolor" && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{8})$/i.test(value)) return value;
        return /^#[0-9a-f]{6}$/i.test(value) ? value : "";
    }
    function pixels(key, min, max) {
        var value = params.get(key);
        return /^\d+$/.test(value) && +value >= min && +value <= max ? +value + "px" : "";
    }
    function size(selector, value) {
        set(selector, "width", value);
        set(selector, "height", value);
    }

    var page = params.get("chatpagebg");
    if (page === "transparent" || /^[0-9a-f]{8}$/i.test(page)) {
        set("body", "background-color", page === "transparent" ? page : "#" + page);
    }
    var fill = color("chatbg");
    var ink = color("chattext");
    var byline = color("chatname");
    if (fill) {
        // Keep amounts and labels legible when a light theme is given a dark fill
        // or vice versa. Respect explicit text and name colors.
        var rgb = fill.slice(1).match(/../g).map(function (part) {
            var c = parseInt(part, 16) / 255;
            return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        var light = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 > 0.18;
        ink = ink || (light ? "#101218" : "#ffffff");
        byline = byline || (spotlight && color("namecolor")) || ink;
        set(row, "color", ink);
        set(row + " .donation," + row + " .membership," + row + " .tag", "color", byline);
        set(row + " .quote," + row + " .combo", "color", ink);
        set(row + " .name-pill," + row + " .donation," + row + " .membership", "background", "transparent");
        var opacity = params.get("chatopacity");
        if (/^\d+$/.test(opacity) && +opacity <= 100) {
            fill += ("0" + Math.round(255 * opacity / 100).toString(16)).slice(-2);
        }
        set(row, "background", fill);
    }
    set(text, "color", ink);
    // A card fill normally supplies a uniform text color. Keep Classic's per-viewer hues legible instead.
    var generatedNames = document.body.classList.contains("classic-name-colors");
    var platformNames = document.body.classList.contains("classic-platform-colors");
    if (fill && (generatedNames || platformNames)) {
        set(name, "--classic-lightness", light ? "30%" : "72%");
        set(name, "--classic-neutral", light ? "#101218" : "#fff");
    }
    if (!generatedNames || color("chatname")) {
        set(platformNames ? name + ":not(.platform-name)" : name, "color", byline);
    }
    set(name, "font-size", pixels("chatnamesize", 8, 72));
    if (params.has("chatbold")) set(text, "font-weight", "700");
    var shadow = params.get("chatshadow");
    if (shadow === "off" || shadow === "on") {
        set(name + "," + text, "text-shadow", shadow === "off" ? "none" : "0 1px 3px #000b");
    }
    size(row + " .avatar", pixels("chatavatar", 12, 96));
    size(icon, pixels("chaticonsize", 8, 64));
    if (params.has("chatsquare")) set(row + " .avatar", "border-radius", "0");

    var card = row + ":not(.hidden)";
    set(card, "border-radius", pixels("chatradius", 0, 60));
    set(card, spotlight || preset.indexOf("scene-") === 0 ? "margin-top" : "margin-bottom", pixels("chatgap", 0, 60));
    var padding = pixels("chatpadding", 0, 48);
    if (padding) {
        // Keep the right margin reserved for the companion or seasonal motif.
        set(card, "padding-top", padding);
        set(card, "padding-bottom", padding);
        set(card, "padding-left", padding);
        if (preset.indexOf("art-") !== 0 && !/^(cats|spring|summer|hearts|lunar)$/.test(preset)) {
            set(card, "padding-right", padding);
        }
    }
    var border = pixels("chatborder", 0, 6);
    if (border) set(card, "border", border + " solid " + (color("chatedge") || "#ffffff"));

    var motion = params.get("chatmotion");
    if (motion === "off") {
        set("#message-list-wrapper," + row, "transition", "none");
        set(row + "," + row + " *", "animation", "none");
    } else if (motion === "fast" || motion === "slow") {
        css += "@media (prefers-reduced-motion: no-preference){";
        set("#message-list-wrapper," + card + ":not(.fading)", "transition-duration", motion === "fast" ? "160ms" : "620ms");
        css += "}";
    }
    var galleryPreview = !style && params.get("preview") === "gallery" && !params.has("session");
    if (!style && (css || galleryPreview)) {
        style = document.createElement("style");
        document.head.appendChild(style);
    }
    if (style) style.textContent = css;

    // The gallery can repaint these CSS options without restarting the sample.
    if (galleryPreview) {
        var urlTimer;
        window.previewChatStyle = function (search) {
            applyChatStyle(new URLSearchParams(search), style);
            if (window.adjustMessageWrapperScroll) window.adjustMessageWrapperScroll(true);
            // A picker drag can otherwise exhaust the browser's navigation limit and block Replay.
            clearTimeout(urlTimer);
            urlTimer = setTimeout(function () { history.replaceState(null, "", search); }, 100);
        };
    }
})(new URLSearchParams(location.search));

// Keep the hue of automatic platform colors on pale cards. Frosted glass
// needs darker lettering since a dark scene can show through the card.
function lightChatNameColor(color, limit) {
    if (typeof hexToRgb !== "function" || !/^#[0-9a-f]{6}$/i.test(color)) return color;
    var rgb = hexToRgb(color);
    var brightness = Math.sqrt(0.2126 * rgb.r * rgb.r + 0.7152 * rgb.g * rgb.g + 0.0722 * rgb.b * rgb.b);
    if (brightness <= limit) return color;
    var scale = limit / brightness;
    return rgbToHex(Math.round(rgb.r * scale), Math.round(rgb.g * scale), Math.round(rgb.b * scale));
}

// Bottom-anchored rows can grow after insertion when an image loads or text wraps.
function watchChatOverlaySize(wrapper, adjust) {
    window.addEventListener("resize", adjust);
    wrapper.addEventListener("load", function (event) {
        if (event.target.matches("img.content-img, .text img")) adjust(true);
    }, true);
    // The editor can animate padding, borders and gaps past the first layout.
    if (window.previewChatStyle && window.ResizeObserver) {
        new ResizeObserver(function () { adjust(true); }).observe(wrapper);
    }
}
