// Admission for Chat Crowd and its six themed streets.
(function () {
	'use strict';
	var K = window.SSNArcade, mode = K.word('crowd', '');
	K.crowdGift = function (data, envelope) {
		if (!SSNSessionStats.isCountable(envelope) || envelope.private || envelope.filtered || envelope.delete ||
			!SSNSessionStats.isCountable(data) || data.private || data.filtered || data.delete) return null;
		return SSNSessionStats.supportValue(data, getDonationValueUSD);
	};
	K.crowdName = function (name, limit) {
		var chars = Array.from(name), tail = Math.floor(limit / 3);
		if (chars.length <= limit) return name;
		return chars.slice(0, limit - tail - 1).join('') + '\u2026' + chars.slice(-tail).join('');
	};
	if (['donors', 'members', 'supporters'].indexOf(mode) < 0) return;
	var room = K.params.get('session') || K.params.get('room') || K.params.get('s') || K.params.get('id');
	var prefix = 'ssn:crowd:support:' + JSON.stringify(room) + ':', visit = 14 * 3600000;
	var memory = new Map(), store;
	if (room && !K.demo && mode !== 'members') {
		try { store = window.localStorage; } catch (_) {}
	}
	function forgetExpired() {
		var now = Date.now();
		memory.forEach(function (expiry, key) { if (expiry <= now) memory.delete(key); });
		if (!store) return;
		try {
			for (var i = store.length - 1; i >= 0; i--) {
				var key = store.key(i);
				if (key && key.indexOf('ssn:crowd:support:') === 0 && !(Number(store.getItem(key)) > now)) store.removeItem(key);
			}
		} catch (_) {}
	}
	if (mode !== 'members') { forgetExpired(); setInterval(forgetExpired, 3600000); }
	K.allowCrowdMessage = function (data, envelope, paid) {
		if (envelope !== data && (!SSNSessionStats.isCountable(envelope) || envelope.filtered || envelope.private || envelope.delete)) return false;
		if (!SSNSessionStats.isCountable(data) || data.filtered || data.private || data.delete || SSNSessionStats.isAnonymousSupporter(data)) return false;
		var flags = SSNSessionStats.classify(data), event = flags.event, meta = flags.meta;
		if (arguments.length < 3) paid = SSNSessionStats.supportValue(data, getDonationValueUSD, flags);
		var redemption = event === 'giftredemption' || data.membership === 'gift_recipient' ||
			(data.type === 'twitch' && event === 'new_subscriber' && (data.isGift === true || meta.isGift === true));
		var chat = !event || event === 'chat' || event === 'message';
		var member = !!flags.subs || redemption || (chat && data.membership !== 'gift_giver' && (!!data.membership || meta.subscriber === true));
		if (!paid && !member && !chat) return false;
		if (chat && !paid && !(typeof data.chatmessage === 'string' && data.chatmessage.trim()) && !data.contentimg) return false;
		if (mode === 'members') return member || (paid && !flags.gifted && !!data.membership && data.membership !== 'gift_giver');
		var identity = data.userid != null && data.userid !== '' ? ['id', String(data.userid)] : ['name', data.chatname.trim().toLowerCase()];
		var key = JSON.stringify([String(data.type || '').toLowerCase()].concat(identity)), now = Date.now();
		var until = memory.get(key) || 0;
		if (store) { try { until = Math.max(until, Number(store.getItem(prefix + key)) || 0); } catch (_) {} }
		if (paid) {
			var stamp = Number(data.timestamp);
			if (stamp >= 1e9 && stamp < 1e10) stamp *= 1000;
			var expiry = (stamp >= 1e12 ? Math.min(now, stamp) : now) + visit;
			if (expiry <= now) return false;
			if (expiry > until) {
				until = expiry; memory.set(key, until);
				try { if (store) store.setItem(prefix + key, String(until)); } catch (_) {}
			}
		}
		if (until > now) return true;
		if (until) { memory.delete(key); try { if (store) store.removeItem(prefix + key); } catch (_) {} }
		return mode === 'supporters' && member;
	};
	if (K.demo && mode !== 'members') {
		setTimeout(function () { K.say(K.names[0], 'A gift for the party!', { hasDonation: '$5', donoValue: 5 }); }, 600);
	}
})();
