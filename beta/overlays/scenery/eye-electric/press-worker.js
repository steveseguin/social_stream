/* The worker owns the drawing surface. The page sends at most one outstanding frame. */
self.SSO = {};
importScripts("../../../thirdparty/three/three.min.js", "vector-press.js?v=live3");
importScripts("impressions.js", "print-room.js?v=engraving1", "woodcuts.js?v=engraving1", "projector.js?v=engraving1");
var draw;
self.onmessage = function (event) {
	try {
		var frame = event.data;
		if (frame.canvas) draw = SSO.eyeProjection(frame.canvas, frame.seed);
		else self.postMessage({ name: draw(frame.width, frame.height, frame.time) });
	} catch (err) {
		self.postMessage({ error: true });
	}
};
