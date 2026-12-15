/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	var K=window.SSNArcade;
	function rect(g,x,y,w,h,color) {g.fillStyle=color; g.fillRect(x,y,w,h);}
	function oval(g,x,y,w,h,color) {g.fillStyle=color; g.beginPath(); g.ellipse(x,y,w,h,0,0,Math.PI*2); g.fill();}
	function shape(g,color,points) {
		g.fillStyle=color; g.beginPath(); g.moveTo(points[0],points[1]);
		for (var i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]); g.closePath(); g.fill();
	}
	function line(g,color,width,points) {
		g.strokeStyle=color; g.lineWidth=width; g.beginPath(); g.moveTo(points[0],points[1]);
		for (var i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]); g.stroke();
	}
	function wheel(g,x,y,t) {
		oval(g,x,y,13,13,'#15172d'); oval(g,x,y,8,8,'#889cb0'); oval(g,x,y,4,4,'#2d3451');
		rect(g,x+Math.cos(t)*6-1,y+Math.sin(t)*6-1,2,2,'#effeff');
	}
	function bus(g,t) {
		shape(g,'#30304b',[-81,-65,49,-65,70,-53,79,-25,88,-23,88,-4,-82,-4]);
		shape(g,'#ffd562',[-77,-61,47,-61,65,-51,73,-26,82,-22,82,-9,-77,-9]);
		rect(g,-74,-58,117,4,'#fff3a3');
		for (var j=0;j<4;j++) {
			rect(g,-69+j*25,-51,23,23,'#805332'); rect(g,-67+j*25,-49,19,18,'#477e9d');
			shape(g,'#86cada',[-66+j*25,-49,-51+j*25,-49,-64+j*25,-32,-66+j*25,-32]);
		}
		shape(g,'#345e7e',[37,-51,59,-49,69,-29,37,-29]);
		rect(g,-76,-24,109,3,'#5d4260'); rect(g,-76,-18,109,3,'#5d4260');
		rect(g,35,-25,20,15,'#55435a'); rect(g,38,-23,6,12,'#acc3cc'); rect(g,46,-23,6,12,'#acc3cc');
		rect(g,75,-22,8,5,'#fffad3'); rect(g,-84,-13,10,5,'#c5cbd3'); rect(g,73,-12,13,5,'#dbe0da');
		wheel(g,-49,-5,t); wheel(g,58,-5,t);
	}
	function ship(g,t) {
		shape(g,'#252039',[-95,-37,-72,-30,25,-30,90,-46,65,-6,42,0,-58,0]);
		shape(g,'#ae5d41',[-86,-32,-66,-24,30,-24,81,-39,64,-15,40,-6,-57,-6]);
		line(g,'#ffc07b',4,[-86,-33,-67,-27,27,-27,85,-43]);
		for(var j=0;j<4;j++) { oval(g,-46+j*25,-17,5,5,'#ecc080'); oval(g,-46+j*25,-17,3,3,'#38304a'); }
		rect(g,-9,-110,5,82,'#925e43'); rect(g,-21,-91,43,3,'#e6b37d');
		shape(g,'#f4ead3',[-42,-86,29,-86,39,-46,-47,-46,-35,-64]);
		shape(g,'#d8c9b8',[-47,-46,39,-46,34,-55,-39,-52]);
		shape(g,'#974551',[-33,-85,-20,-85,-19,-52,-32,-52]); shape(g,'#974551',[-3,-85,9,-85,14,-53,0,-53]);
		shape(g,'#332a44',[-5,-112,27,-109,16,-101,28,-96,-5,-98]); oval(g,4,-104,4,4,'#fff1ca');
		line(g,'#f2cd99',1.5,[-83,-34,-8,-100,78,-42]); line(g,'#6fc2d0',3,[-83,4,-72,2,-55,5,-42,3]);
	}
	function pipe(g) {
		rect(g,-31,-45,62,45,'#214541'); rect(g,-27,-42,54,42,'#4a984d'); rect(g,-19,-42,10,42,'#a4d866'); rect(g,12,-42,10,42,'#32734a');
		rect(g,-38,-60,76,19,'#233e3b'); rect(g,-34,-57,68,12,'#5eb255'); rect(g,-25,-57,14,12,'#c6ed83'); rect(g,18,-57,11,12,'#377c4e');
		oval(g,0,-58,37,8,'#9bda6e'); oval(g,0,-58,29,4,'#254644');
	}
	function doorway(g,x,y) {
		g.save();g.translate(x,y);
		g.fillStyle='#b87852'; g.beginPath();g.moveTo(-35,0);g.lineTo(-35,-34);g.arc(0,-34,35,Math.PI,0);g.lineTo(35,0);g.fill();
		g.fillStyle='#222234'; g.beginPath();g.moveTo(-27,0);g.lineTo(-27,-34);g.arc(0,-34,27,Math.PI,0);g.lineTo(27,0);g.fill();
		line(g,'#eab98b',2,[-31,-44,-24,-62,-12,-67]);line(g,'#916448',2,[17,-61,21,-67]);line(g,'#916448',2,[-28,-29,-35,-28]);
		g.restore();
	}
	function under(g,X,raid,tunnel) {
		if (tunnel) { doorway(g,tunnel.at*X.st.W,X.GY); doorway(g,tunnel.out*X.st.W,X.GY); }
		if (!raid) return;
		var age=X.clock-raid.start, remaining=raid.end-X.clock,slide=K.calm?0:Math.max(0,1-age,1-remaining);
		g.save();g.translate(raid.at*X.st.W-slide*slide*X.st.W*.32,X.GY-2);g.scale(1.12,1.15);
		if (raid.kind==='ship') { if(!K.calm)g.rotate(Math.sin(age*2.4)*.025);ship(g,age); }
		else if (raid.kind==='pipe') pipe(g);else bus(g,Math.min(1,age)*8);
		g.restore();
	}
	function orb(g,x,y,r) {
		oval(g,x,y,r,r,'rgba(118,219,255,.15)');g.lineWidth=3;g.strokeStyle='#a5eaff';g.beginPath();g.arc(x,y,r,0,6.29);g.stroke();
		g.strokeStyle='#f6b4ef';g.beginPath();g.arc(x,y,r-2,.3,1.75);g.stroke();
		g.strokeStyle='white';g.lineWidth=4;g.beginPath();g.arc(x,y,r*.83,3.8,4.43);g.stroke();
	}
	function signature(g,c,X) {
		if (typeof c.d.signature!=='number') return;
		var t=X.clock-c.d.signature;if(t<0||t>1.15)return;
		var id=c.d.look.name,x=c.x,y=c.gy+c.y+c.oy-45;
		g.save();g.translate(x,y);g.scale(c.dir,1);g.globalAlpha=Math.min(1,(1.15-t)*3);
		if (id==='darkwingduck') {
			for(var i=0;i<7;i++){var a=i*2.4;oval(g,Math.cos(a)*(12+t*39),Math.sin(a)*(10+t*23)-t*15,5+12*Math.sin(Math.PI*t/1.15),6+10*Math.sin(Math.PI*t/1.15),i%2?'#b9a3d7':'#746991');}
		} else if (id==='roadrunner') {
			for(var j=0;j<5;j++){line(g,j%2?'#ead19e':'#ebeffc',3,[-48-j*7,15-j*6,-78-j*10,15-j*6]);oval(g,-60-j*12,33-j%2*5,5+j,3+j/2,'#d5b78d');}
		} else if (id==='samuraijack') {
			var hit=.5,px=t<hit?130-t*196:32+(t-hit)*175,py=t<hit?-18:-18-(t-hit)*110;
			line(g,'#fff4cb',4,[px,py,px+10,py-1]);if(Math.abs(t-hit)<.19)K.star(g,32,-18,15,'#ffe066',t*4);
		} else if(id==='blossom'||id==='bubblesppg'||id==='buttercup') {
			for(var k=0;k<3;k++) {
				var dist=30+t*95+k*9;
				if(id==='blossom')K.star(g,dist,-10+Math.sin(k*2+t*6)*9,6,'#d0faff',k+t);
				else if(id==='bubblesppg'){g.lineWidth=2;g.strokeStyle='#91eaff';g.beginPath();g.ellipse(dist,-7,3+k*2,10+k*4,0,-1.4,1.4);g.stroke();}
				else line(g,'#adffac',3,[dist-23,k*6-12,dist,k*6-15]);
			}
		} else if(id==='bugsbunny' && t>.22) {
			var p=(t-.22)/.93;g.translate(32+p*150,-5-Math.sin(p*Math.PI)*37);g.rotate(t*9);
			oval(g,0,0,10,6,'#d68a42');oval(g,0,-2,9,4,'#fff4d9');
		}
		g.restore();
	}
	function over(g,X,host,cast,stunts,colors) {
		stunts.forEach(function(s){
			s.people.forEach(function(c,i){
				var y=c.gy+c.y+c.oy;
				if(s.kind==='bubble' && i===1) orb(g,c.x,y-35,45);
				if(s.kind==='formation' && !K.calm){
					var color=colors[c.d.look.name];g.save();g.globalAlpha=.65;
					shape(g,color,[c.x-c.dir*12,y-35,c.x-c.dir*97,y-16,c.x-c.dir*13,y-20]);g.restore();
				}
			});
		});
		X.crowd.forEach(function(c){
			if (!K.calm) signature(g,c,X);
			if(c.d.down)K.text(g,'!revive',c.x,c.gy-66,15,'#ffe39c','center');
		});
		if (!host) return;
		var x=X.st.W/2,y=X.GY-105,w=Math.min(255,X.st.W-20),turn=host.turn;
		SSNConsolePals.draw(g,cast.megavolt,x,y,85,turn?'special':'idle',X.clock,1,0,host.cache);
		var top=Math.max(5,y-146);
		rect(g,x-w/2,top,w,61,'rgba(25,22,43,.94)');rect(g,x-w/2,top,4,61,'#ffd46d');
		K.text(g,'MEGAVOLT',x,top+12,15,'#fff4c9','center');
		rect(g,x-w/2+16,top+24,w-32,5,'#533c5c');rect(g,x-w/2+16,top+24,(w-32)*host.hp/host.max,5,'#ffbd59');
		var label=turn?(turn.move==='jump'?'Ground shock  !jump':'High beam  !duck'):'!special';
		K.text(g,label,x,top+43,17,'#fff2af','center');
		if(turn && !turn.struck)rect(g,x-w/2+6,top+58,(w-12)*K.clamp((turn.hit-X.clock)/3.2,0,1),2,'#ffeead');
		if(!turn)return;
		var ground=turn.move==='jump',yy=X.GY-(ground?12:61);
		if(!turn.struck){g.save();g.globalAlpha=.55;g.setLineDash([11,9]);line(g,'#ffc65c',2,[0,yy,X.st.W,yy]);g.restore();}
		else {var path=[];for(var i=0;i<=X.st.W+24;i+=12)path.push(i,yy+(i%24?-5:5));line(g,'#fbcfff',7,path);line(g,'#fff6a5',2,path);}
	}
	window.SSNPalStageArt={under:under,over:over};
})();

