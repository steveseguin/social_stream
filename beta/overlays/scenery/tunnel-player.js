/* Playback and resolution control for live tunnel projections. */
(function () {
	"use strict";
	SSO.playTunnel = function (host, c, wantsStill, fallback, makeRenderer) {
		var canvas = document.createElement("canvas"),
			renderer = makeRenderer(canvas, c.scene);
		if (!renderer) {
			fallback();
			return;
		}
		canvas.setAttribute("aria-hidden", "true");
		canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 240ms linear";
		host.appendChild(canvas);
		var preference = window.matchMedia("(prefers-reduced-motion: reduce)"),
			active = true,
			visible = true;
		var raf = 0,
			last = null,
			next = 0,
			interval = 1000 / 60,
			elapsed = 0,
			dirty = true,
			width = 1,
			height = 1,
			onScale;
		var governor = window.SSO_FRAMES,
			previewFrame,
			previewObserver;
		if (new URLSearchParams(location.search).has("preview")) previewFrame = window.frameElement;
		function fit() {
			var w = host.clientWidth || 1,
				h = host.clientHeight || 1;
			var previewScale =
				previewFrame && previewFrame.offsetWidth ? previewFrame.getBoundingClientRect().width / previewFrame.offsetWidth : 1;
			var scale = Math.min((window.devicePixelRatio || 1) * previewScale, Math.sqrt(1382400 / (w * h)));
			if (governor) scale *= governor.scale();
			width = Math.max(1, Math.round(w * scale));
			height = Math.max(1, Math.round(h * scale));
			dirty = false;
		}
		function frame(now) {
			raf = 0;
			if (!active || !visible || document.hidden) return;
			if (dirty || now >= next - 0.4) {
				if (dirty) fit();
				if (last !== null) elapsed += SSO.frameDelta(now - last, 0.08);
				last = now;
				// The Studio governor already paces busy sources. This ceiling also
				// avoids extra draws on high-refresh monitors.
				next = next && now - next < interval ? next + interval : now + interval;
				renderer.draw(width, height, elapsed, 2 * Math.PI * ((elapsed % 631) / 631));
				if (canvas.style.opacity !== "1") canvas.style.opacity = "1";
			}
			if (!wantsStill(c.motion, preference)) raf = requestAnimationFrame(frame);
		}
		function sync() {
			cancelAnimationFrame(raf);
			last = null;
			next = 0;
			if (active && visible && !document.hidden) raf = requestAnimationFrame(frame);
		}
		function resized() {
			dirty = true;
			sync();
		}
		var off = SSO.obs.on("obsSourceVisibleChanged", function (e) {
			if (e && typeof e.visible === "boolean") {
				visible = e.visible;
				sync();
			}
		});
		function stop() {
			if (!active) return;
			active = false;
			cancelAnimationFrame(raf);
			off();
			if (onScale) onScale();
			if (previewObserver) previewObserver.disconnect();
			canvas.removeEventListener("webglcontextlost", lost);
			window.removeEventListener("resize", resized);
			document.removeEventListener("visibilitychange", sync);
			preference.removeListener(sync);
			renderer.stop();
			if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
		}
		function lost(e) {
			e.preventDefault();
			stop();
			fallback();
		}
		canvas.addEventListener("webglcontextlost", lost, false);
		window.addEventListener("resize", resized);
		document.addEventListener("visibilitychange", sync);
		preference.addListener(sync);
		if (previewFrame) {
			previewObserver = new MutationObserver(resized);
			previewObserver.observe(previewFrame, { attributes: true, attributeFilter: ["style"] });
		}
		if (governor && governor.onScale) onScale = governor.onScale(resized, true);
		SSO.onCleanup(host, stop);
		sync();
	};
})();
