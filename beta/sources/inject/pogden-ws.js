(function () {
	// SSApp already monitors these frames. The extension needs only the IDs.
	if (window.__ssnPogdenSocketObserver || (window.ninjafy && window.ninjafy.onWebSocketMessage)) return;
	window.__ssnPogdenSocketObserver = true;
	window.WebSocket = new Proxy(window.WebSocket, {
		construct: function (target, args, newTarget) {
			const socket = Reflect.construct(target, args, newTarget);
			if (!/^wss:\/\/(?:www\.)?pogden\.com\/ws\/chat\//i.test(socket.url)) return socket;
			const path = new URL(socket.url).pathname;
			socket.addEventListener("message", function (event) {
				try {
					const frame = JSON.parse(event.data);
					if (frame.type !== "history" && frame.type !== "msg") return;
					const history = frame.type === "history";
					const ids = history ? frame.messages.map(m => m.id) : [frame.id];
					document.dispatchEvent(new CustomEvent("ssn-pogden-chat", { detail: { path, history, ids } }));
				} catch (e) {}
			});
			return socket;
		}
	});
})();
