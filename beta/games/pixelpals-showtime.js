/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	var girls=['blossom','bubblesppg','buttercup'], turtles=['leonardo','donatello','raphael','michelangelo'];
	var colors={blossom:'#ff829e',bubblesppg:'#7be3ff',buttercup:'#91f190'};
	var cartoonGames=['Teenage Mutant Ninja Turtles','Looney Tunes','The Powerpuff Girls','Samurai Jack','Darkwing Duck','SpongeBob SquarePants','The Simpsons','Scooby-Doo','Disney','Adventure Time'];
	function castFor(cast,ids,preset,favorites) {
		var selected=ids.filter(function (id) {
			var game=cast[id].game;
			if (preset==='favorites') return favorites.indexOf(id)>=0;
			if (preset==='cartoons') return cartoonGames.indexOf(game)>=0 || /Pac-Man|Street Fighter|Mega Man/i.test(game);
			if (preset==='fantasy') return /Final Fantasy|^Doom/i.test(game);
			if (preset==='halloween') return /Castlevania|Doom|Ghosts|Ghouls|Scooby|Darkwing/i.test(game);
			return true;
		});
		return selected.length?selected:ids;
	}
	window.SSNPalShowtime=function (K,getCast,award,startPellets,stageBusy) {
		var stunts=[], raid=null, raidNumber=0, pendingRaid='', host=null, tunnel=null, stage;
		var album=new Map(), closest=null, photoKey='ssn:pals:cast:'+JSON.stringify(K.params.get('session')||K.params.get('room')||K.params.get('s')||K.params.get('id')||'');
		var dirty=false, saveAt=0, entrance=K.word('palentrance','rotate');
		if (!K.demo) try {
			var previous=JSON.parse(sessionStorage.getItem(photoKey));
			if (previous) { album=new Map(previous.people); closest=previous.closest; }
		} catch (_) {}
		function save() {
			if (dirty && !K.demo) try { sessionStorage.setItem(photoKey,JSON.stringify({people:Array.from(album),closest:closest})); } catch (_) {}
			dirty=false;
		}
		window.addEventListener('pagehide',save);
		function record(c) {
			var row=album.get(c.p.key);
			if (!row) { row={name:c.p.name,id:c.d.look.name,rescues:0}; album.set(c.p.key,row); dirty=true; }
			if (row.id!==c.d.look.name || row.name!==c.p.name) { row.id=c.d.look.name; row.name=c.p.name; dirty=true; }
			return row;
		}
		function raceResult(a,b,gap) {
			if (!closest || gap<closest.gap) { closest={winner:a.p.name,second:b.p.name,gap:gap}; dirty=true; }
		}
		function join(c,msg,X) {
			if (pendingRaid) { startRaid(pendingRaid,X); pendingRaid=''; }
			var fresh=!album.has(c.p.key);
			record(c);
			if (fresh && raid && raid.platform===msg.type && raid.end>X.clock && !msg.palReward && (!msg.event || msg.event==='chat' || msg.event==='message')) {
				c.d.arrival={start:X.clock,to:c.x/X.st.W,at:raid.at,kind:raid.kind};
				c.y=0; c.vy=0; X.act(c,'arrival',1.35);
			}
		}
		function startRaid(platform,X) {
			var kind=['bus','ship','pipe'].indexOf(entrance)>=0?entrance:['bus','ship','pipe'][raidNumber++%3];
			raid={kind:kind,at:.19,end:X.clock+24,start:X.clock,platform:platform};
		}
		K.crowdAnnouncement=function(m,envelope) {
			if (entrance==='off' || !SSNSessionStats.isCountable(m) || !SSNSessionStats.isCountable(envelope) ||
				m.private || m.filtered || m.delete || envelope.private || envelope.filtered || envelope.delete) return;
			var platform=String(m.type||'').toLowerCase();
			if (stage) startRaid(platform,stage); else pendingRaid=platform;
		};
		function available(c,X) { return c && !c.gone && !c.d.stunt && !c.d.arrival && !c.d.down && (X.free(c) || c.act==='dance' || c.act==='nap'); }
		function endStunt(s,X) {
			s.people.forEach(function (c) {
				if (c.d.stunt!==s) return;
				c.d.stunt=null; c.d.bubbleRide=false;
				if (!c.gone && c.act==='teamup') { c.y=c.oy=c.vy=0; X.rest(c,1); }
			});
		}
		function team(a,b,X) {
			if (!available(a,X) || !available(b,X) || !b || X.clock<(a.d.duoReady||0) || X.clock<(b.d.duoReady||0)) return;
			var people=[a,b], ids=people.map(function (c) {return c.d.look.name;});
			var kind='relay';
			if (ids.indexOf('spongebob')>=0 && ids.indexOf('pacman')>=0) { kind='bubble'; if (ids[0]!=='spongebob') people.reverse(); startPellets(X); }
			else if (ids.indexOf('wileecoyote')>=0 && ids.indexOf('roadrunner')>=0) { kind='tunnel'; if(ids[0]!=='wileecoyote')people.reverse(); }
			else if (ids.indexOf('donatello')>=0) { kind='vault'; if (ids[0]!=='donatello') people.reverse(); }
			else if (ids.every(function (id) { return girls.indexOf(id)>=0; })) {
				kind='formation';
				var third=X.crowd.find(function (c) { return available(c,X) && girls.indexOf(c.d.look.name)>=0 && ids.indexOf(c.d.look.name)<0; });
				if (third) people.push(third);
			} else if (ids.every(function (id) { return turtles.indexOf(id)>=0; })) kind='shell';
			var dir=a.x<X.st.W/2?1:-1, from=K.clamp(a.x/X.st.W,.12,.88);
			var dest=dir>0?.87:.13;
			var s={kind:kind,people:people,begin:X.clock,duration:kind==='bubble'?4.2:3.1,from:from,to:dest,dir:dir,origins:people.map(function (c) {return c.x/X.st.W;})};
			if (kind==='tunnel') {
				s.from=dir>0?.24:.76; s.to=1-s.from;
				tunnel={at:s.from,out:s.to,end:X.clock+8};
			}
			stunts.push(s);
			people.forEach(function (c) { c.d.stunt=s; c.d.duoReady=X.clock+6; c.y=c.vy=0; X.act(c,'teamup',s.duration+.2); award(c,1); });
		}
		function place(c,X) {
			var d=c.d, s=d.stunt, t, i;
			if (d.arrival) {
				var r=d.arrival; t=K.clamp((X.clock-r.start)/1.3,0,1);
				if (c.act!=='arrival' || t>=1) d.arrival=null;
				else { c.x=X.st.W*(r.at+(r.to-r.at)*K.ease(t)); c.y=-Math.sin(t*Math.PI)*67; c.vy=0; c.oy=0; }
			}
			if (s && c.act==='teamup') {
				i=s.people.indexOf(c);
				t=K.clamp((X.clock-s.begin)/s.duration,0,1);
				var approach=K.ease(Math.min(1,t/.24)), travel=K.ease(Math.max(0,(t-.24)/.76));
				var spread=(i-(s.people.length-1)/2)*62*s.dir;
				if (s.kind==='formation') spread=[68,-28,-95][i]*s.dir;
				var base=X.st.W*(s.from+(s.to-s.from)*travel), lift=Math.sin(Math.PI*travel);
				c.x=(1-approach)*X.st.W*s.origins[i]+approach*(base+spread); c.dir=s.dir; c.y=0; c.vy=0; c.oy=0;
				if (s.kind==='formation') c.oy=-lift*[78,121,36][i];
				else if (s.kind==='bubble' && i===1) { c.oy=-lift*93-13*approach; d.bubbleRide=true; }
				else if (s.kind==='vault' && i===1) { c.oy=-lift*128; c.x+=lift*s.dir*60; }
				else if (s.kind==='tunnel') {
					var destination=s.from*X.st.W-s.dir*55;
					if (i===1) destination=(travel<.5?s.from:s.to)*X.st.W+s.dir*(travel*2-1)*80;
					c.x=s.origins[i]*X.st.W*(1-approach)+destination*approach;
					if (i===1 && travel>=.5) d.tunnelReady=X.clock+2;
				}
				else if (s.kind==='shell' || s.kind==='relay') c.oy=-Math.max(0,Math.sin((travel*2-i*.5)*Math.PI))*56*lift;
				c.x=K.clamp(c.x,25,X.st.W-25);
			}
			if (d.down && X.clock>=d.down) { d.down=0; if (c.act==='stunned') X.rest(c,1); }
			if (tunnel && !d.stunt && X.moving(c) && Math.abs(c.x/X.st.W-tunnel.at)*X.st.W<32 && X.clock>(d.tunnelReady||0)) {
				d.tunnelReady=X.clock+2; c.x=tunnel.out*X.st.W;
				K.fx.burst(c.x,c.gy-30,'#f4ca78',6,90);
			}
		}
		function signature(c,X) {
			var id=c.d.look.name;
			if (id==='wileecoyote') {
				var at=K.clamp(c.x/X.st.W+c.dir*.09,.13,.87);
				tunnel={at:at,out:at>.5?.2:.8,end:X.clock+8};
			}
			if (id==='roadrunner') X.run(c,c.x<X.st.W/2?X.st.W-36:36,510);
			c.d.signature=X.clock;
		}
		function pelletHeight(spot,X) {
			for(var i=0;i<stunts.length;i++) {
				var s=stunts[i];if(s.kind!=='bubble')continue;
				var rider=s.people[1],near=K.clamp(1-Math.abs(rider.x-spot*X.st.W)/180,0,1);
				if(near>0)return 12+(25-rider.oy)*K.ease(near);
			}
			return 12;
		}
		function operate(key,X) {
			if (key==='b') {
				if (host) { finishHost(X,false); return; }
				if (stageBusy() || !X.crowd.length) return;
				host={hp:Math.max(4,Math.min(18,X.crowd.length*2)),cache:{},turn:null,last:-9,until:X.clock+90};
				host.max=host.hp;
			} else if (host && (key==='1' || key==='2') && !host.turn && X.clock>=host.last+.85) {
				host.turn={move:key==='1'?'jump':'duck',start:X.clock,hit:X.clock+3.2,answers:new Set(),targets:new Set(X.crowd.filter(function(c){return !c.d.down && c.act!=='leave';}).map(function(c){return c.p.key;}))};
			}
		}
		function finishHost(X,won) {
			if (won) { K.fx.pop('Megavolt defeated!',X.st.W/2,82,'#ffe28c',25); X.crowd.forEach(function(c){ if (c.d.hostHits) award(c,5); }); }
			X.crowd.forEach(function (c) { c.d.hostHits=0; c.d.down=0; if (c.act==='stunned') X.rest(c,1); });
			host=null;
		}
		function command(c,cmd,msg,X,partner) {
			if (cmd==='teamup') { team(c,partner(c,msg,X),X); return true; }
			if (cmd==='revive') {
				var target=partner(c,msg,X);
				if (host && !c.d.down && target && target.d.down>X.clock) {
					target.d.down=0; X.rest(target,1); record(c).rescues++; dirty=true; award(c,3);
					K.fx.pop('Rescue!',target.x,target.gy-78,'#a2ffce',22);
				}
				return true;
			}
			if (c.d.down) return true;
			if ((cmd==='jump'||cmd==='duck') && host && host.turn && !host.turn.struck && host.turn.move===cmd) host.turn.answers.add(c.p.key);
			if (cmd==='duck') { if (available(c,X)) X.act(c,'duck',1.3); return true; }
			if (cmd==='boss' && host) return true;
			return false;
		}
		function strike(c,X) {
			if (!host || c.d.down) return;
			c.d.hostHits=(c.d.hostHits||0)+1;
			if (--host.hp<=0) finishHost(X,true);
		}
		function tick(dt,X) {
			stage=X;
			if (pendingRaid) { startRaid(pendingRaid,X); pendingRaid=''; }
			if (dirty && X.clock>=saveAt) { save(); saveAt=X.clock+3; }
			for (var i=stunts.length-1;i>=0;i--) {
				var s=stunts[i];
				if (X.clock>=s.begin+s.duration || s.people.some(function(c){ return c.gone || c.act!=='teamup'; })) {endStunt(s,X); stunts.splice(i,1);}
			}
			if (raid && raid.end<X.clock) raid=null;
			if (tunnel && tunnel.end<X.clock) tunnel=null;
			if (!host) return;
			if (X.clock>=host.until) { finishHost(X,false); return; }
			var turn=host.turn;
			if (!turn || X.clock<turn.hit) return;
			if (!turn.struck) {
				turn.struck=true;
				X.crowd.forEach(function(c) {
					if (!turn.targets.has(c.p.key) || c.act==='leave' || c.d.down) return;
					if (turn.answers.has(c.p.key)) {
						if (turn.move==='jump') c.vy=-500; else X.act(c,'duck',.7);
						award(c,1);
					} else { c.d.down=X.clock+9; X.act(c,'stunned',9); }
				});
			}
			if (X.clock>turn.hit+.65) { host.turn=null; host.last=X.clock; }
		}
		window.addEventListener('keydown',function(e) {
			if (!stage || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return;
			var key=e.key.toLowerCase();
			if (key==='p' && album.size) window.SSNPalCastPhoto(Array.from(album.values()),closest,getCast(),function () {
				album.clear(); closest=null; dirty=true; save();
			});
			else if (key==='b'||key==='1'||key==='2') operate(key,stage);
		});
		function state() { return {teamups:stunts.map(function(s){return s.kind;}),raid:raid&&raid.kind,tunnel:!!tunnel,cast:album.size,closest:closest,boss:host&&host.hp,attack:host&&host.turn&&host.turn.move}; }
		return {join:join,record:record,command:command,signature:signature,strike:strike,place:place,tick:tick,hostActive:function(){return !!host;},
			raceResult:raceResult,pelletHeight:pelletHeight,under:function(g,X){SSNPalStageArt.under(g,X,raid,tunnel);},
			over:function(g,X){SSNPalStageArt.over(g,X,host,getCast(),stunts,colors);},state:state};
	};
	window.SSNPalCastSelection=castFor;
})();

