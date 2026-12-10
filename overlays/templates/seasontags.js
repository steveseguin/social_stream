/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Loaded last. Adds the season / celebration vibe tags to presets that were written before those filters existed,
   so "Winter" or "Autumn" in the gallery shows the older snowy and leafy styles next to the new ones.
   Rules look at the overlay type, the style name and the look it picks; presets that already carry a tag keep it. */
(function () {
	"use strict";
	if (!window.SSO || !SSO.list) { return; }

	var RULES = [
		["winter", /\b(snow\w*|winter\w*|frost(?!ed glass)\w*|blizzard|icicles?|skating|north pole|gingerbread|sleigh|christmas)\b/],
		["autumn", /\b(autumn|leaves|harvest|maple|thanksgiving|pumpkins?)\b/],
		["spring", /\b(spring|sakura|petals?|blossoms?|tulips?|easter)\b/],
		["summer", /\b(summer|beach|tropical|palms?|ocean sunset|vacation|surf|poolside)\b/],
		["celebrate", /\b(confetti|fireworks?|streamers|making it rain|gold coins|bills|celebrat\w*|winner|jackpot)\b/]
	];
	// Value keys that name a look (decoration kind, background engine, frame style...), not free text typed by the user.
	var LOOK_KEYS = ["kind", "engine", "backdrop", "decor", "scene", "style", "theme", "deco"];

	// A background and a break screen can use the same artwork under different preset names.
	var scenery = {
		nebula: "space", warp: "space", galaxy: "space", sunset: "ocean nature sunset", citydrive: "city night",
		fireflies: "nature night", jellyfish: "ocean", reef: "ocean", halloween: "night",
		christmas: "snow night", christmasday: "snow", christmasdusk: "snow sunset", snownight: "snow night",
		xmasvillage: "snow night", snowmeadow: "snow nature", frozenpond: "snow nature", frostwindow: "snow",
		springpark: "nature", beachday: "ocean nature", tropicsunset: "ocean nature sunset", harvest: "nature",
		springrain: "rain nature", poolnight: "night", autumnpath: "fog nature", eastermeadow: "nature",
		snowmaze: "snow nature", "splat-galaxy": "space", "splat-reef": "ocean", "splat-moon": "night", "splat-campfire": "night",
		"city-neon": "city", "city-sunset": "city", "city-rain": "city", "city-rooftop": "city",
		"city-pixel": "city", "city-harbor": "city ocean",
		"wild-valley": "nature fog", "wild-cloudsea": "nature", "wild-storm": "nature rain", "wild-dunes": "nature",
		"hab-forest": "nature", "hab-koi": "nature", "hab-lava": "nature", "hab-planetrise": "space",
		"tiny-skihill": "snow nature", "tiny-harbor": "ocean", "tiny-antfarm": "nature", "tiny-junction": "city",
		"bit-forest": "nature", "bit-city": "city", "bit-desert": "nature", "stack-market": "city"
	};

	SSO.list().forEach(function (def) {
		(def.presets || []).forEach(function (preset) {
			var values = preset.values || {};
			var text = (def.id + " " + preset.name + " " + LOOK_KEYS.map(function (k) { return values[k] == null ? "" : values[k]; }).join(" ")).toLowerCase();
			var tags = preset.tags = (preset.tags || []).slice();
			var scene = def.id === "backdrop" ? values.engine : def.id === "screen" ? values.backdrop : "";
			if (typeof scenery[scene] === "string") scenery[scene].split(" ").forEach(function (tag) {
				if (tags.indexOf(tag) === -1) tags.push(tag);
			});
			if (tags.indexOf("christmas") !== -1 && tags.indexOf("winter") === -1) { tags.push("winter"); }
			if (tags.indexOf("newyear") !== -1 && tags.indexOf("celebrate") === -1) { tags.push("celebrate"); }
			RULES.forEach(function (rule) {
				if (tags.indexOf(rule[0]) === -1 && rule[1].test(text)) { tags.push(rule[0]); }
			});
		});
	});
})();
