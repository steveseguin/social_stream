(function () {
	var $ = function (id) { return document.getElementById(id); };
	document.querySelector(".studio-skip").addEventListener("click", function (event) {
		event.preventDefault();
		$("gallery").focus();
		window.scrollTo(0, 0);
	});
	var OBS_TEMPLATES = ["pets", "status", "scenename", "scenetimer", "rundown", "recap", "livetimer", "growth", "lowerthirdfx", "coins3d", "winner", "fireworks", "namedraw", "podium", "moment", "raid", "numberdraw", "dice", "spinner", "coinflip", "carddraw", "listdraw", "crystalball", "rps", "followburst", "subforge", "giftdrop", "tipchest", "cheergems", "stickerpop", "neonthanks", "raidfleet", "levelup", "clink", "meteor", "dragon", "vault", "launch", "storm", "supernova", "tipplane", "tomatosplat", "glassbreak", "donuttoss"];
	var MAX_LOADING = 4;
	var state = { input: "", cat: "all", type: "", vibe: "", q: "", sort: "mix", page: 1 };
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
		state.vibe = SSO.VIBES.some(function (v) { return v[0] === vibe; }) ? vibe : "";
		state.q = hash.get("q") || "";
		state.type = SSO.get(hash.get("type") || "") ? hash.get("type") : "";
		state.sort = ["mix", "cat", "name", "shuffle"].indexOf(hash.get("sort")) !== -1 ? hash.get("sort") : "mix";
		state.page = Math.max(1, parseInt(hash.get("page"), 10) || 1);
		$("search").value = state.q;
		$("sort").value = state.sort;
	}
	readFilters();
	window.addEventListener("hashchange", function () { readFilters(); render(); });

	// ---- all cards (built once, rendered per page) ----
	var catOrder = SSO.CATEGORIES.map(function (c) { return c.id; });
	var cards = [];
	// Position of each overlay type inside its own category, for the mixed order.
	var typeRank = {}, perCat = {};
	SSO.list().forEach(function (def) { perCat[def.category] = perCat[def.category] || 0; typeRank[def.id] = perCat[def.category]++; });
	SSO.list().forEach(function (def, ti) {
		var hosted = def.fields.some(function (f) { return f.live; });
		var liveChat = def.fields.some(function (f) { return f.key === "session" && f.group === "Chat"; });
		(def.presets.length ? def.presets : [{ name: def.name, values: {} }]).forEach(function (preset, idx) {
			var trigger = SSO.alertFor(def, preset.values || {});
			var alertMedia = hosted || !!trigger || (def.photoURL && preset.values && preset.values.scene === "fireside-holiday");
			var input = def.galleryInput || (SSO.isDonationTrigger(trigger) ? "donations" : trigger ? "events" : liveChat ? "chat" : alertMedia ? "hosted" : "none");
			cards.push({
				def: def, input: input, hosted: alertMedia,
				preset: preset,
				query: SSO.presetQuery(def, preset),
				tags: preset.tags || [],
				presetText: [def.name, preset.name, def.category].concat(preset.tags || []).join(" ").toLowerCase(),
				text: (def.name + " " + preset.name + " " + def.description + " " + def.category + " " + (preset.tags || []).join(" ")).toLowerCase(),
				order: catOrder.indexOf(def.category) * 100000 + ti * 100 + idx,
				// Featured mix: the first style of every type, one category after another, then the second
				// styles, and so on. The first page shows the range instead of sixty banners in a row.
				mix: idx * 1000000 + typeRank[def.id] * 1000 + catOrder.indexOf(def.category),
				rnd: Math.random()
			});
		});
	});

	var quickFilters = document.querySelectorAll(".quick-filters button");
	quickFilters.forEach(function (button) {
		button.addEventListener("click", function () {
			var clear = button.getAttribute("aria-pressed") === "true";
			state.type = clear ? "" : button.dataset.type || "";
			state.cat = clear ? "all" : (state.type ? SSO.get(state.type).category : button.dataset.cat || "all");
			state.input = clear ? "" : button.dataset.input || "";
			$("input").value = state.input;
			state.page = 1;
			render();
		});
	});
	SSO.VIBES.forEach(function (v) { $("vibe").appendChild(new Option(v[1], v[0])); });
	$("vibe").addEventListener("change", function () {
		state.vibe = this.value;
		state.page = 1;
		render();
	});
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
		var q = state.q.trim().toLowerCase();
		var seasonal = /\b(fall|autumn|winter|spring|summer|christmas|halloween|thanksgiving|easter)\b/.test(q);
		var words = q.replace(/\bfall\b/g, "autumn").split(/\s+/);
		var list = cards.filter(function (c) {
			return (!c.def.directOnly || c.preset.gallery || state.type === c.def.id) &&
				(!state.input || c.input === state.input || (state.input === "hosted" && c.hosted)) &&
				(state.cat === "all" || c.def.category === state.cat) &&
				(!state.type || c.def.id === state.type) &&
				(!state.vibe || c.tags.indexOf(state.vibe) !== -1) &&
				(!q || (seasonal ? words.every(function (word) { return c.presetText.indexOf(word) !== -1; }) : c.text.indexOf(q) !== -1));
		});
		list.sort(function (a, b) {
			if (state.sort === "name") { return a.preset.name.localeCompare(b.preset.name); }
			if (state.sort === "shuffle") { return a.rnd - b.rnd; }
			if (state.sort === "mix") { return a.mix - b.mix; }
			return a.order - b.order;
		});
		return list;
	}

	// ---- preview loading queue ----
	var queue = [], loading = 0, stopClips = [];
	var previewObserver = window.IntersectionObserver && new IntersectionObserver(function (entries) {
		entries.forEach(function (entry) {
			var box = entry.target;
			box._near = entry.isIntersecting;
			if (box._near) {
				queue.push({ box: box, card: box._card });
			} else if (box.firstChild) {
				box.removeChild(box.firstChild);
			}
		});
		pump();
	}, { rootMargin: "120px" });
	function pump() {
		if (document.hidden) { return; }
		while (loading < MAX_LOADING && queue.length) {
			var item = queue.shift();
			if (!item.box.isConnected || item.box.firstChild || (previewObserver && !item.box._near)) { continue; }
			loading++;
			(function (item) {
				var frame = document.createElement("iframe");
				frame.setAttribute("tabindex", "-1");
				frame.setAttribute("aria-hidden", "true");
				var done = false;
				var finish = function () { if (!done) { done = true; loading--; pump(); } };
				frame.onload = function () { setTimeout(finish, 250); };
				setTimeout(finish, 4000);
				frame.src = "view.html?" + item.card.query + "&preview";
				frame._card = item.card;
				item.box.appendChild(frame);
				size(item.box, frame, item.card);
			})(item);
		}
	}
	document.addEventListener("visibilitychange", pump);
	function size(box, frame, card) {
		var dims = card.def.sizeFor ? card.def.sizeFor(SSO.readConfig(card.def, card.query), true) : card.def.size;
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

	function render() {
		$("vibe").value = state.vibe;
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

		var list = filtered();
		var per = cols * 4;
		var pages = Math.max(1, Math.ceil(list.length / per));
		state.page = SSO.clamp(state.page, 1, pages);
		var slice = list.slice((state.page - 1) * per, state.page * per);
		$("count").textContent = list.length + " overlay" + (list.length === 1 ? "" : "s");
		pager($("pagerTop"), pages);
		pager($("pagerBottom"), pages);

		queue = [];
		stopClips.forEach(function (stop) { stop(); });
		stopClips = [];
		if (previewObserver) { previewObserver.disconnect(); }
		var grid = $("grid");
		grid.innerHTML = "";
		if (!slice.length) {
			grid.innerHTML = '<div class="empty">No overlays match. Try another vibe or clear the search.</div>';
		}
		slice.forEach(function (card) {
			var a = document.createElement("a");
			a.className = "card";
			a.href = "editor.html?" + card.query;
			a.innerHTML = '<div class="thumb"></div><div class="meta"><div><div class="name"></div><div class="sub"></div></div><span class="btn small">Customize</span></div>';
			a.querySelector(".thumb").className = "thumb bg-" + thumbBg(card);
			a.querySelector(".name").textContent = card.preset.name;
			var sub = a.querySelector(".sub");
			sub.textContent = card.def.name;
			var labels = { donations: "Donation alerts", events: "Event alerts", chat: "Live chat", hosted: "Via Multi-Alerts" };
			if (labels[card.input]) {
				var badge = document.createElement("span");
				badge.className = "obs-chip"; badge.textContent = labels[card.input];
				sub.appendChild(document.createTextNode(" ")); sub.appendChild(badge);
			}
			if (OBS_TEMPLATES.indexOf(card.def.id) !== -1) { sub.insertAdjacentHTML("beforeend", ' <span class="obs-chip" title="Reacts to OBS scene changes / going live">OBS</span>'); }
			if (card.def.still) { sub.insertAdjacentHTML("beforeend", ' <span class="obs-chip" title="A picture you download, not an OBS link">PNG</span>'); }
			if (window.overlayFavouriteButton) {
				var wrap = document.createElement("div");
				wrap.className = "studio-card-wrap";
				wrap.appendChild(a);
				var star = window.overlayFavouriteButton(function () {
					return { kind: "studio", path: card.query, name: card.preset.name + " (" + card.def.name + ")" };
				});
				wrap.appendChild(star.button);
				grid.appendChild(wrap);
			} else { grid.appendChild(a); }
			var box = a.querySelector(".thumb");
			box._card = card;
			if (card.preset.previewClip && window.watchScenePreview) {
				var clip = document.createElement("video");
				clip.muted = true;
				clip.loop = true;
				clip.playsInline = true;
				clip.preload = "none";
				clip.setAttribute("aria-hidden", "true");
				clip.poster = card.preset.thumbnail;
				clip.dataset.sceneClip = card.preset.previewClip;
				box.appendChild(clip);
				stopClips.push(window.watchScenePreview(clip, a));
			} else if (card.preset.thumbnail) {
				var image = document.createElement("img");
				image.alt = "";
				image.loading = "lazy";
				image.src = card.preset.thumbnail;
				box.appendChild(image);
			} else if (previewObserver) { previewObserver.observe(box); }
			else { queue.push({ box: box, card: card }); }
		});
		pump();
		try { history.replaceState(null, "", "#" + Object.keys(state).filter(function (k) { return state[k] && !(k === "cat" && state[k] === "all") && !(k === "page" && state[k] === 1) && !(k === "sort" && state[k] === "mix"); }).map(function (k) { return k + "=" + encodeURIComponent(state[k]); }).join("&")); } catch (e) {}
	}

	var st;
	$("search").addEventListener("input", function () { clearTimeout(st); st = setTimeout(function () { state.q = $("search").value; state.page = 1; render(); }, 200); });
	$("sort").addEventListener("change", function () { state.sort = $("sort").value; state.page = 1; if (state.sort === "shuffle") { cards.forEach(function (c) { c.rnd = Math.random(); }); } render(); });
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
	render();
})();
