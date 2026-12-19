(function () {
	'use strict';
	var selectedTheme=new URLSearchParams(location.search).get('theme');
	if (selectedTheme==='nes' || selectedTheme==='n64' || selectedTheme==='crossover') { window.SSNConsolePicker(selectedTheme); return; }
	var art = window.SSNPalArt, cast = art.cast, current = 'fox', tint = '';
	var roster = document.getElementById('roster'), find = document.getElementById('find');
	var colors = document.getElementById('colors'), copy = document.getElementById('copy');
	var scene = document.getElementById('scene'), g = scene.getContext('2d');
	var command = document.getElementById('command'), frames = [], reset;
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
	var theme = document.getElementById('theme'), poly = window.SSNPoly64;
	var polyMode = new URLSearchParams(location.search).get('theme') === 'poly64' && !!poly;
	var actor, stage, panorama, yaw=.32, dragging=false, startX, timer;
	// A faceted grass island, drawn once behind the animated model.
	function island() {
		var canvas = document.createElement('canvas');
		canvas.width=336; canvas.height=192;
		var p=canvas.getContext('2d'), sky=p.createLinearGradient(0,0,0,170);
		sky.addColorStop(0,'#5139ad'); sky.addColorStop(.5,'#c078df'); sky.addColorStop(1,'#ffb981');
		p.fillStyle=sky; p.fillRect(0,0,336,192);
		function face(color,points) {
			p.fillStyle=color;
			p.beginPath();
			for (var i=0; i<points.length; i+=2) p.lineTo(points[i],points[i+1]);
			p.closePath(); p.fill();
		}
		for (var i=0; i<50; i++) {
			var x=i*61%336, y=i*i*53%90;
			p.fillStyle='#ffeecb'; p.fillRect(x,y,1.3,1.3);
			if (i%7===1) { p.fillRect(x-2,y,5,1); p.fillRect(x,y-2,1,5); }
		}
		p.fillStyle='#fff1ad'; p.beginPath(); p.arc(265,67,28,0,Math.PI*2); p.fill();
		for (i=-1; i<8; i++) {
			var a=50*i, peak=70+(i*i*13)%49;
			face('#8166c5',[a-26,168,a+13,peak,a+50,peak+23,a+92,168]);
			face('#6357b3',[a+13,peak,a+50,peak+23,a+92,168,a+27,168]);
			face('#f3bdff',[a,peak+29,a+13,peak,a+50,peak+23,a+29,peak+17,a+27,peak+24,a+14,peak+17]);
		}
		face('#454583',[0,111,51,132,99,117,220,150,296,104,336,112,336,192,0,192]);
		face('#313363',[0,126,99,149,197,143,300,137,336,116,336,192,0,192]);
		face('#794240',[68,157,113,124,222,124,268,157,241,192,94,192]);
		face('#b5603f',[68,157,149,167,94,192]);
		face('#543454',[149,167,221,165,185,192]);
		face('#b4eb53',[68,157,113,124,222,124,268,157,220,173,110,173]);
		face('#6ebe42',[113,124,168,160,68,157,110,173,220,173,268,157]);
		face('#43965d',[68,157,110,173,220,173,268,157,261,167,220,180,110,180,74,166]);
		face('#34705b',[68,157,110,173,110,180,74,166]);
		return canvas;
	}
	function drawModel() {
		if (!panorama) panorama=island();
		if (!stage) stage=poly.view(208);
		var t=reduced.matches ? 0 : performance.now()/1000;
		var pose=t%7>5.5 ? 'wave' : 'idle';
		g.drawImage(panorama,0,0);
		g.fillStyle='rgba(25,27,49,.36)';
		g.beginPath(); g.ellipse(168,151,42,8,0,0,Math.PI*2); g.fill();
		g.drawImage(stage.draw(actor,pose,t,yaw),64,-37);
	}
	function tile(item) {
		if (!polyMode || item.url) return art.picture(item,'','','idle').canvas;
		var image=poly.view(128);
		return image.draw(poly.model(item,'',''),'idle',0,.33);
	}
	function setTheme() {
		polyMode=theme.value==='poly64' && !!poly;
		document.querySelector('.picker').classList.toggle('poly64',polyMode);
		document.getElementById('tricks64').hidden=!polyMode;
		document.querySelector('.intro .guide').href='games-gallery.html'+(polyMode?'?theme=poly64':'')+'#pixelpals';
		Array.from(roster.children).forEach(function (button) {
			if (cast[button.value].url) return;
			var img=tile(cast[button.value]);
			img.setAttribute('aria-hidden','true');
			button.replaceChild(img,button.firstChild);
		});
		clearInterval(timer);
		timer=setInterval(function () { if (!reduced.matches) draw(); },polyMode ? 65 : 260);
		update();
	}
	function rotate(delta) {
		yaw+=delta;
		draw();
	}
	scene.onpointerdown=function (e) {
		if (!actor) return;
		dragging=true; startX=e.clientX; scene.setPointerCapture(e.pointerId);
	};
	scene.onpointermove=function (e) {
		if (!dragging) return;
		rotate((e.clientX-startX)*.025); startX=e.clientX;
	};
	scene.onlostpointercapture=scene.onpointercancel=scene.onpointerup=function () { dragging=false; };
	scene.onkeydown=function (e) {
		if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
			rotate(e.key==='ArrowLeft' ? -.36 : .36);
			e.preventDefault();
		}
	};
	theme.onchange=function () {
		if (theme.value==='nes' || theme.value==='n64' || theme.value==='crossover') {
			var next=new URL(location.href); next.searchParams.set('theme',theme.value); location.replace(next.href); return;
		}
		setTheme();
		var url=new URL(location.href);
		if (polyMode) url.searchParams.set('theme','poly64');
		else url.searchParams.delete('theme');
		try { history.replaceState(null,'',url); } catch (_) {}
	};
	function draw() {
		if (document.hidden) return;
		if (actor) return drawModel();
		if (!frames.length) return;
		var t = reduced.matches ? 0 : Math.floor(performance.now()/260);
		var sky = g.createLinearGradient(0,0,0,88);
		sky.addColorStop(0,'#161637'); sky.addColorStop(0.63,'#574088'); sky.addColorStop(1,'#ff9d92');
		g.fillStyle = sky; g.fillRect(0,0,168,96);
		for (var i = 0; i < 38; i++) {
			g.fillStyle = (i+t)%8 === 0 ? '#fffabb' : '#ccbae0';
			g.fillRect((i*47)%168,(i*i*29)%59,1,1);
		}
		g.fillStyle = '#ffefb9'; g.fillRect(135,13,14,10); g.fillRect(137,11,10,14);
		for (i = 0; i < 42; i++) {
			g.fillStyle = '#433571'; g.fillRect(i*4,Math.round(65+10*Math.sin(i/3)),4,34);
			g.fillStyle = '#252547'; g.fillRect(i*4,Math.round(74+6*Math.sin(i/2)),4,24);
		}
		g.fillStyle = '#78e2b1'; g.fillRect(0,84,168,3);
		g.fillStyle = '#20605e'; g.fillRect(0,87,168,3);
		g.fillStyle = '#161637'; g.fillRect(0,90,168,6);
		for (i = 0; i < 168; i+=13) {
			g.fillStyle = '#424065'; g.fillRect(i,91,10,3);
			g.fillStyle = '#4faca1'; g.fillRect(i,86,4,3);
		}
		g.imageSmoothingEnabled = false;
		g.drawImage(frames[t%frames.length],36,-5,96,96);
	}
	function update() {
		var item = cast[current];
		colors.hidden = !!item.url;
		var color = item.url ? '' : tint;
		actor=polyMode && !item.url ? poly.model(item,color,'') : null;
		yaw=.32;
		scene.width=actor ? 336 : 168; scene.height=actor ? 192 : 96;
		scene.tabIndex=actor ? 0 : -1;
		scene.title=actor ? 'Drag or use the arrow keys to turn your character' : '';
		scene.setAttribute('aria-hidden',actor ? 'false' : 'true');
		scene.setAttribute('aria-label',actor ? current + '. ' + scene.title : '');
		frames = actor ? [] : ['idle','step','idle','step','idle','wave','cheer','wave'].map(function (frame) {
			return art.picture(item,color,'',frame).canvas;
		});
		draw();
		command.textContent = '!avatar ' + (color ? color + ' ' : '') + current;
		copy.textContent = 'Copy command';
		Array.from(roster.children).forEach(function (b) { b.setAttribute('aria-pressed',b.value === current); });
		Array.from(colors.children).forEach(function (b) { b.setAttribute('aria-pressed',b.value === tint); });
	}
	function filter() {
		var q = find.value.trim().toLowerCase(), count = 0;
		Array.from(roster.children).forEach(function (b) {
			b.hidden = b.value.indexOf(q) < 0;
			if (!b.hidden) count++;
		});
		document.getElementById('empty').hidden = !!count;
	}
	function append(names) {
		names.forEach(function (name) {
			var btn = document.createElement('button'), img = tile(cast[name]);
			btn.type = 'button'; btn.value = name;
			if (cast[name].url) {
				cast[name].img.onload = function () {
					var tile = art.picture(cast[name],'','','idle').canvas;
					tile.setAttribute('aria-hidden','true');
					btn.replaceChild(tile,img);
					if (current === name) update();
				};
				cast[name].img.onerror = function () { btn.disabled = true; btn.title = 'Image unavailable'; };
			}
			img.setAttribute('aria-hidden','true');
			btn.appendChild(img);
			btn.appendChild(document.createTextNode(name));
			btn.onclick = function () { current = name; update(); };
			roster.appendChild(btn);
		});
		filter();
		update();
	}
	[''].concat(Object.keys(art.colors)).forEach(function (key) {
		var btn = document.createElement('button');
		btn.type = 'button'; btn.value = key;
		btn.title = key || 'Original color'; btn.setAttribute('aria-label',btn.title);
		if (key) btn.style.setProperty('--swatch',art.colors[key][0]);
		btn.onclick = function () { tint = key; update(); };
		colors.appendChild(btn);
	});
	find.oninput = filter;
	document.getElementById('random').onclick = function () {
		var list = Object.keys(cast).filter(function (name) {
			return name !== current && (!cast[name].url || cast[name].img.naturalWidth);
		});
		current = list[Math.floor(Math.random()*list.length)];
		find.value = ''; filter(); update();
	};
	copy.onclick = function () {
		var value = command.textContent;
		function manual() { window.prompt('Copy this command into chat',value); }
		if (!navigator.clipboard || !navigator.clipboard.writeText) return manual();
		navigator.clipboard.writeText(value).then(function () {
			if (command.textContent !== value) return;
			copy.textContent = 'Copied';
			clearTimeout(reset);
			reset = setTimeout(function () { copy.textContent = 'Copy command'; },1700);
		},manual);
	};
	theme.value=polyMode ? 'poly64' : '';
	setTheme();
	append(Object.keys(cast));
	var url = new URLSearchParams(location.search).get('sprites');
	if (url) {
		var status = document.getElementById('pack-status');
		status.hidden = false;
		status.textContent = 'Loading extra characters...';
		art.loadPack(url,function (count) {
			if (!count) { status.textContent = 'No extra characters loaded. Check the sprite list URL.'; return; }
			status.hidden = true;
			append(Object.keys(cast).filter(function (name) { return cast[name].url; }));
		});
	}
})();
