"use strict";

var chatOverlayFonts = [
    "Archivo Black", "Atkinson Hyperlegible", "Bebas Neue", "Comic Neue", "Fredoka",
    "JetBrains Mono", "Lato", "Lora", "Merienda", "Montserrat", "Nunito", "Open Sans",
    "Oswald", "Poppins", "Press Start 2P", "Quicksand", "Roboto", "Roboto Condensed",
    "Roboto Mono", "Rubik", "Source Code Pro", "Source Serif 4", "Space Grotesk"
];

function populateOverlayFonts(select, picks) {
    var group = picks.join(",");
    if (select.dataset.picks === group) return;
    var value = select.value;
    var recommended = select.querySelector("optgroup");
    var others = select.querySelector("optgroup:last-of-type");
    recommended.textContent = "";
    others.textContent = "";
    picks.forEach(function (name) { recommended.appendChild(new Option(name, name)); });
    chatOverlayFonts.forEach(function (name) {
        if (picks.indexOf(name) !== -1) return;
        var label = name === "Press Start 2P" ? "Press Start 2P (pixel)" : name === "Archivo Black" ? "Archivo Black (heavy)" : name;
        others.appendChild(new Option(label, name));
    });
    if (value) select.value = value;
    select.dataset.picks = group;
}

// The numeric input remains the stored value for presets and custom sizes.
function setupOverlaySizeMenu(select, input, save) {
    select.add(new Option("Theme default", ""));
    select.add(new Option("Small (14 px)", "14"));
    select.add(new Option("Medium (18 px)", "18"));
    select.add(new Option("Large (24 px)", "24"));
    select.add(new Option("Extra large (32 px)", "32"));
    select.add(new Option("Custom...", "custom"));
    select.onchange = function () {
        setCustomSizeVisible(input, select.value === "custom");
        if (select.value === "custom") {
            input.focus();
            input.select();
        } else {
            input.value = select.value;
            save(input);
        }
    };
    syncOverlaySizeMenu(select, input);
}

function setCustomSizeVisible(input, visible) {
    input.parentElement.hidden = !visible;
    input.parentElement.classList.toggle("hidden", !visible);
}

function syncOverlaySizeMenu(select, input) {
    if (select.value === "custom" || !select.options.length) return;
    select.value = input.value;
    if (select.selectedIndex < 0) select.value = "custom";
    setCustomSizeVisible(input, select.value === "custom");
}

function applyChatOverlayFont(family, target) {
    if (!family) return;
    // Keep custom local font stacks working in Spotlight Chat.
    if (chatOverlayFonts.indexOf(family) !== -1) {
        var href = "https://fonts.googleapis.com/css2?family=" + family.replace(/ /g, "+") + ":wght@400;500;600;700&display=swap";
        if (!document.querySelector('link[href="' + href + '"]')) {
            var link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = href;
            document.head.appendChild(link);
        }
        family = '"' + family + '"';
    }
    (target || document.body).style.fontFamily = family + ", sans-serif";
}
