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
		roast: [489, 156, .013, "M474 174L456 160Q409 176 411 144L415 125L405 117L397 111L411 94L409 67Q431 -18 537 8Q615 49 538 147L534 155L509 170Z"],
		novel: [549, 210, .018, "M520 234L490 190Q430 148 474 86C508 35 615 41 650 105L650 165L615 218L580 219L540 231Z"],
		feed: [156, 262, .008, "M-10 254L-10 -12L215 -12Q288 35 250 133L238 152Q258 186 236 256L226 265L168 271L162 276L53 293L48 271Z"],
		sleeper: [148, 197, .014, "M105 194C34 150 103 31 203 58Q272 71 250 164L230 164L225 188Q217 211 196 212L177 206L166 218L139 202Z"],
		workshop: [115, 139, .032, "M59 154L32 106Q10 35 115 -6L165 -7Q237 36 214 111L206 118Q206 139 190 150Q181 177 144 154L133 170L109 162L76 167Z"],
		fireside: [397, 216, .009, "M312 205Q254 167 302 143Q325 97 377 100Q422 63 474 114L491 146L467 160L444 186L451 208L408 230L363 209Z"]
	};

	window.SSO.listeningMotion = function (g, id, art, beat, face, light, steam, flight) {
		var t, rhythm, breath, sin = Math.sin, cos = Math.cos, pi = Math.PI;
		var cache = {}, head = heads[id], runner, album = [];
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
			if (id === "roast") {
				var lower = coffee();
				nod = lower * (tilt - 1.86); dx = lower * 2.6; dy *= lower;
			} else if (id === "sleeper") {
				nod = sin(t * 1.12) + 4 * sin(pi * clamp((t % 17 - 8) / 8)) - 4.3 * yawn();
				dy += .53 * sin(13 * t);
			} else if (id === "novel") {
				nod += 1.75 * sin(2 * pi * t / 12); dx = nod * 1.3;
			} else if (id === "sketch") {
				nod -= 2.3 * sin(pi * clamp((t % 8 - 5.2) / 2.8));
			} else if (id === "feed") {
				nod = -.8 * sin(t * 1.4) + .89 * cos(2 * pi * t / 3);
			}
			joint(head[3], head[0], head[1], head[2] * nod, dx, dy, function () {
				face(); g.globalAlpha = 1;
				if (id === "roast" && lower > .02) {
					g.save(); g.globalAlpha = ease(lower * 9);
					shape("M409 119Q411 126 407 129L412 133Q407 139 412 145L422 145L426 120Z", fade(411,128,422,128,"#854329","#a35331"));
					shape("M407 129Q413 123 421 129Q411 139 408 134L412 132Z", "#8f3326");
					shape("M408 130L419 129", null, "#49241b", .65); g.restore();
				}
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
				page(292, 281, 92, 35, true);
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
			case "novel":
				cat("M17 110Q21 8 136 35L184 78L162 123L76 127Z", 113, 125, "M105 82L111 56L131 75Z", 116, 81);
				page(300, 284, 179, 170, false);
				var turn = Math.PI * clamp((t % 12 - 5) / 3);
				joint("M95 292L99 262L127 251L158 265L174 319L146 336L107 301Z", 158, 321, .17 * sin(turn));
				break;
			case "fireside":
				joint("M306 360L333 303L453 219L563 198L616 167L653 186L648 363Z", 609, 361, .009 * breath, 0, 1.58 * breath);
				cat("M434 188L468 180L474 148L496 155Q568 126 590 186L558 214L496 226L474 216L447 211Z", 488, 215, "M468 176L472 149L490 171Z", 478, 173);
				break;
			}
		}
		function coffee() {
			// Rotate the forearm at the elbow and counter-rotate the wrist so
			// the cup stays upright until the rim reaches the mouth.
			var v = t % 12, down = ease((v - 1.2) / 2.4) * ease((11.4 - v) / 2.7);
			var arm = "M265 302C261 243 282 217 291 163L317 167Q309 205 318 269L319 293Q308 323 279 325Q266 326 265 302Z";
			var cup = "M290 172L292 162L320 112L345 111Q367 101 365 116L367 112Q391 110 415 124Q404 157 395 162L367 156L360 144L356 154L349 158L344 163L328 162L316 177L309 183Z";
			var angle = -.51 * down, sip = .032 * sin(3.3*t) * (1-down);
			var dx = 4 * down, dy = -6 * down;
			g.save();
			// Continuous wall behind the arm. Keep the fixed upper arm and cuff.
			g.save();
			g.clip(new Path2D("M261 295L260 253L294 108L373 100L401 114L417 124L411 143L401 164L331 219L319 267L294 282L281 295Z"));
			var w = art.naturalWidth/640, h = art.naturalHeight/360;
			g.drawImage(art, 248*w, 98*h, 28*w, 111*h, 251, 98, 80, 206);
			g.drawImage(art, 331*w, 167*h, 74*w, 65*h, 313, 97, 108, 106);
			g.restore();
			pose(291, 302, angle, dx, dy);
			draw(cut(arm, true));
			pose(304, 171, -.12 * down - angle + sip);
			draw(cut(cup, true)); steam(381, 114, 39);
			g.restore();
			return down;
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
			g.save(); g.clip(new Path2D("M423 302L517 308L539 337L453 339Z"));
			g.drawImage(art, 392*w, 294*h, 61*w, 38*h, 422, 299, 114, 40);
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
			g.save(); g.clip(new Path2D("M464 289L513 295L540 367L463 367Z"));
			g.drawImage(art, 465*w, 277*h, 35*w, 42*h, 461, 288, 80, 82); g.restore();
			draw(cut(arm,true)); g.restore(); draw(cut(cuff,true));
		}
		// Reverse the two plates across the slanted spine when the page
		// turns. Only the part ahead of the fold is uncovered.
		function spread(left, right) {
			if (!left && !right) return;
			g.save();
			var pages = new Path2D();
			if (left) pages.addPath(new Path2D("M118 138Q229 103 273 121L298 280Q263 267 170 284L115 245Z"));
			if (right) pages.addPath(new Path2D("M274 121Q300 106 417 106L475 257Q335 267 301 280Z"));
			g.clip(pages);
			g.translate(274,120); g.transform(-1,.115,.308,.982,0,0); g.translate(-274,-120);
			g.drawImage(art,0,0,640,360); g.restore();
		}
		function page(x, y, w, h, small) {
			var phase = t % 12;
			var reverse = Math.floor(t/12) % 2 === 1;
			if (!small) spread(phase >= 6.1 ? !reverse : reverse, phase >= 4.96 ? !reverse : reverse);
			if (phase < 4.7 || phase >= 7.25) return;
			var f = ease((phase - 4.7) / 2.55), angle = pi * f, side = cos(angle);
			var height = sin(angle), curl = w * height * .44, end = side*w;
			var top = -h - height*w*.24, lean = small ? -3 : -24;
			g.save(); g.translate(x, y);
			g.globalAlpha = ease((phase-4.7)/.28) * ease((7.25-phase)/.32);
			var p = new Path2D();
			p.moveTo(0,0);
			p.quadraticCurveTo(end*.48 + curl, -height*w*.46, end, -.088*w - height*w*.36);
			p.lineTo(end*.91 + lean, top);
			p.quadraticCurveTo(end*.6 + curl + lean, top - 15, lean, -h + 4);
			p.closePath();
			g.shadowColor = "#49220e85"; g.shadowBlur = 7; g.shadowOffsetX = -side*6; g.shadowOffsetY = 4;
			var paper = fade(0,0,end+1,-curl,"#ba895a","#ffe8b1");
			paper.addColorStop(.36, "#ebc68d"); paper.addColorStop(.84, "#fff2c7");
			shape(p, paper, "#8c663d");
			g.shadowColor = "transparent"; g.clip(p);
			g.transform(side, -.24 * height, -lean / h, 1, 0, 0);
			if (small) {
				for (var j = 0; j < 13; j++) {
					g.fillStyle = "#74422770"; g.fillRect(11, -h + j*2.3, 46+15*cos(j), .57);
				}
			} else {
				shape("M25-23Q49-88 129-157", null, "#836834", 1.25);
				for (var k = 0; k < 10; k++) {
					g.save(); g.translate(37+k*9, -50-k*11);
					g.rotate(k % 2 ? -1.96 : .27);
					shape("M0 0Q10-18 41-10Q18 8 0 0", k % 2 ? "#89834a" : "#616b3b", "#816437");
					shape("M0 0L37-9", null, "#d8cc8e", 1.2); g.restore();
				}
			}
			g.restore();
		}
		if (id === "feed") {
			["fieldwork", "sundial", "maple", "jelly", "sakura", "cosmos"].forEach(function (name) {
				var picture = new Image();
				picture.src = "thumbs/listening/" + name + ".webp";
				album.push(picture);
			});
		}
		function scroll() {
			var cycle = Math.floor(t / 3), u = t % 3;
			var flick = ease((u - 1.15) / .49);
			var shift = .62 * flick + .38 * ease((u - 1.48) / .52);
			var offset = (cycle + shift) * 156;
			g.save();
			g.clip(new Path2D("M399 21L496 21Q516 21 513 43L491 293Q488 311 472 310L376 303Q359 302 360 282L380 42Q382 21 399 21Z"));
			g.transform(1, .035, -.079, .99, 381, 18);
			g.fillStyle = "#261c3d"; g.fillRect(-5,-8,150,318);
			for (var j = cycle; j < cycle+4; j++) {
				var n = j % album.length, pic = album[n];
				g.save(); g.translate(0, 15 + 156*j - offset);
				g.fillStyle = "#342449"; g.fillRect(-4, 0, 142, 150);
				oval(12, 13, 6, 6, ["#ffb064","#becced","#e28060","#ceaeff","#f59ec1","#9e9ede"][n]);
				g.fillStyle = "#eadcfa"; g.fillRect(23, 10, 30 + 13*cos(j), 2.7);
				g.fillStyle = "#ae91c4"; g.fillRect(23, 15, 21, 1.5);
				for (var i = 0; i < 3; i++) oval(116+4*i, 12, .95, .95, "#c5a2d9");
				if (pic.naturalWidth) g.drawImage(pic, -1, 25, 137, 78);
				g.fillStyle = "#a57cf830"; g.fillRect(-1, 25, 137, 78);
				shape("M14 121C-1 111 10 106 14 111C20 106 28 112 14 121Z", n % 2 ? "#ff9d9c" : null, "#ffaecc", 1.1);
				shape("M27 119C22 110 36 106 37 114Q37 120 30 119L26 122Z M116 110L123 110L123 120L119 117L116 120Z", null, "#d4bce8", 1.1);
				g.fillStyle = "#c5afd4"; g.fillRect(8, 129, 97+n*3, 2.4); g.fillRect(8, 135, 54+n*6, 2.1);
				g.restore();
			}
			g.fillStyle = "#201633"; g.fillRect(-3,-6,144,20); g.fillRect(-4,270,145,25);
			g.fillStyle = "#dbc4f5"; g.fillRect(48,283,37,1.7);
			g.fillRect(111,6,9,4); g.fillRect(121,7,1.3,2);
			for (var k = 0; k < 4; k++) g.fillRect(97+k*3,9-k,2,1+k);
			oval(64,6,2.8,2.8,"#0c0920");
			g.fillStyle = fade(0,0,115,243,"#b39fff35","#e891f900");
			g.fillRect(-8,-10,153,315); g.restore();
			g.save();
			var reach = ease((u-.37)/.76) * ease((2.85-u)/1.09);
			var x = 590 - 133*reach - flick*15, y = 368 - 144*reach - flick*101*reach;
			// Bend at the knuckle on contact, then lift away as the feed coasts.
			g.translate(x,y); g.rotate(-.13*reach + .31*flick*reach);
			var skin = fade(8,8,130,99,"#c47b65","#673835"), edge = "#331c2b";
			shape("M54 69Q58 47 70 43C85 36 116 40 125 53Q151 56 156 66Q181 66 187 89L247 227L124 265L51 159L25 125Q10 105 19 93Q27 86 37 96L53 111Q56 93 54 69", skin, edge, 1.2);
			shape("M81 96Q55 99 38 64L6 23C-9 5 5-9 20 4Q46 22 67 44L86 60", skin, edge, 1.25);
			shape("M6 5Q10 0 19 6L30 16Q28 25 19 26L8 16Q2 11 6 5", "#cd9692", "#855052");
			shape("M3 6Q8-4 19 4L43 23M44 26L55 37", null, "#e4baff", 1.5);
			shape("M39 62Q40 56 48 55M38 58L43 54M82 55L101 83M118 55L133 78M151 66L158 78M54 117Q71 133 73 154", null, "#793d39", 1.1);
			shape("M91 218Q154 195 221 148L290 311L140 337Z", "#46305b", edge, 1.6);
			shape("M93 218Q169 195 222 149L237 175Q182 222 102 239Z", "#5b3d70", edge, 1.4);
			g.restore();
		}
		if (id === "gym") {
			runner = new Image();
			runner.src = "scenery/listening/jog.webp";
		}
		function limb(path, x, y, angle, tx, ty) {
			if (!cache[path]) cache[path] = new Path2D(path);
			g.save();
			g.translate(tx, ty); g.rotate(angle); g.translate(-x, -y);
			g.clip(cache[path]); g.drawImage(runner, 0, 0, 438.66, 480); g.restore();
		}
		// A planted foot follows the belt. Solve the knee from hip and ankle
		// positions, then lift the heel through the recovery half of the stride.
		function leg(f, hip, back) {
			var origin = back ? 229 : 223, x, y, pitch;
			if (f < .4) {
				x = 72 - 360 * f;
				pitch = -.12 * ease((.13-f)/.13) + .44 * ease((f-.25)/.15);
				y = 417 - Math.abs(pitch) * (pitch < 0 ? 24 : 50);
			} else {
				var s = (f-.4)/.6;
				x = -72 - 216*s + 1080*s*s - 720*s*s*s;
				y = 395 + 19*s - 75 * Math.pow(sin(pi*s), 1.6) * (1.24 - .86*s);
				pitch = .44 - .56*s + .93 * sin(2*pi*s) * (1-s);
			}
			var d = y-hip, bend = Math.acos(clamp(Math.sqrt(x*x + d*d) / 230));
			var thigh = Math.atan2(x, d) + bend, shin = thigh - bend*2;
			var kx = origin + 115 * sin(thigh), ky = hip + 115 * cos(thigh);
			oval(kx, ky, 14, 16, "#212b49");
			limb("M292 304L311 293L324 306L322 320L343 412L350 425L329 440L310 396L288 363Z", 306, 309, .273-shin, kx, ky);
			limb("M193 226Q216 197 263 224L307 257L329 313L314 323L297 324L252 293L181 255Z", 224, 230, .795-thigh, origin, hip);
			limb("M317 409L342 400L350 418L401 409L405 460L319 465Z", 335, 415, pitch, origin + x, y);
		}
		function arm(angle, far) {
			var sx = far ? 237 : 220, sy = 109;
			var ex = sx + 73 * sin(angle), ey = sy + 73 * cos(angle);
			oval(ex, ey, 13.4, 13.4, "#8a452b");
			limb("M139 140L162 135L172 144L192 178L207 177L216 183L215 193L204 207L192 206L158 179L135 151Z", 157, 145, .74 - angle - 1.68, ex, ey);
			limb("M138 148L163 107L221 86Q246 87 244 112L212 124L173 144L158 160Z", 220, 109, -1.06-angle, sx, sy);
		}
		function run() {
			if (!runner.naturalWidth) return false;
			// One footfall per beat. The body is lowest over the supporting leg.
			var f = (beat.count * .5) % 1, shift = 7.4 * cos(rhythm-2.4);
			var swing = cos(f*2*pi-.12);
			g.save(); g.clip(new Path2D("M106 263L490 263L509 278L83 278Z"));
			var spacing = 92, belt = beat.count*99;
			for (var j = 0; j < 6; j++) {
				var x = 48 + j * spacing - belt % spacing;
				g.fillStyle = "#21192785"; g.fillRect(x,263,1.6,16);
			}
			oval(305, 271, 88, 4.8, "#16132477"); g.restore();
			g.save(); g.translate(180, 23); g.scale(.55, .55);
			leg((f+.5)%1, 230+shift, true);
			g.save(); g.translate(0, shift);
			arm(-.36 + .77*swing, true);
			limb("M205 113L228 73L251 75L291 133L274 152L263 205L256 231L188 240L177 210L215 192L217 173Z", 0,0,0,0,0);
			shape("M200 211Q216 183 263 205L258 239L192 241Z", "#1d2842");
			g.save(); pose(242, 85, .03 * sin(rhythm));
			limb("M187-4L294-4L289 80L259 85L252 98L219 85L182 74Z", 0,0,0,0,0);
			if ((t % 5.4) > 3.2 && (t % 5.4) < 3.37) {
				shape("M257 37L273 35L273 48L258 48Z", "#b16b3b");
				shape("M260 40Q267 45 274 40", null, "#251216", 1.6);
			}
			light(233, 51, 24, 23, "#ffb554", .35*beat.bass);
			g.restore(); g.restore();
			leg(f,230+shift,false);
			g.save(); g.translate(0,shift); arm(-.36 - .77*swing,false); g.restore();
			g.restore();
			return true;
		}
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
			case "gym": sky(106,19,362,"#fff1c9"); break;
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
			if (id === "gym") return run();
			portrait();
			accents();
			if (id === "sketch") sketch();
			if (id === "workshop") compose();
			if (id === "feed") {
				scroll();
				return album.every(function (pic) { return pic.complete; });
			}
			if (id === "fireside") fire();
			return true;
		};
	};
})();
