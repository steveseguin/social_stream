/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Quiet pixel scenes: painted pixel-art places that stay alive, for behind a title, a camera or a break screen.
   The kit is pixelkit.js (the engine) and pixelart.js (painters and moving things); each scene is its own file in
   templates/pixelscenes/ and is fetched only when it is shown. Keep this Chrome 80 friendly and ASCII only.
   To add a scene: write templates/pixelscenes/<id>.js (see dock.js) and add a row to LIST below. */
(function () {
	"use strict";
	var SSO = window.SSO, K = SSO && SSO.kit, PX = SSO && SSO.px;
	if (!SSO || !K || !PX || !SSO.register) { return; }
	// id, name, the one-line subject, three of its colours (for the title screens that put a scene behind their text), tags
	var LIST = [
		["dock", "Morning at the swimming dock", "A swimmer dangles their feet beside a moored rowboat at sunrise", ["364b76", "3e5481", "9b8aad"], ["summer", "nature", "sunrise"]],
		["beach", "Five more minutes", "Waves wash up to your toes while a sandpiper follows the tide", ["2d96bd", "65b3e2", "f2e0ba"], ["summer", "ocean", "nature"]],
		["umbrella", "Under the beach umbrella", "A paperback and a towel in the shade of a beach umbrella", ["6b5c90", "caa68a", "f9edd4"], ["summer", "ocean", "nature"]],
		["episode", "One more episode", "Two people curled up on the couch watching TV on a rainy night", ["181419", "544244", "6b626c"], ["night", "lo-fi", "rain"]],
		["kitchen", "The kitchen window", "A steaming kettle, two cups and rain on the window", ["724f2e", "926a3e", "95a2a0"], ["lo-fi", "rain"]],
		["dugout", "Sunday rain delay", "An empty ballfield seen from a sheltered dugout", ["444c49", "72836f", "999f90"], ["summer", "sports", "rain"]],
		["terminal", "The empty terminal", "Deer graze between the rails of an overgrown station", ["232c29", "5b6754", "acb991"], ["nature"]],
		["zone", "The old exclusion zone", "A heron wades along a flooded road beyond an evacuation gate", ["727c74", "848c82", "c2cabf"], ["nature"]],
		["atrium", "The mall atrium", "Ferns grow through a silent escalator in an abandoned mall", ["5b646a", "87888c", "a0a1a3"], ["nature"]],
		["interchange", "The dead interchange", "An empty freeway above morning fog and meadow grass", ["4a84cb", "a7bf60", "fbfbf8"], ["nature", "fog"]],
		["parking", "Reserved parking", "A sunbather feeds the meter from a lawn chair in a parking space", ["343949", "706d76", "f3dc9f"], ["summer", "fun"]],
		["flamingo", "Lane three", "A sunbather on an inflatable flamingo in a barely large enough kiddie pool", ["3b6338", "67973d", "8ab3df"], ["summer", "fun"]],
		["golf", "The putting green", "Someone naps beside a miniature-golf windmill", ["444a5d", "99b44a", "ebdcad"], ["summer"]],
		["crt", "The CRT repair shop", "A technician tunes an old TV while a tabby sleeps on it", ["232a29", "5c4029", "dacfb4"], ["analog", "lo-fi"]],
		["mill", "The old watermill", "A wooden waterwheel turns in a forest stream", ["1c2419", "416a2b", "dbe3af"], ["nature"]],
		["causeway", "Low tide at the causeway", "A cyclist crosses a stone causeway while an octopus stirs below", ["53575d", "a4b2b6", "f6f6f0"], ["ocean", "nature"]],
		["bakery", "First batch at the bakery", "A customer and a dog wait outside a warm bakery before dawn", ["3b456b", "7484b4", "938fa4"], ["winter"]],
		["lookout", "The fire lookout", "A map lifts in the breeze above a pine valley", ["2a161c", "c45a31", "f2ac6a"], ["nature"]],
		["barge", "The book barge", "A floating bookshop rocks at its mooring", ["535630", "88847b", "a7a296"], ["autumn"]],
		["radio", "The hilltop radio station", "A late-night presenter cues a record above a winding valley road", ["19152d", "332a5d", "704674"], ["night", "music"]],
		["chairlift", "The last chairlift", "An empty ski chair passes overhead while a fox crosses the snow", ["152a32", "aeb2bf", "e7e4ee"], ["winter", "snow", "nature"]]
	];
	// A scene's file is fetched the first time it is wanted; if it cannot be had the host takes the scene's main colour.
	function begin(id, host, o, colour) {
		var live = null, gone = false, drop = null;
		drop = PX.need(id, function (def) {
			if (!gone) { live = PX.start(def, host, { speed: o.speed, life: o.life, puppy: o.puppy }); }
		}, function () {
			if (!gone) { host.style.background = "#" + colour; }
		});
		return { stop: function () { gone = true; if (drop) { drop(); drop = null; } if (live) { live.stop(); live = null; } } };
	}
	LIST.forEach(function (s) {
		K.addEngine({ id: "px-" + s[0], label: "Pixel art: " + s[1], colors: s[3], start: function (host, o) { return begin(s[0], host, o || {}, s[3][0]); } });
	});
	SSO.register({
		id: "pixelscenes",
		name: "Quiet pixel scenes",
		category: "worlds",
		description: "Calm pixel-art places that keep gently moving, to sit behind a title, a camera or a break screen for as long as you like: a swimming dock at sunrise, a rainy kitchen window, an overgrown station, a bakery before dawn and more. Each is painted at 480 by 270 and fills any shape of source, tall ones included.",
		size: [1920, 1080],
		sizeFor: function (c, thumb) { return thumb ? [960, 540] : [1920, 1080]; },
		fields: [
			{ key: "scene", label: "Scene", type: "select", group: "Scene", default: LIST[0][0], options: LIST.map(function (s) { return [s[0], s[1]]; }) },
			{ key: "life", label: "How much is moving (birds, ripples, weather)", type: "range", group: "Motion", default: 1, min: 0, max: 2, step: 0.1 },
			{ key: "speed", label: "Animation speed (0 = a still picture)", type: "range", group: "Motion", default: 1, min: 0, max: 2, step: 0.1 }
		],
		presets: LIST.map(function (s) { return { name: s[1], tags: ["pixel-art", "cozy", "retro"].concat(s[4] || []), values: { scene: s[0] } }; }),
		render: function (root, c, ctx) {
			var host = document.createElement("div"), ok = false, i;
			host.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;background:#000;";
			root.appendChild(host);
			for (i = 0; i < LIST.length; i++) { if (LIST[i][0] === c.scene) { ok = true; } }
			var options = { speed: c.speed, life: c.life };
			if (c.scene === "flamingo" && c.wake) {
				options.puppy = { drink: false };
				SSO.petEvents.bind(root, c, ctx, function () { options.puppy.drink = true; });
			}
			SSO.startEngine("px-" + (ok ? c.scene : LIST[0][0]), host, options);
		}
	});
})();
