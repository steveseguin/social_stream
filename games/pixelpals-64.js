/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 */
// Poly 64. A small, depth-tested triangle renderer for the arcade canvas. No WebGL context
// per player or per thumbnail. Meshes are built only when the costume changes.
(function () {
	'use strict';
	var span = 138, baseline = 125;
	var art = window.SSNPalArt, sin = Math.sin, cos = Math.cos, pi = Math.PI;
	var ink = 0x241d36, white = 0xfff8e2, gold = 0xffc229, red = 0xee364c, pink = 0xff82a3;
	var blue = 0x3974d3, cyan = 0x88f7ff, purple = 0x8c59cd, brown = 0x88442e;
	var lime = 0x99e345, green = 0x339458, steel = 0xb2cbe0, navy = 0x344062, orange = 0xff872d;

	// Each part rotates about its own joint, then turns with the whole character.
	function model(item, tint, hat) {
		var id = item.name, colors = art.colors[tint || item.color];
		function shade(i) { return parseInt(colors[i].slice(1),16); }
		var paint = shade(0), dark = shade(1), light = shade(2);
		var parts = [], part, height = 0;
		function joint(name,x,y,z,side) {
			part = { name:name, x:x, y:y, z:z, side:side, vertices:[], faces:[] };
			parts.push(part);
		}
		function vertex(x,y,z) {
			height = Math.max(height,y);
			part.vertices.push(x-part.x,y-part.y,z-part.z);
			return part.vertices.length - 3;
		}
		function tri(i,j,k,c) { part.faces.push(i,j,k,c); }
		// Closed rings, from the bottom up. A row holds height, width and depth radii, and optional offsets.
		function solid(x,y,z,c,rings,n,tilt,turn) {
			n = n || 8;
			var ct = cos(tilt || 0), st = sin(tilt || 0), ct2 = cos(turn || 0), st2 = sin(turn || 0);
			var prev, row, a, i, j, k, r, px, py, pz, dx;
			for (k=0; k<rings.length; k++) {
				r = rings[k]; row = [];
				for (i=0; i<n; i++) {
					a = (i+0.5)*2*pi/n;
					px = sin(a)*r[1] + (r[3] || 0); py = r[0]; pz = cos(a)*r[2] + (r[4] || 0);
					dx = px*ct-py*st;
					row.push(vertex(x+dx*ct2+pz*st2,y+px*st+py*ct,z+pz*ct2-dx*st2));
				}
				if (prev) for (i=0; i<n; i++) {
					j = (i+1)%n;
					tri(prev[i],prev[j],row[j],c); tri(prev[i],row[j],row[i],c);
				}
				if (!prev || k === rings.length-1) for (i=1; i<n-1; i++) {
					if (!prev) tri(row[0],row[i+1],row[i],c);
					else tri(row[0],row[i],row[i+1],c);
				}
				prev = row;
			}
		}
		function oval(x,y,z,w,h,d,c,tilt,n,turn) {
			solid(x,y,z,c,[[-h,w*.43,d*.43],[-h*.62,w*.85,d*.85],[0,w,d],[h*.62,w*.85,d*.85],[h,w*.43,d*.43]],n,tilt,turn);
		}
		function band(x,y,z,w,h,d,c,tilt,n) {
			solid(x,y,z,c,[[-h,w,d],[h,w,d]],n,tilt);
		}
		function box(x,y,z,w,h,d,c,tilt) { band(x,y,z,w*1.414,h,d*1.414,c,tilt,4); }
		function spike(x,y,z,w,h,d,c,tilt) {
			solid(x,y,z,c,[[0,w,d],[h,0,0]],6,tilt);
		}
		function sides(fn) { fn(-1); fn(1); }
		function is(list) { return (' '+list+' ').indexOf(' '+id+' ')>=0; }
		var human = is('mage queen ninja pirate ranger bard jester chef skater dj detective boxer cowboy');
		var skin = is('bard skater dj boxer cowboy') ? 0xb96940 : 0xffb579;
		var metal = is('robot knight mecha tv golem diver astro racer pilot');
		var hover = item.body === 'hover' || item.body === 'float';
		var wing = item.body === 'wings', pot = item.body === 'pot';
		var shoes = human || metal ? dark : paint;
		var scarf = is('fox penguin bunny ghost chef wolf panda deer') ? red : is('dragon alien sprout frog cactus') ? orange : gold;

		// Short legs and oversized two-tone shoes.
		if (!hover) sides(function (s) {
			joint('leg',s*8,20,0,s);
			if (item.body === 'tentacles' || item.body === 'claws') {
				for (var i=0; i<3; i++) {
					oval(s*(6+i*6),10,6-i*5,5,10,5,paint,s*(.25+i*.32),6);
					oval(s*(7+i*8),4,9-i*4,5,3.8,6,light,0,6);
				}
			} else {
				band(s*8,14,0,5.7,7,6,metal ? steel : navy,0,6);
				oval(s*10,7,4,8.6,6,12,shoes,0,8);
				band(s*10,2.2,4,8.6,1.8,12,ink,0,8);
				band(s*10,11,0,7.1,1.8,7.4,white);
			}
		});
		if (item.body === 'tail') {
			joint('tail',0,22,-9);
			if (id==='snail') {
				oval(0,28,-15,19,17,12,brown);
				oval(0,29,-23,14,12,7,gold);
				oval(0,29,-29,7,6,3,brown);
			} else if (id==='shark' || id==='whale') {
				oval(-11,22,-15,14,6,7,paint,-.45);
				sides(function (s) { oval(-24,28,-17,5,11,4,paint,s*.95); });
			} else if (id==='axolotl') {
				oval(-15,24,-14,17,6,6,dark,-.44);
			} else if (id!=='pepper') {
				var tip = id==='fox' || id==='wolf' ? white : light;
				oval(-11,22,-14,15,7,7,dark,-.24);
				oval(-25,29,-16,7,13,8,paint,.54);
				oval(-30,38,-16,6,8,6,tip,.38);
			}
		}
		if (wing) sides(function (s) {
			joint('wing',s*10,35,-8,s);
			var feather = is('moth bee') ? cyan : id==='phoenix' ? orange : dark;
			oval(s*25,38,-10,8,20,5,feather,-s*.91,6);
			oval(s*26,29,-10,7,13,4,light,-s*1.35,6);
			spike(s*32,42,-10,5,14,4,feather,-s*.58);
		});
		joint('body',0,19,0);
		if (pot) {
			solid(0,28,0,brown,[[-11,12,10],[10,17,14]]);
			band(0,36,0,19,4,16,orange);
		} else if (id==='ghost' || id==='slime') {
			solid(0,26,0,paint,[[-12,23,17],[8,15,14],[18,17,15]]);
			for (var i=-1; i<=1; i++) oval(i*13,15,6,9,5,10,light);
		} else if (id==='ufo') {
			oval(0,33,0,33,9,24,paint,0,10);
			band(0,33,0,34,2,25,dark,0,10);
			for (var j=0; j<8; j++) oval(31*sin(j*pi/4),33,22*cos(j*pi/4),3,3,3,gold,0,5);
			oval(0,23,0,14,5,12,cyan);
		} else {
			oval(0,27,0,16,14,13,human || metal ? navy : paint);
			if (item.body==='robe') solid(0,26,0,paint,[[-12,21,17],[12,12,10]]);
			oval(0,30,1,16,12,14,paint);
			oval(0,28,11,10,10,5,metal ? dark : human ? light : white);
			if (human || metal) {
				band(0,21,0,17,2,16,ink);
				box(0,21,16,4,2.6,1.4,gold);
				box(0,29,16,2,2,1,metal ? cyan : dark,.78);
			}
			band(0,39,0,18,3.4,16,scarf);
			oval(4,37,15,4,4,3,scarf);
			if (!metal) oval(9,32,14,3.7,8,2,scarf,.55);
		}
		if (id==='bard') {
			oval(-16,30,16,9,10,5,brown); oval(-16,31,21,4,4,1,ink);
			box(-2,37,19,17,2.4,2,gold,.4);
		}
		sides(function (s) {
			joint('arm',s*15,36,0,s);
			oval(s*18,31,0,6.5,9,7,metal ? steel : dark,s*.33,6);
			var gloved = is('boxer crab'), glove = gloved ? red : metal ? paint : white;
			oval(s*21,23,4,gloved?10:7,gloved?10:7,gloved?10:7,glove,s*.35,7);
			oval(s*18,25,9,3,4,3,glove,s*.5,6);
			if (id==='crab') spike(s*26,26,6,4,10,4,red,s*.15);
		});

		joint('head',0,43,0);
		var capY = 73, eyeY = 55, eyeX = 9, eyeZ = 17, eyeColor = ink;
		var cheeks = true, mouth = true;
		function ear(s,w,h,c) {
			spike(s*14,66,0,w,h,8,c,-s*.23);
			spike(s*14,68,5,w*.58,h*.61,3,pink,-s*.23);
		}
		function gem(x,y,z,c) { oval(x,y,z,3,4,2,c,0,5); }
		function crown(y) {
			band(0,y,0,14,3,12,gold);
			for (var k=0; k<6; k++) spike(sin(k*pi/3)*11,y+2,cos(k*pi/3)*10,5,8,5,gold);
			gem(0,y+1,11,red);
		}
		function leaf(s,y) { oval(s*6,y,0,4.7,10,4,s===1 ? lime : green,-s*.91,6); }
		function antenna(s,c) {
			band(s*11,75,0,1.4,9,1.4,ink,-s*.5,5);
			oval(s*15,82,0,4,4,4,c,0,6);
		}
		function beak() {
			oval(0,50,18,8,3.7,7,gold);
			oval(0,47,18,6.7,2,5,orange);
			mouth = false;
		}
		function snout() {
			oval(0,49,15,12,7,7,white);
			oval(0,52,22,4,2.8,3,ink,0,6);
			mouth = false;
		}

		if (human) {
			oval(0,57,-3,24,19,20,id==='ninja' ? ink : brown);
			oval(0,55,3,22,16,17,skin);
			eyeZ=19;
			sides(function (s) { oval(s*21,54,0,4,6,4,skin); });
			if (id==='ninja') {
				band(0,48,1,23,5,20,ink);
				band(0,65,0,24,4,21,paint);
				box(0,65,20,5,4,2,gold);
				oval(-25,62,-11,15,4,4,paint,-.34);
				oval(-23,69,-11,14,4,4,dark,.28);
				cheeks=mouth=false;
			} else {
				oval(-6,69,11,16,6,9,brown,.27);
				sides(function (s) { oval(s*19,62,6,4,8,6,brown); });
			}
			capY=75;
			if (id==='mage' || id==='ranger') {
				band(0,69,0,30,2.5,25,paint,0,10);
				solid(0,70,0,paint,[[0,21,18],[10,16,14], [19,9,8,-5], [22,1,1,-17]]);
				band(0,73,0,21,3,18,dark);
				gem(0,73,18,gold);
				if (id==='ranger') oval(17,82,2,4,13,3,red,-.65);
				if (id==='mage') { oval(0,46,11,15,8,8,white); spike(0,45,17,9,-12,7,white); mouth=false; }
				capY=91;
			} else if (id==='queen') {
				sides(function (s) { oval(s*20,52,-4,8,18,11,gold); gem(s*21,49,9,cyan); });
				oval(0,68,9,20,8,10,gold); crown(76); capY=86;
			} else if (id==='pirate') {
				solid(0,66,0,ink,[[0,24,20],[7,32,18],[17,14,13],[19,8,10]]);
				band(0,67,0,25,2,21,paint);
				box(0,76,16,4,4,3,white,.8);
				oval(-9,56,19,8,7,3,ink);
				box(-4,60,19,15,1,1,ink,.37);
				capY=84;
			} else if (id==='jester') {
				sides(function (s) {
					var fabric = s===1 ? paint : red;
					oval(s*10,73,0,14,11,15,fabric);
					spike(s*16,79,0,9,18,8,fabric,-s*1.97);
					oval(s*32,71,0,4,4,4,gold);
				});
				oval(0,52,20,4,4,4,red); capY=83;
			} else if (id==='chef') {
				band(0,72,0,24,6,20,white);
				for (var m=-1; m<=1; m++) oval(m*14,82-Math.abs(m)*3,0,13,11,17,white);
				capY=93;
			} else if (id==='boxer') {
				band(0,66,0,24,4,21,paint); box(0,66,20,3,3,1,white);
			} else if (id==='dj') {
				sides(function (s) { oval(s*23,57,0,6,11,10,paint); oval(s*27,57,0,3,7,7,cyan); });
				box(0,57,18,19,5,3,ink); eyeColor=cyan; eyeZ=22;
			} else {
				capY=81;
				oval(0,73,0,24,10,21,paint);
				if (id==='skater') {
					band(0,67,12,21,2,18,paint);
					box(0,73,19,4,4,2,white,.78);
				} else {
					band(0,68,0,30,2,24,paint);
					band(0,72,0,24,2,21,dark);
					if (id==='bard') {
						oval(19,79,0,4,14,3,red,-.62);
					}
					if (id==='cowboy') sides(function (s) { oval(s*25,71,0,10,2,18,paint,s*.52); });
					gem(0,72,20,gold);
				}
			}
		} else if (metal || id==='glitch') {
			cheeks=mouth=false;
			eyeColor=cyan;
			if (id==='golem') {
				box(0,57,0,22,16,16,paint);
				box(0,54,16,18,6,1,ink); eyeColor=gold;
				sides(function (s) { box(s*12,62,17,10,4,4,dark,s*.2); });
				box(0,48,17,5,6,4,dark); eyeZ=18;
			} else if (is('tv robot glitch')) {
				box(0,56,0,22,16,15,paint);
				box(0,56,15,19,13,2,navy);
				box(0,56,17,17,11,1,ink);
				eyeZ=19; eyeX=8;
				box(0,49,19,3.5,1,1,cyan);
				if (id==='tv') {
					sides(function (s) { antenna(s,steel); });
					eyeX=6;
					box(15,56,19,3,10,1,dark);
					gem(15,61,20,gold); gem(15,52,20,red);
				}
				if (id==='robot') {
					band(0,75,0,1.8,6,1.8,ink); oval(0,81,0,4,4,4,gold);
					sides(function (s) { box(s*24,56,0,3,7,7,dark); });
				}
				if (id==='glitch') {
					box(-17,68,16,10,2,3,pink); box(20,49,16,8,2,3,cyan);
					box(8,75,0,7,3,8,dark); eyeColor=lime;
				}
			} else {
				oval(0,58,0,24,20,21,id==='astro' || id==='knight' ? white : paint,0,10);
				oval(0,57,12,22,14,11,dark);
				oval(0,57,15,20,12,10,ink);
				eyeZ=24; eyeX=8;
				oval(-8,65,22,6,1.5,1.2,blue,.24);
				sides(function (s) { oval(s*23,56,0,4,8,8,dark); });
				capY=78;
				if (id==='knight') {
					oval(0,80,-4,5,10,17,paint);
					band(0,64,0,25,2,23,steel);
					band(0,48,3,23,5,24,steel);
					for (var v=-1; v<=1; v++) box(v*5,48,25,1,3,1,navy);
					capY=89;
				}
				if (id==='mecha') {
					sides(function (s) { spike(s*4,66,18,5,25,4,gold,-s*.82); });
					box(0,49,23,4,5,4,red); eyeColor=gold;
				}
				if (id==='pilot') {
					sides(function (s) { oval(s*10,68,18,10,6,4,brown); oval(s*10,68,21,8,4,3,cyan); });
				}
				if (id==='diver') {
					oval(0,46,23,7,5,5,steel);
					band(23,64,7,3,15,3,ink);
					band(23,77,7,4,4,4,red);
				}
				if (id==='racer') {
					box(0,78,0,4,1,12,white); box(0,45,21,13,3,3,white);
					band(0,64,5,25,2.5,22,paint); eyeColor=gold;
				}
			}
		} else if (is('toast melon burger sushi cake donut pepper dumpling')) {
			eyeZ=19;
			if (id==='toast') {
				box(0,55,0,19,17,11,dark); oval(0,70,0,24,10,13,dark);
				box(0,55,10,16,15,2,light); oval(0,69,11,20,8,2,light);
				eyeZ=13; capY=79;
			} else if (id==='melon') {
				band(0,44,0,25,5,18,green);
				band(0,48,0,24,2,18,white);
				solid(0,49,0,paint,[[0,24,18],[26,5,12]]);
				eyeY=56; eyeX=8; eyeZ=17; mouth=false;
				sides(function (s) { oval(s*5,66,14,1,2,1,ink); });
			} else if (id==='burger' || id==='cake') {
				var bun = id==='burger', layer = bun ? brown : white;
				band(0,55,0,24,13,21,paint);
				band(0,62,0,25,3,22,layer);
				band(0,66,0,26,2,22,bun ? lime : pink);
				oval(0,70,0,25,7,22,bun ? paint : white);
				eyeY=53; eyeZ=20; mouth=false;
				if (bun) for (var q=-1; q<=1; q++) oval(q*10,75,11,2,1,1.5,white);
				else { oval(0,81,0,6,6,6,red); capY=87; }
			} else if (id==='sushi') {
				oval(0,55,0,24,15,19,white);
				box(0,69,0,24,4,18,paint);
				box(0,74,0,6,1,18,ink);
				sides(function (s) { box(s*13,73,0,2,1,16,pink); });
			} else if (id==='donut') {
				for (var u=0; u<12; u++) {
					var a=u*pi/6;
					oval(sin(a)*17,58+cos(a)*15,0,9,9,10,brown,0,6);
					oval(sin(a)*17,58+cos(a)*15,6,9,9,7,paint,0,6);
					if (u%2===0) box(sin(a)*16,58+cos(a)*16,13,2,1,1,u%4 ? cyan : gold,a);
				}
				eyeX=16; eyeZ=13; mouth=cheeks=false; capY=82;
			} else {
				oval(0,56,0,22,16,19,paint);
				if (id==='pepper') { leaf(1,74); leaf(-1,74); capY=81; }
				else for (var l=-2; l<=2; l++) oval(l*7,68-Math.abs(l)*2,0,5,8,10,light,-l*.3);
			}

		} else {
			var fur = id==='panda' || id==='ghost' ? white : id==='ufo' ? lime : paint;
			oval(0,56,0,24,17,20,fur,0,10);
			if (is('fox wolf cat bunny panda raccoon bear deer')) {
				sides(function (s) {
					if (id==='bunny') {
						oval(s*13,78,0,7,17,6,fur,-s*.2);
						oval(s*13,79,4,4,12,3,pink,-s*.2);
					} else if (is('panda bear raccoon')) {
						oval(s*18,69,0,10,10,8,id==='panda' ? ink : dark);
						oval(s*19,70,5,6,6,3,id==='panda' ? navy : light);
					} else if (id==='deer') {
						oval(s*21,67,0,5,10,5,paint,-s*.9);
						band(s*11,77,0,2.5,12,2.5,brown,-s*.2);
						band(s*16,80,0,2,6,2,brown,-s*.95);
					} else ear(s,10,id==='cat'?16:20,fur);
					if (id==='panda' || id==='raccoon') {
						oval(s*10,56,14,9,8,5,ink,-s*.38); eyeColor=white; eyeZ=19;
					}
					if (is('fox wolf')) oval(s*12,49,12,11,6,7,white,s*.3);
				});
				if (id==='wolf') {
					sides(function (s) {
						oval(s*18,50,7,10,5,7,light,s*.16);
						oval(s*12,62,15,6,2,2,dark,s*.35);
					});
				}
				if (id==='cat') {
					for (var stripe=-1; stripe<=1; stripe++) oval(stripe*6,68,12,1.8,4,2,dark);
				}
				snout();
			} else if (is('dragon imp bat')) {
				sides(function (s) {
					ear(s,8,id==='bat'?19:12,paint);
					if (id!=='bat') spike(s*9,69,0,5,17,5,gold,-s*.24);
					spike(s*6,50,19,2.8,-6,2,white);
				});
				if (id==='dragon') {
					oval(0,50,19,15,7,10,light);
					sides(function (s) { oval(s*5,53,27,2,1.8,1,dark); });
					mouth=false;
				}
			} else if (is('penguin duck owl phoenix')) {
				sides(function (s) {
					if (id!=='duck') oval(s*9,55,13,11,12,7,white);
					if (id==='owl') oval(s*13,66,9,12,4,5,dark,s*.43);
					if (id==='phoenix') spike(s*6,66,0,9,19,7,orange,-s*.45);
				});
				if (id==='duck') oval(3,74,0,4,7,4,paint,-.5);
				eyeZ=id==='duck'?18:20; beak();
			} else if (id==='shark' || id==='whale') {
				oval(0,48,7,22,8,14,white);
				if (id==='shark') {
					spike(0,70,-2,9,16,6,paint,.3);
					oval(0,48,20,10,4,2,ink);
					sides(function (s) { spike(s*5,51,22,2,-4,2,white); });
				} else {
					sides(function (s) { oval(s*5,78,0,3,10,4,cyan,-s*.61); });
				}
				mouth=false;
			} else if (id==='octopus') {
				oval(0,50,20,7,6,4,light); oval(0,50,24,4,3,1,ink); mouth=false;
			} else if (id==='axolotl') {
				sides(function (s) {
					for (var k=-1;k<=1;k++) oval(s*24,56+k*9,0,11,4,5,dark,s*k*.42);
				});
			} else if (is('frog crab snail')) {
				eyeY=id==='snail' ? 80 : 68; eyeX=13; eyeZ=16;
				sides(function (s) {
					if (id==='snail') band(s*13,72,5,3,9,3,paint);
					oval(s*13,eyeY,6,10,10,10,paint);
					oval(s*13,eyeY,11,7,8,6,white);
				});
				capY=id==='snail' ? 89 : 76;
			} else if (id==='cyclops') {
				eyeX=0; eyeZ=24; oval(0,57,14,14,13,10,white); spike(0,72,0,5,13,5,gold);
			} else if (is('bee alien moth')) {
				sides(function (s) { antenna(s,id==='bee'?ink:light); });
				if (id==='bee') band(0,65,0,22,2.2,17,ink);
				if (id==='alien') { eyeX=10; mouth=false; }
			} else if (is('cactus sprout flower acorn')) {
				if (id==='acorn') {
					oval(0,70,0,24,8,20,brown);
					band(0,80,0,3,6,3,brown,-.4);
				} else if (id==='flower') {
					for (var p=0; p<10; p++) oval(24*sin(p*pi/5),56+21*cos(p*pi/5),-2,10,10,8,paint);
					oval(0,56,9,20,16,13,gold); eyeZ=21;
				} else if (id==='sprout') {
					leaf(1,78); leaf(-1,78);
				} else {
					for (var b=0;b<5;b++) oval(9+5*sin(b*1.257),74+5*cos(b*1.257),3,4,4,4,pink);
					gem(9,74,7,gold);
				}
			} else if (id==='ufo') { antenna(1,red); }
			else if (id==='ghost') { oval(0,48,19,4,4,1,ink); mouth=false; }
			else if (id==='slime') { oval(-9,66,14,6,3,2,white,.36); }
		}
		if (mouth) oval(0,49,eyeZ+1,3.3,1.45,1,ink);
		sides(function (s) {
			if (cheeks) oval(s*14,51,eyeZ-3,3.9,2,1.7,pink,0,6,s*.4);
			if ((id==='pirate' && s===-1) || (!eyeX && s===1)) return;
			var w = id==='alien' || !eyeX ? 5.7 : 3.3;
			var h = id==='alien' || !eyeX ? 7.4 : 5.2;
			oval(s*eyeX,eyeY,eyeZ,w,h,2.5,eyeColor,id==='alien'?s*.34:0,8);
			if (eyeColor===white || eyeColor===ink) oval(s*eyeX-0.6,eyeY+1.8,eyeZ+2.2,1.4,1.65,1,eyeColor===white?ink:0xffffff,0,6);
		});
		if (hat==='crown') crown(capY+1);
		if (hat==='party') {
			spike(0,capY,0,12,19,12,purple);
			band(0,capY+5,0,10,2,10,pink);
			oval(0,capY+19,0,4,4,4,gold);
		}
		if (hat==='cap') {
			oval(0,capY+2,0,16,8,15,red);
			oval(0,capY,12,15,2,13,red);
			gem(0,capY+4,14,white);
		}
		if (hat==='top') {
			band(0,capY+1,0,17,2,14,ink);
			band(0,capY+9,0,11,8,10,ink);
			band(0,capY+5,0,12,2,11,red);
		}
		if (hat==='sprout') { leaf(1,capY+7); leaf(-1,capY+7); }
		if (hat==='bow') {
			sides(function (s) { oval(s*8,capY+4,7,7,7,5,red,s*.42); });
			oval(0,capY+4,10,5,5,5,pink);
		}
		if (hat==='heart') {
			sides(function (s) { oval(s*4,capY+9,0,5,8,5,red,-s*.65); });
		}
		if (hat==='halo') {
			for (var t=0;t<12;t++) oval(sin(t*pi/6)*15,capY+12,cos(t*pi/6)*15,5,2,5,gold,0,5);
		}
		parts.forEach(function (p) { p.screen = new Float32Array(p.vertices.length); });
		return { parts:parts, height:height };
	}

	// The camera looks slightly down onto the street. X goes right, Y up and Z towards the camera.
	// Draw straight into a tiny transparent image so overlapping limbs and details occlude correctly.
	function view(size) {
		var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
		canvas.width = canvas.height = size;
		var image = ctx.createImageData(size,size), data = image.data, depth = new Float32Array(size*size);
		var scale = size/span, bottom = (span-baseline)*scale, center = size/2;
		function triangle(points,i,j,k,color) {
			var x = points[i], y = points[i+1], z = points[i+2];
			var ax = points[j]-x, ay = points[j+1]-y, az = points[j+2]-z;
			var bx = points[k]-x, by = points[k+1]-y, bz = points[k+2]-z;
			var nz = ax*by-ay*bx;
			if (nz < 0.001) return;
			var x0 = Math.max(0,Math.ceil(Math.min(x,points[j],points[k]))), x1 = Math.min(size-1,Math.floor(Math.max(x,points[j],points[k])));
			var y0 = Math.max(0,Math.ceil(Math.min(y,points[j+1],points[k+1]))), y1 = Math.min(size-1,Math.floor(Math.max(y,points[j+1],points[k+1])));
			if (x0>x1 || y0>y1) return;
			var nx = ay*bz-az*by, ny = az*bx-ax*bz;
			var inv = 1/Math.sqrt(nx*nx+ny*ny+nz*nz);
			var diffuse = (-.45*nx + .68*ny + .58*nz)*inv;
			var value = .69 + .48*diffuse + .07*(1-nz*inv);
			var shine = Math.max(0,(ny*.44-nx*.27+nz*.856)*inv-.91)*375;
			var r = (color>>16)*value+shine, g = ((color>>8)&255)*value+shine;
			var b = (color&255)*value+shine+Math.max(0,1-value)*32;
			var row,col,index,u,v,d,off;
			for (row=y0; row<=y1; row++) {
				u = (x0-x)*by - (row-y)*bx;
				v = (row-y)*ax - (x0-x)*ay;
				index = (size-1-row)*size+x0;
				for (col=x0; col<=x1; col++, index++, u+=by, v-=ay) {
					if (u<-.0001 || v<-.0001 || u+v>nz+.0001) continue;
					d = z + (u*az+v*bz)/nz;
					if (d <= depth[index]) continue;
					depth[index] = d; off=index*4;
					data[off]=r; data[off+1]=g; data[off+2]=b; data[off+3]=255;
				}
			}
		}
		function draw(mesh,pose,time,yaw,flip) {
			var sf=sin(flip || 0), cf=cos(flip || 0);
			var sx = sin(.12), cx = cos(.12), sy = sin(yaw), cy = cos(yaw);
			var walking = pose==='walk', dancing = pose==='dance', jump = pose==='jump', wave = pose==='wave';
			var beat = sin(time*8), stride = walking ? sin(time*9) : dancing ? beat : 0;
			var bob = Math.abs(stride)*2 + (walking || dancing || jump ? 0 : 1.25*sin(time*3));
			var sway = dancing ? beat*.18 : stride*.04;
			data.fill(0); depth.fill(-1e5);
			mesh.parts.forEach(function (p) {
				var roll=0,pitch=0,turn=0,lift=bob,offset=0,s=p.side;
				if (p.name==='head') {
					roll = sway + (wave ? .12 : .035*sin(time*2.5));
					turn = dancing ? .46*cos(time*8) : .09*sin(time*2);
					if (pose==='pose') { turn=-.34; roll=.16; }
					pitch = jump ? -.2 : dancing ? .15*beat : -.045;
					offset = -sway*20;
				} else if (p.name==='arm') {
					var up = wave && s===1;
					roll = s*(jump ? 1.65 : up ? 2.03+beat*.4 : dancing ? 1.12+s*beat : .07*sin(time*3));
					pitch = pose==='hug' ? -1.5 : walking ? s*stride*.7 : -.12;
					if (pose==='hug') roll = -s*.52;
					if (pose==='pose') { roll = s*(s===-1 ? 2.14 : .85); pitch=-.22; }
				} else if (p.name==='leg') {
					pitch = jump ? s*.8 : -s*stride*.78;
					roll = jump ? s*.39 : dancing ? s*.24 : 0;
					lift = jump ? 1 : Math.max(0,s*stride)*4;
				} else if (p.name==='tail') turn = sin(time*4)*.35;
				else if (p.name==='wing') turn = s*(.3+sin(time*9)*.46);
				else roll = sway;
				var sr=sin(roll),cr=cos(roll),st=sin(turn),ct=cos(turn),sp=sin(pitch),cp=cos(pitch);
				var vertices=p.vertices, screen=p.screen, faces=p.faces, i,x,y,z,a,b;
				for (i=0; i<vertices.length; i+=3) {
					x=vertices[i]; y=vertices[i+1]; z=vertices[i+2];
					a=y*cp-z*sp; z=y*sp+z*cp;
					b=x*cr-a*sr; y=x*sr+a*cr+p.y+lift;
					x=b*ct+z*st+p.x+offset; z=z*ct-b*st+p.z;
					if (flip) {
						a=y-49;
						y=49+a*cf-z*sf;
						z=z*cf+a*sf;
					}
					a=x*cy+z*sy; b=z*cy-x*sy;
					screen[i]=center+a*scale;
					screen[i+1]=bottom+(y*cx-b*sx)*scale;
					screen[i+2]=(b*cx+y*sx)*scale;
				}
				for (i=0; i<faces.length; i+=4) triangle(screen,faces[i],faces[i+1],faces[i+2],faces[i+3]);
			});
			ctx.putImageData(image,0,0);
			return canvas;
		}
		return { draw:draw, canvas:canvas };
	}
	window.SSNPoly64 = { model:model, view:view, span:span, baseline:baseline };
})();
