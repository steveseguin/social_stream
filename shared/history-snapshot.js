function historyDatabaseRequest(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

// Read one immutable snapshot within the caller's readonly transaction. The timestamp
// index supplies the same (timestamp, id) order used by the Message Browser.
async function readSsappHistoryPages(store, count) {
	const pageSize = 256;
	const readSize = 1024;
	if (count <= pageSize || store.keyPath !== "id" || !store.indexNames.contains("timestamp")) return null;
	const index = store.index("timestamp");
	if (index.keyPath !== "timestamp" || index.multiEntry) return null;

	const pages = [];
	const pageDateRanges = [];
	const types = new Set();
	let batch = [];
	let markup = [];
	let stored = 0;

	function flush() {
		// Inert JSON in the window's Blob document survives settings and frame reloads.
		pageDateRanges.push([batch[0].timestamp, batch[batch.length - 1].timestamp]);
		const json = JSON.stringify(batch).replace(/</g, "\\u003c");
		markup.push('<script type="application/json" class="history-page">', json, '</script>');
		// Combining several pages in one Blob avoids a native allocation per page.
		if (markup.length >= 3 * 16) {
			pages.push(new Blob(markup));
			markup = [];
		}
		batch = [];
	}
	function add(row) {
		batch.push(row);
		if (row.type) types.add(row.type.toLowerCase());
		if (batch.length === pageSize) flush();
		stored++;
	}
	function supported(row) {
		return Number.isFinite(row.timestamp) && Number.isFinite(row.id) && (row.type == null || typeof row.type === "string");
	}

	let range;
	while (true) {
		const rows = await historyDatabaseRequest(index.getAll(range, readSize + 1));
		if (!rows.every(supported)) return null;
		if (rows.length <= readSize) {
			rows.forEach(add);
			break;
		}
		const boundary = rows[readSize].timestamp;
		const end = rows.findIndex(row => row.timestamp === boundary);
		if (end > 0) {
			for (let i = 0; i < end; i++) add(rows[i]);
			range = IDBKeyRange.lowerBound(boundary);
		} else {
			// A burst can fill more than a page at one timestamp. Walk just that group
			// by primary key before advancing the timestamp range.
			const complete = await new Promise((resolve, reject) => {
				const request = index.openCursor(IDBKeyRange.only(boundary));
				request.onsuccess = () => {
					const cursor = request.result;
					if (!cursor) return resolve(true);
					try {
						if (!supported(cursor.value)) return resolve(false);
						add(cursor.value);
						cursor.continue();
					} catch (error) { reject(error); }
				};
				request.onerror = () => reject(request.error);
			});
			if (!complete) return null;
			range = IDBKeyRange.lowerBound(boundary, true);
		}
	}

	// Older stores can contain records without an indexable timestamp.
	if (stored !== count) return null;
	if (batch.length) flush();
	if (markup.length) pages.push(new Blob(markup));
	return { pages, pageSize, pageDateRanges, count, types: Array.from(types) };
}

async function readSsappChatHistorySnapshot(unlimitedDB) {
	const databases = typeof indexedDB.databases === "function" ? await indexedDB.databases() : null;
	if (databases && !databases.some(database => database.name === "chatMessagesDB_v3")) {
		return { messages: [], version: null, stores: [], unlimitedDB };
	}

	const database = await historyDatabaseRequest(indexedDB.open("chatMessagesDB_v3"));
	try {
		const stores = Array.from(database.objectStoreNames);
		if (!stores.includes("messages")) throw new Error("The local message database does not contain the messages store.");
		const store = database.transaction("messages", "readonly").objectStore("messages");
		const count = await historyDatabaseRequest(store.count());
		const snapshot = await readSsappHistoryPages(store, count);
		return {
			...(snapshot || { messages: await historyDatabaseRequest(store.getAll()) }),
			version: database.version, stores, unlimitedDB
		};
	} finally {
		database.close();
	}
}

function createSsappChatHistorySnapshotDocument(historyUrl, snapshot) {
	const actionsUrl = new URL("./shared/history-actions.js", historyUrl).href;
	const { pages = [], ...metadata } = snapshot;
	const snapshotJson = JSON.stringify(metadata);
	const snapshotLiteral = JSON.stringify(snapshotJson).replace(/</g, "\\u003c");
	const historyUrlLiteral = JSON.stringify(historyUrl.toString()).replace(/</g, "\\u003c");
	let targetOrigin = "*";
	try {
		if (historyUrl.protocol === "http:" || historyUrl.protocol === "https:") targetOrigin = historyUrl.origin;
	} catch (_) {}

	return new Blob([`<!doctype html>
		<html>
		<head>
			<meta charset="utf-8">
			<title>Message Browser</title>
			<style>
				html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: #fff; }
				#history-frame { display: block; width: 100%; height: 100%; border: 0; background: #fff; }
			</style>
		</head>
		<body>
			<iframe id="history-frame" title="Message Browser"></iframe>`, ...pages, `
			<script src="${actionsUrl}"></script>
			<script>
				const snapshot = JSON.parse(${snapshotLiteral});
				const frame = document.getElementById("history-frame");
				const targetOrigin = ${JSON.stringify(targetOrigin)};
				const pages = document.querySelectorAll("script.history-page");
				let editor;
				const sendSnapshot = acceptsPages => {
					let data = snapshot;
					if (pages.length && !acceptsPages) {
						// A cached Message Browser may still expect a messages array.
						const messages = [];
						for (const page of pages) messages.push(...JSON.parse(page.textContent));
						data = { ...snapshot, messages };
					}
					frame.contentWindow.postMessage({ type: "ssapp-chat-history-snapshot", snapshot: data, notes: !!editor,
						labels: editor?.labels, retention: !!window.ssappHistoryRetention }, targetOrigin);
				};
				window.addEventListener("message", event => {
					if (event.source !== frame.contentWindow || !event.data) return;
					if (event.data.type === "ssapp-chat-history-ready") {
						sendSnapshot(event.data.acceptsPages === true);
					} else if (event.data.type === "ssapp-chat-history-retention" && event.ports[0]) {
						if (targetOrigin !== "*" && event.origin !== targetOrigin) return;
						const port = event.ports[0];
						window.ssappHistoryRetention(event.data.versionOnly === true)
							.then(result => port.postMessage(result), () => port.postMessage(null))
							.finally(() => port.close());
					} else if (event.data.type === "ssapp-chat-history-page" && event.ports[0]) {
						if (targetOrigin !== "*" && event.origin !== targetOrigin) return;
						const index = event.data.index;
						const page = Number.isInteger(index) && index >= 0 && index < pages.length ? pages[index] : null;
						event.ports[0].postMessage(page ? page.textContent : null);
						event.ports[0].close();
					} else if (event.data.type === "ssapp-chat-history-note" && editor) {
						if (targetOrigin !== "*" && event.origin !== targetOrigin) return;
						if (event.data.list) return editor.list();
						// Resolve just this row in the original snapshot. Never post a note to the iframe.
						const { id, page } = event.data;
						const rows = pages.length
							? (Number.isInteger(page) && pages[page] ? JSON.parse(pages[page].textContent) : [])
							: snapshot.messages;
						const row = rows.find(message => message.id === id);
						if (row) editor.open(row);
					} else if (event.data.type === "ssapp-chat-history-clear") {
						let ok = false;
						try {
							if (window.ninjafy && typeof window.ninjafy.sendMessage === "function") {
								window.ninjafy.sendMessage(null, {
									type: "toBackground",
									data: { action: "clearHistory", value: { confirm: true } }
								});
								ok = true;
							}
						} catch (_) {}
						frame.contentWindow.postMessage({
							type: "ssapp-chat-history-clear-result",
							requestId: event.data.requestId,
							ok
						}, targetOrigin);
					}
				});
				(async () => {
					try {
						if (window.ssappHistoryNotes && window.HistoryActions) {
							const config = await window.ssappHistoryNotes({ op: "init" });
							if (config.available) editor = HistoryActions.editor(window.ssappHistoryNotes, config.labels);
						}
					} finally {
						frame.src = ${historyUrlLiteral};
					}
				})();
			</script>
		</body>
		</html>`], { type: "text/html" });
}

// Run in the frame that owns the chat database. The settings page selects
// the history UI, which may be served by a different mirror.
export async function createHistoryUrl(settingsUrl, unlimitedDB) {
	const historyUrl = new URL("./chathistory.html", settingsUrl);
	historyUrl.searchParams.set("ssapp", "1");
	historyUrl.searchParams.set("ssappSnapshot", "1");
	historyUrl.searchParams.set("v", "9");
	const snapshot = await readSsappChatHistorySnapshot(unlimitedDB);
	const blobUrl = URL.createObjectURL(createSsappChatHistorySnapshotDocument(historyUrl, snapshot));
	setTimeout(() => URL.revokeObjectURL(blobUrl), 300000);
	return blobUrl;
}
