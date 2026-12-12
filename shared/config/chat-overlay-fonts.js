"use strict";

var chatOverlayFonts = [
    "Archivo Black", "Atkinson Hyperlegible", "Bebas Neue", "Comic Neue", "Fredoka",
    "JetBrains Mono", "Lato", "Lora", "Merienda", "Montserrat", "Nunito", "Open Sans",
    "Oswald", "Poppins", "Press Start 2P", "Quicksand", "Roboto", "Roboto Condensed",
    "Roboto Mono", "Rubik", "Source Code Pro", "Source Serif 4", "Space Grotesk"
];

function applyChatOverlayFont(family) {
    if (!family) return;
    // Keep custom local font stacks working in Spotlight Chat.
    if (chatOverlayFonts.indexOf(family) !== -1) {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=" + family.replace(/ /g, "+") + ":wght@400;500;600;700&display=swap";
        document.head.appendChild(link);
        family = '"' + family + '"';
    }
    document.body.style.fontFamily = family + ", sans-serif";
}
