/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Transparent layers use the same 1600 x 900 coordinates as the room photographs. */
(function () {
	"use strict";

	function clip(id, outline, contents) {
		return '<defs><clipPath id="' + id + '"><path d="' + outline + '" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#' + id + ')">' + contents + '</g>';
	}

	// A few slow trails on the glass, with the window frames and furnishings in front.
	function rain(outline, x, y, width, height) {
		var drops = "";
		for (var i = 0; i < 58; i++) {
			var px = x + width * ((i * .618034 + .03) % 1);
			var py = y + height * ((i * .414214 + .07) % 1);
			var travel = 21 + i % 8 * 7, duration = 3.4 + i % 9 * .36;
			drops += '<g><animateTransform attributeName="transform" type="translate" from="0 0" to="-4 ' + travel + '" dur="' + duration + 's" begin="-' + (i * .73) + 's" repeatCount="indefinite"/>' +
				'<animate attributeName="opacity" values="0;.6;.65;0" dur="' + duration + 's" begin="-' + (i * .73) + 's" repeatCount="indefinite"/>' +
				'<path d="M' + px + ' ' + py + ' l1.1 -' + (5 + i % 8) + '" stroke="#daedff" stroke-width="1.25" stroke-linecap="round"/>' +
				'<circle cx="' + px + '" cy="' + py + '" r="1.4" fill="#c5deef"/></g>';
		}
		return clip("rain-glass", outline, drops);
	}

	function glow(x, y, rx, ry, color, peak, duration) {
		var id = "lamp-" + x + "-" + y;
		return '<defs><radialGradient id="' + id + '"><stop stop-color="' + color + '"/><stop offset=".4" stop-color="' + color + '" stop-opacity=".45"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient></defs>' +
			'<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + id + ')">' +
			'<animate attributeName="opacity" values="0;' + peak * .55 + ';' + peak * .3 + ';' + peak + ';' + peak * .7 + ';0" dur="' + duration + 's" repeatCount="indefinite"/></ellipse>';
	}

	// ---------------------------------------------------------------- canvases over the photograph
	// Some motion is painted on small canvases laid over the picture, because as SVG it made the browser repaint the
	// photograph itself: the snow was about 1,500 animated shapes behind a mask (two to three processor cores for one
	// picture), and the hearth's glow a full-picture mask worked out again for every frame. A scene leaves a mark in its
	// SVG for each one, and SSO.photoRoomLayers() starts them once the SVG is on the page.
	var SNOW_WINDOWS = {};
	function snowfall(scene) { return '<g data-over="snow" data-scene="' + scene + '"></g>'; }
	function between(values, u) {
		var p = u * (values.length - 1), i = Math.min(values.length - 2, Math.floor(p));
		return values[i] + (values[i + 1] - values[i]) * (p - i);
	}
	// A canvas kept over one part of the picture. box = [x, y, width, height] in the picture's own 1600 x 900 units,
	// finest = the most canvas pixels worth having per unit, sized(scale) = the canvas has a new size and is empty.
	function overPicture(host, mark, box, finest, sized) {
		var canvas = document.createElement("canvas"), scale = 0, watch = null;
		canvas.setAttribute("aria-hidden", "true");
		// Its own layer, so a new frame does not make the browser paint the photograph under it again.
		canvas.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;";
		host.appendChild(canvas);
		function fit() {
			var to = mark.getScreenCTM(), base = canvas.offsetParent || host, ref = base.getBoundingClientRect();
			// An overlay shrunk or enlarged as a whole (scale=) reports its size in screen pixels.
			var zoom = base.offsetWidth ? ref.width / base.offsetWidth : 1;
			if (!to || !to.a || !to.d || !zoom) { return; }
			canvas.style.left = ((box[0] * to.a + to.e - ref.left) / zoom) + "px";
			canvas.style.top = ((box[1] * to.d + to.f - ref.top) / zoom) + "px";
			canvas.style.width = (box[2] * to.a / zoom) + "px";
			canvas.style.height = (box[3] * to.d / zoom) + "px";
			var next = Math.min(finest, to.a * (window.devicePixelRatio || 1));
			if (Math.abs(next - scale) < .01) { return; }
			scale = next;
			canvas.width = Math.max(1, Math.round(box[2] * scale)); canvas.height = Math.max(1, Math.round(box[3] * scale));
			sized(scale);
		}
		if (window.ResizeObserver) { watch = new ResizeObserver(fit); watch.observe(host); } else { window.addEventListener("resize", fit); }
		return { canvas: canvas, fit: fit, stop: function () { if (watch) { watch.disconnect(); watch = null; } else { window.removeEventListener("resize", fit); } } };
	}

	// ---------------------------------------------------------------- falling snow
	// Each depth has several currents. A second copy of every flake enters from above on the exact
	// trajectory of the first, so flakes can cross a whole pane without fading or jumping.
	function snowCurrents() {
		var random = SSO.seeded("snow outside"), currents = [];
		var counts = [110, 62, 22], radii = [1.25, 2.75, 5.8], speeds = [49, 93, 165];
		for (var depth = 0; depth < 3; depth++) {
			for (var current = 0; current < 4; current++) {
				var drift = Math.round(65 + random() * 145), gust = Math.round((6 + 7 * depth) * (1 + random()));
				var fall = +(920 / (speeds[depth] * (.82 + random() * .36))).toFixed(2), flakes = [];
				for (var i = 0; i < counts[depth]; i++) {
					var r = radii[depth] * (.62 + .8 * random());
					flakes.push({ x: Math.round(random() * 2180 - 290), y: Math.round(random() * 920), r: r, tall: 1.04 + random() * .44, a: .34 + random() * .6 });
				}
				currents.push({ soft: depth > 0, drift: drift, gust: gust, fall: fall, sway: 4 + random() * 5, swayAt: current, fallAt: random() * fall, flakes: flakes });
			}
		}
		return currents;
	}
	function flakeSprite(rx, ry, soft) {
		var cv = document.createElement("canvas"), g, fill;
		cv.width = Math.ceil(rx * 2) + 2; cv.height = Math.ceil(ry * 2) + 2;
		g = cv.getContext("2d");
		g.translate(cv.width / 2, cv.height / 2); g.scale(1, ry / rx);
		fill = "#f0f6ff";
		if (soft) {
			fill = g.createRadialGradient(0, 0, 0, 0, 0, rx);
			fill.addColorStop(0, "#fff"); fill.addColorStop(.42, "rgba(242,248,255,.86)"); fill.addColorStop(1, "rgba(237,246,255,0)");
		}
		g.fillStyle = fill; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
		return cv;
	}
	function snowLayer(host, mark) {
		var spec = SNOW_WINDOWS[mark.getAttribute("data-scene")];
		if (!spec) { return null; }
		var box = spec.box, currents = snowCurrents(), mask = document.createElement("canvas"), glass = null, scale = 0, W = 0, H = 0, g;
		function paintMask() {
			var m = mask.getContext("2d");
			mask.width = W; mask.height = H;
			m.setTransform(scale, 0, 0, scale, -box[0] * scale, -box[1] * scale);
			spec.paint(m, glass);
		}
		// Soft flakes gain nothing from more than one pixel per unit, and every pixel is masked each frame.
		var layer = overPicture(host, mark, box, 1, function (next) {
			var sprites = {};
			scale = next; W = layer.canvas.width; H = layer.canvas.height; g = layer.canvas.getContext("2d");
			currents.forEach(function (c) {
				c.flakes.forEach(function (f) {
					// A few sizes are enough: flakes this small differ by fractions of a pixel.
					var rx = Math.max(.5, Math.round(f.r * scale * 2) / 2), ry = rx * (f.tall < 1.26 ? 1.15 : 1.37), key = (c.soft ? "s" : "h") + rx + "/" + ry;
					f.art = sprites[key] || (sprites[key] = flakeSprite(rx, ry, c.soft));
				});
			});
			paintMask();
		});
		layer.fit();
		if (spec.glass) {
			var picture = new Image();
			picture.onload = function () {
				// The matte is a grey picture of the glass between the needles; its brightness becomes how much snow shows.
				try {
					var cv = document.createElement("canvas"), c2 = cv.getContext("2d"), data, px, k;
					cv.width = 400; cv.height = 225;
					c2.drawImage(picture, 0, 0, 400, 225);
					data = c2.getImageData(0, 0, 400, 225); px = data.data;
					for (k = 0; k < px.length; k += 4) {
						px[k + 3] = (px[k] * .2125 + px[k + 1] * .7154 + px[k + 2] * .0721) * px[k + 3] / 255;
						px[k] = px[k + 1] = px[k + 2] = 255;
					}
					c2.putImageData(data, 0, 0);
					glass = cv;
					if (W) { paintMask(); }
				} catch (e) {}
			};
			picture.src = spec.glass;
		}
		return {
			node: layer.canvas, stop: layer.stop,
			frame: function (t) {
				var i, j, c, f, u, ox, oy, x, y, copy, art;
				if (!W) { return; }
				g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
				g.clearRect(0, 0, W, H);
				for (i = 0; i < currents.length; i++) {
					c = currents[i];
					u = ((t + c.swayAt) / c.sway) % 1; u = u < .5 ? u * 2 : 2 - u * 2;
					ox = c.gust * (u * u * (3 - 2 * u) * 2 - 1) - box[0];
					u = ((t + c.fallAt) / c.fall) % 1;
					ox += c.drift * u; oy = 920 * u - box[1];
					for (j = 0; j < c.flakes.length; j++) {
						f = c.flakes[j]; art = f.art;
						for (copy = 0; copy < 2; copy++) {
							x = (f.x + ox - copy * c.drift) * scale - art.width / 2;
							y = (f.y + oy - copy * 920) * scale - art.height / 2;
							if (x > W || y > H || x < -art.width || y < -art.height) { continue; }
							g.globalAlpha = f.a;
							g.drawImage(art, x, y);
						}
					}
				}
				// Keep only what falls behind the glass.
				g.globalAlpha = 1; g.globalCompositeOperation = "destination-in";
				g.drawImage(mask, 0, 0);
			}
		};
	}

	// ---------------------------------------------------------------- firelight on the room
	// A white picture of where the fire's light falls, given the fire's colour once. Only how strongly it shows
	// changes after that, which the browser can do without painting anything again.
	function firelight(matte, color, x, y, w, h, levels, seconds) {
		return '<g data-over="glow" data-matte="' + matte + '" data-color="' + color + '" data-box="' + [x, y, w, h].join(" ") + '" data-levels="' + levels.join(" ") + '" data-seconds="' + seconds + '"></g>';
	}
	function glowLayer(host, mark) {
		var box = mark.getAttribute("data-box").split(" ").map(Number), levels = mark.getAttribute("data-levels").split(" ").map(Number);
		var seconds = +mark.getAttribute("data-seconds"), color = mark.getAttribute("data-color"), matte = new Image(), shown = -1;
		function paint() {
			var cv = layer.canvas, g = cv.getContext("2d"), kx, ky;
			if (!matte.naturalWidth) { return; }
			kx = matte.naturalWidth / 1600; ky = matte.naturalHeight / 900;
			g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, cv.width, cv.height);
			g.drawImage(matte, box[0] * kx, box[1] * ky, box[2] * kx, box[3] * ky, 0, 0, cv.width, cv.height);
			g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, cv.width, cv.height);
		}
		// The light is soft: half the picture's detail is plenty, and leaves less to blend.
		var layer = overPicture(host, mark, box, .5, paint);
		layer.canvas.style.opacity = "0";
		layer.fit();
		matte.onload = paint;
		matte.src = mark.getAttribute("data-matte");
		return {
			node: layer.canvas, stop: layer.stop,
			frame: function (t) {
				var level = between(levels, (t / seconds) % 1);
				if (Math.abs(level - shown) < .004) { return; }
				shown = level; layer.canvas.style.opacity = level.toFixed(3);
			}
		};
	}

	// ---------------------------------------------------------------- haze that drifts
	// A soft-edged copy of part of the photograph, sliding a few pixels and back. It moves about a pixel a second, so
	// it is painted again only once it has moved, not for every frame the screen shows. As an animated SVG image the
	// browser repainted that part of the photograph sixty times a second.
	function driftingPhoto(url, id, cx, cy, rx, ry, angle, dx, dy, seconds) {
		return '<g data-over="drift" data-photo="' + url + '" data-patch="' + [cx, cy, rx, ry, angle, dx, dy, seconds].join(" ") + '"></g>';
	}
	function driftLayer(host, mark) {
		var p = mark.getAttribute("data-patch").split(" ").map(Number), cx = p[0], cy = p[1], rx = p[2], ry = p[3], angle = p[4];
		var w = angle ? Math.max(rx, ry) : rx, h = angle ? w : ry, box = [cx - w, cy - h, w * 2, h * 2];
		var photo = new Image(), fade = document.createElement("canvas"), scale = 0, drawn = null, g = null;
		// As sharp as the photograph round it, which is drawn at the screen's own pixels.
		var layer = overPicture(host, mark, box, 2, function (next) {
			var m, fill;
			scale = next; drawn = null; g = layer.canvas.getContext("2d");
			// The patch fades out towards its edge: whole for a third of the way, half gone at three quarters.
			fade.width = layer.canvas.width; fade.height = layer.canvas.height;
			m = fade.getContext("2d");
			m.setTransform(scale, 0, 0, scale, -box[0] * scale, -box[1] * scale);
			m.translate(cx, cy); m.rotate(angle * Math.PI / 180); m.scale(rx, ry);
			fill = m.createRadialGradient(0, 0, 0, 0, 0, 1);
			fill.addColorStop(.32, "#fff"); fill.addColorStop(.78, "rgba(255,255,255,.467)"); fill.addColorStop(1, "rgba(255,255,255,0)");
			m.fillStyle = fill; m.beginPath(); m.arc(0, 0, 1, 0, Math.PI * 2); m.fill();
		});
		layer.fit();
		photo.onload = function () { drawn = null; };
		photo.src = mark.getAttribute("data-photo");
		return {
			node: layer.canvas, stop: layer.stop,
			frame: function (t) {
				var u = (t / p[7]) % 1, e, x, y;
				if (!g || !photo.naturalWidth) { return; }
				u = u < .5 ? u * 2 : 2 - u * 2; e = u * u * (3 - 2 * u) * 2 - 1;
				x = (p[5] * e - box[0]) * scale; y = (p[6] * e - box[1]) * scale;
				// A tenth of a pixel is the smallest step anyone could see.
				if (drawn && Math.abs(x - drawn[0]) < .1 && Math.abs(y - drawn[1]) < .1) { return; }
				drawn = [x, y];
				g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
				g.drawImage(photo, x, y, 1600 * scale, 900 * scale);
				g.globalCompositeOperation = "destination-in"; g.drawImage(fade, 0, 0);
			}
		};
	}

	// ---------------------------------------------------------------- heat that shimmers
	// The flames and the air over a candle are the photograph seen through a filter whose numbers change. Left to the
	// browser they change for every frame the screen shows, and without a graphics card each change is the whole filter
	// worked out again. Stepped from here they change thirty times a second, which fire does not show.
	// The mark is the SVG animation itself: it keeps the heat moving wherever this file's ticker is not started.
	function tickLayer(mark) {
		var target = mark.parentNode, name = mark.getAttribute("attributeName"), seconds = parseFloat(mark.getAttribute("dur"));
		var values = (mark.getAttribute("values") || mark.getAttribute("from") + ";" + mark.getAttribute("to")).split(";").map(Number);
		if (!target || !(seconds > 0) || values.length < 2 || values.some(isNaN)) { return null; }
		target.removeChild(mark);
		return { node: target, stop: function () {}, frame: function (t) { target.setAttribute(name, between(values, (t / seconds) % 1).toFixed(2)); } };
	}

	// Starts whatever the motion layers just put in `host` ask for. It all stops by itself once the layers are taken
	// out again.
	SSO.photoRoomLayers = function (host) {
		var layers = [], raf = 0, last = 0, shown = true, offShown = null;
		Array.prototype.forEach.call(host.querySelectorAll("[data-over]"), function (mark) {
			var kind = mark.getAttribute("data-over"), layer = null;
			if (kind === "tick") { layer = tickLayer(mark); }
			else if (mark.getScreenCTM) { layer = kind === "snow" ? snowLayer(host, mark) : kind === "glow" ? glowLayer(host, mark) : kind === "drift" ? driftLayer(host, mark) : null; }
			if (layer) { layers.push(layer); }
		});
		if (!layers.length) { return; }
		function stop() {
			cancelAnimationFrame(raf); raf = 0;
			layers.forEach(function (layer) { layer.stop(); });
			if (offShown) { offShown(); offShown = null; }
		}
		function frame(now) {
			if (!layers[0].node.isConnected) { stop(); return; }
			raf = requestAnimationFrame(frame);
			// Thirty pictures a second is plenty for drifting snow, firelight and heat.
			if (!shown || now - last < 30) { return; }
			last = now;
			for (var i = 0; i < layers.length; i++) { layers[i].frame(now / 1000); }
		}
		// A source that is switched off in OBS keeps running its page: rest until it is shown again.
		offShown = SSO.obs.on("obsSourceVisibleChanged", function (d) { shown = d.visible !== false; });
		raf = requestAnimationFrame(frame);
		return stop;
	};

	// The old glass matte also cut holes over dark outdoor branches. Use it only
	// around the indoor needles; let fresh snow pass in front of the outdoor trees.
	var BAY_PANES = "M150 -12L431 52V517L407 524 345 503 266 486 223 506 149 520Z " +
		"M530 65L1142 63V710H764Q741 631 705 550Q699 541 689 550L609 575 548 564Q540 486 529 486Z " +
		"M1244 49L1420 0H1552V497Q1502 501 1450 533L1360 497Q1341 489 1331 512L1284 713H1244Z";
	var BAY_BARS = "M240 -4V367M348 26V507M149 189L437 230M150 381L437 405 " +
		"M715 59V711M941 59V712M526 241L1146 238M526 409L1146 408 " +
		"M1326 21V701M1449 -2V546M1239 230L1556 176M1239 406L1556 383M1240 571L1320 574";
	var BAY_NEEDLES = "M148 211Q184 192 214 233L213 290 293 237 322 243 279 325 330 339 372 390 320 414 276 404 293 430 346 452 365 503 273 488 217 543H147Z";
	var BAY_GLASS = "photos/bay-window-glass.webp";
	// The same matte as the "bay-panes" mask below, for the canvas.
	SNOW_WINDOWS["bay-window"] = {
		box: [146, 0, 1408, 714], glass: BAY_GLASS,
		paint: function (g, glass) {
			var needles = new Path2D(BAY_NEEDLES);
			g.fillStyle = "#fff"; g.fill(new Path2D(BAY_PANES));
			g.globalCompositeOperation = "destination-out"; g.fill(needles);
			g.globalCompositeOperation = "source-over";
			if (glass) { g.save(); g.clip(needles); g.drawImage(glass, 0, 0, 1600, 900); g.restore(); }
			g.globalCompositeOperation = "destination-out"; g.lineWidth = 9; g.strokeStyle = "#000"; g.stroke(new Path2D(BAY_BARS));
			g.clearRect(0, 720, 1600, 180);
		}
	};
	function snowyBay(url) {
		var glass = '<defs><clipPath id="bay-needles"><path d="' + BAY_NEEDLES + '"/></clipPath>' +
			'<mask id="bay-panes" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="720">' +
			'<path fill="white" d="' + BAY_PANES + '"/><path d="' + BAY_NEEDLES + '"/><image href="' + BAY_GLASS + '" width="1600" height="900" preserveAspectRatio="none" clip-path="url(#bay-needles)"/>' +
			'<path d="' + BAY_BARS + '" fill="none" stroke="black" stroke-width="9"/></mask></defs>';
		// The matte picks out isolated bright flecks so the snow-covered branches keep their texture.
		var outside = '<defs><mask id="old-flakes" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="720">' +
			'<image href="photos/layers/bay-window-snow-matte.webp" width="1600" height="900" preserveAspectRatio="none"/></mask>' +
			'<filter id="settled-snow" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="139" y="0" width="1424" height="722">' +
			'<feGaussianBlur stdDeviation="2.8"/><feBlend in2="SourceGraphic" mode="darken"/><feGaussianBlur stdDeviation="2.5"/></filter></defs>' +
			'<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none" mask="url(#old-flakes)" filter="url(#settled-snow)"/>';
		return glass + '<g mask="url(#bay-panes)">' + outside + '</g>' + snowfall("bay-window") +
			'<image href="photos/layers/bay-lantern.webp" x="165.55" y="624.55" width="131.10" height="231.46" preserveAspectRatio="none"/>';
	}

	// Resample the flame and the glass immediately behind it about the wick.
	// Including that glass lets a leaning or shortening flame uncover its old tip.
	function candle(url, x, y, height) {
		var phase = ' begin="-' + (x % 17 * .13).toFixed(2) + 's"';
		var image = '<g transform="translate(' + x + ' ' + y + ')"><g>' +
			'<animateTransform attributeName="transform" type="skewX" values="-3;8;3;-9;-1;5;-3" dur="1.73s"' + phase + ' repeatCount="indefinite"/><g>' +
			'<animateTransform attributeName="transform" type="scale" values=".92 1.07;1.14 .76;.89 1.12;1.02 .92;.95 1.05;1.1 .83;.92 1.07" dur="1.21s"' + phase + ' repeatCount="indefinite"/>' +
			'<image href="' + url + '" x="' + -x + '" y="' + -y + '" width="1600" height="900" preserveAspectRatio="none"/></g></g></g>';
		return softPatch("wick-" + x, x, y - height * .53, height * .65, height * 1.08, 0, image);
	}

	function candlelight(x, y, rx, ry, peak) {
		var id = "cast-" + x + "-" + y;
		return '<defs><radialGradient id="' + id + '"><stop stop-color="#ffcb76"><animate attributeName="stop-color" values="#ffdc8f;#713619;#ffe4a2;#cd853f;#ffce77;#915025;#ffdc8f" dur="1.21s" begin="-' +
			(x % 17 * .13).toFixed(2) + 's" repeatCount="indefinite"/></stop><stop offset="1" stop-color="#ffa532" stop-opacity="0"/></radialGradient></defs>' +
			'<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + id + ')" opacity="' + peak + '"/>';
	}

	function screen(id, outline, x, y, w, h, color) {
		var band = id + "-band";
		return '<defs><linearGradient id="' + band + '" x2="0" y2="1"><stop stop-color="' + color + '" stop-opacity="0"/><stop offset=".65" stop-color="' + color + '" stop-opacity=".22"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
			clip(id, outline, '<path d="' + outline + '" fill="' + color + '"><animate attributeName="opacity" values=".015;.085;.025;.065;.015" dur="4.7s" repeatCount="indefinite"/></path>' +
				'<rect x="' + x + '" y="' + (y - h / 4) + '" width="' + w + '" height="' + h / 4 + '" fill="url(#' + band + ')"><animateTransform attributeName="transform" type="translate" from="0 0" to="0 ' + h * 1.25 + '" dur="5.4s" repeatCount="indefinite"/></rect>');
	}

	// Carry a seamless noise tile upward through the photographed tongues of fire.
	// The soft edge blends the moving tips into the firebox; the outline excludes the logs.
	function flame(url, outline, x, y, w, h, strength) {
		strength = strength || 17;
		var tile = Math.min(88, h);
		var bounds = ' x="' + x + '" y="' + y + '" width="' + w + '"';
		return '<defs><filter id="fire-edge"><feGaussianBlur stdDeviation="2.1"/></filter>' +
			'<mask id="fire-opening" maskUnits="userSpaceOnUse"' + bounds + ' height="' + h + '"><path d="' + outline + '" fill="white" filter="url(#fire-edge)"/></mask>' +
			'<filter id="flame-heat" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse"' + bounds + ' height="' + (h + tile) + '">' +
			'<feTurbulence type="fractalNoise" baseFrequency=".026 .016" numOctaves="2" stitchTiles="stitch" seed="8"' + bounds + ' height="' + tile + '"/>' +
			'<feTile' + bounds + ' height="' + (h + tile) + '"/><feOffset><animate data-over="tick" attributeName="dy" from="0" to="-' + tile + '" dur="1.04s" repeatCount="indefinite"/></feOffset>' +
			'<feComponentTransfer result="updraft"><feFuncR type="linear" slope=".56" intercept=".22"/></feComponentTransfer>' +
			'<feDisplacementMap in="SourceGraphic" in2="updraft" xChannelSelector="R" yChannelSelector="G" scale="' + strength + '">' +
			'<animate data-over="tick" attributeName="scale" values="' + strength + ';' + strength * .72 + ';' + strength * 1.28 + ';' + strength + '" dur="2.57s" repeatCount="indefinite"/></feDisplacementMap></filter></defs>' +
			'<g mask="url(#fire-opening)"><image href="' + url + '" width="1600" height="900" preserveAspectRatio="none" filter="url(#flame-heat)"/></g>';
	}

	var FIRESIDE_GLASS = "M746 9L875 41V140L746 118Z M746 125L875 148V242L746 233Z M746 243L875 251V383L746 388Z " +
		"M912 49L1046 78V163L912 144Z M912 152L1046 170V249L912 242Z M912 252L1046 258V302L1026 297 1000 303 998 383 912 383Z";
	SNOW_WINDOWS["fireside-holiday"] = {
		box: [744, 6, 304, 384],
		paint: function (g) {
			g.fillStyle = "#fff"; g.fill(new Path2D(FIRESIDE_GLASS), "evenodd");
			g.globalCompositeOperation = "destination-out"; g.lineWidth = 5; g.strokeStyle = "#000"; g.stroke(new Path2D("M756 9V389M821 23V386M958 55V383M1006 66V298"));
		}
	};
	function fireside(url) {
		var opening = "M239 518Q262 486 295 487L319 441 348 420 372 420 378 464Q411 456 428 481L464 500 470 563 451 565 442 549 414 549 418 539 381 525 373 549 361 522 290 550 276 556 272 575 250 589Z";
		var cast = firelight("photos/fireside-glow.webp", "#ffae54", 0, 340, 945, 560, [.025, .15, .07, .11, .035, .09, .025], 2.57);
		return snowfall("fireside-holiday") +
			flame(url, opening, 228, 414, 249, 185, 58) + cast +
			candle(url, 154, 179, 17) + candle(url, 636, 690, 28) + risingHeat(url, 770, 594, 43, 52, 24, 3.6);
	}

	// Two copies of the alpha image cross the opening with the same spacing at the loop boundary.
	function mist(outline, x, y, w, h, opacity, seconds) {
		var layer = '<image href="photos/layers/cloud-wisp.webp" width="' + w + '" height="' + h + '" preserveAspectRatio="none"';
		return clip("moving-mist", outline, '<g transform="translate(' + x + ' ' + y + ')" opacity="' + opacity + '"><g>' +
			layer + '/>' + layer + ' x="' + w + '"/><animateTransform attributeName="transform" type="translate" from="0 0" to="-' + w + ' 0" dur="' + seconds + 's" repeatCount="indefinite"/></g></g>');
	}

	// Feather motion into the photograph, with a fixed boundary at the edge of the light or vapor.
	// The clip round it keeps the browser from repainting the whole photograph when what is inside moves.
	function softPatch(id, cx, cy, rx, ry, angle, contents) {
		var w = angle ? Math.max(rx, ry) : rx, h = angle ? w : ry;
		return '<defs><radialGradient id="' + id + '-fade"><stop offset=".32" stop-color="white"/><stop offset=".78" stop-color="#777"/><stop offset="1" stop-color="black"/></radialGradient>' +
			'<mask id="' + id + '" maskUnits="userSpaceOnUse" x="' + (cx - w) + '" y="' + (cy - h) + '" width="' + w * 2 + '" height="' + h * 2 + '"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + angle + ' ' + cx + ' ' + cy + ')" fill="url(#' + id + '-fade)"/></mask></defs>' +
			'<clipPath id="' + id + '-box"><rect x="' + (cx - w) + '" y="' + (cy - h) + '" width="' + w * 2 + '" height="' + h * 2 + '"/></clipPath>' +
			'<g clip-path="url(#' + id + '-box)"><g mask="url(#' + id + ')">' + contents + '</g></g>';
	}

	function risingHeat(url, cx, cy, rx, ry, strength, seconds) {
		var x = cx - rx - 12, y = cy - ry - 12, w = rx * 2 + 24, h = ry * 2 + 24;
		return '<defs><filter id="rising-heat" filterUnits="userSpaceOnUse" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '">' +
			'<feTurbulence type="fractalNoise" baseFrequency=".022 .032" numOctaves="2" seed="5" result="eddies"/>' +
			'<feOffset in="eddies" result="drift"><animate data-over="tick" attributeName="dy" values="6;-6;6" dur="' + seconds + 's" repeatCount="indefinite"/></feOffset>' +
			'<feDisplacementMap in="SourceGraphic" in2="drift" xChannelSelector="R" yChannelSelector="G" scale="' + strength + '">' +
			'<animate data-over="tick" attributeName="scale" values="' + strength * .38 + ';' + strength + ';' + strength * .38 + '" dur="' + seconds * .73 + 's" repeatCount="indefinite"/></feDisplacementMap></filter></defs>' +
			softPatch("heat-plume", cx, cy, rx, ry, 0, '<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none" filter="url(#rising-heat)"/>');
	}

	function cupSteam(x, y, scale) {
		var vapor = '<image href="photos/layers/coffee-vapor.webp" x="-31" y="-111" width="68" height="128" preserveAspectRatio="none"/>';
		var wisps = "";
		// Expand each wisp from the surface. The next wisp is already rising as the last one dissolves.
		for (var i = 0; i < 3; i++) {
			var start = -i * 2.3;
			wisps += '<g transform="translate(' + (i * 4 - 4) + ' 0) skewX(' + (i * 4 - 5) + ') scale(' + (i === 1 ? -.9 : 1) + ' 1)"><g>' +
				'<animateTransform attributeName="transform" type="scale" from=".46 .22" to="1.22 1.24" begin="' + start + 's" dur="6.9s" repeatCount="indefinite"/>' +
				'<animate attributeName="opacity" values="0;.38;.24;0" keyTimes="0;.26;.62;1" begin="' + start + 's" dur="6.9s" repeatCount="indefinite"/>' +
				vapor + '</g></g>';
		}
		return '<g transform="translate(' + x + ' ' + y + ') scale(' + scale + ')">' + wisps + '</g>';
	}

	// Drifting dust, plankton or foreground stars. Their staggered fades hide the return to the start.
	function motes(outline, x, y, w, h, color, dx, dy, radius, count) {
		var dots = "";
		for (var i = 0; i < count; i++) {
			var duration = 9 + i % 7, start = -(i * 3.47);
			dots += '<circle cx="' + (x + (i * .618034 % 1) * w) + '" cy="' + (y + (i * .754878 % 1) * h) + '" r="' + radius * (.55 + i % 4 * .18) + '" fill="' + color + '">' +
				'<animate attributeName="opacity" values="0;.58;.46;0" dur="' + duration + 's" begin="' + start + 's" repeatCount="indefinite"/>' +
				'<animateTransform attributeName="transform" type="translate" from="0 0" to="' + dx + ' ' + dy + '" dur="' + duration + 's" begin="' + start + 's" repeatCount="indefinite"/></circle>';
		}
		return clip("drifting-points", outline, dots);
	}

	function crowdGlints() {
		var lights = "";
		for (var i = 0; i < 17; i++) {
			var x = 260 + (i * 197 % 1116), y = 334 + (i * 67 % 120);
			lights += '<circle cx="' + x + '" cy="' + y + '" r="2.1" fill="#fff7df"><animate attributeName="opacity" values="0;0;.82;0;0" keyTimes="0;.42;.435;.49;1" begin="-' + i * 1.43 + 's" dur="' + (7 + i % 6) + 's" repeatCount="indefinite"/></circle>';
		}
		return clip("grandstand", "M235 390L419 392 452 319 1195 319 1225 388 1410 391V456H235Z", lights);
	}

	// A slight movement of the photographed leaves or water inside the drawn outline.
	function breeze(url, outline, dx, dy, duration) {
		return clip("breeze", outline, '<g><animateTransform attributeName="transform" type="translate" values="0 0;' + dx + ' ' + dy + ';0 0;' + -dx + ' ' + -dy + ';0 0" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1;.45 0 .55 1" dur="' + duration + 's" repeatCount="indefinite"/>' +
			'<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none"/></g>');
	}

	// Only the photographed openings rotate. Perspective is applied around the fixed axle.
	function reel(id, cx, cy, rx, ry, seconds) {
		var ring = id + "-ring";
		return '<g transform="translate(' + cx + ' ' + cy + ') scale(' + rx + ' ' + ry + ')">' +
			'<defs><clipPath id="' + ring + '"><path clip-rule="evenodd" d="M-.98 0a.98 .98 0 1 0 1.96 0a.98 .98 0 1 0-1.96 0Z M-.33 0a.33 .29 0 1 0 .66 0a.33 .29 0 1 0-.66 0Z"/></clipPath></defs><g clip-path="url(#' + ring + ')"><g>' +
			'<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="' + seconds + 's" repeatCount="indefinite"/>' +
			'<image href="photos/layers/' + id + '-reel.webp" x="-1" y="-1" width="2" height="2" preserveAspectRatio="none"/></g></g></g>';
	}

	function passingFish() {
		var fish = "";
		for (var i = 0; i < 5; i++) {
			var seconds = 26 + i * 1.5;
			fish += '<g opacity=".48"><animateTransform attributeName="transform" type="translate" values="480 ' + (344 + i * 12) + ';770 ' + (312 + i * 14) + ';1090 ' + (331 + i * 11) + '" dur="' + seconds + 's" begin="-' + (2 + i * 1.73) + 's" repeatCount="indefinite"/>' +
				'<path d="M-10 0Q-2 -5 7 -1L13 -5 11 0 13 5 7 1Q-2 5 -10 0Z" transform="rotate(180) scale(' + (.55 + i % 3 * .17) + ')" fill="#184f5e"/></g>';
		}
		return clip("porthole", "M523 309a268 265 0 1 0 536 0a268 265 0 1 0 -536 0Z", fish);
	}

	var CHALET_GLASS = "M274 110L400 8V130Z M491 0H845V130L491 133Z M869 0H1230V129H869Z M1333 0H1351L1453 95 1333 119Z " +
		"M223 181L399 198V637L355 637 301 644 179 641V522L207 491 215 417 225 381 218 337 229 309 215 278Z " +
		"M492 203L1230 196V756H541L520 694Q511 686 492 694Z " +
		"M1336 190L1559 153V402Q1528 392 1514 430L1443 443 1468 477 1390 461 1445 510 1387 522 1440 545 1392 570 1413 603 1400 656 1401 752H1336Z";
	SNOW_WINDOWS["blue-mountain"] = {
		box: [178, 0, 1382, 757],
		paint: function (g) { g.fillStyle = "#fff"; g.fill(new Path2D(CHALET_GLASS), "evenodd"); }
	};

	SSO.photoRoomMotion = function () {
		return {
			"bay-window": snowyBay,
			"fireside-holiday": fireside,
			"blue-mountain": function (url) {
				return snowfall("blue-mountain") +
					flame(url, "M0 578L25 565 48 596 58 627 44 640 33 626 28 635 19 631 10 640 0 634Z", 0, 553, 66, 95, 30) +
					candle(url, 1478, 740, 26) + candlelight(1478, 757, 39, 52, .17);
			},
			"rainy-loft-office": function () {
				// Only decode the window crop. The matte puts the original frames, leaves and stems in front.
				return '<foreignObject width="432" height="650"><video xmlns="http://www.w3.org/1999/xhtml" muted="" loop="" playsinline="" ' +
					'style="display:block;width:100%;height:100%;-webkit-mask:url(photos/layers/rainy-loft-panes.png) center/100% 100% no-repeat;mask:url(photos/layers/rainy-loft-panes.png) center/100% 100% no-repeat" ' +
					'poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-scene-clip="photos/layers/rainy-loft-glass.mp4"></video></foreignObject>';
			},
			"basement-arcade": function () {
				return screen("left-crt", "M64 234L194 263 225 422 103 427Z", 60, 230, 168, 201, "#ab9aff") +
					screen("right-crt", "M307 286L373 301 399 427 339 420Z", 302, 280, 101, 155, "#f781c2");
			},
			"attic-reading-nook": function (url) {
				return flame(url, "M1370 500Q1389 468 1415 485L1417 563 1370 586Z M1434 527Q1441 481 1461 484Q1484 479 1493 515L1493 558 1470 551 1434 564Z", 1364, 472, 138, 126) +
					glow(1481, 688, 140, 37, "#ffaf62", .18, 3.2) + risingHeat(url, 187, 610, 32, 40, 18, 4.8);
			},
			"stadium-press-box": function () {
				return mist("M161 85H1535V254H161Z", 161, 90, 1390, 119, .19, 85) + crowdGlints();
			},
			"starship-lounge": function () {
				var windowGlass = "M454 109H1275Q1350 109 1366 178L1361 254Q1322 273 1317 329L1340 331 1310 392Q1288 443 1221 446H486Q404 446 389 369L359 209Q344 132 454 109Z M397 310L451 273Q450 241 480 231Q502 224 520 249L576 230 579 245 523 273Q521 300 492 305Q475 309 458 294L403 318Z";
				return motes(windowGlass, 350, 108, 1030, 349, "#d7ebff", -74, 12, 1.55, 64);
			},
			"walnut-office": function (url) {
				return breeze(url, "M1220 271Q1294 235 1360 192L1506 112 1526 134V445Q1460 484 1343 511L1269 473 1287 411Z", 2, -.9, 8.6) +
					glow(997, 261, 91, 92, "#ffe7a4", .15, 8.6);
			},
			"late-night-radio": function () {
				return glow(109, 549, 48, 32, "#ffc156", .48, 2.7) + glow(244, 529, 44, 32, "#ffb84c", .54, 2.3) +
					glow(333, 799, 20, 10, "#ff6620", .54, 1.7);
			},
			"retro-console-den": function () {
				return screen("den-crt", "M1248 191Q1333 170 1480 160Q1493 251 1479 378L1248 379Q1228 321 1248 191Z", 1226, 152, 278, 240, "#70a9ff");
			},
			"pool-table-garage": function (url) {
				return breeze(url, "M631 221L1052 218 1035 264Q933 309 871 347L767 327 670 357 611 309Z", 1.7, 1, 10) +
					glow(247, 475, 241, 53, "#ffe4ac", .13, 6.1);
			},
			"lakeside-cabin": function (url) {
				return breeze(url, "M0 429L418 421 417 455Q361 451 343 507L311 514 328 557 311 579 220 602Q176 566 133 573L101 557 34 562 41 536 0 534Z", 2.3, .7, 6.4);
			},
			"midnight-cafe": function () {
				return cupSteam(1380, 641, .93) + rain("M589 160H1026V441H589Z M1218 190L1485 202V453L1222 421Z", 588, 137, 911, 304);
			},
			"morning-cafe": function () {
				return cupSteam(254, 616, 1.65);
			},
			"esports-desk": function () {
				return screen("led-ribbon", "M493 154Q696 197 992 200L992 207Q710 205 493 163Z M1059 186L1437 177 1437 183 1060 193Z M318 472L604 465 601 474 318 481Z M967 462L1236 469 1234 476 969 469Z", 300, 149, 1250, 337, "#9affff");
			},
			"esports-presenter": function () {
				return glow(222, 226, 28, 7, "#9cefff", .28, 6.2) + glow(1392, 239, 34, 7, "#9cefff", .24, 7.6);
			},
			"drummers-stage": function (url) {
				return driftingPhoto(url, "violet-haze", 414, 232, 207, 72, 38, 9, 5, 14) +
					driftingPhoto(url, "amber-haze", 1267, 247, 192, 75, -49, -8, 6, 17);
			},
			"backstage-soundcheck": function (url) {
				return driftingPhoto(url, "wing-haze", 849, 263, 168, 118, 14, 11, -4, 19) +
					driftingPhoto(url, "blue-haze", 1081, 273, 107, 95, -18, -6, 4, 16);
			},
			"producer-studio": function () {
				return '<image href="photos/layers/reel-faces.webp" x="38" y="245" width="320" height="175"/>' +
					reel("supply", 120, 332, 83, 93, 8.4) + reel("takeup", 283, 335, 78, 91, 7.8);
			},
			"painters-loft": function (url) {
				return breeze(url, "M129 208Q172 142 226 167L319 190 346 252 303 305 276 378 208 351 183 285 127 287Z", 1.8, 1.2, 8.3) +
					motes("M37 24L340 0 1236 575 1160 667 529 614Z", 50, 27, 1170, 612, "#fff2cd", 18, 27, 1.9, 38);
			},
			"electronics-bench": function () {
				return screen("scope-face", "M1235 401L1370 407 1360 535 1228 530Z", 1225, 398, 149, 143, "#8fffc2");
			},
			"mechanics-garage": function () {
				return glow(1110, 131, 95, 55, "#ffce7e", .33, 4.7) + glow(1035, 690, 169, 44, "#ffc06e", .17, 4.7);
			},
			"candlelit-tavern": function (url) {
				return flame(url, "M254 593Q251 575 267 558Q278 576 271 593Z M306 637Q302 619 315 604Q326 623 320 637Z", 249, 551, 84, 93) +
					glow(280, 632, 88, 109, "#ffa14f", .29, 3.4) + glow(302, 747, 113, 37, "#ffba6e", .22, 3.4);
			},
			"copper-griffin": function (url, speed) {
				speed = speed || 1;
				return glow(1309, 492, 96, 112, "#ffa52e", .39, 3.7 / speed) +
					glow(814, 258, 32, 51, "#ffb54c", .39, 4.3 / speed) +
					glow(630, 728, 33, 142, "#f1a146", .16, 4.3 / speed);
			},
			"switchback-lookout": function (url, speed) {
				var birds = "";
				// Two distant raptors bank in the band of open sky above the ridge.
				for (var i = 0; i < 2; i++) {
					var duration = (32 + i * 8) / (speed || 1) + "s";
					birds += '<g><animateMotion path="M875 142 Q992 94 1089 135 T875 142Z" dur="' + duration + '" begin="-' + (i * 17) + 's" repeatCount="indefinite"/><g transform="scale(' + (i ? .65 : 1) + ')"><path d="M-12 -3Q-6 -3 0 .5Q5 -4 12 -5L7 -1 1 2 -1 2 -7 0Z" fill="#49594a"><animateTransform attributeName="transform" type="scale" values="1 1;.48 .6;1 1" dur="' + duration + '" repeatCount="indefinite"/></path></g></g>';
				}
				return birds;
			},
			"aftershift-garage": function (url, speed) {
				speed = speed || 1;
				// The lift and parked car break up the light from the open bay.
				return glow(1032, 106, 175, 85, "#ffb26c", .17, 16 / speed) +
					glow(953, 810, 65, 29, "#ffc480", .23, 16 / speed) +
					glow(1410, 581, 97, 4, "#ffe1ae", .28, 16 / speed);
			},
			"palm-run": function (url, speed) {
				speed = speed || 1;
				var drive = (17 / speed) + "s";
				var traffic = '<g opacity="0"><animate attributeName="opacity" values="0;.86;.8;0;0" keyTimes="0;.12;.56;.7;1" dur="' + drive + '" repeatCount="indefinite"/>' +
					'<animateMotion path="M696 750 Q462 785 312 816 T-18 885" keyPoints="0;.34;1;1" keyTimes="0;.4;.7;1" calcMode="linear" dur="' + drive + '" repeatCount="indefinite"/>' +
					'<path d="M-6 0h3m4 0h3" stroke="#ffd8a2" stroke-width="2.4" stroke-linecap="round"/><ellipse cy="4.5" rx="7" ry="1.4" fill="#ffbe83" opacity=".52"/></g>';
				return traffic + glow(1497, 100, 52, 46, "#ff7359", .55, 5.6 / speed) +
					glow(1006, 645, 55, 12, "#44f1dc", .46, 8 / speed);
			},
			"emerald-fanlight": function (url, speed) {
				speed = speed || 1;
				return glow(1181, 311, 245, 98, "#ffca73", .28, 9 / speed) +
					glow(797, 383, 35, 65, "#ffd38c", .38, 7.3 / speed) +
					glow(1560, 372, 33, 62, "#ffe29a", .36, 8.1 / speed);
			},
			"moonvault": function (url, speed) {
				speed = speed || 1;
				var light = glow(1294, 302, 44, 47, "#a7ffff", .36, 8.8 / speed);
				// Anchor the glints to stars already in the sky.
				[[463,66], [816,42], [730,159], [688,86], [916,33], [589,38]].forEach(function (star, i) {
					light += '<g transform="translate(' + star.join(" ") + ')"><path d="M0 -4L.75 -.8 3.4 0 .75 .7 0 4.2 -.7 .7 -3.4 0 -.7 -.8Z" fill="#e7eaff">' +
						'<animate attributeName="opacity" values=".04;.85;.12;.04" keyTimes="0;.35;.58;1" dur="' + (5.3 + i * .73) / speed + 's" begin="-' + i * 1.2 + 's" repeatCount="indefinite"/></path></g>';
				});
				return light;
			},
			"wizards-study": function () {
				return mist("M1427 336a82 74 0 1 0 164 0a82 74 0 1 0 -164 0Z", 1424, 275, 173, 116, .4, 18) +
					glow(1506, 340, 112, 102, "#8ad5ff", .33, 6.4);
			},
			"underwater-station": function (url) {
				return passingFish() + breeze(url, "M509 674Q792 642 1121 689L1050 719Q845 697 545 723Z", 3.1, 1.2, 9.8);
			},
			"blue-hour-rooftop": function (url) {
				return driftingPhoto(url, "open-sky", 818, 259, 388, 193, 0, 16, -1.5, 68) +
					glow(324, 601, 22, 31, "#ffd698", .3, 4.9);
			},
			"lakeside-campfire": function (url) {
				var tongues = "M170 724Q197 681 204 653L213 607 236 617 246 566 259 548 277 548 286 576 307 568 320 600 309 627 328 647 330 672 351 700 340 708 302 688 289 689 285 698 276 688 245 697 207 715Z";
				return flame(url, tongues, 160, 535, 206, 200, 66) +
					motes("M155 696L177 491 380 391 413 681Z", 198, 624, 142, 74, "#ffb65d", 27, -134, 1.8, 14) +
					glow(271, 747, 234, 64, "#ffa35b", .24, 2.5);
			},
			"storm-porch": function (url) {
				var outdoors = "M307 490Q364 403 467 372L553 248 714 178 754 93 1392 129 1390 453 1320 451 1306 548 1223 543 1212 575 1287 598 1191 708 309 735Z";
				return rain(outdoors, 290, 72, 1095, 669) +
					breeze(url, "M335 173Q430 57 518 67L686 93 653 171 600 198 583 281 473 251 432 316 346 333Z", 2.4, 1.5, 7.3);
			}
		};
	};
})();
