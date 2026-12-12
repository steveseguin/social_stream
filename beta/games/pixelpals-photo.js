/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	var base=new URL('pals/',document.currentScript.src), index, pages={};
	function image(url,cors) {
		return new Promise(function(resolve,reject) {
			var im=new Image(); if (cors) im.crossOrigin='anonymous'; im.referrerPolicy='no-referrer';
			im.onload=function() {resolve(im);}; im.onerror=function() {reject(Error('Image unavailable'));}; im.src=url;
		});
	}
	function stock(item) {
		if (!index) index=fetch(new URL('portraits.json',base)).then(function(r){return r.json();});
		return index.then(function(map) {
			var i=map[item.name]; if(typeof i!=='number')throw Error('No portrait');
			var page=Math.floor(i/384);
			if (!pages[page]) pages[page]=image(new URL('portraits-'+page+'.webp',base)).catch(function(e){delete pages[page];throw e;});
			return pages[page].then(function(im){return {image:im,x:(i%24)*64,y:Math.floor(i%384/24)*64,w:64,h:64};});
		});
	}
	function portrait(item) {
		if (!item) return Promise.reject(Error('Character pack unavailable'));
		if (item.stockPortrait) return stock(item);
		var src=item.poster || item.image;
		var remote=/^https?:/.test(src) && new URL(src).origin!==location.origin;
		return image(src,remote).catch(function(err){if(remote)return image(src,false);throw err;}).then(function(im){
			var width=im.width/(item.poster?1:item.frames);
			var clip=item.clips.idle, frame=!item.poster && Array.isArray(clip) && clip.length ? Number(clip[0][0])||0 : 0;
			var crop=!item.poster && item.crop || [0,0,width,im.height];
			return {image:im,x:frame*width+crop[0],y:crop[1],w:crop[2]-crop[0],h:crop[3]-crop[1],flip:item.facing===-1};
		});
	}
	window.SSNPalPortraits={
		draw:function(g,item,x,y,h,dir) {
			if (!item.portraitPending) {
				item.portraitPending=stock(item).then(function(p){item.portrait=p;},function(){});
			}
			var p=item.portrait;if(!p)return false;
			g.save();g.translate(x,y);g.scale(dir,1);g.imageSmoothingEnabled=false;
			g.drawImage(p.image,p.x,p.y,p.w,p.h,-h/2,-h,h,h);g.restore();return true;
		}
	};
	function text(g,value,x,y,size,color,align,maximum) {
		g.font='600 '+size+'px system-ui,sans-serif';g.fillStyle=color;g.textAlign=align||'left';g.fillText(value,x,y,maximum||1200);
	}
	function photo(rows,art,page,total,count,awards) {
		var cols=Math.min(6,rows.length), lines=Math.ceil(rows.length/cols), w=Math.max(720,cols*163+76), h=187+lines*140+(awards.length?55:0);
		var canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;var g=canvas.getContext('2d');
		var sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#172039');sky.addColorStop(.65,'#373757');sky.addColorStop(1,'#4d3a59');g.fillStyle=sky;g.fillRect(0,0,w,h);
		for(var i=0;i<85;i++){g.fillStyle=i%5?'#8499b5':'#f9dfac';g.fillRect((i*179+57)%w,(i*73+16)%h,2,2);}
		text(g,'CROSSOVER ARCADE',36,39,15,'#f7c678');text(g,'The stream cast',34,92,46,'#fff7e4');
		text(g,count+' '+(count===1?'chatter':'chatters'),w-35,45,18,'#d6e5f2','right');
		var cell=(w-66)/cols;
		rows.forEach(function(row,j){
			var line=Math.floor(j/cols), inLine=Math.min(cols,rows.length-line*cols);
			var x=w/2+(j%cols-(inLine-1)/2)*cell, y=230+line*140, p=art[j];
			g.fillStyle='#6b6574';g.fillRect(x-cell/2+3,y+2,cell-6,2);g.fillStyle='rgba(10,13,32,.5)';g.beginPath();g.ellipse(x,y,32,5,0,0,6.29);g.fill();
			if(p){var scale=Math.min((cell-10)/p.w,92/p.h);g.save();g.translate(x,y);if(p.flip)g.scale(-1,1);g.imageSmoothingEnabled=false;g.drawImage(p.image,p.x,p.y,p.w,p.h,-p.w*scale/2,-p.h*scale,p.w*scale,p.h*scale);g.restore();}
			text(g,row.name,x,y+26,16,'#fff6df','center',cell-7);
			text(g,row.label||row.id,x,y+45,12,'#c4d2e0','center',cell-7);
		});
		if(awards.length){g.fillStyle='#23283e';g.fillRect(24,h-79,w-48,42);text(g,awards.join('     /     '),w/2,h-52,15,'#ffdc91','center',w-80);}
		text(g,'PIXEL PALS',34,h-14,11,'#b7c6d6');text(g,(page+1)+' / '+total,w-34,h-14,12,'#cfdaea','right');
		return canvas;
	}
	function download(canvas,page) {
		var doc=canvas.ownerDocument;
		canvas.toBlob(function(blob){if(!blob)return;var url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='Crossover Arcade cast '+(page+1)+'.png';doc.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);});
	}
	window.SSNPalCastPhoto=function(people,closest,cast,reset) {
		if (!people.length) return;
		var tab=window.open('','_blank'),doc=tab&&tab.document, awards=[], best=0;
		people.forEach(function(r){best=Math.max(best,r.rescues);});
		if(best){var leaders=people.filter(function(r){return r.rescues===best;});awards.push('Most rescues: '+leaders.map(function(r){return r.name;}).join(', ')+' ('+best+')');}
		if(closest)awards.push('Closest race: '+closest.winner+' / '+closest.second+' ('+closest.gap.toFixed(2)+' s)');
		function el(tag,caption,parent){var n=doc.createElement(tag);if(caption)n.textContent=caption;if(parent)parent.appendChild(n);return n;}
		var status,nav;
		if(doc){
			doc.title='Crossover Arcade cast photo';
			var css=el('style','',doc.head);css.textContent='*{box-sizing:border-box}body{margin:0;background:#181e2d;color:#fff4e1;font:16px system-ui}main,nav{max-width:1100px;margin:auto;padding:14px}nav{display:flex;gap:12px;align-items:center;flex-wrap:wrap}figure{margin:0 0 24px}canvas{display:block;width:100%;height:auto}button{font:inherit;border:1px solid #8095a9;background:#253950;color:#fff;padding:7px 12px;border-radius:5px;cursor:pointer}figcaption{margin-top:7px}@media print{body,main{background:white;margin:0;padding:0}nav,figcaption{display:none}figure{break-after:page;margin:0}figure:last-child{break-after:auto}canvas{max-height:95vh;object-fit:contain}}';
			nav=el('nav','',doc.body);status=el('span','Preparing cast photo...',nav);
		}
		var main=doc && el('main','',doc.body), cache=new Map(),missing=new Set();
		var ordered=people.map(function(p){return {id:p.id,name:p.name,label:cast[p.id]&&cast[p.id].label};});
		var total=Math.ceil(ordered.length/36), sequence=Promise.resolve();
		for (var page=0;page<total;page++) (function(n){
			sequence=sequence.then(function(){
				var rows=ordered.slice(n*36,(n+1)*36);
				return Promise.all(rows.map(function(r){
					if (!cache.has(r.id)) cache.set(r.id,portrait(cast[r.id]).catch(function(){missing.add(r.label||r.id);return null;}));return cache.get(r.id);
				})).then(function(art){
					var cv=photo(rows,art,n,total,ordered.length,awards);
					if(!main){download(cv,n);return;}
					var fig=el('figure','',main);fig.appendChild(cv);var cap=el('figcaption','',fig);
					try {
						cv.getContext('2d').getImageData(0,0,1,1);
						el('button',total===1?'Save PNG':'Save page '+(n+1)+' as PNG',cap).onclick=function(){download(cv,n);};
					} catch (_) {el('button','Save as PDF',cap).onclick=function(){tab.print();};}
				});
			});
		})(page);
		sequence.then(function(){if(!doc)return;
			status.textContent=missing.size?'Artwork unavailable: '+Array.from(missing).join(', '):'';
			el('button','Print all pages',nav).onclick=function(){tab.print();};
			if(reset)el('button','Start a new cast',nav).onclick=function(){if(tab.confirm('Start a new cast for the next stream?')){reset();this.disabled=true;}};
		});
	};
})();

