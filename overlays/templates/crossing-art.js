/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = SSO.kit, TAU = Math.PI * 2;
	var ink = '#15122e', cream = '#fff1bd', amber = '#ffb44c', red = '#e56346', mint = '#7cf8dd';
	function rect(g,x,y,w,h,c) {
		g.fillStyle = c;
		g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
	}
	function disc(g,x,y,r,c) {
		for (var dy = -r; dy <= r; dy++) {
			var dx = Math.round(Math.sqrt(r*r - dy*dy));
			rect(g,x-dx,y+dy,dx*2+1,1,c);
		}
	}
	function glow(g,x,y,r,c) {
		var grad = g.createRadialGradient(x,y,0,x,y,r);
		grad.addColorStop(0,c); grad.addColorStop(1,c.slice(0,7)+'00');
		rect(g,x-r,y-r,r*2,r*2,grad);
	}
	function gradient(g,y,w,h,colors) {
		var grad = g.createLinearGradient(0,y,0,y+h);
		colors.forEach(function(c,i){ grad.addColorStop(i/(colors.length-1),c); });
		rect(g,0,y,w,h,grad);
	}
	function roof(g,x,y,w,c) {
		for (var i=0; i<8; i++) rect(g,x-i*2,y+i,w+i*4,1,c);
		rect(g,x-15,y+6,w+30,1,ink);
		rect(g,x-13,y+8,w+26,1,red);
	}
	function pine(g,x,y,h,c) {
		rect(g,x-1,y-h,2,h,c);
		for (var j=0; j<4; j++) {
			for (var k=0; k<7; k++) {
				var d = Math.ceil((k+1)*(j+3)*h/235);
				rect(g,x-d,y-h+(j*5+k)*h/24,d*2,Math.ceil(h/22),c);
			}
		}
	}
	var palettes = {
		day:['#247fd0','#60ccf4','#fff0ba','#92ccdd','#60a1bb','#335f83','#294561','#286d8d','#398fae','#9eeed8'],
		dawn:['#6966ad','#ffa2a4','#ffe49d','#da8a9a','#986d96','#564674','#34335a','#915188','#674582','#ffca8d'],
		dusk:['#2d2059','#bd4a86','#ffab63','#a44868','#783863','#382653','#231c41','#823359','#3e2554','#ff9067'],
		night:['#0a102e','#202464','#675087','#473e7c','#29275c','#181b42','#101532','#293565','#101634','#58c4ff']
	};
	// A deterministic shoreline stays in register as the light changes.
	function paintSky(g,w,water,phase) {
		var p=palettes[phase],seed=5723;
		function random(n) { seed = (seed * 16807) % 2147483647; return Math.floor(n * seed / 2147483647); }
		gradient(g,0,w,water,p.slice(0,3));
		if (phase==='night') {
			for(var j=0;j<w/2;j++) rect(g,random(w),random(water),1,1,j%3?'#8fa2da':cream);
		}
	}
	function celestial(g,w,water,light) {
		// Sun and moon share a single path while the two paintings dissolve.
		var pos={dawn:[0.23,0.49,22],day:[0.64,0.21,21],dusk:[0.78,0.46,22],night:[0.7,0.26,13]};
		var a=pos[light[0]], b=pos[light[1]]||a, f=light[2];
		var x=w*(a[0]+(b[0]-a[0])*f), y=water*(a[1]+(b[1]-a[1])*f);
		var r=Math.round(a[2]+(b[2]-a[2])*f);
		var night=light[0]==='night'?(light[1]&&light[1]!=='night'?1-f:1):light[1]==='night'?f:0;
		glow(g,x,y,66,'#ffdf9b86');
		disc(g,x,y,r,'#fff3ad');
		if (night>0) {
			g.globalAlpha=night;
			disc(g,x,y,r,'#faf8ff');disc(g,x-4,y+5,3,'#e1e1fc');disc(g,x+7,y-3,2,'#e1e1fc');
			g.globalAlpha=1;
		}
	}
	function paintLand(g,w,h,water,boat,phase) {
		var p=palettes[phase], day=phase==='day', seed=172;
		function random(n) { seed = (seed * 16807) % 2147483647; return Math.floor(n * seed / 2147483647); }
		var x,y,j,k;
		for (j=0;j<3;j++) {
			for (x=0;x<w;x++) {
				var ridge = 0.24+0.1*Math.sin(x*0.034+j*7)+0.047*Math.cos(x*0.12+j*3)+0.023*Math.sin(x*0.41);
				y=water-Math.round(water*ridge*(boat ? 1.42 : 0.84)/(1+j*0.31));
				rect(g,x,y,1,water-y,p[j+3]);
			}
		}
		if (boat) {
			for (x=-6;x<w+10;x+=4) pine(g,x,water,14+random(39),p[5+random(2)]);
			var towerX = Math.round(w*0.26);
			for (j=0;j<4;j++) {
				var width = 42-j*7, yy = water-j*19-17;
				rect(g,towerX-width/2,yy,width,17,p[6]);
				rect(g,towerX-width/2,yy+5,width,6,day?p[3]:amber);
				for (k=0;k<width;k+=4) rect(g,towerX-width/2+k,yy,2,14,p[6]);
				roof(g,towerX-width/2,yy-8,width,p[5]);
			}
			rect(g,towerX-1,water-95,2,14,p[6]);disc(g,towerX,water-95,2,amber);
			for (x=6;x<w;x+=18+random(13)) {
				rect(g,x,water-14,19,14,p[6]);roof(g,x+7,water-20,6,p[6]);
				rect(g,x+4,water-10,5,5,day?p[4]:cream);rect(g,x+12,water-10,4,5,day?p[3]:amber);
			}
		} else {
			for (var band=0;band<2;band++) {
				for (x=-6;x<w;) {
					var bw=11+random(21), bh=11+random(29)+(band ? 0 : random(47));
					y=water-bh;
					var wall=p[5+band], light=[amber,'#63e2f3','#ff66af','#b290ff'][random(4)];
					rect(g,x,y,bw,bh,wall);rect(g,x,y,3,bh,p[band+4]);
					rect(g,x+2,y-3,bw/2,3,wall);rect(g,x+5,y-9,1,10,wall);rect(g,x+5,y-10,1,1,red);
					for (j=4;j<bw-2;j+=5) for (k=3;k<bh-3;k+=5) {
						var lit=random(6);
						if (lit>1) rect(g,x+j,y+k,3,2,day||lit===2?p[4]:lit===3?light:cream);
					}
					if (bh>30) {
						rect(g,x+bw-4,y+4,2,bh-10,day?p[3]:light);
						rect(g,x,y,bw,1,day?p[3]:light);
					}
					x+=bw+random(4);
				}
			}
		}
		rect(g,0,water-3,w,3,ink);
		gradient(g,water,w,h-water,[p[7],p[8],p[6]]);
		for (x=0;x<w;x+=3) {
			var span=random(Math.round((h-water)*0.8)), c=day?p[9]:[p[9],amber,'#ff85bd',mint][random(4)];
			for (j=1;j<span;j+=1+random(5)) {
				g.globalAlpha=0.5*(1-j/span);
				rect(g,x+random(7)-3,water+j,random(5)+1,1,c);
			}
		}
		g.globalAlpha=1;
		if (!boat) {
			var bridge = h-39;
			for (x=-12;x<w;x+=76) {
				rect(g,x,bridge,12,h-bridge,ink);rect(g,x,bridge,3,h-bridge,p[5]);
				for (k=0;k<16;k++) rect(g,x-15+k,bridge+k,42-k*2,1,ink);
				rect(g,x-1,bridge-45,2,45,ink);
				rect(g,x-6,bridge-45,17,1,ink);
				rect(g,x+1,bridge-43,1,42,p[4]);
			}
			rect(g,0,bridge-42,w,1,ink);
			rect(g,0,bridge-35,w,1,ink);
			rect(g,0,bridge,w,7,ink);rect(g,0,bridge+1,w,2,p[5]);
			for (x=0;x<w;x+=6) rect(g,x,bridge+5,4,1,amber);
		}
	}
	function lighting(c,t) {
		var date = new Date();
		var hour=c.time==='cycle' ? (17+t*0.4/c.minutes)%24 : date.getHours()+date.getMinutes()/60+date.getSeconds()/3600;
		if (palettes[c.time]) return [c.time,null,0];
		var keys=[[0,'night'],[5,'night'],[6.5,'dawn'],[8,'day'],[16,'day'],[18.5,'dusk'],[20,'night'],[24,'night']];
		for (var i=1; i<keys.length;i++) {
			if (hour<=keys[i][0]) {
				var a=keys[i-1], b=keys[i], u=(hour-a[0])/(b[0]-a[0]);
				return [a[1],b[1],u*u*(3-2*u)];
			}
		}
	}
	// Both vehicles face right. The name sign is drawn separately so it never mirrors.
	function train(g,paint,t) {
		for (var i=0;i<2;i++) {
			var x=i*76-76, front=i===1;
			rect(g,x,-20,76,17,ink);rect(g,x+2,-23,71,6,ink);
			rect(g,x+4,-25,63,3,'#8585a3');
			rect(g,x+11,-27,18,3,'#323157');rect(g,x+36,-27,13,2,ink);
			rect(g,x+1,-18,72,13,cream);rect(g,x+3,-22,68,6,paint);
			rect(g,x+1,-10,73,5,paint);rect(g,x+1,-5,72,1,'#884859');
			for (var j=0;j<6;j++) {
				var d=x+4+j*11;
				rect(g,d,-19,10,9,ink);
				rect(g,d+1,-18,8,7,front && j===5?'#5389a5':amber);
				rect(g,d+1,-18,8,2,cream);
				rect(g,d+4,-18,1,7,'#a26950');
				if (j%3===1) {
					rect(g,d+3,-15,3,3,'#372c4f');rect(g,d+2,-12,5,2,'#514263');
				}
				if (j===2) {rect(g,d,-10,10,6,ink);rect(g,d+1,-10,8,5,paint);}
			}
			[12,20,53,61].forEach(function (v) {
				disc(g,x+v,-3,3,ink);disc(g,x+v,-3,1,'#989ab7');
				rect(g,x+v+2*Math.cos(t*16),-3+Math.sin(t*16)*2,1,1,cream);
			});
		}
		for (var n=0;n<9;n++) {
			rect(g,-32+n,-27-n,2,1,ink);rect(g,-15-n,-27-n,2,1,ink);
		}
		rect(g,-34,-35,21,1,ink);rect(g,73,-13,3,4,cream);
		glow(g,76,-11,18,'#ffcf77bb');
	}
	function steamer(g,paint,t) {
		var opacity=g.globalAlpha;
		for (var i=0;i<7;i++) {
			var age=(t*0.6+i/7)%1;
			g.globalAlpha=opacity*(1-age)*0.73;
			disc(g,-21-age*33,-44-age*17+Math.sin(age*6)*3,Math.round(2+age*4),'#ffeacb');
		}
		g.globalAlpha=opacity;
		rect(g,-26,-41,10,17,ink);rect(g,-28,-43,14,5,paint);rect(g,-27,-37,12,2,cream);
		rect(g,17,-49,1,41,ink);
		for (i=0;i<14;i++) rect(g,18+i,-49+Math.sin(t*5-i*0.3),1,Math.ceil((14-i)*0.58),paint);
		rect(g,-38,-25,73,18,ink);rect(g,-36,-23,69,15,cream);
		rect(g,1,-33,29,9,ink);rect(g,-1,-35,33,3,paint);
		for(i=3;i<28;i+=6) rect(g,i,-31,4,5,mint);
		rect(g,-41,-26,79,3,paint);
		for(i=-33;i<32;i+=8) {
			rect(g,i,-21,6,8,ink);rect(g,i+1,-20,4,6,amber);rect(g,i+1,-20,4,3,cream);
		}
		for(i=-50;i<52;i+=6) rect(g,i,-13,1,6,cream);
		rect(g,-50,-14,102,1,cream);
		for(i=0;i<12;i++) rect(g,-55+i,-11+i,115-i*2,1,i<2?cream:i<8?paint:ink);
		disc(g,-17,-9,12,ink);disc(g,-17,-9,10,'#c57648');disc(g,-17,-9,8,'#652f3f');
		for(i=0;i<10;i++){
			var a=i*TAU/10+t*1.6;
			for(var r=2;r<10;r++)rect(g,-18+r*Math.cos(a),-10+r*Math.sin(a),2,2,amber);
		}
		disc(g,-17,-9,3,cream);glow(g,47,-15,13,'#ffae49b0');disc(g,47,-15,2,cream);
		for (i=0;i<20;i++) {
			var f=(i/20+t*0.85)%1;
			rect(g,-26-f*56,Math.sin(12*f+i)*2,5*(1-f)+1,1,'#b6efec');
		}
	}
	function vehicle(g,c,x,y,scale,t) {
		g.save();g.translate(Math.round(x),Math.round(y));g.scale(c.direction==='left'?-scale:scale,scale);
		if (c.vehicle==='boat') {
			g.translate(0,Math.sin(t*1.7)*0.95);
			g.rotate(Math.sin(t*1.3)*0.015);
			steamer(g,SSO.color(c.paint,red),t);
		} else train(g,SSO.color(c.paint,red),t);
		g.restore();
	}
	function skyTraffic(g,t,w,water,detail,boat) {
		for(var i=0;i<detail*5;i++) {
			var u=(t*9+w*0.27-i*9)%(w+100), x=u-45;
			var y=water*(0.36+0.05*Math.sin(u*0.025))+Math.abs(i-2)*4;
			var flap=Math.sin(t*6-i*2)>0?1:-1;
			rect(g,x,y,3,1,ink);rect(g,x-2,y+flap,2,1,ink);rect(g,x+3,y+flap,2,1,ink);
		}
		if (!boat && detail>0) {
			x=(t*13+w*0.2)%(w+40)-20;y=water*0.15;
			rect(g,x-25,y+1,25,1,'#ffdaaa48');rect(g,x,y,8,1,cream);rect(g,x+3,y-1,3,3,cream);
		}
	}
	function foreground(g,w,h,boat,t,n) {
		for(var side=0;side<=1;side++) {
			g.save();g.translate(side*w,0);if(side)g.scale(-1,1);
			var max=Math.round(Math.min(116,w*0.21));
			for(var i=0;i<max;i+=2) {
				var span=(max-i)/max;
				var y=h-Math.floor((boat?29:17)*span+3+Math.sin(i*0.21)*4);
				rect(g,i,y,3,h-y,ink);
				rect(g,i,y+1,2,2,boat?'#357a66':'#45447e');
				if (i%10===0) rect(g,i,y-2,2,3,i%4?amber:'#f47f91');
			}
			if (boat) {
				for(i=0;i<max;i++) {
					var top=8+(max-i)*0.32+4*Math.cos(i*0.17);
					rect(g,i,0,1,top,ink);
					if(i%4===0) {
						for(var j=0;j<12+Math.sin(i*4)*9;j++) {
							var shift=2*Math.sin(j*0.26+i+t*1.3);
							rect(g,i+shift,top-4+j*2,3,3,j%4?'#15343d':'#20715d');
						}
					}
				}
				rect(g,max*0.5,0,1,63,ink);glow(g,max*0.5,65,22,'#f38647c9');
				disc(g,max*0.5,65,6,red);rect(g,max*0.5-2,60,4,10,amber);
				rect(g,max*0.5-3,59,6,2,ink);rect(g,max*0.5-3,70,6,2,ink);
			} else {
				rect(g,0,h-8,max,8,ink);
				rect(g,9,h-29,2,23,ink);
				rect(g,7,h-32,6,4,amber);
				glow(g,10,h-30,16,'#f3914bab');
			}
			for(i=0;i<8*n;i++) {
				g.globalAlpha=0.45+0.4*Math.sin(i*17+t*2);
				rect(g,(i*31)%max+4*Math.cos(i+t),h-22-i*2+4*Math.sin(i+t),2,2,cream);
			}
			g.restore();
		}
	}
	function weather(g,w,h,t,kind,amount) {
		if (kind==='fog'||kind==='cloud'||kind==='partly') {
			for (var i=0;i<4;i++) {
				var y=h*(0.08+i*0.19)+7*Math.sin(t*0.38+i);
				gradient(g,y,w,60,['transparent',kind==='fog'?'#cdcde755':'#b8bdd02a','transparent']);
			}
		}
		var rain=kind==='rain'||kind==='storm';
		if (!rain&&kind!=='snow') return;
		for(i=0;i<Math.min(500,w*h*0.0012*amount);i++) {
			var z=0.5+(i%5)/7;
			var x=(i*167.21+w-((t*z*14)%w)+Math.sin(i*3+t)*2)%w;
			y=(i*179.73+t*z*(rain?184:27))%h;
			rect(g,x,y,1,rain?6*z:z+0.45,rain?'#bacffc65':'#f4f5ffda');
			if (rain && y>h*0.98) rect(g,x-2,h-2,5,1,'#f5edff9c');
		}
	}
	function sign(g,x,y,line,small,size,maxWidth,color) {
		var rows=[];
		if (line) rows.push([line,Math.round(size*17),cream]);
		if (small) rows.push([small,Math.round(size*11),mint]);
		if (!rows.length) return;
		function font(n) { return 'bold '+n+'px "Courier New", monospace'; }
		var width=0, height=7;
		rows.forEach(function(row) {
			g.font=font(row[1]);
			width=Math.max(width,g.measureText(row[0]).width);
			height+=row[1]+4;
		});
		width=Math.round(Math.min(maxWidth-18,width)+18);
		g.save();g.translate(Math.round(x),Math.max(height+3,Math.round(y)));var left=-Math.round(width/2), top=-height;
		rect(g,left-2,top+2,width+4,height-3,ink);
		rect(g,left,top,width,height+2,ink);
		rect(g,left,top+2,width,1,color);
		rect(g,left,0,width,1,color);
		rect(g,left+1,top+4,2,2,cream);rect(g,left+width-3,-3,2,2,cream);
		g.textAlign='center';g.textBaseline='middle';
		var ty=top+6;
		rows.forEach(function(row) {
			g.font=font(row[1]);g.fillStyle=row[2];
			g.fillText(row[0],0,ty+row[1]/2,width-13);
			ty+=row[1]+4;
		});
		g.restore();
	}
	SSO.crossingArt=function (root,c,alert) {
		var boat=c.vehicle==='boat', bare=alert||c.transparent, host=document.createElement('div');
		host.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden';
		root.appendChild(host);
		var sc=K.scene(host,{artPixel:4,pixelated:true,transparent:bare,paced:true,fps:alert?30:24});
		sc.cv.setAttribute('role','img');
		sc.cv.setAttribute('aria-label',alert ? [c.name,c.label,c.hideamount?'':c.amount].join(' ') : [c.title,boat?'Firefly ferry':'Skyline railway'].join(' '));
		var lastPass = -1, lastFish = -1;
		var skies={},kind=c.weather,clock=K.breakClock(c);
		sc.onresize=function(){ skies={}; };
		if (!bare && c.weather==='local') SSO.sceneWeather(host,c.place,function (v) { kind=v; });
		function stop() {
			SSO.cleanup(host);
			if (host.parentNode) host.parentNode.removeChild(host);
			skies={};
		}
		function land(g,t,w,h,water) {
			var light=lighting(c,t);
			function blend(sky) {
				function layer(key) {
					var id=(sky?'sky':'land')+key;
					if (!skies[id]) skies[id]=K.bake(w,sky?water:h,function(ctx) {
						if (sky) paintSky(ctx,w,water,key);
						else paintLand(ctx,w,h,water,boat,key);
					});
					return skies[id];
				}
				g.drawImage(layer(light[0]),0,0);
				if (light[1] && light[0]!==light[1]) {
					g.globalAlpha=light[2];g.drawImage(layer(light[1]),0,0);g.globalAlpha=1;
				}
			}
			blend(true);
			celestial(g,w,water,light);
			for(var i=0;i<18;i++) {
				var x=(i*71.63+t*(1.5+i%3))%(w+94)-80, y=(i*41)%Math.max(1,water-40);
				var len=18+i*31%50;
				rect(g,x,y,len,2,'#ffcba81a');rect(g,x+14,y-3,len*0.65,3,'#ffd7b124');
			}
			blend(false);
			skyTraffic(g,t,w,water,c.detail,boat);
			if (boat && c.detail) {
				// A fish arcs out of the water, followed by the landing ripples.
				var jump=t%12, px=w*(0.24+0.57*(Math.floor(t/12)%2));
				var py=h-19, flight=Math.min(1,jump/1.25);
				if (jump<1.25) {
					g.save();g.translate(px+32*flight,py-52*flight*(1-flight));g.rotate(1.9*flight-0.95);
					rect(g,-4,-1,7,3,amber);rect(g,-5,-2,2,5,red);rect(g,1,-1,1,1,ink);g.restore();
				} else if (jump<3.25) {
					if (lastFish !== Math.floor(t/12)) {
						lastFish = Math.floor(t/12);
						if (window.SSNSound) SSNSound.cue("plip");
					}
					var ripple=(jump-1.25)*11;
					g.globalAlpha=1-ripple/22;
					rect(g,px+32-ripple,py,ripple*2,1,mint);rect(g,px+34-ripple/2,py+3,ripple,1,cream);g.globalAlpha=1;
				}
			}
			if (!boat && c.detail) {
				for (var lane=0;lane<2;lane++) {
					for (var car=0;car<8;car++) {
						var vx=(t*(lane?26:32)+car*93.3)%(w+9);
						if (lane) vx=w-vx;
						rect(g,vx,water-3+lane*2,4,1,lane?cream:red);
					}
				}
			}
			for(var j=0;j<w*0.25*c.detail;j++) {
				var dx=(j*53.19+6*Math.sin(t+j))%w;
				var dy=water+2+(j*83.6)%(h-water-2);
				rect(g,dx,dy,2+3*(1+Math.sin(j+t*2)),1,j%3?'#ffefc746':'#acefff55');
			}
		}
		sc.frame=function(g,dt,t) {
			var w=g.canvas.width,h=g.canvas.height,water=Math.round(h*0.63);
			g.setTransform(1,0,0,1,0,0);
			g.imageSmoothingEnabled=false;
			if (bare) g.clearRect(0,0,w,h);
			else land(g,t,w,h,water);
			var right=c.direction!=='left', scale=Math.min(w/176,alert ? c.size : 1);
			var y=h-(alert ? 5+h*c.lift/100 : boat ? (bare?16:46) : bare?9:39);
			if (alert) {
				scale=Math.min(scale,(h-16)/120);
				y=Math.max(10+scale*108,y);
			}
			var x;
			if (alert) {
				var progress=t/c.length;
				if (progress>=1) { stop(); return; }
				var into=Math.max(0,1-progress/0.30), out=Math.max(0,(progress-0.68)/0.32);
				x=w/2+(out*out-into*into)*(w/2+Math.max(140*scale,w*0.49));
				g.globalAlpha=Math.min(1,progress*9,(1-progress)*8);
			} else {
				var travel=(boat?22:12)/c.speed;
				var position=((t+travel*0.33)%(travel+c.pause))/travel;
				x=-110+position*(w+220);
			}
			var pass = alert ? 0 : Math.floor((t + travel * 0.33) / (travel + c.pause));
			if (pass !== lastPass && (alert ? progress >= 0.14 : position >= 0.28 && position < 0.75)) {
				lastPass = pass;
				if (window.SSNSound) SSNSound.cue(boat ? "ferry" : alert ? "station" : "train", 4000);
			}
			if (!right) x=w-x;
			if(x>-w && x<w*2) {
				vehicle(g,c,x,y,scale,t);
				if (alert) {
					if (progress>0.22 && progress<0.71) {
						var sparkle=(progress-0.22)/0.49;
						for (var star=0;star<14;star++) {
							var offset=star*TAU/14, span=scale*(53+sparkle*73);
							var sx=x+Math.cos(offset)*span,sy=y-45*scale+Math.sin(offset)*span*0.51;
							var len=Math.round(3*Math.sin(sparkle*Math.PI));
							rect(g,sx-len,sy,len*2+1,1,star%2?cream:mint);
							rect(g,sx,sy-len,1,len*2+1,star%2?cream:mint);
						}
					}
					var caption=[c.label,c.hideamount?'':c.amount].filter(Boolean).join('  ');
					sign(g,x,y-(boat?55:39)*scale,c.name,caption,scale,Math.min(w-14,280*scale),SSO.color(c.paint,red));
				}
			}
			g.globalAlpha=1;
			if(!alert) {
				if(!bare) {
					foreground(g,w,h,boat,t,c.detail);
					weather(g,w,h,t,kind,c.detail);
				}
				var baseline=c.textpos==='middle'?0.55:c.textpos==='lower'?0.71:0.30;
				sign(g,w/2,Math.round(h*baseline),c.title,[c.subtitle,clock()].filter(Boolean).join('  '),c.textsize,w-22,SSO.color(c.paint,red));
			}
		};
		return {stop:stop};
	};
})();
