(function () {
	var gallery = new URLSearchParams(location.hash.slice(1)).get("gallery") || (history.state && history.state.studioGallery);
	if (gallery) document.querySelector(".studio-breadcrumb a").href = "index.html#" + gallery;
})();

document.addEventListener("DOMContentLoaded", function () {
	var $ = function (id) { return document.getElementById(id); };
	var params = new URLSearchParams(location.search);
	var gallery = document.querySelector(".studio-breadcrumb a").hash.slice(1);
	var def = SSO.get(params.get("t")) || SSO.list()[0];
	var pinataParty = def.id === "pinataparty";
	// The viewer also accepts hand-written scales outside the slider's usual range.
	var scaleField = def.fields.find(function (field) { return field.key === "scale"; });
	var savedScale = parseFloat(params.get("scale"));
	if (scaleField && isFinite(savedScale) && savedScale > 0) {
		scaleField.min = Math.min(scaleField.min, savedScale);
		scaleField.max = Math.max(scaleField.max, savedScale);
	}
	var cfg = SSO.readConfig(def);
	if (scaleField && savedScale <= 0) { cfg.scale = 1; }
	// Older editor bookmarks carry the actual frame settings as well as a numeric gallery position.
	if (gallery && def.id === "frame") {
		var filters = new URLSearchParams(gallery);
		if (/^frame\.\d+$/.test(filters.get("pick"))) {
			var original = SSO.buildQuery(def, cfg);
			var frame = def.presets.find(function (preset) { return SSO.presetQuery(def, preset) === original; });
			if (frame) {
				filters.set("pick", "frame:" + frame.name);
				gallery = filters.toString();
				document.querySelector(".studio-breadcrumb a").href = "index.html#" + gallery;
			}
		}
	}
	var viewerBase = SSO.viewerBase();
	if (!def.still && !/^https?:$/.test(location.protocol)) {
		// Only check the public design ID. Session details and edited settings stay local.
		var stableStudio = "https://socialstream.ninja/overlays/";
		fetch(stableStudio + encodeURIComponent(def.id) + "/", { credentials: "omit", referrerPolicy: "no-referrer" })
			.then(function (response) { return response.ok ? response.text() : ""; })
			.then(function (html) {
				if (!html) return;
				var head = new DOMParser().parseFromString(html.split(/<\/head>/i)[0] + "</head>", "text/html").head;
				var marker = head.querySelector('meta[name="ssn-overlay-design"]');
				var robots = head.querySelector('meta[name="robots"]');
				if (!marker || marker.content !== def.id || (robots && /\b(noindex|none)\b/i.test(robots.content))) return;
				var stable = head.querySelector('meta[name="ssn-studio-viewer"]');
				var local = document.querySelector('meta[name="ssn-studio-viewer"]');
				if (!stable || !local || !local.content || stable.content !== local.content) return;
				viewerBase = stableStudio + "view.html";
				if (!liveLink) return;
				liveLink = viewerBase + new URL(liveLink).search;
				$("open").href = liveLink;
				$("url").value = shownLink = hideSession(liveLink);
			}).catch(function () { /* The beta link also works when the stable check is unavailable. */ });
	}
	// Settings can sit after the # in the link, so the skip link must not put "#form" in their place.
	document.querySelector(".studio-skip").addEventListener("click", function (event) { event.preventDefault(); $("form").focus(); });
	// A still picture (channel art) is downloaded as PNG files; it has no OBS link, size or events.
	var still = def.still || null;
	var downloadButton = $("downloadOverlay");
	// Cached copies of the editor and core can predate HTML downloads.
	var downloadPack = downloadButton && SSO.viewerPacks && document.querySelector('script[data-download~="' + def.id + '"]');
	// strip: on a phone, panels are shown in one row at a size that can be read; the row is swiped sideways.
	var strip = false, stillCount = 0;
	function narrow() { return window.innerWidth <= 860; }
	function wantStrip() { return !!(still && still.row && stillCount && narrow()); }
	// mine: the text boxes the viewer has typed in. A new style never replaces those, even where the words happen to
	// match a style's own sample. For a still picture the list rides in the link, so it is still known after a reload.
	function readMine() {
		var out = {};
		if (!still) { return out; }
		(new URLSearchParams(SSO.pageQuery()).get("mine") || "").split(",").forEach(function (key) {
			if (def.fields.some(function (f) { return f.key === key; })) { out[key] = true; }
		});
		return out;
	}
	var mine = readMine();
	var sizeTouched = !still && (params.has("w") || params.has("h"));
	var extra = new URLSearchParams();
	var extraKeys = ["css", "b64css", "cssb64"];
	if (!scaleField) { extraKeys.push("scale"); }
	if (def.fields.some(function (field) { return field.key === "session"; })) {
		extraKeys = extraKeys.concat(["server", "server2", "server3", "localserver", "localserverport", "lanonly"]);
	}
	extraKeys.forEach(function (key) { if (params.has(key)) { extra.set(key, params.get(key)); } });
	var size = still ? [0, 0] : [parseInt(params.get("w"), 10) || 0, parseInt(params.get("h"), 10) || 0];

	// template picker
	SSO.CATEGORIES.forEach(function (cat) {
		var group = document.createElement("optgroup");
		group.label = cat.label;
		SSO.list().forEach(function (d) {
			if (d.category !== cat.id) { return; }
			var o = document.createElement("option");
			o.value = d.id;
			o.textContent = d.name;
			group.appendChild(o);
		});
		$("tpl").appendChild(group);
	});
	$("tpl").value = def.id;
	$("tpl").addEventListener("change", function () {
		var next = SSO.get($("tpl").value);
		var target = new URLSearchParams(SSO.presetQuery(next, next.presets[0]));
		var nextTrigger = SSO.alertFor(next, (next.presets[0] && next.presets[0].values) || {});
		if ((SSO.alertFor(def, cfg) && nextTrigger || def.heartGame && next.heartGame) && (cfg.session || "").trim()) {
			// A session the next page fills in by itself stays out of its address.
			if (knownSession().get("session") !== cfg.session) {
				["session", "password"].forEach(function (key) { if (cfg[key]) target.set(key, cfg[key]); });
			}
			if (SSO.isDonationTrigger(nextTrigger)) {
				if (cfg.mindonation) target.set("mindonation", cfg.mindonation);
				if (cfg.donationmatch === "exact") target.set("donationmatch", "exact");
				else if (cfg.maxdonation) target.set("maxdonation", cfg.maxdonation);
			}
			["server", "server2", "server3", "localserver", "localserverport", "lanonly"].forEach(function (key) {
				if (extra.has(key)) { target.set(key, extra.get(key)); }
			});
		}
		location.href = "editor.html?" + target.toString() + (gallery ? "#gallery=" + encodeURIComponent(gallery) : "");
	});
	$("name").textContent = def.name;
	$("desc").textContent = def.description || "";
	if (def.heartGame) {
		var heartGuide = document.createElement("a");
		heartGuide.href = "../docs/reactions-guide.html#games";
		heartGuide.target = "_blank";
		heartGuide.rel = "noopener";
		heartGuide.textContent = "Supported sites and modes";
		$("desc").appendChild(document.createTextNode(" "));
		$("desc").appendChild(heartGuide);
	}
	document.title = def.name + " - Overlay Editor - Social Stream Ninja";
	SSO.describeDesign(def);

	// Sample words come with the overlay: its defaults, and the words its styles bring. Anything else in a text box is
	// the viewer's own.
	function isSample(field, value) {
		var own = String(value == null ? "" : value);
		if (own === String(field.default == null ? "" : field.default)) { return true; }
		return def.presets.some(function (preset) { return preset.values && field.key in preset.values && String(preset.values[field.key]) === own; });
	}
	if (pinataParty && def.presets.length < 2) {
		$("presets").parentNode.hidden = true;
	} else def.presets.forEach(function (p) {
		var b = document.createElement("button");
		b.type = "button";
		b.className = "chip";
		b.textContent = p.name;
		b.addEventListener("click", function () {
			// Presets restyle; the viewer's own text, messages and socials carry over.
			// On an ordinary overlay a style still sets every text box it names, as it always has: a text box there can
			// be a working setting (which list of drawn numbers to use), not only words.
			// Channel art is all words. There a style's sample words replace other sample words, never something the
			// viewer typed.
			var keep = {};
			def.fields.forEach(function (f) {
				var words = f.type === "text" || f.type === "textarea" || f.type === "socials";
				if (!words && !f.keep) { return; }
				if (!(f.key in p.values) || (still && words && (mine[f.key] || !isSample(f, cfg[f.key])))) { keep[f.key] = cfg[f.key]; }
			});
			cfg = SSO.readConfig(def, "");
			Object.keys(p.values).forEach(function (k) { cfg[k] = p.values[k]; });
			Object.keys(keep).forEach(function (k) { cfg[k] = keep[k]; });
			buildForm();
			if (!sizeTouched) { size = [0, 0]; }
			update(true);
		});
		$("presets").appendChild(b);
	});

	// ---------- form ----------
	function visible(field) {
		if (def.petActions) {
			var available = SSO.petEvents.enabled(def, cfg);
			if (!available && /^(wake|session|password)/.test(field.key)) return false;
			if ((field.key === "session" || field.key === "password") && !(def.id === "clover" && !cfg.wake) && !SSO.petEvents.needsSession(cfg)) return false;
			if (available && cfg.wake) {
				if (field.group === "Reacts to OBS" || ["sleepy", "every", "peekaboo", "interval", "gap"].indexOf(field.key) >= 0) return false;
				if (def.id === "clover" && /^(donation|bits|sub|gift|follow|hints)$/.test(field.key)) return false;
				if ((def.id === "cat" && field.key === "hold") || (def.id === "pets" && field.key === "flies")) return false;
				if (def.micBurst && field.group === "Microphone") return false;
			}
		}
		if (def.id === "screen" && SSO.christmasRooms && SSO.christmasRooms.indexOf(cfg.backdrop) >= 0) {
			if (["c1", "c2", "c3"].indexOf(field.key) >= 0 || (field.key === "speed" && !cfg.motion)) return false;
		}
		if (def.heartGame && field.key === "startAt" && cfg.firstTotal && (cfg.count === "youtube" || cfg.count === "tiktok")) { return false; }
		if (def.id === "frame" && field.key === "tagbg" && ["lk-signal", "lk-swiss", "lk-neon"].indexOf(cfg.style) !== -1) { return false; }
		var trigger = SSO.alertFor(def, cfg);
		var alertMode = trigger && (pinataParty || (cfg.session || "").trim());
		if (field.group === "Microphone" && ((def.id === "moment" && cfg.kind !== "hype") || alertMode)) return false;
		if (def.micBurst && cfg.ssnmic && !alertMode && (def.id !== "moment" || cfg.kind === "hype")) {
			if (["onload","onshow","every","replay","when","interval","gap"].indexOf(field.key) >= 0) return false;
			if (def.id !== "moment" && (field.live || field.key === "caption" || field.key === "label")) return false;
			if ((def.id === "skyfall" || def.id === "fireworks") && field.key === "mode") return false;
			if (def.id === "coins3d" && field.key === "length") return true;
			if (def.id === "fireworks" && field.show && field.show.mode) return field.show.mode === "show";
		}
		if (def.alertTrigger && !trigger && ["session", "password"].indexOf(field.key) !== -1) { return false; }
		if (["mindonation", "maxdonation", "donationmatch"].indexOf(field.key) !== -1 && !SSO.isDonationTrigger(trigger)) { return false; }
		if (alertMode) {
			if (["onload", "onshow", "every", "replay", "when", "after"].indexOf(field.key) !== -1) { return false; }
			if (def.id === "coins3d" && field.key === "length") { return true; }
		}
		if (!field.show) { return true; }
		return Object.keys(field.show).every(function (k) {
			var want = field.show[k];
			var have = cfg[k];
			if (Object.prototype.toString.call(want) === "[object Array]") { return want.map(String).indexOf(String(have)) !== -1; }
			if (typeof want === "string" && want.charAt(0) === "!") { return String(have) !== want.slice(1); }
			return String(have) === String(want);
		});
	}

	function socialsEditor(field, wrap) {
		var list = SSO.parseSocials(cfg[field.key]).map(function (s) { return { net: s.net, handle: s.handle }; });
		var holder = document.createElement("div");
		wrap.appendChild(holder);
		function save() { cfg[field.key] = SSO.stringifySocials(list); mine[field.key] = true; update(); }
		function draw() {
			holder.innerHTML = "";
			list.forEach(function (item, idx) {
				var row = document.createElement("div");
				row.className = "soc-row";
				var sel = document.createElement("select");
				Object.keys(SSO.NETWORKS).forEach(function (k) {
					var o = document.createElement("option");
					o.value = k;
					o.textContent = SSO.NETWORKS[k].label;
					sel.appendChild(o);
				});
				sel.value = item.net;
				sel.setAttribute("aria-label", "Network");
				sel.addEventListener("change", function () { item.net = sel.value; labelInput(); save(); });
				var inp = document.createElement("input");
				inp.type = "text";
				inp.value = item.handle;
				function labelInput() {
					var sponsor = item.net === "sponsor";
					inp.placeholder = sponsor ? "Sponsor name" : "@handle or link";
					inp.setAttribute("aria-label", sponsor ? "Sponsor name" : "Handle");
				}
				labelInput();
				inp.addEventListener("input", function () { item.handle = inp.value; save(); });
				var up = document.createElement("button");
				up.type = "button";
				up.className = "btn small";
				up.textContent = "↑";
				up.title = "Move up"; up.setAttribute("aria-label", "Move account up");
				up.disabled = idx === 0;
				up.addEventListener("click", function () { list.splice(idx - 1, 0, list.splice(idx, 1)[0]); save(); draw(); });
				var del = document.createElement("button");
				del.type = "button";
				del.className = "btn small";
				del.textContent = "✕";
				del.title = "Remove"; del.setAttribute("aria-label", "Remove account");
				del.addEventListener("click", function () { list.splice(idx, 1); save(); draw(); });
				row.appendChild(sel); row.appendChild(inp); row.appendChild(up); row.appendChild(del);
				holder.appendChild(row);
			});
			var add = document.createElement("button");
			add.type = "button";
			add.className = "btn small";
			add.textContent = "+ Add account";
			add.addEventListener("click", function () {
				var used = list.map(function (s) { return s.net; });
				var next = ["twitch", "youtube", "kick", "tiktok", "discord", "instagram", "x", "facebook"].filter(function (n) { return used.indexOf(n) === -1; })[0] || "website";
				list.push({ net: next, handle: "" });
				draw();
				var inputs = holder.querySelectorAll("input");
				inputs[inputs.length - 1].focus();
			});
			holder.appendChild(add);
		}
		draw();
	}

	var uploadOrigin = "https://fileuploads.socialstream.ninja";
	var pendingUploads = new Map();
	window.addEventListener("message", function (event) {
		if (event.origin !== uploadOrigin || !event.data || event.data.type !== "media-uploaded") { return; }
		var apply = pendingUploads.get(event.source);
		if (!apply) { return; }
		pendingUploads.delete(event.source);
		apply(event.data);
	});

	function imageUploadButton(input, face) {
		var button = document.createElement("button");
		var products = def.id === "merch" && input.id === "f-products";
		button.type = "button";
		button.className = "btn small";
		button.textContent = face ? "Upload" : "Upload image";
		if (face) { button.setAttribute("aria-label", "Upload image for face " + face); }
		if (products) { button.title = "Upload an image for the product on the current line"; }
		button.addEventListener("click", function () {
			var line, original, initialFace = face && input.value;
			if (products) {
				line = input.value.slice(0, input.selectionStart).split("\n").length - 1;
				original = input.value.split("\n")[line];
				if (!original.split("|")[0].trim()) { toast("Choose a line with a product name first."); input.focus(); return; }
			}
			function apply(result) {
				if (!input.isConnected) { return; }
				if (typeof result.url !== "string" || !/^https:\/\//i.test(result.url) || (result.contentType && !/^image\//i.test(result.contentType))) {
					toast("Choose an image file."); return;
				}
				if (products) {
					var lines = input.value.split("\n");
					if (lines[line] !== original) { toast("The product changed. Select its line and upload again."); return; }
					var parts = original.split("|");
					parts[2] = result.url;
					lines[line] = parts.join("|");
					input.value = lines.join("\n");
				} else if (face) {
					if (input.value !== initialFace) { toast("This face changed. Choose the image again."); return; }
					var caption = cfg.rows ? input.value.indexOf("|") : -1;
					input.value = result.url + (caption >= 0 ? " " + input.value.slice(caption) : "");
				} else if (input.tagName === "TEXTAREA") {
					input.value += (input.value && !input.value.endsWith("\n") ? "\n" : "") + result.url;
				} else {
					input.value = result.url;
				}
				input.dispatchEvent(new Event("input", { bubbles: true }));
				input.focus();
			}
			if (window.ninjafy && typeof window.ninjafy.startMediaUpload === "function") {
				window.ninjafy.startMediaUpload({ popupName: "overlayImageUpload" }).then(function (result) {
					if (result && result.success) { apply(result); }
				}).catch(function () { toast("Upload did not finish. Try again."); });
				return;
			}
			var popup = window.open(uploadOrigin + "/popup/upload", "_blank", "width=640,height=640");
			if (!popup) { toast("Allow pop-ups to upload an image."); return; }
			pendingUploads.forEach(function (_, win) { if (win.closed) { pendingUploads.delete(win); } });
			pendingUploads.set(popup, apply);
		});
		return button;
	}

	window.addEventListener("message", function (event) {
		if (!SSO.isPreviewMessageFrom(event, $("preview").contentWindow) || !event.data ||
			typeof event.data.ssoWeather !== "string" || event.data.place !== cfg.place) { return; }
		var field = $("form").querySelector('[data-key="place"] .help');
		if (field) { field.textContent = event.data.ssoWeather; }
	});

	function cubeFaces(wrap, text) {
		var holder = document.createElement("div");
		var bulk = document.createElement("details");
		var summary = document.createElement("summary");
		summary.textContent = "Edit as text";
		bulk.appendChild(summary); bulk.appendChild(text); bulk.appendChild(imageUploadButton(text));
		wrap.appendChild(holder); wrap.appendChild(bulk);
		function draw() {
			holder.textContent = "";
			var faces = SSO.lines(text.value);
			function row(value, index) {
				var box = document.createElement("div");
				box.className = "soc-row";
				var input = document.createElement("input");
				input.type = "text"; input.value = value;
				input.placeholder = "Image link or text";
				input.setAttribute("aria-label", "Face " + (index + 1));
				input.addEventListener("input", function () {
					faces[index] = input.value; text.value = faces.join("\n");
					cfg.faces = text.value; mine.faces = true; update();
				});
				box.appendChild(input); box.appendChild(imageUploadButton(input, index + 1));
				holder.appendChild(box);
				return input;
			}
			faces.forEach(row);
			var add = document.createElement("button");
			add.type = "button"; add.className = "btn small"; add.textContent = "+ Add face";
			add.addEventListener("click", function () {
				faces.push(""); var input = row("", faces.length - 1); holder.appendChild(add); input.focus();
			});
			holder.appendChild(add);
		}
		text.addEventListener("input", draw); draw();
	}

	// The SSN session for this page. In order: the one in the page's own link; the one this history entry had (a reload
	// or the back button); then the one this tab knows, handed over by SSN (the popup's link, the extension or the app:
	// docs/js/gallery-session.js owns the key and its format) or typed into an editor earlier in the visit. A known
	// session is filled in without asking, and the page says so under the box. This page is often on a stream, so the
	// box, the link shown on the page and the page's own address never show the session or its password.
	// A blank session is still a real choice (manual or OBS triggers): once the visitor has typed in the box or emptied
	// it, nothing is filled in again until "Use my session ID" is pressed. A session that arrived in this page's own
	// link is not remembered for other pages, because a shared editor link can carry someone else's.
	var SESSION_KEY = "ssn-gallery-session";
	// "session" is also the name of a saved draw list in the wheels and decks; the SSN one comes with a password box.
	var ssnSession = def.fields.some(function (f) { return f.key === "password" && f.type === "password"; });
	// sessionFilled: the session that was filled in for the visitor. sessionOwn: the visitor, or the page's link, chose
	// what is in the box. sessionFilling: the page is writing to the box itself. sessionNews: run when SSN has news.
	var sessionFilled = "", sessionOwn = false, sessionFilling = false, sessionNews = null;
	// liveLink is the working overlay link; shownLink is what the link box shows in its place.
	var liveLink = "", shownLink = "", copyTarget = "";
	function hideSession(link) {
		return ssnSession ? link.replace(/([?&](?:session|password)=)[^&#]*/g, "$1********") : link;
	}
	function takeKnownSession() {
		var known = knownSession();
		if (!known.get("session")) { return false; }
		cfg.session = known.get("session");
		// The session and its password are one pair: a password left from another session would stop it connecting.
		cfg.password = known.get("password") || "";
		sessionFilled = cfg.session;
		return true;
	}
	if (ssnSession) {
		var entry = history.state && typeof history.state.ssn === "string" ? new URLSearchParams(history.state.ssn) : new URLSearchParams();
		if (params.has("session")) {
			sessionOwn = true;
		} else if (entry.get("from") !== "filled" && (entry.get("session") || entry.has("cleared"))) {
			cfg.session = entry.get("session") || "";
			cfg.password = entry.get("password") || "";
			sessionOwn = true;
		} else if (!takeKnownSession() && entry.get("session")) {
			// Filled in before this reload, and the tab has since lost what it knew.
			cfg.session = sessionFilled = entry.get("session");
			cfg.password = entry.get("password") || "";
		}
	}
	// Older standalone bookmarks have custom settings but no explicit trigger.
	if (pinataParty && !params.has("playon") && !cfg.session && def.fields.some(function (f) { return params.has(f.key); })) {
		cfg.playon = "manual";
	}
	// Donation samples and the text shown directly in OBS are separate drafts.
	var pinataText;
	if (pinataParty) {
		var defaults = SSO.readConfig(def, "");
		pinataText = { donation: { name: defaults.name, amount: defaults.amount }, manual: { name: "", amount: "" } };
		if (cfg.playon === "manual") {
			cfg.name = params.get("name") || "";
			cfg.amount = params.get("amount") || "";
		}
	}
	document.addEventListener("ssn-session-offer", function () { if (sessionNews) { sessionNews(); } });
	function knownSession() {
		try { return new URLSearchParams(sessionStorage.getItem(SESSION_KEY) || ""); } catch (e) { return new URLSearchParams(); }
	}
	function rememberSession() {
		var session = String(cfg.session || "").trim(), known = new URLSearchParams();
		if (!session) { return; }
		known.set("session", session);
		if (cfg.password) { known.set("password", cfg.password); }
		try { sessionStorage.setItem(SESSION_KEY, known.toString()); } catch (e) {}
	}
	function sessionButton(input) {
		var parts = document.createDocumentFragment(), button = document.createElement("button"), note = document.createElement("div");
		button.type = "button";
		// docs/js/gallery-autofill.js looks for this class: in the app, which keeps its session until asked, it answers
		// the press.
		button.className = "btn small ssn-session-offer";
		button.textContent = "Use my session ID";
		note.className = "help ssn-session-note";
		note.setAttribute("role", "status");
		note.textContent = "Your session ID was filled in for you.";
		function passwordNow() { return $("f-password") ? $("f-password").value : ""; }
		function put(known) {
			var password = $("f-password");
			sessionFilled = known.get("session");
			sessionOwn = false;
			sessionFilling = true;
			input.value = sessionFilled;
			input.dispatchEvent(new Event("input", { bubbles: true }));
			// The session and its password are one pair: a password left from another session would stop it connecting.
			if (password && password.value !== (known.get("password") || "")) {
				password.value = known.get("password") || "";
				password.dispatchEvent(new Event("input", { bubbles: true }));
			}
			sessionFilling = false;
		}
		function offer() {
			var own = knownSession().get("session") || "", typed = input.value.trim();
			// The app says it has a session but keeps it until asked, so it can only fill an empty box.
			var waiting = !typed && document.documentElement.getAttribute("data-ssn-session") === "offered";
			button.style.display = (own && typed !== own) || waiting ? "" : "none";
			note.style.display = typed && typed === sessionFilled ? "" : "none";
		}
		// SSN's session can arrive after the form is drawn (the extension reads it a moment after the page starts) and
		// can change while the page is open. Either way it goes into a box the visitor has not made their own.
		sessionNews = function () {
			var known = knownSession();
			if (!sessionOwn && known.get("session") && (known.get("session") !== input.value || (known.get("password") || "") !== passwordNow())) { put(known); }
			offer();
		};
		button.addEventListener("click", function () {
			var known = knownSession();
			if (known.get("session")) { put(known); }
			offer();
			input.focus();
		});
		input.addEventListener("input", offer);
		input.addEventListener("change", function () { rememberSession(); offer(); });
		offer();
		parts.appendChild(button);
		parts.appendChild(note);
		return parts;
	}

	// Some presets and saved links use a value between the usual slider notches.
	// Start both controls on that value, keeping the normal step when it fits.
	function inputStep(field, value) {
		var step = field.step || 1, offset = value - (field.min || 0);
		if (Math.abs(offset - Math.round(offset / step) * step) < 1e-9) { return step; }
		for (var unit = 1; unit >= 0.000001; unit /= 10) {
			if (Math.abs(offset / unit - Math.round(offset / unit)) < 1e-8 &&
				Math.abs(step / unit - Math.round(step / unit)) < 1e-8) { return unit; }
		}
		return "any";
	}

	function testPetEvent(number) {
		$("preview").contentWindow.postMessage({ ssoPetSample: number }, location.protocol === "file:" ? "*" : location.origin);
	}

	function petRulesEditor(wrap) {
		var pet = SSO.petEvents, list = pet.rules(cfg);
		var expanded = new Set();
		function petName(key) {
			var field = def.fields.find(function (f) { return f.key === key; });
			var selected = field && field.options.find(function (option) { return option[0] === cfg[key]; });
			return selected ? selected[1] : "";
		}
		function eventOptions(el) {
			var groups = {};
			pet.events.forEach(function (item) {
				var group = pet.local(item[0]) ? "OBS and time" : pet.money(item[0]) ? "Donations" : "Community";
				if (!groups[group]) {
					groups[group] = document.createElement("optgroup");
					groups[group].label = group;
				}
				groups[group].appendChild(new Option(item[1], item[0]));
			});
			if (!cfg.session.trim()) el.appendChild(groups["OBS and time"]);
			el.appendChild(groups.Donations);
			el.appendChild(groups.Community);
			if (cfg.session.trim()) el.appendChild(groups["OBS and time"]);
		}
		function save() {
			cfg.wakerules = JSON.stringify(list);
			update();
			refreshVisibility();
		}
		function draw() {
			wrap.textContent = "";
			list.forEach(function (r, index) {
				var box = document.createElement("div");
				box.className = "wake-rule";
				wrap.appendChild(box);
				function input(parent, key, label, options, initial) {
					var field = document.createElement("label"), el = document.createElement(options ? "select" : "input");
					field.textContent = label;
					if (options) options.forEach(function (item) { el.add(new Option(item[1], item[0])); });
					else if (typeof initial === "number") {
						el.type = "number";
						el.min = key === "interval" || key === "seconds" ? 1 : 0;
						el.step = "any";
						if (key === "seconds") el.max = 60;
					} else el.type = "text";
					el.value = r[key] == null ? initial : r[key];
					if (key === "max" && !Number(el.value)) el.value = "";
					el.addEventListener(options ? "change" : "input", function () {
						var value = el.type === "number" ? Number(el.value) : el.value;
						if (el.type === "number" && el.value !== "") {
							value = Math.max(Number(el.min), value);
							if (el.max) value = Math.min(Number(el.max), value);
						}
						if (value === initial) delete r[key]; else r[key] = value;
						save();
					});
					if (el.type === "number") el.addEventListener("change", function () {
						el.value = r[key] == null ? (key === "max" ? "" : initial) : r[key];
					});
					field.appendChild(el);
					parent.appendChild(field);
					return el;
				}
				function row(parent) {
					var line = document.createElement("div");
					line.className = "row";
					parent.appendChild(line);
					return line;
				}
				var header = row(box);
				header.classList.add("wake-head");
				var event = document.createElement("select");
				eventOptions(event);
				event.value = r.event;
				event.id = "wake-event-" + index;
				var title = document.createElement("label");
				title.htmlFor = event.id;
				title.textContent = "Event " + (index + 1);
				header.appendChild(title);
				box.appendChild(event);
				event.addEventListener("change", function () {
					r.event = event.value;
					if (!pet.money(event.value)) { delete r.match; delete r.min; delete r.max; }
					if (pet.local(event.value)) { delete r.source; if (r.action === "off") delete r.action; }
					delete r.filter; delete r.interval;
					save(); draw();
					wrap.children[index].querySelector("select").focus();
				});
				var test = document.createElement("button");
				test.type = "button"; test.className = "btn small wake-test"; test.textContent = "Test";
				test.setAttribute("aria-label", "Test event " + (index + 1));
				test.onclick = function () { testPetEvent(index + 1); };
				test.disabled = true;
				header.appendChild(test);
				var remove = document.createElement("button");
				remove.type = "button"; remove.className = "btn small";
				remove.textContent = "\u2715"; remove.title = "Remove event";
				remove.setAttribute("aria-label", "Remove event " + (index + 1));
				remove.onclick = function () { list.splice(index, 1); expanded.delete(r); draw(); save(); wrap.lastChild.focus(); };
				header.appendChild(remove);
				var kind = r.event;
				var labels = { command: "Exact command", event: "SSN event name", reward: "Reward name (optional)", obsSceneChanged: "Scene contains (optional)" };
				if (labels[kind]) input(box, "filter", labels[kind], null, "");
				if (kind === "timer") input(box, "interval", "Interval (seconds)", null, 60);
				if (pet.money(kind)) {
					var amounts = row(box);
					var match = input(amounts, "match", "Match", [["minimum","At least"],["exact","Exactly"]], "minimum");
					input(amounts, "min", "USD", null, 0);
					var limit = input(amounts, "max", "Under (USD)", null, 0);
					limit.placeholder = "No limit";
					function refreshLimit() { limit.parentNode.hidden = match.value === "exact"; }
					match.onchange = refreshLimit; refreshLimit();
				}
				var reaction = row(box), action, target;
				if (def.petActions.length > 1 || !pet.local(kind)) {
					action = input(reaction, "action", "Reaction", pet.local(kind) ? def.petActions : def.petActions.concat([["off", "Ignore"]]), def.petActions[0][0]);
				}
				if ((def.id === "pets" && cfg.animal2) || (def.id === "napcorner" && cfg.pet === "both")) {
					var first = def.id === "pets" ? petName("animal") : "Dog";
					var second = def.id === "pets" ? petName("animal2") : "Cat";
					target = input(reaction, "target", "Pet", [["","Both"],["1","1. " + first],["2","2. " + second]], "");
				}
				var more = document.createElement("details");
				more.innerHTML = "<summary>Options</summary>";
				box.appendChild(more);
				more.open = expanded.has(r);
				more.ontoggle = function () { if (more.open) expanded.add(r); else expanded.delete(r); };
				var bubble, timing;
				if (def.cornerPet || /^(pets|cat|napcorner)$/.test(def.id)) {
					bubble = input(more, "text", "Bubble (optional)", null, "");
					bubble.placeholder = "Thanks {name}!";
					bubble.title = "Use {name} for the viewer and {amount} for the donation.";
				}
				timing = row(more);
				var seconds = bubble && input(timing, "seconds", "Hold (seconds)", null, 4);
				input(timing, "cooldown", "Cooldown (seconds)", null, 0);
				if (!pet.local(kind)) input(more, "source", "Source (optional)", null, "").placeholder = "youtube";
				function refreshAction() {
					var ignore = action && action.value === "off";
					test.hidden = !!ignore;
					if (target) target.parentNode.hidden = !!ignore;
					if (bubble) bubble.parentNode.hidden = seconds.parentNode.hidden = !!ignore;
					timing.hidden = !!ignore;
				}
				if (action) action.onchange = refreshAction;
				refreshAction();
			});
			var add = document.createElement("button");
			add.type = "button"; add.className = "btn small"; add.textContent = "+ Add event";
			add.onclick = function () {
				list.push({ event: cfg.session.trim() ? "donations" : "obsSceneChanged" }); save(); draw();
				wrap.lastChild.previousSibling.querySelector("select").focus();
			};
			wrap.appendChild(add);
		}
		draw();
	}

	function petPreview() {
		var active = cfg.wake && SSO.petEvents.enabled(def, cfg);
		document.querySelector(".obs-test").style.display = active ? "none" : "";
		var select = $("pet-test");
		if (!select) {
			select = document.createElement("select");
			select.setAttribute("aria-label", "Test event");
			select.id = "pet-test";
			select.className = "btn small";
			window.addEventListener("message", function (e) {
				if (e.data && e.data.ssoPetReady && SSO.isPreviewMessageFrom(e, $("preview").contentWindow)) {
					select.disabled = select.options.length < 2;
					$("form").querySelectorAll(".wake-test").forEach(function (button) { button.disabled = false; });
				}
			});
			$("replay").parentNode.appendChild(select);
			select.onchange = function () {
				if (!select.value) return;
				testPetEvent(select.value);
				select.value = "";
			};
		}
		select.style.display = active ? "" : "none";
		select.options.length = 0;
		select.add(new Option("Test event", ""));
		if (!active) return;
		var list = SSO.petEvents.rules(cfg);
		list.forEach(function (r, i) {
			if (r.action === "off") return;
			var label = SSO.petEvents.events.find(function (pair) { return pair[0] === r.event; })[1];
			select.add(new Option(label + (r.filter ? " / " + r.filter : r.min ? " / $" + r.min : ""), i + 1));
		});
		select.disabled = true;
		$("form").querySelectorAll(".wake-test").forEach(function (button) { button.disabled = true; });
		if (SSO.petEvents.needsSession(cfg) && !cfg.session.trim()) {
			$("hint").appendChild(document.createTextNode(" Enter your SSN session ID for live viewer events."));
		} else if (list.some(function (r) { return SSO.petEvents.money(r.event) && (r.match === "exact" ? !(r.min > 0) : r.max > 0 && r.max <= (r.min || 0)); })) {
			$("hint").appendChild(document.createTextNode(" Check the donation amount. No donation matches this range."));
		}
	}

	function control(field) {
		var wrap = document.createElement("div");
		wrap.className = "fld" + (field.type === "bool" ? " bool" : "");
		wrap.setAttribute("data-key", field.key);
		var id = "f-" + field.key;
		var value = cfg[field.key];
		if (field.type === "bool") {
			wrap.innerHTML = '<label><input type="checkbox" id="' + id + '"><span></span></label>';
			wrap.querySelector("span").textContent = field.label;
			var cb = wrap.querySelector("input");
			cb.checked = !!value;
			cb.addEventListener("change", function () { cfg[field.key] = cb.checked; update(); refreshVisibility(); });
		} else {
			var label = document.createElement("label");
			label.htmlFor = id;
			label.textContent = field.label;
			wrap.appendChild(label);
			if (field.type === "petRules") {
				petRulesEditor(wrap);
			} else if (field.type === "socials") {
				label.removeAttribute("for");
				socialsEditor(field, wrap);
			} else if (field.type === "select") {
				var sel = document.createElement("select");
				sel.id = id;
				field.options.forEach(function (o) {
					var opt = document.createElement("option");
					opt.value = o[0];
					opt.textContent = o[1];
					if ((field.key === "ssninput" || (def.id === "listening" && field.key === "sync")) && o[0] === "app") opt.textContent += " (best for OBS)";
					if (field.key === "font" && o[0]) { opt.style.fontFamily = SSO.fontStack(o[0]); }
					sel.appendChild(opt);
				});
				sel.value = value;
				sel.addEventListener("change", function () {
					if (def.petActions && field.key === "wake" && sel.value === "custom" && !cfg.wakerules) {
						var previous = SSO.petEvents.rules(cfg);
						cfg.wakerules = JSON.stringify(previous.length ? previous : [{ event: cfg.session.trim() ? "donations" : "obsSceneChanged" }]);
					}
					if (pinataParty && field.key === "playon") {
						if (cfg.playon !== "pinata") pinataText[cfg.playon] = { name: cfg.name, amount: cfg.amount };
						if (sel.value !== "pinata") {
							$("f-name").value = cfg.name = pinataText[sel.value].name;
							$("f-amount").value = cfg.amount = pinataText[sel.value].amount;
						}
					}
					cfg[field.key] = sel.value;
					if (def.petActions && /^(wake|animal|animal2|pet)$/.test(field.key)) petRulesEditor($("form").querySelector('[data-key="wakerules"]'));
					update();
					refreshVisibility();
					// A choice other fields take their look from (a theme) redraws the form.
					if (field.rebuild) { buildForm(); if ($(id)) { $(id).focus(); } }
				});
				wrap.appendChild(sel);
			} else if (field.type === "textarea") {
				var ta = document.createElement("textarea");
				ta.id = id;
				ta.value = value;
				ta.addEventListener("input", function () { cfg[field.key] = ta.value; mine[field.key] = true; update(); });
				if (def.id === "logocube" && field.key === "faces") {
					ta.setAttribute("aria-label", field.label); cubeFaces(wrap, ta);
				} else {
					wrap.appendChild(ta);
					if (field.image) { wrap.appendChild(imageUploadButton(ta)); }
				}
			} else if (field.type === "range") {
				var row = document.createElement("div");
				row.className = "row";
				var rng = document.createElement("input");
				rng.type = "range";
				rng.id = id;
				rng.min = field.min; rng.max = field.max; rng.step = inputStep(field, value);
				rng.value = value;
				var num = document.createElement("input");
				num.type = "number";
				num.className = "val";
				num.min = field.min; num.max = field.max; num.step = rng.step;
				num.value = value;
				num.setAttribute("aria-label", field.label);
				rng.addEventListener("input", function () { num.value = rng.value; cfg[field.key] = parseFloat(rng.value); update(); refreshVisibility(); });
				num.addEventListener("input", function () { if (num.value === "") { return; } rng.value = num.value; cfg[field.key] = parseFloat(rng.value); update(); refreshVisibility(); });
				num.addEventListener("change", function () { num.value = rng.value; });
				row.appendChild(rng); row.appendChild(num);
				wrap.appendChild(row);
			} else if (field.type === "color") {
				var crow = document.createElement("div");
				crow.className = "row";
				var pick = document.createElement("input");
				pick.type = "color";
				pick.setAttribute("aria-label", field.label + " picker");
				var txt = document.createElement("input");
				txt.type = "text";
				txt.id = id;
				txt.value = value ? "#" + String(value).replace(/^#/, "") : "";
				txt.placeholder = field.placeholder || (field.default === "" ? "none" : "#rrggbb");
				var syncPick = function () {
					var v = String(cfg[field.key] || "").replace(/^#/, "");
					// An empty colour can stand for one the overlay picks itself; show that one in the swatch.
					if (!v && field.auto) { v = String(field.auto(cfg) || "").replace(/^#/, ""); }
					if (/^[0-9a-f]{6}/i.test(v)) { pick.value = "#" + v.slice(0, 6); }
					else if (/^[0-9a-f]{3}$/i.test(v)) { pick.value = "#" + v[0] + v[0] + v[1] + v[1] + v[2] + v[2]; }
				};
				syncPick();
				pick.addEventListener("input", function () {
					var old = String(cfg[field.key] || "").replace(/^#/, "");
					cfg[field.key] = pick.value.slice(1) + (old.length === 8 ? old.slice(6) : "");
					txt.value = "#" + cfg[field.key];
					update();
				});
				txt.addEventListener("input", function () { cfg[field.key] = txt.value.trim().replace(/^#/, ""); syncPick(); update(); });
				crow.appendChild(pick); crow.appendChild(txt);
				wrap.appendChild(crow);
			} else {
				var inp = document.createElement("input");
				var secret = field.type === "password" || (ssnSession && field.key === "session");
				inp.type = field.type === "number" ? "number" : secret ? "password" : "text";
				if (secret) { inp.autocomplete = "off"; inp.spellcheck = false; }
				inp.id = id;
				if (field.type === "number") {
					if (field.min != null) { inp.min = field.min; }
					if (field.max != null) { inp.max = field.max; }
					inp.step = inputStep(field, value);
					inp.addEventListener("change", function () { inp.value = cfg[field.key]; });
				}
				inp.value = value;
				inp.addEventListener("input", function () {
					if (field.type === "number") {
						if (inp.value === "" || isNaN(parseFloat(inp.value))) { return; }
						var n = parseFloat(inp.value);
						if (!isFinite(n)) { return; }
						if (field.min != null) { n = Math.max(field.min, n); }
						if (field.max != null) { n = Math.min(field.max, n); }
						cfg[field.key] = n;
					} else {
						cfg[field.key] = inp.value;
						mine[field.key] = true;
						if (ssnSession && !sessionFilling && (field.key === "session" || field.key === "password")) { sessionOwn = true; }
					}
					update();
					refreshVisibility();
				});
				wrap.appendChild(inp);
				if (field.image) { wrap.appendChild(imageUploadButton(inp)); }
				if (ssnSession && field.key === "session") { wrap.appendChild(sessionButton(inp)); }
				if (ssnSession && field.key === "password") { inp.addEventListener("change", rememberSession); }
			}
		}
		if (field.help && !(pinataParty && field.key === "session")) {
			var help = document.createElement("div");
			help.className = "help";
			help.textContent = field.help;
			wrap.appendChild(help);
		}
		if (field.key === "ssninput" || (def.id === "listening" && field.key === "sync")) {
			var test = document.createElement("div");
			test.id = "mic-test";
			wrap.appendChild(test);
		}
		if (field.tip) wrap.title = field.tip;
		if (field.listen || field.listenClip) {
			wrap.classList.add("with-listen");
			var listen = document.createElement("button");
			listen.type = "button";
			listen.className = "btn small";
			listen.textContent = "Listen";
			listen.setAttribute("aria-label", "Preview " + field.label);
			listen.setAttribute("aria-pressed", "false");
			listen.addEventListener("click", function () {
				SSNSound.listen(listen, SSNSound.scene(def.id, cfg), field.listen || field.listenClip, cfg);
			});
			if (field.listenClip) {
				listen.disabled = !value;
				sel.addEventListener("change", function () { listen.disabled = !sel.value; });
			}
			wrap.appendChild(listen);
		}
		return wrap;
	}

	// The editor owns the input. Rebuilding the preview can never open a mic or an OBS socket.
	var micTest, testSource;
	function setupMic(settings) {
		var host = $("mic-test");
		if (host && SSO.micConfig) settings = SSO.micConfig(def,settings);
		var source = host && settings.ssnmic ? settings.ssninput : null;
		if (source === testSource && (!source || micTest)) {
			if (micTest) micTest.configure(settings);
			return;
		}
		testSource = source;
		if (micTest) {
			SSO.testMic = null;
			micTest.dispose();
			micTest = null;
		}
		if (!host) return;
		host.innerHTML = "";
		var help = host.parentNode.querySelector(".help");
		if (!source) {
			if (def.id === "listening") help.firstChild.nodeValue = "Use Open or OBS Interact to start direct mic or shared audio.";
			return;
		}
		help.textContent = source === "app" ? "In SSApp, open File > Overlay microphone and click Start sharing." :
			source === "obs" ? "Use your OBS WebSocket password. Choose the mixer input after connecting." :
			source === "share" ? "Choose a tab or screen and include audio." : "For OBS, try SSApp microphone. For direct access, use Interact in OBS.";
		var result = "", calibration;
		var meter = document.createElement("meter");
		meter.setAttribute("aria-label","Input level");
		meter.min = -80; meter.max = 0; meter.value = -80;
		var status = document.createElement("div");
		status.className = "help";
		status.setAttribute("role","status");
		var tune = document.createElement("button");
		tune.className = "btn small"; tune.type = "button"; tune.textContent = "Calibrate";
		tune.title = "Measure two seconds of room noise, then speak for three seconds";
		var tools = document.createElement("div");
		tools.className = "row";
		tools.appendChild(meter);
		tools.appendChild(tune);
		tools.hidden = true;
		tune.onclick = function () {
			calibration = calibration ? null : { start:performance.now(), quiet:[], voice:[] };
			tune.textContent = calibration ? "Cancel" : "Calibrate";
			result = "";
		};
		function measure(db) {
			var age = performance.now() - calibration.start;
			if (age < 2000) {
				if (age > 300) calibration.quiet.push(db);
				return "Stay quiet for " + Math.ceil((2000-age)/1000) + "s";
			}
			if (age < 5000) {
				calibration.voice.push(db);
				return "Speak normally for " + Math.ceil((5000-age)/1000) + "s";
			}
			function percentile(list) {
				list.sort(function (a,b) { return a-b; });
				return list[Math.floor(list.length * .85)];
			}
			var noise = percentile(calibration.quiet), speech = percentile(calibration.voice);
			calibration = null;
			tune.textContent = "Calibrate";
			if (!(speech > noise + 9 && speech > -60)) return "Too little difference. Try again closer to the mic.";
			var gate = Math.max(-75,Math.min(-15,Math.round(noise + 6)));
			var gain = Math.round(.85 / (Math.pow(10,speech/20) - Math.pow(10,gate/20)));
			cfg.ssngate = gate;
			cfg.ssngain = Math.min(60,Math.max(1,gain));
			["ssngain","ssngate"].forEach(function (key) {
				var slider = $("f-" + key);
				slider.value = slider.nextElementSibling.value = cfg[key];
			});
			update();
			return "Calibrated. Speak to check the result.";
		}
		micTest = SSNMic.start(settings,function (mic,peak) {
			if (mic.live !== !!SSO.testMic && micTest === mic) {
				SSO.testMic = mic.live ? mic : null;
				update(true);
			}
			if (!mic.live) {
				calibration = null;
				tune.textContent = "Calibrate";
				tools.hidden = true;
				status.classList.remove("mic-connected");
				status.textContent = result = "";
				return;
			}
			var waiting = (source === "app" || source === "obs") && !mic.connected;
			tools.hidden = waiting;
			meter.value = Math.max(-80,20 * Math.log10(mic.raw || .0001));
			if (waiting) {
				calibration = null;
				tune.textContent = "Calibrate";
				result = "";
			} else if (calibration) result = measure(meter.value);
			var message = waiting ? (source === "app" ? "Waiting for SSApp..." : "Choose an active OBS input.") :
				result || (source === "app" ? "Connected to SSApp" : "Preview only. Start the input separately in OBS.");
			status.classList.toggle("mic-connected", source === "app" && !waiting);
			if (status.textContent !== message) status.textContent = message;
			try {
				var viewer = $("preview").contentWindow.SSO;
				if (viewer && viewer.mic === mic && viewer.testPaint) viewer.testPaint(mic,peak);
			} catch (e) {}
		},host);
		host.appendChild(tools);
		host.appendChild(status);
	}
	window.addEventListener("pagehide",function () { setupMic({}); });
	window.addEventListener("pageshow",function (event) { if (event.persisted && $("mic-test")) update(true); });

	// One explicit save per design in this browser. Session details and custom
	// connection parameters stay with the open editor, outside the saved setup.
	function setupButtons() {
		var key = "setup:" + def.id;
		var bar = document.createElement("div");
		bar.className = "setup-buttons";
		function action(label, tip, click) {
			var button = document.createElement("button");
			button.type = "button";
			button.className = "btn small";
			button.textContent = label;
			button.title = tip;
			button.onclick = click;
			bar.appendChild(button);
			return button;
		}
		action("Save setup", "Save this design and its OBS size in this browser", function () {
			if (SSO.store.get(key) && !confirm("Replace your saved " + def.name + " setup in this browser?")) return;
			var saved = new URLSearchParams(SSO.buildQuery(def, cfg));
			if (ssnSession) saved.delete("session");
			saved.delete("password");
			if (sizeTouched) {
				var s = currentSize();
				saved.set("w", s[0]);
				saved.set("h", s[1]);
			}
			SSO.store.set(key, saved.toString());
			if (SSO.store.get(key) !== saved.toString()) return toast("Could not save here. Bookmark this editor page instead.");
			refresh();
			toast("Setup saved in this browser. Copy link to update OBS.");
		});
		var load = action("Load saved", "Load your last save for this design", function () {
			var saved = new URLSearchParams(SSO.store.get(key) || "");
			if (saved.get("t") !== def.id) return refresh();
			if (!confirm("Load your saved " + def.name + " setup and replace the current edits?")) return;
			var next = SSO.readConfig(def, saved);
			if (ssnSession) { next.session = cfg.session; next.password = cfg.password; }
			cfg = next;
			sizeTouched = saved.has("w") && saved.has("h");
			size = sizeTouched ? [Number(saved.get("w")), Number(saved.get("h"))] : [0, 0];
			buildForm();
			update(true);
			toast("Setup loaded. Copy link to update OBS.");
		});
		var forget = action("Forget", "Remove this saved setup without changing the editor", function () {
			if (!confirm("Delete the saved " + def.name + " setup from this browser?")) return;
			SSO.store.remove(key);
			refresh();
			toast(load.hidden ? "Saved setup deleted." : "Could not delete the saved setup.");
		});
		function refresh() {
			load.hidden = forget.hidden = !SSO.store.get(key);
		}
		refresh();
		$("desc").after(bar);
		window.addEventListener("storage", refresh);
	}

	function sectionActions(legend, group, fields) {
		var hasInput = fields.some(function (field) {
			return field.key === "ssninput" || (def.id === "listening" && field.key === "sync");
		});
		if (hasInput) {
			var guide = document.createElement("a");
			guide.href = "../docs/overlay-microphone.html";
			guide.target = "_blank"; guide.rel = "noopener";
			guide.textContent = group === "Microphone" ? "Setup guide" : "Mic setup";
			guide.setAttribute("aria-label","Microphone setup guide");
			legend.appendChild(guide);
		}
		var editable = fields.filter(function (field) {
			return field.type !== "password" && field.key !== "session" && !(pinataParty && field.key === "playon");
		});
		if (!editable.length) return;
		var reset = document.createElement("button");
		reset.type = "button";
		reset.textContent = "Reset";
		reset.title = "Reset " + group + " to defaults";
		reset.setAttribute("aria-label", reset.title);
		reset.onclick = function () {
			if (!confirm("Reset " + group + " to defaults? Your saved setup will stay the same.")) return;
			// Rebuild just these controls. A colour reset must not stop a mic test.
			if (hasInput) setupMic({});
			var defaults = SSO.readConfig(def, "");
			editable.forEach(function (field) {
				if (pinataParty && cfg.playon === "manual" && (field.key === "name" || field.key === "amount")) {
					cfg[field.key] = "";
				} else {
					cfg[field.key] = defaults[field.key];
				}
			});
			if (pinataParty && (cfg.playon === "manual" || cfg.playon === "donation")) {
				pinataText[cfg.playon] = { name: cfg.name, amount: cfg.amount };
			}
			editable.forEach(function (field) {
				var row = legend.parentNode.querySelector('[data-key="' + field.key + '"]');
				if (row) row.replaceWith(control(field));
			});
			refreshVisibility();
			update(true);
			toast(group + " reset.");
		};
		legend.appendChild(reset);
	}

	function buildForm() {
		setupMic({});
		if (pinataParty && document.querySelector(".pinata-trigger")) {
			$("form").before($("playback"));
			document.querySelector(".pinata-trigger").remove();
		}
		var form = $("form");
		form.innerHTML = "";
		var groups = {};
		var order = [];
		def.fields.forEach(function (f) {
			var g = f.group || "Settings";
			if (!groups[g]) { groups[g] = []; order.push(g); }
			groups[g].push(f);
		});
		order.forEach(function (g) {
			var fs = document.createElement("fieldset");
			var lg = document.createElement("legend");
			var label = document.createElement("span");
			label.textContent = g;
			lg.appendChild(label);
			if (!still) sectionActions(lg, g, groups[g]);
			fs.appendChild(lg);
			groups[g].forEach(function (f) { fs.appendChild(control(f)); });
			if (g === "Sound" && window.SSNSound && SSNSound.audioLink && groups[g].some(function (f) { return f.listen === "music" || f.listen === "ambience"; })) {
				var link = document.createElement("a");
				link.href = "../audio-library.html#music";
				link.target = "_blank"; link.rel = "noopener";
				link.className = "btn small"; link.textContent = "Music and ambience";
				fs.appendChild(link);
				var audio = document.createElement("button");
				audio.id = "copyAudio"; audio.type = "button"; audio.className = "btn small";
				audio.textContent = "Copy audio link";
				audio.title = "Loop just the selected music and ambience in another OBS Browser Source";
				audio.onclick = function () {
					copyLink(SSNSound.audioLink(SSNSound.scene(def.id, cfg), SSO.micConfig ? SSO.micConfig(def,cfg) : cfg, viewerBase), "Audio link copied. Paste it into an OBS Browser Source.");
				};
				fs.appendChild(audio);
			}
			form.appendChild(fs);
		});
		refreshVisibility();
		if (visible({group:"Microphone"})) setupMic(cfg);
	}
	// On phones the preview and Copy come before the settings. Move the same
	// selector and status above them so a saved session can't hide the choice.
	function positionPinataTrigger() {
		var bar = document.querySelector(".pinata-trigger");
		if (narrow()) {
			if (bar) return;
			bar = document.createElement("div");
			bar.className = "pinata-trigger";
			document.querySelector(".ed-main").prepend(bar);
			bar.appendChild($("f-playon").parentNode);
			bar.appendChild($("playback"));
		} else if (bar) {
			$("f-session").parentNode.before($("f-playon").parentNode);
			$("form").before($("playback"));
			bar.remove();
		}
	}
	function refreshVisibility() {
		if (pinataParty) {
			positionPinataTrigger();
			var preview = cfg.playon === "donation";
			$("form").querySelector('label[for="f-name"]').textContent = preview ? "Preview donor" : "Donor";
			$("form").querySelector('label[for="f-amount"]').textContent = preview ? "Preview amount" : "Amount";
		}
		def.fields.forEach(function (f) {
			var el = $("form").querySelector('[data-key="' + f.key + '"]');
			if (el) { el.style.display = visible(f) ? "" : "none"; }
		});
		$("form").querySelectorAll("fieldset").forEach(function (section) {
			section.hidden = Array.prototype.every.call(section.querySelectorAll("[data-key]"), function (row) {
				return row.style.display === "none";
			});
		});
	}

	// ---------- preview + output ----------
	var bg = SSO.store.get("editor-bg") || "game";
	if (["game", "dark", "light", "checker"].indexOf(bg) === -1) { bg = "game"; }
	// Channel art is looked at on a channel page, not over a game.
	if (still) { $("bg").remove(0); if (bg === "game") { bg = "dark"; } }
	// A screenshot for checking contrast stays in this tab. It is never part of the overlay link.
	var localPreview = "", loadingPreview;
	function showBackground() {
		$("activePhoto").hidden = !localPreview;
		$("bg").value = localPreview ? "photo" : bg;
		$("box").className = "frame-box" + (localPreview ? "" : " bg-" + bg);
		$("box").style.background = localPreview ? 'center / cover no-repeat url("' + localPreview + '")' : "";
	}
	$("bg").addEventListener("change", function () {
		if (this.value === "local") {
			this.value = localPreview ? "photo" : bg;
			$("previewFile").click();
			return;
		}
		if (this.value === "photo") { return; }
		loadingPreview = null;
		if (localPreview) { URL.revokeObjectURL(localPreview); localPreview = ""; }
		bg = this.value;
		SSO.store.set("editor-bg", bg);
		showBackground();
	});
	$("previewFile").addEventListener("change", function () {
		if (!this.files.length) { return; }
		var url = URL.createObjectURL(this.files[0]), image = new Image();
		loadingPreview = image;
		this.value = "";
		image.onload = function () {
			if (loadingPreview !== image) { URL.revokeObjectURL(url); return; }
			loadingPreview = null;
			if (localPreview) { URL.revokeObjectURL(localPreview); }
			localPreview = url;
			showBackground();
		};
		image.onerror = function () {
			URL.revokeObjectURL(url);
			if (loadingPreview === image) { loadingPreview = null; toast("Could not open this image"); }
		};
		image.src = url;
	});
	showBackground();

	function currentSize() {
		var base = def.sizeFor ? def.sizeFor(cfg, false, strip) : def.size;
		var scale = cfg.scale || 1;
		return [SSO.clamp(Math.round(size[0] || base[0] * scale), 50, 7680), SSO.clamp(Math.round(size[1] || base[1] * scale), 20, 4320)];
	}
	var actualSize = false;
	$("zoom").addEventListener("click", function () {
		actualSize = !actualSize;
		fit();
	});
	function fit() {
		var s = currentSize();
		var stage = $("stage"), zoom = $("zoom"), box = $("box");
		var center = !stage.classList.contains("actual") || box.clientWidth !== s[0] || box.clientHeight !== s[1];
		stage.className = "stage" + (strip ? " strip" : "");
		if (!strip) { stage.style.height = ""; }
		// In a strip one picture fills the width, whatever its height: the rest are a swipe away, and a tall one
		// scrolls down inside the preview.
		var scale = strip ? Math.min((stage.clientWidth - 24) / 344, 1) : Math.min((stage.clientWidth - 40) / s[0], (stage.clientHeight - 40) / s[1], 1);
		if (strip) { stage.style.height = SSO.clamp(Math.round(s[1] * scale) + 16, 200, Math.round(window.innerHeight * 0.62)) + "px"; }
		// Keep the iframe at the requested OBS dimensions. Zoom only changes the view of it.
		if (still || scale >= 1) { actualSize = false; }
		zoom.disabled = scale >= 1;
		zoom.textContent = actualSize ? "Fit" : "1:1";
		zoom.title = actualSize ? "Fit preview to window" : "Preview at actual size";
		zoom.setAttribute("aria-label", zoom.title);
		if (actualSize) {
			scale = 1;
			stage.classList.add("actual");
			stage.tabIndex = 0;
		} else {
			stage.removeAttribute("tabindex");
		}
		var frame = $("preview");
		frame.style.width = s[0] + "px";
		frame.style.height = s[1] + "px";
		frame.style.transform = "scale(" + scale + ")";
		box.style.width = (s[0] * scale) + "px";
		box.style.height = (s[1] * scale) + "px";
		if (actualSize && center) {
			stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
			stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
		}
	}
	$("sizePreset").addEventListener("change", function () {
		sizeTouched = !!this.value;
		size = sizeTouched ? this.value.split("x").map(Number) : [0, 0];
		update();
	});
	["w", "h"].forEach(function (k, i) {
		$(k).addEventListener("change", function () { $(k).value = currentSize()[i]; });
		$(k).addEventListener("input", function () {
			var v = parseInt($(k).value, 10);
			if (!(v > 0)) { return; }
			var s = currentSize();
			size = [s[0], s[1]];
			size[i] = v;
			sizeTouched = true;
			fit();
			update();
		});
	});

	var alertEvents = {
		donation: "donations, paid gifts and Bits",
		bits: "Cheers with Bits",
		follow: "new followers",
		subscription: "new subscriptions and renewals",
		giftsub: "gifted subscriptions",
		raid: "incoming raids, hosts and redirects",
		hype: "each new Hype Train level",
		like: "likes that include a viewer name",
		share: "shares that include a viewer name",
		firstchat: "first-time chatters"
	};
	function alertAmount() {
		if (cfg.donationmatch === "exact") return " worth exactly US$" + cfg.mindonation;
		var amount = cfg.mindonation > 0 ? " worth at least US$" + cfg.mindonation : "";
		if (cfg.maxdonation > 0) amount += (amount ? " but" : " worth") + " less than US$" + cfg.maxdonation;
		return amount;
	}

	// The preview loops even when the standalone OBS link has no trigger.
	function standalonePlayback(settings) {
		if (def.micBurst && settings.ssnmic) return "Plays when the audio input peaks.";
		if ((def.id === "coins3d" && settings.when === "always") || (def.id === "fireworks" && settings.mode === "always")) {
			return "Plays continuously.";
		}
		var when = [];
		// Shout-out cards and timed coin showers always start on load.
		if (settings.onload !== false) when.push("on load");
		if (settings.onshow) when.push("when shown in OBS");
		if (settings.onscene || (settings.replay && settings.onload !== false)) when.push("on OBS scene changes");
		if (settings.every > 0) when.push("on a timer");
		if (!when.length) return "";
		var last = when.pop();
		return "Plays " + (when.length ? when.join(", ") + " or " : "") + last + ".";
	}

	var timer;
	function update(now) {
		if (window.SSNSound) SSNSound.stopListen();
		// Keep the upload available in the form, but out of shared links when another picture is selected.
		var settings = cfg;
		if (cfg.picture != null && cfg.picture !== "custom" && cfg.image) {
			settings = Object.assign({}, cfg, { image: "" });
		}
		if (settings.ssnmic && !visible({group:"Microphone"})) {
			settings = Object.assign({}, settings, { ssnmic:"" });
		}
		setupMic(settings);
		var query = SSO.buildQuery(def, settings) + (extra.toString() ? "&" + extra.toString() : "");
		var s = currentSize();
		var preset = $("sizePreset");
		preset.value = sizeTouched ? s.join("x") : "";
		if (preset.selectedIndex < 0) { preset.value = "custom"; }
		if (document.activeElement !== $("w")) { $("w").value = s[0]; }
		if (document.activeElement !== $("h")) { $("h").value = s[1]; }
		var trigger = SSO.alertFor(def, cfg), displayQuery = query;
		if (def.petActions) {
			var petLink = new URLSearchParams(query), wake = SSO.petEvents.enabled(def, cfg) && cfg.wake;
			if (!wake) petLink.delete("wake");
			if (wake !== "custom") petLink.delete("wakerules");
			if (wake !== "donations") ["wakematch","wakemin","wakemax"].forEach(function (key) { petLink.delete(key); });
			if ((!wake || !SSO.petEvents.needsSession(cfg) || !cfg.session.trim()) && !(def.id === "clover" && !wake)) {
				["session","password","server","server2","server3","localserver","localserverport","lanonly"].forEach(function (key) { petLink.delete(key); });
			}
			displayQuery = query.split("&").filter(function (part) { return petLink.has(part.split("=")[0]); }).join("&");
		}
		if (pinataParty && trigger === "donation") {
			displayQuery = query.replace(/&(?:name|amount)=[^&]*/g, "");
		} else if (typeof def.alertTrigger === "function") {
			var display = new URLSearchParams(query);
			if (pinataParty && !trigger) {
				// Even text that matches a preview default was typed deliberately in Manual.
				display.set("name", cfg.name);
				display.set("amount", cfg.amount);
				query = display.toString();
				display.delete("playon");
			}
			if (trigger === "pinata") {
				def.fields.forEach(function (field) { if (!visible(field)) display.delete(field.key); });
			}
			if (!trigger || !(cfg.session || "").trim()) {
				["session", "password", "server", "server2", "server3", "localserver", "localserverport", "lanonly", "mindonation", "maxdonation", "donationmatch"].forEach(function (key) { display.delete(key); });
			} else if (!SSO.isDonationTrigger(trigger)) {
				display.delete("mindonation");
				display.delete("maxdonation");
				display.delete("donationmatch");
			}
			displayQuery = display.toString();
		}
		if ($("copyAudio")) $("copyAudio").style.display = cfg.ssnmusic || cfg.ssnambience ? "" : "none";
		var liveAlert = trigger && (cfg.session || "").trim();
		var needsSession = pinataParty && trigger && !liveAlert;
		var donation = liveAlert && SSO.isDonationTrigger(trigger);
		var invalidAmount = "";
		if (donation && cfg.donationmatch === "exact" && !(cfg.mindonation > 0)) {
			invalidAmount = "mindonation";
		} else if (donation && cfg.donationmatch !== "exact" && cfg.maxdonation > 0 && cfg.maxdonation <= cfg.mindonation) {
			invalidAmount = "maxdonation";
		}
		if (pinataParty) {
			copyTarget = needsSession ? "session" : invalidAmount;
			if (copyTarget && liveLink) $("toast").classList.remove("on");
			$("f-mindonation").setAttribute("aria-invalid", invalidAmount === "mindonation");
			$("f-maxdonation").setAttribute("aria-invalid", invalidAmount === "maxdonation");
		}
		var link = copyTarget ? "" : viewerBase + "?" + displayQuery;
		liveLink = link;
		$("url").value = shownLink = hideSession(link);
		if (link) $("open").href = link;
		else $("open").removeAttribute("href");
		if (pinataParty) {
			$("desc").textContent = def.description + (trigger === "pinata" ? " Keep popout chat open in Twitch Standard mode." : "");
			$("url").style.display = $("open").style.display = copyTarget ? "none" : "";
			$("copy").textContent = needsSession ? "Enter session ID" : invalidAmount ? "Fix amount" : "Copy link";
		}
		if (downloadButton) {
			downloadButton.hidden = !canDownload(settings);
			// Older Studio styles give every .btn a display value, even when hidden.
			downloadButton.classList.toggle("btn", !downloadButton.hidden);
			downloadButton.parentNode.classList.toggle("downloadable", !downloadButton.hidden);
		}
		if (def.alertTrigger) $("open").textContent = liveAlert ? "Open live alert" : "Open";
		var alertHint = "", summary = "";
		var eventName = alertEvents[trigger] || "live events";
		if (liveAlert) {
			// Amount settings that no donation can meet would leave the alert silent with nothing to show why.
			if (invalidAmount === "mindonation") {
				summary = "No donations match an exact amount of $0.";
				alertHint = " <b>Enter an amount above $0</b> for an exact match.";
			} else if (invalidAmount === "maxdonation") {
				summary = "No donations match this range.";
				alertHint = " <b>Raise the limit</b> above the minimum or set it to 0 for no limit.";
			} else {
				summary = trigger === "pinata" ? "Plays once when SSN detects an active Twitch Piñata." : "Plays for " + eventName + (donation ? alertAmount() : "") + ".";
				alertHint = " OBS stays clear until a matching event arrives. Use Replay to see a sample.";
			}
		} else if (needsSession) {
			summary = "Enter your SSN session ID for " + (trigger === "pinata" ? "Twitch Piñata alerts" : eventName) + ".";
		} else if (def.alertTrigger || ("onload" in cfg && "onshow" in cfg)) {
			summary = standalonePlayback(settings);
			if (!summary) {
				summary = "No trigger selected. Choose one under " + (def.id === "fireworks" ? "Show" : "When") + ".";
				alertHint = " <b>This link won't play on its own.</b>";
			} else if (cfg.caption !== false && def.fields.some(function (f) {
				return f.live && cfg[f.key] && !(f.key === "amount" && cfg.hideamount) && isSample(f, cfg[f.key]);
			})) {
				alertHint = " <b>Sample values can appear on stream.</b>";
			}
			if (trigger) alertHint += " Enter your SSN session ID to play this for " + eventName + ".";
			else if (!pinataParty && def.alertTrigger && "playon" in cfg) alertHint += " For live alerts, choose an event under <b>Play on</b> and enter your SSN session ID.";
		}
		if (summary) {
			var playback = $("playback");
			if (playback.textContent !== summary) playback.textContent = summary;
			playback.hidden = false;
		}
		if ((settings.ssnmic && settings.ssninput === "app") || (def.id === "listening" && settings.sync === "app")) {
			alertHint = " Keep the <b>Overlay microphone</b> window open in SSApp. Copy the link again after changes.";
		} else if (settings.ssnmic) {
			alertHint = " In OBS, right-click the source, choose <b>Interact</b> and move the pointer over the overlay. Click <b>" +
				(settings.ssninput === "obs" ? "Connect OBS" : settings.ssninput === "share" ? "Share audio" : "Start microphone") + "</b>.";
		} else if (!trigger && def.fields.some(function (f) { return f.live; })) {
			// The alert box can fill in viewer details for a hosted animation.
			alertHint += " In <b>Multi-Stream Alert Box → Event animations &amp; sound effects</b>, paste this link into the alert's <b>Media</b> box.";
		}
		$("hint").innerHTML = still ? still.hint : "In OBS: <b>Sources → + → Browser</b>, paste the link, and set width <b>" + s[0] + "</b> and height <b>" + s[1] + "</b>. Bookmark this page to edit it later." + alertHint;
		if (needsSession) $("hint").innerHTML = "For playback without a session, choose <b>Manual / OBS</b> under <b>Play on</b>.";
		if (pinataParty && invalidAmount) $("hint").innerHTML = alertHint;
		if (def.petActions) petPreview();
		if (shownLink !== liveLink) {
			var hidden = document.createElement("span");
			hidden.innerHTML = " Your session ID is hidden in the link above. <b>Copy link</b> copies the working link.";
			$("hint").appendChild(hidden);
		}
		if (def.heartGame) {
			var tip = !String(cfg.session || "").trim() ? " Enter your SSN session ID for live events." : "";
			if (cfg.count === "youtube" || cfg.count === "tiktok") tip += " Enable Send platform like totals." + (cfg.firstTotal ? " Includes the first reading." : " The first reading sets the starting point.");
			else if (cfg.count === "follows" || cfg.count === "subs") tip += " Keep alert events enabled for the dock.";
			else if (cfg.count !== "support" && cfg.source === "ebay") tip += " eBay Live sends visible heart animations. Use Likes and hearts or Heart reactions only. Counts can differ from the site total.";
			else if (cfg.count !== "support" && cfg.source === "zoom") tip += " For Zoom, count likes and all emoji reactions.";
			else if (["hearts", "thumbs", "stars", "specific"].indexOf(cfg.count) !== -1) tip += " Requires the source to identify the reaction. To rename ordinary likes, use Show as.";
			if (def.id === "prizeladder") {
				var steps = SSO.prizeSteps(cfg.steps);
				if (!steps.length || steps.length !== SSO.lines(cfg.steps).length) tip += " Enter up to six different targets with rewards, one per line. Try 10K Penny drop.";
			}
			$("hint").appendChild(document.createTextNode(tip));
			var tests = { support: "gift", follows: "follow", subs: "subscription", reactions: "reaction", specific: "reaction", thumbs: "thumbs up", hearts: "heart", stars: "star" };
			$("heart-test").textContent = "Test " + (tests[cfg.count] || "like");
		}
		if (def.id === "seasonalvisitor") {
			var chatLink = document.createElement("a");
			chatLink.href = "../docs/games-gallery.html#" + (cfg.visitor === "turkey" ? "cranberryturkey" : "christmasmouse");
			chatLink.textContent = "Use with the !visit chat command";
			$("hint").appendChild(document.createTextNode(" "));
			$("hint").appendChild(chatLink);
		}
		var engine = SSO.ENGINES && SSO.ENGINES[cfg.backdrop || cfg.engine];
		if (engine && engine.credit && (!cfg.look || cfg.look === "engine")) {
			var artist = document.createElement("a");
			artist.href = engine.credit.url;
			artist.textContent = engine.credit.name;
			$("hint").appendChild(document.createTextNode(" Animation by "));
			$("hint").appendChild(artist);
		}
		if (def.photoURL) {
			var downloadPhoto = $("photoDownload");
			downloadPhoto.hidden = false;
			downloadPhoto.href = def.photoURL(cfg.scene);
			if (cfg.scene === "fireside-holiday") {
				$("hint").appendChild(document.createTextNode(" To twinkle the Christmas lights on a follow, put this link in the Follow alert's Media box in Multi-Stream Alert Box and place the alert source above the photo."));
			}
		}
		if (still) { stillButtons(); }
		var pageLink = "editor.html?" + query + (sizeTouched ? "&w=" + s[0] + "&h=" + s[1] : ""), frameLink = "view.html?" + query + (SSO.testMic ? "&preview=mic" : "&preview");
		if (still) {
			// Channel art can hold a lot of text. Its settings ride after the #, which no server is sent, so the link can
			// always be opened again however long it gets. What the preview page reads from the query itself (scale, css)
			// stays in the query, and so does the overlay's name.
			var own = SSO.buildQuery(def, cfg), split = own.indexOf("&"), head = (split < 0 ? own : own.slice(0, split)) + (extra.toString() ? "&" + extra.toString() : "");
			var typed = Object.keys(mine).sort().join(","), tail = split < 0 ? "" : own.slice(split + 1);
			if (typed) { tail += (tail ? "&" : "") + "mine=" + typed; }
			if (tail) { tail = "#" + tail; }
			pageLink = "editor.html?" + head + tail;
			frameLink = "view.html?" + head + "&preview=editor" + (strip ? "&row=1" : "") + tail;
		}
		if (pinataParty && trigger === "donation") pageLink += "&playon=donation";
		if (def.petActions || pinataParty) frameLink = frameLink.replace(/&(?:session|password)=[^&#]*/g, "");
		var entryState = gallery ? { studioGallery: gallery } : history.state;
		if (ssnSession) {
			// The session stays with this history entry, not in its address: a reload or the back button brings it back.
			var kept = new URLSearchParams();
			if (String(cfg.session || "").trim()) {
				kept.set("session", cfg.session);
				if (cfg.password) { kept.set("password", cfg.password); }
				if (cfg.session === sessionFilled) { kept.set("from", "filled"); }
			} else if (sessionOwn) {
				kept.set("cleared", "1");
			}
			entryState = { ssn: kept.toString() };
			if (gallery) { entryState.studioGallery = gallery; }
			pageLink = pageLink.replace(/&(?:session|password)=[^&#]*/g, "");
		}
		try { history.replaceState(entryState, "", pageLink); } catch (e) {}
		fit();
		clearTimeout(timer);
		timer = setTimeout(function () {
			var frame = $("preview");
			// Preview edits belong to the current editor entry in browser history.
			try { frame.contentWindow.location.replace(new URL(frameLink, location.href).href); }
			catch (e) { frame.src = frameLink; }
		}, now ? 0 : 300);
	}
	$("replay").addEventListener("click", function () { update(true); });
	// Scene changes step through a typical show, so every scene-aware reaction gets its turn.
	var demoScenes = ["Just Chatting", "Gameplay", "Be Right Back", "Ending", "Starting Soon"], demoAt = 0;
	function sendObs(name, label) {
		var detail = name === "obsSceneChanged" ? { name: demoScenes[demoAt++ % demoScenes.length] } : name === "obsSourceVisibleChanged" ? { visible: true } : {};
		try { $("preview").contentWindow.postMessage({ ssoObsEvent: name, detail: detail }, "*"); } catch (e) {}
		toast(name === "obsSceneChanged" ? "Sent: scene changed to " + detail.name : "Sent: " + label);
	}
	var obsBtns = document.querySelectorAll("[data-obs]");
	for (var ob = 0; ob < obsBtns.length; ob++) {
		obsBtns[ob].addEventListener("click", function () { sendObs(this.getAttribute("data-obs"), this.textContent); });
	}
	$("obsMore").addEventListener("change", function () {
		if (this.value) { sendObs(this.value, this.options[this.selectedIndex].text); }
		this.value = "";
	});
	if (def.heartGame) {
		var heartTools = document.querySelector(".obs-test");
		heartTools.title = "Preview only";
		heartTools.textContent = "";
		var goals = { heartleague: "New leader", crittercup: "Win race", dragonhatch: "Hatch", pegparty: "Level up", velvetreveal: "Reveal",
			heartreef: "Crown fish", orbitrush: "Reach orbit", daredrop: "Draw dare", snackstack: "Serve", pandaclimb: "Reach top", moonlitgate: "Unlock", crownrush: "Take crown",
			pennyrain: "Drop coin", prizeladder: "Next reward", luckylines: "Win round", sparksprint: "Full charge" };
		var buttons = [["test", "Test like"], ["burst", "Burst"], ["finish", goals[def.id] || "Reach goal"], ["reset", "Reset"]];
		if (def.id === "honeyjar") buttons.splice(3, 0, ["timeout", "Time up"]);
		buttons.forEach(function (item) {
			var button = document.createElement("button");
			button.id = "heart-" + item[0];
			button.className = "btn small";
			button.type = "button";
			button.textContent = item[1];
			button.addEventListener("click", function () {
				$("preview").contentWindow.postMessage({ ssoHeartSample: item[0] }, location.protocol === "file:" ? "*" : location.origin);
			});
			heartTools.appendChild(button);
		});
	}
	if (def.id === "clover" || def.id === "givingtree" || def.keepsakeSamples) {
		var treeSample = def.id === "givingtree", sampleId = def.keepsakeSamples ? "keepsake-sample" : treeSample ? "tree-sample" : "clover-sample";
		var tryReward = document.querySelector(".obs-test");
		tryReward.title = def.keepsakeSamples ? "Preview a gift" : treeSample ? "Preview decorations on the tree" : "Preview a visit to Clover's meadow";
		tryReward.innerHTML = '<label for="' + sampleId + '">' + (def.keepsakeSamples ? 'Try a gift' : treeSample ? 'Try the tree' : 'Try with Clover') + '</label><select id="' + sampleId + '"><option value="">Choose an event</option></select>';
		var sampleSelect = $(sampleId);
		var samples = def.keepsakeSamples || (treeSample ? [["small", "Small gift"], ["locket", "Portrait locket"], ["parcel", "Wrapped present"], ["full", "At goal"], ["empty", "Empty tree"]] :
			[["donation", "Donation"], ["bits", "Bits"], ["sub", "Subscription"], ["gift", "Gift"], ["follow", "Follow"],
			["hungry", "Looking for food"], ["bloom", "First bloom"], ["guest", "Weekly visitor"], ["nest", "Hatching day"],
			["radish", "Plush radish"], ["basket", "Basket bed"], ["mended", "Well-loved bed"], ["sleepy", "Nap"]]);
		samples.forEach(function (entry) {
			sampleSelect.add(new Option(entry[1], entry[0]));
		});
		sampleSelect.addEventListener("change", function () {
			if (this.value) $("preview").contentWindow.postMessage(def.keepsakeSamples ? { ssoKeepsakeSample: this.value } : treeSample ? { ssoTreeSample: this.value } : { ssoCloverSample: this.value }, location.protocol === "file:" ? "*" : location.origin);
			this.value = "";
		});
	}
	if (def.id === "clover") {
		var giftGuide = document.createElement("details");
		giftGuide.className = "vibe-filters";
		giftGuide.innerHTML = '<summary>Gift guide</summary><ul>' +
			'<li><b>Willow ball, 6 hours.</b> Use the toy reward.</li>' +
			'<li><b>Plush radish, 7 days.</b> US$5, one gifted sub, or three paid visits.</li>' +
			'<li><b>Patchwork quilt, 7 days.</b> US$15, three gifted subs, or five paid visits.</li>' +
			'<li><b>Wicker bed, 14 days.</b> US$50 or ten gifted subs.</li></ul>' +
			'<p>Paid visits count per viewer over seven days. Bits and other currencies use their estimated US dollar value. Gifts stay in this browser for this session ID, even between streams.</p>';
		$("form").insertAdjacentElement("afterend", giftGuide);
	}
	function copyLink(text, message) {
		var input = $("url");
		var done = function () { toast(message); };
		function fallback() {
			var row = input.parentNode, was = row.style.display, old = input.value;
			row.style.display = "";
			input.value = text;
			input.focus(); input.select();
			var copied = false;
			try { copied = document.execCommand("copy"); } catch (e) {}
			if (copied) { done(); } else { toast("Link selected. Press Ctrl+C (Command+C on Mac) to copy."); }
			if (copied) { input.value = old; row.style.display = was; }
		}
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(done, fallback);
		} else {
			fallback();
		}
	}
	$("copy").addEventListener("click", function () {
		if (copyTarget) { $("f-" + copyTarget).focus(); return; }
		copyLink(liveLink, "Link copied. Paste it into an OBS Browser Source.");
	});
	// Selecting the link by hand and copying it gives the working link too, not the one with the session hidden.
	$("url").addEventListener("copy", function (event) {
		if (!event.clipboardData || shownLink === liveLink || $("url").value !== shownLink) { return; }
		event.clipboardData.setData("text/plain", liveLink);
		event.preventDefault();
	});

	// ---------- single-file OBS browser sources ----------
	function canDownload(settings) {
		return downloadPack && location.protocol !== "file:" && !still && !def.libs && !def.alertTrigger &&
			!("session" in settings) && !("password" in settings) && !extra.get("css") && !extra.get("b64css") && !extra.get("cssb64") &&
			!settings.ssnmic && !settings.ssnsfx && !settings.ssnmusic && !settings.ssnambience &&
			settings.picture !== "custom" && settings.style !== "peelclub";
	}
	var failedResources = new Set(), failedDownloadLink = "", activeDownload = null;
	var downloadLabel = downloadButton && downloadButton.textContent;
	// Editing the overlay changes its link, but the same cached file may still need replacing.
	async function resource(attempt, url, read, font, integrity) {
		var key = integrity ? url.split("?")[0] : url;
		try {
			var response = await fetch(url, {
				mode: font ? "cors" : "same-origin", credentials: "omit", referrerPolicy: "no-referrer",
				redirect: "error", integrity: integrity || "", signal: attempt.controller.signal,
				cache: attempt.reload || failedResources.has(key) || url === attempt.refreshViewer ? "reload" : "default"
			});
			if (!response.ok) { throw new Error("Could not load " + url); }
			var result = await read(response);
			if (activeDownload === attempt) { failedResources.delete(key); }
			return result;
		} catch (error) {
			if (!attempt.controller.signal.aborted) { failedResources.add(error.scriptFile || key); }
			throw error;
		}
	}
	function dataURL(attempt, url, font) {
		return resource(attempt, url, function (response) { return readAsset(response, font); }, font);
	}
	async function readAsset(response, font) {
		var blob = await response.blob();
		if (!blob.size) { throw new Error("Missing asset"); }
		// The preview can decode valid assets served as text. Check the bytes before saving them.
		if (/^text\//.test(blob.type)) {
			blob = new Blob([blob], { type: font ? "application/octet-stream" : "image/webp" });
		}
		if (font) { await new FontFace("StudioDownload", await blob.arrayBuffer()).load(); }
		var data = await new Promise(function (resolve, reject) {
			var reader = new FileReader();
			reader.onload = function () { resolve(reader.result); };
			reader.onerror = reject;
			reader.readAsDataURL(blob);
		});
		if (!font) {
			var image = new Image();
			image.src = data;
			await image.decode();
		}
		return data;
	}
	// A cut-off response can end at a complete rule for another alphabet. Time readouts need U+0030 through U+0039.
	function coversDigits(rules) {
		var digits = new Set();
		for (var i = 0; i < rules.length; i++) {
			var ranges = rules[i].style.getPropertyValue("unicode-range");
			if (!ranges) { return true; }
			ranges.split(",").forEach(function (range) {
				var bounds = range.trim().slice(2).split("-");
				var first = parseInt(bounds[0].replace(/\?/g, "0"), 16);
				var last = parseInt((bounds[1] || bounds[0]).replace(/\?/g, "f"), 16);
				for (var code = Math.max(first, 0x30); code <= Math.min(last, 0x39); code++) { digits.add(code); }
			});
			if (digits.size === 10) { return true; }
		}
		return false;
	}
	async function fontCSS(attempt, css, name, needsDigits) {
		var text = await css.text();
		// CSS parsing silently closes unfinished rules. A partial sheet can omit the letters or digits we need.
		var range = /^bytes (\d+)-(\d+)\/(\d+|\*)$/i.exec(css.headers.get("Content-Range"));
		if ((range && (Number(range[1]) !== 0 || Number(range[2]) + 1 !== Number(range[3]))) ||
			!text.replace(/\/\*[\s\S]*?\*\//g, "").trim().endsWith("}")) {
			throw new Error("Incomplete font stylesheet: " + name);
		}
		var sheet = new CSSStyleSheet();
		sheet.replaceSync(text);
		var rules = Array.from(sheet.cssRules).filter(function (rule) {
			if (rule.type !== CSSRule.FONT_FACE_RULE) { return false; }
			var family = rule.style.getPropertyValue("font-family").replace(/^["']|["']$/g, "");
			return family.toLowerCase() === name.toLowerCase();
		});
		if (!rules.length || (needsDigits && !coversDigits(rules))) { throw new Error("Missing font: " + name); }
		var files = {};
		// Keep each weight and character range, sharing the download when they use the same font.
		var faces = await Promise.all(rules.map(async function (rule) {
			var face = rule.style;
			var src = face.getPropertyValue("src").match(/url\(["']?(https:\/\/fonts\.gstatic\.com\/[^"')]+)["']?\)/);
			if (!src) { throw new Error("Missing font file"); }
			if (!files[src[1]]) { files[src[1]] = dataURL(attempt, src[1], true); }
			face.setProperty("src", 'url("' + await files[src[1]] + '")');
			return rule.cssText;
		}));
		return faces.join("\n");
	}
	async function embedFonts(attempt, doc, settings) {
		// Titles and recap cards use separate fonts for the cutout letters, even with the system font selected.
		var cutouts = settings.fx === "ransom" && (def.id === "title" || def.id === "recap");
		if (!settings.font && !cutouts) { return; }
		var fonts = cutouts ? SSO.ransomFonts(def.id === "title" ? SSO.lines(settings.text) : [settings.title]) : new Set();
		if (settings.font) { fonts.add(settings.font); }
		var needsDigits = (def.id === "clock" && ["analog", "dial", "led", "lcd"].indexOf(settings.style) === -1) ||
			def.id === "worldclocks" || def.id === "countdown" || def.id === "stopwatch";
		var css = await Promise.all(Array.from(fonts, function (name) {
			return resource(attempt, SSO.fontURL(name), function (sheet) { return fontCSS(attempt, sheet, name, needsDigits); }, true);
		}));
		var style = doc.createElement("style");
		style.id = "sso-embedded-font";
		style.textContent = css.join("\n").replace(/</g, "\\3c ");
		doc.head.appendChild(style);
	}
	async function embedScript(attempt, script) {
		var src = script.getAttribute("src");
		// Fetch checks the stamped bytes even on HTTP pages without crypto.subtle.
		var code = await resource(attempt, src, async function (file) {
			var text = await file.text();
			if (!text || /^\s*</.test(text)) { throw new Error("Missing script"); }
			return text;
		}, false, script.dataset.downloadHash);
		script.removeAttribute("src");
		script.removeAttribute("data-download-hash");
		script.textContent = code.replace(/<\/script/gi, "<\\/script");
	}
	function requiredScripts(settings) {
		var main = downloadPack.getAttribute("src").split("?")[0];
		var required = ["frame-governor.js", "core.js", "templates/engines.js", "templates/fxkit.js", main, "view.js"];
		// These styles extend the goal and scorecard menus after text.js registers them.
		if ((def.id === "manualgoal" && /^lk-/.test(settings.style)) || (def.id === "infocard" && /^lk-/.test(settings.layout))) {
			required.push("templates/looks.js");
		}
		// A missing editor script cannot tell us which files the download needs.
		if (def.id === "clock" && ["cat", "cottage", "space", "arcade", "railway"].indexOf(settings.style) !== -1) {
			required.push("templates/clock-art.js");
		}
		if (def.id === "corners") {
			document.querySelectorAll('script[src^="templates/corner"]').forEach(function (script) {
				required.push(script.getAttribute("src").split("?")[0]);
			});
		}
		return required;
	}
	function scriptError(file) {
		var error = new Error("Missing or mismatched viewer script: " + file);
		error.scriptFile = file.split("?")[0];
		return error;
	}
	async function readViewer(viewer, query, required) {
		// Start from the matching viewer, not the preview DOM with sample data and running animations.
		var doc = new DOMParser().parseFromString(await viewer.text(), "text/html");
		var root = doc.getElementById("sso-root");
		root.dataset.settings = query;
		doc.querySelector('link[rel="icon"]').href = "data:,";
		// Only the viewer runtime and the selected template scripts belong in a silent local file.
		doc.querySelectorAll("script").forEach(function (script) {
			if (!/^(frame-governor|core|view)\.js(\?|$)/.test(script.getAttribute("src"))) { script.remove(); }
		});
		var template = doc.getElementById("overlay-packs");
		var packs = SSO.viewerPacks(template, new URLSearchParams(query), downloadPack.getAttribute("src"));
		if (required.indexOf("templates/looks.js") !== -1) {
			var looks = template.content.querySelector('script[src^="templates/looks.js?"]');
			if (looks) { packs.push(looks); }
		}
		packs.forEach(function (pack) { template.before(pack); });
		template.remove();
		required.forEach(function (file) {
			var selector = 'script[src^="' + file + '?"]';
			var embedded = doc.querySelector(selector);
			var local = document.querySelector(selector);
			if (!embedded || (local && local.getAttribute("src") !== embedded.getAttribute("src"))) {
				throw scriptError(file);
			}
		});
		doc.querySelectorAll("script[src]").forEach(function (script) {
			if (!/^sha256-[A-Za-z0-9+/]{43}=$/.test(script.dataset.downloadHash)) {
				throw scriptError(script.getAttribute("src"));
			}
		});
		return doc;
	}
	async function overlayFile(attempt) {
		var query = new URL(attempt.link).search;
		var settings = SSO.readConfig(def, query);
		var required = requiredScripts(settings);
		var url = "view.html?v=" + document.querySelector('meta[name="ssn-studio-viewer"]').content;
		// The viewer supplies script versions. Refresh it if we still need a script that failed.
		if (required.some(function (file) { return failedResources.has(file); })) { attempt.refreshViewer = url; }
		var doc = await resource(attempt, url, function (viewer) { return readViewer(viewer, query, required); });
		var pending = Array.from(doc.querySelectorAll("script[src]"), function (script) { return embedScript(attempt, script); });
		pending.push(embedFonts(attempt, doc, settings));
		if (settings.picture && settings.strength) {
			pending.push(dataURL(attempt, "photos/" + settings.picture + ".webp").then(function (data) { doc.getElementById("sso-root").dataset.picture = data; }));
		}
		await Promise.all(pending);
		return new Blob(["<!DOCTYPE html>\n", doc.documentElement.outerHTML], { type: "text/html;charset=utf-8" });
	}
	async function downloadOverlay() {
		if (!canDownload(cfg) || downloadButton.disabled) { return; }
		var size = currentSize();
		if (activeDownload) {
			failedDownloadLink = activeDownload.link;
			activeDownload.controller.abort();
		}
		var attempt = {
			link: liveLink, controller: new AbortController(),
			reload: failedDownloadLink === liveLink
		};
		activeDownload = attempt;
		downloadButton.textContent = downloadLabel;
		downloadButton.disabled = true;
		// A slow download can still finish. Only stop it if the user retries.
		var retryTimer = setTimeout(function () {
			downloadButton.textContent = "Retry download";
			downloadButton.disabled = false;
		}, 20000);
		try {
			var blob = await overlayFile(attempt);
			if (activeDownload !== attempt) { return; }
			failedDownloadLink = "";
			saveBlob(blob, "ssn-" + def.id + "-" + size.join("x") + ".html");
			toast("In OBS, check Local file and select the downloaded HTML.");
		} catch (error) {
			if (activeDownload !== attempt) { return; }
			// One failed asset can leave the other requests occupying every connection.
			attempt.controller.abort();
			failedDownloadLink = attempt.link;
			console.warn("Overlay download failed", error);
			toast("Could not download the overlay. Try again or use Copy link.");
		} finally {
			clearTimeout(retryTimer);
			if (activeDownload === attempt) {
				activeDownload = null;
				downloadButton.textContent = downloadLabel;
				downloadButton.disabled = false;
			}
		}
	}
	if (downloadPack) { downloadButton.addEventListener("click", downloadOverlay); }

	// ---------- still pictures (channel art): downloads in place of an OBS link ----------
	var stillRow = null, stillWarn = null, stillKey = null, stillBusy = false, crcTable = null, checkSeq = 0, checkTimer = 0, lateChecks = 0;
	function settingsNow() {
		var copy = {}, key;
		for (key in cfg) { copy[key] = cfg[key]; }
		return copy;
	}
	// A picture can only be so tall. Past that the end of its text is left out, and that must never happen quietly.
	function showCut(items) {
		var cut = items.filter(function (item) { return item.cut; }).map(function (item) { return item.label; });
		stillWarn.innerHTML = "<b>Too much text.</b> <span></span>";
		stillWarn.lastChild.textContent = cut.join(", ") + (cut.length === 1 ? " has" : " have") + " more text than fits in one picture, so the end is left out. Shorten it, or move some of it to another panel.";
		stillWarn.style.display = cut.length ? "" : "none";
	}
	// Asks the overlay which pictures are cut. It answers once its fonts are loaded on this page, so the answer is
	// the one a download would give, not a guess made with a stand-in font.
	function checkFit() {
		var seq = ++checkSeq;
		if (!still.check) { return; }
		still.check(settingsNow(), function (items) {
			if (seq !== checkSeq || !items) { return; }
			showCut(items);
			// The fonts are in on this page now, so the preview is sized from the same measurements it is drawn with.
			fit();
		});
	}
	function saveBlob(blob, name) {
		var a = document.createElement("a"), href = URL.createObjectURL(blob);
		a.href = href;
		a.download = name;
		document.body.appendChild(a);
		a.click();
		setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(href); }, 4000);
	}
	function crc32(bytes) {
		var crc = -1, n, k, c;
		if (!crcTable) {
			crcTable = [];
			for (n = 0; n < 256; n++) {
				c = n;
				for (k = 0; k < 8; k++) { c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; }
				crcTable[n] = c >>> 0;
			}
		}
		for (n = 0; n < bytes.length; n++) { crc = crcTable[(crc ^ bytes[n]) & 255] ^ (crc >>> 8); }
		return (crc ^ -1) >>> 0;
	}
	// A zip with the files stored as they are (PNG is already compressed). files: [{ name, bytes }], names in plain ASCII.
	function zipOf(files) {
		var parts = [], central = [], offset = 0, centralSize = 0, now = new Date();
		var time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
		var date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
		files.forEach(function (file) {
			var name = new Uint8Array(file.name.length), crc = crc32(file.bytes), size = file.bytes.length, i;
			for (i = 0; i < file.name.length; i++) { name[i] = file.name.charCodeAt(i) & 127; }
			var local = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
			local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(10, time, true); local.setUint16(12, date, true);
			local.setUint32(14, crc, true); local.setUint32(18, size, true); local.setUint32(22, size, true); local.setUint16(26, name.length, true);
			entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(12, time, true); entry.setUint16(14, date, true);
			entry.setUint32(16, crc, true); entry.setUint32(20, size, true); entry.setUint32(24, size, true); entry.setUint16(28, name.length, true); entry.setUint32(42, offset, true);
			parts.push(local.buffer, name, file.bytes);
			central.push(entry.buffer, name);
			offset += 30 + name.length + size;
			centralSize += 46 + name.length;
		});
		var end = new DataView(new ArrayBuffer(22));
		end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
		return new Blob(parts.concat(central, [end.buffer]), { type: "application/zip" });
	}
	// cb([{ name, blob, bytes }]) with every picture at its real size, or cb(null) when they could not be made.
	// It always answers, so a failure can never leave the download buttons switched off.
	function stillFiles(settings, cb) {
		var over = false, guard = setTimeout(function () { finish(null); }, 20000);
		function finish(result) { if (!over) { over = true; clearTimeout(guard); cb(result); } }
		try {
			still.files(settings, function (pictures) {
				var left = pictures ? pictures.length : 0, out = [];
				if (!pictures) { finish(null); return; }
				if (!left) { finish(out); return; }
				pictures.forEach(function (picture, i) {
					picture.canvas.toBlob(function (blob) {
						if (!blob) { finish(null); return; }
						var reader = new FileReader();
						reader.onerror = function () { finish(null); };
						reader.onload = function () {
							out[i] = { name: picture.name, label: picture.label, cut: !!picture.cut, blob: blob, bytes: new Uint8Array(reader.result) };
							if (!--left) { finish(out); }
						};
						reader.readAsArrayBuffer(blob);
					}, "image/png");
				});
			});
		} catch (e) {
			finish(null);
			throw e;
		}
	}
	// name: which picture, or null for all of them (one zip when there are several). The settings are copied at the
	// click, so typing while the pictures are being made cannot change what gets saved.
	function download(name) {
		if (stillBusy) { return; }
		var settings = settingsNow(), drawnFor = SSO.buildQuery(def, settings);
		stillBusy = true;
		toast("Making your pictures…");
		stillFiles(settings, function (made) {
			stillBusy = false;
			if (!made) { toast("Sorry, the pictures could not be made. Please try again."); return; }
			if (!made.length) { toast("There is nothing to download yet."); return; }
			// What was just drawn is the last word on what fits, but only for the design it was drawn from. If the form
			// has moved on since the click (another design opened, more typing), that design's own check stands.
			if (SSO.buildQuery(def, cfg) === drawnFor) { checkSeq++; showCut(made); }
			if (name === null && made.length > 1) {
				saveBlob(zipOf(made), still.zip || "channel-art.zip");
				toast(made.length + " pictures saved in " + (still.zip || "channel-art.zip") + ".");
				return;
			}
			var one = name === null ? made[0] : made.filter(function (file) { return file.name === name; })[0];
			if (!one) { toast("Sorry, that picture could not be made. Please try again."); return; }
			saveBlob(one.blob, one.name);
			toast("Saved " + one.name + (one.cut ? ". Not all of its text fits." : "."));
		});
	}
	function stillButton(label, primary, onClick) {
		var b = document.createElement("button");
		b.type = "button";
		b.className = "btn" + (primary ? " primary" : "");
		b.textContent = label;
		b.addEventListener("click", onClick);
		stillRow.appendChild(b);
		return b;
	}
	// The download buttons follow the pictures: one each, plus everything in a zip when there are several.
	function stillButtons() {
		var list = still.list(cfg), key = list.map(function (item) { return item.name + "|" + item.label; }).join("\n");
		stillCount = list.length;
		strip = wantStrip();
		lateChecks = 0;
		clearTimeout(checkTimer);
		checkTimer = setTimeout(checkFit, 200);
		if (key === stillKey) { return; }
		stillKey = key;
		stillRow.innerHTML = "";
		if (list.length > 1) {
			stillButton("Download all (.zip)", true, function () { download(null); });
			var each = document.createElement("span");
			each.className = "still-each";
			each.textContent = "or one picture:";
			stillRow.appendChild(each);
		}
		list.forEach(function (item) { stillButton(item.label, list.length === 1, function () { download(list.length === 1 ? null : item.name); }); });
		stillButton("Copy link to edit later", false, function () { copyLink(location.href, "Link copied. Open it any time to change your pictures."); }).className += " still-link";
	}
	if (still) {
		document.body.className += " studio-still";
		$("sizeGrp").style.display = "none";
		$("replay").parentNode.style.display = "none";
		document.querySelector(".obs-test").style.display = "none";
		$("url").parentNode.style.display = "none";
		stillWarn = document.createElement("div");
		stillWarn.className = "still-warn";
		stillWarn.setAttribute("role", "status");
		stillWarn.style.display = "none";
		$("hint").parentNode.insertBefore(stillWarn, $("hint"));
		stillRow = document.createElement("div");
		stillRow.className = "row still";
		$("hint").parentNode.insertBefore(stillRow, $("hint"));
		document.querySelector(".studio-breadcrumb [aria-current]").textContent = "Customize pictures";
		// Opening another saved design in this tab (a pasted link, Back, Forward) only changes what follows the #, and
		// that does not load the page again. The form and the downloads must follow the address.
		window.addEventListener("hashchange", function () {
			cfg = SSO.readConfig(def);
			mine = readMine();
			stillKey = null;
			buildForm();
			update(true);
		});
		// A font that turns up late changes how tall the pictures are and how much text fits. When one lands, the
		// preview is sized again and the question of what fits is asked again.
		if (document.fonts && document.fonts.addEventListener) {
			document.fonts.addEventListener("loadingdone", function () {
				fit();
				if (lateChecks++ > 6) { return; }
				clearTimeout(checkTimer);
				checkTimer = setTimeout(checkFit, 250);
			});
		}
	}
	var toastTimer;
	function toast(msg) {
		clearTimeout(toastTimer);
		var t = $("toast");
		t.textContent = msg;
		t.className = "toast on";
		toastTimer = setTimeout(function () { t.className = "toast"; }, 2200);
	}
	var rt;
	window.addEventListener("resize", function () {
		clearTimeout(rt);
		rt = setTimeout(function () {
			if (pinataParty && narrow() !== !!document.querySelector(".pinata-trigger")) refreshVisibility();
			// Crossing the phone width swaps the channel art preview between the board and the single row.
			if (still && strip !== wantStrip()) { update(true); } else { fit(); }
		}, 100);
	});

	if (!still) setupButtons();
	buildForm();
	update(true);
});
