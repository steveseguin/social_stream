/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Crowd kit: the shared street behind the themed chat crowds (Monster Mob, Pet Parade, Pixel Heroes, Bot Squad, Moon Walkers).
// Everyone who chats becomes a little character walking along the bottom of the stream with their name over their head.
// The kit keeps the crowd: who is here, where they stand, walking, jumping, meeting, name tags and speech bubbles. A theme
// draws its own characters and adds its own tricks. Chat Crowd is the original and does not use this file.
//
// A theme is one object handed to SSNCrowd.run(theme). Everything on it is optional except a way to draw:
//   draw(ctx, c, gy, X)        paint character c standing at (c.x, gy + c.y), every frame. Or, for costly drawings:
//   box: { w, h, ox, oy }      a picture of the character in the theme's own units, feet at (ox, oy), with
//   paint(g, c, X)             painting it (facing c.dir), and hz(c, X) saying how many times a second it needs
//                              repainting. The kit repaints only a few pictures per frame and copies them every frame.
//                              A character of its own size can carry its own c.box; c.oy lifts its picture (a hover,
//                              a bounce) without repainting it.
//   top(c)                     how far above the ground the top of the head is, in units (name tags sit above it)
//   names: 'recent' or 'off'   fade or hide name tags even in small crowds
//   quietEmpty: true           omit the speech bubble when there are no characters
//   badge(c)                   a few characters shown in gold at the end of the name tag (a level, a count), or ''
//   join(c, msg, X)            a newcomer: choose their look. c.d is the theme's own data for the character.
//   command(c, cmd, msg, X)    a "!word" from chat; return true when the theme has dealt with it
//   chat(c, msg, X)            an ordinary message (the kit already shows their emoji bubble); default is a small hop
//   step(c, dt, X), tick(dt, X) per character and once per frame
//   tip(c, msg, X), land(c, X), clash(win, lose, X), under(ctx, X), over(ctx, X), state(X)
//   gone(c, X)                 a character has left the street for good
//   resize(scale, X)           the street changed width; every x the theme keeps should be multiplied by scale
//   alias: { paw: 'wave' }     other words for the kit's own commands: jump, wave, dance, hug, duel
//   skip: ['duel']             kit commands this theme does not use
//   enter: 'walk'              newcomers walk in from the side instead of dropping in
//   gravity, ground, max, room, demo: ['!jump', ...]
// A character's act is one of: enter, arrive, walk, idle, jump, wave, dance, hug, duel, fly, run, leave, or a theme's own word set
// with X.act(c, word, seconds).
(function () {
	'use strict';
	// Lets a drawing module written for Overlay Studio (the pet rig) load on a game page.
	window.SSO = window.SSO || {};
	var K = window.SSNArcade, C = String.fromCharCode, P = String.fromCodePoint;
	// An emoji anywhere in a message: the first one goes in the speech bubble.
	var EMOJI = new RegExp('(?:[' + C(0x2600) + '-' + C(0x27BF) + ']|[' + C(0xD83C) + '-' + C(0xD83E) + '][' + C(0xDC00) + '-' + C(0xDFFF) + '])' + C(0xFE0F) + '?');
	window.SSNCrowd = {
		run: function (T) {
			var SH = 300, GY = T.ground || 250, G = T.gravity || 1700, room = T.room || 62;
			// A strip along the bottom edge, about a quarter of the height. Drawn in units of 1/300 of the strip's height.
			var st = K.stage({ place: function (ww, wh) { var h = K.clamp(wh * (wh > ww ? 0.19 : 0.31), 150, 520) * K.scale; return { x: 0, y: wh - h - Math.min(T.bottom || 0,Math.max(0,wh-h)), w: ww, h: h, s: h / SH }; } });
			var maxCrowd = Math.round(K.num('max', T.max || 30, 4, 60)), idleMins = K.num('idle', 10, 1, 240);
			var crowd = [], byKey = {}, skip = T.skip || [], alias = T.alias || {}, own = { jump: 1, wave: 1, dance: 1, hug: 1, duel: 1 };
			var X = { K: K, st: st, SH: SH, GY: GY, crowd: crowd, clock: 0, dt: 0.016, duels: 0, hugs: 0, M: null, W: 0 };
			if (K.params.has('chroma')) document.body.classList.add('chroma');

			function free(c) { return c.act === 'walk' || c.act === 'idle'; }
			function moving(c) { return c.act === 'walk' || c.act === 'arrive' || c.act === 'leave' || c.act === 'run' || ((c.act === 'hug' || c.act === 'duel') && !c.met); }
			// Somewhere to stand: of a few random spots, the one with the most room around it, so the crowd spreads out.
			function spot(c) {
				var best = 0, gapBest = -1, n, m, x, gap, o;
				for (n = 0; n < 7; n++) {
					x = K.rand(Math.min(70, st.W * 0.15), Math.max(st.W - 70, st.W * 0.85)); gap = 1e9;
					for (m = 0; m < crowd.length; m++) { o = crowd[m]; if (o !== c) gap = Math.min(gap, Math.abs((o.act === 'walk' ? o.tx : o.x) - x)); }
					if (gap > gapBest) { gapBest = gap; best = x; }
				}
				return best;
			}
			function wander(c) { c.act = 'walk'; c.until = 0; c.tx = spot(c); c.speed = K.rand(38, 70) * (T.pace || 1); }
			function rest(c, wait) { c.act = 'idle'; c.until = 0; c.t = 0; c.wait = wait === undefined ? K.rand(1, 4.5) : wait; }
			function leave(c) {
				if (c.act === 'leave') return;
				if (c.mate) { c.mate.mate = null; if (!free(c.mate)) wander(c.mate); c.mate = null; }
				c.act = 'leave'; c.until = 0; c.then = null; c.tx = c.x < st.W / 2 ? -140 : st.W + 140; c.speed = 110;
			}
			function remove(c) {
				var n = crowd.indexOf(c);
				if (n >= 0) crowd.splice(n, 1);
				if (byKey[c.p.key] === c) delete byKey[c.p.key];
				if (T.gone) T.gone(c, X);
			}
			// How many the street holds: a narrow window holds fewer before they start standing on each other.
			function holds() { return Math.min(maxCrowd, Math.max(5, Math.floor(st.W / room))); }
			// A full street: whoever has been silent longest heads home, until there is room.
			function thin(keep, cap) {
				var n, quiet, guard = 0;
				while (active() > cap && guard++ < 8) {
					for (quiet = -1, n = 0; n < crowd.length; n++) if (crowd[n] !== keep && crowd[n].act !== 'leave' && (quiet < 0 || crowd[n].seen < crowd[quiet].seen)) quiet = n;
					if (quiet < 0) return;
					leave(crowd[quiet]);
				}
			}
			function active() { var n, count = 0; for (n = 0; n < crowd.length; n++) if (crowd[n].act !== 'leave') count++; return count; }
			function add(p, msg) {
				var c, n, going = [];
				thin(null, holds() - 1);
				// Only a few can be on their way out at once; in a rush the earliest to turn for home are simply gone.
				for (n = 0; n < crowd.length; n++) if (crowd[n].act === 'leave') going.push(crowd[n]);
				while (going.length > 6) remove(going.shift());
				c = { p: p, x: 0, y: 0, vy: 0, depth: Math.random(), k: 1, act: 'enter', t: 0, tx: 0, speed: 50, dir: Math.random() < 0.5 ? -1 : 1, step: Math.random() * 6, seen: X.clock, shown: X.clock, wait: 1, until: 0,
					lift: 0, oy: 0, box: null, rowWant: 0, rowTop: 0, tagL: 0, tagR: 0, bubble: null, bubbleAt: -9, squash: 0, mate: null, met: false, lead: false, both: false, done: false, spin: 0, rot: 0, big: 0, duelAt: -99, row: 0, gy: GY, d: {}, cv: null, cvAt: -9, cvK: 0, tag: null, tagKey: '' };
				c.k = 0.8 + c.depth * 0.25;
				if (T.enter === 'walk') { c.x = Math.random() < 0.5 ? -90 : st.W + 90; c.act = 'arrive'; c.tx = spot(c); c.speed = 170 * (T.pace || 1); }
				else { c.x = spot(null); c.y = -SH; }
				// The theme dresses the newcomer before anyone can see or update them.
				if (T.join) T.join(c, msg, X);
				crowd.push(c); byKey[p.key] = c;
				if (window.SSNSound) SSNSound.cue(null, 2500);
				crowd.sort(function (a, b) { return a.depth - b.depth; });
				return c;
			}
			function nearest(c, name) {
				var best = null, n, o, d;
				for (n = 0; n < crowd.length; n++) {
					o = crowd[n];
					if (o === c || !free(o)) continue;
					if (name && o.p.name.toLowerCase().indexOf(name) !== 0) continue;
					d = Math.abs(o.x - c.x);
					if (!best || d < Math.abs(best.x - c.x)) best = o;
				}
				return best;
			}
			// Two characters walk up to each other: for a hug, a duel, or whatever a theme calls it.
			function meet(c, kind, name, partner) {
				var o = partner || nearest(c, String(name || '').replace(/^@/, '')) || (name ? nearest(c, '') : null), mid, gap = T.gap || 34;
				if (!o) return false;
				mid = (c.x + o.x) / 2;
				if (window.SSNSound) SSNSound.cue(kind === "highfive" ? "hi-five" : "bump", 1200);
				c.act = o.act = kind; c.t = o.t = 0; c.until = o.until = 0; c.mate = o; o.mate = c; c.lead = true; o.lead = false;
				c.tx = mid - (c.x < o.x ? 1 : -1) * gap; o.tx = mid + (c.x < o.x ? 1 : -1) * gap; c.speed = o.speed = 190;
				c.met = o.met = c.both = o.both = c.done = o.done = false;
				return true;
			}
			// A theme's own act: it lasts so many seconds and then the character goes back to idling.
			function act(c, word, secs) {
				c.act = word; c.t = 0; c.until = X.clock + secs;
				if (window.SSNSound) {
					var sounds = { dance:"party", flip:"jump", jump:"jump", beep:"robot", scan:"beep", zap:"zap", heart:"twinkle",
						feed:"chomp", roar:"rumble", jet:"jet", float:"jet", warp:"warp", flag:"flag", pass:"bounce", highfive:"hi-five" };
					if (Object.prototype.hasOwnProperty.call(sounds,word)) SSNSound.cue(sounds[word], 1200);
				}
			}
			function emojiOf(text) { var m = EMOJI.exec(text); return m ? m[0] : ''; }
			X.free = free; X.moving = moving; X.spot = spot; X.wander = wander; X.rest = rest; X.leave = leave; X.nearest = nearest; X.meet = meet; X.act = act;
			X.find = function (key) { return byKey[key] || null; };

			K.onChat(function (msg) {
				var c = byKey[msg.player.key], cmd = msg.words.length && msg.text.charAt(0) === '!' ? msg.cmd : '', kit;
				if (!c) { c = add(msg.player, msg); cmd = ''; }
				else {
					// Back before their character had gone: it turns round and stays.
					if (c.act === 'leave') { wander(c); thin(c, holds()); }
					if (c.p !== msg.player) { c.p = msg.player; c.tagKey = ''; }
				}
				c.seen = c.shown = X.clock;
				c.lastChat = msg.receivedAt;
				if (msg.donation) { c.big = 22; if (T.tip) T.tip(c, msg, X); else K.fx.burst(c.x, GY - 150, '#ffd43b', 26, 420); }
				if (T.message) T.message(c,msg,X);
				if (c.act === 'enter' || c.act === 'leave' || c.act === 'fly') return;
				if (cmd && T.command && T.command(c, cmd, msg, X)) return;
				// Still walking in: the theme has had its say (a change of costume, perhaps); tricks wait until they are here.
				if (c.act === 'arrive') return;
				kit = Object.prototype.hasOwnProperty.call(alias, cmd) ? alias[cmd] : cmd;
				if (own[kit] !== 1 || skip.indexOf(kit) >= 0) kit = '';
				if (kit === 'jump' && c.y >= 0 && free(c)) { if (window.SSNSound) SSNSound.cue("jump", 850); c.vy = -(T.jump || 620); c.act = 'jump'; return; }
				if (kit === 'wave' && free(c)) { c.act = 'wave'; c.t = 0; return; }
				if (kit === 'dance' && free(c)) { if (window.SSNSound) SSNSound.cue("party", 1500); c.act = 'dance'; c.t = 0; return; }
				if (kit === 'hug' && free(c)) { meet(c, 'hug', msg.arg); return; }
				if (kit === 'duel' && free(c)) { if (X.clock - c.duelAt > 15 && meet(c, 'duel', msg.arg)) c.duelAt = X.clock; return; }
				if (cmd) return;
				// Ordinary chat: a speech bubble with their first emoji, or just dots, and whatever the theme does about it.
				c.bubble = emojiOf(msg.text); c.bubbleAt = X.clock;
				if (T.chat) T.chat(c, msg, X);
				else if (c.y >= 0 && free(c)) c.vy = -260;
			});

			function update(dt) {
				var n, c, o, d, win, lose, idleBefore = performance.now() - idleMins * 60000;
				X.clock += dt; X.dt = dt;
				// The street changed width: everyone keeps their place along it.
				if (st.W !== X.W) {
					if (X.W > 0) { d = st.W / X.W; for (n = 0; n < crowd.length; n++) { crowd[n].x *= d; crowd[n].tx *= d; } if (T.resize) T.resize(d, X); }
					X.W = st.W;
				}
				for (n = crowd.length - 1; n >= 0; n--) {
					c = crowd[n]; c.t += dt;
					if (!K.demo && free(c) && c.lastChat <= idleBefore) leave(c);
					if (c.squash > 0) c.squash = Math.max(0, c.squash - dt * 5);
					if (c.big > 0) c.big -= dt;
					// Gravity for anyone off the ground.
					if (c.y < 0 || c.vy < 0) {
						c.vy += G * dt; c.y += c.vy * dt;
						if (c.act === 'fly') c.rot += c.spin * dt;
						if (c.y >= 0) {
							c.y = 0; c.squash = Math.min(1, Math.abs(c.vy) / 700); c.vy = 0; c.rot = 0;
							if (c.act === 'enter' || c.act === 'jump' || c.act === 'fly') {
								if (T.land) T.land(c, X); else K.fx.spark(c.x, GY, '#ffffff', 6, 160, 4, 0.35);
								rest(c, K.rand(0.4, 1.4));
							}
						}
					}
					if (moving(c)) {
						d = c.tx - c.x;
						if (Math.abs(d) < c.speed * c.k * dt + 1) {
							c.x = c.tx;
							if (c.act === 'walk' || c.act === 'arrive') rest(c);
							else if (c.act === 'leave') { remove(c); continue; }
							else if (c.act === 'run') { if (c.then) { d = c.then; c.then = null; d(c, X); } else rest(c, 0.6); }
							else { c.met = true; c.t = 0; }
						} else {
							c.dir = d > 0 ? 1 : -1; c.moved = c.speed * c.k * dt; c.x += c.dir * c.moved; c.step += dt * c.speed * 0.11;
							// A newcomer walking in can be talked to once it is on the street.
							if (c.act === 'arrive' && c.x > 40 && c.x < st.W - 40) c.act = 'walk';
						}
					} else if (c.act === 'idle') {
						if (c.t > (c.wait || 2)) wander(c);
					} else if (c.act === 'wave') { if (c.t > 2.2) rest(c, 1); }
					else if (c.act === 'dance') { if (c.t > 4.5) rest(c, 1); }
					else if (c.until && X.clock >= c.until) rest(c, 1);
					if ((c.act === 'hug' || c.act === 'duel') && c.lead && c.met && c.mate && c.mate.met) {
						o = c.mate;
						if (!c.both) { c.both = o.both = true; c.t = o.t = 0; }
						c.dir = o.x > c.x ? 1 : -1; o.dir = -c.dir;
						if (c.act === 'hug') {
							if (!c.done) { c.done = true; X.hugs++; K.fx.pop(C(0x2764), (c.x + o.x) / 2, GY - (T.heart || 150), '#ff8fab', 46); c.shown = o.shown = X.clock; }
							if (c.t > 1.7) { c.done = c.both = o.both = false; c.mate = o.mate = null; wander(c); wander(o); }
						} else if (c.t > (T.windup || 0.35)) {
							// The clash: one of the two is sent flying, the other takes a bow.
							win = Math.random() < 0.5 ? c : o; lose = win === c ? o : c;
							X.duels++;
							K.fx.spark((c.x + o.x) / 2, GY - 80, '#ffe066', 26, 480, 6, 0.6);
							K.shake(st, 6);
							lose.act = 'fly'; lose.vy = -820 * Math.sqrt(G / 1700); lose.y = -1; lose.spin = (lose.x < win.x ? -1 : 1) * 11; lose.tx = K.clamp(lose.x + (lose.x < win.x ? -1 : 1) * 160, 40, st.W - 40);
							win.act = 'jump'; win.vy = -480 * Math.sqrt(G / 1700); win.y = -1; win.shown = lose.shown = X.clock;
							K.fx.pop(C(0x2605), win.x, GY - 170, '#ffd43b', 48);
							K.award(win.p, 1, true);
							c.both = o.both = false; c.mate = o.mate = null;
							if (T.clash) T.clash(win, lose, X);
						}
					}
					if (c.act === 'fly') c.x = K.approach(c.x, c.tx, 3, dt);
					if (T.step) T.step(c, dt, X);
					c.moved = 0;
				}
				if (T.tick) T.tick(dt, X);
				K.fx.update(dt);
			}
			// Sends a character running to a place, then calls then(c, X). Used by themes for fetching, attacking and so on.
			X.run = function (c, x, speed, then) { c.act = 'run'; c.until = 0; c.tx = K.clamp(x, 30, st.W - 30); c.speed = speed; c.then = then || null; };

			// ---- Drawing ----
			// A device-size picture copied to whole pixels, centred on a point given in units.
			function put(ctx, cv, cx, cy) {
				var M = X.M;
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				ctx.drawImage(cv, Math.round(M.a * cx + M.e - cv.width / 2), Math.round(M.d * cy + M.f - cv.height / 2));
				ctx.setTransform(M.a, 0, 0, M.d, M.e, M.f);
			}
			X.put = put;
			// Cached pictures: the few most overdue are repainted each frame; a newcomer is always painted at once.
			function refresh() {
				var B, budget = Math.max(2, Math.round((T.budget || 3) * K.q)), due = [], n, c, hz, w, s;
				for (n = 0; n < crowd.length; n++) {
					c = crowd[n]; s = c.k * st.k;
					if (!c.cv) { c.cv = document.createElement('canvas'); c.cvK = 0; c.cvAt = -9; }
					// Never painted: at once. Painted for another size (the window or the picture quality changed): soon, a few
					// per frame like any other, and the old picture is stretched to fit until its turn comes.
					if (c.cvAt < 0) { due.push([1e9, c]); budget++; continue; }
					if (c.cvK !== s) { due.push([1e6, c]); continue; }
					hz = T.hz ? T.hz(c, X) : 12;
					if (hz > 0 && (X.clock - c.cvAt) * hz >= 1) due.push([(X.clock - c.cvAt) * hz, c]);
				}
				due.sort(function (a, b) { return b[0] - a[0]; });
				for (n = 0; n < due.length && n < budget; n++) {
					c = due[n][1]; s = c.k * st.k; B = c.box || T.box;
					if (c.cvK !== s) { c.cv.width = Math.max(1, Math.ceil(B.w * s)); c.cv.height = Math.max(1, Math.ceil(B.h * s)); c.cvK = s; }
					w = c.cv.getContext('2d');
					w.setTransform(1, 0, 0, 1, 0, 0); w.clearRect(0, 0, c.cv.width, c.cv.height); w.setTransform(s, 0, 0, s, 0, 0);
					c.cvAt = X.clock;
					// A theme that trips over one character must not stop the street.
					try { T.paint(w, c, X); } catch (_) {}
				}
			}
			function drawCached(ctx, c, gy) {
				var B = c.box || T.box, k = c.k, grow = c.big > 0 ? 1 + 0.35 * K.clamp(c.big, 0, 1) : 1, sq = c.squash, sy = 1 - sq * 0.22 + (c.vy < 0 ? 0.08 : 0), sx = 1 + sq * 0.2 - (c.vy < 0 ? 0.05 : 0);
				var far = Math.max(0.2, 1 + (c.y + c.oy) / 600), wide = typeof T.shadow === 'function' ? T.shadow(c, X) : T.shadow || 40;
				if (!T.ownShadow) K.shadow(ctx, c.x, gy + 4, wide * k * far, 10 * k * far, 0.42);
				if (c.big > 0) K.glow(ctx, c.x, gy - 70 * k + c.y, 120 * k, '#ffd43b', 0.45 * K.clamp(c.big, 0, 1), true);
				if (!c.cv || c.cvAt < 0) return;
				gy += c.oy * k;
				if (grow === 1 && !sq && !c.rot && c.vy >= 0 && c.cvK === k * st.k) { put(ctx, c.cv, c.x + (B.w / 2 - B.ox) * k, gy + c.y + (B.h / 2 - B.oy) * k); return; }
				ctx.save();
				ctx.translate(c.x, gy + c.y); ctx.scale(grow * sx, grow * sy);
				if (c.rot) { ctx.translate(0, -B.oy * k * 0.4); ctx.rotate(c.rot); ctx.translate(0, B.oy * k * 0.4); }
				ctx.drawImage(c.cv, -B.ox * k, -B.oy * k, B.w * k, B.h * k);
				ctx.restore();
			}
			// The name over a character's head: their picture and name on a dark pill, painted once and copied.
			function tagOf(c) {
				var p = c.p, k = st.k, badge = T.badge ? String(T.badge(c, X) || '').slice(0, 6) : '', key = p.name + '|' + k + '|' + (p.member ? 1 : 0) + '|' + badge, name, w, g, h = 30, bw = 0;
				if (c.tag && c.tagKey === key && c.tagPhoto === p.photo) return c.tag;
				c.tagPhoto = p.photo;
				name = (K.crowdName || K.short)(p.name, 14);
				g = st.ctx; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = K.font(17, 800); w = Math.ceil(g.measureText(name).width) + 30 + 14;
				if (badge) { g.font = K.font(15, 900); bw = Math.ceil(g.measureText(badge).width) + 8; w += bw; }
				g.restore();
				if (!c.tag) c.tag = document.createElement('canvas');
				c.tag.width = Math.ceil((w + 4) * k); c.tag.height = Math.ceil((h + 4) * k); c.tagKey = key;
				g = c.tag.getContext('2d'); g.setTransform(k, 0, 0, k, 2 * k, 2 * k);
				K.rr(g, 0, 0, w, h, h / 2); g.fillStyle = 'rgba(12,16,28,.86)'; g.fill();
				g.lineWidth = 1.5; g.strokeStyle = p.member ? 'rgba(255,212,59,.9)' : 'rgba(255,255,255,.2)'; g.stroke();
				var platform=c.d.platform;
				if (T.platformIcon && /^[a-z0-9_-]+$/.test(platform)) {
					if (!c.d.platformImg) {
						var img=new Image(); c.d.platformImg=img;
						img.onload=function () { c.tagKey=''; };
						img.src='../sources/images/'+platform+'.png';
					}
					if (c.d.platformImg.naturalWidth) g.drawImage(c.d.platformImg,4,4,h-8,h-8);
					else K.face(g,p,h/2,h/2,h/2-2);
				} else K.face(g, p, h / 2, h / 2, h / 2 - 2);
				g.font = K.font(17, 800); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = T.tagColor || (p.member ? '#ffe066' : '#fff'); g.fillText(name, h + 1, h / 2 + 1);
				if (badge) { g.font = K.font(15, 900); g.textAlign = 'right'; g.fillStyle = '#ffd43b'; g.fillText(badge, w - 10, h / 2 + 1); }
				return c.tag;
			}
			function drawTag(ctx, c) {
				var age = X.clock - c.shown, few = T.names !== 'recent' && crowd.length <= 14, top, s, bw, a, k = c.k, y, tag, half;
				// Nothing for a character that is still off the street or dropping in from above it.
				if (hidden(c)) return;
				top = (T.top ? T.top(c, X) : 130) * k * (c.big > 0 ? 1 + 0.35 * K.clamp(c.big, 0, 1) : 1);
				c.lift = K.approach(c.lift, c.rowWant * 27, 9, X.dt);
				y = c.gy + c.y + c.oy * k - top - 22 - c.lift;
				if (T.names !== 'off' && (few || age < 6)) {
					ctx.globalAlpha = few ? 1 : K.clamp(6 - age, 0, 1);
					tag = tagOf(c); half = tag.width / st.k / 2 + 3;
					// Near the top of the strip a stack of tags is pushed down as a whole, so its rows stay apart.
					put(ctx, tag, K.clamp(c.x, half, Math.max(half, st.W - half)), Math.max(18 + c.rowTop * 27 - c.lift, y));
					ctx.globalAlpha = 1;
				}
				// A speech bubble: their emoji, or three dots.
				age = X.clock - c.bubbleAt;
				if (T.bubbles !== false && age < 2.4 && c.act !== 'fly') {
					s = K.back(age / 0.25) * K.clamp((2.4 - age) / 0.3, 0, 1) * k * 1.15;
					bw = 62 * s;
					// Bubbles of tags stacked in rows go to alternate sides, so two in a pile do not cover each other.
					a = c.rowWant % 2 ? -1 : 1;
					ctx.save(); ctx.translate(K.clamp(c.x + a * 46 * k, 34 * k, Math.max(34 * k, st.W - 34 * k)), Math.max(40, y - 34 * k));
					ctx.beginPath(); ctx.moveTo(-14 * s * a, 14 * s); ctx.lineTo(-24 * s * a, 36 * s); ctx.lineTo(2 * s * a, 20 * s); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
					K.rr(ctx, -bw / 2, -24 * s, bw, 46 * s, 20 * s); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3 * s; ctx.strokeStyle = 'rgba(10,14,24,.5)'; ctx.stroke();
					if (c.bubble) ctx.drawImage(emoji(c.bubble), -19 * s, -20 * s, 38 * s, 38 * s);
					else for (a = 0; a < 3; a++) { ctx.beginPath(); ctx.arc((a - 1) * 15 * s, -1 * s + Math.sin(X.clock * 9 - a) * 3 * s, 5 * s, 0, 6.2832); ctx.fillStyle = '#39445c'; ctx.fill(); }
					ctx.restore();
				}
			}
			// Name tags that would overlap are stacked: walking left to right, each takes the lowest of three rows that is
			// free, and glides to it as the crowd shuffles about.
			function hidden(c) { return c.x < 10 || c.x > st.W - 10 || (c.act === 'enter' && c.y < -60); }
			function stackTags() {
				if (T.names === 'off') return;
				var few = T.names !== 'recent' && crowd.length <= 14, list = [], ends = [-1e9, -1e9, -1e9], n, m, c, o, w, x0, r, best;
				for (n = 0; n < crowd.length; n++) { c = crowd[n]; if (!hidden(c) && (few || X.clock - c.shown < 6)) list.push(c); }
				list.sort(function (a, b) { return a.x - b.x; });
				for (n = 0; n < list.length; n++) {
					c = list[n]; w = c.tag ? c.tag.width / st.k : 110; x0 = K.clamp(c.x, w / 2 + 3, Math.max(w / 2 + 3, st.W - w / 2 - 3)) - w / 2;
					for (r = 0, best = 0; r < 3; r++) { if (ends[r] + 4 <= x0) { best = r; break; } if (ends[r] < ends[best]) best = r; }
					ends[best] = x0 + w; c.rowWant = c.rowTop = best; c.tagL = x0; c.tagR = x0 + w;
				}
				// The highest row among the tags each one overlaps.
				for (n = 0; n < list.length; n++) {
					c = list[n];
					for (m = n + 1; m < list.length; m++) { o = list[m]; if (o.tagL < c.tagR + 4 && c.tagL < o.tagR + 4) { if (o.rowWant > c.rowTop) c.rowTop = o.rowWant; if (c.rowWant > o.rowTop) o.rowTop = c.rowWant; } }
				}
			}
			// A theme that draws its characters itself. If it trips over one, the canvas is put back as it was and the
			// street carries on.
			function drawDirect(ctx, c) {
				ctx.save();
				try { T.draw(ctx, c, c.gy, X); } catch (_) { ctx.setTransform(X.M.a, 0, 0, X.M.d, X.M.e, X.M.f); }
				ctx.restore();
				ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
			}
			function emoji(ch) {
				return K.sprite('crowdemoji:' + ch, 72, 72, function (g) { g.font = '52px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 36, 40); });
			}
			X.emoji = emoji;
			function draw() {
				var ctx = K.begin(st), n, c, M = ctx.getTransform ? ctx.getTransform() : null;
				X.M = M || { a: st.k, d: st.k, e: 0, f: 0 };
				if (T.under) T.under(ctx, X);
				if (T.box) refresh();
				for (n = 0; n < crowd.length; n++) {
					c = crowd[n]; c.gy = GY - (1 - c.depth) * 16 - (T.groundOffset ? T.groundOffset(c) : 0);
					if (T.box) drawCached(ctx, c, c.gy); else drawDirect(ctx, c);
				}
				if (T.over) T.over(ctx, X);
				stackTags();
				for (n = 0; n < crowd.length; n++) drawTag(ctx, crowd[n]);
				if (!T.quietEmpty && !crowd.length) K.bubble(ctx, st.W / 2, GY - 20, 0.9, X.clock);
				K.fx.draw(ctx);
			}

			if (K.demo) {
				K.every(function () {
					var name = K.pick(K.names), roll = Math.random(), words = T.demo || ['!jump', '!wave', '!dance', '!hug', '!duel'];
					K.say(name, roll < 0.5 ? K.pick(words) : K.pick(['hello!', 'lol ' + P(0x1F602), 'gg ' + P(0x1F525), 'hi ' + P(0x1F44B), 'nice', C(0x2764) + C(0xFE0F), 'what a play ' + P(0x1F389)]), K.hash(name) < 0.25 ? {} : { membership: '' });
				}, 250, 900);
				K.every(function () { if (X.clock > 4) K.say(K.pick(K.names), 'for the stream!', { hasDonation: '$5.00', donoValue: 5 }); }, 12000, 18000);
			}
			K.loop(update, draw);
			K.start();
			return {
				state: function () {
					var s = { crowd: crowd.filter(function (c) { return c.act !== 'leave'; }).length, names: crowd.map(function (c) { return c.p.name; }), acts: crowd.map(function (c) { return c.act; }), duels: X.duels, hugs: X.hugs }, more = T.state ? T.state(X) : null, k;
					if (more) for (k in more) if (Object.prototype.hasOwnProperty.call(more, k)) s[k] = more[k];
					return s;
				}
			};
		}
	};
})();
