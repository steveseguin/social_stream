// Overlay-local username colors. Keep platform choices out of the shared chat payload.
var SSNNameColors = (function () {
    "use strict";

    function read(value) {
        var rules = Object.create(null);
        if (value) value.split(",").forEach(function (item) {
            var match = /^([a-z0-9][a-z0-9_-]*):(all|missing|[0-9a-f]{6})$/i.exec(item.trim());
            if (match) rules[match[1].toLowerCase()] = match[2].toLowerCase();
        });
        return rules;
    }

    // Only the hue matters for the key. Grays have no hue.
    function allowedHues(avoid) {
        var excluded = [];
        if (avoid) avoid.split(",", 12).forEach(function (value) {
            var hex = value.trim().replace(/^#/, "");
            if (!/^[0-9a-f]{6}$/i.test(hex)) return;
            var rgb = parseInt(hex, 16);
            var r = rgb >> 16, g = (rgb >> 8) & 255, b = rgb & 255;
            var max = Math.max(r, g, b);
            var range = max - Math.min(r, g, b);
            if (!range) return;
            var hue = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range;
            excluded.push((hue * 60 + 360) % 360);
        });
        if (!excluded.length) return null;
        var hues = [];
        for (var hue = 0; hue < 360; hue++) {
            var allowed = excluded.every(function (key) {
                var distance = Math.abs(hue - key);
                return Math.min(distance, 360 - distance) > 45;
            });
            if (allowed) hues.push(hue);
        }
        return hues;
    }

    // Keep Classic's viewer assignments stable, including across reloads.
    function viewerColor(data, hues) {
        if (hues && !hues.length) return "var(--classic-neutral, #fff)";
        var id = String(data.userid || data.username || data.chatname).toLowerCase();
        var hash = 0;
        for (var i = 0; i < id.length; i++) hash = (Math.imul(hash, 31) + id.charCodeAt(i)) | 0;
        var index = (Math.imul(hash, 2654435761) >>> 0) % (hues ? hues.length : 360);
        var hue = hues ? hues[index] : index;
        return "hsl(" + hue + ", 90%, var(--classic-lightness, 72%))";
    }

    return { read: read, allowedHues: allowedHues, viewerColor: viewerColor };
})();
