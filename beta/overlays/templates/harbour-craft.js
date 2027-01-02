/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Solid silhouettes for the ferry crossing and orbital dock. Each face turns with the hull. */
(function () {
	"use strict";
	var cache = {};
	function model(kind) {
		if (cache[kind]) return cache[kind];
		var faces = [],
			pilot = kind === "pilot",
			cargo = kind === "cargo";
		function face(color, points) {
			var x = 0,
				y = 0,
				z = 0;
			points.forEach(function (p) {
				x += p[0];
				y += p[1];
				z += p[2];
			});
			faces.push({
				color: color,
				points: points,
				center: [x / points.length, y / points.length, z / points.length]
			});
		}
		function box(x, y, z, l, h, w, side, end, top) {
			var a = x - l / 2,
				b = x + l / 2,
				c = z - w / 2,
				d = z + w / 2,
				t = y + h;
			face(side, [
				[a, y, c],
				[b, y, c],
				[b, t, c],
				[a, t, c]
			]);
			face(side, [
				[a, y, d],
				[b, y, d],
				[b, t, d],
				[a, t, d]
			]);
			face(end, [
				[a, y, c],
				[a, y, d],
				[a, t, d],
				[a, t, c]
			]);
			face(end, [
				[b, y, c],
				[b, y, d],
				[b, t, d],
				[b, t, c]
			]);
			face(top, [
				[a, t, c],
				[b, t, c],
				[b, t, d],
				[a, t, d]
			]);
		}
		if (kind === "ferry" || pilot) {
			var stations = [
				[-39, 6.7, 7],
				[-33, 8.5, 7],
				[-15, 8.8, 7],
				[16, 8.4, 7],
				[29, 6.5, 8],
				[39, 0.15, 10]
			];
			for (var i = 1; i < stations.length; i++) {
				var a = stations[i - 1],
					b = stations[i];
				[-1, 1].forEach(function (s) {
					face(pilot ? "#a64a27" : "#213642", [
						[a[0], 0, a[1] * 0.84 * s],
						[b[0], 0, b[1] * 0.84 * s],
						[b[0], b[2], b[1] * s],
						[a[0], a[2], a[1] * s]
					]);
					face("#bba794", [
						[a[0], a[2] - 1, a[1] * s],
						[b[0], b[2] - 1, b[1] * s],
						[b[0], b[2], b[1] * s],
						[a[0], a[2], a[1] * s]
					]);
				});
				face("#697674", [
					[a[0], a[2], -a[1]],
					[b[0], b[2], -b[1]],
					[b[0], b[2], b[1]],
					[a[0], a[2], a[1]]
				]);
			}
			face("#34434a", [
				[-39, 0, -5.6],
				[-39, 0, 5.6],
				[-39, 7, 6.7],
				[-39, 7, -6.7]
			]);
			function deckhouse(start, end, width, y, top, bridge) {
				// Narrow the roof and rake the windscreen back from the bow.
				var upper = end - 2.5,
					lo = width,
					hi = width - 0.85,
					sill = y + 2,
					lintel = top - 0.95;
				[-1, 1].forEach(function (s) {
					var side = s * lo,
						cap = s * hi,
						glass = s * (lo + 0.08);
					face("#bdb6a4", [
						[start, y, side],
						[end, y, side],
						[upper, top, cap],
						[start + 1, top, cap]
					]);
					var count = Math.max(2, Math.round((end - start - 4) / 5.7)),
						space = (upper - start - 3) / count;
					for (var i = 0; i < count; i++) {
						var a = start + 2 + i * space,
							b = a + space - 1;
						face(bridge ? "#3b5260" : i % 4 === 1 ? "#655a48" : "#d9a765", [
							[a, sill, glass],
							[b, sill, glass],
							[b - 0.5, lintel, cap + s * 0.38],
							[a + 0.25, lintel, cap + s * 0.38]
						]);
						var faceZ = glass + 0.075 * s;
						var mid = (a + b) / 2;
						// A dark seat and a passenger interrupt the lit interior behind each pane.
						if (!bridge && i % 3 !== 1) {
							face("#85705a", [
								[mid - 1, sill, faceZ],
								[mid + 1, sill, faceZ],
								[mid + 0.7, sill + 2.4, faceZ],
								[mid - 0.7, sill + 2.4, faceZ]
							]);
							face("#60564a", [
								[mid - 0.44, sill + 2.3, faceZ],
								[mid + 0.44, sill + 2.3, faceZ],
								[mid + 0.35, sill + 3.1, faceZ],
								[mid - 0.35, sill + 3.1, faceZ]
							]);
						}
						face("#697576", [
							[a + 0.45, lintel - 0.65, faceZ],
							[b - 0.6, lintel - 0.65, faceZ],
							[b - 0.55, lintel - 0.15, faceZ],
							[a + 0.4, lintel - 0.15, faceZ]
						]);
						face("#4f5e60", [
							[a, sill, glass],
							[b, sill, glass],
							[b, sill + 0.6, glass],
							[a, sill + 0.6, glass]
						]);
					}
				});
				face("#a6a491", [
					[end, y, -lo],
					[end, y, lo],
					[upper, top, hi],
					[upper, top, -hi]
				]);
				face("#aaa797", [
					[start, y, lo],
					[start, y, -lo],
					[start + 1, top, -hi],
					[start + 1, top, hi]
				]);
				[-1, 1].forEach(function (s) {
					face("#344956", [
						[end - 0.55, sill, s * 0.45],
						[end - 0.55, sill, s * (lo - 1)],
						[upper + 0.38, lintel, s * (hi - 1)],
						[upper + 0.38, lintel, s * 0.45]
					]);
					face("#59625f", [
						[start + 0.13, sill, s * 1.1],
						[start + 0.13, sill, s * (lo - 1.25)],
						[start + 0.78, lintel, s * (hi - 1.25)],
						[start + 0.78, lintel, s * 1.1]
					]);
				});
				box(
					(upper + start) / 2,
					top,
					0,
					upper - start + 3,
					0.75,
					width * 2 + 1,
					"#677579",
					"#6f7d7d",
					"#bac2b3"
				);
			}
			var end = pilot ? 15 : 23,
				start = pilot ? -12 : -29;
			deckhouse(start, end, 6.8, 7.3, 15.7, false);
			deckhouse(pilot ? -2 : 0, pilot ? 13 : 16, 5.5, 16.4, 21, true);
			// Roof vents, life-raft canisters and twin exhaust stacks.
			for (var j = 0; j < (pilot ? 2 : 4); j++) {
				var vx = start + 3 + j * 4;
				box(vx, 16.5, 0, 2, 1.1, 3.6, "#59625b", "#495554", "#849084");
			}
			for (var s = -1; s <= 1; s += 2) {
				// Life rings hang outside the passenger deck, with pale straps over the orange cover.
				var ringX = pilot ? -8 : -20,
					ringY = 11.4,
					ringZ = s * 7.4;
				for (var arc = 0; arc < 12; arc++) {
					var a0 = (2 * Math.PI * arc) / 12,
						a1 = (2 * Math.PI * (arc + 1)) / 12;
					face(arc % 3 ? "#b05c38" : "#e2d3af", [
						[ringX + 1.58 * Math.cos(a0), ringY + 1.58 * Math.sin(a0), ringZ],
						[ringX + 1.58 * Math.cos(a1), ringY + 1.58 * Math.sin(a1), ringZ],
						[ringX + 0.93 * Math.cos(a1), ringY + 0.93 * Math.sin(a1), ringZ],
						[ringX + 0.93 * Math.cos(a0), ringY + 0.93 * Math.sin(a0), ringZ]
					]);
				}
				box(12, 19.9, 5.8 * s, 0.85, 0.65, 0.8, s < 0 ? "#a74232" : "#54947d", "#9b9f88", "#d1c7a0");
				box(-8, 16.4, 4.2 * s, 7, 1.8, 2.4, "#c6c3aa", "#80887c", "#d3d3bd");
				box(-10, 16.4, 1.8 * s, 2.2, 4.6, 1.8, "#806756", "#57564d", "#363c3c");
				for (var j = 0; j < 6; j++) {
					var bx = -27 + j * 9;
					box(bx, 3.5, s * 8.45, 1.2, 3.5, 1.3, "#252c2e", "#475050", "#4a5353");
				}
				for (var j = 0; j < 4; j++)
					box(-37 + j * 2, 7.1, 5.3 * s, 0.32, 2.9, 0.32, "#a9a89b", "#989e90", "#c3c3ad");
				box(-34, 10, 5.3 * s, 7, 0.32, 0.32, "#b6b7a6", "#b0b1a1", "#cbcab7");
				for (var j = 0; j < 3; j++)
					box(23 + j * 3, 7.9, (6 - j * 0.8) * s, 0.32, 2.5, 0.32, "#9ea9a2", "#909c9b", "#c3c3ad");
			}
			box(4, 21.8, 0, 0.65, 6.4, 0.65, "#a2a7a1", "#849391", "#d6d2bb");
			box(5, 27, 0, 4, 0.64, 0.68, "#bdbbae", "#979c92", "#d2d1c0");
			box(1, 25.7, 0, 1, 0.55, 6.4, "#9ea8a4", "#86999b", "#c4c7b3");
		} else {
			box(0, 0, 0, 38, 6, 12, "#465361", "#323e4d", "#a7afb0");
			box(16, 4, 0, 12, 6, 11, "#bac1bd", "#89989c", "#e0ddcc");
			box(20, 6.1, 0, 6, 2.8, 11.4, "#52666b", "#233643", "#718186");
			for (var j = 0; j < 3; j++) {
				var x = -14 + j * 9;
				box(
					x,
					5,
					0,
					7.7,
					cargo ? 6.5 : 3.5,
					13,
					cargo ? "#a1835a" : "#acb3af",
					"#69777a",
					cargo ? "#d0b18b" : "#d3d2bd"
				);
				box(x - 1, 6, 0, 0.7, cargo ? 6 : 3.1, 13.5, "#585f61", "#747b76", "#989d91");
			}
			for (var s = -1; s <= 1; s += 2) {
				box(-11, 1, s * 8, 16, 3.8, 3.2, "#62686a", "#303a44", "#949d9b");
				box(-20, 1.2, s * 8, 3, 3.6, 3, "#424c56", "#8db7bd", "#859297");
				box(-4, 3, s * 12, 2, 0.8, 13, "#606c72", "#66717a", "#b9bcb2");
				for (var j = 0; j < 3; j++)
					box(-12 + j * 7, 4, s * 17, 6.6, 0.6, 8, "#4e6379", "#738595", cargo ? "#415575" : "#597396");
			}
			box(2, 9, 0, 0.55, 5, 0.55, "#b3b8af", "#696f70", "#d5d2c7");
		}
		cache[kind] = faces;
		return faces;
	}
	// Depth testing keeps the rails, windscreen and fenders on the visible side of the hull.
	// The small drawing buffer is independent of the OBS source resolution.
	function depthRenderer(faces) {
		var canvas = document.createElement("canvas");
		canvas.width = 280;
		canvas.height = 170;
		var gl = canvas.getContext("webgl", {
			alpha: true,
			antialias: true,
			depth: true,
			stencil: false,
			powerPreference: "low-power"
		});
		if (!gl) return null;
		var shaders = [],
			program = gl.createProgram(),
			buffer;
		function dispose() {
			if (buffer) gl.deleteBuffer(buffer);
			gl.deleteProgram(program);
			shaders.forEach(function (s) {
				gl.deleteShader(s);
			});
			var ext = gl.getExtension("WEBGL_lose_context");
			if (ext) ext.loseContext();
		}
		function compile(type, source) {
			var s = gl.createShader(type);
			shaders.push(s);
			gl.shaderSource(s, source);
			gl.compileShader(s);
			if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return false;
			gl.attachShader(program, s);
			return true;
		}
		var vertex =
			"attribute vec3 point, pigment; uniform vec4 pose; varying vec3 ink; varying vec3 viewPoint; varying vec3 hullPoint; void main(){float x=point.x*pose.x-point.z*pose.y;float dz=point.x*pose.y+point.z*pose.x;float h=point.y+point.z*pose.w;float up=sqrt(1.-pose.z*pose.z);float y=dz*pose.z-h*up;float depth=dz*up+h*pose.z;gl_Position=vec4(x*3./140.,(85.-104.-y*3.)/85.,-depth/128.,1.);viewPoint=vec3(x,-y,depth);ink=pigment;hullPoint=point;}";
		var hasNormals = gl.getExtension("OES_standard_derivatives");
		var fragment =
			(hasNormals ? "#extension GL_OES_standard_derivatives : enable\n" : "") +
			"precision mediump float;varying vec3 ink;varying vec3 viewPoint;varying vec3 hullPoint;void main(){";
		fragment += hasNormals
			? "vec3 n=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));if(n.z<0.)n=-n;float light=max(dot(n,normalize(vec3(-.55,.72,.42))),0.);float seam=min(fract((hullPoint.x+.1)/4.8),fract((hullPoint.z+.1)/3.6));float plate=.93+.07*smoothstep(.015,.075,seam);float waterline=.78+.22*smoothstep(0.,4.,hullPoint.y);float sky=max(n.y,0.);gl_FragColor=vec4(ink*(.61+.45*light)*plate*waterline+vec3(.032,.043,.06)*sky,1.);}"
			: "gl_FragColor=vec4(ink,1.);}";
		if (!compile(gl.VERTEX_SHADER, vertex) || !compile(gl.FRAGMENT_SHADER, fragment)) {
			dispose();
			return null;
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			dispose();
			return null;
		}
		var data = [];
		faces.forEach(function (f) {
			var h = parseInt(f.color.slice(1), 16),
				rgb = [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
			for (var i = 1; i < f.points.length - 1; i++)
				[f.points[0], f.points[i], f.points[i + 1]].forEach(function (p) {
					data.push(p[0], p[1], p[2], rgb[0], rgb[1], rgb[2]);
				});
		});
		buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
		gl.useProgram(program);
		gl.enable(gl.DEPTH_TEST);
		gl.depthFunc(gl.LEQUAL);
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.clearColor(0, 0, 0, 0);
		["point", "pigment"].forEach(function (name, i) {
			var loc = gl.getAttribLocation(program, name);
			gl.enableVertexAttribArray(loc);
			gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 24, i * 12);
		});
		var pose = gl.getUniformLocation(program, "pose"),
			count = data.length / 6;
		return {
			draw: function (yaw, elevation, roll) {
				if (gl.isContextLost()) return null;
				gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
				gl.uniform4f(pose, Math.cos(yaw), Math.sin(yaw), elevation, Math.sin(roll));
				gl.drawArrays(gl.TRIANGLES, 0, count);
				return canvas;
			},
			stop: dispose
		};
	}

	// Render the hull once per visible frame. The reflection reuses the same image.
	window.SSO.makeScenicCraft = function (kind, host) {
		var faces = model(kind),
			cv = document.createElement("canvas");
		cv.width = 280;
		cv.height = 170;
		var g = cv.getContext("2d"),
			sorted = faces.map(function (f) {
				return { face: f, depth: 0 };
			});
		var depth = depthRenderer(faces);
		if (depth) SSO.onCleanup(host, depth.stop);
		var lastYaw = Infinity,
			lastRoll = Infinity,
			lastElevation = -1;
		return function (yaw, elevation, roll) {
			// Subpixel hull movement can reuse the previous pose while the ship and wake still travel.
			if (Math.abs(yaw - lastYaw) < 0.014 && Math.abs(roll - lastRoll) < 0.009 && elevation === lastElevation)
				return cv;
			lastYaw = yaw;
			lastElevation = elevation;
			lastRoll = roll;
			var hull = depth && depth.draw(yaw, elevation, roll);
			if (hull) {
				g.setTransform(1, 0, 0, 1, 0, 0);
				g.clearRect(0, 0, cv.width, cv.height);
				g.drawImage(hull, 0, 0);
				return cv;
			}
			var cs = Math.cos(yaw),
				sn = Math.sin(yaw),
				up = Math.sqrt(1 - elevation * elevation),
				tilt = Math.sin(roll);
			g.setTransform(1, 0, 0, 1, 0, 0);
			g.clearRect(0, 0, cv.width, cv.height);
			g.setTransform(3, 0, 0, 3, 140, 104);
			sorted.forEach(function (r) {
				var p = r.face.center;
				r.depth = (p[0] * sn + p[2] * cs) * up + p[1] * elevation;
			});
			sorted.sort(function (a, b) {
				return a.depth - b.depth;
			});
			sorted.forEach(function (r) {
				g.beginPath();
				r.face.points.forEach(function (p, i) {
					var d = p[0] * sn + p[2] * cs,
						x = p[0] * cs - p[2] * sn,
						y = d * elevation - (p[1] + p[2] * tilt) * up;
					if (i) g.lineTo(x, y);
					else g.moveTo(x, y);
				});
				g.closePath();
				g.fillStyle = r.face.color;
				g.fill();
				g.strokeStyle = r.face.color;
				g.lineWidth = 0.14;
				g.stroke();
			});
			return cv;
		};
	};
})();
