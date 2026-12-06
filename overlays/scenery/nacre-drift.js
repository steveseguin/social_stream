/* Nacre Drift. A continuous swept surface carries a Julia-set relief through a winding passage. */
(function () {
	"use strict";

	var atlasVertex = `
		attribute vec2 point;
		varying vec2 uv;
		void main() { uv = 0.5 + 0.5 * point; gl_Position = vec4(point, 0., 1.); }
	`;
	// Smooth escape distance and a circular orbit trap give the same Julia set two different finishes.
	var atlasFragment = `
		precision highp float;
		varying vec2 uv;
		void main() {
			vec2 p = (uv - 0.5) * vec2(3.42, 2.75);
			vec2 z = mat2(0.943, -0.332, 0.332, 0.943) * p;
			float derivative = 1.0, trap = 2.0, steps = 0.0;
			for (int i = 0; i < 54; i++) {
				float r = length(z);
				if (r > 8.0) break;
				derivative = max(0.0001, derivative * 2.0 * r);
				trap = min(trap, abs(length(z - vec2(0.21, -0.11)) - 0.43));
				z = vec2(z.x*z.x-z.y*z.y, 2.0*z.x*z.y) + vec2(-0.745, 0.113);
				steps += 1.0;
			}
			float r = max(length(z), 1.001);
			float distance = steps < 53.5 ? 0.5 * log(r) * r / derivative : 0.0;
			float smoothStep = steps - log2(max(1.0, log(r)));
			float inlay = exp(-5.8 * sqrt(clamp(distance, 0.0, 3.0)));
			float edge = 1.0 - smoothstep(0.37, 0.495, max(abs(uv.x-0.5), abs(uv.y-0.5)));
			float whorl = 0.5 + 0.5*cos(min(smoothStep, 23.0)*1.84);
			float thread = exp(-13.0*trap);
			gl_FragColor = vec4(edge * (0.46*inlay + 0.29*thread + 0.25*whorl*exp(-2.0*distance)),
				edge*inlay, edge*thread, edge*whorl*exp(-2.6*distance));
		}
	`;

	var mineralCoordinates = `
		uniform vec3 phase;
		const float tau = 6.28318530718;
		vec2 wallUV(float a, float s) {
			return vec2(3.0*a/tau + 2.0*s/tau + 0.12*sin(2.0*a-3.0*s) + 0.061*cos(a+5.0*s),
				13.0*s/tau + 0.24*sin(a+2.0*s) + 0.14*cos(3.0*a-2.0*s+0.4*sin(phase.z)));
		}
		float flute(float a, float s) {
			return 3.0*a + 10.0*s + 1.32*sin(2.0*s+0.41) + 0.8*sin(2.0*a-3.0*s) + 0.21*sin(a+phase.y);
		}
		float grotto(float s) {
			return smoothstep(-0.72,0.78,sin(s-0.87+0.42*sin(2.0*s+phase.z)));
		}
	`;
	var surface = `
		vec2 spine(float s) {
			return 0.54*vec2(0.98*sin(2.0*s+0.4) + 0.56*sin(3.0*s-0.81+0.3*sin(phase.z)) + 0.25*cos(5.0*s+0.4),
				0.79*cos(2.0*s-0.38) + 0.58*sin(3.0*s+1.22) + 0.32*sin(4.0*s+phase.z));
		}
		vec3 wall(float a, float z) {
			float s = phase.x + z * (tau/64.0), f = flute(a,s);
			float lobes = 0.31*cos(f) + 0.18*cos(2.0*a-2.0*s+0.4) + 0.13*sin(a+5.0*s);
			float lip = 0.5+0.5*cos(2.0*f + 0.82*sin(3.0*s-a));
			float r = 1.92 + 0.39*cos(4.0*s-0.7) + lobes - 0.25*lip*lip*lip;
			r += 0.085*cos(5.0*a-3.0*s+sin(2.0*s+phase.y));
			float ridge = 0.5+0.5*cos(3.0*a-14.0*s+2.1*sin(a+3.0*s)+0.8*sin(f));
			r -= (0.08+0.12*lip)*ridge*ridge*ridge;
			float gills = 0.5+0.5*cos(6.0*a-8.0*s+1.7*sin(2.0*a+s)+0.64*cos(6.0*s+phase.y));
			r += grotto(s)*(0.21*sin(2.0*a+4.0*s)-0.31*gills*gills*gills);
			vec2 section = vec2(cos(a),sin(a)*(0.98+0.09*cos(3.0*s)));
			return vec3(spine(s) - spine(phase.x) + r*section, z);
		}
	`;
	var tubeVertex =
		`
		precision highp float;
		attribute vec2 point;
		uniform vec2 lens;
		varying vec3 pos, normal, around;
		varying vec2 coord;
		varying float openSky;
		#ifdef VERTEX_RELIEF
		uniform sampler2D relief;
		#endif
	` +
		mineralCoordinates +
		surface +
		`
		void main() {
			float a = point.x * tau, z = point.y;
			pos = wall(a,z);
			around = normalize(wall(a+0.005,z) - wall(a-0.005,z));
			vec3 along = normalize(wall(a,z+0.016) - wall(a,z-0.016));
			normal = normalize(cross(along, around));
			vec3 left = wall(a-0.42,z+0.82)-pos, rightBank = wall(a+0.38,z-0.65)-pos;
			float horizon = max(dot(normal,normalize(left)),0.0) + max(dot(normal,normalize(rightBank)),0.0);
			openSky = exp(-2.8*max(0.0,horizon-0.18));
			coord = vec2(a, phase.x + z * (tau/64.0));
			#ifdef VERTEX_RELIEF
			pos += normal * (0.14*texture2DLod(relief,wallUV(a,coord.y),4.0).g);
			#endif
			vec2 aim = (spine(phase.x+0.46)-spine(phase.x))*0.177;
			vec3 front = normalize(vec3(aim,1.0));
			vec3 right = normalize(vec3(1.0,0.0,-front.x/front.z));
			vec3 up = cross(front,right);
			float depth = dot(pos,front);
			gl_Position = vec4(dot(pos,right)*lens.x, dot(pos,up)*lens.y, 1.003*depth-0.16, depth);
		}
	`;
	var tubeFragment =
		`
		precision highp float;
		varying vec3 pos, normal, around;
		varying vec2 coord;
		varying float openSky;
		uniform sampler2D relief;
	` +
		mineralCoordinates +
		`
		vec3 lamp(vec3 n, vec3 eye, vec3 origin, vec3 color, vec3 pigment, float gloss) {
			vec3 diff = origin - pos;
			float dd = dot(diff,diff);
			vec3 l = diff * inversesqrt(max(dd,0.001));
			float ndl = max(0.0,dot(n,l));
			float h = max(0.0,dot(n,normalize(l+eye)));
			float reflection = pow(h,48.0) + 0.15*pow(h,8.0);
			return color * (pigment * ndl + gloss * reflection * smoothstep(0.0,0.22,ndl)) / (1.0+0.22*dd);
		}
		void main() {
			float a = coord.x, s = coord.y;
			vec2 uv = wallUV(a,s);
			vec4 mineral = texture2D(relief, uv);
			vec2 fineUV = uv*2.0 + vec2(s/tau + 0.39, a/tau - 0.21);
			vec4 grain = texture2D(relief,fineUV);
			// Broad carved scrolls and much finer mineral deposits share the surface tangent frame.
			float d = 0.0025;
			vec2 slope = vec2(texture2D(relief, uv+vec2(d,0.)).r-texture2D(relief,uv-vec2(d,0.)).r,
				texture2D(relief,uv+vec2(0.,d)).r-texture2D(relief,uv-vec2(0.,d)).r);
			vec3 side = normalize(around), base = normalize(normal), along = normalize(cross(side,base));
			vec3 n = normalize(base + 1.8 * slope.x*side + 1.3 * slope.y*along);
			vec3 eye = normalize(-pos);
			float face = clamp(dot(n,eye),0.0,1.0);
			float f = flute(a,s);
			float growth = f + 0.62*sin(2.0*a+s) + 0.88*mineral.r;
			float seam = pow(0.5+0.5*cos(growth),13.0);
			float pearl = smoothstep(-0.45,0.84,cos(growth-1.04) + 0.63*mineral.g);
			float tilt = 0.5+0.5*sin(a+3.0*s+1.65*(1.0-face)+0.52*sin(phase.z));
			vec3 peacock = mix(vec3(0.012,0.06,0.11),vec3(0.045,0.44,0.32),tilt);
			vec3 violet = mix(vec3(0.075,0.016,0.16),vec3(0.34,0.062,0.27),tilt);
			vec3 pigment = mix(violet,peacock,smoothstep(-0.56,0.64,sin(2.0*a-3.0*s+mineral.r)));
			pigment = mix(pigment,vec3(0.47,0.097,0.043),0.67*grotto(s)*smoothstep(-0.32,0.72,cos(a-s)));
			pigment = mix(pigment,vec3(0.54,0.36,0.45),0.45*pearl);
			float striae = 0.5+0.5*cos(16.0*growth+9.0*mineral.r + 1.25*sin(f-4.0*s));
			pigment *= (0.63 + 0.44*mineral.r + 0.16*grain.r) * (0.86 + 0.14*striae);
			pigment = mix(pigment,vec3(0.52,0.82,0.71),0.57*mineral.a + 0.20*grain.a);
			vec3 copper = mix(vec3(0.50,0.14,0.062),vec3(0.96,0.55,0.19),pearl);
			pigment = mix(pigment,copper,0.73*seam);
			float gloss = 0.28+0.60*pearl+0.23*mineral.b;
			vec3 light = pigment*vec3(0.19,0.19,0.27);
			light += lamp(n,eye,vec3(-0.82,0.93,0.2),vec3(1.17,0.80,0.72),pigment,gloss);
			light += lamp(n,eye,vec3(0.91,-0.63,3.9+0.68*sin(phase.y)),vec3(0.27,1.08,1.20),pigment,gloss);
			light += lamp(n,eye,vec3(-0.64,-0.23,8.4),vec3(1.55,0.49,0.22),pigment,gloss);
			light += lamp(n,eye,vec3(0.13,0.7,15.0),vec3(0.47,0.45,1.4),pigment,gloss);
			light *= 0.23+0.77*openSky;
			float fresnel = pow(1.0-face,2.3);
			float river = pow(0.5+0.5*cos(growth+0.55*sin(growth)+0.14*sin(5.0*s+a)),45.0);
			float pulse = 0.5+0.5*cos(4.0*s-2.0*phase.y+sin(a+phase.z));
			vec3 fire = mix(vec3(1.25,0.27,0.035),vec3(0.08,0.92,0.73),tilt);
			light += (0.11+0.7*pulse)*river*fire;
			// Intersecting caustics drift across the grain while the grain stays fixed to the wall.
			float ripple = 3.0*a-9.0*s+0.82*sin(2.0*a+6.0*s-2.0*phase.y)+0.64*sin(f+phase.y);
			float filament = abs(sin(3.0*ripple+2.8*mineral.r)+0.61*cos(5.0*a+7.0*s-phase.y));
			float pool = smoothstep(0.14,0.94,cos(2.0*a-6.0*s+phase.y+0.8*sin(f)));
			float visibility = 1.0-smoothstep(6.0,19.0,pos.z);
			light += fire*pool*visibility*(0.11*exp(-4.4*filament)+0.46*exp(-39.0*filament));
			light += fresnel*(0.07+0.14*pearl)*mix(vec3(0.58,0.20,0.56),vec3(0.12,0.68,0.60),tilt);
			float lace = 4.0*mineral.g*(1.0-mineral.g)*mineral.a + 0.36*grain.a;
			light += (0.15+0.39*pulse)*lace*mix(vec3(0.11,0.74,0.57),vec3(0.92,0.37,0.19),tilt);
			light = mix(light,vec3(0.026,0.022,0.064),smoothstep(12.0,36.0,pos.z));
			vec3 color = pow(1.0-exp(-1.52*light),vec3(0.75));
			gl_FragColor = vec4(color,1.0);
		}
	`;

	function makeRenderer(canvas) {
		var gl;
		try {
			gl = canvas.getContext("webgl", {
				alpha: false,
				antialias: true,
				depth: true,
				stencil: false,
				failIfMajorPerformanceCaveat: true
			});
		} catch (err) {
			return null;
		}
		if (!gl) return null;
		var shaders = [],
			programs = [],
			buffers = [],
			texture = gl.createTexture(),
			fb = gl.createFramebuffer();
		function dispose() {
			buffers.forEach(function (b) {
				gl.deleteBuffer(b);
			});
			programs.forEach(function (p) {
				gl.deleteProgram(p);
			});
			shaders.forEach(function (s) {
				gl.deleteShader(s);
			});
			gl.deleteTexture(texture);
			if (fb) gl.deleteFramebuffer(fb);
			var ext = gl.getExtension("WEBGL_lose_context");
			if (ext && !gl.isContextLost()) ext.loseContext();
		}
		function program(vs, fs) {
			var p = gl.createProgram();
			programs.push(p);
			[vs, fs].forEach(function (src, i) {
				var s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
				shaders.push(s);
				gl.shaderSource(s, src);
				gl.compileShader(s);
				gl.attachShader(p, s);
			});
			gl.bindAttribLocation(p, 0, "point");
			gl.linkProgram(p);
			if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
			gl.useProgram(p);
			return p;
		}
		function buffer(target, data) {
			var b = gl.createBuffer();
			buffers.push(b);
			gl.bindBuffer(target, b);
			gl.bufferData(target, data, gl.STATIC_DRAW);
		}
		var count, lens, phase;
		try {
			program(atlasVertex, atlasFragment);
			buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]));
			gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
			gl.enableVertexAttribArray(0);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
			if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Fractal texture unavailable");
			gl.viewport(0, 0, 1024, 1024);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.deleteFramebuffer(fb);
			fb = null;
			gl.generateMipmap(gl.TEXTURE_2D);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

			var vertexMode = gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) ? "#define VERTEX_RELIEF\n" : "";
			var tube = program(vertexMode + tubeVertex, tubeFragment),
				sides = 120,
				length = 166;
			var vertices = new Float32Array((length + 1) * (sides + 1) * 2);
			var indices = new Uint16Array(length * (2 * (sides + 1) + 2) - 2);
			var v = 0,
				k = 0;
			for (var j = 0; j <= length; j++) {
				var z = -0.55 + 43 * Math.pow(j / length, 1.46);
				for (var i = 0; i <= sides; i++) {
					vertices[v++] = i / sides;
					vertices[v++] = z;
				}
				if (j === length) break;
				var row = j * (sides + 1);
				if (j) indices[k++] = row;
				for (var i = 0; i <= sides; i++) {
					indices[k++] = row + i;
					indices[k++] = row + i + sides + 1;
				}
				if (j < length - 1) indices[k++] = row + 2 * sides + 1;
			}
			count = k;
			buffer(gl.ARRAY_BUFFER, vertices);
			gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
			buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
			lens = gl.getUniformLocation(tube, "lens");
			phase = gl.getUniformLocation(tube, "phase");
			gl.uniform1i(gl.getUniformLocation(tube, "relief"), 0);
			gl.enable(gl.DEPTH_TEST);
			gl.clearColor(0.085, 0.075, 0.165, 1);
		} catch (err) {
			dispose();
			return null;
		}
		return {
			draw: function (width, height, seconds, drift) {
				if (canvas.width !== width || canvas.height !== height) {
					canvas.width = width;
					canvas.height = height;
				}
				gl.viewport(0, 0, width, height);
				var longest = Math.max(width, height),
					orbit = 2 * Math.PI * ((seconds % 64) / 64);
				gl.uniform2f(lens, (1.08 * longest) / width, (1.08 * longest) / height);
				gl.uniform3f(phase, orbit, orbit, drift);
				gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
				gl.drawElements(gl.TRIANGLE_STRIP, count, gl.UNSIGNED_SHORT, 0);
			},
			stop: dispose
		};
	}

	SSO.makeNacreTunnel = makeRenderer;
	// Older Studio pages load this entry point directly.
	SSO.playNacre = function (host, c, still, fallback) {
		if (SSO.playTunnel) return SSO.playTunnel(host, c, still, fallback, makeRenderer);
		var closed = false;
		SSO.onCleanup(host, function () { closed = true; });
		SSO.loadScripts(["overlays/scenery/tunnel-player.js?v=047e2071f3"], function () {
			if (closed) return;
			if (SSO.playTunnel) SSO.playTunnel(host, c, still, fallback, makeRenderer);
			else fallback();
		});
	};
})();
