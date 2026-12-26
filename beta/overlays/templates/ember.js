/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";

	function layout() {
		// The space in front of the snout holds the entire flame, even on a mirrored source.
		return { width: 450, height: 312, unit: 450, baseline: 292, scene: "peek", live: "sneeze" };
	}
	SSO.cornerPet({
		id: "ember",
		name: "Ember the little dragon",
		category: "pets",
		description: "A tiny dragon naps around a glowing crystal. Wake Ember with OBS or a donation for a stretch and a fiery little sneeze.",
		size: [240, 166],
		fields: [
			{ key: "scales", label: "Scales", type: "select", group: "Dragon", default: "emerald",
				options: [["emerald", "Emerald"], ["midnight", "Midnight blue"], ["lavender", "Lavender"]] },
			{ key: "crystal", label: "Crystal", type: "select", group: "Dragon", default: "amber",
				options: [["amber", "Sunstone"], ["ice", "Ice blue"], ["rose", "Rose quartz"]] },
			{ key: "size", label: "Dragon width", type: "range", group: "Dragon", default: 240, min: 120, max: 640, step: 2 },
			{ key: "corner", label: "Corner on larger canvases", type: "select", group: "Dragon", default: "br",
				options: [["br", "Bottom right"], ["bl", "Bottom left"], ["tr", "Top right"], ["tl", "Top left"]] },
			{ key: "smoke", label: "Wisps while sleeping", type: "bool", group: "Dragon", default: true },
			{ key: "sleepy", label: "Nap between events", type: "bool", group: "Dragon", default: true }
		],
		presets: [
			{ name: "Ember and the sunstone", tags: ["cute", "cozy", "fantasy"], values: {} },
			{ name: "Midnight frost", tags: ["cute", "winter", "fantasy"], values: { scales: "midnight", crystal: "ice" } },
			{ name: "Lavender dream", tags: ["cute", "fantasy"], values: { scales: "lavender", crystal: "rose" } }
		]
	}, layout, paint);

	function paint(c, brush) {
		var { g, bake, shade, radial, path, oval, bloom, sides, pulse, smooth, blink } = brush;
		var blue = c.scales === "midnight", lilac = c.scales === "lavender";
		var ice = c.crystal === "ice", rose = c.crystal === "rose";
		var skin = blue ? ["#90dafa","#4c81d2","#364895","#292961","#171936"] :
			lilac ? ["#ffe1fe","#cf9afa","#9453ca","#543894","#291944"] :
			["#baffd0","#53d9ac","#20a28b","#126067","#0b3148"];
		var ink = blue ? "#110f29" : lilac ? "#261535" : "#0e2134";
		var belly = blue ? ["#fffde3","#cce9ff","#899dda","#534f95"] :
			lilac ? ["#fffdee","#ffdfc8","#f291aa","#94498b"] : ["#fffccd","#ffe89a","#f6ac53","#ae5351"];
		var wing = blue ? ["#dafdff","#61efee","#3695d4","#524598"] :
			lilac ? ["#fff7c9","#ffb594","#f477b1","#9845ad"] : ["#fff3a4","#ffbb53","#ff7855","#b33d68"];
		var gem = ice ? ["#edffff","#7dffff","#1ddfff","#1684ee","#3733ac"] :
			rose ? ["#fff6ea","#ffccdf","#ff749e","#e42b84","#9823ab"] : ["#ffffc8","#ffe765","#ffab22","#fb5e17","#bf2149"];
		var horn = ["#fffbd7","#ffe395","#df9152","#97465c"], rim = "#b8faff";
		var iris = blue ? ["#402768","#b66fff","#f8aeff"] : lilac ? ["#143460","#36d3dc","#b6ffef"] : ["#802937","#ed8223","#ffed65"];

		// Shape details are painted once. Clipped light passes on the moving parts use the same
		// crystal position and intensity, including the little reflection in each eye.
		function scaleMark(ctx, x, y, size, tilt, color) {
			ctx.save();
			ctx.translate(x,y); ctx.rotate(tilt); ctx.scale(size,size);
			path("M-1 0 Q-.9 -1 .2 -.85 Q1 -.67 1 -.38 Q.45 .96 0 1 Q-.91 .6 -1 0",color);
			path("M-.8 -.16 Q-.41 -.84 .53 -.54",null,"#ffffff66",.2);
			ctx.restore();
		}
		function cluster(ctx, x, y, size, angle) {
			ctx.save(); ctx.translate(x,y); ctx.rotate(angle); ctx.scale(size,size);
			scaleMark(ctx,0,0,7,.1,skin[1]);
			scaleMark(ctx,12,-2,4.6,.18,skin[0]+"8c");
			scaleMark(ctx,7,9,4.6,.06,skin[3]+"88");
			scaleMark(ctx,-7,9,3.6,.23,skin[0]+"82");
			ctx.restore();
		}
		function shine(x, y, radius, color) {
			g.save(); g.translate(x,y); g.scale(radius,radius);
			path("M0 -1 C.11 -.24 .19 -.14 .76 0 Q.1 .07 0 1 Q-.07 .12 -.76 0 Q-.1 -.12 0 -1",color);
			g.restore();
		}
		var bellyShape = "M-55 -65 Q-16 -133 62 -148 C120 -162 174 -137 187 -83 Q198 -46 160 -24 Q96 -7 -2 -24Z";
		var torso = bake(-63,-169,268,164,function (g) {
			var body = path(bellyShape,radial(119,-148,128,skin),ink,4);
			g.clip(body);
			path(bellyShape,null,shade(60,-153,80,-27,[rim+"cf",skin[0]+"20",skin[4]]),9);
			oval(16,-76,77,69,shade(0,-132,58,-31,belly),-.25);
			for (var j=0; j<4; j++) {
				g.save(); g.translate(1,-105+j*20);
				path("M-43 1 Q10 24 77 -19 Q52 7 0 14Z",belly[3]+"9c");
				path("M-20 13 Q30 20 72 -10",null,belly[0]+"8d",2.6);
				g.restore();
			}
			cluster(g,145,-102,1.1,.4); cluster(g,162,-80,.67,-.15);
			bloom(27,-114,80,64,ink+"cc");
			bloom(129,-67,66,54,ink+"8c");
			path("M118 -144 Q177 -137 187 -78",null,rim+"cb",3);
		});
		var bellyClip = new Path2D(bellyShape);
		var haunch = bake(-51,-61,104,112,function (g) {
			oval(1,-7,47,43,ink);
			oval(1,-7,44,40,radial(9,-49,79,skin));
			cluster(g,22,-17,.92,.61);
			path("M10 -46 Q38 -43 44 -15",null,rim+"be",2.8);
		});

		// The wrist lifts first. The three flexible ribs fan out behind it.
		function drawWing(fan, light, far) {
			g.save();
			g.translate(far ? 41 : 60,far ? -116 : -111);
			g.rotate((far ? -.6 : .1) - fan*(far ? .14 : .19));
			var size = far ? .88 : 1;
			g.scale(size*(.89+.072*fan),size*(.79+.24*fan));
			var wrist = 67 + fan*9, top = -89 - fan*35, end = -24 - fan*66;
			var elbow = 117 - 12*fan, mid = -7 - 37*fan;
			var tip = "143 "+end, outer = elbow+" "+mid, inner = "76 "+(20-25*fan);
			var bow = "M0 0 Q8 "+(top+11)+" "+wrist+" "+top+" Q112 "+(top-9)+" "+tip;
			var web = bow+" Q118 "+(end-8)+" "+outer+" Q91 "+(mid-20)+" "+inner+
				" Q58 -4 39 14 Q24 -4 0 0Z";
			var shape = path(web,shade(100,top,64,5,[wing[0]+"f2",wing[1]+"c3",wing[2]+"a6",wing[3]+"d0"]),ink,3.4);
			g.save();
			g.clip(shape);
			path(web,null,shade(33,top,70,8,[wing[0],wing[3]+"5f",wing[1]]),8);
			bloom(47,-21,95,81,gem[1]+"8c");
			g.globalAlpha = light;
			bloom(23,-27,87,101,gem[0]);
			for (var i=0; i<11; i++) {
				var x = 46 + 7*i, y = top + (x-wrist)*.33 + 17 + (i*13)%27;
				oval(x,y,i%3===0 ? 1.8 : 1,1.4,wing[0]);
			}
			g.restore();
			function rib(d, w) {
				path(d,null,skin[4],w+2.8);
				path(d,null,skin[1],w);
				path(d,null,rim+"92",w*.38);
			}
			var start = "M"+wrist+" "+top;
			rib(start+" Q100 "+(top+28)+" "+outer,2.9);
			rib(start+" Q73 "+(top+11)+" "+inner,3.1);
			rib(start+" Q27 -51 39 14",3.3);
			rib(bow,7.5);
			g.translate(wrist,top);
			path("M-10 3 Q-6 -9 4 -18 Q9 -19 8 -14 L6 2 Q1 8 -10 3",shade(1,-17,1,7,horn),ink,2.8);
			g.restore();
		}

		// Flex the front of the coil while its base stays planted against the haunch.
		function tail(curl, light) {
			var y = -50 - curl*14, x = 73 + curl*6;
			var d = "M154 -112 C212 -103 223 -37 163 -12 C121 2 73 -5 "+(x-6)+" "+y+
				" L"+(x+10)+" "+(y-6)+" C90 -25 141 -31 151 -58 Q165 -78 154 -112";
			var shape = path(d,shade(140,-108,141,-8,[skin[2],skin[1],skin[2],skin[1],skin[2],skin[3]]));
			g.save(); g.clip(shape);
			bloom(198,-71,48,60,skin[0]+"ce");
			path("M70 -39 C106 -13 173 -9 200 -70 Q174 5 70 -8",shade(161,-47,146,-5,[skin[3],belly[2],belly[3]]));
			for (var j=0; j<4; j++) path("M"+(123+14*j)+" "+(-14-j*j*1.8)+" l4 12",null,ink+"60",2);
			path("M170 -107 Q217 -66 178 -29 Q155 -10 123 -9",null,rim+"ad",3);
			cluster(g,180,-68,.8,-.48); cluster(g,146,-30,.7,.8);
			bloom(105,-56,52,44,ink+"ac");
			g.restore();
			path(d,null,shade(160,-113,161,-70,[ink+"00",ink+"ae",ink]),3.4);
			g.save();
			g.translate(x,y); g.rotate(.15+.25*curl);
			path("M0 6 Q-18 10 -17 -6 Q-16 -22 -24 -37 Q-16 -26 4 -24 C22 -21 23 1 10 3 Q9 -4 5 -7 Q1 -2 0 6",
				shade(-14,-35,0,6,[belly[0],wing[1],wing[2],wing[3]]),ink,3.3);
			path("M-17 -27 Q-8 -23 5 -19 Q-7 -20 1 -10Z",wing[0]+"d7");
			g.globalAlpha = light;
			bloom(-8,-17,21,23,gem[1]+"a2");
			g.restore();
		}
		var forelegs = bake(-113,-133,180,119,function (g) {
			sides(function (s) {
				g.translate(-26*s,0);
				var leg = path("M14 -119 C49 -108 76 -82 73 -50 Q73 -30 58 -28 L26 -45 Q29 -64 14 -71",
					radial(65,-89,54,skin),ink,3.6);
				g.clip(leg);
				bloom(37,-95,58,49,ink+"cb");
				cluster(g,59,-63,.71,.1);
				path("M25 -115 Q78 -92 69 -48",null,rim+"a5",2.4);
				bloom(44,-41,37,32,gem[2]+"d1");
			});
		});
		var toe = bake(-32,-32,66,67,function (g) {
			path("M-28 3 Q-30 -24 -3 -25 Q26 -25 29 2 Q32 17 18 18 Q12 25 3 21 Q-7 25 -15 19 Q-29 20 -28 3",
				radial(-3,-28,57,skin),ink,3.4);
			path("M-25 -5 Q-17 -23 1 -23",null,rim+"b6",2.4);
			for (var i=-1; i<=1; i++) {
				g.save(); g.translate(i*16,7-Math.abs(i)*3); g.rotate(-i*.17);
				oval(0,0,10,12,shade(0,-13,0,12,[skin[2],skin[1],skin[2],skin[4]]));
				path("M-6 5 Q0 -1 6 4 Q7 12 1 17 Q-4 15 -6 5",shade(2,3,-3,17,horn),skin[4],1.6);
				path("M-3 5 L-2 10",null,"#fffddc",2);
				g.restore();
			}
		});
		var jewel = bake(-53,-49,106,99,function (g) {
			var shape = path("M-47 -5 L-28 -34 L0 -42 L29 -34 L47 -5 L32 24 L1 42 L-31 25Z",
				radial(-11,-12,55,gem),ink,3.6);
			g.clip(shape);
			path("M-47 -5 L-18 -12 L-28 -34Z M20 16 L47 -5 L32 24Z",gem[3]);
			path("M-28 -34 L0 -42 L-18 -12Z M19 -13 L47 -5 L29 -34Z",gem[1]);
			path("M0 -42 L29 -34 L19 -13Z M-47 -5 L-18 -12 L-20 15Z M20 16 L1 42 L32 24Z",gem[4]+"c4");
			path("M0 -42 L19 -13 L-18 -12Z M-31 25 L1 42 L-20 15Z M20 16 L19 -13 L47 -5Z",gem[2]);
			path("M-47 -5 L-31 25 L-20 15Z M-20 15 L1 42 L20 16Z",gem[3]+"bb");
			path("M0 -42 L-18 -12 L-20 15 L1 42 L20 16 L19 -13Z M-47 -5 L-18 -12 L19 -13 L47 -5 M-31 25 L-20 15 L20 16 L32 24",null,gem[0]+"bb",1.65);
			path("M-18 -12 L0 -10 L-20 15Z M-26 -32 L-6 -37 L-19 -16Z",gem[0]);
			path("M-46 -4 L-27 -32 L0 -40 L28 -33",null,gem[0],3);
			path("M-26 -16 L-23 -25 L-6 -28 L-7 -23Z", "#ffffffdd");
		});
		function crystal(power, magic) {
			g.save(); g.translate(-26,-44);
			bloom(0,34,97,26,gem[2]+"4a");
			jewel();
			g.globalCompositeOperation = "screen";
			g.globalAlpha = power;
			bloom(1,1,75,60,gem[2]+"bc");
			bloom(0,2,28,29,gem[0]);
			shine(2,1,9+8*power,gem[0]);
			shine(25,-27,3+magic*10,"#ffffff");
			shine(-21,14,magic*9,gem[0]);
			g.restore();
		}

		// Ivory horns and leaf-like ear fins sit behind the skull.
		var hornArt = bake(-32,-67,89,102,function (g) {
			var shape = path("M-27 0 C-19 -22 21 -26 45 -59 Q49 -64 50 -56 Q49 -13 14 19 Q-8 22 -27 0",
				shade(12,-46,33,-4,horn),ink,3.5);
			g.clip(shape);
			path("M-15 -4 Q15 -22 48 -59 Q24 -7 3 5Z",horn[0]+"96");
			path("M-12 -21 Q10 -21 18 13 M12 -34 Q30 -22 32 -6 M32 -49 Q41 -38 43 -29",null,horn[3]+"82",2.5);
			path("M-14 -18 Q6 -21 16 7 M11 -31 Q26 -24 29 -10 M30 -48 Q39 -41 40 -30",null,horn[0]+"d3",2.5);
			bloom(9,9,35,21,ink+"a1");
		});
		var fin = bake(-15,-46,76,76,function () {
			path("M-10 -15 Q21 -22 51 -38 Q53 -20 36 -8 L47 -9 Q43 9 21 9 L28 15 Q10 26 -5 16",
				shade(18,-39,11,19,skin),ink,3.2);
			path("M-4 -8 Q21 -13 42 -29 Q33 -8 17 -6 L30 -5 Q21 3 6 6",shade(25,-23,13,6,wing));
			path("M-6 -16 Q28 -26 46 -34",null,rim+"9e",2.5);
		});
		var face = "M-98 2 C-99 -47 -63 -76 -13 -76 C54 -80 93 -52 94 -6 Q101 12 93 27 Q84 47 49 54 Q27 65 -13 64 Q-77 61 -92 32 Q-102 19 -98 2Z";
		var faceClip = new Path2D(face);
		var head = bake(-107,-101,214,177,function (g) {
			// Small plates along the crown, with one lighter scale on the forehead.
			path("M-24 -60 Q-28 -80 -11 -90 Q-3 -94 1 -68 Q16 -91 27 -86 L24 -60Z",
				shade(-3,-90,-2,-64,wing),ink,3.1);
			var shape = path(face,radial(-43,-79,186,skin),ink,4);
			g.clip(shape);
			path(face,null,shade(-96,3,83,-17,[skin[0]+"64",skin[0]+"48",skin[3]+"15",rim+"62"]),8);
			bloom(76,-39,31,61,rim+"61");
			bloom(-37,-67,62,31,skin[0]+"b6");
			path("M38 -65 Q74 -51 82 -28",null,rim+"b6",2.6);
			path("M-98 4 Q-93 28 -64 29 Q-18 39 16 37 Q57 39 91 22 Q79 67 -22 73 Q-91 63 -98 4",
				shade(24,29,33,65,[skin[1]+"00",skin[1]+"75",skin[3]]));
			cluster(g,67,-24,.85,.35); cluster(g,-78,-27,.52,-.5);
			scaleMark(g,-24,-48,9.3,-.06,skin[1]+"ee");
			scaleMark(g,-7,-57,6,.23,skin[0]+"a8");
			scaleMark(g,-39,-55,5.4,-.34,skin[0]+"b4");
			path("M-82 -26 Q-67 -42 -47 -31 Q-68 -31 -82 -26 M6 -31 Q31 -46 48 -29 Q28 -34 6 -31",skin[0]+"ce");
			bloom(-72,21,26,19,"#fe7880aa"); bloom(60,25,28,18,"#ff7484bd");
			for (var j=0; j<3; j++) {
				oval(54+j*8,22+(j%2)*5,2.1,2.2,belly[0]+"e3");
				oval(-86+j*6,20+(j%2)*5,1.6,1.6,belly[0]+"bd");
			}
			bloom(-24,40,77,29,ink+"c6");
		});
		var eyeArt = bake(-28,-29,56,60,function (g) {
			oval(0,0,24.4,26,ink);
			oval(0,1,21.9,23.5,shade(0,-16,0,24,[ink,iris[0],iris[1],iris[2]]));
			for (var j=0; j<34; j++) {
				g.rotate(Math.PI/17);
				oval(0,20,.62,1.3+j%3,j%2 ? "#ffffff4c" : ink+"64");
			}
			path("M-15 14 Q-1 28 14 14",null,"#fff8d79c",1.8);
		});
		function eye(x, y, openness, gazeX, gazeY, light, squint) {
			g.save(); g.translate(x,y);
			if (x<0) g.scale(.86,.94);
			var base = 6 - squint*9, arc = base + 12 - 21*squint - 56*openness;
			if (openness > .01) {
				g.save();
				g.beginPath(); g.moveTo(-27,base);
				g.bezierCurveTo(-17,arc,17,arc,27,base);
				g.bezierCurveTo(17,arc+89*openness,-17,arc+89*openness,-27,base);
				g.clip(); eyeArt();
				oval(gazeX,gazeY-2,16,18.7,radial(-5,-13,29,["#493151","#110f22","#241429"]));
				g.globalAlpha = smooth((openness-.15)/.28);
				oval(-3,-12,18,9,shade(-6,-22,1,-3,["#e3feff91","#e3feff00"]),-.22);
				oval(-7+gazeX*.22,-9+gazeY*.24,6.4,6.7,"#fffef7");
				oval(3+gazeX*.22,-15,2.5,2.5,"white");
				g.globalAlpha *= light;
				g.translate(x<0 ? 9 : -7,13);
				bloom(0,1,17,12,gem[1]);
				path("M-4 -1 L0 -4 L4 -1 L0 4Z",gem[0]);
				g.restore();
			}
			if (openness < .99) {
				g.globalAlpha = 1-smooth((openness-.68)/.31);
				g.beginPath(); g.moveTo(-22,base); g.bezierCurveTo(-12,arc,12,arc,22,base);
				g.lineWidth = 6; g.strokeStyle = ink; g.stroke();
			}
			g.restore();
		}

		var nose = bake(-54,-27,108,62,function (g) {
			var shape = path("M-48 2 Q-51 -13 -31 -14 Q-18 -23 -1 -15 Q9 -20 23 -14 Q44 -13 47 1 Q48 21 20 26 Q-12 32 -35 21 Q-47 16 -48 2",
				shade(0,-20,0,32,[skin[1],belly[0],belly[1],belly[2]]),shade(0,-18,0,10,[skin[2]+"2e",skin[4]+"c9",skin[4]]),2.8);
			g.clip(shape);
			bloom(-36,-11,23,24,belly[0]);
			bloom(27,-4,24,17,"#ff857d78");
			path("M-43 -5 Q-38 -12 -29 -11 M-18 -15 Q-9 -17 -3 -14",null,"#ffffffa8",2.6);
			oval(-28,-3,3.1,5.2,ink,.65);
			oval(-3,-3,3.6,5.4,ink,-.61);
			oval(-29,-6,1.1,1,"#ffffff92"); oval(-4,-6,1,1,"#ffffff92");
		});
		function snout(jaw, light, fire) {
			nose();
			g.save();
			g.globalCompositeOperation = "screen";
			g.globalAlpha = light;
			bloom(8,17,40,14,gem[1]);
			g.globalAlpha = fire;
			bloom(-28,9,38,23,"#ff8c32");
			g.restore();
			g.beginPath(); g.moveTo(-40,6);
			g.bezierCurveTo(-34,10-jaw*12,-15,18-jaw*7,18,7);
			g.bezierCurveTo(-12,18+jaw*4,-27,12+jaw*18,-40,6);
			g.fillStyle = ink; g.fill(); g.lineWidth = 2.6; g.strokeStyle = ink; g.stroke();
			if (jaw > .1) oval(-22,13+jaw*2,7,jaw*3,"#fb8791");
			path("M4 11 Q7 20 10 18 L12 9Z","#fffcef",skin[4],1.3);
		}

		// Advect a small puff out from the actual mouth position, leaving a few embers behind.
		function sneeze(t) {
			if (t<=0 || t>=1.26) return;
			var grow = smooth(t/.21), drift = smooth((t-.31)/.34);
			var heat = smooth(t/.07)*smooth((.65-t)/.23);
			g.save();
			g.rotate(.15);
			if (heat>0) {
				g.save();
				g.translate(-73*drift,-2*drift);
				g.scale(grow*(1-.94*drift),grow*(1-.91*drift));
				g.globalAlpha = heat;
				bloom(-45,0,60,45,"#ff712e9c");
				g.rotate(.053*Math.sin(t*19));
				path("M7 -4 Q-22 -6 -33 -19 Q-50 -39 -76 -31 Q-63 -26 -62 -20 Q-72 -24 -88 -18 Q-77 -14 -80 -9 Q-95 8 -69 19 Q-73 23 -80 24 Q-55 34 -36 15 Q-24 5 7 5Z",
					radial(-37,-2,49,["#fffefe","#ffed79","#ff9328","#ff431a"]),"#e43d20",2.1);
				path("M4 0 Q-18 -5 -41 -20 L-36 -11 Q-48 -22 -65 -17 Q-55 -15 -55 -10 Q-74 -5 -70 5 Q-61 19 -40 10 Q-48 17 -56 19 Q-31 18 -24 7Z",
					shade(-52,-21,-46,16,["#ffbd1a","#fff87c","#ffb312"]));
				path("M0 0 Q-19 -4 -28 -10 L-26 -5 Q-37 -12 -53 -6 Q-41 -5 -45 2 L-54 6 Q-40 13 -25 5 L-31 9Z","#fffed8");
				g.restore();
			}
			for (var j=0; j<8; j++) {
				var q = (t-.08-j*.037)/.84;
				if (q<=0 || q>=1) continue;
				g.save();
				g.translate(-21-(42+(j*11)%32)*Math.sqrt(q),Math.sin(4*j)*q*39-32*q*q);
				g.globalAlpha = Math.sin(Math.PI*q);
				bloom(0,0,9,9,"#ff5500c0");
				shine(0,0,3+j%4,"#ffec73");
				g.restore();
			}
			g.restore();
		}

		function smoke(t, strength) {
			if (t<=0 || t>=1) return;
			g.save();
			// The first curl rises into the second. Each fades into a wider, cooler plume.
			for (var i=0; i<42; i++) {
				var p = t*1.63 - i*.015;
				if (p<=0 || p>=1) continue;
				var drift = smooth(p/.38);
				var x = -78*(1-Math.pow(1-p,5)) + drift*10*Math.sin(p*16-t*3);
				var y = -83*p*p - 6*p + 5*drift*Math.cos(p*16-t*3);
				g.globalAlpha = strength*Math.sin(Math.PI*Math.sqrt(p)) * (1-i/42) * .19;
				bloom(x,y,6+18*p,5+13*p,"#c7d6ff");
				bloom(x+3*p,y,3+6*p,3+3*p,"#fff5de");
			}
			g.restore();
		}

		return function (t, action, u, up, open) {
			var breath = Math.sin(t*1.62), inhale = 0, squash = 0, recoil = 0, fan = 0;
			var blinkHappy = 0, fire = 0, flare = 0, look = 0, jaw = 0, turn = 0;
			var puff = -1, curl = 0;
			if (action) {
				turn = pulse(u,.16,.59,1.32);
				open *= 1-blink(u-.44)-blink(u-2.82);
				if (action === "sneeze") {
					fan = pulse(u,.25,1.04,1.88) + .46*pulse(u,1.83,2.16,2.84);
					inhale = pulse(u,.48,1.47,1.73);
					squash = pulse(u,1.44,1.7,1.94);
					recoil = pulse(u,1.67,1.96,2.43);
					blinkHappy = smooth((u-1.29)/.17)*smooth((2.4-u)/.2);
					puff = u-1.62;
					fire = pulse(u,1.51,1.79,2.34);
					jaw = pulse(u,1.6,1.76,2.47);
					look = -pulse(u,1.9,2.23,2.85);
				} else if (action === "stretch") {
					fan = pulse(u,.26,1.42,2.67);
					inhale = .61*fan;
					blinkHappy = smooth((u-.75)/.27)*smooth((2.34-u)/.34);
					jaw = .85*pulse(u,.67,1.59,2.37);
				} else if (action === "glow") {
					flare = pulse(u,.25,1.59,3.02);
					look = flare;
					turn -= .9*flare;
				} else {
					look = -pulse(u,.26,.78,2.31);
					turn += .57*pulse(u,.62,1.47,2.43)-pulse(u,1.93,2.33,2.97);
				}
				curl = .42*pulse(u,.18,.74,1.47) + .65*pulse(u,1.55,2.16,3.11);
			}
			var beat = (Math.sin(t*1.62-.75)+1)*.5;
			var power = .37 + .31*beat + .08*up + .24*flare;
			var magic = .18 + .82*flare;
			var headX = -30 - 5*up + 13*inhale - 17*squash + 12*recoil;
			var headY = -125 - 25*up - 2.2*breath - 14*inhale + 16*squash - 9*recoil + 8*flare;
			var roll = -.085*(1-up) + .087*turn + .17*inhale - .12*squash + .05*recoil;
			var finTwitch = pulse(t%12,5,5.13,5.52) + .5*pulse(t%12,5.5,5.67,5.87);

			bloom(37,-5,168,20,"#14112bcb");
			bloom(-26,-9,109,27,gem[2]+"68");
			drawWing(fan*.87,power*.72,true);
			g.save();
			g.scale(1,1+.017*breath+.045*up+.058*inhale-.03*squash);
			torso();
			g.save(); g.clip(bellyClip); g.globalCompositeOperation = "screen";
			g.globalAlpha = power; bloom(-24,-48,146,115,gem[2]);
			g.restore(); g.restore();

			tail(curl+.04*breath,power);
			g.save(); g.translate(128,-79); g.scale(.81,.81); haunch(); g.restore();
			g.save(); g.translate(111,-56); g.scale(.75,.7); g.rotate(.3); toe(); g.restore();
			g.save(); g.translate(0,-1.8*breath-5*up); drawWing(fan+.018*breath,power,false); g.restore();

			oval(-26,-82,43,21,shade(-10,-100,-10,-63,[ink,belly[2],belly[0]]));
			forelegs();
			bloom(-26,-62,67,49,gem[2]+"85");
			crystal(power,magic);
			g.save();
			g.translate(headX,headY); g.rotate(roll);
			sides(function (s) {
				g.save(); g.translate(s<0 ? 60 : 55,-44);
				g.rotate((s<0 ? -.22 : .08) + .06*squash);
				if (s<0) g.scale(.83,.9);
				hornArt(); g.restore();
				g.translate(68,-10);
				g.rotate(.24*(1-up)+.29*squash-.11*recoil + (s>0 ? .24*finTwitch : 0));
				fin();
			});
			head();
			g.save(); g.clip(faceClip); g.globalCompositeOperation = "screen";
			g.globalAlpha = power;
			g.rotate(-roll);
			bloom(-26-headX,-52-headY,121,126,gem[2]);
			bloom(-21-headX,-48-headY,87,63,gem[0]);
			g.rotate(roll);
			path(face,null,shade(0,20,0,66,[gem[1]+"00",gem[2]+"7c",gem[0]]),9);
			g.globalAlpha = fire;
			bloom(-90,27,99,90,"#ff852b");
			path(face,null,shade(-96,0,-58,0,["#ffef98","#ff8f4200"]),8);
			g.restore();
			var gazeX = -1.5+2.8*look, gazeY = look*4-1.6*turn;
			eye(-65,-5,open*(1-blinkHappy),gazeX+1.1,gazeY,power,blinkHappy);
			eye(24,-5,open*(1-blinkHappy),gazeX-1.1,gazeY,power,blinkHappy);
			g.translate(-32-3*squash,34+2*inhale);
			g.scale(.9,.88);
			snout(jaw,power*(1-.32*up),fire);
			g.translate(-29,10);
			g.scale(1.11,1.14);
			sneeze(puff);
			g.translate(4,-13);
			if (puff>0) smoke((puff-.43)/1.18,.9);
			else if (c.smoke && up<1) smoke((t%15.7-7.8)/2.34,.47*(1-up));
			g.restore();

			sides(function (s) {
				var x = -26*s+50, y = -36-4*flare;
				g.translate(x,y);
				g.rotate(.25-.18*flare);
				toe();
				g.globalAlpha = power;
				g.globalCompositeOperation = "screen";
				bloom(-18,-5,28,31,gem[1]+"dc");
			});
			if (flare) {
				for (var j=0; j<5; j++) {
					var twinkle = pulse(u,.55+j*.27,1+j*.27,1.49+j*.27);
					if (!twinkle) continue;
					var px = -26 + (j%2?-1:1)*(34+j*6);
					var py = -51 - (j%3)*4 - 13*twinkle;
					bloom(px,py,16*twinkle,16*twinkle,gem[2]+"ad");
					shine(px,py,11*twinkle,gem[0]);
				}
			}
		};
	}
})();
