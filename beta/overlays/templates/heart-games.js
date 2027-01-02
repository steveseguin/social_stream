/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var words = {
		likes: ["likes", "like", "Like", "♥"], hearts: ["hearts", "heart", "Send hearts", "♥"],
		thumbs: ["thumbs up", "thumbs up", "Give a thumbs up", "👍"], stars: ["stars", "star", "Send stars", "★"],
		reactions: ["reactions", "reaction", "React", "☺"], follows: ["follows", "follow", "Follow", "+"],
		subs: ["subscriptions", "subscription", "Subscribe", "★"], support: ["gifts", "gift", "Send a gift", "◆"]
	};
	SSO.heartWords = function (c, n) {
		var key = c.wording && c.wording !== "auto" ? c.wording : c.count;
		var w = words[key] || words.likes;
		if (key === "custom" || key === "specific") {
			var unit = key === "specific" ? c.match : c.unitName;
			return { unit: (unit || "").trim() || "reactions", verb: key === "custom" && (c.actionText || "").trim() || "React",
				icon: key === "specific" && Array.from(unit).length <= 4 ? unit : (c.symbol || "").trim() || "✦" };
		}
		return { unit: w[n === 1 ? 1 : 0], verb: w[2], icon: w[3] };
	};
	var steps = "10000 Penny drop\n50000 Bonus item\n100000 Mystery box\n160000 Giveaway";
	SSO.prizeSteps = function (raw) {
		var list = [];
		String(raw || "").split(/\r?\n/).forEach(function (line) {
			var m = line.trim().match(/^(\d+(?:,\d{3})*)\s*([kK]?)\s+(.+)$/);
			if (!m) return;
			var n = Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1);
			if (n > 0 && n <= 100000000 && !list.some(function (p) { return p.n === n; })) list.push({ n: n, title: m[3] });
		});
		return list.sort(function (a, b) { return a.n - b.n; }).slice(0, 6);
	};
	function register(id, name, size, description, goal, options, styles) {
		var board = id === "heartleague", game = id === "honeyjar";
		var named = board || id === "crittercup" || id === "heartreef" || id === "crownrush";
		var welcome = id === "followgarden" || id === "balloonparade";
		var milestone = id === "pennyrain" || id === "prizeladder" || welcome;
		var fields = [
			{ key: "session", label: "SSN session ID", type: "text", group: "Connection" },
			{ key: "password", label: "Session password", type: "password", group: "Connection", show: { session: "!" }, keep: true }
		];
		if (!named) {
			var inputs = [["likes", "Likes and hearts"], ["likesOnly", "Likes only"], ["hearts", "Heart reactions only"],
				["thumbs", "Thumbs up only"], ["stars", "Star reactions only"], ["specific", "One emoji or reaction"],
				["reactions", "Likes and all emoji reactions"], ["follows", "New follows"], ["subs", "Subscriptions and renewals"],
				["youtube", "YouTube like total increases"], ["tiktok", "TikTok like total increases"]];
			if (!game && id !== "orbitrush" && id !== "daredrop") inputs.push(["support", "Paid contributions"]);
			fields.push({ key: "count", label: "Count", type: "select", default: welcome ? "follows" : "likes", options: inputs, group: "Connection", keep: true },
				{ key: "match", label: "Emoji or reaction name", type: "text", default: "🔥", group: "Connection", show: { count: "specific" }, keep: true });
			if (milestone) fields.push({ key: "firstTotal", label: "Include first total", type: "bool", default: false, group: "Connection",
				show: { count: ["youtube", "tiktok"] }, keep: true });
		}
		var platforms = [["all", "All supported streams"], ["tiktok", "TikTok"], ["meetme", "MeetMe"]];
		if (!named) platforms.push(["youtube", "YouTube"], ["ebay", "eBay Live"], ["zoom", "Zoom"]);
		fields.push({ key: "source", label: "Platform", type: "select", default: "all", options: platforms, group: "Connection",
			show: named ? null : { count: ["likes", "likesOnly", "hearts", "thumbs", "stars", "specific", "reactions"] }, keep: true });
		if (!named) fields.push({ key: "activitySource", label: "Platform", type: "select", default: "all", group: "Connection", keep: true,
			options: [["all", "All supported streams"], ["tiktok", "TikTok"], ["twitch", "Twitch"], ["kick", "Kick"], ["youtube", "YouTube"], ["meetme", "MeetMe"], ["rumble", "Rumble"]],
			show: { count: ["follows", "subs"] } });
		var actionOnly = board || id === "pegparty" || id === "daredrop" || id === "orbitrush";
		var symbols = milestone || id === "sparksprint" || id === "luckylines";
		fields.push({ key: "wording", label: "Show as", type: "select", default: "auto", group: "Audience", keep: true,
			options: [["auto", "Match input"], ["likes", "Likes"], ["hearts", "Hearts"], ["thumbs", "Thumbs up"], ["stars", "Stars"],
				["reactions", "Reactions"], ["follows", "Follows"], ["subs", "Subscriptions"], ["support", "Gifts"], ["custom", "Custom"]] });
		if (!actionOnly) fields.push({ key: "unitName", label: "Counter label", type: "text", default: "sparks", group: "Audience", show: { wording: "custom" }, keep: true });
		if (named || game || actionOnly || symbols) {
			fields.push({ key: "actionText", label: "Action", type: "text", default: "Send sparks", group: "Audience", show: { wording: "custom" }, keep: true });
		}
		if (board || id === "crownrush" || symbols) fields.push({ key: "symbol", label: "Symbol", type: "text",
			default: "✦", group: "Audience", show: { wording: "custom" }, keep: true });
		var targets = { honeyjar: "Target per round", crittercup: "Likes per race", dragonhatch: "Target per egg", pegparty: "Points per level",
			heartreef: "Likes for a crown", orbitrush: "Boosts to orbit", daredrop: "Target per capsule", snackstack: "Target per order",
			sparksprint: "Target in time window", luckylines: "Target per stamp" };
		if (goal) fields.push({ key: "goal", label: targets[id] || "Goal", type: "number", group: game ? "Challenge" : "Goal",
			min: 1, max: 100000000, step: 1, default: goal, keep: true });
		if (milestone) fields.push({ key: "startAt", label: "Start at", type: "number", default: 0, min: 0, max: 100000000, step: 1, group: "Goal", keep: true,
			help: "Enter the count when joining a stream in progress. Changing it starts a separate run." });
		fields = fields.concat(options, [
			{ key: "save", label: "Keep progress on refresh", type: "bool", group: "Progress", default: true, keep: true },
			{ key: "run", label: "Run name", type: "text", group: "Progress", default: "", show: { save: true },
				help: "Change this name for a fresh start. Saved progress expires after 14 hours of inactivity." }
		]);
		SSO.register({
			id: id, name: name, size: size, description: description, category: "gaming", galleryInput: "events", heartGame: true,
			namedLikes: named, defaultCount: welcome ? "follows" : "likes",
			sizeFor: board ? function (c) { return [420, 94 + 64 * Math.round(c.rows) + (c.latest ? 50 : 0)]; } : null,
			fields: fields,
			presets: styles.map(function (s, i) {
				return { name: s[0], values: s[1], tags: ["likes", "hearts", "tiktok", "like games"].concat(s[2]),
					thumbnail: "thumbs/" + id + (i || "") + ".webp" };
			}),
			render: function (root, cfg, ctx) { SSO.heartDisplay(root, cfg, ctx, id); }
		});
	}
	register("heartleague", "Heart League", [420, 464],
		"Rank viewers by likes and show the latest challenger. Requires named likes from TikTok or MeetMe.", 0, [
			{ key: "title", label: "Heading", type: "text", default: "Top tappers", group: "Standings" },
			{ key: "rows", label: "Places", type: "number", default: 5, min: 1, max: 10, step: 1, group: "Standings" },
			{ key: "latest", label: "Latest tapper", type: "bool", default: true, group: "Standings" },
			{ key: "team", label: "Colours", type: "select", default: "berry", options: [["berry", "Cherry"], ["blue", "Electric blue"], ["mint", "Mint"]], group: "Standings" }
		], [
			["Heart League", {}, ["leaderboard", "scoreboard", "top likers", "gaming"]],
			["Top three tappers", { rows: 3, team: "blue" }, ["leaderboard", "pro"]],
			["Like champion", { rows: 1, title: "Like champion", team: "mint", latest: false }, ["leaderboard", "simple"]]
		]);
	register("heartexpress", "Heart Express", [800, 216],
		"Send a steam train from station to station. Named and anonymous likes fill the track. Set a prize for the last stop.", 1000, [
			{ key: "prize", label: "Destination or reward", type: "text", default: "Summit Station", group: "Goal" },
			{ key: "sky", label: "Journey", type: "select", default: "day", options: [["day", "Alpine morning"], ["night", "Starlight pass"]], group: "Landscape" }
		], [
			["Heart Express", {}, ["pixel-art", "retro", "goal bar", "train"]],
			["Starlight Express", { sky: "night", prize: "Moonrise Falls" }, ["pixel-art", "retro", "goal bar", "night"]]
		]);
	register("crystalbreak", "Crystal Break", [960, 540],
		"Place this cover above a picture, camera or video in OBS. Likes chip away the crystals until the whole layer is clear.", 1000, [
			{ key: "title", label: "Prompt", type: "text", default: "Unlock the reveal", group: "Goal" },
			{ key: "meter", label: "Show progress", type: "bool", default: true, group: "Goal" },
			{ key: "mineral", label: "Crystal", type: "select", default: "ice", options: [["ice", "Glacier"], ["amethyst", "Amethyst"], ["ember", "Fire opal"]], group: "Cover" },
			{ key: "pattern", label: "Break from", type: "select", default: "heart", options: [["heart", "Heart in the centre"], ["edges", "Outside edges"], ["random", "Scattered spots"]], group: "Cover" },
			{ key: "pieces", label: "Shards", type: "select", default: "medium", options: [["large", "Large"], ["medium", "Medium"], ["fine", "Fine"]], group: "Cover" }
		], [
			["Crystal Break", {}, ["reveal", "ice", "goal", "winter"]],
			["Amethyst mystery", { mineral: "amethyst", pattern: "edges" }, ["reveal", "gem", "goal"]],
			["Fire opal scatter", { mineral: "ember", pattern: "random", pieces: "fine" }, ["reveal", "goal", "spicy"]]
		]);
	register("honeyjar", "Honey Jar Race", [540, 360],
		"Fill the honey jar before the bear wakes up. The first like starts the clock. Win consecutive rounds to build a streak.", 100, [
			{ key: "seconds", label: "Seconds per round", type: "number", group: "Challenge", min: 10, max: 600, step: 5, default: 60 },
			{ key: "season", label: "Meadow", type: "select", group: "Look", default: "clover", options: [["clover", "Wild clover"], ["maple", "Maple grove"]] }
		], [
			["Honey Jar Race", {}, ["cozy", "cute", "bear", "co-op", "timer"]],
			["Maple grove sprint", { season: "maple", seconds: 30 }, ["autumn", "cute", "bear", "co-op"]]
		]);
	register("crittercup", "Critter Cup", [760, 300],
		"Race Cats against Dogs. New drivers join alternating teams and keep their team across races. Requires named likes from TikTok or MeetMe.", 200, [
			{ key: "track", label: "Circuit", type: "select", group: "Track", default: "sunset", options: [["sunset", "Sunset Speedway"], ["neon", "Neon City"]] },
			{ key: "drivers", label: "Show latest drivers", type: "bool", default: true, group: "Track" }
		], [
			["Critter Cup", {}, ["race", "teams", "cats", "dogs", "kart"]],
			["Neon City rally", { track: "neon" }, ["race", "teams", "night", "neon"]]
		]);
	register("dragonhatch", "Dragon Hatchery", [500, 440],
		"Crack a dragon egg together. Each hatch adds a baby to the collection and starts the next egg. Every fifth egg holds a crowned dragon.", 250, [
			{ key: "habitat", label: "Nest", type: "select", group: "Hatchery", default: "forest", options: [["forest", "Enchanted forest"], ["frost", "Frost cavern"]] },
			{ key: "collection", label: "Show collection", type: "bool", default: true, group: "Hatchery" }
		], [
			["Dragon Hatchery", {}, ["creatures", "collection", "fantasy", "co-op"]],
			["Frost cavern", { habitat: "frost" }, ["dragon", "egg", "winter", "co-op"]]
		]);
	register("pegparty", "Peg Party", [440, 560],
		"Drop marbles with likes. Bounce through the pins to earn up to five points per like. Big batches share a marble.", 500, [
			{ key: "machine", label: "Cabinet", type: "select", group: "Arcade", default: "soda", options: [["soda", "Cherry soda"], ["cosmic", "Cosmic blue"]] }
		], [
			["Peg Party", {}, ["pins", "marbles", "arcade", "score"]],
			["Cosmic marbles", { machine: "cosmic" }, ["pegboard", "space", "arcade", "neon"]]
		]);
	register("velvetreveal", "Velvet Reveal", [960, 540],
		"Place above a camera or prize in OBS. Open the curtains with each like or keep them closed until the goal.", 1000, [
			{ key: "title", label: "Marquee", type: "text", default: "The big reveal", group: "Goal" },
			{ key: "meter", label: "Show marquee", type: "bool", default: true, group: "Goal" },
			{ key: "fabric", label: "Velvet", type: "select", default: "red", group: "Stage", options: [["red", "Crimson"], ["blue", "Midnight blue"], ["plum", "Plum"]] },
			{ key: "opening", label: "Open", type: "select", default: "gradual", group: "Stage", options: [["gradual", "With each like"], ["finale", "Only at the goal"]] }
		], [
			["Velvet Reveal", {}, ["reveal", "curtain", "theatre", "goal"]],
			["Midnight premiere", { fabric: "blue", opening: "finale", title: "Opening night" }, ["reveal", "curtain", "surprise", "goal"]],
			["Plum velvet", { fabric: "plum", meter: false }, ["reveal", "curtain", "simple"]]
		]);
	register("heartreef", "Heart Reef", [800, 344],
		"Each viewer gets a fish. More likes grow it into a crowned reef champion. Requires named likes from TikTok or MeetMe.", 100, [
			{ key: "water", label: "Reef", type: "select", default: "coral", options: [["coral", "Coral bay"], ["deep", "Midnight lagoon"]], group: "Aquarium" },
			{ key: "names", label: "Show viewer names", type: "bool", default: true, group: "Aquarium" }
		], [
			["Heart Reef", {}, ["aquarium", "fish", "pets", "cozy"]],
			["Midnight lagoon", { water: "deep" }, ["aquarium", "fish", "night"]]
		]);
	register("orbitrush", "Orbit Rush", [436, 544],
		"Likes boost the rocket. Pause too long and it slips back to the last checkpoint. Reach orbit together to launch another mission.", 200, [
			{ key: "coast", label: "Seconds before falling", type: "number", min: 1, max: 120, step: 1, default: 6, group: "Flight" },
			{ key: "planet", label: "Departure", type: "select", default: "earth", options: [["earth", "Blue planet"], ["lava", "Lava moon"]], group: "Flight" }
		], [
			["Orbit Rush", {}, ["rocket", "space", "combo", "co-op"]],
			["Lava moon launch", { planet: "lava", coast: 3 }, ["rocket", "space", "challenge"]]
		]);
	register("daredrop", "Dare Drop", [488, 524],
		"Fill the machine with likes to dispense a surprise challenge for the streamer. Add your own challenges, one per line.", 500, [
			{ key: "dares", label: "Challenges", type: "textarea", default: "Do a dance\nTell a joke\nSing the next reply\nDraw a viewer\nDo a robot voice\nShow a favourite item", group: "Capsules" },
			{ key: "hold", label: "Seconds per draw", type: "number", min: 5, max: 180, step: 1, default: 12, group: "Capsules" },
			{ key: "palette", label: "Machine", type: "select", default: "lemon", options: [["lemon", "Lemon pop"], ["mint", "Mint candy"]], group: "Capsules" }
		], [
			["Dare Drop", {}, ["challenges", "capsules", "random", "arcade"]],
			["Chat picks", { palette: "mint", dares: "Chat picks the music\nChat picks a game\nChat picks a nickname\nChat picks an emote" }, ["party", "capsules", "random"]]
		]);
	register("snackstack", "Snack Stack", [640, 340],
		"Build the order with likes. Serve it fast to earn a star. A slow order still counts and keeps its ingredients.", 100, [
			{ key: "rush", label: "Seconds to earn a star", type: "number", min: 5, max: 600, step: 1, default: 30, group: "Diner" },
			{ key: "menu", label: "Menu", type: "select", default: "burger", options: [["burger", "Burger bar"], ["cake", "Pancake house"]], group: "Diner" }
		], [
			["Snack Stack", {}, ["food", "diner", "burger", "co-op"]],
			["Pancake house", { menu: "cake" }, ["food", "breakfast", "cozy"]]
		]);
	register("pandaclimb", "Panda Climb", [1080, 1920],
		"A red panda climbs the edge of your vertical stream. Collect fruit on the way to a reward and leave the centre clear for your camera.", 1000, [
			{ key: "prize", label: "Reward", type: "text", default: "Bonus round", group: "Goal" },
			{ key: "high", label: "Keep score at top", type: "bool", default: false, group: "Goal" },
			{ key: "side", label: "Climb on", type: "select", default: "left", options: [["left", "Left"], ["right", "Right"]], group: "Bamboo" },
			{ key: "season", label: "Garden", type: "select", default: "jade", options: [["jade", "Jade forest"], ["pink", "Cherry blossom"]], group: "Bamboo" }
		], [
			["Panda Climb", {}, ["vertical", "portrait", "panda", "goal bar"]],
			["Cherry blossom climb", { season: "pink", side: "right" }, ["vertical", "portrait", "panda", "spring"]],
			["Room for chat", { high: true, prize: "Chat picks the next game" }, ["vertical", "portrait", "panda", "compact"]]
		]);
	register("moonlitgate", "Moonlit Gate", [1080, 1920],
		"Cover a vertical OBS scene with enchanted doors. Likes light six seals. Unlock the doors to reveal your camera or prize.", 1000, [
			{ key: "title", label: "Inscription", type: "text", default: "Open the gate", group: "Goal" },
			{ key: "glass", label: "Stained glass", type: "select", default: "moon", options: [["moon", "Moonstone"], ["sun", "Sunstone"]], group: "Gate" },
			{ key: "unlock", label: "Open", type: "select", default: "all", options: [["all", "At the goal"], ["half", "Gradually after halfway"]], group: "Gate" }
		], [
			["Moonlit Gate", {}, ["vertical", "portrait", "reveal", "fantasy"]],
			["Sunstone doors", { glass: "sun", unlock: "half", title: "Unlock the sunrise" }, ["vertical", "portrait", "reveal", "sunrise"]]
		]);
	register("crownrush", "Crown Rush", [1080, 1920],
		"Hold the crown on a vertical stream. Only recent likes count, so a newcomer can steal the lead. Requires named likes from TikTok or MeetMe.", 0, [
			{ key: "seconds", label: "Count the last (seconds)", type: "number", group: "Crown", min: 5, max: 300, step: 1, default: 30 },
			{ key: "court", label: "Colours", type: "select", group: "Crown", default: "royal", options: [["royal", "Royal purple"], ["jade", "Emerald"]] },
			{ key: "rivals", label: "Show runners-up", type: "bool", group: "Crown", default: true }
		], [
			["Crown Rush", {}, ["vertical", "portrait", "leaderboard", "top likers"]],
			["Emerald crown", { court: "jade", seconds: 15, rivals: false }, ["vertical", "portrait", "crown", "rapid"]]
		]);
	register("pennyrain", "Penny Drop", [1080, 1920],
		"Fill a piggy bank to drop a giant coin and announce a reward. You start the sale or giveaway yourself.", 10000, [
			{ key: "prize", label: "Reward", type: "text", default: "Penny drop", group: "Goal" },
			{ key: "coin", label: "Coin face", type: "text", default: "1¢", group: "Bank" },
			{ key: "metal", label: "Finish", type: "select", default: "copper", options: [["copper", "Copper rose"], ["gold", "Midnight gold"]], group: "Bank" }
		], [
			["Penny Drop", {}, ["vertical", "portrait", "ebay", "sale", "goal"]],
			["160K giveaway", { source: "ebay", wording: "hearts", goal: 160000, prize: "Giveaway", coin: "★", metal: "gold" }, ["vertical", "portrait", "ebay", "giveaway"]]
		]);
	register("prizeladder", "Prize Ladder", [1080, 1920],
		"Unlock rewards at up to six milestones. Cross several at once and each gets a turn in the spotlight. Run the rewards yourself.", 0, [
			{ key: "steps", label: "Milestones", type: "textarea", default: steps, group: "Goal", help: "One per line, for example 10K Penny drop or 160000 Giveaway." },
			{ key: "side", label: "Tickets on", type: "select", default: "left", options: [["left", "Left"], ["right", "Right"]], group: "Tickets" },
			{ key: "venue", label: "Style", type: "select", default: "club", options: [["club", "Backstage"], ["pier", "Boardwalk"]], group: "Tickets" }
		], [
			["Prize Ladder", {}, ["vertical", "portrait", "ebay", "giveaway", "milestones", "penny drop"]],
			["Boardwalk tickets", { venue: "pier", side: "right", wording: "thumbs", steps: "100 Pick a song\n250 Truth or dare\n500 Dance break" }, ["vertical", "portrait", "party", "rewards"]]
		]);
	register("sparksprint", "Spark Sprint", [1080, 1920],
		"Keep the neon meter charged. Each tap powers it for a few seconds. Beat the stream record and light both rails.", 100, [
			{ key: "seconds", label: "Count the last (seconds)", type: "number", min: 5, max: 300, step: 1, default: 15, group: "Goal" },
			{ key: "prize", label: "At full charge", type: "text", default: "Overdrive", group: "Goal" },
			{ key: "neon", label: "Lights", type: "select", default: "electric", options: [["electric", "Electric ice"], ["solar", "Solar flare"]], group: "Stage" }
		], [
			["Spark Sprint", {}, ["vertical", "portrait", "combo", "neon", "timer"]],
			["Solar flare", { neon: "solar", seconds: 10, wording: "stars", prize: "Supernova" }, ["vertical", "portrait", "neon", "stars"]]
		]);
	var names = { key: "names", label: "Show latest name", type: "bool", group: "Audience", default: true, show: { count: ["follows", "subs"] } };
	register("balloonparade", "Balloon Parade", [1080, 1920],
		"Welcome each new follower with a hot air balloon. Reach your target to launch the whole fleet.", 25, [
			names,
			{ key: "prize", label: "Finish message", type: "text", default: "We took flight!", group: "Goal" },
			{ key: "sky", label: "Sky", type: "select", default: "day", options: [["day", "Peach sunrise"], ["night", "Blue hour"]], group: "Flight" }
		], [
			["Balloon Parade", {}, ["vertical", "portrait", "follows", "followers", "welcome"]],
			["Blue hour", { sky: "night", count: "likes", goal: 500, wording: "hearts" }, ["vertical", "portrait", "balloons", "goal"]]
		]);
	register("followgarden", "Follow Garden", [1080, 1920],
		"Grow a flower border with new follows or reactions. Each milestone opens another pair of flowers.", 20, [
			names,
			{ key: "prize", label: "Finish message", type: "text", default: "In full bloom", group: "Goal" },
			{ key: "bloom", label: "Flowers", type: "select", default: "sun", options: [["sun", "Sunflowers"], ["cosmos", "Pink cosmos"]], group: "Garden" }
		], [
			["Follow Garden", {}, ["vertical", "portrait", "follows", "followers", "flowers"]],
			["Cosmos club", { bloom: "cosmos", count: "subs", goal: 10 }, ["vertical", "portrait", "subscriptions", "flowers"]]
		]);
	register("luckylines", "Lucky Lines", [1080, 1920],
		"Earn a stamp for every target you hit. Complete a row, column or diagonal to win a round and deal a fresh card.", 100, [
			{ key: "prize", label: "Winning message", type: "text", default: "Bingo!", group: "Goal" },
			{ key: "ink", label: "Card", type: "select", default: "berry", options: [["berry", "Berry fizz"], ["mint", "Mint chip"]], group: "Bingo" }
		], [
			["Lucky Lines", {}, ["vertical", "portrait", "bingo", "co-op", "party"]],
			["Mint chip bingo", { ink: "mint", count: "reactions", goal: 25 }, ["vertical", "portrait", "bingo", "reactions"]]
		]);
})();
