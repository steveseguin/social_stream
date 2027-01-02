/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var A=SSO.arcade;
	var fishArt=[
		"........kkkkkk..........",
		".......kaaaaaak.........",
		".kk...kkwwwwwwkk........",
		".kakkkaahhhhhhaakk......",
		"..kaakhaaaaaaaahaakk....",
		"...kakaaawwaawwaaaka....",
		"...kakaaaaaaaawawkwwk...",
		"..kaaksaaassaaaaaaak....",
		".kakkksssswwwwwwwkk.....",
		".kk...kkkkssakkkk.......",
		"..........kkk..........."
	];
	var species=[
		["SUN CARP","#f87125","#b03538"],["MOSS BASS","#73b852","#286552"],["PEARL KOI","#f5baa0","#d44945"],
		["BLUE FIN","#509eea","#334bb3"],["PLUM PERCH","#b574f4","#8046b3"],["MOON RAY","#39d7ca","#188495"],
		["PINK SNAPPER","#ff668b","#bc3262"],["STAR KOI","#ffc533","#d4671c"]
	];
	var cat=A.stamp([
		"..kk..........kk..","..kakk......kkak..","..kaoakkkkkkaoak..","..kaaaaaaaaaaaak..",
		".kaaooaaaaaooaak..",".kaaaakaaakaaaak..",".kaaaakwawkawaak..","..kawwwwoowwwwk...",
		"...kkwwwwwwwkk....","..krrrrrrrrrrrk...","..korrkrrrkoook...","..kaaakooakaaak...",
		"..kaawkwwwkwaak...","..kaawkwwwkwaak...","...kkkwwwwwkkk....","....kkkkkkkkk....."
	],{k:"#211632",a:"#f09142",o:"#ab4227",w:"#fff3ca",r:"#e7324c"});
	SSO.trips.lanternlake=function (p) {
		var g=p.g, r=p.rect, line=p.line, text=p.text, ink=p.ink, gold=p.gold;
		var casts=new Map(), book=new Set(), record=0, recent=null, next=0, turn=0, caught=0;
		var sprites=species.map(function (s) {
			return A.stamp(fishArt,{a:s[1],s:s[2],k:ink,h:"#ffd88c",w:"#fff3c5"});
		});
		var bank, landed=[null,null,null];
		function slot(i){ return Math.round(94+(p.w-105)*(i+0.5)/3); }
		function fish(id,x,y,direction,scale,tilt) {
			g.save(); g.translate(Math.round(x),Math.round(y)); g.rotate(tilt || 0);
			g.scale(direction*scale,scale);
			g.drawImage(sprites[id],-11,-5);
			g.restore();
		}
		function cast(who,spot) {
			if(casts.has(who.key)||casts.size>=512) return false;
			var speciesId=spot*2+Math.floor(Math.random()*3);
			if(Math.random()<0.09) speciesId=7;
			var kg=Math.round((1.2+Math.random()*5+spot*0.7)*(speciesId===7?3:1)*10);
			casts.set(who.key,{who:who,spot:spot,start:p.t||0,id:speciesId,weight:kg});
			if (!who.guide && window.SSNSound) SSNSound.cue("cast", 600);
			p.note(who.name+" cast at "+(spot+1));
		}
		function land(f) {
			casts.delete(f.who.key);
			if(!f.who.guide) {
				p.award(f.who,f.weight);
				landed[f.spot]={time:p.t, name:f.who.name, kg:(f.weight/10).toFixed(1)};
				caught++;
				book.add(f.id);
			}
			var high=!f.who.guide && f.weight>record;
			if(high) record=f.weight;
			if (!f.who.guide && window.SSNSound) SSNSound.cue(f.id===7 ? "rare" : high ? "record" : "splash", 600);
			if(!recent || p.t-recent.time>0.6 || high || recent.f.who.guide) {
				recent={time:p.t, f:f, high:high};
				p.note(f.who.name+" landed "+species[f.id][0]+" "+(f.weight/10).toFixed(1)+" kg");
			}
		}
		function shore(y) {
			var w=p.w;
			if(!bank || bank.width!==w) bank=SSO.kit.bake(w,57,function(ctx){
				var roll=p.seed(514), R=A.rect;
				for(var x=1;x<w;x+=13+Math.floor(roll()*19)) {
					var n=Math.floor(roll()*10)+6, tile=roll()>0.5?"#5f3049":"#304069";
					R(ctx,"#241f43",x,57-n,20,n);
					R(ctx,tile,x-2,54-n,24,4);
					R(ctx,"#a65155",x,53-n,19,1);
					for(var j=0;j<4;j++) R(ctx,roll()<0.62?"#ffb44d":"#66314e",x+3+j*4,60-n,2,3);
				}
				x=Math.round(w*0.34);
				for(var i=0;i<3;i++){
					var y=47-i*10, half=21-i*4;
					R(ctx,"#49233a",x-half+7,y,half*2-14,11);
					for(j=0;j<half-8;j+=4) R(ctx,"#ffbd5f",x-half+9+j*2,y+4,3,4);
					for(j=0;j<half;j++) {
						var drop=Math.floor(8*Math.pow(j/half,0.65));
						R(ctx,ink,x-j,y-7+drop,2,5); R(ctx,ink,x+j,y-7+drop,2,5);
						R(ctx,"#ee8150",x-j,y-7+drop,1,1); R(ctx,"#ee8150",x+j,y-7+drop,1,1);
					}
				}
				R(ctx,ink,x,7,2,14); R(ctx,gold,x-1,11,4,3);
			});
			g.drawImage(bank,0,y-57);
		}
		function pier(y,t) {
			for(var i=0;i<4;i++) {
				var x=i*25+4;
				r(x,y-5,7,33,ink);r(x+1,y,2,22,"#8a4a45");r(x-2,y+16,12,1,"#eee1bf");
			}
			r(0,y-3,89,9,ink);
			for(i=0;i<6;i++) {
				r(i*15,y-2,14,4,"#ab5342");r(i*15,y-2,14,1,"#fcb559");
			}
			r(12,y-80,4,76,ink);r(12,y-80,1,74,"#d07840");
			r(4,y-80,32,4,ink);line(15,y-64,27,y-76,ink,2);
			g.save();g.translate(31,y-78);g.rotate(0.09*Math.sin(t*1.4));
			r(0,0,1,12,ink);
			var glow=g.createRadialGradient(0,21,2,0,21,30);
			glow.addColorStop(0,"#ffb330c0");glow.addColorStop(1,"#ff712100");
			r(-30,-10,60,60,glow);
			r(-5,10,10,23,ink); r(-8,13,16,16,"#e24321");r(-5,13,10,16,"#ffad1f");r(-3,13,6,16,"#fff285");
			for(i=0;i<3;i++) r(-7,16+i*4,14,1,"#ec401d80");
			r(-1,33,3,6,p.red);g.restore();
			var bob=Math.round(Math.sin(t*3));
			for(i=0;i<13;i++) {
				x=51-i;
				var ty=y-7-i*0.45-Math.sin(i*0.3+t*3)*3;
				r(x,ty,5,4,ink);r(x,ty+1,5,2,i%5<3?"#e88c3a":"#9f3f2e");
			}
			g.drawImage(cat,43,y-35+bob,36,32);
			if(t%4<0.16) r(53,y-25+bob,14,3,"#f09142");
			line(68,y-13,96,y-48+bob,ink,3);line(69,y-14,97,y-49+bob,gold);
			line(97,y-49+bob,113,y-51,ink,2);
		}
		function frame(dt,auto) {
			var w=p.w, h=p.h, t=p.t, horizon=Math.round(h*0.50), dock=horizon+27;
			if(auto && t>=next) {
				cast({key:"guide"+turn%4,name:"Guide",guide:true},[1,0,2][turn%3]);
				next=t+Math.max(2.4,p.c.reeltime/2); turn++;
			}
			p.sky(horizon); shore(horizon);
			var water=g.createLinearGradient(0,horizon,0,h);
			water.addColorStop(0,"#387692");water.addColorStop(0.5,"#114e6e");water.addColorStop(1,"#161a47");
			r(0,horizon,w,h-horizon,water);
			var i,x,y;
			for(i=0;i<38;i++) {
				y=horizon+i;
				x=Math.sin(i*0.5+t*1.8)*(2+i*0.08);
				g.globalAlpha=0.5-i*0.012;
				g.drawImage(bank,0,56-i,w,1,x,y,w,1);
			}
			g.globalAlpha=1;
			for(i=0;i<96;i++) {
				x=i%4?(w*0.74+Math.sin(i*271.1+t)*(i*0.27+3)):(w*0.34+Math.sin(i*15.17+t)*12);
				r(x,horizon+2+i*0.67,2+Math.sin(i+t)*2+3,1,i%3?"#ffb95183":"#fff2a7ad");
			}
			for(i=0;i<72;i++) {
				x=(t*4+i*31.64)%w; y=horizon+(h-horizon)*((i*0.419)%1);
				r(x,y,5+i%8,1,"#99fffc47");
			}
			for(i=0;i<8;i++) {
				var dir=i%2?1:-1;
				x=((t*(8+i)+i*107)%(w+40))-20; if(dir===-1)x=w-x;
				y=horizon+48+((i*43)%(h-horizon-63))+Math.sin(i+t*2)*3;
				g.globalAlpha=0.4; fish(i,x,y,dir,1,0.07*Math.sin(i+t*5)); g.globalAlpha=1;
			}
			for(i=0;i<6;i++) {
				x=i<3?w-6-16*i:7+16*(i-3); y=horizon+46+Math.sin(i*114)*12;
				r(x-9,y,18,4,"#122e45");r(x-8,y-2,16,4,"#3ba47a");r(x-6,y-2,11,1,"#92e88a");
				if(i%2) {r(x-4,y-6,8,4,"#ff76a3");r(x-1,y-8,3,5,"#fff1de");}
			}
			pier(dock,t);
			var active=[null,null,null], counts=[0,0,0];
			casts.forEach(function (f) {
				if(t-f.start>=p.c.reeltime) {land(f);return;}
				if (!f.who.guide && !f.reeling && t-f.start >= p.c.reeltime-0.72) {
					f.reeling = true;
					if (window.SSNSound) SSNSound.cue("reel", 800);
				}
				counts[f.spot]++;
				if(!active[f.spot] || active[f.spot].who.guide) active[f.spot]=f;
			});
			for(i=0;i<3;i++) {
				x=slot(i);y=dock+7+Math.round(2*Math.cos(t*3+i));
				var f=active[i];
				if(f) {
					var progress=(t-f.start)/p.c.reeltime, u=Math.min(1,progress*5), bite=Math.max(0,progress-0.77)/0.23;
					var bx=113+(x-113)*u, by=dock-51+(y-dock+51)*u-90*u*(1-u)+Math.sin(24*bite)*3;
					line(113,dock-51,bx,by,"#fff1c8a6");
					r(bx-3,by-6,7,8,ink);r(bx-2,by-5,5,3,p.red);r(bx-2,by-2,5,3,cream);
					if(!f.who.guide || counts[i]>1) {
						var who=counts[i]>1 ? counts[i]+" rods" : f.who.name;
						p.panel(x-25,dock+39,50,14,p.mint);text(who,x,dock+43,p.mint,1,44);
					}
					r(x-16,y+9,32,3,ink);
					r(x-16,y+9,progress*32,2,bite>0?gold:p.mint);
					if(bite>0) fish(f.id,x-21*(1-bite),y+10+(1-bite)*21,1,1.2,-0.55);
				}
				var rip=6+((t*11+i*3)%12);
				r(x-rip,y+3,rip*2,1,"#a2ffec96");r(x-rip/2,y+5,rip,1,"#cfffff70");
				p.badge(x,dock+21,i+1,!!f);
				var catchAt=landed[i];
				if(!f && catchAt && t-catchAt.time<2.8) {
					var width=Math.min(104,Math.floor((w-105)/3)-2);
					p.panel(x-width/2,dock+39,width,15,gold);
					text(p.short(catchAt.name,Math.max(2,Math.floor(width/6)-7))+" "+catchAt.kg+"kg",x,dock+43,gold,1,width-6);
				}
			}
			if(recent && t-recent.time<2.65) {
				var age=t-recent.time, result=recent.f;
				x=slot(result.spot);y=dock+4;
				if(age<0.9) {
					var a=age/0.9;
					fish(result.id,x+(w/2-x)*a,y*(1-a)+57*a-142*a*(1-a),-1,1.5,Math.sin(a*6)*0.65);
					for(i=0;i<9;i++) r(x+(i-4)*age*12,y-84*age*(0.9-age)+i%3,2,2,p.mint);
				}
				if(age>0.65) {
					p.panel(w/2-91,34,182,34,recent.high?gold:p.mint);
					fish(result.id,w/2-62,51,1,2,0);
					text((recent.high?"BEST  ":"")+result.who.name,w/2+23,40,gold,1,120);
					text(species[result.id][0]+" "+(result.weight/10).toFixed(1)+" KG",w/2+23,53,cream,1,118);
				}
			}
			if(caught) text("RECORD "+(record/10).toFixed(1)+" KG",w/2,p.floor-9,p.mint);
		}
		var cream=p.cream;
		return {command:"cast",lanes:3,hint:"!cast 1 / 2 / 3   Reel in a fish",move:cast,frame:frame,
			pick:function(x){return SSO.clamp(Math.floor((x-94)*3/(p.w-105)),0,2);},
			stat:function(){return "FISH "+book.size+"/8";}};
	};
})();
