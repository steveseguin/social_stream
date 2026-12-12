/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	var base=new URL('.',document.currentScript.src), decoder;
	function canvas(width,height) {
		var cv=document.createElement('canvas');
		cv.width=width; cv.height=height;
		if (cv.width!==width || cv.height!==height) throw Error('This sprite sheet is too large.');
		return cv;
	}
	function gif(file) {
		if (!decoder) decoder=new Promise(function (resolve,reject) {
			var tag=document.createElement('script'); tag.src=new URL('../../thirdparty/omggif/omggif.js',base).href;
			tag.onload=resolve; tag.onerror=reject; document.head.appendChild(tag);
		});
		return decoder.then(function () { return file.arrayBuffer(); }).then(function (bytes) {
			var reader=new GifReader(new Uint8Array(bytes)), w=reader.width, h=reader.height;
			if (w*h*reader.numFrames()>16777216) throw Error('This GIF is too large to turn into a sprite sheet.');
			var pixels=new Uint8ClampedArray(w*h*4), frames=[];
			for (var i=0;i<reader.numFrames();i++) {
				var info=reader.frameInfo(i), previous=info.disposal===3 && pixels.slice();
				reader.decodeAndBlitFrameRGBA(i,pixels);
				var cv=canvas(w,h), g=cv.getContext('2d'), image=g.createImageData(w,h);
				image.data.set(pixels); g.putImageData(image,0,0);
				frames.push({image:cv,ticks:Math.max(1,Math.round((info.delay || 10)*.6))});
				if (previous) pixels=previous;
				else if (info.disposal===2) for (var y=info.y;y<info.y+info.height;y++) {
					pixels.fill(0,(y*w+info.x)*4,(y*w+info.x+info.width)*4);
				}
			}
			return frames;
		});
	}
	function decode(file) {
		if (/\.gif$/i.test(file.name) || file.type==='image/gif') return gif(file);
		return new Promise(function (resolve,reject) {
			var image=new Image(), url=URL.createObjectURL(file);
			image.onload=function () { URL.revokeObjectURL(url); resolve([{image:image,ticks:8}]); };
			image.onerror=function () { URL.revokeObjectURL(url); reject(Error('Unable to read '+file.name)); };
			image.src=url;
		});
	}
	function assemble(entry,parts) {
		var frames=[], clips={}, width=0, height=0;
		Object.keys(entry.poses).forEach(function (pose) {
			var clip=[];
			entry.poses[pose].forEach(function (part) {
				(parts.get(part.file || part)||[]).forEach(function (frame) {
					var im=frame.image;
					if (part.box) {
						var box=part.box, cv=canvas(box[2],box[3]), g=cv.getContext('2d');
						g.drawImage(im,box[0],box[1],box[2],box[3],0,0,box[2],box[3]);
						if (part.mask && part.mask.length>=6) {
							g.globalCompositeOperation='destination-in'; g.beginPath();
							g.moveTo(part.mask[0],part.mask[1]);
							for (var m=2;m<part.mask.length;m+=2) g.lineTo(part.mask[m],part.mask[m+1]);
							g.closePath(); g.fill(); g.globalCompositeOperation='source-over';
						}
						if (part.key) {
							var pixels=g.getImageData(0,0,cv.width,cv.height), rgba=pixels.data;
							for (var n=0;n<rgba.length;n+=4) {
								if (rgba[n]===part.key[0] && rgba[n+1]===part.key[1] && rgba[n+2]===part.key[2]) rgba[n+3]=0;
							}
							g.putImageData(pixels,0,0);
						}
						im=cv;
					}
					clip.push([frames.length,part.ticks || frame.ticks]); frames.push(im);
					width=Math.max(width,im.width); height=Math.max(height,im.height);
				});
			});
			if (clip.length) clips[pose]=clip;
		});
		if (!frames.length) return;
		var strip=canvas(width*frames.length,height), g=strip.getContext('2d');
		frames.forEach(function (im,i) { g.drawImage(im,i*width+Math.floor((width-im.width)/2),height-im.height); });
		var image=strip.toDataURL(); if (image==='data:,') throw Error('This animation exceeds the browser image size.');
		clips.idle=clips.idle || clips.walk || clips[Object.keys(clips)[0]];
		return {id:entry.id,label:entry.label,game:entry.game,ability:entry.ability,boss:entry.boss,
			image:image,frames:frames.length,clips:clips,height:Math.max(58,Math.min(135,height*3.1))};
	}
	function archive(files) {
		return fetch(new URL('pixel-pals-sprite-files.json',base)).then(function (r) { if (!r.ok) throw Error('Sprite index unavailable.'); return r.json(); }).then(function (catalog) {
			var wanted=new Set(), parts=new Map(), task=Promise.resolve();
			catalog.forEach(function (row) { Object.keys(row.poses).forEach(function (pose) { row.poses[pose].forEach(function (part) { wanted.add(part.file || part); }); }); });
			files.forEach(function (file) {
				if (!/\.(gif|png)$/i.test(file.name)) return;
				task=task.then(function () { return file.arrayBuffer(); }).then(function (data) {
					return crypto.subtle.digest('SHA-256',data);
				}).then(function (hash) {
					var key=Array.from(new Uint8Array(hash),function (n) { return ('0'+n.toString(16)).slice(-2); }).join('');
					if (wanted.has(key) && !parts.has(key)) return decode(file).then(function (frames) { parts.set(key,frames); });
				});
			});
			return task.then(function () {
				var rows=catalog.map(function (entry) { return assemble(entry,parts); }).filter(Boolean);
				if (!rows.length) throw Error('No matching sprite files. Choose individual images or a folder containing pixel-pals.json.');
				return {nes:rows};
			});
		});
	}
	window.SSNPalSpriteFiles={archive:archive,animated:function (file,item) {
		return gif(file).then(function (frames) {
			return assemble(Object.assign({},item,{poses:{idle:['gif']}}),new Map([['gif',frames]]));
		});
	}};
})();
