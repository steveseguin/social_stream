// The host and history pages share the last accepted snapshot on their own origin.
// No list is bundled. In its absence, capture and exports take their ordinary paths.
(function () {
	"use strict";
	const storageKey = "ssn.chatRetention.v1";
	const hashes = new Map();
	let current;

	function parseList(value) {
		if (!value || !Number.isSafeInteger(value.version) || value.version < 1) return;
		if (Object.keys(value).some(key => !["version", "twitch", "kick", "empty"].includes(key))) return;
		const result = { version: value.version };
		for (const type of ["twitch", "kick"]) {
			const entries = value[type];
			if (!Array.isArray(entries)) return;
			for (const key of entries) {
				if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key)) return;
			}
			if (entries.length) result[type] = new Set(entries);
		}
		if (!result.twitch && !result.kick) return value.empty === true ? result : undefined;
		if (value.empty === undefined || value.empty === false) return result;
	}

	// Only the local host installs lists. Live chat, Dock commands and settings imports cannot update them.
	function install(value) {
		refresh();
		const list = parseList(value);
		if (!list || (current && list.version <= current.version)) return false;
		try {
			localStorage.setItem(storageKey, JSON.stringify(value));
		} catch (_) {
			return false;
		}
		current = list;
		return true;
	}

	function refresh() {
		try {
			const list = parseList(JSON.parse(localStorage.getItem(storageKey)));
			if (list && (!current || list.version > current.version)) current = list;
		} catch (_) {} // Keep the last valid snapshot.
	}
	refresh();
	window.addEventListener("storage", event => {
		if (event.key === storageKey) refresh();
	});

	function startSync() {
		// Pin both values in the app when the publisher is ready. Never read them
		// from chat, settings or URL parameters. An unconfigured build makes no request.
		const feedURL = "";
		const publicKey = ""; // Base64 SPKI, ECDSA P-256
		if (!feedURL || !publicKey) return;

		const day = 24 * 60 * 60 * 1000;
		const retry = 15 * 60 * 1000;
		let lastSuccess = 0;
		let timer;
		let pending = false;

		function decode(value) {
			return Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
		}

		async function download(signal) {
			const response = await fetch(feedURL, {
				credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: "error", signal
			});
			if (response.status !== 200 || !response.body) throw new Error("Download failed");

			// Bound the decoded body even for compressed or chunked responses.
			const reader = response.body.getReader();
			const decoder = new TextDecoder("utf-8", { fatal: true });
			let size = 0, text = "";
			while (true) {
				const part = await reader.read();
				if (part.done) break;
				size += part.value.byteLength;
				if (size > 2 * 1024 * 1024) throw new Error("List too large");
				text += decoder.decode(part.value, { stream: true });
			}
			// Sign the exact UTF-8 payload string, including the version and explicit empty flag.
			const { payload, signature } = JSON.parse(text + decoder.decode());
			if (typeof payload !== "string" || typeof signature !== "string") throw new Error("Missing signed list");
			const key = await crypto.subtle.importKey("spki", decode(publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
			const verified = await crypto.subtle.verify(
				{ name: "ECDSA", hash: "SHA-256" }, key, decode(signature), new TextEncoder().encode(payload)
			);
			if (!verified) throw new Error("Invalid signature");
			return JSON.parse(payload);
		}

		async function sync() {
			if (pending) return;
			pending = true;
			clearTimeout(timer);
			const controller = new AbortController();
			const timeout = setTimeout(() => controller.abort(), 15000);
			let delay = retry;
			try {
				const list = await download(controller.signal);
				// Two background windows may finish out of order. Recheck the saved
				// version inside the lock before replacing the last good copy.
				const apply = () => {
					if (install(list)) return true;
					// An unchanged download is fine. Different content needs a new version.
					return current && list?.version === current.version && JSON.stringify(list) === localStorage.getItem(storageKey);
				};
				const accepted = navigator.locks ? await navigator.locks.request(storageKey, apply) : apply();
				if (!accepted) throw new Error("List rejected");
				lastSuccess = Date.now();
				delay = day;
			} catch (_) {
				console.warn("[Chat retention] Could not update the opt-out list. Will retry.");
			} finally {
				clearTimeout(timeout);
				controller.abort();
				pending = false;
				timer = setTimeout(sync, delay);
			}
		}

		window.addEventListener("online", () => {
			if (!lastSuccess || Date.now() - lastSuccess >= day) sync();
		});
		sync();
	}
	// Only the host polls. History, exports and the Dock follow storage updates.
	if (globalThis.document?.currentScript?.hasAttribute("data-sync")) startSync();

	function identity(type, id, login) {
		// Older saved rows may use userid for an @name. Only a platform account ID outranks the login.
		const raw = typeof id === "string" || Number.isSafeInteger(id) ? String(id).trim() : "";
		// Never retry a valid ID against the login. A different account may now own that name.
		if (/^[1-9][0-9]*$/.test(raw)) return type + "|id|" + raw;
		const handle = String(login || (raw.startsWith("@") ? raw : "")).trim().toLowerCase().replace(/^@+/, "");
		return handle ? type + "|login|" + handle : "";
	}

	async function digest(key) {
		const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
		return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
	}

	function hash(key) {
		if (!key) return "";
		// Share an in-flight lookup across a burst from the same viewer.
		// Cache the hash in memory only. Caching the opt-out decision would miss list updates.
		if (!hashes.has(key)) hashes.set(key, digest(key).catch(() => {
			hashes.delete(key);
			return "";
		}));
		return hashes.get(key);
	}

	function check(row, watchChanges = false) {
		const type = row && row.type;
		if ((type !== "twitch" && type !== "kick") || (!current?.[type] && !watchChanges)) return null;
		if (!(row.userid || row.username || row.chatname || row.chatmessage || row.message)) return null;
		let received = current?.[type];
		const author = identity(type, row.userid, row.username || row.chatname);
		const parent = row.meta?.reply;
		const quoted = !!(row.initial || row.reply || parent);
		const parentKey = quoted && identity(type, parent?.userId, parent?.username || parent?.author);
		let key = "", parentHash = "", pending, ready = false;
		// A queued save needs permission both at receipt and at write time. Keep the getters
		// below live so a new opt-out takes effect and resuming never backfills skipped chat.
		const excluded = value => received?.has(value) || current?.[type]?.has(value);
		const decision = {
			recheck() {
				// A first list can arrive after capture but before a delayed write. Keep
				// the original identity, and don't hash anything until a list applies.
				if (!received) received = current?.[type];
				if (!received || ready) return null;
				if (!pending) pending = Promise.all([hash(author), hash(parentKey)]).then(values => {
					[key, parentHash] = values;
					ready = true;
				});
				return pending;
			},
			// A missing identity or failed hash prevents saving, but only a match justifies an opt-out notice.
			get matched() { return !!key && !!excluded(key); },
			get skip() { return !!(received || current?.[type]) && (!key || this.matched); },
			get mode() {
				if (this.skip) return "skip";
				// Old replies may contain a quoted message without its author's identity.
				return (received || current?.[type]) && quoted && (!parentHash || excluded(parentHash)) ? "reply-only" : "";
			}
		};
		const hashing = decision.recheck();
		return hashing ? hashing.then(() => decision) : decision;
	}

	// Only transmit a storage instruction, never the list, account hashes or the reason.
	function liveCopy(row, decision) {
		const mode = decision?.mode;
		if (!mode) return row;
		return { ...row, meta: { ...row.meta, chatStorage: mode } };
	}

	// A quote may itself contain ": ". Only strip the known prefix, allowing
	// the same character-for-character masking and accent removal as live chat.
	function textReplyStart(body, initial) {
		if (!initial || typeof initial !== "string") return -1;
		function matches(prefix) {
			if (!prefix || !body.startsWith(": ", prefix.length)) return false;
			for (let i = 0; i < prefix.length; i++) {
				if (body[i] !== prefix[i] && body[i] !== "*") return false;
			}
			return true;
		}
		if (matches(initial)) return initial.length + 2;
		if (typeof normalizeText === "function") {
			const normalized = normalizeText(initial, false);
			if (normalized !== initial && matches(normalized)) return normalized.length + 2;
		}
		return -1;
	}

	// Use this for every saved copy. A null result forbids the entire row, including
	// the sender and timestamp. Falling back to the live row would undo the opt-out.
	function storedCopy(row, decision) {
		if (!row || (row.type !== "twitch" && row.type !== "kick")) return row;
		const mode = decision?.mode;
		if (mode === "skip" || row.meta?.chatStorage === "skip") return null;
		if (mode !== "reply-only" && row.meta?.chatStorage !== "reply-only") return row;
		if (!(row.initial || row.reply || row.meta?.reply || row.meta?.chatStorage)) return row;
		const copy = { ...row };
		// Keep only the response as it appears in the processed body. Never promote an
		// unsanitized reply string to HTML or restore words removed by moderation.
		const body = String(row.chatmessage || row.message || "");
		const end = row.textonly ? -1 : body.indexOf("</small></i>");
		if (end >= 0) copy.chatmessage = body.slice(end + "</small></i>".length).trimStart();
		else if (row.reply && body.endsWith(row.reply)) copy.chatmessage = row.reply;
		else {
			const start = row.textonly ? textReplyStart(body, row.initial) : -1;
			copy.chatmessage = start >= 0 ? body.slice(start) : "";
		}
		delete copy.message;
		delete copy.initial;
		delete copy.reply;
		if (row.meta) {
			copy.meta = { ...row.meta };
			delete copy.meta.reply;
			delete copy.meta.chatStorage;
		}
		return copy;
	}

	async function filterRows(rows) {
		// A remote Dock can receive storage instructions without a local list.
		if (!current?.twitch && !current?.kick && !rows.some(row => row?.meta?.chatStorage)) return rows;
		const kept = [];
		for (const row of rows) {
			const pending = check(row);
			const copy = storedCopy(row, pending ? await pending : null);
			if (copy) kept.push(copy);
		}
		return kept;
	}

	window.SSNChatRetention = {
		install, check, liveCopy, storedCopy, filterRows,
		get version() { return current?.version || 0; }
	};
})();
