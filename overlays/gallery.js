(function () {
	var $ = function (id) { return document.getElementById(id); };
	document.querySelector(".studio-skip").addEventListener("click", function (event) {
		event.preventDefault();
		$("gallery").focus();
		window.scrollTo(0, 0);
	});
	var OBS_TEMPLATES = ["pets", "status", "scenename", "scenetimer", "rundown", "recap", "livetimer", "growth", "lowerthirdfx", "coins3d", "winner", "fireworks", "namedraw", "podium", "moment", "raid", "numberdraw", "dice", "spinner", "coinflip", "carddraw", "listdraw", "crystalball", "rps", "followburst", "subforge", "giftdrop", "tipchest", "cheergems", "stickerpop", "neonthanks", "raidfleet", "levelup", "clink", "meteor", "dragon", "vault", "launch", "storm", "supernova", "tipplane", "tomatosplat", "glassbreak", "donuttoss"];
	var catalog = window.StudioCollections;
	var MAX_LOADING = 2;
	var firstPicks = ["lastlighthouse", "donuttoss", "retroplay", "photo", "clover", "banner", "frame", "liquidlight", "arcadebreak", "clock", "givingtree", "lowerthird"];
	var collectionPicks = {
		breaks: ["lastlighthouse", "arcadebreak", "screen", "vscreen", "rainhouse", "countscreen"],
		backgrounds: ["lastlighthouse", "retroplay", "liquidlight", "backdrop", "photo", "tinyworld", "city", "retrofight"],
		arcade: ["retroplay", "tmnt", "retrofight", "hordes", "starpatrol", "relicparty", "arcadebreak"],
		frames: ["frame", "clover", "corners", "photoframe"], alerts: ["donuttoss", "givingtree", "meteor", "raid"],
		activities: ["clover", "dice", "trivia", "spinner"], shops: ["givingtree", "merch", "tipmenu", "vshop"],
		widgets: ["banner", "clock", "lowerthird", "nowplaying"]
	};
	var state = { input: "", cat: "all", type: "", tags: [], q: "", sort: "mix", page: 1 };
	var galleryFilters = "";
	var quickTags = ["retro", "cyber", "gaming", "cozy"];
	var tagLabels = Object.create(null);
	SSO.VIBES.forEach(function (style) { tagLabels[style[0]] = style[1]; });
	tagLabels.cyber = "Neon / cyber";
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
		state.tags = tags.filter(function (tag, index) { return tagLabels[tag] && tags.indexOf(tag) === index; });
		state.q = hash.get("q") || "";
		state.collection = Object.prototype.hasOwnProperty.call(catalog.collections, hash.get("collection")) ? hash.get("collection") : "";
		state.group = state.collection === "backgrounds" && Object.prototype.hasOwnProperty.call(catalog.groups, hash.get("group")) ? hash.get("group") : "";
		state.features = (hash.get("features") || "").split(",").filter(function (key) { return Object.prototype.hasOwnProperty.call(catalog.features, key); }).join(",");
		var legacy = ["cat", "type", "input", "vibe", "sort", "page"].some(function (k) { return hash.has(k); });
		state.view = hash.get("view");
		if (state.view !== "designs" && state.view !== "presets") {
			state.view = !state.collection && !state.features && !hash.has("tags") && legacy || SSO.store.get("gallery-view") === "presets" ? "presets" : "designs";
		}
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
				def: def, input: input, hosted: alertMedia,
				preset: preset,
				info: catalog.metadata(def, preset, defaults, liveChat),
				tags: preset.tags || [],
				index: idx,
				order: catOrder.indexOf(def.category) * 100000 + ti * 100 + idx,
				// Featured mix: the first style of every type, one category after another, then the second
				// styles, and so on. The first page shows the range instead of sixty banners in a row.
				mix: idx * 1000000 + typeRank[def.id] * 1000 + catOrder.indexOf(def.category)
			});
		});
	});

	function query(card) {
		return card.query || (card.query = SSO.presetQuery(card.def, card.preset));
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
			screen.info.family = background.info.family = "engine-" + engine + "-" + background.index;
			screen.info.group = background.info.group;
			if (screen.info.uses.indexOf("backgrounds") < 0) screen.info.uses.push("backgrounds");
		});
	});
	function chooseCollection(key) {
		state.collection = key;
		state.group = "";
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
		state.q = state.input = state.type = state.features = "";
		state.tags = [];
		state.cat = "all"; state.page = 1; $("search").value = ""; render();
	};
	$("group-designs").onchange = function () {
		state.view = this.checked ? "designs" : "presets";
		SSO.store.set("gallery-view", state.view);
		state.page = 1; render();
	};
	var quickFilters = document.querySelectorAll(".quick-filters button");
	quickFilters.forEach(function (button) {
		button.addEventListener("click", function () {
			var clear = button.getAttribute("aria-pressed") === "true";
			if (!clear) { state.collection = ""; state.group = ""; }
			state.type = clear ? "" : button.dataset.type || "";
			state.cat = clear ? "all" : (state.type ? SSO.get(state.type).category : button.dataset.cat || "all");
			state.input = clear ? "" : button.dataset.input || "";
			$("input").value = state.input;
			state.page = 1;
			render();
		});
	});
	var otherTags = Object.keys(tagLabels).filter(function (tag) { return quickTags.indexOf(tag) === -1; })
		.sort(function (a, b) { return tagLabels[a].localeCompare(tagLabels[b]); });
	function toggleTag(tag) {
		var pos = state.tags.indexOf(tag);
		if (pos < 0) state.tags.push(tag);
		else state.tags.splice(pos, 1);
		state.page = 1;
		render();
	}
	quickTags.concat(otherTags).forEach(function (tag) {
		var button = document.createElement("button");
		button.type = "button";
		button.className = "chip";
		button.dataset.tag = tag;
		button.textContent = tagLabels[tag];
		button.onclick = function () {
			toggleTag(tag);
			if (button.hidden) $("more-tags").focus();
		};
		$("tag-buttons").appendChild(button);
	});
	$("more-tags").onchange = function () { if (this.value) toggleTag(this.value); };
	function showTags(presets) {
		var available = Object.create(null);
		presets.forEach(function (card) { card.tags.forEach(function (tag) { available[tag] = true; }); });
		$("tag-buttons").querySelectorAll("button").forEach(function (button) {
			var tag = button.dataset.tag, selected = state.tags.indexOf(tag) >= 0;
			button.hidden = !selected && quickTags.indexOf(tag) < 0;
			button.disabled = !selected && !available[tag];
			button.setAttribute("aria-pressed", String(selected));
		});
		var more = $("more-tags");
		more.length = 1;
		otherTags.forEach(function (tag) {
			if (available[tag] && state.tags.indexOf(tag) < 0) more.add(new Option(tagLabels[tag], tag));
		});
		more.disabled = more.length === 1;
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
				(!state.input || c.input === state.input || (state.input === "hosted" && c.hosted)) &&
				(state.cat === "all" || c.def.category === state.cat) &&
				(!state.type || c.def.id === state.type) &&
				state.tags.every(function (tag) { return c.tags.indexOf(tag) !== -1; }) &&
				(!state.collection || c.info.uses.indexOf(state.collection) >= 0) &&
				(!state.group || c.info.group === state.group) &&
				flags.every(function (flag) { return c.info.describe().features.indexOf(flag) >= 0; });
		});
		function contains(text) { return words.every(function (word) { return text.indexOf(word) >= 0; }); }
		if (q) {
			var matches = list.filter(function (c) {
				var name = catalog.words(c.preset.name);
				c.score = name === q ? 4 : name.indexOf(q) >= 0 ? 3 : contains(c.info.describe().specific) ? 2 : contains(c.info.describe().text) ? 1 : 0;
				return c.score > 0;
			});
			// A shared template description can mention an option present in only one preset.
			list = matches.length ? matches : list.filter(function (c) {
				c.score = 0;
				return contains(c.info.describe().text + " " + catalog.words(c.def.description));
			});
		}
		var featured = state.sort === "mix" && state.view === "designs" && !state.type && state.cat === "all" && !q;
		var picks = collectionPicks[state.group] || collectionPicks[state.collection] || firstPicks;
		var first = Object.create(null);
		if (featured) list.forEach(function (card) {
			var id = card.def.id;
			if (!first[id]) first[id] = card;
			var rank = picks.indexOf(id);
			card.featuredRank = first[id] === card && rank >= 0 ? rank : picks.length;
		});
		list.sort(function (a, b) {
			if (q && state.sort === "mix" && a.score !== b.score) return b.score - a.score;
			if (featured && a.featuredRank !== b.featuredRank) return a.featuredRank - b.featuredRank;
			if (state.sort === "name") { return a.preset.name.localeCompare(b.preset.name); }
			if (state.sort === "shuffle") { return a.rnd - b.rnd; }
			if (state.sort === "mix") { return a.mix - b.mix; }
			return a.order - b.order;
		});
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
			media.src = "view.html?" + query(card) + "&preview";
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
				frame.src = "view.html?" + query(item.card) + "&preview";
				frame._card = item.card;
				item.box.appendChild(frame);
				size(item.box, frame, item.card);
			})(item);
		}
	}
	document.addEventListener("visibilitychange", function () { if (document.hidden) stopMotion(); else pump(); });
	function size(box, frame, card) {
		var dims = card.info.describe().size;
		var s = Math.min(box.clientWidth / dims[0], box.clientHeight / dims[1]) * 0.94;
		frame.style.width = dims[0] + "px";
		frame.style.height = dims[1] + "px";
		frame.style.left = ((box.clientWidth - dims[0] * s) / 2) + "px";
		frame.style.top = ((box.clientHeight - dims[1] * s) / 2) + "px";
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
				render();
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

	function saveFilters() {
		var params = new URLSearchParams();
		["input", "cat", "type", "q", "sort", "seed", "page", "collection", "group", "features"].forEach(function (key) {
			var value = state[key];
			if (!value || key === "cat" && value === "all" || key === "page" && value === 1 || key === "sort" && value === "mix") return;
			params.set(key, value);
		});
		if (state.tags.length) params.set("tags", state.tags.join(","));
		var legacy = !state.collection && !state.features && !state.tags.length && ["cat", "type", "input", "sort", "page"].some(function (key) { return params.has(key); });
		if (state.view !== (legacy ? "presets" : "designs") || !legacy && (state.page > 1 || SSO.store.get("gallery-view") === "presets")) params.set("view", state.view);
		var hash = "#" + params.toString();
		if (hash !== location.hash && (hash !== "#" || location.hash)) {
			try { history.replaceState(null, "", hash); } catch (e) {}
		}
		params.set("view", state.view);
		galleryFilters = params.toString();
		if (window.setStudioFavouriteReturn) window.setStudioFavouriteReturn(galleryFilters);
	}

	function render() {
		$("input").value = state.input;
		$("collection-select").value = state.collection;
		$("scene-groups").hidden = state.collection !== "backgrounds";
		$("mobile-group").hidden = state.collection !== "backgrounds";
		$("group-select").value = state.group;
		$("group-designs").checked = state.view === "designs";
		var flags = state.features ? state.features.split(",") : [];
		var filterCount = flags.length + [state.input, state.type, state.cat !== "all"].filter(Boolean).length;
		$("filter-toggle").textContent = filterCount ? "Filters (" + filterCount + ")" : "Filters";
		$("clear-filters").hidden = !filterCount && !state.q && !state.tags.length;
		function markButtons(selector, attr, keys) {
			document.querySelectorAll(selector).forEach(function (b) { b.setAttribute("aria-pressed", String(keys.indexOf(b.getAttribute(attr)) >= 0)); });
		}
		markButtons("#collections button", "data-collection", [state.collection]);
		markButtons("#scene-groups button", "data-group", [state.group]);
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
			if (state.pick && state.pick === card.def.id + "." + card.index) pickedCard = card;
			var family = state.view === "designs" && card.info.family;
			if (family && families[family]) {
				if (state.collection === "backgrounds" && card.info.mode === "Background" && !state.q) families[family].unshift(card);
				else families[family].push(card);
				return;
			}
			var variants = [card];
			list.push(variants);
			if (family) families[family] = variants;
		});
		var per = cols * 4;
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
		saveFilters();
		var pickedLink;
		slice.forEach(function (variants) {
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
				var option = new Option(unique ? mode : c.preset.name, i);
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
			wrap.classList.toggle("scene-card", scene);
			wrap.classList.toggle("wide-artwork", !!card.preset.thumbnail && card.info.describe().size[0] / card.info.describe().size[1] <= 2);
			box.className = "thumb bg-" + thumbBg(card);
			a.href = "editor.html?" + query(card) + "#gallery=" + encodeURIComponent(galleryFilters + "&pick=" + card.def.id + "." + card.index);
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
			if (labels[card.input]) badge(labels[card.input]);
			if (OBS_TEMPLATES.indexOf(card.def.id) >= 0) badge("OBS", "Reacts to OBS scene changes or going live");
			if (card.def.still) badge("PNG", "Downloadable channel artwork");
			var poster = card.preset.thumbnail || catalog.poster(card.def.id, card.preset.name);
			if (poster) {
				var img = document.createElement("img");
				img.loading = "lazy"; img.decoding = "async"; img.alt = "";
				img.onerror = function () { if (img.parentNode === box) { img.remove(); useLive(); } };
				if (previewObserver) { img.dataset.src = poster; previewObserver.observe(box); } else img.src = poster;
				box.appendChild(img);
			} else useLive();
			if (poster && !card.def.still) {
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
		for (var i = 0; i < thumbs.length; i++) { thumbs[i].className = "thumb bg-" + thumbBg(thumbs[i]._card); }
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
