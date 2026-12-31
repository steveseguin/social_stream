(function () {
	"use strict";
	// An OAuth redirect can drop the query string. Restore the mode only in the
	// same editor tab on a callback, never for a newly opened chat window.
	let detailsOnly = new URLSearchParams(location.search).get("streaminfo") === "1";
	try {
		const marker = "ssn-stream-info:" + location.pathname;
		if (!detailsOnly && sessionStorage.getItem(marker) && /[?&#](code|access_token|state|error)=/.test(location.href)) {
			const url = new URL(location.href);
			url.searchParams.set("streaminfo", "1");
			history.replaceState(history.state, "", url);
			detailsOnly = true;
		}
		if (detailsOnly) sessionStorage.setItem(marker, "1");
		else sessionStorage.removeItem(marker);
	} catch (_) {}

	// Runs with the existing editor. Only confirmed fields leave this window.
	window.SSNStreamEditor = function (platform, adapter) {
		const limits = { twitch: 140, kick: 140, youtube: 100, vpzone: 140, joystick: 255 };
		let current = null, busy = false, submitted = null;
		let displayed = {};
		const only = detailsOnly;
		if (only) {
			const setup = function () {
				if (!current) setLoading(true);
				const panel = document.querySelector("#stream-details,#kick-stream-details");
				if (panel) panel.open = true;
				document.body.dataset.streamInfo = platform;
				// Compact chat mode hides the editor on Escape. This window has no chat to return to.
				document.body.classList.remove("ss-compact-source");
				const style = document.createElement("link");
				style.rel = "stylesheet";
				style.href = "../../shared/stream-info/editor.css";
				document.head.appendChild(style);
				const name = { twitch: "Twitch", kick: "Kick", youtube: "YouTube", joystick: "Joystick.TV", vpzone: "VPZone" }[platform];
				const heading = document.createElement("div");
				heading.className = "stream-info-note";
				const logo = document.createElement("img");
				logo.src = "../images/" + platform + ".png";
				logo.alt = "";
				logo.width = logo.height = 24;
				const title = document.createElement("strong");
				title.textContent = name + " Stream Info";
				heading.append(logo, title);
				if (!new URLSearchParams(location.search).has("ssapp")) heading.append("Keep this window open for the dashboard.");
				document.body.prepend(heading);
				if (platform === "youtube") {
					const subtitle = document.querySelector(".landing-subtitle");
					if (subtitle) subtitle.textContent = "Choose Read and write to edit stream details.";
				} else if (platform === "joystick" || platform === "vpzone") {
					document.querySelector("#feed")?.closest(".card")?.classList.add("stream-info-chat");
					document.querySelector("#connect-btn")?.parentElement.classList.add("stream-info-chat");
					if (platform === "joystick") {
						const guide = document.querySelector(".wrap > .card:first-child a");
						if (guide) {
							const parent = guide.parentElement;
							parent.textContent = "Use a bot installed on your Joystick channel. ";
							parent.appendChild(guide);
						}
					} else {
						const status = document.querySelector("#status-text");
						if (status) status.textContent = "Edits apply to the signed-in channel.";
						const account = document.querySelector("#channel-input")?.closest(".card")?.querySelector("h2");
						if (account) account.textContent = "Account";
					}
				}
			};
			if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
			else setup();
		}
		function input(name) { return document.getElementById("stream-" + name); }

		// The first load has no saved values to compare a draft against. Leave
		// sign-in and Reload available while the dedicated editor is waiting.
		function setLoading(waiting) {
			if (!only || platform === "vpzone") return;
			for (const name of ["title", "description", "category", "tags"]) {
				const field = input(name);
				if (field && field.tagName !== "SELECT") field.readOnly = waiting;
			}
			// Twitch and YouTube re-enable Save after their own access checks.
			if (waiting || platform === "kick" || platform === "joystick") {
				const button = document.querySelector("#update-stream-info,#save-stream-details,#btn-update-channel");
				if (button) button.disabled = waiting;
			}
		}

		function savedValue(name, text) {
			if (name === "tags") return text.split(",").map(s => s.trim()).filter(Boolean).join(", ");
			return name === "title" ? text.trim() : text;
		}

		function display(name, value, before, unavailable = false) {
			const field = input(name);
			if (!field) return;
			// Accept formatting only for this save, never for a newer draft.
			const accepted = submitted?.[name] === field.value && savedValue(name, field.value) === value;
			// Reverting to the old value while a save is pending is also a new edit.
			const editedDuringSave = submitted?.[name] !== undefined && field.value !== submitted[name];
			const dirty = !accepted && before !== undefined && field.value !== value && (field.value !== before || editedDuringSave);
			if (!dirty) {
				field.value = value;
				if (field._savedNotice) field._savedNotice.remove();
			} else if (before !== value) {
				if (field._savedNotice) field._savedNotice.remove();
				const note = document.createElement("div");
				note.setAttribute("role", "status");
				note.style.cssText = "font:13px/1.5 system-ui;white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0;padding:8px 10px;border-left:3px solid #d49839;background:rgba(209,149,52,.1)";
				note.textContent = unavailable ? "Current " + name + " unavailable" + (value ? ". Last known: " + value : "") :
					"Saved elsewhere: " + (value || "(empty)");
				const actions = document.createElement("div");
				actions.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:6px";
				[unavailable ? "Discard edit" : "Use saved", "Keep my edit"].forEach(function (label, i) {
					const button = document.createElement("button");
					button.type = "button";
					button.textContent = label;
					button.style.cssText = "font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:5px;padding:4px 9px;cursor:pointer";
					button.onclick = function () {
						if (!i) field.value = value;
						note.remove();
						field.dispatchEvent(new Event("input", { bubbles: true }));
					};
					actions.appendChild(button);
				});
				note.appendChild(actions);
				field.after(note);
				field._savedNotice = note;
			}
			field.dataset.current = value;
		}

		function loaded(owner, label, fields, video, broadcasts, unavailable, kickUpdate) {
			// Joystick can read and edit /me/stream even when its separate owner
			// lookup fails. Keep that baseline local until the lookup succeeds.
			if (!owner && !(platform === "joystick" && fields)) {
				current = null;
				setLoading(!fields);
				return;
			}
			if (!current) setLoading(false);
			const id = owner ? [platform, owner, video || ""].join(":") : null;
			if (!current || (current.id && current.id !== id)) displayed = {};
			// A missing optional field is unavailable for saving, but its last
			// displayed value still tells us whether the user has a draft.
			for (const name of Object.keys(fields)) {
				display(name, fields[name], displayed[name], platform === "kick" && unavailable?.includes(name));
				displayed[name] = fields[name];
			}
			const preview = document.getElementById("stream-details-preview");
			if (preview) preview.textContent = fields.title;
			const broadcast = broadcasts?.find(item => item.id === video);
			if (broadcast) broadcast.title = fields.title;
			const unchanged = current && id === current.id && JSON.stringify(fields) === JSON.stringify(current.fields) &&
				JSON.stringify(unavailable) === JSON.stringify(current.unavailable) &&
				JSON.stringify(kickUpdate) === JSON.stringify(current.kickUpdate);
			const savedAt = unchanged ? current.savedAt : Date.now();
			current = { id, savedAt, platform, label: String(label || owner), fields, video, broadcasts, unavailable, limit: limits[platform], only };
			if (platform === "kick" && kickUpdate) current.kickUpdate = kickUpdate;
			adapter.onLoaded?.(current);
			return current;
		}

		function edits() {
			if (!current) return null;
			const changes = {};
			for (const name of Object.keys(current.fields)) {
				const field = input(name);
				if (!field) continue;
				if (field._savedNotice && field._savedNotice.isConnected) throw new Error("Resolve the saved changes first.");
				if (field.value !== current.fields[name]) changes[name] = field.value;
			}
			return changes;
		}

		function validate(changes) {
			if (!changes || !Object.keys(changes).length) throw new Error("Nothing to update.");
			for (const name of Object.keys(changes)) {
				const value = changes[name];
				if (!Object.prototype.hasOwnProperty.call(current.fields, name) || typeof value !== "string" || value.length > 5000)
					throw new Error("Unsupported field or value.");
				if (platform === "vpzone" && name === "category" && value.length > 80) throw new Error("Use up to 80 characters for the category.");
				if (name === "title" && (!value.trim() || value.length > current.limit)) throw new Error("Check the title length.");
				if (name === "category" && (!value.trim() || value.length > 150)) throw new Error("Check the category.");
			}
		}

		function localDetails() { return current && adapter.valid(current) ? current : null; }
		function snapshot() { return current?.id ? localDetails() : null; }

		function withSaveLock(row, save) {
			if (!adapter.withSaveLock) return save();
			return adapter.withSaveLock(row, () => {
				if (snapshot()?.id !== row.id) throw new Error("Channel or sign-in changed. Refresh first.");
				return save();
			});
		}

		function confirmSave(row, changes) {
			if (localDetails()?.id !== row.id) return false;
			for (const [name, text] of Object.entries(changes)) {
				if (name === "category") continue; // Each adapter checks its resolved category ID or label.
				if (current.fields[name] !== savedValue(name, text)) return false;
			}
			adapter.onSaved?.();
			return true;
		}

		async function saveLocal(submit) {
			if (busy) throw new Error("Another change is in progress.");
			const row = localDetails();
			if (!row) {
				const result = await submit(null);
				if (result) adapter.onSaved?.();
				return result;
			}
			const changes = edits();
			busy = true;
			submitted = changes;
			try {
				// YouTube checks the snippet it already needs for its update.
				if (platform !== "youtube" && Object.keys(changes).length) {
					if (!await adapter.refresh() || localDetails()?.id !== row.id)
						throw new Error("Could not verify this channel. Refresh first.");
					for (const name of Object.keys(changes)) {
						if (current.fields[name] !== row.fields[name] && current.fields[name] !== savedValue(name, changes[name]))
							throw new Error("Details changed. Review your edits.");
					}
				}
				const result = await withSaveLock(row, () => submit(changes));
				if (!result) return result;
				if (!confirmSave(row, changes)) throw new Error("Save unconfirmed. Reload to check.");
				// The platform may return a name for a verified category ID. Keep
				// anything typed since this save started.
				if (platform !== "youtube" && changes.category && input("category")?.value === changes.category) {
					display("category", current.fields.category);
				}
				return result;
			} finally {
				submitted = null;
				busy = false;
			}
		}

		function status() {
			const row = snapshot();
			if (!row && only && adapter.noBroadcast) {
				const noBroadcast = adapter.noBroadcast();
				if (noBroadcast) return { noBroadcast };
			}
			return { row, needsAccess: !row && !!current, waiting: !row && only };
		}

		// On desktop shutdown remember only dedicated editors with a valid signed-in account.
		if (only) window.SSNStreamEditor.activeOwner = () => {
			const state = status();
			return state.row?.id.split(":")[1] || state.noBroadcast?.owner || null;
		};

		async function run(request) {
			if (request.op === "list") return status();
			if (busy) return { error: "Another change is in progress." };
			busy = true;
			try {
				const row = snapshot();
				if (request.op === "refresh") {
					if ((row || only || (current && !current.id)) && !await adapter.refresh(true)) throw new Error("Refresh failed.");
					return status();
				}
				if (!row || request.id !== row.id) throw new Error("Channel or sign-in changed. Refresh first.");
				if (request.op === "sync") {
					// Mirror only fields supported here. This never performs a platform write.
					if (row.savedAt >= request.savedAt) return { row };
					const fields = { ...row.fields };
					for (const k of Object.keys(fields)) {
						if (typeof request.fields[k] === "string") fields[k] = request.fields[k];
					}
					loaded(row.id.split(":")[1], row.label, fields, row.video, row.broadcasts, request.unavailable, request.kickUpdate);
					current.savedAt = request.savedAt;
					if (request.afterSave && adapter.afterSyncSave) adapter.afterSyncSave();
					return { row: current };
				}
				if (request.op === "select" && only && adapter.select) {
					await adapter.select(request.video);
					return { row: snapshot() };
				}
				if (request.op !== "save") throw new Error("Unknown request.");
				validate(request.changes);
				return await withSaveLock(row, async () => {
					const verified = await adapter.refresh();
					if (!verified || !snapshot() || row.id !== current.id)
						throw new Error("Could not verify this channel. Refresh first.");
					validate(request.changes);
					for (const name of Object.keys(request.changes)) {
						if (!request.base || current.fields[name] !== request.base[name])
							return { row: current, error: "Details changed. Review your edits." };
					}
					const result = await adapter.save(request.changes, verified);
					if (!result || !confirmSave(row, request.changes)) return { uncertain: true };
					return { row: current };
				});
			} catch (error) {
				if (request.op === "refresh" && only && !snapshot()) return status();
				return { error: error.message || "Could not update stream details.", uncertain: !!error.uncertain };
			} finally { busy = false; }
		}
		function respond(request, reply) {
			run(request).then(reply, function () { reply({ uncertain: true }); });
			return true;
		}
		if (platform === "youtube" || platform === "vpzone") {
			window.addEventListener("ssnStreamInfoRequest", event => {
				const { request, key } = event.detail;
				respond(request, result => window.dispatchEvent(new CustomEvent("ssnStreamInfoReply", { detail: { key, result } })));
			});
		}
		return { only, loaded, edits, saveLocal, respond, snapshot, get busy() { return busy; } };
	};

	window.SSNStreamEditor.only = detailsOnly;

	// YouTube and VPZone own their editor in the page, outside the extension world.
	window.SSNStreamEditor.forward = function (request, sendResponse) {
		const key = Math.random().toString(36).slice(2);
		const finish = result => {
			clearTimeout(timer);
			window.removeEventListener('ssnStreamInfoReply', listener);
			sendResponse(result);
		};
		const listener = event => { if (event.detail?.key === key) finish(event.detail.result); };
		const timer = setTimeout(() => finish(false), request.op === 'list' ? 1200 : 24000);
		window.addEventListener('ssnStreamInfoReply', listener);
		window.dispatchEvent(new CustomEvent('ssnStreamInfoRequest', { detail: { request, key } }));
		return true;
	};
})();
