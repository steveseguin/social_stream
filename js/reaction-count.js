// Shared by the Reactions Overlay and the sample shown in the popup.
var namedReactionEmoji = {
	thumbsup: "👍", thumbs_up: "👍", thumbsdown: "👎", thumbs_down: "👎",
	heart: "❤️", love: "❤️", haha: "😆", wow: "😮", sad: "😢", angry: "😡", care: "🥰",
	thankful: "🌼", pride: "🏳️‍🌈", hundred: "💯", star: "⭐", clap: "👏", applause: "👏", fire: "🔥", celebrate: "🎉"
};

function getNamedReactionEmoji(value) {
	if (typeof value !== "string") return "";
	var token = value.trim();
	var name = token.toLowerCase().replace(/[ -]+/g, "_");
	if (Object.prototype.hasOwnProperty.call(namedReactionEmoji, name)) return namedReactionEmoji[name];
	return /^(?:\p{Extended_Pictographic}[\uFE0E\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F\p{Emoji_Modifier}]*)*|\p{Regional_Indicator}{2}|[\d#*]\uFE0F?\u20E3)$/u.test(token) ? token : "";
}

function getReactionHeartSource(source, icon) {
	return (source === "tiktok" || source === "instagram") && (icon === "❤️" || icon === "❤") ? source : "";
}

function getReactionIconCount(isLike, likeCount, quantity, burst, triple, limit) {
	if (quantity === "single") return 1;
	var count = isLike || quantity === "burst" ? burst : 1;
	if (isLike && likeCount && quantity !== "burst") {
		count = Math.max(4, burst, Math.min(20, Math.round(Math.log(likeCount + 1) * 4)));
	}
	return Math.min(count * (triple ? 3 : 1), Math.max(limit, 60));
}
