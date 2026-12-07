/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Artwork for the Studio presets. The compact chat page owns the messages, transport and moderation. */
function createStudioChat(style, list, motion, lowQuality) {
    "use strict";
    var titles = {
        thermal: "Thermal Roll", ferro: "Ferrofluid", switchboard: "Switchboard",
        jacquard: "Jacquard", darkroom: "Darkroom", blueprint: "Blueprint Plotter",
        route: "Night Route", chladni: "Chladni Plate", caustic: "Caustic Pool",
        windows: "Apartment Lights", theatre: "Paper Theatre", courier: "Cloud Courier",
        wayfarer: "Wayfarer's Journal", griffin: "The Copper Griffin", moonvault: "Moonvault"
    };
    document.title = titles[style] + " | Social Stream Ninja";
    var sequence = 0,
        active = null,
        frame = 0,
        redraw = 0;
    var header, wires, glWater, vessel, fluid, lastPole, poleSlide;
    var yarn = ["#e77e68", "#61ae9c", "#e2b261", "#aaa2ce", "#eaa594"];
    var studioRows = function () {
        return Array.from(list.children).filter(function (el) {
            return el.classList.contains("message");
        });
    };

    function hash(value) {
        var h = 2166136261;
        for (var i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
        return h >>> 0;
    }
    function random(seed) {
        return function () {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
    }
    function canvas(name, width, height) {
        var el = document.createElement("canvas");
        el.className = name;
        el.width = width;
        el.height = height;
        el.setAttribute("aria-hidden", "true");
        return el;
    }
    function ornament(row, name) {
        var el = document.createElement("i");
        el.className = name;
        el.setAttribute("aria-hidden", "true");
        row.appendChild(el);
        return el;
    }
    function stroke(g, color, width, coords) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(coords[0], coords[1]);
        for (var i = 2; i < coords.length; i += 2) g.lineTo(coords[i], coords[i + 1]);
        g.stroke();
    }
    function endMotion() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (active && active.el.isConnected) active.draw(1);
        active = null;
    }
    // Only the latest arrival moves. Set older artwork to its final pose immediately during bursts.
    function animate(el, duration, draw) {
        endMotion();
        if (motion.matches || document.hidden) {
            draw(1);
            return;
        }
        active = { el: el, draw: draw };
        var start = performance.now(),
            last = start;
        draw(0);
        function tick(t) {
            var p = Math.min(1, (t - start) / duration);
            if (!el.isConnected) {
                active = null;
                frame = 0;
                return;
            }
            if (p === 1 || document.hidden || motion.matches) {
                endMotion();
                return;
            }
            if (t - last >= (lowQuality ? 58 : 32)) {
                draw(p);
                last = t;
            }
            frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
    }
    if (motion.addListener)
        motion.addListener(function () {
            if (motion.matches) endMotion();
        });
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) endMotion();
    });

    // Draw a height field with reflected strip lights, a softbox and a fine Fresnel rim.
    function magneticFluid(c, seed) {
        var g = c.getContext("2d");
        if (!g) return;
        var w = c.width,
            h = c.height,
            pixels = g.createImageData(w, h),
            surface = new Float32Array(w * h);
        var theta = ((seed % 71) - 35) * 0.008;
        animate(c, 740, function (p) {
            surface.fill(0);
            pixels.data.fill(0);
            var pull = Math.sin(p * Math.PI),
                growth = 0.7 + 0.3 * Math.min(1, p * 1.8);
            var r = w * 0.223,
                cx = w * (0.52 - 0.09 * (1 - p)),
                cy = h * 0.53;
            for (var y = 1; y < h - 1; y++) {
                for (var x = 1; x < w - 1; x++) {
                    var dx = (x - cx) / r,
                        dy = (y - cy) / r;
                    var d = dx * dx + dy * dy,
                        a = Math.atan2(dy, dx) - theta;
                    var east = 0.3 + 0.7 * Math.max(0, Math.cos(a));
                    var points = Math.pow(0.5 + 0.5 * Math.cos(11 * a + pull * 0.5), 2.6);
                    var outline = 0.78 + east * (0.55 + 0.23 * pull) * points * growth;
                    var z = d < outline * outline ? Math.sqrt(1 - d / (outline * outline)) * r * 0.92 : 0;
                    // Satellite droplets collect at the opposite side of the pole.
                    for (var bead = 0; bead < 3; bead++) {
                        var bx = cx - r * (1.05 + 0.39 * bead + (1 - p) * 0.46);
                        var by = cy + r * (0.53 - (bead % 2) * 0.95);
                        var br = r * (0.27 - 0.055 * bead),
                            ox = x - bx,
                            oy = y - by;
                        var ball = br * br - ox * ox - oy * oy;
                        if (ball > 0) z = Math.max(z, Math.sqrt(ball));
                    }
                    surface[y * w + x] = z;
                }
            }
            for (var k = w + 1; k < surface.length - w - 1; k++) {
                if (!surface[k]) continue;
                var nx = (surface[k - 1] - surface[k + 1]) * 0.5;
                var ny = (surface[k - w] - surface[k + w]) * 0.5;
                var inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
                var rx = 2 * nx * inv * inv,
                    ry = 2 * ny * inv * inv,
                    rz = 2 * inv * inv - 1;
                var light = 14 + 48 * Math.pow(Math.max(0, -0.76 * ry + 0.24 * rz), 2) + 61 * Math.pow(1 - inv, 2);
                light +=
                    170 *
                    Math.exp(-Math.pow((ry + 0.56 + rx * 0.19) * 6, 2)) *
                    Math.max(0, 1 - Math.pow((rx + 0.24) * 1.1, 4));
                light += 114 * Math.exp(-Math.pow((rx - 0.67) * 13, 2)) * Math.max(0, 1 - Math.pow(ry * 1.3, 4));
                var off = k * 4;
                pixels.data[off] = light * 0.84;
                pixels.data[off + 1] = light * 0.96 + 3;
                pixels.data[off + 2] = light + 7;
                pixels.data[off + 3] = Math.min(255, surface[k] * 180);
            }
            g.putImageData(pixels, 0, 0);
        });
    }
    function weave(c, seed) {
        var g = c.getContext("2d");
        if (!g) return;
        var w = c.width,
            h = c.height,
            ink = yarn[seed % yarn.length];
        g.fillStyle = "#2c3a39";
        g.fillRect(0, 0, w, h);
        for (var y = 0; y < h; y += 2) {
            for (var x = 0; x < w; x += 2) {
                var u = (x / 2) % 12,
                    v = (y / 2) % 12;
                var dist = Math.abs(u - 6) + Math.abs(v - 6);
                var motif;
                if (seed % 3 === 0) motif = (v + Math.abs(u - 6)) % 6 === 0 || (v + Math.abs(u - 6)) % 6 === 1;
                else if (seed % 3 === 1) motif = dist === 5 || dist < 2;
                else
                    motif =
                        ((u === 6 || v === 6) && dist < 5) || (Math.abs(u - 6) === Math.abs(v - 6) && dist < 8);
                motif = motif && x > 2 && x < w - 3;
                g.fillStyle = motif ? ink : (x + y) % 4 ? "#586561" : "#374643";
                if (x === 2 || x === w - 4) g.fillStyle = "#e8c899";
                g.fillRect(x, y, 2, 1);
                g.fillStyle = motif ? "#f8dfa7" : "#293433";
                g.fillRect(x + ((x + y) % 4 ? 1 : 0), y + 1, 1, 1);
            }
        }
    }
    function blueprint(c, seed) {
        var g = c.getContext("2d");
        if (!g) return;
        g.clearRect(0, 0, 82, 66);
        var ink = "#b9eff5",
            soft = "#68a9c3";
        function iso(x, y, z) {
            return [40 + x * 0.78 - y * 0.78, 38 + x * 0.37 + y * 0.37 - z];
        }
        function edge(a, b) {
            var p = iso(a[0], a[1], a[2]),
                q = iso(b[0], b[1], b[2]);
            stroke(g, ink, 1, p.concat(q));
        }
        g.setLineDash([2, 3]);
        stroke(g, soft, 1, [3, 39, 79, 39]);
        stroke(g, soft, 1, [40, 3, 40, 59]);
        g.setLineDash([]);
        if (seed % 3 === 0) {
            for (var i = 0; i < 2; i++) {
                var z = i * 15 - 5;
                [
                    [-13, -11],
                    [13, -11],
                    [13, 11],
                    [-13, 11]
                ].forEach(function (a, n, corners) {
                    var b = corners[(n + 1) % 4];
                    edge([a[0], a[1], z], [b[0], b[1], z]);
                    if (i) edge([a[0], a[1], -5], [a[0], a[1], 10]);
                });
            }
        } else {
            var radius = seed % 3 === 1 ? 18 : 14;
            [24, 34, 43].forEach(function (yy) {
                g.beginPath();
                g.ellipse(40, yy, radius, 7, -0.13, 0, Math.PI * 2);
                g.strokeStyle = ink;
                g.stroke();
            });
            stroke(g, ink, 1, [40 - radius, 26, 40 - radius, 45]);
            stroke(g, ink, 1, [40 + radius, 22, 40 + radius, 41]);
        }
        stroke(g, soft, 1, [12, 54, 66, 54]);
        stroke(g, ink, 1, [11, 57, 15, 51]);
        stroke(g, ink, 1, [64, 57, 68, 51]);
        for (var t = 14; t < 69; t += 4) g.fillRect(t, 58, 1, t % 8 ? 2 : 4);
    }
    function diffraction(c, seed) {
        var g = c.getContext("2d");
        if (!g) return;
        var size = c.width,
            rand = random(seed),
            m = 2 + (seed % 3),
            n = m + 1 + ((seed >>> 3) % 2);
        var grains = [],
            count = lowQuality ? 530 : 1000;
        for (var i = 0; i < count * 20 && grains.length < count; i++) {
            var x = rand(),
                y = rand();
            var v =
                Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) -
                Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
            if (Math.abs(v) > 0.12) continue;
            grains.push([3 + x * (size - 6), 3 + y * (size - 6), rand() * 2 - 1, rand() * 2 - 1, rand() > 0.75]);
        }
        animate(c, 760, function (p) {
            var shake = Math.pow(1 - p, 2) * size * 0.28;
            g.clearRect(0, 0, size, size);
            for (var j = 0; j < grains.length; j++) {
                var q = grains[j];
                g.fillStyle = q[4] ? "#fff0c4" : "#d5a863";
                g.fillRect(
                    q[0] + Math.sin(13 * p + j) * q[2] * shake,
                    q[1] + Math.cos(11 * p + j) * q[3] * shake,
                    1,
                    1
                );
            }
            g.fillStyle = "#20231e";
            g.beginPath();
            g.arc(size / 2, size / 2, 2.5, 0, Math.PI * 2);
            g.fill();
        });
    }

    // A single offscreen context serves all the water strips. Completed rows keep a 2D still.
    function waterProgram() {
        var surface = canvas("", 272, 38),
            gl;
        try {
            gl = surface.getContext("webgl", {
                alpha: false,
                antialias: false,
                depth: false,
                stencil: false,
                preserveDrawingBuffer: false,
                powerPreference: "low-power"
            });
        } catch (e) {
            return null;
        }
        if (!gl) return null;
        function shader(type, source) {
            var s = gl.createShader(type);
            gl.shaderSource(s, source);
            gl.compileShader(s);
            if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
            gl.deleteShader(s);
            return null;
        }
        var vertex = shader(
            gl.VERTEX_SHADER,
            "attribute vec2 pos; varying vec2 uv; void main(){uv=pos*.5+.5;gl_Position=vec4(pos,0.,1.);}"
        );
        var fragment = shader(
            gl.FRAGMENT_SHADER,
            [
                "precision mediump float; varying vec2 uv; uniform float phase;",
                "vec2 jitter(vec2 p){return .5+.36*sin(vec2(dot(p,vec2(17.1,7.3)),dot(p,vec2(9.7,31.9)))+phase);}",
                "float cells(vec2 p){vec2 cell=floor(p), d=fract(p);float a=9.,b=9.;",
                "for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)); vec2 v=g+jitter(cell+g)-d;",
                "float r=dot(v,v);if(r<a){b=a;a=r;}else{b=min(b,r);}}return sqrt(b)-sqrt(a);}",
                "void main(){vec2 p=uv*vec2(11.,2.4);p+=.27*vec2(sin(p.y*2.2+phase),sin(p.x*.95-phase));",
                "float d=cells(p);float caustic=exp(-d*20.);float blue=exp(-cells(p+vec2(.11,.02))*18.);",
                "vec3 deep=mix(vec3(.008,.16,.25),vec3(.02,.56,.60),uv.y*.65+.1*sin(p.x*.7)+.15);",
                "gl_FragColor=vec4(deep+caustic*vec3(.50,.58,.36)+blue*vec3(.04,.13,.24),1.);}"
            ].join("\n")
        );
        if (!vertex || !fragment) return null;
        var prog = gl.createProgram();
        gl.attachShader(prog, vertex);
        gl.attachShader(prog, fragment);
        gl.linkProgram(prog);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.deleteProgram(prog);
            return null;
        }
        gl.useProgram(prog);
        var buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        var a = gl.getAttribLocation(prog, "pos");
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        var t = gl.getUniformLocation(prog, "phase");
        return function (g, phase, w, h) {
            if (gl.isContextLost()) return false;
            gl.viewport(0, 0, surface.width, surface.height);
            gl.uniform1f(t, phase);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            g.drawImage(surface, 0, 0, w, h);
            return true;
        };
    }
    function water(c, seed) {
        var g = c.getContext("2d");
        if (!g) return;
        if (glWater === undefined) glWater = lowQuality ? null : waterProgram();
        var rand = random(seed),
            points = [];
        for (var j = -1; j < 3; j++) for (var i = -1; i < 13; i++) points.push([i, j, rand() * 5, rand() * 5]);
        animate(c, 820, function (p) {
            var t = (seed % 31) * 0.27 + p * 0.85;
            if (glWater && glWater(g, t, c.width, c.height)) return;
            var w = c.width,
                h = c.height,
                grad = g.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, "#0e848f");
            grad.addColorStop(1, "#054858");
            g.fillStyle = grad;
            g.fillRect(0, 0, w, h);
            // The software path traces neighboring wave crests across a displaced triangular mesh.
            points.forEach(function (pt, k) {
                if (k % 14 === 13 || k >= 42) return;
                function pos(v) {
                    return [
                        ((v[0] + 0.38 * Math.sin(v[2] + t)) * w) / 11,
                        ((v[1] + 0.35 * Math.sin(v[3] - t)) * h) / 2
                    ];
                }
                var a = pos(pt),
                    b = pos(points[k + 1]),
                    d = pos(points[k + 14]);
                g.beginPath();
                g.moveTo(a[0], a[1]);
                g.quadraticCurveTo((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 + 3, b[0], b[1]);
                g.moveTo(a[0], a[1]);
                g.quadraticCurveTo((a[0] + d[0]) * 0.5 - 3, (a[1] + d[1]) * 0.5, d[0], d[1]);
                g.strokeStyle = k % 3 ? "#a0f2df" : "#60c5cc";
                g.lineWidth = k % 3 ? 0.9 : 0.65;
                g.stroke();
            });
        });
    }
    // Small, hard-edged sprites at a native pixel resolution stay crisp after compositing in OBS.
    function block(g, color, x, y, w, h) {
        g.fillStyle = color;
        g.fillRect(Math.round(x), Math.round(y), w, h);
    }
    function skyline(c, rows) {
        var g = c.getContext("2d");
        if (!g) return;
        var sky = g.createLinearGradient(0, 0, 0, 75);
        sky.addColorStop(0, "#172039");
        sky.addColorStop(0.54, "#675372");
        sky.addColorStop(1, "#d69887");
        g.fillStyle = sky;
        g.fillRect(0, 0, 320, 75);
        var rnd = random(8723),
            lights = Object.create(null);
        rows.forEach(function (row) {
            lights[row.dataset.window] = row.style.getPropertyValue("--signal");
        });
        for (var i = 0; i < 38; i++) block(g, "#d9b7ac", rnd() * 320, rnd() * 25, 1, 1);
        block(g, "#ffdfa4", 252, 9, 10, 6);
        block(g, "#ffdfa4", 254, 7, 7, 10);
        block(g, "#ffdfa4", 253, 8, 8, 8);
        block(g, "#32354e", 257, 6, 6, 7);
        block(g, "#32354e", 260, 11, 3, 4);
        for (var bx = 0; bx < 320; bx += 13) {
            var bh = 8 + Math.floor(rnd() * 19);
            block(g, "#655371", bx, 58 - bh, 12, bh);
            for (var wy = 61 - bh; wy < 57; wy += 4)
                for (var wx = bx + 2; wx < bx + 11; wx += 4) if (rnd() > 0.65) block(g, "#aa8181", wx, wy, 1, 2);
        }
        var bricks = ["#623f4b", "#3c4057", "#70505c", "#4d455d", "#684657", "#393b53", "#714957", "#524253"];
        var roofs = [30, 22, 34, 25, 21, 37, 32, 27];
        for (var b = 0; b < 8; b++) {
            var x = b * 40,
                roof = roofs[b],
                color = bricks[b];
            block(g, color, x + 1, roof, 38, 75 - roof);
            block(g, "#352e42", x, roof, 40, 3);
            block(g, "#ce9091", x + 1, roof - 1, 37, 1);
            if (b % 3 === 0) {
                // Stepped brownstone gable.
                for (var s = 0; s < 4; s++) block(g, color, x + 4 + s * 4, roof - 2 - s * 2, 32 - s * 8, 3);
                block(g, "#d39888", x + 16, roof - 9, 8, 1);
            } else if (b === 1 || b === 4) {
                // Rooftop water tank on a wooden trestle.
                block(g, "#393043", x + 11, roof - 3, 2, 3);
                block(g, "#393043", x + 19, roof - 3, 2, 3);
                block(g, "#40374b", x + 9, roof - 12, 14, 9);
                block(g, "#9b736b", x + 10, roof - 11, 2, 7);
                block(g, "#594858", x + 7, roof - 13, 18, 2);
                block(g, "#77565d", x + 10, roof - 15, 12, 2);
                block(g, "#b27d74", x + 13, roof - 16, 6, 1);
            } else {
                block(g, "#452f43", x + 5, roof - 5, 6, 5);
                block(g, "#a47472", x + 4, roof - 6, 8, 1);
                block(g, "#403448", x + 26, roof - 9, 1, 8);
                block(g, "#55445a", x + 22, roof - 8, 9, 1);
            }
            for (var floor = 0; floor < 3; floor++)
                for (var col = 0; col < 3; col++) {
                    var left = x + 5 + 10 * col,
                        top = roof + 6 + 9 * floor;
                    var id = b * 9 + floor * 3 + col,
                        lamp = lights[id];
                    if (lamp) block(g, "#c49782", left - 2, top - 2, 9, 9);
                    block(g, "#28273a", left - 1, top - 1, 7, 7);
                    block(g, lamp || (rnd() > 0.79 ? "#dfad83" : "#786376"), left, top, 5, 5);
                    if (lamp) block(g, "#fff1bb", left, top, 3, 3);
                    block(g, "#44384b", left + 2, top, 1, 5);
                    block(g, "#7a5b67", left - 1, top + 5, 7, 1);
                }
            block(g, "#352d40", x + 36, roof + 3, 2, 71 - roof);
            if (b === 2 || b === 5) {
                for (var level = 0; level < 2; level++) {
                    var fy = roof + 14 + level * 9;
                    block(g, "#382f42", x + 7, fy, 20, 2);
                    for (var post = 0; post < 5; post++) block(g, "#41354b", x + 8 + post * 4, fy - 3, 1, 4);
                    for (var step = 0; step < 7; step++) block(g, "#403448", x + 10 + step, fy + step, 3, 1);
                }
            }
            block(g, "#292939", x + 4, 66, 12, 8);
            block(g, b % 2 ? "#997979" : "#8c736d", x + 5, 68, 10, 4);
            for (var aw = 0; aw < 6; aw++) block(g, aw % 2 ? "#985f62" : "#be9084", x + 3 + aw * 3, 64, 3, 3);
        }
        stroke(g, "#302b41", 1, [0, 40, 50, 46, 103, 43, 158, 48, 212, 44, 267, 47, 320, 43]);
        [45, 151, 281].forEach(function (x) {
            block(g, "#282637", x, 60, 1, 14);
            block(g, "#efc68f", x - 1, 57, 3, 3);
            block(g, "#463548", x - 2, 56, 5, 1);
        });
        block(g, "#292735", 0, 73, 320, 2);
    }
    function theatre(c, seed, phase) {
        var g = c.getContext("2d");
        if (!g) return;
        var w = c.width,
            h = c.height,
            grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "#824745");
        grad.addColorStop(0.55, "#dc8b62");
        grad.addColorStop(1, "#ffd99b");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        function cut(color, pts) {
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(pts[0], pts[1]);
            for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
            g.closePath();
            g.fill();
        }
        g.fillStyle = "#ffe8a6";
        g.beginPath();
        g.arc(158, 28, 13, 0, Math.PI * 2);
        g.fill();
        for (var r = 0; r < 16; r++) {
            var a = (r * Math.PI) / 8;
            stroke(g, "#efb978", 1, [
                158 + 17 * Math.cos(a),
                28 + 17 * Math.sin(a),
                158 + 22 * Math.cos(a),
                28 + 22 * Math.sin(a)
            ]);
        }
        cut(
            "#ba7260",
            [
                0, 45, 25, 37, 42, 39, 73, 24, 102, 39, 126, 29, 154, 41, 178, 28, 209, 41, 246, 24, 281, 40, 320,
                31, 320, 60, 0, 60
            ]
        );
        cut(
            "#86565d",
            [
                0, 43, 20, 45, 39, 38, 73, 49, 92, 41, 121, 48, 151, 39, 184, 52, 207, 43, 228, 49, 256, 40, 280,
                49, 320, 37, 320, 60, 0, 60
            ]
        );
        cut(
            "#554253",
            [
                0, 47, 25, 44, 52, 51, 76, 46, 115, 55, 158, 51, 200, 55, 230, 46, 274, 53, 300, 48, 320, 46, 320,
                60, 0, 60
            ]
        );
        // A few folding fir trees frame the opening; each is two cut pieces and a crease.
        [17, 38, 58, 262, 284, 305].forEach(function (x, i) {
            var y = 18 + (i % 3) * 7;
            cut("#40394b", [
                x,
                y,
                x + 6,
                y + 12,
                x + 3,
                y + 11,
                x + 9,
                y + 22,
                x + 5,
                y + 21,
                x + 10,
                54,
                x - 10,
                54,
                x - 5,
                y + 21,
                x - 9,
                y + 22,
                x - 3,
                y + 11,
                x - 6,
                y + 12
            ]);
            stroke(g, "#77606b", 0.8, [x, y + 2, x, 54]);
        });
        // Folded silhouettes enter from a wing on each new line of dialogue.
        g.save();
        g.translate(119 + phase * 21, 49 - Math.abs(Math.sin(phase * Math.PI * 2)) * 1.5);
        if (seed % 2) {
            cut(
                "#f1bf7f",
                [
                    -11, 0, -18, -5, -21, -13, -16, -9, -7, -5, -4, -6, 6, -6, 8, -11, 10, -7, 13, -9, 12, -5, 15,
                    -3, 11, -1, 5, 0, 4, 5, 2, 5, 2, 1, -5, 1, -8, 5, -10, 5
                ]
            );
            cut("#a96048", [-18, -5, -21, -13, -16, -9, -9, -6, -6, -3]);
            cut("#d69661", [-5, 0, 2, -5, 7, -5, 4, 0]);
        } else {
            cut(
                "#f2d9aa",
                [
                    -9, 1, -11, -2, -9, -4, -6, -4, -4, -7, 0, -8, 3, -7, 4, -12, 6, -17, 7, -16, 7, -9, 10, -15,
                    12, -14, 9, -7, 12, -5, 12, -2, 8, -1, 6, 2, 5, 4, -8, 4
                ]
            );
            cut("#cba583", [-7, 0, -4, -5, 0, -5, 2, -2, -1, 1]);
        }
        g.restore();
        for (var side = 0; side < 2; side++) {
            g.save();
            if (side) {
                g.translate(w, 0);
                g.scale(-1, 1);
            }
            cut("#6c3245", [0, 0, 40, 0, 31, 10, 23, 18, 13, 27, 9, 40, 13, 56, 0, 56]);
            for (var k = 0; k < 4; k++)
                stroke(g, k % 2 ? "#a95555" : "#542e40", 1.4, [5 + k * 8, 0, 5 + k * 3, 22, 5 + k, 35, 7 + k, 54]);
            stroke(g, "#ddb87a", 2, [0, 33, 10, 30]);
            g.restore();
        }
        block(g, "#472e3c", 0, 56, 320, 3);
    }
    var plane = [
        "            XX   ",
        "           XRRX  ",
        "         XXXRRX  ",
        "     XXXXXXXXXXX ",
        "      YYYYYY     ",
        "     X   X   X   ",
        "  RRXWWWWWRRRXX P",
        " RRRWWWWWWRRRRXXP",
        "   XXXWWWWXXXXX P",
        "       RR        ",
        "    XXXXXXXXX    ",
        "     XXXX        "
    ];
    function cloudPost(c, phase) {
        var g = c.getContext("2d");
        if (!g) return;
        var w = c.width,
            h = c.height;
        block(g, "#91cfd8", 0, 0, w, h);
        block(g, "#b2dfdd", 0, 21, w, h - 21);
        function cloud(x, y, size) {
            block(g, "#d5e4d7", x, y + 4, 28 * size, 4 * size);
            block(g, "#ffedd4", x + 3 * size, y + 2, 22 * size, 4 * size);
            block(g, "#fff5dc", x + 8 * size, y, 10 * size, 5 * size);
            block(g, "#fff5dc", x + 11 * size, y - 2, 4 * size, 3 * size);
        }
        cloud(12, 10, 1);
        cloud(110, 15, 1);
        cloud(218, 5, 1);
        cloud(276, 18, 1);
        var posts = [
            [0, 25, 50],
            [34, 28, 38],
            [75, 25, 44],
            [137, 25, 47],
            [172, 23, 40],
            [229, 31, 54],
            [274, 23, 48]
        ];
        posts.forEach(function (v, i) {
            block(g, "#7dadae", v[0], v[1] + 5, v[2], 12);
            block(g, "#83b6b5", v[0] + 6, v[1], v[2] - 12, 18);
            for (var n = 0; n < 4; n++) block(g, "#5d9397", v[0] + 5 + n * 9, v[1] + 9 + (i % 3), 4, 2);
        });
        var x = 52 + phase * 178,
            y = 7 + Math.round(Math.sin(phase * 4) * 2),
            colors = { X: "#324950", R: "#ce5443", Y: "#edb86c", W: "#f4dfb1", P: "#dee9d6" };
        stroke(g, "#617e83", 1, [x + 2, y + 15, x - 8, y + 18, x - 23, y + 19]);
        block(g, "#976643", x - 33, y + 15, 12, 9);
        block(g, "#e8c58e", x - 32, y + 15, 10, 7);
        block(g, "#b57852", x - 28, y + 15, 2, 7);
        block(g, "#f3dfba", x - 25, y + 16, 2, 2);
        for (var row = 0; row < plane.length; row++)
            for (var col = 0; col < plane[row].length; col++) {
                var color = colors[plane[row][col]];
                if (color) block(g, color, x + col * 2, y + row * 2, 2, 2);
            }
        block(g, "#f0dec0", 0, h - 3, w, 3);
        block(g, "#7ba1a2", 0, h - 4, w, 1);
    }
    function makeHeader() {
        if (style === "wayfarer" || style === "griffin" || style === "moonvault") {
            var bookplate = document.createElement("div");
            bookplate.className = "studio-panorama " + (style === "wayfarer" ? "wayfarer-bookplate" : "campaign-heading");
            bookplate.textContent = titles[style];
            list.insertBefore(bookplate, list.firstChild);
            return;
        }
        if (style === "ferro") {
            vessel = document.createElement("div");
            vessel.className = "studio-vessel";
            vessel.setAttribute("aria-hidden", "true");
            fluid = canvas("studio-specimen", lowQuality ? 53 : 92, lowQuality ? 54 : 94);
            vessel.appendChild(fluid);
            list.insertBefore(vessel, list.firstChild);
            return;
        }
        if (style !== "windows" && style !== "theatre" && style !== "courier") return;
        header = canvas("studio-panorama", 320, style === "windows" ? 75 : style === "theatre" ? 59 : 39);
        list.insertBefore(header, list.firstChild);
    }
    makeHeader();

    // Each native reply is scoped to the source and originating tab/channel when available.
    function assignReply(row, data) {
        var meta = data.meta || {},
            reply = meta.reply || {};
        row.dataset.nativeId = String(
            data.messageId ||
                data.message_id ||
                meta.messageId ||
                meta.message_id ||
                data.nativeMessageId ||
                data.native_message_id ||
                ""
        );
        row.dataset.replyId = String(reply.messageId || reply.message_id || "");
        if (row.dataset.replyId) row.studioPlugTime = performance.now();
        row.dataset.scope = String(
            data.tid != null ? data.tid : data.sourceId || data.sourceName || meta.channelId || ""
        );
        ornament(row, "studio-jack");
    }
    function drawWires(rows) {
        var width = Math.max(48,Math.ceil(parseFloat(getComputedStyle(list).fontSize)*.6)+25),
            height = Math.max(1, list.offsetHeight);
        if (!wires) {
            wires = canvas("studio-wires", width, 1);
            list.insertBefore(wires, list.firstChild);
        }
        // Long lists only need the portion of the cable rack which is actually on screen.
        var visibleHeight = Math.min(height, Math.max(1,list.parentNode.clientHeight)),
            top = list.closest(".reverse-mode") ? 0 : height - visibleHeight;
        var density = Math.min(2, window.devicePixelRatio || 1);
        if (wires.width !== Math.ceil(width*density)) wires.width = Math.ceil(width*density);
        if (wires.height !== Math.ceil(visibleHeight*density)) wires.height = Math.ceil(visibleHeight*density);
        wires.style.top = top + "px";
        wires.style.width = width + "px";
        wires.style.height = visibleHeight + "px";
        var g = wires.getContext("2d");
        if (!g) return;
        g.setTransform(1,0,0,1,0,0);
        g.clearRect(0,0,wires.width,wires.height);
        g.setTransform(density,0,0,density,0,-top*density);
        var targets = new Map(),
            connected = [];
        function key(row, id) {
            return JSON.stringify([row.dataset.sourceType || "", row.dataset.scope || "", id]);
        }
        var now = performance.now();
        rows.forEach(function (row) {
            var id = row.dataset.nativeId;
            if (id) {
                var name = key(row, id);
                targets.set(name, targets.has(name) ? null : row);
            }
        });
        rows.forEach(function (row) {
            if (!row.dataset.replyId) return;
            var parent = targets.get(key(row, row.dataset.replyId));
            if (!parent || parent === row) return;
            var a = parent.querySelector(".studio-jack"),
                b = row.querySelector(".studio-jack");
            if (!a || !b) return;
            var ax = parent.offsetLeft + a.offsetLeft + a.offsetWidth / 2,
                ay = parent.offsetTop + a.offsetTop + a.offsetHeight / 2;
            var bx = row.offsetLeft + b.offsetLeft + b.offsetWidth / 2,
                by = row.offsetTop + b.offsetTop + b.offsetHeight / 2;
            // A hidden parent should not look as though it connects to an unrelated visible row.
            if (Math.min(ay, by) < top || Math.max(ay, by) > top + visibleHeight) return;
            var lane = 3 + (connected.length % 3) * 5;
            var progress = motion.matches || document.hidden ? 1 : Math.min(1, (now - row.studioPlugTime) / 460);
            function line(color, lineWidth, dy) {
                g.strokeStyle = color;
                g.lineWidth = lineWidth;
                g.lineCap = "round";
                g.beginPath();
                g.moveTo(ax, ay + dy);
                if (progress >= 1) g.bezierCurveTo(lane, ay + dy + 8, lane, by + dy + 7, bx, by + dy);
                else {
                    for (var step = 1; step <= 30; step++) {
                        var t = Math.min(step / 30, progress),
                            u = 1 - t;
                        g.lineTo(
                            u * u * u * ax + 3 * u * t * lane + t * t * t * bx,
                            u * u * u * ay +
                                3 * u * u * t * (ay + 8) +
                                3 * u * t * t * (by + 7) +
                                t * t * t * by +
                                dy
                        );
                        if (t >= progress) break;
                    }
                }
                g.stroke();
            }
            line("#23180f", 6, 1);
            line("#a76735", 4.5, 0);
            line("#edba79", 1.3, -0.8);
            connected.push([ax, ay]);
            if (progress >= 1) connected.push([bx, by]);
            else scheduleScene();
        });
        connected.forEach(function (p) {
            g.beginPath();
            g.fillStyle = "#eca966";
            g.arc(p[0], p[1], 3.6, 0, Math.PI * 2);
            g.fill();
        });
    }
    function syncScene() {
        redraw = 0;
        var rows = studioRows();
        list.classList.toggle("studio-live", !!rows.length);
        if (style === "thermal") list.parentNode.classList.toggle("studio-printer", !!rows.length);
        var overrun = Math.max(0, list.offsetHeight - list.parentNode.clientHeight);
        list.parentNode.classList.toggle("studio-overflow", overrun > 0);
        list.parentNode.style.setProperty("--studio-overrun", overrun + "px");
        if (vessel && rows.length) {
            var reversed = list.parentNode.classList.contains("reverse-mode");
            var newest = reversed ? rows[0] : rows[rows.length - 1];
            var target = newest.offsetTop + Math.min(newest.offsetHeight * 0.5, 64) - vessel.offsetTop;
            var from =
                lastPole && lastPole !== newest && lastPole.parentNode === list
                    ? lastPole.offsetTop + Math.min(lastPole.offsetHeight * 0.5, 64) - vessel.offsetTop
                    : target;
            fluid.style.top = target + "px";
            if (lastPole !== newest) {
                if (poleSlide) poleSlide.cancel();
                if (!motion.matches && fluid.animate && from !== target) {
                    poleSlide = fluid.animate([{ top: from + "px" }, { top: target + "px" }], {
                        duration: 610,
                        easing: "cubic-bezier(.20,.86,.25,1)"
                    });
                }
                magneticFluid(fluid, Number(newest.dataset.specimen));
            }
            lastPole = newest;
        } else if (vessel) {
            endMotion();
            lastPole = null;
        }
        if (style === "windows" && rows.length) skyline(header, rows);
        if (style === "switchboard") drawWires(rows);
    }
    function scheduleScene() {
        if (!redraw) redraw = requestAnimationFrame(syncScene);
    }
    // Deletions, limits and late-loading chat images can move a jack or remove a lit window.
    new MutationObserver(function () {
        scheduleScene();
    }).observe(list, { childList: true });
    if (window.ResizeObserver) new ResizeObserver(scheduleScene).observe(list);
    window.addEventListener("resize", scheduleScene);
    list.addEventListener("load", scheduleScene, true);
    function decorate(row, data) {
        var seed = hash(String(data.type || "") + "/" + String(data.chatname || "")),
            c;
        row.classList.toggle("studio-paid", !!(data.hasDonation || data.donation));
        row.style.setProperty("--signal", yarn[seed % yarn.length]);
        list.classList.add("studio-live");
        switch (style) {
            case "wayfarer":
                row.classList.toggle("wayfarer-member", !!(data.membership || data.hasMembership));
                break;
            case "griffin":
            case "moonvault":
                row.classList.toggle("campaign-member", !!(data.membership || data.hasMembership));
                break;
            case "thermal":
                row.style.setProperty("--register", (sequence % 7) * 4 + "px");
                break;
            case "ferro":
                row.dataset.specimen = seed;
                scheduleScene();
                break;
            case "switchboard":
                assignReply(row, data);
                scheduleScene();
                break;
            case "jacquard":
                c = canvas("studio-selvedge", 28, 72);
                row.appendChild(c);
                weave(c, seed);
                ornament(row, "studio-shuttle");
                break;
            case "darkroom":
                var media = row.querySelector(".content-img");
                if (media) {
                    row.insertBefore(media, row.firstChild);
                    row.classList.add("studio-print");
                }
                row.style.setProperty("--frame", String(sequence % 4));
                break;
            case "blueprint":
                c = canvas("studio-drawing", 82, 66);
                row.appendChild(c);
                blueprint(c, seed);
                ornament(row, "studio-plotter");
                break;
            case "route":
                var source = String(data.type || "").toLowerCase();
                var lane =
                    source === "youtube" || source === "youtubeshorts"
                        ? 0
                        : source === "twitch"
                          ? 1
                          : source === "kick"
                            ? 2
                            : hash(source) % 3;
                row.dataset.lane = lane;
                ornament(row, "studio-stop");
                break;
            case "chladni":
                c = canvas("studio-sand", lowQuality ? 50 : 74, lowQuality ? 50 : 74);
                row.appendChild(c);
                diffraction(c, seed);
                break;
            case "caustic":
                c = canvas("studio-water", lowQuality ? 155 : 272, lowQuality ? 20 : 38);
                row.appendChild(c);
                water(c, seed);
                break;
            case "windows":
                var home = seed % 72, occupied = new Set(), previousHome;
                studioRows().forEach(function (other) {
                    if (other === row || !other.hasAttribute("data-window")) return;
                    var apartment = Number(other.dataset.window);
                    occupied.add(apartment);
                    if (other.dataset.sourceType === row.dataset.sourceType && other.dataset.chatname === row.dataset.chatname) {
                        previousHome = apartment;
                    }
                });
                if (previousHome !== undefined) home = previousHome;
                else if (occupied.size < 72) while (occupied.has(home)) home = (home + 1) % 72;
                row.dataset.window = home;
                scheduleScene();
                break;
            case "theatre":
                row.style.setProperty("--fold", (seed % 3) * 3 + "px");
                animate(header, 640, function (p) {
                    theatre(header, seed, p);
                });
                break;
            case "courier":
                animate(header, 1120, function (p) {
                    cloudPost(header, p);
                });
                break;
        }
        sequence++;
    }
    function preview(render) {
        var samples = [
            ["Mara", "kick", "What makes the light bend like that?"],
            ["Jun", "youtube", "That close-up is beautiful."],
            ["Rin", "kick", "The grooves in the glass. Watch the edge!"],
            ["Sol", "twitch", "For the next experiment!", "$10"],
            ["Pip", "youtube", "Could we see it from the other side?"],
            ["Mara", "kick", "There it is!"]
        ];
        var lines = {
            thermal: [
                "What's in the green sauce?",
                "Lemon zest and fresh dill.",
                "Saving this recipe for Sunday."
            ],
            switchboard: [
                "What makes that ticking sound?",
                "The room mic picks up everything.",
                "It's the relay under the desk!"
            ],
            jacquard: [
                "Which thread are you using?",
                "Look at that little diamond.",
                "The pattern repeats every twelve picks."
            ],
            darkroom: [
                "How did that last exposure turn out?",
                "Here's the print from the field.",
                "Look at the light on the farmhouse!"
            ],
            blueprint: [
                "Is that the final prototype?",
                "The second drawing is clearer.",
                "I'll move the mount back a little."
            ],
            route: [
                "Checking in from the night bus.",
                "Last train home here!",
                "Made the connection with a minute to spare."
            ],
            windows: [
                "My kitchen light's still on.",
                "The whole block is watching.",
                "Good evening from the top floor!"
            ],
            theatre: [
                "Who's hiding in the wings?",
                "Here comes the little fox.",
                "That entrance deserves an encore!"
            ],
            courier: [
                "Any post from the islands?",
                "One parcel over the ridge!",
                "The windsock says we're clear to land."
            ]
        };
        if (style === "wayfarer") {
            samples = [
                ["Rowan", "twitch", "The map ends at the old watchtower."],
                ["Juniper", "youtube", "I light my lantern and take the first watch.", "", "Member"],
                ["Bramble", "twitch", "For the party's next round at the inn!", "100 Bits"],
                ["Wren", "kick", "I rolled a twenty. What do I see?"]
            ];
        } else if (style === "griffin") {
            samples = [
                ["Fen", "twitch", "I ask the innkeeper who left the lantern burning."],
                ["Juniper", "youtube", "There's a map tucked under our mugs.", "", "Member"],
                ["Pip", "twitch", "First round is on me!", "100 Bits"],
                ["Rowan", "kick", "I'll keep an eye on the door."]
            ];
        } else if (style === "moonvault") {
            samples = [
                ["Lyra", "youtube", "Those stars weren't there last night."],
                ["River", "twitch", "I turn the brass ring until the moons align.", "", "Subscriber"],
                ["Sol", "youtube", "One more roll under the stars!", "$5.00"],
                ["Wren", "kick", "Does the blue crystal cast a shadow?"]
            ];
        }
        if (lines[style])
            lines[style].forEach(function (line, i) {
                samples[i][2] = line;
            });
        var count = 0;
        function next() {
            var n = count++,
                item = samples[n % samples.length],
                data = {
                    id: "sample-" + n,
                    type: item[1],
                    chatname: item[0],
                    chatmessage: item[2],
                    textonly: true,
                    hasDonation: item[3] || "",
                    meta: { messageId: "native-" + n }
                };
            if (n % samples.length === 2) data.meta.reply = { messageId: "native-" + (n - 2) };
            if (item[4]) data.membership = item[4];
            if (style === "darkroom" && n % samples.length === 1)
                data.contentimg = "../overlays/thumbs/storm-field.webp";
            render(data, "preview");
        }
        next();
        next();
        next();
        setInterval(next, 2800);
    }
    return { decorate: decorate, preview: preview };
}
