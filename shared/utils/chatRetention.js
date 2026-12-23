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
		else copy.chatmessage = row.reply && body.endsWith(row.reply) ? row.reply : "";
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
		if (!current?.twitch && !current?.kick) return rows;
		const kept = [];
		for (const row of rows) {
			const pending = check(row);
			const copy = pending ? storedCopy(row, await pending) : row;
			if (copy) kept.push(copy);
		}
		return kept;
	}

	window.SSNChatRetention = {
		install, check, liveCopy, storedCopy, filterRows,
		get version() { return current?.version || 0; }
	};
})();
