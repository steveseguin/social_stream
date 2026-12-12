/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K=SSO.kit, TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
	var ink="#251037",cream="#fff0b0",lemon="#ffd43d",gold="#ffa823",orange="#ff672c",red="#e83543",pink="#ff5994";
	var lilac="#bf8afa",aqua="#64ebcc",green="#1eab94",blue="#326ac1",violet="#7138b8";
	var scenes=["meadow","reef","garden","flower"];
	function clamp(u) { return Math.max(0,Math.min(1,u)); }
	function ease(u) { u=clamp(u); return u*u*(3-2*u); }
	function mod(n,b) { return (n%b+b)%b; }
	SSO.grooveShow=function(root,c) {
		var host=document.createElement("div");
		host.style.cssText="position:absolute;top:0;left:0;width:100%;height:100%;overflow:hidden";
		root.appendChild(host);
		var sc=K.scene(host,{fps:60, paced:true,maxPixels:2320000, maxDelta:0.12});
		var g=sc.g, w, h=600, unit, t, drift, clock=K.breakClock(c), wordmark;
		var cache={}, paths={}, previous=-1, dissolve;
		var id, paper, small, slow=c.calm?0.52:1, visitors=c.visitors;
		sc.cv.setAttribute("role","img");
		sc.cv.setAttribute("aria-label",[c.title,c.subtitle,"1960s psychedelic poster"].filter(Boolean).join(" "));
		function at(x,y,tilt,sx,sy) {
			g.save();g.translate(x,y);
			if(tilt)g.rotate(tilt);
			if(sx!=null)g.scale(sx,sy==null?sx:sy);
		}
		function end(){g.restore();}
		function paint(shape,fill,stroke,line) {
			if(fill){g.fillStyle=fill;g.fill(shape);}
			if(stroke){g.strokeStyle=stroke;g.lineWidth=line||1;g.stroke(shape);}
		}
		function path(d,fill,stroke,line) {
			var shape=paths[d] || (paths[d]=new Path2D(d));
			paint(shape,fill,stroke,line);
		}
		function oval(x,y,rx,ry,color,stroke,l,rot) {
			g.beginPath();g.ellipse(x,y,rx,ry,rot||0,0,TAU);
			if(color){g.fillStyle=color;g.fill();}
			if(stroke){g.strokeStyle=stroke;g.lineWidth=l||1;g.stroke();}
		}
		function dot(x,y,r,fill,stroke,l){oval(x,y,r,r,fill,stroke,l);}
		function line(x,y,X,Y,color,n) {
			g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=n;g.strokeStyle=color;g.stroke();
		}
		function rect(x,y,W,H,color){g.fillStyle=color;g.fillRect(x,y,W,H);}
		function grad(y,Y,colors){
			var a=g.createLinearGradient(0,y,0,Y);
			colors.forEach(function(color,i){a.addColorStop(i/(colors.length-1),color);});
			return a;
		}
		function tile(key,W,H,draw,res) {
			if(!cache[key]){
				var k=Math.min(3,Math.max(1,unit))*(res||1), prior=g;
				var cv=K.canvas(W*k,H*k);
				g=cv.getContext("2d");g.scale(cv.width/W,cv.height/H);g.translate(W/2,H/2);
				g.lineJoin=g.lineCap="round";
				draw();g=prior;
				cache[key]={cv:cv,w:W,h:H};
			}
			return cache[key];
		}
		function put(pic,x,y,a,scale,sy) {
			at(x,y,a,scale,sy);g.drawImage(pic.cv,-pic.w/2,-pic.h/2,pic.w,pic.h);end();
		}
		function flash(x,y,size,rot,color) {
			at(x,y,rot,size);
			path("M0 -1 Q.08 -.1 .78 0 Q.08 .1 0 1 Q-.08 .1 -.78 0 Q-.08 -.1 0 -1",color||cream);
			end();
		}
		function peace(x,y,r,color) {
			dot(x,y,r,null,color,r*0.13);
			line(x,y-r,x,y+r,color,r*0.14);line(x,y,x-r*0.72,y+r*0.67,color,r*0.14);line(x,y,x+r*0.72,y+r*0.67,color,r*0.14);
		}
		function daisy(n,a,b,center) {
			var design=tile("d"+n+a+b+center,112,112,function(){
				for(var i=0;i<n;i++) {
					at(0,0,i*TAU/n);
					path("M0 0 C-7 -7 -29 -43 -9 -50 C12 -59 24 -36 0 0",i%2?a:b,ink,2);
					path("M0 -8 Q-5 -20 -4 -33 Q0 -24 0 -8",ink);
					end();
				}
				dot(0,0,18,center,ink,2.3);
				for(i=0;i<12;i++)dot(13*cos(i*TAU/12),13*sin(i*TAU/12),1.35,ink);
			});
			return design;
		}
		function flower(x,y,r,n,offset) {
			var a=[cream,pink,gold,red,aqua,lilac],b=[cream,"#ff87a9",lemon,orange,"#a4ffe4","#d197f6"];
			put(daisy(n%2?9:10,a[n],b[n],n===2?red:lemon),x,y,offset+0.21*sin(drift*0.8+offset),r/52);
		}
		function glitter(count,ymax,color) {
			for(var i=0;i<count;i++){
				var x=(i*239.7+17+sin(i)*143+w)%w, y=(i*93.37+38)%ymax;
				var a=0.5+0.5*sin(drift*(1.1+i%4*0.21)+i*145);
				if(i%4)dot(x,y,0.7+a,color);
				else flash(x,y,3+6*a,sin(drift+i)*0.28,color);
			}
		}
		function smile(radius,eyes) {
			at(0,0,0,radius/50);
			for(var s=-1;s<=1;s+=2) {
				oval(28*s,6,8,4,"#ef5638");
				var open=eyes?1-ease((sin(drift*1.33+2)-0.94)/0.06):0;
				if(open>0.15) {
					oval(s*16,-6,3.8,open*10,ink);
					dot(s*16+1,-9,1,cream);
				} else {
					at(s*17,-5,0,s,1);path("M-7 1 Q0 9 8 -2",null,ink,2.8);end();
				}
			}
			path("M-19 12 C-13 27 10 30 19 12 M-23 14 L-17 10 M16 10 L22 14",null,ink,3);
			end();
		}
		function butterfly(x,y,rot,z,kind) {
			var wing=tile("wing"+kind,94,115,function(){
				path("M-43 8 Q-49 -32 19 -53 C56 -62 52 -17 23 -1 Q43 7 28 35 C16 62 -29 57 -43 8Z",kind?pink:orange,ink,4);
				path("M-37 4 Q-8 -42 31 -44 Q42 -13 -37 4M-34 11 Q28 -6 17 24 Q9 47 -34 11",kind?lemon:aqua,ink,3);
				path("M-33 4 Q-9 -18 11 -22 M-31 8 Q-7 11 7 20",null,ink,2);
				dot(15,-27,10,ink);dot(15,-27,6,cream);dot(14,-28,3,ink);
				for(var i=0;i<5;i++)dot(4+i*5,39-i*i*0.72,2.1,cream);
			});
			at(x,y,rot,z);
			path("M0 -7 Q-5 -30 -15 -30 M0 -7 Q5 -30 15 -30",null,ink,2);
			var fold=0.55+0.42*sin(drift*8.2+kind*4);
			for(var s=-1;s<=1;s+=2) put(wing,s*fold*44,0,0,s*fold,1);
			oval(0,5,4,23,ink);dot(0,-11,5,ink);end();
		}
		function ribbons(curve,colors,thickness) {
			g.lineCap="round";g.lineJoin="round";
			for(var k=0;k<colors.length;k++){
				g.strokeStyle=colors[k];g.lineWidth=thickness[k];g.stroke(curve);
			}
		}
		function summerSun(x,y,size) {
			var sun=tile("sun",188,188,function(){
				for(var i=0;i<18;i++) {
					at(0,0,i*TAU/18);
					path("M-12 -45 C-19 -67 10 -67 3 -89 Q28 -70 10 -45Z",i%2?gold:lemon,ink,2.4);
					path("M-6 -51 Q-3 -65 7 -69",null,orange,2);
					end();
				}
				dot(0,0,56,orange,ink,3);dot(0,0,50,lemon,ink,2);
			});
			at(x,y,0,size);
			put(sun,0,0,drift*0.115);
			smile(47,true);end();
		}
		function motor(x,y,tilt,s){
			var bus=tile("van",260,150,function(){
				// A painted body, a luggage rack, running boards and individual window rubbers.
				line(-73,-42,50,-42,ink,6);line(-60,-40,-60,-57,ink,4);line(36,-40,36,-57,ink,4);
				path("M-87 -49 Q-82 -69 -25 -60 L50 -60 Q78 -58 79 -51 Q16 -44 -87 -49Z",aqua,ink,3);
				line(-70,-55,57,-55,cream,2);line(-50,-61,-50,-47,red,4);line(35,-61,35,-47,red,4);
				path("M-112 36 L-111 -20 Q-111 -42 -87 -42 L59 -42 Q78 -43 85 -30 L107 0 Q117 4 117 22 L117 43 Q117 54 99 54 L-104 54 Q-116 54 -112 36Z",cream,ink,5);
				path("M-110 5 L87 5 Q110 11 116 26 L116 47 L-110 47Z",orange,ink,2);
				path("M-111 14 C-47 71 14 -14 83 24 L96 44 L-107 46Z",pink,ink,2);
				path("M-111 27 C-39 73 11 3 78 37 L91 51 L-108 51Z",lemon,ink,2);
				path("M-107 42 Q-40 52 21 33 L63 49 L-106 50Z",green);
				path("M-122 48 L-74 48 L-70 57 L-118 57 Q-122 57 -122 48Z M87 46 L124 46 L123 55 L87 55Z",cream,ink,3);
				for(var i=0;i<4;i++){
					at(-98+i*41,-33);
					path("M5 0 L29 0 Q34 0 34 6 L34 26 Q34 32 29 32 L5 32 Q0 32 0 26 L0 6 Q0 0 5 0Z",ink);
					path("M4 4 L29 4 L29 27 L16 27Z",blue);
					path("M4 4 L16 4 L27 26 L22 26Z",aqua);
					end();
				}
				path("M68 -33 L80 -32 L101 -2 L68 -2Z",ink,ink,2);
				path("M73 -30 L79 -30 L92 -7 L84 -7Z",aqua);
				dot(-14,25,15,lemon,ink,2);peace(-14,25,10,ink);
				dot(108,28,6,cream,ink,2);dot(-107,28,4,red,ink,2);
				for(i=0;i<4;i++) {
					at([-91,-39,30,88][i],[15,19,31,15][i],i,0.15);
					for(var k=0;k<7;k++)dot(33*cos(k*TAU/7),33*sin(k*TAU/7),17,i%2?aqua:cream,ink,4);
					dot(0,0,18,red,ink,3);end();
				}
				line(-106,-40,77,-40,orange,3);
			});
			at(x,y,tilt,s);
			put(bus,0,-57+sin(drift*6.3)*1.8,0.022*sin(drift*4));
			for(var i=-1;i<=1;i+=2) {
				at(i*73,-10,drift*3.6);
				dot(0,0,23,ink);dot(0,0,16,cream);dot(0,0,12,red,ink,2);dot(0,0,5,gold,ink,1);
				for(var j=0;j<5;j++)dot(9*cos(j*TAU/5),9*sin(j*TAU/5),1.7,ink);
				end();
			}
			end();
		}
		function balloon(x,y,s,k){
			var art=tile("balloon"+k,120,168,function(){
				path("M-18 31 L-11 61 H11 L18 31 M-6 32 L-3 62 M6 32 L3 62",null,ink,2);
				path("M-14 59 H14 L11 76 H-11Z",orange,ink,3);
				line(-12,63,12,63,lemon,3);
				path("M-15 40 C-13 22 -55 6 -55 -27 C-55 -99 55 -96 55 -27 C55 6 13 22 15 40Z",k?blue:red,ink,3);
				path("M-13 40 C-14 18 -39 6 -39 -31 C-39 -96 39 -94 39 -31 C39 6 14 18 13 40Z",k?aqua:lemon,ink,2);
				path("M-7 40 C-4 14 -16 7 -16 -24 C-16 -95 16 -95 16 -24 C16 7 4 14 7 40Z",k?cream:orange,ink,2);
				dot(0,-24,24,cream,ink,3);peace(0,-24,17,k?blue:red);
				line(-14,39,14,39,ink,6);
			});
			put(art,x,y,sin(drift*0.65+x*0.003)*0.1,s);
		}
		function slowCloud(x,y,s){
			var pic=tile("cloud",258,90,function(){
				path("M-120 19 C-126 -2 -90 0 -85 3 Q-85 -18 -61 -12 C-46 -59 12 -49 22 -16 Q61 -38 73 -1 Q123 -11 123 19 Q97 34 5 29 Q-100 33 -120 19Z",cream,ink,3);
				path("M-95 16 Q-64 18 -60 7 C-49 -27 -5 -20 -11 1 C-13 11 -35 11 -25 0 M15 -1 C46 -29 70 8 47 12 C32 16 34 1 43 6 M73 15 L106 15",null,orange,3);
			});
			put(pic,x,y,0,s);
		}
		function visitor(x,y,s) {
			at(x,y,0.13*sin(t*1.68),s);
			var art=tile("saucer",186,152,function(){
				path("M-53 17 C-56 -85 50 -85 53 17Z",blue,ink,4);
				path("M-41 -16 Q-29 -55 12 -42",null,cream,5);
				for(var j=-1;j<=1;j+=2){
					line(11*j,-10,20*j,-39,ink,3);
					dot(20*j,-39,4,lemon,ink,2);
				}
				dot(0,-8,25,aqua,ink,3);
				oval(0,37,42,25,orange,ink,4);
				oval(0,25,87,21,pink,ink,4);
				path("M-87 23 Q0 -19 87 23 Q-4 45 -87 23Z",lemon,ink,3);
				peace(0,19,10,ink);
			});
			put(art,0,0);
			at(0,-13);smile(22,true);end();
			for(var i=-3;i<=3;i++)if(i)dot(i*20,18+i*i*0.63,5,cos(t*4+i*2)>0?cream:red,ink,2);
			end();
		}
		function saucer(s) {
			var phase=mod(t-13,41)/17;
			if(phase>=1)return;
			var flight=phase*0.83+0.17*ease((phase-0.71)*4);
			var x=w+124-flight*(w+248),y=105+31*sin(t*0.86)+sin(t*0.32)*20;
			for(var i=0;i<10;i++)flash(x+(97+i*13)*s,y+15*sin(i*0.8+t*2),s*(13-i),t,cream);
			visitor(x,y,s);
		}
		function meadow(){
			var s=small?0.71:1;
			rect(0,0,w,h,"#ff9233");
			var cx=w*(small?0.2:0.124+0.018*sin(drift*0.081)), cy=small?87+17*sin(drift*0.16):142+44*sin(drift*0.093);
			var rays=tile("rays",1440,1440,function(){
				for(var j=0;j<22;j++){
					at(0,0,j*TAU/22);
					path("M0 0 C51 -191 -19 -261 109 -407 Q205 -527 0 -720 L95 -710 Q276 -532 172 -389 C29 -200 110 -208 0 0",j%2?lemon:"#ffbc39");
					end();
				}
			},0.53);
			put(rays,cx,cy,drift*0.018,Math.max(1.18,w/635));
			var sunset=0.5-0.5*cos(t*0.125);
			if(sunset>0) {
				g.globalAlpha=sunset*0.84;
				rect(0,0,w,400,grad(0,398,["#381473","#c34b96","#ff6e40"]));g.globalAlpha=1;
			}
			// A bank of seven colours arcs up through the clouds.
			at(w*0.87,328);
			for(var i=0;i<6;i++) {
				var rr=284-18*i+7*sin(0.29*drift);
				g.beginPath();g.arc(0,0,rr,Math.PI-0.54,TAU+0.55);g.strokeStyle=[red,pink,orange,lemon,green,blue][i];g.lineWidth=19;g.stroke();
			}
			end();
			slowCloud(mod(w*0.9+drift*9,w+340)-170,106+22*sin(drift*0.21),0.76);
			summerSun(cx,cy,0.94*s);
			slowCloud(mod(70+drift*12,w+280)-140,271,0.92);
			slowCloud(mod(w+134+drift*6,w+380)-190,239,1.25);
			if(visitors) {
				var progress=mod(0.22+t/39,1);
				balloon(w+85-progress*(w+170),185+85*sin(t*0.13+1.3),s*0.54,Math.floor(t/39+0.22)%2);
				balloon(mod(t*8+w*0.95,w+160)-80,104+54*sin(0.21*t),s*0.44,1);
			}
			if(visitors)saucer(s*0.91);
			var ridge=tile("ridges",1200,330,function(){
				for(var j=0;j<4;j++) {
					var pathHill=new Path2D(), col=[pink,violet,aqua,green][j];
					for(var v=-602;v<=604;v+=4) {
						var d=-108+53*j+34*sin((v+600)*TAU/300+2.3*j)+17*sin(v*TAU/150+j*1.72);
						if(v===-602)pathHill.moveTo(v,d);
						else pathHill.lineTo(v,d);
					}
					pathHill.lineTo(604,168);pathHill.lineTo(-604,168);pathHill.closePath();
					paint(pathHill,col,ink,4);
					for(v=0;v<3;v++) {
						at(0,7+6*v);
						paint(pathHill,null,[lemon,orange,blue,"#194e63"][j],2);
						end();
					}
				}
			});
			for(i=0;i<=1+Math.ceil(w/1199);i++) put(ridge,599+i*1199-mod(drift*12,1199),460);
			var road=new Path2D();
			function ground(x){return 477+12*sin(x/147+drift*0.46)+5*sin(x/63+drift*0.33);}
			for(i=-12;i<w+25;i+=12)road.lineTo(i,ground(i));
			ribbons(road,[ink,red,orange,lemon,aqua,ink],[108,100,84,70,55,42]);
			g.setLineDash([38,22]);g.lineDashOffset=drift*61;
			paint(road,null,cream,3);g.setLineDash([]);
			var vpos=0.43+0.26*sin(drift*0.172)+0.15*sin(drift*0.09);
			var bx=0.51*w+(vpos-0.45)*(small?0.26:0.60)*w;
			if(visitors){
				for(i=0;i<5;i++){
					var age=mod(i/5+drift*0.39,1);
					g.globalAlpha=(1-age)*0.82;
					flower(bx-s*(115+age*177),ground(bx)-10-age*73,3+age*15,i+1,drift*1.1+i);
				}
				g.globalAlpha=1;
				var back=ground(bx-69*s), front=ground(bx+69*s);
				motor(bx,(back+front)*0.5-5,Math.atan2(front-back,138*s),0.95*s);
			}
			for(i=0;i<Math.ceil(w/68)+4;i++) {
				var x=i*68-mod(drift*34,68)-68;
				var y=577+16*sin(x*0.028+drift);
				dot(x,y+29,69,"#144842",ink,3);
			}
			flowerBorder(s);
			if(visitors)butterfly(w*(0.5+0.46*sin(t*0.163+2)),321+56*cos(t*0.39),0.36*sin(t*0.85),0.54*s,1);
			glitter(23,351,cream);
		}
		function flowerBorder(s){
			for(var i=0;i<Math.ceil(w/65)+1;i++) {
				var x=12+i*65, y=578+19*sin(i*12.71+1.5)+5*cos(drift+i);
				flower(x,y,(40+12*sin(2*i+0.9))*s,i%6,i);
				flower(x-26,y+18,19*s,(i+3)%6,-i);
			}
			for(var j=-1;j<=1;j+=2) {
				x=j<0?0:w;
				for(i=0;i<4;i++){
					at(x,600,j*(0.15+i*0.17+0.08*sin(drift*0.75+i)),j*s,s);
					path("M0 13 Q47 -65 0 -160 Q-59 -70 0 13Z",i%2?aqua:green,ink,4);
					path("M0 14 Q-20 -45 -1 -135",null,ink,2);
					end();
				}
				flower(x-j*9,430,72*s,j>0?1:2,j+drift*0.12);
				flower(x-j*53,520,59*s,0,drift*0.22);
				flower(x-j*120,545,35*s,3,1+drift*0.23);
			}
		}
		function jelly(x,y,s,k){
			at(x,y,0.13*sin(t+x*0.004),s);
			var pulse=sin(drift*2.5+k);
			for(var j=-3;j<=3;j++){
				var ribbon=new Path2D();
				for(var i=0;i<=12;i+=0.25){
					var px=j*8+sin(i*0.9-drift*2+j*0.54)*(i+1), py=i*(6+cos(j*6.96)*2)+3;
					ribbon.lineTo(px,py);
				}
				ribbons(ribbon,[ink,j%2?pink:lemon],[5,2.4]);
			}
			at(0,0,0,1+0.07*pulse,1-0.16*pulse);
			path("M-39 4 C-42 -66 40 -69 39 4 Q34 19 24 7 Q16 20 7 8 Q0 22 -8 8 Q-17 20 -25 7 Q-32 19 -39 4Z",k?pink:orange,ink,3);
			path("M-34 -21 Q0 -8 34 -21 Q27 -42 0 -48 Q-29 -41 -34 -21Z",k?lilac:lemon,ink,2);
			path("M-23 -20 Q-16 -39 0 -46 Q-8 -27 -7 -17 M10 -16 Q13 -34 0 -46 Q25 -35 24 -20",null,ink,2);
			for(i=0;i<7;i++)dot((i-3)*10,-11+5*cos((i-3)*0.57),3,cream,ink,1);
			end();end();
		}
		function whale(x,y,rot,sz,calf){
			var body=tile("whale",368,196,function(){
				path("M-179 -16 C-122 28 -91 3 -25 -42 C33 -83 162 -87 174 9 C183 100 -110 129 -179 -16Z",violet,ink,5);
				path("M-152 17 Q-63 23 -19 -14 C7 -38 108 -43 152 -35 C90 -94 20 -67 -36 -34 Q-84 10 -152 17Z","#a569e0",ink,2);
				path("M-118 39 Q-45 81 64 30 Q146 38 174 2 C190 83 -10 126 -118 39Z","#ffe5b0",ink,3);
				for(var i=0;i<9;i++){
					at(153-15*i,31+i*2,-0.13,1,0.69+0.04*i);
					path("M-10 0 Q15 11 7 20",null,"#ac4062",1.8);end();
				}
				path("M70 29 Q134 45 171 7 M63 35 Q67 25 76 26",null,ink,5);
				for(i=0;i<13;i++){
					var u=-77+i*14, yy=5-43*sin(i*0.098);
					dot(u,yy,3.6,i%2?cream:aqua,ink,1.4);
				}
				for(i=0;i<4;i++){
					at(-66+i*37,26-i*12,0.5-i*0.24,0.26+i*0.034);
					put(daisy(9,i%2?pink:gold,cream,orange),0,0);end();
				}
				oval(96,15,14,6,pink);
				path("M116 -7 Q113 -19 107 -22 M124 -10 Q123 -23 120 -26 M131 -8 Q136 -21 135 -25",null,ink,3);
				path("M111 -44 Q72 -67 34 -51",null,cream,4);
				for(i=0;i<4;i++)dot(1+i*12,-39-i*3,2,cream);
			});
			at(x,y,rot,sz);
			at(-150,6,-0.3+0.37*sin(t*1.67));
			path("M2 14 C-42 -10 -50 -62 -116 -44 Q-80 -91 -30 -53 C-24 -79 0 -108 42 -87 C-23 -62 -9 -25 2 -11Z",violet,ink,5);
			path("M-16 -34 Q-58 -74 -86 -58 M-22 -54 Q-12 -77 13 -82",null,pink,5);
			end();
			put(body,0,0);
			var open=1-ease((sin(1.46*t+1)-0.945)/0.055);
			oval(122,-1,15,15*open+0.5,cream,ink,3);
			oval(125,0,9,10*open+0.2,ink);
			if(open>0.6)dot(128,-4,3,cream);
			at(-19,44,-0.04+sin(t*1.48+1)*0.28);
			path("M31 -10 C7 -10 -44 9 -79 54 Q-30 80 40 18 Q54 5 31 -10Z",blue,ink,4);
			path("M-59 51 Q-12 39 18 8",null,aqua,4);end();
			var phase=mod(t*0.21,1);
			if(!calf && phase<0.76) {
				for(var j=-2;j<=2;j++){
					var progress=phase/0.76;
					g.globalAlpha=sin(progress*Math.PI);
					var xx=34+j*65*progress, yy=-61-4*progress*(1-progress)*(172-Math.abs(j)*22)+85*progress*progress;
					if(j%2) {
						at(xx,yy,0.62*j*progress,0.68);
						path("M0 15 C-43 -13 -9 -31 0 -13 C11 -31 43 -13 0 15Z",pink,ink,3);end();
					} else {
						flower(xx,yy,17,j+2,t*j*0.32);
					}
					g.globalAlpha=1;
				}
			}
			end();
		}
		function shoal(x,y,side,count,sz){
			var fish=tile("fish",96,58,function(){
				path("M-21 0 Q-36 -24 -45 -18 Q-38 -5 -45 19 Q-28 15 -21 6Z",lemon,ink,3);
				path("M-16 3 Q-12 -23 6 -24 L21 -8 L16 14 Q-6 28 -16 20Z",red,ink,2);
				oval(5,0,33,18,orange,ink,3);
				path("M-13 -14 Q-26 2 -12 14 L-3 17 Q-13 0 -4 -17Z M10 -17 Q-1 0 11 17 L19 15 Q9 1 20 -15Z",cream,ink,2);
				dot(25,-3,6,cream,ink,2);dot(27,-3,3,ink);
			});
			for(var j=0;j<count;j++){
				var f=j*1.56+drift*3;
				put(fish,x-side*(j*50+sin(f)*9)*sz,y+sz*(37*sin(j*4.8)+sin(f*0.5)*17),0.1*cos(f),side*sz*(0.94+sin(f)*0.06),sz);
			}
		}
		function reef() {
			var level=small?0.61:1;
			rect(0,0,w,h,grad(0,h,["#50ecd0","#0db8cc","#1957b3","#45288a",ink]));
			for(var i=0;i<11;i++){
				at(w*i/9+30*sin(drift*0.43+i),0,0.15+0.1*sin(drift*0.17+i*0.68));
				path("M0 0 L55 0 L122 590 L-24 590Z","#bcffe512");end();
			}
			for(i=0;i<6;i++){
				var scale=0.45+0.15*sin(i*13.66);
				var x=mod(i*159.7+drift*7,w+110)-55;
				jelly(x,mod(546+i*143-drift*13,769)-106,scale,1);
			}
			for(var j=0;j<3;j++){
				var curve=new Path2D();
				for(i=-12;i<=w+20;i+=10)curve.lineTo(i,15+j*11+16*sin(i/60+drift*0.36)+13*sin(i/130-drift*0.45+j*0.51));
				ribbons(curve,[ink,[pink,lemon,aqua][j]],[16,12]);
			}
			for(i=0;i<55;i++){
				var px=mod(i*145.1+13*sin(drift*0.74+i)+13,w);
				var py=mod(i*103.13-drift*(14+i%8*3),690)-50, size=1+Math.pow(i%7,2)*0.46;
				oval(px,py,size,size*(1+0.055*sin(i+drift*4)),"#b7fff214","#adfff5a8",1.5);
				if(size>5)dot(px-size*0.42,py-size*0.43,size*0.16,cream);
			}
			for(i=0;i<2;i++){
				shoal(w+80-mod(drift*40+i*0.6*w,w+400),105+265*i+28*sin(t*0.51+i),-1,6,0.42);
			}
			if(visitors) {
				var bob=34*sin(drift*0.56);
				x=w*0.5+sin(drift*0.19)*w*0.21;
				var swim=mod(t-11,36)/18;
				if(swim<1) {
					var little=(w+345)*swim-146;
					whale(little,493+26*sin(t*0.95),0.19*cos(t*0.95),0.32*level,true);
				}
				whale(x,442+bob,0.075*sin(drift*0.61),level*0.8);
				jelly(70+18*sin(t*0.28),198+90*cos(t*0.29),level*1.1,0);
				jelly(w-84+27*cos(t*0.35),194+115*sin(t*0.38),level*1.26,1);
			}
			for(i=0;i<w/32+2;i++) {
				dot(i*32,605+17*sin(i*0.51),55,"#2b1753",ink,3);
			}
			for(var side=-1;side<=1;side+=2) {
				at(side===-1?0:w,h,0,-side*level,level);
				for(j=0;j<8;j++){
					at(j*18,0,0.13*sin(drift*(0.8+j*0.044)+j*1.04),1,1.4-j*0.11);
					path("M0 1 C-59 -67 42 -108 -13 -202 C71 -161 -12 -54 28 1Z",j%3?green:aqua,ink,4);
					path("M10 -1 C-26 -81 37 -121 2 -174",null,ink,2);
					end();
				}
				end();
			}
			for(i=0;i<w/75+1;i++)flower(i*75,593+7*sin(i*17.1),26+i%3*4,i%4,i+drift*0.23);
			glitter(44,555,"#f7ffc6");
		}
		function moon(x,y,s){
			var art=tile("moon",190,190,function(){
				for(var j=0;j<36;j++) {
					at(0,0,TAU*j/36);
					line(0,-62,0,j%3?-76:-86,lemon,1.5);dot(0,-80,1.5,cream);
					end();
				}
				path("M30 -60 C-56 -52 -26 59 45 24 C76 11 54 49 28 59 C-44 88 -98 -3 -52 -48 C-32 -69 3 -82 30 -60Z",lemon,ink,4);
				path("M-6 -63 C-77 -51 -68 54 2 59 Q-63 59 -62 -8 Q-61 -49 -6 -63Z",gold);
				path("M-25 -12 Q-13 -7 -5 -1 Q-4 7 -22 7Z",lemon,ink,2);
				path("M-45 -21 Q-35 -9 -22 -24 M-35 -15 L-36 -10 M-42 -17 L-46 -11 M-30 14 Q-23 26 -11 16",null,ink,3);
				oval(-42,4,8,5,pink);
				flash(31,40,16,0,cream);
			});
			put(art,x,y,0.15*sin(drift*0.6)-0.21,s);
		}
		function toadstool(x,y,z,bend,k) {
			var stalk=tile("stem",132,216,function(){
				path("M-12 -105 Q-17 -29 -56 75 Q-69 105 26 104 Q68 100 45 51 Q16 -8 19 -105Z",cream,ink,4);
				path("M7 -103 Q3 -54 12 -4 Q-1 -10 -7 26 Q-18 56 -29 88 Q-49 96 -39 71 Q-4 -10 7 -103Z",gold);
				path("M-23 -30 C-40 -18 -36 3 -9 -8 Q11 12 40 -5 L24 -34Z",pink,ink,3);
				path("M-28 -20 Q-13 -13 -2 -20 Q14 -8 28 -21",null,cream,3);
			});
			var cap=tile("cap"+k,232,138,function(){
				var tone=[red,pink,violet,orange][k], dark=["#a82257","#dc365e","#492780","#c43230"][k];
				path("M-109 28 Q-65 -71 -16 -59 C33 -55 83 -28 109 32 C106 78 -114 73 -109 28Z",gold,ink,5);
				for(var j=-7;j<=7;j++)line(j*2,21,j*14,53-j*j*0.32,ink,1.8);
				path("M-111 32 C-97 -6 -63 -66 -6 -61 C40 -56 85 -24 110 29 Q111 47 84 38 Q-2 15 -90 41 Q-117 48 -111 32Z",tone,ink,5);
				path("M-105 33 C-58 8 36 4 98 28 C58 18 -34 14 -105 33Z",dark);
				path("M-70 -15 Q-42 -55 -12 -51",null,"#fff2b6ab",5);
				var spots=[[-43,-8,16],[-79,18,8],[17,-27,17],[68,0,10],[-4,5,7],[38,7,5],[-18,-29,5],[88,18,4]];
				spots.forEach(function(a){
					oval(a[0],a[1],a[2],a[2]*0.76,cream,ink,2,a[0]*0.009);
					if(a[2]>9)dot(a[0],a[1],a[2]*0.41,k===2?aqua:gold,ink,1.7);
				});
			});
			at(x,y,bend+0.06*sin(drift*0.78+x*0.025),z);
			put(stalk,0,-98,0.02);
			put(cap,0,-172,0.105*sin(t+x*0.08));
			at(-3,-65,0,0.55);smile(47,true);end();
			end();
		}
		function snail(x,y,s){
			at(x,y,-0.03+0.04*sin(t*1.7),s);
			var tail=1+0.08*sin(t*2.7);
			at(0,0,0,tail,1);
			path("M-113 -4 C-34 -13 9 -9 50 -38 L69 -30 Q92 -4 60 1 Q-62 12 -113 -4Z",green,ink,4);
			path("M-94 -4 C-46 -3 -32 -10 -1 -12 Q53 -28 77 -32 Q89 6 -16 0Z",aqua);
			end();
			var shell=tile("shell",137,137,function(){
				dot(0,0,63,pink,ink,5);dot(0,0,56,orange,ink,2);
				var spiral=new Path2D();
				for(var i=0;i<=158;i++){
					var a=i*0.11, r=i*0.32;
					spiral.lineTo(r*cos(a),r*sin(a));
				}
				ribbons(spiral,[ink,violet,lemon],[16,12,6]);
				for(i=0;i<30;i++)dot(59*cos(i*TAU/30),59*sin(i*TAU/30),1.7,cream);
			});
			put(shell,-16,-63+2*cos(t*2.7),0.18*sin(t*1.4),0.93);
			at(60,-45+5*sin(t*1.25),-0.24+0.1*cos(t*1.51));
			path("M-11 31 Q-11 3 1 -21 C29 -52 52 -13 34 8 Q19 25 15 38",aqua,ink,3);
			for(var j=-1;j<=1;j+=2){
				var x0=20+j*11+sin(t*2+j)*5;
				line(12+j*12,-13,x0,-45,ink,6);line(12+j*12,-13,x0,-45,aqua,2.4);
				dot(x0,-46,11,cream,ink,3);
				oval(x0+3,-47,5,5.5-5*ease((cos(t*1.69)-0.968)/0.032),ink);
			}
			path("M7 -8 Q20 8 33 -10",null,ink,3);oval(4,-11,5,3,pink);
			end();end();
		}
		function garden(){
			var s=small?0.63:1;
			rect(0,0,w,h,grad(0,h,["#120e3e","#452273","#b04496","#fc9378"]));
			for(var j=0;j<3;j++){
				var wind=new Path2D();
				for(var i=-12;i<=w+14;i+=10){
					wind.lineTo(i,94+j*32+40*cos(i/149+drift*0.28)+28*sin(i/67-drift*0.16));
				}
				ribbons(wind,["#19184444","#d888ff38","#ffc6f330"],[39,25,3]);
			}
			glitter(107,420,"#ffe69c");
			moon(small?w*0.24:w*0.147,small?98:128,s);
			var shoot=mod(t,8.7);
			if(shoot<3) {
				at((w+350)*shoot/3-70,34+shoot*62,0.28);
				for(i=0;i<3;i++)line(-136+i*17,i*3,0,i*3,[pink,lemon,aqua][i],2);
				flash(0,2,20,t,cream);end();
			}
			var hills=tile("hills",w+240,276,function(){
				var pathHill=new Path2D();
				for(var j=-w/2-125;j<w/2+136;j+=5)pathHill.lineTo(j,42*cos((j+w/2)/91));
				ribbons(pathHill,[ink,violet,lilac,ink,blue,aqua,green],[180,173,150,135,121,102,91]);
			});
			put(hills,w/2-91*sin(drift*0.19),424);
			for(j=-1;j<=1;j+=2){
				var sx=j===-1?0:w;
				toadstool(sx-j*161*s,485,0.76*s,0.01*j,2);
				toadstool(sx-j*51*s,481,1.16*s,j*-0.078,j<0?0:1);
			}
			var mound=tile("mound",w+542,210,function(){
				var foreground=new Path2D();
				for(var j=-w/2-280;j<=w/2+290;j+=6)foreground.lineTo(j,15*sin((j+w/2)*0.012));
				ribbons(foreground,[ink,red,orange,lemon,green,ink],[169,161,132,115,98,86]);
			});
			put(mound,w/2-mod(drift*0.28+Math.PI,TAU)/0.012+Math.PI/0.012,564);
			if(visitors) {
				var progress=0.43+t/42, walk=mod(progress,1), right=Math.floor(progress)%2===0;
				var x=(right?walk:1-walk)*(w+244*s)-122*s;
				var y=487+15*sin(x*0.012+drift*0.28);
				at(x,y,0,right?1:-1,1);
				snail(0,0,0.84*s);
				end();
				var land=ease((walk-0.45)/0.14)*ease((0.82-walk)/0.16);
				var bx=w*(0.83+0.09*sin(t*0.43)), by=122+45*cos(t*0.64);
				butterfly(bx+(x+(right?-13:13)*s-bx)*land,by+(y-112*s-by)*land,0.5*sin(t*0.77)*(1-land),0.51*s,1);
			}
			for(i=0;i<40;i++){
				var xx=(i*79.9+65*sin(i*8.4+drift*0.37)+w)%w,yy=270+178*sin(i*55+drift*0.18);
				var a=0.55+0.44*sin(i*3.22+drift*2.18);
				dot(xx,yy,8*a,"#ffcc2927");dot(xx,yy,3*a,lemon);
			}
			flowerBorder(s*0.85);
		}
		function petal(kind){
			return tile("lotus"+kind,200,320,function(){
				var a=[violet,red,blue,pink][kind], b=[pink,orange,aqua,gold][kind], d=[gold,cream,lilac,lemon][kind];
				path("M0 155 C-2 72 -83 23 -83 -39 C-83 -98 -22 -99 0 -154 C22 -99 83 -98 83 -39 C83 23 2 72 0 155Z",a,ink,6);
				path("M0 93 C-18 40 -74 -6 -73 -44 Q-73 -89 0 -136 Q73 -89 73 -44 C74 -6 18 40 0 93Z",b,ink,4);
				path("M0 58 C-13 15 -69 -16 -60 -52 Q-54 -79 0 -104 Q54 -79 60 -52 C69 -16 13 15 0 58Z",d,ink,4);
				for(var j=-1;j<=1;j+=2){
					at(0,0,0,j,1);
					path("M6 23 Q47 -5 50 -38 C42 -8 19 -9 6 23Z",a,ink,2.6);
					for(var i=0;i<7;i++)dot(61-i*i*1.26,-77+i*16,2.45,ink);
					end();
				}
				dot(0,-117,5,cream,ink,2);
				dot(0,-51,39,ink);
				dot(0,-51,33,a);
				for(i=0;i<16;i++)dot(27*cos(i*TAU/16),-51+27*sin(i*TAU/16),2.1,cream);
				dot(0,-51,20,b,ink,3);
				flash(0,-51,18,0,cream);
			},1.21);
		}
		function lotus(r,n,k,angle,size,phase) {
			// A wave of colour travels from the centre out, independent of the rotation.
			var mix=ease(0.5-0.64*cos(t*0.163-r*0.003));
			var leaf=petal(k), other=petal((k+2)%4);
			for(var i=0;i<n;i++){
				var a=i*TAU/n, wave=sin(phase+3*a);
				at(0,0,a+angle);
				var y=-r*(1+0.032*wave), angleOffset=0.065*wave, sx=0.042*r/n, sy=size*(1+0.07*wave);
				if(mix<1)put(leaf,0,y,angleOffset,sx,sy);
				if(mix>0) {
					g.globalAlpha=mix;
					put(other,0,y,angleOffset,sx,sy);
				}
				end();
			}
		}
		function eye(){
			dot(0,0,108,orange,ink,6);
			dot(0,0,99,pink,ink,4);
			for(var j=0;j<36;j++){
				at(0,0,j*TAU/36+t*0.12);
				dot(0,-91,j%2?2.8:4,j%2?lemon:cream,ink,1.5);end();
			}
			dot(0,0,82,lemon,ink,4);
			for(j=-4;j<=4;j++){
				line(j*14,-51+j*j*1.59,j*15.6,-71+j*j*2,ink,4);
			}
			at(0,0,0,1,0.1+0.9*ease((1-cos(0.84*t))/0.056));
			var lid="M-79 0 Q-1 -109 79 0 Q0 110 -79 0Z";
			path(lid,cream,ink,5);g.clip(paths[lid]);
			at(19*sin(t*0.81)*cos(t*0.47),6*cos(t*1.13),t*0.32);
			dot(0,0,47,blue,ink,5);
			for(j=0;j<24;j++){
				at(0,0,j*TAU/24);
				line(0,-41,0,-26,j%2?lilac:aqua,4);
				end();
			}
			dot(0,0,26,ink);flash(0,-4,18,0,cream);dot(-11,13,4,cream);
			end();end();
			flash(0,68,9,0,ink);
		}
		function bloom(){
			var s=Math.min(1.25,Math.max(0.57,w/1030)), wave=0.5+0.5*sin(t*0.266);
			rect(0,0,w,h,"#291340");
			glitter(151,h,lilac);
			at(w/2,h/2,0,s*(1.06+0.12*sin(t*0.156)));
			lotus(455,22,0,t*0.029,1.42+0.35*wave,t*0.75);
			lotus(344,18,2,-t*0.058,1.09+0.22*sin(t*0.21+2.4),t*0.49);
			lotus(248,16,1,t*0.077,0.93-0.28*wave,t*0.72);
			lotus(170,13,0,-t*0.093,0.57+0.074*sin(t*0.55),-t);
			lotus(114,12,3,t*0.117,0.39+0.067*sin(t*0.49),t);
			eye();
			if(visitors) {
				for(var i=0;i<6;i++) {
					var a=t*0.092+i*TAU/6,r=419+sin(t*0.23+i)*104;
					var x=r*cos(a),y=237*sin(a);
					if(small){x=225*cos(a);y=r*sin(a);}
					for(var j=1;j<10;j++){
						flash(x+sin(a)*j*11,y-cos(a)*j*9,11-j,t+i,cream);
					}
					butterfly(x,y,a+Math.PI*0.91,0.74,i%2);
				}
			}
			end();
		}
		function focus(scene) {
			if(c.position!=="auto")return {upper:155,center:293,lower:419}[c.position];
			if(small)return scene==="flower"?283:239;
			var caption=c.clock||c.subtitle;
			if(scene==="meadow")return caption?170:181;
			if(scene==="flower")return 294;
			if(scene==="garden")return caption?178:204;
			return caption?176:200;
		}
		function lettering(chapter,into){
			var focal=focus(id);
			if(c.scene==="tour"){
				// Carry the same headline through the scene change without a jump.
				if(chapter && into<1.8)focal+=(focus(scenes[(chapter-1)%4])-focal)*ease(0.5-into/3.6);
				if(into>c.hold-1.8)focal+=(focus(scenes[(chapter+1)%4])-focal)*ease(0.5+(into-c.hold)/3.6);
			}
			var amount=Math.min(c.size,1.35), tw=wordmark?wordmark.w:0, th=wordmark?wordmark.h:0;
			var maxHeight=c.position==="upper"||c.position==="lower"?266:360;
			if(c.position==="auto" && (c.clock||c.subtitle))maxHeight=284;
			var fit=wordmark?Math.min((w-18)/tw,maxHeight/th,amount*Math.min(1, w/(small?Math.max(670,w*1.32):930))):1;
			var y=focal+(c.calm?0:5*sin(t*0.68));
			if(wordmark)put(wordmark,w/2,y,c.calm?0:0.018*sin(t*0.36),fit);
			var extra=[c.subtitle,clock()].filter(Boolean).join("   ");
			if(!extra)return;
			var font=Math.min(24,Math.max(15,w*0.028));
			at(w/2,Math.min(572,y+th*fit*0.5+10),0,1);
			g.font='bold '+font+'px Georgia, "Times New Roman", serif';g.textAlign="center";g.textBaseline="middle";
			var width=Math.min(w-56,g.measureText(extra).width+2);
			line(-width/2,0,width/2,0,ink,font+17);
			g.fillStyle=cream;g.fillText(extra,0,0,width);end();
		}
		function wipe(a){
			var r=Math.hypot(w,h)*0.402*ease(a);
			if(r<=0.01)return;
			at(w/2,h/2,drift*0.29,r);
			for(var i=0;i<6;i++){
				var k=1.7-i*0.193;
				at(0,0,0,k);
				g.beginPath();
				for(var j=0;j<12;j++) {
					var angle=j*TAU/12;
					if(!j)g.moveTo(0.82,0);
					g.quadraticCurveTo(cos(angle+TAU/24)*1.22,sin(angle+TAU/24)*1.22,cos(angle+TAU/12)*0.82,sin(angle+TAU/12)*0.82);
				}
				g.fillStyle=[ink,pink,orange,lemon,aqua,ink][i];g.fill();
				end();
			}
			for(i=0;i<24;i++){
				at(0,0,i*TAU/24);
				if(i%2)flash(0,-1.39,0.057,0,ink);
				else dot(0,-1.14,0.019,cream);
				flash(0,-0.48,0.023,0,cream);
				end();
			}
			if(!wordmark)peace(0,0,0.24,cream);
			end();
		}
		function paperPattern() {
			var sample=K.bake(256,256,function(b){
				var data=b.createImageData(256,256),px=data.data,rand=SSO.seeded("poster paper");
				for(var i=0;i<px.length;i+=4){
					var n=rand()+rand()-1;
					px[i]=px[i+1]=px[i+2]=n>0?255:0;px[i+3]=Math.abs(n)*66;
				}
				b.putImageData(data,0,0);
			});
			return sc.g.createPattern(sample,"repeat");
		}
		function resize(){
			cache={};dissolve=null;
			unit=Math.max(sc.cv.height/h,sc.cv.width/(4*h));
			w=sc.cv.width/unit;small=w<660;
			wordmark=SSO.grooveType(c,unit*1.18);
			paper=c.grain?paperPattern():null;
		}
		function drawScene(scene){
			g.setTransform(unit,0,0,unit,0,(g.canvas.height-unit*h)/2);g.lineJoin=g.lineCap="round";
			if(scene==="meadow")meadow();
			else if(scene==="reef")reef();
			else if(scene==="garden")garden();
			else bloom();
		}
		sc.onresize=resize;
		sc.frame=function(ctx,dt,now){
			if(!w)resize();
			var chapter=Math.floor(now/c.hold), into=now-chapter*c.hold;
			id=c.scene==="tour"?scenes[chapter%scenes.length]:c.scene;
			t=now*c.travel*slow;drift=t;
			var fade=c.calm || c.transition==="fade";
			if(chapter!==previous){
				if(c.scene==="tour" && previous>=0) {
					if(fade) {
						var screen=g;
						dissolve=K.bake(sc.cv.width,sc.cv.height,function(b){
							g=b;drawScene(scenes[(chapter-1)%4]);g=screen;
						});
					}
					cache={};
				}
				previous=chapter;
			}
			drawScene(id);
			if(c.scene==="tour" && !fade) {
				if(into>c.hold-1.8)wipe((into-c.hold+1.8)/1.8);
				if(chapter && into<1.8)wipe(1-into/1.8);
			}
			if(dissolve) {
				if(into>=1.8)dissolve=null;
				else {g.globalAlpha=1-ease(into/1.8);g.drawImage(dissolve,0,(h-dissolve.height/unit)/2,w,dissolve.height/unit);g.globalAlpha=1;}
			}
			lettering(chapter,into);
			g.setTransform(1,0,0,1,0,0);
			if(paper){
				g.globalAlpha=c.grain*(unit<1.2?0.54:0.77);rect(0,0,sc.cv.width,sc.cv.height,paper);g.globalAlpha=1;
			}
		};
	};
})();
