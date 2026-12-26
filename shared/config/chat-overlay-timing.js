"use strict";

function initializeChatOverlayShowtime(settings) {
	if (!settings.showtime || typeof settings.showtime !== "object" || Array.isArray(settings.showtime)) settings.showtime = {};
	const timing = settings.showtime;
	if ("numbersetting30" in timing) return;

	// A saved overlay toggle already uses the overlay's own default duration.
	if ("param30" in timing) {
		timing.numbersetting30 = 30000;
		return;
	}

	// Older overlays inherited the Dock timing. An absent toggle means off.
	if (timing.param1) timing.param30 = true;
	timing.numbersetting30 = timing.numbersetting !== undefined ? timing.numbersetting : 30000;
}
