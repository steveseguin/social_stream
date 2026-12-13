/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	// Neck pivot, beat amplitude (radians) and outline. The bottom edge runs
	// inside a collar or through hair so the neck can turn behind it.
	var heads = {
		afterhours: [474, 125, .044, "M463 124L460 112Q440 110 446 93L448 83Q447 64 459 61C451 37 486 30 499 45Q532 33 545 57C573 58 567 127 531 138L495 130L483 122Z"],
		sundial: [141, 174, .027, "M110 185Q66 204 54 155C-5 137 16 59 57 46Q75 16 104 20Q143 0 182 44L188 87Q183 98 193 111L191 117Q207 137 198 145L178 158L177 177Z"],
		redline: [510, 191, .025, "M460 197L455 189Q404 189 418 165L417 151L421 139L414 124Q415 115 428 108L399 112Q410 63 452 39C509 -9 620 22 628 67L628 130L568 185L535 190L481 197Z"],
		hearth: [524, 143, .019, "M509 149L503 139Q475 150 474 126L469 111Q434 94 453 70C459 39 548 27 568 71Q581 89 556 133L546 142Z"],
		jelly: [127, 176, .034, "M77 187C7 166 69 79 87 74Q128 52 163 80L165 104L182 116L178 126Q195 150 161 152L148 177L138 187L118 173Z"],
		wavelength: [248, 167, .034, "M174 152L133 140L136 94L158 63Q183 33 253 43L280 56L286 85L305 92L305 103L313 119L326 143Q305 153 277 164L264 181L228 170Z"],
		express: [488, 165, .025, "M431 133Q419 119 429 112Q383 98 413 63Q449 18 524 41Q615 79 548 156L516 175L477 181L465 165Q431 166 434 149Z"],
		bluehour: [133, 135, .032, "M85 136C22 73 92 -8 173 37Q200 40 197 77L202 97Q212 133 184 138L164 153L132 148Z"],
		fieldwork: [213, 160, .02, "M116 149L83 107L103 48L160 19Q201 3 238 37L260 72Q296 110 254 140L248 162L196 183L166 166Z"],
		zenith: [504, 161, .033, "M480 164L477 151Q439 154 450 132L447 121L455 112C439 62 503 47 541 71Q599 123 554 170L528 175L504 164Z"],
		fern: [143, 122, .025, "M112 130C37 128 44 22 91 21Q156 3 185 35L193 54L202 62L200 76Q221 98 176 103L167 128L141 120Z"],
		cosmos: [177, 92, .052, "M119 128Q91 122 117 91L131 50Q149 21 202 28L219 58L222 86L204 97L181 103Z"],
		tokyo: [457, 146, .025, "M389 146L366 153L330 100L313 45L372 -8L486 -8Q540 22 545 81L507 118L481 129L466 166L439 159L427 147Q389 175 389 146Z"],
		paper: [174, 160, .018, "M130 156C76 112 145 11 226 59Q278 86 262 146L246 153L232 163L214 180L181 169L168 182Z"],
		voltage: [143, 158, .04, "M83 143Q40 72 87 42Q90 -1 161 25Q200 19 220 80L232 92L231 117Q255 162 187 156L176 170L137 162Z"],
		mango: [462, 168, .019, "M375 173L335 130L361 68Q425 19 482 83L504 103L499 144L477 155L483 169L449 184L420 165Z"],
		alpine: [462, 149, .029, "M428 155Q385 155 401 132L397 113L406 103Q363 79 399 54C440 13 535 46 542 108L532 122L484 142L464 155L437 164Z"],
		koi: [154, 103, .032, "M121 101Q97 71 126 47Q170 24 186 56L190 76Q198 101 170 96L161 111L145 106Z"],
		vinyl: [475, 133, .047, "M412 137Q358 135 366 65Q366 13 414 -8L470 -8L491 20L516 21L515 39Q561 92 504 110L488 131L465 147L443 140Z"],
		tide: [115, 163, .01, "M77 165C-34 128 40 44 98 57Q136 58 149 103L153 123Q162 146 135 151L136 174L113 170Z"],
		solstice: [519, 148, .026, "M477 140L463 133L466 99L489 80Q477 56 540 43Q610 45 626 109L557 133L521 149L501 158Z"],
		maple: [519, 137, .034, "M498 135Q466 138 473 118L469 104L476 99Q471 55 521 55Q579 46 580 130L563 147L534 139L514 152Z"],
		diner: [171, 136, .025, "M111 139Q64 117 91 68L115 37Q168 -13 205 17L211 33L197 53L222 87L225 110Q214 131 201 131L193 145L161 147Z"],
		sakura: [181, 172, .018, "M22 187L-9 162L-9 64L55 39L83 -10L231 -10Q282 29 270 82Q327 107 273 152L225 172L209 203L162 180L152 193L86 180Z"],
		sketch: [150, 177, .012, "M47 152Q5 118 47 47L85 -12L199 -12Q266 -4 277 58Q296 135 242 130L239 151L224 159L204 186L183 210L140 193L130 198L99 168Z"],
		sleeper: [148, 197, .014, "M105 194C34 150 103 31 203 58Q272 71 250 164L230 164L225 188Q217 211 196 212L177 206L166 218L139 202Z"],
		workshop: [115, 139, .032, "M59 154L32 106Q10 35 115 -6L165 -7Q237 36 214 111L206 118Q206 139 190 150Q181 177 144 154L133 170L109 162L76 167Z"],
		fireside: [397, 216, .009, "M312 205Q254 167 302 143Q325 97 377 100Q422 63 474 114L491 146L467 160L444 186L451 208L408 230L363 209Z"]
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
		function cut(path, clean) {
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
			var piece = cache[path] = { x:l, y:u, canvas:cel.canvas };
			if (clean) return piece;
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
		// Longer gestures live on the scene clock. Hands and head accents use
		// the musical clock so a gesture can finish across a soundtrack loop.
		function portrait() {
			var resting = /^(tide|fireside|sleeper|fieldwork)$/.test(id);
			var tilt = resting ? sin(t * 1.25) : .67 * sin(rhythm - .75) + .38 * sin(.5 * rhythm - 1.6);
			var nod = tilt + .54 * sin(t * .81) + .29 * cos(t * 1.72);
			if (t && beat.live && !resting) nod = .56 * nod + .69 * Math.min(1,beat.bass);
			var dx = .66 * sin(t * 1.15), dy = (resting ? 1.48 : .94) * breath;
			if (id === "sleeper") {
				nod = sin(t * 1.12) + 4 * sin(pi * clamp((t % 17 - 8) / 8)) - 4.3 * yawn();
				dy += .53 * sin(13 * t);
			} else if (id === "sketch") {
				nod -= 2.3 * sin(pi * clamp((t % 8 - 5.2) / 2.8));
			}
			joint(head[3], head[0], head[1], head[2] * nod, dx, dy, function () {
				face(); g.globalAlpha = 1;
				if (id === "sleeper" && yawn() > 0) {
					var h = yawn();
					g.save(); g.translate(209, 184);
					g.scale(1, .15 + h);
					shape("M-7 0Q1-4 6 0C6 14-6 14-7 0", "#421f24", "#6c3724");
					shape("M-5 1Q0-2 5 1L4 2L-4 2Z", "#eed0a5");
					shape("M-4 8Q1 4 4 8Q1 11-4 8", "#a7594a");
					g.restore();
				}
			});
		}
		function yawn() {
			var u = (t + 16) % 17;
			return ease(u / 1.35) * ease((3.7 - u) / 1.23);
		}
		function cat(path, x, y, ear, ex, ey) {
			var curl = sin(t * 1.92) + .24 * sin(t * 3.84);
			joint(path, x, y, .014 * curl, 0, -1.24 * curl, function () {
				var twitch = t % 10.7;
				if (ear) joint(ear, ex, ey, .23 * sin(15 * twitch) * Math.max(0, 1 - Math.abs(twitch-3) * 1.4));
			});
		}
		function accents() {
			var lift = Math.pow(.5 - .5 * cos(rhythm), 2);
			var offbeat = Math.pow(.5 + .5 * cos(rhythm), 3);
			if (t && beat.live) {
				lift *= 1 - Math.min(.89, beat.bass);
				offbeat *= 1 - Math.min(.89, beat.high);
			}
			var sway = sin(t * 1.52) + .48 * sin(t * 2.8);
			switch (id) {
			case "afterhours":
				joint("M288 220L305 182L324 187L306 251L297 253Z", 311, 189, .094 * sin(rhythm), 0, -1.6 * lift);
				cat("M359 306L359 273L381 275Q392 248 410 268C465 249 501 272 501 325L462 327L403 313Z", 397, 310, "M404 279L410 262L420 278Z", 412, 278);
				break;
			case "sundial":
				joint("M562 160L578 118L599 165L580 166Z", 580, 162, .055 * sway, sin(t*.43)*6, sin(t*2));
				joint("M549 -2L595 -3L614 29L600 68L568 56L562 26Z", 588, 0, .071 * sway);
				break;
			case "hearth":
				cat("M363 246Q369 209 445 208L469 195L493 225L466 240L441 256L391 257Z", 440, 249, "M456 217L468 198L481 220Z", 466, 217);
				joint("M449 267L456 248L497 225L550 216L571 219L573 231L516 237L482 269Z", 551, 226, .034 * sway, -3 * sin(t * 1.52));
				break;
			case "jelly":
				joint("M215 155C209 113 281 99 298 131L294 153L264 179L238 166Z", 255, 135, .049 * sway, 4 * cos(t * .61), 5.7 * sin(t * 1.49));
				joint("M251 219L274 219L292 263L264 287Z", 263, 222, .05 * sin(rhythm), 0, -1.4 * lift);
				break;
			case "wavelength":
				joint("M489 26Q578 30 584 104L477 61Z", 511, 34, .056 * sway);
				joint("M264 284L299 281L318 307L269 319Z", 265, 302, -.054 * lift);
				break;
			case "bluehour":
				joint("M111 215Q146 212 165 239L187 274L179 289L163 319L131 313L126 258L110 243Z", 117, 231, .058 * sin(rhythm * .5), 0, -3 * lift);
				break;
			case "fieldwork":
				cat("M423 242L419 193L449 193C482 141 621 118 643 211L627 246L544 249L491 272L462 255Z", 494, 263, "M486 188L501 156L512 189Z", 497, 189);
				break;
			case "zenith":
				joint("M335 237L347 220L346 216L381 216L419 246L396 265L371 266L348 254Z", 389, 256, .041 * sway, 0, -2 * breath, function () { steam(366, 220, 53); });
				break;
			case "fern":
				cat("M342 306L363 277L393 283L421 276L444 290L438 318L384 316Z", 377, 314);
				joint("M287 60L310 54L323 90L319 152L295 115Z", 301, 67, .048 * sway);
				break;
			case "cosmos":
				joint("M262 208L282 202L303 206L339 221L337 242L278 240Z", 281, 226, -.093 * lift);
				break;
			case "tokyo":
				joint("M261 316L272 283L298 269L332 267L375 302L372 327L342 328L303 301L299 323L275 322Z", 367, 312, .067 * lift, 0, -1.7 * offbeat);
				joint("M212 242L246 224L280 258L321 245L334 271L284 280L243 285L231 306L210 302L195 268Z", 223, 301, .098 * sin(rhythm * .5));
				break;
			case "paper":
				joint("M401 221L412 146L430 151L449 163L462 176L456 192L466 228L440 231Z", 428, 219, .087 * sin(1.63*t) + .03 * sway);
				page(292, 281, 92, 35);
				break;
			case "voltage":
				joint("M310 263L372 252L404 276L397 312L372 312L362 293L317 300Z", 323, 278, -.077 * lift, 0, -2.1 * offbeat);
				break;
			case "mango":
				cat("M323 303Q369 233 428 254L450 248L470 287L487 293L471 342L361 346Z", 439, 337, "M423 274L445 249L449 281Z", 435, 276);
				break;
			case "alpine":
				joint("M359 34L374 35L375 69L367 97L353 96Z", 366, 38, .124 * sway);
				cat("M570 226L593 208L640 212L644 260L583 263Z", 598, 257);
				break;
			case "koi":
				joint("M419 318L425 307L479 293L491 299L472 310Z", 439, 310, .054 * sway, 5 * sin(t * .64), sin(t));
				joint("M350 300L364 289L401 282L404 293L374 304Z", 368, 295, .1 * sin(t*1.3), 4 * sin(t * .74), sin(1.3*t));
				break;
			case "vinyl":
				joint("M341 227Q360 207 397 213L420 240L414 270L407 266L404 284L392 283L390 260L367 265L340 246Z", 349, 238, -.122 * lift, 0, -1.7 * lift);
				joint("M428 267L476 243L526 235L540 260L495 280L477 304L433 297Z", 517, 253, .094 * offbeat, 0, -1.6 * offbeat);
				joint("M47 201L72 160L105 162L91 207L73 222Z", 62, 209, .19 * Math.pow(.5+.5*sin(t*3.2), 4));
				break;
			case "tide":
				cat("M145 258L153 222L172 229L203 223L246 226L277 249L252 286L190 281Z", 195, 277, "M148 248L153 221L171 241Z", 160, 244);
				joint("M201 255L212 230L246 214L260 234L223 249L203 272Z", 249, 230, .049 * sway, 4*sin(t*.76));
				break;
			case "solstice":
				joint("M312 271L321 249L297 224L300 199L352 196L376 179L381 195L394 180L403 245L377 264L344 276Z", 361, 251, .037 * sway + .062 * sin(t * .6));
				break;
			case "maple":
				joint("M352 31L382 32L376 54L370 92L352 90Z", 368, 28, .117 * sway);
				cat("M257 305L268 263L357 242L379 258L362 273L324 298Z", 288, 297);
				break;
			case "diner":
				joint("M98 297L134 280L154 365L106 367L104 318Z", 112, 297, .092 * sin(rhythm));
				break;
			case "fireside":
				joint("M306 360L333 303L453 219L563 198L616 167L653 186L648 363Z", 609, 361, .009 * breath, 0, 1.58 * breath);
				cat("M434 188L468 180L474 148L496 155Q568 126 590 186L558 214L496 226L474 216L447 211Z", 488, 215, "M468 176L472 149L490 171Z", 478, 173);
				break;
			}
		}
		function compose() {
			var left = Math.pow(.5 - .5 * cos(rhythm * .5), 2), right = .5 - .5 * cos(rhythm);
			var a = sin(rhythm * .25);
			joint("M221 251L258 232L319 220L344 245L337 250L322 236L305 242L330 249L327 256L270 251L231 276Z", 225, 264, -.039 * left, 1.4 * a, -.7 * left);
			joint("M298 306L344 282L380 250L410 241L436 264L429 278L419 271L401 285L369 289L349 308L306 347Z", 305, 322, -.031 * right, -1.65 * a, -.8 * right);
			for (var j = 0; j < 6; j++) {
				var v = .44 + .23 * sin(t*8+j) + beat.bass * .33;
				g.fillStyle = j%2 ? "#ffc669" : "#56ffdd";
				for (var i = 0; i < v*5; i++) g.fillRect(512 + j*3.2 + i*.22, 137 - 3*i, 2, 2);
			}
			g.save(); g.clip(new Path2D("M426 63L598 59L596 159L414 144Z"));
			g.translate(422 + (beat.count % 16) * 11.7, 64);
			shape("M-1 0L-9 90", null, "#ffe6b4", 1);
			shape("M-4 0L4 0L0 6Z", "#fff0c9"); g.restore();
			light(525, 248, 23, 13, "#ff6793", .5 * beat.bass);
		}
		function sketch() {
			var arm = "M395 229L411 215Q410 209 415 206L439 179Q442 175 448 178L471 184L484 178L486 184L478 190L481 196Q494 199 492 212L495 219L495 255L528 321L463 319Q466 267 435 251L430 246L424 245L424 237Q413 242 417 226L413 223Z";
			var cuff = "M448 363C459 308 540 303 559 362Z";
			var paths = [
				[[367,241],[371,237],[381,229],[385,232],[402,215],[406,217],[414,210],[421,218],[424,216],[434,225]],
				[[376,243],[393,238],[417,234],[424,236],[439,234],[433,237],[420,238],[401,242],[379,245]],
				[[391,232],[398,229],[407,219],[402,227],[413,214],[407,225],[414,219],[411,228],[418,224],[429,230]],
				[[369,251],[390,248],[398,249],[403,248],[421,250],[441,244],[430,251],[420,255],[407,253],[414,257]]
			];
			// Trace the same graphite line that drives the position of the nib.
			var clock = t % 32, stroke = Math.floor(clock / 8);
			g.save();
			g.clip(new Path2D("M387 174L491 169L507 194L537 311L415 302L382 247Z"));
			var w = art.naturalWidth / 640, h = art.naturalHeight / 360;
			g.drawImage(art, 338*w, 192*h, 49*w, 98*h, 382, 169, 160, 143);
			g.restore();
			// Continue the page edge and table behind the wrist and keep the cuff fixed.
			g.save(); g.clip(new Path2D("M423 302L521 308L542 337L453 339Z"));
			g.drawImage(art, 392*w, 294*h, 61*w, 38*h, 422, 299, 123, 40);
			g.restore();
			g.save();
			var tip, lift;
			for (var j = 0; j <= stroke; j++) {
				var path = paths[j], pos = j === stroke ? clamp((clock % 8) / 5.2) * (path.length-1) : path.length-1;
				var line = new Path2D();
				line.moveTo(path[0][0], path[0][1]);
				for (var i = 1; i <= Math.ceil(pos); i++) {
					var k = Math.min(i, pos) - i + 1;
					line.lineTo(path[i-1][0] * (1-k) + k * path[i][0], path[i-1][1] * (1-k) + k * path[i][1]);
				}
				g.globalAlpha = ease((32-clock)/1.6);
				shape(line, null, "#735341", j === 2 ? .48 : .68);
				var index = Math.min(path.length-2, Math.floor(pos)), f = pos - index;
				lift = ease((clock % 8 - 5.2) / 2.8);
				tip = [0,1].map(function (d) {
					var point = path[index][d] * (1-f) + path[index+1][d] * f;
					return point * (1-lift) + paths[(j+1)%4][0][d] * lift;
				});
			}
			g.globalAlpha = 1;
			var dx = tip[0]-395, dy = tip[1]-229 - 13*sin(lift*pi);
			g.translate(dx, dy);
			pose(395, 229, Math.atan2(340 - 229 - dy, 100 - dx) - Math.atan2(111,100));
			shape("M395 229Q411 256 445 284L468 331L512 329L477 232Z", "#782f1936");
			g.save(); g.clip(new Path2D("M464 289L514 295L553 367L463 367Z"));
			g.drawImage(art, 465*w, 277*h, 35*w, 42*h, 461, 288, 80, 82); g.restore();
			draw(cut(arm,true)); g.restore(); draw(cut(cuff,true));
		}
		function page(x, y, w, h) {
			var phase = t % 12;
			if (phase < 4.7 || phase >= 7.25) return;
			var f = ease((phase - 4.7) / 2.55), angle = pi * f, side = cos(angle);
			var height = sin(angle), curl = w * height * .36, end = side*w;
			var top = -h - height*w*.24, lean = -3;
			g.save(); g.translate(x, y);
			g.globalAlpha = ease((phase-4.7)/.28) * ease((7.25-phase)/.32);
			var p = new Path2D();
			p.moveTo(0,0);
			p.quadraticCurveTo(end*.48 + curl, -height*w*.46, end, -.126*w*side - height*w*.36);
			p.lineTo(end*.865 + lean, top - side*w*.056);
			p.quadraticCurveTo(end*.6 + curl + lean, top - 15, lean, -h + 4);
			p.closePath();
			g.shadowColor = "#49220e85"; g.shadowBlur = 7; g.shadowOffsetX = -side*6; g.shadowOffsetY = 4;
			var paper = fade(0,0,end+1,-curl,"#ba895a","#ffe8b1");
			paper.addColorStop(.36, "#ebc68d"); paper.addColorStop(.84, "#fff2c7");
			shape(p, paper, "#8c663d");
			g.shadowColor = "transparent"; g.clip(p);
			g.transform(side, -.24 * height, -lean / h, 1, 0, 0);
			for (var j = 0; j < 13; j++) {
				g.fillStyle = "#74422770"; g.fillRect(11, -h + j*2.3, 46+15*cos(j), .57);
			}
			g.restore();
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

		if (id === "gym" || id === "novel" || id === "roast") {
			atlas = new Image();
			atlas.onerror = function () { art.src = "thumbs/listening/" + id + ".webp"; };
			var sheet = id === "gym" ? "jog" : id === "novel" ? "reader" : "coffee";
			atlas.src = "scenery/listening/" + sheet + ".webp";
		}
		// Cut the moving parts once at the native resolution of the two cels.
		function part(x, y, w, h, outline, soft, offset) {
			var canvas = document.createElement("canvas");
			canvas.width = w; canvas.height = h;
			var ink = canvas.getContext("2d"), path = new Path2D(outline);
			ink.translate(-x,-y);
			ink.clip(path);
			ink.drawImage(atlas,0,-(offset || 0));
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
		function vapour(cx, cy, scale, intensity) {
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
					g.globalAlpha = (intensity || 1)*(j ? .42 : .72)*density*ease(h*16)*ease((1-h)*1.36)/r;
					g.drawImage(mist, x-r, -131*h-r, 2*r, 2*r);
				}
			}
			g.restore();
		}

		// Rain check. The cup, hand and forearm start below the portrait at y=1264.
		function cafe() {
			var head = part(130,0,1124,813,"M120 -20H943L935 184L996 460L1050 536L1057 703L877 731L825 783L796 793L750 771L711 748L679 721L610 665L461 717L360 695L307 708L149 714Z",12);
			var torso = part(0,522,1254,732,"M0 719L335 719L329 648L394 621L431 625L525 572L650 586L706 638L714 742L719 750L757 776L798 793L818 781L882 704L1260 726V1265H-8Z",0);
			var hand = part(0,0,729,602,"M-10-10H592L643 391L511 524L399 555H-5Z",13,1264);
			var sleeve = part(301,280,953,974,"M398 543L568 352L788 398L1270 832V1266H650L396 719Z",10,1264);
			var bun = part(806,0,448,627,"M815-10H1270V658L953 588Q917 393 842 251Z",22);
			var upperLip = part(161,500,133,57,"M176 514Q218 505 274 529L266 538Q224 536 197 545H172Z",1);
			var jaw = part(158,532,160,70,"M171 543L195 544Q224 536 290 539L286 577L211 594L181 568Z",2);
			var smile = part(199,481,121,118,"M205 501L290 483L318 549L237 591L201 570Z",12);
			var charm = part(510,532,61,117,"M528 548L553 548L565 623L551 644L522 638L526 595Z",6);
			// Paint the neck behind the free end of the curl. The collar and
			// neck stay attached to the shoulders as the hair swings above.
			var base = torso.getContext("2d");
			base.save();
			base.clip(new Path2D("M316 694L407 590L458 677Q482 715 404 786L389 807L408 850L439 867Q406 875 384 851L358 805Z"));
			base.clearRect(309,593,190,298);
			base.drawImage(atlas,348,818,26,65,354,818,86,65);
			var skin = base.createLinearGradient(382,726,438,702);
			skin.addColorStop(0,"#b3dfdf"); skin.addColorStop(.21,"#c9ae8b");
			skin.addColorStop(.76,"#d88956"); skin.addColorStop(1,"#e49867");
			base.fillStyle = skin;
			base.fill(new Path2D("M336 608H478V811L418 811L375 708Z"));
			var shade = base.createLinearGradient(403,659,437,751);
			shade.addColorStop(0,"#803b1cb0"); shade.addColorStop(1,"#90331300");
			base.globalCompositeOperation = "source-atop";
			base.fillStyle = shade; base.fillRect(319,610,172,194);
			base.restore();
			var far = part(190,322,65,67,"M195 323L242 339L247 356Q243 374 224 387L195 376Z",1);
			var lashes = head.getContext("2d");
			// Clear the original earring on both sides of the head/neck seam.
			function clearEarring(layer) {
				layer.save();
				layer.globalCompositeOperation = "source-over";
				layer.clip(new Path2D("M535 570L548 570L561 633L539 644L523 633Z"));
				layer.drawImage(atlas,556,569,26,78,522,569,41,78);
				layer.restore();
			}
			clearEarring(lashes);
			clearEarring(base);
			lashes.globalCompositeOperation = "destination-out";
			lashes.fill(new Path2D("M196 326L240 338Q250 359 227 381L189 386Z"));
			var blink = [1.85,4.94,7.03,16.44,25.4,28.41,31.7];
			function partLips(amount) {
				if (amount <= 0) return;
				g.save(); g.globalAlpha = clamp(amount*3);
				shape("M197 541Q216 537 260 543Q220 545 197 553Z","#4d1917");
				pose(281,540,-.092*amount,-2*amount,3*amount);
				g.drawImage(jaw,158,532);
				g.restore();
			}
			function expression(v, look, open, close) {
				var content = ease((v-13.42)/1.48)*ease((25.65-v)/2.4);
				g.save(); pose(212,541,.146*open-.16*content); g.drawImage(smile,199,481); g.restore();
				partLips(open*(1-.46*ease((v-9.44)/.65)*ease((13.09-v)/.53)));
				for (var j = 0; j < blink.length; j++) {
					var d = v-blink[j];
					close = Math.max(close,ease((d+.136)/.117)*ease((.184-d)/.149));
				}
				var trace = ease((v-24.2)/4.4);
				var drift = ease((v-2.21)/.21)*ease((5.62-v)/.34)-ease((v-6.6)/.3)*ease((16.52-v)/.35);
				var irisX = 307+5*trace+(10-5*trace)*look+2.8*drift;
				var irisY = 357+3*trace+(10.6-3*trace)*look+1.8*drift;
				g.save();
				g.clip(new Path2D("M298 336Q328 334 356 352Q329 367 301 371Q294 357 298 336Z"));
				g.fillStyle = fade(320,334,321,370,"#533d35","#fff3dc");
				g.fillRect(289,326,81,54);
				g.translate(irisX,irisY); g.rotate(.21);
				oval(0,1,14.5,24,"#162222");
				var jade = fade(0,-12,1,21,"#0e1823","#a4bc82");
				jade.addColorStop(.66,"#176875");
				oval(0,1,13,21,jade);
				oval(-3,1,6.5,13,"#0c1015");
				oval(-8,-5,1.8,2.7,"#fff");
				oval(4,-5,3.3,2.7,"#fff8df");
				oval(6,10,1.5,1.1,"#eaa965");
				oval(-6,11,1.2,2,"#aeae77"); oval(7,4,1.5,2,"#72a5a4");
				oval(4,-6,1.4,1.6,"#9dd5dd");
				g.restore();
				g.save(); g.globalAlpha = 1-close;
				g.drawImage(far,190,322); g.restore();
				close += (1-close)*(.126+.081*look);
				g.save(); g.globalAlpha = 1;
				var lid = new Path2D(), y = 342+32*close;
				lid.moveTo(243,296); lid.lineTo(334,296); lid.lineTo(383,337);
				lid.lineTo(395,354+42*close);
				lid.quadraticCurveTo(350,330+81*close,298,y-3+10*close);
				lid.lineTo(245,361+60*close); lid.closePath();
				g.save(); g.clip(lid);
				g.translate(323,347); g.scale(1.42,.95);
				var skin = g.createRadialGradient(0,0,25,0,0,54);
				skin.addColorStop(0,"#dc8458"); skin.addColorStop(.56,"#e89a6d"); skin.addColorStop(1,"#e99d6900");
				oval(0,0,55,55,skin);
				var shade = g.createRadialGradient(0,-23,2,0,-23,36);
				shade.addColorStop(0,"#97452b41"); shade.addColorStop(1,"#982c0900");
				oval(0,-23,37,37,shade);
				g.restore();
				shape("M350 305Q355 337 392 363Q373 347 350 305","#6a2a195b");
				shape("M297 321Q305 302 349 331Q307 308 297 321","#86321b9f");
				var lash = new Path2D(), end = 352+15*close;
				lash.moveTo(385,end-3); lash.quadraticCurveTo(371,end+6,356,end);
				lash.quadraticCurveTo(312,312+72*close,292,y-10);
				lash.quadraticCurveTo(278,y-12,269,y-21);
				lash.quadraticCurveTo(273,y-12,284,y-7);
				lash.lineTo(267,y-12); lash.quadraticCurveTo(279,y,293,y-2);
				lash.quadraticCurveTo(280,y+3,274,y+1);
				lash.quadraticCurveTo(288,y+7,302,y+2);
				lash.quadraticCurveTo(335,330+58*close,365,end+5);
				lash.quadraticCurveTo(377,end+4,385,end-3);
				shape(lash,"#301912");
				g.globalAlpha = ease((close-.46)/.45);
				shape("M210 368Q218 379 235 373L241 365Q225 373 210 368","#24110c");
				g.restore();
			}
			var leaf = document.createElement("canvas");
			leaf.width = 46; leaf.height = 51;
			var paint = leaf.getContext("2d");
			paint.clip(new Path2D("M13 0L17 11Q27 6 36 14L35 18L43 28L36 26L39 31L38 47L31 39L24 39L21 31L13 46L9 32L3 34L5 17L12 12Z"));
			paint.drawImage(art,191,259,46,51,0,0,46,51);
			// The feet alternate between a planted step and a bent-knee
			// swing. The reflection follows the same stride on the wet street.
			function walker(x, y, scale, phase, red, reflected) {
				var ink = red ? "#293448" : "#294151";
				g.save(); g.translate(x,y); g.scale(scale,Math.abs(scale)*(reflected ? -.79 : 1));
				g.globalAlpha = reflected ? .21 : red ? .87 : .71;
				var sway = 1.5*sin(2*phase-.68);
				for (var j = 0; j < 2; j++) {
					var u = (phase/pi+j)%2, up = Math.max(0,-sin(u*pi));
					var toe = u < 1 ? 16-32*u : -16+32*ease(u-1);
					g.save(); g.translate(toe,-7*up);
					var leg = new Path2D();
					leg.moveTo(-toe-4,-43+sway);
					leg.lineTo(-toe*.43+up*9-3,-22); leg.lineTo(-3,0); leg.lineTo(9,0);
					leg.lineTo(8,-3); leg.lineTo(3,-5); leg.lineTo(-toe*.43+up*9+3,-22);
					leg.lineTo(-toe+4,-43+sway);
					shape(leg,j ? ink : "#162639"); g.restore();
				}
				g.translate(0,sway);
				oval(3,-76,7,9,"#382c31");
				shape("M-6-70L8-72L13-59L10-48L17-29Q0-24-18-29L-9-52Z",fade(-12,-58,16,-63,ink,red ? "#69433f" : "#506574"));
				shape("M-7-69L12-70L9-64L-6-65L-17-58L-21-61Z",red ? "#da5b26" : "#835433");
				shape("M-8-64L-11-41L-16-30L-10-32Z","#0d2b39b0");
				shape("M7-65L13-54L19-58L20-54L11-49L3-55Z",ink);
				shape("M13-100L19-55",null,"#35252d",1.8);
				g.translate(13,-92); g.rotate(-.072+.043*cos(phase));
				shape("M-38 15Q-33-6 0-7Q29-7 38 13Q16 9 7 15Q-7 10-20 14Q-29 11-38 15",fade(-20,10,26,-6,red ? "#86212d" : "#1e3346",red ? "#ff7642" : "#64919c"),"#422836",.9);
				shape("M-20 14Q-19-2 0-7Q11 2 7 14M0-10V-7",null,"#3a222b8f",1);
				shape("M-36 10Q-27-6-1-7Q20-8 32 4",null,"#ffcb92b3",1.4);
				g.restore();
			}
			function street() {
				g.save();
				g.clip(new Path2D("M0-5H1087V825H297L293 786H203L198 812L150 785H-4Z"));
				for (var j = 0; j < 2; j++) {
					var scale = j ? -.82 : 1.02, speed = j ? 47 : 60;
					var x = j ? 1080-speed*((t+2.5)%34) : speed*((t+8.9)%32)-52;
					if (x < -68 || x > 1114) continue;
					var phase = t*pi*speed/(32*Math.abs(scale));
					var y = j ? 668 : 702;
					walker(x,y,scale,phase,!j,true);
					walker(x,y,scale,phase,!j,false);
				}
				// The plane tree is on the near side of the pavement.
				g.save();
				g.clip(new Path2D("M0 481L45 473L14 694L18 825H-4Z"));
				g.drawImage(art,0,0); g.restore();
				for (var i = 0; i < 63; i++) {
					var u = (t/(.91+i%4*.2)+.387*i)%1;
					var px = 48+(i*91.73)%1020, py = 682+(i*17.39)%141;
					g.globalAlpha = .58*sin(pi*u)*(1-u);
					g.beginPath(); g.ellipse(px,py,1+18*u,1+3.6*u,0,0,2*pi);
					g.lineWidth = 1; g.strokeStyle = i%3 ? "#ffeece" : "#b2ecff"; g.stroke();
				}
				g.globalAlpha = 1;
				for (var k = 0; k < 7; k++) {
					var f = (t/(9+k%4)+.637*k)%1, wind = t*1.42+k*2.32;
					g.save();
					g.translate(183+k*141%571-149*f+51*sin(wind),32+f*776+18*cos(wind));
					g.rotate(sin(wind)*1.27+t*.8); g.scale(.39+.32*sin(2*wind),.55+.14*cos(k));
					g.globalAlpha = ease(f*11)*ease((1-f)*9);
					g.drawImage(leaf,-23,-26);
					g.restore();
				}
				for (var n = 0; n < 23; n++) {
					var p = (t/(6+n%5)+n*.656)%1, h = p*p*(2-p);
					var size = 1.72+.69*cos(n*2.17);
					g.save(); g.globalAlpha = .76*ease(p*9)*ease((1-p)*8);
					g.translate(19+n*177%1067+1.79*sin(h*37+n),n*203%701+176*h);
					g.scale(size,size);
					shape("M0-29Q-.23-12 1 0Q0 4-1 0Z",fade(0,-28,0,0,"#efffff00","#cbefff87"));
					oval(0,0,1,1.76,"#183047a8"); oval(-.27,.83,.82,.78,"#ffebb8bc"); oval(.18,-.98,.47,.46,"#fff");
					g.restore();
				}
				g.restore();
				g.save();
				light(656,434,106,145,"#ffb15b",.18+.07*sin(t*1.73));
				light(313,725,18,102,"#ffa133",.27+.13*sin(4.72*t));
				light(659,758,29,85,"#ffd29b",.18+.12*sin(4.09*t+1));
				var flicker = .42+.23*sin(6*t)+.09*cos(16*t)+.06*sin(t*19);
				light(245,820,113,115,"#ff8629",flicker);
				light(246,903,41,34,"#ffae54",.65*flicker);
				g.translate(247,837); g.rotate(.137*sin(5*t)+.08*sin(11*t)); g.scale(1,.76+flicker*.57);
				g.globalAlpha = .96;
				shape("M0 0Q-10-3 0-29Q9-4 0 0","#fff8d3");
				g.restore();
			}

			var foam = part(92,70,300,44,"M97 90Q173 58 294 72Q388 78 386 96Q335 117 235 113Q121 111 97 90Z",4,1264);
			function saucer(x,y,lift) {
				g.save(); g.translate(x,y);
				light(6,19,214,47,"#37150a",.76);
				g.globalAlpha = 1;
				oval(1,16,139,18,"#542708cc");
				shape("M-157 0Q-135 41 0 36Q125 39 157 0Z",fade(-153,4,155,0,"#b96925","#80502c"));
				oval(0,0,157,27,fade(-40,-27,0,29,"#9c602c","#ffce7c"));
				oval(0,0,153,25,fade(-85,-23,-81,26,"#c08343","#fff0c4"));
				oval(0,2,132,20,"#bb7937");
				oval(0,3,130,18,fade(-100,5,82,4,"#f4d7a4","#a66939"));
				oval(3,1,90,12,"#80451c9c");
				oval(1,2,85,11,fade(1,-9,1,16,"#bc7a38","#fff2d5"));
				shape("M-143-6Q-123-19-38-23M34 24Q110 20 135 10",null,"#fff5c992",1.6);
				light(0,1,176,27,"#431700",.83*(1-lift));
				g.restore();
			}
			// Solve the elbow from the shoulder and wrist, taking the lower
			// intersection of the two circles. The sleeve follows the forearm.
			function arm(x, y, tilt, lean, sip, drank) {
				var scale = .735;
				var wx = x + scale*(57*cos(tilt)-346*sin(tilt));
				var wy = y + scale*(57*sin(tilt)+346*cos(tilt));
				var sx = 910-wx, sy = 880-wy;
				var reach = Math.sqrt(sx*sx+sy*sy), upper = 691, lower = 678;
				var cosine = (reach*reach+lower*lower-upper*upper)/(2*lower*reach);
				var elbow = Math.atan2(sy,sx)+Math.acos(Math.max(-1,Math.min(1,cosine)));
				g.save();
				g.translate(wx,wy); g.scale(scale,scale);
				g.save(); g.rotate(elbow-.858);
				g.drawImage(sleeve,-189,-155); g.restore();
				g.rotate(tilt); g.translate(-490,-435);
				g.drawImage(hand,0,0);
				// Keep the surface of the coffee level inside the turning cup.
				g.beginPath(); g.ellipse(240,87,181,26,0,0,2*pi); g.clip();
				var wall = fade(69,92,414,54,"#c28950","#80401b");
				wall.addColorStop(.28,"#f7d49c"); wall.addColorStop(.56,"#e6b980");
				g.fillStyle = wall; g.fillRect(46,48,391,77);
				g.translate(240+43*sip,98+5*drank+21*sip); g.rotate(-tilt-lean);
				g.beginPath(); g.ellipse(0,0,198,28,0,0,2*pi); g.clip();
				g.fillStyle = fade(0,-28,0,6,"#783708","#e9a04d");
				g.fillRect(-202,-28,404,57);
				g.translate(4*sip,-4); g.scale(1-.1*sip,.92);
				g.drawImage(foam,-148,-22);
				g.restore();
			}
			return function () {
				var v = t%32, narrow = clamp(1.45-g.canvas.width/g.canvas.height);
				var lift = ease((v-5.45)/2.95)*ease((18.02-v)/4.48);
				var contact = ease((v-8.43)/1.14)*ease((13.62-v)/1.05);
				var sip = ease((v-9.57)/1.57)*ease((12.62-v)/.98);
				var rest = ease((v-19.22)/2.1)*ease((26.1-v)/2.4);
				var look = 1-ease((v-18.4)/1.1)*ease((30.2-v)/1.52);
				var close = Math.max(ease((v-8.43)/.63)*ease((14.92-v)/.62),ease((v-19.74)/.35)*ease((24.17-v)/.76));
				var swallow = ease((v-12.24)/.52)*ease((13.62-v)/.84);
				var open = ease((v-8.69)/.73)*ease((13.71-v)/.69);
				var pulse = .006*sin(.5*rhythm-.3)+.003*sin(rhythm-.72);
				var angle = -.121-.136*look-.013*lift+.193*sip+.136*rest+.014*sin(1.36*t)+pulse*(1+rest);
				angle += .018*swallow+.044*ease((v-1.72)/1.54)*ease((5.76-v)/1.63);
				var dx = -25*lift+7*rest+3*sin(t*.88);
				var dy = 7*lift-7*rest-2*breath-5*swallow;
				var lean = -.081*lift+.018*rest+.005*sin(t*.88);
				g.save(); g.scale(640/1672,360/941);
				street();
				var size = .742-.082*narrow, center = 722+68*narrow;
				saucer(center,885,lift);
				g.translate(813-36*narrow,53+101*narrow); g.scale(size,size);
				pose(614,1254,lean,0,-3*breath);
				g.drawImage(torso,0,522);
				g.save(); pose(561,550,angle,dx,dy);
				g.save(); pose(921,309,.016*sin(1.57*t-.5)+.006*sin(3.9*t)-angle*.19);
				g.drawImage(bun,806,0); g.restore();
				g.drawImage(head,130,0);
				var swing = 142*angle+9*sin(t*1.57-.69)+7*sin(2.33*t);
				var lock = new Path2D();
				lock.moveTo(439,684);
				lock.bezierCurveTo(451,764,339+swing,778,416+swing,866);
				lock.bezierCurveTo(359+swing,771,436,738,439,684);
				shape(lock,fade(442,704,388,837,"#793014","#c15b26"),"#6b281a",1.5);
				expression(v,look,open,close);
				g.save(); pose(542,554,-angle+.066*sin(2.9*t-.9)); g.drawImage(charm,510,532); g.restore();
				light(662,428,103,105,"#ffcf79",.18*beat.bass);
				g.restore();

				// Hold the level cup at the sill. The last part of the reach
				// seats the lip before the wrist and head begin to turn together.
				var px = 142+(center-813+36*narrow)/size, py = (884-53-101*narrow)/size-235;
				var startX = 614+(px-614)*cos(lean)+(py-1254+3*breath)*sin(lean);
				var startY = 1254+(py-1254+3*breath)*cos(lean)-(px-614)*sin(lean);
				var lipX = 561+dx-353*cos(angle)-2*sin(angle);
				var lipY = 550+dy-353*sin(angle)+2*cos(angle);
				var x = startX+(lipX-startX)*lift-76*(lift-contact)-28*sin(pi*lift);
				var y = startY+(lipY-startY)*lift+74*(lift-contact)-45*sin(pi*lift);
				var tilt = .025*contact+.25*sip;
				g.save(); g.translate(x-146*cos(tilt-lean),y-146*sin(tilt-lean));
				g.rotate(-lean+.31*ease((v-7.79)/.58)*ease((9.19-v)/.76));
				vapour(0,0,1.85,1.69-.73*sip); g.restore();
				arm(x,y,tilt-lean,lean,sip,ease((v-11.48)/.88)*ease((31.9-v)/5));
				if (open > 0) {
					g.save(); pose(561,550,angle,dx,dy);
					g.globalAlpha = ease(open);
					pose(193,541,.08*open,-6*open,0);
					g.drawImage(upperLip,161,500); g.restore();
				}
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
		function fire() {
			g.save();
			g.clip(new Path2D("M45 113L198 127L202 238L178 225L61 194L47 217Z"));
			for (var j = 0; j < 17; j++) {
				var x = 57 + j*7.6, y = 201+j*1.76;
				var h = (24 + sin(j*7.3)*14) * (1 + .3*sin(t*6+j) + .23*cos(t*9-j));
				var lean = 8*sin(t*5.4+j) - 2;
				g.save(); g.translate(x,y);
				g.globalAlpha = .45 + .17*sin(j*5+t*11);
				var p = new Path2D();
				p.moveTo(-9,0); p.bezierCurveTo(-11,-h*.44,lean,-h*.48,lean-4,-h);
				p.bezierCurveTo(lean,-h*.77,14,-h*.26,8,0);
				shape(p,fade(0,-h,0,0,"#f94e0d","#ffdc59")); g.scale(.55,.62); shape(p,"#fff4a7");
				g.restore();
				var u = (j*.73 + t*(.44 + .23*sin(j)))%1;
				g.globalAlpha = sin(u*pi); oval(x+sin(u*6+j)*6,y-u*84,.72,1.2,"#ffde84");
			}
			g.restore();
			var warmth = .28 + .061*sin(t*8) + .04*cos(t*13) + .07*beat.bass;
			light(120,206,194,111,"#ff7919",warmth);
			light(353,189,133,109,"#ff9139",warmth*.71); g.globalAlpha = 1;
		}
		function rail(night) {
			g.save();
			g.clip(new Path2D(night ? "M361 84Q361 38 387 35L640 8L640 226L386 226Q361 226 361 193Z" : "M6 0L306 0L358 33L358 203L324 221L316 242L6 290Z"));
			if (night) {
				for (var j = 0; j < 14; j++) {
					var pos = (j*26 + t*61) % 364 + 308;
					g.fillStyle = "#101c33"; g.fillRect(pos,194-12*sin(j),32,45);
					g.fillStyle = "#ffd684a6"; g.fillRect(pos+2,200-12*sin(j),4,2);
				}
				light(216 + t*166%574,135,112,179,"#fed594",.13);
				g.globalAlpha = 1;
			}
			for (var i = 0; i < 3; i++) {
				var sx = (night ? 253 : -112) + (t*247 + 177*i) % 588;
				g.save(); g.translate(sx, night ? 201 : 244-sx*.13);
				for (var k = 0; k < 14; k++) {
					g.save(); g.translate(k*6, 8*sin(5*k)); g.scale(1,.8+.27*sin(3*k));
					shape("M-10 28L-4 5L-8 7L-3-6L-5-5L0-28L5-5L3-6L9 7L5 5L13 29Z", night ? "#091526d4" : "#38234585"); g.restore();
				}
				g.restore();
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
			case "sundial": sky(369,13,271,"#fff4da"); break;
			case "wavelength": sky(427,67,135,"#fff2dc"); break;
			case "fieldwork":
				g.save(); g.translate(323+42*sin(.85*t), 87+17*cos(1.41*t)+6*sin(t*4));
				g.rotate(-.48+.55*sin(t*1.63)); g.scale(.23+.77*Math.abs(sin(t*11)), 1);
				shape("M0 0Q-18-14-8-1Q-9 7 0 2Q9 7 8-1Q18-14 0 0", "#fff2c4", "#995016", .6);
				g.restore(); break;
			case "express": sky(0,48,351,"#ffbe96"); rail(false); flight(40,76,260,3.7); break;
			case "alpine": sky(0,4,300,"#fff3cf"); flight(18,60,264,4); break;
			case "vinyl": sky(0,0,300,"#ffcfa3"); break;
			case "sakura": sky(284,96,193,"#fffaff"); flight(293,142,171,3.7); break;
			case "sleeper": sky(378,35,262,"#b7d5ff"); rail(true); break;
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
				if (!foreground) foreground = id === "gym" ? treadmill() : id === "novel" ? herbarium() : cafe();
				foreground();
				return true;
			}
			if (id === "feed") {
				if (!readPhone) readPhone = phoneListener();
				readPhone(); return true;
			}
			portrait();
			accents();
			if (id === "sketch") sketch();
			if (id === "workshop") compose();
			if (id === "fireside") fire();
			return true;
		};
	};
})();
