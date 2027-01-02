/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";

	// The feet stay planted at (0, 0). Leave room for the ear tufts and open wings.
	var PI = Math.PI;
	function layout(c) {
		return { width: 356, height: c.branch ? 302 : 279, unit: 240, baseline: 261, scene: "listen", live: "flutter" };
	}
	SSO.cornerPet({
		id: "owl",
		name: "Pip the little owl",
		category: "pets",
		description: "A sleepy little owl for a quiet corner. Pip tilts his head, flutters his wings and follows a firefly with his eyes. Wake him with OBS or viewer events.",
		size: [214, 181],
		fields: [
			{ key: "light", label: "Lighting", type: "select", group: "Owl", default: "amber",
				options: [["amber", "Warm glow"], ["moon", "Moonlight"], ["dawn", "Morning sun"]] },
			{ key: "size", label: "Owl height", type: "range", group: "Owl", default: 144, min: 80, max: 400, step: 2 },
			{ key: "corner", label: "Corner on larger canvases", type: "select", group: "Owl", default: "br",
				options: [["br", "Bottom right"], ["bl", "Bottom left"], ["tr", "Top right"], ["tl", "Top left"]] },
			{ key: "branch", label: "Branch", type: "bool", group: "Owl", default: true },
			{ key: "sleepy", label: "Nap between events", type: "bool", group: "Owl", default: true }
		],
		presets: [
			{ name: "Pip at dusk", tags: ["cute", "cozy"], values: {} },
			{ name: "Moonlit perch", tags: ["cute", "cozy"], values: { light: "moon", sleepy: false } }
		]
	}, layout, paint);

	function paint(c, brush) {
		var { g, bake, shade, radial, path, oval, bloom, sides, pulse, smooth, blink } = brush;
		var moon = c.light === "moon", dawn = c.light === "dawn";
		var coat = moon ? ["#c3ceef", "#7e83ac", "#4a496e", "#2d274c", "#171a34"] :
			dawn ? ["#ffe6aa", "#dc9360", "#a95638", "#733837", "#422331"] :
			["#ffc77d", "#ce7641", "#924437", "#5e2d33", "#341e33"];
		var face = moon ? ["#fffff4", "#f0e7da", "#c0b1bb", "#886e89"] : ["#ffffe8", "#ffe8b6", "#f5bb75", "#bf6b48"];
		var edge = dawn ? "#fff6bb" : moon ? "#bcffff" : "#a4eaff";
		var key = moon ? "#b9dcff" : "#fff3b0";
		// Tapered down follows the contour of the cheeks and brow.
		function down(g, x, y, angle, length, color) {
			g.save(); g.translate(x, y); g.rotate(angle); g.scale(length, length);
			g.fillStyle = color; g.beginPath(); g.moveTo(0, 0);
			g.quadraticCurveTo(-0.32, 0.5, 0, 1); g.quadraticCurveTo(0.34, 0.4, 0, 0); g.fill();
			g.restore();
		}
		function leaf(g, x, y, angle, k) {
			g.save(); g.translate(x, y); g.rotate(angle); g.scale(k, k);
			path("M0 0 Q13 -24 43 -12 Q28 10 0 0", shade(8, -15, 17, 3, ["#b3eca4","#54a48a","#20565c"]), "#1f4248", 1.4);
			path("M1 0 Q19 -6 35 -10 Q23 -3 1 0", "#d4ffba99");
			path("M14 -5 L19 -12 M24 -7 L30 -4", null, "#26445255", 1);
			oval(23, -10, 3.1, 1.5, "#edffcfaa", -.18);
			g.restore();
		}
		var branch = c.branch && bake(-170,-55,340,96,function (g) {
			leaf(g, 114,-9,-.72,.92); leaf(g, 116,-7,.34,1.06); leaf(g, -107,4,3.04,1.08);
			leaf(g, -90,2,4.15,.93);
			path("M-137 5 Q-91 -12 -51 -7 Q17 1 78 -6 Q107 -9 128 -30 Q127 -20 115 -11 L138 -14 Q146 -10 137 -3 L96 10 Q34 21 -42 13 Q-95 9 -128 22 Q-137 18 -137 5Z",
				shade(0,-8,2,17,["#ebae6d","#965844","#673844","#39283c"]), "#322539", 2.5);
			path("M-130 5 Q-82 -10 -47 -4 T82 -4 Q105 -6 123 -22 M99 3 Q111 -5 139 -10", null, "#ffd492aa", 2);
			path("M-120 14 Q-94 1 -59 5 T-8 9 M43 9 Q80 9 95 1 M-77 4 Q-94 9 -120 10", null, "#401c31aa", 2);
			oval(-78,4,12,4,"#522534",-.14); oval(-78,3,9,3,"#a05a42",-.14);
			oval(-78,3,6,1.6,"#572c37",-.14);
			path("M58 13 L74 6 L64 7 M-52 9 Q-33 8 -19 12", null, "#d9875266", 1.6);
			for (var j = 0; j < 16; j++) {
				var x = 71 + j * 2.6;
				oval(x,-6 - j * .42 - Math.sin(j * 2.8) * 1.3,4,3.6, j % 2 ? "#53886b" : "#355f58");
				oval(x,-8 - j * .42 - Math.sin(j * 2.8) * 1.3,2.9,1.3, j % 2 ? "#c2ce7e" : "#88bc75");
			}
			leaf(g, -111,3,3.4,.88); leaf(g, -108,1,3.98,.63);
			leaf(g, 112,-9,-.78,.91);leaf(g, 117,-8,-.11,.8);
			for (var k = 0; k < 3; k++) {
				var bx = -116 + k*8, by = -3 - (k % 2)*6;
				oval(bx,by,5.7,5.7,radial(bx-2,by-2,8,["#ffcd69","#e96036","#8b293a"]));
				oval(bx-1,by-2,1.2,.9,"#ffefc7");
			}
			bloom(0,0,85,14,"#291127dd");
		});
		var toes = bake(-46,-16,92,33,function (g) {
			sides(function () {
				for (var i = 0; i < 3; i++) {
					var x = 15 + 9 * i;
					oval(x, i === 1 ? 4 : 2, 6, 9, "#412437");
					oval(x, i === 1 ? 2 : 0, 4.8, 8.6, shade(0,-5,0,11,["#bd5a33","#ffbd53","#bb5128"]));
					oval(x - .9, i === 1 ? 1 : -1, 2.8, 2, "#ffdf82");
				}
			});
		});
		var body = bake(-87,-148,174,154,function (g) {
			path("M-64 -108 Q0 -165 64 -108 Q84 -44 56 -15 L57 -9 L47 -12 Q33 1 5 -4 L0 -1 L-7 -4 Q-40 1 -51 -14 L-59 -11 L-56 -21 Q-79 -49 -64 -108",
				radial(-31,-86,115,coat), coat[4], 2.7);
			oval(0,-59,57,55,radial(-16,-50,72,[face[0],face[1],face[2],coat[2]]));
			for (var i = 0; i < 3; i++) {
				for (var j = -2; j <= 2; j++) {
					var x = (j + (i % 2) * .5) * 21;
					if (Math.abs(x) > 39) continue;
					g.save(); g.translate(x,-58 + i * 16 - Math.abs(x) * .18); g.rotate(-x * .008);
					path("M-7 -3 Q0 2 7 -3 Q2 6 0 6 Q-3 5 -7 -3", coat[1] + (i < 2 ? "cb" : "88"));
					path("M-6 -4 Q0 0 6 -4",null,face[0] + "9a");
					g.restore();
				}
			}
			bloom(4,-94,96,59,"#321229d4");
		});
		var primary = bake(-13,-6,26,67,function (g) {
			path("M-10 -3 Q-11 29 1 56 Q15 46 9 -4", shade(-4,-1,8,49,[coat[3],coat[1],coat[2],coat[3]]),coat[4]+"a6",1.5);
			path("M-5 23 Q-3 37 1 48",null,coat[0]+"88",2);
			path("M-4 26 Q0 31 8 28",null,key+"82",3);
		});
		var coverts = bake(-26,-24,65,83,function (g) {
			path("M-17 2 C-3 -28 33 -15 34 25 Q34 43 23 45 Q15 57 5 49 Q-10 53 -15 36 Q-25 30 -17 2",radial(21,3,51,coat),coat[3],2);
			down(g, -5,28,-.2,11,face[1]);down(g, 7,34,-.12,10,face[1]);down(g, 20,29,.14,10,face[1]);
			path("M14 -9 Q30 -4 32 20 Q33 34 26 39",null,edge+"aa",2.5);
		});

		var outline = "M-87 -10 C-86 -51 -58 -77 -15 -76 L-22 -82 Q-10 -83 0 -77 Q7 -84 19 -80 L14 -76 C57 -77 84 -49 87 -10 Q91 2 96 6 L89 7 Q92 12 96 15 L86 16 Q86 22 91 27 L82 26 Q65 62 18 67 L10 70 L9 67 Q2 68 -5 67 L-9 70 L-16 67 Q-63 64 -82 26 L-91 27 L-86 16 L-96 15 L-89 7 L-96 6 Q-91 1 -87 -10";
		var mask = "M0 -17 C-19 -42 -49 -47 -75 -42 L-70 -34 C-85 -13 -85 5 -76 20 L-81 22 Q-51 62 -7 57 L0 61 L7 57 Q51 62 81 22 L76 20 C85 5 85 -13 70 -34 L75 -42 C49 -47 19 -42 0 -17";
		var ear = bake(-31,-50,66,77,function (g) {
			path("M-28 -7 Q-8 -16 24 -44 Q28 -46 28 -39 Q33 2 12 20Z", shade(10,-44,-6,8,[coat[0],coat[1],coat[3],coat[4]]),coat[4],2.5);
			path("M-10 -6 L22 -32 Q20 -6 9 4",shade(17,-30,0,3,["#ffb27a","#c45b50",coat[3]]));
			path("M-16 -9 Q3 -21 24 -40",null,key+"91",2.2);
		});
		var head = bake(-101,-88,202,164,function (g) {
			var shape = path(outline,radial(-36,-66,148,coat),coat[4],3.4);
			g.save(); g.clip(shape);
			// Cool fill on the far side, soft warm edge on the lit side.
			path(outline,null,shade(-82,-7,87,0,[key+"a0",coat[0]+"28","#34132600",edge+"aa"]),7);
			bloom(87,-29,25,62,edge+"85");
			for (var j=0;j<52;j++) {
				var a = j * PI / 52;
				down(g, 81*Math.cos(a),-71*Math.sin(a),1.7 - a,5 + (j%4),j%2 ? key+"32" : coat[3]+"25");
			}
			path(mask,radial(-27,-25,123,face),coat[3]+"aa",2);
			sides(function (s) {
				path("M1 -15 Q20 -40 71 -41 Q58 -25 39 -29 Q19 -30 1 -15",face[0]+"bb");
				bloom(38,0,40,39,face[0]+"f8");
				bloom(39,7,42,32,face[3]+"41");
				for (var i=0; i<17;i++) {
					var r = -1.05 + i*.182;
					down(g, 38+Math.cos(r)*35,7+Math.sin(r)*36,r - PI/2,6+i%3,i%2 ? face[0]+"97" : face[3]+"52");
				}
				bloom(56,32,25,16,"#ff7b65be");
				down(g, 48,31,-.58,7,"#fff3cecf");down(g, 56,31,-.58,6,"#fff3cecf");
				down(g, 13,-55,-.16,16,key+"ca");down(g, 24,-59,-.26,10,key+"80");
				down(g, 36,-54,-.3,7,key+"70");
				path("M4 -17 Q25 -46 74 -43",null,s<0 ? "#fffad8" : face[0]+"ba",2.5);
			});
			path("M-7 -61 Q0 -64 7 -61 Q5 -53 0 -42 Q-6 -54 -7 -61",key+"d9");
			bloom(0,26,17,17,"#883439a9");
			path("M-10 18 Q-3 6 7 13 L10 18 Q8 23 0 31 Q-8 25 -10 18", shade(0,12,2,30,["#fff5a4","#ffb52e","#cc5429"]), "#823b29",2.1);
			path("M-6 17 Q-2 12 4 15",null,"#fffdc9",2.7);
			path("M-73 -44 Q-60 -63 -27 -69",null,key+"9a",2.5);
			path("M59 -57 Q79 -40 82 -20",null,edge+"dd",2.6);
			g.restore();
		});
		var iris = bake(-35,-35,70,70,function (g) {
			oval(0,0,31,31,"#401f2c");
			oval(0,0,29.4,29.4,"#20172c");
			oval(0,1,27.8,27.8,shade(2,-25,0,28,moon ? ["#1e2037","#32506c","#4cb6d0","#affffb"] : ["#2b1928","#784029","#ec8d27","#ffdd62"]));
			for (var i=0;i<52;i++) {
				g.rotate(2*PI/52); oval(0,25,.55,1.3+i%3,i%2 ? "#fffcce58" : "#240c2820");
			}
			path("M-25 12 Q-6 38 20 19",null,key+"70",1.2);
		});
		function eye(x, open, look, lift, shine) {
			g.save();g.translate(x,6);
			if (open > .02) {
				g.save();
				if (open < .99) {
					var y=20-open*84;
					g.beginPath();g.moveTo(-34,-8);g.quadraticCurveTo(0,y,34,-8);
					g.lineTo(34,-8);g.quadraticCurveTo(0,20+open*60,-34,-8);g.closePath();g.clip();
				}
				iris();
				var px = look * 5 - x * .04, py = lift * 4 - 1;
				oval(px,py,22,23,radial(px-6,py-16,42,["#392940","#160f21","#271a2c"]));
				oval(-4,-12,21,10,shade(1,-21,2,-1,["#e1faff55","#8baaff00"]),-.23);
				oval(-9,-10,7.4,6.9,"#fffef0"); oval(1,-16,2.6,2.5,"white");
				oval(10,12,2.4,2.3,"#ffe598e6");
				bloom(13,19,10,5,key+"6f");
				if (shine) {
					g.globalAlpha = shine;
					oval(look*17,lift*14,3.7,3.7,"#ffdc63");
					bloom(look*17,lift*14,11,11,"#ffc934c9");
				}
				g.restore();
			}
			if (open < .95) {
				g.beginPath();g.moveTo(-23,-1);g.quadraticCurveTo(0,18-open*79,23,-1);
				g.strokeStyle = "#492230";g.lineWidth = 6;
				g.globalAlpha = 1 - smooth((open-.45)/.32); g.stroke();
				g.beginPath();g.moveTo(-20,6);g.quadraticCurveTo(0,21-open*64,20,6);
				g.strokeStyle = "#fff4cd";g.lineWidth = 2;
				if (open < .1) g.stroke();
			}
			g.restore();
		}
		function fly(x,y,t,light) {
			g.save();g.translate(x,y);g.globalAlpha=light;
			bloom(0,0,25,25,"#ffe56cb5");
			sides(function () { oval(4,-4,6,2.6,"#fffcd5cb",-.55 + .47*Math.sin(t*49)); });
			oval(0,-2,2.3,3.3,"#89603d");
			oval(0,2,3.6,4.2,"#fffdb3");
			bloom(0,2,10,10,"#fff97db4");
			g.restore();
		}

		var faceClip = new Path2D(outline);
		return function (t, action, u, up, open, rest) {
			var breath = Math.sin(t*1.72), tilt = Math.sin(t*.72)*.018;
			var twitch = pulse(t%11,4,4.09,4.33) + .6*pulse(t%11,4.31,4.4,4.67);
			var glow = 0, bugX = 0, bugY = 0, look = -.25, lift = .04;
			var flap = 0, bob = -2*breath, wink = 0;
			if (action) {
				bob -= 7*pulse(u,0,.32,.74);
				tilt -= .21*pulse(u,.35,.91,1.68);
				tilt += .12*pulse(u,1.3,1.81,2.52);
				look -= .5*pulse(u,.31,.72,1.84);
				lift -= .42*pulse(u,.26,.83,2.47);
				open *= 1-blink(u-.53)-blink(u-2.78);
				if (action === "flutter") {
					flap = pulse(u,1.05,1.47,1.92)+.74*pulse(u,1.85,2.16,2.55);
					bob += 4*pulse(u,.84,1.09,1.4) - flap*5;
				}
				if (action === "wink") wink = smooth((u-.96)/.12)-smooth((u-1.49)/.18);
				if (action === "firefly") {
					glow = smooth(u/.4)*smooth((3.72-u)/.62);
					bugX = -125 + 242*smooth((u-.52)/2.55);
					bugY = -119 - 102*Math.sin(Math.PI*smooth(u/3.7)) + 10*Math.sin(6*u);
					look = bugX/137*glow;
					lift = (bugY+145)/86*glow;
					tilt = -.19*look;
				}
			}
			if (rest) {
				look += .63*pulse(t%12,6,6.4,9);
			}
			if (branch) branch();
			var stretch = .86 + up*.14 - bob*.006;
			g.save();g.scale(1,stretch);body();g.restore();
			sides(function (s) {
				g.translate(54,-98*stretch);
				g.rotate(-1.73*flap - .035 - .013*breath);
				g.scale(1, .9+.1*up+.1*flap);
				// The outer flight feathers follow the wrist, fanning out on the upstroke.
				for (var i=0; i<4; i++) {
					g.save();
					g.translate(22-i*10,34-i*2);
					g.rotate(.2-i*.16 + flap*(i-1.65)*.29);
					primary();
					g.restore();
				}
				coverts();
			});
			toes();
			var headY = -128-21*up+bob;
			bloom(0,headY+61,79,23,"#32102670");
			g.save();
			g.translate(look*4,headY);g.rotate(tilt + .108*(1-up));
			sides(function (s) {
				g.translate(53,-43);g.rotate(.22*(1-up) + .35*(s===1?twitch:0) - .2*flap);
				ear();
			});
			head();
			eye(-39,open,look,lift,glow);eye(39,open*(1-Math.min(1,wink)),look,lift,glow);
			if (glow) {
				g.save();g.clip(faceClip);g.rotate(-tilt);g.globalCompositeOperation = "screen";g.globalAlpha = glow*.82;
				bloom(bugX*.76,bugY-headY,100,93,"#ffab3fc9");
				g.restore();
			}
			g.restore();
			if (glow) fly(bugX,bugY,t,glow);
			if (flap) {
				sides(function () {
					for (var i=0;i<3;i++) {
						var bright = pulse(u,1.18+i*.24,1.63+i*.24,2.13+i*.24);
						g.save();g.translate(107+i*18,-142-i*9-bright*25);g.scale(bright,bright);
						bloom(0,0,15,15,"#ffd45980");
						path("M0 -9 Q1 -1 6 0 Q1 1 0 9 Q-1 1 -6 0 Q-1 -1 0 -9", "#ffffba");
						g.restore();
					}
				});
			}
		};
	}
})();
