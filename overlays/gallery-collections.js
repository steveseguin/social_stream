/* Browsing metadata only. Presets, controls and OBS links belong to the templates. */
(function () {
	"use strict";
	var collections = {
		kits: "Matching sets", breaks: "Break screens", backgrounds: "Backgrounds & worlds", frames: "Frames & decorations",
		widgets: "Banners & widgets", alerts: "Alerts & celebrations", activities: "Audience activities",
		shops: "Shops & support", art: "Channel art"
	};
	var groups = {
		living: "Living scenes", arcade: "Self-playing arcade", mazes: "Mazes",
		abstract: "Abstract & light shows", photos: "Photo rooms"
	};
	var backgroundFeatures = { transparent: "Transparent background", "no-text": "No overlay text", "fixed-camera": "Fixed camera" };
	var features = Object.assign({
		vertical: "Vertical 9:16", seasonal: "Seasonal", chat: "Reacts to chat",
		time: "Supports local time", weather: "Supports local weather", matching: "Has matching pieces"
	}, backgroundFeatures);
	var motions = { still: "Still", subtle: "Subtle motion", full: "Full animation" };
	var times = { local: "Follows local time", cycle: "Repeats a day/night cycle" };
	var byCategory = {
		socials: "widgets", text: "widgets", gaming: "widgets", time: "widgets", scenes: "frames",
		corners: "frames", worlds: "backgrounds", photos: "backgrounds", vertical: "widgets",
		"3d": "backgrounds", random: "activities", celebrate: "alerts", rewards: "alerts",
		maps: "widgets", pets: "frames", obs: "widgets", holidays: "frames", fun: "frames",
		music: "widgets", live: "widgets", channelart: "art"
	};
	var byType = {
		screen: "breaks", vscreen: "breaks", countscreen: "breaks", arcadebreak: "breaks",
		backdrop: "backgrounds", fireplace: "backgrounds", fishtank: "backgrounds", kaiju: "backgrounds",
		photoframe: "frames", sidepanels: "frames", topbottom: "frames", disco3d: "frames",
		coins3d: "alerts", trophy3d: "alerts", shoutout: "alerts", toast: "alerts",
		lowerthird: "widgets", lowerthirdfx: "widgets", slideshow: "widgets",
		trivia: "activities", namedraw: "activities", giveaway: "activities",
		merch: "shops", wishlist: "shops", tipcta: "shops", tipbar: "shops", tipmenu: "shops",
		auction: "shops", breakboard: "shops", vshop: "shops"
	};
	var trips = "lanternlake fossilclub shuttersafari";
	var arcade = trips + " tmnt tmntvan tmntrooftop tmntsewer tmntdam retroplay retrofight hordes relicparty starpatrol arcadebreak";
	var story = "pixelcrossing johnnycastaway northpolelayover lastlighthouse lunarcastaway moonjanitor rainhouse starlightcinema";
	var abstractEngines = "nebula mandelbrot julia tunnel warp galaxy aurora lava lasers equalizer grid waves bokeh matrix";
	var subtleEngines = "hearth hearthxmas fireflies frostwindow night-heron springpark harvest autumnpath hanukkah tropicsunset springrain";
	var subtleScenes = { city: "sunset rooftop harbor", wilds: "valley dunes", habitats: "forest" };
	var seasons = "halloween christmas newyear autumn winter spring summer holiday";
	function has(list, id) { return (" " + list + " ").indexOf(" " + id + " ") !== -1; }
	function words(text) {
		return String(text || "").toLowerCase().replace(/be right back/g, "brb").replace(/\bfall\b/g, "autumn")
			.replace(/\b(?:nye|new[ -]?year(?:['\u2019]?s)?(?: eve)?)\b/g, "new year")
			.replace(/\bx[ -]?mas\b/g, "christmas").replace(/\bcosy\b/g, "cozy")
			.replace(/\bphoto[ -]?real(?:istic)?\b/g, "photorealistic")
			.replace(/\btime[ -]?zones?\b/g, "time zones")
			.replace(/\b(fireplace|countdown|timer|frame|scene)s\b/g, "$1")
			.replace(/\b(?:web\s+cam|face\s?cam)\b/g, "webcam")
			.replace(/\b(?:grand theft auto|gta)\s*(?:vi|6)\b/g, "gta6")
			.replace(/animated backgrounds?/g, "backgrounds").replace(/camera frame|webcam border/g, "webcam frame")
			.replace(/[-_:/&]+/g, " ").replace(/\s+/g, " ").trim();
	}
	function metadata(def, preset, defaults, liveChat) {
		var id = def.id, values = preset.values || {}, tags = preset.tags || [];
		function value(k) { return Object.prototype.hasOwnProperty.call(values, k) ? values[k] : defaults[k]; }
		function applies(field) {
			return !field.show || Object.keys(field.show).every(function (key) {
				var expected = field.show[key];
				return Array.isArray(expected) ? expected.indexOf(value(key)) >= 0 : value(key) === expected;
			});
		}
		var screen = id === "screen", backdrop = id === "backdrop", engine = screen ? value("backdrop") : backdrop ? value("engine") : "";
		var room = (id === "photo" || screen) && SSO.christmasRooms && SSO.christmasRooms.indexOf(screen ? engine : value("scene")) >= 0;
		var groovy = id === "groovetrip";
		var title = String((groovy ? value("title") : values.title) || ""), name = preset.name, family = "", group = "", mode = "";
		var isStory = has(story, id);
		var collection = def.heartGame ? "activities" : byType[id] || byCategory[def.category] || "widgets";
		var uses = [collection];
		if (has(trips, id)) uses.push("activities");
		if ((groovy || isStory || has(trips, id)) && title) uses.unshift("breaks");
		if (id === "arcadebreak") uses.push("backgrounds");
		if ((id === "fireplace" || id === "splat" || id === "island3d" || id === "bounce") &&
			/\b(brb|be right back|starting soon|intermission|ending)\b/i.test(name + " " + title)) uses.push("breaks");
		if (id === "clover" || id === "givingtree") uses.push("activities");
		if (id === "givingtree" || id === "gingerbreadlane" || id === "midnightatlas") uses.push("shops");
		if (id === "namedraw" || id === "giveaway" || id === "midnight") uses.push("alerts");
		if (preset.kit) uses.push("kits");
		if (id === "photo" || room || screen && has("palm-run aftershift-garage emerald-fanlight", engine)) group = "photos";
		else if (screen && engine === "night-heron") group = "living";
		else if (/maze$/.test(engine)) group = "mazes";
		else if (has(arcade, id) || /^(bit-play|flappy|pong|snake|plinko|wordgame)$/.test(engine)) group = "arcade";
		else if ((groovy && value("scene") === "flower") || id === "liquidlight" || (engine && has(abstractEngines, engine))) group = "abstract";
		else if (collection === "backgrounds") group = "living";
		if (group && (backdrop || screen) && uses.indexOf("backgrounds") < 0) uses.push("backgrounds");
		var captionScene = groovy || isStory || has(trips, id) || has("fireplace island3d splat", id);
		if (room) family = "room-" + (screen ? engine : value("scene"));
		else if (captionScene) {
			var scene = Object.assign({}, values);
			["title", "subtitle", "textpos", "font", "fontsize", "fg"].forEach(function (key) { delete scene[key]; });
			family = SSO.buildQuery(def, scene);
			// A fireplace using its room's default appearance also has a plain animated backdrop.
			if (id === "fireplace" && family === SSO.buildQuery(def, { decor: value("decor") })) {
				family = SSO.buildQuery(SSO.get("backdrop"), { engine: value("decor") });
			}
		} else if (backdrop) family = SSO.buildQuery(def, values);
		else if (screen && engine === "bit-play") family = "screen-bit-play";
		if (uses.indexOf("breaks") >= 0 || family) {
			var caption = String(value("title") || "") + " " + name;
			if (backdrop || id === "photo" || (captionScene && !title && !value("subtitle"))) mode = "Background";
			else if (/be right back|\bbrb\b|bathroom break|intermission/i.test(caption)) mode = "Be right back";
			else if (/end(ing)?\b|\bsign[- ]off\b|thanks for watching|good night/i.test(caption)) mode = "Ending";
			else if (screen || id === "vscreen" || /starting soon|countdown/i.test(caption)) mode = "Starting soon";
		}
		// Search tags also cover related designs like snow, autumn leaves and fireworks.
		// Only artwork or text tied to the holiday moves down after it ends.
		function holiday() {
			if (tags.indexOf("fireplace") >= 0) return "";
			if (tags.indexOf("christmas") >= 0) {
				if (id === "winterstrip") return values.scene === "field" ? "" : "christmas";
				if (id === "xmasframe") return values.style === "ice" ? "" : "christmas";
				if (id === "xmasfall") return values.kind === "stars" ? "" : "christmas";
				if (/\bChristmas\b/i.test(name) || has("sleighflyby nutcrackerdrum northpoleparcel givingtree gingerbreadlane", id) ||
					has("northpole gingerbread townsquare", engine) || values.kind === "xmas-classic" ||
					/^(Festive frame|Festive red and green|Pine garland|Holiday parade|Holiday frame|Holiday lights)$/.test(name)) return "christmas";
			}
			if (tags.indexOf("newyear") >= 0 && (has("midnight midnightspire penguintoast", id) ||
				(/\bnew year\b/i.test(name) && !/\blunar\b/i.test(name)))) return "newyear";
			if (tags.indexOf("halloween") >= 0 && (/\bHalloween\b/i.test(name) || values.scene === "halloween" ||
				values.season === "halloween" || engine === "isle3d-halloween" || values.scene === "pumpkin" ||
				values.kind === "haunt-classic" || name === "Spooky season")) return "halloween";
			return "";
		}
		function backgroundMotion() {
			if (id === "listening" && has("gym feed sketch novel workshop sleeper fireside", value("scene"))) return "full";
			if (id === "photo") {
				var movingDetail = def.fields.some(function (field) { return field.key === "motion" && applies(field); });
				return value("motion") && movingDetail ? "subtle" : "still";
			}
			if (value("motion") === "off" || (id === "retro8" && value("speed") === 0)) return "still";
			if (id === "diorama" && value("turn") === 0 || id === "lanterns3d" && value("motion") === "hang") return "subtle";
			if (id === "city" && value("scene") === "harbor" && value("festival")) return "full";
			if (subtleScenes[id] && has(subtleScenes[id], value("scene"))) return "subtle";
			if ((isStory && id !== "johnnycastaway") || info.group === "photos" || has(subtleEngines, engine) ||
				has("pixelscenes listening fireplace ferrywatch world2077", id)) return "subtle";
			return "full";
		}
		function noOverlayText() {
			if (has(trips, id)) return false;
			if (groovy) return !title && !value("subtitle") && !value("clock");
			if (value("title") || value("subtitle") || value("label") || isStory && value("clock")) return false;
			if (backdrop) return info.group !== "arcade";
			return captionScene || has("photo pixelscenes listening fishtank lanterns3d nightqueue ferrywatch orbitaldock deepspace world2077 world2277 liquidlight city wilds habitats diorama tinyworld retro8 retro3d retrojourney tmntrooftop", id);
		}
		function fixedCamera() {
			if (room || has("pixelcrossing photo pixelscenes listening fireplace fishtank nightqueue ferrywatch orbitaldock deepspace world2077 world2277", id)) return true;
			if (id === "tinyworld") return value("camera") === "wide";
			if (id === "diorama") return value("turn") === 0;
			if (id === "splat") return value("move") === "still";
			if (id === "retro8") return value("scroll") === 0 || value("speed") === 0;
			return has("hearth hearthxmas hearthcat hearthspooky hearthlove maze hedgemaze clockmaze snowmaze fireflies frostwindow palm-run aftershift-garage emerald-fanlight", engine);
		}
		var details;
		// Most visits only need collection and family membership to draw the first page.
		function describe() {
			if (details) return details;
			var flags = [], motion = "", daytime = "";
			var background = uses.indexOf("backgrounds") >= 0;
			if (preset.kit || preset.companion) flags.push("matching");
			if (has("daynight sunpath skylight weather clock worldclocks midnight", id)) flags.push("time");
			if (id === "weather" || id === "skylight") flags.push("weather");
			var size = def.sizeFor ? def.sizeFor(Object.assign({}, defaults, values), true) : def.size;
			// Side panels accept a vertical camera inside a landscape output.
			if (id !== "sidepanels" && (tags.indexOf("vertical") >= 0 || size[1] > size[0] && Math.abs(size[0] / size[1] - 9 / 16) < 0.02)) flags.push("vertical");
			if (tags.some(function (tag) { return has(seasons, tag); })) flags.push("seasonal");
			if (liveChat) flags.push("chat");
			def.fields.forEach(function (field) {
				var local = field.key === "liveweather" || field.key === "localtime" || Array.isArray(field.options) && field.options.some(function (o) { return o[0] === "local"; });
				if (!local || !applies(field)) return;
				var flag = /weather/i.test(field.key) ? "weather" : "time";
				if (flags.indexOf(flag) < 0) flags.push(flag);
				if (background && flag === "time") {
					var setting = value(field.key);
					if (setting === "local" || field.key === "localtime" && setting === true) daytime = "local";
					else if (setting === "cycle") daytime = "cycle";
				}
			});
			if (background) {
				// The original island alternates day and night on its own eight-hour schedule.
				if (id === "johnnycastaway") daytime = "cycle";
				if (id === "habitats" && ((value("scene") === "forest" && value("forest") === "cycle") ||
					(value("scene") === "koi" && value("pond") === "cycle"))) daytime = "cycle";
				if (id === "fishtank" || value("transparent") === true || value("sky") === "clear" || id === "splat" && value("bg") === "none") flags.push("transparent");
				if (noOverlayText()) flags.push("no-text");
				if (fixedCamera()) flags.push("fixed-camera");
				motion = backgroundMotion();
			}
			var kit = preset.kit && SSO.kits && SSO.kits.find(function (item) { return item.id === preset.kit; });
			var specific = words([name, id, mode, engine, values.scene, values.world, values.title, groovy ? "60's sixties" : "",
				background ? "scene" : "", id === "photo" || room ? "photorealistic virtual background" : "",
				motion && motion !== "still" ? "animated" : "",
				tags.indexOf("fireplace") >= 0 ? "hearth fireside" : "",
				tags.indexOf("string lights") >= 0 ? "fairy lights bulbs" : "",
				tags.indexOf("newyear") >= 0 || tags.indexOf("christmas") >= 0 ? "holiday" : "",
				id === "midnight" ? "midnight world tour multiple time zones Canada Vancouver" : "",
				motions[motion], times[daytime], daytime === "local" ? "daylight sync" : "", kit && kit.name,
				preset.companion && preset.companion.name,
				info.group && groups[info.group], tags.join(" "), tags.indexOf("gta6") >= 0 ? "grand theft auto" : "", flags.map(function (k) { return features[k]; }).join(" "),
				flags.indexOf("weather") >= 0 ? "weather sync" : "", flags.indexOf("time") >= 0 ? "time sync" : ""].join(" "));
			var styles = SSO.VIBES.filter(function (style) { return tags.indexOf(style[0]) >= 0; });
			// The screen template's name enumerates all modes. Only the preset knows which it uses.
			details = { features: flags, size: size, motion: motion, daytime: daytime,
				specific: specific, text: specific + " " + words([screen || id === "vscreen" ? "screen" : def.name, def.category,
					styles.map(function (v) { return v[1]; }).join(" "), uses.map(function (k) { return collections[k]; }).join(" ")].join(" ")) };
			return details;
		}
		var info = { uses: uses, group: group, family: family, engine: engine, mode: mode, holiday: holiday(), describe: describe };
		return info;
	}
	var pictures = Object.create(null);
	function addPictures(id, names) {
		names.forEach(function (name, i) {
			var parts = name.split("|");
			pictures[id + "/" + parts[0]] = "../docs/images/overlay-studio/" + (parts[1] || id + "--" + ("0" + (i + 1)).slice(-2) + "-" + parts[0] + ".webp");
		});
	}
	addPictures("city", [
		"neon-megacity-at-night",
		"neon-megacity-in-the-rain",
		"neon-megacity-teal-and-amber",
		"neon-megacity-in-fog",
		"sunset-across-the-bay",
		"the-bay-at-golden-hour",
		"the-bay-at-dusk",
		"the-bay-at-pink-dawn",
		"rainy-street-at-night",
		"snowy-street-red-lanterns",
		"rooftop-at-dusk",
		"rooftop-on-a-clear-night",
		"pixel-city-night",
		"pixel-city-at-sunset",
		"pixel-city-in-the-snow",
		"harbour-at-dawn",
		"harbour-in-the-morning-mist",
		"harbour-at-night",
		"harbour-fireworks",
		"dolphins-at-golden-hour",
		"rooftop-showers"
	]);
	addPictures("wilds", [
		"misty-valley-at-sunrise",
		"misty-valley-blue-hour",
		"misty-valley-golden-afternoon",
		"misty-valley-by-moonlight",
		"above-the-clouds-at-golden-hour",
		"above-the-clouds-pink-dawn",
		"above-the-clouds-at-bright-noon",
		"above-the-clouds-by-moonlight",
		"thunderstorm-violet-night",
		"afternoon-squall-green-grey-sky",
		"storm-breaking-at-sunset",
		"storm-out-at-sea-gentle-lightning",
		"desert-night-under-the-milky-way",
		"desert-moonrise",
		"desert-dawn-the-stars-fading",
		"desert-at-midday-shimmering-heat"
	]);
	addPictures("habitats", [
		"old-forest-summer-morning",
		"old-forest-misty-blue-dawn",
		"old-forest-in-golden-autumn",
		"forest-at-night-fireflies",
		"koi-pond-on-a-bright-day",
		"koi-pond-evening-lanterns",
		"koi-pond-in-the-rain",
		"koi-pond-in-autumn",
		"night-pond-glowing-koi",
		"lava-fields-at-night",
		"blue-sulphur-fire",
		"cooling-lava-field-bright-cracks",
		"volcano-at-dusk",
		"blue-planet-rising",
		"ringed-giant-rising",
		"red-desert-world-rising",
		"ice-world-rising",
		"world-of-fire-seen-from-an-asteroid",
		"old-forest-day-to-night",
		"koi-pond-day-to-night"
	]);
	addPictures("retro8", [
		"8-bit-forest-by-day",
		"8-bit-forest-at-sunset",
		"8-bit-forest-at-night-fireflies",
		"8-bit-city-at-night",
		"8-bit-city-at-sunset",
		"8-bit-robot-factory-at-night",
		"8-bit-robot-factory-at-sunset",
		"8-bit-castle-at-sunset",
		"8-bit-castle-by-moonlight-bats",
		"8-bit-castle-on-a-sunny-day",
		"8-bit-desert-ruins",
		"8-bit-desert-at-sunset",
		"8-bit-desert-under-the-stars",
		"8-bit-ice-peaks-northern-lights",
		"8-bit-ice-peaks-on-a-bright-day",
		"8-bit-ice-peaks-at-sunset",
		"8-bit-under-the-sea",
		"8-bit-deep-sea-at-night-jellyfish",
		"8-bit-sky-islands",
		"8-bit-sky-islands-at-sunset",
		"still-wallpaper-sky-islands-at-night",
		"handheld-green-forest",
		"handheld-grey-castle",
		"old-tv-sepia-desert",
		"old-tv-robot-factory-by-day",
		"cold-blue-city-by-day",
		"on-a-curved-tv-city-at-night",
		"arcade-monitor-robot-factory",
		"worn-video-tape-desert-at-sunset",
		"handheld-screen-green-forest",
		"on-a-curved-tv-sky-islands-at-sunset"
	]);
	addPictures("retro3d", [
		"flight-over-islands-sunny-day",
		"flight-over-islands-at-sunset",
		"night-flight-moon-on-the-sea",
		"winter-flight-over-snowy-islands",
		"torch-lit-dungeon-walk",
		"mossy-crypt-ghostly-light",
		"ice-cave-walk",
		"fire-halls-of-the-dungeon",
		"canyon-run-at-sunset",
		"canyon-run-at-midday",
		"canyon-by-moonlight",
		"alien-canyon-ringed-sun",
		"neon-vector-ride",
		"green-screen-vector-ride",
		"amber-screen-vector-ride",
		"ice-blue-vector-space-ringed-planet",
		"coast-road-at-sunset",
		"night-city-drive",
		"desert-road-at-noon",
		"snowy-mountain-pass",
		"old-tv-pink-dusk-flight-big-pixels",
		"old-tv-teal-midnight-drive-big-pixels"
	]);
	addPictures("tmnt", [
		"tmnt-manhattan-mission",
		"sewer-fight-on-a-curved-tv",
		"dam-dive-with-michelangelo"
	]);
	addPictures("tmntvan", [
		"tmnt-turtle-van-overworld"
	]);
	addPictures("retrofight", [
		"arcade-fighters-winner-stays-on",
		"arcade-cabinet-fighters",
		"fighters-on-a-curved-tv-8-bit-console",
		"neon-wharf-fights-at-night",
		"iron-chapel-fights-at-sunset",
		"handheld-fighters-green-screen"
	]);
	addPictures("retroplay", [
		"8-bit-game-that-plays-itself-the-full-tour",
		"run-and-fly-ground-stages-and-orbital-patrol|retroplay-flight.webp",
		"robot-run-on-a-16-bit-console|retroplay--02-robot-run-on-a-16-bit-console.webp",
		"robot-against-the-internet-pop-ups-spam-and-buffering|retroplay--03-robot-against-the-internet-pop-ups-spam-and-buffering.webp",
		"robot-run-on-an-8-bit-console|retroplay--04-robot-run-on-an-8-bit-console.webp",
		"green-handheld-forest-run|retroplay--05-green-handheld-forest-run.webp",
		"home-computer-knight-at-the-castle|retroplay--06-home-computer-knight-at-the-castle.webp",
		"ninja-on-the-city-rooftops-at-night|retroplay--07-ninja-on-the-city-rooftops-at-night.webp",
		"on-an-old-television-the-full-tour|retroplay--08-on-an-old-television-the-full-tour.webp",
		"curved-tv-tube-robot-works|retroplay--09-curved-tv-tube-robot-works.webp",
		"arcade-cabinet-ninja-in-the-city|retroplay--10-arcade-cabinet-ninja-in-the-city.webp",
		"worn-video-tape-castle-at-sunset|retroplay--11-worn-video-tape-castle-at-sunset.webp",
		"handheld-screen-green-forest|retroplay--12-handheld-screen-green-forest.webp",
		"home-computer-bright-colours-desert|retroplay--13-home-computer-bright-colours-desert.webp",
		"office-pc-in-four-colours|retroplay--14-office-pc-in-four-colours.webp",
		"under-the-sea-no-score|retroplay--15-under-the-sea-no-score.webp",
		"ice-peaks-under-the-northern-lights|retroplay--16-ice-peaks-under-the-northern-lights.webp"
	]);
	addPictures("pixelscenes", [
		"morning-at-the-swimming-dock",
		"five-more-minutes",
		"under-the-beach-umbrella",
		"one-more-episode",
		"the-kitchen-window",
		"sunday-rain-delay",
		"the-empty-terminal",
		"the-old-exclusion-zone",
		"the-mall-atrium",
		"the-dead-interchange",
		"reserved-parking",
		"lane-three",
		"the-putting-green",
		"the-crt-repair-shop",
		"the-old-watermill",
		"low-tide-at-the-causeway",
		"first-batch-at-the-bakery",
		"the-fire-lookout",
		"the-book-barge",
		"the-hilltop-radio-station",
		"the-last-chairlift"
	]);
	addPictures("screen", [
		"8-bit-game-starting-soon|screen--154-8-bit-game-starting-soon.webp",
		"8-bit-game-be-right-back|screen--155-8-bit-game-be-right-back.webp",
		"8-bit-game-thanks-for-watching|screen--156-8-bit-game-thanks-for-watching.webp"
	]);
	addPictures("hordes", [
		"stop-the-hordes-vesper-gate|hordes-1.webp",
		"frostwatch-siege|hordes-2.webp",
		"cinder-keep-on-the-arcade-monitor|hordes-3.webp"
	]);
	addPictures("starpatrol", [
		"sky-patrol-orbital-run|starpatrol-1.webp",
		"glacier-patrol-on-an-arcade-monitor|starpatrol-2.webp",
		"sky-patrol-ember-foundry|starpatrol-3.webp"
	]);
	addPictures("relicparty", [
		"relic-party-moth-regent|relicparty-1.webp",
		"relic-party-glacial-wyrm|relicparty-2.webp",
		"relic-party-cinder-stag|relicparty-3.webp"
	]);
	addPictures("arcadebreak", [
		"arcade-title-starting-soon|arcadebreak-1.webp",
		"arcade-title-be-right-back|arcadebreak-2.webp",
		"arcade-title-ending|arcadebreak-3.webp"
	]);
	addPictures("retrojourney", [
		"sunset-coast-drive|retrojourney-1.webp",
		"night-train-window|retrojourney-2.webp",
		"island-footpath|retrojourney-3.webp"
	]);
	addPictures("diorama", [
		"floating-island-village",
		"lighthouse-rock-at-dusk",
		"neon-night-market",
		"castle-keep-at-golden-hour",
		"streamer-s-room-at-night",
		"campsite-in-the-pines",
		"village-by-lamplight",
		"village-at-golden-hour",
		"lighthouse-on-a-bright-day",
		"castle-under-the-moon",
		"market-at-dusk-close-up",
		"the-desk-close-up",
		"corner-decoration-island-no-sky",
		"corner-decoration-campfire-no-sky"
	]);
	addPictures("tinyworld", [
		"ski-hill-following-the-skiers",
		"ski-hill-the-whole-mountain-by-day",
		"ski-hill-under-the-floodlights",
		"harbour-following-the-work",
		"harbour-at-sunset-the-whole-quay",
		"harbour-at-night-lighthouse-and-rain",
		"harbour-in-the-morning-fog",
		"model-railway-the-whole-layout",
		"model-railway-riding-with-the-trains",
		"model-railway-by-lamplight",
		"ant-farm-the-whole-nest",
		"ant-farm-down-among-the-ants",
		"ant-farm-at-night-fireflies-above",
		"city-junction-a-busy-day-from-above",
		"city-junction-on-a-rainy-night",
		"city-junction-at-dusk-drifting-over"
	]);
	// Stills captured from the exact preset, including alpha for transparent overlays.
	[
		"screen/nebula",
		"screen/neon-jellyfish",
		"screen/fractal-dive",
		"screen/morphing-julia",
		"screen/neon-tunnel",
		"screen/hyperspace",
		"screen/spiral-galaxy",
		"screen/aurora-night",
		"screen/lo-fi-lava-lamp",
		"screen/ocean-sunset-ending",
		"screen/night-drive",
		"backdrop/nebula",
		"backdrop/fractal-infinite-zoom",
		"backdrop/morphing-julia-fractal",
		"backdrop/neon-tunnel",
		"backdrop/lava-lamp",
		"frame/clean-white",
		"clover/clover-s-meadow",
		"banner/under-cam-black",
		"lowerthird/broadcast-slab",
		"countscreen/neon-ring",
		"vscreen/starting-soon-vertical",
		"bounce/brb-screensaver",
		"clock/simple-digital",
		"panels/neon-panels",
		"panels/aurora-glass-panels",
		"panels/kawaii-panels",
		"panels/clean-broadcast-panels",
		"panels/pixel-arcade-panels",
		"panels/notebook-panels",
		"panels/comic-panels",
		"panels/brush-stroke-panels",
		"panels/minimal-dark-panels",
		"panels/minimal-light-panels",
		"panels/toxic-green-neon-panels",
		"panels/sunset-glass-panels",
		"panels/esports-red-panels",
		"panels/ocean-brush-panels",
		"panels/mint-kawaii-panels",
		"panels/title-strips-text-goes-on-the-site",
		"channelbanner/neon-offline-screen",
		"channelbanner/aurora-glass-offline-screen",
		"channelbanner/kawaii-offline-screen",
		"channelbanner/clean-broadcast-offline-screen",
		"channelbanner/pixel-arcade-offline-screen",
		"channelbanner/notebook-offline-screen",
		"channelbanner/comic-offline-screen",
		"channelbanner/brush-stroke-offline-screen",
		"channelbanner/minimal-offline-screen",
		"channelbanner/twitch-profile-banner-aurora",
		"channelbanner/twitch-profile-banner-neon",
		"channelbanner/youtube-banner-clean-broadcast",
		"channelbanner/youtube-banner-kawaii",
		"backdrop/maze-that-solves-itself",
		"screen/maze-brb",
		"backdrop/splats-campfire-at-night",
		"backdrop/splats-coral-reef-aquarium",
		"backdrop/splats-moonlit-cottage",
		"countscreen/bathroom-break-timer",
		"countscreen/hourglass-countdown",
		"screen/splats-bathroom-break",
		"screen/splats-campfire-intermission",
		"screen/splats-coffee-break-brb",
		"screen/splats-good-night-ending",
		"screen/splats-hourglass-starting-soon",
		"screen/splats-reef-gone-swimming",
		"screen/splats-starting-soon-text-on-the-left",
		"screen/splats-stream-ending-text-on-the-left",
		"screen/splats-technical-difficulties",
		"screen/splats-thanks-for-watching",
		"splat/autumn-be-right-back",
		"splat/autumn-maple",
		"splat/bathroom-break",
		"splat/bonsai",
		"splat/campfire-night",
		"splat/cherry-blossom",
		"splat/coffee-break",
		"splat/coral-reef-aquarium",
		"splat/floating-island",
		"splat/floating-island-no-background",
		"splat/galaxy-starting-soon",
		"splat/hourglass",
		"splat/jack-o-lantern",
		"splat/moonlit-cottage",
		"splat/please-stand-by",
		"splat/reef-no-background",
		"splat/snowy-christmas-tree",
		"splat/spiral-galaxy",
		"splat/thanks-for-watching",
		"splat/trophy-no-background",
		"splat/tropical-island",
		"splat/winner-s-trophy"
	].forEach(function (key) { pictures[key] = "thumbs/gallery/" + key.replace("/", "-") + ".webp"; });
	function poster(id, name) {
		var key = id + "/" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
		return pictures[key] || "";
	}
	window.StudioCollections = { collections: collections, groups: groups, features: features, backgroundFeatures: backgroundFeatures, motions: motions, times: times, metadata: metadata, words: words, poster: poster };
})();
