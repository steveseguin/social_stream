/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 */
// Pixel Pals shares its sprite painter with the viewer's character picker.
(function () {
	'use strict';
	var ink = { x:'#19172d', w:'#fffdf0', e:'#b5ccdf', d:'#596482', t:'#97543d', n:'#52324a',
		s:'#ffd39f', h:'#bf7851', r:'#f14159', p:'#ff94af', y:'#ffcf39', o:'#ff8635',
		g:'#6ed955', f:'#288567', c:'#65e7ed', u:'#3877d7', v:'#9155bf' };
	// a, b, l are the base, shadow and highlight of the selected colour.
	var colors = {
		red:['#f04258','#ad2748','#ff9471'], orange:['#ff8933','#c84435','#ffda6e'],
		gold:['#ffd13b','#e77a23','#fff8a3'], lime:['#a1dc3e','#489742','#ebff8e'],
		green:['#49d67e','#138369','#b4fb8f'], teal:['#27cfca','#2072a2','#92fff1'],
		blue:['#5586f6','#3944a7','#82eaff'], purple:['#a66dea','#5a3c9a','#f8b9ff'],
		pink:['#ff76ab','#c54275','#ffd4dc'], brown:['#c5804d','#894639','#ffce83'],
		white:['#fdf5da','#a0aed2','#ffffff'], black:['#514965','#302642','#8883a4']
	};
	var cast = Object.create(null), hats = {
		crown:'y..y..y/yywywyy/yyrycyy/ooooooo', bow:'pp...pp/prpyprp/rryryrr/rr...rr',
		sprout:'gg...gg/fgg.ggf/..fgf../...g.../...f...',
		halo:'.lyyyyyl./yy.....yy/.ooooooo.', cap:'..rrrr.../.rrwrr.../rrrrrrroo',
		top:'nxxxn/nxxxn/rrrrr/xxxxxxx', heart:'.rr.rr./rwrrrrr/rrrrrrr/.rrrrr./..rrr../...r...',
		party:'y/.r./.pp./.cc./.rrr./.pppp./.ccccc.'
	};
	function add(name, color, rows, body) {
		cast[name] = { name:name, color:color, head:rows.split('/'), body:body || 'coat' };
	}
	// Woodland
	add('fox','orange','aa.......aa/axa.....axa/awaaaaaaawa/abalaaaaaba/aaaaaaaaaaa/aaaxaaaaxaa/waaxaaaaxaw/wwwwwxxwwww/.wwwwwwwww.','tail');
	add('bunny','white','.aa....aa./apa....apa/apa....apa/apa....apa/aaaaaaaaaa/aaalaaaaaa/aaaxaaaaxa/aaaxaaaaxa/aapapwwapa/.aaawwaaa.','hop');
	add('cat','purple','a.........a/aa.......aa/apaaaaaaapa/aaalalaaaaa/aaaaaaaaaaa/aaaxaaaaxaa/wwaxaaaaxaw/aawwwpwwwaa/.aawwwwaaa.','tail');
	add('panda','teal','xxx.....xxx/xxxxwwwxxxx/.xwwwwwwwx./wwwwwwwwwww/wwxxxwwxxww/wwxwxwwxwxw/wwxxxwwxxxw/wwwwwwxwwww/.wwwwwwwww.','bear');
	add('deer','brown','y.y.....y.y/.yy.....yy./..yy...yy../aa.aaaaa.aa/alaaaaaaala/.aawaawaaa./.aaxaaaaxa./.aaxaaaaxa./.aawwwwwwa./..awwwxww..','hop');
	add('wolf','blue','a........a/ala.....ala/abwaaaaawba/abalaaalaba/aaaawwwaaaa/wwaxawahxaw/.waxaawaxw./.wwwwwxxww./..wwwwwww..','tail');
	add('raccoon','black','.bb.....bb./bllbbbbbllb/.baaaaaaab./.aalllaaaa./llbbbbbbbll/lbbwxbbwxbl/abbxxbbxxba/.allwwwlla./..lllxlll..','tail');
	add('bear','brown','.aaa...aaa./alaaaaaaala/.aaaaaaaaa./aaaalaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/aaaaawwwaaa/aaawwwxwwwa/.aawwwwwwa.','bear');

	// Adventurers
	add('knight','blue','..aaaa../.aabbbaa/..aab.../.eeeeeee./.ewwwwwwe./ewweeeeeeed/eeyeeeeeyed/edxxxxxxxdd/edxcxxxxcxd/edxcxxxxcxd/.eeeeeeeed./..ddddddd..','armor');
	add('mage','purple','...aaa.../..aaba.../..alaa.../.aalaaa../.aayaaba./.aaaaaaa./.byyyyyb./aaaaaaaaaaa/.bxxxxxxxb./.bxyxxxyxb./.bxyxxxyxb./..bbbbbbb..','robe');
	add('queen','pink','y..y..y/yyyyyyy/yryycyy/.ttttttttt./.tootttttt./ttttssttstt/ttssssssstt/ttssxsssxst/ttssxsssxst/ttspsssspst/.ttsssssst.','robe');
	add('ninja','red','.a....../aab..xxx.../.abxxxxxxx./..xdddddddx/.xxxxxxxxxx/aaaayaaaaaa/baaabbbbaab/.xssxsssxss/.xssxsssxss/.xxaaaaaaxx/..xxxxxxxx.','belt');
	add('pirate','red','.xxx.xxx./.xxxxwxxxx./xxxxwwwxxxx/.xxxxwxxxx./.aaaaaaaaa./.nsssssssn./.nsxxsssxsn/.nsxxsssxsn/.nsssxsspsn/..nssssssn.','belt');
	add('ranger','green','.......yy./....aaoy../...alaa.../..alaaaa../.aaaaaaaa./aaaabbbbbaa/abttssssstb/abtssxssxsb/abtssxssxsb/.abtssssba./..aaaaaaa..','belt');
	add('bard','teal','......rr./.....rr../..aaaaaa./.alaaayaa/aaaaaaaaaaa/.btttttttb./.ttshhhsht./.thhxhhxhht/.thhxhhxhht/.thhhpphhht/..thhhhhht.','belt');
	add('jester','purple','..aa...rr../.aala.rrrr./yaaaaarrrry/.aaaarrrrb./.bbbyyybbb./.wwwwwwwww./.wawxwwwxrw/.wawxwwwxrw/.wwpwwrwwpw/..wwwwwww..','coat');

	// Spaceport
	add('robot','teal','y/d/.aaaaaaaaa./alaaaaaaaab/abbbbbbbbab/axxxxxxxxab/axccxxxccab/axccxxxccab/axxxxxxxxab/.aaaaaaaaa./..deeeeed..','armor');
	add('alien','lime','a.......a/.b.....b./..aaaaa../.alaaaaa./alaaaaaaaaa/aawxaaaawxa/aaxxxaaxxxa/aaaxxaaxxaa/.aaaaaaaaa./..aaxxxaa..','hover');
	add('astro','orange','.eeeee./.wwwwwww./wewwwwwwwww/wdaaaaaaaaw/waxucccxxaw/waxwccxxxaw/waxcxxxxxaw/waxxxxxxuaw/weaaaaaaaew/.eeeeeeeee.','armor');
	add('ufo','purple','....y..../...eee.../.ecccce./.cwggggc./.cgxggxgc./aaaaaaaaaaa/alayaayaala/baaaaaaaaab/.bbbbbbbbb.','hover');
	add('mecha','red','a...e...a/aa..w..aa/abawwwwaba/aaeyyyeeaa/aeewyweeeea/beeeeeeeeeb/abxxxcxxxba/abccxxccxba/.bewwweeb./..deexeed..','armor');
	add('pilot','blue','..aaaaa../.alaaaaaa./aaaeeeeeaaa/aaecuxecuxe/abecuxecuxe/abeeeeeeeee/abssxsssxsa/abssxsssxsa/.bsssssssb./..bsssssb..','belt');
	add('glitch','green','..a..a.../a..aaa..b./.baaalaaa./aacxxxxxxaa/baxxxxxxxxac/.xxpxxxcx./aaxxcxxxpxx/.bxxxxxxxb./..acaaabb../a..bb.b..c.','hover');
	add('tv','pink','d...d/.d.d./..d../aaaaaaaaaaaa/albbbbbbbbaa/abxxxxxxxbyb/abxcxxxcxbob/abxcxxxcxbab/abxxcccxxbdb/abbbbbbbbbab/.aaaaaaaaaa.','armor');

	// Lagoon
	add('shark','blue','...aa..../..aaaa.../.aaaaaa../.alaaaaaa./aaaaaaaaaaa/aaaxaaaaaxa/aaaxaaaaaxa/waaaaaaaaaa/wwwxwxwxwxw/.wwwwwwwww.','tail');
	add('penguin','black','..aaaaa../.alaaaaa./.aaaaaaaaa./aawwwaawwwa/awwxwwwwxww/awwxwwwwxww/awwwoyyowww/awwwwoowwww/.awwwwwwwa.','bear');
	add('octopus','red','..aaaaa../.alaaaaaa./alaaaaaaaaa/aaaaaaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/aalaaaaaala/baaaaxxxaab/.baaaxwxab./..baaxxxb..','tentacles');
	add('axolotl','pink','a.........a/.b..aaa..b./baaaaaaaaab/.aalalaaaa./bbaaaaaaabb/aaxaaaaaaxa/.axaaaaaxa./baappxxppab/a.aaaaaaa.a','tail');
	add('crab','red','aa.....aa./ax.....ax./aa.....aa./.aaaaaaa./aalaaaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/apaaaaaaapa/.aaaxxxaaa./..bbbbbbb..','claws');
	add('duck','gold','....aa.../..aaaaa../.alaaaaaa./alaaaaaaaa/aaaxaaaaxa/aaaxaaaaxa/aapaoooooo/aaaoooooooo/.aabbooooo.','hop');
	add('frog','green','.aaa...aaa./awwwaaawwwa/awxxaaawxxa/awxxaaawxxa/aaaaaaaaaaa/apaaaaaaapa/aaaxxxxxaaa/.awwwwwwwa./..wwwwwww..','hop');
	add('whale','teal','c.c.c/.ccc./..u../.aaaaaaa./.alaaaaaaa./alaaaaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/aapaaaaaapa/wwwwwwwwwww/.wewewewew.','hover');

	// Legends
	add('dragon','green','y.......y/ty..aa..ty/.taaalaat./aaalaaaaaaa/abaaaaaaaba/aabxaaaaxba/aaaxaaaaxaa/baaaallllaa/.baaalxlxl./..baawwww..','wings');
	add('phoenix','orange','..r..y.../.ro.ryy../.roroya../.aaloaaaa./yaalaaaaaay/aaaaaaaaaaa/baaxaaaaxab/.aaxyyyaxa./.aayyoyyaa./..aaaoaaa..','wings');
	add('bat','purple','a.......a/apaaaaaapa/appaaaappa/abaaalaaba/aaaaaaaaaa/aaaxaaaaxa/aaaxaaaaxa/aaawxxxwaa/.aawaaawa.','wings');
	add('ghost','white','..aaaaa../.alaaaaaa./alaaaaaaaaa/aaaaaaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/aapaaaaaapa/aaaaaxxxaaa/.aaaaxxxaa.','float');
	add('slime','teal','...aa..../..aaaaaa../.allaaaaaa./alaaaaaaaaa/aaaaaaaaaaaa/aaaxaaaaaxaa/aaaxaaaaaxaa/aapaaaaaaapa/aaaaaxxxaaaa/bbaaaaaaaabb','float');
	add('imp','red','b........b/ba......ab/.aa.aa.aa./.aaaaaaaa./aalaaaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/bpaawxxwaab/.baaaaaaab./..bbbbbbb..','wings');
	add('golem','brown','..aaaaaaa./.alaaabaaa./.aabaabaaa./baaaaabaaaa/babbbaabbba/bbxyybbxyyb/bbxxxbbxxxb/bbaaaabaaaa/.baabbbbaa./..bbbbbbb..','armor');
	add('cyclops','purple','...y.../..yy.../.aaaaaaa./aalaaaaaaaa/aaawwwwwaaa/aawwxxxwwaa/aawwxcxwwaa/aawwxxxwwaa/aaawwwwwaaa/.aawxxxwaa.','bear');

	// Picnic
	add('toast','orange','.aaaaaaa./aalllllllaa/allllllllla/allllllllla/.alxllllxla/.alxllllxla/.alpllllpla/.alllxxllla/.baaaaaaaab','coat');
	add('melon','red','.....a...../....ala..../...aaaaa.../..axaaaxa../.aaxaaaxaa./.aaaaaaaaa./aaxaaaxaaxaa/waaaaxxaaaaw/gwwwwwwwwwwg/.gggggggggg.','hop');
	add('burger','gold','.aawawaa./aawaaawaaaa/aaaaaaaaaaa/gggfgfgfggg/ttttttttttt/yoyyyyyoyyy/aaaxaaaaxaa/aaaxaaaaxaa/aapaaaaapaa/.baaaaaaab.','bear');
	add('sushi','red','..aaaaaa../.aawaaawaa./aawaaawaaaa/aaaaaaaaaaa/.wwwwwwwww./wwexwwwexww/wwwxwwwwxww/wwppwwwwppw/.wwwxxxwww./.xxxwwwxxx.','coat');
	add('cake','pink','....r.../...rrr../.wwwwwww./waawwaaaaww/wawaaawaawa/wwwxwwwwxww/aaaxaaaaxaa/awpwwwwwpwa/aaaaaxxaaaa/.wwwwwwwww.','robe');
	add('donut','pink','.aaaaaaa./.awaarayaa./aaacaaaawaa/aaaaxxxaaaa/aaxaxtxaxaa/aaxaxxxaxaa/aapaaaaaapa/oaaacaaayao/.ooooooooo./..ttttttt..','hop');
	add('pepper','red','....gg.../...gf..../.ggaaagg./.alaaaaaa./alaaaaaaaa/alaxaaaaxa/aaaxaaaaxa/aaaaaaaaaa/.aaaxxxaa./..baaaaa.','tail');
	add('dumpling','white','..alala.../.aalalala./.ababalaba./aaaaaaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/aapaaaaaapa/waaaaxxxaaa/.aaaaaaaaa./..bbbbbbb..','hop');

	// Crew
	add('chef','red','ww.ww.ww/wwwwwwwwww/wwwwwwwwww/.ewewewew./.wwwwwwww./.ttttttttt./.tssxsssxst/.tssxsssxst/.tspttttpst/..sssssss..','coat');
	add('skater','pink','..aaaaaa./.alaaaaaa./.aaaawaaaa./.bbbbbbbaaa/.nnnnnnntt./.nttshhhtth/.nhhxhhhxhh/.nhhxhhhxhh/..hhhhhph..','belt');
	add('dj','purple','.nnnnnnn./.nnttnnnn./bnnnnnnnnnb/antthhhthna/laaxxxxxxxa/laaxcxxxcxa/abaxcxxxcaa/.bhhhhhhhb./..hhhwwhh..','belt');
	add('detective','brown','..aa.aaa./..aaaaaaa./.aabbbbba./.aaxxxxxa./aaaaaaaaaaaa/.btttttttb./.thhxhhhxht/.thhxhhhxht/.bhhhhhhhab/..baaaaabb.','robe');
	add('boxer','red','..nnnnn../.nttttnnt./ntttntntntn/aaawwwaaaaa/.nhhhhhhhhn/.nhhxhhhxhn/.nhhxhhhxhn/.nhhhhhhrhn/..hhhwwhh..','gloves');
	add('cowboy','brown','..aaaaaa../..alaaaaa./..aaaaaaa./a.bbbybbb.a/aaaaaaaaaaa/.ntthhhhtt./.nhhxhhhxhn/.nhhxhhhxhn/.nhhtttthhn/..nhhhhhn..','belt');
	add('diver','gold','.aaaaaaa./.alaaaaaaa./.aaeeeeeaa./aaecucccuea/ayewucccuey/aaecucccuea/aaeuuuuuuea/.aaeeeeeaa./.aaadddaaa./..aaaaaaa..','armor');
	add('racer','red','..aaawaa./.alaaaawaa./alaaaaawaaa/aaaaxxxxxxx/aaaxccuxxxx/ayaxcuxxxxx/aaaxuxxxxxx/baaaxxxxxxx/.baaaaawaa./..bbbbbbb..','armor');

	// Garden
	add('bee','gold','b.....b/.b...b./.aaaaaaa./.alaaaaaaa./baaaaaaaaab/xaaxaaaaxaa/xaaxaaaaxaa/bapaaaaaapa/.baaaxxxaa.','wings');
	add('owl','brown','a.........a/aaa.....aaa/.aaaaaaaaa./aalawawalaa/awwwwaawwww/awxxwaawxxw/awxxwyywxxw/.awwwywwwa./..aawwwaa..','wings');
	add('cactus','green','...pp.../..pyp.../..aaaaa../.alaalaa./aalaalaala/aaaxaaaaxa/aaaxaaaaxa/alaalaalaa/aaapxxxapa/.baaaaaab.','pot');
	add('sprout','lime','gg.....gg/fggg.gggf/..fgfgf../....f..../.aaaaaaa./alaaaaaaaaa/aaaxaaaaxaa/aaaxaaaaxaa/aapaaaaaapa/.aawwxxwwa.','pot');
	add('snail','orange','ww....ww/wx....wx/aa....aa/.a....a./..aaaaaa../.alaaaaaa./oaaaaaaaaao/oappaaaappa/ooaaaxxxaaa/.ooaaaaaaa.','tail');
	add('acorn','brown','....ff../...ff.../.ttttttt./.tnntntntt./ttttttttttt/.aalaaaaaa./.aaxaaaaxa./.aaxaaaaxa./.aapaaaapa./..baaaaab..','hop');
	add('flower','pink','..aa.aa../.alaaaala./aaayyyyyaaa/aayyyyyyyaa/ayyyxyyyxya/aayyxyyyxya/aapyyyyypaa/.aayyyyyaa./.aalaaaala./..aa.aa..','pot');
	add('moth','white','t.......t/.t.....t./.aaaaaaa./.alaaaaaaa./aaaaawaaaaa/aaxxaaaaxxa/aaxcaaaaxca/aaaxaaaaxaa/.aapaaaapa./..aawwwaa..','wings');

	var bodies = {
		coat:'aaaaaaa/bbawwabb/baaaaab/bbbybbb', belt:'aaaaaaa/bbayabb/xxxxxxx/bbbybbb',
		robe:'bbbybbb/baalaab/baaaaaab/bbayyaabb', armor:'eeeyeee/daawaad/dabbbad/eedddee',
		bear:'aaaaaaa/xaawwaax/xawwwax/.bwwwb.', wings:'aaayaaa/baalaab/baaaaab/.bbbbb.',
		hop:'aaaaaaa/bawwwab/.bwwwb.', tail:'aaaaaaa/bayyyab/.awwwa./.bwwwb.',
		gloves:'aahhhaa/hhhhhh/aaaaaa/bbbybbb', pot:'fffffff/ftttttf/toooot/.tttt.',
		hover:'aaaaaaa/baayaab/.bbbbb.', float:'aaaaaaaaa/baaaaaaab/bbaaabaab/ba..bb..b',
		tentacles:'aaaaaaaaa/baaaaaaab', claws:'aaaaaaa/bbaaabb'
	};
	var size = 32, feet = 30;
	function raster(sprite, color, hat, frame) {
		var canvas = document.createElement('canvas'), pixels = [], p = Object.assign({}, ink);
		var shades = colors[color] || colors[sprite.color], ctx = canvas.getContext('2d');
		var kind = sprite.body, step = frame === 'step', jump = frame === 'jump', hands = jump || frame === 'cheer';
		var hover = kind === 'hover' || kind === 'float', bob = step ? 1 : 0;
		var rows = sprite.url ? [] : bodies[kind].split('/'), base = feet - (hover ? 0 : 3) - rows.length + bob;
		var top = sprite.url ? feet : base - sprite.head.length, x, y, key;
		p.a = shades[0]; p.b = shades[1]; p.l = shades[2];
		canvas.width = canvas.height = size;
		// Draw the moving parts on one pixel grid before outlining the silhouette.
		function stamp(pattern, cx, start) {
			if (typeof pattern === 'string') pattern = pattern.split('/');
			pattern.forEach(function (row, i) {
				var left = cx - Math.floor(row.length / 2);
				for (var j = 0; j < row.length; j++) if (row[j] !== '.') pixels[(start + i) * size + left + j] = row[j];
			});
		}
		if (kind === 'tail') stamp(step ? 'ww./wa./aa./baa/.bbb' : 'w../wa./aa./.ba/..bb', 8, base - (step ? 2 : 1));
		if (kind === 'wings') {
			stamp(step ? 'aaa/ala/baa/.bb' : 'aa./ala./alaab/.baab/..bbb', 9, base - (step ? 1 : 4));
			stamp(step ? 'aaa/ala/aab/bb.' : '.aa/.ala/baala/baab./bbb..', 23, base - (step ? 1 : 4));
		}
		if (sprite.url) {
			var index = frame === 'idle' ? 0 : step ? 1 : 2;
			var w = sprite.img.naturalWidth / sprite.frames, h = sprite.img.naturalHeight, k = 20 / Math.max(w,h);
			top -= Math.max(1,Math.round(h*k));
			ctx.imageSmoothingEnabled = false;
			ctx.drawImage(sprite.img,Math.min(index,sprite.frames-1)*w,0,w,h,Math.round(16-w*k/2),top,Math.max(1,Math.round(w*k)),feet-top);
		} else if (kind === 'tentacles' || kind === 'claws') {
			stamp(step ? 'a.aa.aa.a/.ab.a.ba./b..b.b..b' : 'a.aa.aa.a/a.aa.aa.a/bb.b.b.bb',16,feet-3);
		} else if (!hover) {
			stamp('bb/dd/ddd', step || jump ? 12 : 14, feet - 3 - (jump ? 1 : 0));
			stamp('bb/ee/eee', step || jump ? 20 : 18, feet - 3 - (jump || step ? 1 : 0));
		}
		stamp(rows,16,base);
		if (sprite.head) stamp(sprite.head,16,top);
		if (hat && hats[hat]) {
			var accessory = hats[hat].split('/');
			top -= accessory.length + (hat === 'halo' ? 2 : 0);
			stamp(accessory,16,top);
		}
		if (!sprite.url && kind !== 'tentacles' && kind !== 'float') {
			var fist = kind === 'claws' ? 'a.a/aaa/bab' : kind === 'gloves' ? 'rr/rp/rr' : 'll/aa';
			function arm(side, high) {
				var reach = high ? 7 : 5;
				stamp(high ? 'bb/ab' : 'ab/ab',16 + side * (reach - 1),base + (high ? -1 : 1));
				stamp(fist,16 + side * reach,base + (high ? -3 : 2));
			}
			arm(-1, hands || step);
			arm(1, hands || frame === 'wave');
		}
		ctx.fillStyle = ink.x;
		for (key in pixels) {
			x = key % size; y = Math.floor(key / size);
			ctx.fillRect(x-1,y,3,1); ctx.fillRect(x,y-1,1,3);
		}
		for (key in pixels) {
			ctx.fillStyle = p[pixels[key]];
			ctx.fillRect(key % size,Math.floor(key / size),1,1);
		}
		return { canvas:canvas, height:feet - top + 1 };
	}

	// Optional host-provided images. Only the overlay URL selects the file, never chat.
	// A strip consists of one, two or three equal cells (stand, step, cheer).
	function loadPack(url, done) {
		var base;
		try { base = new URL(url); } catch (_) { return done(0); }
		if (base.protocol !== 'https:') return done(0);
		fetch(base.href, { credentials:'omit', referrerPolicy:'no-referrer' }).then(function (r) {
			if (!r.ok) throw Error();
			return r.json();
		}).then(function (items) {
			var count = 0;
			if (Array.isArray(items)) items.slice(0,256).forEach(function (entry) {
				if (!entry || typeof entry.name !== 'string' || typeof entry.image !== 'string') return;
				var name = entry.name.toLowerCase(), src;
				if (!/^[a-z][a-z0-9_-]{0,19}$/.test(name) || cast[name] || colors[name] || name === 'random') return;
				try { src = new URL(entry.image,base); } catch (_) { return; }
				if (src.protocol !== 'https:') return;
				cast[name] = { name:name, color:'teal', url:src.href, frames:entry.frames === 3 ? 3 : entry.frames === 2 ? 2 : 1 };
				count++;
			});
			done(count);
		}, function () { done(0); });
	}
	function picture(sprite, color, hat, frame) {
		if (!sprite.url) return raster(sprite,color,hat,frame);
		if (!sprite.img) {
			sprite.img = new Image();
			sprite.img.referrerPolicy = 'no-referrer';
			sprite.img.src = sprite.url;
		}
		if (!sprite.img.naturalWidth) return raster(cast.robot,color,hat,frame);
		return raster(sprite,color,hat,frame);
	}
	window.SSNPalArt = { cast:cast, colors:colors, hats:hats, picture:picture, loadPack:loadPack, feet:feet, size:size };
})();
