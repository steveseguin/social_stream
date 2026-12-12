/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	window.SSNConsolePicker=function (theme) {
		var C=window.SSNConsolePals, params=new URLSearchParams(location.search), cast=C.catalog(theme);
		var scene=document.getElementById('scene'), g=scene.getContext('2d'), roster=document.getElementById('roster');
		var search=document.getElementById('find'), choose=document.getElementById('theme'), copy=document.getElementById('copy');
		var active='', cache={}, yaw=.4, drag=null, tiles=[], timer, options=document.getElementById('pal-import');
		var reduced=matchMedia('(prefers-reduced-motion: reduce)'), n64=theme==='n64', status=document.getElementById('pack-status');
		document.getElementById('colors').hidden=true; options.hidden=false; choose.value=theme;
		document.getElementById('console-tricks').hidden=false;
		document.querySelector('.picker').classList.toggle('console64',n64);
		scene.width=336; scene.height=192; scene.tabIndex=n64?0:-1;
		scene.setAttribute('aria-label','Animated character preview'); scene.setAttribute('aria-hidden','false');
		var guide=new URL(document.querySelector('.intro .guide').href); guide.searchParams.set('theme',theme);
		if (params.get('palpack')) guide.searchParams.set('palpack',params.get('palpack'));
		document.querySelector('.intro .guide').href=guide.href;
		function select(id) {
			active=id; cache={}; yaw=.4;
			var item=cast[id]; document.getElementById('command').textContent='!avatar '+id;
			document.getElementById('pal-game').textContent=item.game+(item.game?'  /  ':'')+item.ability;
			Array.from(roster.children).forEach(function (b) { b.setAttribute('aria-pressed',String(b.value===id)); });
			copy.textContent='Copy command'; draw();
		}
		function draw() {
			if (document.hidden || !active) return;
			var t=reduced.matches ? 0 : performance.now()/1000, item=cast[active], pose=['idle','walk','special','dance'][Math.floor(t/2)%4];
			var sky=g.createLinearGradient(0,0,0,160);
			sky.addColorStop(0,n64?'#3f538a':'#17294e'); sky.addColorStop(1,n64?'#c4b3ae':'#915977');
			g.fillStyle=sky; g.fillRect(0,0,336,192);
			g.fillStyle=n64?'#819292':'#483866';
			for (var i=0;i<22;i++) {
				var x=i*18,y=95+Math.sin(i*1.07)*16;
				g.beginPath(); g.moveTo(x-26,163); g.lineTo(x+10,y); g.lineTo(x+44,163); g.fill();
			}
			g.fillStyle=n64?'#547554':'#264c53'; g.fillRect(0,158,336,34);
			g.fillStyle=n64?'#9ebd76':'#71b78c'; g.fillRect(0,158,336,4);
			g.fillStyle='rgba(21,29,42,.35)'; g.beginPath(); g.ellipse(168,160,42,7,0,0,Math.PI*2); g.fill();
			C.draw(g,item,168,161,item.model?126:Math.min(146,item.height*1.45),pose,t,1,yaw,cache);
			if (item.failed && !item.poster) { g.fillStyle='white'; g.textAlign='center'; g.font='14px sans-serif'; g.fillText('Model unavailable',168,95); }
			tiles=tiles.filter(function (tile) {
				if (tile.btn.hidden) return true;
				var box=tile.btn.getBoundingClientRect();
				if (box.bottom<0 || box.top>innerHeight+100) return true;
				var it=tile.item, ctx=tile.canvas.getContext('2d');
				if (it.poster && C.picture(it)) { ctx.drawImage(it.img,0,0,100,100); return false; }
				if (it.poster && !it.img.complete) return true;
				return !C.draw(ctx,it,50,89,it.model?73:Math.min(80,it.height*.8),'idle',0,1,.4,tile.cache);
			});
		}
		function filter() {
			var q=search.value.trim().toLowerCase(), count=0;
			Array.from(roster.children).forEach(function (b) { b.hidden=b.dataset.search.indexOf(q)<0; if (!b.hidden) count++; });
			document.getElementById('empty').hidden=count>0; draw();
		}
		function populate() {
			roster.textContent=''; tiles=[];
			Object.keys(cast).forEach(function (id) {
				var it=cast[id], b=document.createElement('button'), cv=document.createElement('canvas');
				cv.width=cv.height=100; cv.setAttribute('aria-hidden','true');
				b.type='button'; b.value=id; b.dataset.search=[id,it.label,it.game].join(' ').toLowerCase(); b.title=it.game;
				b.appendChild(cv); b.appendChild(document.createTextNode(it.label)); b.onclick=function () { select(id); };
				roster.appendChild(b); tiles.push({btn:b,item:it,canvas:cv,cache:{}});
			});
			select(cast[active]?active:Object.keys(cast)[0]); filter();
		}
		search.oninput=filter;
		document.getElementById('random').onclick=function () {
			var matches=Array.from(roster.children).filter(function (b) { return !b.hidden; });
			if (matches.length) select(matches[Math.floor(Math.random()*matches.length)].value);
		};
		copy.onclick=function () {
			var value='!avatar '+active;
			function manual() { window.prompt('Copy this command into chat',value); }
			if (!navigator.clipboard) return manual();
			navigator.clipboard.writeText(value).then(function () { copy.textContent='Copied'; },manual);
		};
		choose.onchange=function () {
			var url=new URL(location.href); if (choose.value) url.searchParams.set('theme',choose.value); else url.searchParams.delete('theme');
			location.replace(url.href);
		};
		scene.onpointerdown=function (e) { if (n64) { drag=e.clientX; scene.setPointerCapture(e.pointerId); } };
		scene.onpointermove=function (e) { if (drag!==null) { yaw+=(e.clientX-drag)*.022; drag=e.clientX; draw(); } };
		scene.onlostpointercapture=scene.onpointercancel=scene.onpointerup=function () { drag=null; };
		scene.onkeydown=function (e) { if (n64 && (e.key==='ArrowLeft'||e.key==='ArrowRight')) { e.preventDefault(); yaw+=e.key==='ArrowLeft'?-.35:.35; draw(); } };
		document.addEventListener('palpackimport',function (event) {
			cast=C.catalog(theme,event.detail,location.href);
			var added=event.detail[theme]; if (added && added.length) active=added[0].id;
			guide.searchParams.set('palpack','local'); document.querySelector('.intro .guide').href=guide.href;
			populate();
		});
		populate();
		if (params.get('palpack')) C.loadPack(params.get('palpack')).then(function (result) {
			cast=C.catalog(theme,result.pack,result.root); populate();
		},function (err) { status.hidden=false; status.textContent=err.message; });
		timer=setInterval(draw,n64?90:120);
		window.addEventListener('pagehide',function () { clearInterval(timer); });
	};
})();
