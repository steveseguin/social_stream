/* Photo backgrounds and transparent foregrounds share the gallery, editor and OBS viewer. */
(function () {
	"use strict";
	var backgrounds = [
		["bay-window", "Snowy bay window", "winter cozy"],
		["rainy-loft-office", "Rainy loft office", "office city cozy"],
		["basement-arcade", "Basement arcade", "gaming retro"],
		["attic-reading-nook", "Attic reading nook", "cozy library"],
		["stadium-press-box", "Stadium press box", "sports broadcast"],
		["starship-lounge", "Starship observation lounge", "sci-fi space retro"],
		["walnut-office", "Walnut hillside office", "office elegant"],
		["late-night-radio", "Late-night radio booth", "studio music retro"],
		["retro-console-den", "Retro console den", "gaming retro"],
		["pool-table-garage", "Garage pool room", "gaming retro"],
		["lakeside-cabin", "Cedar lakeside cabin", "cozy summer outdoors"],
		["midnight-cafe", "Midnight cafe booth", "cozy city"],
		["esports-desk", "Esports commentary desk", "gaming sports broadcast"],
		["drummers-stage", "Drummer's view of the main stage", "music concert stage"],
		["backstage-soundcheck", "Backstage at soundcheck", "music concert stage"],
		["producer-studio", "Analog producer's studio", "studio music retro"],
		["painters-loft", "Sunlit painter's loft", "creative studio"],
		["electronics-bench", "Electronics workbench", "creative studio retro"],
		["mechanics-garage", "After hours at the garage", "creative workshop retro"],
		["candlelit-tavern", "Candlelit stone tavern", "fantasy cozy"],
		["wizards-study", "The wizard's study", "fantasy library"],
		["underwater-station", "Underwater research station", "sci-fi ocean"],
		["blue-hour-rooftop", "Blue hour on the rooftop", "outdoors city"],
		["lakeside-campfire", "Campfire by the lake", "outdoors summer"],
		["storm-porch", "Thunderstorm on the porch", "outdoors summer cozy"],
		["fireside-holiday", "Fireside Christmas", "christmas cozy"],
		["bookstore-street", "Rainy winter bookstore", "winter"],
		["morning-cafe", "Morning cafe", "cozy"],
		["alpine-lake", "Alpine lake at sunrise", "summer"],
		["rooftop-clouds", "Clouds over the rooftops", "summer"],
		["christmas-puppy", "Christmas with a sleeping puppy", "christmas cute"],
		["blue-mountain", "Blue Mountain chalet", "winter cozy"],
		["winter-square", "Blue-lit winter square", "winter"],
		["heartland-sunset", "Heartland winter sunset", "winter"],
		["moonlit-canyon", "Moonlit winter canyon", "winter"],
		["pumpkin-path", "Autumn pumpkin path", "autumn"],
		["moonlit-coyote", "Coyote in the moonlight", "autumn"],
		["milkweed-twilight", "Milkweed at twilight", "autumn"],
		["prism-nook", "Sunlit prism reading nook", "cozy"],
		["quiet-horizon", "Quiet horizon", "simple"],
		["winter-evening", "Moonlit winter hillside", "winter"]
	];
	var frames = [
		["snowy-porch-frame", "Snowy porch frame", "winter"],
		["winter-home-frame", "Winter home frame", "winter cozy"],
		["holiday-frame", "Holiday frame", "christmas"]
	];

	function photoURL(id) { return "photos/" + id + ".webp"; }
	function picture(url) {
		return '<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none"/>';
	}
	function snow() {
		var flakes = "";
		for (var i = 0; i < 64; i++) {
			var radius = 1.3 + (i % 5) * 0.45;
			var duration = 19 / radius;
			flakes += '<circle cx="' + (i * 397 % 1600) + '" r="' + radius + '" fill="#eef7ff" opacity=".72">' +
				'<animateTransform attributeName="transform" type="translate" values="0 -8;14 443;38 910" dur="' +
				duration + 's" begin="-' + (i * 0.618 % 1) * duration + 's" repeatCount="indefinite"/></circle>';
		}
		return '<defs><mask id="glass" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">' + picture(photoURL("bay-window-glass")) + '</mask></defs><g mask="url(#glass)">' + flakes + '</g>';
	}

	function firelight() {
		return '<defs><mask id="hearth">' + picture(photoURL("fireside-glow")) + '</mask></defs>' +
			'<rect width="1600" height="900" fill="#ffc278" mask="url(#hearth)">' +
			'<animate attributeName="opacity" values=".05;.21;.13;.28;.09;.16;.05" dur="2.7s" repeatCount="indefinite"/></rect>';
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

	function steam(x, y, scale) {
		var wisps = "";
		for (var i = 0; i < 3; i++) {
			wisps += '<path d="M' + (382 + i * 7) + ' 570 q-9 -16 2 -34 t-3 -32" fill="none" stroke="#f3e5d5" stroke-width="5" stroke-linecap="round">' +
				'<animate attributeName="opacity" values="0;.38;.16;0" dur="4.8s" begin="-' + i * 1.6 + 's" repeatCount="indefinite"/>' +
				'<animateTransform attributeName="transform" type="translate" values="0 0;4 -14;-1 -38" dur="4.8s" begin="-' + i * 1.6 + 's" repeatCount="indefinite"/></path>';
		}
		return '<defs><filter id="soft-steam" x="-100%" y="-50%" width="300%" height="200%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><g transform="translate(' + x + ' ' + y + ') scale(' + scale + ') translate(-382 -570)"><g filter="url(#soft-steam)">' + wisps + '</g></g>';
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
		"bay-window": snow,
		"fireside-holiday": firelight,
		"bookstore-street": function (url) { return movingDetail(url, "street"); },
		"morning-cafe": function () { return steam(382, 570, 1); },
		"alpine-lake": function (url) { return movingDetail(url, "lake"); },
		"rooftop-clouds": function (url) { return movingDetail(url, "sky"); }
	};

	if (SSO.photoRoomMotion) { Object.assign(motion, SSO.photoRoomMotion(steam)); }

	function register(list, frame) {
		var fields = [{ key: "scene", label: frame ? "Frame" : "Photo", type: "select", group: "Photo", default: list[0][0],
			options: list.map(function (item) { return [item[0], item[1]]; }) }];
		if (!frame) {
			fields.push({ key: "motion", label: "Motion", type: "bool", group: "Photo", default: true, show: { scene: Object.keys(motion) } });
			fields.push({ key: "length", label: "Alert twinkle (seconds)", type: "number", group: "Photo", default: 4, min: 2, max: 15, step: 1, show: { scene: "fireside-holiday" } });
		}
		SSO.register({
			id: frame ? "photoframe" : "photo", category: "photos", name: frame ? "Photo foreground frame" : "Photo background",
			description: frame ? "Place this transparent frame above your camera or gameplay in OBS." : "Place the photo behind your camera, chat or starting screen in OBS.",
			size: [1920, 1080], fields: fields, photoURL: photoURL,
			presets: list.map(function (item) {
				return { name: item[1], tags: item[2].split(" "), thumbnail: "photos/thumbs/" + item[0] + ".webp", values: { scene: item[0] } };
			}),
			render: function (root, cfg, ctx) {
				var url = photoURL(cfg.scene);
				var twinkle = cfg.scene === "fireside-holiday" && ctx.hosted;
				var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
				function draw() {
					var layers = twinkle ? "" : picture(url);
					if (!reduced.matches) {
						if (twinkle) { layers = christmasLights(cfg.length); }
						else if (cfg.motion && motion[cfg.scene]) { layers += motion[cfg.scene](url); }
					}
					root.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 1600 900" aria-hidden="true">' +
						'<svg width="1600" height="900" overflow="hidden">' + layers + '</svg></svg>';
				}
				draw();
				if (twinkle || (cfg.motion && motion[cfg.scene])) {
					reduced.addListener(draw);
					SSO.onCleanup(root, function () { reduced.removeListener(draw); });
				}
			}
		});
	}
	register(backgrounds, false);
	register(frames, true);
})();
