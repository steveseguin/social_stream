/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Photo backgrounds and transparent foregrounds share the gallery, editor and OBS viewer. */
(function () {
	"use strict";
	var backgrounds = [
		["bay-window", "Snowy bay window", "winter cozy snow"],
		["rainy-loft-office", "Rainy loft office", "office city cozy rain"],
		["basement-arcade", "Basement arcade", "gaming retro"],
		["attic-reading-nook", "Attic reading nook", "cozy library"],
		["stadium-press-box", "Stadium press box", "sports broadcast"],
		["starship-lounge", "Starship observation lounge", "sci-fi space retro"],
		["walnut-office", "Walnut hillside office", "office elegant"],
		["late-night-radio", "Late-night radio booth", "studio music retro"],
		["retro-console-den", "Retro console den", "gaming retro"],
		["pool-table-garage", "Garage pool room", "gaming retro"],
		["lakeside-cabin", "Cedar lakeside cabin", "cozy summer outdoors nature"],
		["midnight-cafe", "Midnight cafe booth", "cozy city night rain"],
		["esports-presenter", "Esports presenter booth", "gaming sports broadcast"],
		["esports-desk", "Esports commentary desk", "gaming sports broadcast"],
		["drummers-stage", "Drummer's view of the main stage", "music concert stage"],
		["backstage-soundcheck", "Backstage at soundcheck", "music concert stage"],
		["producer-studio", "Analog producer's studio", "studio music retro"],
		["painters-loft", "Sunlit painter's loft", "creative studio"],
		["electronics-bench", "Electronics workbench", "creative studio retro"],
		["mechanics-garage", "After hours at the garage", "creative workshop retro"],
		["candlelit-tavern", "Candlelit stone tavern", "fantasy cozy"],
		["wizards-study", "The wizard's study", "fantasy library"],
		["copper-griffin", "The Copper Griffin taproom", "tabletop fantasy rpg dnd cozy"],
		["moonvault", "Moonvault observatory", "tabletop fantasy rpg dnd space"],
		["underwater-station", "Underwater research station", "sci-fi ocean"],
		["blue-hour-rooftop", "Blue hour on the rooftop", "outdoors city"],
		["lakeside-campfire", "Campfire by the lake", "outdoors summer nature"],
		["storm-porch", "Thunderstorm on the porch", "outdoors summer cozy rain nature"],
		["fireside-holiday", "Fireside Christmas", "christmas cozy fireplace"],
		["bookstore-street", "Rainy winter bookstore", "winter rain city"],
		["morning-cafe", "Morning cafe", "cozy"],
		["alpine-lake", "Alpine lake at sunrise", "summer sunrise nature"],
		["rooftop-clouds", "Clouds over the rooftops", "summer city"],
		["christmas-puppy", "Christmas with a sleeping puppy", "christmas cute"],
		["blue-mountain", "Blue Mountain chalet", "winter cozy snow"],
		["winter-square", "Blue-lit winter square", "winter city"],
		["heartland-sunset", "Heartland winter sunset", "winter sunset nature"],
		["moonlit-canyon", "Moonlit winter canyon", "winter night nature"],
		["pumpkin-path", "Autumn pumpkin path", "autumn"],
		["moonlit-coyote", "Coyote in the moonlight", "autumn night nature"],
		["milkweed-twilight", "Milkweed at twilight", "autumn"],
		["prism-nook", "Sunlit prism reading nook", "cozy"],
		["quiet-horizon", "Quiet horizon", "simple"],
		["winter-evening", "Moonlit winter hillside", "winter night nature"],
		["yule-lodge", "Christmas at the snow lodge", "christmas cozy winter fireplace snow cabin"],
		["peppermint-morning", "Farmhouse Christmas morning", "christmas cozy winter fireplace morning snow"],
		["noel-library", "Christmas Eve in the library", "christmas cozy winter fireplace library bokeh"],
		["city-christmas", "Christmas above the city", "christmas cozy winter fireplace city bokeh snow night"]
	];
	var frames = [
		["snowy-porch-frame", "Snowy porch frame", "winter"],
		["winter-home-frame", "Winter home frame", "winter cozy"],
		["holiday-frame", "Holiday frame", "christmas"]
	];

	function photoURL(id, thumbnail) {
		var file = id === "morning-cafe" ? "morning-cafe-clear" : id;
		return (thumbnail ? "photos/thumbs/" : "photos/") + file + ".webp";
	}
	function picture(url) {
		return '<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none"/>';
	}
	function christmasLights(seconds) {
		var bulbs = [[328,212],[115,55],[245,248],[378,160],[1278,225],[1500,78],[1300,285],[1395,265],[1168,400],[585,272],[412,235],[65,190]];
		var lights = '<defs><radialGradient id="bulb"><stop stop-color="#fff5ce"/><stop offset=".22" stop-color="#ffdb86" stop-opacity=".85"/><stop offset="1" stop-color="#ffa830" stop-opacity="0"/></radialGradient></defs>';
		bulbs.forEach(function (p, i) {
			lights += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="15" fill="url(#bulb)">' +
				'<animate attributeName="opacity" values=".12;1;.12" dur="' + (1.35 + i % 4 * .23) + 's" begin="-' + (i * .37) + 's" repeatCount="indefinite"/></circle>';
		});
		return '<g opacity="0">' + lights + '<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.14;.8;1" dur="' + seconds + 's" fill="freeze"/></g>';
	}

	// Move a second copy of the actual sky or reflections, feathering it into the still photograph.
	function movingDetail(url, kind) {
		var sky = kind === "sky";
		var fade = sky ? '<stop offset=".52" stop-color="white"/><stop offset=".66" stop-color="black"/>' :
			'<stop offset=".62" stop-color="black"/><stop offset=".78" stop-color="white"/>';
		var mask = kind === "street" ? picture(photoURL("bookstore-reflections")) : '<rect width="1600" height="900" fill="url(#detail-fade)"/>';
		var distance = sky ? 18 : 3;
		return '<defs><linearGradient id="detail-fade" x2="0" y2="1">' + fade + '</linearGradient>' +
			'<mask id="detail" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">' + mask + '</mask></defs>' +
			'<g mask="url(#detail)"><g><animateTransform attributeName="transform" type="translate" values="0 0;' + distance +
			' 0;0 0" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="' + (sky ? 40 : 5.8) + 's" repeatCount="indefinite"/>' +
			'<image href="' + url + '" x="-' + distance + '" width="' + (1600 + distance * 2) + '" height="900" preserveAspectRatio="none"/></g></g>';
	}
	var motion = {
		"bookstore-street": function (url) { return movingDetail(url, "street"); },
		"alpine-lake": function (url) { return movingDetail(url, "lake"); },
		"rooftop-clouds": function (url) { return movingDetail(url, "sky"); }
	};

	if (SSO.photoRoomMotion) { Object.assign(motion, SSO.photoRoomMotion()); }

	// The same scene can sit behind a camera or a break-screen caption.
	function roomFields(key, group) {
		var rooms = SSO.christmasRooms;
		var show = { motion: true }, snowy = { motion: true }, still = {};
		show[key] = still[key] = rooms;
		snowy[key] = rooms.filter(function (id) { return id !== "noel-library"; });
		var fields = [
			{ key: "fireheight", label: "Flames", group: group, type: "select", default: "1", show: show,
				options: [["0", "Embers only"], ["0.72", "Low"], ["1", "Natural"], ["1.18", "Tall"]] },
			{ key: "treelights", label: "Tree lights", group: group, type: "select", default: "auto", show: show,
				options: [["auto", "Scene default"], ["steady", "Steady"], ["twinkle", "Soft twinkle"], ["blink", "Blinking"]] },
			{ key: "snow", label: "Falling snow", group: group, type: "bool", default: true, show: snowy }
		];
		if (key === "scene") {
			fields.push({ key: "speed", label: "Animation speed", group: group, type: "range", default: 1, min: 0.1, max: 4, step: 0.1, show: show });
		}
		fields.push({ key: "roomblur", label: "Background blur", group: group, type: "range", default: 0, min: 0, max: 10, step: 0.5, show: still });
		return fields;
	}

	function register(list, frame) {
		var fields = [{ key: "scene", label: frame ? "Frame" : "Photo", type: "select", group: "Photo", default: list[0][0],
			options: list.map(function (item) { return [item[0], item[1]]; }) }];
		if (!frame) {
			fields.push({ key: "motion", label: "Motion", type: "bool", group: "Photo", default: true, show: { scene: Object.keys(motion) } });
			if (SSO.christmasRooms) { fields = fields.concat(roomFields("scene", "Photo")); }
			fields.push({ key: "playrain", label: "Play rain with reduced motion", type: "bool", group: "Photo", default: true, show: { scene: "rainy-loft-office", motion: true } });
			fields.push({ key: "length", label: "Alert twinkle (seconds)", type: "number", group: "Photo", default: 4, min: 2, max: 15, step: 1, show: { scene: "fireside-holiday" } });
		}
		SSO.register({
			id: frame ? "photoframe" : "photo", category: "photos", name: frame ? "Photo foreground frame" : "Photo background",
			description: frame ? "Place this transparent frame above your camera or gameplay in OBS." : "Place the photo behind your camera, chat or starting screen in OBS.",
			size: [1920, 1080], fields: fields, photoURL: photoURL,
			presets: list.map(function (item) {
				return { name: item[1], tags: item[2].split(" "), thumbnail: photoURL(item[0], true), values: { scene: item[0] } };
			}),
			render: function (root, cfg, ctx) {
				var url = photoURL(cfg.scene);
				var twinkle = cfg.scene === "fireside-holiday" && ctx.hosted;
				var reduced;
				if (twinkle || (cfg.scene === "rainy-loft-office" && cfg.motion && !cfg.playrain)) {
					reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
				}
				var stopClip;
				function draw() {
					if (stopClip) { stopClip(); stopClip = null; }
					var layers = twinkle ? "" : picture(url);
					// The lights are played on stream for a follow, where the desktop setting is the operator's own.
					// The rain keeps its switch: "Play rain with reduced motion" off is a choice made for that setting.
					if (!reduced || !reduced.matches || (twinkle && SSO.onStream())) {
						if (twinkle) { layers = christmasLights(cfg.length); }
						else if (cfg.motion && motion[cfg.scene]) { layers += motion[cfg.scene](url); }
					}
					root.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 1600 900" aria-hidden="true">' +
						'<svg width="1600" height="900" overflow="hidden">' + layers + '</svg></svg>';
					var host = root;
					if (cfg.roomblur && SSO.christmasRooms && SSO.christmasRooms.indexOf(cfg.scene) >= 0) {
						host = document.createElement("div");
						host.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%";
						host.appendChild(root.firstChild);
						root.appendChild(host);
						SSO.blurPhotoRoom(host, cfg.roomblur);
					}
					if (SSO.photoRoomLayers) { SSO.photoRoomLayers(host, cfg); }
					var clip = root.querySelector("video[data-scene-clip]");
					if (clip) {
						stopClip = window.loadSceneClip(clip, clip.dataset.sceneClip, function () {
							var playing = clip.play();
							if (playing) playing.catch(function () {});
						});
					}
				}
				draw();
				if (reduced) reduced.addListener(draw);
				if (reduced || stopClip) {
					SSO.onCleanup(root, function () {
						if (reduced) reduced.removeListener(draw);
						if (stopClip) stopClip();
					});
				}
			}
		});
	}
	register(backgrounds, false);
	register(frames, true);
	var screen = SSO.get("screen");
	if (screen && SSO.christmasRooms) {
		var index = screen.fields.findIndex(function (field) { return field.key === "motion"; });
		screen.fields.splice.apply(screen.fields, [index + 1, 0].concat(roomFields("backdrop", "Background")));
	}
})();
