// The host and history pages share the last accepted snapshot on their own origin.
// No list is bundled. In its absence, capture and exports take their ordinary paths.
(function () {
	"use strict";
	const storageKey = "ssn.chatRetention.v1";
	const maxCachedHashes = 4096;
	const hashes = new Map();
	let current;
	let syncEnabled = false;
	let onChange;
	let ready;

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
			const json = JSON.stringify(value);
			localStorage.setItem(storageKey, json);
			if (host) list.json = json;
		} catch (_) {
			return false;
		}
		current = list;
		onChange?.();
		return true;
	}

	function refresh() {
		try {
			const json = localStorage.getItem(storageKey);
			const list = parseList(JSON.parse(json));
			if (list && (!current || list.version > current.version)) {
				if (host) list.json = json;
				current = list;
				onChange?.();
			}
		} catch (_) {} // Keep the last valid snapshot.
	}

	// Injected capture scripts must never read or write the platform's localStorage.
	// Request one snapshot from the host, then receive replacements on the tab channel.
	if (!globalThis.document?.currentScript?.src && globalThis.chrome?.runtime?.id) {
		// The first host list can arrive during a moderation delay, even after a null snapshot.
		syncEnabled = true;
		window.SSNChatRetention = { check, captureCopy };
		let resolveReady;
		ready = new Promise(resolve => { resolveReady = resolve; });
		function requestList() {
			const request = { cmd: "getChatOptOuts" };
			// Like getSettings, this is a read-only request even in SSApp reply-only windows.
			if (window.ninjafy?.sendMessage) {
				window.ninjafy.sendMessage(null, request, null, window.__SSAPP_TAB_ID__);
			} else {
				chrome.runtime.sendMessage(chrome.runtime.id, request, () => { chrome.runtime.lastError; });
			}
		}
		// The background may still be starting when a saved source opens.
		const retry = setInterval(() => {
			if (chrome.runtime?.id || window.ninjafy?.sendMessage) requestList();
			else clearInterval(retry);
		}, 2000);
		chrome.runtime.onMessage.addListener(message => {
			if (!message || message._isResponse || message.chatOptOuts === undefined) return;
			if (message.chatOptOuts !== null) {
				const list = parseList(message.chatOptOuts);
				if (!list || (current && list.version <= current.version)) return;
				current = list;
			}
			clearInterval(retry);
			ready = null;
			resolveReady();
		});
		requestList();
		return;
	}

	const host = globalThis.document?.currentScript?.hasAttribute("data-sync");
	refresh();
	window.addEventListener("storage", event => {
		if (event.key === storageKey) refresh();
	});

	let refreshIfDue;
	function startSync() {
		// Pin the publisher and its verification key here. Never take either from chat, settings or a URL parameter.
		const feedURL = "https://privacy.socialstream.ninja/exclusions.json";
		const publicKey = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEVj08FTpQs2W01WiW3UFz01kyALzSpEoK07alILHzZlarCiYnP4uUdJikhp/PBXPRL+7fWofpIpsboOQrAN8ShA=="; // Base64 SPKI, ECDSA P-256
		if (!feedURL || !publicKey) return;
		syncEnabled = true;

		const day = 24 * 60 * 60 * 1000;
		const retry = 15 * 60 * 1000;
		const checkKey = storageKey + ".checked";
		let nextCheck = 0;
		let timer;
		let pending = false;

		// Keep the accepted JSON on the host only. A cleared cache must not
		// leave newly opened history or export pages without the active rules.
		function restoreIfMissing() {
			const saved = localStorage.getItem(storageKey);
			if (saved !== null) return saved === current.json;
			localStorage.setItem(storageKey, current.json);
			return true;
		}

		function withLock(apply) {
			return navigator.locks ? navigator.locks.request(storageKey, apply) : apply();
		}

		async function repairCache() {
			if (!current) return;
			try { await withLock(restoreIfMissing); } catch (_) {} // Retry on the next sync.
		}

		window.addEventListener("storage", event => {
			if (event.newValue === null && (event.key === null || event.key === storageKey)) repairCache();
		});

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

		async function update() {
			// Another open host may have refreshed the same list. A timestamp
			// without its matching local snapshot must never delay a first fetch.
			refresh();
			if (current) {
				try {
					const checked = JSON.parse(localStorage.getItem(checkKey));
					const age = Date.now() - checked?.time;
					if (checked?.version === current.version && age >= 0 && age < day && restoreIfMissing()) {
						return day - age;
					}
				} catch (_) {}
			}
			const controller = new AbortController();
			const timeout = setTimeout(() => controller.abort(), 15000);
			try {
				const list = await download(controller.signal);
				// Unchanged content is valid. A different list needs a new version.
				if (!install(list) && !(current && list?.version === current.version &&
					JSON.stringify(list) === current.json && restoreIfMissing())) throw new Error("List rejected");
				try {
					localStorage.setItem(checkKey, JSON.stringify({ version: current.version, time: Date.now() }));
				} catch (_) {} // The list itself was saved even if the timestamp could not be.
				return day;
			} finally {
				clearTimeout(timeout);
				controller.abort();
			}
		}

		async function sync() {
			if (pending) return;
			pending = true;
			clearTimeout(timer);
			let delay = retry;
			try {
				// Same-window clears fire no storage event. Repair even when offline.
				await repairCache();
				delay = await withLock(update);
			} catch (_) {
				console.warn("[Chat retention] Could not update the opt-out list. Will retry.");
			} finally {
				nextCheck = Date.now() + delay;
				pending = false;
				timer = setTimeout(sync, delay);
			}
		}

		// A background timer may be late after sleep. Never wait for a download
		// to start a source, and never put a network request on the message path.
		refreshIfDue = () => { if (Date.now() >= nextCheck) sync(); };
		window.addEventListener("online", sync);
		sync();
	}
	// Only the host polls. History, exports and the Dock follow storage updates.
	if (host) startSync();

	function identity(type, id) {
		// Older saved rows can contain an @name in userid. Match only platform account IDs.
		const raw = typeof id === "string" || Number.isSafeInteger(id) ? String(id).trim() : "";
		return /^[1-9][0-9]*$/.test(raw) ? type + "|id|" + raw : "";
	}

	// A named message without an ID still follows the usual history settings.
	function hasName(id, name) {
		return !!String(name || (typeof id === "string" && id.trim().startsWith("@") ? id : "")).trim().replace(/^@+/, "");
	}

	async function digest(key) {
		const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
		return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
	}

	function hash(key) {
		if (!key) return "";
		// Share an in-flight lookup across a burst from the same viewer.
		// Cache the hash in memory only. Caching the opt-out decision would miss list updates.
		if (hashes.has(key)) return hashes.get(key);
		// Long-running hosts see many one-time viewers. Evict only cached lookups, never list entries.
		if (hashes.size >= maxCachedHashes) hashes.delete(hashes.keys().next().value);
		const pending = digest(key).catch(() => {
			if (hashes.get(key) === pending) hashes.delete(key);
			return "";
		});
		hashes.set(key, pending);
		return pending;
	}

	function check(row, capture = false, exportList) {
		const type = row && row.type;
		if (type !== "twitch" && type !== "kick") return null;
		if (ready) return ready.then(() => check(row, capture));
		const received = (exportList || current)?.[type];
		// A platform's first exclusion can arrive while its message is queued. Capture
		// the original account key before aliases, even when that platform's set is empty.
		if (!received && !(capture && (current || syncEnabled))) return null;
		// Ban and timeout announcements identify the affected viewer in meta.
		// Check that account without changing the alert or the separate live delete command.
		if (row.event === "user_banned" && (row.meta?.userId || row.meta?.username)) {
			row = { userid: row.meta.userId, username: row.meta.username };
		}
		if (!(row.userid || row.username || row.chatname || row.chatmessage || row.message)) return null;
		const author = identity(type, row.userid);
		const named = !author && hasName(row.userid, row.username || row.chatname);
		const parent = row.meta?.reply;
		const quoted = !!(row.initial || row.reply || parent);
		const parentKey = quoted && identity(type, parent?.userId);
		const parentNamed = quoted && !parentKey && hasName(parent?.userId, parent?.username || parent?.author);
		return Promise.all([hash(author), hash(parentKey)]).then(([key, parentHash]) => {
			// Check the original identity against both lists while a message is in flight.
			const excluded = id => !!id && !!(received?.has(id) || (!exportList && current?.[type]?.has(id)));
			return {
				get matched() { return excluded(key); },
				get parentMatched() { return excluded(parentHash); },
				// Some live rows lack an author, especially the quoted part of a reply.
				// Only those unresolved rows need a storage hint for a remote Dock.
				get unverified() {
					if (!received && !current?.[type]) return "";
					if (!key && !named) return "skip";
					return quoted && !parentHash && !parentNamed ? "reply-only" : "";
				}
			};
		});
	}

	function captureCopy(row, decision) {
		if (!decision) return row;
		if (decision.matched) return null;
		return decision.parentMatched ? withoutQuote(row) : row;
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

	function storedCopy(row, decision) {
		if (!row || (row.type !== "twitch" && row.type !== "kick")) return row;
		const hint = row.meta?.chatStorage;
		const unverified = decision?.unverified;
		if (decision?.matched || unverified === "skip" || hint === "skip") return null;
		return decision?.parentMatched || unverified === "reply-only" || hint === "reply-only" ? withoutQuote(row) : row;
	}

	function withoutQuote(row) {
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
		// Relays can cache the original text, including the quoted message, in textContent.
		delete copy.textContent;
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

	const youtubeSubscriberMs = 7 * 86400000;

	// Single and grouped alerts both carry this source, including older rows without youtubeApi.
	function isYouTubeSubscriberAlert(row) {
		return row?.meta?.source === "youtube.myRecentSubscribers" &&
			(row.type === "youtube" || row.type === "youtubeshorts");
	}

	// Older API chat can carry the API word filter connection. A native message
	// ID alone is also used by Standard capture and must never trigger deletion.
	function isYouTubeApiMessage(row) {
		if (row?.type !== "youtube" && row?.type !== "youtubeshorts") return false;
		return row.meta?.youtubeApi === true || !!row.meta?.youtubeWordFilterConnection || isYouTubeSubscriberAlert(row);
	}

	function isYouTubeApiExpired(row, now = Date.now()) {
		if (!isYouTubeApiMessage(row)) return false;
		const timestamp = Number(row.timestamp);
		const lifetime = isYouTubeSubscriberAlert(row) ? youtubeSubscriberMs : 30 * 86400000;
		return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now - lifetime;
	}

	async function filterRows(rows, exportList) {
		// A remote Dock can receive storage instructions without a local list.
		const list = exportList || current;
		if (!list?.twitch && !list?.kick && !rows.some(row => row?.meta?.chatStorage)) return rows;
		const kept = [];
		for (const row of rows) {
			const pending = check(row, false, exportList);
			const copy = storedCopy(row, pending ? await pending : null);
			if (copy) kept.push(copy);
		}
		return kept;
	}

	// Desktop history can be in a separate storage partition. Keep the host's
	// snapshot local to this download, without changing any window's saved rules.
	async function startExport(readHost) {
		const snapshot = await readHost(false);
		const list = snapshot?.version === 0 ? null : parseList(snapshot);
		if (!list && snapshot?.version !== 0) throw new Error("Reopen Chat History to check viewer preferences.");
		const version = current?.version;
		return {
			filterRows: rows => filterRows(rows, list),
			async verify() {
				if (await readHost(true) !== snapshot.version || (!list && current?.version !== version)) {
					throw new Error("Chat logging preferences changed. Restart the export.");
				}
			}
		};
	}

	window.SSNChatRetention = {
		startExport,
		exportSnapshot() { return host && (current ? JSON.parse(current.json) : { version: 0 }); },
		install, check, captureCopy, storedCopy, filterRows, isYouTubeApiMessage, isYouTubeApiExpired, refreshIfDue,
		isYouTubeSubscriberAlert, youtubeSubscriberMs,
		onListChange(callback) {
			onChange = callback;
			if (current) onChange(); // Sources can stay open across a host reload.
		},
		snapshot(type) {
			if (!current) return null;
			const entries = Array.from(current[type] || []);
			return { version: current.version, twitch: [], kick: [], [type]: entries, empty: !entries.length };
		},
		get version() { return current?.version || 0; }
	};
})();
