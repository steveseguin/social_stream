

(() => {
  /**
  * @typedef {{ type: typeof WSEventType.RECEIVE | typeof WSEventType.SEND, data: string }} WSEventPayload
  */

  const WSEventType = /** @type {const} */ ({
    /** When a message is received from the Whatnot WS */
    RECEIVE: "receive",
    /** When a message is sent through the Whatnot WS */
    SEND: "send"
  });

  /**
   * Ensures that the given data is a string.
   * @param {*} data 
   * @returns {string}
   */
  function normalizeToString(data) {
    if (typeof data === "string") return data;
    try {
      if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) {
        return new TextDecoder().decode(data);
      }
      return typeof data === "object" ? JSON.stringify(data) : String(data);
    } catch (e) {
      return String(data);
    }
  }

  const OriginalWS = window.WebSocket;
  if (OriginalWS.__ssnWhatnotInterceptor) return;
  /**
   * Prevent site scripts from overwriting and intercepting window.postMessage
   * @type {typeof window.postMessage}
   */
  const _postMessage = window.postMessage.bind(window);
  /**
   * 
   * @param {WSEventPayload} data 
   * @returns 
   */
  const postMessage = (data) => _postMessage({
    ...data,
    source: "whatnot-ws-interceptor"
  }, window.location.origin);
  let exited = false;
  /**
   * Safely executes a callback, handling extension context invalidation. Will not execute if already exited.
   * @param {() => any} cb The callback to attempt to execute
   * @param {() => any} onExit Executed when the extension context is invalidated
   */
  async function safely(cb, onExit) {
    if (exited) return;
    try {
      return await cb();
    } catch (e) {
      if (e instanceof Error && e.message === "Extension context invalidated.") {
        return onExit();
      }

      throw e;
    }
  }

  // Keep the site's account-bound socket URL in this world. Only subscribe to
  // chat after Whatnot has requested the same public show in this document.
  let captureChat = false;
  let siteShow = "";
  let joiningSocket = null;
  let siteUrl = "";
  let reader = null;
  let retry = null;
  let heartbeat = null;
  let joinTimeout = null;
  let attempts = 0;
  let lastChatId = "";
  let hadEmptySnapshot = false;
  let initialHistory = new Set();

  function publicShow() {
    if (!/^(www\.)?whatnot\.com$/.test(location.hostname)) return "";
    const match = location.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?live\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/?$/i);
    return match ? match[1].toLowerCase() : "";
  }

  function closeReader() {
    clearTimeout(retry);
    clearTimeout(joinTimeout);
    clearInterval(heartbeat);
    retry = null;
    if (reader) {
      reader.onopen = reader.onmessage = reader.onclose = reader.onerror = null;
      try { reader.close(); } catch (e) {}
      reader = null;
    }
  }

  function resetChat() {
    closeReader();
    lastChatId = "";
    hadEmptySnapshot = false;
    initialHistory.clear();
    attempts = 0;
  }

  function retryChat() {
    closeReader();
    if (captureChat && siteShow && siteShow === publicShow()) {
      retry = setTimeout(openChat, Math.min(30000, 1000 * Math.pow(2, Math.min(attempts++, 5))));
    }
  }

  function openChat() {
    retry = null;
    if (reader || !captureChat || !siteUrl || siteShow !== publicShow()) return;
    const topic = "chat:" + siteShow;
    let socket;
    try { socket = new OriginalWS(siteUrl); } catch (e) { retryChat(); return; }
    reader = socket;
    const recoverAfter = lastChatId;
    const recoverFromEmpty = hadEmptySnapshot && !recoverAfter;
    let snapshotReceived = false;
    let receivedLive = false;
    let ref = 1;
    let pending = "";
    let joined = false;
    function send(event, channel, joinRef) {
      socket.send(JSON.stringify([joinRef, String(ref++), channel, event, {}]));
    }
    function deliver(row) {
      if (!row || typeof row.id !== "string" || !row.id || (row.topic && row.topic !== topic)) return;
      postMessage({ type: "receive", chatReaderShow: siteShow, data: JSON.stringify([null, null, topic, "new_msg", row]), receivedAt: Date.now() });
      return true;
    }
    joinTimeout = setTimeout(retryChat, 15000);
    socket.onopen = function () {
      try { send("phx_join", topic, "1"); } catch (e) { retryChat(); }
    };
    socket.onmessage = function (event) {
      if (socket !== reader || !captureChat) return;
      if (siteShow !== publicShow()) { resetChat(); siteUrl = ""; siteShow = ""; return; }
      let frame;
      try { frame = JSON.parse(event.data); } catch (e) { return; }
      if (!Array.isArray(frame) || frame.length !== 5) return;
      if (frame[2] === "phoenix" && frame[3] === "phx_reply" && pending === frame[1] && frame[4] && frame[4].status === "ok") {
        pending = "";
        attempts = 0;
        return;
      }
      if (frame[2] !== topic) return;
      if (frame[3] === "phx_reply" && frame[1] === "1" && !joined) {
        if (!frame[4] || frame[4].status !== "ok") { closeReader(); return; }
        clearTimeout(joinTimeout);
        joined = true;
        heartbeat = setInterval(function () {
          if (pending) { retryChat(); return; }
          pending = String(ref);
          try { send("heartbeat", "phoenix", null); } catch (e) { retryChat(); }
        }, 15000);
      } else if (frame[3] === "phx_error" || frame[3] === "phx_close") {
        retryChat();
      } else if (joined && frame[3] === "new_msg") {
        if (deliver(frame[4])) { lastChatId = frame[4].id; receivedLive = true; }
      } else if (joined && !snapshotReceived && frame[3] === "latest_messages" && frame[4] && Array.isArray(frame[4].messages)) {
        const rows = frame[4].messages; // Newest first. Only recover a gap with a known boundary.
        snapshotReceived = true;
        if (!recoverAfter && !recoverFromEmpty) initialHistory = new Set(rows.filter(row => row && row.id).map(row => row.id));
        hadEmptySnapshot = !rows.length;
        const previous = recoverFromEmpty ? rows.length : rows.findIndex(row => row && row.id === recoverAfter);
        for (let i = previous - 1; i >= 0; i--) deliver(rows[i]);
        if (!receivedLive && rows[0] && rows[0].id) lastChatId = rows[0].id;
      }
    };
    socket.onclose = socket.onerror = function () { if (socket === reader) retryChat(); };
  }

  window.addEventListener("message", function (event) {
    if (event.source !== window || event.origin !== location.origin || !event.data || event.data.source !== "ssn-whatnot-chat-state") return;
    captureChat = event.data.enabled === true;
    if (!captureChat || siteShow !== publicShow()) resetChat();
    if (siteShow !== publicShow()) { siteUrl = ""; siteShow = ""; }
    if (captureChat && !reader && !retry) openChat();
  });
  window.addEventListener("pagehide", function (event) {
    captureChat = false;
    if (event.persisted) closeReader();
    else resetChat();
  });

  // Virtualized chat rows have no DOM ID. Ask React for the backing chat ID
  // synchronously, before Whatnot can recycle the element for another message.
  document.addEventListener("ssn-whatnot-row-id", function (event) {
    const row = event.target;
    if (!captureChat || !siteShow || publicShow() !== siteShow || !row.matches || !row.matches("[data-testid='chat-message']")) return;
    const key = Object.keys(row).find(k => k.indexOf("__reactFiber$") === 0);
    let fiber = key && row[key];
    for (let depth = 0; fiber && depth < 12; depth++, fiber = fiber.return) {
      const message = fiber.memoizedProps && fiber.memoizedProps.message;
      if (message && typeof message.id === "string" && fiber.key === message.id && message.topic === "chat:" + siteShow) {
        row.setAttribute("data-ssn-chat-id", message.id);
        row.setAttribute("data-ssn-chat-history", initialHistory.has(message.id) ? "1" : "0");
        return;
      }
    }
  });

  window.WebSocket = function (/** @type {string | URL} */ url, /** @type {string | string[] | undefined} */ protocols) {
    const ws = new OriginalWS(url, protocols);

    let tUrl = typeof url === "string" ? url : url.href;
    if (tUrl.startsWith("wss://www.whatnot.com/")) {
      ws.addEventListener("open", function () { if (!exited) postMessage({ type: "open" }); });
      ws.addEventListener("close", function () { if (!exited) postMessage({ type: "close" }); });
      let chatJoin = null;
      const liveSocket = /^wss:\/\/www\.whatnot\.com\/services\/live\/socket\/websocket(?:\?|$)/.test(ws.url);
      /**
       * @type {typeof WebSocket.prototype.send}
       * @this {WebSocket}
       */
      function wsSend(data) {
        OriginalWS.prototype.send.call(this, data);
        if (liveSocket && typeof data === "string" && data.includes('"phx_join"')) {
          try {
            const frame = JSON.parse(data);
            const show = publicShow();
            if (show && frame[2] === "chat:" + show && frame[3] === "phx_join") {
              if (siteShow !== show) {
                resetChat();
                siteUrl = "";
              } else if (siteUrl && siteUrl !== ws.url) {
                // Whatnot can rotate its session URL while retrying the same
                // show. Join with the new credentials even if the page stalls.
                closeReader();
                siteUrl = ws.url;
                openChat();
              }
              siteShow = show;
              joiningSocket = ws;
              chatJoin = { topic: frame[2], ref: frame[1] };
            }
          } catch (e) {}
        }
        safely(() => postMessage({
          type: WSEventType.SEND,
          data: normalizeToString(data)
        }), cleanUp);
      };

      /**
       * @param {MessageEvent} event 
       */
      function onMessage(event) {
        if (chatJoin && typeof event.data === "string") {
          try {
            const frame = JSON.parse(event.data);
            if (frame[2] === chatJoin.topic && frame[1] === chatJoin.ref && frame[3] === "phx_reply") {
              if (ws === joiningSocket && frame[2] === "chat:" + publicShow() && frame[2] === "chat:" + siteShow) {
                if (frame[4] && frame[4].status === "ok") {
                  siteUrl = ws.url;
                  if (!reader && !retry) openChat();
                } else {
                  resetChat();
                  siteUrl = "";
                }
              }
              chatJoin = null;
              if (joiningSocket === ws) joiningSocket = null;
            }
          } catch (e) {}
        }
        console.log("Received message:", event.data);
        safely(() => postMessage({
          type: WSEventType.RECEIVE,
          receivedAt: Date.now(),
          data: normalizeToString(event.data)
        }), cleanUp);
      }
      ws.send = wsSend;
      ws.addEventListener("message", onMessage);

      function cleanUp() {
        if (exited) return;
        ws.send = OriginalWS.prototype.send.bind(ws);
        ws.removeEventListener("message", onMessage);
        window.WebSocket = OriginalWS;
        exited = true;
        captureChat = false;
        resetChat();
        console.log("Cleaned up WebSocket interception");
      }
    }

    return ws;
  };

  Object.defineProperty(window.WebSocket, "__ssnWhatnotInterceptor", { value: true });
  window.WebSocket.prototype = OriginalWS.prototype;

  for (const prop in OriginalWS) {
    window.WebSocket[prop] = OriginalWS[prop];
  }
  window.WebSocket.CONNECTING = OriginalWS.CONNECTING;
  window.WebSocket.OPEN = OriginalWS.OPEN;
  window.WebSocket.CLOSING = OriginalWS.CLOSING;
  window.WebSocket.CLOSED = OriginalWS.CLOSED;

  console.log("WebSocket interception script loaded");
})();
