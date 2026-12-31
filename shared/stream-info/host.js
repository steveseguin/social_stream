(function () {
	"use strict";
	let frame, active = false;
	const saving = new Set();
	const access = window.SSNBreaksAccess;
	const sourcePath = /\/sources\/websocket\/(kick|twitch|youtube|joystick|vpzone)(?:\.html)?$/;
	const hosted = new Set(["https://socialstream.ninja", "https://beta.socialstream.ninja", "https://cache.socialstream.ninja"]);
	const unavailable = "Open Social Stream Ninja and refresh Stream Info.";

	// Discover real source tabs only. A destination name or RTMP key never authorizes a write.
	function tabs() {
		const query = parent !== window ? { streamInfo: true } : {};
		return new Promise(resolve => chrome.tabs.query(query, items => resolve((items || []).filter(tab => {
			try {
				const url = new URL(tab.url);
				// Hosted editor URLs can lose the .html suffix after navigation.
				if (!url.pathname.endsWith(".html") && !hosted.has(url.origin)) return false;
				return sourcePath.test(url.pathname) && !tab.virtualSourceTarget && tab.accountRole !== "bot";
			} catch (_) { return false; }
		}))));
	}

	function ask(tab, data) {
		return new Promise(resolve => {
			const timer = setTimeout(() => resolve(null), data.op === "list" || data.op === "sync" ? 2000 : 26000);
			const finish = result => { clearTimeout(timer); resolve(result || null); };
			try {
				const pending = chrome.tabs.sendMessage(tab.id, { ...data, type: "SSN_STREAM_INFO" }, result => {
					finish(chrome.runtime.lastError ? null : result);
				});
				if (pending && pending.catch) pending.catch(() => finish(null));
			} catch (_) { finish(null); }
		});
	}

	function sync(tab, row, afterSave = false) {
		return ask(tab, { op: "sync", id: row.id, savedAt: row.savedAt, fields: row.fields, unavailable: row.unavailable,
			kickUpdate: row.kickUpdate, afterSave });
	}

	// The picker can be on a different video from the one renamed in a chat editor.
	function updateBroadcastTitles(row, groups) {
		if (!row?.broadcasts) return;
		const channel = row.id.slice(0, row.id.lastIndexOf(":") + 1);
		for (const video of row.broadcasts) {
			const saved = video.id === row.video ? row : groups.get(channel + video.id)?.row;
			if (saved) video.title = saved.fields.title;
		}
	}

	async function targets(op, status) {
		const groups = new Map();
		const found = await tabs();
		const answers = await Promise.all(found.map(tab => ask(tab, { op })));
		answers.forEach((answer, i) => {
			const url = new URL(found[i].url);
			const platform = url.pathname.match(sourcePath)[1];
			const row = answer?.row?.platform === platform ? answer.row : null;
			if (status) {
				const empty = platform === "youtube" && answer?.noBroadcast;
				if (empty) status.noBroadcast = true;
				else if (answer?.needsAccess || answer?.waiting || answer?.error) status.check.add(platform);
				else if (!answer && url.searchParams.get("streaminfo") === "1") status.unavailable = true;
				if (status.editors && (row || empty || answer?.waiting)) {
					const editor = { platform, session: found[i].customSession || "AUTO" };
					if (row) Object.assign(editor, { owner: row.id.split(":")[1], label: row.label });
					else if (empty) Object.assign(editor, { owner: empty.owner, label: empty.label, noBroadcast: true });
					else editor.waiting = true;
					status.editors.push(editor);
				}
			}
			if (!row) return;
			const prior = groups.get(row.id);
			if (!prior) {
				groups.set(row.id, { tab: found[i], row, picker: row.broadcasts ? found[i] : null, editors: [found[i]] });
				return;
			}
			prior.editors.push(found[i]);
			if (row.broadcasts) {
				prior.picker = found[i];
				prior.row.broadcasts = row.broadcasts;
			}
			if (row.savedAt > prior.row.savedAt) {
				prior.tab = found[i];
				prior.row = { ...row, broadcasts: prior.row.broadcasts };
			}
		});
		// Multiple signed-in editors can point to one owner. Send a saved change
		// to the other editors, but never submit it twice to the platform.
		answers.forEach((answer, i) => {
			const item = answer?.row && groups.get(answer.row.id);
			if (item && item.row.savedAt > answer.row.savedAt) {
				sync(found[i], item.row);
			}
		});
		for (const item of groups.values()) updateBroadcastTitles(item.row, groups);
		return groups;
	}

	async function execute(data, desktopList = false) {
		if (data.op === "list" || data.op === "refresh") {
			// Only the local desktop can offer to reopen a session. Never send these hints to a dock.
			const status = { check: new Set() };
			if (desktopList) status.editors = [];
			const groups = await targets(data.op, status);
			return { ...status, check: Array.from(status.check), rows: Array.from(groups.values(), item => item.row) };
		}
		if (!["save", "select"].includes(data.op) || typeof data.id !== "string") return { error: "Invalid request." };
		if (saving.has(data.id)) return { error: "Another change is in progress." };
		saving.add(data.id);
		try {
			const groups = await targets("list");
			const target = groups.get(data.id);
			if (!target) return { error: "Channel disconnected. Refresh first." };
			const reply = await ask((data.op === "select" && target.picker) || target.tab, data);
			if (reply?.row && data.op === "save") {
				if (target.row.broadcasts && !reply.row.broadcasts) reply.row.broadcasts = target.row.broadcasts;
				// Other editors need the confirmed fields before the next poll, even
				// when a platform read still returns the title from before the save.
				if (!reply.error && !reply.uncertain && ["kick", "twitch"].includes(reply.row.platform)) {
					const peers = target.editors.filter(tab => tab.id !== target.tab.id);
					await Promise.all(peers.map(tab => sync(tab, reply.row, true)));
				}
			}
			updateBroadcastTitles(reply?.row, groups);
			return reply || { uncertain: true };
		} finally { saving.delete(data.id); }
	}

	function desktop(data) {
		const pair = new MessageChannel();
		return new Promise(resolve => {
			const timer = setTimeout(() => resolve({ error: unavailable }), 25000);
			pair.port1.onmessage = event => { clearTimeout(timer); pair.port1.close(); resolve(event.data); };
			parent.postMessage({ streamInfoApp: data }, "*", [pair.port2]);
		});
	}

	function keyName() { return "ssn-stream-info-key:" + streamID; }
	async function local(data) {
		try {
			if (data.op === "profiles" || data.op === "connect") {
				if (parent !== window) return await desktop(data);
				if (data.op === "profiles") return { profiles: [] };
				if (!["twitch", "kick", "youtube", "vpzone", "joystick"].includes(data.platform)) return { error: "Unsupported channel." };
				const base = data.beta ? "https://beta.socialstream.ninja/" : "https://socialstream.ninja/";
				chrome.tabs.create({ url: base + "sources/websocket/" + data.platform + ".html?streaminfo=1" });
				return {};
			}
			if (data.op === "reset") { localStorage.removeItem(keyName()); return {}; }
			if (data.op === "link") {
				if (!isExtensionOn || settings.disablehost || !streamID) return { error: "Turn on Social Stream Ninja and its host to use an OBS dock." };
				const config = parent !== window ? await desktop({ op: "link" }) : data;
				if (config.error) return config;
				const url = new URL("stream-info.html", config.base);
				url.searchParams.set("session", streamID);
				if (password) url.searchParams.set("password", password);
				const params = new URLSearchParams(config.params);
				["server2", "server3", "localserver", "localserverport"].forEach(name => {
					if (/^server/.test(name) && !settings[name]) return;
					if (params.has(name) || settings[name]) url.searchParams.set(name, params.get(name) || "");
				});
				let key = localStorage.getItem(keyName());
				if (!access.validKey(key)) localStorage.setItem(keyName(), key = access.newKey());
				url.hash = "streamKey=" + key;
				return { link: url.href };
			}
			return await execute(data, parent !== window);
		} catch (error) { return { error: error.message || unavailable }; }
	}

	// Reuse the private operator transport. The key and message purposes are unique to Stream Info.
	// A session link (including a Breaks link) grants no access to these records or commands.
	async function remote(data) {
		if (!isExtensionOn || settings.disablehost || !streamID || typeof data.box !== "string" || data.box.length > access.maxSealed) return {};
		const name = keyName(), key = localStorage.getItem(name);
		if (!access.validKey(key)) return {};
		const request = await access.open(key, "stream-info-request", data);
		if (!request || !access.validKey(request.id) || !Number.isFinite(request.time) || Math.abs(Date.now() - request.time) > 90000 ||
			name !== keyName() || key !== localStorage.getItem(name)) return {};
		// Persist mutation IDs across a host reload. Reads can be repeated safely.
		if (request.data.op !== "list" && request.data.op !== "refresh") {
			const recent = JSON.parse(localStorage.getItem(name + ":recent") || "{}");
			for (const id of Object.keys(recent)) if (recent[id] < Date.now()) delete recent[id];
			if (recent[request.id] || Object.keys(recent).length >= 500) return {};
			recent[request.id] = request.time + 90000;
			localStorage.setItem(name + ":recent", JSON.stringify(recent));
		}
		const result = await execute(request.data);
		if (name !== keyName() || key !== localStorage.getItem(name) || !isExtensionOn || settings.disablehost) return {};
		const sealed = await access.seal(key, "stream-info-reply", { id: request.id, result });
		if (sealed.box.length > access.maxSealed) return {};
		return { commerceState: { sealed } };
	}
	window.SSNStreamInfo = { local, remote };

	// The SSApp iframe is created on demand. Keep it mounted so that switching tabs preserves drafts.
	if (parent === window) return;
	addEventListener("message", event => {
		if (event.source !== parent || !event.data) return;
		if (event.data.action === "streamInfoAvailable") parent.postMessage({ streamInfoReady: true }, "*");
		if (typeof event.data.streamInfoVisible !== "boolean") return;
		active = event.data.streamInfoVisible;
		if (active && !frame) {
			frame = document.createElement("iframe");
			frame.title = "Stream Info";
			frame.src = "stream-info.html?app=1";
			frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483646";
			frame.allow = "clipboard-write";
			frame.onload = function () {
				const pair = new MessageChannel();
				pair.port1.onmessage = async event => {
					const result = await local(event.data.request);
					pair.port1.postMessage({ id: event.data.id, result });
				};
				frame.contentWindow.postMessage({ streamInfoPort: true, active }, "*", [pair.port2]);
			};
			document.body.appendChild(frame);
		}
		if (frame) {
			frame.style.display = active ? "block" : "none";
			frame.contentWindow.postMessage({ streamInfoActive: active }, "*");
		}
	});
	parent.postMessage({ streamInfoReady: true }, "*");
})();
