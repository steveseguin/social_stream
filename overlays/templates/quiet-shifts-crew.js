/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Adventure-game performances. Each atlas frame shares a boot registration point. */
(function () {
	"use strict";
	var A = SSO.shiftArt;
	var visitors, props, coolProps;
	var guestRows = {fox:0, elf:1, gull:2, seal:3, rover:4};
	function artwork(file) {var img=new Image();img.src=SSO.assetBase()+"overlays/scenery/quiet-shifts/"+file+".webp";return img;}
	A.visitor = function(g,name,frame,x,y,facing,scale) {
		if (!visitors.complete || !visitors.naturalWidth) {
			A.item(g,name==="fox" && frame===3?"curledFox":name,x,y,facing,scale);return;
		}
		var size=(scale || 1)/3;
		g.save();g.translate(x,y);g.scale(facing*size,size);
		g.drawImage(visitors,frame*104,guestRows[name]*80,104,80,-52,name==="gull"?-47:-74,104,80);
		g.restore();
	};
	A.campProp = function(g,frame,x,y,light,scale) {
		if(!props || !props.complete || !props.naturalWidth) return;
		var u=frame%4*120,v=Math.floor(frame/4)*100;
		g.save();g.translate(x,y);g.scale((scale||1)/3,(scale||1)/3);
		g.drawImage(props,u,v,120,100,-60,-94,120,100);
		if(light>.02){
			if(!coolProps) coolProps=palette(props,false,true);
			g.globalAlpha*=light;g.drawImage(coolProps,u,v,120,100,-60,-94,120,100);
		}
		g.restore();
	};
	var walk = [0,1,2,3], work = [4,5,6,7], wipe = [16,17,18,19];
	function loop(frames, phase) { return frames[Math.floor((phase % 1) * frames.length)]; }
	function choose(who, s) {
		var t = s.beatTime, slow = t % 6.7;
		switch (s.pose) {
		case "walk": return loop(walk, s.time * (who === "janitor" ? .72 : .89));
		case "cup":
			if (who === "janitor") return slow < 2.8 ? 10 : slow < 5 ? 9 : 8;
			return slow < 1.6 || slow > 4.4 ? 9 : 10;
		case "sleep": return 13;
		case "sit": return 12;
		case "look": return slow < 4.9 ? 11 : 8;
		case "wave": return t % 3.8 < 2.9 ? 15 : 8;
		case "chop": return loop([4,4,5,5,6,7,7,4],t / 2.15);
		case "cleanPanel": return loop(wipe,t / 2.4);
		case "sweep": return loop(work,t / 2);
		case "polish": return who === "keeper" ? loop(work,t / 2.8) : 16;
		case "scrub": return 14;
		case "laundry": return t%5.6<2.8?14:t%5.6<4.25?15:8;
		case "radio": return who === "pilot" ? (slow < 5.2 ? 19 : 8) : 9;
		case "signal": return t % 4.8 < 2.9 ? 17 : 16;
		case "fish": return who === "keeper" ? (t % 6.3 < 4.6 ? 18 : 19) : 12;
		case "warm": return t % 4.2 < 3.4 ? 17 : 16;
		case "repair": return who === "pilot" && s.cue === "spark" ? 18 : 14;
		case "inspect": return who === "janitor" && slow > 3.7 ? 9 : 14;
		case "dig": case "feed": case "plant": return 14;
		default: return 8;
		}
	}

	// Tint the pilot's gloves in his own hand positions after the elf's present is opened.
	var gloves = [
		[36,83,85,73],[54,83,80,77],[36,78,91,71],[45,75,76,73],
		[55,91,73,92],[68,32,80,34],[89,88,81,85],[78,95,72,91],
		[46,88,74,86],[65,69,75,87],[46,86,84,58],[51,80,96,38],
		[76,87,68,85],[77,92,70,91],[106,103,65,85],[47,88,98,24],
		[78,44,48,60],[74,65,68,70],[74,89,94,69],[49,81,89,54]
	];
	function palette(image, gift, night) {
		var c = document.createElement("canvas"); c.width=image.width; c.height=image.height;
		var g=c.getContext("2d"); g.drawImage(image,0,0); g.globalCompositeOperation="source-atop";
		if (gift) gloves.forEach(function (points,i) {
			var x=i%4*176, y=Math.floor(i/4)*128;
			for(var j=0;j<4;j+=2) {
				A.oval(g,"rgba(172,39,40,.85)",x+points[j],y+points[j+1],5.3,4.2);
				A.line(g,"#ee7859",1,x+points[j]-2,y+points[j+1]-2,x+points[j]+1,y+points[j+1]-2);
			}
		});
		if(night) { g.fillStyle="rgba(27,34,75,.43)";g.fillRect(0,0,c.width,c.height); }
		return c;
	}
	SSO.shiftCrew = function(who,book) {
		var sheet=artwork(who+"-poses"), cold, mittens, coldMittens;
		if(!book.frames && !visitors) visitors=artwork("visitors");
		if(!props && (who==="pilot" || who==="keeper")) props=artwork("camp-and-quay");
		return function(g,s) {
			if (!sheet.complete || !sheet.naturalWidth) {
				if(!book.frames) A.person(g,who,s.x,s.y,s.facing,s.pose,s.time,!!s.seen.openGift);
				return;
			}
			var sequence=book.frames && book.frames[s.pose];
			var frame=sequence ? loop(sequence[1],s.beatTime/sequence[0]) : choose(who,s);
			var t=s.time, depth=s.depth || 1, working=s.pose==="scrub" || s.pose==="cleanPanel";
			var sx=frame%4*176, sy=Math.floor(frame/4)*128, gift=who==="pilot" && s.seen.openGift;
			var light=s.night || 0, warm=who==="pilot" ? Math.max(0,1-Math.abs(s.x-213)/35)*Math.min(1,s.fuel/22) : 0;
			var stride=(t*.72)%1, hop=s.walk && who==="janitor" ? 3.8*Math.pow(Math.sin(stride*Math.PI),2) : 0;
			g.save(); g.translate(s.x,s.y); g.scale(depth,depth);
			if(book.reflection) {
				g.save();g.scale(s.facing/2.55,-.31/2.55);
				for(var band=0;band<7;band++){
					var y=-16*(band+1);
					g.globalAlpha=book.reflection*Math.pow(1-band/7,1.4);
					g.drawImage(sheet,sx,sy+120+y,176,16,-58+band*.25*Math.sin(t*2+band),y,176,16);
				}
				g.restore();
			}
			A.oval(g,"rgba(24,25,44,.3)",-2,0,10-hop*.5,1.7-hop*.12);
			g.translate(0,-hop);g.scale(s.facing/2.55,1/2.55);
			var breath=Math.sin(t*(s.pose==="sleep"?1.35:2.2));
			if(s.pose==="cleanPanel"){
				var step=Math.max(0,Math.min(1,((s.progress*3)%1-.52)/.44));
				g.translate(0,-1.8*Math.sin(step*Math.PI));
			}
			var lean=working ? .047*Math.sin(s.beatTime*3.1) : s.pose==="fish" ? .025*Math.sin(t*1.7) : .008*breath;
			g.transform(1,0,lean,1+breath*.009,0,0);
			if(gift && !mittens) mittens=palette(sheet,true,false);
			g.drawImage(gift?mittens:sheet,sx,sy,176,128,-58,-120,176,128);
			if(light>.02) {
				if(!cold) cold=palette(sheet,false,true);
				if(gift && !coldMittens) coldMittens=palette(mittens,false,true);
				g.globalAlpha=light*(1-warm*.75);
				g.drawImage(gift?coldMittens:cold,sx,sy,176,128,-58,-120,176,128);
				g.globalAlpha=1;
			}
			// Props follow the hand or rod tip in the selected drawing.
			if(who==="pilot" && s.pose==="fish") {
				var lift=4*Math.sin(t*1.6);
				A.line(g,"#86552e",2.7,20,-31,56,-57+lift);A.line(g,"#c1a178",1.8,56,-57+lift,70,-60+lift);
				A.line(g,"rgba(207,228,231,.76)",1,70,-60+lift,64,3);
			}
			if(who==="keeper" && s.pose==="fish") {
				var tip=frame===18 ? [73,-72] : [76,-95];
				A.line(g,"rgba(208,222,219,.7)",1,tip[0],tip[1],tip[0]+10+2*Math.sin(t),-5);
			}
			if(who==="keeper" && s.pose==="scrub") {
				var bx=65+13*Math.sin(t*3.1);
				A.line(g,"#bc9970",2.8,48,-17,bx,-2);A.line(g,"#a89875",5,bx-7,-1,bx+6,-1);
			}
			if(who==="keeper" && s.pose==="laundry" && frame!==8) {
				A.item(g,"sock",frame===14?55:45,frame===14?-3:-75,1,1.9);
			}
			if(who==="keeper" && s.pose==="signal") {
				A.glow(g,frame===17?52:-15,frame===17?-75:-22,15,"255,199,97",.6);
			}
			if((who==="pilot" || who==="keeper") && s.pose==="cup") {
				var cx=frame===9?21:23, cy=frame===9?-58:-76;
				for(var i=0;i<3;i++){
					var u=(t*.4+i/3)%1;
					A.oval(g,"rgba(247,233,208,"+(.42*(1-u))+")",cx+Math.sin(u*5+i)*3-u*4,cy-u*17,1.2+u*2.4,2+u*2);
				}
			}
			g.restore();
		};
	};
})();
