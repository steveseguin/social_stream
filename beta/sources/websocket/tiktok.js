(function () {
	'use strict';

	const form = document.getElementById('tiktok-euler');
	if (!form) return;
	const status = document.getElementById('status');
	if (window.ninjafy || window.electronApi) {
		form.hidden = true;
		status.textContent = 'In the desktop app, use the TikTok source.';
		return;
	}
	if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.id) return;
	const channel = document.getElementById('channel');
	const key = document.getElementById('key');
	const connect = document.getElementById('connect');
	const disconnect = document.getElementById('disconnect');
	const seen = new Map();
	const seenLikes = new Set();
	const likeReactions = document.getElementById('like-reactions');
	if (likeReactions) {
		likeReactions.checked = localStorage.getItem('ssn.euler.likeReactions') !== '0';
		likeReactions.addEventListener('change', function () { localStorage.setItem('ssn.euler.likeReactions', likeReactions.checked ? '1' : '0'); });
	}
	let room = '';
	let account = '';
	let socket = null;
	let retryTimer = null;
	let retries = 0;
	let enabled = false;
	let settings = {};
	let viewers = null;
	let likes = null;
	let likeTimer = null;
	let lastLikeSentAt = 0;
	let likeSequence = 0;

	function flag(name) {
		const setting = settings[name];
		return setting === true || !!(setting && (setting.setting || setting.param1));
	}

	function channelAllowed(name) {
		if (!flag('customtiktokstate')) return true;
		const allowed = settings.customtiktokaccount && settings.customtiktokaccount.textsetting;
		return typeof allowed === 'string' && allowed.trim().replace(/^@/, '').toLowerCase() === name.toLowerCase();
	}

	function publishViewers() {
		if (viewers !== null && enabled && (flag('showviewercount') || flag('hypemode'))) {
			send({ message: { type: 'tiktok', event: 'viewer_update', meta: viewers } });
		}
	}

	function wantsLikeTotal() {
		return enabled && !flag('disabletiktoklikes') && (flag('captureliketotals') || flag('captureyoutubelikes'));
	}

	function publishLikes() {
		likeTimer = null;
		if (likes !== null && wantsLikeTotal()) {
			lastLikeSentAt = Date.now();
			send({ message: { type: 'tiktok', event: 'likes_update', meta: likes } });
		}
	}

	function resetLikes() {
		clearTimeout(likeTimer);
		likeTimer = null;
		if (likes !== null && wantsLikeTotal()) send({ message: { type: 'tiktok', event: 'likes_update', meta: 0 } });
		likes = null;
		lastLikeSentAt = 0;
	}

	function send(request) {
		chrome.runtime.sendMessage(chrome.runtime.id, request, function () { void chrome.runtime.lastError; });
	}

	function controls(active) {
		channel.disabled = key.disabled = !enabled || active;
		connect.disabled = !enabled;
		connect.hidden = active;
		disconnect.hidden = !active;
	}

	function stop(message) {
		resetLikes();
		clearTimeout(retryTimer);
		retryTimer = null;
		const previous = socket;
		socket = null;
		if (previous) previous.close();
		if (viewers !== null) {
			viewers = 0;
			publishViewers();
			viewers = null;
		}
		controls(false);
		status.textContent = message;
	}

	function remember(id, userId) {
		seen.set(id, userId);
		if (seen.size > 5000) seen.delete(seen.keys().next().value);
	}

	function setRoom(id) {
		if (!id || String(id) === '0' || room === String(id)) return;
		// History can arrive before roomInfo. Only a switch from a known room starts a new ledger.
		if (room) {
			resetLikes();
			seenLikes.clear();
			seen.clear();
		}
		room = String(id);
	}

	function handleEvent(event) {
		const data = event.data;
		if (!data || !enabled) return;
		if (event.type === 'WebcastChatMessage' || event.type === 'WebcastLikeMessage') setRoom(data.common && data.common.roomId);
		if (event.type === 'roomInfo') {
			setRoom(data.roomInfo && data.roomInfo.id);
			status.textContent = 'Connected to @' + account + '.';
			retries = 0;
		} else if (event.type === 'WebcastRoomUserSeqMessage') {
			if (!Number.isSafeInteger(data.viewerCount) || data.viewerCount < 0) return;
			viewers = data.viewerCount;
			publishViewers();
			if (likes !== null && likeTimer === null && Date.now() - lastLikeSentAt >= 60000) publishLikes();
		} else if (event.type === 'WebcastLikeMessage') {
			if (flag('disabletiktoklikes')) return;
			const wantReactions = likeReactions && likeReactions.checked;
			if (!wantReactions && !wantsLikeTotal()) return;
			const id = data.common && data.common.msgId;
			if (id && id !== '0') {
				if (seenLikes.has(id)) return;
				seenLikes.add(id);
				if (seenLikes.size > 5000) seenLikes.delete(seenLikes.values().next().value);
			}
			if (Number.isSafeInteger(data.totalLikeCount) && data.totalLikeCount >= 0) {
				likes = data.totalLikeCount;
				if (wantsLikeTotal() && likeTimer === null) {
					const delay = 5000 - (Date.now() - lastLikeSentAt);
					if (delay > 0) likeTimer = setTimeout(publishLikes, delay);
					else publishLikes();
				}
			}
			if (!wantReactions) return;
			const user = data.user || {};
			const meta = { roomId: (data.common && data.common.roomId) || room || account };
			if (Number.isSafeInteger(data.likeCount) && data.likeCount > 0) meta.likeCount = data.likeCount;
			if (id && id !== '0') meta.messageId = id;
			else meta.likeBatchId = Date.now().toString(36) + '-' + (++likeSequence);
			send({ message: { type: 'tiktok', event: 'liked', userid: user.userId || '', username: user.uniqueId || '',
				chatname: user.nickname || user.uniqueId || '', textonly: true, meta: meta } });
		} else if (event.type === 'WebcastChatMessage') {
			const user = data.user || {};
			if (typeof data.comment !== 'string' || !data.comment || !(user.nickname || user.uniqueId)) return;
			const id = data.common && data.common.msgId;
			if (id && seen.has(id)) return;
			if (id) remember(id, user.userId);
			const message = {
				type: 'tiktok', chatname: user.nickname || user.uniqueId, chatmessage: data.comment,
				textonly: true, userid: user.userId || '', username: user.uniqueId || ''
			};
			const urls = user.profilePicture && user.profilePicture.url;
			if (Array.isArray(urls) && /^https:\/\//i.test(urls[0])) message.chatimg = urls[0];
			if (id) message.meta = { messageId: id };
			send({ message: message });
		} else if (event.type === 'WebcastImDeleteMessage') {
			const ids = new Set(data.deleteMsgIdsList || []);
			if (data.deleteUserIdsList && data.deleteUserIdsList.length) {
				const users = new Set(data.deleteUserIdsList);
				seen.forEach(function (userId, id) { if (userId && users.has(userId)) ids.add(id); });
			}
			ids.forEach(function (id) {
				if (!id || seen.get(id) === null) return;
				remember(id, null);
				send({ delete: { type: 'tiktok', meta: { messageId: id } } });
			});
		}
	}

	function openSocket() {
		retryTimer = null;
		status.textContent = 'Connecting to @' + account + '...';
		const url = new URL('wss://ws.eulerstream.com');
		url.searchParams.set('uniqueId', account);
		url.searchParams.set('apiKey', key.value.trim());
		url.searchParams.set('schemaVersion', 'v2');
		let current;
		try { current = new WebSocket(url.href); } catch (_) {
			stop('Unable to open a connection to Euler.');
			return;
		}
		socket = current;
		current.onmessage = function (event) {
			if (socket !== current || typeof event.data !== 'string') return;
			let frame;
			try { frame = JSON.parse(event.data); } catch (_) { return; }
			if (frame && Array.isArray(frame.messages)) frame.messages.forEach(handleEvent);
		};
		current.onclose = function (event) {
			if (socket !== current) return;
			socket = null;
			const reasons = {
				4005: 'The stream ended.', 4400: 'Check the TikTok username and Euler key.',
				4401: 'Euler rejected the API key.', 4403: 'This Euler key cannot access this stream.',
				4404: '@' + account + ' is offline.', 4429: 'Euler connection limit reached. Close another connection and try again.'
			};
			if (reasons[event.code] || retries >= 3) {
				stop(reasons[event.code] || 'Connection lost. Click Connect to try again.');
				return;
			}
			status.textContent = 'Connection lost. Reconnecting to @' + account + '...';
			retryTimer = setTimeout(openSocket, 2000 * Math.pow(2, retries++));
		};
	}

	function applySettings(response) {
		if (!response) return;
		const hadTotals = wantsLikeTotal();
		if (response.settings) settings = response.settings;
		if (likeReactions) likeReactions.disabled = flag('disabletiktoklikes');
		if (flag('disabletiktoklikes')) resetLikes();
		if (typeof response.state === 'boolean') enabled = response.state;
		if (!enabled) {
			stop('Turn on Social Stream Ninja in the Chrome extension.');
		} else if ((socket || retryTimer !== null) && !channelAllowed(account)) {
			stop('This channel is excluded by your TikTok channel setting in SSN.');
		} else if (!socket && retryTimer === null) {
			controls(false);
			if (status.textContent.indexOf('Social Stream Ninja') !== -1) status.textContent = 'Ready to connect.';
		} else {
			publishViewers();
			if (!hadTotals && wantsLikeTotal() && likeTimer === null) publishLikes();
		}
	}

	form.addEventListener('submit', function (event) {
		event.preventDefault();
		if (!enabled || socket || retryTimer !== null) return;
		const name = channel.value.trim().replace(/^@/, '');
		if (!/^[a-z0-9._]{1,24}$/i.test(name) || !key.value.trim()) {
			status.textContent = 'Enter a TikTok username and Euler API key.';
			return;
		}
		if (!channelAllowed(name)) {
			status.textContent = 'This channel is excluded by your TikTok channel setting in SSN.';
			return;
		}
		if (account !== name) { room = ''; seen.clear(); seenLikes.clear(); }
		account = name;
		retries = 0;
		controls(true);
		openSocket();
	});
	disconnect.addEventListener('click', function () { stop('Disconnected.'); });
	window.addEventListener('pagehide', function () { if (socket || retryTimer !== null) stop('Disconnected.'); });

	chrome.runtime.onMessage.addListener(function (request, sender, respond) {
		if (request === 'getSource') return respond('tiktok');
		if (request && (request.settings || typeof request.state === 'boolean')) {
			applySettings(request);
			return respond(true);
		}
		respond(false);
	});
	chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, function (response) {
		if (!chrome.runtime.lastError) applySettings(response);
	});
})();
