/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* A rooftop cinema with four hand-tinted reels and a fifth supplied by the local pigeons. */
(function () {
	"use strict";
	var A=SSO.shiftArt, W=SSO.shiftWorkshop, beat=SSO.shiftScript.beat, scene=SSO.shiftScript.scene;
	var PI=Math.PI, TAU=PI*2, sin=Math.sin, mix=W.mix;
	var plates=W.image("starlight-films"), ribbons=W.image("starlight-pennants");
	var shadows=W.sheet("starlight-shadows");
	var cartX=295, floor=209, lensX=cartX-15.6,lensY=floor-24;
	var clothX=60.9,clothY=84,clothW=154.1,clothH=82.7;
	var bulbs=[[63.4,47.5],[71.7,52.8],[82.8,57.8],[96.8,62.5],[142.6,69.2],[170.2,67.3],[198.3,61.7],[217.7,54.7]];
	var cinema=SSO.shiftStories.starlightcinema={
		person:"projectionist",home:311,floor:floor,speed:10.2,edgeBand:38,
		lamps:bulbs.map(function(b){return [b[0],b[1],3.6,4.4];}).concat([[26,45,13,21],[347.5,85,5,6],[459,138,7,10],[351,139,5,10],[411,83,6,12],[453,72,5,11]]),
		frames:{thread:[3.4,[4,4,5,6,6,7,7,5]],puppet:[3,[16,17,17,18,19,19]],spool:[5,[14,14,14,8]],fix:[4,[12,12,12,8]],watch:[6,[11,11,11,8]],coffee:[5.5,[9,9,10,10,9]],nap:[5,[13]],bow:[4,[15,15,8]]},
		focus:{run:161,leader:281,spare:291,balloon:98,express:98,sea:97,moon:97,cat:262,shadow:131,deliver:278,inspectTin:278,testReel:106,
			premiere:100,houseCat:197,lantern:245,boat:279,moth:279,pigeon:220,tail:218,reverse:97,tunnel:97,orbit:98,bell:348,finale:179,nap:427},
		place:function(s){
			var near=W.ease(W.part(s.x,391,430));
			s.y=floor-21*near+8*Math.max(0,1-Math.abs(s.x-cartX)/16);s.depth=1-.15*near;
			if(s.pose==="nap")s.y-=12*W.ease(W.part(s.progress,0,.08))*(1-W.ease(W.part(s.progress,.91,1)));
		},
		effects:{},activities:[],
		next:function(s,n){
			if(n>=4&&!s.seen.airmail)return "airmail";
			if(s.visits>=2&&s.seen.airmail&&!s.seen.testPrint)return "testPrint";
			if(s.visits>=3&&s.seen.testPrint&&!s.seen.catPremiere)return "catPremiere";
		},
		light:function(g,phase,tint){
			var night=phase==="night",dawn=phase==="dawn";
			tint(g,night?"#566887":dawn?"#ffd1ab":"#ccdfdf",night?"multiply":"soft-light",night?.9:.72);
			var sky=g.createLinearGradient(0,0,0,178);
			sky.addColorStop(0,night?"rgba(21,35,75,.71)":dawn?"rgba(242,188,157,.29)":"rgba(157,207,236,.64)");
			sky.addColorStop(1,"rgba(181,187,203,0)");
			tint(g,sky,night?"multiply":"screen",1);
		}
	};
	cinema.atmosphere=function(g,s){
		var t=s.time;
		if(ribbons.complete && ribbons.naturalWidth){
			g.save();g.globalAlpha=.98-.28*s.night;
			for(var r=0;r<2;r++){
				var x=r?233:104,y=r?40:56;
				for(var i=0;i<64;i+=1.5){
					var amp=Math.min(1,i/(r?51:20)),wave=amp*(1.4*sin(t*2.4-i*.16)+.8*sin(t*3.7-i*.19));
					g.drawImage(ribbons,i*3,r*102,4.5,102,x+i,y+wave,1.52,34);
				}
			}g.restore();
		}
		bulbs.forEach(function(b,i){
			A.glow(g,b[0],b[1],4+.28*sin(t*2+i),"255,190,95",(.13+s.night*.42)*(.91+.09*sin(t*2.1+i)));
		});
		A.glow(g,459.3,138.2,8,"255,184,83",(.25+s.night*.4)*(.94+.06*sin(t*6.3)));
		// Reflections move only in the small gap of visible harbour between the rooftops.
		for(var j=0;j<18;j++){
			var xx=267+(j*7.13)%43, yy=106+(j*3.37)%8, u=(t*.29+j*.39)%1;
			g.save();g.globalAlpha=.39*sin(u*PI);A.line(g,"#edb28d",.55,xx+u,yy,xx+u+1+j%3,yy);g.restore();
		}
	};
	function iris(s){
		if(s.cue!=="leader" || s.walk)return 1;
		return 1-W.ease(W.part(s.progress,0,.17))+W.ease(W.part(s.progress,.68,.92));
	}
	function engine(g,x,y,t){
		for(var j=0;j<7;j++){var u=(t*.64+j/7)%1;A.oval(g,"rgba(226,218,189,"+(.72*sin(u*PI))+")",x+8-u*19,y-18-u*12,1+u*3,.85+u*1.8);}
		W.curio(g,2,x-30,y,.88);W.curio(g,2,x-55,y,.88);W.curio(g,1,x,y,1);
		var rod=sin(t*9);
		A.line(g,"#c9a16a",.83,x-7+rod,y-3+Math.cos(t*9),x+.5+rod,y-3+Math.cos(t*9));
	}
	function picture(g,s,reel,p,t){
		var x,y;
		if(reel===0 || reel===4){
			x=mix(-17,176,p);y=43+sin(p*TAU*1.5)*8;
			g.save();g.translate(x,y);g.rotate(.077*sin(t*1.5));W.curio(g,0,0,0,1);
			if(reel===4){W.guest(g,14,0,-2.7,.46,1);A.line(g,"#725529",1,-3,-1.9,3,-1.9);}
			g.restore();
		} else if(reel===1){engine(g,mix(-20,227,p),71,t);}
		else if(reel===2){
			var strike=W.ease(W.part(p,.55,.71)), recoil=sin(W.part(p,.66,.93)*PI)*3;
			W.curio(g,8,111+recoil,57-recoil,1);
			x=mix(-17,96,W.ease(Math.min(1,p/.72)));y=mix(71,44,W.ease(Math.min(1,p/.72)));
			g.save();g.translate(x,y);g.rotate(-.19+strike*.17);W.curio(g,3,0,0,.74);g.restore();
			if(recoil>.1){for(var i=0;i<5;i++){var a=i*1.18+2.6;A.line(g,"#f6cd73",.65,98+Math.cos(a)*3,40+sin(a)*3,98+Math.cos(a)*(3+recoil),40+sin(a)*(3+recoil));}}
		} else {
			x=mix(-20,179,p);y=68+sin(t*1.5)*1.5;
			g.save();g.translate(x,y);g.rotate(sin(t*1.5)*.065);W.curio(g,9,0,0,1);g.restore();
			for(var k=0;k<5;k++) A.line(g,"rgba(236,230,195,.63)",.6,x-7-k*2,y-.4+k*.3,x-11-k*2,y+k*.3);
		}
	}
	var cueReel={balloon:0,express:1,sea:3,moon:2,reverse:1,tunnel:1,orbit:2,testReel:4,premiere:4,runaway:1};
	function show(g,s,opening){
		var t=s.time, clock=t/24, reel=Math.floor(clock)%4,p=clock%1, forced=cueReel[s.cue];
		if(forced!=null && !s.walk) {reel=forced;p=s.progress;}
		else if(s.seen.catPremiere){reel=Math.floor(clock)%5;}
		if(s.cue==="reverse" && !s.walk)p=1-p;
		var tile=reel===4?0:reel, sx=(tile%2)*480,sy=Math.floor(tile/2)*270;
		g.save();g.translate(clothX,clothY);g.beginPath();
		g.rect(0,0,clothW,clothH);
		g.clip();A.box(g,"#312e3b",0,0,clothW+1,clothH+1);
		if(opening>.005 && plates.complete && plates.naturalWidth) {
			g.save();g.beginPath();g.rect((1-opening)*clothW/2,0,clothW*opening,clothH);g.clip();
			var fade=Math.min(1,.50+Math.min(p,1-p)*12);
			g.globalAlpha=(.73+.22*s.night)*fade;
			g.imageSmoothingEnabled=true;
			// The gate weaves by a fraction of an art pixel. Individual reels pan independently.
			var weave=.18*sin(t*8), pan=8*(1-Math.cos(p*PI))*.5;
			g.drawImage(plates,sx+4+pan,sy+4,462,260,weave-.4,-.3,clothW+1.2,clothH+1);
			if(reel===3){
				// Roll the foreground swells in the nautical print below the chalk cliffs.
				for(var row=56;row<clothH;row+=2){
					var depth=(row-56)/(clothH-56),heave=sin(t*1.7+row*.43)*depth;
					g.drawImage(plates,sx+4+pan,sy+4+(row+heave)*260/clothH,462,6.6,-1.6+heave,row,clothW+3.2,2.1);
				}
			}
			if(s.cue!=="runaway" || s.walk)picture(g,s,reel,p,t);
			if(s.cue==="testReel"){g.fillStyle="rgba(109,87,62,.18)";g.fillRect(0,0,clothW,clothH);}
			if(s.cue==="tunnel"){var dark=sin(PI*p);g.fillStyle="rgba(32,29,36,"+(dark*dark*.69)+")";g.fillRect(0,0,clothW,clothH);}
			if(Math.floor(t*2.2)%17===7)A.line(g,"rgba(246,234,203,.28)",.45,93+weave,6,93,63);
			for(var i=0;i<3;i++){var grain=Math.floor(t*4)+i;A.box(g,"rgba(64,48,44,.29)",(grain*37.3)%150,(grain*17.4)%80,.58,.48);}
			g.restore();
		}
		g.restore();
	}
	function reelWheel(g,x,y,size,angle,night){
		g.save();g.translate(x,y);g.rotate(angle);W.guest(g,17,0,8.6*size,size,1,night);g.restore();
	}
	function projector(g,s,opening){
		var t=s.time, strength=(.12+s.night*.20)*opening;
		if(strength>.001){
			g.save();
			var beam=g.createLinearGradient(lensX,lensY,clothX+clothW,clothY+clothH*.5);
			beam.addColorStop(0,"rgba(255,226,164,"+strength+")");beam.addColorStop(1,"rgba(255,230,185,0)");
			A.poly(g,beam,[lensX,lensY-.65,clothX+clothW,clothY+.7,clothX+clothW,clothY+clothH,lensX,lensY+.65]);g.restore();
		}
		A.oval(g,"rgba(27,24,36,.38)",cartX,floor,15,1.6);W.guest(g,16,cartX,floor,1,1,s.night);
		var dt=s.reelAt==null?0:Math.max(0,Math.min(.15,t-s.reelAt));s.reelAt=t;
		s.reelAngle=((s.reelAngle || 0)+dt*2.7*opening)%(TAU*25);
		reelWheel(g,cartX-2, floor-37.2,.64,s.reelAngle,s.night);
		reelWheel(g,cartX+7.2,floor-37.5,.62,s.reelAngle*1.16,s.night);
		A.glow(g,lensX,lensY,3.7,"255,222,149",.82*opening);
	}
	cinema.scenery=function(g,s){
		var opening=iris(s);show(g,s,opening);projector(g,s,opening);
		if(s.seen.airmail && s.cue!=="deliver")reelWheel(g,278,205,.49,1,s.night);
		if(s.seen.catPremiere){A.line(g,"#b59a62",.8,300,193,301,199);A.line(g,"#cc7056",1.4,301,198,303,201);}
	};
	var E=cinema.effects;
	function filmCue(g,s){
		// The reel itself runs in the screen, behind the operator and machinery.
		if(s.pose==="watch")A.glow(g,s.x+13*s.facing,s.y-34,1.65,"255,220,147",.2+.15*sin(s.time*2));
	}
	E.run=E.balloon=E.express=E.sea=E.moon=E.reverse=E.tunnel=E.orbit=filmCue;
	E.leader=function(g,s){if(s.walk)return;
		var p=s.progress, loop=sin(PI*p);if(loop<=0)return;
		g.save();g.strokeStyle="#ac824b";g.lineWidth=.6;g.beginPath();g.moveTo(cartX+7,181);g.quadraticCurveTo(cartX+13,188+loop*11,cartX+2,190);g.stroke();g.restore();};
	E.spare=function(g,s){reelWheel(g,282,205,.53,s.time*.3,s.night);};
	var rabbitFrames=[0,1,1,2,3,3];
	E.shadow=function(g,s,p){
		g.save();g.beginPath();g.rect(clothX,clothY,clothW,clothH);g.clip();
		g.globalAlpha=.81*sin(p*PI);
		g.translate(153+sin(p*PI)*7,clothY+clothH+2+sin(s.time*2)*.7);g.rotate(sin(s.time*1.8)*.05);
		shadows(g,rabbitFrames[Math.floor(s.beatTime*2)%6],0,0,1.46,1,0);g.restore();
	};
	function catVisit(g,s,p,b,mark){
		var x=W.visit(b,p,mark,false,true), rest=p>=.32&&p<=.66;
		var frame=rest?14:12+(Math.floor(s.time*4)%2), y=211-(rest?0:Math.abs(sin(s.time*7))*.65);
		W.guest(g,frame,x,y,1,1,s.night);
	}
	E.cat=function(g,s,p,b){catVisit(g,s,p,b,259);};
	E.houseCat=function(g,s,p,b){var u=W.ease(W.part(p,0,.72)),x=mix(W.edge(b,false),202,u);
		W.guest(g,u===1?14:12+Math.floor(s.time*4)%2,x,210,1,u===1?-1:1,s.night);};
	E.tail=function(g,s,p,b){
		var x=W.visit(b,p,263,false,true),leap=sin(PI*W.part(p,.43,.55)),rest=p>=.32&&p<=.66;
		W.guest(g,leap>.05?15:rest?14:12+Math.floor(s.time*4)%2,x,211-24*leap,1,1,s.night);
		if(leap>.54){
			g.save();g.beginPath();g.rect(clothX,clothY,clothW,clothH);g.clip();
			g.globalAlpha=.66*W.part(leap,.54,.81);g.translate(159,176-28*leap);
			A.oval(g,"#342c3b",0,0,7,5);A.poly(g,"#342c3b",[-6,-1,-6,-9,-1,-5,3,-5,7,-10,6,-1]);g.restore();
		}
	};
	function pigeon(g,s,p,b,mail){
		var mark=mail?279:224, x=W.visit(b,p,mark,true,false),down=W.ease(W.part(p,.15,.32))*(1-W.ease(W.part(p,.66,.82)));
		var y=mix(105+sin(p*14)*4,205,down),rest=p>=.32&&p<=.66;
		var frame=rest?(p>.42&&p<.57?11:8):9+Math.floor(s.time*5)%2;
		W.guest(g,frame,x,y,.87,-1,s.night);
		if(mail){var drop=W.ease(W.part(p,.42,.55));
			if(p<.55)reelWheel(g,x-2,mix(y-5,205,drop),.46,p*PI,s.night);
			else reelWheel(g,278,205,.46,1.7,s.night);}
	}
	E.deliver=function(g,s,p,b){pigeon(g,s,p,b,true);};
	E.pigeon=function(g,s,p,b){pigeon(g,s,p,b,false);};
	E.inspectTin=function(g,s){reelWheel(g,278,205,.49,1,s.night);};
	E.testReel=function(g,s,p){if(p>.09&&p<.83){var u=W.part(p,.09,.83);g.save();g.globalAlpha=.35*sin(PI*u);A.line(g,"#e7d4ad",.55,99,88,99+sin(s.time*4),163);g.restore();}};
	E.premiere=function(g,s,p){W.guest(g,p>.45&&p<.62?15:14,202,210,1,-1,s.night);};
	function lampMoth(g,s,x,y){g.save();g.translate(x,y);g.scale(.45+.55*Math.abs(sin(s.time*7)),1);W.curio(g,5,0,0,.8);g.restore();}
	E.lantern=function(g,s,p,b){var x=mix(W.edge(b,false),lensX-5,W.ease(W.part(p,0,.72)));
		lampMoth(g,s,x,lensY-2+sin(s.time*3)*2);};
	E.moth=function(g,s,p,b){var leave=W.ease(W.part(p,.68,1));
		lampMoth(g,s,mix(lensX-5,W.edge(b,true),leave),lensY-2+sin(s.time*3)*2-leave*40);
		g.save();g.globalAlpha=.61*sin(PI*W.part(p,0,.81));g.translate(145+44*sin(p*PI),115+9*sin(p*27));g.scale(.45+.55*Math.abs(sin(s.time*7)),1);
		A.oval(g,"#3c3543",-3,-2,4.2,2.6);A.oval(g,"#3c3543",3,-2,4.2,2.6);g.restore();};
	E.boat=function(g,s,p,b){var x=mix(W.edge(b,false),W.edge(b,true),p);
		g.save();g.translate(x,190+sin(p*PI*3)*12);g.rotate(.18*sin(p*19));W.curio(g,10,0,0,1,1,s.night);g.restore();};
	E.bell=function(g,s,p){A.glow(g,347,85,4.8,"255,213,128",sin(PI*p)*(.4+.35*sin(s.time*2)));};
	E.finale=function(g,s,p,b){
		if(s.activity==="catPremiere"){
			var leave=W.ease(W.part(p,.32,1));
			W.guest(g,p<.15?14:p<.32?15:12+Math.floor(s.time*5)%2,mix(202,W.edge(b,true),leave),210,1,leave?1:-1,s.night);
		}
		for(var i=0;i<7;i++){var u=W.part(p,.08+i*.037,.61+i*.035);if(u>0&&u<1)
		A.oval(g,"rgba(247,212,139,.83)",189+sin(i*7)*u*15,204-19*sin(PI*u),1.3,.85);}};
	E.nap=function(g,s,p){if(s.pose==="nap")A.glow(g,459,138,7,"255,193,104",.2*sin(PI*p));};
	// Each carriage takes the same bend after it crosses the real edge of the cloth.
	// Its rear wheels can still be in the movie while the locomotive is already on the roof.
	cinema.focus.runaway=215;
	E.runaway=function(g,s,p,b){
		if(s.walk)return;
		var rim=clothX+clothW, front=p<.5?mix(clothX-24,rim,p*2):mix(rim,Math.max(rim+100,W.edge(b,true)+74),(p-.5)*2);
		g.save();g.beginPath();g.rect(clothX,clothY,clothW,clothH);
		g.rect(rim,clothY,Math.max(1,b.x+b.w-rim+1),floor+8-clothY);g.clip();
		// The loose film leader curls down from the screen, carrying the wheels to the boards.
		var tail=rim+Math.max(0,front-rim-91),head=Math.min(b.x+b.w+2,front+19);
		for(var tie=Math.ceil(tail/3)*3;tie<head;tie+=3){
			var before=W.ease(W.part(tie,rim,rim+82)),after=W.ease(W.part(tie+3,rim,rim+82));
			var y1=mix(clothY+71,floor,before)+.9,y2=mix(clothY+71,floor,after)+.9;
			A.line(g,"#544149",2.5,tie,y1,tie+3,y2);A.line(g,"#c39d6b",.48,tie,y1-.55,tie+.9,y1-.5);
		}
		for(var car=2;car>=0;car--){
			var x=front-car*28, u=W.part(x,rim,rim+82), y=mix(clothY+71,floor,W.ease(u));
			g.save();g.translate(x,y);g.rotate(Math.atan((floor-clothY-71)*6*u*(1-u)/82));
			if(car)W.curio(g,2,0,0,.91);
			else {
				W.curio(g,1,0,0,1);
				for(var j=0;j<7;j++){var v=(s.time*.7+j/7)%1;A.oval(g,"rgba(222,216,190,"+(.7*sin(PI*v))+")",8-18*v,-17-13*v,1+3*v,1+2*v);}
			}
			g.restore();
		}
		g.restore();
	};
	var N=cinema.activities;
	N.push(
		scene("openingShow",0,[beat(311,"thread",5,"leader",-1),beat(235,"watch",8,"balloon",-1)]),
		scene("changeover",0,[beat(311,"thread",6,"leader",-1),beat(313,"spool",3,null,-1)]),
		scene("coffeeBreak",0,[beat(249,"coffee",9,null,-1),beat(218,"watch",7,null,-1)]),
		scene("focusPull",0,[beat(260,"fix",4),beat(262,"watch",5,null,-1)]),
		scene("takeInventory",0,[beat(330,"spool",5,null,-1),beat(311,"thread",4,null,-1)]),
		scene("matinee",0,[beat(210,"watch",15,"express",-1)]),
		scene("sailingShort",0,[beat(227,"coffee",13,"sea",-1)]),
		scene("airmail",1,[beat(263,"watch",13,"deliver"),beat(269,"fix",5,"inspectTin"),beat(285,"spool",4)],{once:true}),
		scene("testPrint",1,[beat(309,"thread",6,"leader",-1),beat(202,"watch",15,"testReel",-1)],{once:true,when:function(s){return s.visits>=2&&s.seen.airmail;}}),
		scene("catPremiere",2,[beat(198,"bow",9,"houseCat"),beat(213,"watch",16,"premiere",-1),beat(213,"bow",5,"finale",-1)],{once:true,when:function(s){return s.visits>=3&&s.seen.testPrint;}}),
		scene("shadowRabbits",1,[beat(269,"puppet",12,"shadow",-1),beat(267,"bow",4,null,-1)]),
		scene("doorCat",1,[beat(243,"watch",11,"cat"),beat(244,"bow",4)]),
		scene("catInTheBeam",2,[beat(237,"coffee",10,"tail")]),
		scene("lightChaser",1,[beat(269,"watch",11,"lantern"),beat(269,"puppet",7,"moth",-1)]),
		scene("stowaway",1,[beat(216,"bow",11,"pigeon")]),
		scene("backwards",2,[beat(226,"watch",10,"reverse",-1),beat(260,"fix",4)]),
		scene("moonPicture",1,[beat(221,"coffee",14,"moon",-1)]),
		scene("inTheTunnel",2,[beat(215,"watch",13,"tunnel",-1)]),
		scene("paperGale",2,[beat(263,"watch",10,"boat",-1)]),
		scene("lastBell",1,[beat(328,"watch",8,"bell")]),
		scene("fortyWinks",1,[beat(430,"nap",14,"nap"),beat(416,"watch",5,null,-1)]),
		scene("lostWheel",1,[beat(274,"fix",6,"spare"),beat(289,"spool",5)]),
		scene("encore",3,[beat(213,"bow",4,"finale",-1),beat(209,"watch",13,"orbit",-1),beat(213,"puppet",7,"shadow",-1)]),
		scene("offTheReel",3,[beat(236,"watch",17,"runaway",-1),beat(238,"bow",4)])
	);
})();
