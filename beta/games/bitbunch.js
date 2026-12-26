/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// 8-Bit Bunch: everyone who chats becomes a small pixel character from an 8-bit game that never existed, walking along
// the bottom of the stream with their name overhead. There are knights and wizards, bats and slimes, a crab, a golem, a
// witch on a broom: every one its own shape, and a newcomer gets a kind nobody on the street has yet. Chatting earns
// coins. Characters shoot each other, power up to double size, warp, and line up behind a leader; a coin dropped on
// the street is run for by whoever is nearest. !char picks a character ("!char blue wizard").
// crowd-kit.js keeps the crowd; this file holds the pixel art and adds the tricks.
(function () {
	'use strict';
	var K = window.SSNArcade, PI = 3.1416, PX = 4.3;
	// PIX is how many screen pixels one art pixel covers, a whole number so the art stays sharp; U is that in units.
	var PIX = 4, U = PX;
	var looks = Object.create(null), older = Object.create(null), kept = 0, WORDS = Object.create(null);
	var pops = [], drops = [], shots = [], bits = [], chests = [], nextDrop = 6, sweep = 0;
	var fired = 0, hits = 0, warps = 0, powers = 0, earned = 0, made = 0;

	// ---- Colours. A letter in the art is one of these, or a, b and l: the chatter's own colour, its shade and its light. ----
	var FIXED = { o: '#1a1c2c', w: '#ffffff', s: '#f6c9a0', y: '#ffcd3c', r: '#e43b44', g: '#4fb85a', n: '#8a5a3c', h: '#4a2f20', e: '#c3ccd9', d: '#6f7c92', p: '#ff8fb0', u: '#4d9be6', v: '#a86be0' };
	var PALS = [['red', '#e43b44', '#9e2835', '#ff8a8a'], ['orange', '#f77622', '#b8501c', '#ffb469'], ['yellow', '#fbd13d', '#c8901a', '#fff1a8'], ['green', '#63c74d', '#3a8a48', '#b4ee8a'], ['teal', '#2fc4b0', '#1c7d78', '#9cf0de'],
		['blue', '#4d9be6', '#2f5fb0', '#a6d4ff'], ['indigo', '#6f7dea', '#4347b0', '#b7c0ff'], ['purple', '#a86be0', '#6c3da8', '#d9b8ff'], ['pink', '#f77fb5', '#b84a80', '#ffc2dd'], ['brown', '#b9774f', '#74452f', '#e8b08a'],
		['grey', '#aab7c9', '#6f7c92', '#e3e9f2'], ['white', '#f4f4f4', '#aab7c9', '#ffffff'], ['black', '#5a6988', '#33405e', '#94a3c4']];

	// ---- The cast. Each is drawn facing right, top row first, feet on the last row: rows is standing, alt the rows
	// that change for the second frame (the other step, a squashed landing, the other wing beat), act the rows that
	// change for an action. move is how it gets about: walk, hop, fly or slide. ----
	var SPRITES = [
		{ id: 'knight', move: 'walk', words: 'knight paladin',
			rows: ['.......rr.......', '......orrro.....', '....oooorroo....', '...oeeeeeeedo...', '..oeeeeeeeeedo..', '..oeeoooooooodo.', '..oeeowwowwoodo.', '..oeeeeeeeeeedo.', '...oeeeeeeeedo..', '....oooooooooe..', '...oaalaaaaboeo.', '..oeoaaayaabseo.', '..oeoaaaaaaboeo.', '...ooabbbbbo.o..', '....oddo.oddo...', '....oooo.oooo...'],
			alt: { at: 13, rows: ['...ooabbbbbo.o..', '...oddo...oddo..', '...oooo...oooo..'] },
			act: { at: 9, rows: ['....ooooooooo.e.', '...oaalaaaaboeo.', '..oeoaaayaabseo.', '..oeoaaaaaabooo.', '...ooabbbbbo....', '....oddo.oddo...', '....oooo.oooo...'] } },
		{ id: 'slime', move: 'hop', words: 'slime blob jelly',
			rows: ['.....oooo.....', '...ooallaoo...', '..oalaaaaaao..', '.oalaaaaaaaao.', '.oaaowoaowoao.', 'oaaaowoaowoaao', 'oaaaaaaaaaaaao', 'oaaaaaooaaaaao', 'obaaaaaaaaaabo', '.obbbbbbbbbbo.', '..oooooooooo..'],
			alt: { at: 0, rows: ['..............', '....oooooo....', '..ooallaaaoo..', '.oalaaaaaaaao.', 'oalaaaaaaaaaao', 'oaaaowoaowoaao', 'oaaaowoaowoaao', 'oaaaaaooaaaaao', 'obaaaaaaaaaabo', 'obbbbbbbbbbbbo', '.oooooooooooo.'] } },
		{ id: 'wizard', move: 'walk', words: 'wizard mage sorcerer',
			rows: ['.......ooo...........', '......oaaao..........', '......oobaao.........', '........obaao........', '........obaao....ooo.', '.......obaalao..ouwuo', '.......obaaaao..ouuuo', '......obaaaaaao..ono.', '.....ooyyyyyyyoo.ono.', '....obaaaaaaaaaaoono.', '.....oowssssssoo.ono.', '......owssososo..ono.', '......owwwwwwsoooono.', '.....oaawwwwwwaaasno.', '.....oaaowwwwoaaoono.', '.....oaaaowwoaaaoono.', '.....oaaaaooaaaaoono.', '....obbaaaaaaaaboono.', '.....ooooooooooo.ono.', '......onno.onno..ono.', '......oooo.oooo..ooo.'],
			alt: { at: 18, rows: ['.....ooooooooooo.ono.', '.....onno...onno.ono.', '.....oooo...oooo.ooo.'] },
			act: { at: 0, rows: ['.......ooo.....y.ooo.', '......oaaao.....oywyo', '......oobaao...yoyyyo', '........obaao....ono.', '........obaao....ono.', '.......obaalao...ono.', '.......obaaaao...ono.', '......obaaaaaao..ono.', '.....ooyyyyyyyoo.ono.', '....obaaaaaaaaaaoono.', '.....oowssssssoooono.', '......owssososaaasno.', '......owwwwwwsaaoono.', '.....oaawwoowwooo.o..', '.....oaaowwwwoao.....', '.....oaaaowwoaao.....', '.....oaaaaooaaaao....', '....obbaaaaaaaabo....', '.....ooooooooooo.....', '......onno.onno......', '......oooo.oooo......'] } },
		{ id: 'ninja', move: 'walk', words: 'ninja shinobi',
			rows: ['.oo...ooooooo.....', 'obbo.oaaaaaaao....', '.ooboalaaaaaaao...', '...obbbbbbbbbbo...', '..oboaaaaaaaaao...', '.obooaaswoswoso...', 'obbooaassssssso...', '.oo.oaaaaaaaaao...', '.....obbbbbbbo....', '.....ooooooooo....', '....oaaaaaaaaao...', '....osoaaaaaoso...', '.....oobbbbboo....', '.....oaaaoaaao....', '.....oaao.oaao....', '.....oooo.oooo....'],
			alt: { at: 0, rows: ['......ooooooo.....', '.oo..oaaaaaaao....', 'obbooalaaaaaaao...', '.oobbbbbbbbbbbo...', '..oboaaaaaaaaao...', '..oboaaswoswoso...', '.obooaassssssso...', '.obooaaaaaaaaao...', '..o..obbbbbbbo....', '.....ooooooooo....', '....oaaaaaaaaao...', '....osoaaaaaoso...', '.....oobbbbboo....', '....oaaao.oaaao...', '....oaao...oaao...', '....oooo...oooo...'] },
			act: { at: 9, rows: ['.....oooooooooooeo', '..ooaaaaaaaaasoede', '.osaaaaaaaaooo.oeo', '..ooobbbbbbo......', '....oaaaooaaao....', '...oaao...oaaao...', '...oooo...ooooo...'] } },
		{ id: 'pirate', move: 'walk', words: 'pirate buccaneer captain',
			rows: ['....ooooooo.......', '.o.oaaaaaaao.o....', 'oaooaaawaaaooao...', 'oaaaaawwwaaaaao...', '.oyyyyyyyyyyyo..o.', '..ooooooooooo..oeo', '..ossossossso..oeo', '..osssooswoso.oeeo', '..osssoosssso.oeeo', '..ohhhhhhhhho.oeo.', '...ooooooooo..oeo.', '..oaaawwaaaaooyyyo', '.oaoaawwaaaaaaaso.', '.osohhhyhhhooooo..', '...obbbbbbbo......', '....ono.ohhho.....', '....ooo.ooooo.....'],
			alt: { at: 14, rows: ['...obbbbbbbo......', '...ono...ohhho....', '...ooo...ooooo....'] },
			act: { at: 0, rows: ['....ooooooo.....o.', '.o.oaaaaaaao.o.oeo', 'oaooaaawaaaooaooeo', 'oaaaaawwwaaaaaoeeo', '.oyyyyyyyyyyyooeeo', '..ooooooooooo.oeo.', '..ossossossso.oeo.', '..osssooswosooyyyo', '..osssoosssso.oso.', '..ohhhhoohhhooaao.', '...oooooooooooaao.', '..oaaawwaaaaaaaao.', '.oaoaawwaaaaoooo..', '.osohhhyhhho......'] } },
		{ id: 'viking', move: 'walk', words: 'viking norse raider',
			rows: ['....oo..........oo...', '...owo...oooo...owo..', '...owwoooeeeeooowwo..', '...owwoeeeeeeedowwo..', '....oooeeeeeeedooo...', '......oddddddddo.....', '......oswosswoso.....', '......oyyssssyyo.....', '.....oyyyyyyyyyoooo..', '.....oyyyyooyyyoaaao.', '....oaoyyyyyyyoaaeaao', '....oaaoyyoyyooaeeeao', '....osaoyyoyyooaaeaao', '......oaooaooaooaaao.', '......obbbbbbbo.ooo..', '......onno.onno......', '......oooo.oooo......'],
			alt: { at: 14, rows: ['......obbbbbbbo.ooo..', '.....onno...onno.....', '.....oooo...oooo.....'] },
			act: { at: 5, rows: ['......oddddddddoooo..', '......oswosswosoaaao.', '......oyysssssoaaeaao', '.....oyyyyyyyyoaeeeao', '.....oyyyoooyyoaaeaao', '....oaoyyoooyyyoaaao.', '....oaaoyyoyyoaaooo..', '....osaoyyoyyoaao....', '......oaooaooao......', '......obbbbbbbo......', '......onno.onno......', '......oooo.oooo......'] } },
		{ id: 'astronaut', move: 'walk', words: 'astronaut spaceman cosmonaut',
			rows: ['......oooooo....', '....oouuuuuuoo..', '...ouwwuuuuuuuo.', '..ouwuuuuuuuuuuo', '..ouuuussssssuuo', '..ouuussosssosuo', '..ouuussssssssuo', '..ouuuussssssuuo', '.ooouuuuuuuuuuo.', 'oeeeooeeeeeeoo..', 'oeeeoaaaaaaaao..', 'oeddoaaaaaaaaeo.', 'oeedoaaruaaaoo..', '.oooobbbbbbbo...', '....oaao.oaao...', '....oeeo.oeeo...', '....oooo.oooo...'],
			alt: { at: 14, rows: ['...oaao...oaao..', '...oeeo...oeeo..', '...oooo...oooo..'] },
			act: { at: 7, rows: ['..ouuuusssoosuuo', '.ooouuuuuuuuuuoo', 'oeeeooeeeeeeooeo', 'oeeeoaaaaaaaaao.', 'oeddoaaaaaaaoo..', 'oeedoaaruaaao...', '.oooobbbbbbbo...', '...oaao...oaao..', '...oeeo...oeeo..', '...oooo...oooo..'] } },
		{ id: 'robot', move: 'walk', words: 'robot bot droid android',
			rows: ['........oo........', '.......oyyo.......', '........oo........', '....oooooooooo....', '....oalaaaaaao....', '....oaoooooooo....', '....oaoyyoyyoo....', '....oaoooooooo....', '....oaaeoeoeao....', '....obbbbbbbbo....', '.oo.oooooooooo.oo.', 'oeeo.oaaaaaao.oeeo', '.oeddoaruaaaoddeo.', 'oeeo.obbbbbbo.oeeo', '.oo..oooooooo..oo.', '.....odo..odo.....', '....oeeo..oeeo....', '....oooo..oooo....'],
			alt: { at: 15, rows: ['....odo....odo....', '...oeeo....oeeo...', '...oooo....oooo...'] },
			act: { at: 3, rows: ['.oo.oooooooooo.oo.', 'oeeooalaaaaaaooeeo', '.oeooaoooooooooeo.', 'oeeooaoyyoyyoooeeo', '.oodoaoooooooodoo.', '..odoaaoooooaodo..', '..odobbbbbbbbodo..', '..odoooooooooodo..', '..oddoaaaaaaoddo..', '...oooaruaaaooo...', '.....obbbbbbo.....', '.....oooooooo.....'] } },
		{ id: 'cowboy', move: 'walk', words: 'cowboy sheriff rancher',
			rows: ['......ooo..ooo......', '.....oaaaooaaao.....', '.....oaaaaaaaao.....', 'oo...ohhhhhhhho...oo', 'oaoooaaaaaaaaaaoooao', '.oaaaaaaaaaaaaaaaao.', '..oooooooooooooooo..', '.....osssssssso.....', '.....osssossoso.....', '.....osssssssso.....', '....oorrrrrrrroo....', '...oaaorrrrrroaao...', '...oaaaaorroaaaao...', '...osohhhyyhhhoso...', '.....obbboobbbo.....', '....ohhho..ohhho....', '....ooooo..ooooo....'],
			alt: { at: 14, rows: ['.....obbboobbbo.....', '...ohhho....ohhho...', '...ooooo....ooooo...'] },
			act: { at: 7, rows: ['.....ossssssssooso..', '.....osssossosoaao..', '.....ossssoossoaao..', '....oorrrrrrrroaao..', '...oaaorrrrrroaaao..', '...oaaaaorroaaaoo...', '...osohhhyyhhho.....', '....obbbo..obbbo....', '...ohhho....ohhho...', '...ooooo....ooooo...'] } },
		{ id: 'queen', move: 'walk', words: 'queen princess royal',
			rows: ['...oo..oo..oo...', '..oyyooyyooyyo..', '..oyryyuuyyryo..', '..ohhhhhhhhhho..', '..ohhhssssssso..', '..ohhsssossoso..', '..ohhsssssrsso..', '.oohhosssssoo...', '.ohhhoaayaaao...', '.ohhoaaaaaaaao..', '..ooosabbbbaso..', '...oaaaaaaaao...', '..oaaaaaaaaaao..', '..oalaaaaaaabo..', '.oaalaaaaaaabo..', '.oalaaaaaaaaabo.', 'obbbbbbbbbbbbbo.', '.ooooooooooooo..'],
			alt: { at: 14, rows: ['..oaalaaaaaaabo.', '.oalaaaaaaaaabo.', '.obbbbbbbbbbbbbo', '..ooooooooooooo.'] },
			act: { at: 5, rows: ['..ohhsssossosoo.', '..ohhssssoossoso', '.oohhosssssoooao', '.ohhhoaayaaaoaao', '.ohhoaaaaaaaaao.', '..ooosabbbbaoo..'] } },
		{ id: 'archer', move: 'walk', words: 'archer ranger bowman hunter',
			rows: ['..oo..............', '.oaaoo............', '..obaaooooo.......', '...obaaaaaaaoo....', '...obaaaaaaaaoo...', '.o.obaassssssono..', 'owoobassossosoeno.', 'owrobasssssssoe.no', 'onnobaassssso.e.no', 'onnoaaaaaaaaoooono', 'onnoaaaaaaaaaassno', 'onnoaaaaaaaaoooono', '.ooonnnnynnno.e.no', '...obbbbbbbbo.e.no', '....obbo.obbo.eno.', '....onno.onnoono..', '....oooo.oooo.o...'],
			alt: { at: 14, rows: ['...obbo...obboeno.', '...onno...onnono..', '...oooo...ooooo...'] },
			act: { at: 8, rows: ['onnobaasssssoe..no', 'onnoaaaaaaaaoeoono', 'onnoaaaaaaaasnnsne', 'onnoaaaaaaaaoeoono', '.ooonnnnynnnoe..no'] } },
		{ id: 'miner', move: 'walk', words: 'miner digger prospector',
			rows: ['........ooooo.......', '......ooaaaaaoo.o...', '.....oalaaaaaaaoyo..', '.....oaaaaaaaaaoyo..', '....obbbbbbbbbbbo...', '.....ossssssssso....', '.oo..ossssossoso....', 'oeeo.ossssssssso....', 'oeoooooooooooooo....', 'oennnoaaaaaaaasno...', 'oeooooabbbbbbaoo....', 'oeeo.osbbbbbbao.....', '.oo..obbbbbbbbo.....', '.....obbboobbbo.....', '.....ohhhoohhho.....', '.....oooooooooo.....'],
			alt: { at: 13, rows: ['.....obbboobbbo.....', '....ohhho..ohhho....', '....ooooo..ooooo....'] },
			act: { at: 0, rows: ['..ooo...ooooo.......', '.oeeeoooaaaaaoo.o...', 'oeonooalaaaaaaaoyo..', '.oonooaaaaaaaaaoyo..', '..onobbbbbbbbbbbo...', '..onoossssssssso....', '..onoossssossoso....', '..osoosssssoosso....', '..oaoooooooooooo....', '..oaaaaaaaaaaaao....', '...oooabbbbbbaso....', '.....oabbbbbbaoo....', '.....obbbbbbbbo.....'] } },
		{ id: 'jester', move: 'walk', words: 'jester clown fool joker',
			rows: ['..ooo........ooo..', '.oaaaoo....oobbbo.', 'oaaoaaaooooobbobbo', 'oyo.oaaaabbbbo.oyo', '.o..oaaaabbbbo..o.', '...ooaaaabbbboo...', '...osssssssssso...', '...ossswosswoso...', '...ossssoooosso...', '..oooooooooooooo..', '.oyyyyyyyyyyyyyyo.', '.oyyoyyoyyoyyoyyo.', '..oo.ooaooboo.oo..', '....osaaabbbso....', '.....oaaabbbo.....', '.....obbo.oaaooo..', '.....onno.onnnnyo.', '.....oooo.oooooo..'],
			alt: { at: 15, rows: ['....obbo...oaaooo.', '....onno...onnnnyo', '....oooo...oooooo.'] },
			act: { at: 6, rows: ['.o.osssssssssso.o.', 'osoossswosswosooso', 'oaoosssooooossoobo', 'oaoooooooooooooobo', '.oyyyyyyyyyyyyyyo.', '.oyyoyyoyyoyyoyyo.', '..oo.ooaooboo.oo..', '....ooaaabbboo....', '.....oaaabbbo.....', '....obbo...oaaooo.', '....onno...onnnnyo', '....oooo...oooooo.'] } },
		{ id: 'samurai', move: 'walk', words: 'samurai ronin shogun',
			rows: ['........oo........', '.......oyyo.......', '......oyyyyo......', '.....ooyyyyoo.....', '....oaaayyaaao....', '...oaaaaaaaaaao...', '.oobbbbbbbbbbbboo.', 'oaaoossssssssooaao', 'oaaooswosswosooaao', '.oo.oddddddddo.oo.', '....oooooooooo....', '..oaaoaaaaaaoaao..', '..obboayyyyaobbo..', '..ooosaaaaaasyo...', '.ohhobbbbbbbboeo..', 'ohho.ohho.ohhooeo.', '.oo..oooo.oooo.oeo'],
			alt: { at: 14, rows: ['.ohhobbbbbbbboeo..', 'ohhoohho...ohhoeo.', '.oo.oooo...oooooeo'] },
			act: { at: 0, rows: ['........oo......o.', '.......oyyo....oeo', '......oyyyyo...oeo', '.....ooyyyyoo..oeo', '....oaaayyaaao.oeo', '...oaaaaaaaaaaooeo', '.oobbbbbbbbbbbboeo', 'oaaoossssssssoaoeo', 'oaaooswosswosoaoeo', '.oo.oddddddddoyyyo', '....ooooooooooosso', '..oaaoaaaaaaoaaaao', '..obboayyyyaaaaoo.', '..ooosaaaaaaooo...', '.ohhobbbbbbbbo....', 'ohho.ohho.ohho....', '.oo..oooo.oooo....'] } },
		{ id: 'chef', move: 'walk', words: 'chef cook baker',
			rows: ['......ooo.ooo.ooo.......', '.....owwwowwwowwwo......', '.....owwwwwwwwwwwo......', '.....owwwwwwwwwwwo......', '.....oewwwwwwwwweo......', '......ooewwwwwweoo......', '.......owewwewweo.......', '.......owewwewweo.......', '......oooooooooooo......', '......osssssssssso......', '......ossswosswoso......', '......ossssssoosso......', '.......oooooooooo...ooo.', '......oaaawwwwaaaoooeeeo', '......oaaawwwwaaaashdddo', '......osaawwwwaaooooooo.', '......oobbwwwwbbo.......', '.......obbo..obbo.......', '.......ohho..ohho.......', '.......oooo..oooo.......'],
			alt: { at: 17, rows: ['......obbo....obbo......', '......ohho....ohho......', '......oooo....oooo......'] },
			act: { at: 6, rows: ['.......owewwewweo...ooo.', '.......owewwewweo..oyyyo', '......oooooooooooo..ooo.', '......osssssssssso......', '......ossswosswoso..ooo.', '......osssssooosso.oeeeo', '.......oooooooooooshdddo', '......oaaawwwwaaaaooooo.', '......oaaawwwwaaaoo.....', '......osaawwwwaao.......'] } },
		{ id: 'vampire', move: 'walk', words: 'vampire dracula count',
			rows: ['.......ooooooo.......', '......ohhhhhhho......', '.o...ohhhhhhhhho...o.', 'oao..ohwwwhwwwho..oao', 'oaao.owwwwwwwwwo.oaao', '.oaaoowwrowwrowooaao.', '.obaaowwwwwwwwwoaabo.', '..obaowwwrrrrwwoabo..', '..oaaaowwwwwwwoaaao..', '..oaaaaoooooooaaaao..', '..oaaabddwrwddbaaao..', '..oaaabddwwwddbaaao..', '.oaaaabdddydddbaaaao.', '.oaaaabdddddddbaaaao.', 'oaaaaaboddoddobaaaaao', 'oaaoaabohhohhobaaoaao', '.oo.ooooooooooooo.oo.'],
			alt: { at: 14, rows: ['oaaaaaoddoboddoaaaaao', 'oaaoaaohhobohhoaaoaao', '.oo.ooooooooooooo.oo.'] },
			act: { at: 7, rows: ['..obaowwwoooowwoabo..', 'oooaaaowwwwwwwoaaaooo', 'osaaaaaoooooooaaaaaso', 'oaabbbaddwrwddabbbaao', 'oabbbbbddwwwddbbbbbao', 'oabbbbbdddydddbbbbbao', 'oaobbbodddddddobbboao', '.o.obo.oddoddo.obo.o.', '....o..ohhohho..o....', '.......ooooooo.......'] } },
		{ id: 'diver', move: 'walk', words: 'diver scuba deepsea',
			rows: ['oo....oooo......', 'odo.oooyyooo....', '.odoalaaaaaao...', '..oalaayyyyaao..', '.ooaaaywuuuyaoo.', 'oyoaaayuouoyaoyo', 'oyoaaayuuuuyaoyo', '.ooaaaayyyyaaoo.', '...oaaaaaaaao...', '..oyyyyyyyyyyo..', '.oyyyoyyyyoyyyo.', '.oaaoaaaaaaoaao.', '.oeeoaddddaoeeo.', '..ooobbbbbbooo..', '....oddooddo....', '..oddddooddddo..', '..oooooooooooo..'],
			alt: { at: 14, rows: ['...oddo..oddo...', '.oddddo..oddddo.', '.oooooo..oooooo.'] },
			act: { at: 0, rows: ['oo....oooo...oo.', 'odo.oooyyoooouuo', '.odoalaaaaaaooo.', '..oalaayyyyaao..', '.ooaaaywuuuyaoo.', 'oyoaaayuouoyaoyo', 'oyoaaayuuuuyaoyo', '.ooaaaayyyyaaoo.', 'oo.oaaaaaaaao.oo', 'oeoyyyyyyyyyyoeo', 'oayyyoyyyyoyyyao', '.ooooaaaaaaoooo.', '....oaddddao....', '....obbbbbbo....'] } },
		{ id: 'witch', move: 'fly', words: 'witch hag sorceress',
			rows: ['.........ooo.........', '........oaaoo........', '.........oaaao.......', '........obaaaaao.....', '...oooooyyyyyyyooooo.', '..obaaaaaaaaaaaaaaaao', '...oooooogggggggoooo.', '........ohhggwogoo...', '........ohhgggggggo..', '........ohhggoogoo...', '.oooooooooooooooo....', 'oaaaaaaabaaaaaao.....', '.oooaaaabaaaaaaoo....', '....ooaabaaaaaaago...', 'ooooooooobbbbbbooooo.', 'oyyyrnnnnnnnnnnnnnnno', 'oyyyooooooohhhoooooo.', '.ooo.......ooo.......'],
			alt: { at: 10, rows: ['........ooooooooo....', '.....ooabaaaaaao.....', '..oooaaabaaaaaaoo....', 'ooaaaaaabaaaaaaago...'] },
			act: { at: 9, rows: ['........ohhgooogoo...', '.ooooooooooooooooo.y.', 'oaaaaaaabaaaaaaoogyyy', '.oooaaaabaaaaaaaao.y.', '....ooaabaaaaaaooo...'] } },
		{ id: 'ghost', move: 'fly', words: 'ghost spook phantom',
			rows: ['....oooooo....', '...oaaaaaao...', '..oalaaaaaao..', '..oalaaaaaao..', '..oaaaoaaoao..', '..oaaaoaaoao..', '.ooaaaaaaaaoo.', 'oaaaaaaooaaaao', 'oaaoaaaaaaoaao', '.oooaaaaaaooo.', '...obaaaaaao..', '...obbaaaaao..', '..oobbbaaaao..', '.obbbbbbaao...', 'obboooooooo...', '.oo...........'],
			alt: { at: 6, rows: ['..oaaaaaaaao..', '.ooaaaaooaaoo.', 'oaaaaaaaaaaaao', 'oaaoaaaaaaoaao', '.oooaaaaaaooo.', '...obbaaaaao..', '.o.obbbaaaao..', 'oboobbbbaaao..', 'obbbbbooooo...', '.ooooo........'] },
			act: { at: 0, rows: ['....oooooo....', '.o.oaaaaaao.o.', 'oaoalaaaaaaoao', 'oaoaaooaooaoao', 'oaoaaooaooaoao', 'oaaaaaaaaaaaao', '.oaaaaooooaao.', '..oaaaooooao..', '..oaaaooooao..', '..oaaaaaaaao..', '...obaaaaaao..', '...obbaaaaao..', '..oobbbaaaao..', '.obbbbbbaao...', 'obboooooooo...', '.oo...........'] } },
		{ id: 'skeleton', move: 'walk', words: 'skeleton bones skull',
			rows: ['...oooooooo...', '..oaaaaaaaao..', '.oalaaaaaaaao.', '.oaaaooaaooao.', '.oaaaooaaooao.', '..oaaaaaoaao..', '..ooaoaoaoao..', '..ooooooooooo.', '.oaaaaaaaaaaao', '.oaoooaaaoooao', '.oao.ooaoo.oao', '.oao.oaaao.oao', '.oao.ooaoo.oao', '.ooo.oaaao.ooo', '....oaoooao...', '...oao...oao..', '...oaao..oaao.', '...oooo..oooo.'],
			alt: { at: 14, rows: ['....oaoooao...', '....oao.oao...', '....oaaooaao..', '....oooooooo..'] },
			act: { at: 5, rows: ['oaoaaaaaoaaoao', 'oaooaoaoaoaoao', 'oaooooooooooao', 'oaaaaaaaaaaaao', '.oooooaaaoooo.', '.....ooaoo....', '.....oaaao....', '.....ooaoo....', '.....oaaao....'] } },
		{ id: 'bat', move: 'fly', words: 'bat',
			rows: ['......oo...oo......', '.oo..oaao.oaao..oo.', 'oaao.oabooobao.oaao', 'oaaaooaaaaaaaooaaao', 'obaaaoaawawaaoaaabo', 'obbaaaaaoaoaaaaabbo', 'obobbaoaaaaaoabbobo', '.o.obo.oaaao.obo.o.', '....o..oabao..o....', '........ooo........'],
			alt: { at: 0, rows: ['......oo...oo......', '.....oaao.oaao.....', '.....oabooobao.....', '..ooooaaaaaaaoooo..', '.oaaaoaawawaaoaaao.', 'oaabaaaaoaoaaaabaao', 'oabbbaoaaaaaoabbbao', 'oabobo.oaaao.obobao', 'oao.o..oabao..o.oao', '.o......ooo......o.'] },
			act: { at: 0, rows: ['oo....oo...oo....oo', 'oao..oaao.oaao..oao', 'oaao.oabooobao.oaao', 'oaaaooaaaaaaaooaaao', 'obaaaoaawawaaoaaabo', 'obbaaaaaoaoaaaaabbo', 'obobbaoaoooaoabbobo', '.o.obo.owrwo.obo.o.', '....o..oaaao..o....', '........ooo........'] } },
		{ id: 'frog', move: 'hop', words: 'frog toad',
			rows: ['..........oooo..', '.........oawoao.', '..oo....oaawoaao', '.oaaoooooaaaaaao', 'oaaaaaaaaaaaaaao', 'oabaaaaaaaoooooo', 'oabbaaaaallllo..', 'oaabbaaoallloo..', '.oaabboooaaoo...', 'ooaaaaaoooaaoo..', 'oooooooo.ooooo..'],
			alt: { at: 0, rows: ['................', '................', '...........oooo.', '.ooo......oawoao', 'oaaaoooooaaawoao', 'oaaaaaaaaaaaaaao', 'oabaaaaaaaoooooo', 'oabbaaaaallllloo', 'oaabbaoooaalloo.', 'oaaaaaaoooaaaoo.', 'oooooooo.oooooo.'] },
			act: { at: 0, rows: ['........oooo....', '.......oawoao...', '..oo..oaawoaao..', '.oaaoooaaaaaaao.', 'oaaaaaaaaoooooo.', 'oabaaaaaoopppppp', 'oabbaaaaoooooopp', 'oaabbaaoalllo...'] } },
		{ id: 'cat', move: 'walk', words: 'cat kitty kitten',
			rows: ['.ooo.....o....o..', 'oaaao...oao..oao.', 'oao.o...oaaooaao.', 'oao.....oaaaaaaao', 'oao.....oawoawoao', 'oaao....oaaaapaao', '.oaaoooooaaaaaao.', '.oaaaaaaaaaaooo..', '.oaaaaaaaaaao....', '.oabaaaaaabao....', '.oao.oaooao.oao..', '.oao.oaooao.oao..', '.ooo.oooooo.ooo..'],
			alt: { at: 10, rows: ['..oaoao..oaoao...', '..oaoao..oaoao...', '..ooooo..ooooo...'] },
			act: { at: 2, rows: ['oaaao...oaaooaao.', 'oaaaoooooaaaaaaao', 'oaaaaaaaoawoawoao', '.oaaaaaaoaaaapaao', '.oaaaaaaaaaaaroo.', '.oaaaaaaaaaaooo..', '.oaaaoooooaao....', '.oaao....oaao....', '.oaoao...oaoao...', '.oaoao...oaoao...', '.ooooo...ooooo...'] } },
		{ id: 'penguin', move: 'walk', words: 'penguin',
			rows: ['.....ooooo.....', '....oaaaaao....', '...oaaaaaaao...', '...oaaaawoao...', '...oaaaaaayyo..', '...oaawwwwoo...', '...oawwwwwwo...', '..ooawwwwwwoo..', '.oaoawwwwwwoao.', '.oaoawwwwwwoao.', '.oaoawwwwwwoao.', '..ooawwwwwwoo..', '...oaawwwwao...', '...oobaaaboo...', '...oyyyoyyyo...', '...ooooooooo...'],
			alt: { at: 13, rows: ['..oyyyoaaboo...', '..ooooooyyyo...', '.......ooooo...'] },
			act: { at: 3, rows: ['...oaaaawoyyo..', '...oaaaaaaroo..', '...oaawwwwyyo..', 'oo.oawwwwwwo.oo', 'oaooawwwwwwooao', '.oaoawwwwwwoao.', '..ooawwwwwwoo..', '...oawwwwwwo...', '...oawwwwwwo...'] } },
		{ id: 'dragon', move: 'walk', words: 'dragon drake wyrm',
			rows: ['.......oo..........', '.......oyoooo......', '........oyaaaoo....', '..oo....oaawoaaoo..', '.obbo...oaaaaaaao..', 'obbbbo..oaaaaaoao..', 'obbobboooaaaooooo..', '.oo.oo.oaaaayyo....', '......ooaaaayyyo...', '.....oaaaaaayyyoo..', '....oaaaaaaayyyaao.', '.oo.oaaaaaaayyyooo.', 'oaaooaaaaaaayyyo...', 'oaaaoobaaaaaayyo...', '.oaaaaaoaaooaaoo...', '..ooooooaaaoaaao...', '.......ooooooooo...'],
			alt: { at: 14, rows: ['.oaaaaaoaaoaaooo...', '..ooooooaaoaaao....', '.......oooooooo....'] },
			act: { at: 3, rows: ['..oo....oaawoaaoo.r', '.obbo...oaaaaaaaorr', 'obbbbo..oaaaaoooyyr', 'obbobboooaaaaaaoyrr', '.oo.oo.oaaaayyooor.'] } },
		{ id: 'crab', move: 'walk', words: 'crab',
			rows: ['.......ooo.ooo.......', '.oo.o..owo.owo..o.oo.', 'oaaoo..owo.owo..ooaao', 'oaaoao.oao.oao.oaoaao', 'oaaaaoooaoooaoooaaaao', 'oaaaaoaaaaaaaaaoaaaao', '.oooooaaaaaaaaaooooo.', '...ooobaaaaaaabooo...', '..oaoaobbbbbbboaoao..', '.oaoooaoooooooaoooao.', '.oo..oo.......oo..oo.'],
			alt: { at: 8, rows: ['.ooaoaobbbbbbboaoaoo.', 'oaoo.oaoooooooao.ooao', 'oo...oo.......oo...oo'] },
			act: { at: 0, rows: ['.o...o.ooo.ooo.o...o.', 'oao.oaoowo.owooao.oao', 'oaoooaoowo.owooaoooao', 'oaaaaaooao.oaooaaaaao', '.oaaaoooaoooaoooaaao.', '..oaaoaaaaaaaaaoaao..', '...oooaaaaaaaaaooo...'] } },
		{ id: 'octopus', move: 'walk', words: 'octopus squid kraken',
			rows: ['.....oooooooo.....', '...ooaalaaaaaoo...', '..oaalaaaaaaaaao..', '.oaalaaaaaaaaaaao.', '.oaaaaawoaaawoaao.', '.oaaaaawoaaawoaao.', '.oaaaaaaaaaaaaaao.', '..oaaaaaaoooaaao..', '...oaaaaaaaaaao...', '.o..oaaaaaaaao..o.', 'oao.oaaaaaaaao.oao', 'oaaaaaaoaaoaaaaaao', '.ooooaaoaaoaaoooo.', '...oaaaooooaaao...', '...ooooo..ooooo...'],
			alt: { at: 9, rows: ['....oaaaaaaaao....', '....oaaaaaaaao....', '.ooaaaaoaaoaaaaoo.', 'oaaoooaoaaoaoooaao', 'oao..oaoaaoao..oao', '.o....oooooo....o.'] },
			act: { at: 7, rows: ['.ooaaaaaaoooaaaoo.', 'oaooaaaaaaaaaaooao', 'oao.oaaaaaaaao.oao', 'oaaooaaaaaaaaooaao', '.oaaaaaoaaoaaaaao.', '..oooaaoaaoaaooo..', '...oaaaooooaaao...', '...ooooo..ooooo...'] } },
		{ id: 'snake', move: 'slide', words: 'snake serpent',
			rows: ['..........oooo.....', '.........oaaaaoo..r', '.........oaawoaaor.', '.........oaaaoooo.r', '....ooo...oaabo....', '...oaaao..oaabo....', '..oaabaaoooaabo....', '.oaaboobaaaaabo....', 'oaabo..obaaabo.....', 'oabo....obbbo......', '.oo......ooo.......'],
			alt: { at: 4, rows: ['..........oaabo....', '..........oaabo....', '.oooo....ooaabo....', 'oaaaaooooaaaabo....', 'oabbaaaaaaaabo.....', '.oooobbbbbbbo......', '.....ooooooo.......'] },
			act: { at: 0, rows: ['..........oooo.....', '.........oaaaaoooo.', '.........oaawoaaaao', '.........oaaaowrrw.', '....ooo...oaaaaaao.', '...oaaao..oaaboooo.'] } },
		{ id: 'bee', move: 'fly', words: 'bee wasp hornet',
			rows: ['...oooo.......', '..owwwwo.ooo..', '.owwwwwoowwo.o', '.owwwllowwloo.', '..owlllollo.o.', '...ooooooooo..', '..ooyyoyoaaao.', 'eoyoyyoyoaawoo', 'eoyoyyoyoaaaao', '..ooyyoyoaaao.', '...ooooooooo..', '....oo.oo.oo..'],
			alt: { at: 0, rows: ['..............', '..............', '.ooooo.......o', 'owwwwwoooo..o.', 'owwwllowwlloo.', '.oooooooooooo.'] },
			act: { at: 6, rows: ['..ooyyoyoaaao.', '.oyoyyoyoaawoo', '.oyoyyoooaaaao', '.oyyyoo.oaaao.', '..oyyo...ooo..', '...oeeo.......'] } },
		{ id: 'ufo', move: 'fly', words: 'ufo saucer alien',
			rows: ['........ooooo........', '.......ouwuuuo.......', '......ouuggguuo......', '......ougogoguo......', '......ouggggguo......', '...ooooooooooooooo...', '.ooaaalaaaaaaaaaaaoo.', 'oaaaaaaaaaaaaaaaaaaao', '.oobbbbbbbbbbbbbbboo.', '....oddyddyddyddo....', '....dd..oeeeo..dd....', '...dd...ooooo...dd...', '..eee...........eee..'],
			alt: { at: 9, rows: ['....oyddyddyddydo....'] },
			act: { at: 10, rows: ['....dd.oywwwyo.dd....', '...dd.oyywwwyyo.dd...', '..eeeoyywwwwwyyoeee..'] } },
		{ id: 'snowman', move: 'hop', words: 'snowman frosty',
			rows: ['...oooooooo...', '...oaaaaaao...', '...oalaaaao...', '...oaaaaaao...', '...obbbbbbo...', '.oooooooooooo.', '...owwwwwwo...', '...owwowowoo..', '...owwwwwyyyo.', '...owwwwwwoo..', '..oaaaaaaabo..', 'n.oabwwwwwwo.n', 'nnoewwwowwwonn', 'n.oewwwwwwwo.n', '..oeewwwwwwo..', '.oowwwwwwwwoo.', '.oewwwwowwwwo.', '.oewwwwwwwwwo.', '.oeewwwwwwweo.', '..oooooooooo..'],
			alt: { at: 0, rows: ['..............', '...oooooooo...', '...oaaaaaao...', '...oalaaaao...', '...oaaaaaao...', '...obbbbbbo...', '.oooooooooooo.', '...owwowowoo..', '...owwwwwyyyo.', '...owwwwwwoo..', '..oaaaaaaabo..', '..oabwwwwwwo..', 'n.oewwwowwwo.n', 'nnoeewwwwwwonn', 'noowwwwwwwwoon', 'oewwwwwowwwwwo', 'oewwwwwwwwwwwo', 'oewwwwwwwwwwwo', 'oeewwwwwwwwweo', '.oooooooooooo.'] },
			act: { at: 8, rows: ['n..owwwwwyyyo.', 'nn.owwwoowoo.n', '.noaaaaaaabonn', '..oabwwwwwwo..', '..oewwwowwwo..', '..oewwwwwwwo..'] } },
		{ id: 'pumpkin', move: 'walk', words: 'pumpkin scarecrow',
			rows: ['......oggo......', '....oooooooo....', '...oyyyyyyyyo...', '..onyyoyyyoyyo..', '..onyoooyoooyo..', '..onyyyyyyyyyo..', '..oyooyooyooyo..', '...oyooooooyo...', '....oooooooo....', '.ooooaaaaaaoooo.', 'oyaaaaaaaaaaaayo', '.oooaanaaaaaooo.', '..oaaaaaaaaaao..', '..oaaaoaaoaaao..', '...onnoooonno...', '...onno..onno...', '...ohhho.ohhho..', '...ooooo.ooooo..'],
			alt: { at: 14, rows: ['...onnoooonno...', '..onno....onno..', '..ohhho...ohhho.', '..ooooo...ooooo.'] },
			act: { at: 6, rows: ['.ooyooyooyooyoo.', 'oyooyooooooyooyo', 'oaaooooooooooaao', '.oaaoaaaaaaoaao.', '..oaaaaaaaaaao..', '...oaanaaaaao...'] } },
		{ id: 'golem', move: 'walk', words: 'golem rock stone',
			rows: ['..oooo.........oooo..', '.oalaao.ooooo.oaaaao.', 'oalaaaooaaaaaooaaaabo', 'oaaaaaoobbbbbooaaaabo', 'oaaaoaoooyoyoooaaoabo', 'oaaaaoooaaaaaooaoaabo', 'oaaaaaoaaaaaaaoaaabbo', 'obbbbboaaaoaaaobbbbbo', '.ooooooaaoaaaaoooooo.', '.oaao.oaaoaaaao.oabo.', '.oaao.oaaaaaaao.oabo.', '.oaao.obbbbbbbo.oabo.', 'ooooo.ooooooooo.ooooo', 'oalao..oaaaaao..oaabo', 'oaaao..oaaoaao..oaabo', 'oaaao..ooooooo..oaabo', 'obbbo.oaao.oaao.obbbo', '.ooo..oaao.oabo..ooo.', '......oaao.oabo......', '.....oaaao.oaabo.....', '.....oaaao.oaabo.....', '.....ooooo.ooooo.....'],
			alt: { at: 16, rows: ['obbbo.oaao.oaao.obbbo', '.ooo.oaao...oabo.ooo.', '.....oaao...oabo.....', '....oaaao...oaabo....', '....oaaao...oaabo....', '....ooooo...ooooo....'] },
			act: { at: 0, rows: ['ooooo...........ooooo', 'oalao...ooooo...oaabo', 'oaaao..oaaaaao..oaabo', 'oaaao..obbbbbo..oaabo', 'obbbo..ooyoyoo..obbbo', '.oaao..oaaaaao..oabo.', '.oaaoooaaaaaaaoooabo.', 'oaaaaaoaaaoaaaoaaabbo', 'oaaaaaoaaoaaaaoaaabbo', 'obbbbboaaoaaaaobbbbbo', '.ooooo.oaaaaao.ooooo.', '.......obbbbbo.......', '.......ooooooo.......', '.......oaaaaao.......', '.......oaaoaao.......', '.......ooooooo.......', '......oaao.oaao......', '......oaao.oabo......'] } },
		{ id: 'rabbit', move: 'hop', words: 'rabbit bunny hare',
			rows: ['...oo.oo.....', '..oapoapo....', '..oapoapo....', '..oapoapo....', '..oapoapo....', '..oaaoaaoo...', '..oaaaaaaao..', '..oaaaawoaao.', '..oaaaaaaapo.', '..oaaaaaaoo..', '...oaaaaao...', '..oaaaaaaaao.', '.ooaaaaaaoo..', 'owwaabaaoo...', 'owwabbbaao...', '.ooabbaaaaao.', '...ooooooooo.'],
			alt: { at: 0, rows: ['.............', '.............', '.oo.oo.......', 'oapoapo......', 'oapoapo......', '.oapoapo.....', '..oapoapo....', '..oaaoaaoo...', '..oaaaaaaao..', '..oaaaawoaao.', '..oaaaaaaapo.', '.ooaaaaaaaoo.', 'owwaaaaaaaao.', 'owwabbbaaaao.', '.oabbbbaaaaao', '.oabbbaaaaaao', '..ooooooooooo'] },
			act: { at: 0, rows: ['.............', '.............', '.oo.oo.......', 'oapoapo......', '.oapoapoo....', '..oaaoaaaoo..', '..oaaaaaaaao.', '..oaaaaawoao.', '.ooaaaaaaapo.', 'oaaaaaaaaoo..', 'owaaaaaaaaao.', 'owabbaaoooo..', '.oabbbao.....', '.oaaoaao.....', '.oao.oao.....', 'oaao.oaao....', 'oooo.oooo....'] } },
		{ id: 'mimic', move: 'hop', words: 'mimic chest treasure',
			rows: ['...oooooooooo...', '..oaayaaaayaao..', '.oalayaaaayaaao.', '.oyyyyyyyyyyyyo.', '.oooooooooooooo.', '....owwoowwo....', '....owooowooppp.', '..oyyyyeeyyyyop.', '..oaayaeeayaaop.', '..oaayaaaayaao..', '..obbybbbbybbo..', '..oooooooooooo..', '...ooo....ooo...'],
			alt: { at: 0, rows: ['................', '...oooooooooo...', '..oaayaaaayaao..', '.oalayaaaayaaao.', '.oyyyyyyyyyyyyo.', '.oooooooooooooo.', '...oowwoowwoopp.', '.oyyyyyeeyyyyyop', '.oaaayaeeayaaao.', '.oaaayaaaayaaao.', '.obbbybbbbybbbo.', '.oooooooooooooo.', '..ooo......ooo..'] },
			act: { at: 0, rows: ['...oooooooooo...', '..oaayaaaayaao..', '.oyyyyyyyyyyyyo.', '.owowowowowowoo.', '..oowwoooowwoo..', '..oowooppowooo..', '..ooooopppoooo..', '..owowopppwowo..', '..oyyyyypppyyo..', '..oaayaaappaao..', '..obbybbbbybbo..', '..oooooooooooo..', '...ooo....ooo...'] } }
	];
	// Small things: a coin turning, a shot, a treasure chest shut and open, a twinkle.
	var COIN = [['.oooo.', 'oyyyyo', 'oywyyo', 'oywyyo', 'oywyyo', 'oyyyyo', '.oooo.'], ['..oo..', '.oyyo.', '.owyo.', '.owyo.', '.owyo.', '.oyyo.', '..oo..'], ['..oo..', '..oyo.', '..oyo.', '..oyo.', '..oyo.', '..oyo.', '..oo..']];
	var SHOT = [['..oo..', '.oalo.', 'oalwlo', 'oalwlo', '.oalo.', '..oo..'], ['..oo..', '.olao.', 'olwwao', 'oawwlo', '.oalo.', '..oo..']];
	var CHEST = [['..oooooooooooo..', '.onnnnnnnnnnnno.', 'onnnnnnnnnnnnnno', 'onnnnnnnnnnnnnno', 'oyyyyyyyyyyyyyyo', 'onnnnnoyyonnnnno', 'onnnnnoyyonnnnno', 'onnnnnnoonnnnnno', 'onnnnnnnnnnnnnno', 'onnnnnnnnnnnnnno', 'ohhhhhhhhhhhhhho', '.oooooooooooooo.'],
		['..oooooooooooo..', '.ohhhhhhhhhhhho.', 'ohhhhhhhhhhhhhho', 'onnnnnnnnnnnnnno', '.oooooooooooooo.', 'oywyyyywyyyywyyo', 'oyyyywyyyywyyyyo', 'oyyyyyyyyyyyyyyo', 'oyyyyyyyyyyyyyyo', 'onnnnnoyyonnnnno', 'onnnnnoyyonnnnno', 'onnnnnnoonnnnnno', 'onnnnnnnnnnnnnno', 'onnnnnnnnnnnnnno', 'ohhhhhhhhhhhhhho', '.oooooooooooooo.']];
	var TWINKLE = [['..w..', '..w..', 'wwyww', '..w..', '..w..'], ['.....', '..w..', '.wyw.', '..w..', '.....']];

	// Every frame of a character is made exactly as wide and as tall as its standing frame, whatever the table says.
	function fit(rows, w, h) { var out = [], n, r; for (n = 0; n < h; n++) { r = String(rows[n] || ''); while (r.length < w) r += '.'; out.push(r.slice(0, w)); } return out; }
	function patch(rows, part) { var out = rows.slice(), n; if (part && part.rows) for (n = 0; n < part.rows.length; n++) if (part.at + n >= 0 && part.at + n < rows.length) out[part.at + n] = part.rows[n]; return out; }
	SPRITES.forEach(function (sp, n) {
		sp.n = n; sp.w = sp.rows[0].length; sp.h = sp.rows.length;
		sp.F = [fit(sp.rows, sp.w, sp.h), fit(patch(sp.rows, sp.alt), sp.w, sp.h), fit(patch(sp.rows, sp.act), sp.w, sp.h)];
		String(sp.words || sp.id).split(' ').forEach(function (w) { if (w) WORDS[w] = ['kind', n]; });
	});
	PALS.forEach(function (p, n) { WORDS[p[0]] = ['pal', n]; });
	WORDS.gray = ['pal', 10];

	// One picture: the letters of rows painted as squares of P screen pixels. flags: 1 facing left, 2 flashed white,
	// 4 upside down.
	function paint(g, rows, P, colors, flags) {
		var h = rows.length, w = rows[0].length, x, y, r, ch, end;
		for (y = 0; y < h; y++) {
			r = rows[flags & 4 ? h - 1 - y : y];
			// A run of one letter is one rectangle.
			for (x = 0; x < w; x = end) {
				ch = r.charAt(flags & 1 ? w - 1 - x : x); end = x + 1;
				if (ch === '.') continue;
				while (end < w && r.charAt(flags & 1 ? w - 1 - end : end) === ch) end++;
				g.fillStyle = flags & 2 && ch !== 'o' ? '#ffffff' : ch === 'a' ? colors[1] : ch === 'b' ? colors[2] : ch === 'l' ? colors[3] : FIXED[ch] || colors[1];
				g.fillRect(x * P, y * P, (end - x) * P, P);
			}
		}
	}
	// A character keeps its own pictures, one for each frame, direction and size it has been seen in, and they go when
	// it does. A change of pixel size (the window, or the picture quality) starts them again.
	function pic(c, f, flags, P) {
		var d = c.d, sp = d.sp, key = f + ':' + flags + ':' + P;
		if (d.picsFor !== PIX) { d.pics = {}; d.picsFor = PIX; }
		return d.pics[key] || (d.pics[key] = K.layer(sp.w * P, sp.h * P, function (g) { paint(g, sp.F[f], P, PALS[d.pal], flags); }));
	}
	function small(name, rows, pal, P) { return K.sprite('bit:' + name + ':' + pal + ':' + P, rows[0].length * P, rows.length * P, function (g) { paint(g, rows, P, PALS[pal], 0); }); }
	// A shadow on the ground: three rows of dark pixels, as wide as asked.
	function shadow(w, P) {
		return K.sprite('bit:shadow:' + w + ':' + P, w * P, 3 * P, function (g) { g.fillStyle = 'rgba(8,10,22,.34)'; g.fillRect(P, 0, (w - 2) * P, 3 * P); g.fillRect(0, P, w * P, P); });
	}
	function rng(seed) { var a = seed >>> 0; return function () { var t; a = (a + 0x6D2B79F5) >>> 0; t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

	// ---- Who a chatter is ----
	// What is remembered about a chatter, so that leaving and coming back keeps their character and their coins. Two
	// generations: a full table becomes the old one, so nobody seen lately is forgotten when it turns over. Someone
	// still on the street keeps their record whatever the tables have done.
	function lookOf(c) {
		var key = c.p.key, look = looks[key];
		if (!look) {
			if (kept >= 2000) { older = looks; looks = Object.create(null); kept = 0; }
			look = looks[key] = (c.d && c.d.look) || older[key] || { seed: Math.floor(K.hash(String(c.p.name).toLowerCase()) * 4294967296), kind: -1, pal: -1, wantKind: -1, wantPal: -1, coins: 0 }; kept++;
		}
		return look;
	}
	// The kinds are shuffled by the chatter's name and the first one nobody on the street has is theirs, so the street
	// only repeats a character once every kind is out. The colour is chosen the same way. Someone coming back keeps the
	// character they had, unless it was not one they asked for and somebody else has it now.
	function choose(c, X) {
		var look = lookOf(c), r = rng(look.seed), used = [], tint = [], order, n, m, best;
		for (n = 0; n < SPRITES.length; n++) used.push(0);
		for (n = 0; n < PALS.length; n++) tint.push(0);
		for (n = 0; n < X.crowd.length; n++) if (X.crowd[n] !== c && X.crowd[n].d.sp) { used[X.crowd[n].d.sp.n]++; tint[X.crowd[n].d.pal]++; }
		if (look.kind >= 0 && (look.wantKind >= 0 || !used[look.kind])) return look;
		function first(counts) {
			order = []; for (n = 0; n < counts.length; n++) order.push(n);
			for (n = order.length - 1; n > 0; n--) { m = Math.floor(r() * (n + 1)); best = order[n]; order[n] = order[m]; order[m] = best; }
			for (best = order[0], n = 1; n < order.length; n++) if (counts[order[n]] < counts[best]) best = order[n];
			return best;
		}
		n = first(used); look.kind = look.wantKind >= 0 ? look.wantKind : n;
		n = first(tint); look.pal = look.wantPal >= 0 ? look.wantPal : look.pal >= 0 ? look.pal : n;
		return look;
	}
	function dress(c, X) {
		var look = choose(c, X), old = c.d || {};
		c.d = {
			look: look, sp: SPRITES[look.kind], pal: look.pal, pics: {}, picsFor: 0, ph: old.ph === undefined ? Math.random() * 6.28 : old.ph, madeAt: old.madeAt === undefined ? -9 : old.madeAt,
			hitAt: old.hitAt || -9, bigAt: old.bigAt || -99, bigUntil: old.bigUntil || -9, powerAt: old.powerAt || -99, shotAt: old.shotAt || -9, coinAt: old.coinAt || -9,
			warped: !!old.warped, leader: old.leader || null, sprang: !!old.sprang, mv: false
		};
	}
	// "!char blue wizard": any word that names a character or a colour is asked for, and the rest is chosen afresh.
	function remake(c, msg, X) {
		var look = lookOf(c), n, w;
		look.wantKind = look.wantPal = -1;
		for (n = 1; n < msg.words.length && n < 8; n++) { w = WORDS[msg.words[n]]; if (w && w[0] === 'kind') look.wantKind = w[1]; else if (w) look.wantPal = w[1]; }
		look.seed = Math.floor(Math.random() * 4294967296); look.kind = look.pal = -1;
		dress(c, X); c.d.madeAt = X.clock; made++;
		puff(c.x, feet(c) - c.d.sp.h * U / 2, 12, '#ffffff', 150);
	}

	// ---- Where things are ----
	function size(c, X) { return X.clock < c.d.bigUntil ? 2 : 1; }
	// The size a character is drawn at this moment: growing and shrinking flicker between the two, the way a power-up
	// should, unless the page was asked to stay calm.
	function shown(c, X) {
		var d = c.d, big = X.clock < d.bigUntil, t = X.clock - d.bigAt;
		if (K.calm) return big ? 2 : 1;
		if (big) return t < 0.6 && !(Math.floor(t * 14) % 2) ? 1 : 2;
		t = X.clock - d.bigUntil;
		return t < 0.5 && !(Math.floor(t * 14) % 2) ? 2 : 1;
	}
	function feet(c) { return c.gy + c.y + c.oy; }
	function tall(c, X) { return c.d.sp.h * U * size(c, X); }
	function half(c, X) { return c.d.sp.w * U * size(c, X) / 2; }
	function said(list, cmd) { return list.indexOf(' ' + cmd + ' ') >= 0; }
	function there(o, X) { return o.act !== 'leave' && o.act !== 'enter' && o.act !== 'fly' && o.x > 20 && o.x < X.st.W - 20; }
	// Who a command is aimed at: the whole of what was typed after it if that is somebody's name, or the start of a
	// name, then just its first word, and failing all that whoever is nearest.
	function byName(c, q, X) {
		var best = null, n, o, name;
		for (n = 0; q && n < X.crowd.length; n++) {
			o = X.crowd[n]; name = o.p.name.toLowerCase();
			if (o === c || !there(o, X)) continue;
			if (name === q) return o;
			if (!best && name.indexOf(q) === 0) best = o;
		}
		return best;
	}
	function target(c, msg, X) {
		var rest = msg.lower.replace(/^S+s*/, '').replace(/^@/, ''), first = String(msg.arg || '').replace(/^@/, ''), best = byName(c, rest, X) || byName(c, first, X), n, o;
		for (n = 0; !rest && n < X.crowd.length; n++) { o = X.crowd[n]; if (o !== c && there(o, X) && (!best || Math.abs(o.x - c.x) < Math.abs(best.x - c.x))) best = o; }
		if (!best) for (n = 0; n < X.crowd.length; n++) { o = X.crowd[n]; if (o !== c && there(o, X) && (!best || Math.abs(o.x - c.x) < Math.abs(best.x - c.x))) best = o; }
		return best;
	}
	// Pixels flying out of a point.
	function puff(x, y, n, color, speed) {
		var a;
		while (n-- > 0 && bits.length < 260) { a = Math.random() * 6.283; bits.push({ x: x, y: y, vx: Math.cos(a) * speed * K.rand(0.4, 1), vy: Math.sin(a) * speed * K.rand(0.4, 1) - 40, life: K.rand(0.25, 0.55), color: color, n: Math.random() < 0.3 ? 2 : 1 }); }
	}
	// Coins go in the pocket the moment they are earned; every tenth one is worth a little show.
	function credit(c, n, X) {
		var look = c.d.look, was = look.coins;
		look.coins = Math.min(99999, was + n); earned += n;
		if (Math.floor(look.coins / 10) > Math.floor(was / 10)) { puff(c.x, feet(c) - tall(c, X) - 4, 20, '#ffcd3c', 210); if (X.free(c)) X.act(c, 'grab', 0.9); }
	}
	// The show of it: a coin pops out over a character's head and drops into it.
	function pop(c, delay) { if (pops.length < 60) pops.push({ c: c, t: -(delay || 0) }); }
	function grow(c, secs, X) {
		var d = c.d;
		if (X.clock >= d.bigUntil) d.bigAt = X.clock;
		d.bigUntil = Math.max(d.bigUntil, X.clock + secs);
		puff(c.x, feet(c) - tall(c, X) / 2, 14, '#ffcd3c', 170);
	}

	// ---- Tricks ----
	function shoot(c, o, X) {
		c.dir = o.x > c.x ? 1 : -1; c.d.shotAt = X.clock; fired++;
		X.act(c, 'shoot', 0.45);
		shots.push({ x: c.x + c.dir * half(c, X), y: feet(c) - tall(c, X) * 0.5, dir: c.dir, to: o, pal: c.d.pal, t: 0, big: size(c, X) });
	}
	// The back of the line that o is in: whoever follows o, and whoever follows them. Followers fall in one behind
	// another instead of all standing on the leader's heels.
	function lineEnd(o, c, X) {
		var n, f, guard = 0, found = true;
		while (found && guard++ < 64) for (found = false, n = 0; n < X.crowd.length; n++) { f = X.crowd[n]; if (f !== c && f !== o && f.act === 'follow' && f.d.leader === o) { o = f; found = true; break; } }
		return o;
	}
	// Whether following o would have c chasing its own tail.
	function loops(c, o) { var n = 0; while (o && n++ < 70) { if (o === c) return true; o = o.act === 'follow' ? o.d.leader : null; } return false; }
	function following(c, dt, X) {
		var d = c.d, o = d.leader, edge = half(c, X), want, gap, move;
		d.mv = false;
		if (!o || o.gone || o.act === 'leave' || o.act === 'fly' || o.act === 'enter') { d.leader = null; X.rest(c, 0.5); return; }
		want = K.clamp(o.x - o.dir * (half(o, X) + edge) * 1.1, edge, Math.max(edge, X.st.W - edge)); gap = want - c.x;
		if (Math.abs(gap) > 3) { move = Math.min(Math.abs(gap), 170 * dt); c.dir = gap > 0 ? 1 : -1; c.x += c.dir * move; c.step += dt * 100 * 0.11; d.mv = true; }
		else c.dir = o.dir;
		// The line jumps like a wave: each one a moment after the one in front.
		if (o.y < -12 && c.y >= 0 && !d.sprang) { d.sprang = true; c.vy = -560; }
		if (o.y >= 0) d.sprang = false;
	}
	function drop(x, y, vx, vy) { if (drops.length < 24) drops.push({ x: x, y: y, vx: vx, vy: vy, down: false, by: null, t: 0 }); }
	// Runs to a coin on the street and pockets it, if it is still there.
	function grab(k) {
		return function (c, X) {
			var n = drops.indexOf(k);
			if (n < 0 || Math.abs(k.x - c.x) > 40) { X.rest(c, 0.3); return; }
			drops.splice(n, 1); X.act(c, 'grab', 0.5); credit(c, 1, X); puff(c.x, feet(c) - tall(c, X) - 4, 6, '#ffcd3c', 110);
		};
	}

	window.SSNBitBunch = window.SSNCrowd.run({
		max: 30, room: 64, gap: 30, heart: 110, windup: 0.4, jump: 600,
		alias: { hi: 'wave', hello: 'wave', cheer: 'wave', boogie: 'dance', fight: 'duel', battle: 'duel', bonk: 'duel', hop: 'jump', cuddle: 'hug' },
		demo: ['!jump', '!shoot', '!shoot', '!power', '!warp', '!follow', '!follow', '!dance', '!wave', '!hug', '!duel', '!char', '!shoot'],
		top: function (c, X) { return c.d.sp.h * U * shown(c, X) + 2; },
		badge: function (c) { return c.d.look.coins > 0 ? String(c.d.look.coins) : ''; },
		join: function (c, msg, X) {
			c.k = 1;
			dress(c, X);
			if (!msg || msg.text.charAt(0) !== '!') { c.d.coinAt = X.clock; credit(c, 1, X); pop(c, 0.8); }
			else if (said(' char hero be pick swap ', msg.cmd) && msg.words.length > 1) remake(c, msg, X);
		},
		command: function (c, cmd, msg, X) {
			var d = c.d, o;
			if (said(' char hero be pick swap ', cmd)) { if (X.clock - d.madeAt > 1.5) remake(c, msg, X); return true; }
			if (c.act === 'follow') { if (said(' stop stay follow party line jump hop ', cmd)) { d.leader = null; X.rest(c, 0.3); } if (cmd !== 'jump' && cmd !== 'hop') return true; }
			if (said(' shoot fire zap throw blast ', cmd)) { if (X.free(c) && shots.length < 30 && X.clock - d.shotAt > 3 && (o = target(c, msg, X))) shoot(c, o, X); return true; }
			if (said(' power powerup grow big ', cmd)) { if (X.clock - d.powerAt > 20) { d.powerAt = X.clock; grow(c, 10, X); powers++; } return true; }
			if (said(' warp teleport blink ', cmd)) { if (X.free(c) && c.y >= 0) { X.act(c, 'warp', 0.8); d.warped = false; warps++; puff(c.x, feet(c) - tall(c, X) / 2, 10, PALS[d.pal][3], 130); } return true; }
			if (said(' follow party line ', cmd)) {
				if (X.free(c) && (o = target(c, msg, X)) && !loops(c, o = lineEnd(o, c, X))) { d.leader = o; d.sprang = false; X.act(c, 'follow', 14); }
				return true;
			}
			return false;
		},
		// Every message is worth a coin, though not more often than every second and a half.
		chat: function (c, msg, X) {
			if (X.clock - c.d.coinAt > 1.5) { c.d.coinAt = X.clock; credit(c, 1, X); pop(c, 0); }
			if (c.y >= 0 && X.free(c)) c.vy = -230;
		},
		// A tip: a treasure chest lands beside them and throws coins across the street, and they grow for a while.
		tip: function (c, msg, X) {
			var n;
			c.big = 0; grow(c, 14, X); credit(c, 5, X);
			for (n = 0; n < 5; n++) pop(c, 0.5 + n * 0.16);
			if (chests.length < 4) chests.push({ c: c, side: c.x < X.st.W / 2 ? 1 : -1, x: 0, y: -60, vy: 0, t: 0, open: false, gy: c.gy });
		},
		clash: function (win, lose, X) { credit(win, 1, X); pop(win, 0.3); },
		land: function (c) { puff(c.x, c.gy, 5, '#e3e9f2', 90); },
		gone: function (c) { c.gone = true; c.d.leader = null; },
		step: function (c, dt, X) {
			var d = c.d, sp = d.sp, mv = X.moving(c);
			if (c.act === 'follow') following(c, dt, X); else { d.mv = false; d.leader = null; }
			if (c.act === 'warp' && !d.warped && c.t > 0.4) { d.warped = true; c.x = X.spot(c); puff(c.x, feet(c) - tall(c, X) / 2, 10, PALS[d.pal][3], 130); }
			// Fliers hover, hoppers travel in hops, and a dance or a wave bounces on the spot.
			if (sp.move === 'fly') c.oy = -(sp.h < 13 ? 44 : 30) - Math.sin(X.clock * 2.2 + d.ph) * 4;
			else if (sp.move === 'hop' && (mv || d.mv) && c.y >= 0) c.oy = -Math.abs(Math.sin(c.step * 1.3)) * 16;
			else if (c.act === 'dance') c.oy = -Math.abs(Math.sin(c.t * 8)) * 7;
			else if (c.act === 'wave') c.oy = -Math.abs(Math.sin(c.t * 6)) * 5;
			else c.oy = K.approach(c.oy, 0, 16, dt);
		},
		tick: function (dt, X) {
			var n, m, k, o, s, best, gap;
			// Coins over heads.
			for (n = pops.length - 1; n >= 0; n--) {
				k = pops[n]; k.t += dt;
				if (k.c.gone) pops.splice(n, 1);
				else if (k.t > 0.62) { pops.splice(n, 1); puff(k.c.x, feet(k.c) - tall(k.c, X) - 4, 6, '#ffcd3c', 110); }
			}
			// Shots fly level at their target; one that reaches it flashes it white and knocks it back.
			for (n = shots.length - 1; n >= 0; n--) {
				s = shots[n]; o = s.to; s.t += dt; s.x += s.dir * 520 * dt;
				if (!o.gone) s.y = K.approach(s.y, feet(o) - tall(o, X) * 0.5, 7, dt);
				if (!o.gone && o.act !== 'leave' && Math.abs(s.x - o.x) < half(o, X) + 520 * dt && Math.abs(s.y - (feet(o) - tall(o, X) * 0.5)) < tall(o, X)) {
					shots.splice(n, 1); hits++; o.d.hitAt = X.clock;
					puff(s.x, s.y, 9, PALS[s.pal][3], 170);
					if (X.free(o) && o.y >= 0) { o.vy = -300; o.x = K.clamp(o.x + s.dir * 16, 30, X.st.W - 30); }
				} else if (s.t > 3 || s.x < -40 || s.x > X.st.W + 40) shots.splice(n, 1);
				else if (Math.random() < dt * 30 && bits.length < 260) bits.push({ x: s.x - s.dir * 8, y: s.y + K.rand(-4, 4), vx: -s.dir * 30, vy: K.rand(-20, 20), life: 0.25, color: PALS[s.pal][1], n: 1 });
			}
			// Each chest falls beside whoever tipped, opens, and throws its coins.
			for (n = chests.length - 1; n >= 0; n--) {
				k = chests[n]; k.t += dt;
				if (k.c) { k.x = K.clamp(k.c.x + k.side * 70, 50, Math.max(50, X.st.W - 50)); k.c = null; }
				if (k.y < 0) { k.vy += 1500 * dt; k.y = Math.min(0, k.y + k.vy * dt); if (k.y >= 0) { k.t = 0; puff(k.x, k.gy, 8, '#e3e9f2', 110); K.shake(X.st, 3); } }
				else if (!k.open && k.t > 0.3) { k.open = true; for (m = 0; m < 8; m++) drop(k.x, k.gy - 40, K.rand(-260, 260), K.rand(-520, -340)); puff(k.x, k.gy - 40, 14, '#ffcd3c', 190); }
				else if (k.t > 6) chests.splice(n, 1);
			}
			// Now and then a coin falls on the street by itself.
			if (X.clock > nextDrop) { nextDrop = X.clock + K.rand(9, 16); if (drops.length < 5 && X.crowd.length) drop(K.rand(60, Math.max(61, X.st.W - 60)), -30, 0, 0); }
			for (n = drops.length - 1; n >= 0; n--) {
				k = drops[n]; k.t += dt;
				if (!k.down) {
					k.vy += 1300 * dt; k.x = K.clamp(k.x + k.vx * dt, 30, Math.max(30, X.st.W - 30)); k.y += k.vy * dt;
					if (k.y >= X.GY - 8 && k.vy > 0) { if (k.vy > 260) { k.vy *= -0.4; k.vx *= 0.5; k.y = X.GY - 8; } else { k.down = true; k.y = X.GY - 8; k.t = 0; } }
				} else if (k.t > 20) {
					// Gone unclaimed: whoever was on the way to it stops.
					if (k.by && !k.by.gone && k.by.act === 'run') X.rest(k.by, 0.3);
					drops.splice(n, 1);
				} else if (k.by && (k.by.gone || k.by.act !== 'run')) k.by = null;
			}
			// Whoever is free and nearest runs for each coin lying about.
			sweep -= dt;
			if (sweep <= 0) {
				sweep = 0.3;
				for (n = 0; n < drops.length; n++) {
					k = drops[n];
					if (!k.down || k.by || k.t > 17) continue;
					for (best = null, m = 0; m < X.crowd.length; m++) { o = X.crowd[m]; gap = Math.abs(o.x - k.x); if (X.free(o) && o.y >= 0 && gap < 520 && (!best || gap < Math.abs(best.x - k.x))) best = o; }
					if (best) { k.by = best; X.run(best, k.x, 210, grab(k)); }
				}
			}
			for (n = bits.length - 1; n >= 0; n--) { k = bits[n]; k.life -= dt; if (k.life <= 0) { bits[n] = bits[bits.length - 1]; bits.pop(); continue; } k.vy += 420 * dt; k.x += k.vx * dt; k.y += k.vy * dt; }
		},
		resize: function (scale) {
			var n;
			for (n = 0; n < drops.length; n++) drops[n].x *= scale;
			for (n = 0; n < shots.length; n++) shots[n].x *= scale;
			for (n = 0; n < bits.length; n++) bits[n].x *= scale;
			for (n = 0; n < chests.length; n++) chests[n].x *= scale;
		},
		// Things lying on the street are drawn before the characters, so characters walk in front of them.
		under: function (ctx, X) {
			var n, k, f;
			PIX = Math.max(1, Math.round(PX * X.M.a)); U = PIX / X.M.a;
			for (n = 0; n < chests.length; n++) {
				k = chests[n];
				if (k.c || (k.y >= 0 && k.t > 5 && Math.floor(k.t * 10) % 2 && !K.calm)) continue;
				f = k.open ? 1 : 0; X.put(ctx, small('chest' + f, CHEST[f], 0, PIX), k.x, k.gy + k.y - CHEST[f].length * U / 2);
			}
			for (n = 0; n < drops.length; n++) {
				k = drops[n];
				if (k.down && k.t > 17 && Math.floor(k.t * 10) % 2 && !K.calm) continue;
				f = Math.floor(k.t * 9 + n) % 4; f = f === 3 ? 1 : f;
				X.put(ctx, small('coin' + f, COIN[f], 0, PIX), k.x, k.y - (k.down ? Math.abs(Math.sin(k.t * 3 + n)) * 3 : 0));
			}
		},
		over: function (ctx, X) {
			var M = X.M, n, k, f, c, y;
			for (n = 0; n < pops.length; n++) {
				k = pops[n]; c = k.c;
				if (k.t < 0) continue;
				// Up out of the head, a pause, then back down into it.
				y = feet(c) - c.d.sp.h * U * shown(c, X) - 8 - (k.t < 0.22 ? K.out(k.t / 0.22) : k.t < 0.42 ? 1 : 1 - (k.t - 0.42) / 0.2) * 26;
				f = Math.floor(k.t * 14) % 4; f = f === 3 ? 1 : f;
				X.put(ctx, small('coin' + f, COIN[f], 0, PIX), c.x, y);
			}
			for (n = 0; n < shots.length; n++) { k = shots[n]; f = Math.floor(k.t * 12) % 2; X.put(ctx, small('shot' + f, SHOT[f], k.pal, PIX * k.big), k.x, k.y); }
			if (bits.length) {
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				for (n = 0; n < bits.length; n++) { k = bits[n]; ctx.fillStyle = k.color; ctx.fillRect(Math.round(M.a * k.x + M.e), Math.round(M.d * k.y + M.f), k.n * PIX, k.n * PIX); }
				ctx.setTransform(M.a, 0, 0, M.d, M.e, M.f);
			}
		},
		draw: function (ctx, c, gy, X) {
			var d = c.d, sp = d.sp, a = c.act, clock = X.clock, P = PIX * shown(c, X), f = 0, flags = c.dir < 0 ? 1 : 0, mv = X.moving(c) || d.mv, air = c.y < 0, y = gy + c.y + c.oy, w, t;
			if (a === 'fly') flags |= 4;
			else if (a === 'enter' || a === 'shoot' || a === 'grab' || ((a === 'hug' || a === 'duel') && c.met)) f = 2;
			else if (a === 'wave') f = Math.floor(c.t * 5) % 2 ? 0 : 2;
			else if (a === 'dance') { f = Math.floor(c.t * 4) % 2 ? 2 : 0; flags = Math.floor(c.t * 2) % 2; }
			else if (sp.move === 'fly') f = air ? 2 : Math.floor(clock * 7 + d.ph) % 2;
			else if (air) f = 2;
			else if (mv) f = sp.move === 'hop' ? (c.oy > -5 ? 1 : 0) : Math.floor(c.step * 2 / PI) % 2;
			else if (sp.move === 'hop') f = Math.floor(clock * 1.2 + d.ph) % 3 ? 0 : 1;
			else if (Math.floor(clock * 1.4 + d.ph) % 2) y += U;
			// Just hit: flashing white.
			t = clock - d.hitAt; if (!K.calm && t >= 0 && t < 0.5 && !(Math.floor(t * 16) % 2)) flags |= 2;
			w = Math.max(4, Math.round(sp.w * 0.7 * (c.y + c.oy < -20 ? 0.6 : 1) / 2) * 2);
			X.put(ctx, shadow(w, P), c.x, gy + U);
			// Warping: flickering out here and in over there, or simply gone for a moment on a calm page.
			if (a === 'warp' && (K.calm ? c.t > 0.3 && c.t < 0.5 : Math.floor(c.t * 22) % 2)) return;
			X.put(ctx, pic(c, f, flags, P), c.x, y - sp.h * P / X.M.d / 2);
		},
		state: function (X) {
			return {
				kinds: X.crowd.map(function (c) { return c.d.sp.id; }), colours: X.crowd.map(function (c) { return PALS[c.d.pal][0]; }), coins: X.crowd.map(function (c) { return c.d.look.coins; }),
				big: X.crowd.filter(function (c) { return X.clock < c.d.bigUntil; }).length, following: X.crowd.filter(function (c) { return c.act === 'follow'; }).length,
				cast: SPRITES.length, fired: fired, hits: hits, warps: warps, powers: powers, made: made, earned: earned, street: drops.length, chests: chests.length, pops: pops.length
			};
		}
	});
})();
