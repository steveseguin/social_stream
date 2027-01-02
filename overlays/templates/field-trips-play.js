/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var A = SSO.arcade, K = SSO.kit, T = SSO.trips = {};
	var ink = "#161531", cream = "#fff5ce", gold = "#ffd051", mint = "#7bffee", red = "#f65360";
	var TAU = Math.PI * 2;
	function seed(n) {
		return function () { n = n * 16807 % 2147483647; return n / 2147483647; };
	}
	// All games draw on the same small pixel grid. Bake the landscape once per lighting key.
	function disc(g, color, x, y, r) {
		x = Math.round(x); y = Math.round(y); r = Math.round(r);
		g.fillStyle = color;
		for (var i = -r; i <= r; i++) {
			var span = Math.round(Math.sqrt(r*r - i*i));
			g.fillRect(x - span, y + i, span*2 + 1, 1);
		}
	}
	function scenicLayer(g, w, h, id, phase) {
		var random = seed(916), R = A.rect;
		var palette = [
			["#171642","#633e88","#e178a1","#584276","#3b3059","#222341"],
			["#7f67cb","#ffa79b","#ffe994","#c17c91","#944f78","#553e69"],
			["#2e91d5","#6edce4","#ffefb3","#72b6b8","#458698","#205476"],
			["#4a2b8f","#f86f8a","#ffcd65","#be5670","#843f73","#442960"]
		][phase];
		var sky = g.createLinearGradient(0,0,0,h);
		sky.addColorStop(0,palette[0]); sky.addColorStop(0.61,palette[1]); sky.addColorStop(1,palette[2]);
		R(g,sky,0,0,w,h);
		if (!phase) {
			for (var i=0;i<w*0.4;i++) R(g,i%3 ? "#fffee8" : "#aacaff88",random()*w,random()*h,1,1);
		}
		var cx = Math.round(w * 0.74), cy = Math.round(h * 0.46);
		var glow = g.createRadialGradient(cx,cy,4,cx,cy,61);
		glow.addColorStop(0,"#ffe59b9c"); glow.addColorStop(1,"#ffd47e00");
		R(g,glow,cx-61,cy-61,122,122);
		disc(g,phase ? "#fff3af" : "#fffee0",cx,cy,phase ? 17 : 13);
		if (!phase) {
			disc(g,"#ead8ce",cx-5,cy+3,3); disc(g,"#efe8d8",cx+4,cy-7,2);
		}
		for (i=0;i<15;i++) {
			var x = Math.floor(random()*w), y = Math.floor(random()*h*0.67);
			for (var j=0;j<4;j++) R(g,"#ffddb326",x+random()*35-18,y-j*2,random()*57+5,2);
		}
		for (var k=0;k<3;k++) {
			var shade = palette[k+3];
			if (id==="fossilclub") {
				for(x=-12;x<w;x+=8+Math.round(random()*29)) {
					y=Math.round(h*(0.45+0.15*k+random()*0.24));
					var wide=Math.round(8+random()*44);
					R(g,shade,x,y,wide,h-y);
					R(g,shade,x-6,y+11,wide+12,h-y);
					R(g,"#ffa15350",x,y,wide,2); R(g,"#fdb47144",x,y+2,wide*0.21,11);
					R(g,"#29133232",x+wide-6,y+4,5,h-y);
					for (j=0;j<4;j++) R(g,"#ffa65638",x-3,y+16+j*8,wide+5,2);
				}
			} else {
				var jitter=0;
				for(x=0;x<w;x++) {
					jitter = jitter*0.92 + (random()-0.5)*2;
					y=h*(0.64+k*0.13) + 16*Math.sin(x/47+6.9*k)+9*Math.sin(x/19+5*k)+jitter;
					R(g,shade,x,y,1,h);
					if (k && x%4===0) {
						var fir=Math.round(4+random()*k*5);
						for(j=0;j<fir;j+=2) R(g,shade,x-j/5,y-fir+j,1+j*0.4,3);
					}
				}
			}
		}
	}
	function light(c,t) {
		var fixed=["night","dawn","day","dusk"].indexOf(c.time);
		if(fixed>=0) return [fixed,fixed,0];
		var now=new Date(), hour=c.time==="local" ? now.getHours()+now.getMinutes()/60+now.getSeconds()/3600 : (17.8+t*0.4/c.daylength)%24;
		var keys=[[0,0],[5,0],[6.5,1],[8,2],[16,2],[18,3],[20,0],[24,0]];
		for(var i=1;i<keys.length;i++) {
			var a=keys[i-1], b=keys[i];
			if(hour<=b[0]) {
				var f=(hour-a[0])/(b[0]-a[0]);
				return [a[1],b[1],f*f*(3-2*f)];
			}
		}
	}
	function short(value,n) {
		var chars=Array.from(String(value));
		return chars.length>n ? chars.slice(0,n-1).join("")+"." : chars.join("");
	}
	T.play=function (host,c,ctx,id,title) {
		var sc=K.scene(host,{artPixel:4,pixelated:true,paced:true,fps:Number(c.fps),maxDelta:0.15});
		var cv=sc.cv, g=sc.g, w,h,t=0,layers={},clock=K.breakClock(c);
		var live=!ctx.preview && !ctx.params.has("demo") && (c.session||"").trim();
		var cheer, lastMove=-100, status="", scores=new Map(), best=null, eventEnd=0;
		var P={c:c,g:g,ink:ink,cream:cream,gold:gold,mint:mint,red:red,disc:disc,seed:seed,short:short};
		function rect(x,y,width,height,color) { A.rect(g,color,x,y,width,height); }
		function text(s,x,y,color,scale,limit,align) {
			A.label(g,s,x,y,color||cream,scale||1,align||"center",limit);
		}
		function panel(x,y,width,height,edge,fill) {
			rect(x+2,y,width-4,height,ink); rect(x,y+2,width,height-4,ink);
			rect(x+2,y+2,width-4,height-4,fill||"#28224a");
			rect(x+3,y+1,width-6,1,edge||gold); rect(x+3,y+height-2,width-6,1,edge||gold);
		}
		P.rect=rect; P.text=text; P.panel=panel;
		P.line=function(x,y,u,v,color,n){ A.line(g,color,x,y,u,v,n); };
		P.badge=function(x,y,n,on) {
			panel(x-9,y,18,16,on?mint:gold,on?"#13685f":"#302143");
			text(n,x,y+5,on?mint:gold);
		};
		P.sky=function (height) {
			var phase=light(c,t);
			function backdrop(k) {
				if(!layers[k]) layers[k]=K.bake(w,height,function(b){scenicLayer(b,w,height,id,k);});
				g.drawImage(layers[k],0,0);
			}
			backdrop(phase[0]);
			if(phase[0]!==phase[1]) { g.globalAlpha=phase[2]; backdrop(phase[1]); g.globalAlpha=1; }
			if(c.calm) return;
			for(var i=0;i<7;i++) {
				var x=(t*(3+i%3)+i*131)%(w+60)-60, y=height*(0.22+i%4*0.066);
				rect(x,y,25+i,2,"#ffecd24d"); rect(x+16,y-2,22,2,"#ffeeb635");
			}
			for(i=0;i<4;i++) {
				x=w+27-((t*10+i*8+41)%(w+60)); y=height*0.37+Math.sin(t+i)*3+Math.abs(i-2)*3;
				var flap=Math.round(Math.sin(t*5+i)*2);
				P.line(x,y,x-3,y-flap,ink); P.line(x,y,x+3,y-flap,ink);
			}
		};
		function weather() {
			if(c.weather==="clear"||c.calm) return;
			for(var i=0;i<Math.min(w*0.35,160);i++) {
				var x=(i*123.52+18*Math.cos(t+i*7.2)+w)%w, y;
				if(c.weather==="rain") {
					y=(i*53.33+t*(173+i%5*14))%h;
					rect(x,y,1,5+i%3,"#a7c9f46e");
				} else if(c.weather==="snow") {
					y=(i*53.33+t*(15+i%5*4))%h;
					rect(x,y,i%2+1,i%2+1,"#fffcf5ce");
				} else if(i%2===0) {
					y=h*0.39+(i*83.3)%(h*0.54)+9*Math.sin(t*0.7+i);
					g.globalAlpha=0.5+0.5*Math.sin(t*2+i);
					rect(x-1,y-1,4,4,"#e4f87654"); rect(x,y,2,2,"#fffe92");
				}
			}
			g.globalAlpha=1;
		}
		P.award=function(player,points) {
			if(player.guide) return;
			var previous=scores.get(player.key);
			if(!previous && scores.size>=2048) scores.delete(scores.keys().next().value);
			var record={name:player.name,points:(previous?previous.points:0)+points};
			scores.set(player.key,record);
			if(!best || record.points>best.points) best=record;
		};
		P.note=function(message) {
			if(status===message) return;
			status=message;
			cv.setAttribute("aria-label",title+". "+game.hint+". "+message);
		};
		function hud() {
			var celebrating=cheer && t<eventEnd;
			var label=celebrating ? cheer : c.title||title, time=clock();
			var right=(best && Math.floor(t/5)%2 ? short(best.name,10)+" +"+best.points : game.stat());
			var total=Math.min(w*0.43,Math.max(80,6*Array.from(right).length+18));
			var amt=w>=390 && !celebrating?2:1;
			var timer=time ? Math.min(w*0.2,6*Array.from(time).length+10) : 0;
			var left=Math.min(w-total-14,Math.max(96,Array.from(label).length*6*amt+16+timer));
			panel(5,5,left,23,celebrating?mint:gold,celebrating?"#684186":"");
			text(label,5+(left-timer)/2,amt===2?9:13,cream,amt,left-timer-10);
			if(time) text(time,5+left-timer/2-3,13,mint,1,timer-5);
			panel(w-total-5,5,total,22,mint);
			text(right,w-5-total/2,12,mint,1,total-10);
			if(c.hints) {
				var span=Math.min(w-12,game.hint.length*6+32);
				panel((w-span)/2,h-24,span,20,gold);
				text(game.hint,w/2,h-17,gold,1,span-14);
			}
			if(celebrating && !c.calm) {
				for(var i=0;i<16;i++) {
					var a=TAU*(i/16+(eventEnd-t)*0.15);
					rect(4+left/2+Math.cos(a)*left/2,16+Math.sin(a)*13,2,2,i%2?gold:mint);
				}
			}
		}
		function celebrate(kind,name) {
			if(!c.cheers) return;
			cheer=(kind==="raid"?"RAID":kind==="follow"?"WELCOME":"THANK YOU")+(c.names?"  "+short(name,16):"!");
			eventEnd=t+3;
		}
		var game=T[id](P), hostPlayer={key:"host",name:"Host"};
		function move(who,n) {
			if(n>=1 && n<=game.lanes && game.move(who,n-1)!==false) lastMove=t;
		}
		function chat(name,row) {
			if(row.hasDonation || row.donoValue>0 || row.event==="cheer" || row.event==="superchat") celebrate("support",name);
			var message=row.chatmessage;
			if(message.length>1024) return;
			if(!row.textonly && message.indexOf("<")!==-1) {
				var template=document.createElement("template");
				template.innerHTML=message;
				message=template.content.textContent;
			}
			var match=message.trim().toLowerCase().match(/^!([a-z]+)\s+([1-5])$/);
			if(!match || match[1]!==game.command) return;
			var key=row.userid!=null && row.userid!=="" ? "id:"+row.userid : "name:"+name.toLowerCase();
			move({key:(row.type||"")+":"+key, name:c.names?short(name,14):"Viewer"},Number(match[2]));
		}
		if(live) A.audience(host,c,celebrate,chat);
		function keydown(e) {
			if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!/^[1-5]$/.test(e.key)) return;
			move(hostPlayer,Number(e.key));
		}
		function tap(e) {
			if(!w || e.button!==0) return;
			var bounds=cv.getBoundingClientRect();
			var x=(e.clientX-bounds.left)*w/bounds.width;
			move(hostPlayer,game.pick ? game.pick(x)+1 : Math.floor(x/w*game.lanes)+1);
		}
		cv.setAttribute("role","img");
		cv.setAttribute("aria-label",title+". "+game.hint);
		cv.style.cursor="pointer";
		window.addEventListener("keydown",keydown);
		cv.addEventListener("pointerdown",tap);
		SSO.onCleanup(host,function(){
			window.removeEventListener("keydown",keydown);
			cv.removeEventListener("pointerdown",tap);
		});
		sc.onresize=function(){ layers={}; };
		var quiet=live?30:0;
		sc.frame=function(ctx2d,dt,now) {
			t=now;
			var scale=Math.min(cv.width,cv.height)/270;
			w=Math.round(cv.width/scale); h=Math.round(cv.height/scale);
			// Keep the artwork proportional on panoramic sources and avoid a giant backing canvas.
			w=Math.max(230,Math.min(720,w)); h=Math.max(230,Math.min(660,h));
			g.setTransform(cv.width/w,0,0,cv.height/h,0,0); g.imageSmoothingEnabled=false;
			P.w=w; P.h=h; P.t=t; P.floor=h-(c.hints?28:4);
			var auto=c.idleplay && t>=quiet && t-lastMove>30;
			game.frame(dt,auto);
			weather();
			hud();
		};
	};
})();
