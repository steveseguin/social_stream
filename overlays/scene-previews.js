/* Muted excerpts from the fixed-camera scenes, shared by the showcase and Studio. */
(function () {
	"use strict";
	// Some local overlay servers send the whole movie even for a byte-range request.
	// Keep that response seekable so the decoder can return to frame one.
	function loadClip(video, src, ready) {
		var active = true, objectURL, controller;
		function setSource(url) {
			if (!active) return;
			video.src = url;
			ready();
		}
		if (/^https?:$/.test(location.protocol) && window.fetch && window.URL && URL.createObjectURL) {
			controller = window.AbortController ? new AbortController() : null;
			fetch(src, { headers: { Range: "bytes=0-0" }, signal: controller ? controller.signal : undefined })
				.then(function (response) {
					if (response.status !== 200) {
						if (response.body) response.body.cancel().catch(function () {});
						setSource(src);
						return;
					}
					return response.blob().then(function (blob) {
						if (!active) return;
						objectURL = URL.createObjectURL(blob.slice(0, blob.size, "video/mp4"));
						setSource(objectURL);
					});
				}).catch(function () { setSource(src); });
		} else {
			setSource(src);
		}
		return function () {
			active = false;
			if (controller) controller.abort();
			if (objectURL) URL.revokeObjectURL(objectURL);
		};
	}
	window.loadSceneClip = loadClip;
	function watch(video, link) {
		var preference = window.matchMedia("(prefers-reduced-motion: reduce)");
		var visible = false, hover = false, focused = false, userPaused = false, requested = false;
		var observer, started = false, release;
		function sync() {
			if (!visible || document.hidden) {
				video.pause();
				return;
			}
			if (!started) {
				started = true;
				release = loadClip(video, video.dataset.sceneClip, sync);
				return;
			}
			if (!video.hasAttribute("src")) return;
			if (userPaused || (preference.matches && !requested && !hover && !focused)) {
				video.pause();
				return;
			}
			var result = video.play();
			if (result && result.catch) result.catch(function () {});
		}
		function enter() { hover = true; sync(); }
		function leave() { hover = false; sync(); }
		function focus() { focused = true; sync(); }
		function blur() { focused = false; sync(); }
		function onPlay() {
			userPaused = false;
			if (preference.matches && !link) requested = true;
		}
		function onPause() {
			if (!link && visible && !document.hidden && !video.ended && (!preference.matches || requested)) userPaused = true;
		}
		function changePreference() { requested = false; sync(); }
		if (link) {
			link.addEventListener("mouseenter", enter);
			link.addEventListener("mouseleave", leave);
			link.addEventListener("focus", focus);
			link.addEventListener("blur", blur);
		} else {
			video.addEventListener("play", onPlay);
			video.addEventListener("pause", onPause);
		}
		if (window.IntersectionObserver) {
			observer = new IntersectionObserver(function (entries) {
				visible = entries[entries.length - 1].isIntersecting;
				sync();
			});
			observer.observe(video);
		} else { visible = true; sync(); }
		preference.addListener(changePreference);
		document.addEventListener("visibilitychange", sync);
		return function () {
			if (observer) observer.disconnect();
			preference.removeListener(changePreference);
			document.removeEventListener("visibilitychange", sync);
			if (link) {
				link.removeEventListener("mouseenter", enter);
				link.removeEventListener("mouseleave", leave);
				link.removeEventListener("focus", focus);
				link.removeEventListener("blur", blur);
			}
			video.removeEventListener("play", onPlay);
			video.removeEventListener("pause", onPause);
			video.pause();
			video.removeAttribute("src");
			video.load();
			if (release) release();
		};
	}
	window.watchScenePreview = watch;
	document.addEventListener("DOMContentLoaded", function () {
		document.querySelectorAll(".ss-scene video[data-scene-clip]").forEach(function (video) { watch(video); });
	});
})();
