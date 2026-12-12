/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Activities are little silent scenes. Beats start after the character reaches the mark.
   Tier 0 is ordinary life, 1 is occasional, 2 is rare and 3 is an exceptionally rare visit. */
(function () {
	"use strict";
	var A = SSO.shiftArt, stories = SSO.shiftStories, PI = Math.PI;
	var beat=SSO.shiftScript.beat, scene=SSO.shiftScript.scene;
	function lerp(a,b,p) { return a+(b-a)*Math.max(0,Math.min(1,p)); }
	function wander(g, sprite, x, dest, y, p, scale) {
		var xx=lerp(x,dest,p), yy=y-Math.abs(Math.sin(p*PI*12))*1.2, facing=dest>x?1:-1;
		if(sprite==="fox") A.visitor(g,sprite,Math.floor(p*24)%2,xx,yy,facing,scale);
		else A.item(g,sprite,xx,yy,facing,scale);
	}
	function flakes(g,t,b) {
		for(var i=0;i<48;i++){
			var x=b.x+((i*91.7+t*(3+i%4)+Math.sin(t*.3+i)*4)%b.w);
			var y=b.y+((i*137.3+t*(5+i%7))%b.h);
			A.box(g,i%4?"rgba(224,236,253,.42)":"rgba(255,247,222,.78)",x,y,i%7===0?1.3:.8,.9);
		}
	}
	function stars(g,t,b) {
		var height=Math.max(1,103-b.y);
		for(var i=0;i<34;i++){
			var a=Math.max(0,Math.sin(t*(.25+i%4*.08)+i*5.1));
			if(a>.48) A.box(g,"rgba(194,222,246,"+(a*.62)+")",b.x+(i*97.67+17)%b.w,b.y+(i*53.6+3)%height,1,.8);
		}
	}
	function sleep(g,s) {
		for(var i=0;i<2;i++){var p=(s.time*.22+i*.5)%1;g.globalAlpha=.48*(1-p);
			A.line(g,"#e7eff1",.7,s.x+4+p*6,s.y-23-p*6,s.x+6+p*6,s.y-23-p*6);
			A.line(g,"#e7eff1",.7,s.x+6+p*6,s.y-23-p*6,s.x+4+p*6,s.y-21-p*6);}
		g.globalAlpha=1;
	}
	function smoke(g,x,y,t,wind,height,strength) {
		for(var i=0;i<7;i++){
			var p=(t*.16+i/7)%1, spread=1+p*3;
			var drift=wind*p*p+Math.sin(p*7-t*.5)*p*2;
			g.save();g.translate(x+drift,y-height*p);g.scale(1.4,.82);
			A.glow(g,0,0,spread*1.85,"202,198,198",strength*Math.sin(PI*p)*(1-p));g.restore();
		}
	}
	function ring(g,x,y,p,color) {
		g.save();g.globalAlpha*=Math.max(0,1-p);g.strokeStyle=color;g.lineWidth=.8;g.beginPath();
		g.ellipse(x,y,1+10*p,.5+3*p,0,0,PI*2);g.stroke();g.restore();
	}
	function sleigh(g,x,y,t,parked) {
		A.item(g,"sleigh",x,y,1,1.3); if (!parked) A.item(g,"santa",x+1,y-3,1,.83);
		A.line(g,"#be9263",.7,x+6,y-6,x+19,y-3);
		for(var i=0;i<2;i++){var bob=parked?0:Math.sin(t*5+i)*1.3;A.item(g,"deer",x+18+i*12,y+bob,1,.9);}
	}
	function campfire(g,s,fuel) {
		var heat=Math.max(0,Math.min(1,fuel/25)), t=s.time;
		A.campProp(g,4,213,196,s.night*.8);
		if(!heat)return;
		g.save();g.globalAlpha=heat;
		var frame=Math.floor(t*5)%6;
		A.campProp(g,frame<4?frame:6-frame,213,196,0);
		for(var j=0;j<3;j++) {
			var u=(t*.5+j/3)%1;
			g.globalAlpha=heat*Math.sin(PI*u)*(1-u);
			A.box(g,"#ffb460",213+Math.sin(t+j)*2-u*4,185-u*12,.63,.82);
		}
		g.restore();
	}
	var camp = stories.northpolelayover = { home:239, floor:193, speed:9.5, person:"pilot",
		scenery:function(g,s,b){
			var fuel=s.fuel;
			if(s.cue==="foxFire") fuel=Math.max(fuel,12+s.progress*40);
			if(s.cue==="foxOut") fuel=Math.max(fuel,55);
			if(s.cue==="spark") fuel=Math.max(fuel,(s.progress-.35)*65);
			var flicker=.86+.09*Math.sin(s.time*7)+.05*Math.cos(s.time*11), heat=Math.min(1,fuel/30);
			g.save();g.globalAlpha=s.night;stars(g,s.time,b);g.restore();
			g.save();g.translate(213,194);g.scale(1,.29);
			A.glow(g,0,0,32,"255,154,62",heat*flicker*(.38+s.night*.4));g.restore();
			A.glow(g,323.5,122,8,"255,189,91",(.27+s.night*.25)*flicker);
			smoke(g,213,184,s.time,-10,19,heat*.31);
			A.campProp(g,8,238,193,s.night);campfire(g,s,fuel);
			if(s.pose==="fish") A.campProp(g,8,s.x,193,s.night);
			A.campProp(g,7,129,201,s.night);
			A.campProp(g,5,284,196,s.night);
			if(s.logs>0) A.campProp(g,6,299,196,s.night,.48+.1*Math.min(s.logs,5));
			A.campProp(g,11,263,189,s.night,.82);
			if (s.seen.elfGift && !s.seen.openGift && s.cue!=="unwrap") A.item(g,"gift",232,193);
			if (s.seen.openGift) { A.line(g,"#a67a68",.8,248,181,250,187);A.item(g,"boot",250,188,1,.7); }
			if (s.tracks) A.trail(g,243,194,19,"rgba(90,112,151,.55)");
		},
		front:function(g,s,b){
			if(s.pose==="sleep") sleep(g,s);
			else if(!s.walk && (s.pose==="look" || s.pose==="warm")){
				var u=(s.time*.26)%1;
				if(u<.52) A.oval(g,"rgba(226,233,242,"+(.23*Math.sin(u*PI/.52))+")",s.x+s.facing*(7+u*12),s.y-31-u*5,1+u*4,.6+u*2);
			}
			flakes(g,s.time,b);
		},
		next:function(s,n){
			if(s.date.getMonth()===11 && s.date.getDate()===24 && n>=2 && !s.seen.christmasEve && s.seen.signal) return "christmasEve";
			if(s.date.getMonth()===11 && s.date.getDate()===24 && !s.seen.signal && n>=1) return "signal";
			if(s.seen.elfGift && !s.seen.openGift) return "openGift";
			if(s.fuel<10 && !s.seen.fox && n>=3) return "fox";
			if(s.fuel<14 && !s.logs) return "split";
			if(s.fuel<=0 && s.logs) return "relight";
			if(s.visits>=2 && n>=8 && !s.seen.elfGift) return "elfGift";
		},
		effects:{}, activities:[]
	};
	camp.focus={coffee:232,foxIn:295,foxFire:219,foxOut:278,elfIn:295,elfSqueak:248,elfTiptoe:244,elfBoot:276,present:237,flyby:218,propeller:192,parked:211,bucket:190,owl:276,nose:327,march:230,parcel:204};
	var C=camp.effects;
	C.coffee=function(g,s){A.campProp(g,10,231,193,s.night,.9);};
	C.kindling=function(g,s,p){A.line(g,"#bb8251",2,lerp(223,214,p),191-p*2,lerp(227,218,p),190-p*2);};
	C.spark=function(g,s,p){A.glow(g,s.x-12,s.y-19,4,"255,181,83",Math.sin(p*PI)*.46);};
	C.chips=function(g,s){
		var p=(s.beatTime/2.15)%1;
		if(p<.5 || p>.84) return;
		p=(p-.5)/.34;
		for(var i=0;i<4;i++) A.box(g,"#e9ba81",284+p*(4+i*2),186+p*4-Math.sin(p*PI)*(3+i),1.5,.8);
	};
	C.foxIn=function(g,s,p){var x=lerp(340,228,p);wander(g,"fox",340,228,194,p,1);A.line(g,"#a47e5b",1.4,x-10,188,x-16,185);};
	C.foxFire=function(g,s,p){A.visitor(g,"fox",p<.25?2:3,228,194,-1,1);};
	C.foxOut=function(g,s,p){wander(g,"fox",228,365,194,p,1);A.trail(g,228,194,Math.ceil(24*p),"#8a9abc");};
	C.elfIn=function(g,s,p){var x=lerp(325,248,p);A.visitor(g,"elf",Math.floor(p*20)%2,x,193-Math.abs(Math.sin(p*38)),-1,1.03);A.item(g,"gift",x-5,184,-1,.8);};
	C.elfSqueak=function(g,s,p){A.visitor(g,"elf",3,248,193+p,-1,1.03);A.item(g,"gift",244,192,-1,.8);A.item(g,"boot",247,193,1,.65);
		if(p<.45){A.line(g,"#fde4aa",.8,243,189,240,187);A.line(g,"#fde4aa",.8,244,187,243,184);}};
	C.elfTiptoe=function(g,s,p){var x=lerp(248,237,p);A.item(g,"boot",247,193,1,.65);A.visitor(g,"elf",p>.65?2:Math.floor(p*8)%2,x,193-Math.abs(Math.sin(p*18)),-1,1.03);
		A.item(g,"gift",x-5,185+8*p,-1,.8);};
	C.elfBoot=function(g,s,p){A.item(g,"gift",232,193);A.item(g,"boot",247,193,1,.65);A.visitor(g,"elf",Math.floor(p*22)%2,lerp(237,327,p),193-Math.abs(Math.sin(p*36)),1,1.03);};
	C.present=function(g){A.item(g,"gift",232,193);A.item(g,"boot",247,193,1,.65);};
	C.unwrap=function(g,s,p){if(p<.55)A.item(g,"gift",232,193);else {A.box(g,"#c73740",232,185,3,4);A.box(g,"#ffa493",232,185,2,1);A.box(g,"#c73740",238,185,3,4);}};
	C.propeller=function(g,s){
		g.save();g.translate(191.7,138.4);g.scale(.42,1);g.rotate(s.time*10);
		A.line(g,"#6a5661",2.6,0,-12,0,12);A.box(g,"#d1b17c",-1,-12,2,2);g.restore();
	};
	C.flyby=function(g,s,p,b){if(p>.45)C.propeller(g,s);sleigh(g,lerp(b.x-42,b.x+b.w+35,p),62-Math.sin(p*PI)*17,s.time,false);};
	C.parked=function(g,s){sleigh(g,166,191,s.time,true);g.save();g.translate(237,188);g.rotate(-.31+Math.sin(s.time*1.4)*.02);A.item(g,"santa",0,0,-1,1.35);g.restore();};
	C.bucket=function(g,s){C.parked(g,s);A.item(g,"bucket",194,195);};
	C.sink=function(g,s,p){if(p<.75)A.item(g,"thermos",lerp(138,129,p),193+3*p,1,.8);ring(g,129,196,p,"#bfebf2");};
	C.catchThermos=function(g,s,p){A.item(g,"thermos",130+5*p,196-Math.sin(p*PI/2)*12);ring(g,129,196,p,"#bfebf2");};
	C.hare=function(g,s,p){var x=lerp(305,125,p);A.item(g,"hare",x,194-Math.abs(Math.sin(p*26))*4,-1);};
	C.owl=function(g,s,p){A.item(g,"owl",lerp(360,273,Math.min(1,p*3)),lerp(134,166,Math.min(1,p*3))+Math.sin(p*18),-1);};
	C.snowman=function(g,s,p){g.save();g.translate(280,192);g.scale(1,Math.min(1,.2+p));A.item(g,"snowman",0,0,1,1.35);g.restore();};
	C.nose=function(g,s,p){var x=326+Math.sin(p*PI)*9;A.item(g,"deer",x,179,-1,.9);A.glow(g,x-6,172,5,"255,65,50",Math.sin(p*PI)*.8);};
	C.parcel=function(g,s,p){var x=lerp(150,237,p),y=lerp(37,192,p);A.item(g,"gift",x,y);if(p<.95){A.oval(g,"#f1d9a4",x,y-11,7,2.5);A.line(g,"#bca2a1",.6,x-5,y-11,x,y-4);A.line(g,"#bca2a1",.6,x+5,y-11,x,y-4);}};
	C.postcard=function(g,s){A.item(g,"postcard",s.x+7,177);};
	C.constellation=function(g,s,p){var pts=[[169,41],[175,37],[181,39],[185,33],[191,32],[194,27]];g.save();g.globalAlpha=Math.sin(p*PI)*.8;for(var i=1;i<pts.length;i++){A.line(g,"#80ddcd",.6,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]);A.item(g,"star",pts[i][0],pts[i][1],1,.5);}g.restore();};
	C.fish=function(g,s,p){A.item(g,"fish",lerp(128,144,p),196-Math.sin(p*PI)*14);};
	C.march=function(g,s,p){for(var i=0;i<3;i++)wander(g,"hare",320+i*10,143+i*10,194,p,.85-i*.13);};
	C.toy=function(g,s,p){g.save();g.translate(lerp(289,158,p),193);g.scale(.42,.42);sleigh(g,0,0,s.time,false);g.restore();};
	var N=camp.activities;
	N.push(
		scene("coffee",0,[beat(239,"cup",9,"coffee"),beat(238,"sit",11,"coffee")]),
		scene("icefish",0,[beat(151,"fish",17,null,-1),beat(149,"look",5,null,-1)]),
		scene("warmHands",0,[beat(224,"warm",10,null,-1),beat(225,"look",4,null,-1)]),
		scene("split",0,[beat(263,"chop",12,"chips"),beat(278,"inspect",5)],{finish:function(s){s.logs=Math.min(5,s.logs+3);}}),
		scene("stoke",0,[beat(281,"inspect",3),beat(222,"feed",7,"kindling",-1)],{when:function(s){return s.logs>0 && s.fuel<60;},finish:function(s){s.logs--;s.fuel=Math.min(100,s.fuel+48);}}),
		scene("relight",0,[beat(221,"inspect",4,null,-1),beat(221,"repair",6,"spark",-1)],{when:function(s){return !s.fuel && s.logs>0;},finish:function(s){s.logs--;s.fuel=77;}}),
		scene("signal",0,[beat(262,"radio",11),beat(264,"wave",4),beat(262,"radio",6)]),
		scene("nap",0,[beat(238,"sit",5),beat(238,"sleep",19)]),
		scene("loseFlask",1,[beat(148,"cup",4,null,-1),beat(148,"inspect",4,"sink",-1)],{once:true}),
		scene("thermos",1,[beat(150,"fish",8,null,-1),beat(150,"fish",4,"catchThermos",-1),beat(145,"cup",6,"coffee",-1)],{once:true,when:function(s){return s.seen.loseFlask;}}),
		scene("fox",1,[beat(238,"sleep",9,"foxIn"),beat(238,"sleep",8,"foxFire"),beat(238,"sleep",6,"foxOut")],{when:function(s){return s.fuel<35;},finish:function(s){s.fuel=72;s.tracks=65;}}),
		scene("sleigh",2,[beat(150,"fish",7,"flyby",-1),beat(194,"repair",8,"propeller"),beat(194,"look",5)]),
		scene("elfGift",2,[beat(238,"sleep",9,"elfIn"),beat(238,"sleep",3,"elfSqueak"),beat(238,"sleep",4,"elfTiptoe"),beat(238,"sleep",10,"elfBoot"),beat(238,"sleep",4,"present")],{once:true}),
		scene("openGift",1,[beat(239,"inspect",7,"unwrap",-1),beat(247,"inspect",4,null,-1)],{once:true,when:function(s){return s.seen.elfGift;}}),
		scene("hare",1,[beat(220,"feed",7,"hare",-1),beat(220,"look",4,null,-1)]),
		scene("owl",2,[beat(263,"radio",6,"owl"),beat(263,"look",6,"owl")]),
		scene("snowman",1,[beat(276,"dig",9,"snowman"),beat(271,"sit",8,"snowman")]),
		scene("redNose",2,[beat(238,"sleep",11,"nose")]),
		scene("airmail",2,[beat(239,"look",8,"parcel"),beat(238,"inspect",6,"postcard")]),
		scene("skyMap",3,[beat(239,"look",14,"constellation")]),
		scene("jumpingFish",1,[beat(151,"fish",6,null,-1),beat(151,"look",3,"fish",-1)]),
		scene("snowParade",3,[beat(238,"sleep",14,"march")]),
		scene("toySleigh",3,[beat(265,"radio",12,"toy")]),
		scene("christmasEve",3,[beat(254,"look",6,"parked",-1),beat(198,"feed",12,"bucket",-1),beat(219,"feed",6,"parked",-1)],
			{when:function(s){return s.date.getMonth()===11 && s.date.getDate()===24 && s.seen.signal;},finish:function(s){s.fuel=80;}})
	);

	var cone;
	function beacon(g,x,y,end,alpha){
		if(!cone){
			cone=document.createElement("canvas");cone.width=256;cone.height=48;
			var ctx=cone.getContext("2d"), pixels=ctx.createImageData(256,48);
			for(var col=0;col<256;col++) for(var row=0;row<48;row++){
				var along=col/255, across=Math.abs(row-23.5)/(1.3+22*along), off=(row*256+col)*4;
				pixels.data[off]=255;pixels.data[off+1]=228;pixels.data[off+2]=167;
				pixels.data[off+3]=255*Math.max(0,1-across*across)*Math.pow(1-along,.62);
			}
			ctx.putImageData(pixels,0,0);
		}
		g.save();g.translate(x,y);g.scale(end<0?-1:1,1);g.transform(1,.018,0,1,0,0);
		g.imageSmoothingEnabled=true;g.globalAlpha=alpha;g.drawImage(cone,0,-23.5,Math.max(.1,Math.abs(end)),48);g.restore();
	}
	var coast=stories.lastlighthouse={home:232,floor:220,speed:9,person:"keeper",
		scenery:function(g,s,b){
			var t=s.time,arc=Math.sin(t*.41),x=269.8,y=39.4;
			var lamp=.12+.32*s.night, toward=Math.pow(Math.max(0,Math.cos(t*.41)),22);
			beacon(g,x,y,arc*(b.w+60),lamp*(.55+.45*Math.abs(arc)));
			A.glow(g,x,y,5+8*toward,"255,218,120",.32+.57*toward);
			A.glow(g,318,135,8,"255,184,89",s.night*.41);
			A.glow(g,360,133,8,"255,182,83",s.night*.45);
			A.glow(g,394,123,5,"255,183,89",s.night*.35);
			smoke(g,387.6,80.4,t,20+Math.sin(t*.15)*5,17,.36);
			// A portable brass lens and a washing line on the quay are part of his rounds.
			A.campProp(g,9,292,218,s.night);
			if(s.pose==="fish") A.campProp(g,8,s.x,220,s.night);
			A.line(g,"#635257",1,313,218,313,202);A.line(g,"#635257",1,342,218,342,201);
			A.line(g,"#78626a",.7,313,204,327,205.5);A.line(g,"#78626a",.7,327,205.5,342,203);
			if(s.cue!=="stolen" && s.cue!=="returnSock" && (s.pose!=="laundry" || s.beatTime%5.6>=4.25)) hangingSock(g,321,205,.7,t);
			hangingSock(g,334,204,.65,t+.55);
			if(s.seen.bottleMail) A.item(g,"bottle",300,218,1,.7);
			if(s.seen.knitter) A.item(g,"sock",328,212,1,.83);
		},effects:{},activities:[],
		next:function(s,n){
			if(n>=5 && !s.seen.firstLight) return "firstLight";
			if(s.seen.firstLight && s.visits>=2 && !s.seen.greeting) return "greeting";
			if(s.seen.greeting && s.visits>=3 && !s.seen.undersea) return "undersea";
		}
	};
	coast.focus={ship:125,reply:125,deep:150,bootCrab:195,stolen:230,returnSock:230,seals:154,whale:120,bottle:142,convoy:137,ghost:137,knit:160,keyfish:149,lantern:155,mirror:122,foghorn:137,kite:272};
	var L=coast.effects;
	function hangingSock(g,x,y,scale,t) {
		g.save();g.translate(x,y);g.rotate(-.16+.21*Math.sin(t*1.5)+.09*Math.sin(t*3.2));
		A.item(g,"sock",0,6,1,scale);g.restore();
	}
	function offshore(g,s,p,reply) {
		var first=s.activity==="firstLight"?"ship":"reply", voyage=(s.cue===first?p:1+p)*.5;
		var x=lerp(84,148,voyage), y=158+Math.sin(s.time*1.1)*.45;
		g.save();g.globalAlpha=Math.min(1,voyage*12,(1-voyage)*12);
		A.item(g,"ship",x,y,1,.9);if(reply) A.flash(g,x+1,y-6,s.beatTime+.48);g.restore();
	}
	L.ship=function(g,s,p){offshore(g,s,p,true);};
	L.reply=function(g,s,p){offshore(g,s,p,true);A.flash(g,s.x-11,s.y-21,s.beatTime);};
	L.deep=function(g,s,p){var x=lerp(125,180,p),y=195+Math.sin(p*10)*2;A.glow(g,x,y,7,"94,221,198",.48);A.flash(g,x,y,s.beatTime);ring(g,x,y,p%1,"#a0d2be");};
	L.lens=function(g,s){A.glow(g,292,197,4,"249,229,151",.2+.2*Math.sin(s.time*4));};
	L.buoy=function(g,s,p){var x=137,y=183+Math.sin(s.time*1.3)*1.5;A.oval(g,"#a8413d",x,y,3,1.6);A.line(g,"#8a674e",.9,x,y,x+Math.sin(p*12),y-6);A.item(g,"bell",x,y-4,1,.6);};
	L.bootCrab=function(g,s,p){wander(g,"crab",155,245,220,p,.8);A.item(g,"boot",lerp(155,245,p),217,1,.85);};
	L.stolen=function(g,s,p){var x=lerp(320,123,p),y=lerp(204,145,p)-Math.sin(p*PI)*10;A.visitor(g,"gull",Math.floor(s.time*4)%4,x,y,-1,1);A.item(g,"sock",x-8,y+4,-1,.7);};
	L.returnSock=function(g,s,p){var x=lerp(123,320,p),y=lerp(145,204,p);A.visitor(g,"gull",Math.floor(s.time*4)%4,x,y,1,1);A.item(g,"sock",x+8,y+4,1,.7);};
	L.seals=function(g,s,p){
		for(var i=0;i<3;i++){
			var wave=(Math.sin(p*14-i)+1)/2, xx=132+i*20, yy=198+i*.8;
			g.save();g.beginPath();g.rect(xx-15,yy-16,30,16);g.clip();
			A.visitor(g,"seal",wave>.78?1:wave<.28?3:2,xx,yy+7*(1-wave),1,.81);g.restore();
			ring(g,xx,yy,(p*2+i/3)%1,"#bed2ce");
		}
	};
	L.whale=function(g,s,p){var x=100+35*p,y=168;A.oval(g,"#59586c",x,y,9*Math.sin(p*PI),2*Math.sin(p*PI));for(var i=0;i<8;i++){var d=(p*2+i*.033)%1;A.oval(g,"rgba(202,213,220,.67)",x+d*(i-4)*2,y-Math.sin(d*PI)*11,.7,.9);}ring(g,x,y,p,"#d8cdd1");};
	L.bottle=function(g,s,p){A.item(g,"bottle",lerp(118,157,p),lerp(192,207,p)+Math.sin(p*20),1,.8);};
	L.chart=function(g,s){A.item(g,"postcard",s.x-7,s.y-17,-1,1.3);};
	L.convoy=function(g,s,p){for(var i=0;i<4;i++){var a=p*PI*2+i*PI/2;A.item(g,"paperboat",137+Math.cos(a)*16,192+Math.sin(a)*3,Math.sin(a)<0?1:-1,.7);}};
	L.ghost=function(g,s,p){g.save();g.globalAlpha=.62*Math.sin(p*PI);A.item(g,"ghostship",lerp(100,198,p),158,1,1.4);g.restore();};
	L.knit=function(g,s,p){A.item(g,"octopus",161,206,-1);A.item(g,"sock",162+Math.sin(p*25)*2,205,1,.65+p*.32);};
	L.keyfish=function(g,s,p){A.item(g,"key",148+4*p,207-Math.sin(p*PI)*11,1,.9);};
	L.lantern=function(g,s,p){var x=lerp(180,119,p),y=196+Math.sin(p*14);A.item(g,"fish",x,y,-1,.72);A.glow(g,x-5,y-3,5,"160,239,173",.75);};
	L.mirror=function(g,s,p){A.flash(g,122,87,s.beatTime);A.flash(g,122,180,s.beatTime+.12);};
	L.foghorn=function(g,s,p){var x=121+32*p;A.item(g,"sub",x,179,-1);for(var i=0;i<3;i++)ring(g,x,179,(p*2+i/3)%1,"#b9c5b8");};
	L.kite=function(g,s,p){var x=274+Math.sin(p*6)*14,y=127+Math.cos(p*15)*4;A.line(g,"#c9afa0",.5,s.x+4,202,x,y);A.poly(g,"#cd7052",[x,y-4,x+3,y,x,y+5,x-3,y]);A.line(g,"#deb36a",.7,x,y+5,x-2,y+10);};
	coast.activities.push(
		scene("tea",0,[beat(232,"cup",12),beat(231,"look",8,null,-1)]),
		scene("polish",0,[beat(277,"polish",13,"lens"),beat(280,"inspect",6,"lens")]),
		scene("lampRounds",0,[beat(214,"signal",6,null,-1),beat(270,"signal",6),beat(292,"inspect",4)],{when:function(s){return s.night>.23;}}),
		scene("laundry",0,[beat(309,"laundry",7),beat(331,"inspect",9)]),
		scene("fish",0,[beat(164,"fish",19,null,-1),beat(162,"inspect",4,null,-1)]),
		scene("rounds",0,[beat(188,"look",6,null,-1),beat(300,"look",7),beat(266,"cup",5)]),
		scene("scrub",0,[beat(211,"scrub",10),beat(218,"scrub",6)]),
		scene("firstLight",1,[beat(189,"look",10,"ship",-1),beat(189,"signal",7,"reply",-1)],{once:true}),
		scene("greeting",1,[beat(189,"signal",10,"reply",-1),beat(189,"wave",7,"ship",-1)],{once:true,when:function(s){return s.seen.firstLight && s.visits>=2;}}),
		scene("undersea",2,[beat(189,"signal",7,null,-1),beat(181,"look",12,"deep",-1)],{when:function(s){return s.seen.greeting && s.visits>=3;}}),
		scene("bootCrab",1,[beat(214,"cup",9,"bootCrab"),beat(223,"inspect",4)]),
		scene("sockThief",1,[beat(313,"look",8,"stolen",-1),beat(313,"wave",8,"returnSock",-1)]),
		scene("sealChoir",2,[beat(185,"signal",12,"seals",-1)]),
		scene("whale",2,[beat(177,"fish",9,"whale",-1)]),
		scene("bottleMail",1,[beat(165,"look",8,"bottle",-1),beat(160,"inspect",5,"chart",-1)],{once:true}),
		scene("paperFleet",2,[beat(166,"look",13,"convoy",-1)]),
		scene("ghostShip",3,[beat(185,"polish",11,"ghost"),beat(185,"look",4,null,-1)]),
		scene("knitter",3,[beat(172,"fish",12,"knit",-1)],{once:true}),
		scene("lostKey",1,[beat(170,"fish",7,"keyfish",-1)]),
		scene("lanternFish",2,[beat(173,"signal",10,"lantern",-1)]),
		scene("twinStar",3,[beat(185,"look",15,"mirror",-1)]),
		scene("brassBuoy",1,[beat(172,"cup",12,"buoy",-1)]),
		scene("submarine",3,[beat(193,"wave",11,"foghorn",-1)]),
		scene("kite",1,[beat(218,"signal",14,"kite")])
	);

	// The original painted array recedes to the left. Keep each dust mask on its own glass.
	var panels=[
		{cue:"panelEast",corners:[79.8,143.1,99.6,144.6,105.2,155.1,85.3,154.3]},
		{cue:"panelMiddle",corners:[50.0,141.0,72.1,142.4,79.8,154.0,57.1,153.4]},
		{cue:"panelWest",corners:[18.3,139.0,42.6,140.6,50.5,153.4,25.8,152.4]}
	];
	function panelPass(x,endX,cue) {
		var pass=beat(x,"cleanPanel",7.2,cue);
		pass.endX=endX;return pass;
	}
	function panelGlass(g,s) {
		var dust=Math.min(1,Math.max(0,(Date.now()-s.panelsCleanedAt)/3600000));
		var cleaning=s.activity==="serviceArray", index=panels.findIndex(function(panel){return panel.cue===s.cue;});
		panels.forEach(function(panel,i){
			var v=panel.corners, cleared=0;
			if(cleaning && (s.cue==="charge" || index>i)) cleared=1;
			else if(cleaning && index===i) cleared=Math.min(1,s.progress/.8);
			if(cleared>=1 || dust<.01) return;
			g.save();g.beginPath();g.moveTo(v[0],v[1]);g.lineTo(v[2],v[3]);g.lineTo(v[4],v[5]);g.lineTo(v[6],v[7]);g.closePath();g.clip();
			var width=v[2]-v[0], edge=v[0]-.2+width*cleared;
			g.beginPath();g.moveTo(edge-2,v[1]-3);g.lineTo(edge+3,v[1]+4);g.lineTo(edge+3.8,v[1]+6.5);g.lineTo(edge+9,v[5]+3);
			g.lineTo(v[4]+2,v[5]+3);g.lineTo(v[4]+2,v[1]-3);g.closePath();g.clip();
			g.globalAlpha=dust;A.box(g,"rgba(184,150,139,.47)",v[0],v[1],width+9,16);
			for(var j=0;j<28;j++) A.box(g,j%3?"rgba(233,204,174,.49)":"rgba(106,85,92,.55)",v[0]+(j*7.43+i*3)%(width+8),v[1]+(j*5.17)%15,.5+j%3*.26,.44);
			g.restore();
		});
	}
	var moon=stories.moonjanitor={home:232,floor:218,speed:8,person:"janitor",
		place:function(s){
			// From the pad, walk downstage of the arrays and shrink with their perspective.
			var far=Math.max(0,Math.min(1,(165-s.x)/68)), left=Math.max(0,Math.min(1,(97-s.x)/83));
			s.y=218-53*far-4*left;s.depth=1-.39*far-.06*left;
		},
		scenery:function(g,s,b){
			stars(g,s.time,b);
			panelGlass(g,s);
			if(!s.walk && s.pose==="sweep"){
				var stroke=s.beatTime%2-1;
				if(stroke>=0 && stroke<.85) for(var j=0;j<7;j++){
					var d=Math.min(1,stroke/(.58+j*.043));
					A.oval(g,"rgba(232,204,185,"+(.66*(1-d))+")",s.x+s.facing*(31+d*(4+j*1.3)),218-Math.sin(d*PI)*(2+j*.7),.8,.55);
				}
			}
			if(s.seen.prints && !s.seen.bootRover) A.trail(g,177+((s.visits-1)%3)*8,217,14,"#777082");
			if(s.seen.plant) A.item(g,"plant",307,189,1,.95);
			if(s.seen.duck) A.item(g,"duck",304,190,1,.6);
			if(s.seen.flag) A.item(g,"flag",315,196,1,.85);
		},effects:{},activities:[],
		next:function(s,n){
			if(n>=4 && !s.seen.prints) return "prints";
			if(s.visits>=2 && s.seen.prints && !s.seen.freshTracks) return "freshTracks";
			if(s.visits>=3 && s.seen.freshTracks && !s.seen.bootRover) return "bootRover";
			if(n>=1 && !s.seen.serviceArray) return "serviceArray";
		}
	};
	moon.focus={boots:244,salute:301,prints:196,distant:328,probe:238,dustDuck:212,plant:307,meteor:220,shadow:210,dance:245,eclipse:116,lostTool:234,ring:247,
		panelEast:92,panelMiddle:65,panelWest:35,charge:49,earthBloom:116};
	var M=moon.effects;
	M.panelEast=M.panelMiddle=M.panelWest=function(g,s,p){
		if(s.walk || p>.8) return;
		var phase=(s.beatTime/2.4)%1;
		for(var i=0;i<4;i++){
			var u=(phase+i/4)%1;
			A.oval(g,"rgba(217,182,155,"+(.54*(1-u))+")",s.x+10+u*(1+i),s.y-14+u*u*9, .5,.44);
		}
	};
	M.charge=function(g,s,p){A.glow(g,51,157,2,"113,242,205",.68*Math.pow(Math.sin(p*PI*2),2));};
	M.earthBloom=function(g,s,p){
		if(p<=.07 || p>=.93) return;
		var u=(p-.07)/.86, x=122.8, y=56.2, rise=Math.sin(Math.min(1,u*2.4)*PI/2);
		g.save();g.beginPath();g.arc(116.7,54.6,18.6,0,PI*2);g.clip();
		var flare=Math.sin(PI*Math.min(1,u/.48));
		A.glow(g,x,y,1+5*rise,"255,198,101",flare*.94);
		g.globalAlpha=Math.min(1,u*12)*Math.pow(1-u,1.15);
		g.strokeStyle="#ffe9ad";g.lineWidth=.55;g.beginPath();g.ellipse(x,y,1+7*u,.45+2.3*u,-.23,0,2*PI);g.stroke();
		var cap=y-rise*(4.2+2.6*u), half=1+rise*(1+2*u);
		A.oval(g,"#b67e66",x+.55*u,(y+cap)*.5,.45+.26*rise,(y-cap)*.5);
		A.oval(g,"#ffe0aa",x-.26,(y+cap)*.5,.22,(y-cap)*.42);
		A.oval(g,"#9b776f",x+.5*u,cap+.38,half, .42+rise*.48);
		for(var i=-1;i<=1;i++){
			var cx=x+i*half*.56+u*.6,cy=cap-(1-Math.abs(i))*.74*rise;
			A.oval(g,u<.39?"#ffc77f":"#cfada1",cx,cy,half*(i===0?.6:.46),.37+rise*(i===0?1.08:.82));
			A.oval(g,u<.39?"#fff3c6":"#e8cec0",cx-.25,cy-.35,half*.24,.25+rise*.35);
		}
		g.restore();
	};
	function rover(g,x,y,t,boots){
		A.item(g,"rover",x,y-2,-1,1.15);
		if(boots){A.item(g,"boot",x-4,y+Math.sin(t*6),-1,.65);A.item(g,"boot",x+4,y-Math.sin(t*6),-1,.65);}
		else {A.oval(g,"#484558",x-4,y-1,2,2);A.oval(g,"#484558",x+4,y-1,2,2);}
	}
	M.prints=function(g,s,p){A.trail(g,177,217,Math.ceil(14*p),"#746c7b");};
	M.distant=function(g,s,p){var x=lerp(313,342,p);A.box(g,"#d0a162",x,174,2,1);A.glow(g,x,174,2.6,"237,199,113",.45);};
	M.boots=function(g,s,p){var x=lerp(178,306,p);A.trail(g,178,217,Math.max(1,Math.floor((x-178)/4)),"#7e7486");A.visitor(g,"rover",Math.floor(s.time*3.4)%3,x,218,1,.92);};
	M.salute=function(g,s,p){A.visitor(g,"rover",p>.2&&p<.85?3:1,306,218,1,.92);};
	M.cone=function(g,s,p){var x=s.x+16,y=218-Math.sin(p*PI)*24;g.save();g.translate(x,y);g.rotate(p*PI*2);A.item(g,"cone",0,0);g.restore();};
	M.probe=function(g,s,p,b){var x=across(b,p,false,12),y=117-Math.sin(p*PI)*19;A.item(g,"probe",x,y,1,.85);A.glow(g,x,y+2,4,"137,213,197",.55);};
	M.dustDuck=function(g,s,p){var x=lerp(178,238,p);A.item(g,"duck",x,218-Math.abs(Math.sin(p*18))*2,1,.8);};
	M.plant=function(g,s,p){g.save();g.translate(307,189);g.scale(1,Math.max(.14,p));A.item(g,"plant",0,0);g.restore();};
	M.meteor=function(g,s,p,b){var x=across(b,p,false,20),y=lerp(28,121,p);A.line(g,"rgba(248,203,134,.55)",1.2,x-15,y-8,x,y);A.item(g,"star",x,y,1,.7);};
	M.flag=function(g,s,p){A.item(g,"flag",315,196+(1-p)*5);};
	M.ball=function(g,s,p){var x=lerp(177,301,p),hop=Math.abs(Math.sin(p*PI*2.5))*24*(1-p);A.item(g,"ball",x,217-hop);};
	M.shadow=function(g,s,p,b){var x=across(b,p,false,12),y=55+8*Math.sin(p*PI);A.oval(g,"#251e35",x,y,8,3);A.oval(g,"#b6bec4",x,y-2,4,2);A.box(g,"#f5d56e",x,y,1,1);};
	M.can=function(g,s,p){var x=lerp(241,206,p);A.item(g,"can",x,217-Math.sin(p*PI)*9);};
	M.dance=function(g,s,p){for(var i=0;i<3;i++)rover(g,225+i*18+Math.sin(p*12+i)*4,217-Math.abs(Math.sin(p*12+i))*3,s.time+i,false);};
	M.tea=function(g,s,p){var x=s.x+12;A.item(g,"teapot",x,200-Math.sin(p*PI)*15,1,.9);for(var i=0;i<3;i++)A.oval(g,"#d6a16f",x+5+i*3,194+Math.cos(p*8+i)*4-i,1,.9);};
	M.eclipse=function(g,s,p){g.save();g.beginPath();g.arc(116.7,54.6,18.5,0,2*PI);g.clip();A.oval(g,"rgba(21,16,41,.85)",lerp(77,157,p),54.6,18.5,18.5);g.restore();};
	M.lostTool=function(g,s,p){var x=lerp(191,291,p),y=217-Math.sin(p*PI)*35;g.save();g.translate(x,y);g.rotate(p*PI*3);A.item(g,"wrench",0,0);g.restore();};
	M.smallSteps=function(g,s,p){for(var i=0;i<4;i++)A.trail(g,235+i*4,214+i*.8,Math.ceil(p*8),"#89818d");};
	M.post=function(g,s,p){var x=lerp(320,241,p);rover(g,x,218,s.time,false);A.item(g,"postcard",x,210);};
	M.ring=function(g,s,p){for(var i=0;i<5;i++){var x=lerp(188,307,p)+i*7;A.item(g,"star",x,59+Math.sin(p*12+i)*3,1,.4);}};
	moon.activities.push(
		scene("sweep",0,[beat(232,"sweep",12),beat(223,"sweep",8,null,-1)]),
		scene("serviceArray",0,[panelPass(74,93,"panelEast"),panelPass(45,67,"panelMiddle"),panelPass(14,38,"panelWest"),beat(32,"radio",4,"charge")],
			{when:function(s){return Date.now()-s.panelsCleanedAt>35*60000;},finish:function(s){s.panelsCleanedAt=Date.now();}}),
		scene("earthFlash",3,[beat(165,"look",2,null,-1),beat(165,"look",12,"earthBloom",-1),beat(165,"radio",4,null,-1)]),
		scene("inspection",0,[beat(282,"inspect",8),beat(294,"radio",7)]),
		scene("break",0,[beat(262,"cup",10),beat(260,"look",8,null,-1)]),
		scene("antenna",0,[beat(298,"repair",8),beat(299,"radio",8)]),
		scene("edge",0,[beat(181,"sweep",10,null,-1),beat(188,"inspect",6)]),
		scene("walkabout",0,[beat(165,"look",5,null,-1),beat(263,"radio",5),beat(247,"look",4)]),
		scene("prints",1,[beat(248,"radio",9,"prints"),beat(182,"inspect",7)],{once:true}),
		scene("freshTracks",1,[beat(204,"inspect",6),beat(218,"look",9,"distant")],{once:true,when:function(s){return s.seen.prints && s.visits>=2;}}),
		scene("bootRover",2,[beat(224,"look",15,"boots"),beat(274,"wave",7,"salute")],{once:true,when:function(s){return s.seen.freshTracks && s.visits>=3;}}),
		scene("coneFlip",1,[beat(215,"sweep",5),beat(215,"look",5,"cone")]),
		scene("probe",2,[beat(239,"radio",13,"probe")]),
		scene("duck",2,[beat(249,"inspect",10,"dustDuck",-1),beat(302,"inspect",5)],{once:true}),
		scene("plant",2,[beat(305,"plant",10,"plant"),beat(304,"cup",4,"plant")],{once:true}),
		scene("meteor",1,[beat(226,"look",3,"meteor"),beat(226,"radio",5)]),
		scene("flag",2,[beat(314,"plant",6,"flag"),beat(308,"wave",5,"flag")],{once:true}),
		scene("golf",1,[beat(177,"sweep",3),beat(177,"look",6,"ball")]),
		scene("saucer",3,[beat(238,"sweep",11,"shadow"),beat(238,"look",4)]),
		scene("emptyCan",1,[beat(245,"sweep",6,"can",-1),beat(208,"inspect",4)]),
		scene("roverBallet",3,[beat(185,"look",15,"dance")]),
		scene("teaOrbit",2,[beat(242,"cup",12,"tea")]),
		scene("eclipse",3,[beat(236,"look",18,"eclipse",-1)]),
		scene("wrenchOrbit",2,[beat(192,"repair",4),beat(192,"look",7,"lostTool")]),
		scene("tinyTracks",2,[beat(238,"inspect",10,"smallSteps")]),
		scene("mailRun",1,[beat(236,"wave",11,"post")]),
		scene("starTrain",3,[beat(246,"look",12,"ring")])
	);

	// The crash site. A salvaged feed horn, a rebuilt dish and a reply are remembered between visits.
	var lunar = stories.lunarcastaway = {
		home: 234, floor: 209, speed: 7, person: "astronaut",
		focus: {wire: 263, buildDish: 222, receive: 231, shoot: 231, shadow: 235, relay: 235},
		effects: {}, activities: [],
		scenery: function(g,s,b) {
			var t=s.time;
			if (t%3.6 < .85) { A.glow(g,293.5,164,2.5,"255,182,100",.45); A.box(g,"#d79b57",293,164,1,.7); }
			A.box(g,"#3d394a",228,203,12,6); A.box(g,"#b5a18a",227,202,14,2);
			A.box(g,"#c88454",230,204,2,4); A.box(g,"#c88454",237,204,2,4);
			if (s.seen.salvage) {
				A.line(g,"#564c55",1,223,208,244,208); A.line(g,"#897164",1,244,208,251,205);
				if (!s.seen.dish && s.cue!=="buildDish") A.item(g,"wrench",225,207,1,.75);
			}
			if (s.seen.dish) dish(g,222,209,1);
			if (s.seen.contact) { A.box(g,"#85d9bd",228,204,1,1); if(t%7<.65)A.glow(g,228,204,3,"126,250,196",.7); }
			if (s.seen.seedling) A.item(g,"plant",253,207,1,.72);
			if (s.seen.anniversary) A.item(g,"flag",250,207,1,.85);
		},
		next:function(s,n) {
			if(n>=3 && !s.seen.salvage) return "salvage";
			if(s.visits>=2 && s.seen.salvage && !s.seen.dish) return "dish";
			if(s.visits>=3 && s.seen.dish && !s.seen.contact) return "contact";
			if(s.date.getMonth()===6 && s.date.getDate()===20 && n>=2 && !s.seen.anniversary) return "anniversary";
		}
	};
	function dish(g,x,y,p) {
		A.line(g,"#4b4857",1.4,x-4,y,x,y-7*p); A.line(g,"#bfc5ca",1.4,x+4,y,x,y-7*p);
		g.save();g.translate(x,y-7*p);g.rotate(-.65*p);
		A.poly(g,"#696578",[-7,-3,-5,1,-1,3,4,2,7,-3,3,-1,-2,0]);
		A.line(g,"#e5d9be",1,-7,-3,7,-3);A.line(g,"#c1b7aa",1,0,1,1,-5);A.box(g,"#edb667",0,-6,2,2);g.restore();
	}
	function arcDust(g,x,y,p){
		for(var i=0;i<6;i++){var u=(p+i*.13)%1;A.box(g,"rgba(211,204,203,"+(1-u)*.7+")",x+(3+i)*u,y-Math.sin(PI*u)*(3+i),1,1);}
	}
	// Cross the actual visible sky, including a camera crop or extra-wide scenery.
	function across(b,p,reverse,margin) {
		var left=b.x-margin,right=b.x+b.w+margin;
		return reverse?lerp(right,left,p):lerp(left,right,p);
	}
	var U=lunar.effects;
	U.wire=function(g,s,p){var x=s.x-5;g.strokeStyle="#ddac63";g.lineWidth=1;g.beginPath();
		g.moveTo(x,202);g.quadraticCurveTo(x-9,205-8*p,x-12,206-3*p);g.stroke();};
	U.buildDish=function(g,s,p){dish(g,222,209,p);};
	U.receive=function(g,s,p){var pulse=p*4%1;if(pulse<.45){A.glow(g,228,204,5,"101,247,192",.8);A.box(g,"#ceffe0",228,204,2,1);}
		for(var i=0;i<3;i++){var x=230+i*2;A.box(g,"#96dcb8",x,202-((i+Math.floor(p*9))%3),1,1);}};
	U.checkSeal=function(g,s,p){A.line(g,"#a38666",1,s.x-6,193,s.x-9,202);if(p>.65)A.box(g,"#a0d8b5",s.x-7,194,1,2);};
	U.hammer=function(g,s,p){var x=s.x+9;A.box(g,"#777381",x-2,205,5,3);arcDust(g,x,207,p*3);};
	U.sample=function(g,s,p){A.box(g,"#64566a",s.x+6,206-5*p,3,2);A.box(g,"#d0bbad",s.x+6,205-5*p,2,1);};
	U.dust=function(g,s,p){arcDust(g,s.x+8,208,p*4);};
	U.photo=function(g,s,p){A.box(g,"#464752",s.x-9,184,5,4);A.box(g,"#c6bbc2",s.x-10,184,2,2);
		if(p>.49&&p<.52)A.glow(g,s.x-9,184,5,"252,242,203",.9);};
	U.floatBolt=function(g,s,p){var x=s.x+7+16*p,y=208-29*4*p*(1-p);A.box(g,"#686779",x,y,3,2);A.box(g,"#e6d7bf",x,y,2,1);};
	U.shoot=function(g,s,p,b){var x=across(b,p,false,23),y=17+62*p;A.line(g,"#62565d",1,x-18,y-4,x,y);A.line(g,"#e4ba81",1,x-6,y-1,x,y);};
	U.relay=function(g,s,p,b){var x=across(b,p,true,15);g.save();g.translate(x,51+Math.sin(p*PI)*9);g.rotate(.3+p);
		A.item(g,"probe",0,0,1,1.2);g.restore();};
	U.sunSail=function(g,s,p,b){var x=across(b,p,false,20),y=65-28*Math.sin(PI*p);
		g.save();g.translate(x,y);g.rotate(p*.9-.4);A.poly(g,"#b49359",[-9,0,0,-8,9,0,0,8]);A.poly(g,"#f8df99",[-9,0,0,-8,0,0]);
		A.line(g,"#756859",.65,-9,0,9,0);A.line(g,"#756859",.65,0,-8,0,8);g.restore();};
	U.shadow=function(g,s,p){g.save();g.beginPath();g.arc(235.8,56.6,23,0,2*PI);g.clip();
		var x=lerp(204,267,p);A.oval(g,"#121420",x,56,2.5,2);A.box(g,"#242330",x-6,55,12,1);g.restore();};
	U.skipRock=function(g,s,p){var x=s.x+5+p*40, hop=1-(p*3%1);
		A.oval(g,"#514957",x,209,2,.7);A.oval(g,"#cec4af",x,207-Math.sin(hop*PI)*(1-p)*19,2,1);};
	U.dustDevil=function(g,s,p){var a=Math.sin(p*PI);for(var i=0;i<12;i++){var u=(p*3+i/12)%1;
		A.box(g,"rgba(218,202,193,"+(a*(1-u)*.65)+")",197+Math.sin(u*8+s.time)*u*6,208-u*15,1,1);}};
	U.hatchEyes=function(g,s,p){if(p>.18&&p<.83&&p%0.37>.04){A.box(g,"#ffdc96",298,161,1.5,1);A.box(g,"#ffdc96",302,161,1.5,1);}};
	U.rover=function(g,s,p,b){var x=across(b,p,false,16);rover(g,x,202+Math.sin(x*.13)*.6,s.time,false);A.item(g,"postcard",x,192,1,.65);};
	U.moonGolf=function(g,s,p,b){var u=Math.min(1,p*1.35);A.item(g,"ball",lerp(s.x+7,b.x+b.w+6,u),207-Math.sin(u*PI)*36,1,.55);};
	U.garden=function(g,s,p){g.save();g.translate(253,207);g.scale(.72,Math.max(.05,p*.72));A.item(g,"plant",0,0);g.restore();};
	U.flag=function(g,s,p){A.item(g,"flag",250,210-p*3,1,.85);};
	U.bootPrint=function(g,s,p){var n=Math.floor(p*6);for(var i=0;i<n;i++){A.oval(g,"#766e80",212+i*3,207+i%2,1.6,.8);}};
	U.radioEcho=function(g,s,p){var a=Math.sin(p*PI);for(var i=0;i<3;i++)if((p*8+i)%3<1){
		A.box(g,"rgba(127,231,201,"+a+")",229+i*2,201-i,1,1);}};
	U.comet=function(g,s,p,b){var x=across(b,p,true,20),y=31+p*22;
		A.line(g,"#445973",1.6,x+13,y-4,x,y);A.line(g,"#92bdc5",1,x+7,y-1.7,x,y);A.box(g,"#f1eddd",x,y,2,1);};
	U.tinyLander=function(g,s,p,b){var x=across(b,p,false,15),y=101-16*Math.sin(p*PI);
		A.poly(g,"#b99b73",[x-3,y,x-2,y-4,x+2,y-5,x+4,y-1,x+2,y+1]);A.line(g,"#a39a9d",1,x-2,y,x-5,y+3);
		A.line(g,"#a39a9d",1,x+2,y,x+4,y+3);};
	U.rollingWheel=function(g,s,p,b){var x=across(b,p,true,10),y=205-Math.abs(Math.sin(p*23))*4;
		g.save();g.translate(x,y);g.rotate(-p*30);A.oval(g,"#575367",0,0,4,4);A.oval(g,"#9d9ba6",0,0,2.8,2.8);
		A.line(g,"#4a4454",1,-3,0,3,0);g.restore();};
	lunar.activities.push(
		scene("visor",0,[beat(234,"look",8,null,-1),beat(234,"polish",6)]),
		scene("samples",0,[beat(199,"dig",7,"hammer"),beat(201,"inspect",5,"sample")]),
		scene("seal",0,[beat(259,"repair",8,"checkSeal",-1),beat(257,"radio",7)]),
		scene("rest",0,[beat(234,"sit",7),beat(234,"sleep",15)]),
		scene("sundial",0,[beat(211,"inspect",6,"dust"),beat(215,"look",8)]),
		scene("callHome",0,[beat(229,"radio",7,null,-1),beat(229,"look",8,null,-1)]),
		scene("salvage",1,[beat(269,"repair",7,"wire",-1),beat(225,"inspect",5,"wire")],{once:true}),
		scene("dish",1,[beat(226,"repair",10,"buildDish",-1),beat(229,"radio",5)],
			{once:true,when:function(s){return s.seen.salvage && s.visits>=2;}}),
		scene("contact",2,[beat(229,"radio",7),beat(229,"look",8,"receive",-1),beat(229,"wave",5,"receive")],
			{once:true,when:function(s){return s.seen.dish && s.visits>=3;}}),
		scene("postcard",1,[beat(238,"look",6,"photo",-1),beat(234,"sit",5)]),
		scene("looseBolt",1,[beat(264,"repair",6),beat(264,"look",5,"floatBolt")]),
		scene("skipping",1,[beat(200,"inspect",4),beat(200,"wave",5,"skipRock")]),
		scene("meteor",1,[beat(232,"look",5,"shoot")]),
		scene("satellite",1,[beat(234,"radio",10,"relay")]),
		scene("solarSail",2,[beat(234,"look",13,"sunSail")]),
		scene("transit",2,[beat(235,"look",9,"shadow",-1)]),
		scene("vent",2,[beat(211,"inspect",7,"dustDevil",-1)]),
		scene("hatch",2,[beat(264,"sleep",9,"hatchEyes")]),
		scene("moonMail",2,[beat(239,"wave",13,"rover")]),
		scene("golf",2,[beat(209,"sweep",4),beat(209,"look",6,"moonGolf")]),
		scene("seedling",3,[beat(249,"plant",9,"garden"),beat(249,"look",4,"garden")],{once:true}),
		scene("anniversary",2,[beat(247,"plant",6,"flag"),beat(245,"wave",8,"flag")],
			{once:true,when:function(s){return s.date.getMonth()===6 && s.date.getDate()===20;}}),
		scene("prints",2,[beat(223,"inspect",10,"bootPrint",-1)]),
		scene("afterHours",3,[beat(234,"sleep",12,"radioEcho")],{when:function(s){return s.seen.contact;}}),
		scene("blueComet",3,[beat(233,"look",13,"comet")]),
		scene("littleLander",3,[beat(230,"wave",14,"tinyLander")]),
		scene("spareWheel",3,[beat(233,"look",11,"rollingWheel")])
	);
})();
