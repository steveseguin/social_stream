# Building Custom Overlays for Social Stream Ninja

For downloading existing overlays, session IDs, opening files directly in OBS, and a design guide for each overlay family, start with [Design your own Social Stream Ninja overlays](overlay-customization-guide.html).

Already have a StreamElements or Streamlabs custom chat skin? Follow the [chat widget import guide](streamelements-chat-guide.html) to preview it and download an OBS HTML file.

You can edit, rename and use Social Stream Ninja overlays on monetized streams under GPLv3. When distributing copies of the code, include the license and keep the copyright, license and warranty notices. For a modified version, identify and date your changes and distribute the covered code under GPLv3. Check the credits for any third-party artwork or widgets you reuse. [Project license](https://github.com/steveseguin/social_stream/blob/beta/LICENSE).

Building a game or reward from gifts and chat? See [Build games and rewards](making-games.html) for platform amounts, gift streaks, and three editable starters.

## 1\. Introduction

Transport migration: `server`, `server2` and `server3` are page-specific routes, not interchangeable switches. For maintained direct-chat consumers, `server2` receives captured chat on channel 4; Featured selections normally use channel 2. `localserver` changes the endpoint and does not grant host publishing/control permissions. Explicit route URLs take precedence over the local default. See the [current transport status](transport-migration-status.md) before claiming server-only support for a custom overlay.

If an overlay retains P2P while receiving the same chat through a socket, deduplicate at the shared ingress before rendering or counting. Reuse `js/transport-dedupe.js` and pass the actual source (`p2p`, `api`, or `extension`). Public feature controls use the packaged `shared/overlay-control-transport.js`; private AI requests still use their existing client-bound bridge. Publish shared helpers alongside standalone pages.

Social Stream Ninja (SSN) is a versatile application for consolidating and managing live social media streams. While it offers several built-in overlay pages (like `dock.html`, `featured.html`, `events.html`, etc.), users and developers can create their own custom HTML/CSS/JavaScript-based overlays to tailor the visual experience and functionality to specific needs.

This guide explains how to build such custom pages, focusing on connecting to the SSN backend, receiving and processing messages, and displaying them, all *without* modifying the core `background.js` application.

## 2\. Prerequisites

  - Basic understanding of HTML, CSS, and JavaScript.
  - Familiarity with JSON data structures.
  - A running instance of the Social Stream Ninja extension or standalone application.

## 3\. Core Concepts Recap

Before diving into custom page creation, let's revisit some core SSN concepts from the "Understanding Social Stream Ninja for AI Integration" document:

  - **`streamID` (Session ID):** Your unique session identifier. This is crucial and will be needed to connect your custom page. It's typically found in the SSN extension's settings.
  - **`password` (Optional):** If your SSN session is password-protected, you'll need this.
  - **Message Structure:** Incoming data will be JSON objects. Refer to the "Message Structure" section in the AI integration document for a detailed list of common fields (e.g., `id`, `type`, `chatname`, `chatmessage`, `hasDonation`, `event`).

### Image-only chat and Twitch GIFs

Render `data.contentimg` independently of `data.chatmessage`. Twitch GIF messages can have an empty `chatmessage` and put their descriptive label in `data.meta.gifLabel`. Do not discard a chat message just because it has `meta`; skip metadata-only updates only when they have no displayable content. `textonly` controls chat text rendering, not attachments.

Use an `<img>` for image/GIF URLs, assign its `src` as a DOM property, and size it separately from inline emotes. Preserve the image aspect ratio; compact tickers should reserve a fixed image slot so loading an image does not change message spacing mid-animation.

## 4\. Connection Methods for Custom Overlays

Custom overlay pages primarily connect to the Social Stream Ninja backend to receive messages. There are two main ways:

### 4.1. VDO.Ninja Iframe (Recommended for Overlays)

This is the most common and straightforward method for overlay pages. Your custom HTML page will embed a VDO.Ninja iframe. This iframe acts as a bridge, receiving data from the SSN `background.js` (via VDO.Ninja's WebRTC or WebSocket infrastructure) and then passing it to your parent HTML page (your custom overlay) using `window.postMessage()`.

**How it works:**

1.  The SSN `background.js` sends messages to a VDO.Ninja room associated with your `streamID`.
2.  Your custom overlay page includes an iframe whose `src` is a VDO.Ninja URL pointing to the *same* `streamID`. This iframe is configured typically as a "view-only" or specific-label client.
3.  When the iframe receives data from SSN, it uses `parent.postMessage()` to send the data to your custom HTML page.
4.  Your custom page listens for these messages using `window.addEventListener('message', callbackFunction)`.

**Example Iframe Setup:**

```html
<iframe id="ssn_bridge" style="display:none;"></iframe>

<script>
    const urlParams = new URLSearchParams(window.location.search);
    const roomID = urlParams.get("session") || "test"; // Get streamID from URL param
    const password = urlParams.get("password") || "false"; // Get password from URL param
    const label = urlParams.get("label") || "dock"; // Use dock for the normal live feed

    const iframe = document.getElementById('ssn_bridge');
    // &view=roomID ensures it only receives data. &label=dock receives normal live chat/events.
    // Custom labels only receive targeted messages.
    // &noaudio &novideo &cleanoutput are typical for data-only VDO.Ninja clients.
    iframe.src = `https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=${encodeURIComponent(password)}&view=${encodeURIComponent(roomID)}&label=${encodeURIComponent(label)}&noaudio&novideo&cleanoutput&room=${encodeURIComponent(roomID)}`;

    // Listen for messages from the iframe
    window.addEventListener('message', function(event) {
        // IMPORTANT: Check event.source to ensure the message is from your iframe
        if (event.source !== iframe.contentWindow) {
            return;
        }

        if (event.data && event.data.dataReceived && event.data.dataReceived.overlayNinja) {
            const ssnMessage = event.data.dataReceived.overlayNinja;
            // Now, ssnMessage contains the data from Social Stream Ninja
            processIncomingSSNMessage(ssnMessage);
        } else if (event.data && event.data.actionType) { // For specific action payloads
             processIncomingSSNMessage(event.data);
        }
    });

    function processIncomingSSNMessage(data) {
        console.log("Received SSN Data:", data);
        // Your custom logic to display/filter/process the message
        // Example: displayMessage(data);
    }
</script>
```

**Key Iframe URL Parameters for VDO.Ninja:**

  - `&room=STREAM_ID`: Specifies the main VDO.Ninja room to connect to.
  - `&view=STREAM_ID`: Makes this client a viewer in the specified room, receiving data sent to that room.
  - `&label=dock`: Receives normal live chat/events from SSN. Use a custom label only when you want targeted messages specifically for that overlay.
  - `&password=PASSWORD`: If your SSN session is password protected.
  - `&novideo`, `&noaudio`: Ensures no accidental camera/mic activation.
  - `&cleanoutput`: Simplifies the VDO.Ninja interface within the iframe.
  - `&ln`: (Light Ninja) a more performant version of VDO.Ninja, for viewing.

**Audio routing note (`&mixminus`):**

  - `&mixminus` provides N-1 (mix-minus) routing: each participant hears everyone except themselves.
  - Useful for reducing self-return loops in complex panel routing, but does **not** on its own solve speaker-to-mic acoustic bleed in the room.
  - For speaker-based rooms, keep browser voice processing enabled on guest links (`&aec=1&denoise=1&autogain=1`) and avoid `&proaudio`/`&stereo` unless you are intentionally bypassing processing.
  - For no-headphone panels, consider adding a conservative gate such as `&noisegate=4` (then tune as needed) to reduce open-mic recapture between turns.

See `dock.html`, `featured.html`, `events.html` etc. for more examples of iframe setups. `dock.html` uses `label=dock`, while `featured.html` and `events.html` both use `label=overlay` (`actions.html` uses `label=actions`).

### 4.2. WebSocket API (Advanced)

For more direct control or server-side integrations, you can connect to the SSN WebSocket server (`wss://io.socialstream.ninja`). This bypasses the need for an iframe but requires handling the WebSocket connection and message parsing directly in your JavaScript.

**Required Settings (Global settings → Mechanics):**

| Use Case | Required Toggles | Channel |
|----------|-----------------|---------|
| **Remote Control** (send commands) | Toggle 1: "Enable remote API control of extension" | Channel 1 (default) |
| **Chat Listener** (receive chat messages) | Toggle 1 + Toggle 3: "Send chat messages to API server" | Channel 4 |

**Connection:**

```javascript
const urlParams = new URLSearchParams(window.location.search);
const roomID = urlParams.get("session") || "test";
// Channel 4 receives chat messages when "Send chat messages to API server" toggle is enabled
const inChannel = urlParams.get("in_channel") || "4"; // Channel 4 = chat messages from extension
const outChannel = urlParams.get("out_channel") || "3"; // Channel to send commands (if needed)

const socketServerURL = urlParams.get("server") || "wss://io.socialstream.ninja";
const socket = new WebSocket(socketServerURL);

socket.onopen = function() {
    console.log("WebSocket Connected!");
    const joinMessage = {
        join: roomID,
        in: parseInt(inChannel),  // Channel(s) this client wants to receive messages from
        out: parseInt(outChannel) // Default channel this client will send messages to
    };
    socket.send(JSON.stringify(joinMessage));
};

socket.onmessage = function(event) {
    try {
        const data = JSON.parse(event.data);
        // Messages from SSN are often wrapped.
        if (data.overlayNinja) {
            processIncomingSSNMessage(data.overlayNinja);
        } else if (data.action && data.value) { // Simple command format
            // Less common for overlays to receive this directly unless targeted
            console.log("Received command:", data);
        } else {
            // Potentially direct message data if not wrapped
            processIncomingSSNMessage(data);
        }
    } catch (e) {
        console.error("Error parsing WebSocket message:", e);
    }
};

socket.onerror = function(error) {
    console.error("WebSocket Error:", error);
};

socket.onclose = function() {
    console.log("WebSocket Disconnected. Attempting to reconnect...");
    // Implement reconnection logic if needed
};

function processIncomingSSNMessage(data) {
    console.log("Received SSN Data via WebSocket:", data);
    // Your custom logic
}
```

This method is more common for tools that interact with SSN rather than purely visual overlays, but it's an option. `dock.html` uses a similar WebSocket connection for its primary communication.

## 5\. Receiving and Processing Messages

Once connected, your custom page will receive message objects.

### Message Structure (Recap)

A typical message object might look like this (fields vary based on source and event):

```json
{
    "id": 1678886400000,
    "type": "twitch",
    "chatname": "StreamFan123",
    "chatmessage": "Great stream! 🎉",
    "chatimg": "url_to_avatar.png",
    "timestamp": 1678886400000,
    "hasDonation": null, // Or "$5.00"
    "membership": null, // Or "Tier 1 Subscriber"
    "event": null, // Or "follow"
    "userid": "123456789",
    "nameColor": "#FF00FF",
    "chatbadges": ["url_to_badge.png"],
    "contentimg": null, // Or "url_to_image_in_chat.gif"
    "karma": 0.85,
    "bot": false,
    "mod": false,
    "host": false,
    "vip": true,
    "tid": 101 // Browser tab ID
}
```

Refer to [docs/event-reference.html](event-reference.html) for the canonical fields; source-specific additions belong in `meta`.

> **Note:** Reserve the `event` field for true system notifications (follows, raids, /me actions, etc.). Regular chat messages should leave `event` unset/false so they are never mistaken for events.

### Safe display inputs

Treat incoming fields as untrusted. For the examples below, save your page at the extracted repository root and load `libs/objects.js`, then `shared/utils/chatHtml.js`, before the renderer. Render names and other plain fields with `textContent`. Only HTML-mode `chatmessage` goes through `SocialStreamChatHTML.sanitize`; `textonly` messages remain literal text. Never evaluate a message as code. See the [AI prompt and input checks](overlay-customization-guide.html#safe-input).

The image helper below accepts HTTP(S) images and raster base64 data images; it rejects script-scheme URLs and embedded documents. Use the existing media helper/policy when modifying an established overlay instead of replacing its supported media handling with this smaller example.

### Client-Side Filtering and Logic

Your JavaScript code will be responsible for deciding what to do with each incoming message.

```javascript
function processIncomingSSNMessage(data) {
    // --- Basic Filtering Examples ---

    // 1. Filter by message type (source platform)
    if (data.type === 'youtube') {
        // console.log("This is a YouTube message:", data.chatname, data.chatmessage);
        // displayYouTubeMessage(data);
    } else if (data.type === 'twitch') {
        // console.log("This is a Twitch message:", data.chatname, data.chatmessage);
        // displayTwitchMessage(data);
    }

    // 2. Filter by event type
    if (data.event === 'follow') {
        // console.log("New Follower:", data.chatname, "on", data.type);
        // displayFollowAlert(data);
    } else if (data.event === 'subscriber') {
        // console.log("New Subscriber:", data.chatname, "on", data.type);
        // displaySubscriberAlert(data);
    }

    // 3. Filter for donations
    if (data.hasDonation) {
        // console.log("Donation Received:", data.chatname, "donated", data.hasDonation, "on", data.type);
        // displayDonation(data);
    }

    // Kick paid support, including older KICKs rows without an event marker.
    if (data.type === 'kick' && data.hasDonation) {
        // displayKickDonation(data);
    }
    // Current KICKs gifts also have event === 'gift'; tips use 'donation'.
    // hasDonation contains the amount, for example "1000 KICKs".

    // 4. Filter for messages from VIPs
    if (data.vip) {
        // console.log("VIP Message from", data.chatname, ":", data.chatmessage);
        // highlightVIPMessage(data);
    }

    // 5. Filter out messages from bots (if identified)
    if (data.bot) {
        // console.log("Ignoring bot message from", data.chatname);
        return; // Don't process further
    }

    // --- More Complex Filtering ---
    const urlParams = new URLSearchParams(window.location.search);
    const onlyShowType = urlParams.get('onlytype'); // e.g., &onlytype=twitch
    const hideType = urlParams.get('hidetype');     // e.g., &hidetype=youtube
    const showEventsOnly = urlParams.has('eventsonly'); // &eventsonly
    const donationsOnly = urlParams.has('donationsonly'); // &donationsonly

    if (onlyShowType && data.type !== onlyShowType) {
        return;
    }
    if (hideType && data.type === hideType) {
        return;
    }
    if (showEventsOnly && !data.event) {
        return;
    }
    if (donationsOnly && !data.hasDonation) {
        return;
    }

    // --- Fallback: Display all other messages or specific content ---
    displayGenericMessage(data);
}

function displayGenericMessage(data) {
    const messageList = document.getElementById('message-list');
    if (!messageList) return;

    const messageElement = document.createElement('li');
    messageElement.className = 'message-item';
    // Use a restricted token for class names, never an HTML attribute string.
    const sourceClass = String(data.type || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '-');
    messageElement.classList.add('message-type-' + sourceClass);
    if (data.event) {
        messageElement.classList.add('event-' + String(data.event).replace(/[^a-zA-Z0-9_-]/g, '-'));
    }

    appendSafeImage(messageElement, data.chatimg, 'avatar', data.chatname || 'User');

    const name = document.createElement('strong');
    name.textContent = String(data.chatname || 'Anonymous');
    if (data.nameColor && CSS.supports('color', String(data.nameColor))) {
        name.style.color = String(data.nameColor);
    }
    messageElement.appendChild(name);
    messageElement.appendChild(document.createTextNode(': '));

    const body = document.createElement('span');
    const message = String(data.chatmessage == null ? '' : data.chatmessage);
    if (data.textonly) {
        body.textContent = message;
    } else {
        body.innerHTML = SocialStreamChatHTML.sanitize(message);
    }
    messageElement.appendChild(body);

    if (data.hasDonation) appendPlainLabel(messageElement, 'donation-info', ' Donation: ' + data.hasDonation);
    if (data.membership) appendPlainLabel(messageElement, 'membership-info', ' Member: ' + data.membership);
    // Image-only chat is valid; do not require a nonempty chatmessage.
    appendSafeImage(messageElement, data.contentimg, 'content-image', 'Chat attachment');

    messageList.appendChild(messageElement);
    messageList.scrollTop = messageList.scrollHeight;
    const params = new URLSearchParams(window.location.search);
    const maxMessages = Math.max(1, parseInt(params.get('limit'), 10) || 50);
    while (messageList.children.length > maxMessages) {
        messageList.removeChild(messageList.firstChild);
    }
}

function appendPlainLabel(parent, className, text) {
    const label = document.createElement('span');
    label.className = className;
    label.textContent = String(text);
    parent.appendChild(label);
}

function appendSafeImage(parent, value, className, alt) {
    if (typeof value !== 'string' || !value) return;
    let safeUrl;
    try {
        const url = new URL(value, window.location.href);
        // This example accepts web images and raster base64 data images.
        const rasterData = /^data:image\/(?:png|jpeg|gif|webp|avif|bmp);base64,/i.test(value);
        if (url.protocol !== 'https:' && url.protocol !== 'http:' && !rasterData) return;
        safeUrl = url.href;
    } catch (error) { return; }

    const image = document.createElement('img');
    image.src = safeUrl;
    image.alt = String(alt);
    image.className = className;
    parent.appendChild(image);
}
```

## 6\. Displaying Messages

How you display messages is entirely up to your HTML and CSS design.

**Basic HTML Structure:**

```html
<!DOCTYPE html>
<html>
<head>
    <title>My Custom SSN Overlay</title>
    <script src="./libs/objects.js"></script>
    <script src="./shared/utils/chatHtml.js"></script>
    <style>
        body { background-color: transparent; color: white; font-family: sans-serif; }
        .message-list { list-style: none; padding: 10px; }
        .message-item { margin-bottom: 8px; padding: 5px; background-color: rgba(0,0,0,0.5); border-radius: 4px; }
        .avatar { width: 24px; height: 24px; border-radius: 50%; vertical-align: middle; margin-right: 5px; }
        .donation-info { color: #FFD700; font-weight: bold; }
        .membership-info { color: #ADFF2F; font-weight: bold; }
        .content-image { max-width: 100px; max-height: 100px; display: block; margin-top: 5px;}
    </style>
</head>
<body>
    <ul id="message-list">
        </ul>

    <iframe id="ssn_bridge" style="display:none;"></iframe>
    <script>
        // JavaScript from Section 4.1 and 5 (processIncomingSSNMessage, displayGenericMessage)
        // would go here.
        const urlParams = new URLSearchParams(window.location.search);
        const roomID = urlParams.get("session") || "test";
        const password = urlParams.get("password") || "false";
        const label = urlParams.get("label") || "dock"; // Use dock for the normal live feed

        const iframe = document.getElementById('ssn_bridge');
        iframe.src = `https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=${encodeURIComponent(password)}&view=${encodeURIComponent(roomID)}&label=${encodeURIComponent(label)}&noaudio&novideo&cleanoutput&room=${encodeURIComponent(roomID)}`;

        window.addEventListener('message', function(event) {
            if (event.source !== iframe.contentWindow) { return; }
            if (event.data && event.data.dataReceived && event.data.dataReceived.overlayNinja) {
                processIncomingSSNMessage(event.data.dataReceived.overlayNinja);
            } else if (event.data && event.data.actionType) {
                 processIncomingSSNMessage(event.data);
            }
        });

        function processIncomingSSNMessage(data) {
            // Add any filtering specific to this overlay
            // For example, if this overlay should only show donations from YouTube:
            // if (data.type !== 'youtube' || !data.hasDonation) {
            //    return;
            // }
            displayGenericMessage(data); // Use the display function from above
        }

        function displayGenericMessage(data) {
            const messageList = document.getElementById('message-list');
            if (!messageList) return;

            const messageElement = document.createElement('li');
            messageElement.className = 'message-item';
            // Use a restricted token for class names, never an HTML attribute string.
            const sourceClass = String(data.type || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '-');
            messageElement.classList.add('message-type-' + sourceClass);
            if (data.event) {
                messageElement.classList.add('event-' + String(data.event).replace(/[^a-zA-Z0-9_-]/g, '-'));
            }

            appendSafeImage(messageElement, data.chatimg, 'avatar', data.chatname || 'User');

            const name = document.createElement('strong');
            name.textContent = String(data.chatname || 'Anonymous');
            if (data.nameColor && CSS.supports('color', String(data.nameColor))) {
                name.style.color = String(data.nameColor);
            }
            messageElement.appendChild(name);
            messageElement.appendChild(document.createTextNode(': '));

            const body = document.createElement('span');
            const message = String(data.chatmessage == null ? '' : data.chatmessage);
            if (data.textonly) {
                body.textContent = message;
            } else {
                body.innerHTML = SocialStreamChatHTML.sanitize(message);
            }
            messageElement.appendChild(body);

            if (data.hasDonation) appendPlainLabel(messageElement, 'donation-info', ' Donation: ' + data.hasDonation);
            if (data.membership) appendPlainLabel(messageElement, 'membership-info', ' Member: ' + data.membership);
            // Image-only chat is valid; do not require a nonempty chatmessage.
            appendSafeImage(messageElement, data.contentimg, 'content-image', 'Chat attachment');

            messageList.appendChild(messageElement);
            messageList.scrollTop = messageList.scrollHeight;
            const params = new URLSearchParams(window.location.search);
            const maxMessages = Math.max(1, parseInt(params.get('limit'), 10) || 50);
            while (messageList.children.length > maxMessages) {
                messageList.removeChild(messageList.firstChild);
            }
        }

        function appendPlainLabel(parent, className, text) {
            const label = document.createElement('span');
            label.className = className;
            label.textContent = String(text);
            parent.appendChild(label);
        }

        function appendSafeImage(parent, value, className, alt) {
            if (typeof value !== 'string' || !value) return;
            let safeUrl;
            try {
                const url = new URL(value, window.location.href);
                // This example accepts web images and raster base64 data images.
                const rasterData = /^data:image\/(?:png|jpeg|gif|webp|avif|bmp);base64,/i.test(value);
                if (url.protocol !== 'https:' && url.protocol !== 'http:' && !rasterData) return;
                safeUrl = url.href;
            } catch (error) { return; }

            const image = document.createElement('img');
            image.src = safeUrl;
            image.alt = String(alt);
            image.className = className;
            parent.appendChild(image);
        }

    </script>
</body>
</html>
```

## 7\. Sending Commands (Optional)

If your custom page needs to send commands back to SSN (e.g., to feature a message, clear the overlay, similar to what `dock.html` does), you can use `iframe.contentWindow.postMessage()`.

```javascript
// In your custom_overlay.html, assuming 'iframe' is your VDO.Ninja bridge iframe
function sendCommandToSSN(commandObject) {
    if (iframe && iframe.contentWindow) {
        // The command needs to be wrapped for the VDO.Ninja iframe to relay it as a "data send"
        // The target for these commands is usually the SSN background script itself,
        // or other components listening on the main room feed.
        iframe.contentWindow.postMessage({
            sendData: { overlayNinja: commandObject },
            type: "pcs" // "pcs" is often used for sending data to all peers in the room
            // Optionally add a UUID if targeting a specific peer, though less common for overlay->background commands
        }, "*"); // Target origin should be restricted in production
    }
}

// Example: Command to feature a message (if your custom page were a dock replacement)
function featureMessageOnOverlay(messageData) {
    // 'messageData' should be the full SSN message object you want to feature
    sendCommandToSSN(messageData); // SSN background.js's sendToDestinations will pick this up
                                   // if it's sent to the main room or a specific label it listens to.
                                   // featured.html listens for any message.
}

// Example: Command to clear the featured overlay
function clearFeaturedOverlay() {
    // Sending 'false' or an object with a 'clear' action can work.
    // The exact payload depends on what featured.html (or your custom featured display) expects.
    // A common pattern is that `featured.html` clears its display when it receives `false`.
    sendCommandToSSN(false);
    // OR, more explicitly if your featured overlay handles it:
    // sendCommandToSSN({ action: "clearOverlay" });
}
```

The `background.js` listens for messages from the VDO.Ninja iframe. When it receives a message structured like `{ sendData: { overlayNinja: actualPayload } }`, it processes `actualPayload` via its `processIncomingRequest` function, which can then trigger `sendToDestinations`. If `actualPayload` is a message object, it gets sent to other overlays like `featured.html`.

## 8\. URL Parameters for Customization

Remember that SSN overlays are highly customizable via URL parameters. Your custom page can also implement its own URL parameters for styling and behavior.

**Common SSN URL Parameters your custom page might want to *respect* or *replicate*:**

  - `&session=STREAM_ID`: **Required** for connection.
  - `&password=PASSWORD`: Optional.
  - `&label=YOUR_LABEL`: For targeted messaging.
  - `&css=URL_TO_CSS_FILE` or `&b64css=BASE64_ENCODED_CSS`: For custom styling.
  - `&font=FONT_NAME`: Specify a font.
  - `&googlefont=FONT_NAME`: Specify a Google Font.
  - `&scale=FLOAT`: Scale the entire overlay.
  - `&limit=NUMBER`: Limit the number of messages displayed.
  - `&hidesource=1`: To hide the source platform icon/name.
  - `&showtime=MILLISECONDS`: How long to display a message before auto-hiding; `0` disables timed hiding. Pre-styled chat overlay links inherit this value from the Main chat overlay settings. Moving overlays can still leave the screen naturally before this timeout.
  - `&fadeout=1`: To enable fade-out animations.
  - `&showviewercount`: Show per-source viewer totals in the dock's top-right bar. An open dock requests viewer-count collection for 70 minutes and renews that request hourly, so a direct dock URL can enable collection without permanently changing the global setting.
  - `&viewercountorder=twitch,youtube,kick`: Show these viewer counts from left to right, followed by any other sources. Users normally set this once by dragging platforms under **Viewer count order** in the app; that order is sent with each `viewer_updates` event as `order` (and its `meta` keys follow it), so it reaches the dock, the viewer count overlay, the events dashboard and the meta overlay without changing any link. The URL parameter overrides it for a single link.
  - `&reserveviewercountspace`: Reserve space above the chat for that viewer count bar; off by default.
  - `&showlikecount`: Show per-source like totals in the dock's top-right bar. Enabling this through the popup also persistently enables global **Send platform like totals** (`captureliketotals` plus its legacy alias); turning the display option off does not disable global collection. Adding the URL parameter manually controls rendering only, so manual URLs still need the global setting enabled.
  - Filtering params: `&onlytype=`, `&hidetype=`, `&sources=`, `&hidesources=`, `&sourceids=`, `&hidesourceids=`, `&donationsonly=1`, `&eventsonly=1`, `&hidebots=1`, etc.

Your JavaScript can parse these using `URLSearchParams` and adjust behavior accordingly.

## 9\. Example: Minimalist Event Notification Overlay

This example shows an overlay that only displays new follower and subscriber events.

```html
<!DOCTYPE html>
<html>
<head>
    <title>Event Notifications</title>
    <style>
        body { background-color: transparent; color: white; font-family: Arial, sans-serif; overflow: hidden; }
        .event-notification-container {
            position: fixed;
            top: 20px;
            right: 20px;
            width: 300px;
        }
        .event-alert {
            background-color: rgba(30, 144, 255, 0.8); /* DodgerBlue */
            color: white;
            padding: 10px;
            margin-bottom: 10px;
            border-radius: 5px;
            box-shadow: 0 2px 5px rgba(0,0,0,0.3);
            opacity: 0;
            transform: translateX(100%);
            animation: slideInAndFadeOut 5s forwards; /* Show for 5 seconds */
        }
        .event-alert.follow { background-color: rgba(50, 205, 50, 0.8); } /* LimeGreen */
        .event-alert.subscriber { background-color: rgba(138, 43, 226, 0.8); } /* BlueViolet */

        @keyframes slideInAndFadeOut {
            0% { opacity: 0; transform: translateX(100%); }
            10% { opacity: 1; transform: translateX(0); }
            90% { opacity: 1; transform: translateX(0); }
            100% { opacity: 0; transform: translateX(100%); }
        }
    </style>
</head>
<body>
    <div id="event-notification-container"></div>
    <iframe id="ssn_bridge" style="display:none;"></iframe>

    <script>
        const urlParams = new URLSearchParams(window.location.search);
        const roomID = urlParams.get("session") || "test_events";
        const password = urlParams.get("password") || "false";
        const label = urlParams.get("label") || "dock";

        const iframe = document.getElementById('ssn_bridge');
        iframe.src = `https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=${encodeURIComponent(password)}&view=${encodeURIComponent(roomID)}&label=${encodeURIComponent(label)}&noaudio&novideo&cleanoutput&room=${encodeURIComponent(roomID)}`;

        const notificationContainer = document.getElementById('event-notification-container');

        window.addEventListener('message', function(event) {
            if (event.source !== iframe.contentWindow) { return; }
            if (event.data && event.data.dataReceived && event.data.dataReceived.overlayNinja) {
                processEvent(event.data.dataReceived.overlayNinja);
            }
        });

        function processEvent(data) {
            if (!data.event) return; // Only process actual events

            let messageText = '';
            let eventClass = '';

            switch(data.event) {
                case 'follow':
                    messageText = `${data.chatname || 'Someone'} just followed on ${data.type}!`;
                    eventClass = 'follow';
                    break;
                case 'subscriber': // Assuming 'subscriber' is the event name for new subs
                    messageText = `${data.chatname || 'Someone'} just subscribed on ${data.type}!`;
                    if (data.membership) { // If tier info is available
                        messageText += ` (${data.membership})`;
                    }
                    eventClass = 'subscriber';
                    break;
                // Add more cases for other events you want to display
                // case 'raid':
                //    messageText = `${data.chatname} is raiding with ${data.viewers || 'viewers'}!`;
                //    eventClass = 'raid';
                //    break;
                default:
                    return; // Ignore other events
            }

            displayNotification(messageText, eventClass);
        }

        function displayNotification(text, typeClass) {
            const alertDiv = document.createElement('div');
            alertDiv.className = `event-alert ${typeClass}`;
            alertDiv.textContent = text;
            notificationContainer.appendChild(alertDiv);

            // Automatically remove the element after the animation (plus a small buffer)
            setTimeout(() => {
                alertDiv.remove();
            }, 5100); // Animation is 5s
        }
    </script>
</body>
</html>
```

### Scoreboard wording

In the popup, open **Scoreboard → options → Custom scoreboard wording / translations** to customize ranked viewers, streak, points, waiting text, and the empty scoreboard message. Blank fields keep the defaults. The ranked viewers template supports `{count}`; for example, `{count} spectateurs`.

Enable **Hide update reason** to remove the trailing `message`, `live`, or other update reason and its separator. Alternatively, set replacement text for all update reasons.

These options travel with the generated scoreboard URL: `rankedtext`, `streaktext`, `pointstext`, `waitingtext`, `emptytext`, `reasontext`, and the flag `hidereason`. URL-encode custom text when editing links manually. An explicitly empty text parameter (such as `&pointstext=`) hides that text; omitting it uses the default.

Example: `scoreboard.html?session=YOUR_SESSION_ID&maxusers=3&rankedtext=%7Bcount%7D%20spectateurs&streaktext=s%C3%A9rie&hidereason`.

## 10\. Best Practices

  - **Unique Labels:** If using multiple custom overlays, ensure each has a unique `&label=` in its VDO.Ninja iframe URL. This allows for targeted messaging if needed.
  - **Security:** Always validate `event.source` when listening to `postMessage` events to ensure messages are coming from your trusted iframe.
  - **Performance:** Keep client-side processing efficient, especially if displaying many messages. Minimize complex DOM manipulations.
  - **Styling:** Leverage CSS for styling. Use URL parameters for dynamic style changes where appropriate.
  - **Error Handling:** Implement basic error handling in your JavaScript.
  - **No `background.js` Modification:** Design your custom page to work with the existing SSN message structure and API. Avoid solutions that would require changing the core extension code.
  - **Consult Examples:** The existing `dock.html`, `featured.html`, `events.html`, `hype.html`, `waitlist.html`, `confetti.html`, and `credits.html` files in the Social Stream Ninja project are excellent resources for seeing how these principles are applied.

By following this guide, you can create powerful and customized overlay experiences for Social Stream Ninja.
