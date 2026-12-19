/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	// Append after the preset packs so existing gallery return links keep their indices.
	function pair(type, frameName, label, preset) {
		var design = SSO.get(type), frames = SSO.get("frame");
		if (!design) return;
		design.presets.push(preset);
		if (!frames) return;
		var frame = frames.presets.find(function (item) { return item.name === frameName; });
		if (!frame) return;
		frame.companion = { type: type, name: preset.name, label: label };
		preset.companion = { type: "frame", name: frame.name, label: "Matching webcam frame" };
	}
	pair("countscreen", "Grid marshal", "Starting Soon screen", { name: "Grid marshal Starting Soon", thumbnail: "thumbs/gallery/grid-marshal.webp", tags: ["gaming", "retro", "pro"], values: { style: "marshal", title: "Starting soon", endtext: "Starting shortly", accent: "ff724b", fg: "f6eacb", c1: "111e20", c2: "243736", dim: 0, urgent: false, font: "Barlow Condensed" } });
	pair("nowplaying", "Velvet FM", "Now Playing card", { name: "Velvet FM Now Playing", thumbnail: "thumbs/gallery/velvet-fm.webp", tags: ["music", "retro", "elegant"], values: { style: "velvetfm", tracks: "Mara Vale - After Hours\nEast Window - A Light on the Dial", font: "Inter", fontsize: 32, bg: "173633", bgopacity: 0.95, fg: "fff1d3", accent: "ffa17d" } });
	pair("screen", "Night heron", "BRB screen", { name: "Night heron BRB", thumbnail: "thumbs/gallery/night-heron.webp", tags: ["cozy", "elegant", "nature"], values: { backdrop: "night-heron", title: "Be right back", subtitle: "", minutes: 0, endtext: "Back shortly", layout: "split", font: "Cinzel", fontsize: 114, fg: "fff1d3", accent: "f2d6a0", c1: "253c48", c2: "567c75", c3: "ead9af", dim: 0 } });
	pair("lowerthird", "Director's slate", "Guest nameplate", { name: "Director's slate guest nameplate", thumbnail: "thumbs/gallery/directors-slate-guest.webp", tags: ["retro", "pro"], values: { style: "slate", name: "Maya Park", tagline: "Guest  /  Film editor", bg: "263235", fg: "fff4d6", fg2: "e4ca87", accent: "eabc57", fontsize: 54 } });
	pair("screen", "Emerald fanlight", "Stream ending screen", { name: "Emerald fanlight sign-off", thumbnail: "thumbs/gallery/emerald-signoff.webp", tags: ["retro", "elegant"], values: { backdrop: "emerald-fanlight", title: "Fin", subtitle: "Thank you for watching", minutes: 0, layout: "split", fg: "ffedc2", accent: "e5b965", dim: 0, font: "Cinzel", fontsize: 142 } });
	var frames = SSO.get("frame");
	if (frames) frames.presets.push({
		name: "Palm Run motel frame - GTA 6", tags: ["gta6", "gaming", "retro"], thumbnail: "thumbs/frames/palm-run.webp",
		values: { style: "cam-palmrun", color: "54efe2", color2: "ff816e", width: 8, radius: 12, inset: 9, tag: "Palm Run", tagpos: "bottom-center", tagbg: "173139", tagfg: "ffedc8", font: "Barlow Condensed", fontsize: 21 }
	});
	pair("screen", "Palm Run motel frame - GTA 6", "Starting Soon screen", { name: "Palm Run Starting Soon - GTA 6", thumbnail: "thumbs/gallery/palm-run-start.webp", tags: ["gta6", "gaming", "retro"], values: { backdrop: "palm-run", title: "Starting soon", subtitle: "", endtext: "Starting shortly", layout: "split", fg: "ffe7c4", accent: "76f3e7", dim: 0, font: "Barlow Condensed", fontsize: 146, upper: true } });
	pair("lowerthird", "Shortwave dial", "Roleplay nameplate", { name: "Marina dispatch RP - GTA 6", thumbnail: "thumbs/gallery/marina-dispatch.webp", tags: ["gta6", "gaming", "retro", "roleplay"], values: { style: "marina", name: "Lena Cruz", tagline: "Port dispatch  /  Night shift", vhfchannel: 12, font: "Barlow Condensed", fontsize: 51, upper: false, bg: "203c37", fg: "ffe0a5", fg2: "bfd1b0", accent: "ffc477" } });
	if (frames) frames.presets.push({
		name: "Palm Run roadside marquee - GTA 6", tags: ["gta6", "gaming", "retro"], thumbnail: "thumbs/frames/palm-postcard.webp",
		companion: { type: "screen", name: "Palm Run Starting Soon - GTA 6", label: "Starting Soon screen" },
		values: { style: "cam-palmpostcard", color: "7fe3d6", color2: "f07c69", width: 8, radius: 16, inset: 8, tag: "Palm Run", tagpos: "bottom-center", tagbg: "204747", tagfg: "ffe7b7", font: "Pacifico", fontsize: 26 }
	});
	pair("banner", "Pocket rangefinder", "News strip", {
		name: "Cape Signal 86 news desk - GTA 6", thumbnail: "thumbs/gallery/cape-signal-86.webp", tags: ["gta6", "roleplay", "pro", "retro"],
		values: { bgstyle: "coastcast", label: "Cape Signal", newsdesk: "Harbor desk", stationclock: "America/New_York", messages: "Night market opens on Pier Nine\nFerries return to the south quay\nRace night moves to the boardwalk", socialsin: "off", socials: "", hold: 7, transition: "fade", bg: "f4ede0", bgopacity: 1, fg: "173343", accent: "c56b48", radius: 0, height: 86, font: "Barlow Condensed", fontsize: 41, shadow: false }
	});
	pair("screen", "Slipstream GT", "BRB screen", {
		name: "Aftershift garage BRB - GTA 6", thumbnail: "thumbs/gallery/aftershift-garage.webp", tags: ["gta6", "gaming", "retro"],
		values: { backdrop: "aftershift-garage", title: "Pit stop", subtitle: "Be right back", countlabel: "Estimated return", endtext: "Back shortly", minutes: 5, layout: "split", font: "Barlow Condensed", fontsize: 134, fg: "243e3d", accent: "96422e", dim: 0 }
	});
	var countdown = SSO.get("countscreen");
	if (countdown) countdown.presets.push({
		name: "Splitline match countdown", thumbnail: "thumbs/gallery/splitline.webp", tags: ["gaming", "pro", "elegant"],
		values: { style: "splitline", title: "Match starts in", subtitle: "Open series / Finals", endtext: "Match time", font: "Barlow Condensed", fg: "f5f3ed", accent: "ff794b", c1: "111215", c2: "26292e", dim: 0, urgent: false }
	});
	var shoutout = SSO.get("shoutout");
	if (shoutout) shoutout.presets.push({
		name: "Peel Club follower sticker", thumbnail: "thumbs/gallery/peel-follow.webp", tags: ["cute", "retro", "gaming"],
		companion: { type: "manualgoal", name: "Peel Club stamp goal", label: "Matching goal card" },
		values: { style: "peelclub", playon: "follow", text: "Welcome new followers!", sub: "Peel Club", rain: "", font: "Bangers", fontsize: 100, color: "f8e3ab", color2: "205d54", stay: 6 }
	});
	var goal = SSO.get("manualgoal");
	if (goal) goal.presets.push({
		name: "Peel Club stamp goal", thumbnail: "thumbs/gallery/peel-goal.webp", tags: ["cute", "retro", "cozy"],
		companion: { type: "shoutout", name: "Peel Club follower sticker", label: "Matching follower alert" },
		values: { style: "peelclub", label: "Skate night goal", current: 6, goal: 10, bg: "fae5b9", fg: "422639", fill: "e17535", fill2: "235a53", font: "Bangers", fontsize: 23 }
	});
	var screens = SSO.get("screen");
	if (screens) screens.presets.push({
		name: "Switchback lookout BRB", thumbnail: "thumbs/gallery/switchback-lookout.webp", tags: ["nature", "retro", "cozy"],
		values: { backdrop: "switchback-lookout", layout: "split", title: "Trail break", subtitle: "Switchback Lookout", countlabel: "Back in", minutes: 3, endtext: "Back shortly", dim: 0, font: "Oswald", upper: true, fontsize: 148, fg: "fff0cb", accent: "ffce86" }
	});
	if (frames) frames.presets.push({
		name: "Vesper stained glass", thumbnail: "thumbs/frames/vesper-glass.webp", tags: ["fantasy", "elegant", "nature"],
		values: { style: "cam-vesper", color: "8dc8b3", color2: "ae92b6", width: 7, radius: 17, inset: 8, tag: "Vesper", tagpos: "bottom-center", tagbg: "253d3d", tagfg: "ffebc7", font: "Playfair Display", fontsize: 22 }
	});
	var qrCard = SSO.get("qrcard");
	if (qrCard) qrCard.presets.push({
		name: "Will Call community pass", thumbnail: "thumbs/gallery/will-call.webp", tags: ["music", "retro", "punk"],
		values: { style: "willcall", title: "Backstage pass", caption: "Scan to join the Discord", net: "", link: "https://discord.socialstream.ninja", scan: false, bg: "f3dca8", fg: "242941", accent: "a64536", dark: "192338", font: "Oswald", fontsize: 48, qrsize: 160 }
	});
	var rundown = SSO.get("rundown");
	if (rundown) rundown.presets.push({
		name: "Cue Desk show rundown", thumbnail: "thumbs/gallery/cue-desk.webp", tags: ["pro", "retro"],
		values: { layout: "cuedesk", title: "Studio rundown", items: "Cold open|intro, cold open\nIn conversation|interview, guest\nListener mail|mail, questions\nSign-off|outro, ending", bg: "233630", bgopacity: 0.98, fg: "fff1cf", accent: "f7be68", dim: 0.79, radius: 7, font: "Barlow Condensed", fontsize: 26 }
	});
	if (screens) screens.presets.push({
		name: "Spoke Check BMX break", thumbnail: "thumbs/gallery/spoke-check.webp", tags: ["punk", "retro", "sports"],
		values: { backdrop: "spoke-check", title: "BRB", subtitle: "Session break", minutes: 3, countlabel: "Back in", endtext: "Dropping in", layout: "split", dim: 0, font: "Anton", fontsize: 278, fg: "11110e", accent: "12130e" }
	});
	if (frames) frames.presets.push({
		name: "Pirate Air webcam", thumbnail: "thumbs/frames/pirate-air.webp", tags: ["punk", "music", "gaming"],
		values: { style: "cam-pirateair", color: "ff332e", color2: "f5f1dd", width: 8, inset: 5, radius: 2, tag: "Dead Air FM", tagpos: "bottom-left", tagbg: "ff332e", tagfg: "0c0b0c", font: "Roboto Mono", fontsize: 21 }
	});
	var names = SSO.get("lowerthird");
	if (names) names.presets.push({
		name: "Southpaw walkout nameplate", thumbnail: "thumbs/gallery/southpaw.webp", tags: ["esports", "sports", "gaming"],
		values: { style: "southpaw", name: "Jett Reyes", tagline: "Challenger", seed: "07", font: "Barlow Condensed", fontsize: 64, bg: "173bf2", fg: "fff9ef", accent: "f4ff51", fg2: "10131c", anim: "wipe" }
	});
	if (screens) screens.presets.push({
		name: "Gravel Hour starting grid", thumbnail: "thumbs/gallery/gravel-hour.webp", tags: ["sports", "gaming", "retro"],
		values: { backdrop: "gravel-hour", layout: "split", title: "Gravel hour", subtitle: "Starting soon", minutes: 5, countlabel: "Stage start", endtext: "Go live", dim: 0, fg: "fffaf1", accent: "ff624f", font: "Barlow Condensed", fontsize: 190, upper: true }
	});
	if (shoutout) shoutout.presets.push({
		name: "Gatecrash raid alert", thumbnail: "thumbs/gallery/gatecrash.webp", tags: ["punk", "gaming", "spooky"],
		values: { style: "gatecrash", text: "RAID INCOMING", sub: "Welcome, raiders", playon: "raid", rain: "", stay: 7, color: "fff0c5", color2: "ed288a", font: "Bangers", fontsize: 128 }
	});
	var player = SSO.get("nowplaying");
	if (player) player.presets.push({
		name: "Sidecut dubplate track ID", thumbnail: "thumbs/gallery/sidecut.webp", tags: ["music", "retro", "punk"],
		values: { style: "sidecut", tracks: "Yard Echo - Pressure Drop Dub\nCut Relay - Needle Return", label: "On the decks", hold: 18, bg: "132c29", bgopacity: 1, fg: "fff3cf", accent: "8dedb5", font: "Barlow Condensed", fontsize: 38 }
	});
	if (names) names.presets.push({
		name: "Close Mic podcast guest", thumbnail: "thumbs/gallery/close-mic.webp", tags: ["podcast", "music", "pro"],
		values: { style: "microom", name: "Maya Brooks", tagline: "Producer / Guest", showname: "Room Tone", font: "Barlow Condensed", bg: "1e2023", fg: "fff6e8", accent: "fd694f", fg2: "fce8d1", fontsize: 58, upper: false }
	});
	var newsBanner = SSO.get("banner");
	if (newsBanner) newsBanner.presets.push({
		name: "Press Wire news desk", thumbnail: "thumbs/gallery/press-wire.webp", tags: ["news", "pro"],
		values: { bgstyle: "wirepress", label: "The Wire", newsdesk: "CITY DESK", stationclock: "local", messages: "Night service returns to the East Line\nPublic gallery opens its doors on Friday\nWeekend markets move to the riverside", socialsin: "off", socials: "", hold: 6, transition: "fade", bg: "fff6dd", bgopacity: 1, fg: "162b29", accent: "ffc24c", radius: 0, height: 90, font: "Barlow Condensed", fontsize: 40, shadow: false }
	});
	var scoreCard = SSO.get("infocard");
	if (scoreCard) scoreCard.presets.push({
		name: "Touchline sports scorebug", thumbnail: "thumbs/gallery/touchline.webp", tags: ["sports", "pro", "gaming"],
		values: { layout: "touchline", title: "Derby night", period: "2nd half", rows: "North End|2\nAthletic|1", icon: "", bg: "122324", bgopacity: 1, fg: "f4fff0", accent: "c1fa50", radius: 0, font: "Barlow Condensed", fontsize: 34 }
	});
	if (names) names.presets.push({
		name: "Double Letter Scrabble rack", thumbnail: "thumbs/gallery/double-letter.webp", tags: ["tabletop", "scrabble", "gaming"],
		values: { style: "wordrack", name: "QUAVERS", tagline: "Word of the round", font: "Barlow Condensed", bg: "3a211e", accent: "cb7855", fg: "23191a", fg2: "fce5c7", fontsize: 57, anim: "wipe" }
	});
	if (screens) screens.presets.push({
		name: "The Variation chess study", thumbnail: "thumbs/gallery/variation-board.webp", tags: ["chess", "tabletop", "gaming"],
		values: { backdrop: "variation-board", title: "Mate in one", subtitle: "The Variation", countlabel: "Study time", minutes: 1, endtext: "Time", layout: "split", font: "Playfair Display", fontsize: 116, fg: "f6ebd4", accent: "ebaf71", dim: 0, fen: "6k1/5ppp/8/8/8/8/4RPPP/6K1 w - - 0 1", solution: "Re8#" }
	});
	if (screens) screens.presets.push({
		name: "Button Room poker blind clock", thumbnail: "thumbs/gallery/button-room.webp", tags: ["poker", "tabletop", "gaming"],
		values: { backdrop: "button-room", layout: "split", title: "100 / 200", subtitle: "Level 03", countlabel: "Blinds rise in", minutes: 15, endtext: "Level complete", ante: "25", dim: 0, font: "Barlow Condensed", fontsize: 156, fg: "fff4d9", accent: "e8ba66" }
	});
	if (shoutout) shoutout.presets.push({
		name: "Last Reel slots celebration", thumbnail: "thumbs/gallery/last-reel.webp", tags: ["slots", "retro", "celebrate"],
		values: { style: "lastreel", text: "Jackpot!", sub: "Lucky sevens", rain: "", stay: 7, color: "fff0ae", color2: "fb3d39", font: "Bangers", fontsize: 110 }
	});
	if (screens) screens.presets.push({
		name: "Rouge Hour after-dark cabaret", thumbnail: "thumbs/gallery/rouge-hour.webp", tags: ["adult", "cabaret", "spicy", "elegant"],
		values: { backdrop: "rouge-hour", title: "After hours", subtitle: "Midnight cabaret", countlabel: "Curtain in", minutes: 3, endtext: "Curtain up", layout: "split", font: "Playfair Display", fontsize: 140, dim: 0, fg: "fff2d6", accent: "ffb192" }
	});
})();
