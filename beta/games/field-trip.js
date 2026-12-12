/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Use the Studio game in place, including in an offline preview or a game rotation.
(function () {
	"use strict";
	var def = SSO.get(document.currentScript.dataset.game);
	var params = new URLSearchParams(location.search);
	var ctx = {params:params, preview:params.has("demo") || params.has("preview")};
	var cfg = SSO.readConfig(def);
	SSO.loadScripts(def.libs, function () {
		def.render(document.body, cfg, ctx);
	});
})();
