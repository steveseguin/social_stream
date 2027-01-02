/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Light the paintings and animate their water, ice and sky in 480 x 270 scene coordinates. */
(function () {
	"use strict";
	var A=SSO.shiftArt, PI=Math.PI, TAU=2*PI;
	function path(points) {
		var p=new Path2D(); p.moveTo(points[0],points[1]);
		for(var i=2;i<points.length;i+=2) p.lineTo(points[i],points[i+1]);
		p.closePath();return p;
	}
	var coastSky=new Path2D("M0,152.3 55.7,152.3 56,153.3 62,153.3 65.3,150.7 66,149.3 67.3,149 68.3,150 69.3,150 70.3,148 72,146.7 77,147 77.7,146.3 80.7,146.3 82.7,147 92.7,148 99.3,147.7 102,148.3 103,147.3 104.7,147.7 105.3,146 106.7,144.7 107.3,144.7 108.3,143.7 108.3,143 110,141.7 116,141.7 116.7,141 121,141 123.3,141.7 142,143 148,141.3 155.3,141.3 156,140.7 159.3,140.7 160,140 161.7,140 163.7,138.7 165,138.7 167,137.7 169,137.7 171.7,136 173.7,136 175.3,134.7 178,134.7 178.7,134 181.3,133.7 192.3,135 193,135.7 202.3,136.3 203,137 207.7,136.7 208.3,137.3 212.3,137 214.7,133 221,131.7 222.7,130.3 228,128.7 230.7,128.7 233.3,130 236.3,129.7 237,128.3 238,128.3 239,129.3 239.7,128.7 241.7,130 244,129.7 245.3,122 248,96 251.7,68 251.7,63.7 252.3,61.7 252,60.7 252.3,49 253,48.3 253,47 252.3,46.7 252.3,46 255.7,45 257,43.7 257.3,31.7 258.3,30.7 259,30.7 263,26.3 265,25.3 267.3,25 268,24 268.7,24 268.3,23 269,22.3 268.3,21.7 268.3,20.7 269.3,17.3 270.7,16 270.3,14.3 271,13.7 271.7,14.3 271.7,17 273,17.3 273.7,21.3 273,22 273.7,23 273.3,23.7 274.3,24.7 278.7,26 282.7,30.7 284,31 285.7,32.3 286,44.7 288.7,45.3 290,46.3 291.7,45.7 292.3,47 292.7,85.3 295.3,97 296.3,112.3 298.7,112.7 302.3,112.3 302.7,111.7 306.3,112 308.3,111.3 312,111.3 314.7,110.3 314.7,109.7 322.7,102.3 322.7,93 326,91.7 326,87 327,86 330,86.3 330.3,87.7 331.3,87 334,87 335,87.7 334.7,89 335,92.3 337,92.3 338.7,93.7 339,98.7 344.7,97.7 348.3,97.7 350.3,97 352.7,97 353.3,96.3 355.7,96.7 372.3,94 373,94.3 373.7,93.7 376.7,94 377,93.3 377.7,93.7 378,93 379,93.3 379.7,91.7 379.3,87.7 380.7,85.7 383.3,85 383.3,79.7 385.3,78.7 387.3,78.7 388,80 389,79 391.3,79 392,79.7 392.3,85 395,85.7 395.7,86.3 396,98 398,100 398.7,101.7 400.7,100.7 401.7,101 402.3,100 405,100.3 406,99 407,95.3 409.3,93 410.3,93 411,92.3 411.7,92.7 413.3,91.7 417,92 417.7,91.3 418,89 419.3,87.3 419.3,86.7 421,85 423.7,84.7 427,83 432.7,83.7 436.3,77.7 438.3,76.3 439.3,76.3 440,75.7 441,75.7 444.3,74 446,74 446.7,74.7 449.3,74.7 450.7,73.7 451.3,72.3 455,70.7 455.7,69.7 458.7,70 460.7,68.3 466.3,67 468.7,67 471,68 472.3,68 475,70.7 476.7,69.3 478.3,69.3 481,68.7 481,0 0,0Z");
	var polarSky=new Path2D("M424.7,33 425,33.3 424.7,37.3 422.7,38.3 422.3,37.3 423.7,36 423.7,33.7ZM0,102 1.3,102 2.3,103 4.7,103.7 5,104.3 6.3,104.3 7.7,103 8.7,103 9.3,102.3 11.3,102 13,101 14,101 15,102 16.3,101 17.3,101.7 19.7,98.3 21,98.3 21.7,99 24.3,99.7 27,102 30.3,101.7 33.7,105 35.3,105 36,105.7 38.3,105.7 38.7,106.7 39.7,106.7 40.7,105 42.3,104.7 44.3,105.7 45.3,107 48,107 49.7,108.7 51.7,109 54.7,108.7 55.7,109.7 57.3,109.7 57.7,110.3 60,110.3 61,111.3 64,111.3 64.7,110.7 66.3,110.3 68,108.7 70.3,108 72,106 73,106 74.3,107.3 75,107 75.3,106 76,106 76,105.3 77,104.3 77.7,104.7 77.7,105.3 78.3,105.3 78,105 78.7,104.3 79.7,105 80.3,103 81.7,101.7 82.7,101.7 83,102.3 86.7,102.7 87.3,103.3 89.7,102.3 90,102.7 89.7,104 90,104 93,99.7 94,99.7 94.3,99 97.7,97.3 99.7,98 101.7,98 102.7,98.7 104.3,98.7 105.3,99.7 107.3,100.3 110.7,100 113.7,98.7 114.7,99 115.7,98.7 116.3,97.7 119.3,97.3 121,95.3 121.7,95.3 122.7,94 123.3,94 126,92 128.3,92 129.3,92.7 130.7,92 132,92.3 132.3,91.7 134.3,91 134.7,90 136,90 137.3,89.3 140,87 142.7,85.7 148.3,87.3 151,87.3 152.7,86.3 154,86.3 155,85 156,85 156.7,84.3 159.7,84.3 160.3,83.7 161.7,83.7 164.7,81.3 166.3,79 167.3,78.3 169.7,78.3 172.7,75.3 174.3,75 176.3,73 182.3,73.3 184.3,72 186.3,71.7 187,70.7 189.3,70.3 190,69.3 190.7,69 191.3,69.3 193,68 196,68 198.3,69.7 201,70.3 202.7,71.7 205.7,72.7 206.7,73.7 210.7,73 213.3,73.3 214,74.3 215.3,74.3 218.7,76 220,77.3 223,77.7 227.3,77 228,78 228,79.3 229.3,80.3 229.3,81 230,81 232,83 234.7,82.3 236.3,81 238.7,81 240.3,80 241,79 243,78.7 244.7,77.3 245.7,77.3 247,75.7 248.7,75.7 249.3,73.7 251,71.7 253,71.7 260.3,66 262,66 262.7,66.7 266.7,67.3 269,67.3 270,66.3 273,65.3 273,64.3 274.3,63 274.3,62 275.7,60.7 276.3,60.7 277,58.3 277.7,57.7 280.7,57 281.7,54.7 283,53.7 284,51.3 285.3,50 286.3,49.7 286.7,49 291.3,48.7 293,47.3 294.7,47.3 295,46.3 297.7,45.3 298,44.3 299,44.3 301.3,43 302.7,43 303,43.3 302.7,44.7 303,44.3 306.7,48.3 307.3,47.3 309,48 311,46.7 312,46.7 316.3,49.7 316,51 317.3,52 317.3,50.3 319,50 322,52.7 322.7,52.7 323.3,53.7 326,53.7 329,55.7 329.7,55.3 330.3,56 332.7,56.3 333,55.7 335.3,55.7 337.3,54.7 339.7,54.7 343,57 344,57 346.3,58.3 347.7,57.7 349.3,57.7 349.7,57 351.3,57 351.7,56.3 354,56.3 354.3,55.7 358.3,53.7 364,53.7 364.7,52.7 365.7,52.7 366.3,52 368.3,52 369.3,51 372.3,51 375.3,52.7 376.7,52.7 377.3,53.7 380,53.7 380.3,54.3 384.3,55.7 385.7,56.7 387.7,56.7 388,56 388.7,56.3 388.7,57 393,56.3 393.3,57 394.7,57 396,58 399.7,58.3 400,58 399.7,55 401,53.3 401.7,53.3 403.7,51.7 404,49.7 402.7,50 402.3,48.7 404,47 404,44.3 405,43.3 405.3,46 406,46.7 405.7,48 407,49.3 406.7,50.3 406,50 406,51.3 406.7,51.7 406.3,52.7 408.7,54 408.7,56 411.7,55.7 414.3,57.7 415.3,57.7 416.7,56 417.3,56 418.3,54.7 420.3,53.7 420.7,51 420,49.7 417.7,50.3 417.3,49 420,46.3 421,46.3 421.3,45.7 422.7,45.7 422,45.3 422.7,42.7 421.7,42 420.7,42.3 420.3,41.3 421.7,40 422.7,40 422.7,39.3 424,38 424.7,38.3 424.3,39 426.7,40 428,41.3 427.3,44 427.3,46 428,46.7 428,48 428.7,49 429.7,49 432.3,51.7 434.7,51.7 436.3,52.3 440.3,48.3 443,48.3 443.3,47.7 444.3,48 443.7,47.7 445.3,45 445,42.3 441.7,41.3 442.3,40 441.7,38.3 444,35.3 446.3,34.7 447,33.3 448.3,33.3 449.7,32 449.3,31 447.3,29.7 448,28.7 447.7,27.3 449.3,24.3 450,24 450,23.3 451,22.7 450.3,21.3 450.3,19 451.7,18.3 451.7,15 452.7,13 454,14 454.3,17.3 454,18.3 455.7,20 453.7,22.7 456.3,25.7 457.7,26 458.7,28 458.7,29.7 457.7,30.7 457,30.7 455.7,32.3 456.3,33.7 457.3,34 458.7,35.7 460.3,35.7 461.3,36.7 461.3,37.3 462,37.7 462,39 462.7,39.3 462.3,40.7 462.7,41.3 464.7,43 465.3,43 465.7,43.7 465.7,43 466.7,42.7 467,41.7 468,41 469.3,41 469.3,40.3 471,39 470.3,37.7 470.7,36.7 470.3,35 469.7,35 468.3,36.7 467.7,36 468.7,34 469.7,33.7 470.3,32.7 471,32.7 472,31 471,30 470.7,28.3 471.7,27.3 472.3,27.3 472.3,26 473,25.7 472.7,22.7 473.7,22 474,28.7 474.7,29.3 474.7,31 476.7,34 477.7,34.3 478.7,35.7 481,35.7 481,0 0,0Z");
	var water=path([0,153,58,153,66,154,77,155,110,155,137,155,159,158,165,161,155,167,145,171,134,170,122,173,108,173,100,176,93,175,84,180,103,181,117,178,125,182,146,181,154,177,152,184,163,187,178,184,189,184,203,187,223,183,234,184,223,188,218,191,234,192,251,194,272,192,293,191,306,192,322,193,342,191,364,193,379,193,377,196,400,198,418,199,413,202,402,205,400,209,368,210,360,208,354,208,353,203,348,201,341,203,345,209,326,210,113,211,111,207,106,203,101,204,102,211,83,211,65,209,44,210,34,212,28,209,18,202,5,200,0,195]);
	var lowerPool=path([83,263,121,258,169,259,213,258,252,260,300,258,344,260,377,269,377,271,96,271]);
	var times=["dawn","day","dusk","night"], hours=[6,13,18,23], darkness=[.27,0,.38,1];
	function hourOf(mode,s) {
		if(mode==="local") {
			var now=new Date();return now.getHours()+now.getMinutes()/60+now.getSeconds()/3600;
		}
		var fixed=times.indexOf(mode);
		return fixed>=0 ? hours[fixed] : ((s.id==="northpolelayover"?22.2:s.id==="moonjanitor"?15.5:18)+s.time/30)%24;
	}
	function surface(photo) {
		var cv=document.createElement("canvas");cv.width=photo.naturalWidth;cv.height=photo.naturalHeight;return cv;
	}
	function tint(g,color,mode,opacity) {
		g.save();g.globalCompositeOperation=mode;g.globalAlpha=opacity;g.fillStyle=color;g.fillRect(0,0,480,270);g.restore();
	}
	// Restore the lamps from the painting through feathered masks when the ground gets dark.
	var lamps={
		northpolelayover:[[323.5,122,7,10],[274.7,130,6,5]],
		lastlighthouse:[[270.5,39.3,16,11],[318,135,5,7],[360,133,6,7],[394,123,3,6]],
		moonjanitor:[[292.5,138,34,22],[289,106.8,29,4],[227.5,147,17,6],[265,157.7,4,7],[319.5,157.7,4,7],[342.5,148,6,6],[304,88.6,4,6],
			[43,194,6,3],[120,194,6,3],[197,194,6,3],[260,194,6,3],[339,194,6,3],[421,194,6,3]]
	};
	function litWindows(g,photo,lights) {
		var mask=surface(photo), m=mask.getContext("2d");m.scale(mask.width/480,mask.height/270);
		lights.forEach(function(lamp){
			m.save();m.translate(lamp[0],lamp[1]);m.scale(lamp[2],lamp[3]);
			var light=m.createRadialGradient(0,0,0,0,0,1);
			light.addColorStop(0,"white");light.addColorStop(.55,"rgba(255,255,255,.89)");light.addColorStop(1,"rgba(255,255,255,0)");
			m.fillStyle=light;m.fillRect(-1,-1,2,2);m.restore();
		});
		m.globalCompositeOperation="source-in";m.drawImage(photo,0,0,480,270);g.drawImage(mask,0,0,480,270);
	}
	function grade(photo,id,phase,book) {
		if(phase==="dusk") return photo;
		var cv=surface(photo),g=cv.getContext("2d");
		g.scale(cv.width/480,cv.height/270);g.drawImage(photo,0,0,480,270);
		var night=phase==="night", dawn=phase==="dawn", polar=id==="northpolelayover", lunar=id==="moonjanitor";
		if(book.light) {
			book.light(g,phase,tint);
		} else if(lunar) {
			// The sky remains airless; only the station and regolith pick up the light.
			var terrain=g.createLinearGradient(0,72,0,175);
			terrain.addColorStop(0,"rgba(0,0,0,0)");
			terrain.addColorStop(1,night?"#464066":dawn?"#dc9981":"#c8d6ef");
			tint(g,terrain,night?"multiply":dawn?"soft-light":"screen",night?.94:dawn?.65:.22);
		} else {
			if(night) {
				tint(g,polar?"#a4a5cc":"#586388","multiply",.94);
				tint(g,"#394b86","color",polar?.13:.57);
			} else {
				tint(g,dawn?"#ffdba2":"#c6def3","soft-light",dawn?.59:.66);
				tint(g,dawn?"#deae96":"#c8ddec","screen",dawn?.14:.22);
			}
			g.save();g.clip(polar?polarSky:coastSky);
			var sky=g.createLinearGradient(0,0,0,polar?122:155);
			if(night) {
				if(!polar) {sky.addColorStop(0,"#293354");sky.addColorStop(1,"#657292");tint(g,sky,"color",.96);tint(g,"#344067","multiply",.58);}
			} else if(polar) {
				sky.addColorStop(0,dawn?"#716798":"#7da7d4");sky.addColorStop(.7,dawn?"#daa0a1":"#b0d7eb");
				sky.addColorStop(1,dawn?"#ffd39f":"#e2e6d6");tint(g,sky,"source-over",dawn?.75:.94);
			} else {
				sky.addColorStop(0,dawn?"#818db6":"#719ec4");sky.addColorStop(1,dawn?"#ffc591":"#d3e6e9");
				tint(g,sky,"color",.98);tint(g,sky,"screen",dawn?.34:.61);
			}
			g.restore();
		}
		if(night) litWindows(g,photo,book.lamps || lamps[id]);
		return cv;
	}

	function swell(g,plate,s) {
		var t=s.time, px=plate.width/480,py=plate.height/270;
		g.save();g.clip(water);g.imageSmoothingEnabled=true;
		// Move the painted wave crests themselves. Distant water has a shorter, slower stroke.
		for(var y=152;y<214;y+=1.4) {
			var depth=(y-152)/62, wave=Math.sin(y*.31-t*1.65)+.55*Math.sin(y*.15+t*.92);
			var slide=wave*(.35+1.55*depth), heave=Math.cos(y*.26-t*1.18)*(.16+depth*.95);
			g.drawImage(plate,0,(y+heave)*py,plate.width,1.45*py,slide-2.8,y,485.6,1.45);
		}
		for(var i=0;i<64;i++) {
			var z=(i*.61803)%1, level=154+z*57, phase=(t*(.19+z*.12)+i*.371)%1;
			var x=(i*47.7)%430+3*Math.sin(t*.7+i)+phase*(2+z*5);
			g.globalAlpha=(.13+.22*z)*Math.pow(Math.sin(phase*PI),2);
			var crest=level+Math.sin(t*1.3+i*3.4)*.55;
			A.line(g,s.night>.65?"#abbed7":"#fff0d1",.4+z*.5,x,crest,x+1+z*5,crest-.2);
		}
		g.globalAlpha=1;
		// Three sets break against different rocks and pull yards of foam back into the bay.
		breaker(g,158,163,14,t*.20);breaker(g,94,180,23,t*.17+.54);breaker(g,188,188,29,t*.15+.23);
		var glint=(Math.cos(t*.41)+1)/2, bx=269+Math.sin(t*.41)*260;
		for(var row=0;row<14;row++){
			var ry=177+row*2.35,rx=bx+Math.sin(t*2+row)*4;
			g.globalAlpha=(.11+.24*s.night)*glint*(.3+.7*Math.abs(Math.sin(row*8+t*2)));
			A.line(g,"#ffd68b",.65,rx-row*.55,ry,rx+row*.55,ry);
		}
		g.restore();
		g.save();g.clip(lowerPool);
		for(var r=258;r<270;r+=2) {
			var d=Math.sin(t*1.2+r*.58)*2;
			g.drawImage(plate,0,(r-.8)*py,plate.width,2.1*py,d-2,r,484,2.1);
		}
		g.restore();
	}
	function breaker(g,x,y,width,clock) {
		var p=clock%1, strength=Math.sin(PI*p);
		g.save();g.globalAlpha=.56*strength;g.strokeStyle="#e6ddd4";g.lineWidth=.85;
		g.beginPath();g.moveTo(x-width*p,y+2-2*strength);
		g.quadraticCurveTo(x-width*.3,y+1-3*strength,x+1,y-1.2*strength);g.stroke();
		for(var i=0;i<7;i++){
			var u=(p+i*.019)%1;
			A.box(g,"#e5e8e7",x-(i+1)*u*1.6,y-6*Math.sin(u*PI)*(1-i/9),.7,1);
		}g.restore();
	}
	var curtains;
	function curtain(color) {
		var c=document.createElement("canvas");c.width=2;c.height=64;
		var g=c.getContext("2d"), shaft=g.createLinearGradient(0,0,0,64);
		shaft.addColorStop(0,"rgba(140,228,209,0)");shaft.addColorStop(.75,color);shaft.addColorStop(1,"rgba(132,243,211,0)");
		g.fillStyle=shaft;g.fillRect(0,0,2,64);return c;
	}
	function aurora(g,s) {
		if(s.night<.05) return;
		if(!curtains) curtains=[curtain("rgba(96,246,204,.62)"),curtain("rgba(168,115,243,.49)")];
		var t=s.time, intensity=.48*s.night;
		g.save();g.clip(polarSky);g.globalCompositeOperation="screen";
		for(var band=0;band<2;band++){
			for(var i=0;i<=114;i++){
				var x=i*4.4-7, u=x*.016+t*.13+band*1.8;
				var foot=32+band*13-22*Math.sin(u)-9*Math.sin(x*.038-t*.19);
				var length=11+10*(1+Math.sin(x*.065+t*.52));
				var a=intensity*(.52+.48*Math.sin(x*.102+t*.65))*(.62+.38*Math.sin(x*.049-t*.31));
				g.globalAlpha=a;g.drawImage(curtains[band],x,foot-length,4.7,length);
			}
		}g.restore();
	}
	function station(g,s) {
		var t=s.time;
		// A slow travelling pulse along the painted runway beacons and their polished reflections.
		[43,120,197,260,339,421].forEach(function(x,i){
			var u=(t*.25-i*.15+3)%1, lamp=.19+.64*s.night+.24*Math.pow(Math.max(0,1-u*5),2);
			A.glow(g,x,194,4.5,"255,191,98",lamp);
			g.save();g.translate(x,198);g.scale(1,.37);A.glow(g,0,0,7,"244,156,83",lamp*.48);g.restore();
		});
		var pulse=Math.pow(Math.max(0,Math.cos(t*2.1)),8);
		A.glow(g,304,88.6,5,"255,163,65",.15+pulse*.76);
		A.glow(g,277,150,15,"255,176,86",s.night*.21);
	}
	SSO.shiftLandscape=function(photo,id,book) {
		var grades={}, current=surface(photo), ctx=current.getContext("2d"), lastKey="";
		return function(g,s,mode) {
			var hour=hourOf(mode,s), a=hour<6?3:hour<13?0:hour<18?1:hour<23?2:3, b=(a+1)%4;
			var mix=((hour-hours[a]+24)%24)/((hours[b]-hours[a]+24)%24);
			mix=Math.round(128*mix*mix*(3-2*mix))/128;
			s.night=darkness[a]+(darkness[b]-darkness[a])*mix;
			var key=a+"/"+mix;
			if(key!==lastKey){
				var first=times[a], second=times[b];
				if(!grades[first]) grades[first]=grade(photo,id,first,book);
				ctx.globalAlpha=1;ctx.drawImage(grades[first],0,0);
				if(mix){if(!grades[second]) grades[second]=grade(photo,id,second,book);ctx.globalAlpha=mix;ctx.drawImage(grades[second],0,0);}
				ctx.globalAlpha=1;lastKey=key;
			}
			g.drawImage(current,0,0,480,270);
			if(book.atmosphere) book.atmosphere(g,s,current);
			else if(id==="lastlighthouse") swell(g,current,s);
			else if(id==="northpolelayover") aurora(g,s);
			else station(g,s);
		};
	};
})();
