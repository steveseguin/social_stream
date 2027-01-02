/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Sound is local to one display URL. Gallery cards and demo frames never start a player.
(function () {
	"use strict";
	var script = document.currentScript;
	var base = new URL("../audio/studio/", script.src);
	var hosted = "https://socialstream.ninja/beta/audio/studio/";
	var params = new URLSearchParams(location.search);
	var music = {
		windows:"Rain on the sill", "blue-hour":"Blue hour trio", moss:"Moss path", nightline:"Night line",
		orbit:"Quiet orbit", afterglow:"Afterglow", quarters:"Spare quarters", stages:"Stage select",
		cabinet:"Musical chairs", marigold:"Marigold groove", frost:"Frost fair", open:"Doors open",
		credits:"Closing credits", lanterns:"Lake lanterns", horizon:"Over the ridge", midnight:"Midnight clues",
		relay:"Final lap", sunroom:"Sunroom"
	};
	var ambience = {
		rain:"Rain", glasshouse:"Rain on glass", hearth:"Fireplace", surf:"Ocean surf", harbour:"Harbour",
		brook:"Running water", pond:"Pond", forest:"Woodland", meadow:"Meadow", night:"Crickets", snow:"Snowfall",
		summit:"Mountain wind", city:"City", "wet-street":"Wet streets", cafe:"Cafe", rail:"Railway", projector:"Film projector",
		workshop:"Clock workshop", cave:"Cavern", reef:"Underwater", bridge:"Starship", drift:"Deep space", arcade:"Arcade",
		steam:"Steam engine", paper:"Reading room", grove:"Moonlit grove", festival:"Fairground", ice:"Ice cave"
	};
	// [sample cue, ambience, music]. Actual cues come from the animation or game state change.
	var studio = {}, games = {};
	function set(map, ids, cue, bed, track) {
		ids.split(" ").forEach(function (id) { map[id] = { sfx:cue, ambience:bed, music:track }; });
	}
	set(studio, "screen vscreen countscreen", "time", "drift", "open");
	set(studio, "backdrop", "", "drift", "afterglow");
	set(studio, "fireplace campfire", "", "hearth", "windows");
	set(studio, "photo", "", "paper", "blue-hour");
	var listeningRooms = {};
	set(listeningRooms, "afterhours", "pass", "rain", "windows");
	set(listeningRooms, "sundial", "wing", "surf", "listen-limoncello");
	set(listeningRooms, "redline", "rushby", "wet-street", "nightline");
	set(listeningRooms, "hearth", "puff", "hearth", "moss");
	set(listeningRooms, "jelly", "bubbles", "reef", "listen-tidal");
	set(listeningRooms, "wavelength", "splash", "surf", "listen-roots");
	set(listeningRooms, "express", "train", "rail", "listen-seaglass");
	set(listeningRooms, "bluehour", "tap", "cafe", "blue-hour");
	set(listeningRooms, "fieldwork", "leaves", "meadow", "listen-cloverleaf");
	set(listeningRooms, "zenith", "twinkle", "bridge", "orbit");
	set(listeningRooms, "fern", "plip", "glasshouse", "afterglow");
	set(listeningRooms, "cosmos", "gust", "night", "listen-mesa");
	set(listeningRooms, "tokyo", "zap", "arcade", "quarters");
	set(listeningRooms, "paper", "wing", "paper", "listen-folio");
	set(listeningRooms, "mango", "paw", "cafe", "listen-peach");
	set(listeningRooms, "alpine", "gust", "summit", "listen-updraft");
	set(listeningRooms, "koi", "pond", "pond", "listen-lotus");
	set(listeningRooms, "vinyl", "wing", "city", "listen-terrace");
	set(listeningRooms, "tide", "splash", "surf", "listen-lull");
	set(listeningRooms, "solstice", "gust", "snow", "horizon");
	set(listeningRooms, "maple", "plip", "brook", "listen-amberwood");
	set(listeningRooms, "feed", "slide", "rain", "midnight");
	set(listeningRooms, "sketch", "shuffle", "cafe", "credits");
	set(listeningRooms, "novel", "shuffle", "paper", "lanterns");
	set(listeningRooms, "fireside", "puff", "hearth", "afterglow");
	set(listeningRooms, "sleeper", "train", "rail", "listen-lull");
	set(listeningRooms, "workshop", "key", "city", "marigold");
	set(listeningRooms, "gym", "steps", "city", "relay");
	studio.listening = listeningRooms.afterhours;
	// Use the actual record's clock, including when a different track is chosen.
	var tempos = {
		windows:76, "blue-hour":82, moss:70, nightline:98, orbit:60, afterglow:68, quarters:136, stages:118,
		cabinet:125, marigold:103, frost:88, open:112, credits:79, lanterns:84, horizon:74, midnight:92, relay:128, sunroom:94,
		"listen-limoncello":104, "listen-tidal":84, "listen-roots":80, "listen-seaglass":112,
		"listen-cloverleaf":98, "listen-mesa":92, "listen-folio":72,
		"listen-peach":82, "listen-updraft":124, "listen-lotus":60, "listen-terrace":90,
		"listen-lull":52, "listen-amberwood":80
	};
	// Studio and the standalone sound library share these loops. Keep long tracks out of alert pickers.
	var soundtracks = [];
	function soundtrack(id, name, category, bpm, duration, art, description, tags) {
		music[id] = category + " · " + name;
		tempos[id] = bpm;
		soundtracks.push({
			id:"music-" + id, loop:"music", track:id, name:name, category:category, bpm:bpm, duration:duration, art:art,
			description:description, tags:["stream music", "instrumental", "loop", bpm + " bpm", tags],
			url:file("music", id)
		});
	}
	soundtrack("daybreak-club", "Daybreak Club", "Pre-stream", 104, 148, 14, "Piano and vibraphone trade short phrases over walking bass.", "morning to midnight starting soon intro upbeat acoustic jazz swing");
	soundtrack("skylight", "Skylight", "Pre-stream", 116, 149, 8, "Sunny house piano, plucked synth and syncopated bass.", "starting soon intro upbeat");
	soundtrack("viaduct", "Viaduct", "Pre-stream", 104, 148, 21, "Retro synths, pulsing bass and a bright octave hook.", "starting soon intro synthwave");
	soundtrack("sunday-market", "Sunday Market", "Pre-stream", 96, 140, 13, "Breezy guitar, hand percussion and a skipping marimba tune.", "starting soon intro acoustic");
	soundtrack("night-ferry", "Night Ferry", "Post-stream", 78, 166, 24, "A cello waltz that opens out into violins, piano and horn.", "morning to midnight ending outro credits acoustic cinematic strings");
	soundtrack("walk-home", "The Walk Home", "Post-stream", 82, 164, 51, "Fingerpicked steel strings and a soft reed melody.", "ending outro credits folk guitar");
	soundtrack("last-table", "Last Table", "Post-stream", 74, 156, 53, "After-hours piano trio with brushed drums and walking bass.", "ending outro credits jazz swing");
	soundtrack("beyond-platform", "Beyond the Platform", "Post-stream", 76, 177, 24, "A piano theme that opens into slow cinematic strings.", "ending outro credits orchestral");
	soundtrack("lemonwood", "Lemonwood", "Background", 86, 156, 43, "Marimba and harp over plucked bass and light hand percussion.", "morning to midnight acoustic talking chatting study chill");
	soundtrack("spare-room", "Spare Room", "Background", 82, 164, 14, "Lo-fi electric piano and a relaxed, slightly swung beat.", "talking chatting study chill");
	soundtrack("graph-paper", "Graph Paper", "Background", 108, 160, 22, "Soft electronic pulses and repeating glassy keys.", "talking chatting focus minimal");
	soundtrack("courtyard-shade", "Courtyard Shade", "Background", 92, 167, 43, "Nylon guitar over a light bossa rhythm with hand drums.", "talking chatting acoustic latin");
	soundtrack("paper-boats-piano", "Paper Boats (solo piano)", "Background", 68, 169, 11, "A close, quiet grand piano with space between phrases.", "acoustic calm study talking intimate");
	soundtrack("snow-in-the-orchard", "Snow in the Orchard", "Comfort", 58, 182, 42, "A quiet piano melody passes to the harp over soft strings.", "morning to midnight acoustic quiet calming comforting winter cozy sleep");
	soundtrack("folded-quilt", "Folded Quilt", "Comfort", 66, 175, 11, "A slow felt piano waltz with a low string countermelody.", "comforting calm soft sleep cozy");
	soundtrack("still-water", "Still Water", "Comfort", 56, 206, 41, "Drifting ambient chords and distant bells. No drums.", "comforting calm relaxing sleep meditation");
	soundtrack("small-hours", "Small Hours", "Comfort", 60, 160, 33, "A music box lullaby with soft keys and harp. No percussion.", "comforting calm relaxing sleep");
	soundtrack("paper-boats", "Paper Boats", "Comfort", 68, 169, 24, "Grand piano, cellos and violas over the soft wash of an ocean drum.", "acoustic strings comforting calm cinematic");
	soundtrack("snack-run", "Snack Run", "Break", 112, 137, 15, "A rubbery funk bass riff, guitar chops and playful keys.", "brb be right back intermission upbeat");
	soundtrack("meteor-league", "Meteor League", "Gaming", 156, 148, 30, "Fast breakbeats and a bright arcade synth lead.", "action drum and bass game chiptune");
	soundtrack("orchard-quest", "Orchard Quest", "Fantasy", 111, 156, 31, "A lilting folk tune for flute, harp and frame drum.", "gaming adventure rpg");
	soundtrack("palm-radio", "Palm Radio", "Chill", 80, 168, 16, "Laid-back dub with deep bass, steel pan and tape echoes.", "tropical reggae break brb");
	soundtrack("velvet-key", "Velvet Key", "Deep House", 118, 244, 11, "Warm electric keys, a swinging bass line and a vibraphone reply.", "night shift dj club electronic lounge chill pre-stream warmup F minor");
	soundtrack("steamglass", "Steamglass", "Deep House", 121, 222, 14, "Harp and soft bells drift over a shuffling beat and deep sub bass.", "night shift dj club electronic lounge chill background post-stream A minor");
	soundtrack("late-checkout", "Late Checkout", "Deep House", 123, 250, 15, "Short piano chords and a low organ riff over bouncing bass.", "night shift dj club electronic funky dance warmup pre-stream D minor");
	soundtrack("magnetic-north", "Magnetic North", "Melodic Techno", 124, 248, 21, "Cello gives way to a rolling synth sequence and a wide lead.", "night shift dj club electronic dark driving gaming E minor");
	soundtrack("helix-bloom", "Helix Bloom", "Melodic Techno", 126, 244, 22, "A five-note bell pattern shifts across the beat as the bass gathers weight.", "night shift dj club electronic hypnotic build gaming G minor");
	soundtrack("umbra-line", "Umbra Line", "Melodic Techno", 128, 225, 24, "Plucked cello and a dark bass pulse open into a violin break.", "night shift dj club electronic tense cinematic gaming F# minor");
	soundtrack("high-tide", "High Tide", "Progressive House", 125, 246, 41, "Piano and strings build to a bright, layered synth chorus.", "night shift dj club electronic edm uplifting starting soon pre-stream A major");
	soundtrack("aerial-silk", "Aerial Silk", "Progressive House", 127, 257, 31, "Rippling harp, a rising violin line and a long build back to the beat.", "night shift dj club electronic edm melodic dance pre-stream B minor");
	soundtrack("afterimage", "Afterimage", "Progressive House", 128, 255, 27, "Bright offbeat chords and a high synth hook with a quiet piano break.", "night shift dj club electronic edm upbeat dance celebration gaming Eb major");
	soundtrack("underpass-lights", "Underpass Lights", "Liquid Drum & Bass", 172, 223, 49, "Electric piano and violin ride a rolling breakbeat and deep bass.", "night shift dj club electronic liquid dnb drum and bass drum n bass jungle gaming C minor");
	soundtrack("cloudbank", "Cloudbank", "Liquid Drum & Bass", 174, 221, 8, "Vibraphone, harp and piano over quick drums and a smooth bass line.", "night shift dj club electronic liquid dnb drum and bass drum n bass sunny chill gaming F major");
	soundtrack("midnight-swim", "Midnight Swim", "Liquid Drum & Bass", 176, 218, 41, "A rippling bass line, clipped synth echoes and a half-time opening.", "night shift dj club electronic liquid dnb drum and bass drum n bass dark gaming E minor");
	soundtrack("copper-sun", "Copper Sun", "Afro House", 119, 258, 8, "Marimba and cello trade phrases over congas and a relaxed bass groove.", "night shift dj club electronic afrohouse warm sunset lounge percussion warmup A minor");
	soundtrack("rooftop-rain", "Rooftop Rain", "Afro House", 122, 252, 9, "Layered hand drums, wooden mallets and a piano melody that returns on vibes.", "night shift dj club electronic afrohouse percussion darbuka dance break D minor");
	soundtrack("marula-sky", "Marula Sky", "Afro House", 123, 265, 43, "Harp and marimba weave through rolling triplets on bongos and congas.", "night shift dj club electronic afrohouse percussion dance warm uplifting G dorian");
	soundtrack("metro-after-dark", "Metro after dark", "Stream themes", 122, 31.48, 12, "Late-night funk for conversation.", "talk broadcast funk");
	soundtrack("tea-room-trio", "Tea room trio", "Stream themes", 80, 36.0, 11, "Brushes, bass and soft guitar.", "cozy jazz break");
	soundtrack("bit-rush-countdown", "Bit rush countdown", "Stream themes", 120, 32.0, 33, "A ticking pulse for timed questions.", "trivia tension quiz timer");
	soundtrack("moon-castle-garden", "Moon castle garden", "Stream themes", 100, 38.4, 24, "Harp and strings for a quiet fantasy scene.", "fantasy harp medieval");
	soundtrack("bit-rush-overtime", "Bit rush overtime", "Stream themes", 120, 32.0, 30, "An urgent arcade finish.", "trivia final seconds");
	soundtrack("bit-rush-lobby", "Bit rush lobby", "Stream themes", 120, 32.0, 30, "A relaxed arcade groove between rounds.", "trivia waiting retro");
	// Include the short scene loops and listening-room records in the standalone library.
	var durations = { afterglow:113, "blue-hour":94, cabinet:92, credits:97, frost:87, horizon:104, lanterns:91,
		amberwood:96, cloverleaf:118, folio:107, limoncello:111, lotus:128, lull:148, mesa:83, peach:94, roots:96,
		seaglass:103, terrace:85, tidal:91, updraft:93, marigold:75, midnight:83, moss:110, nightline:78, open:103,
		orbit:128, quarters:85, relay:90, stages:98, sunroom:82, windows:101 };
	Object.keys(tempos).forEach(function (id) {
		var title = id.replace(/^listen-/, "");
		if (!durations[title]) return;
		if (!music[id]) music[id] = title.charAt(0).toUpperCase() + title.slice(1);
		soundtracks.push({ id:"music-"+id, loop:"music", track:id, name:music[id], category:"Scene music", bpm:tempos[id], duration:durations[title],
			art:14, tags:["scene", "music", "loop", id], description:"Instrumental loop from Overlay Studio.", url:file("music",id) });
	});
	var sceneBeds = {
		"distant-traffic":"Distant traffic",
		"canal-boat":"Canal boat",
		"inn":"Busy tavern",
		"orbiter":"Orbital cabin",
		"sleeper-car":"Sleeper carriage",
		"tea-shop":"Tea shop",
		"green-canopy":"Jungle canopy",
		"quiet-stack":"Library corner",
		"alpine-stream":"Alpine stream",
		"cave-drops":"Cave pools",
		"tent":"Camping in rain",
		"seaside-pier":"Under the pier"
	};
	var ambienceArt = {
		hearth:44, forest:43, meadow:46, night:48, snow:42, summit:5, city:50, "wet-street":50, cafe:53, rail:49,
		projector:37, workshop:33, bridge:7, drift:21, arcade:30, steam:49, paper:21, grove:43, festival:56, ice:42,
		"distant-traffic":50, inn:19, orbiter:7, "sleeper-car":49, "tea-shop":53, "green-canopy":46, "quiet-stack":21
	};
	Object.assign(ambience, sceneBeds);
	Object.keys(ambience).forEach(function (id) {
		soundtracks.push({ id:"ambience-"+id, loop:"ambience", track:id, name:ambience[id], category:"Ambience", art:ambienceArt[id] || 41,
			duration:sceneBeds[id] ? 30 : /^(brook|forest|glasshouse|hearth|night|rain|surf)$/.test(id) ? 39 : 31,
			tags:["scene", "ambience", "background", "loop", id], description:"Looping background sound.", url:file("ambience",id) });
	});
	function audioLink(profile, config, page) {
		var url = new URL("audio.html", page || new URL("../../overlays/view.html", base));
		if (/^(file|\w+-extension):$/.test(url.protocol)) url = new URL("../../overlays/audio.html", hosted);
		["music", "ambience"].forEach(function (kind) {
			var key = "ssn"+kind;
			if (!config[key] || !profile[kind]) return;
			url.searchParams.set(key, "1");
			url.searchParams.set(key+"track", track(config,profile,kind));
			url.searchParams.set(key+"vol", Math.round(level(config,kind)*100));
		});
		if (config.ssnduck && config.ssninput === "app" && config.ssnmic && config.ssnmusic) url.searchParams.set("ssnduck","app");
		return url.href;
	}
	set(studio, "pixelcrossing", "train", "rail", "nightline");
	set(studio, "pixelarrival", "station");
	set(studio, "nightqueue city", "", "city", "nightline");
	set(studio, "ferrywatch lastlighthouse", "", "harbour", "horizon");
	set(studio, "orbitaldock world2077 world2277 moonjanitor", "", "bridge", "orbit");
	set(studio, "deepspace lunarcastaway", "", "drift", "orbit");
	set(studio, "groovetrip liquidlight disco3d", "", "festival", "marigold");
	set(studio, "wilds habitats diorama tinyworld splat", "", "forest", "moss");
	set(studio, "island3d", "", "surf", "sunroom");
	set(studio, "lanterns3d", "", "night", "lanterns");
	set(studio, "fishtank", "", "reef", "afterglow");
	set(studio, "retro8 retro3d retrojourney pixelscenes", "", "meadow", "stages");
	set(studio, "retroplay", "jump", "arcade", "quarters");
	set(studio, "retrofight", "thump", "arcade", "relay");
	set(studio, "starpatrol", "zap", "bridge", "stages");
	set(studio, "hordes", "stomp", "arcade", "relay");
	set(studio, "relicparty", "power", "cave", "stages");
	set(studio, "arcadebreak tmnt tmntvan tmntrooftop tmntsewer tmntdam", "", "arcade", "quarters");
	set(studio, "northpolelayover", "", "snow", "frost");
	set(studio, "rainhouse", "", "glasshouse", "windows");
	set(studio, "starlightcinema", "", "projector", "blue-hour");
	set(studio, "lanternlake", "cast", "pond", "lanterns");
	set(studio, "fossilclub", "dig", "cave", "midnight");
	set(studio, "shuttersafari", "photo", "forest", "sunroom");
	set(studio, "pennyrain", "penny-drop");
	set(studio, "prizeladder", "prize-ticket");
	set(studio, "sparksprint", "overdrive");
	set(studio, "balloonparade", "lift-off");
	set(studio, "followgarden", "full-bloom");
	set(studio, "luckylines", "lucky-line");
	set(studio, "heartleague crownrush", "champion");
	set(studio, "heartexpress", "station");
	set(studio, "crystalbreak", "crystal");
	set(studio, "honeyjar", "bonus");
	set(studio, "crittercup", "finish");
	set(studio, "dragonhatch", "rare");
	set(studio, "pegparty", "level");
	set(studio, "velvetreveal", "reveal");
	set(studio, "heartreef", "bubbles");
	set(studio, "orbitrush", "warp");
	set(studio, "daredrop", "choose");
	set(studio, "snackstack", "bell");
	set(studio, "pandaclimb", "achievement");
	set(studio, "moonlitgate", "gate");
	set(studio, "shoutout", "welcome");
	set(studio, "coins3d", "coins");
	set(studio, "givingtree", "ornament", "snow", "frost");
	set(studio, "gingerbreadlane", "gift", "festival", "frost");
	set(studio, "midnightatlas", "nova", "drift", "afterglow");
	set(studio, "clover", "chomp", "meadow", "moss");
	set(studio, "pets", "hop");
	set(studio, "napcorner", "", "hearth", "afterglow");
	set(studio, "clock", "hour");
	set(studio, "countdown giveaway", "time");
	set(studio, "pomodoro", "focus", "paper", "windows");
	set(studio, "trivia", "reveal", "", "midnight");
	set(studio, "toast", "achievement");
	set(studio, "sleighflyby", "bell");
	set(studio, "winterstrip xmasfall xmasframe", "", "snow", "frost");
	set(studio, "scenetimer", "time");
	set(studio, "recap", "", "", "credits");
	set(studio, "bounce", "bounce");
	set(studio, "terminal", "key");
	set(studio, "cat", "chirp");
	set(studio, "dadjoke", "drum");
	set(studio, "lowerthirdfx", "rushby");
	set(studio, "seasonalvisitor", "snow");
	set(studio, "trophy3d", "champion");
	set(studio, "skyfall", "party");
	set(studio, "kaiju", "rumble", "city", "stages");
	set(studio, "ambient", "", "", "afterglow");
	set(studio, "slideshow", "", "", "blue-hour");
	// These have an existing clip selector. Keep its original default, including "No sound".
	var alternates = {
		winner:["champion","Champion fanfare"], fireworks:["firework","Opening burst"], namedraw:["reel","Reel spinning"],
		podium:["finish","Finish line fanfare"], moment:["rushby","Fast pass"], raid:["warp","Warp in"], auction:["coins","Coins fall"],
		numberdraw:["rattle","Numbers rattling"], dice:["dice","Dice roll"], spinner:["reel","Reel spinning"],
		coinflip:["shard","Metallic flip"], carddraw:["shuffle","Cards shuffled"], listdraw:["slot","Reel ticks"],
		crystalball:["aurora","Crystal chime"], rps:["steps","Three taps"],
		tomatosplat:["splat","Wet splat"], donuttoss:["donuts","Pastry bounces"], glassbreak:["glass","Shattering pane"],
		ufopickup:["beam","Tractor beam"], cookieheist:["cookie","Skid and crunch"], popcornpanic:["popcorn","Popping kernels"],
		krakenink:["ink","Ink splash"], cuckoocall:["cuckoo","Cuckoo clock"], potionspill:["potion","Bubbling potion"],
		prizeclaw:["claw","Claw motor"], pinataparty:["pinata","Candy spill"], nutcrackerdrum:["drum","Toy snare"],
		northpoleparcel:["steam","Steam whistle"], midnightspire:["firework","Midnight burst"], penguintoast:["toast","New year toast"],
		frostmimic:["mimic","Chest chomp"], followburst:["welcome","Hello chimes"], subforge:["achievement","New achievement"],
		giftdrop:["gift","Present opens"], tipchest:["tip","Coin reward"], cheergems:["gem","Gem drop"], stickerpop:["popcorn","Pop cascade"],
		neonthanks:["party","Party bells"], raidfleet:["warp","Warp in"], tipplane:["pass","Fly past"], levelup:["level","Arcade level"],
		clink:["toast","Glass toast"], meteor:["boom","Meteor impact"], dragon:["gust","Wing gust"], vault:["dock","Vault latch"],
		launch:["jet","Jet thrust"], storm:["rumble","Low rumble"], supernova:["nova","Star cluster"]
	};

	var results = {
		namedraw:["champion","Champion fanfare"], numberdraw:["reveal","Answer reveal"], dice:["land","Landing notes"],
		spinner:["win","Arcade win"], coinflip:["coins","Coin landing"], carddraw:["snap","Card snap"],
		listdraw:["finish","Finish line fanfare"], crystalball:["nova","Star cluster"], rps:["impact","Impact"]
	};

	function scene(id, c) {
		if (id === "audio") return studio.audio;
		if (id === "listening") return listeningRooms[c.scene] || studio.listening;
		var ref = studio[id] || {}, s = { sfx:ref.sfx, ambience:ref.ambience, music:ref.music };
		var place = c.scene || c.backdrop || c.engine || c.world || "";
		if (id === "skyfall") s.sfx = { coins:"coins", money:"shuffle", mixed:"coins", leaves:"leaves", petals:"bloom", snow:"snow" }[c.kind] || "party";
		if (c.vehicle === "boat") {
			s.sfx = "ferry";
			if (s.ambience) { s.ambience = "harbour"; s.music = "lanterns"; }
		}
		if (s.ambience) {
			if (/reef|koi|pelagia|jelly|aquarium|shoal|sewer/.test(place)) s.ambience = place === "koi" ? "pond" : "reef";
			else if (/dock|barge|harbo[u]?r|lighthouse|causeway|ferry/.test(place)) s.ambience = "harbour";
			else if (/beach|island|sea$|swell/.test(place)) s.ambience = "surf";
			else if (/storm|rain|kitchen|umbrella|washhouse/.test(place)) s.ambience = "rain";
			else if (/space|galaxy|planetrise|warp|starship|nebula|moon/.test(place)) s.ambience = "drift";
			else if (/snow|sk[iy]hill|winter|christmas|chairlift/.test(place)) s.ambience = "snow";
			else if (/fireplace|camp|hearth|embers|lava/.test(place)) s.ambience = "hearth";
			else if (/forest|tree|grove|sakura|bonsai|garden/.test(place)) s.ambience = "forest";
			else if (/tunnel|canyon|dungeon|castle|maze/.test(place)) s.ambience = "cave";
			else if (/ice|frozen/.test(place)) s.ambience = "ice";
			else if (/rail|subway|train/.test(place)) s.ambience = "rail";
			else if (/arcade|game|crt|flappy/.test(place)) s.ambience = "arcade";
			else if (/city|road|parking|junction|terminal|interchange|tokyo|diner/.test(place)) s.ambience = "city";
			else if (/cafe|coffee|bakery|market|village/.test(place)) s.ambience = "cafe";
			else if (/mountain|cloud|desert|lookout|dunes|valley/.test(place)) s.ambience = "summit";
			else if (/clock|escapement|gear|robot|mill/.test(place)) s.ambience = "workshop";
			else if (/fireflies|night/.test(place)) s.ambience = "night";
			if (c.weather === "rain") s.ambience = s.ambience === "city" ? "wet-street" : "rain";
			if (c.weather === "snow") s.ambience = "snow";
			var hour = new Date().getHours();
			var night = c.time === "night" || (c.time === "local" && (hour < 6 || hour >= 20));
			if (night && /^(meadow|forest|pond)$/.test(s.ambience)) s.ambience = "night";
			if (id === "screen" || id === "vscreen" || id === "backdrop" || id === "photo") {
				if (/ending|thanks for watching|offline/i.test(c.title || "")) s.music = "credits";
				else if (s.ambience === "arcade") s.music = "quarters";
				else if (s.ambience === "snow") s.music = "frost";
				else if (s.ambience === "rain" || s.ambience === "hearth") s.music = "windows";
				else if (s.ambience === "city") s.music = "nightline";
			}
		}
		return s;
	}

	set(games,"lanternlake","cast","pond","lanterns");
	set(games,"fossilclub","dig","cave","midnight");
	set(games,"shuttersafari","photo","forest","sunroom");
	set(games,"musicalchairs","win","","cabinet");
	set(games,"turbobluff","vroom","","relay");
	set(games,"echokeep","unlock","cave","midnight");
	set(games,"honeycomb","peg","","stages");
	set(games,"vowelvault linkword mirrorflip gemmath wiretrail","reveal","","midnight");
	set(games,"lanternlift","gust","summit","horizon");
	set(games,"reefrush","bubbles","reef","sunroom");
	set(games,"skiweave","rush","snow","relay");
	set(games,"orbitdash","boost","bridge","relay");
	set(games,"marblerace grandprix petrace derby","finish","","relay");
	set(games,"chatchess mateinone fourinarow","piece","","windows");
	set(games,"chatstreamer howmany beatyesterday chatbrain quiznight cluedrop sneakpeek emojicharades","answer","","midnight");
	set(games,"trivia","reveal","","midnight");
	set(games,"pixelpals bitbunch pixelheroes chatcrowd","jump","","quarters");
	set(games,"monstermob","chomp","","stages");
	set(games,"petparade","paw","meadow","sunroom");
	set(games,"botsquad","robot","workshop","stages");
	set(games,"moonwalkers","jet","drift","orbit");
	set(games,"pocketheadlines backseatmanual starline kiteparade counterweight signalbox shadowtheatre deadletteroffice tidemarket nightcourier prismpress","lock","","midnight");
	set(games,"dontwakethedragon spotthechange guessthesketch lastballoon streambingo quickcall","reveal","","cabinet");
	set(games,"chatminigolf clawmachine","land","arcade","cabinet");
	set(games,"predictions jackpot crash slots duel","coins","","nightline");
	set(games,"snowballfight trimthetree christmasmouse cranberryturkey","snow","snow","frost");
	set(games,"redlightgreenlight cliffclimb skydrop keepitup","jump","","relay");
	set(games,"streamboss towerduel pixelbattle chatwars","impact","","stages");
	set(games,"rollcall groupphoto podium frontrow encore","party","","open");
	set(games,"aquarium","bubbles","reef","afterglow");
	set(games,"pegdrop","peg","","stages");
	set(games,"chatblocks","block","","quarters");
	set(games,"mazeraid","steps","cave","stages");
	set(games,"fireflycatch","twinkle","night","lanterns");
	set(games,"cometrally","boost","drift","relay");
	set(games,"signallock crowdquest minorityclub tugofwar crewkitchen beaconrelay meteorshield memoryparade oddoneout sumsquad rockpapershowdown wordshuffle numberhunt","round","","stages");
	set(games,"spampower","champion","","quarters");
	set(games,"emojirain","bubbles","","quarters");
	set(games,"wordstorm","plip","","quarters");
	set(games,"chaosmode","warp","","quarters");
	set(games,"colorsymphony","aurora","","quarters");
	set(games,"memorylane","photo","","quarters");
	set(games,"wordchain","bonus","","quarters");
	set(games,"emojitower","drop","","quarters");
	set(games,"colorwars","ink","","quarters");
	set(games,"treasurehunt","coins","","quarters");
	set(games,"dancingparade","party","","quarters");
	set(games,"chickenroyale","wing","","quarters");
	set(games,"chatgarden","bloom","meadow","moss");
	set(games,"seismograph quakecity chatvolcano","rumble","","horizon");
	set(games,"hypeflight hyperocket","jet","","relay");
	set(games,"chatcampfire","spark","hearth","windows");
	set(games,"rotation","round","arcade","stages");
	set(games,"drawresult","champion");
	set(games,"pollresult","reveal");

	var labels = { sfx:"Sound effects", ambience:"Ambience", music:"Music" };
	var levels = { sfx:45, ambience:30, music:28 };
	function fields(profile) {
		var list = [];
		Object.keys(labels).forEach(function (kind) {
			if (!profile[kind]) return;
			var key = "ssn" + kind, show = {};
			show[key] = true;
			list.push({ key:key, label:labels[kind], type:"bool", default:false, group:"Sound", listen:kind, keep:true });
			if (kind !== "sfx") {
				var names = kind === "ambience" ? ambience : music;
				var options = [["", "Match scene"]].concat(Object.keys(names).map(function (id) { return [id,names[id]]; }));
				list.push({ key:key+"track", label:kind === "music" ? "Track" : "Environment", type:"select", group:"Sound", default:"", options:options, show:show, keep:true });
			}
			list.push({ key:key+"vol", label:labels[kind]+" volume (%)", type:"range", group:"Sound", default:levels[kind], min:0, max:100, step:1, show:show, keep:true });
		});
		return list;
	}
	function register(def) {
		if (studio[def.id]) def.fields = def.fields.concat(fields(studio[def.id]));
		var alt = alternates[def.id];
		if (!alt) return;
		def.fields.forEach(function (field) {
			var option = field.key === "sound" ? alt : /^(land|win)sound$/.test(field.key) ? results[def.id] : null;
			if (option && field.type === "select") {
				field.options = field.options.concat([["studio-"+option[0],option[1]]]);
				field.listenClip = field.key;
			}
		});
	}
	function file(kind, name) {
		if (kind === "clip") return new URL("../catalog/"+name+".mp3", base).href;
		var folder = kind === "sfx" ? "fx" : kind;
		// Only short effects ship in the extension ZIP.
		var root = kind !== "sfx" && /-extension:$/.test(base.protocol) ? hosted : base;
		return new URL(folder+"/"+name+".ogg", root).href;
	}
	// An extracted ZIP can also be opened directly from disk. Prefer a local track when present.
	function playAudio(audio) {
		return audio.play().catch(function (error) {
			if (base.protocol === "file:" && audio.error && audio.error.code === 4 &&
				audio.src.indexOf(base.href) === 0 && audible()) {
				var path = audio.src.slice(base.href.length);
				if (/^(ambience|music)\/[a-z0-9-]+\.ogg$/.test(path)) {
					audio.src = hosted + path;
					return audio.play();
				}
			}
			throw error;
		});
	}
	function level(c, kind) {
		var v = c["ssn"+kind+"vol"];
		return Math.min(100, Math.max(0, v == null || !isFinite(v) ? levels[kind] : Number(v))) / 100;
	}
	function track(c, profile, kind) {
		var choice = c["ssn"+kind+"track"];
		var names = kind === "music" ? music : ambience;
		return kind !== "sfx" && Object.prototype.hasOwnProperty.call(names, choice) ? choice : profile[kind];
	}
	var listening;
	function stopListen() {
		if (listening) listening();
	}
	function listen(button, profile, kind, c) {
		var stopping = button.getAttribute("aria-pressed") === "true";
		stopListen();
		if (stopping) return;
		var clip = /^(sound|winsound|landsound)$/.test(kind);
		var name = clip ? c[kind] : track(c,profile,kind);
		var volume = clip ? c[kind === "landsound" ? "landvolume" : "volume"] : level(c,kind);
		if (!name) return;
		if (clip) {
			kind = "clip";
			if (name.indexOf("studio-") === 0) { name = name.slice(7); kind = "sfx"; }
		}
		var audio = new Audio(file(kind,name)), label = button.textContent;
		audio.volume = volume;
		button.textContent = "Stop";
		button.setAttribute("aria-pressed","true");
		var unduck = kind === "music" && c.ssnduck && (c.ssnmic || c.sync === "app") && duckMusic(false,function (factor) { audio.volume = volume * factor; });
		var timer = setTimeout(stop, 16000);
		function stop() {
			if (listening !== stop) return;
			listening = null;
			clearTimeout(timer);
			if (unduck) unduck();
			audio.pause();
			button.textContent = label;
			button.setAttribute("aria-pressed","false");
		}
		listening = stop;
		audio.onended = stop;
		playAudio(audio).catch(function () { if (listening === stop) { stop(); button.textContent = "Retry"; } });
	}
	var player = null, visible = true, active = true, onScene = true, inCycle = true, foreground = true;
	var inRotation = window.name === "ssn-game-rotation" && window.parent !== window;
	function audible() {
		return visible && active && onScene && inCycle && foreground && !document.hidden &&
			(!inRotation || (window.frameElement && window.frameElement.style.opacity === "1"));
	}
	// Ramp down quickly and return slowly between phrases. Ambient beds and cues stay independent.
	function duckMusic(app, apply) {
		var last = -Infinity, factor = 1, disconnect;
		if (app && window.SSNMic) disconnect = SSNMic.followApp(function (volume) {
			if (volume > .012) last = performance.now();
		});
		var timer = setInterval(function () {
			var mic = window.SSO && (SSO.mic || SSO.testMic);
			var talking = app ? performance.now() - last < 350 : mic && mic.live && mic.talking;
			var target = talking ? .25 : 1;
			if (factor === target) return;
			factor += (target - factor) * (talking ? .38 : .095);
			if (Math.abs(target - factor) < .005) factor = target;
			apply(factor);
		},40);
		return function () { clearInterval(timer); if (disconnect) disconnect(); };
	}

	// The library preview and the OBS page use the same two players. Only catalog IDs are accepted.
	function playlist(ids, options, changed, failed) {
		var tracks = [], queue = [], current, following, fade = 0, factor = 1, timer, unduck;
		var running = false, disposed = false, failures = 0;
		var seconds = Math.max(0,Math.min(10,Number(options.fade) || 0));
		var volume = level(options,"music");
		ids.slice(0,soundtracks.length).forEach(function (id) {
			var item = soundtracks.find(function (track) { return track.id === id; });
			if (item && tracks.indexOf(item) < 0) tracks.push(item);
		});
		if (!tracks.length) return null;
		function next() {
			if (!queue.length) {
				queue = tracks.slice();
				if (options.shuffle) {
					for (var i = queue.length - 1; i > 0; i--) {
						var j = Math.floor(Math.random() * (i+1)), temp = queue[i];
						queue[i] = queue[j]; queue[j] = temp;
					}
					if (current && queue[0] === current.track) queue.push(queue.shift());
				}
			}
			var track = queue.shift(), audio = new Audio(track.url);
			audio.volume = 0;
			audio.loop = tracks.length === 1;
			return { track:track, audio:audio };
		}
		function release(item) {
			if (!item) return;
			item.audio.ontimeupdate = item.audio.onended = item.audio.onerror = null;
			item.audio.pause();
			item.audio.removeAttribute("src");
			item.audio.load();
		}
		function mix() {
			current.audio.volume = volume * factor * (1-fade);
			if (following) following.audio.volume = volume * factor * fade;
		}
		function play(item) {
			playAudio(item.audio).then(function () {
				if (disposed || (item !== current && item !== following)) return;
				failures = 0;
				item.audio.onerror = skip;
			}).catch(skip);
			function skip(error) {
				if (disposed || !running || (item !== current && item !== following) || error.name === "AbortError") return;
				if (++failures >= tracks.length || error.name === "NotAllowedError") {
					pause();
					if (failed) failed();
				} else if (item === current) advance();
				else { release(following); following = null; fade = 0; mix(); }
			}
		}
		function advance() {
			if (!running) return;
			var pending = following;
			release(current);
			current = pending || next();
			following = null;
			fade = 0;
			announce();
			if (!pending) play(current);
		}
		function announce() {
			mix();
			current.audio.onended = advance;
			if (changed) changed(current.track,current.audio);
		}
		function step() {
			if (current.audio.ended) { advance(); return; }
			// Streaming Ogg files may report Infinity until playback reaches the end.
			var duration = current.audio.duration;
			if (!isFinite(duration)) duration = current.track.duration;
			var left = duration - current.audio.currentTime;
			if (left <= seconds && !following) {
				following = next();
				play(following);
			}
			if (following) {
				if (left > seconds) {
					queue.unshift(following.track);
					release(following);
					following = null;
					fade = 0;
				} else if (following.audio.readyState >= 2) fade = Math.max(0,Math.min(1,1-left/seconds));
				mix();
			}
		}
		function pause() {
			running = false;
			clearInterval(timer);
			current.audio.pause();
			if (following) following.audio.pause();
		}
		function sync() {
			if (disposed || running === audible()) return;
			if (!audible()) { pause(); return; }
			running = true;
			play(current);
			if (following) play(following);
			if (tracks.length > 1 && seconds) timer = setInterval(step,50);
		}
		current = next();
		announce();
		if (options.duck) unduck = duckMusic(true,function (value) { factor = value; mix(); });
		sync();
		return {
			sync:sync, next:advance,
			volume:function (value) { volume = value; mix(); },
			dispose:function () {
				disposed = true;
				pause();
				if (unduck) unduck();
				release(current);
				release(following);
			}
		};
	}
	function stop() {
		if (!player) return;
		player.dispose();
		player = null;
	}
	function sync() { if (player) player.sync(); }
	function start(id, c, ctx, game) {
		stop();
		if (params.has("preview") || params.has("demo") || (ctx && (ctx.preview || (ctx.hosted && !ctx.studioAlert)))) return;
		var profile = game ? games[id] : scene(id,c), alt = !game && alternates[id];
		if (!profile) return;
		if (game) {
			var config = {};
			params.forEach(function (value,key) { if (/^ssn(sfx|music|ambience)(vol|track)$/.test(key)) config[key] = value; });
			if (id === "lanternlake" || id === "shuttersafari" || id === "fossilclub") {
				config.weather = params.get("weather");
				config.time = params.get("time") || "cycle";
				config.daylength = Math.max(1, Math.min(60, Number(params.get("daylength")) || 6));
				profile = scene(id,config);
			}
			c = config;
		}
		var chosen = alt && c.sound === "studio-"+alt[0];
		var result = !game && results[id];
		var resultChosen = result && (c.landsound || c.winsound) === "studio-"+result[0];
		function enabled(kind) { return profile[kind] && params.get("ssn"+kind) === "1" && level(c,kind) > 0; }
		var gain = enabled("sfx") ? level(c,"sfx") : 0;
		if (!chosen && !resultChosen && !gain && !enabled("ambience") && !enabled("music")) return;
		var loops = [], effects = [], next = {}, last = -Infinity, ambientTimer, stopped = false;
		var chairs = game && id === "musicalchairs", dancing = !chairs;
		var unduck, fade, currentPhase = "lobby";
		var adaptive = game && id === "trivia" && enabled("music") && !c.ssnmusictrack && params.get("ssnadaptive") === "1";
		function loop(kind, phase) {
			if (!enabled(kind)) return;
			var name = phase ? "bit-rush-" + phase : track(c,profile,kind);
			var src = phase === "winner" ? new URL("../stream/sting-bit-rush-winner.mp3", base).href : file(kind,name);
			var item = { kind:kind, phase:phase, audio:new Audio(src), playing:false };
			item.audio.loop = phase !== "winner";
			item.audio.volume = level(c,kind);
			if (kind === "music" && c.ssnduck && (c.ssnmic || (id === "listening" && c.sync === "app") || id === "audio")) {
				var volume = item.audio.volume;
				unduck = duckMusic(id === "audio",function (factor) { item.audio.volume = volume * factor; });
			}
			if (id === "listening" && kind === "music" && ctx) ctx.soundtrack = { audio:item.audio, bpm:tempos[name] };
			loops.push(item);
		}
		loop("ambience");
		if (adaptive) {
			["lobby","countdown","overtime","winner"].forEach(function (phase) { loop("music",phase); });
		} else loop("music");
		function triviaMusic(phase) {
			if (!adaptive || stopped || currentPhase === phase) return;
			clearInterval(fade);
			currentPhase = phase;
			var start = performance.now();
			loops.forEach(function (item) {
				item.from = item.playing ? item.audio.volume : 0;
				if (item.phase === phase) {
					item.audio.currentTime = 0;
					item.audio.volume = item.from;
				}
			});
			fade = setInterval(function () {
				var t = Math.min(1, (performance.now() - start) / 240);
				loops.forEach(function (item) {
					var target = item.phase === phase ? level(c,"music") : 0;
					item.audio.volume = item.from * (1-t) + target * t;
				});
				if (t === 1) {
					clearInterval(fade);
					fade = null;
					update();
				}
			}, 20);
			update();
		}
		function quiet() {
			effects.forEach(function (a) { a.pause(); });
			effects.length = 0;
		}
		function update() {
			var show = !stopped && audible();
			if (!show) quiet();
			loops.forEach(function (item) {
				var play = show && (item.kind !== "music" || dancing);
				if (item.phase && item.phase !== currentPhase && !(fade && item.playing && item.from)) play = false;
				if (play === item.playing) return;
				item.playing = play;
				if (play) playAudio(item.audio).catch(function () { item.playing = false; });
				else item.audio.pause();
			});
		}
		function play(name, volume, gap, rate, catalog) {
			if (!volume || stopped || !audible() || !/^[a-z0-9-]+$/.test(name)) return;
			var now = performance.now();
			if (now < next[name] || now - last < 78 || effects.length >= 3) return;
			last = now;
			next[name] = now + (gap == null ? 380 : gap);
			var a = new Audio(file(catalog ? "clip" : "sfx",name));
			effects.push(a);
			function release() {
				var i = effects.indexOf(a);
				if (i !== -1) effects.splice(i,1);
			}
			a.onended = a.onerror = release;
			a.volume = Math.max(0,Math.min(1,volume));
			if (rate) { a.preservesPitch = false; a.playbackRate = rate; }
			a.play().catch(release);
		}
		// Sparse background details, independent of chat and of the game's random choices.
		var accents = { forest:"spring-birds", meadow:"spring-birds", night:"owl-hoot", harbour:"seagulls", surf:"seagulls", snow:"winter-wind", grove:"owl-hoot", glasshouse:"thunder-clap", rain:"thunder-clap" };
		var began = performance.now();
		function detail() {
			var bed = track(c,profile,"ambience");
			var nature = /^(forest|meadow|pond|night)$/.test(bed) && !c.ssnambiencetrack &&
				(c.time === "local" || (c.time === "cycle" && c.daylength));
			if (!accents[bed] && !nature) return;
			ambientTimer = setTimeout(function () {
				var accent = accents[bed];
				if (nature) {
					var hour = c.time === "local" ? new Date().getHours() : (17.8 + (performance.now()-began)*.0004/c.daylength) % 24;
					accent = hour < 6 || hour >= 20 ? "owl-hoot" : "spring-birds";
				}
				if (accent) play("sfx-"+accent,level(c,"ambience")*.27,30000,1,true);
				detail();
			}, 35000 + (Date.now() % 41003));
		}
		if (enabled("ambience")) detail();
		player = {
			sync:update,
			triviaMusic:triviaMusic,
			clip:function (name,volume) {
				if ((chosen && name === alt[0]) || (resultChosen && name === result[0])) play(name,volume);
			},
			cue:function (name,gap,rate) { play(name || profile.sfx,gain,gap,rate); },
			music:function (on) { dancing = on; update(); },
			dispose:function () {
				stopped = true;
				if (unduck) unduck();
				clearInterval(fade);
				clearTimeout(ambientTimer);
				update();
				loops.forEach(function (item) { item.audio.removeAttribute("src"); item.audio.load(); });
			}
		};
		update();
	}
	window.SSNSound = {
		register:register, scene:scene, audioLink:audioLink, games:games, labels:labels, levels:levels,
		soundtracks:soundtracks, playAudio:playAudio, playlist:playlist,
		start:start, stop:stop, listen:listen, stopListen:stopListen,
		clip:function (id,volume) { if (player) player.clip(id.slice(7),volume); },
		cue:function (name,gap,rate) { if (player) player.cue(name,gap,rate); },
		music:function (on) { if (player) player.music(on); },
		triviaMusic:function (phase) { if (player) player.triviaMusic(phase); },
		show:function (show) { onScene = show; sync(); },
		cycle:function (show) { inCycle = show; sync(); }
	};
	if (script.dataset.loops != null) {
		// An audio-only OBS source accepts named local loops, never an arbitrary media URL.
		var config = {};
		["music","ambience"].forEach(function (kind) {
			var key = "ssn"+kind, id = params.get(key+"track");
			if (Object.prototype.hasOwnProperty.call(kind === "music" ? music : ambience,id)) {
				config[key+"track"] = id;
				config[key+"vol"] = params.get(key+"vol");
			}
		});
		studio.audio = { music:config.ssnmusictrack, ambience:config.ssnambiencetrack };
		config.ssnduck = params.get("ssnduck") === "app";
		if (params.has("ssnplaylist") && !params.has("preview") && !params.has("demo") && window.parent === window) {
			player = playlist(params.get("ssnplaylist").split(","),{
				fade:params.get("ssnfade"), shuffle:params.get("ssnshuffle") === "1",
				ssnmusicvol:params.get("ssnmusicvol"), duck:config.ssnduck
			});
		} else start("audio",config);
	}
	if (script.dataset.game && script.dataset.game !== "rotation") start(script.dataset.game,{},null,true);
	if (!params.has("ssnplaylist") && !params.has("ssnsfx") && !params.has("ssnambience") && !params.has("ssnmusic") &&
		!["sound","landsound","winsound"].some(function (key) { return /^studio-/.test(params.get(key)); })) return;
	window.addEventListener("obsSourceVisibleChanged",function (e) { visible = !e.detail || e.detail.visible !== false; sync(); });
	window.addEventListener("obsSourceActiveChanged",function (e) { active = !e.detail || e.detail.active !== false; sync(); });
	document.addEventListener("visibilitychange",sync);
	window.addEventListener("pagehide",function () { foreground = false; sync(); stopListen(); });
	window.addEventListener("pageshow",function () { foreground = true; sync(); });
	window.addEventListener("pointerdown",sync);
	window.addEventListener("keydown",sync);
	if (inRotation && window.frameElement) {
		new MutationObserver(sync).observe(window.frameElement,{attributes:true,attributeFilter:["style"]});
	}
})();

