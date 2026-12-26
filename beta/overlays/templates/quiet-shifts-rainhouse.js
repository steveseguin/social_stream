/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* A cloud-forest glasshouse. The seed, shoot and first flower belong to successive visits. */
(function () {
	"use strict";
	var A=SSO.shiftArt, W=SSO.shiftWorkshop, beat=SSO.shiftScript.beat, scene=SSO.shiftScript.scene;
	var sin=Math.sin, PI=Math.PI, TAU=2*PI, mix=W.mix;
	var greenery=W.sheet("rainhouse-plants");
	var waterFrames=[4,5,5,6,6,6,7,4], snipFrames=[16,17,17,18,19];
	var house=SSO.shiftStories.rainhouse={
		person:"botanist",home:244,floor:218,speed:12,edgeBand:35,reflection:.25,
		lamps:[[80.6,56.5,13,9],[249.5,82.2,13,9],[443.8,81.2,13,9],[23,98,10,9]],
		frames:{water:[3.2,waterFrames],prune:[2,snipFrames],dig:[2.7,[12,12,13,13]],study:[5,[14,14,14,12]],observe:[5,[8,11,11,8]],journal:[5,[9,10,10,9]],plant:[3.6,[12,13,12,14]],greet:[3,[15,15,11]]},
		effects:{},activities:[],focus:{water:266,trim:154,seed:180,sprout:180,bloom:180,nectar:267,moth:248,pipe:85,boat:111,frog:248,leap:180,
			bee:265,dew:154,spiral:177,notes:180,rings:241,lanterns:240,crown:180,pollen:265,shower:248,fall:374,golden:180},
		light:function(g,phase,tint){
			var night=phase==="night",dawn=phase==="dawn";
			tint(g,night?"#536e87":dawn?"#f1bd88":"#ccebd0",night?"multiply":"soft-light",night?.87:.64);
			var sky=g.createLinearGradient(0,0,0,205);
			sky.addColorStop(0,night?"rgba(27,47,91,.52)":dawn?"rgba(255,194,151,.26)":"rgba(184,224,238,.26)");
			sky.addColorStop(1,"rgba(120,156,163,0)");tint(g,sky,night?"multiply":"screen",1);
		},
		next:function(s,n){
			if(n>=3&&!s.seen.seedLetter) return "seedLetter";
			if(s.visits>=2&&s.seen.seedLetter&&!s.seen.greenShoot) return "greenShoot";
			if(s.visits>=3&&s.seen.greenShoot&&!s.seen.firstFlower) return "firstFlower";
		}
	};
	// Separate panes keep the rain behind the pillars and the planting beds.
	var panes=new Path2D();
	[[137,75,171,84,171,111,137,108],[176,58,202,61,215,73,215,105,176,110],
	 [228,74,240,65,248,62,248,137,229,137],[252,62,273,62,273,137,252,137],
	 [277,61,300,61,300,137,277,137],[304,62,329,63,329,137,304,137],
	 [333,66,341,74,341,137,333,137],[355,73,371,65,388,64,388,136,355,136],
	 [392,64,414,64,414,112,392,132],[418,64,438,65,438,101,418,105],
	 [90,0,227,0,216,38,151,37],[254,0,364,0,344,43,233,42],[383,0,467,0,451,46,357,44]].forEach(function(p){
		panes.moveTo(p[0],p[1]);for(var i=2;i<p.length;i+=2) panes.lineTo(p[i],p[i+1]);panes.closePath();
	});
	var falls=new Path2D("M384,100 Q373,101 370,112 L366,135 L380,135 Q379,114 384,100Z");
	function ripple(g,x,y,u,r){
		if(u<=0||u>=1)return;
		g.save();g.globalAlpha*=.48*sin(u*PI);g.strokeStyle="#c6e7d7";g.lineWidth=.48;
		g.beginPath();g.ellipse(x,y,r*u,Math.max(.1,r*u*.23),0,0,TAU);g.stroke();g.restore();
	}
	house.atmosphere=function(g,s,plate){
		var t=s.time,scale=plate.width/480;
		g.save();g.clip(falls);
		for(var row=101;row<137;row+=2){
			var drift=.85*sin(row*.48-t*4.5);
			g.drawImage(plate,363*scale,(row+drift)*scale,23*scale,2.2*scale,363,row,23,2.2);
		}
		g.restore();
		g.save();g.clip(panes);
		for(var i=0;i<116;i++){
			var x=95+(i*51.43)%382, y=(i*67.23+t*(26+i%11))%149;
			A.line(g,i%3?"rgba(200,229,232,.22)":"rgba(231,241,216,.41)",.43,x,y,x-.8,y+3+i%3);
		}
		// A bead hangs on the glass before gravity pulls it down its wet track.
		for(var j=0;j<31;j++){
			var u=(t*.093+j*.397)%1,xx=118+(j*37.2)%335,yy=46+(j*29)%78+15*u*u*u;
			g.globalAlpha=sin(PI*u);A.line(g,"rgba(185,224,225,.38)",.52,xx,yy-5*u*u,xx,yy);
			A.oval(g,"#d0e7dc",xx,yy,.52,.7);
		}
		g.restore();
		house.lamps.forEach(function(lamp,i){
			var a=(.17+.35*s.night)*(.90+.10*sin(t*1.7+i));
			A.glow(g,lamp[0],lamp[1],9,"255,187,99",a);
			if(i<3){g.save();g.translate(lamp[0],228+i%2*5);g.scale(.36,1);A.glow(g,0,0,18,"255,187,97",a*.63);g.restore();}
		});
		var drip=(t*.42)%1;
		if(drip<.76){var v=drip/.76;A.line(g,"rgba(205,233,227,.68)",.65,111,87+138*v*v,111,88+138*v*v+v);}
		else ripple(g,111,229,(drip-.76)/.24,6);
	};
	function leaf(g,x,y,dx,dy,w,base,vein) {
		g.fillStyle=base;g.beginPath();g.moveTo(x,y);
		g.quadraticCurveTo(x+dx*.42-dy*w,y+dy*.42+dx*w,x+dx,y+dy);
		g.quadraticCurveTo(x+dx*.57+dy*w,y+dy*.57-dx*w,x,y);g.fill();
		A.line(g,vein,.4,x,y,x+dx*.85,y+dy*.85);
	}
	function plant(g,s,x,y,frame,size) {
		var wind=sin(s.time*1.1+x)*.039+sin(s.time*.67+x)*.021;
		g.save();g.translate(x,y);g.transform(1,0,wind,1,0,0);
		greenery(g,frame,0,0,size,1,s.night);
		g.restore();
	}
	function patch(g,s) {
		A.oval(g,"rgba(63,97,104,.48)",111,230,25,3.4);
		A.line(g,"rgba(190,215,207,.50)",.55,91,230.7,102,231.5);
		ripple(g,111,229,(s.time*.42+.24)%1,4.5);
		var seedFrame=s.seen.firstFlower?15:s.seen.greenShoot?11:s.seen.seedLetter?8:-1;
		// Keep the discovery on the bench while she writes it in her journal.
		if(s.activity==="seedLetter" && s.beatIndex>1)seedFrame=8;
		if(s.activity==="greenShoot" && s.beatIndex>0)seedFrame=11;
		if(s.activity==="firstFlower" && s.beatIndex>1)seedFrame=15;
		if(s.cue==="sprout")seedFrame=8+3*W.ease(s.progress);
		if(s.cue==="bloom")seedFrame=12+3*W.ease(W.part(s.progress,.09,.80));
		if(s.cue==="seed" && s.progress>.58)seedFrame=8;
		A.oval(g,"rgba(39,29,38,.38)",180,222,7,1.4);A.oval(g,"rgba(38,30,38,.46)",268,231,10,1.8);
		A.oval(g,"rgba(36,29,38,.42)",154,224,8,1.6);
		W.guest(g,18,180,222,.83,1,s.night);
		if(seedFrame>=0)plant(g,s,180,211,seedFrame,1.12);
		W.guest(g,18,268,231,1.12,1,s.night);
		var tip=s.cue==="water"&&!s.walk?Math.max(0,sin((s.beatTime/3.2-.28)*TAU)):0;
		plant(g,s,268,216,4+2*tip,1);
		W.guest(g,18,154,224,.98,1,s.night);
		var clipped=s.cue==="trim"&&s.progress>.5 || s.activity==="hedge"&&s.beatIndex>0 || s.trimAt!=null&&s.time-s.trimAt<140;
		plant(g,s,154,211,clipped?3:s.cue==="trim"?1+sin(s.beatTime*PI)*.9:0,1);
		if((s.seen.seedLetter || s.activity==="seedLetter"&&s.beatIndex>1) && s.cue!=="seed")W.curio(g,6,193,223,.7,-1,s.night);
		if(s.snailAt!=null && s.time-s.snailAt<70){
			g.save();g.globalAlpha=1-(s.time-s.snailAt)/70;A.line(g,"rgba(203,222,209,.5)",.6,158,223.5,178,222.4);g.restore();
		}
		W.curio(g,7,321,222,1,1,s.night);
	}
	house.scenery=patch;
	house.front=function(g,s){
		// Her path is behind the pots. The near rim hides her boots and the buried part of the trowel.
		[[154,224,.98],[180,222,.83],[268,231,1.12]].forEach(function(pot){
			if(Math.abs(s.x-pot[0])>34)return;
			g.save();g.beginPath();g.rect(pot[0]-13,pot[1]-9*pot[2],26,10*pot[2]);g.clip();
			W.guest(g,18,pot[0],pot[1],pot[2],1,s.night);g.restore();
		});
	};
	var E=house.effects;
	E.water=function(g,s){
		if(s.walk)return;
		var step=Math.floor((s.beatTime/3.2%1)*8);
		if(waterFrames[step]!==6)return;
		var x=s.x+20*s.facing, y=s.y-12.5;
		for(var i=0;i<9;i++){
			var u=(s.time*2.1+i/9)%1;
			A.oval(g,"rgba(191,229,239,"+(.76*(1-u*.6))+")",x+s.facing*(u*(4+i%3)),y+u*u*8,.5,.69);
		}
	};
	E.trim=function(g,s){var u=(s.beatTime/2)%1;if(u<.57)return;u=(u-.57)/.43;
		g.save();g.translate(155-4*u,205+16*u*u);g.rotate(u*3);leaf(g,0,0,3,-1,.18,"#759451","#abba78");g.restore();};
	house.focus.postLeaf=186;
	E.postLeaf=function(g,s,p,b){
		var x=W.visit(b,p,191,true,false), y=196+9*sin(p*PI),drop=W.ease(W.part(p,.39,.61));
		W.guest(g,Math.floor(s.time*11)%4,x,y,.89,-1,s.night);
		W.curio(g,6,mix(x-1,193,drop),mix(y-2,223,drop),.7,-1,s.night);
	};
	E.seed=function(g,s,p){W.curio(g,6,193-sin(p*PI)*11,223-sin(p*PI)*14,.7,-1,s.night);};
	E.sprout=function(g,s,p){ripple(g,180,211,p,4);};
	E.bloom=function(g,s,p){A.glow(g,180,185,8,"255,228,148",.52*sin(p*PI));
		for(var i=0;i<9;i++){var u=W.part(p,.28+i*.025,1);if(u>0&&u<1){g.save();g.globalAlpha=sin(PI*u);A.box(g,"#f1d38b",180+sin(i*3.5)*u*15,188-u*(10+i),.65,.65);g.restore();}}};
	function bird(g,s,p,b,mark){
		var x=W.visit(b,p,mark,true,false),y=181-18*Math.min(1,Math.abs(x-mark)/65)+sin(s.time*5)*1.25;
		W.guest(g,Math.floor(s.time*11)%4,x,y+5,.96,-1,s.night*.7);
	}
	E.nectar=function(g,s,p,b){bird(g,s,p,b,279);};
	E.notes=function(g,s,p,b){bird(g,s,p,b,191);};
	E.frog=function(g,s,p,b){
		var x=W.visit(b,p,249,false,true), phase=((p<.32?W.part(p,0,.32):W.part(p,.66,1))*5)%1, waiting=p>=.32&&p<=.66;
		var leap=waiting?0:sin(PI*phase);
		W.guest(g,waiting?4:(phase<.16?5:phase<.73?6:7),x,225-leap*10,1,1,s.night);
		if(!waiting)ripple(g,x,226,W.part(phase,.76,1),4);
	};
	E.leap=function(g,s,p){var u=W.ease(W.part(p,.22,.65));
		g.save();g.beginPath();g.rect(130,165,70,47);g.clip();
		W.guest(g,p<.22?5:p<.65?6:4,154+26*u,224-12*W.ease(W.part(p,0,.18))-29*sin(u*PI)-3*u,.95,1,s.night);g.restore();};
	E.crown=function(g,s,p){var sink=14*W.ease(W.part(p,.77,1));
		g.save();g.beginPath();g.rect(162,170,36,41);g.clip();W.guest(g,4,180,209+sink,.95,1,s.night);
		var y=mix(179,201,W.ease(W.part(p,.12,.58)))+sink;
		A.poly(g,"#dfbc62",[180,y,179,y-3,181.6,y-1.4,183,y-4,184,y-.9,186,y-3,185,y]);g.restore();};
	E.moth=function(g,s,p,b){
		var x=W.visit(b,p,249,false,true), circle=sin(PI*W.part(p,.28,.70)), y=96+sin(p*25)*9;
		g.save();g.translate(x+circle*10*Math.cos(p*24),y);g.scale(.38+.62*Math.abs(sin(s.time*8)),1);W.curio(g,5,0,0,1,1,s.night*.3);g.restore();
	};
	E.boat=function(g,s,p){var x=mix(92,131,W.ease(p));
		g.save();g.translate(x,230+sin(p*16)*.35);g.rotate(sin(p*18)*.08);W.curio(g,10,0,0,.69,1,s.night);g.restore();ripple(g,x-3,230,(p*4)%1,3);};
	E.bee=function(g,s,p,b){var x=W.visit(b,p,267,true,false), y=188+sin(p*PI*8)*5;
		g.save();g.translate(x,y);g.rotate(.18*sin(s.time*11));W.curio(g,4,0,0,1,-1,s.night);g.restore();
		if(p>.36&&p<.62){A.line(g,"#c6a466",.65,x+2,y-6,x+3,y-10);A.oval(g,"#e4bd7b",x+3,y-10,1.6,.65+Math.abs(sin(s.time*8)));}};
	E.spiral=function(g,s,p){var x=mix(151,184,p);
		g.save();g.beginPath();g.rect(158,208,20,18);g.clip();A.line(g,"rgba(203,222,209,.68)",.65,155,224,x,224-p*1.6);
		W.curio(g,11,x,224-p*1.6,.91+.045*sin(s.time*2.9),1,s.night);g.restore();};
	E.dew=function(g,s,p){var u=W.part(p,.30,.66);A.oval(g,"#d0e8dd",154+2*u,184+36*u*u,.7,.6+u);ripple(g,156,221,W.part(p,.66,1),8);};
	E.rings=function(g,s,p){for(var i=0;i<5;i++)ripple(g,233+(i%3)*8,230+(i%2)*3,(p*4+i*.18)%1,7);};
	E.pipe=function(g,s,p){for(var i=0;i<6;i++){var u=(p*2+i/6)%1;
		A.glow(g,85+u*13,129-u*7+sin(u*7),1+u*4,"224,228,205",.29*sin(PI*u)*sin(PI*p));}};
	E.lanterns=function(g,s,p){for(var i=0;i<22;i++){
		var x=169+(i*16.81)%151+sin(p*8+i)*5,y=148+(i*7.53)%43+sin(p*13+i)*3;
		A.glow(g,x,y,2.7,"244,236,129",sin(PI*p)*(.46+.41*sin(s.time*2.3+i)));}};
	E.pollen=function(g,s,p){for(var i=0;i<13;i++){var u=W.part(p,i*.027,.67+i*.024);if(u<=0||u>=1)continue;
		g.save();g.globalAlpha=sin(PI*u);A.box(g,"#f2c073",268-24*u+sin(i)*u*9,193-9*sin(u*PI)+i*.5,.8,.6);g.restore();}};
	E.shower=function(g,s,p){for(var i=0;i<12;i++){var u=(p*2+i*.27)%1;A.line(g,"rgba(207,233,232,"+(.6*sin(p*PI))+")",.5,242+i,106+u*u*114,242+i,108+u*u*114);}};
	E.fall=function(g,s,p){A.glow(g,375,134,5,"224,243,236",.37*sin(PI*p));};
	E.golden=function(g,s,p,b){var x=W.visit(b,p,180,true,false),y=185+sin(p*PI*4)*4;
		W.curio(g,11,x,y,.75,-1,s.night);g.save();g.translate(x,y-3);g.scale(.4+.6*Math.abs(sin(s.time*6)),1);
		W.curio(g,5,0,0,.64,-1,s.night);g.restore();};
	house.focus.race=268;
	E.race=function(g,s,p,b){
		var birdX=W.visit(b,p,281,true,false), beeX=W.visit(b,p,259,false,true);
		birdX+=sin(p*PI)*sin(p*21)*4;beeX-=sin(p*PI)*sin(p*21)*4;
		W.guest(g,Math.floor(s.time*11)%4,birdX,187+sin(p*27)*4,1,-1,s.night);
		g.save();g.translate(beeX,187-sin(p*27)*4);g.rotate(sin(s.time*9)*.17);
		W.curio(g,4,0,0,1,1,s.night);g.restore();
	};
	var N=house.activities;
	N.push(
		scene("morningRound",0,[beat(244,"water",9,"water"),beat(246,"journal",5)]),
		scene("hedge",0,[beat(133,"prune",6,"trim"),beat(132,"study",4)],{finish:function(s){s.trimAt=s.time;}}),
		scene("potting",0,[beat(200,"dig",5.4,null,-1),beat(200,"journal",4,null,-1)]),
		scene("roofWatch",0,[beat(242,"look",6),beat(282,"journal",6)]),
		scene("orchidNotes",0,[beat(289,"study",5,null,-1),beat(289,"journal",5,null,-1)]),
		scene("checkFalls",0,[beat(350,"look",8,"fall"),beat(342,"journal",4)]),
		scene("gutter",0,[beat(130,"observe",4,null,-1),beat(126,"look",4,null,-1)]),
		scene("seedLetter",1,[beat(203,"look",9,"postLeaf",-1),beat(201,"plant",6,"seed",-1),beat(201,"journal",4,null,-1)],{once:true}),
		scene("greenShoot",1,[beat(169,"study",8,"sprout"),beat(169,"journal",5)],{once:true,when:function(s){return s.visits>=2&&s.seen.seedLetter;}}),
		scene("firstFlower",2,[beat(163,"journal",4),beat(166,"study",11,"bloom"),beat(170,"journal",5)],{once:true,when:function(s){return s.visits>=3&&s.seen.greenShoot;}}),
		scene("nectarThief",1,[beat(249,"look",13,"nectar"),beat(249,"journal",4)]),
		scene("wetFeet",1,[beat(227,"observe",9,"frog"),beat(227,"greet",3)]),
		scene("lampMoth",1,[beat(244,"look",14,"moth")]),
		scene("paperRegatta",2,[beat(140,"observe",7,"boat",-1)]),
		scene("brassBee",3,[beat(252,"look",14,"bee"),beat(251,"journal",5)]),
		scene("snailTrail",1,[beat(199,"observe",9,"spiral",-1),beat(199,"journal",4,null,-1)],{finish:function(s){s.snailAt=s.time;}}),
		scene("dewDrop",1,[beat(139,"study",8,"dew")]),
		scene("leakyRoof",1,[beat(244,"look",5,"shower"),beat(241,"study",6,"rings")]),
		scene("sighingPipe",1,[beat(98,"look",8,"pipe",-1)]),
		scene("fireflyMeeting",2,[beat(222,"journal",3),beat(225,"look",14,"lanterns")]),
		scene("sneeze",2,[beat(247,"prune",6,"pollen"),beat(243,"look",3,null,-1)]),
		scene("frogKing",3,[beat(166,"study",6,"leap"),beat(167,"greet",8,"crown")]),
		scene("returnVisitor",2,[beat(168,"journal",13,"notes")],{when:function(s){return !!s.seen.firstFlower;}}),
		scene("wingedSnail",3,[beat(165,"study",9,"golden"),beat(166,"journal",5)]),
		scene("pollinatorRace",3,[beat(246,"look",13,"race"),beat(247,"journal",5)])
	);
})();
