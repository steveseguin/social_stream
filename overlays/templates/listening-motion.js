/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	// Pivot at the neck or the point supporting the head, tilt in radians, and outline.
	var heads = {
		afterhours: [481, 124, 0.042, "M463 124L460 112Q440 110 446 93L448 83Q447 64 459 61C451 37 486 30 499 45Q532 33 545 57C573 58 567 127 531 138L495 130L483 122Z"],
		sundial: [143, 166, 0.024, "M110 185Q66 204 54 155C-5 137 16 59 57 46Q75 16 104 20Q143 0 182 44L188 87Q183 98 193 111L191 117Q207 137 198 145L178 158L177 177Z"],
		redline: [529, 178, 0.03, "M460 197L455 189Q404 189 418 165L417 151L421 139L414 124Q415 115 428 108L399 112Q410 63 452 39C509 -9 620 22 628 67L628 130L568 185L535 190L481 197Z"],
		hearth: [478, 112, 0.025, "M514 148L501 140Q475 147 480 120L472 110Q432 95 450 71C460 28 550 18 569 72Q582 106 556 132L542 147Z"],
		jelly: [126, 167, 0.057, "M77 187C7 166 69 79 87 74Q128 52 163 80L165 104L182 116L178 126Q195 150 161 152L148 177L138 187L118 173Z"],
		wavelength: [302, 142, 0.027, "M174 152L133 140L136 94L158 63Q183 33 253 43L280 56L286 85L305 92L305 103L313 119L326 143Q305 153 277 164L264 181L228 170Z"],
		express: [435, 144, 0.028, "M434 134Q414 120 430 112Q389 100 402 65Q418 22 497 33Q603 57 558 145L526 168L491 183L466 158Q435 172 434 151Z"],
		bluehour: [198, 122, 0.029, "M81 138Q27 100 60 43Q92 -5 150 18Q202 20 200 71L207 87Q205 117 198 124L169 145L144 139L109 157Z"],
		fieldwork: [186, 136, 0.017, "M116 149L83 107L103 48L160 19Q201 3 238 37L260 72Q296 110 254 140L248 162L196 183L166 166Z"],
		zenith: [494, 155, 0.041, "M480 164L477 151Q439 154 450 132L447 121L455 112C439 62 503 47 541 71Q599 123 554 170L528 175L504 164Z"],
		fern: [144, 122, 0.043, "M112 130C37 128 44 22 91 21Q156 3 185 35L193 54L202 62L200 76Q221 98 176 103L167 128L141 120Z"],
		cosmos: [186, 94, 0.051, "M114 109Q89 80 121 57Q140 28 199 24L226 53L225 90L203 99L184 97L148 118Z"],
		tokyo: [458, 145, 0.038, "M389 146L366 153L330 100L313 45L372 -8L486 -8Q540 22 545 81L507 118L481 129L466 166L439 159L427 147Q389 175 389 146Z"],
		paper: [242, 158, 0.022, "M128 163C65 99 147 7 233 48Q282 87 263 135L249 144L242 159L222 177L190 163L173 176Z"],
		mango: [465, 147, 0.031, "M375 173L335 130L361 68Q425 19 482 83L504 103L499 144L477 155L483 169L449 184L420 165Z"],
		alpine: [452, 139, 0.041, "M428 155Q385 155 401 132L397 113L406 103Q363 79 399 54C440 13 535 46 542 108L532 122L484 142L464 155L437 164Z"],
		koi: [156, 100, 0.043, "M121 101Q97 71 126 47Q170 24 186 56L190 76Q198 101 170 96L161 111L145 106Z"],
		vinyl: [471, 134, 0.065, "M398 144Q351 126 375 96Q352 27 411 -8L467 -8L478 21L519 22L514 42Q555 54 536 113L497 125L473 147L449 153L429 139Z"],
		tide: [118, 159, 0.017, "M77 165C-34 128 40 44 98 57Q136 58 149 103L153 123Q162 146 135 151L136 174L113 170Z"],
		solstice: [521, 145, 0.047, "M477 140L463 133L466 99L489 80Q477 56 540 43Q610 45 626 109L557 133L521 149L501 158Z"],
		maple: [515, 139, 0.048, "M493 137L490 133Q467 136 474 121L472 112Q467 110 472 102L468 88Q471 51 536 52Q579 56 587 126L576 146L555 144L544 139L515 150Z"]
	};

	window.SSO.listeningMotion = function (g, id, art, beat, face, light, steam, flight) {
		var t, rhythm, breath, sin = Math.sin, cos = Math.cos, pi = Math.PI;
		var cache = {}, head = heads[id], atlas;
		function clamp(x) { return Math.max(0, Math.min(x, 1)); }
		function ease(x) { x = clamp(x); return x * x * (3 - 2 * x); }
		function pose(x, y, a, dx, dy) {
			g.translate(x + (dx || 0), y + (dy || 0)); g.rotate(a); g.translate(-x, -y);
		}
		function shape(path, color, line, width) {
			var p = typeof path === "string" ? new Path2D(path) : path;
			if (color) { g.fillStyle = color; g.fill(p); }
			if (line) { g.strokeStyle = line; g.lineWidth = width || .7; g.stroke(p); }
		}
		function oval(x, y, w, h, color) {
			g.fillStyle = color;
			g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 2 * pi); g.fill();
		}
		function fade(x, y, endX, endY, a, b) {
			var color = g.createLinearGradient(x, y, endX, endY);
			color.addColorStop(0, a); color.addColorStop(1, b); return color;
		}
		// Cut each moving part once. Paint the narrow area it uncovers with
		// the surrounding background, working from the outside of the contour in.
		// Canvas compositing also works for local files without pixel access.
		function cut(path, feather) {
			if (cache[path]) return cache[path];
			var coords = path.match(/-?[\d.]+/g).map(Number), l = 640, r = 0, u = 360, b = 0;
			for (var i = 0; i < coords.length; i += 2) {
				l = Math.min(l, coords[i]); r = Math.max(r, coords[i]);
				u = Math.min(u, coords[i+1]); b = Math.max(b, coords[i+1]);
			}
			l -= 16; r += 16; u -= 16; b += 16;
			function layer(scale) {
				var cv = document.createElement("canvas");
				cv.width = Math.ceil((r-l) * scale); cv.height = Math.ceil((b-u) * scale);
				var c = cv.getContext("2d");
				c.setTransform(scale, 0, 0, scale, -l * scale, -u * scale);
				return c;
			}
			var mask = new Path2D(path), cel = layer(2.6);
			cel.clip(mask); cel.drawImage(art, 0, 0, 640, 360);
			if (feather) {
				// Blend seams that fall inside fabric or hair, keeping the outline of the figure crisp.
				cel.globalCompositeOperation = "destination-out";
				cel.lineJoin = "round";
				for (var k = 6; k > 0; k--) {
					cel.lineWidth = k * feather / 3;
					cel.globalAlpha = 1 / k;
					cel.stroke(mask);
				}
				return cache[path] = { x:l, y:u, canvas:cel.canvas };
			}
			var piece = cache[path] = { x:l, y:u, canvas:cel.canvas };
			var outside = layer(1.5), base = layer(1.5);
			outside.drawImage(art, 0, 0, 640, 360);
			outside.globalCompositeOperation = "destination-out";
			outside.fill(mask); outside.lineWidth = 2.4; outside.stroke(mask);
			base.clip(mask);
			for (var radius = 15; radius > 2; radius -= 4) {
				for (var j = 0; j < 8; j++) {
					base.drawImage(outside.canvas, l + radius * cos(pi*j/4), u + radius * sin(pi*j/4), r-l, b-u);
				}
			}
			piece.base = base.canvas;
			return piece;
		}
		function draw(piece) {
			g.drawImage(piece.canvas, piece.x, piece.y, piece.canvas.width / 2.6, piece.canvas.height / 2.6);
		}
		function joint(path, x, y, angle, dx, dy, detail) {
			var piece = cut(path);
			g.save(); g.globalAlpha = 1;
			g.drawImage(piece.base, piece.x, piece.y, piece.base.width / 1.5, piece.base.height / 1.5);
			pose(x, y, angle, dx, dy); draw(piece);
			if (detail) detail();
			g.restore();
		}
		// A sleeve moves with the upper arm. The hand, chair or cushion underneath
		// stays put. Only the fabric inside the seam needs feathering.
		function fabric(path, x, y, angle, dx, dy, feather) {
			var piece = cut(path, feather || 6);
			g.save(); g.globalAlpha = 1;
			pose(x, y, angle, dx, dy); draw(piece);
			g.restore();
		}
		function hold(u, start, up, end, down) {
			return ease((u - start) / up) * ease((end + down - u) / down);
		}
		// Rib cage and shoulder contours, with a pivot on the far side of
		// the torso. The angle is signed for the direction of the lean.
		var shoulders = {
			maple: [588,247,.013,"M475 138Q580 111 599 190L583 268L528 251L493 199Z"],
			solstice: [594,245,.013,"M425 162Q482 126 555 111L615 159L575 259L490 245L447 200Z"],
			tide: [41,246,-.014,"M52 192Q83 141 155 183L189 207L143 237L122 284L69 272Z"],
			vinyl: [594,205,.014,"M420 143L490 115Q578 50 617 114L631 202L566 237L518 219L443 217Z"],
			koi: [84,218,-.012,"M77 158Q92 87 161 98L203 122L219 172L165 190L116 179L94 204Z"],
			alpine: [566,215,.013,"M382 193L405 150L490 128L550 112L577 201L523 257L474 242L442 205Z"],
			mango: [556,290,.016,"M351 207L420 152L524 129L587 176L605 283L555 309L491 306L452 257Z"],
			paper: [76,234,-.011,"M68 202Q129 133 194 164L240 231L190 241L125 283L63 277Z"],
			tokyo: [546,252,.013,"M364 146L493 104L530 108L592 189L590 244L495 273L398 228Z"],
			cosmos: [110,188,-.013,"M117 122Q159 77 212 88L263 95L293 138L217 160L169 215L103 216Z"],
			fern: [85,221,-.013,"M81 160Q108 107 151 119L193 145L192 232L159 249L89 242Z"],
			zenith: [557,254,.016,"M425 222Q444 143 523 154L540 226L487 290L451 282Z"],
			fieldwork: [143,272,-.014,"M81 220L154 180L224 178L337 130L389 148L460 241L368 308L214 259Z"],
			bluehour: [61,214,-.012,"M25 164Q90 106 159 151L232 185L267 254L210 269L146 231L44 196Z"],
			express: [576,265,.016,"M409 201L455 162L514 150L541 152L611 233L599 277L497 269L438 253Z"],
			wavelength: [118,237,-.013,"M106 191Q128 131 201 132L245 158L283 231L243 243L175 198L141 263Z"],
			jelly: [52,257,-.015,"M44 222Q67 150 141 173L188 201L229 199L192 233L122 285L65 284Z"],
			hearth: [594,208,.014,"M460 157L513 138Q597 115 629 165L637 236L581 207L468 218Z"],
			redline: [579,264,.019,"M349 216L425 179L506 165L553 169L590 236L511 285L436 278Z"],
			sundial: [52,288,-.018,"M19 245L49 202L106 179L232 181L303 213L330 287L243 305L103 271Z"],
			afterhours: [500,230,.014,"M379 163L448 134L509 123L527 150L491 211L428 219Z"]
		};
		// Hair filaments have a fixed root and a delayed tip. The bend
		// propagates outwards from the head and responds to gusts.
		function lock(x,y,cx,cy,ex,ey,wind,color,width) {
			var w = wind * (.6 * sin(t*2.21+x) + .4 * sin(t*3.1+.13*y));
			g.beginPath(); g.moveTo(x,y);
			g.bezierCurveTo(cx,cy,cx+wind*.55,cy+(ey-cy)*.7,ex+wind+w*.45,ey+w*.42);
			g.lineWidth = width || .55; g.strokeStyle = color; g.stroke();
		}
		function details(follow, breeze) {
			face(); g.globalAlpha = 1;
			switch (id) {

			case "express":
				joint("M485 128L493 127L496 144L490 149L482 145Z",489,130,follow*.17 + .04*sin(4.2*t));
				lock(550,79,585,106,552,137,2.1*breeze,"#4a1820");
				break;
			case "tokyo":
				joint("M458 111L472 111L473 135L464 139L452 127Z",463,112,.13*follow);
				lock(375,36,315,38,333,93,4*follow,"#b4d889",1);
				lock(512,38,551,56,531,84,4*follow,"#c5df97",.85);
				break;
			case "fern":
				joint("M152 100L159 108L155 125L147 122L145 111Z",152,103,.16*follow);
				lock(165,91,150,109,161,121,1.7*breeze,"#d7c7aa");
				break;
			case "maple":
				lock(507,80,489,97,501,113,3*breeze,"#331d15");
				lock(548,97,599,131,568,146,4*breeze,"#341b14");
				break;
			case "alpine":
				lock(429,57,380,38,383,80,6*breeze,"#382542",.8);
				lock(436,55,397,30,397,53,3*breeze,"#41314c");
				break;
			case "cosmos":
				lock(165,64,101,58,88,90,11*breeze,"#261a31",1.3);
				lock(168,60,108,84,99,111,9*breeze,"#251729",1.1);
				lock(167,61,95,62,106,110,10*breeze,"#28172b");
				break;
			case "solstice":
				lock(528,55,489,30,461,79,7*breeze,"#291e2d",.58);
				lock(483,136,455,165,429,138,6*breeze,"#1c2028",.64);
				break;
			case "zenith":
				lock(473,99,440,127,463,151,2.6*follow,"#321d35");
				break;
			case "fieldwork":
				lock(244,53,307,18,318,73,9*breeze,"#ed8d35",1.15);
				lock(229,54,268,2,303,44,7*breeze,"#ffb34da6",1.4);
				break;
			case "redline":
				lock(483,33,424,30,407,105,5*breeze,"#ec83ab",.66);
				lock(462,48,421,52,422,100,3*breeze,"#f18bb8",.52);
				break;
			case "mango":
				joint("M419 135L430 134L435 148L431 162L420 160L415 149Z",423,139,.09*follow);
				break;
			case "jelly":
				lock(98,96,44,86,54,156,3*breeze,"#462e47",.82);
				break;
			}
		}
		function listener() {
			var cue = t % 27, slow = sin(t*.83+.71), breeze = sin(t*1.13)+.41*sin(t*2.64-.55)+.27*cos(t*.39);
			// A quicker inhale, rounded release and quiet pause. Stagger the
			// small musical accents so the head settles between phrases.
			var phase = t * (1.24 + .15*cos(head[0])) + .22*sin(t*.61);
			var air = sin(phase) - .18*cos(2*phase);
			var weight = .38 + .62*hold(t%11.5,.32,1.72,6.1,2.48);
			var pulse = (.79*cos(rhythm*.5-.54) + .21*cos(rhythm-1.27))*weight;
			if (t && beat.live) pulse = pulse*.45 + .63*Math.min(1,beat.bass);
			var rest = hold(cue,7.87,1.52,11.25,2.12);
			var look = hold(cue,1.23,1.51,4.5,1.82) - .76*hold(cue,16.1,2.2,20.1,1.77);
			var tilt, shift = 0, lift = -.57*air, rock = 0;
			switch (id) {
			case "tide": case "fieldwork": case "mango":
				tilt = .53*air + .27*slow + .78*rest;
				lift = id === "tide" ? -.92*air : -.33*air;
				break;
			case "paper":
				tilt = .42*sin(.54*t) + .64*look - .84*rest;
				lift = -.23*air; break;
			case "express": case "hearth": case "bluehour":
				tilt = .37*slow + .65*look - .86*rest - .24*pulse;
				lift = -.23*air; break;
			case "wavelength":
				tilt = .34*slow + .52*pulse + .47*look + .61*rest;
				lift = -.25*air; break;
			case "tokyo":
				tilt = -.67*hold(t%8.3,2.25,.61,3.35,.65) + .43*slow - .28*pulse;
				shift = -2.45*hold(t%8.3,1.83,.94,3.6,.86); break;
			case "vinyl": case "afterhours":
				rock = .88*sin(rhythm*.25-.9)*weight;
				tilt = .35*slow - .72*pulse + .28*rock + .45*rest;
				shift = 1.36*rock;
				lift += .94*pulse; break;
			case "cosmos": case "jelly": case "koi": case "fern": case "sundial":
				tilt = -.84*look + .34*air + .76*rest + .16*pulse;
				break;
			default:
				tilt = .79*look + .27*air - .83*rest - .23*pulse;
			}
			var body = shoulders[id];
			fabric(body[3], body[0], body[1], body[2]*air, rock*.95, -.45*air, 10);
			joint(head[3], head[0], head[1], head[2]*tilt, shift, lift, function () {
				details(.6*tilt + .29*sin(t*3.1-.75) + .38*rock, breeze);
			});
			accents(air, breeze, pulse);
		}
		// A stroke starts just before contact, then releases over the next
		// fraction of a beat. Keep the keys, pads and joystick socket fixed.
		function strike(notes, span, duration) {
			var b = beat.count % span, pressure = 0;
			for (var j = 0; j < notes.length; j++) {
				var d = (b - notes[j] + span + .18) % span;
				pressure = Math.max(pressure, hold(d,0,.18,.23,duration));
			}
			return pressure;
		}
		function pads() {
			var kick = strike([0,1.5,2.75,4,4.75,6.5],8,.39);
			var snare = strike([1,3,5,7,7.52],8,.29);
			// The index bends from the knuckle. Keep the other three fingers
			// curled, rotating the wrist just enough to take up the motion.
			var up = 1-kick, back = 1-snare;
			light(399,287,17,9,"#ffb440",kick*.85);
			light(447,302,17,9,"#ffb942",snare*.84);
			joint("M343 228Q354 214 385 213Q401 211 417 235L430 246L428 255L420 256L418 269L408 269L407 282Q405 285 393 283L390 262L377 264L374 260L364 262L358 253L344 255Z",
				345,244,-.076*up,0,-.8*up,function () {
					fabric("M376 224L394 219L408 236L414 271L407 285L394 285L388 263Z",392,235,.045*up,-up,-.6*up,3);
				});
			joint("M517 236L525 252L519 271Q503 279 490 278L479 302L470 301L468 292L460 303L451 302L451 292L446 301L435 297L434 287L439 276L429 273Q422 265 430 262L441 260L463 244Z",
				514,257,.052*back,0,-.77*back);
		}
		// Keep the original dial and numerals. Cover the painted hands inside
		// the hour ring, then run the clock from the illustrated time.
		function wallClock() {
			var ticks = Math.floor(t), f = t-ticks, TAU = 2*pi;
			var seconds = 12*3600+10*60+38+ticks;
			g.save(); g.translate(281.58,63.64);
			var dial = g.createRadialGradient(-2,6,1,0,1,14);
			dial.addColorStop(0,"#ad7246"); dial.addColorStop(.8,"#96603b"); dial.addColorStop(1,"#8b5533");
			oval(0,0,12.6,12.6,dial);
			for (var i=1;i<=60;i++) {
				g.rotate(TAU/60);
				g.fillStyle = i%5 ? "#56261292" : "#381b13";
				g.fillRect(-.19,15.9,.38,i%5 ? .6 : 1.04);
			}
			function hand(angle, length, width, tail, color) {
				g.save(); g.rotate(angle);
				g.strokeStyle = color; g.lineWidth = width;
				g.beginPath(); g.moveTo(0,tail); g.lineTo(0,-length); g.stroke();
				g.restore();
			}
			hand(TAU*(seconds%43200)/43200,9.6,1.26,1.25,"#211414");
			hand(TAU*(seconds%3600)/3600,12.45,.93,1.42,"#251514");
			var step = ease(f/.107) + .071*sin(pi*clamp((f-.082)/.083));
			var second = TAU*((seconds-1+step)%60)/60;
			hand(second,15.68,1.1,4.63,"#711416");
			hand(second,15.42,.67,4.52,"#ff5b35");
			g.rotate(second);
			oval(0,4.33,1.06,1.12,"#9c1c11");
			oval(0,0,1.28,1.28,"#35120e");
			oval(-.12,-.15,.57,.57,"#ffc573");
			g.restore();
		}
		// The butterfly approaches from above the grass, rests on the large
		// daisy and leaves to the left. Keep it clear of the face and cat.
		function butterfly() {
			var u = t%23;
			if (u >= 15.7) return;
			var flyIn = ease(u/5.27), leaving = ease((u-9.11)/6.59);
			var air = 1-flyIn+leaving;
			var x = 466.7 + 113*(1-flyIn) - 111*leaving;
			var y = 51.9 - 68*air;
			var rest = hold(u,4.97,.3,9.11,.27);
			x += (1-rest)*(6.5*sin(2.79*u)+2*sin(u*4.7));
			y += (1-rest)*(15*sin(1.43*u-.9)+5.5*sin(3.37*u)) - 8*leaving;
			g.save(); g.translate(x,y); g.rotate(-.43+.3*sin(2.17*u)*(1-rest));
			// The front pair folds over the warmer hindwings when perched.
			var flap = (1-rest)*(.51+.46*cos(26.8*u+sin(4*u))) + rest*(.35+.29*cos(3.33*u));
			g.scale(.72,.72);
			for (var i=-1;i<=1;i+=2) {
				g.save(); g.scale(i*(i<0 ? .74 : 1)*(.18+.82*flap),1);
				shape("M0 0C5-4 11 0 8 4Q6 8 1 3Z",i<0?"#eaa354":"#ffce78","#764523",.65);
				shape("M0 1Q1-6 10-9Q14-8 11-3Q9 1 0 1Z",i<0?"#ffe493":"#fff3c8","#714422",.72);
				shape("M7-8L10-9Q14-8 11-3L10-5L9-5Z","#704326");
				oval(6.1,-2.54,.73,.82,"#c17d3c");
				g.restore();
			}
			oval(.1,.3,.84,3.84,"#60371f");
			shape("M0-2Q-1-5-3-6M0-2Q1-5 2-5",null,"#522d16",.49);
			g.restore();
		}
		// Extra credit. Each wave has a short stick and button performance.
		// Use the same input timeline for the hands and the cabinet, including
		// when playback is paused, sped up or following the music clock.
		var shots = [.34,1.21,1.89,3.47,4.16,5.78,6.35,7.38,8.56,9.46,10.12,11.78,12.39,13.16];
		function stick(b) {
			b = (b+16)%16;
			return hold(b,.24,.42,1.76,.76) - hold(b,2.43,.5,4.4,.65)
				+ .42*hold(b,5.02,.74,6.28,.71) - .83*hold(b,7.16,.64,8.52,.72)
				+ hold(b,9.33,.5,11.4,.5) - .66*hold(b,12.5,.44,13.6,.65)
				+ .18*hold(b,14.27,.4,15.12,.49);
		}
		var cabinet;
		function sprites() {
			// Transparent pixel cels. The small palette keeps the trails and
			// impact flashes readable even at the angle of the CRT.
			function sprite(rows, colors) {
				var cv = document.createElement("canvas");
				cv.width=rows[0].length; cv.height=rows.length;
				var c=cv.getContext("2d");
				for (var y=0;y<cv.height;y++) {
					for (var x=0;x<cv.width;x++) {
						var col=colors[rows[y][x]];
						if (col) { c.fillStyle=col; c.fillRect(x,y,1,1); }
					}
				}
				return cv;
			}
			var plane = sprite([
				".......r.......",".......w.......","......wrw......","......www......",".....wwcww.....",
				"...w.wwcww.w...","...wwbcccbww...","..wwwwbbbwwww..","..rwwwwbwwwwr..",".rwwbbwwwbbwwr.",
				"wwbb..www..bbww","rb....rrr....br","......c.c......"
			],{w:"#fff9f5",b:"#829dff",r:"#ff4563",c:"#72faff"});
			var enemies = [];
			for (var i=0;i<4;i++) {
				enemies.push(sprite([i%2 ? "p...p...p" : "..p...p..",".p.ppp.p.",".ppwwppp.","ppppppppp","p.bpppb.p","..ppppp..",i%2 ? ".pp...pp." : "pp.....pp"],
					{p:i<2?"#ff7acc":"#65faff",w:"#fff5ce",b:"#320e54"}));
			}
			var bonus = sprite([
				".....www.....","....wbbbw....","...wbbbbbwo..","..wooooooow..",
				".wwrowwworww.","ooooooooooooo","..rrooooorro.","...w.....w..."
			],{w:"#fffdd5",o:"#ffbf39",b:"#74eaff",r:"#ff5840"});
			var score = sprite([
				"....www.www.www","..w.w...w.w.w.w",".wwwwww.w.w.w.w","..w...w.w.w.w.w","....www.www.www"
			],{w:"#ffff86"});
			return {ship:plane, targets:enemies, bonus:bonus, score:score};
		}
		function screen() {
			if (!cabinet) cabinet = sprites();
			var b = beat.count%16;
			function pilot(at) { return 47+32*stick(at-.39); }
			function target(col,row,at) {
				return [18+col*29+10*sin(at*.92+row*.61), 10+row*21+at*2.34+3*cos(at*1.35+col)];
			}
			function place(x,y) {
				// Perspective shear changes sign at the centre of the glass.
				g.translate(49+.316*y+.67*(x-47),66+1.035*y+(.45-.0048*y)*(x-47));
			}
			function pixel(x,y,w,h,color) {
				g.save(); place(x,y);
				g.fillStyle=color; g.fillRect(-w/2,-h/2,w,h); g.restore();
			}
			function cel(img,x,y,scale) {
				g.save(); place(x,y);
				g.transform(.68,.38-.004*y,.3,1,0,0);
				g.scale(scale,scale);
				g.drawImage(img,-img.width/2,-img.height/2); g.restore();
			}
			g.save(); g.globalAlpha=1;
			g.clip(new Path2D("M17 57L31 34L84 65Q104 114 149 235L150 249L83 290Z"));
			g.fillStyle=fade(59,40,91,215,"#120d3a","#202484");
			g.fillRect(10,29,147,170);
			// The curved horizon and reflections on the lower glass remain
			// visible through the phosphor at the edge of the playfield.
			g.fillStyle=fade(89,196,90,233,"#202484","#20248400");
			g.fillRect(51,198,110,37);
			g.imageSmoothingEnabled=false;
			for (var i=0;i<71;i++) {
				var starY=(i*39.38 + b*178/16*(1+i%3))%178-20;
				pixel(47+46*sin(i*432.78),starY,.4+i%4*.33,.84+i%3*.45,i%3?"#91ccff":"#fff0f4");
			}
			g.save(); place(70+4*sin(b*pi/8),11-8*cos(b*pi/8));
			g.transform(.73,.34,.24,1,0,0);
			oval(0,0,12,12,"#50cbef"); oval(-1,-1,11.6,11.5,"#58f1fa");
			oval(3,2,8,9,"#41a3de"); oval(1,-3,2.4,2,"#57d4f5");
			g.restore();
			// Resolve the first enemy intersecting each shot, front row first.
			// Re-evaluating these few events also supports a seek mid-wave.
			var hits=[], bonusHits=[], iShot, row, col, x, y, p, age, hit, slot;
			for (iShot=0;iShot<shots.length && shots[iShot]<=b;iShot++) {
				var fire=shots[iShot], travel=b-fire;
				x=pilot(fire);
				hit=false;
				for (row=2;row>=0 && !hit;row--) {
					for (col=0;col<3;col++) {
						slot=row*3+col;
						if (hits[slot]) continue;
						var contact=fire+(90 - row*21 - fire*2.34)/66.34;
						p=target(col,row,contact);
						contact=fire+(100-p[1])/64;
						if (contact>b) continue;
						p=target(col,row,contact);
						if (Math.abs(x-p[0])<10.6) {
							hits[slot]=contact; hit=true; break;
						}
					}
				}
				// The gold ship crosses the top of the cabinet after the wave.
				if (!hit && bonusHits.length<2) {
					contact=fire+(100-32)/64;
					if (contact<=b && contact>11.3 && Math.abs(x-bonusX(contact))<11.8) {
						bonusHits.push(contact);
						hit=true;
					}
				}
				if (!hit && travel<1.73) {
					y=100-travel*64;
					pixel(x,y,2.9,6.1,"#ff428c"); pixel(x,y-.7,1.49,5.4,"#fff8ab");
				}
			}
			function bonusX(at) { return 47+27.42*(13.45-at); }
			if (b>11.3) {
				x=bonusX(bonusHits[1]||b);
				if (bonusHits.length<2) {
					cel(cabinet.bonus,x,32,1.93);
					if (bonusHits.length) {
						g.globalAlpha=1-ease((b-bonusHits[0])/.31);
						pixel(x,32,18,4,"#fffbe7"); g.globalAlpha=1;
					}
				} else {
					age=b-bonusHits[1];
					g.globalAlpha=1-ease(age/.83);
					for (i=0;i<14;i++) {
						pixel(x+cos(i*2*pi/14)*age*38,32+sin(i*2*pi/14)*age*25,2.8,2.8,i%2 ? "#fff893":"#ffe12e");
					}
					g.globalAlpha=1-ease((b-15.27)/.73);
					cel(cabinet.score,x+6,31-8*age,1.86);
					g.globalAlpha=1;
				}
			}
			for (slot=0;slot<9;slot++) {
				col=slot%3; row=Math.floor(slot/3);
				p=target(col,row,hits[slot]||b);
				if (!hits[slot]) {
					var enter = ease(b/.59);
					cel(cabinet.targets[(row===0?2:0)+Math.floor(b*3)%2],p[0],p[1]-78*(1-enter),1.82);
				} else {
					age=b-hits[slot];
					if (age<.68) {
						g.globalAlpha=1-ease(age/.68);
						for (i=0;i<10;i++) {
							pixel(p[0]+cos(i*2*pi/10)*age*29,p[1]+sin(i*2*pi/10)*age*21,2.45,2.26,i%2 ? "#ffee87":"#ff80e3");
						}
						g.globalAlpha=1;
					}
				}
			}
			for (i=0;i<3;i++) {
				var fired=2.4+4.25*i, a=b-fired;
				if (a<0 || a>2.88 || (hits[i] && hits[i]<fired)) continue;
				p=target(i,0,fired);
				pixel(p[0]+(i===1?-5:3)*a,p[1]+42*a,2.2,4.2,"#ff777a");
			}
			x=pilot(b); y=113+3*sin(b*pi/2);
			pixel(x,y+14,4,5+2*sin(t*24),"#64f7ff");
			cel(cabinet.ship,x,y,2.04);
			g.globalAlpha=.14; g.fillStyle="#190d40";
			for (y=30;y<250;y+=2.4) g.fillRect(10,y,144,.45);
			g.restore();
		}
		// The plunger slides into the fixed rim, behind the next finger.
		function arcadeButton(depth,lift) {
			g.save();
			g.clip(new Path2D("M251.8 312Q259 309 276 309L275 316Q275 318 279 318L278.6 324C275 326 259 325.5 252 320Z"));
			g.drawImage(art,11.7,-.43,640,360);
			shape("M250 308H279V325H249Z",fade(251,316,276,315,"#5e306600","#262035ef"));
			g.translate(0,depth);
			var side = fade(252,319,279,322,"#ffbc3d","#864115");
			side.addColorStop(.17,"#c97510"); side.addColorStop(.39,"#ffad18"); side.addColorStop(.78,"#e78b12");
			shape("M252 326L253 314Q254 309 273 313L279 317L278 329Z",side,"#411823",.85);
			shape("M261 319L262 319L261.4 325L260.4 325Z","#ffe7a4");
			shape("M272 320L278 318L277 326L271 326Z","#8947179e");
			g.translate(266,316); g.rotate(.136);
			oval(0,0,13.38,4.34,"#612b1c");
			oval(0,.37,12.85,4.03,"#ffe082");
			oval(0,.04,12.65,3.84,fade(-8,-3,6,4,"#ffb217","#ffca53"));
			shape("M-11-1Q-8-3-3 0L-1 1Q-7 2-11-1Z","#fff3dec7");
			g.globalAlpha=.46-.25*lift;
			oval(3+.32*depth,-1.66,3.6+lift,1.08,"#934508");
			g.restore();
		}
		// Keep the ring fixed to the hand. The first joint rolls forward
		// and the last two straighten as the fingertip meets the cap.
		function arcadeTap(press) {
			var lift=1-ease(press/.36);
			var depth=4.35*ease((press-.36)/.5)-1.05;
			var bend=depth*.28-.93*lift;
			var x=268+.44*depth-.67*lift, y=314.45+depth-1.95*lift;
			var jointX=270.3+1.52*bend, jointY=292.4+2.2*bend;

			// Extend the cabinet and the blue key behind her finger.
			fabric("M258 315L262 289L281 271L284 280L272 316Z",270,294,0,5.9,.62,2);
			shape("M274 282L281 282.4L283 288L272 288Z",fade(274,284,276,285,"#44172500","#411929"));
			shape("M270 282L281 282.5",null,"#32171d",.54);
			// The far side of the key remains in shadow under the index.
			shape("M268 295Q277 296 279 300L278 305.6L268 305.6Z",fade(269,299,275,299,"#10598100","#074360"));
			shape("M265 304.5L279 304.6L277 315L265 315Z",fade(265,306,274,310,"#35598100","#271829"));
			shape("M266 305Q272 306 277 305",null,"#162239b3",.68);
			arcadeButton(depth,lift);

			var outline=new Path2D();
			outline.moveTo(299,274.42);
			outline.lineTo(289.8,274.66);
			outline.quadraticCurveTo(287,274.7,284.8,276.82+.42*bend);
			outline.lineTo(jointX+1.35,jointY-1.6);
			outline.quadraticCurveTo(jointX-.08,jointY-.15,jointX-.35,jointY+1.3);
			outline.bezierCurveTo(jointX-1.1,jointY+6,x-2.77,y-4.8,x-2.93,y-2.1);
			outline.bezierCurveTo(x-3.12,y-.3,x+.45,y+.68,x+2.42,y-.42);
			outline.bezierCurveTo(x+7.38,y-3.43,278.8,299.62,282.55,295.2);
			outline.lineTo(302,284);
			outline.lineTo(302,279);
			var skin=fade(282,275,281,315,"#ffa672","#f99265");
			skin.addColorStop(.65,"#fda372");
			shape(outline,skin);
			g.save(); g.clip(outline);
			// Keep the grain of the original painting inside the silhouette.
			fabric("M271 297L273 292L287 276L296 275L296 280L290 281L279 297L274 302L270 302Z",290,277,-.09*bend,0,0,2);
			var shade=g.createRadialGradient(281,298,1,281,298,7);
			shade.addColorStop(0,"#83332598");
			shade.addColorStop(1,"#9f422900");
			g.fillStyle=shade; g.fillRect(274,291,14,14);
			oval(jointX+1.32,jointY+1.5,.24,.55,"#bd572d51");
			g.translate(x,y); g.rotate(-.094*bend);
			shape("M-3.4-2Q-3.1-7 .58-10.16C5-10.5 3.6-3.8 1.24-1.76Q-.04-.91-3.4-2Z",fade(0,-10,2,-2,"#ff997d","#ee805f"));
			shape("M-.13-9.95Q1.83-10.5 3.04-8.44M3.04-7.26Q2.97-3.69 1.02-1.94",null,"#963a24b8",.42);
			shape("M-2.28-2.02Q-.46-1.33 1.13-1.86",null,"#ffb18bcc",.4);
			g.restore();

			shape(outline,null,"#421c1582",1.08);
			shape(outline,null,"#321318",.57);

			// The middle finger and silver ring pass in front of the index.
			g.save();
			g.clip(new Path2D("M297 272L311 271L311 293L290 306L285 315C280.1 319.1 274 319 275.1 316C277.15 309.4 277.6 304.5 278.49 299.5Q278.8 298 279.8 296.7L288.3 284.6Q289.9 281.5 293.4 281.5L300.8 281.5Q300.9 276 297 274.5Z"));
			g.drawImage(art,0,0,640,360);
			g.restore();
		}
		// The lever turns about its socket. Its ball and the fingers wrapped
		// around it share the same circular path, while the wrist rolls less.
		function arcade() {
			var b = beat.count%16, press = strike(shots,16,.34);
			var turn = .6*stick(b)+.2*(stick(b-.12)+stick(b+.12));
			screen();
			var hand=cut("M203 270L205 261Q203 254 207 251L215 244Q215 236 221 235L235 230Q240 226 245 230L254 235L269 254Q279 256 297 249L297 274L285 274L277 282.5L263 282Q250 287 240 280Q232 283 220 278L216 285Q214 287 210 281Z");
			g.save(); g.globalAlpha=1;
			// Stop at the cuff and behind the stationary hand on the buttons.
			g.clip(new Path2D("M180 214H288V274L276 284L266 305H180Z"));
			g.drawImage(hand.base,hand.x,hand.y,hand.base.width/1.5,hand.base.height/1.5);
			g.save();
			g.clip(new Path2D("M202 252L216 239L221 237L222 265L202 264Z"));
			g.drawImage(art,17,1.12,640,360);
			g.restore();
			// Carry the texture of the control panel behind the vacated grip.
			g.save();
			g.clip(new Path2D("M202 263L242 266L237 286L231 295L216 294L213 290L202 277Z"));
			g.drawImage(art,11,.79,640,360);
			shape("M208 265L239 266L235 295L217 294L209 291Z",fade(219,265,216,293,"#9a3673","#ef5994"));
			shape("M208 265L217 265L211 291L204 290Z",fade(206,272,214,275,"#7e377300","#ff6699"));
			shape("M202 264L230 265",null,"#3c1729",1.4);
			shape("M204 288L239 290L239 299L214 295Z",fade(214,286,213,293,"#c74381","#452957"));
			g.globalAlpha=.23; g.drawImage(art,37,-6,640,360);
			g.globalAlpha=1;
			shape("M208 279Q218 288 247 288L253 266L213 265Z",fade(214,276,230,279,"#35163200","#281635ce"));
			g.restore();
			// The bezel stays put, including when the shaft leans to the left.
			shape("M216 293Q227 294 233 296L231 301L217 300Z","#382625");
			shape("M217 293.7Q222 293.9 233 296",null,"#ac7680",.67);
			g.save(); g.translate(223.35,299.12);
			g.rotate(.158);
			oval(0,0,11.3,3.56,"#0f0b13");
			g.restore();
			var angle=.184*turn;
			// Keep the bottom of the shaft inside the rim even at full throw.
			g.save(); g.translate(223.35,299.12);
			g.clip(new Path2D("M-25 -51H25V0L10 2Q0 5-11 0L-25 0Z"));
			g.rotate(.276+angle);
			var chrome=fade(-5,0,5,0,"#211a21","#1c1319");
			chrome.addColorStop(.27,"#0a0a0d"); chrome.addColorStop(.32,"#524645");
			chrome.addColorStop(.4,"#fff6d7"); chrome.addColorStop(.51,"#fffcfa");
			chrome.addColorStop(.59,"#cfa071"); chrome.addColorStop(.7,"#4e3631");
			chrome.addColorStop(.83,"#312324"); chrome.addColorStop(.91,"#a38b76");
			g.fillStyle=chrome; g.fillRect(-5.2,-34,10.4,40);
			g.fillStyle="#16121b88"; g.fillRect(-5.2,-24,10.4,7.2);
			g.restore();
			// Offset from the socket at (223.35,299.12) to the ball at rest.
			var dx=9.53*(cos(angle)-1)+33.57*sin(angle);
			var dy=9.53*sin(angle)+33.57*(1-cos(angle));
			g.save();
			pose(232.88,265.55,-(dy+.157*dx)/55+.005*(stick(b-.17)-turn),dx,dy);
			draw(hand);
			shape("M275 282L285 273L297 273L297 282Z","#a76249");
			shape("M272 282L293 282",null,"#361c26",.65);
			g.restore();
			g.restore();
			g.save(); g.globalAlpha=1;
			fabric("M278 261L302 258L303 275L278 276Z",288,268,0,0,0,6);
			arcadeTap(press);
			g.restore();
			light(265,322,13,6,"#ffd348",press*.52);
			light(85,168,38,26,"#60ddff",press*.22);
		}
		function twitch(offset) {
			var u = (t+offset)%13.7;
			return hold(u,2.4,.095,2.59,.24) - .39*hold(u,2.83,.1,2.98,.29) + .61*hold(u,8.2,.18,8.47,.24);
		}
		function cat(path,x,y,ear,ex,ey) {
			var p = t*1.87+.53*sin(t*.71)+x;
			var asleep = sin(p) - .2*cos(2*p);
			joint(path,x,y,.008*asleep,0,-1.26*asleep,function () {
				if (ear) joint(ear,ex,ey,.24*twitch(x%4));
			});
		}
		// The shoulder rises under the fur. The chin, front paw and tail
		// stay on the blanket. Leave a short rest after each exhale.
		function hearthCat() {
			var phase = (t*.31+.028*sin(t*1.23))%1;
			var inhale = hold(phase,0,.38,.405,.52)*(.94+.06*sin(t*.79));
			var ribs = cut("M359 241Q369 215 392 209Q411 203 432 204L429 229L430 242L403 240L371 245Z",3);
			g.save();
			g.translate(408,243);
			g.scale(1+.006*inhale,1+.046*inhale);
			g.translate(-408,-243);
			draw(ribs);
			g.restore();
			var flick=twitch(0);
			if (flick) joint("M458 218L466 204Q470 197 473 205L478 219Z",470,218,.14*flick);
			// His fingers settle into the blanket beside the sleeping cat.
			var u = t%19;
			var stroke = hold(u,2,.97,3.1,1.8) + .86*hold(u,5.22,1.38,6.62,1.59) + hold(u,13,1.1,14.1,1.7);
			joint("M454 262L457 252L471 238L504 222L550 218L563 232L519 238L487 270Z",546,226,.018*stroke,1.45*stroke,0);
		}
		function accents(air, breeze, pulse) {
			var tap, u = t%19, a;
			switch (id) {
			case "afterhours":
				tap = strike([0,1,2.5,3.5,5,6],8,.5);
				joint("M306 188Q315 177 325 189L319 208L313 235L310 231L306 251L301 253L292 233L294 214Z",314,191,.055*air-.081*tap,0,-.65*tap);
				cat("M359 305L357 274L379 275L411 262Q491 242 503 322L455 329L397 314Z",397,310,"M400 279L411 262L418 279Z",412,278);
				wallClock(); dryer(); break;
			case "sundial":
				joint("M565 162L580 115L588 137L597 165L592 170L572 170Z",580,162,.061*breeze,4.8*sin(t*.5),1.1*sin(t*2));
				joint("M549 -2L595 -3L614 29L600 68L568 56L562 26Z",588,0,.054*breeze);
				joint("M312 3L329 10L340 44L323 60L308 45Z",320,8,.08*sin(t*1.23));
				ripples(578+5*sin(t*.5),169,17,2.3); break;
			case "hearth":
				hearthCat(); break;
			case "jelly":
				joint("M258 218L278 224L291 261L288 267L272 284L267 279L266 267L261 251Z",264,226,.057*air+.025*pulse);
				jellies(); break;
			case "wavelength":
				joint("M490 25Q568 25 589 109L563 105L517 60L479 59Z",511,34,.04*breeze);
				fabric("M158 99L199 119L184 177L140 236L128 211Z",170,117,.037*breeze,1.3*breeze);
				fabric("M540 197L569 163L616 189L638 236L600 242Z",585,231,.036*breeze);
				surf(); break;
			case "bluehour":
				tap = strike([0,1,2.57,3.63,5,6],8,.54);
				joint("M121 222L147 220L165 247L182 270L182 279L178 280L175 303L165 316L137 316L132 278L133 269L122 245Z",125,232,.033*pulse+.032*tap,-.68*tap,-1.15*tap);
				break;
			case "fieldwork":
				cat("M421 243L419 192L449 193Q488 138 567 143Q643 146 644 233L608 255L522 268L481 270Z",490,263,"M479 192L501 156L511 191Z",497,189);
				fabric("M484 261L531 234L618 239L565 299L496 292Z",578,258,.08*hold(u,4,.84,5,1.9));
				break;
			case "zenith":
				a = hold(u,2.1,2.6,6.3,3.1)+.56*hold(u,13,1.6,16,2);
				joint("M341 237L350 223L350 216L383 215L405 237L395 255L368 263L353 251Z",383,251,.009*air,-1.1*a,-3.9*a-.8*air,function () { vapour(365,219,.32); });
				fabric("M506 137L558 152L570 244L526 292L506 276L533 214Z",534,155,.021*air);
				break;
			case "fern":
				cat("M342 306L363 277L393 283L421 276L444 290L438 318L384 316Z",377,314);
				joint("M287 60L310 54L323 90L319 152L295 115Z",301,67,.037*breeze);
				tea("M197 151L197 119L203 104L246 104L252 132L238 157L231 181L198 174Z",222,165,223,108,air);
				break;
			case "cosmos":
				fabric("M269 114L297 113L314 182L289 184L273 156Z",283,132,.05*air);
				fabric("M101 86L136 50L174 48L169 87L109 136L91 111Z",163,69,.055*breeze);
				break;
			case "tokyo":
				arcade();
				cat("M583 173Q596 139 640 151L644 179L614 177Z",615,176);
				joint("M144 48L145 25L156 27L158 42L154 52Z",148,46,.16*sin(t*2));
				break;
			case "paper":
				// Keep both hands on their supports. The cat follows the moth.
				joint("M409 198L414 146L432 155L446 143L453 162L462 176L449 197L434 203Z",433,192,.11*sin(1.55*t-.44)-.035,0,.74*sin(t*3.1-.43),function () {
					joint("M414 167L416 146L432 161Z",422,163,.18*twitch(1));
				});
				fabric("M288 270L305 249L360 246L389 253L385 265L334 268Z",303,266,-.019*(1+breeze));
				break;

			case "mango":
				cat("M322 303Q348 235 423 252L450 246L471 285L486 294L471 342L366 345Z",439,337,"M422 274L445 249L449 281Z",435,276);
				fabric("M338 328Q391 326 426 305L464 317L468 343L350 352Z",411,337,.04*hold(u,5,.8,6,1.43));
				joint("M187 134L218 137L242 177L228 201L202 159Z",204,142,.038*breeze);
				break;
			case "alpine":
				joint("M359 52L374 52L375 70L368 98L353 96Z",365,53,.147*breeze);
				cat("M570 226L593 208L640 212L644 260L583 263Z",598,257,"M594 234L610 214L617 233Z",607,233);
				break;
			case "koi": pond(); break;
			case "vinyl":
				pads();
				joint("M62 190L64 176L78 162L90 162L96 168L86 190L83 204L73 211L51 207Z",68,203,.23*hold(t%9.3,1.7,.26,2.2,.64)-.08*sin(t*2));
				joint("M114 222L126 211L141 201L154 204L159 216L151 224L132 228Z",128,222,-.15*twitch(3));
				break;
			case "tide":
				cat("M145 258L153 222L172 229L203 223L246 226L277 249L252 286L190 281Z",195,277,"M148 248L153 221L171 241Z",160,244);
				joint("M201 255L212 230L246 214L260 234L223 249L203 272Z",249,230,.014*air,-.55*air,-.84*sin(t*1.87+.53*sin(t*.71)+195));
				ripples(514,191,24,2.6);
				break;
			case "solstice":
				a = hold(u,1.39,1.46,4.09,1.17) - .61*hold(u,9,1.65,12.35,2.22);
				joint("M303 262L314 241L296 225L298 198L339 204L359 198L374 179L378 196L393 180L406 232L392 255L359 269Z",368,245,.093*a-.026*air,0,.86*air,function () {
					joint("M374 208L391 179L399 198L394 217Z",388,209,.214*twitch(.12));
					if (twitch(.14)>.6) shape("M341 211Q347 216 352 214L352 210L346 208Z","#533934","#261e25",.54);
				});
				break;
			case "maple":
				joint("M360 46L375 46L373 91L355 91Z",367,46,.184*breeze);
				cat("M259 294L266 270L301 256L358 243L364 263L330 291Z",315,292,"M271 273L282 257L293 270Z",282,270);
				tea("M435 164L436 138L477 137L485 162L480 203L462 190L443 179Z",461,186,456,140,air);
				ripples(72,270,12,2.2);
				break;

			}
		}
		function tea(path,x,y,cx,cy,air) {
			var lift = hold(t%22,1.3,2.27,5.2,2.83) + .54*hold(t%22,13.3,2,16,2.5);
			joint(path,x,y,.009*air,.65*air,-2.7*lift-.85*air,function () {
				vapour(cx,cy,.37);
			});
		}
		// One more post. Trace the cels at the resolution of the drawing. The
		// portrait and the grip need different pivots, especially in tall crops.
		function phoneListener() {
			var sx = 640 / 1672, sy = 360 / 941;
			// Blend the ends of the painted folds and loose hair into the
			// stationary upholstery and wall. Cache the cels at source size.
			function cel(x, y, w, h, outline, feather, paint) {
				var canvas = document.createElement("canvas");
				canvas.width = w; canvas.height = h;
				var ink = canvas.getContext("2d"), path = new Path2D(outline);
				ink.translate(-x, -y);
				ink.clip(path);
				if (paint) { ink.save(); paint(ink); ink.restore(); }
				else ink.drawImage(art, 0, 0, 1672, 941);
				ink.globalCompositeOperation = "destination-out";
				ink.lineJoin = "round";
				for (var i = 8; feather && i > 0; i--) {
					ink.globalAlpha = 1/i;
					ink.lineWidth = feather*i/4;
					ink.stroke(path);
				}
				return function () { g.drawImage(canvas, x, y); };
			}
			var sweater = cel(226,363,580,498, "M228 616Q275 398 406 434L475 366L568 412L636 492Q737 482 798 583L723 672L609 724L540 835L300 840Z", 37);
			// The stray hairs in front of the print are inked on the head
			// layer. Keep the straight edges of the print and the vine still.
			var profile = cel(276,10,571,515, "M416 462L360 451L299 356L298 237L324 142Q347 74 423 62L538 21L681 31L737 69L819 121L846 247L830 418L725 525L585 522L538 491L477 504Z", 14, function (ink) {
				ink.drawImage(art, 0, 0, 1672, 941);
				ink.save(); ink.globalCompositeOperation = "destination-out";
				ink.fill(new Path2D("M656 54L830 48L830 209L794 202Q782 197 767 194Q763 167 738 168Q742 158 750 158L730 159Q732 136 713 125Q720 136 721 148Q700 121 677 115L668 111Z"));
				ink.fill(new Path2D("M282 116L365 91L366 140L352 138L339 162L337 184L328 208L297 253L276 218Z"));
				ink.restore();
				ink.strokeStyle = "#291d22"; ink.lineWidth = 1.6;
				ink.stroke(new Path2D("M677 114Q711 117 722 136M744 158C769 158 775 187 767 194"));
			});
			var lock = cel(681,362,102,165, "M744 366L766 367L775 436L733 521L690 517L683 456L708 436Z", 9);
			var smile = cel(611,401,84,68, "M616 413L653 404L680 427L685 447L673 462L620 454Z", 10);
			var wallPrint = cel(684,92,119,115,"M685 100L717 105L754 134L785 156L783 201L711 194Z", 12, function (ink) {
				ink.translate(696,96); ink.scale(1.97,1.42); ink.drawImage(art,-747,-87,1672,941);
			});
			// Cut at the case edge. Thumb, case and fingers are painted in
			// depth order in the same wrist coordinate system.
			var grip = cel(731,392,287,328, "M745 666L777 620C789 606 789 584 798 566L809 544L826 544Q854 533 877 525L921 419Q930 401 944 404L987 409Q1006 412 1000 432L967 504Q975 516 958 521L948 543Q963 544 957 556Q952 562 941 565L936 576Q948 587 927 600L902 609Q899 610 897 621Q892 634 877 639L863 648L838 661L805 706Q778 675 745 666Z", 0);
			var glass = cel(768,340,287,247, "M782 550L808 414L899 369L938 351L1020 367L1030 444L971 569L820 571Z", 19, function (ink) {
				ink.drawImage(art, 0, 74, 1672, 941);
				ink.beginPath(); ink.rect(886,340,163,246); ink.clip();
				ink.translate(0,349); ink.scale(1,3.1); ink.drawImage(art,0,-320,1672,941);
			});
			var cuff = cel(731,594,99,128, "M743 663L780 611L813 626L811 693L804 706L779 681L746 669Z", 2, function (ink) {
				ink.drawImage(art,76,19,1672,941);
			});
			var couch = cel(728,519,260,226, "M774 619L786 586L800 550L913 546L956 562L948 595L908 619L844 670L804 709L748 661Z", 7, function (ink) {
				ink.translate(759,548); ink.scale(3,2.6); ink.drawImage(art,-1122,-599,1672,941);
			});
			// Continue the painted window and sill behind the rising steam.
			var sill = cel(1427,527,108,141, "M1435 583L1440 564L1463 553L1490 532L1514 538L1526 593L1524 660L1433 660Z", 7, function (ink) {
				ink.drawImage(art, 104, .8, 1672, 941);
				ink.beginPath(); ink.rect(1430, 530, 100, 50); ink.clip();
				ink.drawImage(art, 502, 189, 1672, 941);
			});
			function coffee() { sill(); vapour(1484,662,1); }
			// Give each passage time to read. The first drag has a sound cue.
			var strokes = [[5.9, .84, .72], [16.8, .65, .61], [29.45, .91, .81]];
			var blinks = [2.68, 5.26, 9.56, 15.74, 20.32, 28.45, 32.38];
			function hold(v, start, end, attack, release) {
				return ease((v-start)/attack) * ease((end-v)/release);
			}
			function thumb(flex, lift) {
				// The thumb comes from behind the palm. The phone rim occludes
				// the pad during contact. Only the distal joint lifts on return.
				g.save();
				var knuckle = 857 + 2*flex - 4*lift, bend = 493 - 16*flex;
				var y = 483 - 23*flex, x = 895 + 10*flex - 8*lift;
				var p = new Path2D();
				p.moveTo(808, 549);
				p.quadraticCurveTo(815, 530, 821, 526);
				p.bezierCurveTo(840, 511 - 7*flex, knuckle-10, bend+5, knuckle, bend);
				p.bezierCurveTo(knuckle+8, bend-3, x-21, y+8, x-3, y+1);
				p.quadraticCurveTo(x+6, y-3, x+9, y+11);
				p.quadraticCurveTo(x-3, y+26, knuckle+10, bend+21);
				p.quadraticCurveTo(857-4*flex, 527-5*flex, 849, 545);
				p.lineTo(814, 574);
				var skin = fade(832,538,x,y,"#c78966","#e8a27e");
				skin.addColorStop(.52, "#db936b");
				shape(p, skin, "#6b3930", 1.35);
				g.clip(p);
				g.save(); g.translate(knuckle,bend);
				shape("M3 4Q6 5 8 9M6 4L8 6", null, "#974c394f", 1);
				g.restore();
				g.save(); g.translate(x,y); g.rotate(-.41-.16*flex);
				shape("M-18 1Q-12-2 1 0L3 4Q-2 7-16 6Q-20 5-18 1Z", "#e0a185", "#99583e", .95);
				shape("M-15 2L-3 1", null, "#f3c0a5", 1.1); g.restore();
				shape("M829 535Q841 528 848 539", null, "#9a5a3f", 1.4);
				g.restore();
			}
			function eyes(close, glance) {
				g.save();
				// Keep the irises under the upper lashes as the gaze travels back down the page.
				if (glance > .01) {
					g.save(); g.clip(new Path2D("M644 330Q666 333 682 338Q676 350 668 354Q651 350 644 330Z"));
					g.drawImage(art, -glance * 1.3, -glance * 2.2, 1672, 941); g.restore();
				}
				if (close > .01) {
					var v = close, rim = "#321d18";
					g.globalAlpha = clamp(v*5);
					var skin = fade(655,321,654,359,"#c5845e","#d29977");
					skin.addColorStop(.46,"#cd906b");
					// Both lids follow the perspective of the face and meet the
					// lower lash lines. Leave the lid crease and brows in place.
					var near = new Path2D();
					near.moveTo(633,323);
					near.quadraticCurveTo(659,323,696,331);
					near.lineTo(695,346);
					near.lineTo(681-8*v,337+17*v);
					near.quadraticCurveTo(658,331+23*v,642,328+11*v);
					shape(near,skin);
					var lash = new Path2D();
					lash.moveTo(636,324+12*v);
					lash.quadraticCurveTo(652,327+27*v,686-11*v,332+22*v);
					lash.lineTo(692-12*v,334+21*v); lash.lineTo(685-12*v,336+21*v);
					lash.lineTo(691-13*v,341+18*v); lash.lineTo(681-11*v,338+20*v);
					lash.quadraticCurveTo(653,331+25*v,636,324+12*v);
					shape(lash,rim);
					g.save(); g.translate(673-3*v,339+17*v);
					shape("M-6-1Q-2 1 2 4L0 0L4 3L2-1",rim);
					g.restore();
					var far = new Path2D();
					far.moveTo(713,355); far.quadraticCurveTo(721,347,732,352);
					far.lineTo(731,355); far.lineTo(729-10*v,357+16*v);
					far.quadraticCurveTo(717,355+18*v,712,357+10*v);
					shape(far,fade(720,350,720,372,"#c18963","#d19874"));
					var edge = new Path2D();
					edge.moveTo(712,356+11*v);
					edge.quadraticCurveTo(718,349+24*v,731-10*v,354+17*v);
					edge.lineTo(736-10*v,359+15*v);
					edge.quadraticCurveTo(721,354+22*v,712,358+10*v);
					shape(edge,rim);
				}
				g.restore();
			}
			return function () {
				var v = t % 36, swipe = 0, lift = 0, glance = 0, follow = 0, blink = 0;
				for (var i = 0; i < strokes.length; i++) {
					var u = v - strokes[i][0], duration = strokes[i][2];
					swipe += strokes[i][1] * (hold(u,-.14,duration+1,duration,.89) - .13*hold(u,-.5,.05,.27,.23));
					lift += .77 * hold(u,duration-.03,duration+1.14,.29,.39);
					glance += hold(u,-.07,6.25,.67,5.1);
					follow += hold(u,.24,6.50,1.39,4.8);
				}
				for (var j = 0; j < blinks.length; j++) {
					blink = Math.max(blink, hold(v-blinks[j],-.09,.17,.082,.12));
				}
				// A smile as she reads, then a longer pause to listen.
				var rest = .39*hold(v,11.66,14.64,1.48,1.42) + hold(v,21.81,27.96,2.38,2.18);
				blink = Math.max(blink, hold(v,12.57,13.59,.26,.36), hold(v,23.14,26.38,.34,.51));
				var inhale = sin(t*1.22-.3) + .13*sin(t*2.44+.6);
				// Let the gaze lead the chin. Keep the rhythm subtle until she
				// leans back, then settle the shoulders and head together.
				var sway = sin(t*.75-.57) + .35*sin(t*1.51);
				var nod = .005*sway + (.0015+.004*rest)*sin(.25*rhythm-.94) - .006*follow - .03*rest;
				g.save(); g.scale(sx,sy);
				coffee();
				g.save(); pose(480,805,-.0014*inhale-.004*rest,-1.6*rest,-1.84*inhale-1.3*rest); sweater(); g.restore();
				// Continue the sunset in the narrow part of the print
				// uncovered when she tips her head back.
				wallPrint();
				g.save();
				pose(499,399,nod,-.9*inhale-4*rest,-2*inhale-2.2*rest);
				profile();
				g.save(); pose(746,380,.009*sin(.25*rhythm-1.42)+.012*sin(1.22*t-1)+.037*rest);
				lock(); g.restore();
				eyes(blink,glance);
				var grin = .09*hold(v,1.3,5.62,1.54,2.26) + .102*hold(v,10.25,16.77,1.84,2.88) + .089*rest;
				if (grin) { g.save(); pose(675,439,grin); smile(); g.restore(); }
				light(705,409,92,103,"#93b0ff", .046 * glance);
				g.globalAlpha = 1;
				g.scale(1/sx,1/sy); face();
				g.restore();
				// Extend the window mullion and upholstery behind the hand.
				// They stay registered with the room when the wrist rolls.
				glass(); couch(); cuff();
				var angle = .0025*sin(.72*t) + .002*inhale - .006*swipe + .018*rest;
				pose(776,681,angle,0,-.6*inhale);
				thumb(swipe,lift);
				grip();
				g.restore();
			};
		}
		var readPhone;

		if (id === "gym" || id === "novel" || id === "sleeper" || id === "sketch") {
			atlas = new Image();
			atlas.onerror = function () { art.src = "thumbs/listening/" + id + ".webp"; };
			var sheet = id === "gym" ? "jog" : id === "novel" ? "reader" : id === "sketch" ? "atelier" : "doze";
			atlas.src = "scenery/listening/" + sheet + ".webp";
		}
		// Cut the moving parts once at the native resolution of the scene or sprite sheet.
		function part(x, y, w, h, outline, soft, offset, source) {
			var canvas = document.createElement("canvas");
			canvas.width = w; canvas.height = h;
			var ink = canvas.getContext("2d"), path = new Path2D(outline);
			ink.translate(-x,-y);
			ink.clip(path);
			ink.drawImage(source || atlas || art,0,-(offset || 0));
			if (soft) {
				ink.globalCompositeOperation = "destination-out";
				ink.lineJoin = "round";
				for (var i = 8; i; i--) {
					ink.globalAlpha = 1/i;
					ink.lineWidth = soft*i/4;
					ink.stroke(path);
				}
			}
			return canvas;
		}
		var mist;
		function vapour(cx, cy, scale) {
			if (!mist) mist = window.SSO.kit.glow("#ffdfc7", 64, .19);
			// Sample the air at the time it left the cup. Each curl drifts
			// upward, spreading out and losing density as it cools.
			g.save(); g.translate(cx,cy); g.scale(scale,scale);
			for (var j = -1; j <= 1; j++) {
				for (var i = 0; i < 72; i++) {
					var h = i/72, age = 3.4*h + 1.18*h*h, wind = t - age;
					var x = (4 + h*14)*sin(wind*1.52) + h*21*sin(.87*wind);
					x += 3*sin(2.91*wind + j) + j*(7 + 9*h*sin(2.36*wind + j));
					var r = 7 + h*15 + 2*sin(3.1*wind+j);
					var density = .79 + .25*sin(1.73*wind + j*1.8) + .17*sin(4.1*wind+j);
					g.globalAlpha = (j ? .42 : .72)*density*ease(h*16)*ease((1-h)*1.36)/r;
					g.drawImage(mist, x-r, -131*h-r, 2*r, 2*r);
				}
			}
			g.restore();
		}

		// First take. Render in the painting's coordinates. Both the key
		// hinges and the fingertips use the same projected keyboard.
		function firstTake() {
			var notes = [], pressed = [], right = [], wrist = [];
			function hit(note, at, length, velocity) {
				notes.push([note,at,length,velocity]);
			}
			// Marigold groove has a 16-bar phrase, with the lead coming in
			// after three bars. Time the chords just behind the backbeat.
			var chords = [[50,54,57],[49,52,57],[49,52,56],[47,52,56]];
			var harmony = [0,1,2,1,0,1,0,3,2,0,1,0,0,2,3,1];
			var lead = [
				[],[],[],[0,66,1,59,3,61,4,64],
				[0,62,3,64,5,66],[0,66,3,66,5,64],[1,59,2,61,4,62],[0,64,1,59,3,61,4,64],
				[0,61,3,64,5,66,7,68],[1,59,3,66,5,64],[1,59,2,61,4,64,7,61],[1,59,3,61,4,62],
				[0,62,3,66,5,68,7,69],[0,57,3,56],[1,61,2,62,4,64,7,62],[0,66,1,61,3,62,4,66]
			];
			for (var bar = 0; bar < 16; bar++) {
				var line = lead[bar], chord = chords[harmony[bar]];
				wrist.push([bar*4+.5,1], [bar*4+2.5,.79], [bar*4+3.5,.57]);
				for (var c = 0; c < 3; c++) {
					var note = chord[c], lag = .022*c;
					hit(note,bar*4+.5+lag,.41,.97);
					hit(note,bar*4+2.5+lag,.32,.8);
					hit(note,bar*4+3.5+lag,.25,.72);
				}
				for (var i = 0; i < line.length; i += 2) {
					var duration = Math.min(1.13,((line[i+2] || 8)-line[i])*.5-.13);
					var pitch = line[i+1]+12;
					right.push([pitch,bar*4+line[i]*.5,duration]);
					hit(pitch,bar*4+line[i]*.5,duration,1);
				}
			}
			function play(beatTime) {
				for (var k = 47; k <= 81; k++) pressed[k] = 0;
				for (var i = 0; i < notes.length; i++) {
					var n = notes[i], dt = (beatTime-n[1]+64.25)%64-.25;
					if (dt < -.15 || dt > n[2]+.19) continue;
					pressed[n[0]] = n[3]*ease((dt+.14)/.16)*ease((n[2]+.18-dt)/.18);
				}
			}
			function keyPoint(i, d, drop) {
				var x = 481+18.25*i+.133*i*i;
				var front = 633+.22*(x-489);
				var back = x+139-.075*(x-490);
				return [x+(back-x)*d,front+(479+.158*back-front)*d+(drop || 0)];
			}
			var pitches = [0,2,4,5,7,9,11];
			var whites = [], blacks = [], byNote = [];
			for (i = -3; i < 38; i++) {
				var degree = (i+4)%7;
				var midi = 60+12*Math.floor((i-17)/7)+pitches[degree];
				byNote[midi] = { pos:i+.5, dark:false };
				whites.push(midi);
				if (degree !== 2 && degree !== 6) {
					byNote[midi+1] = { pos:i+1, dark:true };
					blacks.push(midi+1);
				}
			}
			function quad(a,b,c,d,fill,stroke) {
				g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.lineTo(c[0],c[1]); g.lineTo(d[0],d[1]);
				g.closePath(); g.fillStyle = fill; g.fill();
				if (stroke) { g.lineWidth = 1.3; g.strokeStyle = stroke; g.stroke(); }
			}
			function ivory(note) {
				var i = byNote[note].pos-.5, down = pressed[note] || 0;
				var a = keyPoint(i,0,down*8), b = keyPoint(i+1,0,down*8);
				var c = keyPoint(i+1,1), d = keyPoint(i,1);
				var pink = fade(a[0],a[1],a[0]+15,a[1]-104,"#f5bda9","#77426d");
				pink.addColorStop(.41,"#de9db2"); pink.addColorStop(.84,"#c4869e");
				var edge = fade(a[0],a[1],a[0]-5,a[1]+35,"#c57c89","#6b3958");
				edge.addColorStop(.4,"#a66577");
				quad(a,b,[b[0]-3,b[1]+34-down*7],[a[0]-3,a[1]+34-down*7],edge,"#341b31");
				quad(a,b,c,d,pink,"#52293e");
				quad(a,d,[d[0]+2.3,d[1]],[a[0]+1.5,a[1]],"#fff1c83b");
				quad(a,b,[b[0]+2,b[1]-1.6],[a[0]+2,a[1]-1.6],"#ffeac9ab");
				if (down) {
					g.globalAlpha = down;
					quad(a,b,c,d,"#e7658038");
					quad([a[0]+.6,a[1]],d,[d[0]+2,d[1]],[a[0]+7,a[1]+1],"#58254468");
					g.globalAlpha = 1;
				}
			}
			function ebony(note) {
				var i = byNote[note].pos, down = pressed[note] || 0;
				var h = -13+6*down;
				var a = keyPoint(i-.255,.385,h), b = keyPoint(i+.255,.385,h);
				var c = keyPoint(i+.255,1,-6), d = keyPoint(i-.255,1,-6);
				var l = [a[0]-4,a[1]-h], r = [b[0]-3,b[1]-h];
				quad(l,r,[r[0]+12,r[1]+4],[l[0]+5,l[1]+4],"#622c597a");
				quad(r,c,[c[0]+7,c[1]+6],[r[0]+12,r[1]+4],"#3a10353d");
				quad(l,r,b,a,"#201425","#170d24");
				quad(r,b,c,[c[0],c[1]+6],"#311b31","#110c21");
				quad(a,b,c,d,fade(a[0],a[1],c[0],c[1],"#39283f","#100e23"),"#170e23");
				quad(a,b,[b[0]+2,b[1]-1.3],[a[0]+2,a[1]-1.3],"#ffafa2");
				quad(a,d,[d[0]+2,d[1]],[a[0]+2,a[1]],i < 12 ? "#eb497aa8" : "#5e507291");
			}
			var grain = document.createElement("canvas");
			grain.width = 920; grain.height = 290;
			var ink = grain.getContext("2d"), noise = ink.createImageData(grain.width,grain.height);
			var seed = 241;
			for (i = 0; i < noise.data.length; i += 4) {
				seed = (seed*1664525+1013904223) >>> 0;
				var lightness = seed >>> 24;
				noise.data[i] = noise.data[i+1] = noise.data[i+2] = lightness;
				noise.data[i+3] = 16;
			}
			ink.putImageData(noise,0,0);
			function keyboard() {
				// Carry the walnut shelf and the front rail behind both forearms.
				g.save();
				g.clip(new Path2D("M544 661L1027 747L1027 853L897 884L838 927L785 935L576 742Z"));
				g.drawImage(art,-292,-65);
				g.restore();
				var rail = fade(818,736,802,808,"#302035","#150e1c");
				rail.addColorStop(.26,"#211527");
				quad([532,661],[1339,840],[1327,926],[524,749],rail);
				quad([535,671],[1336,848],[1334,867],[534,690],"#252033");
				quad([534,688],[1334,865],[1334,867],[534,690],"#5c374c");
				var strip = fade(1088,804,1332,857,"#1b267300","#398efa");
				strip.addColorStop(.58,"#42baff");
				quad([1088,808],[1334,862],[1333,868],[1087,814],strip);
				g.save(); g.clip(new Path2D("M534 681L1334 855L1327 926L531 749Z"));
				g.drawImage(grain,530,666,811,265); g.restore();
				quad([531,602],[1385,731],[1337,861],[528,681],"#32172c");
				// Fill behind the upper knuckles without clipping the controls.
				shape("M738 582Q812 584 844 576L862 594L1082 629L1129 669L731 613Z",fade(825,577,819,602,"#44304a","#281529"));
				shape("M537 545L1417 682L1406 709L537 569Z","#281628");
				shape("M537 545L1417 682L1417 684L537 547Z","#82516b");
				g.save(); g.clip(new Path2D("M463 601L536 561L1415 696L1337 859L475 670Z"));
				whites.forEach(ivory); blacks.forEach(ebony);
				shape("M415 533L1414 692L1412 703L420 550Z","#2c112c86");
				var shade = fade(511,654,1333,776,"#852670a3","#6e327625");
				shade.addColorStop(.29,"#3c163450"); shade.addColorStop(.53,"#fdb49208");
				g.fillStyle = shade; g.fillRect(451,550,971,324);
				g.drawImage(grain,466,554,950,310);
				g.restore();
			}
			// Preserve the painted rings, nails and cuffs. The finger joints
			// turn independently while the pads meet the moving key tops.
			var leftArm = part(510,580,234,163,"M533 669L681 614L717 607L727 654Q700 656 602 724L556 709Z");
			var leftHand = part(670,568,159,105,"M675 620L723 607L774 585L790 580L800 583L810 603L798 621L796 633L779 649L752 665L709 654L681 661Z");
			var first = part(782,573,84,59,"M783 591L803 584Q824 590 853 590Q859 593 857 604L849 610L825 611L798 621L778 614Z");
			var second = part(836,583,61,65,"M847 591L855 591Q870 605 872 610L878 614L891 640Q889 646 879 638L866 622Q856 619 849 610L843 607Z");
			var thumb = part(744,612,124,59,"M743 637Q777 619 799 634L819 639Q861 642 857 658Q854 663 813 659Q771 672 743 658Z");
			var rightArm = part(749,677,241,252,"M777 795L842 757L898 724L926 703L949 699L970 740L903 819Q857 875 786 922L777 862Z");
			var palm = part(897,622,186,142,"M901 727L926 702L940 696L980 658L991 655L1010 641L1022 641L1049 633L1060 644L1057 653L1059 684L1070 701Q1008 749 971 744L950 760Z");
			var knuckle = part(998,630,106,49,"M1004 662L1033 646L1052 645L1078 636Q1085 637 1099 654L1087 656L1060 661L1034 666L1010 678Z");
			var ring = part(1010,642,98,58,"M1014 680L1048 660L1098 650L1104 669L1092 675L1057 682L1034 691L1016 693Z");
			var last = part(1084,644,65,62,"M1088 656L1098 651L1121 668Q1132 692 1137 697Q1130 706 1116 695L1109 682L1094 675L1087 675Z");
			var pinky = part(1021,679,76,41,"M1024 693L1046 683L1094 684L1096 700L1072 704L1053 710L1025 720Z");
			var tip = part(1080,677,65,49,"M1082 685L1097 684L1118 696L1136 715Q1134 722 1115 715L1093 703L1082 704Z");
			var curled = part(812,601,40,40,"M815 610L839 610Q844 624 849 633Q837 640 830 619L820 616Z");
			var cuff = part(410,487,393,454,"M412 500L450 500Q472 556 480 562L496 601L516 622L532 662L537 671Q590 715 624 730L639 783L665 780Q693 735 717 775L734 769L772 796Q808 837 782 944H410Z");
			var farCuff = part(490,619,98,126,"M490 629L532 659L541 653Q585 680 584 729L491 735Z");
			// Fit a rigid joint's end points, including the foreshortening
			// of the segment as a fingertip comes towards the viewer.
			function bone(img, x, y, ax, ay, bx, by, from, to) {
				var dx = to[0]-from[0], dy = to[1]-from[1];
				g.save(); g.translate(from[0],from[1]); g.rotate(Math.atan2(dy,dx));
				g.scale(Math.hypot(dx,dy)/Math.hypot(bx-ax,by-ay),1);
				g.rotate(-Math.atan2(by-ay,bx-ax)); g.drawImage(img,x-ax,y-ay); g.restore();
			}
			// The broad shadow follows the wrist. The tighter ones below
			// each fingertip make the last few millimetres of travel visible.
			var shadow = document.createElement("canvas");
			shadow.width = shadow.height = 96;
			var shade = shadow.getContext("2d");
			var umbra = shade.createRadialGradient(48,48,3,48,48,48);
			umbra.addColorStop(0,"#260e2b");
			umbra.addColorStop(.57,"#330e307d");
			umbra.addColorStop(1,"#39103200");
			shade.fillStyle = umbra; shade.fillRect(0,0,96,96);
			function cast(x,y,w,h,alpha,angle) {
				g.save(); g.translate(x,y); g.rotate(angle || 0);
				g.globalAlpha = alpha; g.drawImage(shadow,-w,-h,w*2,h*2); g.restore();
			}
			function pad(note, depth, lift) {
				var k = byNote[note], force = pressed[note] || 0;
				var point = keyPoint(k.pos,depth,k.dark ? -13+6*force : 8*force*(1-depth));
				point[1] -= (1-ease(force*1.4))*lift+1.8;
				return point;
			}
			function between(a,b,k,lift) {
				return [a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])-4*k*(1-k)*(lift || 0)];
			}
			function contact(point, force) {
				cast(point[0]-5,point[1]+5+(1-force)*9,22-7*force,10-5*force,.21+.51*force,-.13);
			}
			function tucked(x,y,end,width) {
				// The two inside fingers are seen in shadow between the
				// outer knuckles. The last joint retains its painted profile.
				var a = [end[0]-15,end[1]-24], stroke = new Path2D();
				stroke.moveTo(x,y); stroke.quadraticCurveTo(a[0]-7,y-6,a[0]+1,a[1]+5);
				g.save(); g.lineCap = "round";
				shape(stroke,null,"#59232c",width+1);
				shape(stroke,null,"#9d4336",width-1); g.restore();
				bone(curled,812,601,829,612,845,635,a,end);
			}
			// Start the reach ahead of a note. The wrist follows through
			// after the finger lands and lifts on the way to the next chord.
			function playLeft(count) {
				var bar = Math.floor(count/4), next = chords[harmony[bar]];
				var prev = chords[harmony[(bar+15)%16]], shift = ease((count%4)/.35);
				var dip = 0;
				for (var i = 0; i < wrist.length; i++) {
					var dt = (count-wrist[i][0]+65)%64-1;
					if (dt > -.45 && dt < .86) dip += wrist[i][1]*(hold(dt,-.18,.36,.2,.6)-.24*hold(dt,-.45,.18,-.23,.26));
				}
				var slide = (prev[0]-50+(next[0]-prev[0])*shift)*3.1;
				var dx = -20+slide+2.2*sin(count*pi/2), dy = -4+8*dip+1.4*breath;
				var low = between(pad(prev[0],.44,7),pad(next[0],.44,7),shift,4);
				var middle = pad(52,.56,10+3*pressed[54]), high = pad(54,.69,8+3*pressed[52]);
				function thumbAt(key) { return pad(key,key === 56 ? .458 : .338,6); }
				var near = between(thumbAt(prev[2]),thumbAt(next[2]),shift,6);
				cast(691+dx,670,146,37,.48,-.32);
				cast(772+dx,659,94,28,.36,-.14);
				contact(low,pressed[next[0]]); contact(middle,pressed[52]);
				contact(high,pressed[54]); contact(near,pressed[next[2]]);
				bone(leftArm,510,580,550,696,702,634,[550,696],[702+dx,634+dy]);
				tucked(736+dx,626+dy,low,16);
				tucked(763+dx,605+dy,middle,17);
				tucked(783+dx,595+dy,[middle[0]+14,middle[1]-13],15);
				g.save(); g.translate(dx,dy);
				shape("M697 644L729 612L770 595Q796 605 795 631L775 660L724 653Z","#ce664f");
				g.drawImage(leftHand,670,568); g.restore();
				var start = [789+dx,596+dy];
				var bend = [start[0]+.61*(high[0]-start[0]),start[1]+.16*(high[1]-start[1])-5];
				bone(first,782,573,793,601,853,601,start,bend);
				bone(second,836,583,853,601,889,641,bend,high);
				bone(thumb,744,612,768,646,854,659,[766+dx,646+dy],near);
				g.drawImage(farCuff,490,619);
			}
			function playRight(count) {
				var active = 0, reach = 0, dip = 0, lift = 0;
				for (var i = 0; i < right.length; i++) {
					var n = right[i], dt = (count-n[1]+65)%64-1;
					if (dt < -1 || dt > n[2]+1) continue;
					var weight = hold(dt,-1,.85,n[2],.95);
					active += weight;
					if (n[0] === 78) lift = Math.max(lift,hold(dt,-.53,.39,n[2]+.09,.5));
					reach += (n[0]-75)*2.6*weight;
					dip += hold(dt,-.22,.36,.18,Math.min(.57,n[2]));
				}
				// Lead the two ascending runs with the forearm. The fourth
				// finger takes F sharp so the fifth is free for the top note.
				var run = hold(count,33.46,.82,35.83,.56)+hold(count,48.98,.48,51.7,.99);
				var up = hold(count,34.31,.99,35.96,.67)+hold(count,49.92,.46,51.48,.38);
				var over = hold(count,51.31,.205,51.97,.58);
				var lowA = hold(count,51.48,.43,53.46,.34);
				var lowG = hold(count,53.235,.25,54.71,.95);
				var rest = hold(count,1.25,1.9,10.39,1.4);
				var dx = reach/Math.max(1,active)+1.5*sin(t*1.27)+13*run-8*lowG-5*rest;
				var liftIn = hold(count,10.7,.91,11.68,.52);
				var dy = -12+2*breath+6.5*dip-3*clamp(active)+6*rest-4*run-6*liftIn;
				var low = between(pad(71,.26,8),pad(69,.32,9),lowA,3);
				low = between(low,pad(68,.52,9),lowG,5);
				var index = pad(73,.535,10), middle = pad(74,.32,12);
				var fourth = between(pad(76,.535,17-3*rest),pad(78,.59,11),run,5);
				var high = between(pad(79,.339,11-4*rest+2*pressed[76]+4*liftIn),pad(78,.433,5),lift*(1-run),4);
				high = between(high,pad(80,.5,10),up,4);
				high = between(high,pad(81,.39,13),over,4);
				// Unloaded fingers follow the hand. A finger on a key stays
				// planted while its neighbours move.
				fourth[0] += .44*dx*(1-Math.max(pressed[76],run*pressed[78]));
				high[0] += .43*(dx+5)*(1-Math.max(pressed[78],pressed[80],pressed[81]));
				cast(939+dx,753,133,36,.48,-.48);
				cast(1042+dx,729,100,30,.39,-.2);
				contact(low,Math.max(pressed[68],pressed[69],pressed[71]));
				contact(index,pressed[73]); contact(middle,pressed[74]);
				contact(fourth,Math.max(pressed[76],run*pressed[78]));
				contact(high,Math.max((1-run)*pressed[78],pressed[80],pressed[81]));
				bone(rightArm,749,677,787,853,944,719,[787,853],[944+dx,719+dy]);
				tucked(959+dx,701+dy,low,21);
				tucked(997+dx,663+dy,index,18);
				tucked(1010+dx,652+dy,middle,17);
				var kn = [1076+dx*.71,646+dy+4*pressed[74]];
				var joint = [kn[0]+12,kn[1]+25];
				g.save(); g.lineCap = "round";
				var bend = new Path2D(); bend.moveTo(kn[0],kn[1]); bend.lineTo(joint[0],joint[1]);
				bend.quadraticCurveTo(joint[0]-2,joint[1]+6,middle[0]-15,middle[1]-21);
				shape(bend,null,"#602634",17); shape(bend,null,"#a94436",15);
				g.restore();
				g.save(); g.translate(dx,dy);
				shape("M940 704L1002 651Q1034 627 1064 657L1062 696Q1026 723 978 736Z","#c86650");
				g.drawImage(palm,897,622); g.restore();
				bone(knuckle,998,630,1015,666,1077,646,[1015+dx,666+dy],kn);
				var a = [1035+dx,674+dy], b = [a[0]+.66*(fourth[0]-a[0]),a[1]-19+.12*(fourth[1]-a[1])];
				oval(b[0]-1,b[1],9,9,"#c86752");
				bone(ring,1010,642,1036,675,1099,662,a,b);
				bone(last,1084,644,1099,662,1134,699,b,fourth);
				a = [1035+dx,705+dy]; b = [a[0]+.59*(high[0]-a[0]),a[1]-16+.16*(high[1]-a[1])];
				oval(b[0],b[1]-1,9.5,8,"#d27259");
				bone(pinky,1021,679,1035,705,1090,694,a,b);
				bone(tip,1080,677,1090,694,1134,717,b,high);
				g.drawImage(cuff,410,487);
			}
			var crown = "M199 389Q224 359 236 327L215 354Q192 361 197 346L215 317Q188 324 179 284Q160 300 170 262Q137 292 145 257Q131 252 125 203Q99 219 111 231Q93 216 115 199Q93 182 108 178Q139 194 140 164Q130 153 139 119Q110 136 127 115Q135 101 175 91L148 84Q200 80 206 55Q257-4 307 22Q353-16 384 38L399 41Q420 24 433 35L474 51Q486 55 485 80Q502 79 497 95Q530 93 529 114Q554 121 558 148Q590 169 573 214Q584 239 565 242L561 265L551 254Q550 280 534 280L518 288Q523 310 534 332Q535 347 521 348Q514 361 509 348L510 364Q508 375 496 377Q498 393 483 396Q478 397 474 414Q468 443 430 422L391 403Q377 394 365 407L352 418Q333 365 320 353L277 361L216 393Z";
			var head = part(84,0,520,451,crown);
			var clean = head.getContext("2d");
			clean.save(); clean.setTransform(1,0,0,1,-84,0);
			clean.clip(new Path2D("M515 279L524 281L523 287L515 286Z"));
			clean.drawImage(art,520,276,7,6,515,279,10,9);
			clean.restore();
			var hoop = part(359,333,37,56,"M366 345L372 344C367 361 371 389 381 371Q389 355 380 340L384 337C402 364 371 407 364 365Z");
			clean.save(); clean.setTransform(1,0,0,1,-84,0);
			clean.clip(new Path2D("M363 345L379 343L384 337C408 373 362 415 363 345Z"));
			clean.drawImage(art,397,329,24,43,362,336,34,52);
			clean.fillStyle = "#873525";
			clean.fill(new Path2D("M360 343L386 338Q361 350 397 373L390 394L355 395Z"));
			clean.restore();
			var brow = part(454,218,87,56,"M456 235L483 220L530 226L537 258L518 269L502 246L457 247Z",7);
			var smile = part(456,351,53,41,"M466 358L492 361L505 365L493 383L482 390L460 375Z",7);
			var back = document.createElement("canvas");
			back.width = 520; back.height = 460;
			var ctx = back.getContext("2d");
			ctx.translate(-84,0);
			// Replace the narrow strips that the moving silhouette uncovers
			// with adjacent window, shadow and skin from the same painting.
			ctx.save();
			ctx.clip(new Path2D("M100 161Q142 93 209 50L233 15L263 13L317 0L378 0L394 30L428 25L489 54L507 85L546 100L568 143L591 179L583 249L546 293L534 298L540 337L530 353L513 359L505 385L482 405Q477 446 439 430L366 403L228 346L179 320L100 238Z"));
			ctx.drawImage(art,596,30,10,167,467,90,130,310);
			ctx.drawImage(art,559,317,32,72,552,125,42,221);
			ctx.drawImage(art,546,327,32,71,541,146,34,186);
			ctx.drawImage(art,503,0,54,71,473,0,75,108);
			ctx.drawImage(art,390,433,72,22,377,367,105,72);
			ctx.drawImage(art,525,366,17,40,481,325,50,88);
			ctx.fillStyle = "#291734"; ctx.fillRect(85,0,382,366);
			ctx.restore();
			// Feather the edge of the static plate, keeping the hair and
			// profile themselves sharp when they move in front of it.
			var plate = document.createElement("canvas");
			plate.width = back.width; plate.height = back.height;
			var paint = plate.getContext("2d");
			paint.filter = "blur(4px)"; paint.drawImage(back,0,0); paint.drawImage(back,0,0);
			paint.filter = "none"; paint.translate(-84,0);
			paint.save();
			paint.clip(new Path2D("M221 355L255 306L374 302L372 396Q365 399 355 413L335 443L314 426L295 411L222 397Z"));
			paint.drawImage(art,252,362,69,56,210,303,187,147);
			paint.fillStyle = "#943e2a"; paint.fill(new Path2D("M327 329L382 359L378 402L338 442Q352 399 327 329Z"));
			paint.restore();
			paint.save();
			paint.clip(new Path2D("M320 365L337 368L339 418L343 444L346 460L334 456L327 419L323 392Z"));
			paint.drawImage(art,301,373,17,53,320,363,23,93);
			paint.fillStyle = "#451f2a";
			paint.fill(new Path2D("M336 442L345 429L348 462L334 456Z"));
			paint.restore();
			var shoulder = part(0,368,519,302,"M5 513L64 398L190 388L245 422L296 428L327 450L354 461Q429 464 458 499L511 594L432 666L31 589Z",14);
			var collar = part(243,416,180,109,"M252 445L286 431Q307 432 332 460L360 463L418 490L339 522L246 499Z",2);
			function hold(p,start,rise,release,fall) {
				return ease((p-start)/rise)*ease((release+fall-p)/fall);
			}
			function eye(close, glance, gaze) {
				var skin = fade(500,262,503,294,"#bc5442","#ae463d");
				shape("M481 256Q496 265 511 270L516 282Q512 300 495 294Z",skin);
				var p = 1-close;
				var y = 291-p*(9+7*glance), x = 506+8*p;
				var arc = 284-p*(7+8*glance);
				if (p > .06) {
					var eye = new Path2D();
					eye.moveTo(485,264); eye.quadraticCurveTo(498,arc,x,y);
					eye.quadraticCurveTo(509,290-4*glance,500,290-3*glance); eye.quadraticCurveTo(493,282-3*glance,485,264);
					shape(eye,"#ebb2a3","#632532",1.45);
					g.save(); g.clip(eye);
					var cx = 502+3.3*glance+gaze, cy = 281-4.3*glance;
					oval(cx,cy,7.7+glance,9.8,"#3b1620"); oval(cx+1,cy-1,5.7+glance,7.3,"#160d19");
					oval(cx-2,cy+1,1.3,1.5,"#ffdccc"); g.restore();
				}
				var lash = new Path2D();
				lash.moveTo(482,258); lash.quadraticCurveTo(496,arc-3,x,y-2);
				lash.lineTo(x+6,y-3); lash.quadraticCurveTo(x+2,y+1,x-2,y+1);
				lash.lineTo(x+1,y+3); lash.quadraticCurveTo(493,arc+5,482,258);
				shape(lash,"#1e1019","#210e18",1.3);
				shape("M488 269Q482 265 481 262L487 266Z","#210d1b");
				g.drawImage(brow,454,218-2.3*glance);
			}
			function player(count) {
				var rest = hold(count,3,.8,7,.68)+hold(count,22,.93,26.9,.7)+hold(count,49,.87,54.6,1.12);
				var blink = Math.max(hold(t%13.2,1.54,.08,1.65,.14),hold(t%13.2,6.26,.088,6.37,.17),hold(t%13.2,9.18,.08,9.27,.16));
				// Her eyes get to the monitor first. She looks back down to
				// place the next chord before her head has finished turning.
				var glance = hold(count,16.94,.22,19.12,.19)+hold(count,38.74,.21,41.68,.25);
				var turn = hold(count,17.06,.96,19.27,.91)+hold(count,38.81,1.15,41.82,.81);
				var leadIn = hold(count,10.6,1.29,13.4,2.09)+hold(count,42.3,1.6,46.8,2);
				var phase = pi*(count-.22)+.28*sin(t*1.6);
				var amplitude = (.53+.28*sin(t*.83)+.41*rest)*(1-.53*turn);
				var bob = cos(phase)*amplitude;
				var tip = .016*bob-.042*rest+.027*leadIn+.01*sin(1.25*t-.38)-.061*turn;
				var dx = breath*2.8+4.6*leadIn-5*rest+3*turn, dy = 2.8*bob+2.3*breath+2*leadIn-2*turn;
				var lag = sin(phase-.52)*amplitude+.43*(hold(count,17.65,.38,18.04,.39)-hold(count,19.66,.39,20.12,.38));
				g.drawImage(plate,84,0);
				shape("M380 390L381 426",null,"#401528",5);
				shape("M380 390L381 426",null,"#88292d",2);
				g.save(); pose(327,360,tip,dx,dy);
				g.drawImage(head,84,0);
				var gaze = .91*hold(count,11.35,.28,13.5,.2)-.75*hold(count,31.81,.16,33.64,.26)+.41*sin(1.52*t);
				eye(Math.max(rest,blink),glance,gaze);
				var pleased = hold(count,4.4,1.27,7.54,1.35)+hold(count,23.46,1.18,27.3,1.76)+hold(count,51.34,1.65,56.6,2.1);
				if (pleased) {
					g.save(); pose(496,374,.157*pleased,-1.45*pleased,0);
					g.drawImage(smile,456,351); g.restore();
				}
				g.save(); pose(379,340,-tip+.071*lag+.022*sin(2.6*t-.44));
				g.drawImage(hoop,359,333); g.restore();
				// Loose curls follow the change of direction a fraction later.
				g.save(); pose(191,153,.031*lag+.016*sin(t*2.2));
				shape("M162 154C129 165 140 203 100 177Q137 207 162 154","#f74682");
				shape("M177 181C112 188 104 216 109 236C107 213 127 193 177 181","#ff4c86");
				shape("M166 199Q131 250 161 264Q137 242 166 199","#e03278");
				g.restore();
				g.save(); pose(291,43,.02*lag+.024*cos(1.8*t));
				shape("M305 27Q237-20 202 43Q232-15 305 27","#ff779e");
				shape("M233 50Q185 76 164 49Q182 73 233 50","#fa758e");
				g.restore();
				g.save(); pose(535,151,.021*sin(t*2.3)+.036*lag);
				shape("M541 143Q612 192 573 207Q608 190 541 143","#ea92ba");
				shape("M557 191Q593 230 561 243Q591 229 557 191","#c676b0");
				shape("M545 221Q562 278 520 288Q559 283 545 221","#bc679b");
				g.restore();
				light(322,239,116,120,"#ff7fb4",.06+.15*beat.bass);
				g.restore();
				var cord = new Path2D();
				cord.moveTo(327+dx+3*tip,357+dy);
				cord.quadraticCurveTo(326+dx+3.3*lag,394+dy,344,464);
				shape(cord,null,"#361527",6); shape(cord,null,"#c15349",3.4);
				g.save(); pose(411,642,.006*breath,dx*.36,breath*2.4+dy*.42);
				g.drawImage(shoulder,0,368); g.drawImage(collar,243,416); g.restore();
			}
			var cone = part(938,306,86,93,"M947 344Q953 309 984 312C1032 312 1021 392 981 391Q938 390 947 344Z",6);
			function meter(x,y,dx,dy,amount,green) {
				g.globalAlpha = 1;
				quad([x-2,y+1],[x+11,y+2],[x+11+12*dx,y+12*dy],[x+12*dx-2,y+12*dy],"#211c31");
				for (var i = 0; i < 12; i++) {
					var l = x+i*dx, h = y+i*dy;
					var color = green ? "#65ffe4" : i < 5 ? "#beff75" : i < 9 ? "#ffb033" : "#ff5368";
					g.globalAlpha = .08+.92*ease(amount-i+.35);
					quad([l,h],[l+10,h+.9],[l+10+dx*.74,h+.9+dy*.74],[l+dx*.74,h+dy*.74],color);
				}
			}
			// A small spectrum display on the instrument. Perspective follows
			// the display bezel, with a longer release on the bass bands.
			function spectrum(low, high) {
				g.save(); g.transform(1,.146,-.73,1,936,558);
				var bg = fade(0,0,0,29,"#352447","#404778");
				g.fillStyle = bg; g.fillRect(0,0,141,26);
				for (var i = 0; i < 70; i++) {
					var f = i/70;
					var u = (f-.27-.05*sin(3.1*t))*7, v = (f-.63-.08*cos(t*1.74))*9;
					var h = 1+(3+low*5.5)/(1+u*u)+(2+high*4.6)/(1+v*v);
					h = Math.min(11,h*(.86+.15*sin(i*.47-t*5.3)+.09*cos(i*.87+t*5.4)));
					g.fillStyle = i < 24 ? "#f58f94" : "#fd67aa";
					g.globalAlpha = .6+.26*sin(f*3.14);
					g.fillRect(i*2,12-h,1.44,h*1.64);
					g.fillStyle = "#8580d6"; g.fillRect(i*2,15+h*.65,1.3,.81);
				}
				g.restore();
			}
			function street() {
				// Distant carriage windows pass behind the planter.
				var x = ((t+4)%31)*47-110;
				if (x < 494 || x > 801) return;
				g.save(); g.clip(new Path2D("M506 374H675L673 392H506Z"));
				for (var i = 0; i < 11; i++) {
					var u = x-i*10-5*Math.floor(i/4);
					light(u,384+.72*sin(i),11,6,i ? "#ffb281" : "#ff668c",i ? .41 : .65);
				}
				g.restore();
			}
			function mix(count) {
				g.save();
				g.clip(new Path2D("M1409 159L1422 159L1393 402L1383 401Z"));
				g.drawImage(art,-12,0); g.restore();
				g.save(); g.clip(new Path2D("M1176 169L1498 164L1499 188Q1496 219 1526 258L1544 282L1542 252L1574 250L1559 412L1153 381Z"));
				var progress = (count%16)/16, x = 1177+399*progress, y = 173-8*progress;
				var pos = new Path2D();
				pos.moveTo(x,y); pos.lineTo(x-27,381+30*progress);
				shape(pos,null,"#ff89bb46",5); shape(pos,null,"#ffbddc",1.45);
				quad([x-3,y],[x+3,y],[x,y+5],[x-2,y+3],"#ffb5db"); g.restore();
				var bass = beat.bass, treble = beat.high;
				var chord = Math.max(pressed[54],pressed[52]);
				var lead = Math.max(pressed[71],pressed[73],pressed[74],pressed[76],pressed[78],pressed[80],pressed[81]);
				var level = 2.6+3.8*bass+treble*1.6+2*chord+1.25*lead+.82*sin(t*8.3);
				spectrum(Math.min(1.25,bass*.66+chord*.67),Math.min(1.4,lead+.61*treble));
				g.save();
				meter(1162,485,3.02,-3.6,level);
				meter(1187,488,2.83,-3.7,level+1.6*cos(t*9.6));
				meter(1412,496,1.77,-3.19,level*.67+2*treble,true);
				meter(1441,499,1.71,-3.19,level*.74+1.6*sin(t*6.8),true);
				g.restore();
				g.save(); g.translate(984,350); g.scale(1+.03*bass,1+.034*bass);
				g.drawImage(cone,-46,-44); g.restore();
				g.save();
				light(980,354,49,52,"#ffae99",.23*bass);
				light(1169,483,51,35,"#a9ff8f",.15*bass);
				light(1350,629,37,32,"#ff8f76",.36*treble);
				light(1382,654,39,32,"#ff954f",.34*chord);
				light(1420,658,46,42,"#93f5ff",.39*lead);
				light(695,56,12,21,"#ff6ca7",.58+.36*sin(t*2.5));
				light(1225,55,101,119,"#ff883b",.06+.027*sin(1.32*t));
				g.restore();
			}
			return function () {
				var count = beat.count%64;
				g.save(); g.scale(640/1672,360/941);
				play(count); street(); mix(count); player(count);
				vapour(1541,588,.97);
				keyboard(); playLeft(count); playRight(count);
				g.restore();
			};
		}

		// Paris in pencil. The artist and easel occupy the upper 1086 rows of
		// the sheet. Keep the drawing surface on the far side of the board.
		function paris() {
			var torso = part(779,559,669,527,"M780 991L827 868L986 734L1049 701L1177 739L1302 608L1385 581L1460 641V1090H876Z");
			var sleeve = part(798,682,314,404,"M796 965L804 916L951 729L1051 688L1105 710L1067 865L986 1090L925 1085L929 1050Q868 950 806 936L805 965Z");
			sleeve.getContext("2d").clearRect(999,680,58,30);
			torso.getContext("2d").clearRect(999,680,58,30);
			var neck = part(990,490,315,304,"M1055 659Q1068 600 1080 550L1101 506L1193 535L1287 644L1145 789L1091 702Z");
			var skin = neck.getContext("2d");
			skin.fillStyle = fade(1175,552,1215,653,"#ad5e30","#f4a666");
			skin.fill(new Path2D("M1150 503L1174 493Q1216 611 1252 661L1236 671Q1195 609 1150 503Z"));
			skin.fillStyle = fade(1097,532,1098,592,"#e89254","#f5a463");
			skin.fill(new Path2D("M1073 521H1121L1117 585L1082 595Z"));
			var collar = part(1035,575,413,511,"M1048 910L1108 865C1154 756 1205 641 1324 623L1375 600L1456 641V1090H1048Z");
			var head = part(600,0,848,716,"M600 0H1452V661L1347 647L1259 586L1188 531L1170 514L1152 548L1114 574L1077 571L1042 612L1013 638L957 697L861 681L865 659L773 673L602 507Z");
			var tendril = part(1008,589,69,146,"M1026 607L1041 613L1052 632L1049 659Q1025 693 1043 708L1062 722L1053 720L1030 704L1019 701L1011 685L1031 647Z");
			var strand = part(841,635,108,126,"M890 639L908 650L931 702L948 748L859 750L846 671Z");
			var ribbon = part(1314,419,120,229,"M1345 419L1419 497L1426 640L1325 599L1329 487Z");
			var hair = head.getContext("2d");
			hair.clearRect(859,660,52,55);
			hair.clearRect(1336,495,78,149);
			var drop = part(1081,530,35,58,"M1096 536H1100L1101 548C1113 552 1114 581 1099 581C1080 581 1086 550 1096 548Z");
			hair.fillStyle = fade(1086,542,1106,582,"#dc8041","#ed9a5a");
			hair.fill(new Path2D("M1094 538H1103L1105 546Q1125 587 1096 587Q1074 582 1094 542Z"));
			var smile = part(882,587,66,60,"M883 613L930 590L946 610L903 646L887 632Z",5);
			function expression(lid, gaze, glance, warm) {
				// Bring the lash line down to the lower lid, letting the cheek
				// lift the outer corner a little when she smiles.
				var top = 491-7*gaze, corner = 483+14*lid-2*warm;
				var mid = top+(530-top)*lid-2*warm;
				shape("M851 511Q867 479 921 473Q908 514 892 525Q879 520 851 511Z",fade(880,475,887,525,"#ed9859","#fbaa68"));
				var eye = new Path2D();
				eye.moveTo(870,502); eye.quadraticCurveTo(889,479,915,481);
				eye.quadraticCurveTo(908,508,892,519-2*warm); eye.quadraticCurveTo(879,515,870,502);
				if (lid < .91) {
					g.save(); g.clip(eye);
					g.fillStyle = fade(891,487,895,517,"#b68663","#fff1da");
					g.fillRect(864,468,60,60);
					g.translate(887-4*gaze+glance,505-10*gaze-.5*lid);
					g.rotate(-.49+.22*gaze);
					oval(0,0,10,16.5,"#512712");
					oval(0,0,8.6,15,fade(0,-9,0,16,"#402010","#ce8133"));
					oval(-1,-2,5.8,10,"#2c1811");
					oval(5,0,2.2,1.55,"#fff6da"); oval(-3,-1,1,1,"#ffeedf");
					g.restore();
					shape("M867 502Q889 "+mid+" 916 "+corner+"L918 473L867 480Z",fade(880,475,887,525,"#ed9859","#fbaa68"));
				}
				shape("M855 510Q861 508 866 500L857 501L866 498Q885 "+(mid-5)+" 922 "+(corner-4)+"L916 "+corner+"Q889 "+(mid+2)+" 870 504L867 510L867 505Z","#341c14");
				shape("M865 511L871 502M914 "+(corner+1)+"l5 -6M911 "+(corner+3)+"l5 -6",null,"#522512",1.1);
				g.save();
				if (lid > 0) {
					g.globalAlpha = lid;
					shape("M825 527L842 524L848 546L834 539Z","#c06d34");
					shape("M823 537L845 534L834 538Z","#401e12");
				}
				if (warm > 0) {
					g.globalAlpha = warm;
					shape("M897 621L925 596L938 605L906 626Z","#f79e5c");
					g.globalAlpha = 1;
					pose(892,625,-.103*warm,1.5*warm,0);
					g.drawImage(smile,882,587);
				}
				g.restore();
			}
			// The eyes acquire a target first. The chin follows, with a
			// smaller, later change of posture through the shoulders.
			function hold(p, start, rise, release, fall) {
				return ease((p-start)/rise)*(1-ease((p-release)/fall));
			}
			function chin(p) {
				return .068*hold(p,3.86,.49,4.88,.63) - .022*hold(p,6.68,1.26,9.62,.5)
					+ .078*hold(p,9.79,.64,12.02,.67) - .014*hold(p,10.94,.42,11.84,.45)
					+ .038*hold(p,15.63,.38,16.95,.73) + .099*hold(p,15.89,.86,17.16,.69)
					- .026*hold(p,21.38,1.01,24.13,1.26) + .032*hold(p,25.46,.74,26.73,.55)
					+ .123*hold(p,33.19,.83,35.41,.82) - .01*hold(p,34.27,.56,35.31,.6)
					- .014*hold(p,38.71,1.22,41.78,1.13) + .029*hold(p,42.94,.85,44.23,.72);
			}
			var blinks = [
				[1.67,.21],[4.78,.24],[8.08,.18],[11.99,.25],[14.29,.165],
				[17.02,.26],[20.86,.21],[24.68,.27],[29.88,.18],[33.25,.2],
				[35.33,.28],[39.69,.19],[43.46,.71],[47.01,.23]
			];
			function artist(p, lean, inhale, breeze) {
				var look = chin(p);
				var swing = chin(p-.12)-look;
				var lift = hold(p,15.51,.12,16.88,.17);
				var gaze = .86*hold(p,3.65,.107,4.76,.14)+.62*hold(p,9.59,.112,11.93,.12)
					+ lift*(.49+.52*ease((p-15.63)/.85))+.19*hold(p,25.28,.14,26.76,.15)
					+ .98*hold(p,32.98,.139,35.28,.1);
				var glance = -1.52*hold(p,2.24,.13,3.48,.2)+1.2*hold(p,6.18,.09,7.92,.12)
					+ 1.37*hold(p,10.88,.1,11.97,.22)+3.7*lift*ease((p-15.84)/.71)
					- 1.48*hold(p,21.25,.11,22.64,.12)+1.1*hold(p,26.21,.12,27.41,.21)
					- 1.55*hold(p,34.54,.12,35.35,.17)-1.24*hold(p,38.42,.1,39.88,.21);
				var blink = 0;
				for (var i = 0; i < blinks.length; i++) {
					var at = blinks[i][0], span = blinks[i][1];
					if (p >= at && p < at+span) {
						var down = Math.min(.17,span*.38), up = Math.min(.26,span*.59);
						blink = hold(p,at,down,at+span-up,up);
					}
				}
				var warm = hold(p,10.24,.86,12.04,1.34)+.61*hold(p,15.88,1.04,17.61,1.57)+.57*hold(p,43.32,.94,44.35,1.22);
				var listen = hold(p,18.6,.98,21.12,.85)+hold(p,41.49,1.52,44.15,1.01);
				var angle = look-.005*blink+.003*inhale+.009*listen*sin(rhythm*.5-.7);
				var dx = 22*look-1.8*inhale+2.7*lean, dy = -31*look-1.6*inhale;
				g.save(); pose(1093,553,angle,dx,dy);
				g.save(); pose(1041,621,.4*swing+.021*breeze); g.drawImage(tendril,1008,589); g.restore();
				g.drawImage(head,600,0);
				g.save(); pose(894,642,-angle*.85+.041*breeze+1.3*swing); g.drawImage(strand,841,635); g.restore();
				g.save(); pose(1370,462,.048*breeze-.23*angle+.87*swing); g.drawImage(ribbon,1314,419); g.restore();
				g.save(); pose(1098,537,-angle+1.98*swing+.012*breeze); g.drawImage(drop,1081,530); g.restore();
				expression(blink,gaze,glance,warm);
				g.globalCompositeOperation = "screen";
				light(1145,434,76,93,"#ffc04f",.09+.17*beat.bass);
				light(1121,397,31,32,"#fff1b8",.13*beat.high);
				g.restore();
				var bx = 1093+72*cos(angle)+40*sin(angle)+dx;
				var by = 553+72*sin(angle)-40*cos(angle)+dy;
				var cable = new Path2D();
				cable.moveTo(bx,by); cable.bezierCurveTo(bx+13,by+38,1203,622+3*inhale,1247,673);
				shape(cable,null,"#5f361e",11); shape(cable,null,"#c99b6d",8);
				shape(cable,null,"#ffdc9a",2);
			}
			var board = part(0,690,758,396,"M0 698H246L297 705L337 793L507 848L522 851L530 835Q546 822 564 839L566 868L587 879L622 893L757 1086H0Z");
			var edge = board.getContext("2d");
			edge.fillStyle = "#fff0cf"; edge.fill(new Path2D("M337 794L483 842L490 849L339 800Z"));
			// Separate the pinch from the heel of the hand. The shaft runs over
			// the middle finger and behind the pad of the thumb.
			var palm = part(360,668,247,198,"M369 798L370 731L407 707L442 689L443 674L502 700L527 716L586 809L529 825L515 843L430 821L384 806Z");
			var skinTone = palm.getContext("2d");
			skinTone.fillStyle = fade(394,740,448,755,"#f5a66a","#aa5227");
			skinTone.fill(new Path2D("M389 797L402 729L419 710L442 729L425 785Z"));
			skinTone.fillStyle = fade(444,726,462,785,"#bc6233","#8a411f");
			skinTone.fill(new Path2D("M396 784Q415 758 448 737L475 719L502 750L479 793Q444 774 419 790Z"));
			skinTone.fillStyle = fade(475,698,494,760,"#f69d5a","#d37a3c");
			skinTone.fill(new Path2D("M446 738L502 696Q525 705 532 725Q513 718 493 747L485 755L471 745Z"));
			skinTone.fillStyle = "#ffda91";
			skinTone.fill(new Path2D("M486 697Q526 700 535 734Q517 707 493 703Z"));
			skinTone.fillStyle = "#9a4b21";
			skinTone.fill(new Path2D("M476 751Q496 746 506 737Q497 748 494 755Z"));
			skinTone.fillStyle = fade(510,765,497,799,"#f8a35e","#dd8547");
			skinTone.fill(new Path2D("M460 751Q505 758 521 763L495 793L454 774Z"));
			var indexFinger = part(388,665,88,113,"M396 768L401 747L404 720L422 676L439 673Q464 693 435 735L428 756L414 769L401 772Z");
			var thumb = part(409,739,134,79,"M412 768Q413 759 428 757L467 744L537 767L524 790L512 801L496 796L469 782Q450 788 429 786Q410 783 412 768Z");
			var eraser = part(511,640,95,102,"M518 694L562 645L606 648L595 681L524 711Z");
			var point = part(361,765,55,49,"M364 810L377 791L403 772L411 782L386 799Z");
			var forearmPaint = part(532,790,329,296,"M545 816L596 804L778 931L845 1023L823 1106L768 1092L621 889L586 868L569 837Z",12);
			var upper = part(748,911,196,175,"M757 1016L795 978L844 938L923 1017L942 1054L867 1089H757Z");
			function grip(flex, press, roll) {
				shape("M382 797Q400 823 432 825L457 844L505 853L504 807L448 746Z",fade(460,782,453,853,"#9a4721","#df8342"));
				g.drawImage(palm,360,668);
				g.save(); pose(416,775,roll,flex,press);
				shape("M366 809L396 780L532 688L542 702L406 792Z","#354328","#643a1a",1.6);
				shape("M396 782L532 689L535 693L398 785Z",fade(408,776,512,711,"#7c783a","#eed28a"));
				shape("M402 790L537 697L542 702L406 792Z","#22331e");
				shape("M365 810L396 781L408 791Z","#ac7540");
				g.drawImage(point,361,765);
				g.drawImage(eraser,511,640);
				g.restore();
				// Curl the index at its knuckle, let the thumb oppose it.
				g.save(); pose(440,696,-flex/74,0,press+.48*flex);
				g.drawImage(indexFinger,388,665); g.restore();
				g.save(); g.translate(517,781); g.rotate(-press/103);
				g.scale(1-flex/103,1); g.drawImage(thumb,409-517,739-781); g.restore();
			}
			function forearm() {
				var line = "M461 829L548 764Q573 807 591 818C654 861 721 928 801 974L852 1047L827 1115H735C656 1013 553 892 507 862Q491 850 461 842Z";
				shape(line,fade(573,916,648,839,"#df8447","#f7ae6a"));
				shape("M577 805C664 873 726 931 801 974L812 995Q729 953 653 876Z","#ffdc8b");
				g.drawImage(forearmPaint,532,790);
			}
			// End time, position along the paper, depth behind the edge.
			// A fourth value lifts the tip between marks. Short strokes share
			// a wrist position, with longer breaks to check the subject.
			var marks = [
				[0,2,2], [.68,23,6], [1.03,9,1,5], [1.46,20,3], [1.77,14,2,3],
				[2.06,22,1], [2.52,3,3,8], [3.26,-10,1], [3.55,-9,1],
				[3.99,-5,-8], [4.9,-4,-7], [5.43,-3,2], [6.01,17,1], [6.43,5,6,4],
				[6.86,18,3], [7.19,6,8,3], [7.51,16,5], [8.11,27,1,6],
				[8.49,27,1], [9.49,1,6], [9.78,-2,6], [10.16,1,-5],
				[10.92,6,-3], [11.93,8,-3], [12.45,8,1], [12.91,19,3],
				[13.21,12,1,3], [13.63,21,7], [14.22,1,7,6], [14.57,-6,4],
				[15.31,4,1], [15.72,8,-5], [16.4,12,-8], [16.96,14,-7],
				[17.56,21,3], [18.3,4,1], [18.76,23,7,5], [19.43,7,3],
				[19.88,19,8,4], [20.27,9,5], [20.55,16,9,3], [20.87,8,7],
				[21.6,-7,1,9], [22.17,-7,1], [23.14,20,6], [23.46,16,7],
				[24.15,24,2,6], [24.94,3,1], [25.35,3,1], [25.93,9,-6],
				[26.84,12,-4], [27.36,8,3], [27.71,15,4], [28.05,7,6,4],
				[28.35,14,7], [28.74,4,8,3], [29.18,16,9], [29.84,2,2,7],
				[30.42,-9,6], [31.12,16,1,10], [31.38,16,1], [32.07,2,4],
				[32.83,19,1], [33.28,22,-8], [34.67,15,-6], [35.5,13,-5],
				[36.02,7,2], [36.74,26,5], [37.17,16,7,4], [37.63,23,9],
				[38.21,9,4,8], [38.83,-6,1], [39.16,-1,2], [39.78,9,1,5],
				[40.11,9,1], [40.95,29,5], [41.48,16,3,5], [41.84,23,1],
				[42.23,9,5,4], [42.59,16,3], [43.16,-3,1,8], [43.88,4,-4],
				[44.32,5,-3], [44.76,6,1], [45.66,26,8], [46.02,26,8],
				[46.64,13,3,6], [47.03,20,1], [47.49,9,4,4], [48,2,2]
			];
			function stroke(p) {
				var i = 1;
				while (marks[i][0] < p) i++;
				var a = marks[i-1], b = marks[i], u = (p-a[0])/(b[0]-a[0]);
				var lift = b[3] || 0, arch = sin(pi*u);
				// More pressure at the start of a line, then feather out.
				var f = ease(u + (lift ? -.08 : .14)*arch);
				var x = a[1]+(b[1]-a[1])*f;
				var depth = a[2]+(b[2]-a[2])*f-arch*arch*(lift || (b[1]-a[1])*.047);
				return { x:x, y: .322*x+depth-2, height: Math.max(0,-depth) };
			}
			function pencil(p) {
				var tip = stroke(p);
				// The palm follows a wider, slower arc than the point. Sample
				// either side of the stroke so the wrist leads a reach and
				// settles as the fingertips finish short lines.
				var x = 0, y = 0;
				for (var j = -4; j <= 4; j++) {
					var q = stroke((p+.13*j+48)%48);
					x += q.x/9; y += q.y/9;
				}
				var flex = 6*Math.tanh((tip.x-x)/7);
				var press = .26*flex-.19*tip.height;
				var roll = .0048*flex+.0052*tip.height;
				var tx = 416+flex-51*cos(roll)-35*sin(roll);
				var ty = 775+press-51*sin(roll)+35*cos(roll);
				var angle = (ty-810-tip.y+.53*y)/181;
				var dx = 365+tip.x-tx, dy = 810+tip.y-ty;
				var wx = 365+tip.x+(546-tx)*cos(angle)-(830-ty)*sin(angle);
				var wy = 810+tip.y+(546-tx)*sin(angle)+(830-ty)*cos(angle);
				// The elbow slides along the desk as she reaches. The upper
				// arm stays under the sleeve, and the wrist meets the palm.
				var ex = 797+.41*(wx-546), ey = 1036;
				g.save(); g.translate(ex,ey); g.rotate(Math.atan2(ey-wy,ex-wx));
				g.scale(Math.hypot(ex-wx,ey-wy)/Math.hypot(251,206),1);
				g.rotate(-Math.atan2(206,251)); g.translate(-797,-1036);
				forearm(); g.restore();
				g.save(); pose(tx,ty,angle,dx,dy); grip(flex,press,roll); g.restore();
				g.drawImage(board,0,690);
			}
			// The robin shares the lower panel of the sheet. Pivot the head
			// inside the breast and tuck the feet once the wings take its weight.
			var bird = part(31,437,620,441,"M40 865Q57 826 197 728Q243 608 314 524L362 458Q459 506 586 441Q602 492 615 522C688 640 598 823 437 846Q350 847 247 803L211 806L177 827L190 797L61 873L68 859Z",3,1086);
			var cap = part(300,345,336,241,"M310 536Q378 392 431 375C482 338 547 345 577 386Q606 372 630 369Q618 384 586 409L592 459L611 512Q576 588 460 539L383 523Z",2,1086);
			var wing = part(827,9,422,668,"M1245 486Q1191 338 1197 147L1186 181Q1175 37 1160 60Q1140 83 1142 126Q1082 -68 1065 78L1084 152Q991 -60 982 110L1008 165Q907 6 940 142L979 214Q835 104 906 233L943 265Q814 197 861 276L901 314Q799 280 854 345L897 368Q796 337 854 398L904 417Q788 399 860 465L918 462Q806 488 876 526L920 513Q843 555 915 574L948 559Q891 616 966 607Q928 646 983 629Q975 666 1010 645Q993 681 1037 659L1149 539Z",3,1086);
			function flap(w, phase, far) {
				if (!w) return;
				g.save();
				g.translate(far ? 451 : 421,548);
				g.rotate(-.28+.29*sin(phase)+.68*(1-w));
				g.scale((far ? .64 : .91)*w,(far ? .86 : 1)*w);
				shape("M-350 14Q-211 -26 7 -8L15 7Q-127 37 -350 14Z","#a0704a");
				g.scale(1,cos(phase));
				g.drawImage(wing,827-1210,9-480);
				g.restore();
			}
			function robin(p, narrow) {
				if (p < 7.5 || p > 17.74) return;
				var approach = clamp((9.48-p)/1.98), away = clamp((p-15.39)/2.35);
				var wings = ease((9.63-p)/.38)+ease((p-15.2)/.29);
				var air = ease(approach*6)+ease(away*7);
				var hop = clamp((p-12.19)/.31);
				var height = 4*hop*(1-hop);
				var phase = p*41+1.4*sin(p*5);
				var x = 382+62*hop-335*approach+661*away;
				x += narrow*(490-463*away);
				var y = 694-34*height-approach*(195+202*approach)-away*(753-251*away);
				var size = (.177-.062*narrow)*(1-.94*ease(approach)-.965*ease(away));
				var crouch = 0;
				[9.53,12.12,12.55,15.28].forEach(function (at) {
					crouch += ease(1-Math.abs(p-at)/.16);
				});
				var bob = 47*crouch+6*sin(t*5)+7*air*sin(phase);
				var tilt = .113*crouch+.09*height+air*(approach ? .66 : .32);
				g.save(); g.translate(x,694);
				g.globalAlpha = (1-air)*(.47-.29*height);
				oval(8,0,33,3.1,"#6a3825");
				oval(29,2,49,5.3,"#824822");
				g.restore();
				g.save(); g.translate(x,y); g.scale(size,size); g.translate(-382,-955);
				g.globalAlpha = ease((1-approach)*5)*ease((1-away)*6);
				for (var j = 0; j < 2; j++) {
					g.save(); g.translate(365+j*98,949-j*7);
					pose(-31,-133,air*.85+.26*height,0,-air*67);
					var toe = "M-51 "+(bob-156)+"L"+(-39-crouch*36)+" -85L0 0Q56 -7 85 10M0 0Q29 6 42 17M0 0Q-43 -8 -54 7";
					shape(toe,null,"#6a3922",11); shape(toe,null,"#ce9761",5);
					g.restore();
				}
				g.save(); pose(396,620,tilt,0,bob);
				flap(wings,phase+.45,true);
				g.drawImage(bird,31,437);
				g.save();
				var peek = ease((p-10.23)/.16)*ease((11.43-p)/.25)+ease((p-13.41)/.19)*ease((13.97-p)/.22);
				pose(463,518,.19*peek-.067*crouch+.022*sin(t*8)+(approach ? .096 : -.19)*air);
				g.drawImage(cap,300,345);
				var blink = ease(1-Math.abs(p-11.8)/.086)+ease(1-Math.abs(p-14.72)/.091);
				if (blink) {
					g.globalAlpha = blink;
					oval(506,421,25,22,"#c57432");
					shape("M483 421Q505 439 527 418",null,"#552d19",7);
				}
				g.restore();
				flap(wings,phase,false);
				g.restore(); g.restore();
			}
			// Leave the tower, the window frame and the pot fixed as the air moves.
			var clouds = part(173,3,948,370,"M180 285L225 123L266 34L421 2L1120 94V221L1010 226L1001 287L901 295L870 350H532L523 234H475L466 362H191Z",31,0,art);
			var bloom = part(54,414,249,191,"M59 509L77 450L159 442L171 421L236 443L239 494L295 505L299 577L251 590L202 578L149 603L77 579Z",13,0,art);
			var ivy = part(85,0,161,308,"M92 -30H235L208 143L184 207L193 279L110 299Z",17,0,art);
			var shadow = part(194,678,329,55,"M189 682L522 677V728L194 733Z",10,0,art);
			function skyline(breeze) {
				var wind = .61*breeze+.61*sin(.8*t);
				g.drawImage(clouds,173+27*sin(.063*t),3+2*sin(.21*t));
				g.save(); pose(142,600,.021*wind); g.drawImage(bloom,54,414); g.restore();
				g.save(); pose(121,10,-.014*wind); g.drawImage(ivy,85,0); g.restore();
				g.drawImage(shadow,194+5*wind,678+.6*breeze);
				g.save();
				g.globalCompositeOperation = "screen";
				light(229,497,152,176,"#ffdb8d",.17+.09*wind);
				light(382,711,236,59,"#ffca7e",.17+.06*wind);
				for (var i = 0; i < 21; i++) {
					var u = (t*(.018+i%5*.003)+i*.293)%1;
					g.globalAlpha = (.39+.25*sin(t+i))*sin(pi*u);
					oval(121+841*u,719-287*u+126*cos(i*2.11)+14*sin(t*.94+i),1+i%3,.8+i%3,"#ffeca4");
				}
				g.restore();
			}
			return function () {
				var p = t%48;
				var lean = .34*hold(p,4.11,.68,5.06,.83)-.68*hold(p,6.71,2.1,9.66,1.05)
					- .43*hold(p,10.64,.9,12.36,.85)+.84*hold(p,15.86,1.02,17.37,1.47)
					- .7*hold(p,21.31,1.24,24.14,1.67)+.61*hold(p,25.16,1.22,26.54,1.47)
					+ .93*hold(p,33.43,1.12,35.88,1.32)-.54*hold(p,38.42,1.6,41.98,1.58);
				var air = 1.31*t+.26*sin(.57*t);
				var inhale = sin(air)+.17*sin(2*air+.3);
				var breeze = (.65+.31*sin(t*.83))*(sin(t*1.46)+.39*sin(t*2.51+.5));
				g.save(); flight(99,56,286,2.74); g.restore();
				g.save(); g.scale(640/1672,360/941);
				skyline(breeze);
				// Keep her face and the pencil in frame in portrait.
				var narrow = clamp((1.33-g.canvas.width/g.canvas.height)/.77);
				robin(p,narrow);
				var scale = .858-.33*narrow;
				g.translate(450+172*narrow,47+351*narrow);
				g.scale(scale,scale);
				g.save();
				pose(1097,1050,.019*lean-.0028*inhale,0,-2.65*inhale-2.4*lean);
				g.drawImage(torso,779,559);
				shape("M1128 518L1236 502L1263 616L1218 590Z","#5a2c13");
				shape("M965 603L1103 514L1080 580L1060 666Q1018 618 965 611Z",fade(990,575,1057,653,"#aa5125","#c9753b"));
				g.drawImage(neck,990,490);
				g.drawImage(upper,748,911);
				g.drawImage(sleeve,798,682);
				shape("M1013 720Q1035 701 1058 708L1050 715L1034 717Z","#fff0c4");
				artist(p,lean,inhale,breeze);
				g.drawImage(collar,1035,575);
				g.restore();
				pencil(p);
				g.restore();
			};
		}

		// Night train. Keep the moon fixed while successive ridges pass at
		// different distances. The lakeshore sits below the passenger in the atlas.
		function nightTrain() {
			var random = window.SSO.kit.seeded("night-train");
			var pane = new Path2D("M464 154Q464 90 530 90H1674V700H1644L1649 687L1528 673L1445 669L1365 677L1255 693L1250 700H527Q464 700 464 639Z");
			// Keep the thin spectacle frames in front of the passing scenery.
			pane.addPath(new Path2D("M1366 676C1364 647 1414 629 1429 650Q1434 655 1431 668Q1438 664 1445 669C1453 637 1517 639 1519 672L1515 672C1513 643 1457 642 1449 670L1427 670C1444 631 1369 639 1370 676Z"));
			function panorama(source, x, y, w, h, overlap, feather) {
				var strip = document.createElement("canvas");
				strip.width = w; strip.height = h;
				var ctx = strip.getContext("2d");
				ctx.drawImage(source,x,y,w,h,0,0,w,h);
				ctx.globalCompositeOperation = "destination-in";
				var opacity = ctx.createLinearGradient(0,0,overlap,0);
				opacity.addColorStop(0,"transparent"); opacity.addColorStop(1,"black");
				ctx.fillStyle = opacity; ctx.fillRect(0,0,w,h);
				ctx.globalCompositeOperation = "destination-over";
				ctx.drawImage(source,x+w-overlap,y,overlap,h,0,0,overlap,h);
				ctx.globalCompositeOperation = "destination-in";
				opacity = ctx.createLinearGradient(0,0,0,feather);
				opacity.addColorStop(0,"transparent"); opacity.addColorStop(1,"black");
				ctx.fillStyle = opacity; ctx.fillRect(0,0,w,h);
				var repeat = document.createElement("canvas");
				repeat.width = 3*(w-overlap); repeat.height = h;
				var tile = repeat.getContext("2d");
				for (var i = 0; i < 3; i++) tile.drawImage(strip,0,0,w-overlap,h,i*(w-overlap),0,w-overlap,h);
				return repeat;
			}
			var peaks = panorama(art,467,216,1204,200,94,30);
			var lake = panorama(atlas,0,1122,2172,688,96,167);
			function scroll(strip, width, start, y) {
				g.drawImage(strip,464-start,y,width*3,strip.height*width*3/strip.width);
			}
			var flakes = [], pines = [];
			for (var i = 0; i < 99; i++) flakes.push([random()*1320, random()*660, random()]);
			// Near firs are painted once, with shorter, snow-tipped boughs
			// toward the crown. Leave long clear stretches between stands.
			function grove(count) {
				var canvas = document.createElement("canvas");
				canvas.width = count*95+160; canvas.height = 344;
				var ctx = canvas.getContext("2d");
				for (var j = 0; j < count; j++) {
					var x = 108 + j*92 + 28*random(), h = 96 + 237*random();
					ctx.save(); ctx.translate(x,344-h); ctx.scale(h/330,h/330);
					ctx.fillStyle = "#081633"; ctx.fillRect(-3,0,6,332);
					for (var k = 40; k > 0; k--) {
						for (var side = -1; side <= 1; side += 2) {
							var y = 7.4*k + random()*15, w = (12 + 2.1*k)*(.53 + .57*random());
							ctx.save(); ctx.translate(0,y); ctx.scale(side,1);
							ctx.fillStyle = k%3 ? "#07132b" : "#0b1b39";
							ctx.beginPath(); ctx.moveTo(-5,-15);
							ctx.quadraticCurveTo(w*.63,13,w,18);
							for (var n = 9; n >= 0; n--) {
								ctx.lineTo(w*n/10+6,24+random()*14);
								ctx.lineTo(w*n/10,16+random()*9);
							}
							ctx.fill(); ctx.strokeStyle = side > 0 ? "#4e76a65c" : "#294f7b69";
							ctx.lineWidth = 2+random()*4;
							ctx.beginPath(); ctx.moveTo(w*.22,-3);
							ctx.quadraticCurveTo(w*.52,10,w*.9,16); ctx.stroke(); ctx.restore();
						}
					}
					ctx.restore();
				}
				return canvas;
			}
			for (i = 0; i < 5; i++) pines.push(grove([6,2,9,4,3][i]));
			function journey(sway) {
				g.save(); g.clip(pane,"evenodd");
				g.save(); g.translate(0,sway);
				scroll(peaks,1110,t*2.7%1110,216);
				var offset = (174+t*22.6)%1194, ratio = 1194*3/lake.width;
				scroll(lake,1194,offset,320);
				// The reflections stretch and break in small ripples below the shore.
				for (var band = 375; band < 677; band += 10) {
					var wave = .9*sin(band*3.86+2.72*t)+.45*sin(t*1.81-band*6.93);
					g.drawImage(lake,0,band,lake.width,10,464-offset+wave,320+band*ratio,lake.width*ratio,10*ratio);
				}
				// Break up the moon's reflection on the moving water.
				g.globalCompositeOperation = "screen";
				for (var i = 0; i < 74; i++) {
					var f = (i+.5)/74, a = i*25.38 + t*2.1;
					var x = 1030 + (12+47*f)*sin(i*9.2+.3*sin(a));
					oval(x,532+f*166+sin(a),2+(8+10*f)*(.5+.5*sin(a)),.4+.94*f,"#ffbe674a");
				}
				light(1030,597,74,164,"#ffad5b",.16);
				g.restore();
				for (i = 0; i < 2; i++) {
					var scale = i ? .92 : .42, speed = i ? 617 : 231;
					var period = i ? 10870 : 4460;
					for (var j = 0; j < pines.length; j++) {
						x = ((j*period/5 + (i ? 594 : 613) + 376*sin(4*j) + period - t*speed%period)%period) - 468;
						var w = pines[j].width*scale;
						if (x+w < 464 || x > 1672) continue;
						g.globalAlpha = i ? .98 : .78;
						g.drawImage(pines[j],x,737-344*scale+29*cos(j*4)+sway,w,344*scale);
					}
				}
				g.globalAlpha = 1;
				for (i = 0; i < flakes.length; i++) {
					var p = flakes[i], d = p[2]*p[2];
					x = 1720-(p[0]+t*(55+381*d))%1320;
					var y = 59+(p[1]+t*(13+42*d)+3*sin(t+i))%660;
					oval(x,y,.73+2.4*d,.52+.92*d,"#e7f4ff75");
				}
				g.globalCompositeOperation = "screen";
				light(1029,170,113,106,"#ffdb8c",.09+.05*sin(t*.78)+.04*beat.high);
				light(487,233,216,434,"#ffa35c",.12);
				var streak = (t%54-12)/1.8;
				if (streak > 0 && streak < 1) {
					x = 1524-328*streak; y = 101+119*streak;
					g.globalAlpha = .72*sin(pi*streak);
					shape("M"+x+" "+y+"l85 -31l-84 33Z",fade(x,y,x+85,y-31,"#ffefc8","#e6f7ff00"));
					light(x,y,10,10,"#fff9e2",g.globalAlpha);
				}
				for (i = 0; i < 28; i++) {
					p = flakes[i];
					light(471+p[0]*.9,96+p[1]*.18,3,3,"#c8e6ff",.41+.41*sin(t*1.5+4*i));
				}
				g.restore();
			}
			// The pillow supports the earcup. Let the chin settle against the
			// kitten without lifting the pillow or dragging the blanket along.
			var head = part(0,0,952,857,"M-20 -20H950V519L867 567Q790 642 828 726L705 803L492 822L430 849L392 789L261 770L196 701L122 655L-20 562Z",13);
			// A loose curl lags behind a change of direction.
			var curl = part(715,352,196,164,"M748 362L893 374L906 486L861 508L802 504L786 479L777 431L727 400Z",9);
			var hair = head.getContext("2d");
			hair.clearRect(805,357,100,129);
			hair.clearRect(835,478,61,17);
			var covers = part(0,447,1402,675,"M0 460L192 616L292 713L474 751L688 690L746 607L839 510L945 501L1412 524V1122H0Z");
			var back = part(612,635,408,365,"M615 850Q682 749 681 693L762 655L884 677Q1010 755 1012 857L940 935L809 937L692 965Z",18);
			var ear = part(555,688,159,147,"M566 819L575 769L614 721L647 691L681 731L695 795L689 822L620 832Z",7);
			var paw = part(413,767,334,257,"M429 855L524 795L606 775L630 828L683 849L740 976L518 1006L468 927Z",9);
			// Underpaint the ear tip with the shadow at the neck and the fur
			// at its base. It can flick back without leaving a second outline.
			[head,covers].forEach(function (piece) {
				var ink = piece.getContext("2d");
				ink.globalCompositeOperation = "source-over"; ink.globalAlpha = 1;
				ink.fillStyle = "#221613";
				ink.fill(new Path2D("M602 737L649 697Q686 745 677 788L628 808Z"));
				ink.save();
				ink.clip(new Path2D("M584 767Q606 737 626 730Q653 733 676 752L675 794L615 813Z"));
				ink.drawImage(atlas,550,800,76,39,578,727,109,85);
				ink.restore();
			});
			function passenger(roll) {
				var cycle = 1.23*t+.23*sin(.58*t)+.16*sin(.29*t);
				var inhale = sin(cycle)+.16*sin(2*cycle);
				var settle = (t+9)%31;
				var sink = ease((settle-15)/3)*ease((28-settle)/5);
				var purr = sin(2.33*t+.28*sin(t*.8))+.14*sin(t*4.66);
				g.save();
				g.translate(-7,245); g.scale(.649,.649);
				pose(210,920,roll*.0024,roll*1.6,0);
				g.save();
				pose(165,953,-.0047*inhale,0,-2.6*inhale);
				g.drawImage(covers,0,447);
				g.save();
				pose(641,953,.009*purr,0,-1.3*purr);
				g.translate(720,941); g.scale(1+.008*purr,1+.038*purr);
				g.drawImage(back,612-720,635-941);
				g.restore();
				g.restore();
				g.save();
				pose(163,554,.014*sink-.0051*sin(cycle-.32)+.0027*roll,-1.6*sink,-1.5*inhale);
				g.drawImage(head,0,0);
				g.save();
				pose(768,408,.024*sin(2.09*t-.97)+.011*sin(3.8*t-.91),1.6*roll,0);
				g.drawImage(curl,715,352);
				g.restore();
				g.globalCompositeOperation = "screen";
				light(121,510,91,117,"#ff9e45",.055+.16*beat.bass);
				light(451,286,36,31,"#ffdc87",.09+.23*beat.high);
				g.restore();

				pose(165,953,-.0047*inhale,0,-2.6*inhale);
				g.drawImage(paw,413,767);
				var flick = (t+4.9)%16.7-9;
				var turn = Math.exp(-58*flick*flick) - .34*Math.exp(-49*(flick-.23)*(flick-.23));
				if (t%33.4 < 16.7) turn += .55*Math.exp(-68*(flick-.53)*(flick-.53));
				pose(633,795,.17*turn+.014*purr);
				g.drawImage(ear,555,688);
				g.restore();
			}
			return function () {
				var roll = sin(t*2.09)+.36*sin(t*3.8)+.15*sin(t*6.01);
				g.save(); g.scale(640/1672,360/941);
				journey(1.35*roll);
				passenger(roll);
				// Lamplight and the gentler wash of platform lights going by.
				g.globalCompositeOperation = "screen";
				light(203,192,250,234,"#ff9c36",.12+.025*sin(t*1.13)+.043*beat.bass);
				var pass = 2570-((t+2.5)*753)%14100;
				light(pass,485,546,814,"#ffa957",.113);
				light(pass,813,198,162,"#ffbe6b",.21);
				light(1446,686,164,119,"#ffbb59",.07+.034*sin(.8*t));
				g.restore();
			};
		}

		function herbarium() {
			var face = part(374,0,893,615,"M384 -24H1256V475L1040 565L980 532L841 566L709 608L667 542L654 516L618 481L606 439L574 388L512 397L397 397Z",7);
			var curls = part(386,240,283,375,"M396 252L480 270L527 328L592 401L612 463L664 522L661 586L579 610L478 604L403 492Z",10);
			var body = part(411,444,1037,642,"M412 722L506 651Q556 598 651 608L694 585L795 618L813 529L849 479L1040 461L1132 601L1450 615V1099H510L571 1028L447 715Z",0);
			var book = part(0,604,656,482,"M-6 609L402 640L440 699L573 1028L536 1037L532 1075L627 1070L659 1094H-2Z",0);
			var finger = part(217,904,245,116,"M221 911L297 908L383 931L455 969L435 1022L380 1003L362 988L351 982L289 963L218 942Z",2);
			var smile = part(680,470,96,90,"M682 501Q732 471 771 487L761 543L703 546Z",12);
			var backing = book.getContext("2d");
			backing.clip(new Path2D("M216 914L294 909L364 934L381 959Q389 995 360 989L330 976L268 960L226 941Z"));
			backing.drawImage(atlas,185,816,198,87,216,908,198,87);
			var amber = part(900,432,44,76,"M916 435L926 437L930 460L942 497L928 507H905L903 484Z",2);
			// Leave the chin and paws planted while the flank rises.
			var cat = part(0,90,1188,702,"M-8 69H743Q813 276 904 270L1022 340L1109 423L1103 798H-6Z",0,1100);
			var ear = part(720,141,215,241,"M722 321L764 238L807 148L923 166L906 339L808 369Z",10,1100);
			var farEar = part(981,321,226,237,"M1029 384L1186 348L1191 437L1089 529L982 495Z",9,1100);
			var tail = part(130,576,700,226,"M135 616Q365 608 470 594Q739 575 797 726L748 779L273 785L140 747Z",15,1100);
			var tea = part(1190,360,477,409,"M1190 362H1664V762H1190Z",0,1100);
			// Reconstruct the water under the sail from nearby ripples.
			// Blend the edges so the wake leaves no hard lines.
			var lake = document.createElement("canvas");
			lake.width = 68; lake.height = 74;
			var wave = lake.getContext("2d");
			wave.drawImage(art,857,490,68,74,0,0,68,74);
			var blend = wave.createLinearGradient(0,0,68,0);
			blend.addColorStop(0,"transparent"); blend.addColorStop(.25,"black");
			blend.addColorStop(.75,"black"); blend.addColorStop(1,"transparent");
			wave.globalCompositeOperation = "destination-in";
			wave.fillStyle = blend; wave.fillRect(0,0,68,74);
			blend = wave.createLinearGradient(0,0,0,74);
			blend.addColorStop(0,"transparent"); blend.addColorStop(.081,"black");
			blend.addColorStop(.83,"black"); blend.addColorStop(1,"transparent");
			wave.fillStyle = blend; wave.fillRect(0,0,68,74);
			function windowView() {
				g.save(); g.scale(1672/640,941/360);
				sky(115,30,231,"#fff5d5");
				var breeze = .082*sin(.99*t)+.051*sin(1.61*t);
				joint("M157 72L168 70L170 88L165 96L158 90Z",163,71,breeze);
				joint("M209 67L221 67L222 83L217 97L211 94Z",215,67,breeze+.046*sin(t));
				joint("M301 35L313 34L315 45L306 52L300 43Z",307,35,.12*sin(.99*t+.79));
				g.restore();
				for (var j = 0; j < 15; j++) {
					var p = (t/(9+j%6)+j*.373)%1, sway = t*(1.11+.07*j)+j;
					var px = 156+j*173%568+24*sin(sway)+96*p, py = 130+530*p;
					g.save(); g.translate(px,py); g.rotate(.47*t+j+.53*sin(sway));
					g.scale(1+.22*cos(j),cos(2*sway));
					g.globalAlpha = .81*ease(p*8)*ease((1-p)*6);
					shape("M-6 0C-3-3-1-4 5-1Q7 2 4 3Q-2 3-6 0",j%2?"#edc8ff":"#fff5df");
					g.restore();
				}
				// The sail drifts along the far shore.
				g.drawImage(lake,909,490);
				var pos = (t+12)%82/82;
				g.save();
				g.globalAlpha = ease(pos*6)*ease((1-pos)*7);
				g.translate(1003-367*pos,526+sin(t*2)*.85);
				g.rotate(.031*sin(1.8*t));
				g.save();
				g.clip(new Path2D("M0-32L10-2L14 1L-14 2L-9-3Z"));
				g.drawImage(art,930,494,26,34,-13,-32,26,34); g.restore();
				for (var b = 0; b < 9; b++) {
					oval(1.46*sin(2.68*t-b),4+3*b,7.7-.66*b,.72,"#ffebbf5a");
				}
				g.restore();
			}
			function ledge(v) {
				g.save();
				g.translate(3,527); g.scale(.367,.367);
				light(528,703,776,181,"#210e06",1);
				oval(485,704,494,74,"#32190a91");
				var twitch = (t+4.48)%8.07, stretch = ease((v-11.05)/.58)*ease((13.95-v)/1.54);
				var rise = .022*sin(t*1.93)+.004*sin(t*3.86)+.028*stretch;
				g.save(); g.transform(1,0,0,1+rise,0,-rise*680);
				g.drawImage(cat,0,90);
				g.save(); pose(1081,431,.134*sin(twitch*13)*ease((.56-twitch)/.44));
				g.drawImage(farEar,981,321); g.restore();
				pose(826,320,-.185*sin(twitch*14)*ease((.71-twitch)/.56)-.135*stretch);
				g.drawImage(ear,720,141); g.restore();
				pose(256,688,-.043*stretch-.005*sin(t*1.93));
				g.drawImage(tail,130,576);
				g.restore();
				g.save();
				light(457,829,112,37,"#2e120a",.92);
				oval(452,827,77,12,"#311300a0");
				g.drawImage(tea,377,709,171,147);
				vapour(454,746,.88);
				g.restore();
			}
			function butterfly(v) {
				if (v < .4 || v > 12.1) return;
				var approach = 1-ease((v-.65)/4.85), depart = ease((v-8.58)/3.15);
				var air = approach+depart, flutter = ease(air*11);
				var x = 14 - 304*approach - 236*depart + 35*ease(air*3.4)*sin(2.42*v);
				var y = 644 - 266*approach - 418*depart + ease(air*3.4)*(27*sin(3.7*v)+4*sin(12*v));
				var fan = .69+.23*sin(4*v)+flutter*(.32*sin(26*v+.61*sin(5*v))-.16-.23*sin(4*v));
				g.save(); g.globalAlpha = ease((v-.4)/.64)*ease((12.1-v)/.62);
				g.translate(x,y); g.rotate(-.1+.23*flutter*sin(4*v)-.97*depart);
				g.scale(.9-.2*air,.9-.2*air);
				shape("M-3 0L-6 6M3 0L6 5M5-1Q10-8 16-6M5-2Q10-10 12-10",null,"#482218",1.15);
				oval(-2,-.4,10,2.1,"#412019"); oval(6,-1,2.4,2.3,"#472419");
				for (var k = 0; k < 2; k++) {
					g.save(); g.transform(1,0,k ? .38-fan*.35 : -.84*fan,k ? fan : 1.1-fan*.54,0,0);
					var amber = fade(-21,-25,1,-1,"#ffe787","#e44f0a");
					shape("M4 0Q7-16-13-30C-23-37-26-26-19-15C-34-10-18 6-7 0Z",amber,"#54211a",2.6);
					shape("M-20-15Q-6-12 2-1L-15-26M-1-2L-20-3M0-3L-21-9M-11-18L-20-22",null,"#662012",.88);
					oval(-19,-26,1.77,2.8,"#fff6c3"); oval(-21,-11,1.25,1.64,"#fff5bd");
					g.restore();
				}
				g.restore();
			}
			// The free corner rises first. The foot of the sheet follows later
			// and stays behind the covers as it settles against the next page.
			function leaf(f) {
				if (f <= 0 || f >= 1) return;
				var u = ease(f), curl = sin(pi*u), side = cos(pi*u);
				var x = 47+346*u-29*sin(2*pi*u), y = 659+19*u-121*curl;
				var path = new Path2D();
				path.moveTo(163,738);
				path.bezierCurveTo(163-21*side,693-57*curl,
					x+60*side-53*curl,y+23-39*curl,x,y);
				path.bezierCurveTo(x+30-61*curl,y+36,x+33-45*curl,y+136,x+75,y+229);
				path.lineTo(205,900); path.closePath();
				var page = fade(x,y,164,738,"#ffefc2","#b2784b");
				page.addColorStop(.11,"#ffeac2"); page.addColorStop(.38,"#ffe4b9");
				page.addColorStop(.77,"#dbb281");
				shape(path,page,"#b78158",1.35);
				g.save(); g.clip(path);
				var fold = fade(x-123,y+53,x+16,y,"#d0955d00","#8c482d9c");
				fold.addColorStop(.49,"#fff7cfae");
				fold.addColorStop(.88,"#ffe3ab52");
				g.globalAlpha = curl;
				g.fillStyle = fold; g.fillRect(19,501,437,249);
				g.restore();
			}
			// Short fixations, a quick return to the margin, then the next line.
			var blinks = [2.96,7.47,10.88,14.03,21.37,25.14];
			function lookDown(v, rest) {
				var line = v*11/26+.045*sin(6*pi*v/26);
				var scan = line%1;
				var left = ease((scan-.93)/.068);
				var gaze = (.31*ease(scan/.09)+.36*ease((scan-.32)/.07)+.33*ease((scan-.64)/.1))*(1-left);
				var dx = 9.4*gaze-3.6-2.1*rest, dy = 1.4*sin(6*pi*v/26)-2*gaze-2.6*rest;
				var close = ease((v-15.85)/.24)*ease((18.62-v)/.45);
				for (var i = 0; i < blinks.length; i++) {
					var f = v-blinks[i];
					close = Math.max(close, ease((f+.106)/.091)*ease((.173-f)/.138));
				}
				g.save();
				g.clip(new Path2D("M685 387Q705 379 735 369Q719 392 698 399Q691 394 685 387Z"));
				g.fillStyle = fade(704,376,710,395,"#936456","#ffefdc");
				g.fillRect(681,364,61,39);
				g.translate(700+dx,383+dy);
				oval(0,0,15.5,18.6,"#422119");
				var color = fade(0,-4,0,17,"#38150c","#e6a13d");
				color.addColorStop(.68,"#976223");
				oval(0,0,13.9,17,color);
				oval(-2,0,7.5,11.5,"#301009");
				oval(6,1,2.5,1.7,"#fff7d8");
				oval(9,0,1.2,1.1,"#fff9d6");
				oval(-6,4,1.25,1,"#f5c490");
				g.restore();
				if (close > 0) {
					g.save();
					g.globalAlpha = clamp(close*6);
					var lid = new Path2D(), depth = ease((close-.67)/.33);
					lid.moveTo(653,371); lid.quadraticCurveTo(715,336,754,353);
					lid.lineTo(748,366+14*close);
					lid.quadraticCurveTo(718,377+34*close+8*depth,690,388+13*close+10*depth);
					lid.lineTo(651,400+4*close);
					var skin = g.createRadialGradient(703,382,13,703,382,55);
					skin.addColorStop(0,"#cf734e"); skin.addColorStop(.58,"#e69565"); skin.addColorStop(1,"#ec9e6e00");
					shape(lid,skin);
					var fold = fade(696,352,698,396,"#91362400","#ca624500");
					fold.addColorStop(.26,"#88352878");
					shape(lid,fold);
					shape("M669 372Q676 358 734 359Q679 361 669 372","#8e38277a");
					var lash = new Path2D(), corner = 379+19*close;
					lash.moveTo(750,356+17*close);
					lash.quadraticCurveTo(732,364+32*close,681,corner);
					lash.lineTo(661,384+17*close); lash.lineTo(675,corner+5);
					lash.quadraticCurveTo(672,corner+10,663,corner+11);
					lash.quadraticCurveTo(675,corner+12,684,corner+7);
					lash.lineTo(677,corner+12);
					lash.quadraticCurveTo(689,corner+9,692,corner+7);
					lash.quadraticCurveTo(726,375+32*close,750,356+17*close);
					shape(lash,"#351611");
					g.globalAlpha = close;
					shape("M588 398L635 396L641 410L638 428L614 429Z",fade(593,412,641,414,"#56291600","#874729"));
					shape("M632 405Q642 409 638 424L627 424Z","#83432d");
					shape("M595 411Q616 422 639 416Q622 428 595 411","#240f0a");
					g.restore();
				}
			}
			return function () {
				var v = t%26;
				var hold = ease((v-8.65)/1.66)*ease((12.6-v)/1.78);
				var rest = ease((v-15.2)/1.65)*ease((19.8-v)/2.03);
				var lift = .074*rest-.024*hold + .007*sin(t*1.39)+.003*sin(.5*rhythm);
				var curl = .031*sin(t*1.65) + .019*sin(t*2.11) + .047*rest;
				g.save();
				g.scale(640/1672,360/941);
				windowView();
				ledge(v);
				g.translate(496,-16);
				g.scale(.915,.915);
				pose(941,1086,.006*breath+.006*sin(.66*t),0,-4*breath);
				shape("M421 839L460 744L516 838L543 847L579 968L582 1063H479Z",fade(474,976,555,944,"#39220f","#955f37"));
				g.drawImage(body,411,444);
				// Continue the knit behind the moving curl.
				g.save();
				g.clip(new Path2D("M550 601L589 607L589 648L569 670L555 675L571 652L564 626Z"));
				g.drawImage(atlas,586,586,18,83,546,592,45,83); g.restore();
				g.save();
				pose(918,523,lift,6*rest-4*hold,-9*rest);
				shape("M850 57C866-46 953-39 976 8Q1060-19 1103 43Z","#27150d");
				g.drawImage(face,374,0);
				lookDown(v,rest);
				g.save(); pose(690,518,-.073*rest); g.drawImage(smile,680,470); g.restore();
				g.save(); pose(523,293,curl); g.drawImage(curls,386,240);
				var swing = 8*sin(1.65*t-.64) + 6*sin(2.11*t-.95);
				var tip = new Path2D();
				tip.moveTo(542,584); tip.bezierCurveTo(566,610,614+swing,640,557+swing,674);
				tip.bezierCurveTo(609+swing,635,558,611,542,584);
				shape(tip,fade(558,595,558,674,"#8d4023","#ffb36a"),"#6f351795",1); g.restore();
				oval(920,473,15,29,fade(905,476,937,478,"#ae6746","#e29968"));
				g.save(); pose(921,437,-lift+.05*sin(t*1.77)); g.drawImage(amber,900,432); g.restore();
				light(951,273,78,81,"#ffdd93",.16*beat.bass);
				g.restore();
				var narrow = clamp(1.45 - g.canvas.width/g.canvas.height);
				pose(539,1090,.039*hold-.046*rest+.006*sin(1.52*t)+.069*narrow,6*hold+177*narrow,-5*hold);
				leaf((v-9.68)/1.93);
				g.drawImage(book,0,604);
				butterfly(v);
				var flex = ease((v-9.46)/.65)*ease((11.86-v)/.52);
				pose(418,984,.069*flex+.009*breath);
				g.drawImage(finger,217,904);
				g.restore();
			};
		}
		// Morning miles. The near arm sits below the portrait in the atlas.
		function treadmill() {
			var head = part(628,0,440,386,"M715 0H1067V365L960 364L910 342L870 362L790 385L642 374L635 274L658 153L657 121L679 64Z",7);
			var torso = part(316,264,670,935,"M331 1199L338 956L566 769L637 643Q620 537 648 448Q658 389 700 370L776 371L789 303L862 301L895 346L881 428L904 463L956 555L957 615L984 707L957 744L945 766L932 875L866 960L959 1199Z",0);
			var top = part(602,396,482,419,"M819 660L830 545L839 519L870 472L926 502L982 544L1065 592L1065 654L1046 687C1033 720 1001 741 958 745L934 744Q858 729 801 718Z",3);
			var upper = part(27,20,421,1060,"M30 30H430V807L330 826L312 944Q268 1013 205 1030Q162 995 144 936L30 855Z",7,1200);
			var forearm = part(119,666,915,456,"M327 811L972 727Q1014 847 945 964L933 1117H161L149 928Q215 842 327 811Z",6,1200);
			var hand = part(97,877,177,251,"M148 885L258 909L252 985L222 1000L200 1042L196 1061L210 1081L226 1115H101Z",3);
			var thumb = part(190,967,72,124,"M214 970L257 972V1085L202 1081L197 1063L204 1021Z",2);
			var far = part(949,519,340,384,"M980 785Q1012 753 1056 726L1172 534L1278 572V892H983Z",10);
			var fist = part(1100,390,231,239,"M1112 391H1325V629L1119 550Z",8);

			// Feather the deltoid into the shoulder as it rolls over the rib cage.
			var skin = upper.getContext("2d");
			skin.globalCompositeOperation = "destination-out";
			var blend = skin.createLinearGradient(200,310,345,158);
			blend.addColorStop(.42,"#0000");
			blend.addColorStop(1,"#000");
			skin.fillStyle = blend;
			skin.fillRect(30,30,409,480);

			// A full left/right stride. The elbow opens on the downswing, then
			// folds before the shoulder reverses. The hand follows the wrist.
			var shoulder = [-.245,-.142,.076,.308,.545,.759,.821,.716,.501,.235,-.032,-.202];
			var reach = [-.62,-.438,-.103,.292,.542,.592,.482,.273,.075,-.127,-.373,-.569];
			var wrist = [.04,-.03,-.108,-.144,-.046,.086,.11,.048,.01,.04,.073,.092];
			function cycle(keys, phase) {
				var u = phase/(2*pi)%1*12, i = Math.floor(u), f = u-i;
				var a = keys[(i+11)%12], b = keys[i], c = keys[(i+1)%12], d = keys[(i+2)%12];
				return b + .5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
			}
			function arms(phase, near) {
				var drive = cos(phase+.47), effort = .981+.034*breath+.022*sin(1.41*t);
				var lift = .24 + effort*(cycle(shoulder,phase)-.24);
				var angle = effort*cycle(reach,phase) + .034*sin(2.51*t) + (near ? 0 : -.036);
				var bend = cycle(wrist,phase) + .024*sin(3*t);
				var roll = 11*sin(phase+.1)-5*drive-4*breath;
				var across = .5+.5*cos(phase+.23);
				g.save();
				if (near) {
					g.translate(665+24*drive,467+roll*.72);
					g.rotate(lift);
					g.scale(.508,.506-.019*across);
					g.drawImage(upper,27-225,20-238);
					g.translate(0,711);
					g.rotate(angle+.14-lift);
					// The forearm points a little across the body at the front.
					g.scale(.963-.116*across+.043*sin(phase),1);
					g.save();
					g.translate(975-225,838-949);
					g.rotate(-1.89+bend);
					g.scale(1.905,1.77);
					g.drawImage(hand,97-200,877-915);
					pose(228-200,992-915,.038+.044*cos(phase+.94)+.026*breath);
					g.drawImage(thumb,190-200,967-915);
					g.restore();
					g.drawImage(forearm,119-225,666-949);
				} else {
					g.translate(861+36*drive,495+roll*.86);
					g.rotate(lift*.93-.028);
					var armLight = fade(-67,200,68,200,"#884037","#f6a26f");
					armLight.addColorStop(.82,"#dc8152");
					shape("M-74 2Q-68-78 0-60Q72-50 71 15Q71 85 58 126Q74 208 54 317Q58 394-4 398Q-63 392-59 336C-86 210-69 150-74 2Z",armLight,"#70332c",1.6);
					shape("M-1-58C44-58 63-22 67 6Q57-41-1-58","#ffda9a");
					g.translate(0,350);
					g.rotate(angle+1.038-lift*.93);
					g.scale(1.043-.08*across+.033*sin(phase),1.11-.17*across);
					g.drawImage(far,949-1054,519-802);
					pose(1214-1054,559-802,bend*.8+.028-.105*sin(phase));
					g.drawImage(fist,1100-1054,390-802);
				}
				g.restore();
			}
			// Each lock hangs from the same moving tie. Keep the points in
			// world coordinates so head motion doesn't move all the ends at once.
			function lock(stiffness, shade, guide) {
				var points = [];
				for (var i = 0; i < guide.length; i += 3) {
					var dx = i ? guide[i]-guide[i-3] : 0, dy = i ? guide[i+1]-guide[i-2] : 0;
					points.push({ x:guide[i], y:guide[i+1], w:guide[i+2], dx:dx, dy:dy,
						length:Math.sqrt(dx*dx+dy*dy), vx:0, vy:0 });
				}
				return { p:points, k:stiffness, shade:shade };
			}
			// Rest curves and half widths, starting just inside the tie.
			var pony = [
				lock(950,0,[683,111,18, 614,118,45, 570,191,57, 542,290,51, 491,359,36, 410,395,19, 355,386,8, 322,354,0]),
				lock(986,1,[683,111,23, 587,98,49, 505,155,70, 447,258,66, 374,330,51, 287,346,45, 225,411,32, 178,472,11, 133,483,2, 102,455,0]),
				lock(890,0,[683,111,20, 597,104,39, 531,192,52, 510,290,56, 460,389,52, 385,450,28, 297,473,16, 282,529,5, 327,562,0]),
				lock(782,1,[683,111,17, 595,107,30, 546,191,45, 496,292,67, 428,367,58, 335,377,53, 255,405,34, 180,527,24, 214,588,7, 268,602,2, 294,580,0]),
				lock(937,2,[683,111,28, 593,63,45, 489,107,52, 430,195,56, 381,254,49, 299,265,28, 208,288,19, 146,299,8, 125,367,2, 145,395,0]),
				lock(868,2,[683,111,26, 590,72,40, 508,128,45, 452,228,56, 366,304,52, 269,295,50, 157,337,19, 117,428,4, 161,468,0]),
				lock(1106,1,[683,111,18, 605,103,35, 552,168,44, 502,242,47, 462,324,42, 409,396,22, 337,432,8, 305,473,0]),
				lock(1000,3,[683,111,15, 597,80,26, 524,120,20, 461,216,16, 405,294,12, 327,332,9, 254,393,3, 254,437,0]),
				lock(751,4,[683,111,2, 604,20,2, 492,15,2, 428,94,2, 382,145,1, 344,135,0]),
				lock(936,4,[683,111,1, 667,169,2, 605,287,4, 594,367,6, 510,445,2, 435,411,0]),
				lock(872,4,[683,111,4, 588,83,3, 546,133,2, 426,217,1, 346,266,3, 267,223,5, 167,203,2, 128,246,0]),
				lock(990,4,[683,111,1, 575,67,2, 511,128,2, 501,218,2, 469,326,2, 375,412,4, 281,444,3, 214,493,1, 168,495,0]),
				lock(874,4,[683,111,1, 610,134,1, 551,198,1, 501,242,1, 474,355,2, 435,449,3, 350,510,4, 275,505,2, 253,567,1, 278,596,0]),
				lock(753,4,[683,111,2, 553,75,2, 511,126,2, 421,232,4, 328,251,1, 270,220,2, 229,155,0])
			];
			var lastTime, lastX, lastY;
			function ponytail(x,y) {
				var dt = t-lastTime, reset = !(dt >= 0 && dt < .22);
				if (reset) { dt = .45; lastX = x; lastY = y; }
				var steps = Math.round(dt*120), h = steps ? dt/steps : 0;
				for (var n = 0; n < pony.length; n++) {
					var strand = pony[n], p = strand.p;
					if (reset) {
						p[0].x = x; p[0].y = y;
						for (var j = 1; j < p.length; j++) {
							p[j].x = p[j-1].x+p[j].dx; p[j].y = p[j-1].y+p[j].dy;
							p[j].vx = p[j].vy = 0;
						}
					}
					for (var s = 1; s <= steps; s++) {
						var time = t-(steps-s)*h;
						p[0].x = lastX+(x-lastX)*s/steps;
						p[0].y = lastY+(y-lastY)*s/steps;
						for (var i = 1; i < p.length; i++) {
							var a = p[i-1], b = p[i], k = strand.k*(.84-.038*i);
							var drag = .79*Math.sqrt(k);
							var turn = i > 1 ? ((a.y-p[i-2].y)*a.dx-(a.x-p[i-2].x)*a.dy)/(a.length*a.length) : 0;
							var bend = (.71-.055*i)*turn;
							var wind = 1950 + 910*sin(2.1*time-.53*i) + 477*sin(5.4*time-.71*i+.8*n);
							// Bending spring, gravity and drag. Project back onto
							// the segment length so the ends can't stretch away.
							b.vx += ((a.x+b.dx-b.dy*bend-b.x)*k - drag*b.vx - wind)*h;
							b.vy += ((a.y+b.dy+b.dx*bend-b.y)*k - drag*b.vy + 4500)*h;
							var dx = b.x+b.vx*h-a.x, dy = b.y+b.vy*h-a.y;
							var turnLimit = .245+.028*i;
							var twist = (b.dx*dy-b.dy*dx)/(b.length*Math.sqrt(dx*dx+dy*dy || 1));
							if (Math.abs(twist) > turnLimit) {
								var over = Math.abs(twist)-turnLimit;
								twist = Math.sign(twist)*(turnLimit+over/(1+8*over));
							}
							var r = Math.sqrt(1-twist*twist);
							var px = a.x+b.dx*r-b.dy*twist, py = a.y+b.dy*r+b.dx*twist;
							b.vx = (px-b.x)/h; b.vy = (py-b.y)/h;
							b.x = px; b.y = py;
						}
					}
					paintLock(p,strand.shade,n);
				}
				if (steps) { lastTime = t; lastX = x; lastY = y; }
			}
			function paintLock(p, shade, n) {
				var end = p.length-1;
				for (var i = 0; i <= end; i++) {
					var a = p[Math.max(i-1,0)], b = p[Math.min(i+1,end)];
					var dx = b.x-a.x, dy = b.y-a.y, r = p[i].w/Math.sqrt(dx*dx+dy*dy || 1);
					p[i].nx = dy*r; p[i].ny = -dx*r;
				}
				// Draw a tapered ribbon through the simulated points. Use the
				// same tangents for the silhouette, streaks and flyaway hairs.
				function ribbon(offset, width, color, curl, grain) {
					var path = new Path2D();
					for (var k = 0; k <= end; k++) {
						var q = p[k], o = offset+curl*sin(1.19*k+.65*n+offset) + (grain || 0)*cos(2.74*k+offset*60);
						q.lx = q.x+q.nx*(o-width);
						q.ly = q.y+q.ny*(o-width);
						q.rx = q.x+q.nx*(o+width);
						q.ry = q.y+q.ny*(o+width);
					}
					path.moveTo(p[0].lx,p[0].ly);
					for (var j = 1; j < end; j++) {
						path.quadraticCurveTo(p[j].lx,p[j].ly,(p[j].lx+p[j+1].lx)*.5,(p[j].ly+p[j+1].ly)*.5);
					}
					path.quadraticCurveTo(p[end].x,p[end].y,(p[end-1].rx+p[end].x)*.5,(p[end-1].ry+p[end].y)*.5);
					for (var l = end-1; l; l--) {
						path.quadraticCurveTo(p[l].rx,p[l].ry,(p[l].rx+p[l-1].rx)*.5,(p[l].ry+p[l-1].ry)*.5);
					}
					path.lineTo(p[0].rx,p[0].ry);
					shape(path,color);
				}
				if (shade === 4) {
					var thread = fade(p[0].x,p[0].y,p[end].x,p[end].y,"#643024aa","#ad584164");
					thread.addColorStop(.29,n%2?"#592f2aac":"#ad573899");
					thread.addColorStop(.72,"#572f39c0");
					ribbon(0,.71,thread,.21);
					ribbon(-3.4,.23,"#79392db0",2.3);
					return;
				}
				var color = fade(p[0].x,p[0].y,p[end].x,p[end].y,"#211622","#733e41");
				color.addColorStop(.17,shade>1?"#7b3928":"#3a2329");
				color.addColorStop(.39,"#261a25");
				color.addColorStop(.79,"#3f2731");
				ribbon(0,1,color,0);
				// Preserve all the moving locks when the frame governor lowers
				// resolution. Skip the finest streaks as they fall below a pixel.
				var fine = !window.SSO_FRAMES || window.SSO_FRAMES.scale() >= 1;
				if (!fine && shade === 0) return;
				ribbon(.49,.47,"#120f1d44",-.12);
				if (fine) ribbon(.21,.24,"#99504035",.28);
				ribbon(-.34,.34,"#9b493837",.27);
				if (fine) ribbon(.76,.08,"#f5976030",-.12);
				var sun = fade(p[0].x,p[0].y,p[end-1].x,p[end-1].y,"#68302700","#b1635100");
				sun.addColorStop(.12,"#ff9d57");
				sun.addColorStop(.168+.013*cos(n*1.44),"#fff4be");
				sun.addColorStop(.255,"#d56935");
				sun.addColorStop(.354,"#a2392100");
				sun.addColorStop(.46,"#c6602f00");
				sun.addColorStop(.585+.055*cos(n*1.31),"#ffb66a");
				sun.addColorStop(.68,"#c6603000");
				var shine = [.08,.21,.93,.71][shade];
				g.globalAlpha = shine;
				ribbon(-.761,.246,sun,.122);
				ribbon(-.35,.082,sun,.36);
				if (fine) ribbon(-1.11,.018,sun,.28);
				g.globalAlpha = 1;
				ribbon(-.94,.058,"#ec8e5352",.05);
				ribbon(1.11,.021,"#572837ba",.24);
				ribbon(-1.11,.02,"#b35f449a",.31);
				for (var u = 0; u < 13; u += fine ? 1 : 3) {
					var r = sin(u*7.87+n), v = u*.16-1;
					ribbon(v,.018+.014*r,u%2?"#e7947140":"#230f20aa",.15*r,.081);
					if (u%3 === 0 && (fine || u === 3)) {
						g.globalAlpha = shine;
						ribbon(v-.16,.026,sun,.14*r,.042);
						g.globalAlpha = 1;
					}
				}
			}
			function faceRun(v, look) {
				var blink = Math.max(0,1-Math.abs(v-2.63)/.125,1-Math.abs(v-8.45)/.145,
					1-Math.abs(v-11.3)/.14,1-Math.abs(v-16.86)/.12,1-Math.abs(v-21.36)/.13);
				blink = Math.max(ease(blink*1.45),ease((v-5.31)/.18)*ease((6.07-v)/.29));
				if (look) {
					g.save();
					g.clip(new Path2D("M930 182L960 181L957 196L940 193Z"));
					g.drawImage(atlas,-2*look,2.2*look);
					g.restore();
				}
				if (blink) {
					g.save(); g.globalAlpha = clamp(blink*4);
					var lid = new Path2D();
					lid.moveTo(905,173);
					lid.quadraticCurveTo(938,149,973,167);
					var close = ease((blink-.68)/.25);
					lid.lineTo(977,186+19*blink);
					lid.lineTo(960,178+21*blink+10*close);
					lid.quadraticCurveTo(941,171+31*blink+12*close,910,176+4*blink);
					var shadow = g.createRadialGradient(946,182,8,946,182,39);
					shadow.addColorStop(0,"#ed925f");
					shadow.addColorStop(.64,"#f19467");
					shadow.addColorStop(1,"#ee865500");
					shape(lid,shadow);
					var fold = fade(942,157,942,195,"#b04f3800","#d0674200");
					fold.addColorStop(.33,"#b65537a0");
					shape(lid,fold);
					shape("M920 173Q947 160 960 169Q946 162 920 173","#843d3088");
					var lash = new Path2D(), lower = 172+23*blink;
					lash.moveTo(911,175+3*blink);
					lash.quadraticCurveTo(934,166+30*blink,959,lower);
					lash.quadraticCurveTo(965,lower,971,lower-5);
					lash.quadraticCurveTo(969,lower,963,lower+2);
					lash.quadraticCurveTo(967,lower+3,971,lower+1);
					lash.quadraticCurveTo(965,lower+6,960,lower+5);
					lash.lineTo(964,lower+7);
					lash.quadraticCurveTo(941,171+32*blink,911,175+3*blink);
					shape(lash,"#301519");
					g.restore();
				}
				var exhale = Math.pow(.5+.5*sin(t*1.96+.43),3);
				oval(980,273,6.8,1+exhale*1.9,"#89333a");
				light(902,255,6,9,"#fff1cd",.46+.23*breath);
				light(784,221,81,78,"#ffb960",.15*beat.bass);
				g.globalAlpha = 1;
			}
			return function () {
				var phase = rhythm*.5, landing = rhythm-1.78, v = t%23;
				var drop = 22*cos(landing) + 2*cos(2*landing-.42);
				var look = ease((v-8.1)/.78)*ease((10.98-v)/1.21);
				var enjoy = ease((v-4.78)/.89)*ease((6.94-v)/1.2);
				var twist = cos(phase+.24), lean = .012*twist + .015*cos(phase+.83) + .008*breath - .014*enjoy;
				g.save();
				g.scale(640/1672,360/941);
				g.translate(132,86); g.scale(.806,.806);
				var nod = -.37*lean+.012*sin(landing-.42)+.092*look-.052*enjoy+.014*sin(.9*t);
				var tx = -6*twist/.806, ty = drop/.806;
				// Map the tie (683,111) through the neck and waist pivots.
				var x = 55-3*twist-123*cos(nod)+226*sin(nod);
				var y = -351-.32*drop-123*sin(nod)-226*cos(nod);
				ponytail(tx+751+x*cos(lean)-y*sin(lean),ty+688+x*sin(lean)+y*cos(lean));
				g.translate(tx,ty);
				pose(751,688,lean);
				arms(phase+pi+.074,false);
				var edge = fade(611,486,657,494,"#ffc27b","#c76540");
				shape("M722 379C612 386 597 526 644 646L709 553Z",edge);
				shape("M619 457Q642 372 730 381L726 471Z",fade(682,382,692,438,"#fcbc77","#d48054"));
				g.drawImage(torso,316,264);
				shape("M618 470Q607 548 645 638L667 523Z",fade(612,530,650,530,"#ffbb70","#df8a5000"));
				// The top rebounds after footfall. Pivot at the strap and
				// keep the elastic band anchored to the torso.
				var rebound = (16+1.8*breath)*cos(landing-.99) + 2.5*cos(2*landing-1.82);
				g.save(); pose(834,530,rebound/235,0,0);
				g.drawImage(top,602,396); g.restore();
				g.save();
				pose(806,337,nod,-3*twist,-.32*drop);
				g.drawImage(head,628,0);
				faceRun(v,look);
				g.restore();
				arms(phase,true);
				g.restore();
			};
		}
		var foreground;
		// Ember blanket. Work in the painted room's coordinates so the log,
		// the edge of the duvet and the sleeping cat can overlap precisely.
		function emberBlanket() {
			var rand = window.SSO.kit.seeded("fireside");
			var hearth = new Path2D("M96 403L130 303H485L534 375L514 588L464 606L461 585L414 572L389 567L364 561L342 551L319 546L290 538L266 532L222 522L175 507L164 520L154 551L134 547L120 568H96Z");
			var brick = part(185,400,290,180,"M218 450Q245 429 296 431L305 471L303 550H222Z M342 483L406 488L427 578H343Z",17);
			var wall = brick.getContext("2d");
			wall.globalCompositeOperation = "source-atop"; wall.globalAlpha = 1;
			wall.drawImage(art,148,409,76,86,211,427,101,127);
			wall.drawImage(art,395,449,79,101,335,470,98,114);
			var bark = part(336,551,65,58,"M347 559L387 574L381 610L350 599Z",5);
			var wood = bark.getContext("2d");
			wood.globalCompositeOperation = "source-atop"; wood.globalAlpha = 1;
			wood.drawImage(art,316,546,39,45,345,558,42,50);
			var heat = document.createElement("canvas");
			heat.width = 206; heat.height = 149;
			var ctx = heat.getContext("2d"), flame = ctx.createImageData(206,149);
			var air = new Float32Array(256*256);
			for (var i = 0; i < air.length; i++) air[i] = rand()-.5;
			function noise(x,y) {
				var l = Math.floor(x), top = Math.floor(y);
				var a = (top & 255)*256, b = ((top+1) & 255)*256;
				var left = l & 255, right = (l+1) & 255;
				x -= l; y -= top;
				x *= x*(3-2*x); y *= y*(3-2*y);
				return (1-y)*(air[a+left]*(1-x)+air[a+right]*x)+y*(air[b+left]*(1-x)+air[b+right]*x);
			}
			// Different parts of the log feed the fire at different rates.
			// Carry the heat up in a broad draught, then break up its edges
			// with smaller, faster eddies. Sample by time even at reduced FPS.
			var fuel = new Float32Array(206);
			function flames(airflow, flare) {
				var x, y, clock = t*3.9, pixels = flame.data;
				for (x = 0; x < 206; x++) {
					var glow = .43+.115*airflow+.12*flare+.27*noise(x*.09,clock*.6);
					glow += .24*cos(x*.16+1.4*sin(clock+x*.075))+.09*sin(x*.43+clock);
					fuel[x] = glow*ease((x-13)/32)*ease((191-x)/32);
				}
				for (y = 0; y < 149; y++) {
					var draft = sin(t*3.3+y*.055)*.38 + sin(t*2.05+y*.13)*.18;
					for (x = 0; x < 206; x++) {
						var h = (124+.26*x-y)/92, up = clock+y*.047;
						var wind = noise(x*.043,up);
						var u = x+(h+.22)*(draft*19+wind*38);
						var turbulence = noise(u*.102,up*1.77+wind);
						u += 11*turbulence;
						var src = Math.max(0,Math.min(204,u))|0;
						var e = fuel[src]+(fuel[src+1]-fuel[src])*(u-src)-h;
						e += .36*wind+.33*turbulence+.21*noise(u*.2,up*2.17+wind*2);
						e = Math.max(0,e)*clamp((x-7)/21)*clamp((200-x)/17);
						var k = (y*206+x)*4;
						pixels[k] = 255;
						pixels[k+1] = 44+466*e;
						pixels[k+2] = 9+147*e+275*e*e;
						pixels[k+3] = 255*ease(e*4.4);
					}
				}
				ctx.putImageData(flame,0,0);
				g.save(); g.clip(hearth);
				// Continue the masonry behind the two painted flame tips.
				g.drawImage(art,87,299,452,340,87,299,452,340);
				g.drawImage(brick,185,400);
				g.globalCompositeOperation = "screen";
				g.drawImage(heat,100,289,412,298);
				g.restore();
			}
			var sparks = [];
			for (i = 0; i < 31; i++) sparks.push([rand(),rand(),rand()]);
			function fireplace(flicker, pop) {
				flames(flicker,pop);
				g.drawImage(bark,336,551);
				g.save(); g.globalCompositeOperation = "screen";
				var power = .37+.14*flicker+.09*pop;
				light(290,534,272,223,"#ff5a0e",power*.74);
				light(263,515,142,145,"#ff9b16",power*.57);
				light(353,626,152,62,"#ff5913",power*.88);
				for (var j = 0; j < 12; j++) {
					var x = 215 + j*18, y = 635+10*sin(j*5);
					light(x,y,28,18,"#ff8619",.22+.21*sin(4*t+j*2)+.18*pop);
				}
				g.save();
				g.clip(new Path2D("M271 573L356 530L418 561L389 615L371 616L360 603L348 606L330 624L307 621L310 605L292 608Z"));
				g.globalAlpha = .6;
				g.drawImage(heat,289,533,125,95);
				g.restore();
				g.clip(hearth);
				for (j = 0; j < sparks.length; j++) {
					var p = sparks[j], age = j < 15 ? (p[0]+t*(.39+p[1]*.37))%1 : ((t+16.5)%21-.24*p[0])/(.67+.62*p[1]);
					if (age < 0 || age >= 1) continue;
					x = 201+224*p[2]+age*(19*sin(age*8+j)-24);
					y = 515+.23*(x-182)-age*(150+p[1]*92);
					var hot = sin(pi*age)*(.65+.3*sin(j+t*14));
					light(x,y,6,10,"#ff640a",hot*.64);
					g.globalAlpha = hot;
					oval(x,y,.64+p[0],1.33+p[1]*2,"#ffda72");
				}
				g.restore();
			}
			// The quilt carries the cat. Continue the curl and the headphone
			// lead behind the left ear before moving it away from the cheek.
			var curl = part(1121,431,100,129,"M1128 477L1192 446L1210 530L1171 549L1140 530Z",7);
			var hair = curl.getContext("2d");
			hair.globalCompositeOperation = "source-atop"; hair.globalAlpha = 1;
			hair.drawImage(art,1175,350,77,91,1132,455,85,81);
			hair.strokeStyle = "#a47039"; hair.lineWidth = 1.5;
			hair.stroke(new Path2D("M1161 450Q1177 467 1170 508"));
			var quilt = part(716,362,956,579,"M720 882Q746 801 867 746L978 667L1054 615Q1102 554 1158 548L1266 515L1372 458L1497 439L1558 409L1690 429V965H720Z");
			var body = part(1145,359,406,238,"M1162 552Q1163 502 1192 453Q1217 410 1273 397L1321 384L1360 378L1405 377C1481 384 1524 443 1533 484L1474 515L1433 552Q1357 593 1291 588L1237 556Z");
			var flank = part(1280,334,283,211,"M1290 386L1321 357L1437 352L1540 423L1542 481L1469 515L1377 495L1310 492Z",10);
			// The whiskers travel with the muzzle. Extend the striped coat
			// and the quilt underneath their old position.
			var coat = part(1293,472,99,81,"M1297 523L1314 491L1361 481L1382 511L1352 535L1307 547Z",10);
			var stripes = coat.getContext("2d");
			stripes.globalCompositeOperation = "source-atop"; stripes.globalAlpha = 1;
			stripes.drawImage(art,1342,441,88,70,1295,473,92,76);
			var fur = body.getContext("2d");
			fur.save();
			fur.clip(new Path2D("M1150 414L1249 386Q1274 416 1285 438Q1313 475 1309 530L1296 573H1153Z"));
			fur.drawImage(art,1319,382,105,140,1151,391,165,187);
			fur.fillStyle = "#421a0b55"; fur.fillRect(1151,395,165,161);
			fur.restore();
			// Chest fur and tucked paws only come into view when the head rises.
			function chest() {
				shape("M1175 551Q1176 474 1228 457L1291 476Q1311 507 1284 544L1251 565Z",fade(1180,509,1302,466,"#af6d38","#7a370f"));
				shape("M1172 553Q1171 520 1183 511L1183 516L1190 499L1189 507L1203 483L1255 489L1256 509L1260 506L1256 516L1268 512L1260 521L1273 516Q1271 529 1259 542L1262 532L1238 560Z",fade(1200,481,1210,555,"#633419","#ddb079"));
				shape("M1183 554Q1187 531 1218 536L1235 549L1223 562Z","#b3794d","#633415",1.2);
				shape("M1223 546Q1249 528 1268 531L1298 514Q1304 529 1291 544L1253 561L1228 558Z",fade(1240,510,1278,557,"#cd8d4a","#843e15"));
				shape("M1205 554Q1204 539 1219 538Q1224 531 1241 535Q1251 533 1258 542Q1260 550 1266 554Q1247 568 1216 558Z",fade(1230,533,1235,565,"#efc28f","#c08556"),"#7e4925",1.1);
				shape("M1219 538Q1213 541 1214 550M1234 536Q1225 539 1226 550M1197 541Q1189 543 1190 549",null,"#975d39",1.3);
				shape("M1266 522Q1277 526 1279 536L1271 519M1279 516Q1293 526 1293 533L1286 514M1281 475L1299 482L1283 486L1297 490L1287 496","#60240d9e");
			}
			var kittenHead = part(1173,425,155,148,"M1185 495Q1189 467 1211 455Q1235 440 1259 447C1306 445 1324 480 1301 518L1281 543Q1263 566 1249 560L1238 557L1229 553L1214 550Q1180 548 1185 495Z");
			var far = part(1135,443,91,89,"M1139 487Q1177 479 1199 465L1213 500L1190 518Q1161 510 1139 487Z");
			var near = part(1226,386,62,90,"M1234 461Q1233 388 1247 399Q1277 415 1281 455L1261 468Z");
			var rim = part(1080,524,222,91,"M1090 598C1142 540 1192 536 1242 564L1284 595L1289 611H1085Z",3);
			var stitch = rim.getContext("2d");
			stitch.globalCompositeOperation = "source-atop"; stitch.globalAlpha = 1;
			stitch.drawImage(art,1112,576,162,41,1102,540,176,54);
			var tip = part(1243,495,220,114,"M1259 568L1283 550L1311 536L1358 519L1421 511L1459 519L1424 559L1323 591L1270 589Z",5);
			function eye(x,y,a,w,open,look) {
				if (open < .012) return;
				g.save(); g.translate(x,y); g.rotate(a); g.scale(w/15,w/15);
				g.globalAlpha = ease(open*8);
				oval(0,-2,17.9,5.1,a ? "#b06a33" : "#b8773d");
				g.rotate((a ? .27 : -.2)*open);
				var lid = new Path2D();
				lid.moveTo(-15,0);
				lid.bezierCurveTo(-6,-5-9*open,9,-5-9*open,15,0);
				lid.bezierCurveTo(9,-5+15*open,-10,-5+15*open,-15,0);
				g.save(); g.clip(lid);
				g.fillStyle = fade(0,-10,0,8,"#281911","#d59548");
				g.fillRect(-17,-15,35,32);
				var cx = -3.6+look;
				oval(cx,0,12,13,"#805628");
				oval(cx,2,11.5,11,"#b4803b");
				oval(cx,1,8.5,11,"#22140e");
				oval(cx-3.1,-3,2.2+.28*sin(7.3*t),1.9,"#ffe3a8");
				oval(cx+2.4,3.3,1.2,.72,"#ea9858");
				oval(cx-1,-6,.8,.84,"#ffffda");
				g.restore();
				var line = new Path2D();
				line.moveTo(-15,0); line.bezierCurveTo(-6,-5-9*open,9,-5-9*open,15,0);
				shape(line,null,"#35160d",2);
				g.restore();
			}
			function kitten(breathe) {
				// A pop startles the kitten once every three fire cues.
				var phase = (t+58.5)%63;
				var raise = ease((phase-.45)/1.76)*ease((8.4-phase)/2.37);
				var ears = ease(phase/.51)*ease((8.9-phase)/1.45);
				var open = ease((phase-.16)/.95)*ease((7.36-phase)/1.34);
				open *= 1-ease((phase-3.8)/.39)*ease((4.99-phase)/.57);
				var shift = ease((phase-2.75)/1.12)*ease((6.7-phase)/1.4);
				var flex = sin(2.13*t+.27*sin(.93*t))+.12*sin(t*4.26);
				var twitch = (t+4.2)%10.5-9.2;
				var flick = Math.exp(-42*twitch*twitch)-.37*Math.exp(-56*(twitch-.26)*(twitch-.26));
				g.save();
				g.translate(1672,941); g.scale(1,1+.018*breathe);
				g.translate(-1672,-941);
				g.drawImage(curl,1121,431);
				g.drawImage(quilt,716,362);
				g.drawImage(body,1145,359);
				chest();
				g.save();
				pose(1477,520,.013*flex,0,-1.4*flex);
				g.translate(1411,522); g.scale(1+.007*flex,1+.034*flex); g.translate(-1411,-522);
				g.drawImage(flank,1280,334);
				g.drawImage(coat,1293,472);
				g.restore();
				g.save();
				pose(1438,526,.012*flex+.019*shift);
				g.drawImage(tip,1243,495);
				g.restore();
				g.save();
				light(1230-9*raise,543-33*raise,98,56,"#250a03",.62-.18*raise);
				g.globalAlpha = 1;
				g.drawImage(rim,1080,524);
				pose(1250,501,.473*raise+.035*shift+.011*flex,-18*raise-4*shift,-34*raise-3*shift-1.2*flex);
				g.save(); pose(1199,488,.245*ears+.15*flick);
				g.drawImage(far,1135,443); g.restore();
				g.drawImage(kittenHead,1173,425);
				g.save(); pose(1251,448,-.23*ears+.23*flick);
				g.drawImage(near,1226,386); g.restore();
				eye(1221,533,0,14,open,-1.3*shift);
				eye(1260.5,504,-1.17,16,open,1.1-1.3*shift);
				g.globalAlpha = .4;
				shape("M1271 538Q1304 502 1346 502M1272 540Q1313 515 1342 525M1270 543Q1306 531 1325 539M1218 549Q1194 533 1166 533M1220 550Q1182 541 1167 555",null,"#ffe3bc",.9);
				g.restore();
				g.restore();
			}
			var listener = part(773,208,450,414,"M787 439L858 308L932 248Q1031 219 1159 265L1209 399L1172 467L1131 490L1154 548L1090 587L1046 606L952 573L895 535L805 515Z",11);
			var locks = part(686,370,182,234,"M701 465L792 401L840 376L846 514L737 594L708 564Z",12);
			var smile = part(982,499,90,74,"M985 552Q1011 519 1058 503L1069 551L1039 571L999 567Z",9);
			var lashes = part(972,399,83,72,"M979 443L1036 405L1047 445L994 468Z",8);
			var brow = part(949,377,72,73,"M949 420L994 382L1013 398L965 447Z",7);
			function listenerAtRest(breathe, sigh) {
				// Her cheek stays on her hand. A deeper breath rolls her head
				// a little farther into the pillow before the curls settle.
				var dream = (t+7)%27;
				var flutter = ease((dream-9)/.41)*ease((10.7-dream)/1.15);
				g.save();
				pose(938,549,-.008*breathe+.027*sigh,.42*breathe-2.4*sigh,1.28*sigh-1.1*breathe);
				g.drawImage(listener,773,208);
				g.save();
				pose(821,423,.019*sin(t*1.2-.57)-.039*sigh);
				g.drawImage(locks,686,370);
				g.restore();
				g.drawImage(smile,982,499+1.6*sigh);
				if (flutter) {
					g.drawImage(lashes,972,399+flutter*(1.6+.7*sin(21*t)));
					g.drawImage(brow,949-2*flutter,377+2.7*flutter);
				}
				g.globalCompositeOperation = "screen";
				light(1113,382,95,105,"#ffbd60",.04+.11*beat.bass);
				g.restore();
			}
			return function () {
				var pop = Math.exp(-16*Math.pow((t+17.1)%21-.88,2));
				var flicker = .53*sin(t*4.07)+.31*sin(t*7.3+.73*sin(t*1.1))+.2*cos(t*12.11)+.19*sin(t*17.23);
				g.save(); g.scale(640/1672,360/941);
				var p = (t+10)%32;
				var sigh = ease((p-23)/2.2)*ease((30-p)/4);
				var cycle = 1.2*t+.22*sin(t*.33);
				var breathe = .54+.45*sin(cycle)+.09*sin(2*cycle)+.57*sigh;
				fireplace(flicker,pop);
				listenerAtRest(breathe,sigh);
				kitten(breathe);
				vapour(553,728,1.05);
				g.save(); g.globalCompositeOperation = "screen";
				var glow = .24+.081*flicker+.062*pop;
				light(265,488,565,538,"#ff8d28",glow*.44);
				light(510,741,300,202,"#ff8c36",glow*.5);
				light(817,525,442,390,"#ff9c44",glow*.57);
				light(940,511,187,142,"#ff8824",glow*.56);
				light(977,689,379,178,"#ff8636",glow*.36);
				light(1156,507,348,275,"#ff9548",glow*.4);
				light(512,829,72,19,"#ffA343",glow*.51);
				light(678,103,72,98,"#ff9a35",.15+.083*sin(7*t)+.066*beat.high);
				light(983,203,80,102,"#ff9934",.18+.067*cos(6.33*t)+.055*beat.bass);
				g.restore();
				g.restore();
			};
		}

		function ripples(x,y,w,h) {
			g.save(); g.lineWidth = .52; g.strokeStyle = "#fff2cf";
			for (var i = 0; i < 3; i++) {
				var u = (t*.59+i/3)%1;
				g.globalAlpha = .43*sin(pi*u);
				g.beginPath(); g.ellipse(x,y,w*u,h*u,0,.48+i,4.21+i); g.stroke();
			}
			g.restore();
		}
		function pond() {
			// Glide, turn, glide. A short wake trails the tail of each fish.
			var angle = sin(t*.71), dx = 8.8*sin(t*.37);
			joint("M422 312Q430 302 465 301L490 291L485 305L458 310L439 321L426 318Z",437,313,.11*angle,dx,-1.9*angle);
			joint("M361 299L363 291L405 282L398 292L374 302Z",369,295,-.23*angle,6*sin(t*.54),2.4*cos(t*.8));
			joint("M374 266L381 263L411 266L415 281L399 273L376 272Z",380,267,.18*cos(t*1.13),4.4*sin(t*.52),1.3*angle);
			joint("M334 265Q352 263 363 267L354 272L334 271Z",351,269,.096*sin(t*1.84),5.1*sin(t*.39),angle);
			ripples(477+dx,298+3*angle,15,3.2);
			// Broken lines of water at the foot of the falls.
			for (var n = 0; n < 18; n++) {
				var p = (t*.95 + .382*n)%1;
				g.globalAlpha = .37*sin(pi*p);
				oval(512 + 24*sin(n*32) - 3*p,145+21*p, .38,1.8, "#b3dada");
			}
			g.globalAlpha = 1;
		}
		function dryer() {
			// The glass and its specular reflections stay fixed in the door.
			g.save();
			g.beginPath(); g.ellipse(625,88,46,71,.05,0,2*pi); g.clip();
			g.beginPath(); g.rect(574,50,68,120); g.clip();
			var a = t*1.44;
			var pile = cut("M578 55L648 35L650 175L575 175Z",12);
			pose(625,101,.31*sin(a)+.09*sin(2*a),-2+3.6*sin(a),2.3+5.9*cos(a));
			draw(pile); g.restore();
			g.save(); g.globalAlpha = .3;
			shape("M586 72L594 59L641 31L641 39Z","#ffd177");
			g.restore();
		}
		function surf() {
			g.save(); g.clip(new Path2D("M438 153L600 151L591 183L529 186L446 163Z"));
			for (var n = 0; n < 5; n++) {
				var u = (t*.21 + n*.2)%1;
				var x = 434 + n*17;
				g.globalAlpha = .48*sin(pi*u); g.lineWidth = .23+1.16*u;
				g.strokeStyle = "#fff9dc"; g.beginPath();
				for (var i = 0; i < 43; i++) {
					var y = 146 + 11*i/42 + 24*u + sin(i*.42+n+.77*t)*1.15 + .6*sin(i*1.46);
					if (i) g.lineTo(x+i*2.9,y); else g.moveTo(x,y);
				}
				g.stroke();
			}
			g.restore();
		}
		function jellies() {
			var phase = t*1.46, wave = sin(phase)-.23*sin(2*phase);
			// Two bells pump out of phase. Their long trailing filaments lag
			// behind the lift, settling into the flow after each contraction.
			var jelly = cut("M401 70C389 24 471 -12 533 15Q604 59 570 116Q555 145 499 114L451 144L395 171L356 157L423 115L452 83Z",12);
			g.save(); pose(491,64,.027*sin(phase-.4),3.3*wave,-4.7*wave);
			draw(jelly);
			for (var i=0; i<8; i++) {
				var length = 97 + 24*sin(57*i);
				var x = 431 + 18*i, y = 63 + 7*i;
				var bend = 12*sin(phase-.7+i) - 4*wave;
				g.lineWidth = .33 + .16*(i%3); g.strokeStyle = i%2 ? "#ffe1eb77" : "#ffa6da9a";
				g.beginPath(); g.moveTo(x,y);
				g.bezierCurveTo(x-9,y+31+bend,x-length*.59,y+7-bend,x-length,y+38+bend);
				g.bezierCurveTo(x-length-8,y+46+bend,x-length-27,y+53-bend,x-length-45,y+55-bend);
				g.stroke();
			}
			g.restore();
			fabric("M208 157C218 87 299 99 305 132L298 165L261 180L211 179Z",250,140,.043*sin(t*1.1),3.8*cos(t*.68),4.3*sin(t*1.66),10);
			fabric("M544 180Q551 137 595 139L620 198L556 210Z",575,161,.038*sin(t*1.32),2.1*wave,3.7*sin(t*1.37+1),8);
			fabric("M182 56Q198 0 257 25L265 75L202 92Z",217,46,.053*cos(t),2.8*cos(t*.62),4.2*sin(t*1.09),8);
		}
		var train;
		function trainLayers() {
			// Flatten the unobstructed view once. Continue the sky and water
			// behind the original telegraph pole from either side of it.
			var cv = document.createElement("canvas");
			cv.width=720; cv.height=590;
			var c=cv.getContext("2d");
			c.scale(2,2);
			c.drawImage(art,0,0,640,360);
			function patch(sx, sy, sw, sh, x, y, w, h, edge) {
				var strip = document.createElement("canvas");
				strip.width=w*2; strip.height=h*2;
				var ctx=strip.getContext("2d");
				ctx.scale(2,2);
				ctx.drawImage(art,sx*art.naturalWidth/640,sy*art.naturalHeight/360,sw*art.naturalWidth/640,sh*art.naturalHeight/360,0,0,w,h);
				ctx.globalCompositeOperation="destination-in";
				for (var i=0;i<2;i++) {
					var grad=ctx.createLinearGradient(0,0,i ? 0 : w,i ? h : 0);
					var u = Math.min(.45,edge/(i ? h : w));
					grad.addColorStop(0,(i ? y<1 : x<6) ? "#000" : "#0000");
					grad.addColorStop(u,"#000"); grad.addColorStop(1-u,"#000"); grad.addColorStop(1,"#0000");
					ctx.fillStyle=grad; ctx.fillRect(0,0,w,h);
				}
				c.drawImage(strip,x,y,w,h);
			}
			patch(98,129,56,101,57,125,61,118,14);
			patch(98,122,39,85,64,121,47,98,8);
			patch(6,43,54,99,33,41,103,102,22);
			patch(6,2,39,75,4,0,204,88,28);
			patch(6,0,39,25,4,0,212,34,27);
			patch(120,205,95,75,45,195,101,89,12);
			c.lineWidth = .66; c.strokeStyle="#36223fa6"; c.beginPath();
			c.moveTo(106,0); c.lineTo(202,42); c.moveTo(137,0); c.lineTo(220,39); c.stroke();
			// Draw soft, motion-blurred plants from the near edge of the bank.
			var bank=document.createElement("canvas");
			bank.width=1440; bank.height=204;
			var b=bank.getContext("2d"); b.scale(2,2);
			for (var n=0;n<62;n++) {
				var cx = 20 + n*11, h = 42 + 12*sin(n*.37)+17*cos(n*.51);
				for (var j=0;j<44;j++) {
					var x=cx+12*sin(51*j)+8*sin(n*13+j), y=h+Math.abs(42*sin(j*2.13+n));
					if (x < 21 || x > 692) continue;
					b.fillStyle= j%6===0 ? "#a55c6e" : j%5===0 ? "#523547" : j%2 ? "#302638" : "#462d49";
					b.beginPath(); b.ellipse(x,y,7+5*sin(j*2+n),2+1.6*cos(j*3),-.07,0,2*pi); b.fill();
				}
			}
			var soft=document.createElement("canvas");
			soft.width=bank.width; soft.height=bank.height;
			var brush=soft.getContext("2d"); brush.filter="blur(3px)";
			brush.drawImage(bank,0,0);
			return {view:cv, bank:soft};
		}
		function rail() {
			if (!train) train=trainLayers();
			g.save(); g.clip(new Path2D("M5 0L304 0L358 33L358 203L324 221L316 242L6 290Z"));
			g.drawImage(train.view,0,0,360,295);
			var pole = (t*296 + 121)%762-113;
			g.save(); g.translate(pole,0);
			g.globalAlpha = .32;
			for (var k=-2; k<=2; k++) {
				g.save(); g.translate(k*2,0);
				shape("M-12 286L5 -1L19 -1L1 286Z","#39213a");
				shape("M-9 286L7 -1L10 -1L-6 286Z","#ed9e7e44");
				g.fillStyle = "#291c34"; g.fillRect(-11,28,45,3); g.fillRect(-7,36,38,4);
				g.restore();
			}
			g.restore();
			g.save(); g.transform(1,-.16,0,1,0,221);
			var x=(t*421)%720;
			g.drawImage(train.bank,x-720,0,720,102);
			g.drawImage(train.bank,x,0,720,102);
			g.restore();
			light(pole-9,143,46,135,"#ffc07d",.13);
			g.restore();
		}
		function passingLights(x,y,w,h) {
			var p = (t+1.1)%12.5;
			if (p > 6.6) return;
			g.save(); g.clip(new Path2D("M"+x+" "+y+"h"+w+"v"+h+"h-"+w+"Z"));
			var d = x + w*(1.18 - p*.203);
			for (var i=0; i<2; i++) {
				var xx = d+11*i;
				light(xx,y+8,18,6,"#ff9328",.6);
				light(xx,y+8,5,3,"#ffe9ac",.9);
				light(xx,y+17,6,17,"#ff6445",.42);
			}
			g.restore();
		}
		function sky(x, y, width, color) {
			g.save(); g.beginPath(); g.rect(x,y,width,87); g.clip();
			for (var i = 0; i < 4; i++) {
				var pos = (t * (2.9 + i * .49) + i * 123) % (width + 184);
				g.save(); g.translate(x + pos - 128, y+16+15*i);
				g.globalAlpha = .21; g.scale(i%2 ? .87 : 1.25, .76);
				shape("M-33 6Q-15 0 0 1Q2-8 10-7Q19-28 38-8Q51-12 56 1L95 6Q27 10-33 6", fade(0,-19,0,8,color,"#ffdfdf00"));
				g.restore();
			}
			g.restore();
		}
		function outdoors() {
			switch (id) {
			case "afterhours": passingLights(0,176,56,44); passingLights(68,176,71,44); break;
			case "sundial": sky(369,13,271,"#fff4da"); break;
			case "wavelength": sky(427,67,135,"#fff2dc"); break;
			case "fieldwork":
				butterfly(); break;
			case "express": rail(); flight(40,76,260,3.7); break;
			case "alpine": sky(0,4,300,"#fff3cf"); flight(18,60,264,4); break;
			case "vinyl": sky(0,0,300,"#ffcfa3"); break;
			case "gym": sky(112,28,394,"#ffe0c9"); break;
			case "zenith":
			case "cosmos":
				g.save();
				g.translate(id === "zenith" ? 75 : 253, id === "zenith" ? 126 : 97);
				var f = (t % 23) / 23;
				g.translate(f*(id === "zenith" ? 118 : 361), -97*f); g.rotate(-.32);
				g.globalAlpha = sin(pi*f);
				shape("M-9-2L9-2L9 2L-9 2Z", "#322d4c", "#bdb3cb", .45);
				shape("M-2-3L2-3L2 3L-2 3Z", "#dad2d5"); g.restore();
				break;
			}
		}
		return function (time) {
			t = time;
			rhythm = beat.count * pi*2;
			breath = sin(t * 1.35) + .21 * sin(t * 2.7);
			outdoors();
			if (atlas) {
				if (!atlas.naturalWidth) return atlas.complete;
				if (!foreground) foreground = id === "gym" ? treadmill() : id === "novel" ? herbarium() : id === "sketch" ? paris() : nightTrain();
				foreground();
				return true;
			}
			if (id === "workshop") {
				if (!foreground) foreground = firstTake();
				foreground(); return true;
			}
			if (id === "fireside") {
				if (!foreground) foreground = emberBlanket();
				foreground(); return true;
			}
			if (id === "feed") {
				if (!readPhone) readPhone = phoneListener();
				readPhone(); return true;
			}
			listener();
			return true;
		};
	};
})();
