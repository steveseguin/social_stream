/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var A = SSO.arcade, K = SSO.kit;
	function trip(id, name, description, play, styles) {
		A.register({
			id: id, name: name, category: "worlds", description: description,
			libs: ["overlays/templates/field-trips-play.js?v=1", "overlays/templates/" + id + ".js?v=1"],
			fields: A.roomFields.concat([
				play,
				{key:"idleplay", label:"Play when quiet", type:"bool", group:"Game", default:true, help:"The guide takes a turn after 30 quiet seconds. Guide turns never earn viewer scores."},
				{key:"names", label:"Viewer names", type:"bool", group:"Game", default:true},
				{key:"cheers", label:"Celebrate follows, raids and support", type:"bool", group:"Game", default:true},
				{key:"time", label:"Time of day", type:"select", group:"Scene", default:"cycle",
					options:[["cycle","Day and night cycle"],["local","Local time"],["dawn","Dawn"],["day","Day"],["dusk","Dusk"],["night","Night"]]},
				{key:"daylength", label:"Minutes per day", type:"range", group:"Scene", default:6, min:1, max:60, step:1, show:{time:"cycle"}},
				{key:"weather", label:"Weather", type:"select", group:"Scene", default:"clear",
					options:[["clear","Clear"],["rain","Rain"],["snow","Snow"],["fireflies","Fireflies"]]},
				{key:"title", label:"Break message", type:"text", group:"Text", default:""}
			], K.breakClockFields, [
				{key:"hints", label:"Chat instructions", type:"bool", group:"Text", default:true},
				{key:"calm", label:"Reduced effects", type:"bool", group:"Motion", default:false},
				{key:"fps", label:"Frame rate", type:"select", group:"Motion", default:"30", options:[["30","30 fps"],["24","24 fps"],["20","20 fps"],["15","15 fps"]]},
				K.CANVAS_FIELD
			]),
			presets: styles.map(function (row) {
				var p = A.preset(row[1], row[2], ["pixel-art","field trips","cozy", row[3] || "nature"]);
				p.thumbnail = "thumbs/" + id + "-" + row[0] + ".webp";
				return p;
			})
		}, function (host, c, ctx) {
			SSO.trips.play(host, c, ctx, id, name);
		});
	}
	trip("lanternlake", "Lantern Lake", "Fish alongside a dock cat. Type !cast 1, 2 or 3 for the shallows, lily pads or deep water. Collect eight species and beat the lake record.",
		{key:"reeltime", label:"Seconds to reel in", type:"range", group:"Game", default:5, min:3, max:15, step:1}, [
			["pier","Lantern Lake",{}],
			["moon","Moonlight fishing",{time:"night",weather:"fireflies"}],
			["ice","Snow over the pier",{time:"dawn",weather:"snow"},"winter"],
			["break","Fishing break",{time:"local",title:"Be right back",clock:"timer",weather:"rain"},"brb"],
			["dawn","First cast",{title:"Starting soon",time:"dawn",clock:"timer",countminutes:3}],
			["tall","Lantern Lake vertical",{canvas:"tall",time:"dusk",weather:"fireflies"},"vertical"]
		]);
	trip("fossilclub", "Fossil Club", "Dig through a canyon together. Type !dig 1 to !dig 5 to send the drill into a column. Rebuild a giant skeleton and earn points for finds.",
		{key:"diglayers", label:"Layers per column", type:"range", group:"Game", default:4, min:3, max:7, step:1}, [
			["camp","Fossil Club",{}],
			["night","Midnight excavation",{time:"night",weather:"fireflies"}],
			["desert","Red rock canyon",{time:"day",diglayers:6}],
			["break","Dig site break",{title:"Be right back",clock:"timer",time:"local"},"brb"],
			["sunrise","Expedition starting soon",{title:"Starting soon",clock:"timer",time:"dawn",diglayers:3}],
			["tall","Pocket dig site",{canvas:"tall",time:"dusk",diglayers:5},"vertical"]
		]);
	trip("shuttersafari", "Shutter Safari", "Spot the requested animal before the camera clicks. Type !snap 1, 2 or 3. Build a wildlife album together and score a bonus for spotting it first.",
		{key:"snaptime", label:"Seconds per photo", type:"range", group:"Game", default:16, min:6, max:60, step:1}, [
			["trail","Shutter Safari",{}],
			["snow","Winter wildlife",{time:"day",weather:"snow"},"winter"],
			["afterdark","Night watch",{time:"night",weather:"fireflies"}],
			["break","Forest photo break",{title:"Be right back",time:"local",clock:"timer",weather:"fireflies"},"brb"],
			["rain","Rainforest starting soon",{title:"Starting soon",weather:"rain",clock:"timer",time:"day"}],
			["tall","Shutter Safari vertical",{canvas:"tall",time:"dawn"},"vertical"]
		]);
})();
