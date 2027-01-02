// Only the published Chrome extension shares session settings through its Store ID.
(function () {
	if (location.protocol !== "chrome-extension:" || chrome.runtime.id !== "cppibjhfemifednoimlblfcmjgfhfjeg") return;

	const lock = "ssn-store-session";
	const bytes = text => new TextEncoder().encode(text);
	const random = count => crypto.getRandomValues(new Uint8Array(count));
	const encode = data => btoa(String.fromCharCode(...data));
	let revision;
	let deviceOnly;
	let switching = false;
	const getDevice = async () => (await chrome.storage.local.get("ssnDeviceSession")).ssnDeviceSession;

	// This short check catches typos. It is never used as a room password or an encryption key.
	async function check(password, salt) {
		const key = await crypto.subtle.importKey("raw", bytes(password), "PBKDF2", false, ["deriveBits"]);
		const result = await crypto.subtle.deriveBits({
			name: "PBKDF2", hash: "SHA-256", salt: bytes(salt), iterations: 600000
		}, key, 256);
		return encode(new Uint8Array(result)).slice(0, 3);
	}

	// IndexedDB can persist a non-exportable CryptoKey alongside the encrypted local copy.
	async function localCopy(record, slot = "current") {
		const db = await new Promise((resolve, reject) => {
			const request = indexedDB.open("ssnStoreSession", 1);
			request.onupgradeneeded = () => request.result.createObjectStore("session");
			request.onerror = () => reject(request.error);
			request.onsuccess = () => resolve(request.result);
		});
		try {
			return await new Promise((resolve, reject) => {
				const tx = db.transaction("session", record === undefined ? "readonly" : "readwrite");
				const store = tx.objectStore("session");
				const request = record === undefined ? store.get(slot) :
					record ? store.put(record, slot) : store.delete(slot);
				tx.oncomplete = () => resolve(request.result);
				tx.onabort = () => reject(tx.error);
			});
		} finally {
			db.close();
		}
	}

	async function remember(password, salt, slot) {
		const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
		const iv = random(12);
		const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bytes(salt) }, key, bytes(password));
		await localCopy({ salt, key, iv, data }, slot);
	}

	async function writePassword(password, previous) {
		const salt = password ? encode(random(16)) : "";
		const marker = password ? { salt, check: await check(password, salt) } : null;
		const old = await localCopy();
		if (password) await remember(password, salt);
		else await localCopy(null);
		// Replace the legacy field and publish the check in one sync operation.
		revision = salt;
		try {
			await chrome.storage.sync.set({ ssnPassword: marker, password: "" });
		} catch (error) {
			revision = previous;
			await localCopy(old || null);
			throw error;
		}
	}

	async function readSyncedSession() {
		const item = await chrome.storage.sync.get(["streamID", "password", "ssnPassword", "state"]);
		const marker = item.ssnPassword;
		delete item.ssnPassword;
		revision = marker?.salt || "";
		if (item.password) {
			// First launch after upgrading, or a change from a device still running the old version.
			await writePassword(item.password, revision);
		} else if (marker === null) {
			if (await localCopy()) await localCopy(null);
		} else if (marker) {
			await restorePassword(item, marker.salt, "current");
		}
		return item;
	}

	async function restorePassword(item, salt, slot) {
		item.password = "";
		item.sessionLocked = true;
		try {
			const record = await localCopy(undefined, slot);
			if (!record || record.salt !== salt) return;
			const data = await crypto.subtle.decrypt({
				name: "AES-GCM", iv: record.iv, additionalData: bytes(record.salt)
			}, record.key, record.data);
			item.password = new TextDecoder().decode(data);
			item.sessionLocked = !item.password;
		} catch (_) {
			// Missing or unreadable local data must never start an unprotected session.
		}
	}

	async function readSession() {
		const device = await getDevice();
		deviceOnly = !!device;
		const item = device ? { streamID: device.streamID, state: device.state, password: "" } : await readSyncedSession();
		if (device?.salt) await restorePassword(item, device.salt, "device");
		item.passwordRevision = device ? "device:" + (device.salt || "") : revision;
		return item;
	}

	// ID and on/off changes can arrive separately. Merge them with the current
	// device settings under the same lock as password changes and switches.
	function persistDevice(changes) {
		return navigator.locks.request(lock, async () => {
			const device = await getDevice();
			if (!device || Object.keys(changes).every(key => device[key] === changes[key])) return;
			await chrome.storage.local.set({ ssnDeviceSession: Object.assign(device, changes) });
		});
	}

	function save(password, optionsRevision) {
		return navigator.locks.request(lock, async () => {
			const device = await getDevice();
			if (deviceOnly !== undefined && deviceOnly !== !!device) throw new Error("Session changed");
			if (device) {
				if (optionsRevision !== undefined && optionsRevision !== "device:" + (device.salt || "")) return false;
				const old = await localCopy(undefined, "device");
				device.salt = password ? encode(random(16)) : "";
				if (password) await remember(password, device.salt, "device");
				else await localCopy(null, "device");
				try {
					await chrome.storage.local.set({ ssnDeviceSession: device });
				} catch (error) {
					await localCopy(old || null, "device");
					throw error;
				}
				return;
			}
			const item = await chrome.storage.sync.get(["ssnPassword", "password"]);
			const current = item.ssnPassword?.salt || "";
			// An Options page can outlive a background reload after a synced password change.
			if (optionsRevision !== undefined && (item.password || optionsRevision !== current)) return false;
			if (revision !== undefined && revision !== current) throw new Error("Session changed on another device");
			await writePassword(password || "", current);
		});
	}

	// Keep other open settings windows from saving details from the previous room.
	if (location.pathname === "/popup.html" || location.pathname === "/settings/options.html") {
		chrome.storage.onChanged.addListener((changes, area) => {
			const change = changes.ssnDeviceSession;
			if (area === "local" && change && !!change.oldValue !== !!change.newValue && !switching) location.reload();
		});
	}

	function startDeviceSession() {
		return navigator.locks.request(lock, async () => {
			const previous = await getDevice();
			if (previous && !(await readSession()).sessionLocked) return;
			const { streamID, state } = await chrome.storage.sync.get(["streamID", "state"]);
			const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
			let id;
			do {
				id = Array.from(random(10), byte => alphabet[byte % alphabet.length]).join("");
			} while (/ad/i.test(id) || id === streamID || id === previous?.streamID);
			switching = true;
			await chrome.storage.local.set({ ssnDeviceSession: { streamID: id, state: state !== false } });
			if (previous) await localCopy(null, "device");
		});
	}

	// Read only the SSN connection parameters. Never navigate to or store the pasted URL.
	function overlayPassword(value, streamID) {
		if (!streamID) return "";
		try {
			const url = new URL(value.trim());
			if (!["https:", "http:", "file:", "chrome-extension:"].includes(url.protocol)) return "";
			const params = url.searchParams;
			// The dock also accepts s/id, and some overlays use pass/pw.
			const ids = params.getAll("session");
			if (!ids.length) ids.push(...params.getAll("s"), ...params.getAll("id"));
			const passwords = params.getAll("password");
			if (!passwords.length) passwords.push(...params.getAll("pass"), ...params.getAll("pw"));
			if (ids.length === 1 && ids[0] === streamID && passwords.length === 1) return passwords[0];
		} catch (_) {}
		return "";
	}

	function useSyncedSession(value, reconnect, fromLink = false) {
		return navigator.locks.request(lock, async () => {
			const item = await readSyncedSession();
			if (reconnect && !item.streamID) throw new Error("Missing synced session");
			if (item.sessionLocked || fromLink) {
				const password = fromLink ? overlayPassword(value, item.streamID) : value;
				const { ssnPassword: marker } = await chrome.storage.sync.get("ssnPassword");
				if (!password || !marker || marker.salt !== revision || await check(password, marker.salt) !== marker.check) return false;
				const latest = await chrome.storage.sync.get(["streamID", "ssnPassword", "password"]);
				if (latest.streamID !== item.streamID || latest.password || latest.ssnPassword?.salt !== marker.salt) return false;
				await remember(password, marker.salt);
			}
			if (reconnect) {
				switching = true;
				await chrome.storage.local.remove("ssnDeviceSession");
				await localCopy(null, "device");
			}
			return true;
		});
	}

	async function showReconnect(after) {
		if (!after || !await getDevice() || document.getElementById("useSyncedSession")) return;
		const button = document.createElement("button");
		button.id = "useSyncedSession";
		button.type = "button";
		button.textContent = "Use synced session";
		button.style.cssText = "cursor:pointer;margin:6px";
		button.onclick = async () => {
			button.disabled = true;
			try {
				if (await useSyncedSession("", true)) location.reload();
				else promptForPassword(true);
			} catch (_) {
				switching = false;
				button.textContent = "Synced session unavailable. Try again";
			} finally {
				button.disabled = false;
			}
		};
		after.after(button);
	}

	// Leave the current session alone until the user makes a choice.
	function promptForPassword(reconnect = false) {
		if (document.getElementById("storeSessionUnlock")) return;
		const dialog = document.createElement("dialog");
		dialog.id = "storeSessionUnlock";
		dialog.style.cssText = "margin:auto;padding:18px;border:0;border-radius:8px;max-width:85vw;background:Canvas;color:CanvasText;color-scheme:light dark;box-shadow:0 4px 24px #0003";
		const form = document.createElement("form");
		const input = document.createElement("input");
		input.type = "password";
		input.required = true;
		input.autocomplete = "off";
		input.placeholder = "Session password";
		input.setAttribute("aria-label", input.placeholder);
		const submit = document.createElement("button");
		submit.type = "submit";
		submit.textContent = "Unlock";
		submit.style.cssText = "margin-left:6px;padding:5px 10px";
		const label = document.createElement("p");
		label.id = "storeSessionLabel";
		const passwordLabel = "Enter the password for your synced session.";
		label.textContent = passwordLabel;
		label.style.cssText = "margin:0 0 10px;font-size:14px;font-weight:600";
		dialog.setAttribute("aria-labelledby", label.id);
		const status = document.createElement("div");
		status.setAttribute("role", "alert");
		const recover = document.createElement("button");
		recover.type = "button";
		recover.textContent = "Recover from OBS link";
		recover.style.cssText = "display:block;margin:12px auto 0;padding:5px 10px;cursor:pointer";
		const other = recover.cloneNode();
		other.textContent = reconnect ? "Cancel" : "Start a separate session";
		if (!reconnect) other.title = "Create a new ID on this device. Existing OBS links stay with the original session.";
		form.append(label, input, submit, status, recover, other);
		const reveal = document.createElement("button");
		if (window.SSNLinkPrivacy) {
			reveal.type = "button";
			reveal.style.padding = "5px 8px";
			input.after(reveal);
			SSNLinkPrivacy.setupRevealButton(input, reveal);
		}
		// Use a separate masked field so revealing a password can't expose the link.
		const link = document.createElement("input");
		link.type = "password";
		link.required = true;
		link.autocomplete = "off";
		link.spellcheck = false;
		link.placeholder = "OBS browser source URL";
		link.setAttribute("aria-label", link.placeholder);
		link.style.width = "210px";
		let fromLink = false;
		function setRecovery(enabled) {
			fromLink = enabled;
			status.textContent = input.value = link.value = "";
			reveal.hidden = enabled;
			other.style.display = enabled ? "none" : "block";
			label.textContent = enabled ? "Paste your SSN browser source URL from OBS." : passwordLabel;
			submit.textContent = enabled ? "Recover" : "Unlock";
			recover.textContent = enabled ? "Back" : "Recover from OBS link";
			const field = enabled ? link : input;
			(enabled ? input : link).replaceWith(field);
			field.focus();
		}
		recover.onclick = () => setRecovery(!fromLink);
		dialog.append(form);
		document.body.append(dialog);
		dialog.addEventListener("close", () => dialog.remove());
		dialog.addEventListener("cancel", event => {
			if (submit.disabled) event.preventDefault();
			else if (fromLink) {
				event.preventDefault();
				setRecovery(false);
			} else if (!reconnect) {
				event.preventDefault();
				window.close();
			}
		});
		async function choose(startNew) {
			if (submit.disabled) return;
			submit.disabled = recover.disabled = other.disabled = true;
			status.textContent = "";
			try {
				if (startNew) {
					await startDeviceSession();
				} else if (!await useSyncedSession(fromLink ? link.value : input.value, reconnect, fromLink)) {
					status.textContent = fromLink ? "Use a link with the same session ID and password." : "Password doesn't match. Try again.";
					(fromLink ? link : input).select();
					return;
				}
				input.value = link.value = "";
				if (!reconnect) {
					const result = await chrome.runtime.sendMessage({ cmd: "resumeStoreSession" });
					if (result?.sessionLocked) throw new Error("Session changed");
				}
				location.reload();
			} catch (_) {
				switching = false;
				status.textContent = "Couldn't open this session. Try again.";
			} finally {
				submit.disabled = recover.disabled = other.disabled = false;
			}
		}
		other.onclick = () => reconnect ? dialog.close() : choose(true);
		form.onsubmit = event => {
			event.preventDefault();
			choose(false);
		};
		dialog.showModal();
		input.focus();
	}

	globalThis.SSNStoreSession = {
		read: () => navigator.locks.request(lock, readSession),
		get deviceOnly() { return deviceOnly; },
		getDevice, persistDevice, save, promptForPassword, showReconnect,
		watch() {
			chrome.storage.onChanged.addListener((changes, area) => {
				// Returning from a running local session must also close its connections.
				if (area === "local" && deviceOnly && changes.ssnDeviceSession && !changes.ssnDeviceSession.newValue) {
					location.reload();
					return;
				}
				if (deviceOnly || area !== "sync" || revision === undefined) return;
				if (changes.password?.newValue ||
					(changes.ssnPassword && (changes.ssnPassword.newValue?.salt || "") !== revision)) {
					location.reload();
				}
			});
		}
	};
})();
