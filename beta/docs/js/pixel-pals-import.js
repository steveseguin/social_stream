/*! SPDX-License-Identifier: GPL-3.0-only */
(function () {
	'use strict';
	var params=new URLSearchParams(location.search), theme=params.get('theme');
	if (theme!=='nes' && theme!=='n64' && theme!=='crossover') return;
	var C=window.SSNConsolePals, field=document.getElementById('pal-files'), out=document.getElementById('pal-import-status');
	var folder=document.getElementById('pal-folder'), download=document.getElementById('pal-export'), demo=document.getElementById('pal-local-demo'), saved;
	var known={
		mario:['Mario','Super Mario 64','Ground pound'],banjo:['Banjo and Kazooie','Banjo-Kazooie','Talon trot'],
		link:['Link','The Legend of Zelda','Spin attack'],samus:['Samus','Metroid','Morph ball'],kirby:['Kirby',"Kirby's Adventure",'Inhale'],
		megaman:['Mega Man','Mega Man','Mega Buster'],simon:['Simon Belmont','Castlevania','Whip strike'],
		scrooge:['Scrooge McDuck','DuckTales','Pogo jump'],conker:['Conker',"Conker's Bad Fur Day",'Frying pan'],
		pikachu:['Pikachu','Pokémon Stadium','Thunder shock'],fox:['Fox McCloud','Star Fox 64','Barrel roll'],
		diddy:['Diddy Kong','Diddy Kong Racing','Rocket boost'],donkeykong:['Donkey Kong','Donkey Kong 64','Gorilla grab']
	};
	function fileURL(file) { return new Promise(function (ok,fail) { var r=new FileReader(); r.onload=function () { ok(r.result); }; r.onerror=fail; r.readAsDataURL(file); }); }
	document.getElementById('doom-help').hidden=theme!=='crossover';
	if (theme!=='crossover') field.accept=field.accept.replace('.wad,','');
	function showLinks(pack) {
		saved=pack; download.hidden=false; demo.hidden=false;
		var u=new URL('../games/pixelpals.html',location.href); u.search='?demo'; u.searchParams.set('theme',theme); u.searchParams.set('palpack','local'); demo.href=u.href;
	}
	C.loadPack('local').then(function (r) { showLinks(r.pack); },function () {});
	function merge(target, pack) {
		['nes','n64','crossover'].forEach(function (key) {
			if (!Array.isArray(pack[key])) return;
			var rows=new Map((target[key] || []).map(function (item) { return [item.id,item]; }));
			pack[key].forEach(function (item) {
				if (item && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(item.id) && (typeof item.image==='string'||(key!=='nes' && typeof item.model==='string'))) rows.set(item.id,item);
			});
			target[key]=Array.from(rows.values());
		});
	}
	function updated(pack) {
		showLinks(pack); document.dispatchEvent(new CustomEvent('palpackimport',{detail:pack}));
		var u=new URL(location.href); u.searchParams.set('palpack','local'); history.replaceState(null,'',u);
	}
	function modelURL(data) { return data.replace(/^data:[^;]*;/,'data:model/gltf-binary;'); }
	function folderPack(files) {
		var paths=new Map(), manifest;
		files.forEach(function (f) {
			var path=f.webkitRelativePath.split('/').slice(1).join('/');
			paths.set(path,f);
			if (path==='pixel-pals.json') manifest=f;
		});
		if (!manifest) return SSNPalSpriteFiles.archive(files);
		return manifest.text().then(function (source) {
			var pack=JSON.parse(source), task=Promise.resolve(), found=false;
			['nes','n64','crossover'].forEach(function (key) {
				if (!Array.isArray(pack[key])) return;
				pack[key].forEach(function (entry) {
					found=true;
					['model','image','poster'].forEach(function (kind) {
						var path=entry[kind];
						if (!path || /^(data:|https:\/\/)/i.test(path)) return;
						task=task.then(function () {
							var file=paths.get(path.replace(/^\.\//,''));
							if (!file) throw Error('Missing file in pack: '+path);
							out.textContent='Importing '+file.name;
							return fileURL(file).then(function (data) { entry[kind]=kind==='model'?modelURL(data):data; });
						});
					});
				});
			});
			if (!found) throw Error('The pack contains no characters.');
			return task.then(function () { return pack; });
		});
	}
	function importOne(file) {
		if (theme==='crossover' && /\.wad$/i.test(file.name)) return SSNDoomPals(file);
		if (/\.(nes|z64|v64|n64)$/i.test(file.name)) return SSNPalCartridge(file).catch(function (error) {
			if (!/\.nes$/i.test(file.name) || error.message.indexOf('Unsupported NES revision')<0) throw error;
			return SSNPalCapture(file,function (item) {
				return C.loadPack('local').catch(function () { return {pack:{nes:[],n64:[]}}; }).then(function (result) {
					var pack=result.pack; merge(pack,{nes:[item]});
					return C.savePack(pack).then(function () { updated(pack); });
				});
			}).then(function () { return {}; });
		});
		if (/\.json$/i.test(file.name)) return file.text().then(function (s) {
			var pack=JSON.parse(s); if (!Array.isArray(pack.nes)&&!Array.isArray(pack.n64)&&!Array.isArray(pack.crossover)) throw Error('Expected an exported console pack.');
			['nes','n64','crossover'].forEach(function (key) { (pack[key]||[]).forEach(function (it) {
				['image','model','poster'].forEach(function (k) { if (it[k] && !/^(data:|https:\/\/)/i.test(it[k])) throw Error('Use a hosted URL for packs with relative paths.'); });
			}); }); return pack;
		});
		var model=/\.glb$/i.test(file.name); if (!model && !/\.(png|gif|webp)$/i.test(file.name)) throw Error('Choose a sprite image or GLB model.');
		var label=file.name.replace(/\.[^.]+$/,'').replace(/^\d+[-_ ]+/,'').replace(/[_-]/g,' ').trim();
		var id=label.toLowerCase().replace(/[^a-z0-9]/g,'');
		id=({banjoandkazooie:'banjo',banjokazooie:'banjo',mariostandardcap:'mario',foxmccloud:'fox',simonbelmont:'simon',scroogemcduck:'scrooge'})[id] || id;
		if (!/^[a-z0-9]{1,64}$/.test(id)) throw Error('Use a short character name for the filename.');
		var data=known[id], item={id:id,label:data?data[0]:label,ability:data?data[2]:'Strike'}, side=theme==='crossover'?'crossover':model?'n64':theme;
		if (data && ((model && ['banjo','conker','fox','pikachu','donkeykong','mario'].indexOf(id)>=0) || (!model && ['samus','megaman','simon','scrooge'].indexOf(id)>=0))) item.game=data[1];
		if (id==='mario' && model) item.clips={idle:'197 - Idle head center',walk:'72 - Walking',run:'114/115 - Running/Running (unused)',dance:'113 - Breakdance',jump:'193 - Triple jump',wave:'29 - Waving (Credits)',sleep:'133 - Sleep idle',special:'60/61 - Start ground-pound/Ground-pound'};
		if (id==='banjo' && model) item.clips={idle:'Standing Idle (Kazooie Peeks)',walk:'Walking',special:'Talon Trot Idle'};
		if (/\.gif$/i.test(file.name)) return SSNPalSpriteFiles.animated(file,item).then(function (entry) {
			var pack={}; pack[side]=[entry]; return pack;
		});
		return (model ? file.slice(0,12).arrayBuffer().then(function (head) {
			var v=new DataView(head); if (v.byteLength<12 || v.getUint32(0)!==0x676c5446 || v.getUint32(4,true)!==2 || v.getUint32(8,true)!==file.size) throw Error('Expected a glTF 2.0 binary model.');
		}) : Promise.resolve()).then(function () { return fileURL(file); }).then(function (dataURL) {
			item[model?'model':'image']=model ? modelURL(dataURL) : dataURL;
			var pack={}; pack[side]=[item]; return pack;
		});
	}
	field.onchange=folder.onchange=function () {
		var source=this, files=Array.from(source.files), pack={nes:[],n64:[],crossover:[]}, changed=false;
		if (!files.length) return;
		field.disabled=folder.disabled=true;
		var task=C.loadPack('local').then(function (r) { merge(pack,r.pack); },function () {});
		function append(result) {
			if (result && (result.nes || result.n64 || result.crossover)) { merge(pack,result); changed=true; }
		}
		if (source===folder) task=task.then(function () { return folderPack(files); }).then(append);
		else files.forEach(function (file,i) { task=task.then(function () {
			out.textContent='Importing '+file.name+' ('+(i+1)+'/'+files.length+')';
			return importOne(file).then(append);
		}); });
		task.then(function () {
			if (!changed) { out.textContent=''; return; }
			return C.savePack(pack).then(function () {
				updated(pack);
					out.textContent='Saved '+pack.nes.length+' NES and '+pack.n64.length+' Nintendo 64 characters'+
						(pack.crossover.length?', plus '+pack.crossover.length+' crossover characters':'')+' in this browser.';
			});
		}).catch(function (e) { out.textContent=e.message || 'Import failed.'; }).then(function () {
			field.disabled=folder.disabled=false; source.value='';
		});
	};
	download.onclick=function () {
		if (!saved) return;
		var u=URL.createObjectURL(new Blob([JSON.stringify(saved)],{type:'application/json'})), a=document.createElement('a');
		a.href=u; a.download='pixel-pals.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(u); },1000);
	};
})();
