// Display filters for pre-styled chat. Run after moderation and before rendering a row.
(function (root) {
    "use strict";

    var params = new URLSearchParams(root.location.search);
    var hideAll = params.has("hideallevents") || params.has("hideevents");
    var eventsOnly = params.has("showonlyevents");
    var requiredText = params.get("showonlyevents");
    if (requiredText) requiredText = requiredText.split(",");
    var events = list("filterevents");
    var eventSources = list("hideeventsfrom");
    var hideCommands = params.has("hidecommands");
    var allowed = list("onlytype", "onlyfrom");
    var hidden = list("hidetype", "hidefrom");

    function list(key, alias) {
        var value = params.get(key) || (alias && params.get(alias)) || "";
        return value.toLowerCase().split(",").map(function (part) { return part.trim(); }).filter(Boolean);
    }

    function hidesEvent(data) {
        if (!data.event) return eventsOnly;
        if (hideAll || (eventSources.length && eventSources.includes(String(data.type || "").toLowerCase()))) return true;
        if (!events.length && !requiredText) return false;

        // Match the Dock's optional showonlyevents text and its event-name or keyword exclusions.
        var text = String(data.textContent || data.chatmessage || "");
        if (requiredText && (!data.chatmessage || requiredText.some(function (word) { return !text.includes(word); }))) return true;
        var name = typeof data.event === "string" ? data.event.trim().toLowerCase() : "";
        text = text.toLowerCase();
        return events.some(function (word) { return name === word || text.includes(word); });
    }

    function hides(data) {
        if (!data) return true;
        if (hideCommands && String(data.chatmessage || "").indexOf("!") === 0) return true;
        if (allowed.length || hidden.length) {
            var type = String(data.type || "").toLowerCase();
            if ((allowed.length && !allowed.includes(type)) || hidden.includes(type)) return true;
        }
        return hidesEvent(data);
    }

    // Spotlight already applies its platform and command filters to counts, replies and speech.
    root.SSNChatFilters = { hides: hides, hidesEvent: hidesEvent };
})(window);
