/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 */
(function () {
	'use strict';
	var K = window.SSNArcade, art = window.SSNPalArt, cast = art.cast, roster = Object.keys(cast);
	var theme=K.word('theme',''), consoleTheme=theme==='nes' || theme==='n64' || theme==='crossover';
	var poly = theme === 'poly64' && window.SSNPoly64;
	var adventure=consoleTheme && window.SSNPalAdventure(K,theme,function () { return cast; });
	var show=adventure && adventure.show;
	if (adventure) {
		cast=SSNConsolePals.catalog(theme); roster=Object.keys(cast);
		K.crowdReward=adventure.rewardKind;
	}
	var street = K.word('street','clear'), names = K.word('names','auto'), looks = new Map();
	var flights = [], partyAt = -60, nextPlay = 13, passes = 0, hearts = 0, cheers = 0;
	var sprites = consoleTheme ? '' : K.params.get('sprites'), pack=consoleTheme && K.params.get('palpack'), pending = !!(sprites || pack), packReady=false;
	var owns = function (obj, key) { return Object.prototype.hasOwnProperty.call(obj,key); };
	var allow = K.allowCrowdMessage;

	// Apply the walking crowd's supporter settings before giving a viewer a character.
	K.allowCrowdMessage = function (m, envelope, gift) {
		function visible(row) {
			return SSNSessionStats.isCountable(row) && !row.private && !row.filtered && !row.delete;
		}
		if (!visible(m) || !visible(envelope) || SSNSessionStats.isAnonymousSupporter(m)) return false;
		// Some reward redemptions put a points cost in the donation display field.
		if (!gift && m.hasDonation && !SSNSessionStats.classify(m).label) return false;
		if (allow) return allow(m,envelope,gift);
		if (adventure && (!K.membersOnly || m.membership || gift) && adventure.rewardKind(m,gift)) return true;
		if (K.membersOnly && !m.membership && !gift && !m.hasDonation) return false;
		return gift || m.hasDonation || ((!m.event || m.event === 'chat' || m.event === 'message') &&
			((typeof m.chatmessage === 'string' && m.chatmessage.trim()) || m.contentimg));
	};
	if (pack) SSNConsolePals.loadPack(pack).then(function (result) {
		cast=SSNConsolePals.catalog(theme,result.pack,result.root);
		roster=Object.keys(cast); pending=false; packReady=true;
		if (K.demo && result.pack && Array.isArray(result.pack[theme])) {
			var added=result.pack[theme].map(function (item) { return item && item.id; }).filter(function (id) { return cast[id]; });
			if (show && castPreset) added=window.SSNPalCastSelection(cast,roster,castPreset,favoriteIds);
			added.slice(0,K.names.length).forEach(function (name,i) { K.say(K.names[i],'!avatar '+name); });
		}
	},function () { pending=false; });
	if (sprites) art.loadPack(sprites,function () {
		pending = false;
		roster = Object.keys(cast);
	});

	var groupedCast, gameLists, castPreset=K.word('palcast',''), favoriteIds=(K.params.get('palfavorites')||'').toLowerCase().split(/[\s,]+/);
	var autoGroup=castPreset+(castPreset==='favorites'?':'+favoriteIds.join(','):'');
	function pick(c,X) {
		if (theme==='crossover') {
			if (groupedCast!==cast) {
				var byGame=new Map();
				var pool=window.SSNPalCastSelection(cast,roster,castPreset,favoriteIds);
				pool.forEach(function (id) {
					var game=cast[id].game || 'Other';
					if (!byGame.has(game)) byGame.set(game,[]);
					byGame.get(game).push(id);
				});
				groupedCast=cast; gameLists=Array.from(byGame.values());
			}
			var available=new Set(X.crowd.map(function (o) { return o.d.look.name; }));
			var first=Math.floor(K.hash(c.p.key)*gameLists.length);
			for (var j=0; j<gameLists.length; j++) {
				var group=gameLists[(first+j)%gameLists.length], at=Math.floor(K.hash('pal:'+c.p.key)*group.length);
				for (var k=0; k<group.length; k++) {
					var id=group[(at+k)%group.length];
					if (!available.has(id)) return id;
				}
			}
			return K.pick(gameLists[first]);
		}
		var start = Math.floor(K.hash(c.p.key) * roster.length);
		var used = new Set(X.crowd.map(function (o) { return o.d.look.name; }));
		for (var i = 0; i < roster.length; i++) {
			var name = roster[(start + i) % roster.length];
			if (!used.has(name)) return name;
		}
		return K.pick(roster);
	}
	function join(c,msg,X) {
		var look = looks.get(c.p.key) || (adventure && adventure.read(c.p.key));
		if (show && look && look.autoGroup!==undefined && look.autoGroup!==autoGroup) { look.name=pick(c,X); look.autoGroup=autoGroup; if (pending) look.pickFromPack=true; }
		if (!look || !look.name) {
			look = { name:pick(c,X), color:'', hat:'', sparkle:false };
			if (show) look.autoGroup=autoGroup;
			if (pack && pending) look.pickFromPack=true;
		}
		// Keep progress and the chosen character if a pack is slow or unavailable.
		if (look.preferred && cast[look.preferred]) {
			look.name=look.preferred;
			delete look.preferred;
		}
		if (!cast[look.name]) {
			look.preferred=look.preferred || look.name;
			look.name=pick(c,X);
		}
		looks.delete(c.p.key);
		looks.set(c.p.key,look);
		if (looks.size > 2000) looks.delete(looks.keys().next().value);
		c.k = 1;
		c.d = { look:look, frames:{}, phase:K.hash(c.p.key)*6.28, crown:0, music:0, wave:-9, toss:-9, flip:-9, changed:-9 };
		if (adventure) { c.d.requested=pending && look.preferred; adventure.join(c,msg); }
		if (poly) { c.d.yaw=c.dir*.36; c.d.spinAt=-9; }
		// Start within the strip. Remember an action typed as the first line until the feet touch down.
		X.rest(c,1.1);
		c.y = -125;
		if (msg.text.charAt(0) === '!' && (!adventure || adventure.can(msg))) {
			if (!costume(c,msg.cmd,msg,X)) c.d.first = msg;
		}
		if (show) show.join(c,msg,X);
	}
	function avatarId(name) {
		if (cast[name]) return name;
		if (adventure) return roster.find(function (id) { return cast[id].alias===name; });
	}
	function costume(c,cmd,msg,X) {
		var d = c.d, look = d.look, arg = msg.arg;
		if (/^(avatar|char|character|skin|be)$/.test(cmd)) {
			var choice = '', color = '', unknown = '';
			if (theme==='crossover' && msg.words.length===2 && cast[arg]) {
				// The picker copies exact pack IDs, which may differ only by '-' or '_'.
				choice=arg;
			} else if (theme==='crossover' && arg) {
				var whole=msg.words.slice(1).join('').toLowerCase().replace(/[^a-z0-9]/g,'');
				choice=avatarId(whole) || roster.find(function (id) {
					return cast[id].label.toLowerCase().replace(/[^a-z0-9]/g,'')===whole;
				}) || '';
			}
			msg.words.slice(1,4).forEach(function (s) {
				var id=avatarId(s);
				if (id && !choice) choice = id;
				else if (id && theme!=='crossover') choice=id;
				else if (owns(art.colors,s)) color = s;
				else if (s === 'random') choice = pick(c,X);
				else unknown = s;
			});
			d.requested = pending && !choice ? unknown : '';
			if (!arg) choice = pick(c,X);
			if (!choice && !color) return true;
			if (choice) { if (show) delete look.autoGroup; look.name = choice; delete look.preferred; delete look.pickFromPack; }
			look.color = color;
		} else if (/^colou?r$/.test(cmd)) {
			if (arg !== 'reset' && arg !== 'off' && !owns(art.colors,arg)) return true;
			look.color = owns(art.colors,arg) ? arg : '';
		} else if (cmd === 'hat') {
			if (arg && arg !== 'off' && !owns(art.hats,arg)) return true;
			look.hat = arg === 'off' ? '' : arg;
		} else if (cmd === 'sparkle') {
			look.sparkle = arg === 'on' || (arg !== 'off' && !look.sparkle);
		} else return false;
		if (adventure) adventure.save(c);
		if (X.clock - d.changed > 0.6) {
			K.fx.spark(c.x,c.gy + c.y - 46,tint(c),12,170,5,0.45);
			d.changed = X.clock;
		}
		return true;
	}
	function tint(c) {
		var look = c.d.look;
		return art.colors[look.color || cast[look.name].color][2];
	}
	function present(c) { return !c.gone && c.act !== 'leave' && c.act !== 'enter' && c.act !== 'fly'; }
	function partner(c,msg,X) {
		var q = msg.words.slice(1).join(' ').replace(/^@/,''), best, nearest = Infinity;
		X.crowd.forEach(function (o) {
			if (o === c || !present(o)) return;
			var name = o.p.name.toLowerCase(), distance = Math.abs(o.x-c.x);
			if (q && name.indexOf(q) !== 0) return;
			if (name === q) distance -= X.st.W;
			if (distance < nearest) { nearest = distance; best = o; }
		});
		return best;
	}
	// Follow the recipient's position while the ball is in the air. Returns can go to a third player.
	function toss(c,o,kind,X,returns) {
		if (!o || flights.length >= 14) return;
		c.dir = o.x < c.x ? -1 : 1;
		c.d.toss = X.clock;
		flights.push({ from:c, to:o, x:c.x, y:c.gy + c.y + c.oy - 44, t:0, kind:kind, returns:returns,
			duration:0.62 + Math.min(0.9,Math.abs(c.x-o.x)/960) });
	}
	function play(dt,X) {
		if (adventure) adventure.tick(dt,X);
		for (var i = flights.length - 1; i >= 0; i--) {
			var f = flights[i], o = f.to;
			f.t += dt / f.duration;
			if (!present(o)) { flights.splice(i,1); continue; }
			if (f.t < 1) continue;
			flights.splice(i,1);
			o.shown = X.clock;
			if (X.free(o) && o.y >= 0) o.vy = -335;
			if (f.kind === 'heart') {
				hearts++;
				K.fx.pop('\u2665',o.x,o.gy-114,'#ff78a1',42);
				o.d.wave = X.clock;
			} else {
				passes++;
				K.fx.spark(o.x,o.gy-50,tint(o),7,120,4,0.36);
				var next = X.crowd.filter(function (b) { return b !== o && b !== f.from && present(b); });
				if (f.returns) toss(o,next.length ? K.pick(next) : present(f.from) && f.from,'ball',X,f.returns-1);
			}
		}
		if (X.clock > nextPlay && X.crowd.length > 1 && !K.params.has('noauto')) {
			nextPlay = X.clock + K.rand(18,36);
			var free = X.crowd.filter(X.free), a = K.pick(free);
			if (a) toss(a,X.nearest(a,''),Math.random() < 0.5 ? 'heart' : 'ball',X,2);
		}
	}
	function party(c,X) {
		partyAt = X.clock;
		X.crowd.forEach(function (o) {
			o.d.music = X.clock + Math.abs(c.x-o.x)/X.st.W * 1.3 + 0.01;
			o.d.jumped = false;
		});
	}
	function command(c,cmd,msg,X) {
		var d = c.d;
		if (adventure && !adventure.can(msg)) return true;
		if (costume(c,cmd,msg,X)) return true;
		if (c.act === 'idle' && c.y < 0) { d.first = msg; return true; }
		if (adventure) {
			if (cmd==='challenge' || cmd==='fight') cmd='duel';
			if (adventure.handle(c,cmd,msg,X,partner)) return true;
		}
		if (poly && !cast[d.look.name].url && cmd==='spin') {
			if (X.clock-d.spinAt>1.2) { d.spinAt=X.clock; d.spinDir=c.dir; }
		} else if (poly && !cast[d.look.name].url && cmd==='pose' && X.free(c)) {
			X.act(c,'pose',2.5);
			K.fx.spark(c.x,c.gy-68,tint(c),10,125,5,.42);
		} else if (cmd === 'party') {
			if (X.clock - partyAt >= 30) party(c,X);
		} else if (cmd === 'heart' || cmd === 'love' || cmd === 'pass') {
			if (X.clock - d.toss >= 2) toss(c,partner(c,msg,X),cmd === 'pass' ? 'ball' : 'heart',X,3);
		} else if (cmd === 'wave' || cmd === 'hi') {
			d.wave = X.clock;
		} else if (X.free(c) || c.act === 'nap' || c.act === 'dance') {
			if (cmd === 'flip' || cmd === 'jump' || cmd === 'hop') {
				if (c.y >= 0) {
					c.act = 'jump'; c.vy = -575; c.until = 0;
					if (window.SSNSound) SSNSound.cue("jump", 900);
					if (cmd === 'flip') d.flip = X.clock;
				}
			} else if (cmd === 'dance') {
				X.act(c,'dance',4.5);
				if (X.clock - partyAt >= 10 && X.crowd.filter(function (o) { return o.act === 'dance'; }).length >= 3) party(c,X);
			} else if (cmd === 'nap' || cmd === 'sleep') X.act(c,'nap',8);
			else if (cmd === 'left' || cmd === 'right') X.run(c,c.x + (cmd === 'left' ? -220 : 220),245);
			else if (cmd === 'stop') X.rest(c,5);
			else if (cmd === 'hug' || cmd === 'duel' || cmd === 'highfive') {
				var other = partner(c,msg,X);
				if (!other || !X.free(other)) return true;
				if (cmd === 'duel' && X.clock - c.duelAt < 15) return true;
				if (cmd === 'highfive') {
					var side = c.x < other.x ? -1 : 1;
					X.run(c,other.x + 56 * side,Math.max(350, Math.abs(c.x-other.x)/2),function () {
						if (X.free(other) && Math.abs(c.x-other.x) <= 75) {
							c.dir = -side; other.dir = side;
							c.vy = other.vy = -365; d.wave = other.d.wave = X.clock;
							K.fx.spark((c.x+other.x)/2,c.gy-103,'#ffdd56',18,200,6,0.55);
						}
						X.rest(c,1);
					});
					X.rest(other,3);
				} else if (X.meet(c,cmd,null,other) && cmd === 'duel') c.duelAt = X.clock;
			}
		}
		return true;
	}
	function chat(c,msg,X) {
		if (!msg.text || msg.text.charAt(0) === '!') c.bubbleAt = -9;
		else if (c.y >= 0 && X.free(c)) c.vy = -260;
	}
	function tip(c,msg,X) {
		if (window.SSNSound) SSNSound.cue("starlight", 1600);
		var d = c.d;
		if (adventure) { c.big=0; return; }
		cheers++;
		d.crownAt = X.clock;
		d.crown = X.clock + 15;
		c.big = 0;
		party(c,X);
		K.fx.burst(c.x,c.gy - 88,'#ffdc53',22,225);
	}
	function step(c,dt,X) {
		var d = c.d, sprite = cast[d.look.name], body = sprite.body, time = X.clock;
		if (d.requested && !pending) {
			var restored=avatarId(d.requested);
			if (restored) { if (show) delete d.look.autoGroup; d.look.name = restored; delete d.look.preferred; delete d.look.pickFromPack; if (adventure) adventure.save(c); }
			d.requested = '';
		}
		if (packReady && d.look.pickFromPack) {
			d.look.name=pick(c,X); delete d.look.pickFromPack; adventure.save(c);
		}
		if (d.first && X.free(c) && c.y >= 0) { command(c,d.first.cmd,d.first,X); d.first = null; }
		var music = d.music && time >= d.music && time - d.music < 4;
		d.dance = c.act === 'dance' || music;
		if (music && !d.jumped && X.free(c) && c.y >= 0) { d.jumped = true; c.vy = -380; }
		if (poly) {
			var turn=X.moving(c) || c.mate ? .86 : .36;
			d.yaw=K.approach(d.yaw,c.dir*turn,12,dt);
		}
		if (adventure) adventure.step(c,X);
		if (d.dance) c.oy = -Math.abs(Math.sin(time*8))*12;
		else if (body === 'hover' || body === 'float' || body === 'wings') c.oy = -17 - Math.sin(time*3+d.phase)*8;
		else if (body === 'hop' && X.moving(c)) c.oy = -Math.abs(Math.sin(c.step))*17;
		else c.oy = 0;
		if (show) {
			if (d.photoId!==d.look.name) { show.record(c); d.photoId=d.look.name; }
			show.place(c,X);
		}
		if (d.look.sparkle && !K.calm && time - (d.sparkAt || 0) > 0.16) {
			d.sparkAt = time;
			K.fx.spark(c.x-c.dir*23,c.gy+c.y+c.oy-22,tint(c),2,62,3,0.42);
		}
	}

	// A shallow, faceted platform fits under the walkers without filling the OBS scene.
	function platform(g,X) {
		var y = X.GY-22, neon = street === 'neon';
		var turf = neon ? ['#4d397e','#332969','#584095'] : ['#75bd48','#539c42','#a3d840'];
		var front = neon ? ['#291e50','#423672'] : ['#944623','#c87635'];
		function face(x1,y1,x2,y2,x3,y3,color) {
			g.fillStyle=color; g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.lineTo(x3,y3); g.fill();
		}
		g.fillStyle = turf[1]; g.fillRect(0,y,X.st.W,25);
		g.fillStyle = front[0]; g.fillRect(0,y+25,X.st.W,20);
		for (var x=-72; x<X.st.W+72; x+=72) {
			var dx = 8*(x-X.st.W/2)/X.st.W;
			face(x,y,x+72,y,x+dx,y+25,turf[0]);
			face(x+dx,y+25,x+72,y,x+72+dx,y+25,turf[2]);
			face(x,y+27,x+36,y+43,x+72,y+27,front[1]);
			if (neon) {
				g.strokeStyle='#b4a1ff'; g.lineWidth=1.4; g.beginPath(); g.moveTo(x,y); g.lineTo(x+dx,y+25); g.stroke();
			} else if (x%216===0) {
				face(x,y+6,x+6,y-9,x+7,y+6,'#417a32');
				face(x+5,y+5,x+16,y-4,x+11,y+5,'#94d943');
			}
		}
		g.fillStyle=neon ? '#71f7ff' : '#bee577'; g.fillRect(0,y,X.st.W,2);
		g.fillStyle=neon ? '#ff83d8' : '#407130'; g.fillRect(0,y+24,X.st.W,4);
	}

	// Pixel scenery is optional. The transparent strip is the default OBS view.
	function floor(g,X) {
		if (adventure) { adventure.under(g,X); adventure.drawPlatforms(g,X); }
		if (show) show.under(g,X);
		if (street !== 'grass' && street !== 'neon') return;
		if (poly || theme==='n64') return platform(g,X);
		var grass = street === 'grass', y = X.GY-9;
		g.fillStyle = grass ? '#4c3250' : '#211638'; g.fillRect(0,y,X.st.W,30);
		g.fillStyle = grass ? '#218157' : '#7339ac'; g.fillRect(0,y, X.st.W,12);
		g.fillStyle = grass ? '#86d94d' : '#7bf8ff'; g.fillRect(0,y,X.st.W,5);
		for (var i = 0; i < X.st.W + 35; i += 36) {
			g.fillStyle = grass ? '#916048' : '#ec63f7'; g.fillRect(i,y+16,30,7);
			g.fillStyle = grass ? '#51b747' : '#864ee9'; g.fillRect(i+12,y+5,7,4);
			if (grass && i % 180 === 0) {
				g.fillStyle = '#288666'; g.fillRect(i+8,y-13,4,13); g.fillRect(i+12,y-7,5,4);
				g.fillStyle = i % 360 ? '#ff93a9' : '#ffde55'; g.fillRect(i+4,y-18,12,9); g.fillRect(i+6,y-21,8,15);
				g.fillStyle = '#fff6e1'; g.fillRect(i+8,y-16,4,4);
			}
		}
	}
	// Render poses less often than the crowd moves. Each player keeps just its current image.
	var modelSize=152;
	function polyFrame(c,pose,X) {
		var d=c.d, look=d.look, hat=d.crown>X.clock ? 'crown' : look.hat;
		var key=look.name+':'+look.color+':'+hat;
		if (d.modelKey!==key) {
			d.modelKey=key;
			d.mesh=poly.model(cast[look.name],look.color,hat);
			d.pose='';
		}
		if (!d.view) d.view=poly.view(160);
		var spin=X.clock-d.spinAt, spinning=spin>=0 && spin<1.1 && !K.calm;
		var flip=c.act==='jump' && X.clock-d.flip<.66 && !K.calm ? 2*Math.PI*K.ease((X.clock-d.flip)/.66) : 0;
		var rate=(spinning || flip ? 30 : pose==='idle' ? 10 : 20)*K.q;
		var tick=Math.floor(X.clock*rate+d.phase);
		if (d.tick!==tick || d.pose!==pose) {
			var yaw=d.yaw;
			if (spinning) yaw+=d.spinDir*Math.PI*2*K.ease(spin/1.1);
			if (d.dance) yaw+=Math.sin(X.clock*4)*.52;
			var t=pose==='walk' ? c.step/8 : X.clock+d.phase;
			d.view.draw(d.mesh,pose,t,yaw,flip);
			d.tick=tick; d.pose=pose;
		}
		return d.view.canvas;
	}
	function drawPoly(g,c,gy,X) {
		var d=c.d, time=X.clock, y=gy+c.y+c.oy, asleep=c.act==='nap' && !d.dance;
		var pose='idle', angle=0;
		if (c.act==='fly') angle=c.rot;
		else if (asleep) angle=-Math.PI/2;
		if (c.y<0) pose='jump';
		else if (d.dance) pose='dance';
		else if (c.mate && c.met) pose='hug';
		else if (c.act==='pose') pose='pose';
		else if (time-d.wave<2 || time-d.toss<.6) pose='wave';
		else if (X.moving(c)) pose='walk';
		var image=polyFrame(c,pose,X);
		K.shadow(g,c.x,gy+1,48,11,.62);
		if (d.crown>time) K.glow(g,c.x,y-60,90,'#ffb82e',.62,false);
		g.save();
		g.translate(c.x,y);
		if (angle) {
			g.translate(0,asleep ? -25 : -43);
			g.rotate(angle); g.translate(0,43);
		}
		g.drawImage(image,-modelSize/2,-poly.baseline*modelSize/poly.span,modelSize,modelSize);
		g.restore();
		if (d.dance || asleep) K.text(g,asleep?'z':'\u266b',c.x+38,y-55-16*((time+d.phase)%1),24,asleep?'#cfebff':tint(c),'center');
	}
	function frame(c,pose,X) {
		var d = c.d, look = d.look, sprite = consoleTheme ? art.cast.robot : cast[look.name], hat = d.crown > X.clock ? 'crown' : look.hat;
		var key = [look.name,look.color,hat,!!(sprite.img && sprite.img.naturalWidth)].join(':');
		if (d.key !== key) { d.key = key; d.frames = {}; }
		if (!d.frames[pose]) d.frames[pose] = art.picture(sprite,look.color,hat,pose);
		return d.frames[pose];
	}
	function unit(X) { return Math.max(1, Math.round(4.25 * X.st.k)) / X.st.k; }
	// Use the usual pixel robot if the artwork fails. A model can still show its poster.
	function hasConsoleArt(c) {
		var item = cast[c.d.look.name];
		return !item.failed || item.stockPortrait || SSNConsolePals.picture(item);
	}
	function top(c,X) {
		if (consoleTheme && hasConsoleArt(c)) return c.act==='nap' || c.d.down ? 55 : (cast[c.d.look.name].tagHeight || cast[c.d.look.name].height);
		if (poly && !cast[c.d.look.name].url && c.d.mesh) return c.act==='nap' && !c.d.dance ? 55 : (c.d.mesh.height+3)*modelSize/poly.span;
		return c.act === 'nap' && !c.d.dance ? 53 : frame(c,'idle',X).height * unit(X);
	}
	function drawConsole(g,c,gy,X) {
		var d=c.d, item=cast[d.look.name], h=item.height, y=gy+c.y+c.oy, t=X.clock+d.phase;
		var moveAge=X.clock-d.moveAt;
		var pose=c.act==='nap'?'sleep':moveAge<.85||c.act==='duel'?'special':c.y<0?'jump':
			d.dance?'dance':X.clock-d.wave<2||c.act==='hug'?'wave':c.act==='run'?'run':X.moving(c)?'walk':'idle';
		if (show && d.stunt) pose=d.stunt.kind==='formation'?'run':d.bubbleRide?'jump':'special';
		if (show && d.stunt && d.stunt.kind==='vault' && item.name==='donatello' && item.clips.vault) pose='vault';
		if (show && d.stunt && d.stunt.kind==='tunnel' && item.name==='roadrunner') pose='run';
		if (show && d.down) pose='sleep';
		if (show && d.arrival) pose='jump';
		K.shadow(g,c.x,gy+1,42,7,.5);
		g.save(); g.translate(c.x,y);
		if (show && d.arrival) {
			var emerge=.52+.48*K.ease(Math.min(1,(X.clock-d.arrival.start)*1.8));
			g.scale(emerge,emerge);
		}
		if (show && c.act==='duck') g.scale(1.1,.62);
		if (show && item.name==='darkwingduck' && !K.calm && moveAge>=0 && moveAge<1) g.globalAlpha=.18+.82*Math.abs(Math.cos(moveAge*Math.PI));
		if (c.act==='fly') g.rotate(c.rot);
		else if (moveAge<.85 && /barrel roll|spin attack/i.test(item.ability) && !K.calm) {
			g.translate(0,-h/2); g.rotate(c.dir*6.283*K.ease(moveAge/.85)); g.translate(0,h/2);
		}
		else if (c.act==='jump' && X.clock-d.flip<.66 && !K.calm) g.rotate(6.283*K.ease((X.clock-d.flip)/.66));
		if (theme==='crossover' && !item.model && (item.frames===1 || (item.failed && item.portrait)) && !K.calm) {
			var stride=pose==='run'?15:pose==='walk'?10:0;
			if (stride) { g.translate(0,-Math.abs(Math.sin(t*stride))*5); g.rotate(Math.sin(t*stride)*.055); }
			else if (pose==='wave') g.rotate(c.dir*Math.sin(t*7)*.1);
			else if (pose==='idle') g.scale(1,1+Math.sin(t*2.7)*.014);
		}
		if (pose==='dance') g.rotate(Math.sin(t*8)*.12);
		if (pose==='sleep' && !item.clips.sleep && !item.model) { g.translate(0,-17); g.rotate(-1.1); }
		if (d.crown>X.clock) K.glow(g,0,-h*.45,h*.8,'#ffc943',.45,false);
		if (d.look.costume==='scarf' || d.look.costume==='cape') {
			var cape=d.look.costume==='cape', wave=K.calm?0:Math.sin(t*7)*4;
			g.save(); g.scale(c.dir,1); g.fillStyle=cape?'#bd2948':'#e4a92e';
			g.beginPath(); g.moveTo(-h*.05,-h*.73); g.lineTo(-h*.24,-h*.73);
			g.lineTo(-h*(cape ? .44 : .57),-h*(cape ? .15 : .61)+wave);
			g.lineTo(-h*.16,-h*(cape ? .21 : .55)+wave); g.fill(); g.restore();
		}
		SSNConsolePals.draw(g,item,0,0,h,pose,t,c.dir,undefined,d.cache);
		var hat=d.crown>X.clock?'crown':d.look.hat;
		if (hat && art.hats[hat]) {
			var ink={y:'#ffde43',o:'#dc8b2b',w:'#ffffff',r:'#ee4848',p:'#ff8dbf',c:'#68edf8',g:'#65d657',f:'#279353',n:'#52324a',x:'#201a32',l:'#fff4a5'};
			var rows=art.hats[hat].split('/');
			rows.forEach(function (row,i) { for (var k=0;k<row.length;k++) if (ink[row[k]]) {
				g.fillStyle=ink[row[k]]; g.fillRect((k-row.length/2)*3,-h+(i-rows.length)*3,3,3);
			} });
		}
		g.restore();
		if ((pose==='sleep' && !d.down) || d.dance) K.text(g,pose==='sleep'?'z':'\u266b',c.x+28,y-h*.7-10*(t%1),18,'#fff4b1','center');
	}
	function draw(g,c,gy,X) {
		if (consoleTheme && hasConsoleArt(c)) return drawConsole(g,c,gy,X);
		if (poly && !cast[c.d.look.name].url) return drawPoly(g,c,gy,X);
		var d = c.d, time = X.clock, pose = 'idle', facing = c.dir, angle = 0, u = unit(X);
		var y = gy + c.y + c.oy, beat = Math.floor(time*5 + d.phase), asleep = c.act === 'nap' && !d.dance;
		var waving = time - d.wave < 2 || time - d.toss < 0.6;
		if (c.act === 'fly') angle = c.rot;
		else if (c.act === 'jump' && time - d.flip < 0.66 && !K.calm) angle = 6.2832*K.ease((time-d.flip)/0.66);
		else if (asleep) { angle = -Math.PI/2; y += 11; }
		if (c.y < 0 || c.met && c.mate) pose = 'jump';
		else if (d.dance) {
			pose = beat % 2 ? 'cheer' : 'step';
			if (beat % 4 < 2) facing *= -1;
		} else if (waving) pose = beat % 2 ? 'wave' : 'cheer';
		else if (X.moving(c)) pose = Math.floor(c.step*0.65)%2 ? 'step' : 'idle';
		else if (cast[d.look.name].body === 'wings' && beat % 2) pose = 'step';
		else if (!asleep && Math.floor(time*1.6 + d.phase)%2) y -= u;
		var img = frame(c,pose,X), lift = img.height / 2;
		g.fillStyle = 'rgba(14,10,32,.38)';
		g.fillRect(c.x-26,gy-4,52,8); g.fillRect(c.x-19,gy+4,38,3);
		if (d.crown > time) K.glow(g,c.x,y-44,86,'#ffb82e',0.58,false);
		g.save();
		g.imageSmoothingEnabled = false;
		g.translate(Math.round(c.x*X.st.k)/X.st.k,Math.round(y*X.st.k)/X.st.k);
		g.scale(facing*u,u);
		if (angle) { g.translate(0,-lift); g.rotate(angle); g.translate(0,lift); }
		g.drawImage(img.canvas,-art.size/2,-art.feet);
		g.restore();
		if (d.dance || asleep) {
			K.text(g,asleep ? 'z' : '\u266b',c.x+36,y-54-16*((time+d.phase)%1),24,asleep ? '#cfebff' : tint(c),'center');
		}
	}
	function over(g,X) {
		if (adventure) adventure.over(g,X);
		if (show) show.over(g,X);
		flights.forEach(function (f) {
			var t = f.t, x = K.lerp(f.x,f.to.x,t);
			var y = K.lerp(f.y,f.to.gy+f.to.y+f.to.oy-47,t) - 4*t*(1-t)*139;
			if (f.kind === 'heart') { K.text(g,'\u2665',x,y,40,'#ff6691','center'); return; }
			g.save(); g.translate(x,y); g.rotate(t*8);
			if (poly) {
				var shades=['#219cca','#2471ac','#dd3753','#ff7857','#ffda68','#fff8cb'];
				for (var b=0; b<6; b++) {
					var a=b*Math.PI/3;
					g.fillStyle=shades[b]; g.beginPath(); g.moveTo(4,4);
					g.lineTo(15*Math.cos(a),15*Math.sin(a));
					g.lineTo(15*Math.cos(a+Math.PI/3),15*Math.sin(a+Math.PI/3)); g.fill();
				}
				g.fillStyle='#fffff0'; g.beginPath(); g.arc(4,4,4,0,Math.PI*2); g.fill();
				g.restore();
				return;
			}
			g.fillStyle = '#171230'; g.fillRect(-14,-10,28,20); g.fillRect(-10,-14,20,28);
			g.fillStyle = '#fff8dc'; g.fillRect(-10,-8,20,16); g.fillRect(-8,-10,16,20);
			g.fillStyle = '#ff485e'; g.fillRect(-4,-10,8,20);
			g.fillStyle = '#56daf4'; g.fillRect(-4,-4,8,8); g.restore();
		});
		// Tipped players wear a crown and send a shower of stars across the crowd.
		if (!K.calm) X.crowd.forEach(function (c) {
			if (!c.d.crown) return;
			var t = X.clock - c.d.crownAt;
			if (t < 0 || t > 3.5) return;
			for (var i = 0; i < 12; i++) {
				var age = t-i*0.13;
				if (age < 0 || age > 1.85) continue;
				var x = (c.x + X.st.W*(i*0.618 % 1)) % X.st.W, y = 12 + 87*age*age;
				K.star(g,x,y,10,'#fff396',age*3);
			}
		});
	}
	if (K.demo) {
		var count = Math.min(K.num('max',24,4,60),14,Math.max(5,Math.floor(window.innerWidth / (104*K.scale))));
		K.names = K.names.slice(0,count);
	}
	window.SSNPixelPals = window.SSNCrowd.run({
		pace:adventure ? adventure.pace : 1, bottom:adventure ? K.num('palbottom',0,0,2000) : 0,
		bubbles:!adventure || K.word('palbubbles','')!=='off',
		tagColor:adventure && /^#[a-f0-9]{6}$/i.test(K.params.get('palink')) ? K.params.get('palink') : '',
		platformIcon:adventure && K.params.has('palicons'),
		groundOffset:adventure && K.params.has('palplatforms') && function (c) { return c.d.ledge ? c.d.ledge.h : 0; },
		message:adventure && adventure.reward, clash:adventure && function (win) { adventure.award(win,2); },
		ground:282, room:poly ? 97 : 87, max:24, gap:30, heart:poly ? 148 : 111, names:names, quietEmpty:true,
		demo:['!flip','!wave','!pass','!dance','!party','!heart','!jump','!highfive','!sparkle','!hat bow','!hat sprout','!avatar','!hug','!duel'].concat(poly ? ['!spin','!pose'] : []),
		join:join, command:command, chat:chat, tip:tip, step:step, tick:play, top:top, draw:draw, under:floor, over:over,
		resize:function (scale) {
			flights.forEach(function (f) { f.x *= scale; });
			if (adventure) adventure.resize(scale);
		},
		gone:function (c) { c.gone = true; },
		state:function (X) {
			return { adventure:adventure && adventure.state(), showtime:show && show.state(), cast:roster.length, passes:passes, hearts:hearts, cheers:cheers,
				players:X.crowd.map(function (c) {
					var look = c.d.look;
					return { xp:look.xp, badges:look.badges, name:c.p.name, avatar:look.name, color:look.color || cast[look.name].color, hat:look.hat,
						crowned:c.d.crown>X.clock, dance:!!c.d.dance, sparkle:look.sparkle, x:c.x, y:c.y, act:c.act };
				}) };
		}
	});
	if (K.demo) {
		(show && castPreset ? window.SSNPalCastSelection(cast,roster,castPreset,favoriteIds) : consoleTheme ? roster : ['fox','astro','dragon','mage','bunny','ninja','alien']).slice(0,K.names.length).forEach(function (avatar,i) {
			K.say(K.names[i],'!avatar '+avatar,{membership:i%3 ? '' : 'demo'});
		});
		setTimeout(function () { K.say(K.names[0],'!pass'); K.say(K.names[2],'!hat sprout'); },750);
	}
})();
