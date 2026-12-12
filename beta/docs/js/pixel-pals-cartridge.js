/*! SPDX-License-Identifier: GPL-3.0-only */
// Read selected graphics from supported cartridge revisions. Offsets exclude the iNES header.
(function () {
	'use strict';
	var url=new URL('.',document.currentScript.src);
	var titles={'d445f698':['smb','Super Mario Bros.'],'3fe272fb':['zelda','The Legend of Zelda'],'cebd2a31':['ff1','Final Fantasy']};
	var kartData=[{"id":"mario","label":"Mario","palette":2566304,"views":[[2079296,2461344],[2108240,2472096],[2137508,2482848],[2166868,2493600],[2196664,2504352],[2226708,2515104],[2257420,2525856]]},{"id":"luigi","label":"Luigi","palette":1966188,"views":[[1454848,1861228],[1486240,1871980],[1517884,1882732],[1549812,1893484],[1582168,1904236],[1614760,1914988],[1647836,1925740]]},{"id":"peach","label":"Peach","palette":3792696,"views":[[3303728,3687736],[3333564,3698488],[3363720,3709240],[3393936,3719992],[3424476,3730744],[3455328,3741496],[3486196,3752248]]},{"id":"toad","label":"Toad","palette":5029064,"views":[[4546948,4924104],[4575448,4934856],[4604396,4945608],[4633580,4956360],[4663240,4967112],[4693272,4977864],[4723292,4988616]]},{"id":"yoshi","label":"Yoshi","palette":3186120,"views":[[2685332,3081160],[2715572,3091912],[2746104,3102664],[2776700,3113416],[2807500,3124168],[2838484,3134920],[2870948,3145672]]},{"id":"donkeykong","label":"Donkey Kong","palette":5758180,"views":[[5177388,5653220],[5215108,5663972],[5253096,5674724],[5291216,5685476],[5329672,5696228],[5368228,5706980],[5407888,5717732]]},{"id":"wario","label":"Wario","palette":4436572,"views":[[3919252,4331612],[3951272,4342364],[3983564,4353116],[4015892,4363868],[4048392,4374620],[4080956,4385372],[4114724,4396124]]},{"id":"bowser","label":"Bowser","palette":6545656,"views":[[5917880,6440696],[5959232,6451448],[6001064,6462200],[6043452,6472952],[6086584,6483704],[6130408,6494456],[6173472,6505208]]}];
	function crc(bytes) {
		var sum=-1;
		for (var i=0;i<bytes.length;i++) { sum^=bytes[i]; for (var k=0;k<8;k++) sum=(sum>>>1)^((sum&1)?0xedb88320:0); }
		return ((sum^-1)>>>0).toString(16);
	}
	function sheet(w,h,n) {
		var cv=document.createElement('canvas'); cv.width=w*n; cv.height=h; return cv;
	}
	function tiles(bytes,spec,game) {
		return spec.actors.map(function (actor) {
			var w=0,h=0;
			actor.frames.forEach(function (f) { w=Math.max(w,f[0]); h=Math.max(h,f[1]); });
			var cv=sheet(w,h,actor.frames.length), ctx=cv.getContext('2d');
			actor.frames.forEach(function (frame,i) {
				var pixels=ctx.createImageData(w,h), data=pixels.data, dx=Math.floor((w-frame[0])/2), dy=h-frame[1];
				frame[2].forEach(function (cell) {
					var tile=spec.tiles[cell[2]], off=tile[0], flip=tile[1];
					for (var y=0;y<8;y++) for (var x=0;x<8;x++) {
						var px=cell[0]+x, py=cell[1]+y;
						if (px<0 || py<0 || px>=frame[0] || py>=frame[1]) continue;
						var row=(flip&2)?7-y:y, bit=(flip&1)?x:7-x;
						var ink=((bytes[off+row]>>bit)&1)|(((bytes[off+row+8]>>bit)&1)<<1);
						if (!ink) continue;
						var rgb=tile[1+ink], pos=((dy+py)*w+dx+px)*4;
						data[pos]=rgb>>16; data[pos+1]=(rgb>>8)&255; data[pos+2]=rgb&255; data[pos+3]=255;
					}
				});
				ctx.putImageData(pixels,i*w,0);
			});
			return {id:actor.id,label:actor.label,game:game,image:cv.toDataURL(),frames:actor.frames.length,clips:actor.clips,
				boss:actor.boss,height:Math.min(142,Math.max(55,h*3.8)),ability:actor.ability || (actor.boss?'Boss strike':'Charge')};
		});
	}
	function nintendo(bytes) {
		if (bytes[0]!==78 || bytes[1]!==69 || bytes[2]!==83 || bytes[3]!==26) throw Error('Expected an iNES cartridge dump.');
		var start=16+((bytes[6]&4)?512:0), data=bytes.subarray(start,start+bytes[4]*16384+bytes[5]*8192);
		var title=titles[crc(data)];
		if (!title) throw Error('Unsupported NES revision. See the supported cartridges in the guide.');
		return fetch(new URL('pixel-pals-'+title[0]+'.json',url)).then(function (r) {
			if (!r.ok) throw Error('Cartridge layout unavailable.'); return r.json();
		}).then(function (spec) { return {nes:tiles(data,spec,title[1])}; });
	}
	function mio(bytes,off) {
		var v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
		if (v.getUint32(off)!==0x4d494f30 || v.getUint32(off+4)!==4096) throw Error('Invalid kart frame.');
		var refs=off+v.getUint32(off+8), raw=off+v.getUint32(off+12), maskPos=off+16;
		var out=new Uint8Array(4096), count=0,mask=0;
		for (var i=0;i<out.length;) {
			if (!count) { mask=bytes[maskPos++]; count=8; }
			if (mask&128) out[i++]=bytes[raw++];
			else {
				var pair=v.getUint16(refs); refs+=2;
				var len=(pair>>>12)+3, distance=(pair&4095)+1;
				if (distance>i || i+len>4096) throw Error('Invalid kart animation.');
				for (var j=0;j<len;j++,i++) out[i]=out[i-distance];
			}
			count--; mask<<=1;
		}
		return out;
	}
	function karts(bytes) {
		var swap=bytes[0]===0x37?1:bytes[0]===0x40?3:0;
		if (swap) { var fixed=new Uint8Array(bytes.length); for (var i=0;i<bytes.length;i++) fixed[i]=bytes[i^swap]; bytes=fixed; }
		var view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
		if (bytes.length!==12582912 || view.getUint32(16)!==0x3e5055b6 || view.getUint32(20)!==0x2e92da52) throw Error('Choose Mario Kart 64 (USA), or use the Pokemon Stadium converter linked in the guide. Other N64 games need a sprite or GLB model.');
		return {n64:kartData.map(function (r) {
			var cv=sheet(64,64,r.views.length*4), ctx=cv.getContext('2d');
			r.views.forEach(function (pair,angle) {
				var frame=mio(bytes,pair[0]);
				for (var wheel=0;wheel<4;wheel++) {
					var image=ctx.createImageData(64,64);
					for (var p=0;p<4096;p++) {
						var ix=frame[p], addr=ix<192?r.palette+ix*2:pair[1]+wheel*128+(ix-192)*2;
						var color=view.getUint16(addr), dst=p*4;
						image.data[dst]=Math.round((color>>>11)*255/31); image.data[dst+1]=Math.round(((color>>>6)&31)*255/31);
						image.data[dst+2]=Math.round(((color>>>1)&31)*255/31); image.data[dst+3]=(color&1)*255;
					}
					ctx.putImageData(image,(angle*4+wheel)*64,0);
				}
			});
			return {id:r.id+'kart',alias:r.id,label:r.label+' (Kart)',game:'Mario Kart 64',image:cv.toDataURL(),frames:r.views.length*4,height:95,ability:'Power slide',
				clips:{idle:[[0,14]],walk:[[4,5],[5,5],[6,5],[7,5]],run:[[4,3],[5,3],[6,3],[7,3]],special:[[8,5],[12,5],[16,5],[20,5],[24,5]],dance:[[4,8],[8,8],[12,8],[8,8]]}};
		})};
	}
	window.SSNPalCartridge=function (file) { return file.arrayBuffer().then(function (buffer) {
		var bytes=new Uint8Array(buffer); return /\.nes$/i.test(file.name)?nintendo(bytes):karts(bytes);
	}); };
})();
