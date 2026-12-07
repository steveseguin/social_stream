/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* A Christmas tree decorated by the stream's paid support. */
(function () {
	"use strict";
	SSO.register({
		id: "givingtree", name: "The Giving Tree", category: "rewards", galleryInput: "donations", size: [360, 448],
		description: "Viewers decorate a Christmas tree with tips, cheers, subs and gifts. Each gift carries a name for 14 hours. Reach the stream goal to light the star.",
		fields: SSO.arcade.roomFields.concat([
			{ key: "locket", label: "Portrait locket from (USD)", type: "number", default: 5, min: 0.01, max: 1000000, step: 0.01, group: "Decorations" },
			{ key: "parcel", label: "Wrapped present from (USD)", type: "number", default: 25, min: 0.01, max: 1000000, step: 0.01, group: "Decorations", help: "Smaller gifts hang glass baubles. Presents also hang a locket." },
			{ key: "subvalue", label: "Unpriced sub value (USD)", type: "number", default: 5, min: 0, max: 10000, step: 0.01, group: "Decorations", help: "Applies per subscription or gifted sub when the source supplies no price." },
			{ key: "avatars", label: "Show avatars in lockets", type: "bool", default: true, group: "Decorations" },
			{ key: "goalby", label: "Light the star by", type: "select", default: "count", options: [["count","Number of contributions"],["amount","Total value in USD"]], group: "Stream goal" },
			{ key: "gifts", label: "Expected contributions", type: "number", default: 30, min: 1, max: 10000, step: 1, show: { goalby: "count" }, group: "Stream goal", help: "A bundle of gifted subs counts as one contribution." },
			{ key: "dollars", label: "Expected total (USD)", type: "number", default: 150, min: 0.01, max: 1000000, step: 0.01, show: { goalby: "amount" }, group: "Stream goal" },
			{ key: "corner", label: "Corner", type: "select", default: "left", options: [["left","Bottom left"],["right","Bottom right"]], group: "Placement" }
		]),
		presets: [{ name: "The Giving Tree", tags: ["christmas", "cozy", "festive"], values: {} }],
		libs: ["shared/session-stats.js?v=499180daac", "currency.js", "overlays/templates/support-display.js?v=908ac99702", "overlays/scenery/giving-tree/paint.js?v=4414456dee"], render: function (root, cfg, ctx) { SSO.renderSupportDisplay(root, cfg, ctx, "givingtree", SSO.givingTreeScene); }
	});
})();
