(function () {
	var $ = function (id) { return document.getElementById(id); };
	document.querySelector(".studio-skip").addEventListener("click", function (event) {
		event.preventDefault();
		$("gallery").focus();
		window.scrollTo(0, 0);
	});
	var OBS_TEMPLATES = ["pets", "owl", "fox", "ember", "status", "scenename", "scenetimer", "rundown", "recap", "livetimer", "growth", "lowerthirdfx", "coins3d", "winner", "fireworks", "namedraw", "podium", "moment", "raid", "numberdraw", "dice", "spinner", "coinflip", "carddraw", "listdraw", "crystalball", "rps", "followburst", "subforge", "giftdrop", "tipchest", "cheergems", "stickerpop", "pixelarrival", "neonthanks", "raidfleet", "levelup", "clink", "meteor", "dragon", "vault", "launch", "storm", "supernova", "tipplane", "tomatosplat", "glassbreak", "donuttoss", "ufopickup", "cookieheist", "popcornpanic", "krakenink", "cuckoocall", "potionspill", "prizeclaw", "pinataparty", "nutcrackerdrum", "northpoleparcel", "midnightspire", "penguintoast", "frostmimic"];
	var catalog = window.StudioCollections;
	// One look carried across several templates; looks.js lists them.
	var kits = SSO.kits || [];
	function kitById(id) { return kits.filter(function (kit) { return kit.id === id; })[0]; }
	var MAX_LOADING = 2;
	var collectionPicks = {
		breaks: ["groovetrip", "lastlighthouse", "arcadebreak", "screen", "vscreen", "rainhouse", "countscreen"],
		backgrounds: ["lastlighthouse", "pixelscenes", "retroplay", "liquidlight", "backdrop", "photo", "tinyworld", "city", "retrofight"],
		arcade: ["lanternlake", "fossilclub", "shuttersafari", "retroplay", "tmnt", "retrofight", "hordes", "starpatrol", "relicparty", "arcadebreak"],
		frames: ["frame", "clover", "corners", "photoframe"], alerts: ["donuttoss", "givingtree", "meteor", "raid"],
		activities: ["clover", "dice", "trivia", "spinner"], shops: ["givingtree", "merch", "tipmenu", "vshop"],
		widgets: ["banner", "clock", "lowerthird", "nowplaying"]
	};
	var state = { input: "", cat: "all", type: "", tags: [], q: "", sort: "mix", page: 1 };
	var galleryFilters = "";
	// Use the visitor's local date once so the order stays steady while paging.
	var now = new Date(), month = now.getMonth() + 1, day = month * 100 + now.getDate();
	var season = month === 12 || month < 3 ? "winter" : month < 6 ? "spring" : month < 9 ? "summer" : "autumn";
	var holidays = {
		halloween: month === 10,
		christmas: day >= 1115 && day <= 1225,
		newyear: day >= 1215 || day <= 101
	};
	var holidayTags = { "christmas tree": "christmas", "ball drop": "newyear", "time zones": "newyear" };
	var seasonalTags = Object.keys(holidays).filter(function (tag) { return holidays[tag]; });
	seasonalTags.push(season);
	if (season === "winter") seasonalTags.push("fireplace");
	var quickTags = {
		all: ["retro", "cyber", "gaming", "cozy", "fireplace", "string lights", "countdown", "fireworks", "pixel-art", "cinematic"],
		backgrounds: ["cozy", "fireplace", "snow", "rain", "city", "night", "nature", "ocean", "space", "pixel-art", "cinematic", "gaming"],
		photos: ["fireplace", "cozy", "snow", "rain", "night", "studio", "office", "city", "nature", "gaming", "fantasy", "music", "sports"],
		breaks: ["countdown", "fireplace", "cozy", "retro", "gaming", "city", "night", "nature", "space"],
		frames: ["string lights", "cozy", "gaming", "cyber", "snow", "retro", "cute", "elegant", "simple"],
		widgets: ["countdown", "time zones", "retro", "gaming", "simple", "pro", "cozy", "clockwork"],
		alerts: ["fireworks", "ball drop", "countdown", "celebrate", "follow", "donation", "gaming", "cute", "retro"]
	};
	Object.keys(quickTags).forEach(function (key) {
		quickTags[key] = seasonalTags.concat(quickTags[key].filter(function (tag) { return seasonalTags.indexOf(tag) < 0; }));
	});
	var tagLabels = Object.create(null);
	SSO.VIBES.forEach(function (style) { tagLabels[style[0]] = style[1]; });
	tagLabels.cyber = "Neon / cyber";
	tagLabels.gta6 = "GTA 6";
	tagLabels["pixel-art"] = "Pixel art";
	var cols = parseInt(SSO.store.get("gallery-cols"), 10) || (window.innerWidth < 900 ? 2 : 3);
	if ([2, 3, 4].indexOf(cols) === -1) { cols = 3; }
	var bg = SSO.store.get("gallery-bg") || "game";
	if (["game", "dark", "light", "checker"].indexOf(bg) === -1) { bg = "game"; }
	$("bgpick").value = bg;

	function readFilters() {
		var hash = new URLSearchParams(location.hash.slice(1));
		var category = hash.get("cat");
		var vibe = hash.get("vibe");
		state.input = ["donations", "events", "chat", "hosted", "none"].indexOf(hash.get("input")) >= 0 ? hash.get("input") : "";
		$("input").value = state.input;
		state.cat = SSO.CATEGORIES.some(function (c) { return c.id === category; }) ? category : "all";
		var tags = (hash.get("tags") || "").split(",");
		if (vibe) tags.push(vibe);
		tags = tags.map(function (tag) {
			if (tag === "pixel" || tag === "pixel art") return "pixel-art";
			return tag === "new year" ? "newyear" : tag;
		});
		state.tags = tags.filter(function (tag, index) { return tagLabels[tag] && tags.indexOf(tag) === index; });
		state.q = hash.get("q") || "";
		state.collection = Object.prototype.hasOwnProperty.call(catalog.collections, hash.get("collection")) ? hash.get("collection") : "";
		state.group = state.collection === "backgrounds" && Object.prototype.hasOwnProperty.call(catalog.groups, hash.get("group")) ? hash.get("group") : "";
		state.kit = state.collection === "kits" && kitById(hash.get("kit")) ? hash.get("kit") : "";
		state.features = (hash.get("features") || "").split(",").filter(function (key) { return Object.prototype.hasOwnProperty.call(catalog.features, key); }).join(",");
		state.motion = Object.prototype.hasOwnProperty.call(catalog.motions, hash.get("motion")) ? hash.get("motion") : "";
		state.daytime = Object.prototype.hasOwnProperty.call(catalog.times, hash.get("daytime")) ? hash.get("daytime") : "";
		var view = hash.get("view");
		state.view = view === "designs" || view === "presets" ? view : "";
		state.type = SSO.get(hash.get("type") || "") ? hash.get("type") : "";
		state.sort = ["mix", "cat", "name", "shuffle"].indexOf(hash.get("sort")) !== -1 ? hash.get("sort") : "mix";
		state.seed = state.sort === "shuffle" ? hash.get("seed") || Math.random().toString(36).slice(2) : "";
		state.pick = hash.get("pick");
		state.page = Math.max(1, parseInt(hash.get("page"), 10) || 1);
		$("search").value = state.q;
		$("sort").value = state.sort;
	}
	window.addEventListener("hashchange", function () { readFilters(); render(); });

	// ---- all cards (built once, rendered per page) ----
	var catOrder = SSO.CATEGORIES.map(function (c) { return c.id; });
	var cards = [];
	var lastSeed;
	// Position of each overlay type inside its own category, for the mixed order.
	var typeRank = {}, perCat = {};
	SSO.list().forEach(function (def) { perCat[def.category] = perCat[def.category] || 0; typeRank[def.id] = perCat[def.category]++; });
	SSO.list().forEach(function (def, ti) {
		var defaults = SSO.readConfig(def, "");
		var hosted = def.fields.some(function (f) { return f.live; });
		var liveChat = def.fields.some(function (f) { return f.key === "session" && f.group === "Chat"; });
		(def.presets.length ? def.presets : [{ name: def.name, values: {} }]).forEach(function (preset, idx) {
			(preset.tags || []).forEach(function (tag) {
				if (!tagLabels[tag]) tagLabels[tag] = tag.charAt(0).toUpperCase() + tag.slice(1);
			});
			var trigger = SSO.alertFor(def, preset.values || {});
			var alertMedia = hosted || !!trigger || (def.photoURL && preset.values && preset.values.scene === "fireside-holiday");
			var input = def.galleryInput || (SSO.isDonationTrigger(trigger) ? "donations" : trigger ? "events" : liveChat ? "chat" : alertMedia ? "hosted" : "none");
			cards.push({
				def: def, input: input, trigger: trigger, hosted: alertMedia,
				petEvents: def.petActions && SSO.petEvents.enabled(def, preset.values || {}),
				preset: preset,
				info: catalog.metadata(def, preset, defaults, liveChat),
				tags: preset.tags || [],
				index: idx,
				order: catOrder.indexOf(def.category) * 100000 + ti * 100 + idx,
				mix: idx * 1000000 + typeRank[def.id] * 1000 + catOrder.indexOf(def.category)
			});
		});
	});

	// Inside a set the pieces run in the order a stream meets them.
	var kitPieces = ["frame", "lowerthird", "countscreen", "nowplaying", "shoutout", "manualgoal", "infocard", "qrcard"];
	cards.forEach(function (card) {
		var at = kits.indexOf(kitById(card.preset.kit)), piece = kitPieces.indexOf(card.def.id);
		card.kitOrder = at * 100000 + (piece < 0 ? kitPieces.length : piece) * 1000 + card.index;
	});
	function setsView() { return state.collection === "kits" && state.sort === "mix"; }

	// Keep the authored link label and include pieces that point back to this card.
	cards.forEach(function (card) {
		var match = card.preset.companion;
		if (!match || card.preset.kit) return;
		var other = cards.find(function (item) { return item.def.id === match.type && item.preset.name === match.name; });
		if (!other) return;
		if (!card.matches) card.matches = [];
		card.matches.unshift({ card: other, label: match.label });
		var back = other.preset.companion;
		if (back && back.type === card.def.id && back.name === card.preset.name) return;
		if (!other.matches) other.matches = [];
		other.matches.push({ card: card, label: card.preset.name });
	});

	// Rank the whole catalog once so grouping, filtering and paging all draw from the same order.
	function rankFeatured() {
		var essentials = [], showcases = [];
		var framePicks = [
			"Grid marshal", "Night heron", "Velvet FM", "Starport departure", "Slipstream GT", "Emerald fanlight",
			"Violet horizon", "Fern fronds", "Mixtape deck",
			"Obsidian blade", "Cherry blossoms", "Rooftop afterglow", "Three hearts left", "Midnight Deco", "Four track mixer"
		];
		var frames = cards.filter(function (card) { return card.def.id === "frame"; });
		function framePriority(card) {
			var pick = framePicks.indexOf(card.preset.name);
			if (pick >= 0) return pick;
			if (card.preset.name === "Clean white") return framePicks.length + frames.length;
			return framePicks.length + card.index;
		}
		frames.sort(function (a, b) { return framePriority(a) - framePriority(b); });
		frames.forEach(function (card, rank) { card.frameOrder = rank; });
		var firstEssentials = [
			"countscreen/Neon ring", "frame/" + framePicks[0], "lowerthird/Broadcast slab", "nextstream/Next stream card",
			"photo/Rainy loft office", "screen/Thanks + QR", "vscreen/Starting soon (vertical)", "giveaway/Giveaway ticket",
			"socialline/Clean white line", "raid/Raid welcome", "qrcard/Discord card", "banner/Under-cam black"
		];
		var firstShowcases = [
			"screen/Garden hedge maze BRB", "lastlighthouse/The Last Lighthouse Keeper", "liquidlight/Moonflower Passage",
			"clover/Clover's meadow", "retroplay/8-bit game that plays itself: the full tour", "donuttoss/Pink sprinkle barrage"
		];
		cards.forEach(function (card) {
			if (card.def.directOnly && !card.preset.gallery) return;
			var key = card.def.id + "/" + card.preset.name;
			var showcase = firstShowcases.indexOf(key) >= 0 || ["worlds", "3d", "pets", "fun"].indexOf(card.def.category) >= 0;
			var picks = showcase ? firstShowcases : firstEssentials;
			var priority = picks.indexOf(key);
			// Spread a template's variations through the list, including those with many dozens of presets.
			var index = card.def.id === "frame" ? card.frameOrder : card.index;
			var position = priority >= 0 ? priority - picks.length : index / Math.max(1, card.def.presets.length);
			(showcase ? showcases : essentials).push({ card: card, position: position });
		});
		function compare(a, b) { return a.position - b.position || a.card.mix - b.card.mix; }
		essentials.sort(compare);
		showcases.sort(compare);
		var total = essentials.length + showcases.length, shown = 0;
		for (var i = 0; i < total; i++) {
			var show = Math.round((i + 1) * showcases.length / total) > shown;
			var entry = show ? showcases[shown++] : essentials[i - shown];
			entry.card.featuredOrder = i;
		}
	}
	rankFeatured();

	function seasonalMix(list, seasonalOnly) {
		// Delay holiday-specific designs by two four-column pages, even when a collection pins one.
		list.forEach(function (card, index) {
			var holiday = card.info.holiday;
			var current = holiday ? holidays[holiday] : card.tags.indexOf(season) >= 0;
			card.browseOrder = index;
			if (seasonalOnly && !current) card.browseOrder += list.length;
			if (holiday && !current) card.browseOrder += 32;
		});
		list.sort(function (a, b) { return a.browseOrder - b.browseOrder; });

		// Move up to two matching presets into the first eight cards before pagination.
		function pick(slot, key) {
			var index = list.findIndex(function (card) { return card.def.id + "/" + card.preset.name === key; });
			if (index > slot) list.splice(slot, 0, list.splice(index, 1)[0]);
		}
		if (holidays.christmas) pick(3, "winterstrip/Christmas town");
		else if (holidays.newyear) {
			if (state.collection === "shops") pick(0, "midnightatlas/Midnight Atlas");
			else if (state.collection === "alerts") pick(1, "midnightspire/Midnight ball drop");
			else if (state.collection === "breaks") pick(3, "screen/New Year's Eve countdown");
			else if (state.collection === "frames") pick(3, "corners/New Year champagne lights");
			else pick(3, "midnight/Crystal ball drop");
		} else if (holidays.halloween) pick(3, "backdrop/Halloween night");
		if (season === "winter") pick(state.collection === "backgrounds" ? 3 : 7, "fireplace/Cozy fireplace");
		else if (season === "spring") pick(7, "seasonfx/Cherry blossom corners");
		else if (season === "summer") pick(7, "pixelscenes/Morning at the swimming dock");
		else pick(7, "habitats/Old forest in golden autumn");
	}

	function twitchPinata(card) {
		if (card.def.id !== "pinataparty") return false;
		if (state.input) return state.input === "events";
		return /\btwitch\b/i.test(state.q) && /\bpi[nñ]ata\b/i.test(state.q) && !/\bdonations?\b/i.test(state.q);
	}
	function query(card) {
		var preset = card.query || (card.query = SSO.presetQuery(card.def, card.preset));
		if (twitchPinata(card)) return preset + "&playon=pinata";
		if (card.def.id === "pinataparty" && (state.input === "hosted" || state.input === "none")) return preset + "&playon=manual";
		return preset;
	}
	// A background and its break-screen treatment share a design. Keep alternate
	// compositions with the same engine separate unless their preset names match.
	var engines = Object.create(null);
	cards.forEach(function (card) {
		if (!card.info.engine) return;
		var pair = engines[card.info.engine] || (engines[card.info.engine] = { screen: [], backdrop: [] });
		pair[card.def.id].push(card);
	});
	Object.keys(engines).forEach(function (engine) {
		var pair = engines[engine];
		pair.backdrop.forEach(function (background) {
			var screens = pair.screen.filter(function (screen) {
				return pair.backdrop.length === 1 && pair.screen.length === 1 || screen.preset.name === background.preset.name;
			});
			if (screens.length !== 1) return;
			var screen = screens[0];
			screen.info.family = background.info.family;
			screen.info.group = background.info.group;
			if (screen.info.uses.indexOf("backgrounds") < 0) screen.info.uses.push("backgrounds");
		});
	});
	function chooseCollection(key) {
		state.collection = key;
		state.group = "";
		state.kit = "";
		state.cat = "all";
		state.type = "";
		state.page = 1;
		render();
	}
	function choices(container, labels, attr, action) {
		Object.keys(labels).forEach(function (key) {
			var button = document.createElement("button");
			button.type = "button";
			button.setAttribute(attr, key);
			button.textContent = labels[key];
			button.addEventListener("click", function () { action(key); });
			container.appendChild(button);
		});
	}
	var collections = Object.assign({ "": "All overlays" }, catalog.collections);
	if (!kits.length) delete collections.kits;
	choices($("collections"), collections, "data-collection", chooseCollection);
	Object.keys(collections).forEach(function (key) { $("collection-select").add(new Option(collections[key], key)); });
	$("collection-select").onchange = function () { chooseCollection(this.value); };
	var groups = Object.assign({ "": "All backgrounds" }, catalog.groups);
	function chooseGroup(key) {
		state.group = key; state.page = 1; render();
	}
	choices($("scene-groups"), groups, "data-group", chooseGroup);
	Object.keys(groups).forEach(function (key) { $("group-select").add(new Option(groups[key], key)); });
	$("group-select").onchange = function () { chooseGroup(this.value); };
	var kitNames = { "": "All sets" };
	kits.forEach(function (kit) { kitNames[kit.id] = kit.name; });
	function chooseKit(key) {
		state.kit = key; state.page = 1; render();
	}
	function kitColors(el, kit) {
		el.style.setProperty("--kit-a", kit.colors[0]);
		el.style.setProperty("--kit-b", kit.colors[1]);
	}
	choices($("kit-groups"), kitNames, "data-kit", chooseKit);
	kits.forEach(function (kit) { kitColors($("kit-groups").querySelector('[data-kit="' + kit.id + '"]'), kit); });
	Object.keys(kitNames).forEach(function (key) { $("kit-select").add(new Option(kitNames[key], key)); });
	$("kit-select").onchange = function () { chooseKit(this.value); };
	function sceneFilter(id, labels) {
		var select = $(id);
		Object.keys(labels).forEach(function (key) { select.add(new Option(labels[key], key)); });
		select.onchange = function () { state[id] = this.value; state.page = 1; render(); };
	}
	sceneFilter("motion", catalog.motions);
	sceneFilter("daytime", catalog.times);
	function narrowed() { return !!(state.q || state.input || state.type || state.features || state.group || state.motion || state.daytime || state.tags.length || state.cat !== "all"); }
	function showKit(kit) {
		state.q = state.input = state.type = state.features = state.group = "";
		state.tags = [];
		state.cat = "all"; state.sort = "mix"; state.seed = ""; state.collection = "kits"; state.kit = kit.id; state.page = 1;
		$("search").value = ""; $("sort").value = "mix";
		render(true);
		window.scrollTo(0, $("gallery-filters").getBoundingClientRect().top + window.pageYOffset - 96);
	}
	choices($("feature-filters"), catalog.features, "data-feature", function (key) {
		var flags = state.features ? state.features.split(",") : [];
		var pos = flags.indexOf(key);
		if (pos < 0) flags.push(key); else flags.splice(pos, 1);
		state.features = flags.join(","); state.page = 1; render();
	});
	$("filter-toggle").onclick = function () {
		$("filter-panel").hidden = !$("filter-panel").hidden;
		this.setAttribute("aria-expanded", String(!$("filter-panel").hidden));
	};
	$("clear-filters").onclick = function () {
		state.q = state.input = state.type = state.features = state.motion = state.daytime = "";
		state.tags = [];
		state.cat = "all"; state.page = 1; $("search").value = ""; render();
	};
	$("group-designs").onchange = function () {
		state.view = this.checked ? "designs" : "presets";
		state.page = 1; render(true);
	};
	var quickFilters = document.querySelectorAll(".quick-filters button");
	quickFilters.forEach(function (button) {
		button.addEventListener("click", function () {
			var clear = button.getAttribute("aria-pressed") === "true";
			if (!clear) { state.collection = ""; state.group = ""; state.kit = ""; }
			state.type = clear ? "" : button.dataset.type || "";
			state.cat = clear ? "all" : (state.type ? SSO.get(state.type).category : button.dataset.cat || "all");
			state.input = clear ? "" : button.dataset.input || "";
			$("input").value = state.input;
			state.page = 1;
			render();
		});
	});
	var otherTags = Object.keys(tagLabels)
		.sort(function (a, b) { return tagLabels[a].localeCompare(tagLabels[b]); });
	function toggleTag(tag) {
		var pos = state.tags.indexOf(tag);
		if (pos < 0) state.tags.push(tag);
		else state.tags.splice(pos, 1);
		state.page = 1;
		render();
	}
	var tagBox = $("tag-buttons"), moreTags = $("more-tags");
	var tagButtons = otherTags.map(function (tag) {
		var button = document.createElement("button");
		button.type = "button";
		button.className = "chip";
		button.dataset.tag = tag;
		button.textContent = tagLabels[tag];
		button.onclick = function () {
			toggleTag(tag);
		};
		tagBox.appendChild(button);
		return button;
	});
	moreTags.onchange = function () {
		if (this.value) toggleTag(this.value);
	};
	var tagOrder = [];
	function fitTags() {
		var focused = document.activeElement, chosen = moreTags.value;
		tagButtons.forEach(function (button) {
			// Keep off-season holidays in More tags until selected.
			var tag = button.dataset.tag, holiday = holidayTags[tag] || tag;
			button.hidden = button.disabled || (holidays[holiday] === false && state.tags.indexOf(holiday) < 0 && state.tags.indexOf(tag) < 0);
		});
		var space = tagBox.getBoundingClientRect().width, gap = parseFloat(getComputedStyle(tagBox).columnGap) || 0;
		// Measure before hiding any chips. Keep active filters reachable first, then fill the row with available tags.
		var chips = tagButtons.filter(function (button) { return !button.hidden; }).map(function (button) {
			var selected = button.getAttribute("aria-pressed") === "true";
			var rank = tagOrder.indexOf(button.dataset.tag);
			return { button: button, width: button.getBoundingClientRect().width, priority: selected ? -1 : rank < 0 ? tagOrder.length : rank };
		});
		chips.sort(function (a, b) { return a.priority - b.priority; });
		chips.forEach(function (chip) {
			chip.button.hidden = chip.width > space;
			if (!chip.button.hidden) space -= chip.width + gap;
		});
		moreTags.length = 1;
		tagButtons.forEach(function (button) {
			if (!button.hidden || button.disabled) return;
			var label = button.textContent;
			if (button.getAttribute("aria-pressed") === "true") label = "Remove " + label;
			moreTags.add(new Option(label, button.dataset.tag));
		});
		moreTags.disabled = moreTags.length === 1;
		if ((tagBox.contains(focused) && focused.hidden) || (focused === moreTags && moreTags.disabled)) {
			var next = moreTags;
			if (moreTags.disabled) {
				next = tagButtons.find(function (b) { return b.dataset.tag === chosen && !b.hidden && !b.disabled; })
					|| tagBox.querySelector("button:not([hidden]):not(:disabled)") || $("search");
			}
			next.focus();
		}
	}
	if (window.ResizeObserver) new ResizeObserver(fitTags).observe(tagBox);
	else window.addEventListener("resize", fitTags);
	if (document.fonts) document.fonts.ready.then(fitTags);
	function showTags(presets) {
		var order = quickTags[state.group] || quickTags[state.collection] || quickTags.all;
		if (tagOrder !== order) {
			tagOrder = order;
			// Keep chip tab order in sync with the collection. More tags stays alphabetical.
			tagButtons.forEach(function (button) { tagBox.appendChild(button); });
			order.slice().reverse().forEach(function (tag) {
				var button = tagButtons.find(function (b) { return b.dataset.tag === tag; });
				if (button) tagBox.insertBefore(button, tagBox.firstChild);
			});
		}
		var available = Object.create(null);
		presets.forEach(function (card) { card.tags.forEach(function (tag) { available[tag] = true; }); });
		tagButtons.forEach(function (button) {
			var tag = button.dataset.tag, selected = state.tags.indexOf(tag) >= 0;
			button.disabled = !selected && !available[tag];
			button.setAttribute("aria-pressed", String(selected));
		});
		fitTags();
	}
	SSO.CATEGORIES.forEach(function (c) {
		$("category").appendChild(new Option(c.label, c.id));
		var group = document.createElement("optgroup");
		group.label = c.label;
		SSO.list().forEach(function (def) {
			if (def.category !== c.id) { return; }
			var o = document.createElement("option");
			o.value = def.id;
			o.textContent = def.name + " (" + Math.max(1, def.presets.length) + ")";
			group.appendChild(o);
		});
		if (group.children.length) { $("type").appendChild(group); }
	});

	function filtered() {
		if (state.sort === "shuffle" && state.seed !== lastSeed) {
			var random = SSO.seeded(state.seed);
			cards.forEach(function (card) { card.rnd = random(); });
			lastSeed = state.seed;
		}
		var q = catalog.words(state.q), words = q.split(" ");
		var flags = state.features ? state.features.split(",") : [];
		var list = cards.filter(function (c) {
			return (!c.def.directOnly || c.preset.gallery || state.type === c.def.id) &&
				(!state.input || c.input === state.input || (state.input === "hosted" && c.hosted) ||
					(c.def.id === "pinataparty" && (state.input === "events" || state.input === "none")) ||
					(c.petEvents && /^(donations|events|chat)$/.test(state.input))) &&
				(state.cat === "all" || c.def.category === state.cat) &&
				(!state.type || c.def.id === state.type) &&
				state.tags.every(function (tag) { return c.tags.indexOf(tag) !== -1; }) &&
				(!state.collection || c.info.uses.indexOf(state.collection) >= 0) &&
				(!state.group || c.info.group === state.group) &&
				(!state.kit || c.preset.kit === state.kit) &&
				(!state.motion || c.info.describe().motion === state.motion) &&
				(!state.daytime || c.info.describe().daytime === state.daytime) &&
				flags.every(function (flag) { return c.info.describe().features.indexOf(flag) >= 0; });
		});
		function contains(text) { return words.every(function (word) { return text.indexOf(word) >= 0; }); }
		if (q) {
			var matches = list.filter(function (c) {
				var name = catalog.words(c.preset.name);
				var terms = c.petEvents ? " donation donations wake events chat" : "";
				if (c.def.id === "pinataparty") terms += " twitch pinata piñata donation donations";
				c.score = name === q ? 4 : name.indexOf(q) >= 0 ? 3 : contains(c.info.describe().specific) ? 2 : contains(c.info.describe().text + terms) ? 1 : 0;
				return c.score > 0;
			});
			// A shared template description can mention an option present in only one preset.
			list = matches.length ? matches : list.filter(function (c) {
				c.score = 0;
				return contains(c.info.describe().text + " " + catalog.words(c.def.description));
			});
		}
		var picks = collectionPicks[state.group] || collectionPicks[state.collection];
		var featured = picks && state.sort === "mix" && !state.type && state.cat === "all" && !q;
		var first = Object.create(null), sets = setsView();
		if (featured) list.forEach(function (card) {
			var id = card.def.id;
			if (!first[id] || (id === "frame" && card.frameOrder < first[id].frameOrder)) first[id] = card;
			var rank = picks.indexOf(id);
			card.featuredRank = first[id] === card && rank >= 0 ? rank : picks.length;
		});
		// A search inside the sets keeps each set together and leads with the set holding the best match.
		var best = Object.create(null);
		if (sets && q) list.forEach(function (card) { var k = card.preset.kit; if (!(k in best) || card.score > best[k]) best[k] = card.score; });
		list.sort(function (a, b) {
			if (sets && q) {
				var ka = a.preset.kit, kb = b.preset.kit;
				if (ka !== kb && best[ka] !== best[kb]) return best[kb] - best[ka];
				if (ka === kb && a.score !== b.score) return b.score - a.score;
			}
			if (sets) return a.kitOrder - b.kitOrder;
			if (q && state.sort === "mix" && a.score !== b.score) return b.score - a.score;
			if (featured && a.featuredRank !== b.featuredRank) return a.featuredRank - b.featuredRank;
			if (state.sort === "name") { return a.preset.name.localeCompare(b.preset.name); }
			if (state.sort === "shuffle") { return a.rnd - b.rnd; }
			if (state.sort === "mix") {
				if (state.type === "frame") return a.frameOrder - b.frameOrder;
				return state.type ? a.mix - b.mix : a.featuredOrder - b.featuredOrder;
			}
			return a.order - b.order;
		});
		if (state.sort === "mix" && !sets && !q && !state.type && state.tags.every(function (tag) {
			return ["winter", "spring", "summer", "autumn", "cozy", "snow"].indexOf(tag) >= 0;
		})) seasonalMix(list, !state.tags.length && flags.indexOf("seasonal") >= 0);
		return list;
	}

	// ---- preview loading queue ----
	var queue = [], loading = 0, activeClip;
	function stopMotion() {
		if (!activeClip) return;
		var clip = activeClip;
		activeClip = null;
		if (clip.release) clip.release();
		if (clip.media.tagName === "VIDEO") {
			clip.media.pause();
			clip.media.removeAttribute("src");
			clip.media.load();
		}
		clip.media.remove();
		clip.box.classList.remove("live-motion");
		clip.button.textContent = "Play preview";
		clip.button.setAttribute("aria-pressed", "false");
	}
	function toggleMotion(box, button, card) {
		var playing = activeClip && activeClip.box === box;
		stopMotion();
		if (playing) return;
		var useVideo = card.preset.previewClip && window.loadSceneClip;
		var media = document.createElement(useVideo ? "video" : "iframe");
		media.setAttribute("aria-hidden", "true");
		media.tabIndex = -1;
		var clip = activeClip = { box: box, media: media, button: button };
		function failed() { if (activeClip === clip) stopMotion(); }
		media.onerror = failed;
		button.textContent = "Stop preview";
		button.setAttribute("aria-pressed", "true");
		if (!useVideo) {
			media.src = "view.html?" + query(card) + "&preview=gallery";
			media._card = card;
			media.onload = function () { if (activeClip === clip) box.classList.add("live-motion"); };
			box.appendChild(media);
			size(box, media, card);
			return;
		}
		media.muted = media.loop = media.playsInline = true;
		box.appendChild(media);
		clip.release = window.loadSceneClip(media, card.preset.previewClip, function () {
			if (activeClip !== clip) return;
			var play = media.play();
			if (play) play.catch(failed);
		});
	}
	var previewObserver = window.IntersectionObserver && new IntersectionObserver(function (entries) {
		entries.forEach(function (entry) {
			var box = entry.target;
			box._near = entry.isIntersecting;
			var img = box.querySelector("img[data-src]");
			if (box._near && img) { img.src = img.dataset.src; img.removeAttribute("data-src"); }
			if (!box._near && activeClip && activeClip.box === box) stopMotion();
			if (!box._live) return;
			if (box._near) {
				queue.push({ box: box, card: box._card });
			} else if (box.firstChild) {
				box.removeChild(box.firstChild);
				if (box._finish) box._finish();
			}
		});
		pump();
	}, { rootMargin: "0px" });
	function pump() {
		if (document.hidden) { return; }
		while (loading < MAX_LOADING && queue.length) {
			var item = queue.shift();
			if (!item.box.isConnected || item.box._card !== item.card || item.box.firstChild || (previewObserver && !item.box._near)) { continue; }
			loading++;
			(function (item) {
				var frame = document.createElement("iframe");
				frame.setAttribute("tabindex", "-1");
				frame.setAttribute("aria-hidden", "true");
				var settle, timeout;
				function finish() {
					if (item.box._finish !== finish) return;
					item.box._finish = null;
					frame.onload = null;
					clearTimeout(settle);
					clearTimeout(timeout);
					loading--;
					pump();
				}
				item.box._finish = finish;
				frame.onload = function () { settle = setTimeout(finish, 250); };
				timeout = setTimeout(finish, 4000);
				frame.src = "view.html?" + query(item.card) + "&preview=gallery";
				frame._card = item.card;
				item.box.appendChild(frame);
				size(item.box, frame, item.card);
			})(item);
		}
	}
	document.addEventListener("visibilitychange", function () { if (document.hidden) stopMotion(); else pump(); });
	function size(box, frame, card) {
		var dims = card.info.describe().size;
		// Match the full-bleed scene poster when playback starts. Widgets keep their inset.
		var full = dims[0] * 9 === dims[1] * 16 && box.querySelector("img") &&
			card.info.uses.some(function (use) { return use === "backgrounds" || use === "breaks"; });
		// The strings enter from the top and both sides. Keep those edges flush in a short card.
		var strings = card.def.id === "corners" && card.preset.values.kind.indexOf("lights-") === 0;
		var rect = full || strings ? box.getBoundingClientRect() : null;
		var w = rect ? rect.width : box.clientWidth, h = rect ? rect.height : box.clientHeight;
		var s = strings ? w / dims[0] : Math.min(w / dims[0], h / dims[1]) * (full ? 1 : 0.94);
		frame.style.width = dims[0] + "px";
		frame.style.height = dims[1] + "px";
		frame.style.left = ((w - dims[0] * s) / 2) + "px";
		frame.style.top = strings ? "0px" : ((h - dims[1] * s) / 2) + "px";
		frame.style.transform = "scale(" + s + ")";
	}

	// Channel art is looked at on a channel page, so it is never previewed over the game scene.
	function thumbBg(card) { return card.def.still && bg === "game" ? "dark" : bg; }

	function pager(el, pages) {
		el.innerHTML = "";
		if (pages < 2) { return; }
		function btn(label, page, disabled, current) {
			var b = document.createElement("button");
			b.type = "button";
			b.className = "pg" + (current ? " on" : "");
			b.textContent = label;
			if (/^\d+$/.test(label)) { b.setAttribute("aria-label", "Page " + label); }
			b.disabled = disabled;
			if (current) { b.setAttribute("aria-current", "page"); }
			b.addEventListener("click", function () {
				state.page = page;
				render(true);
				var current = $("pagerTop").querySelector('[aria-current="page"]');
				if (current) { current.focus(); }
				window.scrollTo(0, $("gallery-filters").getBoundingClientRect().top + window.pageYOffset - 96);
			});
			el.appendChild(b);
		}
		btn("‹ Prev", state.page - 1, state.page <= 1);
		for (var p = 1; p <= pages; p++) {
			if (pages > 9 && p > 2 && p < pages - 1 && Math.abs(p - state.page) > 1) {
				if (el.lastChild && el.lastChild.className !== "pg-gap") { var gap = document.createElement("span"); gap.className = "pg-gap"; gap.textContent = "…"; el.appendChild(gap); }
				continue;
			}
			btn(String(p), p, false, p === state.page);
		}
		btn("Next ›", state.page + 1, state.page >= pages);
	}

	function saveFilters(push) {
		var params = new URLSearchParams();
		["input", "cat", "type", "q", "sort", "seed", "page", "collection", "group", "kit", "features", "motion", "daytime"].forEach(function (key) {
			var value = state[key];
			if (!value || key === "cat" && value === "all" || key === "page" && value === 1 || key === "sort" && value === "mix") return;
			params.set(key, value);
		});
		if (state.tags.length) params.set("tags", state.tags.join(","));
		if (state.view) params.set("view", state.view);
		var filters = params.toString();
		var hash = filters ? "#" + filters : "";
		if (hash !== location.hash || location.href.slice(-1) === "#") {
			var url = location.pathname + location.search + hash;
			try {
				if (push) history.pushState(null, "", url);
				else history.replaceState(null, "", url);
			} catch (e) {}
		}
		galleryFilters = filters || "view=presets";
		if (window.setStudioFavouriteReturn) window.setStudioFavouriteReturn(galleryFilters);
	}

	function render(push) {
		$("input").value = state.input;
		$("collection-select").value = state.collection;
		$("scene-groups").hidden = state.collection !== "backgrounds";
		$("mobile-group").hidden = state.collection !== "backgrounds";
		$("group-select").value = state.group;
		$("kit-groups").hidden = $("mobile-kit").hidden = state.collection !== "kits";
		$("kit-select").value = state.kit;
		if (state.view === "presets" && state.collection !== "backgrounds") state.view = "";
		var view = state.view || (state.collection === "backgrounds" ? "designs" : "presets");
		$("group-designs").checked = view === "designs";
		var flags = state.features ? state.features.split(",") : [];
		var backgrounds = state.collection === "backgrounds";
		if (!backgrounds) {
			state.motion = state.daytime = "";
			flags = flags.filter(function (key) { return !Object.prototype.hasOwnProperty.call(catalog.backgroundFeatures, key); });
			state.features = flags.join(",");
		}
		$("motion-filter").hidden = $("daytime-filter").hidden = !backgrounds;
		Object.keys(catalog.backgroundFeatures).forEach(function (key) {
			$("feature-filters").querySelector('[data-feature="' + key + '"]').hidden = !backgrounds;
		});
		$("motion").value = state.motion;
		$("daytime").value = state.daytime;
		var filterCount = flags.length + [state.input, state.type, state.motion, state.daytime, state.cat !== "all"].filter(Boolean).length;
		$("filter-toggle").textContent = filterCount ? "Filters (" + filterCount + ")" : "Filters";
		$("clear-filters").hidden = !filterCount && !state.q && !state.tags.length;
		function markButtons(selector, attr, keys) {
			document.querySelectorAll(selector).forEach(function (b) { b.setAttribute("aria-pressed", String(keys.indexOf(b.getAttribute(attr)) >= 0)); });
		}
		markButtons("#collections button", "data-collection", [state.collection]);
		markButtons("#scene-groups button", "data-group", [state.group]);
		markButtons("#kit-groups button", "data-kit", [state.kit]);
		markButtons("#feature-filters button", "data-feature", flags);
		$("category").value = state.cat;
		$("type").value = state.type;
		quickFilters.forEach(function (button) {
			var active = button.dataset.input ? state.input === button.dataset.input : button.dataset.type ? state.type === button.dataset.type : state.cat === button.dataset.cat && !state.type;
			button.setAttribute("aria-pressed", String(active));
		});
		var segs = document.querySelectorAll(".seg button");
		for (var j = 0; j < segs.length; j++) { segs[j].className = String(cols) === segs[j].getAttribute("data-cols") ? "on" : ""; segs[j].setAttribute("aria-pressed", String(!!segs[j].className)); }
		document.body.style.setProperty("--cols", cols);
		document.body.setAttribute("data-cols", cols);

		var presets = filtered(), list = [], families = Object.create(null), pickedCard;
		showTags(presets);
		presets.forEach(function (card) {
			if (state.pick === card.def.id + "." + card.index || (card.def.id === "frame" && state.pick === "frame:" + card.preset.name)) pickedCard = card;
			var family = view === "designs" && card.info.family;
			if (family && families[family]) {
				if (state.collection === "backgrounds" && card.info.mode === "Background" && !state.q) families[family].unshift(card);
				else families[family].push(card);
				return;
			}
			var variants = [card];
			list.push(variants);
			if (family) families[family] = variants;
		});
		// A set is small and belongs together, so the sets are never split across pages.
		var sets = setsView(), per = sets ? Math.max(1, list.length) : cols * 4;
		var pages = Math.max(1, Math.ceil(list.length / per));
		if (pickedCard) {
			var position = list.findIndex(function (variants) { return variants.indexOf(pickedCard) >= 0; });
			state.page = Math.floor(position / per) + 1;
		}
		state.page = SSO.clamp(state.page, 1, pages);
		var slice = list.slice((state.page - 1) * per, state.page * per);
		$("count").textContent = list.length === presets.length ? presets.length + (presets.length === 1 ? " preset" : " presets") : list.length + " designs · " + presets.length + " presets";
		pager($("pagerTop"), pages);
		pager($("pagerBottom"), pages);

		queue = [];
		stopMotion();
		if (previewObserver) { previewObserver.disconnect(); }
		var grid = $("grid");
		grid.querySelectorAll(".thumb").forEach(function (box) { if (box._finish) box._finish(); });
		grid.innerHTML = "";
		if (!slice.length) {
			grid.innerHTML = '<div class="empty">No overlays match these filters.</div>';
		}
		saveFilters(push);
		var pickedLink, lastKit = "";
		slice.forEach(function (variants) {
			var kit = sets && !state.kit && kitById(variants[0].preset.kit);
			if (kit && kit.id !== lastKit) {
				lastKit = kit.id;
				var heading = document.createElement("h2");
				heading.className = "kit-heading";
				heading.textContent = kit.name;
				kitColors(heading, kit);
				grid.appendChild(heading);
			}
			var selected = pickedCard ? variants.indexOf(pickedCard) : -1;
			var link = drawCard(variants, selected);
			if (selected >= 0) pickedLink = link;
		});
		state.pick = "";
		if (pickedLink) {
			pickedLink.focus();
			pickedLink.scrollIntoView({ block: "center" });
		}
		pump();
	}

	function drawCard(variants, selected) {
		var card = variants[Math.max(selected, 0)], wrap = document.createElement("div");
		wrap.className = "studio-card-wrap";
		var a = document.createElement("a");
		a.className = "card";
		a.innerHTML = '<div class="thumb"></div><div class="meta"><div><div class="name"></div><div class="sub"></div></div><span class="btn small">Customize</span></div>';
		wrap.appendChild(a);
		var box = a.querySelector(".thumb"), star, play;
		if (variants.length > 1) {
			var label = document.createElement("label");
			label.className = "design-variants";
			label.textContent = "Preset";
			var select = document.createElement("select");
			select.setAttribute("aria-label", "Preset for " + card.preset.name);
			variants.forEach(function (c, i) {
				var mode = c.info.mode;
				var unique = mode && variants.filter(function (v) { return v.info.mode === mode; }).length === 1;
				var optionLabel = unique ? mode : c.preset.name;
				if (!unique && variants.some(function (v) { return v !== c && v.preset.name === c.preset.name; })) {
					optionLabel = c.preset.name + " (" + c.def.name + ")";
				}
				var option = new Option(optionLabel, i);
				option.title = c.preset.name;
				select.add(option);
			});
			select.selectedIndex = Math.max(selected, 0);
			select.onchange = function () { card = variants[Number(this.value)]; update(); };
			label.appendChild(select);
			wrap.appendChild(label);
		}
		if (window.overlayFavouriteButton) {
			star = window.overlayFavouriteButton(function () { return { kind: "studio", path: query(card), name: card.preset.name + " (" + card.def.name + ")" }; });
			wrap.appendChild(star.button);
		}
		$("grid").appendChild(wrap);
		function useLive() {
			if (play) {
				if (activeClip && activeClip.box === box) stopMotion();
				play.remove(); play = null;
			}
			box._live = true;
			if (previewObserver) previewObserver.observe(box);
			else queue.push({ box: box, card: card });
			if (box._near) queue.push({ box: box, card: card });
			pump();
		}
		function update() {
			if (activeClip && activeClip.box === box) stopMotion();
			if (previewObserver) previewObserver.unobserve(box);
			if (box._finish) box._finish();
			box.textContent = "";
			box._live = false;
			box._card = card;
			if (play) { play.remove(); play = null; }
			if (star) star.update();
			var scene = card.info.uses.some(function (k) { return k === "breaks" || k === "backgrounds" || k === "art"; });
			wrap.classList.toggle("scene-card", scene || (card.def.id === "frame" && !!card.preset.thumbnail) || !!card.preset.companion || !!card.preset.kit);
			wrap.classList.toggle("wide-artwork", !!card.preset.thumbnail && card.info.describe().size[0] / card.info.describe().size[1] <= 2);
			box.className = "thumb bg-" + thumbBg(card);
			var pick = card.def.id === "frame" ? "frame:" + card.preset.name : card.def.id + "." + card.index;
			var back = "#gallery=" + encodeURIComponent(galleryFilters + "&pick=" + encodeURIComponent(pick));
			a.href = "editor.html?" + query(card) + (card.petEvents && state.input === "donations" ? "&wake=donations" : "") + back;
			wrap.querySelectorAll(".companion-link").forEach(function (link) { link.remove(); });
			var kit = kitById(card.preset.kit);
			(card.matches || []).forEach(function (match) {
				var link = document.createElement("a");
				link.className = "companion-link";
				link.href = "editor.html?" + query(match.card) + back;
				link.textContent = match.label;
				link.setAttribute("aria-label", match.label + " for " + card.preset.name);
				wrap.appendChild(link);
			});
			// A piece of a set points at the whole set, unless the whole set is what is on screen.
			if (kit && (!setsView() || narrowed())) {
				var companion = document.createElement("a");
				companion.className = "companion-link";
				companion.href = "#collection=kits&kit=" + kit.id;
				companion.textContent = "See the full " + kit.name + " set";
				companion.onclick = function (event) {
					if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
					event.preventDefault(); showKit(kit);
				};
				wrap.appendChild(companion);
			}
			a.querySelector(".name").textContent = card.preset.name;
			var sub = a.querySelector(".sub");
			sub.textContent = card.def.name === card.preset.name ? catalog.groups[card.info.group] || catalog.collections[card.info.uses[0]] : card.def.name;
			function badge(label, title) {
				var b = document.createElement("span");
				b.className = "obs-chip"; b.textContent = label;
				if (title) b.title = title;
				sub.appendChild(document.createTextNode(" ")); sub.appendChild(b);
			}
			var labels = { donations: "Donation alerts", events: "Event alerts", chat: "Live chat", hosted: "Via Multi-Alerts" };
			var alerts = {
				donation: "Donation alerts", bits: "Bits", follow: "Follows", subscription: "Subscriptions",
				giftsub: "Gift subs", raid: "Raids", hype: "Hype Train", like: "Likes", share: "Shares", firstchat: "First chat"
			};
			var manualPinata = card.def.id === "pinataparty" && state.input === "none";
			if (card.def.heartGame) {
				var input = card.preset.values.count || card.def.defaultCount;
				var activityLabels = { follows: "Follows", subs: "Subscriptions", reactions: "Reactions" };
				badge(card.def.namedLikes ? "Named likes" : activityLabels[input] || "Likes & hearts");
			} else if (twitchPinata(card)) {
				badge("Twitch Piñata", "Keep popout chat open in Twitch Standard mode");
			} else if (manualPinata) {
				badge("Manual / OBS", "Can play when OBS shows the source");
			} else if (card.def.id === "pinataparty") {
				badge(labels[state.input] || (/\bdonations?\b/i.test(state.q) ? labels.donations : "Donations or Twitch Piñata"));
			} else if (card.petEvents && labels[state.input]) badge(labels[state.input]);
			else if (alerts[card.trigger]) badge(alerts[card.trigger], "Enter your SSN session ID in the editor for live alerts");
			else if (labels[card.input]) badge(labels[card.input]);
			if (OBS_TEMPLATES.indexOf(card.def.id) >= 0 && !twitchPinata(card) && !manualPinata) {
				var onShow = card.def.fields.some(function (f) { return f.key === "onshow"; });
				badge("OBS", onShow ? "Can play when OBS shows the source" : "Uses OBS browser source events");
			}
			if (card.def.still) badge("PNG", "Downloadable channel artwork");
			var poster = twitchPinata(card) ? "scenery/previews/pinataparty-twitch.webp" : card.preset.thumbnail || catalog.poster(card.def.id, card.preset.name);
			if (poster) {
				var img = document.createElement("img");
				img.loading = "lazy"; img.decoding = "async"; img.alt = "";
				img.onerror = function () { if (img.parentNode === box) { img.remove(); useLive(); } };
				if (previewObserver) { img.dataset.src = poster; previewObserver.observe(box); } else img.src = poster;
				box.appendChild(img);
			} else useLive();
			if (poster && !card.def.still && card.preset.motionPreview !== false && card.info.describe().motion !== "still") {
				play = document.createElement("button");
				play.type = "button"; play.className = "motion-preview"; play.textContent = "Play preview";
				play.setAttribute("aria-label", "Motion preview of " + card.preset.name);
				play.setAttribute("aria-pressed", "false");
				play.onclick = function () { toggleMotion(box, play, card); };
				wrap.appendChild(play);
				if (previewObserver) previewObserver.observe(box);
			}
		}
		update();
		return a;
	}
	var st;
	$("search").addEventListener("input", function () { clearTimeout(st); st = setTimeout(function () { state.q = $("search").value; state.page = 1; render(); }, 200); });
	$("sort").addEventListener("change", function () {
		state.sort = this.value;
		state.seed = state.sort === "shuffle" ? Math.random().toString(36).slice(2) : "";
		state.page = 1;
		render();
	});
	$("input").addEventListener("change", function () { state.input = this.value; state.page = 1; render(); });
	$("category").addEventListener("change", function () {
		state.cat = this.value;
		if (state.type && state.cat !== "all" && SSO.get(state.type).category !== state.cat) { state.type = ""; }
		state.page = 1;
		render();
	});
	$("type").addEventListener("change", function () {
		state.type = $("type").value;
		if (state.type && state.cat !== "all" && SSO.get(state.type).category !== state.cat) { state.cat = "all"; }
		state.page = 1;
		render();
	});
	$("bgpick").addEventListener("change", function () {
		bg = $("bgpick").value;
		SSO.store.set("gallery-bg", bg);
		var thumbs = document.querySelectorAll(".thumb");
		for (var i = 0; i < thumbs.length; i++) {
			thumbs[i].classList.remove("bg-game", "bg-dark", "bg-light", "bg-checker");
			thumbs[i].classList.add("bg-" + thumbBg(thumbs[i]._card));
		}
	});
	var segs = document.querySelectorAll(".seg button");
	for (var k = 0; k < segs.length; k++) {
		segs[k].addEventListener("click", function () {
			cols = parseInt(this.getAttribute("data-cols"), 10);
			SSO.store.set("gallery-cols", String(cols));
			state.page = 1;
			render();
		});
	}
	var rt;
	window.addEventListener("resize", function () {
		clearTimeout(rt);
		rt = setTimeout(function () {
			var frames = document.querySelectorAll(".thumb iframe");
			for (var i = 0; i < frames.length; i++) { size(frames[i].parentNode, frames[i], frames[i]._card); }
		}, 150);
	});
	readFilters();
	render();
})();
