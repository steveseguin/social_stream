(function () {
	var clock = document.getElementById("dateTime");
	var timer;

	function pad(value) {
		return String(value).padStart(2, "0");
	}

	function updateClock() {
		clearTimeout(timer);
		if (document.hidden) { return; }
		var now = new Date();
		var hours = now.getHours();
		var text = (hours < 12 ? "AM " : "PM ") + pad(hours % 12 || 12) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
		if (clock.textContent !== text) { clock.textContent = text; }
		timer = setTimeout(updateClock, 1000 - now.getMilliseconds());
	}

	document.addEventListener("visibilitychange", updateClock);
	updateClock();
})();
