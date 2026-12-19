/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var A=SSO.arcade, K=SSO.kit;
	var names=["RIDGE REX","REEF GIANT","SKY DRAKE"];
	// The fossil stays fixed in the rock while the dig exposes it, one column at a time.
	function skeleton(style) {
		return K.bake(380,128,function(g) {
			var shade="#e59446", bone="#fff0b3", dark="#301f3b";
			function link(x,y,u,v,n) {
				A.line(g,dark,x-2,y-1,u-2,v-1,n+4);
				A.line(g,shade,x,y+1,u,v+1,n+1);
				A.line(g,bone,x,y,u,v,n);
			}
			function limb(x,y,u,v,j,k) {
				link(x,y,u,v,6);link(u,v,j,k,4);
				for(var i=0;i<3;i++) link(j,k,j+20-i*5,k-7+i*4,2);
			}
			function spine(i) {
				return Math.round(style===1?52+Math.cos(i/5)*20:style===2?63-Math.sin(i/6)*23:41+Math.sin(i/4)*13);
			}
			if(style===0) {
				limb(137,38,113,72,137,114);limb(146,39,184,78,178,110);
				limb(221,41,216,69,235,79);
			} else if(style===1) {
				for(var side=0;side<2;side++) {
					var x=135+side*68;
					for(var j=0;j<5;j++)link(x,spine(Math.round(x/8)),x-48+j*7,105+j*2,3);
				}
				link(36,66,9,28,5);link(36,68,9,101,5);
			} else {
				for(var wing=0;wing<2;wing++) {
					var top=wing?122:4;
					link(180,60,135,top,4);link(135,top,53,top,5);
					for(j=0;j<5;j++) link(135,top,70+j*17,top+(wing?-1:1)*(j*5+9),2);
				}
				limb(177,58,211,100,230,107);
			}
			for(var i=0;i<9;i++) {
				x=148+9*i;
				var y=spine(Math.round(x/8)), size=Math.round(17+19*Math.sin(i*0.39));
				link(x,y,x-4,y+size*0.62,3);link(x-4,y+size*0.62,x+2,y+size,3);
				if(!style)link(x,y-5,x-5,y-20+Math.abs(4-i)*2,3);
			}
			for(i=1;i<=36;i++) {
				var width=Math.min(7,Math.ceil(i/2));
				y=spine(i);
				link(8*i,y,8*i+5,spine(i+1),width);
				A.rect(g,bone,8*i,y-2,3,width+5);
			}
			g.translate(290,spine(36));
			A.poly(g,shade,[-7,9,-4,-17,22,-25,43,-14,74,-5,75,9,31,10,15,19,2,20]);
			A.poly(g,bone,[-6,4,-3,-18,21,-27,43,-16,74,-8,75,5,26,6,11,16,3,16]);
			link(9,19,67,27,5);
			for(i=0;i<7;i++) {
				x=26+i*7;
				A.poly(g,bone,[x,5,x+4,5,x+2,13-i%3]);
				A.poly(g,bone,[x,22+i,x+4,22+i,x+3,17+i]);
			}
			A.rect(g,dark,8,-14,14,13);A.rect(g,dark,11,-17,9,19);
			A.rect(g,dark,58,-4,6,5);
			A.rect(g,dark,31,-10,4,8);
			if(style===2)link(7,-16,-36,-33,5);
		});
	}
	var rig=A.stamp([
		"......kkkkkkkkkk......",".....kaayyyyyyyak.....","....kaayyyyyyyyaak....","...krrrrrrrrrrrrrrk...",
		"...kddddddddddddddk...","..kkkbbbbbbbbbbbbkkk..",".kyakbwwbbbwwbbbbkayk.",".kyakbwwbbbwwbbbbkayk.",
		"..kkkbbbbbbbbbbbbkkk..","...krrrrrrrrrrrrrrk...","....kkkyaayaayakkk....",".....kkkkkkkkkkkk....."
	],{k:"#221934",a:"#dd6a23",y:"#ffce32",r:"#d24636",d:"#52314a",b:"#234462",w:"#9bffff"});
	SSO.trips.fossilclub=function(p) {
		var g=p.g,r=p.rect,line=p.line,text=p.text,ink=p.ink,gold=p.gold;
		var depth=Math.round(p.c.diglayers), pits=[], busy=new Set(), round=-1, remaining, end, art, soil, next=0,step=0;
		var colors=["#ffbf59","#49f5e1","#fa7dff","#86eb78","#80bcff"];
		function start() {
			round++; end=0; remaining=5*depth; pits=[]; art=skeleton(round%3);
			soil=null;
			for(var i=0;i<5;i++) pits.push({dug:0,queue:[],gem:Math.floor(Math.random()*depth),hit:0});
		}
		start();
		function dig(who,col) {
			var pit=pits[col];
			if(end||busy.has(who.key)||pit.dug+pit.queue.length>=depth) return false;
			pit.queue.push(who); busy.add(who.key);
			if(pit.queue.length===1) pit.since=p.t||0;
			p.note(who.name+" digging in column "+(col+1));
		}
		function digSite(w,h) {
			return K.bake(w,h,function(b){
				var roll=p.seed(346+round),R=A.rect;
				var tones=["#c66435","#aa4b33","#8a3737","#702e3d","#592843","#44253c","#352038"];
				for(var i=0;i<depth;i++) {
					var top=Math.floor(h*i/depth), size=Math.ceil(h/depth);
					R(b,tones[Math.floor(i*7/depth)],0,top,w,size+1);
					for(var x=0;x<w;x+=5) {
						R(b,"#401c365e",x,top,5,1+2*roll());
						R(b,"#ffb6434d",x,top+3+Math.sin(x*0.09)*2,6,1);
					}
					for(var n=0;n<w*0.56;n++) {
						x=roll()*w;
						var y=top+roll()*size;
						R(b,n%2?"#38182e55":"#ffa64445",x,y,roll()*5+1,roll()*2+1);
					}
				}
				for(i=0;i<5;i++) {
					x=(i+0.5)*w/5; y=(pits[i].gem+0.5)*h/depth;
					for(var j=0;j<3;j++) {
						var a=Math.round(x+8*(j-1)), v=Math.round(y+Math.abs(j-1)*2);
						A.poly(b,ink,[a-5,v,a,v-7,a+5,v,a,v+7]);
						A.poly(b,colors[i],[a-4,v,a,v-5,a+4,v,a,v+5]);
						R(b,"#fff5ce",a-1,v-3,2,3);
					}
				}
			});
		}
		function camp(y,w,t) {
			var x=w-48;
			r(0,y-2,w,5,ink);r(0,y-4,w,3,"#f69b40");r(0,y-5,w,1,"#ffdb68");
			A.poly(g,"#73343a",[x-28,y-4,x,y-35,x+27,y-4]);
			A.poly(g,"#e5722e",[x-26,y-5,x,y-36,x+10,y-5]);
			A.poly(g,"#ffbf47",[x+10,y-5,x,y-36,x+31,y-5]);
			A.poly(g,ink,[x-15,y-5,x-3,y-25,x,y-5]);
			line(x,y-34,x,y-53,ink,2);
			for(var i=0;i<18;i++) r(x+2+i,y-52+Math.sin(i*0.36-t*6)*2,1,9,p.red);
			for(i=0;i<3;i++) {
				x=10+i*31;
				var height=[16,39,23][i];
				r(x,y-height-3,7,height,"#174541");r(x,y-height-3,2,height,"#63ae56");
				r(x-7,y-height*0.5-7,11,5,"#24634d");r(x-7,y-height*0.5-12,4,6,"#4c9a49");
				r(x+4,y-height*0.6,10,4,"#163e40");r(x+10,y-height*0.6-8,4,8,"#378450");
			}
		}
		function frame(dt,auto) {
			var w=p.w, h=p.h, t=p.t, top=Math.round(h*0.36), bottom=p.floor-22, height=bottom-top;
			if(end && t-end>=6) start();
			if(!end && auto && t>=next) {
				for(var j=0;j<5;j++) {
					var spot=(step*3+2)%5;step++;
					if(dig({key:"auto"+spot,name:"Guide",guide:true},spot)!==false) break;
				}
				next=t+1.25;
			}
			p.sky(top); camp(top,w,t);
			r(0,top,w,h-top,"#231831");
			if(!soil || soil.width!==w || soil.height!==height) soil=digSite(w,height);
			var fh=Math.min(height-2,Math.floor(w*0.46));
			g.drawImage(art,7,top+Math.floor((height-fh)/2),w-14,fh);
			for(var i=0;i<5;i++) {
				var left=Math.round(w*i/5), span=Math.round(w*(i+1)/5)-left, x=Math.round(left+span/2);
				var pit=pits[i], miner=pit.queue[0];
				var f=miner?SSO.clamp((t-pit.since)/1.05,0,1):0;
				var y=Math.round((pit.dug+f*f)*height/depth);
				if(y<height) {
					g.drawImage(soil,left,y,span,height-y,left,top+y,span,height-y);
					g.save();
					g.beginPath();g.rect(left,top+y,span,height-y);g.clip();
					g.globalAlpha=0.105;
					g.drawImage(art,7,top+Math.floor((height-fh)/2),w-14,fh);
					g.restore();
					r(left,top+y,1,height-y,"#2616279c");r(left,top+y,span,1,"#ffbe69");
				}
				if(miner) {
					var tip=top+y;
					for(j=-1;j<=1;j+=2) r(x+j*6,top-5,2,y+6,ink);
					for(j=0;j<5;j++) r(x-8+j+(Math.floor(t*18+j)%3),tip-11+j*2,14-j*2,2,j%2?"#84859a":p.cream);
					g.drawImage(rig,x-22,tip-34+Math.round(Math.sin(t*31)),44,24);
					if(!p.c.calm) for(j=0;j<12;j++) {
						var life=(j*0.39+t*2.7)%1;
						r(x+(j%2?1:-1)*(6+life*15),tip-32*life*(1-life),2,2,j%3?gold:p.cream);
					}
					if(f===1) {
						var bonus=pit.dug===pit.gem;
						pit.dug++;remaining--;pit.hit=t;pit.since=t;
						pit.reward=bonus?5:1;
						pit.by=miner;
						busy.delete(miner.key);pit.queue.shift();
						p.award(miner,pit.reward);
						if (!miner.guide && window.SSNSound) SSNSound.cue(!remaining ? "crumble" : bonus ? "gem" : "dig");
						p.note(miner.name+(bonus?" found gems":" dug")+" in column "+(i+1)+", "+remaining+" layers left");
						if(!remaining) {end=t; p.note(names[round%3]+" complete");}
					}
				}
				if(!end) {
					var recent=pit.hit && t-pit.hit<1.8 && !pit.by.guide;
					if(miner ? !miner.guide : recent) {
						var who=miner||pit.by;
						var tag=recent&&!miner?"+"+pit.reward+" "+who.name:who.name;
						p.panel(left+2,top-51,span-4,16,colors[i]);
						text(p.short(tag,Math.floor((span-11)/6)),x,top-46,colors[i],1,span-10);
					}
					if(pit.dug===depth) text("DONE",x,bottom+6,p.mint);
					else {
						p.badge(x,bottom+3,i+1,!!miner);
						if(span>64) text(depth-pit.dug,x+18,bottom+8,colors[i]);
					}
				}
			}
			if(end) {
				var age=t-end;
				p.panel(w/2-100,top-31,200,24,gold);
				text(names[round%3]+"  FOUND!",w/2,top-22,gold);
				text("NEXT SITE IN "+Math.ceil(6-age),w/2,bottom+8,p.mint);
				if(!p.c.calm) for(i=0;i<44;i++) r(i*73%w,top+(age*37+i*49)%height,2,3,colors[i%5]);
			}
		}
		return {command:"dig",lanes:5,move:dig,frame:frame,hint:"!dig 1 to 5    Gems +5   Soil +1",
			stat:function(){return "SITE "+(round+1)+"  "+remaining+" LEFT";}};
	};
})();
