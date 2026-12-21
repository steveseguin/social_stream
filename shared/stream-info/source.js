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
		const only = detailsOnly;
		if (only) {
			const setup = function () {
				const panel = document.querySelector("#stream-details,#kick-stream-details");
				if (panel) panel.open = true;
				const style = document.createElement("style");
				style.textContent = "#connect-btn, #disconnect-btn, #chat-compose, #viewer-chip, #socket-chip, #last-event-chip {display:none!important}";
				if (platform === "kick") style.textContent += ".channel-picker-row, .channel-picker-hint, .status-row, .layout aside, .main-content > :not(#kick-stream-details) {display:none!important} .layout{display:block!important}";
				if (platform === "twitch" || platform === "youtube") {
					style.textContent += ".socket > :not(.channel-header):not(#stream-details):not(#quota-warning):not(.stream-info-note), .container > :not(.main-content), .channel-input-container > :not(#sign-out-button) {display:none!important} .container{display:block!important}";
				}
				document.head.appendChild(style);
				const heading = document.createElement("p");
				heading.className = "stream-info-note";
				heading.textContent = "Stream Info / " + ({ twitch: "Twitch", kick: "Kick", youtube: "YouTube", joystick: "Joystick.TV", vpzone: "VPZone" })[platform] + ". Keep this window open to edit from Social Stream Ninja.";
				heading.style.cssText = "margin:0;padding:12px 16px;background:#17283b;color:white;font:14px/1.5 system-ui";
				(document.querySelector(".channel-header") || panel || document.body.firstElementChild).before(heading);
				if (platform === "kick") {
					document.querySelector(".header-copy h1").textContent = "Kick";
					document.querySelector(".header-copy .subtitle").textContent = "";
				}
			};
			if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
			else setup();
		}
		function input(name) { return document.getElementById("stream-" + name); }

		function savedValue(name, text) {
			if (name === "tags") return text.split(",").map(s => s.trim()).filter(Boolean).join(", ");
			return name === "title" ? text.trim() : text;
		}

		function display(name, value, before) {
			const field = input(name);
			if (!field) return;
			// Accept formatting only for this save, never for a newer draft.
			const accepted = submitted?.[name] === field.value && savedValue(name, field.value) === value;
			const dirty = !accepted && before !== undefined && field.value !== before && field.value !== value;
			if (!dirty) {
				field.value = value;
				if (field._savedNotice) field._savedNotice.remove();
			} else if (before !== value) {
				if (field._savedNotice) field._savedNotice.remove();
				const note = document.createElement("div");
				note.setAttribute("role", "status");
				note.style.cssText = "font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere";
				note.textContent = "Saved elsewhere: " + (value || "(empty)") + " ";
				["Use saved", "Keep my edit"].forEach(function (label, i) {
					const button = document.createElement("button");
					button.type = "button";
					button.textContent = label;
					button.onclick = function () {
						if (!i) field.value = value;
						note.remove();
						field.dispatchEvent(new Event("input", { bubbles: true }));
					};
					note.appendChild(button);
				});
				field.after(note);
				field._savedNotice = note;
			}
			field.dataset.current = value;
		}

		function loaded(owner, label, fields, video, broadcasts) {
			if (!owner) { current = null; return; }
			const id = [platform, owner, video || ""].join(":");
			const previous = current && id === current.id ? current.fields : {};
			Object.keys(fields).forEach(function (name) { display(name, fields[name], previous[name]); });
			const preview = document.getElementById("stream-details-preview");
			if (preview) preview.textContent = fields.title;
			const broadcast = broadcasts?.find(item => item.id === video);
			if (broadcast) broadcast.title = fields.title;
			const savedAt = current && id === current.id && JSON.stringify(fields) === JSON.stringify(previous) ? current.savedAt : Date.now();
			current = { id, savedAt, platform, label: String(label || owner), fields, video, broadcasts, limit: limits[platform], only };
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

		function snapshot() { return current && adapter.valid(current) ? current : null; }

		async function saveLocal(submit) {
			if (busy) throw new Error("Another change is in progress.");
			const row = snapshot();
			if (!row) return submit(null);
			const changes = edits();
			busy = true;
			try {
				// YouTube checks the snippet it already needs for its update.
				if ((platform === "twitch" || platform === "kick") && Object.keys(changes).length) {
					if (!await adapter.refresh() || snapshot()?.id !== row.id)
						throw new Error("Could not verify this channel. Refresh first.");
					for (const name of Object.keys(changes)) {
						if (current.fields[name] !== row.fields[name] && current.fields[name] !== savedValue(name, changes[name]))
							throw new Error("Details changed. Review your edits.");
					}
				}
				submitted = changes;
				return await submit(changes);
			} finally {
				submitted = null;
				busy = false;
			}
		}

		async function run(request) {
			if (request.op === "list") {
				const row = snapshot();
				return { row, needsAccess: !row && !!current, waiting: !row && only };
			}
			if (busy) return { error: "Another change is in progress." };
			busy = true;
			try {
				const row = snapshot();
				if (request.op === "refresh") {
					if ((row || only) && !await adapter.refresh(true)) return { error: "Refresh failed." };
					return { row: snapshot() };
				}
				if (!row || request.id !== row.id) throw new Error("Channel or sign-in changed. Refresh first.");
				if (request.op === "sync") {
					// Mirror only fields supported here. This never performs a platform write.
					if (row.savedAt >= request.savedAt) return { row };
					const fields = { ...row.fields };
					for (const k of Object.keys(fields)) {
						if (typeof request.fields[k] === "string") fields[k] = request.fields[k];
					}
					loaded(row.id.split(":")[1], row.label, fields, row.video, row.broadcasts);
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
				const verified = await adapter.refresh();
				if (!verified || !snapshot() || row.id !== current.id)
					throw new Error("Could not verify this channel. Refresh first.");
				validate(request.changes);
				for (const name of Object.keys(request.changes)) {
					if (!request.base || current.fields[name] !== request.base[name])
						return { row: current, error: "Details changed. Review your edits." };
				}
				const result = await adapter.save(request.changes, verified);
				if (!result || !snapshot() || row.id !== current.id) return { uncertain: true };
				for (const [name, text] of Object.entries(request.changes)) {
					if (name === "category") continue; // Some services return a label for a numeric ID.
					if (current.fields[name] !== savedValue(name, text)) return { uncertain: true };
				}
				return { row: current };
			} catch (error) {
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
