/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	window.SSNConsolePicker=function (theme) {
		var C=window.SSNConsolePals, params=new URLSearchParams(location.search), cast=C.catalog(theme);
		var scene=document.getElementById('scene'), g=scene.getContext('2d'), roster=document.getElementById('roster');
		var search=document.getElementById('find'), choose=document.getElementById('theme'), copy=document.getElementById('copy');
		var visibleTiles=new Set(), watch, selectedButton, buttons=new Map();
		var active='', cache={}, yaw=.4, drag=null, tiles=[], timer, options=document.getElementById('pal-import');
		var reduced=matchMedia('(prefers-reduced-motion: reduce)'), n64=theme==='n64'||theme==='crossover', status=document.getElementById('pack-status');
		document.getElementById('colors').hidden=true; options.hidden=false; choose.value=theme;
		document.getElementById('console-tricks').hidden=false;
		document.getElementById('crossover-pellets').hidden=theme!=='crossover';
		document.querySelector('.picker').classList.toggle('console64',n64);
		scene.width=336; scene.height=192; scene.tabIndex=n64?0:-1;
		scene.setAttribute('aria-label','Animated character preview'); scene.setAttribute('aria-hidden','false');
		var guide=new URL(document.querySelector('.intro .guide').href); guide.searchParams.set('theme',theme);
		if (params.get('palpack')) guide.searchParams.set('palpack',params.get('palpack'));
		document.querySelector('.intro .guide').href=guide.href;
		var favorites=new Set(), star=document.getElementById('star-pal'), copyCast=document.getElementById('copy-cast');
		var previewMotion=document.getElementById('preview-motion');
		previewMotion.hidden=false; previewMotion.onchange=draw;
		if (theme==='crossover') {
			document.getElementById('cast-builder').hidden=false;
			var saved=params.get('palfavorites');
			if (saved===null) try { saved=localStorage.getItem('ssn:pals:favorite-ids'); } catch (_) {}
			(saved||'').split(/[\s,]+/).forEach(function(id){if (/^[a-z0-9_-]+$/.test(id)) favorites.add(id);});
			star.onclick=function(){
				if (favorites.has(active)) favorites.delete(active); else favorites.add(active);
				try {localStorage.setItem('ssn:pals:favorite-ids',Array.from(favorites).join(','));} catch (_) {}
				updateFavorites();
			};
			copyCast.onclick=function(){
				var ids=Array.from(favorites).join(', ');
				function manual(){window.prompt('Favorite character IDs',ids);}
				if(!navigator.clipboard) return manual();
				navigator.clipboard.writeText(ids).then(function(){copyCast.textContent='Copied';},manual);
			};
		}
		function updateFavorites() {
			if(theme!=='crossover') return;
			var on=favorites.has(active);star.setAttribute('aria-pressed',String(on));star.textContent=on?'Remove from favorites':'Add to favorites';
			copyCast.disabled=!favorites.size;copyCast.textContent='Copy favorite IDs ('+favorites.size+')';
		}
		function select(id) {
			active=id; cache={}; yaw=.4; updateFavorites();
			var item=cast[id]; document.getElementById('command').textContent='!avatar '+id;
			document.getElementById('pal-game').textContent=item.game+(item.game?'  /  ':'')+item.ability;
			if (selectedButton) selectedButton.setAttribute('aria-pressed','false');
			selectedButton=buttons.get(id); if (selectedButton) selectedButton.setAttribute('aria-pressed','true');
			var credit=document.getElementById('pal-credit'); credit.hidden=!item.source;
			if (item.source) { credit.href=item.source; credit.textContent=item.credit || 'Sprite source'; }
			copy.textContent='Copy command'; draw();
		}
		function fit(item,height,width) {
			if (item.model) return height;
			var pic=C.picture(item), crop=item.crop;
			if (!pic) return height;
			var ratio=crop?(crop[2]-crop[0])/(crop[3]-crop[1]):pic.naturalWidth/(pic.naturalHeight*item.frames);
			return Math.min(height,width/Math.max(.01,ratio));
		}
		function draw() {
			if (document.hidden || !active) return;
			var t=reduced.matches ? 0 : performance.now()/1000, item=cast[active], pose=previewMotion.value || ['idle','walk','special','dance'][Math.floor(t/2)%4];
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
			g.save(); g.translate(168,161);
			if (theme==='crossover' && !item.model && item.frames===1 && !reduced.matches) {
				if (pose==='walk') { g.translate(0,-Math.abs(Math.sin(t*9))*5); g.rotate(Math.sin(t*9)*.05); }
				if (pose==='dance') g.rotate(Math.sin(t*7)*.1);
				if (pose==='special') g.translate(Math.sin(t*10)*4,-4);
			}
			C.draw(g,item,0,0,fit(item,item.model?126:Math.min(146,item.height*1.45),300),pose,t,1,yaw,cache);
			g.restore();
			if (item.failed && !item.portrait && !C.picture(item)) {
				g.fillStyle='white'; g.textAlign='center'; g.font='14px sans-serif';
				g.fillText(item.model?'Model unavailable':'Image unavailable',168,95);
			}
			function paint(tile) {
				if (tile.btn.hidden) return false;
				var it=tile.item, ctx=tile.canvas.getContext('2d');
				if (it.failed && !it.poster && !it.stockPortrait) return true;
				if (it.poster && C.picture(it)) { ctx.drawImage(it.img,0,0,100,100); return true; }
				if (it.poster && !it.img.complete) return false;
				return C.draw(ctx,it,50,89,fit(it,it.model?73:Math.min(80,it.height*.8),94),'idle',0,1,.4,tile.cache);
			}
			if (watch) visibleTiles.forEach(function (tile) {
				if (paint(tile)) { visibleTiles.delete(tile); watch.unobserve(tile.btn); }
			});
			else tiles=tiles.filter(function (tile) {
				var box=tile.btn.getBoundingClientRect();
				return tile.btn.hidden || box.bottom<0 || box.top>innerHeight+100 || !paint(tile);
			});
		}
		function filter() {
			var q=search.value.trim().toLowerCase(), count=0;
			Array.from(roster.children).forEach(function (b) { b.hidden=b.dataset.search.indexOf(q)<0; if (!b.hidden) count++; });
			document.getElementById('empty').hidden=count>0; draw();
		}
		function populate() {
			if (watch) watch.disconnect();
			visibleTiles.clear(); buttons.clear(); selectedButton=null; roster.textContent=''; tiles=[];
			if ('IntersectionObserver' in window) watch=new IntersectionObserver(function (entries) {
				entries.forEach(function (entry) {
					var tile=entry.target.palTile;
					if (entry.isIntersecting) visibleTiles.add(tile); else visibleTiles.delete(tile);
				});
			},{rootMargin:'100px'});
			Object.keys(cast).forEach(function (id) {
				var it=cast[id], b=document.createElement('button'), cv=document.createElement('canvas');
				cv.width=cv.height=100; cv.setAttribute('aria-hidden','true');
				b.type='button'; b.value=id; b.dataset.search=[id,it.label,it.game].join(' ').toLowerCase(); b.title=it.game;
				b.appendChild(cv); b.appendChild(document.createTextNode(it.label)); b.onclick=function () { select(id); };
				roster.appendChild(b); buttons.set(id,b);
				var tile={btn:b,item:it,canvas:cv,cache:{}};
				if (watch) { b.palTile=tile; watch.observe(b); } else tiles.push(tile);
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
		scene.onpointerdown=function (e) { if (cast[active] && cast[active].model) { drag=e.clientX; scene.setPointerCapture(e.pointerId); } };
		scene.onpointermove=function (e) { if (drag!==null) { yaw+=(e.clientX-drag)*.022; drag=e.clientX; draw(); } };
		scene.onlostpointercapture=scene.onpointercancel=scene.onpointerup=function () { drag=null; };
		scene.onkeydown=function (e) { if (cast[active] && cast[active].model && (e.key==='ArrowLeft'||e.key==='ArrowRight')) { e.preventDefault(); yaw+=e.key==='ArrowLeft'?-.35:.35; draw(); } };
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
		window.addEventListener('pagehide',function () { clearInterval(timer); if (watch) watch.disconnect(); });
	};
})();
