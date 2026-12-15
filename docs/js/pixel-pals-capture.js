/*! SPDX-License-Identifier: GPL-3.0-only */
// The PPU's sprite tiles retain their original palette and transparent pixels.
(function () {
	'use strict';
	var script=new URL('../../thirdparty/jsnes/jsnes.min.js',document.currentScript.src);
	var library, engine, timer, box, start, frames, lastName, game, onSave;
	var screen=document.getElementById('cart-screen'), ctx=screen.getContext('2d');
	var pixels=ctx.createImageData(256,240), preview=document.getElementById('cart-preview');
	var keys={KeyX:0,KeyZ:1,ShiftLeft:2,ShiftRight:2,Enter:3,ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7};
	function status(s) { document.getElementById('cart-status').textContent=s; }
	function paint() {
		ctx.putImageData(pixels,0,0);
		if (box) { ctx.strokeStyle='#00ffff'; ctx.lineWidth=1; ctx.strokeRect(box.x+.5,box.y+.5,box.w,box.h); }
	}
	function stop() { clearInterval(timer); timer=null; document.getElementById('cart-play').textContent='Play'; }
	function step() {
		if (!engine) return;
		try { engine.frame(); } catch (_) { stop(); status('This cartridge stopped. Try importing a sprite sheet.'); }
	}
	function play() {
		stop(); timer=setInterval(function () { if (!document.hidden) step(); },1000/60);
		document.getElementById('cart-play').textContent='Pause'; screen.focus();
	}
	function cut() {
		if (!engine || !box || !box.w || !box.h) return;
		var p=engine.ppu, bytes=new Uint8ClampedArray(box.w*box.h*4), filled=false;
		if (!p.f_spVisibility) return;
		var h=p.f_spriteSize?16:8;
		for (var i=63;i>=0;i--) {
			var left=p.sprX[i]-box.x, top=p.sprY[i]+1-box.y;
			if (left>=box.w || top>=box.h || left+8<=0 || top+h<=0) continue;
			var tile=p.sprTile[i], base=h===16?(tile&254)+(tile&1)*256:tile+p.f_spPatternTable*256;
			for (var y=Math.max(0,-top);y<Math.min(h,box.h-top);y++) {
				var yy=p.vertFlip[i]?h-1-y:y, data=p.ptTile[base+(yy>>3)].pix;
				for (var x=Math.max(0,-left);x<Math.min(8,box.w-left);x++) {
					var ink=data[(yy&7)*8+(p.horiFlip[i]?7-x:x)]; if (!ink) continue;
					var color=p.sprPalette[p.sprCol[i]+ink], off=((top+y)*box.w+left+x)*4;
					bytes[off]=color&255; bytes[off+1]=(color>>8)&255; bytes[off+2]=(color>>16)&255; bytes[off+3]=255; filled=true;
				}
			}
		}
		if (!filled) return;
		var cv=document.createElement('canvas'); cv.width=box.w; cv.height=box.h;
		var g=cv.getContext('2d'), image=g.createImageData(box.w,box.h); image.data.set(bytes); g.putImageData(image,0,0); return cv;
	}
	function showSelection() {
		var cv=cut(), g=preview.getContext('2d'); g.clearRect(0,0,64,64);
		if (!cv) return;
		var scale=Math.min(64/cv.width,64/cv.height); g.imageSmoothingEnabled=false;
		g.drawImage(cv,(64-cv.width*scale)/2,64-cv.height*scale,cv.width*scale,cv.height*scale);
	}
	function point(e) { var b=screen.getBoundingClientRect(); return [Math.max(0,Math.min(255,Math.floor((e.clientX-b.left)*256/b.width))),Math.max(0,Math.min(239,Math.floor((e.clientY-b.top)*240/b.height)))]; }
	screen.onpointerdown=function (e) { stop(); screen.focus(); start=point(e); screen.setPointerCapture(e.pointerId); };
	screen.onpointermove=function (e) {
		if (!start) return;
		var pt=point(e); box={x:Math.min(pt[0],start[0]),y:Math.min(pt[1],start[1]),w:Math.abs(pt[0]-start[0])+1,h:Math.abs(pt[1]-start[1])+1};
		paint(); showSelection();
	};
	screen.onpointerup=function (e) { screen.onpointermove(e); start=null; };
	screen.onpointercancel=function () { start=null; };
	screen.onkeydown=screen.onkeyup=function (e) {
		if (!engine || keys[e.code]===undefined) return; e.preventDefault();
		if (e.type==='keydown') engine.buttonDown(1,keys[e.code]); else engine.buttonUp(1,keys[e.code]);
	};
	screen.onblur=function () { if (engine) Object.keys(keys).forEach(function (k) { engine.buttonUp(1,keys[k]); }); };
	document.getElementById('cart-play').onclick=function () { if (timer) stop(); else play(); };
	document.getElementById('cart-step').onclick=function () { stop(); step(); showSelection(); };
	document.getElementById('cart-frame').onclick=function () {
		stop(); var im=cut(); if (!im) return status('Select an area containing a visible hardware sprite.');
		var label=document.getElementById('cart-name').value.trim();
		if (!label) return status('Enter a character name first.');
		if (frames.length && label!==lastName) return status('Save the current character before starting another.');
		lastName=label; frames.push({pose:document.getElementById('cart-pose').value,img:im}); status(label+' has '+frames.length+' frames.');
	};
	document.getElementById('cart-save').onclick=function () {
		if (!frames.length) return status('Add a frame first.');
		var id=lastName.toLowerCase().replace(/[^a-z0-9_-]/g,''); if (!id) return status('Use letters or numbers in the name.');
		var w=0,h=0;frames.forEach(function (f) { w=Math.max(w,f.img.width); h=Math.max(h,f.img.height); });
		var cv=document.createElement('canvas'); cv.width=w*frames.length; cv.height=h; var g=cv.getContext('2d'), clips={};
		frames.forEach(function (f,i) { g.drawImage(f.img,w*i+Math.floor((w-f.img.width)/2),h-f.img.height); (clips[f.pose]||(clips[f.pose]=[])).push([i,8]); });
		var image=cv.toDataURL(); if (image==='data:,') return status('The animation exceeds the browser image size.');
		var row={id:id,label:lastName,game:game,image:image,frames:frames.length,clips:clips};
		onSave(row).then(function () { status('Saved '+row.label+'.'); frames=[]; },function () { status('Could not save this character.'); });
	};
	function close() { stop(); engine=null; start=null; document.getElementById('pal-capture').hidden=true; }
	document.getElementById('cart-close').onclick=close;
	window.addEventListener('pagehide',close);
	window.SSNPalCapture=function (file,save) {
		close(); if (!library) library=new Promise(function (ok,fail) { var el=document.createElement('script'); el.src=script.href; el.onload=ok; el.onerror=fail; document.head.appendChild(el); });
		return library.then(function () { return file.arrayBuffer(); }).then(function (buffer) {
			var bytes=new Uint8Array(buffer), pieces=[];
			for (var i=0;i<bytes.length;i+=8192) pieces.push(String.fromCharCode.apply(null,bytes.subarray(i,i+8192)));
			engine=new jsnes.NES({emulateSound:false,onFrame:function (data) {
				for (var i=0;i<data.length;i++) { var rgb=data[i], p=i*4; pixels.data[p]=rgb&255; pixels.data[p+1]=(rgb>>8)&255; pixels.data[p+2]=(rgb>>16)&255; pixels.data[p+3]=255; }
				paint();
			}});
			engine.loadROM(pieces.join('')); onSave=save; frames=[]; box=null; game=file.name.replace(/\.nes$/i,'');
			document.getElementById('pal-capture').hidden=false; status('Play to the character, then drag around it.'); play();
		});
	};
})();
