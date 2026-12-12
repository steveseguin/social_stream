/*! SPDX-License-Identifier: GPL-3.0-only */
// Shared by the OBS source and the character picker. Pack entries are data only.
(function () {
	'use strict';
	var script = document.currentScript.src;
	var base = new URL('pals/', script);
	var library = {"nes":[{"id":"sinbad","label":"Sinbad","game":"Super Tilt Bro.","image":"sinbad.png","frames":22,"clips":{"idle":[[0,60],[1,60]],"walk":[[2,5],[3,5],[4,5]],"jump":[[5,3],[6,4],[7,100]],"dance":[[8,32],[9,32]],"wave":[[10,60],[11,60]],"sleep":[[12,32],[13,32]],"special":[[14,2],[15,2],[16,2],[17,2],[18,2],[19,2],[20,2],[21,2]]},"height":135,"ability":"Sword strike"},{"id":"kiki","label":"Kiki","game":"Super Tilt Bro.","image":"kiki.png","frames":15,"clips":{"idle":[[0,4]],"walk":[[1,4],[2,6],[3,4],[4,4]],"jump":[[5,2],[6,3],[7,100]],"dance":[[8,4]],"wave":[[9,4]],"sleep":[[10,4]],"special":[[11,4],[12,4],[13,4],[14,4]]},"height":65,"ability":"Brush strike"},{"id":"pepper","label":"Pepper","game":"Super Tilt Bro.","image":"pepper.png","frames":45,"clips":{"idle":[[0,4]],"walk":[[1,4],[2,4],[3,4]],"jump":[[4,2],[5,3],[6,100]],"dance":[[7,2],[8,1],[9,1],[10,1],[11,1],[12,2],[13,2],[14,1],[15,1],[16,1],[17,1],[18,1]],"wave":[[19,4]],"sleep":[[20,3],[21,3],[22,3],[23,3],[24,3],[25,3],[26,3],[27,3],[28,3],[29,26],[30,32],[31,32],[32,32],[33,32],[34,6],[35,6],[36,6],[37,6],[38,6],[39,6],[40,32],[41,32],[42,32],[43,32],[44,32]]},"height":59,"ability":"Potion"},{"id":"sunny","label":"Sunny","game":"Super Tilt Bro.","image":"sunny.png","frames":24,"clips":{"idle":[[0,40],[1,20],[2,40],[3,20]],"walk":[[4,7],[5,7],[6,7],[7,7]],"jump":[[8,3],[9,4],[10,100]],"dance":[[11,40],[12,20],[13,40],[14,20]],"wave":[[15,40],[16,20],[17,40],[18,20]],"sleep":[[19,40],[20,20],[21,40],[22,20]],"special":[[23,8]]},"height":47,"ability":"Flying fist"},{"id":"vgsage","label":"VGSage","game":"Super Tilt Bro.","image":"vgsage.png","frames":23,"clips":{"idle":[[0,40],[1,40]],"walk":[[2,4],[3,4],[4,4]],"jump":[[5,2],[6,2],[7,4],[8,100]],"dance":[[9,3],[10,7],[11,7],[12,4],[13,3]],"wave":[[14,60],[15,60]],"sleep":[[16,32],[17,32]],"special":[[18,3],[19,3],[20,4],[21,4],[22,4]]},"height":65,"ability":"Power punch"}],"n64":[{"id":"foxthief","label":"Fox Thief","game":"Larceny","model":"foxthief.glb","poster":"foxthief.png","boss":false,"ability":"Quick dash"},{"id":"dogguard","label":"Dog Guard","game":"Larceny","model":"dogguard.glb","poster":"dogguard.png","boss":false,"ability":"Club swing"},{"id":"fastcat","label":"Fast Cat","game":"FurBall","model":"fastcat.glb","poster":"fastcat.png","boss":false,"ability":"Fastball"},{"id":"ukko","label":"Ukko","game":"Sauna Rush","model":"ukko.glb","poster":"ukko.png","boss":false,"ability":"Snowball"},{"id":"jira","label":"Jira","game":"Destroy!","model":"jira.glb","poster":"jira.png","boss":true,"ability":"Claw swipe"},{"id":"frog","label":"Frog","game":"Sneks","model":"frog.glb","poster":"frog.png","boss":false,"ability":"Tongue strike"},{"id":"catherine","label":"Catherine","game":"May the Best Snowman Win","model":"catherine.glb","poster":"catherine.png","boss":false,"ability":"Knife throw"}]};
	library.n64 = library.n64.concat([
		{"id":"diddykong","label":"Diddy Kong","game":"Diddy Kong Racing","ability":"Banana boost","boss":false,"model":"n64-diddykong.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 2","special":"Hover 1"},"height":106,"poster":"n64-diddykong.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"tt","label":"T.T.","game":"Diddy Kong Racing","ability":"Time trial","boss":false,"model":"n64-tt.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 2","special":"Hover 1"},"height":106,"poster":"n64-tt.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"krunch","label":"Krunch","game":"Diddy Kong Racing","ability":"Kremling charge","boss":false,"model":"n64-krunch.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 5","special":"Hover 1"},"height":106,"poster":"n64-krunch.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"bumper","label":"Bumper","game":"Diddy Kong Racing","ability":"Badger dash","boss":false,"model":"n64-bumper.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 2","special":"Hover 1"},"height":106,"poster":"n64-bumper.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"tiptupdkr","label":"Tiptup","game":"Diddy Kong Racing","ability":"Shell spin","boss":false,"model":"n64-tiptupdkr.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 3","special":"Hover 1"},"height":106,"poster":"n64-tiptupdkr.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"conker","label":"Conker","game":"Diddy Kong Racing","ability":"Tail spin","boss":false,"model":"n64-conker.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 3","special":"Hover 1"},"height":106,"poster":"n64-conker.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"timber","label":"Timber","game":"Diddy Kong Racing","ability":"Tiger pounce","boss":false,"model":"n64-timber.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 2","special":"Hover 2"},"height":106,"poster":"n64-timber.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"banjodkr","label":"Banjo","game":"Diddy Kong Racing","ability":"Banjo strum","boss":false,"model":"n64-banjodkr.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 3","special":"Hover 1"},"height":106,"poster":"n64-banjodkr.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"drumstick","label":"Drumstick","game":"Diddy Kong Racing","ability":"Rooster hop","boss":false,"model":"n64-drumstick.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 3","special":"Hover 1"},"height":106,"poster":"n64-drumstick.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"pipsy","label":"Pipsy","game":"Diddy Kong Racing","ability":"Mouse dash","boss":false,"model":"n64-pipsy.glb","yaw":3.14,"clips":{"idle":"Motion 2","walk":"Hover 1","run":"Hover 1","wave":"Motion 1","dance":"Motion 3","special":"Hover 1"},"height":106,"poster":"n64-pipsy.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"taj","label":"Taj","game":"Diddy Kong Racing","ability":"Genie magic","boss":false,"model":"n64-taj.glb","yaw":3.14,"clips":{"idle":"Motion 1","walk":"Motion 1","run":"Motion 2","wave":"Motion 2","dance":"Motion 14","special":"Motion 14"},"height":106,"poster":"n64-taj.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"wizpig","label":"Wizpig","game":"Diddy Kong Racing","ability":"Rocket boost","boss":true,"model":"n64-wizpig.glb","yaw":3.14,"clips":{"idle":"Motion 1","walk":"Motion 1","run":"Motion 2","wave":"Motion 2","dance":"Motion 6","special":"Motion 6"},"height":106,"poster":"n64-wizpig.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"tricky","label":"Tricky","game":"Diddy Kong Racing","ability":"Horn charge","boss":true,"model":"n64-tricky.glb","yaw":3.14,"clips":{"idle":"Motion 1","walk":"Motion 1","run":"Motion 2","wave":"Motion 2","dance":"Motion 5","special":"Motion 5"},"height":106,"poster":"n64-tricky.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"smokey","label":"Smokey","game":"Diddy Kong Racing","ability":"Fireball","boss":true,"model":"n64-smokey.glb","yaw":3.14,"clips":{"idle":"Motion 1","walk":"Motion 1","run":"Motion 2","wave":"Motion 2","dance":"Motion 7","special":"Motion 7"},"height":106,"poster":"n64-smokey.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"bluey","label":"Bluey","game":"Diddy Kong Racing","ability":"Ice slide","boss":true,"model":"n64-bluey.glb","yaw":3.14,"clips":{"idle":"Motion 1","walk":"Motion 1","run":"Motion 2","wave":"Motion 2","dance":"Motion 5","special":"Motion 5"},"height":106,"poster":"n64-bluey.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"bubbler","label":"Bubbler","game":"Diddy Kong Racing","ability":"Bubble trap","boss":true,"model":"n64-bubbler.glb","yaw":3.14,"clips":{"idle":"Motion 1","walk":"Motion 1","run":"Motion 2","wave":"Motion 2","dance":"Motion 3","special":"Motion 3"},"height":106,"poster":"n64-bubbler.png","credit":"Rare / Diddy Kong Racing","source":"https://noclip.website/#DiddyKongRacing"},
		{"id":"mariokart","label":"Mario (kart)","game":"Mario Kart 64","image":"n64-mariokart.png","frames":43,"clips":{"idle":[[0,48]],"walk":[[1,7],[2,7],[3,7],[4,7]],"run":[[1,4],[2,4],[3,4],[4,4]],"dance":[[1,4],[0,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[9,4],[8,4],[7,4],[6,4],[5,4],[0,4]],"jump":[[1,6],[2,6],[3,6],[4,6]],"wave":[[1,7],[0,7],[5,7],[6,7],[7,7],[8,7],[9,7],[10,7],[9,7],[8,7],[7,7],[6,7],[5,7],[0,7]],"sleep":[[0,60]],"special":[[11,3],[12,3],[13,3],[14,3],[15,3],[16,3],[17,3],[18,3],[19,3],[20,3],[21,3],[22,3],[23,3],[24,3],[25,3],[26,3],[27,3],[28,3],[29,3],[30,3],[31,3],[32,3],[33,3],[34,3],[35,3],[36,3],[37,3],[38,3],[39,3],[40,3],[41,3],[42,3]]},"height":94,"facing":-1,"ability":"Mushroom boost","alias":"mario","credit":"Mario Kart 64 / Mario Universe","source":"https://www.mariouniverse.com/sprites-n64-mk/"},
		{"id":"luigikart","label":"Luigi (kart)","game":"Mario Kart 64","image":"n64-luigikart.png","frames":43,"clips":{"idle":[[0,48]],"walk":[[1,7],[2,7],[3,7],[4,7]],"run":[[1,4],[2,4],[3,4],[4,4]],"dance":[[1,4],[0,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[9,4],[8,4],[7,4],[6,4],[5,4],[0,4]],"jump":[[1,6],[2,6],[3,6],[4,6]],"wave":[[1,7],[0,7],[5,7],[6,7],[7,7],[8,7],[9,7],[10,7],[9,7],[8,7],[7,7],[6,7],[5,7],[0,7]],"sleep":[[0,60]],"special":[[11,3],[12,3],[13,3],[14,3],[15,3],[16,3],[17,3],[18,3],[19,3],[20,3],[21,3],[22,3],[23,3],[24,3],[25,3],[26,3],[27,3],[28,3],[29,3],[30,3],[31,3],[32,3],[33,3],[34,3],[35,3],[36,3],[37,3],[38,3],[39,3],[40,3],[41,3],[42,3]]},"height":94,"facing":-1,"ability":"Slipstream boost","alias":"luigi","credit":"Mario Kart 64 / Mario Universe","source":"https://www.mariouniverse.com/sprites-n64-mk/"},
		{"id":"wariokart","label":"Wario (kart)","game":"Mario Kart 64","image":"n64-wariokart.png","frames":43,"clips":{"idle":[[0,48]],"walk":[[1,7],[2,7],[3,7],[4,7]],"run":[[1,4],[2,4],[3,4],[4,4]],"dance":[[1,4],[0,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[9,4],[8,4],[7,4],[6,4],[5,4],[0,4]],"jump":[[1,6],[2,6],[3,6],[4,6]],"wave":[[1,7],[0,7],[5,7],[6,7],[7,7],[8,7],[9,7],[10,7],[9,7],[8,7],[7,7],[6,7],[5,7],[0,7]],"sleep":[[0,60]],"special":[[11,3],[12,3],[13,3],[14,3],[15,3],[16,3],[17,3],[18,3],[19,3],[20,3],[21,3],[22,3],[23,3],[24,3],[25,3],[26,3],[27,3],[28,3],[29,3],[30,3],[31,3],[32,3],[33,3],[34,3],[35,3],[36,3],[37,3],[38,3],[39,3],[40,3],[41,3],[42,3]]},"height":94,"facing":-1,"ability":"Power slide","alias":"wario","credit":"Mario Kart 64 / Mario Universe","source":"https://www.mariouniverse.com/sprites-n64-mk/"},
		{"id":"yoshikart","label":"Yoshi (kart)","game":"Mario Kart 64","image":"n64-yoshikart.png","frames":43,"clips":{"idle":[[0,48]],"walk":[[1,7],[2,7],[3,7],[4,7]],"run":[[1,4],[2,4],[3,4],[4,4]],"dance":[[1,4],[0,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[9,4],[8,4],[7,4],[6,4],[5,4],[0,4]],"jump":[[1,6],[2,6],[3,6],[4,6]],"wave":[[1,7],[0,7],[5,7],[6,7],[7,7],[8,7],[9,7],[10,7],[9,7],[8,7],[7,7],[6,7],[5,7],[0,7]],"sleep":[[0,60]],"special":[[11,3],[12,3],[13,3],[14,3],[15,3],[16,3],[17,3],[18,3],[19,3],[20,3],[21,3],[22,3],[23,3],[24,3],[25,3],[26,3],[27,3],[28,3],[29,3],[30,3],[31,3],[32,3],[33,3],[34,3],[35,3],[36,3],[37,3],[38,3],[39,3],[40,3],[41,3],[42,3]]},"height":94,"facing":-1,"ability":"Egg dash","alias":"yoshi","credit":"Mario Kart 64 / Mario Universe","source":"https://www.mariouniverse.com/sprites-n64-mk/"},
		{"id":"peachkart","label":"Peach (kart)","game":"Mario Kart 64","image":"n64-peachkart.png","frames":43,"clips":{"idle":[[0,48]],"walk":[[1,7],[2,7],[3,7],[4,7]],"run":[[1,4],[2,4],[3,4],[4,4]],"dance":[[1,4],[0,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[9,4],[8,4],[7,4],[6,4],[5,4],[0,4]],"jump":[[1,6],[2,6],[3,6],[4,6]],"wave":[[1,7],[0,7],[5,7],[6,7],[7,7],[8,7],[9,7],[10,7],[9,7],[8,7],[7,7],[6,7],[5,7],[0,7]],"sleep":[[0,60]],"special":[[11,3],[12,3],[13,3],[14,3],[15,3],[16,3],[17,3],[18,3],[19,3],[20,3],[21,3],[22,3],[23,3],[24,3],[25,3],[26,3],[27,3],[28,3],[29,3],[30,3],[31,3],[32,3],[33,3],[34,3],[35,3],[36,3],[37,3],[38,3],[39,3],[40,3],[41,3],[42,3]]},"height":94,"facing":-1,"ability":"Peach drift","alias":"peach","credit":"Mario Kart 64 / Mario Universe","source":"https://www.mariouniverse.com/sprites-n64-mk/"},
		{"id":"bowserkart","label":"Bowser (kart)","game":"Mario Kart 64","image":"n64-bowserkart.png","frames":41,"clips":{"idle":[[0,48]],"walk":[[0,7],[1,7],[2,7],[3,7]],"run":[[0,4],[1,4],[2,4],[3,4]],"dance":[[0,4],[4,4],[5,4],[6,4],[7,4],[8,4],[7,4],[6,4],[5,4],[4,4]],"jump":[[0,6],[1,6],[2,6],[3,6]],"wave":[[0,7],[4,7],[5,7],[6,7],[7,7],[8,7],[7,7],[6,7],[5,7],[4,7]],"sleep":[[0,60]],"special":[[9,3],[10,3],[11,3],[12,3],[13,3],[14,3],[15,3],[16,3],[17,3],[18,3],[19,3],[20,3],[21,3],[22,3],[23,3],[24,3],[25,3],[26,3],[27,3],[28,3],[29,3],[30,3],[31,3],[32,3],[33,3],[34,3],[35,3],[36,3],[37,3],[38,3],[39,3],[40,3]]},"height":103,"facing":-1,"ability":"Shell charge","alias":"bowser","credit":"Mario Kart 64 / Mario Universe","source":"https://www.mariouniverse.com/sprites-n64-mk/"},
		{"id":"toadkart","label":"Toad (kart)","game":"Mario Kart 64","image":"n64-toadkart.png","frames":1,"height":94,"facing":-1,"ability":"Mini-turbo","alias":"toad","credit":"Mario Kart 64 / Super Mario Wiki","source":"https://www.mariowiki.com/Gallery:Mario_Kart_64"},
		{"id":"donkeykongkart","label":"Donkey Kong (kart)","game":"Mario Kart 64","image":"n64-donkeykongkart.png","frames":1,"height":103,"facing":-1,"ability":"Banana boost","alias":"donkeykong","credit":"Mario Kart 64 / Super Mario Wiki","source":"https://www.mariowiki.com/Gallery:Mario_Kart_64"}
	]);
	var poses = {
		idle:/idle|stand|breathe/i, walk:/walk|run|swim/i, run:/run|walk|fly/i,
		jump:/jump|leap|hop/i, dance:/dance|victory|celebrat/i, wave:/wave|greet|throw/i,
		special:/ability|special|swipe|attack|throw|punch/i, sleep:/sleep|tired|rest/i
	};
	var spriteTools, runtime, scene, camera, renderer, rig, current, unavailable = false;
	function scriptTag(url) {
		return new Promise(function (resolve,reject) {
			var tag = document.createElement('script');
			tag.onload = resolve; tag.onerror = reject; tag.src = new URL(url,script).href;
			document.head.appendChild(tag);
		});
	}
	function graphics() {
		if (!runtime) runtime = (window.THREE ? Promise.resolve() : scriptTag('../thirdparty/three/three.min.js'))
			.then(function () { return window.THREE.GLTFLoader || scriptTag('../thirdparty/three/GLTFLoader.js'); });
		return runtime;
	}
	function materialize(entry, theme, root, builtin) {
		if (!entry || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(entry.id)) return;
		function asset(value, kind) {
			if (typeof value !== 'string' || !value) return '';
			if (kind === 'image' && /^data:image\/(png|webp|gif);base64,/i.test(value)) return value;
			if (kind === 'model' && /^data:(model\/gltf-binary|application\/octet-stream);base64,/i.test(value)) return value;
			try {
				var url = new URL(value,root);
				if (url.protocol === 'https:' || (url.origin === location.origin && url.protocol === 'http:') || builtin) return url.href;
			} catch (_) {}
			return '';
		}
		var image = asset(entry.image,'image'), model = theme !== 'nes' && asset(entry.model,'model');
		if (!image && !model) return;
		var item = { name:entry.id, alias:entry.alias, label:String(entry.label || entry.id), game:String(entry.game || ''), body:entry.body || '',
			color:'gold', image:image, model:model, poster:asset(entry.poster,'image'), frames:Math.max(1,Math.floor(Number(entry.frames)||1)),
			clips:entry.clips || {}, height:Math.max(32,Math.min(180,Number(entry.height)||102)), yaw:Number(entry.yaw)||0,
			crop:Array.isArray(entry.crop) ? entry.crop : null, skinSheet:builtin && entry.skinSheet===true, skinPalette:entry.skinPalette || 1, poseFiles:builtin && entry.poseFiles, poseBase:builtin && entry.poseBase, animation:builtin && entry.animation, animationCrop:builtin && entry.animationCrop,
			credit:builtin ? entry.credit : '', source:builtin ? entry.source : '',
			stockPortrait:builtin && theme==='crossover' && /^https:/.test(entry.image||''),
			tagHeight:Math.max(0,Math.min(180,Number(entry.tagHeight)||0)),
			ability:String(entry.ability || 'Burst'), boss:entry.boss === true, facing:entry.facing===-1?-1:1 };
		return item;
	}
	function catalog(theme, pack, root) {
		var cast = Object.create(null);
		function add(rows, path, builtin) {
			if (Array.isArray(rows)) rows.forEach(function (row) {
				var item = materialize(row,theme,path,builtin);
				if (item) cast[item.name] = item;
			});
		}
		if (theme==='crossover') {
			// Reserve both built-in rosters before assigning commands to imported editions.
			if (typeof window.SSNCrossoverPals==='function') add(window.SSNCrossoverPals(),base,true);
			add(library.nes,base,true);
			add(library.n64,base,true);
			['nes','n64'].forEach(function (edition) {
				if (!pack || !Array.isArray(pack[edition])) return;
				pack[edition].forEach(function (row) {
					if (!row || !row.id) return;
					var id=row.id;
					if (cast[id]) {
						var n=1, suffix;
						do {
							suffix=edition+(n===1?'':n);
							id=String(row.id).slice(0,64-suffix.length)+suffix;
							n++;
						} while (cast[id]);
						row=Object.assign({},row,{id:id});
					}
					add([row],root,false);
				});
			});
		} else add(library[theme],base,true);
		add(pack && pack[theme],root,false);
		return cast;
	}
	function localDb(mode, value) {
		return new Promise(function (resolve,reject) {
			var req = indexedDB.open('ssn-pixel-pals-packs',1);
			req.onupgradeneeded = function () { req.result.createObjectStore('packs'); };
			req.onerror = function () { reject(req.error); };
			req.onsuccess = function () {
				var db=req.result, tx=db.transaction('packs',mode), table=tx.objectStore('packs');
				var op=mode==='readonly' ? table.get('console') : table.put(value,'console');
				tx.oncomplete=function () { db.close(); resolve(op.result); };
				tx.onabort=tx.onerror=function () { db.close(); reject(tx.error); };
			};
		});
	}
	function loadPack(url) {
		if (url === 'local') return localDb('readonly').then(function (pack) {
			if (!pack) throw Error('Import your character pack in this browser.');
			return { pack:pack, root:location.href };
		});
		var path;
		try { path=new URL(url,location.href); }
		catch (_) { return Promise.reject(Error('Use an HTTPS pack URL.')); }
		if (path.protocol!=='https:' && !(path.protocol==='http:' && path.origin===location.origin)) return Promise.reject(Error('Use an HTTPS pack URL.'));
		return fetch(path.href,{credentials:'omit',referrerPolicy:'no-referrer'}).then(function (response) {
			if (!response.ok) throw Error('Character pack unavailable.');
			return response.json().then(function (pack) { return {pack:pack,root:response.url}; });
		});
	}
	function picture(item) {
		if (!item.img && (item.image || item.poster)) {
			item.img = new Image();
			item.img.referrerPolicy = 'no-referrer';
			if (!item.model) item.img.onerror=function () { item.failed=true; };
			item.img.src = item.image || item.poster;
		}
		return item.img && item.img.naturalWidth ? item.img : null;
	}
	function initScene() {
		if (renderer || unavailable) return;
		try {
			renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
			renderer.setSize(160,160,false); renderer.outputEncoding=THREE.sRGBEncoding;
			renderer.setClearColor(0,0);
			scene=new THREE.Scene(); rig=new THREE.Group(); scene.add(rig);
			scene.add(new THREE.HemisphereLight(0xffffff,0xe6dacf,.88));
			var light=new THREE.DirectionalLight(0xfff8ec,1.05); light.position.set(-3,6,5); scene.add(light);
			camera=new THREE.OrthographicCamera(-.65,.65,1.18,-.12,.01,30);
			camera.position.set(0,.16,5); camera.lookAt(0,0,0);
		} catch (_) { unavailable=true; }
	}
	var inFlight=0, waiting=[], resident=new Set();
	function schedule(task) {
		return new Promise(function (resolve,reject) {
			function start() {
				inFlight++;
				task().then(resolve,reject).then(function () {
					inFlight--;
					if (waiting.length) waiting.shift()();
				});
			}
			if (inFlight<2) start(); else waiting.push(start);
		});
	}
	function releaseIdleModels() {
		if (resident.size<=24) return;
		var now=performance.now();
		resident.forEach(function (item) {
			if (resident.size<=24 || item.actor===current || now-item.usedAt<30000) return;
			var resources=new Set();
			item.actor.group.traverse(function (node) {
				if (!node.isMesh) return;
				resources.add(node.geometry);
				if (node.skeleton && node.skeleton.boneTexture) resources.add(node.skeleton.boneTexture);
				[].concat(node.material).forEach(function (mat) {
					Object.keys(mat).forEach(function (key) { if (mat[key] && mat[key].isTexture) resources.add(mat[key]); });
					resources.add(mat);
				});
			});
			resources.forEach(function (resource) { resource.dispose(); });
			item.actor=null; item.loading=null; resident.delete(item);
		});
	}
	function prepare(item) {
		item.usedAt=performance.now();
		if (item.loading || unavailable) return;
		item.loading=schedule(function () { return graphics().then(function () {
			initScene();
			if (!renderer) return;
			return fetch(item.model,{credentials:'omit',referrerPolicy:'no-referrer'}).then(function (response) {
				if (!response.ok) throw Error('Model unavailable');
				return response.arrayBuffer();
			}).then(function (bytes) {
				var manager=new THREE.LoadingManager();
				manager.setURLModifier(function (url) {
					if (/^blob:|^data:image\/(png|jpeg|webp);/i.test(url)) return url;
					throw Error('Pack GLBs must embed their textures and buffers.');
				});
				return new Promise(function (resolve,reject) { new THREE.GLTFLoader(manager).parse(bytes,'',resolve,reject); });
			}).then(function (gltf) {
				var root=gltf.scene, mix=new THREE.AnimationMixer(root);
				var actions=Object.create(null), clips=gltf.animations;
				Object.keys(poses).forEach(function (pose) {
					var choice=item.clips[pose];
					var clip=clips.filter(function (c) { return c.name===choice; })[0] ||
						clips.filter(function (c) { return poses[pose].test(c.name); })[0];
					if (clip) actions[pose]=mix.clipAction(clip);
				});
				if (!actions.idle && clips.length) actions.idle=actions.walk || mix.clipAction(clips[0]);
				var initial=actions.idle;
				if (initial) { initial.play(); mix.update(0); }
				root.updateMatrixWorld(true);
				// Measure the posed skin, including skeletons exported at a different root scale.
				var bounds=new THREE.Box3(), v=new THREE.Vector3();
				root.traverse(function (node) {
					if (!node.isMesh || !node.geometry.attributes.position) return;
					var pos=node.geometry.attributes.position;
					for (var i=0;i<pos.count;i++) {
						v.fromBufferAttribute(pos,i);
						if (node.isSkinnedMesh) node.boneTransform(i,v);
						bounds.expandByPoint(v.applyMatrix4(node.matrixWorld));
					}
				});
				var size=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3());
				var group=new THREE.Group(), offset=new THREE.Group();
				offset.add(root); offset.position.set(-center.x,-bounds.min.y,-center.z);
				group.add(offset); group.scale.setScalar(1/Math.max(size.y,size.x*.86,size.z*.75,.001));
				item.actor={group:group,mix:mix,actions:actions,active:initial};
				resident.add(item); releaseIdleModels();
			});
		}); }).catch(function () { item.failed=true; });
	}
	var activeAnimations=new Set(), animationSweep;
	function releaseIdleAnimations() {
		if (activeAnimations.size<=24) return;
		var now=performance.now();
		activeAnimations.forEach(function (item) {
			if (activeAnimations.size<=24 || now-item.usedAt<30000) return;
			Object.assign(item,item.still);
			item.still=null;
			item.animationStarted=false;
			activeAnimations.delete(item);
		});
		// A burst can end before any of its sprite sheets are old enough to release.
		if (activeAnimations.size>24 && !animationSweep) {
			animationSweep=setTimeout(function () {
				animationSweep=null;
				releaseIdleAnimations();
			},30000);
		}
	}
	function animateGif(item) {
		item.usedAt=performance.now();
		if (item.animationStarted) return;
		item.animationStarted=true;
		if (!spriteTools) spriteTools=window.SSNPalSpriteFiles ? Promise.resolve() : scriptTag('../docs/js/pixel-pals-sprite-files.js');
		schedule(function () { return spriteTools.then(function () {
			return fetch(item.animation,{credentials:'omit',referrerPolicy:'no-referrer'});
		}).then(function (r) {
			if (!r.ok) throw Error('Animation unavailable');
			return r.blob();
		}).then(function (blob) {
			return SSNPalSpriteFiles.animated(blob,item);
		}).then(function (entry) {
			var img=new Image();
			img.onload=function () {
				item.still={img:item.img,image:item.image,crop:item.crop,frames:item.frames,clips:item.clips};
				item.img=img; item.image=entry.image; item.frames=entry.frames;
				item.clips=entry.clips; item.crop=item.animationCrop || null;
				activeAnimations.add(item);
				releaseIdleAnimations();
			};
			img.src=entry.image;
		}); }).catch(function () { /* The existing still remains usable. */ });
	}
	function spriteIndex(item,pose,t) {
		var clip=item.clips[pose] || (pose==='run' && item.clips.walk) || item.clips.idle;
		if (!Array.isArray(clip) || !clip.length) return Math.floor(t*6)%item.frames;
		var ticks=0;
		for (var i=0;i<clip.length;i++) {
			if (!clip[i]) return 0;
			ticks+=Math.max(1,Number(clip[i][1])||1);
		}
		var tick=Math.floor(t*60)%ticks;
		for (i=0;i<clip.length;i++) {
			tick-=Math.max(1,Number(clip[i][1])||1);
			if (tick<0) return Math.max(0,Math.min(item.frames-1,Number(clip[i][0])||0));
		}
		return 0;
	}
	// Draw centered on the character's feet. The shared 3D surface is copied before drawing the next actor.
	function draw(g,item,x,y,h,pose,t,dir,yaw,cache) {
		var image=picture(item), w, frame, sx=0, sy=0, sw, sh;
		if (item.model) {
			prepare(item);
			if (item.actor && renderer) {
				var angle=(typeof yaw==='number'?yaw:dir*.65)+item.yaw;
				var key=[item.name,pose,Math.floor(t*12),Math.round(angle*24)].join('/');
				if (!cache.canvas) { cache.canvas=document.createElement('canvas'); cache.canvas.width=cache.canvas.height=160; }
				if (key!==cache.key) {
					var a=item.actor;
					if (current!==a) { if (current) rig.remove(current.group); rig.add(a.group); current=a; }
					var action=a.actions[pose] || (pose==='run' && a.actions.walk) || a.actions.idle || a.actions.walk;
					if (a.active!==action) { a.mix.stopAllAction(); if (action) action.play(); a.active=action; }
					if (action) a.mix.setTime(t % Math.max(.001,action.getClip().duration));
					rig.rotation.y=angle; renderer.render(scene,camera);
					var cg=cache.canvas.getContext('2d'); cg.clearRect(0,0,160,160); cg.drawImage(renderer.domElement,0,0);
					cache.key=key;
				}
				g.drawImage(cache.canvas,x-h*.65,y-h*1.18,h*1.3,h*1.3);
				return true;
			}
			if (!image) return false;
			g.drawImage(image,x-h*.65,y-h*1.18,h*1.3,h*1.3); return true;
		}
		if (!image) return !!(item.stockPortrait && window.SSNPalPortraits && SSNPalPortraits.draw(g,item,x,y,h,dir));
		if (t && item.animation) animateGif(item);
		if (item.poseFiles && t && window.SSNCrossoverPals.drawPose(g,item,x,y,h,pose,t,dir)) return true;
		sw=image.naturalWidth/item.frames; sh=image.naturalHeight;
		frame=spriteIndex(item,pose,t); sx=frame*sw;
		if (item.skinSheet) image=window.SSNCrossoverPals.strip(item,image);
		if (item.crop && item.crop.length===4) {
			var crop=item.crop;
			if (crop[0]>=0 && crop[1]>=0 && crop[2]>crop[0] && crop[3]>crop[1] && crop[2]<=sw && crop[3]<=sh) {
				sx+=crop[0]; sy=crop[1]; sw=crop[2]-crop[0]; sh=crop[3]-crop[1];
			}
		}
		w=h*sw/sh;
		g.save(); g.translate(x,y); g.scale(dir*item.facing,1); g.imageSmoothingEnabled=false;
		g.drawImage(image,sx,sy,sw,sh,-w/2,-h,w,h); g.restore(); return true;
	}
	window.SSNConsolePals={catalog:catalog,loadPack:loadPack,draw:draw,picture:picture,
		savePack:function (data) { return localDb('readwrite',data); }};
})();
