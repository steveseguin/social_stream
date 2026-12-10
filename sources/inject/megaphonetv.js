(function () {
	if (!/(^|\.)mega\.page$/.test(location.hostname) || window.__ssnMegaChatterFeed) return;
	window.__ssnMegaChatterFeed = true;

	// MegaChatter keeps the original text and native IDs in Angular. The rendered
	// ticker can shorten messages and display the same message more than once.
	function connect() {
		var list = document.querySelector("message-list");
		var injector = list && window.angular && window.angular.element(list).injector();
		if (!injector || !injector.has("MegachatterService")) return;
		observer.disconnect();
		var feed = injector.get("MegachatterService");
		function publish() {
			var messages = feed.currentMessages().filter(function (message) {
				return message && message._id && !message.archived && typeof message.text === "string" && message.text.trim();
			}).map(function (message) {
				return {
					id: message._id,
					name: message.display_name || "",
					text: message.text,
					avatar: message.avatar && message.avatar.uri,
					created: message.created_at
				};
			});
			document.dispatchEvent(new CustomEvent("ssn-megachatter-messages", { detail: JSON.stringify(messages) }));
		}
		injector.get("$rootScope").$on("Megachatter_Message_Update", publish);
		document.addEventListener("ssn-megachatter-read", publish);
		publish();
	}
	var observer = new MutationObserver(connect);
	observer.observe(document.documentElement, { childList: true, subtree: true });
	connect();
})();
