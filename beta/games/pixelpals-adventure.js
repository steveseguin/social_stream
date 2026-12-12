/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	window.SSNPalAdventure = function (K, theme, getCast) {
		var params=K.params, race=null, encounter=null, coin=null, nextEvent=12, nextCoin=4, rounds=0;
		var permission=K.word('palcommands','everyone'), rewards=K.word('palrewards','all'), minTip=K.num('paltip',0,0,100000);
		var duration=K.num('palpower',15,1,120), pace=K.num('palspeed',1,.25,3);
		var platforms=params.has('palplatforms'), ledges=[{at:.28,h:46},{at:.73,h:62}];
		var crossover=theme==='crossover', pellets=null, pelletReady=0;
		var show=crossover && window.SSNPalShowtime(K,getCast,award,startPellets,function () { return !!(encounter || race); });
		function startPellets(X) {
			if (!crossover || pellets || X.clock<pelletReady) return;
			var spots=[];
			for (var i=1;i<=8;i++) spots.push(i/9);
			pellets={spots:spots,end:X.clock+22,team:new Set()}; pelletReady=X.clock+35;
		}
		var room=params.get('session')||params.get('room')||params.get('s')||params.get('id');
		var prefix='ssn:pals:'+JSON.stringify([room,theme])+':';
		function can(msg) { return permission==='everyone' || msg.mod || (permission==='members' && msg.member); }
		function read(key) {
			try { if (room && !K.demo) return JSON.parse(localStorage.getItem(prefix+key)); } catch (_) {}
		}
		function save(c) {
			try { if (room && !K.demo) localStorage.setItem(prefix+c.p.key,JSON.stringify(c.d.look)); } catch (_) {}
		}
		function captionY(c) {
			var item=getCast()[c.d.look.name];
			var height=c.act==='nap' || c.d.down ? 55 : item.tagHeight || item.height;
			return Math.max(18,c.gy+c.y+c.oy*c.k-height*c.k-(c.lift||0)-51);
		}
		function mark(c,key,quiet) {
			var look=c.d.look;
			if (look.badges.indexOf(key)<0) { look.badges.push(key); if (!quiet) K.fx.pop(key,c.x,Math.max(18,captionY(c)-25),'#ffdf77',20); }
		}
		function award(c,xp) {
			var look=c.d.look;
			look.xp+=xp;
			if (look.xp>=20 && look.xp-xp<20) { mark(c,'Starlight'); look.trail=true; }
			if (look.xp>=40 && look.xp-xp<40) mark(c,'Racing scarf');
			if (look.xp>=75 && look.xp-xp<75) mark(c,'Hero cape');
			save(c);
		}
		function join(c,msg) {
			var l=c.d.look;
			l.xp=Number.isSafeInteger(l.xp) && l.xp>=0 ? l.xp : 0;
			if (!Array.isArray(l.badges)) l.badges=[];
			c.d.platform=msg.type; c.d.moveAt=-20; c.d.cache={}; c.d.nextTrick=4+K.hash(c.p.key)*10; save(c);
		}
		function rewardKind(m,paid) {
			var f=SSNSessionStats.classify(m);
			if (f.gifted) return 'gift';
			if (f.subs) return 'subscription';
			if (f.follow) return 'follow';
			if (f.raid) return 'raid';
			return paid || m.hasDonation ? 'donation' : '';
		}
		function reward(c,msg,X) {
			var kind=msg.palReward;
			if (show) show.record(c);
			if (!kind || rewards==='off' || (rewards==='donations' && kind!=='donation') || (kind==='donation' && msg.amount<minTip)) return;
			c.d.crownAt=X.clock; c.d.crown=X.clock+duration; c.d.power=kind;
			award(c,kind==='raid'?8:4); c.vy=-370;
			var colors={donation:'#ffcf43',raid:'#b9a4ff',follow:'#68edb3',subscription:'#70d9ff',gift:'#ff97bc'};
			K.fx.burst(c.x,c.gy-72,colors[kind],18,200);
			X.crowd.forEach(function (p) { p.d.music=X.clock+.01+Math.abs(p.x-c.x)/X.st.W; p.d.jumped=false; });
		}
		function startRace(a,b,X) {
			if (race || !b || !X.free(a) || !X.free(b)) return;
			var left=58, right=X.st.W-58, start=(a.x+b.x)/2<X.st.W/2?left:right;
			race={a:a,b:b,finish:start===left?right:left};
			var match=race;
			[a,b].forEach(function (r) {
				X.run(r,start,360*pace,function () {
					if (race===match) X.act(r,'ready',Infinity);
					else X.rest(r,1);
				});
			});
		}
		function resize(scale) {
			if (race) race.finish*=scale;
			if (coin) coin.x*=scale;
		}
		function startBoss(X) {
			if (encounter || (show && show.hostActive()) || X.crowd.length<2) return;
			var cast=getCast(), bosses=Object.keys(cast).filter(function (key) { return cast[key].boss; });
			var boss=cast[K.pick(bosses.length?bosses:Object.keys(cast))];
			if (!boss) return;
			var hp=Math.min(12,Math.max(3,X.crowd.length));
			encounter={item:boss,hp:hp,max:hp,end:X.clock+24,participants:new Set(),cache:{}};
		}
		function special(c,X) {
			if (X.clock-c.d.moveAt<2 || !X.free(c)) return;
			var item=getCast()[c.d.look.name];
			c.d.moveAt=X.clock; X.act(c,'special',.85);
			if (/dash|trot|slide|boost/i.test(item.ability)) {
				X.run(c,c.x+c.dir*210,340*pace);
			} else if (/jump|ground pound|pogo/i.test(item.ability)) c.vy=-610;
			else if (item.body==='wings' || /fist|strike|slash/i.test(item.ability)) c.vy=-340;
			K.fx.pop(item.ability,c.x,captionY(c),'#ffdf78',21);
			K.fx.spark(c.x+c.dir*22,c.gy-53,'#fff1a2',12,200,4,.6);
			if (show) { show.signature(c,X); show.strike(c,X); }
			if (encounter) {
				encounter.participants.add(c);
				encounter.hp-=c.d.crown>X.clock?2:1;
				if (encounter.hp<=0) {
					encounter.participants.forEach(function (p) { mark(p,'Boss clear'); award(p,7); });
					rounds++; encounter=null;
				}
			}
		}
		function handle(c,cmd,msg,X,partner) {
			if (show && show.command(c,cmd,msg,X,partner)) return true;
			if (cmd==='special' || cmd==='attack') special(c,X);
			else if (cmd==='boss') startBoss(X);
			else if (cmd==='race') startRace(c,partner(c,msg,X),X);
			else if (cmd==='chase') {
				var target=partner(c,msg,X);
				if (target && X.free(c)) { c.d.chase=target; c.d.chaseEnd=X.clock+3; X.run(c,target.x,210*pace); }
			} else if (cmd==='run' && X.free(c)) X.run(c,c.x<X.st.W/2?X.st.W-40:40,240*pace);
			else if (cmd==='celebrate' && X.free(c)) X.act(c,'dance',3);
			else if (cmd==='pellets' && crossover) startPellets(X);
			else if (cmd==='collect' && pellets && X.free(c)) {
				var nearest=pellets.spots.reduce(function (a,b) {
					return Math.abs(c.x-a*X.st.W)<Math.abs(c.x-b*X.st.W)?a:b;
				});
				X.run(c,nearest*X.st.W,275*pace);
			}
			else if (cmd==='collect' && coin && X.free(c)) X.run(c,coin.x,250*pace);
			else if (cmd==='stats') K.fx.pop(c.d.look.xp+' XP',c.x,captionY(c),'#ffdf7a',23);
			else if (cmd==='costume') {
				var look=c.d.look;
				if (msg.arg==='off' || (msg.arg==='starlight' && look.xp>=20) ||
					(msg.arg==='scarf' && look.xp>=40) || (msg.arg==='cape' && look.xp>=75)) {
					look.costume=msg.arg==='off'?'':msg.arg;
					look.trail=msg.arg==='starlight';
				}
				save(c);
			} else return false;
			return true;
		}
		function tick(dt,X) {
			if (show) show.tick(dt,X);
			if (race) {
				var match=race, racers=[race.a,race.b];
				// On wide or slow streets the walk to the start alone can take several seconds.
				if (racers.some(function (r) { return r.gone || (r.act!=='run' && r.act!=='ready'); })) {
					racers.forEach(function (r) { if (r.act==='ready') X.rest(r,1); });
					race=null;
				} else if (match.a.act==='ready' && match.b.act==='ready') {
					racers.forEach(function (r) {
						X.run(r,match.finish,K.rand(170,210)*pace*(r.d.crown>X.clock?1.25:1),function () {
							X.rest(r,1);
							if (show && match.winner && r!==match.winner) show.raceResult(match.winner,r,X.clock-match.wonAt);
							if (race!==match) return;
							match.winner=r; match.wonAt=X.clock;
							mark(r,'Race winner'); award(r,5); rounds++; race=null;
						});
					});
				}
			}
			if (encounter && X.clock>=encounter.end) encounter=null;
			if (coin && X.clock>=coin.end) coin=null;
			if (pellets && X.clock>=pellets.end) pellets=null;
			if (!params.has('noauto') && X.crowd.length && !(show && show.hostActive())) {
				if (X.clock>=nextCoin) { coin={x:K.rand(45,X.st.W-45),end:X.clock+18}; nextCoin=X.clock+K.rand(18,30); }
				if (X.clock>=nextEvent) {
					nextEvent=X.clock+K.rand(35,60);
					var free=X.crowd.filter(X.free);
					if (crossover && !race && !encounter && Math.random()<.34) startPellets(X);
					else if (free.length>=2) { if (rounds%2 || Math.random()<.5) startBoss(X); else startRace(free[0],free[1],X); }
				}
			}
		}
		function step(c,X) {
			var d=c.d;
			if (platforms) {
				var ledge=ledges.find(function (p) { return Math.abs(c.x-X.st.W*p.at)<68; });
				if (d.ledge && d.ledge!==ledge) { c.y-=d.ledge.h; d.ledge=null; }
				if (!d.ledge && ledge && c.vy>0 && d.previousY<=-ledge.h && c.y>=-ledge.h) {
					d.ledge=ledge; c.y=0; c.vy=0;
					if (c.act==='jump' || c.act==='fly') X.rest(c,.8);
				}
				d.previousY=c.y;
			}
			if (d.power && d.crown<=X.clock) d.power='';
			if (d.crown>X.clock && c.act==='walk' && c.moved) c.x=K.clamp(c.x+c.dir*c.moved*.28,22,X.st.W-22);
			if (d.chase && c.act==='run' && X.clock<d.chaseEnd && !d.chase.gone) c.tx=K.clamp(d.chase.x,30,X.st.W-30);
			else d.chase=null;
			if (pellets && c.act!=='leave' && c.y>=-45 && !d.ledge) {
				for (var i=pellets.spots.length-1;i>=0;i--) {
					if (Math.abs(c.x-pellets.spots[i]*X.st.W)>24) continue;
					if (show && !d.bubbleRide && show.pelletHeight(pellets.spots[i],X)>45) continue;
					pellets.spots.splice(i,1); pellets.team.add(c); award(c,1);
					K.fx.spark(c.x,c.gy-15,'#ffdf73',5,80,3,.4);
				}
				if (!pellets.spots.length) {
					pellets.team.forEach(function (player) { mark(player,'Maze clear',true); award(player,4); });
					K.fx.pop('Maze clear!',X.st.W/2,X.GY-140,'#ffe68c',24);
					pellets=null; rounds++;
				}
			}
			if (coin && Math.abs(c.x-coin.x)<32 && c.y>=-48 && c.act!=='leave') {
				coin=null; mark(c,'Collector'); award(c,3); K.fx.spark(c.x,c.gy-26,'#ffd74a',10,150,3,.6);
			}
			if (!params.has('noauto') && X.clock>=d.nextTrick && X.free(c)) {
				d.nextTrick=X.clock+K.rand(9,22);
				if (encounter || K.hash(d.look.name)>.69) special(c,X);
				else if (K.hash(d.look.name)<.25) d.wave=X.clock;
				else if (c.y===0) c.vy=-260;
			}
			if (d.look.trail && !K.calm && c.moved && X.clock-(d.trailAt||0)>.22) {
				d.trailAt=X.clock; K.fx.spark(c.x,c.gy-8,'#ffd75c',2,65,3,.4);
			}
		}
		var scenery=K.word('palscene',''), backdrop, horizonWidth;
		function under(g,X) {
			if (scenery!=='day' && scenery!=='night') return;
			var width=Math.ceil(X.st.W), night=scenery==='night', pixel=theme==='nes', y=X.GY;
			if (!backdrop || horizonWidth!==width) {
				horizonWidth=width; backdrop=document.createElement('canvas'); backdrop.width=width; backdrop.height=X.SH;
				var b=backdrop.getContext('2d'), sky=b.createLinearGradient(0,0,0,y);
				sky.addColorStop(0,night?'#172442':'#5385b0'); sky.addColorStop(.68,night?'#43486b':'#99cae1');
				sky.addColorStop(1,night?'#927675':'#f2d8a8'); b.fillStyle=sky; b.fillRect(0,0,width,X.SH);
				var sunX=Math.floor(width*.78), sunY=61;
				b.fillStyle=night?'#fff1c5':'#fff1bb';
				if (pixel) {
					b.fillRect(sunX-14,sunY-20,28,40); b.fillRect(sunX-20,sunY-14,40,28);
					b.fillRect(sunX-17,sunY-17,34,34);
				} else { b.beginPath(); b.arc(sunX,sunY,21,0,Math.PI*2); b.fill(); }
				for (var i=0; i<width; i+=17) {
					var x=i+Math.floor(K.hash('sky'+i)*12), v=Math.floor(K.hash('horizon'+i)*95)+12;
					if (night) { b.fillStyle=i%3?'#a2acbf':'#f5daaf'; b.fillRect(x,v,i%4?2:3,2); }
					else if (i%119===0) { b.fillStyle='#e2eaf0'; b.fillRect(x,v,31,3); b.fillRect(x+9,v-3,17,3); }
				}
				for (var layer=0;layer<2;layer++) {
					var step=layer?116:180, base=y-(layer?23:66);
					var dark=night?['#475371','#344859']:['#82a3ac','#577f79'];
					var light=night?['#626683','#4d6570']:['#a2bac0','#71988c'];
					for (var left=-step;left<width;left+=step) {
						var rise=30+K.hash('hill'+left+layer)*60, peak=left+step*.44, top=base-rise;
						b.fillStyle=dark[layer];
						if (pixel) {
							for (var col=0;col<step;col+=8) {
								var ht=Math.floor(Math.sin(Math.PI*col/step)*rise/8)*8;
								b.fillRect(left+col,base-ht,8,X.SH-base+ht);
							}
						} else {
							b.beginPath(); b.moveTo(left-step*.35,X.SH); b.lineTo(peak,top); b.lineTo(left+step*1.5,X.SH); b.fill();
							b.fillStyle=light[layer]; b.beginPath(); b.moveTo(left-step*.35,X.SH); b.lineTo(peak,top);
							b.lineTo(peak-13,base+9); b.lineTo(left+step*.59,X.SH); b.fill();
						}
					}
				}
				b.fillStyle=night?'#28434c':'#447161'; b.fillRect(0,y-5,width,X.SH-y+5);
			}
			g.drawImage(backdrop,0,0);
			if (K.calm || !night) return;
			g.fillStyle='#dfda9a';
			for (var n=0;n<width/125;n++) {
				var phase=X.clock*.78+n*2.3;
				g.globalAlpha=.2+.65*Math.abs(Math.sin(phase)); g.fillRect(n*127+Math.sin(phase)*12,y-36-(n%4)*21+Math.cos(phase)*6,2,2);
			}
			g.globalAlpha=1;
		}
		function drawPlatforms(g,X) {
			if (!platforms) return;
			ledges.forEach(function (ledge) {
				var x=Math.round(X.st.W*ledge.at), y=X.GY-ledge.h-5;
				g.fillStyle='#473847'; g.fillRect(x-70,y+4,140,10);
				g.fillStyle='#77524e'; g.fillRect(x-64,y+14,128,5);
				g.fillStyle=theme==='nes'?'#80be73':'#9bc56b'; g.fillRect(x-70,y,140,5);
				g.fillStyle='#c8dfa0'; g.fillRect(x-70,y,140,2);
			});
		}
		function over(g,X) {
			X.crowd.forEach(function (c) {
				var age=X.clock-c.d.moveAt;
				if (age<0 || age>.8) return;
				var item=getCast()[c.d.look.name], dx=c.dir*(24+age*165), y=c.gy-42+c.y;
				if (theme==='crossover' && /bubble|pellet|clarinet|plasma|water pulse|shadow ball|ki blast|razor leaf/i.test(item.ability)) {
					var bubbles=/bubble|water/i.test(item.ability), pellet=/pellet/i.test(item.ability);
					var note=/clarinet/i.test(item.ability);
					if (note) K.text(g,'\u266b',c.x+dx,y-Math.sin(age*5)*14,25,'#a3e8ff','center');
					else for (var j=0;j<3;j++) {
						var size=bubbles?5+j:pellet?4:6;
						var px=c.x+dx-c.dir*j*15, py=y+(bubbles?Math.sin(age*7+j)*9:-j*2);
						g.beginPath(); g.arc(px,py,size,0,Math.PI*2);
						if (bubbles) { g.strokeStyle='#b9efff'; g.lineWidth=2; g.stroke(); }
						else { g.fillStyle=pellet?'#ffdf63':/leaf/i.test(item.ability)?'#98ef82':'#8df3ff'; g.fill(); }
					}
				} else if (/fire|potion|snowball|fastball|thunder|buster|hammer/i.test(item.ability)) {
					var color=/fire|hammer/i.test(item.ability)?'#ff803a':'#6be3ff';
					K.glow(g,c.x+dx,y,22,color,.7,false); K.star(g,c.x+dx,y,9,color,age*9);
				} else if (/sword|slash|whip|claw|knife/i.test(item.ability)) {
					g.save(); g.translate(c.x+c.dir*14,y); g.scale(c.dir,1); g.beginPath();
					g.arc(0,0,32,-1.25+age*2,-.1+age*2); g.lineWidth=4; g.strokeStyle='#fff3bb'; g.stroke(); g.restore();
				}
			});
			if (pellets) {
				g.fillStyle='#ffe6aa';
				pellets.spots.forEach(function (spot) {
					g.beginPath(); g.arc(spot*X.st.W,X.GY-(show?show.pelletHeight(spot,X):12),4.5,0,Math.PI*2); g.fill();
				});
			}
			if (coin) {
				var y=X.GY-30+Math.sin(X.clock*4)*3;
				g.fillStyle='#7e401b'; g.fillRect(coin.x-8,y-12,16,22);
				g.fillStyle='#ffd84b'; g.fillRect(coin.x-6,y-13,12,20); g.fillStyle='#fff6bf'; g.fillRect(coin.x-3,y-9,3,11);
			}
			if (race) K.text(g,'⚑',race.finish,X.GY-15,40,'#ffe273','center');
			if (encounter) {
				var e=encounter, x=X.st.W/2;
				SSNConsolePals.draw(g,e.item,x,X.GY-122,75,'special',X.clock,1,-.35,e.cache);
				g.fillStyle='#34243d'; g.fillRect(x-49,X.GY-219,98,9);
				g.fillStyle='#f85868'; g.fillRect(x-47,X.GY-217,94*Math.max(0,e.hp)/e.max,5);
				K.text(g,'!special',x,X.GY-105,16,'#ffedac','center');
			}
		}
		return {show:show,read:read,save:save,join:join,can:can,reward:reward,rewardKind:rewardKind,handle:handle,resize:resize,
			tick:tick,step:step,under:under,drawPlatforms:drawPlatforms,over:over,pace:pace,award:award,state:function () { return {rounds:rounds,race:!!race,boss:encounter&&encounter.hp,coin:!!coin,pellets:pellets?pellets.spots.length:0}; }};
	};
})();
