/* Light the paintings and animate their water, ice and sky in 480 x 270 scene coordinates. */
(function () {
	"use strict";
	var A=SSO.shiftArt, PI=Math.PI, TAU=2*PI;
	function path(points) {
		var p=new Path2D(); p.moveTo(points[0],points[1]);
		for(var i=2;i<points.length;i+=2) p.lineTo(points[i],points[i+1]);
		p.closePath();return p;
	}
	var coastSky=path([0,0,480,0,480,66,463,70,449,74,435,77,423,76,414,78,399,86,388,92,366,99,365,85,362,82,358,84,358,95,342,96,335,99,332,91,327,93,326,101,302,105,296,108,294,66,291,57,294,54,294,48,285,46,285,33,281,29,273,24,271,15,269,24,260,29,255,33,255,46,249,49,249,54,253,56,250,69,246,106,243,129,234,128,221,130,216,131,210,138,181,135,163,137,154,142,118,142,108,144,101,149,75,148,62,152,0,153]);
	var polarSky=path([0,0,480,0,480,8,466,27,454,10,443,26,434,16,423,33,408,31,397,44,389,32,378,47,367,54,351,55,339,53,322,57,304,43,296,48,285,62,272,62,258,71,244,72,235,84,225,79,212,84,193,80,183,69,171,76,155,86,141,82,130,89,117,94,108,92,90,104,77,105,65,112,50,111,38,115,25,108,12,115,0,114]);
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
	function grade(photo,id,phase) {
		if(phase==="dusk") return photo;
		var cv=surface(photo),g=cv.getContext("2d");
		g.scale(cv.width/480,cv.height/270);g.drawImage(photo,0,0,480,270);
		var night=phase==="night", dawn=phase==="dawn", polar=id==="northpolelayover", lunar=id==="moonjanitor";
		if(lunar) {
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
	SSO.shiftLandscape=function(photo,id) {
		var grades={}, current=surface(photo), ctx=current.getContext("2d"), lastKey="";
		return function(g,s,mode) {
			var hour=hourOf(mode,s), a=hour<6?3:hour<13?0:hour<18?1:hour<23?2:3, b=(a+1)%4;
			var mix=((hour-hours[a]+24)%24)/((hours[b]-hours[a]+24)%24);
			mix=Math.round(128*mix*mix*(3-2*mix))/128;
			s.night=darkness[a]+(darkness[b]-darkness[a])*mix;
			var key=a+"/"+mix;
			if(key!==lastKey){
				var first=times[a], second=times[b];
				if(!grades[first]) grades[first]=grade(photo,id,first);
				ctx.globalAlpha=1;ctx.drawImage(grades[first],0,0);
				if(mix){if(!grades[second]) grades[second]=grade(photo,id,second);ctx.globalAlpha=mix;ctx.drawImage(grades[second],0,0);}
				ctx.globalAlpha=1;lastKey=key;
			}
			g.drawImage(current,0,0,480,270);
			if(id==="lastlighthouse") swell(g,current,s);
			else if(id==="northpolelayover") aurora(g,s);
			else station(g,s);
		};
	};
})();
