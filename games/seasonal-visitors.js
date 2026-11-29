/* Shared artwork for the two chat games and their session-free Overlay Studio presets. */
(function () {
	'use strict';
	var W = 270, H = 166;
	function shape(g, path, fill, edge, width) {
		var p = new Path2D(path);
		if (fill) { g.fillStyle = fill; g.fill(p); }
		if (edge) { g.strokeStyle = edge; g.lineWidth = width || 1.2; g.stroke(p); }
	}
	function oval(g, x, y, rx, ry, tilt, fill, edge) {
		g.beginPath(); g.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
		g.fillStyle = fill; g.fill();
		if (edge) { g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke(); }
	}
	function shade(g, x, y, x2, y2, a, b) {
		var grad = g.createLinearGradient(x, y, x2, y2); grad.addColorStop(0, a); grad.addColorStop(1, b); return grad;
	}
	function ease(a, b, t) {
		var v = Math.max(0, Math.min(1, (t - a) / (b - a))); return v * v * (3 - 2 * v);
	}
	function berry(g, x, y, size) {
		g.save(); g.translate(x, y); g.scale(size, size);
		oval(g, 0, 0, 5.4, 5, -0.4, shade(g, -3,-4, 3,4, '#ed6a53','#762438'), '#723137');
		oval(g,-1.9,-2,1.7,0.85,-0.5,'#ffb58a');
		shape(g, 'M2 2 l1 -1 l1 1', null, '#66263b', 0.9); g.restore();
	}
	function evergreen(g) {
		shape(g, 'M-6 26 Q22 24 49 7 M14 23 Q27 13 34 -1', null, '#765143', 3);
		for (var twig = 0; twig < 5; twig++) {
			g.save(); g.translate(twig * 8 - 6, 25 - twig * 3.4); g.rotate(-0.67 + twig % 3 * 0.43);
			shape(g,'M0 0 Q12 -6 26 -4',null,'#526648',1.4);
			for (var i = 0; i < 13; i++) {
				var x = i * 1.8, y = -Math.sin(i / 13 * 2.1) * 4;
				for (var s = -1; s <= 1; s += 2) {
					var len = (8 + Math.sin(i * 2.3 + twig) * 2) * (1 - i / 19);
					g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x+3, y+s*2, x+len*0.82, y+s*len);
					g.strokeStyle = i % 3 ? (s < 0 ? '#628871' : '#315c4b') : '#83977d'; g.lineWidth = 1.5; g.stroke();
				}
			}
			g.restore();
		}
	}
	function lights(g, pull, repaired, time) {
		var x = 144 - 10 * pull, y = 82 + 8 * pull - 18 * repaired, slack = 21 - 10 * repaired;
		g.beginPath(); g.moveTo(-4, 20); g.quadraticCurveTo(53, 78, 82, 39); g.quadraticCurveTo(113, 53 + slack, x, y - 7);
		g.strokeStyle = '#334c45'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#91a589'; g.lineWidth = 0.65; g.stroke();
		var lamps = [[29,45],[58,50],[81,39],[111,59 - 5*repaired],[x,y - 7]];
		lamps.forEach(function (lamp, i) {
			var lx = lamp[0], ly = lamp[1], on = i !== 4 || repaired > 0.4;
			g.save(); g.translate(lx, ly); g.rotate(Math.sin(i * 2 + time * 3) * (i === 4 ? pull * 0.23 : 0.035));
			if (on) {
				var glow = g.createRadialGradient(0,7,0,0,7,13);
				glow.addColorStop(0,'rgba(255,207,118,.56)'); glow.addColorStop(1,'rgba(255,183,88,0)');
				g.fillStyle = glow; g.fillRect(-13,-6,26,26);
			}
			shape(g,'M-2 0 L2 0 L2 4 L-2 4 Z','#5b6350');
			oval(g,0,7,2.7,4.6,0,on?'#ffe8ac':'#969c82','#8a785a'); g.restore();
		});
		evergreen(g);
	}
	function mouse(g, paw, blink, time, tipX, tipY) {
		var fur = shade(g,-24,-28,14,10,'#caa387','#785b50');
		shape(g,'M-26 0 C-49 2 -46 -15 -65 -8 C-73 -3 -77 -6 -79 -9',null,'#996961',2.6);
		shape(g,'M-32 3 C-32 -10 -29 -24 -13 -30 Q-1 -35 8 -22 C23 -14 14 5 2 8 Q-17 13 -32 3 Z',fur,'#503e39');
		oval(g,-17,7,11,3.3,-0.04,'#bd8c7c','#69514b'); oval(g,6,6,7.8,2.8,-0.16,'#d7a495','#69514b');
		shape(g,'M-19 -14 Q-17 -21 -11 -24 M-22 -9 l3 -4 M-8 -23 l3 -2',null,'#d4b299',1.2);
		g.save(); g.translate(7,-23); g.rotate(0.04 * Math.sin(time * 4) - paw * 0.11);
		oval(g,1,-16,7.7,10,-0.36,'#a77d71','#6c4f48');
		shape(g,'M-8 -11 C-8 -24 7 -30 18 -20 Q25 -12 37 -10 Q37 -5 22 -2 C9 8 -1 9 -8 -1 Z',shade(g,0,-22,16,2,'#b18b75','#e0c2a2'),'#624c43');
		oval(g,-4,-17,10,11,-0.65,'#ceae97','#6b524b'); oval(g,-4,-17,6.2,7.6,-0.6,'#bd8983');
		oval(g,17,-14,2.9,blink?0.7:3.2,0,'#292525'); if (!blink) oval(g,17.7,-15.2,0.9,0.9,0,'#fff5d9');
		oval(g,36,-9.5,2.7,2.1,0,'#69464a');
		shape(g,'M29 -7 Q40 -9 47 -7 M28 -5 Q39 -3 43 0',null,'#83685d',0.75);
		g.restore();
		shape(g,'M-7 -23 Q3 -16 14 -22 L16 -17 Q7 -12 -7 -17 Z',shade(g,-5,-24,10,-12,'#d95855','#842e39'),'#70373c');
		shape(g,'M-7 -20 Q-15 -18 -18 -9 L-24 -7 L-19 -5 Q-10 -8 -4 -18 Z','#af4044','#773738');
		shape(g,'M-16 -10 l4 2 M-13 -14 l4 2',null,'#e9b273',1.4);
		var hx = 25 + (tipX - 25) * paw, hy = -21 + (tipY + 21) * paw;
		g.beginPath(); g.moveTo(8,-15); g.quadraticCurveTo(17,-11,hx-3,hy-1);
		g.quadraticCurveTo(hx+3,hy-4,hx+2,hy+1); g.quadraticCurveTo(19,-4,9,-9);
		g.fillStyle = '#c9a18a'; g.fill(); g.strokeStyle = '#725447'; g.lineWidth = 1.1; g.stroke();
	}
	function turkey(g, peck, hasBerry, time) {
		var band = ['#a24e37','#ba663b','#b87849','#b7653a','#9b4633','#95513b','#694a45'];
		g.save(); g.translate(-9,-7);
		for (var i = 0; i < band.length; i++) {
			g.save(); g.rotate(-1.62 + i * 0.22 + Math.sin(time*3) * 0.025);
			shape(g,'M0 0 C-6 -11 -13 -29 -9 -41 Q-5 -53 1 -49 C11 -42 8 -13 1 0 Z',shade(g,0,-47,0,0,'#d9a16a',band[i]),'#624338');
			shape(g,'M-9 -38 Q-2 -32 6 -37 M-7 -30 Q1 -26 6 -31',null,'#774b40',2.7);
			shape(g,'M0 -3 L-1 -41',null,'#edc18a',0.9); g.restore();
		}
		g.restore();
		shape(g,'M-7 6 L-8 17 L-15 19 M-8 17 L-2 19 M8 7 L11 17 L6 20 M11 17 L18 18',null,'#9c6547',2.2);
		oval(g,-2,-7,25,20,-0.12,shade(g,-4,-24,7,12,'#975e44','#553c38'),'#523d37');
		shape(g,'M-17 -12 Q-1 -28 14 -10 Q7 5 -12 7 Q-8 3 -7 1 Q-15 4 -18 3 Z',shade(g,0,-18,5,6,'#c18c5d','#895841'),'#624130');
		shape(g,'M-11 -6 Q-1 -12 6 -9 M-12 -2 Q-2 -7 5 -6 M-9 1 Q-2 -2 3 -2',null,'#e4b27a',1.5);
		g.save(); g.translate(14,-13); g.rotate(peck * 1.00);
		shape(g,'M-2 7 Q0 -3 6 -10 Q10 -18 8 -27 Q7 -37 17 -38 Q28 -38 29 -29 Q31 -22 22 -18 Q15 -13 13 -2 Q11 7 4 9 Z',shade(g,9,-37,7,6,'#739a9b','#ad7867'),'#654a42');
		shape(g,'M23 -28 L37 -24 L23 -21 Z','#e3b06a','#866446');
		shape(g,'M23 -28 Q31 -32 28 -21 Q30 -13 26 -12 Q20 -15 23 -22 Z','#be5451','#913f42');
		oval(g,20,-30,2.3,2.4,0,'#302b2c'); oval(g,20.6,-30.9,0.7,0.65,0,'#fff');
		if (hasBerry) berry(g,37,-23,0.93);
		g.restore();
	}
	function mount(root, options) {
		var canvas = document.createElement('canvas'), g = canvas.getContext('2d');
		var mouseVisit = options.kind === 'mouse', right = options.side === 'right';
		var started = 0, lastVisit = -Infinity, active = false, carried = false, fixed = false, timer = 0, frame = 0, stopped = false;
		var cooldown = 15000, seconds = options.interval, reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		canvas.setAttribute('aria-hidden','true');
		canvas.style.cssText = 'position:absolute;bottom:0;pointer-events:none;' + (right ? 'right:0;transform:scaleX(-1)' : 'left:0');
		root.appendChild(canvas);
		function paint(t) {
			g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); g.clearRect(0,0,W,H); g.lineCap = g.lineJoin = 'round';
			var arrive = ease(0,2,t), leave = ease(5.45,7.45,t), reach = ease(2.25,3.35,t) * (1 - ease(3.9,4.8,t));
			var repaired = fixed ? 1 : ease(3.78,4.91,t), peck = ease(2.5,3.55,t) * (1 - ease(3.76,4.66,t));
			if (mouseVisit) lights(g, reach, repaired, t);
			else {
				shape(g,'M-3 155 Q47 143 98 152 Q123 156 158 151',null,'#85543a',2.3);
				for (var i = 0; i < 6; i++) {
					var lx = 20 + i * 18, ly = 149 + Math.cos(i) * 2;
					g.save(); g.translate(lx,ly); g.rotate(i % 2 ? 0.4 : -0.7);
					shape(g,'M0 0 Q-12 -1 -19 -10 Q-6 -13 0 0 Z',i % 2 ? '#b77f40':'#af563b','#795036'); g.restore();
				}
				berry(g,144,143,0.8); berry(g,153,144,0.9);
				if (!carried && (!active || t < 3.6)) berry(g,158.4,135.7,0.93);
			}
			if (!active) return;
			// Both visitors back out after completing their little task.
			var x = (-63 + 168 * arrive) - 177 * leave;
			var walking = (1 - ease(1.45,2.2,t)) + ease(5.4,6.5,t);
			var bounce = reduced ? 0 : Math.sin(t * 13) * 1.8 * walking;
			g.save(); g.translate(x, (mouseVisit ? 122 : 130) + bounce);
			if (mouseVisit) {
				var grip = ease(1.8,2.55,t) * (1-ease(4.02,4.82,t));
				mouse(g, grip, t > 4.98 && t < 5.14, t, 144 - 10 * reach - x, 82 + 8 * reach - 18 * repaired - 122 - bounce);
			} else turkey(g, peck, t >= 3.6, t);
			g.restore();
		}
		function resize() {
			var w = Math.min(root.clientWidth * 0.44, root.clientHeight * 0.48) * options.size;
			w = Math.max(1, Math.min(w, root.clientWidth, root.clientHeight * W/H));
			var h = w * H/W, d = Math.min(window.devicePixelRatio || 1, 2);
			canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
			canvas.width = Math.round(w * d); canvas.height = Math.max(1,Math.round(h * d));
			paint(active ? (performance.now()-started)/1000 : 0);
		}
		function tick(now) {
			if (stopped) return;
			var t = Math.max(0,(now-started)/1000);
			if (t >= 7.5) {
				active = false; fixed = mouseVisit; carried = !mouseVisit; paint(0);
				if (seconds > 0) timer = setTimeout(visit, Math.max(seconds * 1000, cooldown - (now - lastVisit)));
				return;
			}
			paint(t); frame = requestAnimationFrame(tick);
		}
		function visit() {
			var now = performance.now();
			if (stopped || active || now - lastVisit < cooldown - 1) return;
			clearTimeout(timer); lastVisit = now; started = now; active = true; fixed = false; carried = false;
			frame = requestAnimationFrame(tick);
		}
		window.addEventListener('resize', resize); resize();
		if (seconds > 0) visit();
		return { visit: visit, stop: function () {
			stopped = true; clearTimeout(timer); cancelAnimationFrame(frame); window.removeEventListener('resize',resize); canvas.remove();
		} };
	}
	window.SSNSeasonalVisitor = mount;
	var kind = document.body.getAttribute('data-visitor');
	if (!kind) return;
	var K = window.SSNArcade;
	var visitor = mount(document.body, { kind: kind, side: K.align.indexOf('right') >= 0 ? 'right':'left',
		size: K.scale, interval: K.num('interval', K.demo ? 9 : 75, 0, 900) });
	if (!K.demo) {
		K.onChat(function (msg) { if (!msg.private && !msg.event && msg.lower === '!visit') visitor.visit(); });
		// The arcade loop drains queued chat bursts. Standalone decorations can sleep between visits.
		if (['session','room','s','id'].some(function (key) { return K.params.get(key); })) { K.loop(function () {}); K.start(); }
	}
})();
