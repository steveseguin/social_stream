(function () {
	"use strict";
	// Runs with the existing editor. Only confirmed fields leave this window.
	window.SSNStreamEditor = function (platform, adapter) {
		const limits = { twitch: 140, kick: 140, youtube: 100, vpzone: 140, joystick: 255 };
		let current = null, busy = false;
		const only = new URLSearchParams(location.search).get("streaminfo") === "1";
		function input(name) { return document.getElementById("stream-" + name); }

		function display(name, value, before) {
			const field = input(name);
			if (!field) return;
			const dirty = before !== undefined && field.value !== before && field.value !== value;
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
			current = { id, platform, label: String(label || owner), fields, video, broadcasts, limit: limits[platform], only };
			return current;
		}

		function edits() {
			if (!current) return null;
			const changes = {};
			for (const name of Object.keys(current.fields)) {
				const field = input(name);
				if (!field || field.disabled) continue;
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
				if (name === "title" && (!value.trim() || value.length > current.limit)) throw new Error("Check the title length.");
				if (name === "category" && (!value.trim() || value.length > 150)) throw new Error("Check the category.");
			}
		}

		function snapshot() { return current && adapter.valid(current) ? current : null; }
		async function run(request) {
			if (request.op === "list") return { row: snapshot() };
			if (busy) return { error: "Another change is in progress." };
			busy = true;
			try {
				const row = snapshot();
				if (request.op === "refresh") {
					if (row || only) await adapter.refresh();
					return { row: snapshot() };
				}
				if (!row || request.id !== row.id) throw new Error("Channel or sign-in changed. Refresh first.");
				if (request.op === "select" && only && adapter.select) {
					await adapter.select(request.video);
					return { row: snapshot() };
				}
				if (request.op !== "save") throw new Error("Unknown request.");
				validate(request.changes);
				if (!await adapter.refresh() || !snapshot() || row.id !== current.id)
					throw new Error("Could not verify this channel. Refresh first.");
				validate(request.changes);
				for (const name of Object.keys(request.changes)) {
					if (!request.base || current.fields[name] !== request.base[name])
						return { row: current, error: "Details changed. Review your edits." };
				}
				const result = await adapter.save(request.changes);
				if (!result || !snapshot() || row.id !== current.id) return { uncertain: true };
				return { row: current };
			} catch (error) {
				return { error: error.message || "Could not update stream details.", uncertain: !!error.uncertain };
			} finally { busy = false; }
		}
		function respond(request, reply) {
			run(request).then(reply, function () { reply({ uncertain: true }); });
			return true;
		}
		return { only, loaded, edits, respond, snapshot, get busy() { return busy; } };
	};
})();
