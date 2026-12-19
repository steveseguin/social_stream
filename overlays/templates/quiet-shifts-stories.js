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
	// The footpath passes in front of the fire and the chopping block.
	function campPath(x) {
		return 193+9*Math.max(0,1-Math.abs(x-213)/17)+7*Math.max(0,1-Math.abs(x-284)/16);
	}
	var camp = stories.northpolelayover = { home:239, floor:193, speed:9.5, person:"pilot",
		fixedHands:{fish:true},
		place:function(s){
			s.y=campPath(s.x);
		},
		handProps:function(g,s){
			if(s.pose!=="fish")return;
			var haul=s.cue==="catchThermos"?s.progress:0, lift=4*Math.sin(s.time*1.6)-10*haul;
			var hookX=lerp((s.x-129)*2.55,22,haul*haul), hookY=lerp((196-s.y)*2.55,-36,haul);
			A.line(g,"#86552e",2.7,20,-41,54,-58+lift);A.line(g,"#bd9667",1.8,54,-58+lift,67,-60+lift);
			A.line(g,"rgba(207,228,231,.85)",1,67,-60+lift,hookX,hookY);
			if(haul>0)A.item(g,"thermos",hookX,hookY+11,-1,1.55);
		},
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
			A.campProp(g,8,153,193,s.night);
			A.campProp(g,7,129,201,s.night);
			A.campProp(g,5,284,196,s.night);
			if(s.logs>0) A.campProp(g,6,299,196,s.night,.48+.1*Math.min(s.logs,5));
			A.campProp(g,11,263,189,s.night,.82);
			if(!s.seen.loseFlask || s.seen.thermos) A.campProp(g,10,230,193,s.night,.9);
			if (s.seen.elfGift && !s.seen.openGift && s.cue!=="unwrap" && !(s.activity==="openGift" && s.beatIndex>0)) A.item(g,"gift",232,193);
			if (s.seen.openGift) A.item(g,"boot",249,193,1,.7);
			if (s.seen.snowman && s.activity!=="snowman") A.item(g,"snowman",317,193,1,1.75);
			if (s.tracks) A.trail(g,120,191,20,"rgba(90,112,151,.55)");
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
	camp.focus={coffee:232,foxIn:175,foxFire:201,foxOut:169,elfIn:295,elfSqueak:248,elfTiptoe:244,elfBoot:276,present:237,flyby:218,propeller:192,parked:211,bucket:190,owl:323,nose:327,march:230,parcel:204};
	var C=camp.effects;
	C.kindling=function(g,s,p){A.line(g,"#bb8251",2,lerp(223,214,p),191-p*2,lerp(227,218,p),190-p*2);};
	C.spark=function(g,s,p){A.glow(g,s.x-12,s.y-19,4,"255,181,83",Math.sin(p*PI)*.46);};
	C.chips=function(g,s){
		if(s.walk)return;
		var p=(s.beatTime/2.15)%1;
		if(p<.5 || p>.84) return;
		p=(p-.5)/.34;
		for(var i=0;i<4;i++) A.box(g,"#e9ba81",284+p*(4+i*2),186+p*4-Math.sin(p*PI)*(3+i),1.5,.8);
	};
	C.foxIn=function(g,s,p,b){var start=Math.min(117,b.x-18),x=lerp(start,198,p);wander(g,"fox",start,198,191,p,1);A.line(g,"#a47e5b",1.4,x+11,183,x+17,185);};
	C.foxFire=function(g,s,p){A.visitor(g,"fox",p<.25?2:3,198,191,1,1);A.line(g,"#a47e5b",1.4,209,lerp(183,191,p*4),215,lerp(185,190,p*4));};
	C.foxOut=function(g,s,p,b){var end=Math.min(117,b.x-18);wander(g,"fox",198,end,191,p,1);var n=Math.ceil(Math.min(78,(198-end)*p)/4);A.trail(g,198-n*4,191,n,"#8a9abc");};
	C.elfIn=function(g,s,p){var x=lerp(325,248,p);A.visitor(g,"elf",Math.floor(p*20)%2,x,193-Math.abs(Math.sin(p*38)),-1,1.03);A.item(g,"gift",x-5,184,-1,.8);};
	C.elfSqueak=function(g,s,p){A.visitor(g,"elf",3,248,193+p,-1,1.03);A.item(g,"gift",244,192,-1,.8);A.item(g,"boot",247,193,1,.65);
		if(p<.45){A.line(g,"#fde4aa",.8,243,189,240,187);A.line(g,"#fde4aa",.8,244,187,243,184);}};
	C.elfTiptoe=function(g,s,p){var x=lerp(248,237,p);A.item(g,"boot",247,193,1,.65);A.visitor(g,"elf",p>.65?2:Math.floor(p*8)%2,x,193-Math.abs(Math.sin(p*18)),-1,1.03);
		A.item(g,"gift",x-5,185+8*p,-1,.8);};
	C.elfBoot=function(g,s,p){A.item(g,"gift",232,193);A.item(g,"boot",247,193,1,.65);A.visitor(g,"elf",Math.floor(p*22)%2,lerp(237,327,p),193-Math.abs(Math.sin(p*36)),1,1.03);};
	C.present=function(g){A.item(g,"gift",232,193);A.item(g,"boot",247,193,1,.65);};
	C.unwrap=function(g,s,p){if(p<.55)A.item(g,"gift",232,193);else if(!s.walk){A.box(g,"#c73740",230,189,3,4);A.box(g,"#ffa493",230,189,2,1);A.box(g,"#c73740",234,189,3,4);}};
	C.propeller=function(g,s){
		g.save();g.translate(191.7,138.4);g.scale(.42,1);g.rotate(s.time*10);
		A.line(g,"#6a5661",2.6,0,-12,0,12);A.box(g,"#d1b17c",-1,-12,2,2);g.restore();
	};
	C.flyby=function(g,s,p,b){if(p>.45)C.propeller(g,s);sleigh(g,lerp(b.x-42,b.x+b.w+35,p),62-Math.sin(p*PI)*17,s.time,false);};
	C.parked=function(g,s){sleigh(g,166,191,s.time,true);g.save();g.translate(237,188);g.rotate(-.31+Math.sin(s.time*1.4)*.02);A.item(g,"santa",0,0,-1,1.35);g.restore();};
	C.bucket=function(g,s){C.parked(g,s);A.item(g,"bucket",194,195);};
	C.sink=function(g,s,p){var fall=Math.min(1,p*2.5);g.save();g.beginPath();g.rect(116,172,25,24);g.clip();
		A.item(g,"thermos",lerp(132,129,fall),186+17*fall*fall,1,.8);g.restore();
		if(p>.25)ring(g,129,196,(p-.25)/.75,"#bfebf2");};
	C.catchThermos=function(g,s,p){ring(g,129,196,Math.min(1,p*2),"#bfebf2");};
	C.hare=function(g,s,p){var x=lerp(305,125,p);A.item(g,"hare",x,campPath(x)+2-Math.abs(Math.sin(p*26))*4,-1);};
	C.owl=function(g,s,p){
		var flight=s.pose==="radio"? Math.min(1,p*1.7) : 1-Math.max(0,(p-.30)/.70);
		var x=lerp(358,323,flight),y=lerp(94,108,flight);
		A.item(g,"owl",x,y+Math.sin(s.time*5)*(1-flight),s.pose==="radio"?-1:1);
	};
	C.snowman=function(g,s,p){
		var size=s.beatIndex===0?Math.min(1,.18+p):1;
		g.save();g.translate(317,193);g.scale(1,size);A.item(g,"snowman",0,0,1,1.75);g.restore();
	};
	C.nose=function(g,s,p){var x=326+Math.sin(p*PI)*9;A.item(g,"deer",x,179,-1,.9);A.glow(g,x-6,172,5,"255,65,50",Math.sin(p*PI)*.8);};
	C.parcel=function(g,s,p){var x=lerp(150,237,p),y=lerp(37,192,p);A.item(g,"gift",x,y);if(p<.95){A.oval(g,"#f1d9a4",x,y-11,7,2.5);A.line(g,"#bca2a1",.6,x-5,y-11,x,y-4);A.line(g,"#bca2a1",.6,x+5,y-11,x,y-4);}};
	C.postcard=function(g,s){A.item(g,"postcard",s.x+7,177);};
	C.constellation=function(g,s,p){var pts=[[169,41],[175,37],[181,39],[185,33],[191,32],[194,27]];g.save();g.globalAlpha=Math.sin(p*PI)*.8;for(var i=1;i<pts.length;i++){A.line(g,"#80ddcd",.6,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]);A.item(g,"star",pts[i][0],pts[i][1],1,.5);}g.restore();};
	C.fish=function(g,s,p){
		g.save();g.beginPath();g.rect(116,170,26,26);g.clip();
		A.item(g,"fish",125+8*p,200-Math.sin(p*PI)*15,1,.8);g.restore();ring(g,131,196,p,"#bfebf2");
	};
	C.march=function(g,s,p){for(var i=0;i<3;i++){var x=lerp(320,143,p)+i*10;A.item(g,"hare",x,campPath(x)+2-Math.abs(Math.sin(p*PI*12+i))*2,-1,.85-i*.13);}};
	C.toy=function(g,s,p){var x=lerp(289,158,p);g.save();g.translate(x,campPath(x-6)+2);g.scale(-.42,.42);sleigh(g,0,0,s.time,false);g.restore();};
	var N=camp.activities;
	N.push(
		scene("coffee",0,[beat(239,"cup",9,"coffee"),beat(238,"sit",11,"coffee")]),
		scene("icefish",0,[beat(151,"fish",17,null,-1),beat(149,"look",5,null,-1)]),
		scene("warmHands",0,[beat(230,"warm",7,null,-1),beat(230,"look",3,null,-1)]),
		scene("split",0,[beat(263,"chop",12,"chips"),beat(278,"inspect",5)],{finish:function(s){s.logs=Math.min(5,s.logs+3);}}),
		scene("stoke",0,[beat(280,"inspect",3),beat(231,"feed",4,"kindling",-1)],{when:function(s){return s.logs>0 && s.fuel<60;},finish:function(s){s.logs--;s.fuel=Math.min(100,s.fuel+48);}}),
		scene("relight",0,[beat(231,"inspect",3,null,-1),beat(230,"repair",5,"spark",-1)],{when:function(s){return !s.fuel && s.logs>0;},finish:function(s){s.logs--;s.fuel=77;}}),
		scene("signal",0,[beat(262,"radio",11),beat(264,"wave",4),beat(262,"radio",6)]),
		scene("nap",0,[beat(238,"sit",5),beat(238,"sleep",19)]),
		scene("loseFlask",1,[beat(148,"cup",4,null,-1),beat(148,"inspect",4,"sink",-1)],{once:true}),
		scene("thermos",1,[beat(151,"fish",5,null,-1),beat(151,"fish",3,"catchThermos",-1),beat(151,"cup",4,null,-1)],{once:true,when:function(s){return s.seen.loseFlask;}}),
		scene("fox",1,[beat(238,"sleep",9,"foxIn"),beat(238,"sleep",8,"foxFire"),beat(238,"sleep",6,"foxOut")],{when:function(s){return s.fuel<35;},finish:function(s){s.fuel=72;s.tracks=65;}}),
		scene("sleigh",2,[beat(151,"fish",7,"flyby",-1),beat(174,"look",5,"propeller")]),
		scene("elfGift",2,[beat(238,"sleep",9,"elfIn"),beat(238,"sleep",3,"elfSqueak"),beat(238,"sleep",4,"elfTiptoe"),beat(238,"sleep",10,"elfBoot"),beat(238,"sleep",4,"present")],{once:true}),
		scene("openGift",1,[beat(252,"inspect",4,"unwrap",-1),beat(252,"warm",4,null,-1)],{once:true,when:function(s){return s.seen.elfGift;}}),
		scene("hare",1,[beat(231,"feed",7,"hare",-1),beat(231,"look",3,null,-1)]),
		scene("owl",2,[beat(263,"radio",6,"owl"),beat(263,"look",6,"owl")]),
		scene("snowman",1,[beat(297,"dig",6,"snowman"),beat(297,"look",4,"snowman")],{once:true}),
		scene("redNose",2,[beat(238,"sleep",11,"nose")]),
		scene("airmail",2,[beat(239,"look",8,"parcel"),beat(238,"inspect",6,"postcard")]),
		scene("skyMap",3,[beat(239,"look",14,"constellation")]),
		scene("jumpingFish",1,[beat(151,"fish",5,null,-1),beat(151,"look",1.5,"fish",-1)]),
		scene("snowParade",3,[beat(238,"sleep",14,"march")]),
		scene("toySleigh",3,[beat(265,"radio",12,"toy")]),
		scene("christmasEve",3,[beat(254,"look",6,"parked",-1),beat(198,"feed",12,"bucket",-1),beat(219,"feed",6,"parked",-1)],
			{when:function(s){return s.date.getMonth()===11 && s.date.getDate()===24 && s.seen.signal;},finish:function(s){s.fuel=80;}})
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
	var moon=stories.moonjanitor={home:232,floor:218,speed:10,person:"janitor",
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
			A.line(g,"#767486",1.3,319,215,319,201);A.line(g,"#c5b5a2",.9,315,202,323,200);
			A.box(g,"#545364",315,211,8,4);A.box(g,"#d69c55",317,212,2,1);
			if(s.seen.plant && s.cue!=="plant") A.item(g,"plant",308,217,1,.95);
			if(s.seen.duck && s.cue!=="dustDuck") A.item(g,"duck",305,215,1,.8);
			if(s.seen.flag && s.cue!=="flag") A.item(g,"flag",333,216,1,1);
			if(s.cue!=="cone") A.item(g,"cone",238,217);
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
	M.boots=function(g,s,p){var x=lerp(178,306,p);A.trail(g,178,217,Math.max(1,Math.floor((x-178)/4)),"#7e7486");A.visitor(g,"rover",s.walk?1:Math.floor(s.time*3.4)%3,x,218,1,.92);};
	M.salute=function(g,s,p){A.visitor(g,"rover",p>.2&&p<.85?3:1,306,218,1,.92);};
	M.cone=function(g,s,p){var u=Math.min(1,p*1.65);g.save();g.translate(238,217-Math.sin(u*PI)*20);g.rotate(u*PI*2);A.item(g,"cone",0,0);g.restore();};
	M.probe=function(g,s,p,b){var x=across(b,p,false,12),y=117-Math.sin(p*PI)*19;A.item(g,"probe",x,y,1,.85);A.glow(g,x,y+2,4,"137,213,197",.55);};
	M.dustDuck=function(g,s,p){var u=s.beatIndex===0?Math.min(1,p*1.2):1;A.item(g,"duck",lerp(206,305,u),215-Math.abs(Math.sin(u*PI*7))*1.8,1,.8);};
	M.plant=function(g,s,p){var u=s.beatIndex===0?Math.min(1,p*1.35):1;g.save();g.translate(308,217);g.scale(.95,.95*Math.max(.05,u));A.item(g,"plant",0,0);g.restore();};
	M.meteor=function(g,s,p,b){shootingStar(g,s,b,28,115);};
	M.flag=function(g,s,p){var u=s.beatIndex===0?Math.min(1,p*1.7):1;g.save();g.translate(333,216);g.rotate((1-u)*-.85);A.item(g,"flag",0,0);g.restore();};
	M.golfBall=function(g,s){A.item(g,"ball",207,217);};
	M.ball=function(g,s,p){var x=lerp(207,301,p),hop=Math.abs(Math.sin(p*PI*3))*24*(1-p);A.item(g,"ball",x,217-hop);};
	M.shadow=function(g,s,p,b){var x=across(b,p,false,12),y=55+8*Math.sin(p*PI);A.oval(g,"#251e35",x,y,8,3);A.oval(g,"#b6bec4",x,y-2,4,2);A.box(g,"#f5d56e",x,y,1,1);};
	M.can=function(g,s,p){var u=Math.max(0,Math.min(1,(p-.30)*2));A.item(g,"can",lerp(218,199,u),217-Math.sin(u*PI)*8);};
	M.pickCan=function(g,s,p){if(p<.8)A.item(g,"can",199,217-5*p);};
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
		scene("inspection",0,[beat(364,"inspect",5),beat(364,"radio",4)]),
		scene("break",0,[beat(262,"cup",10),beat(260,"look",8,null,-1)]),
		scene("antenna",0,[beat(300,"repair",5),beat(300,"radio",5)]),
		scene("edge",0,[beat(181,"sweep",10,null,-1),beat(188,"inspect",6)]),
		scene("walkabout",0,[beat(165,"look",5,null,-1),beat(263,"radio",5),beat(247,"look",4)]),
		scene("prints",1,[beat(248,"radio",9,"prints"),beat(182,"inspect",7)],{once:true}),
		scene("freshTracks",1,[beat(204,"inspect",6),beat(218,"look",9,"distant")],{once:true,when:function(s){return s.seen.prints && s.visits>=2;}}),
		scene("bootRover",2,[beat(224,"look",15,"boots"),beat(274,"wave",7,"salute")],{once:true,when:function(s){return s.seen.freshTracks && s.visits>=3;}}),
		scene("coneFlip",1,[beat(209,"sweep",3.15),beat(209,"look",2.8,"cone")]),
		scene("probe",2,[beat(239,"radio",13,"probe")]),
		scene("duck",2,[beat(273,"look",7,"dustDuck",-1),beat(286,"inspect",3,"dustDuck")],{once:true}),
		scene("plant",2,[beat(289,"plant",6,"plant"),beat(289,"cup",4,"plant")],{once:true}),
		scene("meteor",1,[beat(226,"look",3,"meteor"),beat(226,"radio",5)]),
		scene("flag",2,[beat(313,"plant",4,"flag"),beat(313,"wave",4,"flag")],{once:true}),
		scene("golf",1,[beat(177,"sweep",3.2,"golfBall"),beat(177,"look",4,"ball")]),
		scene("saucer",3,[beat(238,"sweep",11,"shadow"),beat(238,"look",4)]),
		scene("emptyCan",1,[beat(248,"sweep",4,"can",-1),beat(219,"inspect",2,"pickCan",-1)]),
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
		home: 234, floor: 209, speed: 8.5, person: "astronaut",
		focus: {wire: 263, buildDish: 222, receive: 231, shoot: 231, shadow: 235, relay: 235},
		effects: {}, activities: [],
		scenery: function(g,s,b) {
			var t=s.time;
			if (t%3.6 < .85) { A.glow(g,293.5,164,2.5,"255,182,100",.45); A.box(g,"#d79b57",293,164,1,.7); }
			A.box(g,"#3d394a",228,203,12,6); A.box(g,"#b5a18a",227,202,14,2);
			A.box(g,"#c88454",230,204,2,4); A.box(g,"#c88454",237,204,2,4);
			if (s.seen.salvage) {
				cable(g,232,202);
				if (!s.seen.dish && s.cue!=="buildDish") A.item(g,"wrench",225,207,1,.75);
			}
			if ((s.seen.dish || s.activity==="dish" && s.beatIndex>0) && s.cue!=="buildDish") dish(g,222,209,1);
			if (s.seen.contact) { A.box(g,"#85d9bd",228,204,1,1); if(t%7<.65)A.glow(g,228,204,3,"126,250,196",.7); }
			if (s.seen.seedling && s.cue!=="garden") A.item(g,"plant",253,207,1,.72);
			if (s.seen.anniversary && s.cue!=="flag") A.item(g,"flag",250,207,1,.85);
			A.line(g,"#4a444b",1.2,203,208,210,207);A.line(g,"#a89378",1,203,208,203,202.5);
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
	function shootingStar(g,s,b,startY,endY) {
		var p=(s.beatTime-.6)/1.15;
		if(s.walk || p<=0 || p>=1)return;
		var x=across(b,p,false,12), y=lerp(startY,endY,p), tail=p-.055;
		g.save();g.globalAlpha=Math.min(1,p*8,(1-p)*6);
		A.line(g,"#947d7b",1.2,across(b,tail,false,12),lerp(startY,endY,tail),x,y);
		A.line(g,"#ffe1a4",1,across(b,p-.019,false,12),lerp(startY,endY,p-.019),x,y);
		A.oval(g,"#fff7d7",x,y,1.1,.8);g.restore();
	}
	var U=lunar.effects;
	function cable(g,tip,y){
		g.strokeStyle="#cc9e65";g.lineWidth=.85;g.beginPath();g.moveTo(257,206);
		g.quadraticCurveTo((257+tip)/2,209,tip,y);g.stroke();
	}
	U.wire=function(g,s,p){
		var tip=s.x+s.facing*7;
		cable(g,tip,s.walk?197:202-2*Math.sin(p*PI));
	};
	U.buildDish=function(g,s,p){dish(g,222,209,p);};
	U.receive=function(g,s,p){var pulse=p*4%1;if(pulse<.45){A.glow(g,228,204,5,"101,247,192",.8);A.box(g,"#ceffe0",228,204,2,1);}
		for(var i=0;i<3;i++){var x=230+i*2;A.box(g,"#96dcb8",x,202-((i+Math.floor(p*9))%3),1,1);}};
	U.checkSeal=function(g,s,p){A.line(g,"#a38666",1,s.x-6,193,s.x-9,202);if(p>.65)A.box(g,"#a0d8b5",s.x-7,194,1,2);};
	U.hammer=function(g,s){A.box(g,"#777381",208,206,5,2);var u=(s.beatTime/1.6)%1;if(u>.23&&u<.5)arcDust(g,210,207,(u-.23)/.27);};
	U.sample=function(g,s,p){var y=207-8*Math.min(1,s.beatTime/2);A.box(g,"#64566a",209,y,3,2);A.box(g,"#d0bbad",209,y-1,2,1);};
	U.dust=function(g,s,p){if(!s.walk)arcDust(g,s.x+8,208,p*4);};
	U.photo=function(g,s,p){if(p>.49&&p<.53)A.glow(g,s.x-11,s.y-23,5,"252,242,203",.9);};
	U.floatBolt=function(g,s,p){var x=s.x+7+16*p,y=208-29*4*p*(1-p);A.box(g,"#686779",x,y,3,2);A.box(g,"#e6d7bf",x,y,2,1);};
	U.shoot=function(g,s,p,b){shootingStar(g,s,b,17,79);};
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
	U.addressBall=function(g,s){A.item(g,"ball",s.x+16,208,1,.72);};
	U.moonGolf=function(g,s,p,b){var u=Math.min(1,p*1.15);A.item(g,"ball",lerp(s.x+16,b.x+b.w+6,u),208-Math.sin(u*PI)*36,1,.72);};
	U.garden=function(g,s,p){var u=s.beatIndex===0?Math.min(1,p*1.3):1;g.save();g.translate(253,207);g.scale(.72,Math.max(.05,u*.72));A.item(g,"plant",0,0);g.restore();};
	U.flag=function(g,s,p){A.item(g,"flag",250,s.beatIndex===0?204+3*p:207,1,.85);};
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
		scene("samples",0,[beat(199,"chipRock",4.8,"hammer"),beat(201,"collectRock",3,"sample")]),
		scene("seal",0,[beat(259,"repair",8,"checkSeal",-1),beat(257,"radio",7)]),
		scene("rest",0,[beat(234,"sit",7),beat(234,"sleep",15)]),
		scene("sundial",0,[beat(211,"inspect",6,"dust"),beat(215,"look",8)]),
		scene("callHome",0,[beat(229,"radio",7,null,-1),beat(229,"look",8,null,-1)]),
		scene("salvage",1,[beat(269,"repair",7,"wire",-1),beat(225,"inspect",5,"wire")],{once:true}),
		scene("dish",1,[beat(226,"repair",10,"buildDish",-1),beat(229,"radio",5)],
			{once:true,when:function(s){return s.seen.salvage && s.visits>=2;}}),
		scene("contact",2,[beat(229,"radio",7),beat(229,"look",8,"receive",-1),beat(229,"wave",5,"receive")],
			{once:true,when:function(s){return s.seen.dish && s.visits>=3;}}),
		scene("postcard",1,[beat(238,"camera",4,"photo",-1),beat(234,"sit",5)]),
		scene("looseBolt",1,[beat(264,"repair",6),beat(264,"look",5,"floatBolt")]),
		scene("skipping",1,[beat(200,"inspect",4),beat(200,"wave",5,"skipRock")]),
		scene("meteor",1,[beat(232,"look",3,"shoot")]),
		scene("satellite",1,[beat(234,"radio",10,"relay")]),
		scene("solarSail",2,[beat(234,"look",13,"sunSail")]),
		scene("transit",2,[beat(235,"look",9,"shadow",-1)]),
		scene("vent",2,[beat(211,"inspect",7,"dustDevil",-1)]),
		scene("hatch",2,[beat(234,"sleep",9,"hatchEyes")]),
		scene("moonMail",2,[beat(239,"wave",13,"rover")]),
		scene("golf",2,[beat(164,"putt",2,"addressBall"),beat(164,"look",4,"moonGolf")]),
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
