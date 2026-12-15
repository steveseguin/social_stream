/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var A=SSO.shiftArt, W=SSO.shiftWorkshop, PI=Math.PI;
	var beat=SSO.shiftScript.beat, scene=SSO.shiftScript.scene;
	var seat=156, floatX=120, waterY=199, peg=323, giftPeg=330;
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
	function ripple(g,x,y,p,size) {
		g.save();g.globalAlpha*=.65*(1-p);g.strokeStyle="#d2e0da";g.lineWidth=.45;
		g.beginPath();g.ellipse(x,y,1+p*size,.4+p*size*.23,0,0,2*PI);g.stroke();g.restore();
	}
	function sock(g,x,y,t,loose) {
		g.save();g.translate(x,y);g.rotate(.16*Math.sin(t*1.5)+.06*Math.sin(t*3.2));
		if(loose) g.rotate(loose*(.8+.3*Math.sin(t*4)));
		wool(g);g.restore();
	}
	// The cuff is the attachment point on the line, the hook and the gull's beak.
	function wool(g) {
		g.fillStyle="#813f3b";g.beginPath();g.moveTo(-1.4,0);g.lineTo(1.6,0);g.lineTo(1.7,4.4);
		g.quadraticCurveTo(1.6,6.1,-2.3,6.1);g.quadraticCurveTo(-4.6,5,-1.5,3.8);g.fill();
		A.line(g,"#ead6a9",.85,-1.25,.65,1.25,.65);A.line(g,"#d9aa85",.6,-.9,2.4,1.15,2.4);
	}
	function key(g,x,y) {
		g.save();g.translate(x,y);g.strokeStyle="#a5733c";g.lineWidth=1.8;
		g.beginPath();g.ellipse(0,2.2,2.1,2.2,0,0,2*PI);g.stroke();
		A.line(g,"#f5ce7b",1.6,0,4.4,0,10);A.line(g,"#d4a05c",1.6,0,8.6,2.6,8.6);g.restore();
	}
	function gull(g,x,y,face,t) {
		var frame=Math.floor(t*4)%4;
		A.visitor(g,"gull",frame,x,y,face,1);
	}
	var coast=SSO.shiftStories.lastlighthouse={
		home:232,floor:220,speed:9,person:"keeper",effects:{},
		frames:{
			polish:[3.2,[4,5,6,7]], scrub:[1,[14]], peg:[1,[15]], retrieve:[1,[14]],
			fish:[6.4,[18,18,18,19]], reelKey:[8,[18,18,19,19,19,18]], reelSock:[5,[18,18,19,19,19,18]],
			flyKite:[1,[12]]
		},
		fixedHands:{fish:true,reelKey:true,reelSock:true,peg:true,flyKite:true},
		place:function(s){
			s.y=215+5*W.ease(W.part(s.x,seat,213));
			if(s.cue==="stolen") s.facing=s.progress<.52?1:-1;
			if(s.cue==="returnSock") s.facing=s.progress<.43?-1:1;
		},
		scenery:function(g,s,b){
			var t=s.time,arc=Math.sin(t*.41),x=269.8,y=39.4;
			var lamp=.12+.32*s.night, toward=Math.pow(Math.max(0,Math.cos(t*.41)),22);
			beacon(g,x,y,arc*(b.w+60),lamp*(.55+.45*Math.abs(arc)));
			A.glow(g,x,y,5+8*toward,"255,218,120",.32+.57*toward);
			A.glow(g,318,135,8,"255,184,89",s.night*.41);
			A.glow(g,360,133,8,"255,182,83",s.night*.45);
			A.glow(g,394,123,5,"255,183,89",s.night*.35);
			var wind=20+Math.sin(t*.15)*5;
			for(var i=0;i<7;i++){
				var puff=(t*.16+i/7)%1, drift=wind*puff*puff+Math.sin(puff*7-t*.5)*puff*2;
				g.save();g.translate(387.6+drift,80.4-17*puff);g.scale(1.4,.82);
				A.glow(g,0,0,(1+puff*3)*1.85,"202,198,198",.36*Math.sin(PI*puff)*(1-puff));g.restore();
			}

			buoy(g,s);
			A.campProp(g,8,seat+2,215,s.night);
			g.save();
			if(s.pose==="polish"){
				// The keeper holds the removable lens above the feet of its tripod.
				g.beginPath();g.rect(278,202,24,14);g.clip();
			}
			A.campProp(g,9,289,215,s.night);g.restore();
			A.line(g,"#705948",1.2,316,215,316,177.5);A.line(g,"#705948",1.2,342,215,342,177.5);
			g.beginPath();g.moveTo(316,179);g.quadraticCurveTo(329,182,342,179);
			g.lineWidth=.55;g.strokeStyle="#c1a381";g.stroke();
			var onLine=s.cue!=="stolen" && s.cue!=="returnSock";
			if(s.cue==="stolen") onLine=s.progress<.27;
			if(s.cue==="returnSock") onLine=s.progress>=.67;
			var washing=s.activity==="laundry";
			if(onLine) sock(g,peg,180.2,t,washing && s.beatIndex===0 ? 1-W.ease(W.part(s.progress,.2,.72)) : 0);
			var loose=washing && s.beatIndex<2 ? (s.beatIndex===0 || s.walk ? 1 : 1-W.ease(W.part(s.progress,.2,.72))) : 0;
			sock(g,336,180,t+.7,loose);
			if(s.seen.knitter || (s.cue==="hangGift" && s.progress>=.35)) sock(g,giftPeg,180.5,t+.3);
			if(s.seen.bottleMail || s.cue==="chart") A.item(g,"bottle",170,214,1,.9);
		},
		next:function(s,n){
			if(n>=5 && !s.seen.firstLight) return "firstLight";
			if(s.seen.firstLight && s.visits>=2 && !s.seen.greeting) return "greeting";
			if(s.seen.greeting && s.visits>=3 && !s.seen.undersea) return "undersea";
		},
		focus:{ship:107,reply:107,deep:141,bootCrab:187,crabOut:187,stolen:255,returnSock:255,
			seals:132,whale:88,buoy:92,bottle:145,convoy:125,ghost:109,knit:floatX,haulSock:floatX,
			lantern:128,mirror:119,foghorn:120,kite:98,passingGull:126}
	};

	// These coordinates are in the seated keeper's drawing, measured from his boots.
	function fishingLine(g,s,frame) {
		var raised=frame===19, tipX=raised?76:75, tipY=raised?-95:-71;
		var lift=0, catchName="";
		if(s.pose==="reelKey" || s.pose==="reelSock"){
			lift=W.ease(W.part(s.progress,.24,.68));
			catchName=s.pose==="reelKey"?"key":"sock";
		}
		var x=(seat-floatX)*2.55+2*Math.sin(s.time*1.3);
		var surface=(waterY-s.y+.45*Math.sin(s.time*1.8))*2.55;
		var y=W.mix(surface,-72,lift);
		if(catchName){
			var gather=W.ease(W.part(s.progress,.66,.95));
			x=W.mix(x,22,gather);y=W.mix(y,-47,gather);
		}
		g.beginPath();g.moveTo(tipX,tipY);
		g.quadraticCurveTo(x-1,(tipY+y)*.5+3,x,y);
		g.strokeStyle="rgba(227,232,219,.88)";g.lineWidth=1.1;g.stroke();
		if(lift<.12) ripple(g,x,surface,(s.time*.55)%1,8);
		A.oval(g,"#933e32",x,y,2.6,1.8);A.oval(g,"#f3d09c",x,y-1.1,1.8,1.2);
		if(catchName==="key" && lift>0) key(g,x,y);
		if(catchName==="sock"){
			g.save();g.translate(x,y);g.scale(-2.55,2.55);wool(g);g.restore();
		}
	}
	function kite(g,s) {
		// The winding spool sits between the seated keeper's hands.
		var flight=W.ease(W.part(s.progress,0,.22))*W.ease(W.part(1-s.progress,0,.22));
		var x=W.mix(30,133+16*Math.sin(s.time*.61),flight),y=W.mix(-63,-212+12*Math.sin(s.time*.84),flight);
		g.beginPath();g.moveTo(23,-48);g.quadraticCurveTo((23+x)*.5,(-48+y)*.5+24*flight,x,y);
		g.strokeStyle="#e6ce9b";g.lineWidth=1.1;g.stroke();
		A.line(g,"#98653d",4,18,-47,28,-50);
		A.poly(g,"#ba503d",[x,y-12,x+10,y-1,x,y+16,x-10,y-1]);
		A.poly(g,"#f4c87f",[x,y-12,x+10,y-1,x,y+3]);
		g.beginPath();g.moveTo(x,y+16);g.quadraticCurveTo(x+8,y+24,x+5*Math.sin(s.time*2),y+37);
		g.strokeStyle="#e3bd83";g.lineWidth=1.4;g.stroke();
	}
	coast.fallback=function(g,s){
		var fishing=s.pose==="fish" || s.pose==="reelKey" || s.pose==="reelSock";
		var pose=fishing || s.pose==="flyKite" ? "sit" : s.pose==="peg" ? "wave" : s.pose==="retrieve" ? "inspect" : s.pose;
		A.person(g,"keeper",s.x,s.y,s.facing,pose,s.time,false);
		if(!fishing && s.pose!=="flyKite") return;
		g.save();g.translate(s.x,s.y);g.scale(s.facing/2.55,1/2.55);
		if(fishing){A.line(g,"#8d603a",2.2,13,-25,75,-71);fishingLine(g,s,18);}
		else {g.translate(-10,23);kite(g,s);}
		g.restore();
	};
	coast.handProps=function(g,s,frame){
		if(s.pose==="fish" || s.pose==="reelSock" || s.pose==="reelKey") fishingLine(g,s,frame);
		else if(s.pose==="flyKite") kite(g,s);
		else if(s.pose==="signal"){
			var x=frame===17?53:-15, y=frame===17?-75:-29;
			A.glow(g,x,y,15,"255,199,97",.6);
			if(s.cue==="reply") A.flash(g,x,y,s.beatTime);
		} else if(s.pose==="scrub"){
			var brush=54+15*Math.sin(s.beatTime*3.1);
			A.line(g,"#a78154",3,57,-21,brush,-4);
			A.line(g,"#634d43",6,brush-8,-3,brush+7,-3);
			for(var i=-6;i<=6;i+=3) A.line(g,"#d0ac70",2,brush+i,-3,brush+i-1,0);
		} else if(s.cue==="chart" && s.pose==="sit"){
			A.item(g,"postcard",22,-43,1,2);
		} else if(s.cue==="takeBottle" && s.walk){
			A.item(g,"postcard",frontHand[frame][0],frontHand[frame][1]+6,1,1.45);
		} else if(s.cue==="examineKey"){
			var pocket=W.ease(W.part(s.progress,.6,1));
			g.save();g.globalAlpha=1-pocket;key(g,22-12*pocket,-47+4*pocket);g.restore();
		} else if(s.activity==="knitter"){
			var hand;
			if(s.walk && s.cue==="foldSock") hand=frontHand[frame];
			else if(s.cue==="foldSock") hand=[22,-47];
			else if(s.cue==="hangGift" && s.progress<.35) hand=[43,-101];
			if(hand){g.save();g.translate(hand[0],hand[1]);g.scale(2.55,2.55);wool(g);g.restore();}
		}
	};

	var frontHand=[[31,-53],[21,-42],[27,-59],[19,-48]];
	var L=coast.effects;
	function ship(g,s,p) {
		var voyage=(s.beatIndex+p)*.5;
		var x=W.mix(71,141,voyage),y=158+.36*Math.sin(s.time*1.2);
		g.save();g.globalAlpha=W.part(voyage,0,.09)*W.part(1-voyage,0,.09);
		W.curio(g,9,x,y,.58,1,s.night);A.flash(g,x+3,y-5,s.time+.5);g.restore();
	}
	L.ship=L.reply=ship;
	L.deep=function(g,s,p){
		var x=W.mix(109,171,p),y=195+Math.sin(p*10)*1.2;
		g.save();g.globalAlpha=Math.sin(p*PI);
		A.glow(g,x,y,7,"94,221,198",.55);A.flash(g,x,y,s.beatTime);ripple(g,x,y,(p*4)%1,5);g.restore();
	};
	function buoy(g,s){
		var x=92,y=190+Math.sin(s.time*1.3)*.5;
		g.save();g.translate(x,y);g.rotate((s.cue==="buoy" ? .25 : .09)*Math.sin(s.time*1.3));
		A.oval(g,"#ac4e3c",0,0,3,1.3);A.line(g,"#856449",.9,0,0,0,-6);
		A.item(g,"bell",0,-3,1,.6);g.restore();ripple(g,x,y+1,(s.time*.5)%1,4);
	}
	function crab(g,s,p){
		var out=s.cue==="crabOut", u=W.ease(p);
		var x=out?W.mix(197,157,u):W.mix(157,197,u), y=217-.5*Math.abs(Math.sin(s.time*6));
		g.save();g.globalAlpha=out?W.part(1-p,0,.17):W.part(p,0,.17);
		g.translate(x,y);g.scale(out?-1:1,1);
		for(var i=-2;i<=2;i++){
			var step=Math.sin(s.time*8+i);
			A.line(g,"#a25c3b",.75,i,-2,i*1.7+step,-.3+.4*step);
		}
		A.oval(g,"#b56342",0,-2,3.2,1.5);A.line(g,"#d18c64",.9,2,-2,4,-3.4);
		A.oval(g,"#dac6a1",2.4,-3.5,.55,.65);
		A.poly(g,"#513c37",[-3.6,-3.8,-3.5,-10,.1,-9.6,.1,-6.1,3.3,-5.6,4,-4,-.2,-3.3]);
		A.line(g,"#a77854",.85,-3.4,-9.6,-.2,-9.4);A.line(g,"#bd9574",.65,-1,-7,.2,-7.3);
		g.restore();
	}
	L.bootCrab=L.crabOut=crab;
	function sockGull(g,s,p,b){
		var returning=s.cue==="returnSock", frame=Math.floor(s.time*4)%4;
		var beak=[8.7,12.3,10.7,9.7][frame];
		var x,y;
		if(!returning && p<.27){
			var dive=W.ease(p/.27);x=W.mix(b.x+b.w+22,peg,dive);y=W.mix(134,180,dive);
		} else if(returning && p>=.67){
			var climb=W.ease((p-.67)/.33);x=W.mix(peg,b.x+b.w+22,climb);y=W.mix(180,127,climb);
		} else {
			var u=returning?1-W.ease(p/.67):W.ease((p-.27)/.73);
			x=W.mix(peg,214,u);y=W.mix(180,132,u)-Math.sin(u*PI)*6;
		}
		// Turn at the far end while keeping the sock at the gull's beak.
		var face=W.mix(-1,1,W.ease(W.part((returning?1:0)+p,.93,1.07)));
		gull(g,x-face*beak,y,face,s.time);
		if(returning ? p<.67 : p>=.27) sock(g,x,y,s.time);
	}
	L.stolen=L.returnSock=sockGull;
	L.seals=function(g,s,p){
		for(var i=0;i<3;i++){
			var wave=(Math.sin(p*14-i)+1)/2,x=112+i*18,y=196+i*1.4;
			var surface=W.ease(W.part(p,0,.17))*W.ease(W.part(1-p,0,.18));
			g.save();g.beginPath();g.rect(x-15,y-16,30,16);g.clip();
			A.visitor(g,"seal",wave>.78?1:wave<.28?3:2,x,y+15*(1-surface)+3.5+3*(1-wave),1,.86);g.restore();
			ripple(g,x,y,(p*3+i/3)%1,5);
		}
	};
	L.whale=function(g,s,p){
		var x=69+25*p,y=167;
		var rise=Math.sin(W.part(p,0,.85)*PI);
		g.save();g.beginPath();g.rect(x-17,y-10,34,10);g.clip();
		g.translate(x,y+3.3-3.3*rise);
		A.oval(g,"#505666",0,1,11,3.6);
		A.poly(g,"#474e60",[-6,-1,-6.7,-4.5,-4.7,-3.9,-2,-1.8]);
		g.restore();
		var spout=W.part(p,.28,.64);
		if(spout>0 && spout<1) for(var i=-3;i<=3;i++)
			A.oval(g,"rgba(211,225,226,.8)",x+4+spout*i*1.4,y-1-Math.sin(spout*PI)*(9-Math.abs(i)),.45,.65);
		var dive=Math.sin(W.part(p,.70,1)*PI);
		if(dive>0){
			g.save();g.translate(x-9,y);g.scale(1,dive);
			A.poly(g,"#505666",[0,0,-.9,-2.8,-4.8,-4.4,-6,-6,-2.4,-5.5,0,-4,2.4,-5.5,5.6,-6,4.5,-4.2,1,-2.7,.7,0]);
			g.restore();
		}
		ripple(g,x,y,(p*2)%1,8);
	};
	L.bottle=function(g,s,p){
		var drift=W.ease(p), x=W.mix(124,168,drift),y=W.mix(198,209,drift);
		g.save();g.translate(x,y+.4*Math.sin(p*PI*12));g.rotate(.32*Math.sin(p*PI*6));
		A.item(g,"bottle",0,0,1,.9);g.restore();
	};
	L.takeBottle=function(g,s,p){
		var lift=W.ease(W.part(p,.12,.85));
		A.item(g,"bottle",W.mix(168,170,lift),W.mix(209,214,lift)-1.6*Math.sin(lift*PI),1,.9);
	};
	L.convoy=function(g,s,p){
		for(var i=0;i<4;i++){
			var x=83+p*62+i*8,y=189+2*i+.35*Math.sin(s.time+i);
			g.save();g.globalAlpha=W.part(p,0,.12)*W.part(1-p,0,.12);
			W.curio(g,10,x,y,.48+i*.035,1,s.night);g.restore();
		}
	};
	L.ghost=function(g,s,p){
		g.save();g.globalAlpha=.5*Math.sin(p*PI);
		W.curio(g,9,78+p*58,161+.5*Math.sin(s.time),.67,1,s.night);g.restore();
	};
	function octopus(g,x,depth,t){
		g.save();g.beginPath();g.rect(x-10,waterY-12,21,14);g.clip();
		g.translate(x,waterY+depth);
		A.oval(g,"#985b55",-1,-2.8,3.6,3.9);A.oval(g,"#c28474",-.5,-4,2.1,1.6);
		A.oval(g,"#efe2b8",.9,-3,.65,.8);A.oval(g,"#443c43",1.2,-3,.29,.47);
		for(var i=0;i<4;i++){
			var xx=-6+i*3.8, curl=Math.sin(t*2+i)*1.1;
			g.strokeStyle=i%2?"#c8816c":"#9d625f";g.lineWidth=1.3;g.lineCap="round";
			g.beginPath();g.moveTo(-2+i*.9,-.6);g.quadraticCurveTo(xx,3,xx+curl,-1.4+curl);g.stroke();
		}
		g.restore();
	}
	L.knit=function(g,s,p){
		var reach=W.ease(W.part(p,0,.72)), x=W.mix(94,floatX-4,reach);
		octopus(g,x,8*(1-reach),s.time);
		if(reach>0){
			g.save();g.translate(x+4,waterY+.45*Math.sin(s.time*1.8));g.scale(reach,reach);wool(g);g.restore();
		}
	};
	L.haulSock=function(g,s,p){
		if(p<.45) octopus(g,floatX-4,10*W.ease(p/.45),s.time);
	};
	L.lantern=function(g,s,p){
		var x=W.mix(162,102,p), y=197+Math.sin(p*14);
		g.save();g.globalAlpha=Math.sin(p*PI);
		A.item(g,"fish",x,y,1,.85);A.glow(g,x-3,y-3,4,"160,239,173",.8);g.restore();
	};
	L.mirror=function(g,s){
		A.flash(g,119,100,s.beatTime);
		g.save();g.translate(119,165);g.scale(1.4,.32);A.flash(g,0,0,s.beatTime);g.restore();
	};
	L.foghorn=function(g,s,p){
		var x=98+42*p,y=193, rise=Math.sin(p*PI);
		g.save();g.beginPath();g.rect(x-14,y-17,28,17);g.clip();
		W.curio(g,3,x,y+10-9*rise,.79,1,s.night);g.restore();
		ripple(g,x-5,y,(p*4)%1,6);
	};
	L.passingGull=function(g,s,p,b){
		var x=s.pose==="sleep"?W.mix(b.x+b.w+16,seat+8,W.part(p,.45,1)):W.mix(seat+8,b.x-16,p);
		gull(g,x,164+2*Math.sin((x-seat)/24),-1,s.time);
	};

	coast.activities=[
		scene("tea",0,[beat(232,"cup",12,null,-1),beat(232,"look",8,null,-1)]),
		scene("polish",0,[beat(272,"polish",9.6),beat(272,"idle",3)]),
		scene("lampRounds",0,[beat(215,"signal",6,null,-1),beat(264,"signal",6,null,-1)],{when:function(s){return s.night>.23;}}),
		scene("laundry",0,[beat(306,"peg",3),beat(319,"peg",3),beat(319,"idle",3)]),
		scene("fish",0,[beat(seat,"fish",19,null,-1),beat(seat,"sit",4,null,-1)]),
		scene("rounds",0,[beat(186,"look",6,null,-1),beat(246,"look",7,null,-1),beat(266,"cup",5,null,-1)]),
		scene("scrub",0,[beat(211,"scrub",6),beat(220,"scrub",6)]),
		scene("watchBreak",0,[beat(seat,"sit",4,null,-1),beat(seat,"sleep",7,"passingGull",-1),beat(seat,"look",6,"passingGull",-1)]),
		scene("firstLight",1,[beat(168,"look",10,"ship",-1),beat(168,"signal",7,"reply",-1)],{once:true}),
		scene("greeting",1,[beat(168,"signal",10,"reply",-1),beat(168,"wave",7,"ship",-1)],{once:true,when:function(s){return s.seen.firstLight && s.visits>=2;}}),
		scene("undersea",2,[beat(183,"signal",7,null,-1),beat(183,"look",12,"deep",-1)],{when:function(s){return s.seen.greeting && s.visits>=3;}}),
		scene("bootCrab",1,[beat(218,"cup",7,"bootCrab",-1),beat(218,"inspect",5,"crabOut",-1)]),
		scene("sockThief",1,[beat(293,"idle",8,"stolen"),beat(293,"wave",8,"returnSock",-1)]),
		scene("sealChoir",2,[beat(180,"look",12,"seals",-1)]),
		scene("whale",2,[beat(seat,"fish",9,"whale",-1)]),
		scene("bottleMail",1,[beat(190,"look",7,"bottle",-1),beat(190,"retrieve",3,"takeBottle",-1),beat(seat,"sit",6,"chart",-1)],{once:true}),
		scene("paperFleet",2,[beat(175,"look",13,"convoy",-1)]),
		scene("ghostShip",3,[beat(176,"look",11,"ghost",-1),beat(176,"idle",3,null,-1)]),
		scene("knitter",3,[beat(seat,"fish",8,"knit",-1),beat(seat,"reelSock",5,"haulSock",-1),beat(seat,"sit",2,"foldSock",-1),beat(313,"peg",3,"hangGift")],{once:true}),
		scene("lostKey",1,[beat(seat,"reelKey",8,null,-1),beat(seat,"sit",3,"examineKey",-1)]),
		scene("lanternFish",2,[beat(180,"signal",10,"lantern",-1)]),
		scene("twinStar",3,[beat(177,"look",15,"mirror",-1)]),
		scene("brassBuoy",1,[beat(172,"cup",12,"buoy",-1)]),
		scene("submarine",3,[beat(178,"wave",11,"foghorn",-1)]),
		scene("kite",1,[beat(seat,"flyKite",14,"kite",-1)])
	];
})();
