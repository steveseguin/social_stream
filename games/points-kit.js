/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Shared by the points game displays (predictions, derby, jackpot, crash, slots, duel). These pages show a game the host
// runs: bets, results and payouts are decided and stored by Social Stream Ninja itself, and arrive here as "giveaway_state"
// updates. This script finds the page's own game on that feed and hands each new state to the page. It never decides
// anything and never talks to chat.
(function () {
	'use strict';
	var K = window.SSNArcade, params = K.params, listeners = [], lastEpoch = null, lastRevision = -1, lastGeneration = -1;
	var P = { demo: K.demo, kind: '', id: '', state: null }, root = document.documentElement, seen = { round: '', status: '', at: 0 }, restingSince = Date.now() - 1000;

	function plain(value, max) {
		var t = document.createElement('template');
		t.innerHTML = String(value === undefined || value === null ? '' : value).slice(0, 2000);
		return K.short((t.content.textContent || '').replace(/\s+/g, ' ').trim(), max);
	}
	function whole(value, max) { value = Math.floor(Number(value)); return isFinite(value) && value > 0 ? Math.min(value, max || 1e12) : 0; }
	function person(e) {
		e = e && typeof e === 'object' ? e : {};
		return { id: String(e.id || '').slice(0, 400), name: plain(e.name, 24) || '?', platform: String(e.platform || '').slice(0, 80), img: typeof e.img === 'string' && /^https?:\/\//i.test(e.img) && e.img.length <= 2000 ? e.img : '' };
	}
	// Everything a display reads is copied out here as plain numbers and plain text, whatever arrived.
	function tidy(raw) {
		var c = raw.config || {}, g = raw.game || {}, r = g.result && typeof g.result === 'object' ? g.result : null, pools = {}, n;
		var state = {
			id: P.id, roundId: String(raw.roundId || ''), status: ['draft', 'open', 'locked', 'completed', 'cancelled'].indexOf(raw.status) >= 0 ? raw.status : 'draft',
			open: raw.status === 'open', endsAt: whole(raw.endsAt, 1e14) || null, count: whole(raw.count), ticketCount: whole(raw.ticketCount),
			title: plain(c.title, 160), ticketCost: whole(c.ticketCost, 10000), maxBet: whole(c.maxTickets, 10000), bonus: whole(c.prizePoints), seconds: whole(c.durationSeconds, 86400),
			options: (Array.isArray(c.options) ? c.options : []).slice(0, 6).map(function (o) { return plain(o, 40); }), lanes: whole(c.lanes, 8), rtp: whole(c.rtp, 100), loop: c.loop === true,
			entrants: (Array.isArray(raw.entrants) ? raw.entrants : []).slice(0, 120).map(function (e) { var p = person(e); p.side = e.side ? String(e.side).slice(0, 2) : ''; p.target = whole(e.target, 10000); p.stake = whole(e.stake); p.tickets = whole(e.tickets); p.won = whole(e.won); return p; }),
			winners: (Array.isArray(raw.winners) ? raw.winners : []).slice(0, 20).map(function (w) { var p = person(w); p.points = whole(w.points); return p; }),
			pot: whole(g.pot), pools: pools, result: null, spins: [], staked: whole(g.staked), paid: whole(g.paid), pending: [], results: []
		};
		if (g.pools && typeof g.pools === 'object') for (n = 1; n <= 9; n++) if (g.pools[n]) pools[n] = { stake: whole(g.pools[n].stake), count: whole(g.pools[n].count) };
		if (r) state.result = { side: r.side ? String(r.side).slice(0, 2) : '', label: plain(r.label, 40), order: (Array.isArray(r.order) ? r.order : []).slice(0, 8).map(function (v) { return String(v).slice(0, 2); }), crash: whole(r.crash, 10000), seconds: whole(r.seconds, 600), refunded: r.refunded === true, at: whole(r.at, 1e14) };
		state.spins = (Array.isArray(g.spins) ? g.spins : []).slice(0, 8).map(function (s) { var p = person(s); p.n = whole(s.n); p.stake = whole(s.stake); p.mult = whole(s.mult, 1000); p.payout = whole(s.payout); p.reels = (Array.isArray(s.reels) ? s.reels : []).slice(0, 3).map(function (v) { return whole(v, 5); }); while (p.reels.length < 3) p.reels.push(0); return p; });
		state.pending = (Array.isArray(g.pending) ? g.pending : []).slice(0, 20).map(function (d) { return { n: whole(d.id), from: person(d.from), to: plain(d.to, 24), stake: whole(d.stake), expiresAt: whole(d.expiresAt, 1e14) }; });
		state.results = (Array.isArray(g.results) ? g.results : []).slice(0, 6).map(function (d) { return { n: whole(d.n), a: person(d.a), b: person(d.b), stake: whole(d.stake), winner: d.winner === 'b' ? 'b' : 'a' }; });
		return state;
	}
	function deliver(state) {
		if (state.roundId !== seen.round || state.status !== seen.status) seen = { round: state.roundId, status: state.status, at: Date.now() };
		P.state = state;
		listeners.forEach(function (fn) { fn(state); });
		curtain();
	}
	// A display left in OBS all stream shows nothing while its game is not running: before a round is opened, once a
	// result has had its time on screen, and while a slot machine or duel arena is switched off.
	P.resting = function () {
		var s = P.state, done;
		if (!s || s.status === 'draft') return true;
		if (s.status === 'open') return false;
		if (s.status === 'locked') return P.kind === 'slots' || P.kind === 'duel';
		done = s.status === 'completed' && s.result;
		return Date.now() - (done && s.result.at || seen.at) > (done ? s.result.seconds + 30 : 12) * 1000;
	};
	// True once the page has finished fading out, so a display can stop drawing.
	P.hidden = function () { return restingSince > 0 && Date.now() - restingSince > 700; };
	function curtain() {
		var rest = P.resting();
		if (rest && !restingSince) restingSince = Date.now();
		if (!rest) restingSince = 0;
		if (root.style.opacity !== (rest ? '0' : '1')) root.style.opacity = rest ? '0' : '1';
	}
	root.style.opacity = '0';
	root.style.transition = 'opacity .5s';
	setInterval(curtain, 250);
	function receive(payload) {
		var list = Array.isArray(payload) ? payload.slice(0, 50) : [payload], n, raw;
		for (n = 0; n < list.length; n++) {
			raw = list[n] && list[n].event === 'giveaway_state' && list[n].meta && list[n].meta.giveaway;
			if (!raw || typeof raw !== 'object' || !raw.config || !raw.config.kind || (raw.giveawayId || 'default') !== P.id) continue;
			// The same ordering rules as the giveaway display: never step back to an older round or an older revision.
			if (isFinite(raw.generation)) { if (raw.generation < lastGeneration) continue; lastGeneration = raw.generation; }
			if (raw.epoch !== lastEpoch) { lastEpoch = raw.epoch; lastRevision = -1; }
			if (!(raw.revision > lastRevision)) continue;
			lastRevision = raw.revision;
			if (raw.config.kind === P.kind) deliver(tidy(raw));
			else if (P.state && P.state.status !== 'draft') deliver(tidy({ status: 'draft', roundId: raw.roundId }));
		}
	}
	// fn(state) runs for every new state of this page's game. See the top of each display script for the fields it uses.
	P.onState = function (fn) { listeners.push(fn); if (P.state) fn(P.state); };
	// For demos and tests: hand the page a state as the host would send it (the raw "giveaway" object).
	P.feed = function (raw) { deliver(tidy(Object.assign({ status: 'open', entrants: [], winners: [], config: {}, game: {} }, raw))); };
	// A round face for anyone named in a state, loaded and cached by the arcade kit.
	P.face = function (person) { return K.player('points:' + person.platform + ':' + person.id + ':' + person.name, person.name, person.img); };
	// Seconds until a moment given in host time, never negative.
	P.left = function (at) { return at ? Math.max(0, (at - Date.now()) / 1000) : 0; };
	// kind: which game this page shows. The game's ID is &giveaway=..., or the kind's own name when the host kept the default.
	P.start = function (kind) {
		var session = params.get('session') || params.get('room') || params.get('s'), bridge, stopped = false, socket;
		P.kind = kind;
		P.id = (params.get('giveaway') || kind).slice(0, 64);
		if (K.demo || !session) return;
		bridge = document.createElement('iframe');
		bridge.title = 'SSN points game connection';
		bridge.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-100px;top:-100px';
		bridge.src = 'https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=' + encodeURIComponent(params.get('password') || 'false') + '&solo&view=' + encodeURIComponent(session) + '&novideo&noaudio&label=giveaway&cleanoutput&room=' + encodeURIComponent(session);
		window.addEventListener('message', function (event) { if (event.source !== bridge.contentWindow) return; var data = event.data && event.data.dataReceived; if (data && data.overlayNinja) receive(data.overlayNinja); });
		document.body.appendChild(bridge);
		// An optional relay socket, on the same channels as the giveaway display.
		if (params.has('server') || params.has('server2') || params.has('localserver')) {
			(function connect() {
				var feed = params.has('server2') && !params.get('server'), address;
				try { address = SocialStreamLocalServer.getRelayUrl(params, feed ? 'server2' : 'server', feed ? 'wss://io.socialstream.ninja/extension' : 'wss://io.socialstream.ninja/api'); socket = new WebSocket(address); }
				catch (_) { return; }
				socket.onopen = function () { socket.send(JSON.stringify({ join: session.split(',')[0], out: feed ? 3 : 1, in: feed ? 4 : 2 })); socket.send(JSON.stringify({ action: 'getgiveawaystate' })); };
				socket.onmessage = function (event) { if (typeof event.data !== 'string' || event.data.length > 512000) return; try { receive(JSON.parse(event.data)); } catch (_) {} };
				socket.onerror = function () { socket.close(); };
				socket.onclose = function () { if (!stopped) setTimeout(connect, 3000); };
			})();
			window.addEventListener('beforeunload', function () { stopped = true; if (socket) socket.close(); });
		}
	};
	window.SSNPoints = P;
})();
