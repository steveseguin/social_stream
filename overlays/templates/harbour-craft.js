/* Solid silhouettes for the ferry crossing and orbital dock. Each face turns with the hull. */
(function () {
	"use strict";
	var cache = {};
	function model(kind) {
		if (cache[kind]) return cache[kind];
		var faces = [], pilot = kind === "pilot", cargo = kind === "cargo";
		function face(color, points) {
			var x = 0, y = 0, z = 0;
			points.forEach(function (p) { x += p[0]; y += p[1]; z += p[2]; });
			faces.push({ color: color, points: points, center: [x/points.length,y/points.length,z/points.length] });
		}
		function box(x, y, z, l, h, w, side, end, top) {
			var a = x-l/2, b = x+l/2, c = z-w/2, d = z+w/2, t = y+h;
			face(side, [[a,y,c],[b,y,c],[b,t,c],[a,t,c]]);
			face(side, [[a,y,d],[b,y,d],[b,t,d],[a,t,d]]);
			face(end, [[a,y,c],[a,y,d],[a,t,d],[a,t,c]]);
			face(end, [[b,y,c],[b,y,d],[b,t,d],[b,t,c]]);
			face(top, [[a,t,c],[b,t,c],[b,t,d],[a,t,d]]);
		}
		if (kind === "ferry" || pilot) {
			var stations = [[-39,6.7,7],[-33,8.5,7],[-15,8.8,7],[16,8.4,7],[29,6.5,8],[39,.15,10]];
			for (var i=1;i<stations.length;i++) {
				var a=stations[i-1], b=stations[i];
				[-1,1].forEach(function (s) {
					face(pilot?"#a64a27":"#213642",[[a[0],0,a[1]*.84*s],[b[0],0,b[1]*.84*s],[b[0],b[2],b[1]*s],[a[0],a[2],a[1]*s]]);
					face("#bba794",[[a[0],a[2]-1,a[1]*s],[b[0],b[2]-1,b[1]*s],[b[0],b[2],b[1]*s],[a[0],a[2],a[1]*s]]);
				});
				face("#697674",[[a[0],a[2],-a[1]],[b[0],b[2],-b[1]],[b[0],b[2],b[1]],[a[0],a[2],a[1]]]);
			}
			face("#34434a",[[-39,0,-5.6],[-39,0,5.6],[-39,7,6.7],[-39,7,-6.7]]);
			var end = pilot ? 17 : 24, start = pilot ? -12 : -31;
			box((end+start)/2,7,0,end-start,9,14,pilot?"#c97838":"#c7c7af","#a7ad9d","#889b97");
			for(var side=-1;side<=1;side+=2) {
				for (var x=start+2;x<end-4;x+=5.2) {
					face(x%3>0?"#c79b62":"#485e62",[[x,10,7.04*side],[x+3.9,10,7.04*side],[x+3.9,14.7,7.04*side],[x,14.7,7.04*side]]);
				}
				for (var x=-32;x<27;x+=11) box(x,4,7.9*side,1.5,4,1.3,"#272d2d","#343b3c","#555853");
			}
			box((start+end)/2,16,0,end-start+2,1.3,15.2,"#586a69","#667573","#bbc0a8");
			box(7,17,0,13,4.2,11,"#52696b","#455e65","#dae0cf");
			box(7,21.2,0,15,1.2,12.6,"#a5a899","#91998c","#ddd9bd");
			box(-12,17,0,3.8,5,3.4,"#6a574a","#484848","#30383c");
			box(4,22.4,0,.65,5,.65,"#b6b4a1","#929998","#dcdaca");
			box(4,26,0,4,.55,.65,"#aaa997","#939688","#c5c3b5");
		} else {
			box(0,0,0,38,6,12,"#465361","#323e4d","#a7afb0");
			box(16,4,0,12,6,11,"#bac1bd","#89989c","#e0ddcc");
			box(20,6.1,0,6,2.8,11.4,"#52666b","#233643","#718186");
			for(var j=0;j<3;j++){
				var x=-14+j*9;
				box(x,5,0,7.7,cargo?6.5:3.5,13,cargo?"#a1835a":"#acb3af","#69777a",cargo?"#d0b18b":"#d3d2bd");
				box(x-1,6,0,.7,cargo?6:3.1,13.5,"#585f61","#747b76","#989d91");
			}
			for(var s=-1;s<=1;s+=2){
				box(-11,1,s*8,16,3.8,3.2,"#62686a","#303a44","#949d9b");
				box(-20,1.2,s*8,3,3.6,3,"#424c56","#8db7bd","#859297");
				box(-4,3,s*12,2,.8,13,"#606c72","#66717a","#b9bcb2");
				for(var j=0;j<3;j++) box(-12+j*7,4,s*17,6.6,.6,8,"#4e6379","#738595",cargo?"#415575":"#597396");
			}
			box(2,9,0,.55,5,.55,"#b3b8af","#696f70","#d5d2c7");
		}
		cache[kind]=faces;
		return faces;
	}
	// Render the hull once per visible frame. The reflection reuses the same image.
	window.SSO.makeScenicCraft = function (kind) {
		var faces=model(kind), cv=document.createElement("canvas");
		cv.width=280; cv.height=170;
		var g=cv.getContext("2d"), sorted=faces.map(function(f){return {face:f,depth:0};});
		return function(yaw, elevation, roll) {
			var cs=Math.cos(yaw),sn=Math.sin(yaw),up=Math.sqrt(1-elevation*elevation),tilt=Math.sin(roll);
			g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
			g.setTransform(3,0,0,3,140,104);
			sorted.forEach(function(r){var p=r.face.center;r.depth=(p[0]*sn+p[2]*cs)*up+p[1]*elevation;});
			sorted.sort(function(a,b){return a.depth-b.depth;});
			sorted.forEach(function(r){
				g.beginPath();
				r.face.points.forEach(function(p,i){
					var d=p[0]*sn+p[2]*cs, x=p[0]*cs-p[2]*sn, y=d*elevation-(p[1]+p[2]*tilt)*up;
					if(i)g.lineTo(x,y);else g.moveTo(x,y);
				});
				g.closePath();g.fillStyle=r.face.color;g.fill();g.strokeStyle=r.face.color;g.lineWidth=.14;g.stroke();
			});
			return cv;
		};
	};
})();
