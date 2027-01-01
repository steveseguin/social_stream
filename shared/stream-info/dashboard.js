(function () {
	"use strict";
	const el = selector => document.querySelector(selector);
	const names = { twitch: "Twitch", kick: "Kick", youtube: "YouTube", joystick: "Joystick.TV", vpzone: "VPZone" };
	const labels = { title: "Title", category: "Category", tags: "Tags", description: "Description" };
	const mixed = { title: "Different titles", category: "Different categories", tags: "Different tags", description: "Different descriptions" };
	const shared = { title: el("#si-title"), category: el("#si-game"), tags: el("#si-tags"), description: el("#si-desc") };
	const records = new Map(), params = new URLSearchParams(location.search);
	const previousSelection = new Map();
	const excludedYouTubeOwners = new Set();
	const knownOwners = new Set();
	const narrow = matchMedia("(max-width:677px)");
	const extension = /^(chrome|moz)-extension:$/.test(location.protocol);
	const app = !extension && params.has("app") && parent !== window;
	const dock = !app && !extension;
	const status = el("#connectionText"), update = el("#si-update"), connect = el("#si-link");
	const known = el("#si-known"), more = el("#si-more");
	let profileKey, accounts = [], adding = false, noBroadcast = false;
	let send, timer, version = 0, active = !app, working = false, feedback = "";
	let stale = false;

	const all = () => Array.from(records.values());
	const selected = () => all().filter(item => item.selected && item.online);
	const dirty = item => Object.keys(item.draft).length > 0;
	const conflicts = item => Object.keys(item.draft).filter(k => item.draft[k].base !== item.fields[k]);
	const value = (item, k) => item.draft[k] ? item.draft[k].value : item.fields[k];
	const supports = (item, k) => k in item.fields && !(k === "category" && item.platform === "youtube");
	const recipients = k => selected().filter(item => supports(item, k) && !item.custom.has(k));
	const recipientNames = items => Array.from(new Set(items.map(i => names[i.platform]))).join(", ");
	const unavailable = (item, k) => item.platform === "kick" && (k === "title" || k === "category") &&
		(!item.fields[k] || item.unavailable?.includes(k));

	// Kick can accept edits even when it doesn't return the current value.
	function sharedValues(items, k) {
		const comparable = items.filter(item => item.draft[k] || item.kickUpdate?.fields[k] !== undefined || !unavailable(item, k));
		return Array.from(new Set(comparable.map(item => value(item, k))));
	}

	function edit(item, k, text) {
		// Re-typing a cached value is still an edit until Kick confirms it.
		const unchanged = item.fields[k] === text && (!text || !unavailable(item, k));
		if (text == null || unchanged) delete item.draft[k];
		else item.draft[k] = { base: item.draft[k] ? item.draft[k].base : item.fields[k], value: text };
		item.error = item.result = feedback = "";
	}
	function warning(item) {
		if (item.uncertain) return "Save unconfirmed. Refresh to check before retrying.";
		if (!item.online) return "Disconnected. Reconnect to finish editing.";
		const changes = conflicts(item);
		if (changes.length) return changes.some(k => unavailable(item, k)) ? "Review your edits." : "Review the saved changes.";
		const draft = item.draft;
		if (draft.title && (!draft.title.value.trim() || draft.title.value.length > item.limit)) return "Use 1 to " + item.limit + " characters for the title.";
		if (draft.category && !draft.category.value.trim()) return "Choose a category.";
		if (draft.category && item.platform === "vpzone" && draft.category.value.length > 80) return "Use up to 80 characters for the category.";
		if (item.platform === "youtube") {
			if (draft.description && new TextEncoder().encode(draft.description.value).length > 5000) return "Shorten the YouTube description to 5,000 bytes.";
			if (/[<>]/.test((draft.description?.value || "") + (draft.title?.value || ""))) return "Remove < or > from YouTube details.";
		}
		if (draft.tags && ["kick", "twitch"].includes(item.platform)) {
			const tags = draft.tags.value.split(",").map(tag => tag.trim()).filter(Boolean);
			if (tags.length > 10) return "Use up to 10 tags.";
			if (item.platform === "twitch" && tags.some(tag => !/^[\p{L}\p{N}]{1,25}$/u.test(tag)))
				return "Use up to 25 letters or numbers per Twitch tag.";
		}
		return "";
	}
	function displayConflicts(item) {
		const keys = conflicts(item), box = item.get(".review");
		box.hidden = !keys.length;
		const signature = JSON.stringify(keys.map(k => [k, item.fields[k], unavailable(item, k)]));
		if (box.dataset.last === signature) return;
		box.dataset.last = signature;
		box.textContent = "";
		keys.forEach(k => {
			const block = document.createElement("div"), heading = document.createElement("b"), text = document.createElement("p");
			const missing = unavailable(item, k);
			heading.textContent = missing ? "Current " + k + " unavailable" : labels[k] + " changed elsewhere";
			text.textContent = (missing ? "Last known: " : "Saved: ") + (item.fields[k] || "(empty)");
			block.append(heading, missing && !item.fields[k] ? document.createElement("br") : text);
			[missing ? "Discard edit" : "Use saved", "Keep my edit"].forEach((label, i) => {
				const button = document.createElement("button");
				button.textContent = label;
				button.onclick = () => {
					if (i) item.draft[k].base = item.fields[k];
					else delete item.draft[k];
					item.error = feedback = "";
					render();
				};
				if (!i || k in item.fields) block.append(button);
			});
			box.append(block);
		});
	}

	function create(row) {
		const node = el("#si-channel").content.firstElementChild.cloneNode(true);
		const get = s => node.querySelector(s);
		// A different live or scheduled video can replace the current one on refresh.
		const owner = row.platform === "youtube" ? row.id.split(":")[1] : null;
		const replacement = knownOwners.has(owner) && !previousSelection.has(row.id);
		const include = !replacement && !excludedYouTubeOwners.has(owner) && previousSelection.get(row.id) !== false && !all().some(dirty);
		const item = { node, get, owner, replacement, selected: include, draft: {}, custom: new Set() };
		const inputs = { title: get(".override"), tags: get(".own-tags input"), description: get(".own-description textarea"),
			category: get(row.platform === "youtube" ? ".own-category select" : ".own-game input") };
		item.inputs = inputs;
		get(row.platform === "youtube" ? ".own-game" : ".own-category").remove();
		get(".logo").src = "sources/images/" + row.platform + ".png";
		get(".name b").textContent = names[row.platform];
		get(".pick input").onchange = event => {
			item.selected = event.target.checked;
			if (owner) {
				item.replacement = false;
				if (item.selected) excludedYouTubeOwners.delete(owner);
				else excludedYouTubeOwners.add(owner);
			}
			feedback = "";
			render();
		};
		get(".reveal").onclick = () => {
			const extra = get(".specific");
			extra.hidden = !extra.hidden;
			get(".reveal").setAttribute("aria-expanded", String(!extra.hidden));
		};
		Object.entries(inputs).forEach(([k, input]) => {
			input.oninput = () => {
				const keep = k === "category" && item.platform === "youtube" && !input.value;
				if (keep) item.custom.delete(k);
				else item.custom.add(k);
				edit(item, k, keep ? item.fields[k] : input.value);
				render();
			};
		});
		get(".use-shared").onclick = () => {
			for (const k of item.custom) {
				const others = supports(item, k) ? recipients(k) : [];
				const values = sharedValues(others, k);
				edit(item, k, values.length === 1 ? values[0] : null);
			}
			item.custom.clear();
			render();
		};
		get(".save").onclick = () => save([item]);
		get(".broadcast select").onchange = event => selectBroadcast(item, event.target.value);
		el("#si-accounts").append(node);
		records.set(row.id, item);
		return item;
	}
	function merge(row, confirmed) {
		if (!row || !names[row.platform]) return;
		const item = records.get(row.id) || create(row);
		// Polling confirms the editor is still open. Only Refresh can verify an uncertain save.
		item.online = true;
		if (item.uncertain && !confirmed) return;
		if (item.fields && item.savedAt !== row.savedAt) item.result = "";
		Object.assign(item, row, { broadcasts: row.broadcasts, unavailable: row.unavailable, kickUpdate: row.kickUpdate });
		for (const k of Object.keys(item.draft)) {
			if (item.draft[k].value !== row.fields[k]) continue;
			// A partial save may update the cache without confirming the edit.
			if (unavailable(item, k)) item.draft[k].base = row.fields[k];
			else delete item.draft[k];
		}
		if (confirmed) item.uncertain = false;
		if (!dirty(item)) item.error = "";
	}
	function fill(input, text) {
		if (input.tagName === "SELECT" && !Array.from(input.options).some(o => o.value === text)) input.add(new Option(text, text));
		if (input.value !== text) input.value = text;
	}
	function renderRow(item) {
		const get = item.get, disabled = working || !item.online;
		const check = get(".pick input"), label = names[item.platform] + " " + item.label;
		check.checked = item.selected;
		check.disabled = disabled;
		check.setAttribute("aria-label", "Include " + label);
		get(".name small").textContent = item.label;
		const { title, category } = item.fields;
		const missingDetails = item.platform === "kick" && !title && !category;
		get(".current").textContent = missingDetails ? "Current details unavailable" :
			unavailable(item, "title") ? (title ? "Last known: " + title : "Title unavailable") :
			(stale ? "Last known: " : item.draft.title && !narrow.matches ? "Current: " : "") + (title || "(untitled)");
		get(".current").title = get(".current").textContent;
		item.node.classList.toggle("excluded", !item.selected);
		const problem = warning(item) || item.error, summary = get(".details-line");
		const result = !dirty(item) && item.kickUpdate ? item.kickUpdate.message : item.result;
		const changed = Object.keys(item.draft).map(k => labels[k]).join(", ");
		summary.className = "details-line" + (problem ? " warn" : result ? " ok" : changed ? " pending" : "");
		const broadcast = item.broadcasts?.find(b => b.id === item.video);
		const state = get(".video-state");
		if (item.video) {
			const start = broadcast?.start && new Date(broadcast.start);
			const when = start ? start.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
			const videoLabel = !broadcast ? "Video " + item.video : broadcast.live ? "Live" : "Scheduled " + when;
			state.textContent = (item.replacement ? "New broadcast · " : "") + videoLabel;
			state.classList.toggle("live", !!broadcast?.live);
		}
		const pending = !item.selected ? "Not included. Draft kept." : narrow.matches && !item.custom.size ? "" : "Editing " + changed.toLowerCase();
		const game = unavailable(item, "category") ? (category ? "Last known: " + category : "Category unavailable") :
			item.video || narrow.matches ? "" : category || (stale ? "" : "Connected");
		summary.textContent = problem || result || (changed ? pending : missingDetails ? "" : game);
		displayConflicts(item);
		Object.entries(item.inputs).forEach(([k, input]) => {
			input.closest(".field").hidden = !(k in item.fields);
			if (item.platform === "kick" && (k === "title" || k === "category")) {
				const label = k === "title" ? "Title" : "Game or category";
				input.previousElementSibling.textContent = label + (!item.draft[k] && unavailable(item, k) && item.fields[k] ? " (last known)" : "");
				input.placeholder = unavailable(item, k) ? "Current " + k + " unavailable" : "";
			}
			input.disabled = disabled;
			input.dataset.edited = !!item.draft[k];
			fill(input, value(item, k) || "");
		});
		const picker = get(".broadcast select");
		picker.parentElement.hidden = !item.broadcasts;
		if (item.broadcasts) {
			const signature = JSON.stringify(item.broadcasts);
			if (picker.dataset.list !== signature) {
				picker.dataset.list = signature;
				picker.textContent = "";
				item.broadcasts.forEach(b => picker.add(new Option(b.title + " / " + (b.live ? "Live" : b.start ? new Date(b.start).toLocaleString() : b.id), b.id)));
			}
			picker.value = item.video;
			picker.disabled = disabled || dirty(item);
			picker.title = dirty(item) ? "Save or discard changes before switching broadcasts." : "";
		}
		get(".use-shared").hidden = !item.custom.size;
		get(".use-shared").disabled = disabled;
		get(".save").disabled = disabled || !dirty(item) || !!warning(item);
		get(".save").textContent = item.error ? "Retry" : "Save";
	}
	function render() {
		const targets = selected(), batch = targets.filter(dirty);
		const hasEdits = all().some(dirty);
		for (const [k, input] of Object.entries(shared)) {
			const items = recipients(k), values = sharedValues(items, k);
			input.closest(".field").hidden = k !== "title" && !targets.some(item => supports(item, k));
			input.disabled = working || !items.length;
			input.dataset.edited = items.some(item => item.draft[k]);
			input.placeholder = values.length > 1 ? mixed[k] : !items.length ? "No shared targets" :
				!values.length ? "Current " + k + " unavailable" : "";
			input.title = values.length > 1 ? "Leave unchanged to keep each channel's current value." : "";
			fill(input, values.length === 1 ? values[0] : "");
		}
		const titleTargets = recipients("title");
		const cap = Math.min(...titleTargets.map(i => i.limit));
		el("#si-length").textContent = isFinite(cap) ? shared.title.value.length + " / " + cap : "";
		const invalidTitle = shared.title.value.length > cap || titleTargets.some(item => item.draft.title && !item.draft.title.value.trim());
		el("#si-length").classList.toggle("error", invalidTitle);
		shared.title.setAttribute("aria-invalid", String(invalidTitle));
		el("#si-games").textContent = recipientNames(recipients("category"));
		const tagTargets = recipients("tags");
		el("#si-tagcount").textContent = recipientNames(tagTargets);
		if (tagTargets.length) {
			const hint = tagTargets.some(i => i.platform !== "joystick") ? "Up to 10, comma separated" : "Comma separated";
			shared.tags.title = (shared.tags.title ? shared.tags.title + " " : "") + hint;
			if (!shared.tags.placeholder) shared.tags.placeholder = hint;
		}
		more.hidden = !narrow.matches || (el("#si-tags-field").hidden && el("#si-desc-field").hidden);
		more.querySelector("span").textContent = targets.some(i => i.draft.tags || i.draft.description) ? "More details · edited" : "More details";
		el("#si-extra").hidden = narrow.matches && more.getAttribute("aria-expanded") !== "true";
		all().forEach(renderRow);
		el("#empty").hidden = !!records.size || !known.hidden;
		const choosing = !dock && !records.size && known.hidden && !noBroadcast && !connect.hidden;
		el(".si").classList.toggle("starting", !records.size);
		el(".channel-head h2").textContent = choosing ? "Add an account" : "Channels";
		el("#si-count").textContent = narrow.matches && records.size ? targets.length + " selected" : "";
		el("#si-add").hidden = dock || choosing;
		el("#si-add").setAttribute("aria-expanded", String(!connect.hidden));
		update.hidden = !records.size;
		el(".common").hidden = !records.size;
		el(".workspace").classList.toggle("empty", !records.size);
		el(".footer").hidden = !records.size && !feedback;
		const result = el("#si-result");
		const blocked = batch.filter(warning).length;
		const disconnected = all().some(item => dirty(item) && !item.online);
		result.classList.toggle("warn", disconnected || !!blocked || !!(feedback && all().some(item => item.error || item.uncertain)));
		result.textContent = feedback || (blocked ? blocked + " to review" : batch.length ? "" :
			disconnected ? "Reconnect to finish editing" :
			hasEdits ? "Edits on unselected channels" : records.size && !narrow.matches ? targets.length + " of " + records.size + " selected" : "");
		el("#si-undo").hidden = !hasEdits;
		el("#si-undo").disabled = el("#refresh").disabled = working;
		update.disabled = working || !batch.length || blocked > 0;
		const count = batch.length || targets.length;
		update.textContent = batch.length && batch.every(item => item.error) ? "Retry failed" :
			"Update " + count + (count === 1 ? " channel" : " channels");
	}
	async function save(items) {
		const batch = items.filter(dirty);
		if (working || !batch.length || batch.some(warning)) return;
		working = true;
		version++;
		feedback = "Saving...";
		render();
		let count = 0, accepted = 0;
		await Promise.all(batch.map(async item => {
			const changes = {}, base = {};
			for (const [k, draft] of Object.entries(item.draft)) { changes[k] = draft.value; base[k] = draft.base; }
			try {
				const reply = await send({ op: "save", id: item.id, changes, base });
				if (reply.row) merge(reply.row, true);
				item.error = reply.error;
				item.uncertain = reply.uncertain || (!reply.row && !reply.error);
				if (!item.error && !item.uncertain) {
					item.draft = {};
					item.custom.clear();
					if (item.kickUpdate) {
						item.result = "";
						accepted++;
					} else {
						item.result = "Saved";
						count++;
					}
				}
			} catch (_) { item.uncertain = true; }
		}));
		const review = batch.length - count - accepted;
		feedback = accepted ? (count + accepted) + " accepted" : count + " saved";
		if (accepted && batch.length === 1) feedback = "";
		if (review) feedback += ", " + review + " to review";
		working = false;
		render();
	}
	async function selectBroadcast(item, video) {
		if (working || dirty(item)) return;
		working = true;
		version++;
		render();
		try {
			const reply = await send({ op: "select", id: item.id, video });
			if (reply.error) throw new Error(reply.error);
			if (!reply.row) throw new Error("Refresh to check the selected broadcast.");
			merge(reply.row, true);
			records.get(reply.row.id).replacement = false;
			excludedYouTubeOwners.delete(item.owner);
			for (const other of all()) {
				if (other.video && other.owner === item.owner) {
					other.selected = other.id === reply.row.id;
				}
			}
			item.error = feedback = "";
		} catch (error) { feedback = error.message; }
		working = false;
		refresh();
	}
	function showStatus(message) {
		status.textContent = (stale ? "Details may be out of date. " : "") + message;
	}
	function showConnectionError(message) {
		stale = dock && records.size > 0;
		if (stale) all().forEach(renderRow);
		showStatus(message);
	}
	async function refresh(force = false) {
		clearTimeout(timer);
		if (!active || !send) return;
		if (working || document.hidden) { timer = setTimeout(refresh, 3000); return; }
		const current = ++version;
		if (force) {
			feedback = "";
			showStatus("Refreshing...");
		}
		try {
			const reply = await send({ op: force ? "refresh" : "list" });
			if (current !== version) return;
			if (!reply.rows) throw new Error(reply.error || "No reply from Social Stream Ninja.");
			all().forEach(item => { item.online = false; });
			reply.rows.forEach(row => merge(row, force));
			for (const item of all()) {
				if (!item.online && !dirty(item) && !item.uncertain) {
					// Don't pin a channel-wide opt-out to the old video after re-enabling it.
					if (excludedYouTubeOwners.has(item.owner)) previousSelection.delete(item.id);
					else previousSelection.set(item.id, item.selected);
					item.node.remove();
					records.delete(item.id);
				}
			}
			// Learn owners after the first batch, including simultaneous broadcasts.
			for (const item of all()) if (item.owner) knownOwners.add(item.owner);
			const notes = [];
			noBroadcast = !!reply.noBroadcast;
			if (noBroadcast) {
				const channels = (reply.editors || []).filter(e => e.noBroadcast).map(e => e.label).filter(Boolean);
				const owner = channels.length ? " (" + Array.from(new Set(channels)).join(", ") + ")" : "";
				notes.push("YouTube" + owner + " has no live or scheduled broadcast. Create one in OBS or YouTube Studio, then refresh.");
			}
			if (reply.check?.length) notes.push("Check sign-in and editing permissions for " + reply.check.map(platform => names[platform]).join(", ") + " in Social Stream Ninja.");
			if (reply.unavailable) notes.push("An editor did not respond. Refresh to try again.");
			if (app) {
				const key = JSON.stringify(reply.editors || reply.rows.map(row => row.id));
				if (force || profileKey !== key) {
					const profiles = await send({ op: "profiles", editors: reply.editors });
					if (version !== current) return;
					if (!profiles.error) {
						profileKey = key;
						accounts = profiles.accounts || (profiles.profiles || []).map(p => ({ platform: "youtube", label: p.label, owner: p.id }));
						buildConnections();
					}
				}
			}
			if (!dock) {
				if (!connect.childElementCount) buildConnections();
				connect.hidden = !adding && (!!records.size || !known.hidden || noBroadcast);
			}
			const empty = !records.size && known.hidden;
			stale = false;
			showStatus(empty ? "" : notes.join(" "));
			el("#empty").textContent = empty && notes.length ? notes.join(" ") :
				dock ? "Connect an account in Social Stream Ninja." : "Choose a platform to edit your stream details.";
			render();
		} catch (error) {
			if (current === version) showConnectionError(error.message);
		} finally { if (active) { clearTimeout(timer); timer = setTimeout(refresh, 4000); } }
	}

	function buildConnections() {
		connect.textContent = "";
		known.textContent = "";
		function add(container, platform, label, account = {}) {
			const button = document.createElement("button");
			const logo = document.createElement("img");
			logo.className = "logo";
			logo.alt = "";
			logo.src = "sources/images/" + platform + ".png";
			button.append(logo, label);
			if (container === known) {
				const action = document.createElement("span");
				action.textContent = account.owner ? "Open" : account.reconnect ? "Reconnect" : "Reopen editor";
				button.appendChild(action);
			}
			button.onclick = async () => {
				button.disabled = true;
				feedback = "";
				try {
					const reply = await send({ op: "connect", platform, owner: account.owner, sourceId: account.sourceId,
						reopen: container === known && !account.owner,
						session: account.session, beta: params.has("beta") });
					if (reply.error) throw new Error(reply.error);
					adding = false;
					connect.hidden = !!records.size || !known.hidden || noBroadcast;
					refresh();
				} catch (error) { feedback = error.message; }
				button.disabled = false;
				render();
			};
			container.appendChild(button);
		}
		for (const [platform, name] of Object.entries(names)) add(connect, platform, name);
		for (const account of accounts) {
			if (!names[account.platform]) continue;
			const text = names[account.platform] + " / " + account.label;
			add(account.inPicker ? connect : known, account.platform, text, account);
		}
		known.hidden = !known.childElementCount;
	}
	for (const [k, input] of Object.entries(shared)) input.oninput = () => {
		for (const item of recipients(k)) edit(item, k, k === "category" && !input.value ? null : input.value);
		render();
	};
	el("#si-undo").onclick = () => {
		for (const item of all()) { item.draft = {}; item.custom.clear(); item.result = item.error = ""; }
		feedback = "";
		render();
	};
	update.onclick = () => save(selected());
	el("#refresh").onclick = () => refresh(true);
	el("#si-add").hidden = dock;
	el("#si-add").onclick = () => { adding = connect.hidden; connect.hidden = !adding; render(); };
	more.onclick = () => {
		more.setAttribute("aria-expanded", String(more.getAttribute("aria-expanded") !== "true"));
		render();
	};
	function layout() {
		const workspace = el(".workspace");
		if (narrow.matches) workspace.prepend(el(".targets"));
		else workspace.prepend(el(".common"));
		render();
	}
	narrow.addListener(layout);
	const manualCopyFeedback = "Copy the private link above (Ctrl+C / Cmd+C), then use OBS Docks > Custom Browser Docks.";
	const manualLinkTimeoutMs = 60000;
	let linkRequestId = 0, manualLinkTimer;
	function clearManualLink() {
		linkRequestId++;
		clearTimeout(manualLinkTimer);
		manualLinkTimer = undefined;
		const wrap = el("#si-manual-copy");
		const input = el("#si-manual-link");
		if (input) input.value = "";
		if (wrap) wrap.hidden = true;
		// Clear feedback if it's the manual copy feedback - defensive approach
		if (feedback === manualCopyFeedback) {
			feedback = "";
			return true;
		}
		return false;
	}
	function showManualLink(link) {
		clearTimeout(manualLinkTimer);
		const wrap = el("#si-manual-copy");
		const input = el("#si-manual-link");
		if (input) input.value = link;
		if (wrap) wrap.hidden = false;
		if (input) {
			try { input.focus(); } catch (_) {}
			try { input.select(); } catch (_) {}
		}
		manualLinkTimer = setTimeout(() => {
			if (clearManualLink()) render();
		}, manualLinkTimeoutMs);
	}
	el("#si-obs").hidden = dock;
	el("#si-obs").onclick = () => {
		const panel = el("#si-dock-setup");
		panel.hidden = !panel.hidden;
		if (panel.hidden && clearManualLink()) render();
		el("#si-obs").setAttribute("aria-expanded", String(!panel.hidden));
	};
	const manualHide = el("#si-manual-hide");
	if (manualHide) manualHide.onclick = () => {
		if (clearManualLink()) render();
		try { el("#copy")?.focus({ preventScroll: true }); } catch (_) {}
	};
	const manualInput = el("#si-manual-link");
	if (manualInput) {
		manualInput.onfocus = () => {
			try { manualInput.select(); } catch (_) {}
		};
		manualInput.onclick = () => {
			if (manualInput.selectionStart === manualInput.selectionEnd) {
				try { manualInput.select(); } catch (_) {}
			}
		};
	}
	async function copyText(text) {
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(text);
				return true;
			}
		} catch (_) {}
		// Prefer a copy event listener (same pattern as linkPrivacy.js) to avoid DOM/focus churn.
		let wrote = false;
		function write(event) {
			if (!event.clipboardData) return;
			event.clipboardData.setData("text/plain", text);
			event.preventDefault();
			wrote = true;
		}
		document.addEventListener("copy", write);
		try {
			if (document.execCommand("copy") && wrote) return true;
		} catch (_) {}
		finally { document.removeEventListener("copy", write); }
		const previousFocus = document.activeElement;
		let field = null;
		try {
			field = document.createElement("textarea");
			field.value = text;
			field.setAttribute("readonly", "");
			field.setAttribute("aria-hidden", "true");
			field.tabIndex = -1;
			field.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;pointer-events:none";
			document.body.append(field);
			// Ensure field is properly focused and selected before copying
			try { 
				field.focus({ preventScroll: true }); 
				if (typeof field.select === "function") {
					field.select();
				}
				if (typeof field.setSelectionRange === "function") {
					field.setSelectionRange(0, text.length);
				}
			} catch (_) {
				// If focus/selection fails, continue anyway
			}
			if (document.execCommand("copy")) return true;
		} catch (_) {}
		finally {
			const hadFocus = field && document.activeElement === field;
			if (field) field.remove();
			if (hadFocus && previousFocus && previousFocus !== field && typeof previousFocus.focus === "function") {
				try { previousFocus.focus({ preventScroll: true }); } catch (_) {}
			}
		}
		return false;
	}
	el("#copy").onclick = async () => {
		const requestId = ++linkRequestId;
		try {
			const base = params.has("beta") ? "https://beta.socialstream.ninja/" : "https://socialstream.ninja/";
			const result = await send({ op: "link", base, params: params.toString() });
			if (requestId !== linkRequestId || !active || document.hidden || el("#si-dock-setup").hidden) return;
			if (!result || !result.link) throw new Error(result?.error || "Could not create OBS dock link.");
			const copied = await copyText(result.link);
			if (requestId !== linkRequestId || !active || document.hidden || el("#si-dock-setup").hidden) return;
			if (copied) {
				clearManualLink();
				feedback = "Private link copied. In OBS, use Docks > Custom Browser Docks.";
			} else {
				showManualLink(result.link);
				feedback = manualCopyFeedback;
			}
		} catch (error) {
			if (requestId !== linkRequestId) return;
			clearManualLink();
			feedback = error?.message || "Could not create OBS dock link.";
		}
		render();
	};
	el("#reset").onclick = async () => {
		if (!confirm("Disconnect all existing Stream Info docks?")) return;
		if (clearManualLink()) render();
		const requestId = linkRequestId;
		try {
			const result = await send({ op: "reset" });
			if (requestId !== linkRequestId) return;
			feedback = result?.error || "Link reset. Copy a new link to reconnect.";
		} catch (error) {
			if (requestId !== linkRequestId) return;
			feedback = error?.message || "Could not reset link.";
		}
		render();
	};
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) {
			if (clearManualLink()) render();
		} else refresh();
	});
	window.addEventListener("beforeunload", event => {
		if (all().some(dirty)) { event.preventDefault(); event.returnValue = ""; }
	});
	layout();
	if (app) {
		window.addEventListener("message", event => {
			if (event.source !== parent || !event.data) return;
			if (event.data.streamInfoPort && event.ports[0]) {
				const port = event.ports[0], pending = new Map();
				let counter = 0;
				port.onmessage = event => {
					const job = pending.get(event.data.id);
					if (job) { pending.delete(event.data.id); job(event.data.result); }
				};
				send = request => new Promise(resolve => {
					const id = ++counter;
					pending.set(id, resolve);
					port.postMessage({ request, id });
				});
				active = event.data.active;
				if (!active && clearManualLink()) render();
			} else if (typeof event.data.streamInfoActive === "boolean") {
				if (!active && event.data.streamInfoActive) profileKey = undefined;
				active = event.data.streamInfoActive;
				if (!active && clearManualLink()) render();
			} else return;
			refresh();
		});
	} else if (extension) {
		send = data => new Promise((resolve, reject) => {
			chrome.runtime.sendMessage({ cmd: "streamInfo", data }, response => {
				if (chrome.runtime.lastError || !response) reject(new Error("Open Social Stream Ninja and refresh."));
				else resolve(response);
			});
		});
		refresh();
	} else {
		const access = window.SSNBreaksAccess, key = new URLSearchParams(location.hash.slice(1)).get("streamKey");
		if (!access.validKey(key) || !params.get("session")) {
			el("#empty").textContent = "Copy a private OBS dock link from Stream Info in Social Stream Ninja.";
			return;
		}
		window.SSNBreaksConnection(function (request) {
			send = async data => {
				const id = access.newKey();
				const sealed = await access.seal(key, "stream-info-request", { id, data, time: Date.now() });
				return request("commerceControl", { command: "breakSecure", data: { ...sealed, streamInfo: true } }, async result => {
					const payload = result.payload || result;
					const reply = await access.open(key, "stream-info-reply", (payload.commerce || payload.commerceState).sealed);
					if (reply.id !== id) throw new Error("Invalid response.");
					return reply.result;
				});
			};
			return {
				refresh() { active = true; refresh(); },
				disconnected() {
					active = false;
					clearTimeout(timer);
					// An interrupted refresh must not overwrite the disconnect notice.
					version++;
					showConnectionError("Reconnecting to Social Stream Ninja...");
				}
			};
		});
	}
})();
