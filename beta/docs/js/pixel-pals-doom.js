/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	// The stock games store each camera angle as a patch of palette-indexed columns.
	var actors=[
		['PLAY','doomguy','Doomguy','Plasma burst','ABCD','EF'],['POSS','zombieman','Zombieman','Rifle shot','ABCD','EF'],
		['SPOS','shotgunguy','Shotgun Guy','Shotgun blast','ABCD','EF'],['TROO','doomimp','Imp','Fireball','ABCD','EFG'],
		['SARG','pinkydoom','Pinky','Charging bite','ABCD','EFG'],['BOSS','baronofhell','Baron of Hell','Hellfire','ABCD','EFG',true],
		['HEAD','cacodemon','Cacodemon','Lightning ball','A','BCD'],['SKUL','lostsoul','Lost Soul','Fire dash','AB','CD'],
		['CYBR','cyberdemon','Cyberdemon','Rocket burst','ABCD','EF',true],['SPID','spidermastermind','Spider Mastermind','Chaingun volley','ABCDEF','GH',true],
		['CPOS','chaingunner','Heavy Weapon Dude','Chaingun volley','ABCD','EF'],['SKEL','revenant','Revenant','Homing rocket','ABCDEF','GHI'],
		['FATT','mancubus','Mancubus','Fireball volley','ABCDEF','GHI'],['BSPI','arachnotron','Arachnotron','Plasma burst','ABCDEF','GH'],
		['VILE','archvile','Arch-vile','Flame pillar','ABCDEF','GHI',true],['PAIN','painelemental','Pain Elemental','Soul burst','ABC','DEF'],
		['BOS2','hellknight','Hell Knight','Plasma claw','ABCD','EFG']
	];
	window.SSNDoomPals=function (file) {
		return file.arrayBuffer().then(function (buffer) {
			var view=new DataView(buffer), bytes=new Uint8Array(buffer), patches=new Map();
			function str(start,n) { return String.fromCharCode.apply(null,bytes.subarray(start,start+n)).replace(/\0.*$/,''); }
			if (buffer.byteLength<12 || str(0,4)!=='IWAD') throw Error('Choose an original Doom or Doom II IWAD.');
			var count=view.getUint32(4,true), table=view.getUint32(8,true);
			if (table+count*16>buffer.byteLength) throw Error('Incomplete WAD directory.');
			for (var i=0;i<count;i++) {
				var d=table+i*16, at=view.getUint32(d,true), size=view.getUint32(d+4,true);
				if (at+size>bytes.length) throw Error('Incomplete WAD data.');
				patches.set(str(d+8,8),{at:at,size:size});
			}
			var pal=patches.get('PLAYPAL'), doom2=patches.has('MAP01');
			if (!pal || pal.size<768 || patches.has('FREEDOOM') || patches.has('FREEDM') || !patches.has('PLAYA1') ||
				(!doom2 && !patches.has('E1M1'))) throw Error('This character layout is for Doom and Doom II.');
			var views=new Map();
			patches.forEach(function (patch,name) {
				if (!/^[A-Z0-9]{4}[A-Z][0-8]([A-Z][0-8])?$/.test(name)) return;
				views.set(name.slice(0,6),{patch:patch,flip:false});
				if (name.length===8) views.set(name.slice(0,4)+name.slice(6),{patch:patch,flip:true});
			});
			function picture(p) {
				var at=p.patch.at, end=at+p.patch.size;
				if (at+8>end) throw Error('Incomplete Doom sprite.');
				var w=view.getUint16(at,true), h=view.getUint16(at+2,true);
				if (!w || !h || w>384 || h>384 || at+8+4*w>end) throw Error('Invalid Doom sprite dimensions.');
				var cv=document.createElement('canvas'); cv.width=w; cv.height=h;
				var ctx=cv.getContext('2d'), pix=ctx.createImageData(w,h);
				for (var x=0;x<w;x++) {
					var q=at+view.getUint32(at+8+4*x,true), col=p.flip?w-1-x:x;
					while (q<end && bytes[q]!==255) {
						var y=bytes[q], len=bytes[q+1];
						if (q+4+len>end || y+len>h) throw Error('Invalid Doom sprite column.');
						for (var z=0;z<len;z++) {
							var off=((y+z)*w+col)*4, rgb=pal.at+3*bytes[q+3+z];
							pix.data[off]=bytes[rgb]; pix.data[off+1]=bytes[rgb+1]; pix.data[off+2]=bytes[rgb+2]; pix.data[off+3]=255;
						}
						q+=4+len;
					}
				}
				ctx.putImageData(pix,0,0); var anchor=view.getInt16(at+4,true);
				return {image:cv,x:p.flip?w-anchor:anchor,y:view.getInt16(at+6,true)};
			}
			var rows=[];
			actors.forEach(function (actor) {
				var frames=[], clips={}, indices={};
				function pose(letters,name,speed) {
					var seq=[];
					Array.from(letters).forEach(function (letter) {
						var id=actor[0]+letter, p=views.get(id+'8') || views.get(id+'0') || views.get(id+'1');
						if (!p) return;
						if (indices[id]===undefined) { indices[id]=frames.length; frames.push(picture(p)); }
						seq.push([indices[id],speed]);
					});
					if (seq.length) clips[name]=seq;
				}
				pose(actor[4][0],'idle',40); if (!frames.length) return;
				pose(actor[4],'walk',10); pose(actor[4],'run',5); pose(actor[5],'special',6);
				var left=Math.max.apply(null,frames.map(function (f) { return f.x; }));
				var top=Math.max.apply(null,frames.map(function (f) { return f.y; }));
				var w=left+Math.max.apply(null,frames.map(function (f) { return f.image.width-f.x; }));
				var h=top+Math.max.apply(null,frames.map(function (f) { return f.image.height-f.y; }));
				var cv=document.createElement('canvas'); cv.width=w*frames.length; cv.height=h;
				var ctx=cv.getContext('2d');
				frames.forEach(function (f,i) { ctx.drawImage(f.image,i*w+left-f.x,top-f.y); });
				rows.push({id:actor[1],label:actor[2],game:doom2?'Doom II':'Doom',ability:actor[3],boss:!!actor[6],
					height:actor[6]?122:92,frames:frames.length,clips:clips,image:cv.toDataURL('image/png')});
			});
			if (!rows.length) throw Error('No Doom character sprites found.');
			return {crossover:rows};
		});
	};
})();
