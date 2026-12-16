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
	// Use the glow recorded with the flames to light the stone and nearby objects.
	// Cut the old flame silhouettes out of the matte inside the firebox.
	function firesideLight(host, mark) {
		var matte = new Image(), mask, g, box = [0, 340, 945, 560], scale = .4;
		var layer = overPicture(host, mark, box, scale, function () {
			g = layer.canvas.getContext("2d");
		});
		layer.canvas.style.mixBlendMode = "screen";
		layer.canvas.style.opacity = ".38";
		layer.fit();
		matte.onload = function () {
			mask = SSO.kit.bake(box[2] * scale, box[3] * scale, function (d) {
				d.scale(scale, scale);
				d.translate(-box[0], -box[1]);
				d.drawImage(matte, 0, 0, 1600, 900);
				d.clearRect(230, 415, 278, 209);
			});
		};
		matte.src = "photos/fireside-glow.webp";
		return {
			stop: layer.stop,
			frame: function (video) {
				if (!mask || !g) { return; }
				var w = g.canvas.width, h = g.canvas.height;
				g.globalCompositeOperation = "copy";
				g.drawImage(video, 672, 39, 16, 12, 0, 0, w, h);
				g.globalCompositeOperation = "destination-in";
				g.drawImage(mask, 0, 0, w, h);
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
	SSO.photoRoomLayers = function (host, config) {
		var layers = [], raf = 0, last = 0, shown = true, offShown = null;
		var room = config && rooms[config.scene || config.backdrop], speed = room ? config.speed || 1 : 1;
		var height = room && config.fireheight != null ? Number(config.fireheight) : 1;
		Array.prototype.forEach.call(host.querySelectorAll("[data-over]"), function (mark) {
			var kind = mark.getAttribute("data-over"), layer = null;
			if (room && ((kind === "snow" && config.snow === false) || (kind === "hearth" && height === 0) ||
				(kind === "bulbs" && config.treelights === "steady"))) { return; }
			if (kind === "tick") { layer = tickLayer(mark); }
			else if (kind === "hearth") { layer = hearthLayer(host, mark, speed, height); }
			else if (kind === "bulbs") { layer = bulbLayer(host, mark, config && config.treelights); }
			else if (mark.getScreenCTM) { layer = kind === "snow" ? snowLayer(host, mark) : kind === "drift" ? driftLayer(host, mark) : null; }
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
			for (var i = 0; i < layers.length; i++) { layers[i].frame(now / 1000 * speed); }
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
	// Unlike the other hearths, this photo already has flames. Use the brickwork
	// at the right of the opening behind the moving fire, down to the log edges.
	var firesideHearth = {
		fire: [312, 565, 169, 154], side: [372, 571, 144, 167], gap: [376, 562, 72, 118],
		front: [349, 585, 111, 93], strength: .68, speed: 1.08,
		coals: [[285,603], [315,599], [348,596], [381,594], [410,588]],
		logs: "M238 423L486 416V569L447 573Q451 544 433 547L432 535 381 522 380 551 371 554Q368 531 362 520L310 543 276 551Q270 553 278 567L261 580 241 581Z"
	};
	function fireside(url) {
		var brick = '<defs><filter id="brick-edge"><feGaussianBlur stdDeviation="1.5"/></filter>' +
			'<radialGradient id="brick-shade" cx=".44" cy=".89" r=".79"><stop stop-color="#ffce54"/><stop offset=".36" stop-color="#ff830d"/><stop offset=".72" stop-color="#802500"/><stop offset="1" stop-color="#320c00"/></radialGradient>' +
			'<linearGradient id="brick-fade"><stop stop-color="black"/><stop offset=".20" stop-color="white"/><stop offset=".73" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>' +
			'<mask id="brick-mask" maskUnits="userSpaceOnUse" x="230" y="415" width="260" height="170">' +
			'<path d="' + firesideHearth.logs + '" fill="url(#brick-fade)" filter="url(#brick-edge)"/></mask></defs>' +
			'<g data-over="hearth" data-scene="fireside-holiday" mask="url(#brick-mask)">' +
			'<rect x="234" y="414" width="260" height="170" fill="url(#brick-shade)"/>' +
			'<svg x="234" y="414" width="260" height="170" viewBox="425 421 78 68" preserveAspectRatio="none" opacity=".19">' +
			'<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none"/></svg></g>';
		return snowfall("fireside-holiday") + brick +
			'<defs><filter id="wick-soft" x="-80%" y="-40%" width="260%" height="180%"><feGaussianBlur stdDeviation="1.05"/></filter></defs>' +
			firesideCandle(154.5, 179, 17) + firesideCandle(568, 621, 16) + firesideCandle(635.5, 691, 31) +
			risingHeat(url, 770, 594, 43, 52, 24, 3.6);
	}

	// The glass rims cross the flames. Leave the glass still and bend just the
	// burning tip, with a separate rhythm for the light cast by each candle.
	function firesideCandle(x, y, height) {
		var phase = ' begin="-' + (x % 11 * .19).toFixed(2) + 's"';
		var scale = height / 24;
		return '<g transform="translate(' + x + ' ' + y + ') scale(' + Math.sqrt(scale) + ' ' + scale + ')">' +
			'<path d="M-4 -3Q-6 -11 0 -25Q6 -11 4 -3Z" fill="#ffb342" filter="url(#wick-soft)"/>' +
			'<g><animateTransform attributeName="transform" type="skewX" values="1;4;2;3;-6;-2;-3;2;0;1" dur="' + (1.9 + x % 5 * .17) + 's"' + phase + ' repeatCount="indefinite"/>' +
			'<g><animateTransform attributeName="transform" type="scale" values="1 1;.95 1.1;1 1.04;1.12 .82;1 1;.97 1.06;1.02 .93;1 1" dur="' + (1.32 + x % 7 * .09) + 's"' + phase + ' repeatCount="indefinite"/>' +
			'<path d="M0 0C-7 -2 -3 -16 0 -24C.5 -17 8 -4 0 0Z" fill="#fffff5" stroke="#fff5c7" stroke-width="1.5" filter="url(#wick-soft)"/></g></g></g>' +
			candlelight(x, y - height * .45, height * 1.3, height * 1.5, .16);
	}

	// A few cinders carried up from different gaps, cooling before they reach the lintel.
	function firesideSparks(g, ember, t) {
		for (var i = 0; i < 8; i++) {
			var age = (t + i * 1.83) % (2.7 + i * .37);
			if (age >= 1) { continue; }
			var x = 284 + (i * 53 % 141) + age * (13 * Math.sin(t * 5 + i) + 8 * Math.sin(t * 9));
			var y = 547 - age * (83 + i % 4 * 10);
			g.globalAlpha = .85 * Math.sin(age * Math.PI);
			g.drawImage(ember, x - 3, y - 5, 6, 10);
		}
		g.globalAlpha = 1;
	}

	// Christmas rooms. The log silhouettes, window glass and bulbs are measured
	// in the 1672 x 941 originals. Flame rectangles use bottom center, width and height.
	// A third value of 1 on a bulb marks a blinking light.
	var rooms = {
		"yule-lodge": {
			fire: [199, 658, 205, 208], side: [258, 683, 143, 168], gap: [189, 674, 76, 115],
			front: [228, 679, 84, 111], strength: .64,
			start: 0, speed: 1.21,
			coals: [[269,705], [237,716], [169,724], [202,722]],
			logs: "M91 473H390V709L316 688 312 644 296 641 277 644 248 638 223 636 206 634 179 629 164 627 158 638 155 656 120 657 96 677Z",
			tree: [1220, 0, 452, 730],
			lights: [
				[1527,234], [1443,527], [1620,378,1], [1408,431], [1399,665,1], [1579,467,1], [1509,579,1], [1328,619,1],
				[1559,638,1], [1558,145,1], [1343,476], [1409,275,1], [1281,666], [1603,259], [1614,597,1], [1453,353],
				[1494,484,1], [1529,43], [1440,168,1], [1500,111,1], [1550,298,1], [1496,662,1], [1379,568,1], [1644,485,1]
			],
			windowBox: [565, 150, 643, 408],
			panes: "M568 158H627V232H568Z M633 158H692V232H633Z M729 158H780V232H729Z M785 158H830V232H785Z " +
				"M837 158H881V232H837Z M888 158H933V232H888Z M940 158H983V232H940Z M990 158H1040V232H990Z M1078 158H1135V232H1078Z M1142 158H1200V232H1142Z " +
				"M568 251H626V369H568Z M633 251H692V369H633Z M568 376H626V477L568 482Z M633 376H692V501L642 493 633 477Z " +
				"M731 251H1040V554H731Z M1078 251H1135V369H1078Z M1143 251H1200V369H1143Z M1078 376H1135V476H1078Z M1143 376H1200V476H1143Z M1078 484H1135V542L1128 553H1078Z M1143 484H1200V498L1151 490 1143 505Z"
		},
		"peppermint-morning": {
			fire: [1457, 633, 192, 182], side: [1433, 626, 186, 176], gap: [1487, 629, 96, 134],
			front: [1437, 638, 95, 134], strength: .88,
			start: 3.6, flip: true, swap: true,
			coals: [[1405,635], [1436,628], [1370,644], [1542,644], [1505,647], [1470,628], [1454,647]],
			logs: "M1314 467H1350V407H1622V641L1545 619 1530 583 1512 582 1494 586 1476 589 1450 594 1430 596 1407 602 1398 601 1366 610 1354 628 1314 632Z",
			tree: [0, 0, 397, 728],
			lights: [
				[98,52], [176,72], [106,646,1], [136,534,1], [18,288,1], [56,534,1], [84,362,1], [86,458,1],
				[271,569,1], [21,633,1], [80,168,1], [235,490,1], [168,595,1], [106,259,1], [176,369,1], [46,226,1],
				[324,663,1]
			],
			windowBox: [243, 0, 266, 430],
			panes: "M257 0H381V93H257Z M401 0H502V94H401Z M271 133H381V224H305L279 188 304 182 307 146 271 153Z " +
				"M401 133H502V224H401Z M315 234H381V272L355 255 307 277Z M401 234H502V311L462 297 442 274 417 279Z"
		},
		"noel-library": {
			fire: [250, 718, 195, 207], side: [278, 716, 209, 186], gap: [214, 707, 91, 137],
			front: [296, 741, 95, 143], strength: .97,
			start: 6.1, swap: true,
			coals: [[247,735], [329,736], [216,747], [286,728], [264,754]],
			logs: "M120 547Q128 439 263 441Q410 440 418 551V747L368 717 354 698 324 690 302 684 280 679 262 669 252 675 247 687 220 681 197 674 176 671 169 692 145 696 120 716Z",
			tree: [1110, 0, 508, 817],
			lights: [
				[1375,153], [1325,547], [1356,692], [1306,476], [1318,255], [1235,648], [1470,590], [1467,245],
				[1394,53], [1235,484], [1382,450], [1337,335], [1403,574], [1327,615], [1272,409], [1163,617],
				[1536,427], [1267,328], [1549,318], [1297,158], [1290,713], [1543,564], [1170,512], [1162,683]
			]
		},
		"city-christmas": {
			fire: [1516, 619, 210, 191], side: [1494, 626, 185, 166], gap: [1530, 637, 105, 155],
			front: [1472, 616, 95, 126], strength: .94,
			start: 10.1, flip: true,
			coals: [[1503,630], [1537,629], [1568,639], [1461,636], [1423,629]],
			logs: "M1334 430H1656V642L1609 616 1582 600 1556 593 1549 569 1533 570 1516 578 1480 569 1473 581 1432 579 1428 595 1396 601 1385 630 1334 643Z",
			tree: [0, 0, 522, 665],
			lights: [
				[134,480], [401,363,1], [428,567], [33,416,1], [412,492,1], [478,518,1], [176,221], [296,369],
				[156,407,1], [268,480], [277,571], [104,347,1], [175,105,1], [311,111,1], [237,191], [106,235,1],
				[192,296], [276,36,1], [319,242], [27,329,1], [361,415,1], [340,180], [356,561,1]
			],
			windowBox: [540, 0, 528, 654],
			panes: "M549 0H652V649H560L545 598Z M682 0H981V650H682Z M1010 0H1064L1046 649H1010Z"
		}
	};
	SSO.christmasRooms = Object.keys(rooms);
	SSO.blurPhotoRoom = function (host, blur) {
		// Give the blur an overscan margin without moving the caption or OBS scale.
		host.style.filter = "blur(" + blur / 10 + "vmin)";
		host.style.transform = "scale(" + (1 + blur * .006) + ")";
	};
	function christmasRoom(name) {
		var room = rooms[name];
		if (room.panes) {
			SNOW_WINDOWS[name] = {
				box: room.windowBox,
				paint: function (g) {
					g.fillStyle = name === "city-christmas" ? "rgba(255,255,255,.38)" : "rgba(255,255,255,.66)";
					g.fill(new Path2D(room.panes));
				}
			};
		}
		return function () {
			return '<g transform="scale(' + (1600 / 1672) + ' ' + (900 / 941) + ')">' + (room.panes ? snowfall(name) : "") +
				'<g data-over="hearth" data-scene="' + name + '"></g><g data-over="bulbs" data-scene="' + name + '"></g></g>';
		};
	}

	function bulbLayer(host, mark, mode) {
		var name = mark.getAttribute("data-scene"), room = rooms[name], box = room.tree, g;
		var layer = overPicture(host, mark, box, .8, function (s) {
			g = layer.canvas.getContext("2d");
			g.setTransform(s, 0, 0, s, -box[0] * s, -box[1] * s);
		});
		layer.fit();
		var halo = SSO.kit.glow("#ffc275", 96, .16), random = SSO.seeded(name);
		// Hide the illuminated center of a photographed bulb when its strand switches off.
		var dim = SSO.kit.bake(64, 64, function (d) {
			var shade = d.createRadialGradient(32, 32, 0, 32, 32, 32);
			shade.addColorStop(0, "rgba(45,32,13,.91)");
			shade.addColorStop(.27, "rgba(43,28,9,.84)");
			shade.addColorStop(.55, "rgba(35,23,8,.37)");
			shade.addColorStop(1, "rgba(33,22,9,0)");
			d.fillStyle = shade; d.fillRect(0, 0, 64, 64);
		});
		var bulbs = room.lights.map(function (p, index) {
			return {
				x: p[0], y: p[1], r: 22 + random() * 9, phase: random() * 6.28, rate: 1.15 + random() * 1.12,
				blink: mode === "blink" ? index % 3 !== 0 : mode !== "twinkle" && p[2] === 1
			};
		});
		return {
			node: layer.canvas, stop: layer.stop,
			frame: function (t) {
				if (!g) { return; }
				g.clearRect(box[0], box[1], box[2] + 2, box[3] + 2);
				bulbs.forEach(function (b) {
					var pulse = .5 + .5 * Math.cos(t * b.rate + b.phase + .63 * Math.sin(t * .67 + b.phase));
					var r = b.r * (.77 + .23 * pulse);
					g.globalAlpha = .03 + .8 * pulse * pulse * pulse;
					if (b.blink) {
						var phase = (t + b.phase) % (b.rate * 2.1);
						var off = Math.max(0, Math.min(1, phase / .12, (.94 - phase) / .17));
						if (off) {
							g.globalAlpha = off;
							g.drawImage(dim, b.x - 16, b.y - 16, 32, 32);
						}
						g.globalAlpha = (1 - off) * (.69 + .29 * pulse);
						r *= 1.18;
					}
					g.drawImage(halo, b.x - r, b.y - r, 2 * r, 2 * r);
				});
			}
		};
	}

	// One silent loop holds the two rear flames and two smaller flames for the
	// gaps in the logs. The glow for the wood and brick sits above the small flames.
	// Adapted from Pixabay footage on Pexels
	// https://www.pexels.com/video/campfire-at-night-855587/
	// https://www.pexels.com/video/fireplace-855381/
	function hearthLayer(host, mark, speed, height) {
		var name = mark.getAttribute("data-scene");
		var room = name === "fireside-holiday" ? firesideHearth : rooms[name], fire = room.fire, front = room.front;
		var cx = fire[0], base = fire[1];
		var x = Math.max(0, cx - 270), y = base - Math.ceil(Math.max(218, fire[3] * Math.max(1, height) + 40));
		var box = [x, y, Math.min(1672 - x, cx + 270 - x), Math.min(941 - y, base + 192 - y)], g;
		var layer = overPicture(host, mark, box, 1.25, function (s) {
			g = layer.canvas.getContext("2d");
			g.setTransform(s, 0, 0, s, -x * s, -y * s);
		});
		layer.canvas.style.mixBlendMode = "screen";
		layer.fit();
		var behindLogs = SSO.kit.bake(box[2], box[3], function (d) {
			d.translate(-x, -y);
			d.filter = "blur(1.4px)";
			d.fill(new Path2D(room.logs));
		});
		var ember = SSO.kit.glow("#ff6419", 64, .18);
		var light = room === firesideHearth ? firesideLight(host, mark) : null;
		// Keep the original fire visible until the first decoded frame is ready.
		if (light) {
			mark.style.opacity = layer.canvas.style.opacity = "0";
			mark.style.transition = layer.canvas.style.transition = "opacity .3s";
		}
		var video = document.createElement("video"), visible = true;
		video.defaultPlaybackRate = (room.speed || 1) * speed;
		video.loop = true; video.muted = true; video.playsInline = true;
		function sync() {
			if (!visible || document.hidden) { video.pause(); return; }
			if (video.hasAttribute("src")) {
				var play = video.play();
				if (play) { play.catch(function () {}); }
			}
		}
		if (room.start) { video.onloadedmetadata = function () { video.currentTime = room.start; }; }
		var release = window.loadSceneClip(video, "photos/layers/log-fire.mp4", sync);
		document.addEventListener("visibilitychange", sync);
		var off = SSO.obs.on("obsSourceVisibleChanged", function (d) { visible = d.visible !== false; sync(); });
		function stop() {
			layer.stop();
			if (light) { light.stop(); }
			off(); document.removeEventListener("visibilitychange", sync);
			video.onloadedmetadata = null;
			video.pause(); release(); video.removeAttribute("src"); video.load();
		}
		function flame(rect, sx, sy, sw, sh, mirror, opacity) {
			g.save();
			g.translate(rect[0], rect[1]);
			if (mirror) { g.scale(-1, 1); }
			g.globalAlpha = opacity;
			var h = rect[3] * height;
			g.drawImage(video, sx, sy, sw, sh, -rect[2] / 2, -h, rect[2], h);
			g.restore();
		}
		return {
			node: layer.canvas, stop: stop,
			frame: function (t) {
				if (!g || video.readyState < 2 || video.seeking) { return; }
				g.clearRect(x, y, box[2] + 2, box[3] + 2);
				g.globalCompositeOperation = "screen";
				flame(fire, room.swap ? 256 : 0, 0, 256, 288, room.flip, room.swap ? .85 : .97);
				flame(room.side, room.swap ? 0 : 256, 0, 256, 288, !room.flip, room.swap ? .9 : .77);
				if (light) {
					if (mark.style.opacity === "0") { mark.style.opacity = layer.canvas.style.opacity = "1"; }
					light.frame(video);
					firesideSparks(g, ember, t);
				}
				g.globalCompositeOperation = "destination-in";
				g.drawImage(behindLogs, x, y);
				g.globalCompositeOperation = "screen";
				flame(room.gap, 512, 96, 96, 192, room.flip, .95);
				flame(front, 608, 96, 144, 192, !room.flip, room.strength);
				g.globalAlpha = .4;
				g.drawImage(video, 608, 0, 144, 96, front[0] - 104, front[1] - 79, 208, 94);
				g.globalAlpha = .58;
				g.drawImage(video, 512, 0, 96, 96, cx - 253, base - 218, 506, 389);
				for (var i = 0; i < room.coals.length; i++) {
					var p = room.coals[i];
					g.globalAlpha = .28 + .23 * Math.sin(t * (1.7 + i * .45) + p[0]);
					g.drawImage(ember, p[0] - 19, p[1] - 10, 38, 20);
				}
				g.globalAlpha = 1;
			}
		};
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
			"yule-lodge": christmasRoom("yule-lodge"),
			"peppermint-morning": christmasRoom("peppermint-morning"),
			"noel-library": christmasRoom("noel-library"),
			"city-christmas": christmasRoom("city-christmas"),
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
