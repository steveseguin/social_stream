/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";

	function layout() {
		return { width: 400, height: 270, unit: 400, baseline: 252, scene: "listen", live: "paw" };
	}
	SSO.cornerPet({
		id: "fox",
		name: "Maple the sleepy fox",
		category: "pets",
		description: "A little fox curled up in her tail. Maple perks up, waves a paw or catches a falling leaf on her nose when a viewer tips or your scene changes.",
		size: [216, 146],
		fields: [
			{ key: "coat", label: "Coat", type: "select", group: "Fox", default: "red",
				options: [["red", "Red fox"], ["arctic", "Arctic fox"], ["silver", "Silver fox"]] },
			{ key: "light", label: "Lighting", type: "select", group: "Fox", default: "amber",
				options: [["amber", "Golden hour"], ["moon", "Moonlight"], ["dawn", "Rose sunrise"]] },
			{ key: "size", label: "Fox width", type: "range", group: "Fox", default: 216, min: 120, max: 600, step: 2 },
			{ key: "corner", label: "Corner on larger canvases", type: "select", group: "Fox", default: "br",
				options: [["br", "Bottom right"], ["bl", "Bottom left"], ["tr", "Top right"], ["tl", "Top left"]] },
			{ key: "sleepy", label: "Nap between events", type: "bool", group: "Fox", default: true }
		],
		presets: [
			{ name: "Maple at sunset", tags: ["cute", "cozy"], values: {} },
			{ name: "Arctic moon", tags: ["winter", "cute"], values: { coat: "arctic", light: "moon" } },
			{ name: "Silver sunrise", tags: ["cute", "cozy"], values: { coat: "silver", light: "dawn", sleepy: false } }
		]
	}, layout, paint);

	function paint(c, brush) {
		var { g, bake, shade, radial, path, oval, bloom, sides, pulse, smooth, blink } = brush;
		var snow = c.coat === "arctic", silver = c.coat === "silver";
		var moon = c.light === "moon", dawn = c.light === "dawn";
		var sun = moon ? "#ccfaff" : dawn ? "#ffe8c4" : "#fff4b5";
		var rim = moon ? "#85eaff" : dawn ? "#ff95ab" : "#ffbd65";
		var sky = moon ? "#bcafff" : dawn ? "#b8f6ff" : "#bbdfff";
		var ink = snow ? "#303455" : silver ? "#19182e" : "#3a1928";
		var fur = snow ? ["#fffef9","#e8edfc","#bfceeb","#8d94bf","#555175"] :
			silver ? ["#c7cada","#83829e","#454462","#2d2844","#17162d"] :
			["#ffcd71","#ff9740","#ed5726","#b43127","#601f32"];
		var bib = moon ? ["#ffffff","#def3ff","#b3c8e6","#8077a0"] :
			["#fffef2","#fff0ce","#ffc889","#be7170"];
		var boots = snow ? ["#b9c6ec","#7882aa","#455076","#272340"] :
			["#ad6252","#64333d","#382236","#1f182b"];

		// Short tapered locks follow the curve of the coat.
		function tuft(x, y, dx, dy, color) {
			path("M" + x + " " + y + "q" + (dx*.34 - dy*.31) + " " + (dy*.34 + dx*.31) + " " + dx + " " + dy +
				"q" + (-dx*.54 + dy*.13) + " " + (-dy*.54 - dx*.13) + " " + -dx + " " + -dy, color);
		}

		// Light the cached layers separately so the rim follows the ears and tail as they move.
		function light(g, outline, fill, width) {
			var edge = path(outline, fill, ink, 3.5);
			g.save();
			g.clip(edge);
			path(outline, null, shade(-width, 0, width, 0, [sun+"c0",sun+"14",sky+"28",sky+"cf"]), 7);
			g.restore();
			return edge;
		}

		var back = bake(-68,-174,260,184,function (g) {
			var body = "M-50 -63 Q-22 -126 48 -149 Q101 -167 145 -132 Q171 -114 176 -90 L180 -94 L179 -74 Q188 -20 117 -9 L-20 -10Z";
			var shape = light(g, body, radial(88,-161,151,fur), 176);
			g.clip(shape);
			bloom(87,-158,98,50,rim+"c5");
			bloom(156,-82,52,85,sky+"6b");
			path("M32 -139 Q99 -174 148 -125", null, sun+"e8", 3.5);
			for (var i=0; i<24; i++) {
				var r = i*.087;
				tuft(89+Math.sin(r)*81,-77-Math.cos(r)*70, Math.cos(r+.28)*(8+i%6), Math.sin(r+.28)*10, i%3 ? rim+"9c" : fur[3]+"4f");
			}
			path("M145 -103 Q152 -86 148 -72 L159 -79 Q154 -57 133 -52", fur[3]+"6d");
			path("M49 -72 Q38 -118 89 -133 Q78 -130 72 -120 Q87 -128 101 -125 Q66 -121 61 -73",fur[4]+"42");
			path("M69 -90 Q72 -131 121 -117 Q91 -119 89 -108 L98 -109 Q76 -101 76 -88",sun+"39");
			for (var j=0; j<9; j++) tuft(87+j*5,-91-(j%3)*6,8,-4-j*.6, j%2 ? sun+"50" : fur[3]+"3c");
			bloom(10,-76,96,116,ink+"bf");
			bloom(78,-47,109,41,ink+"d8");
		});

		// The tail curls from a fixed root. Its tip follows the paws with a slight delay.
		function brushTail(g, curl) {
			var point = function (x, y, dx, dy) { return (x + dx*curl) + " " + (y + dy*curl) + " "; };
			var curve = "M152 -111 C169 -100 181 -84 181 -65 L186 -72 Q189 -47 169 -32 L176 -33 " +
				"Q151 -7 93 -5 L103 -3 Q66 3 34 -4 Q-13 2 -53 -9 Q-118 -8 " +
				point(-174,-54,5,-15) + "L" + point(-164,-53,4,-15) +
				"Q" + point(-182,-69,-10,-19) + point(-184,-87,13,-27) +
				"Q" + point(-166,-75,0,-18) + point(-150,-75,6,-16) + "L" + point(-156,-82,8,-17) +
				"Q-127 -68 -95 -66 C-45 -67 -4 -86 56 -67 Q97 -52 116 -72 L113 -64 Q144 -76 152 -111";
			var tip = "M-196 -140 L-30 -108 Q-32 -76 -59 -55 L-33 -61 Q-36 -54 -50 -44 L-21 -48 Q-31 -31 -55 -28 L-42 -21 Q-55 -18 -65 -20 Q-54 -12 -34 -10 L-36 9 L-197 10Z";
			var shape = path(curve,shade(69,-111,62,2,[fur[1]+"00",fur[0],fur[1],fur[2],fur[3],fur[4]]));
			g.save();
			g.clip(shape);
			bloom(155,-72,55,45,fur[1]+"ac");
			path(tip,shade(-108,-73,-122,-13,snow ? ["#ffffff","#f5feff","#d3e8ff","#8ea2d0"] : bib));
			path("M-160 -55 Q-127 -28 -94 -27 L-111 -35 Q-83 -24 -62 -31 Q-93 -14 -128 -25", bib[0]+"76");
			path("M-30 -54 Q13 -73 67 -55 L49 -55 Q83 -38 112 -47 Q77 -28 30 -44 L36 -39 Q-4 -55 -30 -54",fur[0]+"77");
			for (var i=0; i<24; i++) {
				var x = -26 + i*8, y = -34 + Math.sin(i*.14)*16 - Math.pow(i/24,6)*26;
				tuft(x, y - (i%4)*4, 10+i%6, 4-i*.45, i%3 === 1 ? fur[3]+"54" : sun+"5e");
			}
			path("M55 -15 Q120 -11 147 -47 L140 -33 Q159 -42 170 -60 Q152 -14 55 -15", sun+"42");
			path("M101 -9 Q171 -17 182 -65", null, sky+"e3", 3.4);
			bloom(168,-55,53,77,sky+"85");
			bloom(-103,-13,125,21,moon ? "#956bda61" : "#ff663553");
			path(curve,null,shade(0,-112,0,-51,[sky+"00",sky+"3b",sun+"87"]),7);
			g.restore();
			path(curve,null,shade(5,-126,0,-81,[ink+"00",ink+"24",ink]),3.2);
		}
		var tail = bake(-194,-135,388,150,function (g) { brushTail(g,0); });

		var ear = bake(-47,-84,105,128,function (g) {
			var shape = light(g, "M-40 -16 C-30 -44 20 -80 39 -78 C48 -77 49 -28 41 0 L46 -4 Q35 25 12 34Z",
				shade(0,-66,9,18,[boots[3],boots[1],fur[2],fur[1],fur[3]]), 46);
			g.clip(shape);
			path("M-29 -17 C-18 -32 12 -62 34 -65 Q41 -31 28 9Z",shade(15,-65,7,-4,[ink,"#a93d51","#ff8773","#ffbc89"]),ink+"b8",2);
			bloom(16,-32,24,33,"#ffb98cb3");
			path("M-20 -4 Q-15 -23 -1 -32 L-3 -22 Q12 -41 23 -40 L16 -30 L26 -34 Q26 -21 17 -15 L25 -19 L14 8Z",shade(0,-41,0,-4,[bib[0],bib[1],bib[3]]));
			path("M-32 -27 Q3 -64 36 -75",null,sun+"eb",3);
			path("M42 -64 Q50 -32 38 -1",null,sky+"cb",2.4);
			bloom(10,-68,39,22,rim+"4c");
		});

		var contour = "M-91 -6 C-87 -39 -57 -69 -20 -67 L-28 -74 Q-11 -75 -6 -70 Q3 -80 15 -74 L10 -70 Q67 -68 91 -10 L100 -18 Q101 -4 94 4 L103 0 Q101 17 91 21 L100 22 Q90 36 73 40 L79 43 Q61 50 44 50 Q21 65 3 65 L-6 68 L-4 65 Q-19 64 -43 51 Q-68 50 -83 42 L-75 40 Q-87 37 -99 24 L-91 22 Q-100 14 -103 3 L-93 6 Q-100 -2 -102 -15Z";
		var cheeks = "M-111 -18 Q-95 -1 -79 0 Q-65 0 -48 14 Q-33 25 -12 19 L0 12 L14 19 Q33 23 48 15 Q70 -1 82 0 L109 -17 L110 73 L-113 74Z";
		var head = bake(-112,-85,224,163,function (g) {
			var shape = light(g, contour, radial(-48,-72,139,fur), 99);
			g.clip(shape);
			path("M-79 -34 C-50 -67 -4 -65 25 -65 Q-25 -60 -27 -29 L-36 -44 Q-62 -39 -79 -15",sun+"28");
			path("M-74 -22 Q-81 0 -64 24 L-24 35 Q-49 31 -51 -3Z",fur[2]+"5c");
			bloom(-55,-60,76,66,rim+"a8");
			bloom(82,-20,29,70,sky+"ab");
			bloom(49,39,80,55,ink+"69");
			path(cheeks, radial(-27,-12,114,bib));
			sides(function (s) {
				path("M17 22 Q33 29 58 12 L52 20 Q74 15 87 7 L83 13 L101 6 Q89 25 68 25 L73 28 Q46 39 25 35",bib[0]+"ad");
				path("M52 47 Q78 45 93 29 L82 33 L98 17",bib[3]+"56");
				bloom(62,24,22,13,"#ff6866a3");
				tuft(53,27,5,-6,"#fff1d6e0"); tuft(61,26,5,-6,"#fff1d6db");
				bloom(40,10,32,19,bib[1]+"2b");
				path("M24 -24 Q36 -37 56 -30 Q52 -21 39 -21 L42 -25 Q37 -22 24 -24",bib[0]+"d4");
				for (var j=0; j<6; j++) {
					tuft(46+j*5,-47+j*3.6,6,4+j%4,j%2 ? sun+"60" : fur[3]+"40");
				}
				path("M30 -64 Q69 -55 85 -18", null, s < 0 ? sun+"e0" : sky+"d7",3);
				oval(66,18,1.6,1.4,ink+"8f");oval(71,21,1.1,1.2,ink+"85");
			});
			tuft(-20,-56,11,16,sun+"b9"); tuft(-27,-52,7,10,sun+"9c");
			path("M-6 -70 Q-10 -64 2 -54 L5 -58 Q10 -51 8 -44 Q25 -55 21 -65 L11 -66 L15 -74",fur[0]+"66");
			bloom(-1,56,59,22,bib[3]+"74");
			path(contour,null,ink,3.5);
		});

		var eyeBall = bake(-26,-27,52,55,function (g) {
			var jewel = snow ? ["#142341","#386ba5","#91f9ff"] : silver ? ["#3a1732","#d96828","#ffed86"] : ["#18182f","#1f646b","#6eebcb"];
			oval(0,0,21,23.6,ink);
			oval(0,1,19.2,21.3,shade(0,-8,0,23,jewel));
			path("M-15 10 Q-6 26 11 16",null,"#fff9ce85",1.5);
		});
		function eye(x, amount, dx, dy, smile) {
			g.save();
			g.translate(x,5);
			var arc = 6 - 8*smile;
			var bend = arc + 10 - 20*smile - 53*amount;
			if (amount > .01) {
				g.save();
				g.beginPath();
				g.moveTo(-26,arc);
				g.bezierCurveTo(-16,bend,16,bend,26,arc);
				g.bezierCurveTo(16,bend+84*amount,-16,bend+84*amount,-26,arc);
				g.clip();
				eyeBall();
				var px = dx - x*.037, py = dy-2;
				oval(px,py,14.6,16.4,radial(px-6,py-15,30,["#3b2437","#160f21","#28192d"]));
				g.globalAlpha = smooth((amount-.49)/.44);
				oval(-3,-10,16,8,shade(-3,-17,-1,0,["#f8f5ff72","#e3f9ff00"]),-.2);
				oval(-6+dx*.28,-8+dy*.23,5.6,5.9,"#fffff4");
				oval(2+dx*.28,-13+dy*.23,2.1,2.2,"#ffffff");
				oval(9,10,2.2,2.3,sun);
				g.restore();
			}
			if (amount < .99) {
				g.globalAlpha = 1-smooth((amount-.71)/.28);
				g.beginPath();
				g.moveTo(-19,arc);
				g.bezierCurveTo(-11,bend,11,bend,19,arc);
				g.lineWidth = 5.6;
				g.strokeStyle = ink;
				g.stroke();
			}
			g.restore();
		}
		var muzzle = bake(-40,-18,80,50,function (g) {
			bloom(0,10,38,21,bib[3]+"ac");
			path("M-32 8 C-32 -10 -12 -5 -5 -10 Q0 -15 7 -10 C15 -5 31 -10 32 8 Q28 27 0 24 Q-26 27 -32 8",
				radial(-7,-4,32,[bib[0],bib[0],bib[1],bib[2]]));
			path("M0 3 L0 11 M-13 11 Q-9 18 0 11 Q9 18 13 11",null,ink,2.2);
			bloom(0,4,14,7,"#7d243784");
			path("M-11 -4 C-11 -11 11 -11 11 -4 Q11 2 0 7 Q-11 3 -11 -4",
				shade(0,-9,0,6,["#755362","#321e33","#171225"]),ink,1.6);
			oval(-4,-5,3.7,1.7,"#fff1dbd6",-.23);
			oval(4,-5,1.4,1,"#ffc8af91");
		});

		var paw = bake(-26,-30,52,56,function (g) {
			light(g,"M-20 -11 Q-18 -24 -4 -25 Q13 -26 18 -13 Q24 -2 20 12 Q17 19 11 18 Q4 24 -3 20 Q-15 22 -19 13 Q-24 4 -20 -11",
				radial(-10,-15,37,boots),21);
			bloom(0,11,22,12,boots[3]+"df");
			for (var j=-1; j<=1; j++) {
				var x = j*12, y = 11 - Math.abs(j)*3;
				oval(x,y,7,8,radial(x-2,y+2,10,[boots[1],boots[2],boots[3]]));
			}
			path("M-7 18 Q-11 13 -8 7 M7 18 Q4 14 6 8",null,boots[3],2.4);
			path("M-15 10 Q-15 14 -11 15 M-3 14 Q0 18 3 15 M10 12 L14 10",null,bib[1]+"84",2.1);
		});
		var pads = bake(-27,-30,54,57,function (g) {
			oval(0,0,21,24,ink);
			oval(0,0,19,22,radial(-5,0,29,boots));
			var pink = shade(0,-17,0,14,["#ffd0ae","#ff8894","#d75b73"]);
			for (var j=-1; j<=1; j++) oval(j*11,-13+Math.abs(j)*4,4.4,5.6,pink,j*.3);
			path("M-10 5 Q0 -10 10 5 Q15 16 0 14 Q-15 16 -10 5", pink);
			oval(-3,4,3,1.6,"#ffe2c7b8",-.77);
		});
		var maple = bake(-24,-25,48,53,function (g) {
			var leaf = "M0 15 L-14 18 L-11 12 L-22 2 L-17 1 L-19 -8 L-8 -3 L-10 -16 L-5 -12 L0 -23 L5 -12 L10 -16 L8 -3 L19 -8 L17 1 L22 2 L11 12 L14 18Z";
			path(leaf,shade(-9,-16,5,18,["#ffef74","#ff9d28","#f04425","#a31c32"]),"#8a2528",1.7);
			path("M0 23 L0 -14 M0 10 L-14 0 M0 10 L14 0",null,"#ffe79d",1.5);
			path("M-22 1 L-18 0 L-19 -8 L-8 -3",null,"#fff8bd",1.5);
		});

		// Draw a continuous foreleg between the shoulder and moving wrist.
		function foreleg(side, hug, rise, reach, flick) {
			var x = -56*side + 58 - 11*hug + 33*reach + 10*flick;
			var y = -41 - rise - 62*reach - 3*flick;
			g.save(); g.scale(side,1);
			var joint = -56*side + 38;
			g.beginPath();
			g.moveTo(joint,-89);
			g.quadraticCurveTo((joint+x)*.5, -64+47*reach, x, y);
			g.strokeStyle = ink;
			g.lineWidth = 36;
			g.stroke();
			g.strokeStyle = shade(joint-7,-82,x+13,-42,[boots[3],boots[1],fur[2],fur[0]]);
			g.lineWidth = 31;
			g.stroke();
			g.restore();
			return { x: x, y: y, side: side, reach: reach, roll: -.29+.21*hug+.42*flick };
		}
		function mitten(hand) {
			g.save();
			g.scale(hand.side,1);
			g.translate(hand.x,hand.y);
			g.rotate(hand.roll);
			var turnPaw = smooth((hand.reach-.22)/.55);
			g.scale(1 - .26*Math.sin(Math.PI*turnPaw),1);
			if (turnPaw < 1) paw();
			if (turnPaw > 0) { g.globalAlpha = turnPaw; pads(); }
			g.restore();
		}

		var clip = new Path2D(contour);
		return function (t, action, u, up, open, rest) {
			var breath = Math.sin(t*1.58), sigh = Math.sin(t*1.58-.61);
			var alert = action ? pulse(u,0,.35,.82) : 0, turn = action ? pulse(u,.37,.96,2.43) : 0;
			var hug = 0, wave = 0, flick = 0, smile = 0, gaze = 0, lift = 0, bob = 0;
			var leaf = 0, lx = 0, ly = 0, spin = 0, land = 0;
			if (action) {
				bob = -4*alert;
				open *= 1-blink(u-.6)-blink(u-2.93);
				gaze = -3*turn;
				lift = -2*turn;
				if (action === "nuzzle") {
					hug = pulse(u,.93,1.67,2.87);
					smile = smooth((u-1.07)/.25)-smooth((u-2.24)/.35);
				} else if (action === "paw") {
					wave = smooth((u-.43)/.58)*smooth((2.98-u)/.62);
					flick = wave*Math.sin((u-.98)*8.9);
					smile = smooth((u-1.3)/.16)*smooth((2.19-u)/.18);
				} else if (action === "leaf") {
					leaf = smooth(u/.38)*smooth((3.48-u)/.43);
					land = smooth((u-.18)/1.55);
					var release = smooth((u-2.32)/1.15);
					lx = (-72 + 29*Math.sin(land*8))*(1-land) + 133*release;
					ly = -97*(1-land) - 19 - 5*pulse(u,1.71,1.82,1.95) - 82*Math.sin(release*2.53);
					spin = 2.3*(1-land) + .22*Math.sin(u*8) + 5*release;
					gaze = 4*leaf*Math.sin(lx/87);
					lift = (2.3 + ly*.05)*leaf;
					bob += 4*pulse(u,1.66,1.83,2.1) + 7*pulse(u,2.13,2.27,2.48) - 5*pulse(u,2.29,2.48,2.97);
					smile = pulse(u,2.17,2.41,2.6);
				}
			} else if (rest) {
				gaze = -3*pulse(t%10,4,4.4,7);
			}
			var curl = action ? pulse(u,.1,.53,1.15)*.45 + pulse(u,1.24,1.94,3.13)*(action === "nuzzle" ? 1 : .32) : 0;
			var liftTail = hug*12 + Math.sin(t*1.58-1.15)*1.4;
			var headX = -60 + gaze - hug*4 + 3*Math.sin(u*9)*hug;
			var headY = -98 - 28*up - 1.85*sigh + bob + 23*hug;
			var roll = -.08*(1-up) - .063*turn + .011*breath - .12*hug + .075*wave;
			if (action === "listen") roll += -.105*turn + .1*pulse(u,1.68,2.14,3.1);

			bloom(0,-2,188,18,"#1a1027bf");
			bloom(-27,-5,151,11,"#200e25ce");
			g.save();
			g.scale(1,1+.015*breath+.038*up);
			back();
			g.restore();
			// Chest and forelegs bridge the fixed rump and raised chin.
			oval(-36,-62,69,48,shade(-66,-84,-42,-16,[bib[3],bib[2],bib[1],fur[3]]));
			g.save();
			g.translate(157,-76);
			g.rotate(liftTail/270);
			g.translate(-157,76);
			if (curl) brushTail(g,curl);
			else tail();
			g.restore();
			g.save();
			g.globalAlpha = .68-.24*up+.27*hug;
			bloom(headX,-49-liftTail,100,28,ink+"ff");
			g.restore();
			bloom(-114,-31-liftTail,34,20,ink+"70");
			bloom(4,-31-liftTail,34,20,ink+"94");
			var left = foreleg(-1,hug,liftTail,wave,flick);
			var right = foreleg(1,hug,liftTail,0,0);

			g.save();
			g.translate(headX,headY);
			g.rotate(roll);
			sides(function (s) {
				var clock = (t + (s>0 ? 0 : 6.3))%14.2;
				var twitch = pulse(clock,2,2.14,2.46) + .49*pulse(clock,2.4,2.49,2.78);
				var angle = .38 - .33*up + .32*hug + .23*twitch - .085*alert;
				if (action === "listen") angle += .39*pulse(u,s<0 ? .24 : 1.06,s<0 ? .43 : 1.21,s<0 ? .76 : 1.6);
				g.translate(48,-26); g.rotate(angle); ear();
			});
			head();
			var cross = action === "leaf" ? 2.7*land*leaf : 0;
			eye(-40,open*(1-smile),gaze+cross,lift,smile);
			eye(40,open*(1-smile),gaze-cross,lift,smile);
			var sniff = pulse(t%9.7,3.03,3.17,3.4) + pulse(t%9.7,3.32,3.47,3.75);
			var noseX = gaze*.72 - 2, noseY = 26 + lift*.9 - sniff*1.9;
			g.save();
			g.translate(noseX,noseY); muzzle();
			g.restore();
			if (leaf) {
				g.save(); g.clip(clip); g.globalCompositeOperation = "screen";
				g.globalAlpha = leaf*.53;
				bloom(lx+noseX,ly+noseY,52,58,"#ff9f39de");
				g.restore();
				g.save(); g.translate(noseX+lx,noseY+ly);
				g.globalAlpha = leaf;
				bloom(0,0,34,32,"#ffb74270");
				g.rotate(spin); g.scale(.78-.13*Math.cos(spin*3),.78); maple();
				g.restore();
			}
			g.restore();

			mitten(right);
			mitten(left);
		};
	}
})();
