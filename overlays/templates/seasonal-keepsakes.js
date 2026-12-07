/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	function register(id, name, size, description, major, goal, samples, tags) {
		SSO.register({
			id: id, name: name, size: size, category: "rewards", galleryInput: "donations", description: description,
			keepsakeSamples: samples,
			fields: SSO.arcade.roomFields.concat([
				{ key: "major", label: major, type: "number", group: "Gifts", default: 20, min: 0.01, max: 1000000, step: 0.01, help: "One supporter's gifts add up over the last 14 hours." },
				{ key: "subvalue", label: "Unpriced sub value (USD)", type: "number", group: "Gifts", default: 5, min: 0, max: 10000, step: 0.01 },
				{ key: "goalby", label: goal, type: "select", group: "Stream goal", default: "count", options: [["count","Number of contributions"],["amount","Total value in USD"]] },
				{ key: "gifts", label: "Expected contributions", type: "number", group: "Stream goal", default: 21, min: 1, max: 10000, step: 1, show: { goalby: "count" } },
				{ key: "dollars", label: "Expected total (USD)", type: "number", group: "Stream goal", default: 150, min: 0.01, max: 1000000, step: 0.01, show: { goalby: "amount" } },
				{ key: "corner", label: "Corner", type: "select", group: "Placement", default: "left", options: [["left","Bottom left"],["right","Bottom right"]] }
			]),
			presets: [{name: name, tags: tags, thumbnail: "scenery/seasonal-keepsakes/" + id + "-preview.webp?v=2", values: {}}],
			libs: ["shared/session-stats.js?v=499180daac", "currency.js", "overlays/templates/support-display.js?v=908ac99702", "overlays/scenery/seasonal-keepsakes/paint.js?v=c5dc349d92"],
			render: function (root, cfg, ctx) {
				SSO.renderSupportDisplay(root, cfg, ctx, id, function (host, config, rows) {
					return SSO.seasonalKeepsake(host, config, rows, id);
				});
			}
		});
	}
	register("gingerbreadlane", "Gingerbread Lane", [460, 202],
		"A gingerbread courier delivers gifts to each supporter's cottage. Return gifts add candy, larger gifts build clock towers, and the street opens a carousel at goal.",
		"Clock tower from (USD)", "Open the carousel by", [["small","Open a cottage"],["return","Deliver more candy"],["parcel","Build a clock tower"],["full","Open the carousel"],["empty","Empty street"]], ["christmas","cozy","bakery"]);
	register("midnightatlas", "Midnight Atlas", [280, 368],
		"Each supporter lights a star. Seven supporters reveal an engraved sky figure. Return gifts brighten their stars, and the stream goal sets off fireworks.",
		"Nova from (USD)", "Set off fireworks by", [["small","Light a star"],["return","Brighten the same star"],["parcel","Light a nova"],["chart","Complete a constellation"],["full","Celebrate the goal"],["empty","Clear sky"]], ["new year","stars","winter"]);
})();
