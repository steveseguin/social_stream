/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var A=SSO.arcade, K=SSO.kit;
	var animals=[
		["FOX","#f06525","#ad3524"],["PANDA","#fff3d3","#514757"],["FROG","#9ad530","#36953e"],
		["BUNNY","#ffdfef","#f58395"],["OWL","#ac608a","#6a436c"],["TIGER","#ffad29","#c54c21"],
		["BEAR","#af6437","#864137"],["KOALA","#91acc5","#5e6891"]
	];
	function portrait(p,id,blink) {
		var coat=animals[id][1], dark=animals[id][2], ink=p.ink, white="#fff1ce";
		return K.bake(40,43,function(g) {
			function block(x,y,w,h,c){A.rect(g,c,x+20,y,w,h);}
			function ball(x,y,r,c){p.disc(g,c,x+20,y,r);}
			block(-10,31,21,12,ink);block(-8,31,17,12,dark);block(-5,32,11,11,white);
			for(var side=-1;side<=1;side+=2) {
				var u=side*10;
				if(id===3) {
					block(u-3,2,8,18,ink);block(u-1,0,4,4,ink);
					block(u-2,3,6,16,coat);block(u,4,2,11,dark);
				} else if(id===0||id===4) {
					for(var j=0;j<12;j++) {
						var x=side*(13-Math.floor(j/3));
						block(x-Math.floor(j/3)-1,6+j,Math.floor(j/3)*2+3,1,ink);
						if(j>2) block(x-Math.floor(j/3),6+j,Math.floor(j/3)*2+1,1,j>6?dark:coat);
					}
				} else {
					var large=id===7;
					ball(u,large?17:14,large?8:6,ink);ball(u,large?17:14,large?6:4,id===1?ink:dark);
					ball(u,large?17:14,large?4:2,id===2?coat:id===1?dark:"#ffbaa0");
				}
			}
			ball(0,23,13,ink);block(-14,19,29,11,ink);
			ball(0,23,11,coat);block(-12,20,25,9,coat);
			for(side=-1;side<=1;side+=2) {
				var a=side*7;
				if(id===0) {ball(side*10,26,5,ink);ball(side*10,26,3,white);block(a-3,24,7,7,white);}
				if(id===1) ball(a,22,5,ink);
				if(id===4) {ball(a,22,6,dark);ball(a,22,5,white);}
				if(id===5) {block(side*10-2,17,5,2,ink);block(side*11-1,21,4,2,ink);block(side*10-2,26,5,2,ink);}
				if(id===2) {ball(a,16,6,ink);ball(a,16,5,coat);ball(a,16,4,white);}
				var ey=id===2?15:21, ex=side*(id===2?7:6);
				block(ex-1,ey,3,blink?1:4,ink);
				if(!blink) block(ex,ey,1,1,"#ffffff");
				block(a-2,26,4,2,id===2?"#f58765":"#ff9c91");
				ball(side*8,39,3,ink);ball(side*8,39,2,coat);
			}
			if(id===5){block(-1,12,3,6,ink);block(-5,13,2,3,ink);block(4,13,2,3,ink);}
			if(id===2){block(-6,26,13,1,ink);block(-4,27,9,2,"#ce4750");}
			else if(id===4){block(-2,25,5,2,"#ffab24");block(-1,27,3,2,"#ff841b");}
			else {
				ball(0,29,5,white);
				block(-2,id===7?21:26,5,id===7?7:3,id===3?"#ec658c":ink);
				block(0,28,1,3,ink);block(-2,30,5,1,ink);
			}
		});
	}
	function woods(p,w,h,floor) {
		return K.bake(w,h,function(b) {
			var roll=p.seed(62), R=A.rect, dark="#112c39";
			function leaves(x,y,r) {
				p.disc(b,dark,x,y,r+1);p.disc(b,"#165447",x,y-2,r-1);
				p.disc(b,"#248452",x-1,y-5,r*0.73);
				for(var k=0;k<r;k++) R(b,k%3?"#6ab743":"#97dc60",x-r*0.65+roll()*r,y-r+roll()*r*0.7,roll()*4+2,2);
			}
			for(var side=0;side<2;side++) {
				b.save();
				if(side){b.translate(w,0);b.scale(-1,1);}
				for(var i=0;i<3;i++) {
					var x=i*18-16;
					R(b,dark,x,0,13,floor);
					R(b,"#513142",x,0,9,floor);
					for(var j=0;j<19;j++)R(b,j%2?"#763942":"#311e33",x+roll()*6,roll()*floor,2,12+roll()*15);
					for(j=0;j<3;j++) A.line(b,dark,x,80+j*26,x+36,49+j*25,6);
				}
				for(i=0;i<8;i++) {
					x=i*13;var len=roll()*56+34;
					R(b,dark,x,0,1,len);
					for(j=0;j<5;j++) R(b,"#68bf47",x-2+j%2*2,len-j*5,3,4);
					leaves(x,15+roll()*20,19+roll()*12);
				}
				b.restore();
			}
			R(b,"#12393d",0,floor-7,w,h);
			for(i=0;i<w;i+=11) leaves(i,floor-12+8*Math.sin(i/54),11+roll()*14);
			for(i=0;i<450;i++) R(b,i%3?"#215342":"#2f7660",roll()*w,floor+roll()*(h-floor),roll()*6+2,2);
			for(i=0;i<3;i++){
				x=Math.round((i+0.5)*w/3);
				var span=Math.round(Math.min(46,w/7.5));
				R(b,dark,x-span-2,floor-14,span*2+4,44);
				R(b,"#673743",x-span,floor-12,span*2,40);
				for(j=-span;j<span;j+=4)R(b,j%3?"#854437":"#512235",x+j,floor-7,2,10+roll()*19);
				R(b,"#df9e54",x-span,floor-12,span*2,6); R(b,"#ffd878",x-span+2,floor-12,span*2-4,2);
				for(j=0;j<5;j++) leaves(x-span+j*span/2,floor+30+roll()*4,9);
				for(j=0;j<8;j++) {
					var fx=x-span+roll()*span*2,fy=floor+22+roll()*10;
					R(b,"#fe9292",fx-1,fy,4,2);R(b,"#ffda54",fx,fy-1,2,3);
				}
			}
		});
	}
	SSO.trips.shuttersafari=function(p) {
		var g=p.g, text=p.text, r=p.rect, forest;
		var art=animals.map(function(_,i){return [portrait(p,i,false),portrait(p,i,true)];});
		var samples=new Set(), album=new Set(), guesses=new Map(), spots, target, answer, elapsed, winner, count, ready=false;
		var lastShot, shotTime;
		function begin() {
			var pool=[0,1,2,3,4,5,6,7];
			function take(){return pool.splice(Math.floor(Math.random()*pool.length),1)[0];}
			var missing=pool.filter(function(id){return !album.has(id) && !samples.has(id);});
			if(!missing.length) {
				samples.clear();
				if(album.size===animals.length) album.clear();
				missing=pool.filter(function(id){return !album.has(id);});
			}
			target=missing[Math.floor(Math.random()*missing.length)];
			pool.splice(pool.indexOf(target),1);
			answer=Math.floor(Math.random()*3);
			spots=[take(),take(),take()]; spots[answer]=target;
			guesses.clear(); lastShot=""; winner=null; count=0; elapsed=0; ready=false;
		}
		begin();
		function choose(who,spot) {
			if(ready||guesses.has(who.key)||guesses.size>=4096) return false;
			if(!who.guide) { guesses.delete("auto"); samples.clear(); }
			guesses.set(who.key,{who:who,spot:spot});
			lastShot=who.name; shotTime=elapsed;
			p.note("Find "+animals[target][0]+". "+guesses.size+(guesses.size===1?" photo locked":" photos locked"));
		}
		function finish() {
			ready=true;
			guesses.forEach(function(o){
				if(o.spot!==answer) return;
				// Keep the viewer album on screen when the guide resumes after a quiet spell.
				if(o.who.guide && !album.size) samples.add(target);
				if(!o.who.guide) {
					p.award(o.who,winner?1:3);count++;album.add(target);
					if(!winner)winner=o.who;
				}
			});
			if (window.SSNSound && (guesses.size > (guesses.has("auto") ? 1 : 0))) SSNSound.cue(winner ? "photo" : "miss");
			p.note(animals[target][0]+" at "+(answer+1)+(winner?". First spotter "+winner.name:""));
		}
		function frame(dt,auto) {
			var w=p.w,h=p.h, base=Math.round(h*0.62), t=p.t;
			elapsed+=dt;
			if(!ready && elapsed>=p.c.snaptime) finish();
			if(ready && elapsed>=p.c.snaptime+4) begin();
			if(!ready && auto && elapsed>p.c.snaptime*0.57 && !guesses.size) choose({key:"auto",name:"Guide",guide:true},answer);
			var left=Math.max(0,p.c.snaptime-elapsed);
			p.sky(base+15);
			if(!forest||forest.width!==w||forest.height!==h)forest=woods(p,w,h,base);
			g.drawImage(forest,0,0);
			if(!p.c.calm) for(var j=0;j<6;j++){
				var bx=(t*(8+j*2)+71*j)%(w+40)-20, by=base-51+Math.sin(t*2+j)*13+Math.sin(t+5*j)*12;
				var flap=Math.round(Math.cos(t*11+j)*3);
				r(bx-4,by-flap,3,4,p.gold);r(bx+1,by-flap,3,4,p.red);r(bx-1,by,2,4,p.ink);
			}
			for(var i=0;i<3;i++) {
				var x=Math.round((i+0.5)*w/3);
				var z=Math.min(2,(w/3-11)/40,(base-91)/44);
				var cover=p.c.calm||ready?0:Math.max(0,Math.sin((elapsed-i*1.6)*1.28)-0.54)/0.46;
				var peek=cover*26*z+Math.min(1,Math.max(0,1-elapsed*2.7))*42*z;
				var y=Math.round(base-10-43*z+peek+Math.sin(t*3+i)*1.6);
				g.save();
				g.beginPath();g.rect(x-48,0,96,base-10);g.clip();
				if(ready && i!==answer)g.globalAlpha=0.45;
				g.drawImage(art[spots[i]][!ready&&(t*1.43+i)%4<0.14?1:0],Math.round(x-20*z),y,Math.round(40*z),Math.round(43*z));
				g.restore();
				p.badge(x,base-3,i+1,ready?i===answer:guesses.has("host")&&guesses.get("host").spot===i);
				if(ready && i===answer) {
					var box=Math.ceil(19*z);
					for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2) {
						var k=x+a*box, v=b===1?base-11:y+1;
						r(k-(a===1?6:0),v,8,2,p.gold);r(k,v-(b===1?6:0),2,8,p.gold);
					}
				}
			}
			p.panel(w/2-94,33,188,32,p.mint);
			g.drawImage(art[target][0],w/2-90,34,27,29);
			var label=ready?"SPOT "+(answer+1)+"  "+animals[target][0]:"FIND THE "+animals[target][0];
			text(label,w/2+4,41,p.cream,1,116);
			text(ready?"CLICK":Math.ceil(left)+"s",w/2+73,41,p.gold);
			if(ready) text(winner ? winner.name+" +3   "+count+" RIGHT" : "NEXT PHOTO SOON",w/2+14,53,p.mint,1,146);
			else {
				r(w/2-58,55,142,4,p.ink);r(w/2-58,55,142*left/p.c.snaptime,4,left<4?p.red:p.mint);
				if(lastShot && (album.size || !guesses.has("auto"))) {
					var info=elapsed-shotTime<1.4 ? lastShot+" LOCKED IN" : guesses.size+" LOCKED IN";
					p.panel(w/2-67,65,134,15,p.gold);
					text(info,w/2,69,p.gold,1,124);
				}
			}
			var strip=p.floor-30;
			p.panel(w/2-108,strip,216,28,p.gold);
			for(i=0;i<8;i++) {
				x=w/2-99+i*26;
				r(x,strip+4,18,20,p.ink);
				if(album.has(i)||samples.has(i))g.drawImage(art[i][0],x,strip+4,18,20);
				else text("?",x+9,strip+11,i===target?p.gold:"#807393");
			}
			if(ready && !p.c.calm && elapsed-p.c.snaptime<0.24) {
				g.globalAlpha=0.36*(1-(elapsed-p.c.snaptime)/0.24);r(0,0,w,h,"#fff9cf");g.globalAlpha=1;
			}
		}
		return {command:"snap",lanes:3,hint:"!snap 1 / 2 / 3   One shot each",move:choose,frame:frame,
			stat:function(){return samples.size ? "GUIDE "+samples.size+"/8" : "ALBUM "+album.size+"/8";}};
	};
})();
