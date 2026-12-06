/* Tessellate ink contours once. Submit coloured triangles in batches and use the stencil for the openings. */
(function () {
	"use strict";
	var TAU = 2 * Math.PI;
	function poly() {
		return { xy: [], closed: false };
	}
	function Path(d) {
		this.rings = [];
		this.line = null;
		if (d) read(this, d);
	}
	Path.prototype.moveTo = function (x, y) {
		this.line = poly();
		this.line.xy.push(x, y);
		this.rings.push(this.line);
	};
	Path.prototype.lineTo = function (x, y) {
		if (!this.line) this.moveTo(x, y);
		else this.line.xy.push(x, y);
	};
	Path.prototype.closePath = function () {
		if (this.line) this.line.closed = true;
	};
	function tol(extent) {
		return extent < 2 ? 0.00016 : Math.max(0.003, Math.min(0.16, extent * 0.00042));
	}
	Path.prototype.bezierCurveTo = function (x1, y1, x2, y2, x3, y3) {
		var v = this.line.xy,
			x0 = v[v.length - 2],
			y0 = v[v.length - 1];
		var bend = Math.max(Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2), Math.hypot(x1 - 2 * x2 + x3, y1 - 2 * y2 + y3));
		var e = Math.max(Math.abs(x3 - x0), Math.abs(y3 - y0), bend),
			n = Math.min(100, Math.max(2, Math.ceil(Math.sqrt((0.75 * bend) / tol(e)))));
		for (var i = 1; i <= n; i++) {
			var t = i / n,
				u = 1 - t;
			v.push(
				u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
				u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3
			);
		}
	};
	Path.prototype.quadraticCurveTo = function (x1, y1, x, y) {
		var v = this.line.xy,
			x0 = v[v.length - 2],
			y0 = v[v.length - 1];
		this.bezierCurveTo((x0 + 2 * x1) / 3, (y0 + 2 * y1) / 3, (x + 2 * x1) / 3, (y + 2 * y1) / 3, x, y);
	};
	Path.prototype.ellipse = function (cx, cy, rx, ry, angle, start, end, ccw) {
		var span = end - start,
			cs = Math.cos(angle),
			sn = Math.sin(angle);
		if (Math.abs(span) >= TAU) span = ccw ? -TAU : TAU;
		else if (ccw && span > 0) span -= TAU;
		else if (!ccw && span < 0) span += TAU;
		var r = Math.max(rx, ry),
			n = Math.max(3, Math.min(360, Math.ceil(Math.abs(span) * Math.sqrt(r / (8 * tol(r))))));
		for (var i = 0; i <= n; i++) {
			var a = start + (span * i) / n,
				x = rx * Math.cos(a),
				y = ry * Math.sin(a);
			this.lineTo(cx + cs * x - sn * y, cy + sn * x + cs * y);
		}
		if (Math.abs(span) >= TAU) this.line.closed = true;
	};
	Path.prototype.arc = function (x, y, r, a, b, ccw) {
		this.ellipse(x, y, r, r, 0, a, b, ccw);
	};
	Path.prototype.addPath = function (other, m) {
		var a = m && m.a !== undefined ? m.a : 1,
			b = (m && m.b) || 0,
			c = (m && m.c) || 0,
			d = m && m.d !== undefined ? m.d : 1,
			e = (m && m.e) || 0,
			f = (m && m.f) || 0;
		for (var i = 0; i < other.rings.length; i++) {
			var ring = other.rings[i],
				v = ring.xy,
				s = poly();
			s.closed = ring.closed;
			for (var j = 0; j < v.length; j += 2) s.xy.push(a * v[j] + c * v[j + 1] + e, b * v[j] + d * v[j + 1] + f);
			this.rings.push(s);
			this.line = s;
		}
	};
	function arcTo(p, x0, y0, rx, ry, deg, large, sweep, x, y) {
		rx = Math.abs(rx);
		ry = Math.abs(ry);
		if (!rx || !ry || (x === x0 && y === y0)) {
			p.lineTo(x, y);
			return;
		}
		var a = (deg * Math.PI) / 180,
			cs = Math.cos(a),
			sn = Math.sin(a),
			dx = (x0 - x) / 2,
			dy = (y0 - y) / 2,
			u = (cs * dx + sn * dy) / rx,
			v = (-sn * dx + cs * dy) / ry,
			l = u * u + v * v;
		if (l > 1) {
			var s = Math.sqrt(l);
			rx *= s;
			ry *= s;
			u /= s;
			v /= s;
			l = 1;
		}
		var k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (1 - l) / l)),
			hx = v * k,
			hy = -u * k;
		var cx = (x0 + x) / 2 + cs * rx * hx - sn * ry * hy,
			cy = (y0 + y) / 2 + sn * rx * hx + cs * ry * hy;
		p.ellipse(cx, cy, rx, ry, a, Math.atan2(v - hy, u - hx), Math.atan2(-v - hy, -u - hx), !sweep);
	}
	function read(p, d) {
		var v = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g) || [],
			i = 0,
			cmd = "",
			x = 0,
			y = 0,
			mx = 0,
			my = 0,
			prev = "",
			cx = 0,
			cy = 0;
		while (i < v.length) {
			if (/^[a-z]$/i.test(v[i])) cmd = v[i++];
			var op = cmd.toUpperCase(),
				rel = cmd !== op,
				ox = rel ? x : 0,
				oy = rel ? y : 0;
			function num() {
				return Number(v[i++]);
			}
			if (op === "Z") {
				p.closePath();
				x = mx;
				y = my;
				cmd = "";
			} else if (op === "M" || op === "L") {
				x = ox + num();
				y = oy + num();
				if (op === "M") {
					p.moveTo(x, y);
					mx = x;
					my = y;
					cmd = rel ? "l" : "L";
				} else p.lineTo(x, y);
			} else if (op === "H") {
				x = ox + num();
				p.lineTo(x, y);
			} else if (op === "V") {
				y = oy + num();
				p.lineTo(x, y);
			} else if (op === "C" || op === "S") {
				var x1 = op === "C" ? ox + num() : prev === "C" || prev === "S" ? 2 * x - cx : x;
				var y1 = op === "C" ? oy + num() : prev === "C" || prev === "S" ? 2 * y - cy : y;
				cx = ox + num();
				cy = oy + num();
				x = ox + num();
				y = oy + num();
				p.bezierCurveTo(x1, y1, cx, cy, x, y);
			} else if (op === "Q" || op === "T") {
				cx = op === "Q" ? ox + num() : prev === "Q" || prev === "T" ? 2 * x - cx : x;
				cy = op === "Q" ? oy + num() : prev === "Q" || prev === "T" ? 2 * y - cy : y;
				x = ox + num();
				y = oy + num();
				p.quadraticCurveTo(cx, cy, x, y);
			} else if (op === "A") {
				var rx = num(),
					ry = num(),
					rot = num(),
					large = num(),
					sweep = num(),
					ex = ox + num(),
					ey = oy + num();
				arcTo(p, x, y, rx, ry, rot, large, sweep, ex, ey);
				x = ex;
				y = ey;
			} else throw new Error("Unknown ink contour " + op);
			prev = op;
		}
	}
	function contains(r, x, y) {
		if (x < r.minX || x > r.maxX || y < r.minY || y > r.maxY) return false;
		var inside = false,
			v = r.xy;
		for (var i = 0, j = v.length - 2; i < v.length; j = i, i += 2) {
			if (v[i + 1] > y !== v[j + 1] > y && x < ((v[j] - v[i]) * (y - v[i + 1])) / (v[j + 1] - v[i + 1]) + v[i])
				inside = !inside;
		}
		return inside;
	}
	function mesh(p) {
		if (p.geom) return p.geom;
		var verts = [],
			tris = [],
			stroke = [],
			lines = [],
			rings = [],
			minX = Infinity,
			minY = Infinity,
			maxX = -Infinity,
			maxY = -Infinity;
		p.rings.forEach(function (source) {
			var v = [],
				xy = source.xy;
			for (var i = 0; i < xy.length; i += 2)
				if (!v.length || Math.abs(xy[i] - v[v.length - 2]) + Math.abs(xy[i + 1] - v[v.length - 1]) > 1e-9)
					v.push(xy[i], xy[i + 1]);
			var closed = source.closed;
			if (v.length >= 4 && Math.abs(v[0] - v[v.length - 2]) + Math.abs(v[1] - v[v.length - 1]) < 1e-8) {
				v.length -= 2;
				closed = true;
			}
			var n = v.length / 2;
			if (n < 2) return;
			var start = verts.length / 2,
				si = stroke.length / 4,
				area = 0,
				vec = [],
				xl = Infinity,
				yl = Infinity,
				xh = -Infinity,
				yh = -Infinity;
			for (var j = 0; j < n; j++) {
				var k = (j + 1) % n,
					l = (j + n - 1) % n,
					x = v[2 * j],
					y = v[2 * j + 1];
				var dx = v[2 * k] - x,
					dy = v[2 * k + 1] - y,
					px = x - v[2 * l],
					py = y - v[2 * l + 1],
					ln = Math.hypot(dx, dy) || 1,
					lp = Math.hypot(px, py) || 1;
				dx /= ln;
				dy /= ln;
				px /= lp;
				py /= lp;
				if (!closed && j === 0) {
					px = dx;
					py = dy;
				}
				if (!closed && j === n - 1) {
					dx = px;
					dy = py;
				}
				var den = Math.max(0.24, 1 + dx * px + dy * py),
					nx = -(py + dy) / den,
					ny = (dx + px) / den;
				stroke.push(x, y, nx, ny, x, y, -nx, -ny);
				if (closed || j < n - 1) {
					var a = si + 2 * j,
						b = si + 2 * k;
					lines.push(a, a + 1, b, b, a + 1, b + 1);
				}
				area += x * v[2 * k + 1] - y * v[2 * k];
				verts.push(x, y);
				vec.push(new THREE.Vector2(x, y));
				xl = Math.min(xl, x);
				yl = Math.min(yl, y);
				xh = Math.max(xh, x);
				yh = Math.max(yh, y);
			}
			minX = Math.min(minX, xl);
			minY = Math.min(minY, yl);
			maxX = Math.max(maxX, xh);
			maxY = Math.max(maxY, yh);
			if (n > 2 && Math.abs(area) > 1e-12)
				rings.push({
					xy: v,
					vec: vec,
					start: start,
					area: area,
					minX: xl,
					minY: yl,
					maxX: xh,
					maxY: yh,
					holes: [],
					winding: 0
				});
		});
		rings.sort(function (a, b) {
			return Math.abs(b.area) - Math.abs(a.area);
		});
		for (var i = 0; i < rings.length; i++) {
			var r = rings[i],
				parent = null;
			for (var j = i - 1; j >= 0; j--)
				if (contains(rings[j], r.xy[0], r.xy[1])) {
					parent = rings[j];
					break;
				}
			var old = parent ? parent.winding : 0;
			r.winding = old + Math.sign(r.area);
			if (!old) {
				r.solid = r;
			} else {
				r.solid = parent.solid;
				if (!r.winding && r.solid) r.solid.holes.push(r);
			}
		}
		rings.forEach(function (r) {
			if (r.solid !== r) return;
			var set = [r].concat(r.holes),
				ids = [],
				hs = [];
			set.forEach(function (part, n) {
				for (var j = 0; j < part.vec.length; j++) ids.push(part.start + j);
				if (n) hs.push(part.vec);
			});
			var faces = THREE.ShapeUtils.triangulateShape(r.vec, hs);
			faces.forEach(function (f) {
				tris.push(ids[f[0]], ids[f[1]], ids[f[2]]);
			});
		});
		p.geom = {
			v: verts,
			tri: tris,
			s: stroke,
			line: lines,
			cx: (minX + maxX) / 2,
			cy: (minY + maxY) / 2,
			rx: (maxX - minX) / 2,
			ry: (maxY - minY) / 2
		};
		return p.geom;
	}
	var ident = [1, 0, 0, 1, 0, 0],
		unitRect = new Path("M0 0H1V1H0Z");
	function renderer(canvas) {
		var gl = canvas.getContext("webgl", {
			alpha: false,
			depth: false,
			stencil: true,
			antialias: true,
			preserveDrawingBuffer: false
		});
		if (!gl || !gl.getContextAttributes().stencil || !gl.getContextAttributes().antialias)
			throw new Error("Antialiased vector surface unavailable");
		function shader(kind, source) {
			var sh = gl.createShader(kind);
			gl.shaderSource(sh, source);
			gl.compileShader(sh);
			if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
			return sh;
		}
		var program = gl.createProgram();
		gl.attachShader(
			program,
			shader(
				gl.VERTEX_SHADER,
				"attribute vec2 xy;attribute vec4 colour;varying lowp vec4 ink;uniform vec2 size;void main(){ink=colour;gl_Position=vec4(xy/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}"
			)
		);
		gl.attachShader(
			program,
			shader(gl.FRAGMENT_SHADER, "precision mediump float;varying lowp vec4 ink;void main(){gl_FragColor=ink;}")
		);
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
		gl.useProgram(program);
		var vb = gl.createBuffer(),
			ib = gl.createBuffer(),
			cap = 65534,
			bytes = new ArrayBuffer(cap * 12),
			xy = new Float32Array(bytes),
			rgb = new Uint32Array(bytes),
			raw = new Uint8Array(bytes),
			indices = new Uint16Array(cap * 6),
			nv = 0,
			ni = 0;
		gl.bindBuffer(gl.ARRAY_BUFFER, vb);
		gl.bufferData(gl.ARRAY_BUFFER, bytes.byteLength, gl.DYNAMIC_DRAW);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices.byteLength, gl.DYNAMIC_DRAW);
		var pos = gl.getAttribLocation(program, "xy"),
			col = gl.getAttribLocation(program, "colour"),
			size = gl.getUniformLocation(program, "size");
		gl.enableVertexAttribArray(pos);
		gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 12, 0);
		gl.enableVertexAttribArray(col);
		gl.vertexAttribPointer(col, 4, gl.UNSIGNED_BYTE, true, 12, 8);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
		gl.enable(gl.STENCIL_TEST);
		gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
		var matrix = ident.slice(),
			stack = [],
			clips = [],
			bounds = [0, 0, 0, 0],
			hues = new Map(),
			current;
		var g = { fillStyle: "#000000", strokeStyle: "#000000", lineWidth: 1, globalAlpha: 1 };
		function flush() {
			if (!ni) return;
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, raw.subarray(0, nv * 12));
			gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, indices.subarray(0, ni));
			gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
			nv = ni = 0;
		}
		function colour(s) {
			var u = hues.get(s);
			if (u === undefined) {
				var k = parseInt(s.slice(1), 16);
				u = (k >> 16) | (((k >> 8) & 255) << 8) | ((k & 255) << 16);
				hues.set(s, u);
			}
			return u | (((g.globalAlpha * 255 + 0.5) | 0) << 24);
		}
		function emit(p, style, w) {
			var m = matrix,
				f = mesh(p),
				edges = w !== 0,
				v = edges ? f.s : f.v,
				idx = edges ? f.line : f.tri,
				step = edges ? 4 : 2,
				n = v.length / step;
			if (!idx.length) return;
			var pad = Math.abs(w) * 2,
				hx = Math.abs(m[0]) * (f.rx + pad) + Math.abs(m[2]) * (f.ry + pad),
				hy = Math.abs(m[1]) * (f.rx + pad) + Math.abs(m[3]) * (f.ry + pad);
			var cx = m[0] * f.cx + m[2] * f.cy + m[4],
				cy = m[1] * f.cx + m[3] * f.cy + m[5];
			if (cx + hx < bounds[0] || cy + hy < bounds[1] || cx - hx > bounds[2] || cy - hy > bounds[3]) return;
			if (nv + n > cap || ni + idx.length > indices.length) flush();
			if (n > cap || idx.length > indices.length) throw Error("Oversize ink contour");
			var c = colour(style),
				offset = nv,
				q = nv * 3;
			for (var j = 0; j < v.length; j += step) {
				var x = v[j],
					y = v[j + 1];
				if (edges) {
					x += w * 0.5 * v[j + 2];
					y += w * 0.5 * v[j + 3];
				}
				xy[q] = m[0] * x + m[2] * y + m[4];
				xy[q + 1] = m[1] * x + m[3] * y + m[5];
				rgb[q + 2] = c;
				q += 3;
			}
			for (var j = 0; j < idx.length; j++) indices[ni++] = offset + idx[j];
			nv += n;
		}
		g.setTransform = function (a, b, c, d, e, f) {
			matrix = [a, b, c, d, e, f];
		};
		g.transform = function (a, b, c, d, e, f) {
			var m = matrix;
			matrix = [
				m[0] * a + m[2] * b,
				m[1] * a + m[3] * b,
				m[0] * c + m[2] * d,
				m[1] * c + m[3] * d,
				m[0] * e + m[2] * f + m[4],
				m[1] * e + m[3] * f + m[5]
			];
		};
		g.translate = function (x, y) {
			g.transform(1, 0, 0, 1, x, y);
		};
		g.scale = function (x, y) {
			g.transform(x, 0, 0, y, 0, 0);
		};
		g.rotate = function (a) {
			var c = Math.cos(a),
				s = Math.sin(a);
			g.transform(c, s, -s, c, 0, 0);
		};
		g.save = function () {
			stack.push([matrix, clips.length, g.fillStyle, g.strokeStyle, g.lineWidth, g.globalAlpha, bounds]);
		};
		function mask(p, inward) {
			flush();
			gl.colorMask(false, false, false, false);
			gl.stencilFunc(gl.EQUAL, clips.length, 255);
			gl.stencilOp(gl.KEEP, gl.KEEP, inward ? gl.INCR : gl.DECR);
			emit(p, "#ffffff", 0);
			flush();
			gl.colorMask(true, true, true, true);
			gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
		}
		g.clip = function (p) {
			mask(p, true);
			clips.push([matrix, p]);
			gl.stencilFunc(gl.EQUAL, clips.length, 255);
			var f = mesh(p),
				m = matrix,
				x = m[0] * f.cx + m[2] * f.cy + m[4],
				y = m[1] * f.cx + m[3] * f.cy + m[5],
				w = Math.abs(m[0]) * f.rx + Math.abs(m[2]) * f.ry,
				h = Math.abs(m[1]) * f.rx + Math.abs(m[3]) * f.ry;
			bounds = [
				Math.max(bounds[0], x - w - 1),
				Math.max(bounds[1], y - h - 1),
				Math.min(bounds[2], x + w + 1),
				Math.min(bounds[3], y + h + 1)
			];
		};
		g.restore = function () {
			var st = stack.pop();
			while (clips.length > st[1]) {
				var clip = clips[clips.length - 1];
				matrix = clip[0];
				mask(clip[1], false);
				clips.pop();
				gl.stencilFunc(gl.EQUAL, clips.length, 255);
			}
			matrix = st[0];
			g.fillStyle = st[2];
			g.strokeStyle = st[3];
			g.lineWidth = st[4];
			g.globalAlpha = st[5];
			bounds = st[6];
		};
		g.fill = function (p) {
			emit(p || current, g.fillStyle, 0);
		};
		g.stroke = function (p) {
			emit(p || current, g.strokeStyle, g.lineWidth);
		};
		g.fillRect = function (x, y, w, h) {
			var m = matrix;
			g.transform(w, 0, 0, h, x, y);
			g.fill(unitRect);
			matrix = m;
		};
		g.beginPath = function () {
			current = new Path();
		};
		["moveTo", "lineTo", "bezierCurveTo", "quadraticCurveTo", "ellipse", "arc", "closePath"].forEach(function (k) {
			g[k] = function () {
				current[k].apply(current, arguments);
			};
		});
		g.beginFrame = function (w, h) {
			if (gl.isContextLost()) throw Error("Vector surface lost");
			gl.viewport(0, 0, w, h);
			gl.uniform2f(size, w, h);
			gl.clear(gl.STENCIL_BUFFER_BIT);
			gl.stencilFunc(gl.EQUAL, 0, 255);
			bounds = [0, 0, w, h];
		};
		g.endFrame = flush;
		return g;
	}
	SSO.vectorInk = { Path: Path, renderer: renderer };
})();
