/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Small hand-drawn actors and props for the quiet shifts. Coordinates are in 480 x 270 art pixels. */
(function () {
	"use strict";
	var A = SSO.shiftArt = {}, dark = "#242338";
	function box(g, color, x, y, w, h) { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h); }
	function line(g, color, width, x, y, endX, endY) {
		g.strokeStyle = color; g.lineWidth = width; g.lineCap = "round"; g.beginPath();
		g.moveTo(x, y); g.lineTo(endX, endY); g.stroke();
	}
	function oval(g, color, x, y, rx, ry) {
		g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
	}
	function poly(g, color, pts) {
		g.fillStyle = color; g.beginPath(); g.moveTo(pts[0], pts[1]);
		for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
		g.closePath(); g.fill();
	}
	function glow(g, x, y, radius, rgb, alpha) {
		var grad = g.createRadialGradient(x, y, 0, x, y, radius);
		grad.addColorStop(0, "rgba(" + rgb + "," + alpha + ")"); grad.addColorStop(1, "rgba(" + rgb + ",0)");
		g.fillStyle = grad; g.fillRect(x-radius, y-radius, radius*2, radius*2);
	}
	A.box = box; A.line = line; A.oval = oval; A.poly = poly; A.glow = glow;
	var colors = { k:dark, w:"#f9edca", s:"#d0d9e6", b:"#7893ac", d:"#475472", n:"#29324c",
		r:"#b74341", h:"#f37752", o:"#e5a44e", y:"#ffda78", t:"#7edacc", g:"#477e71", p:"#af82b7", m:"#88533e", c:"#bf8960" };
	var sprites = {};
	// Each design is registered at its natural size and drawn from its bottom centre.
	function sprite(name, rows) {
		var cv = document.createElement("canvas"); cv.width = Math.max.apply(null, rows.map(function (r) { return r.length; })); cv.height = rows.length;
		var g = cv.getContext("2d");
		rows.forEach(function (row, y) { for (var x = 0; x < row.length; x++) if (colors[row[x]]) box(g, colors[row[x]], x, y, 1, 1); });
		sprites[name] = cv;
	}
	sprite("mug", [" www"," kwwkk"," bss k"," bsbkk"," ddd"]);
	sprite("thermos", ["  ss","  kk"," khtk"," khhk"," krhk"," krrk"," kssk","  kk"]);
	sprite("gift", [" y  y","  yy","krryrrk","hhyhhh","rryrrr","kryrrk"]);
	sprite("boot", ["kkkk","krrk","khrk","khrkk","krrrhk","kkkkkk"]);
	sprite("bucket", [" kkkk","k    k","kbbbbk","kbsbbk"," bsbd"," dddd"]);
	sprite("radio", ["      k","     s","    s","kkkkkkk","kcyytck","kmkkkck","kckkkck","kkkkkkk"]);
	sprite("fish", ["    t"," ktttk   g","ktwtttkkgg","kstttggggg"," kgggk   g","   g"]);
	sprite("fox", ["            b   b","            sw sw","   w       swwww","  sw     wwwwwwkb","  swwwwwwwwwwwwwk","   sswwwwwwwwws","     bssssssb","     sb   sb","     dk   dk"]);
	sprite("curledFox", ["        w w","    swwswww","  swwwwwssk"," wwswwwssbk","wwwwsssss"," sbbbsbb"]);
	sprite("hare", ["     b w","     w w","     wsw","    wwwk","  swwwww"," wwwwwb","wswwwb","  bbsbb"]);
	sprite("owl", ["d    d","dbbbbd","boyyod","bykkyb","dsosbd"," dbbd"," b  b"]);
	sprite("deer", ["            c c","           cccc","           c c","         ccmmc","         ccwmhk","   cccccmcmm"," mccccccccm","mmcmccmmcm","   m m  m c","   k k  k k"]);
	sprite("elf", ["    w","    g","   ggg","  ggggg"," wwgggw","   ckwc","   wcc","  gyygg"," gggggcg","  rrrr","  gw g"," kk  kk"]);
	sprite("santa", ["   www","   rrhw","  rrrrrw"," wwwwccc","  ckwwww","   wwwww","  rrwrrrw"," wrrwrrrc","  rkkkr","  rwrwr","  kk kk"]);
	sprite("sleigh", ["y       y","o       oh"," oo    rro","  rhhhrrro","   rrrrroo","    o  o","y   o  o  y"," ooooooooo"]);
	sprite("seal", ["      ss","    sbbbk","   sbbbbw","  sbbbbb","sbbbbbd","dssddddd"]);
	sprite("gull", ["w      w","sww  wws","  swsw","   wwwok","   bbb","    o"]);
	sprite("crab", ["r       r","hr  k k rh"," rrhhhrh","  hrrrr"," r rr r","r r  r r"]);
	sprite("sock", ["kkkk","whhw"," rhw"," whw"," whw","whhw","wwww"]);
	sprite("bell", ["  y"," ooo","ooyoo"," ooo","yyyyy","  o"]);
	sprite("bottle", ["  m","  t","  g"," tgk","twgg","twwg"," ggg"]);
	sprite("paperboat", ["    w","   www","  swwww"," bbbbbbb","  ssssb","   bbb"]);
	sprite("ship", ["        k","        c","       www","     nwwwwn","  bbssbssbbss"," kkkkkkkkkkkkkk","  bddddddddd"]);
	sprite("ghostship", ["       t","    t  t","   ts  st","  sst  sst","    t  t"," ttttttttttt","  gggggggg"]);
	sprite("sub", ["    gg","    g","  gggggg"," gtygyggg","gggggggggg","  ggggg"]);
	sprite("octopus", ["    ppp","   ppppp","   pwkwk","    ppp","  pp p pp"," p p p p p"]);
	sprite("rover", ["  y","  k    k","  k   kk","  k  k"," ksssssssk","ksytssytssk","kbbbbbbbbbk","  kk   kk"]);
	sprite("probe", ["   t","   k","bb k bb","tbyt ybt","bbkkkbb","  byb","   k"]);
	sprite("teapot", ["    y","  ssssk"," bwwwwkk","swwwwskk"," ssbbsk","  ddd"]);
	sprite("cone", ["  o","  h","  ww"," ohh"," www","hhhh","kkkkkk"]);
	sprite("duck", ["   yy","  ykyh","y  yy","oyyyy"," ooo"]);
	sprite("plant", ["g    t"," t  gg","  t gg","   gg","  yyyy","  ccc","   m"]);
	sprite("flag", [" krrrrr"," kwyys"," krrr"," k"," k"," k"," k"," k"]);
	sprite("wrench", ["  s  s","  bsbs","   bb","  sb"," sb","bb"]);
	sprite("key", [" yyy"," y y"," yyy","  y","  yy","  y"]);
	sprite("postcard", ["wwwwwwww","wsswrrrw","wggwbbbw","wggwwwww","wwwwwwww"]);
	sprite("star", ["   y","   w"," yywyy","  ywy","  y y"]);
	sprite("ball", ["  ww"," wbbs"," sbsb","  bb"]);
	sprite("can", [" sss"," bbb"," byw"," bbb"," ddd"]);
	sprite("sockfish", ["   kkk","   rhw","   whw"," kwhhw","  wwww"]);
	sprite("snowman", ["  kk"," kkkk","  wkoh","  sww"," wwsww","wwskww"," wssw"]);
	A.item = function (g, name, x, y, flip, scale) {
		var cv = sprites[name]; if (!cv) return;
		g.save(); g.translate(Math.round(x), Math.round(y)); g.scale((flip || 1) * (scale || 1), scale || 1);
		g.drawImage(cv, -Math.floor(cv.width / 2), -cv.height); g.restore();
	};
	function boot(g, x, y, color) {
		box(g, dark, x-2, y-3, 5, 3); box(g, color, x-2, y-3, 3, 2); box(g, "#d4b48b", x+1, y-2, 2, 1);
	}
	var coats = {
		pilot: ["#503746","#a95136","#d67b48","#e6b57c","#41465a"],
		keeper: ["#343348","#b78336","#e4ae52","#ffe09a","#38495a"],
		astronaut: ["#42485e","#b5b9c4","#e9e7dd","#fff2d8","#7f8395"],
		janitor: ["#3d4158","#7d9f9d","#c4d2bd","#f3e6bc","#626880"]
	};
	A.person = function (g, who, x, y, face, pose, t, mittens, poseTime) {
		var p = coats[who], walk = pose === "walk", sit = pose === "sit" || pose === "sleep" || pose === "fish";
		var bent = ["sweep","dig","inspect","chop","repair","feed","scrub","plant","chipRock","collectRock","putt"].indexOf(pose) >= 0;
		var stride = walk ? Math.sin(t * (who === "astronaut" ? 2.8 : who === "janitor" ? 5 : 8)) : 0, breath = Math.sin(t*2);
		var shift = sit ? 4 : bent ? 2 : 0;
		g.save(); g.translate(Math.round(x), Math.round(y));
		oval(g,"rgba(22,21,41,.30)",0,0,8.5,1.6); g.scale(face,1);
		if (who === "astronaut" && walk) g.translate(0, -4 * Math.abs(Math.sin(t * 2.8)));
		var foot1 = sit ? 5 : Math.round(stride*4)-2, foot2 = sit ? 9 : 2-Math.round(stride*4);
		line(g,p[0],3,-2,-8+shift,foot1,-2); line(g,p[4],3,2,-8+shift,foot2,-2);
		boot(g,foot1,0,p[0]); boot(g,foot2,-(walk && stride<-.3?1:0),p[4]);
		g.translate(bent?1:0,shift + (walk? -Math.abs(Math.round(stride)):0));
		if (who==="astronaut") { box(g,dark,-10,-21,6,13); box(g,"#ccd1da",-9,-20,5,10); box(g,"#9c5e45",-9,-16,4,2); }
		if (who==="janitor") { box(g,dark,-8,-20,5,12); box(g,"#a299aa",-7,-19,4,9); box(g,"#f0a84f",-7,-17,2,2); }
		poly(g,p[0],[-5,-18,-2,-21,3,-20,6,-16,5,-8,-5,-8,-6,-12]);
		poly(g,p[1],[-4,-18,1,-20,4,-17,3,-10,-4,-10]); box(g,p[2],0,-18,3,8);
		box(g,p[3],1,-15,2,1); box(g,p[0],-4,-10,8,2); box(g,"#d0a064",0,-10,2,1);
		g.save(); g.translate(bent?2:0,pose==="sleep"?2:Math.round(breath * (who === "astronaut" ? .8 : .4)));
		if (who==="astronaut") {
			oval(g,dark,0,-25,7.5,7.6); oval(g,"#ebeee8",0,-25,6.7,6.8);
			oval(g,"#573b35",1.6,-25.3,5.6,4.9); oval(g,"#a16b33",2,-24.7,4.5,3.7);
			box(g,"#f6cd83",-1,-28,5,1.3); box(g,"#80c2df",3,-26,2,1); box(g,"#687387",-5,-20,9,2);
		} else if (who==="janitor") {
			oval(g,dark,0,-24,7,7); oval(g,"#b6c4be",0,-25,6,6); oval(g,"#424353",2,-25,5,4.5);
			oval(g,"#b57337",3,-25,4,3.5); box(g,"#ffdb82",1,-28,4,1); box(g,"#8edad4",3,-27,2,1); box(g,"#e4dbc0",-6,-25,2,4);
		} else {
			oval(g,p[0],0,-24,5.5,6); box(g,"#d5966e",-1,-25,6,6); box(g,"#f3bd86",3,-24,3,2);
			box(g,pose==="sleep"?"#936f66":dark,3,-24,1,1);
			if (who==="pilot") {
				poly(g,"#654638",[-6,-25,-5,-29,-2,-31,2,-31,5,-28,4,-26,-2,-25,-2,-21,-5,-21]);
				box(g,"#d9b67e",-4,-29,8,2); box(g,"#455469",-2,-29,3,2); box(g,"#94d6da",2,-29,2,1);
				box(g,"#6f463e",1,-21,4,1); box(g,"#ce5241",-4,-20,7,2); box(g,"#a7423c",-6,-18,3,5);
			} else {
				poly(g,"#283447",[-6,-26,-6,-29,-3,-30,3,-30,5,-28,7,-27,7,-26]);
				box(g,"#69768a",-4,-29,6,1); poly(g,"#d9d2be",[-2,-23,0,-21,5,-22,4,-19,0,-18,-3,-21]);
			}
		}
		g.restore();
		var hx=4,hy=-12,wave=Math.sin(t*3);
		if (walk) { hx=3+stride*3; hy=-12+stride; }
		if (pose==="cup" || pose==="radio" || pose==="look" || pose==="signal") {hx=6;hy=-21+(pose==="cup"?Math.round(wave*1.8):0);}
		if (pose==="wave" || pose==="polish") {hx=7+wave*2;hy=-24+wave*2;}
		if (pose==="fish" || pose==="sit" || pose==="sleep") {hx=5;hy=-14;}
		if (bent) {hx=7+wave*3;hy=-12+wave*2;}
		var backswing;
		if(pose==="putt"){
			var setup=Math.min(1,(poseTime || 0)/2);
			backswing=setup<.78 ? (1-Math.cos(Math.PI*setup/.78))/2 : Math.cos((setup-.78)/.22*Math.PI/2);
			hx=7-4*backswing;hy=-12-3*backswing;
		}
		var stroke=Math.sin((poseTime || 0)*Math.PI*2/1.6);
		if(pose==="chipRock"){hx=6+2*stroke;hy=-12+5*stroke;}
		if(pose==="collectRock"){hx=7;hy=-3-8*Math.min(1,(poseTime || 0)/2);}
		if(pose==="camera"){hx=6;hy=-23;}
		if(pose==="polish" && who==="astronaut"){hx=4+2*wave;hy=-24+Math.cos(t*3)*2;}
		line(g,p[0],4,-3,-17,hx-2,hy+1); line(g,p[2],2,-3,-17,hx-2,hy);
		box(g,mittens?"#f44d43":p[3],hx-1,hy-1,3,3);
		if(pose==="cup") A.item(g,"mug",hx+3,hy);
		if(pose==="radio") A.item(g,"radio",hx+3,hy+2,1,.85);
		if(pose==="bucket" || pose==="feed") A.item(g,"bucket",hx+2,hy+7);
		if(pose==="repair") A.item(g,"wrench",hx+3,hy+1);
		if(pose==="signal") { box(g,dark,hx+1,hy-2,3,4); box(g,"#fff0a4",hx+4,hy-1,2,2); }
		if(pose==="fish"){ line(g,"#8d603a",1.7,hx,hy,hx+13,hy-15); line(g,"#cdd4ce",.65,hx+13,hy-15,hx+22,1-shift); }
		if(pose==="sweep" || pose==="scrub"){ line(g,"#c39464",1.8,hx-3,hy-6,hx+9,0-shift);poly(g,"#d5af65",[hx+6,-3-shift,hx+10,-4-shift,hx+15,0-shift,hx+5,1-shift]); }
		if(pose==="chop"){var ax=hx+4+wave*3,ay=hy-5-wave*5;line(g,"#b98b58",1.8,hx,hy,ax,ay);box(g,"#c3cbd1",ax-1,ay-2,4,3);}
		if(pose==="polish") box(g,"#efd6a3",hx,hy-2,4,3);
		if(pose==="camera"){box(g,"#555263",hx,hy-2,5,4);box(g,"#c6bbc2",hx+4,hy-1,2,2);}
		if(pose==="chipRock"){line(g,"#987b5b",1.3,hx,hy,hx+3,hy+5*stroke);line(g,"#c4bdaf",2,hx+1,hy+5*stroke,hx+5,hy+5*stroke);}
		if(pose==="putt"){
			var clubX=12-16*backswing, clubY=-3-7*backswing;
			line(g,"#b8ac97",1.2,hx,hy,clubX,clubY);
			line(g,"#736c6b",2,clubX,clubY,clubX+3,clubY);
		}
		g.restore();
	};
	A.chair = function (g,x,y) {
		line(g,"#604542",1.7,x-4,y-7,x+5,y); line(g,"#604542",1.7,x+4,y-7,x-4,y);
		poly(g,"#744834",[x-7,y-14,x-4,y-15,x-1,y-8,x+5,y-8,x+6,y-6,x-3,y-6]);
		line(g,"#d69c65",1,x-6,y-14,x-2,y-8);
	};
	A.fire = function (g,x,y,fuel,t) {
		var strength=Math.min(1,Math.max(0,fuel)/25);
		oval(g,"#615268",x,y+1,8,2); line(g,"#493841",2.5,x-5,y-1,x+5,y);
		line(g,"#976342",2,x-4,y+1,x+4,y-2);
		if (strength) {
			glow(g,x,y-2,15*strength,"255,139,49",.33);
			for(var i=0;i<4;i++){var f=(t*(2+i*.13)+i*.32)%1,xx=x-4+i*2.3;
				poly(g,i%2?"#ff9c37":"#f15e34",[xx-2,y,xx+Math.sin(t*3+i)*1.8,y-(3+6*f)*strength,xx+2,y]);}
			oval(g,"#ffdf77",x,y-1,2.4,2.3*strength);
			for(var j=0;j<3;j++){var s=(t*.4+j/3)%1;g.globalAlpha=1-s;box(g,"#ffb25e",x+Math.sin(t+j)*2+s*4,y-5-s*12,1,1);}g.globalAlpha=1;
		}
	};
	A.flash = function(g,x,y,t){var f=t%5;if(f<.35 || (f>.65 && f<1.03) || (f>1.36 && f<2.02)){glow(g,x,y,7,"255,225,143",.75);box(g,"#fff6b7",x-1,y-1,2,2);}};
	A.trail = function(g,x,y,count,color){ for(var i=0;i<count;i++) { var yy=y+Math.sin(i*.8)*1.4; oval(g,color,x+i*4,yy+(i%2?1:-1),1.4,.65); } };
})();
