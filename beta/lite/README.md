# Social Stream Ninja Lite (Web-only mode)

Read chat on your phone or show it in OBS without installing an app or extension. [Open Lite](https://socialstream.ninja/lite/) or see the [illustrated setup guide](../docs/lite.html).

## Features

- Drag the chat link onto the OBS preview or copy it into a Browser Source.
- [Scan a private QR code](../docs/lite.html#reader) for a read-only phone view. Tap a message for recent history and local mute. Use the sliders for OLED black, compact rows, speech, filters and slow mode.
- New setups use YouTube streaming by default. Switch to polling in YouTube Options.
- Direct Twitch chat integration via `tmi.js`.
- Kick chat via public metadata lookup plus direct WebSocket subscription.
- [Add source](./guide.html#sources) for TikTok via proxy, Streamlabs alerts, NinjaChatter guest rooms, Nostr live chat and IRC.
- Chat with large text, donation filtering, text-to-speech, popout and full screen.
- Explicit OBS dock mode (`?view=dock`) with source and session settings available.
- Experimental standalone Browser Source (`?view=overlay&profile=standalone`) with local capture/display, transparent output, and Escape-to-configure controls. It does not relay to other session overlays.

## Getting Started

1. Open [Lite](./index.html) over HTTP or HTTPS. It creates and remembers a session in this browser.
2. Sign in to YouTube or Twitch, connect a Kick channel or choose **Add source**. Use **Options** to choose a different channel or broadcast.
3. On a phone, tap **Chat** to read messages or **OBS** for the overlay link. Keep Lite visible. Use **Keep screen awake** and **Reconnect on open** where available.
4. For OBS, drag the chat link onto the preview or paste it into a Browser Source. Choose **Send test message** and check the overlay. Keep Lite open while streaming.

Use **Chat overlay > Settings** to change appearance or enter an existing session ID. Save the ID with **Save session ID** or Enter. Copy the updated link into OBS after any change. If clipboard access is blocked, click the URL and copy it manually.

For [automatic OBS startup](../docs/lite.html#dock), configure sources in a Lite dock and enable **Reconnect in OBS** where offered. YouTube waits for a live broadcast when the ID is blank. Capture each channel in one place to avoid duplicates. For custom passwords or servers, use the full app's connection controls.

### OAuth and self-hosting

The standard hosted Lite page uses the built-in provider configuration. Self-hosting OAuth requires compatible application/redirect configuration; it is not enough to copy the page to another domain. The current code builds redirect URIs from the page URL without query or fragment:

- **YouTube**: `https://your-domain/lite/index.html`
- **Twitch**: `https://your-domain/lite/index.html`

Twitch returns an access token to this page. YouTube uses the hosted `sso.socialstream.ninja/youtube` bridge for code exchange, with a legacy `ytauth` fallback. These are implementation details, not services users need to configure for the standard hosted page.

## Current Limitations / Next Steps

- New chat overlay links confirm when an overlay displays a test message. Check the OBS preview to verify the right scene. If an older link works without confirmation, copy the current link into OBS to enable it.
- The Twitch integration defaults to the authenticated channel unless a custom channel name is provided.
- Sign in again when YouTube or Twitch authorization expires.
- Kick depends on public metadata endpoints or the Social Stream Ninja Kick bridge cache to resolve chatroom IDs, so some channels may still need manual advanced overrides.

### TikTok LIVE via proxy

Choose **Add source > TikTok (proxy)**. Enter the live username and a trusted TikTok Chat Reader proxy URL, then choose **Connect**. The browser must be able to reach the proxy over Socket.IO.

## Directory Overview

```
lite/
|-- index.html           # Lite control panel entry point
|-- styles.css           # Minimal styling for the one-page UI
|-- app.js               # Core controller (sessions, plugins, activity)
|-- utils/
|   |-- dockMessenger.js # Dock iframe bridge helper
|   |-- emoteManager.js  # Emote loading/parsing helpers
|   |-- helpers.js       # Common helpers (IDs, formatting)
|   `-- storage.js       # Namespaced localStorage helpers
|-- vendor/              # Bundled client libraries (tmi.js, Socket.IO, TikTok connector)
`-- plugins/
    |-- basePlugin.js             # Shared card + lifecycle logic
    |-- youtubePlugin.js          # YouTube Data API integration
    |-- youtubeStreamingPlugin.js # YouTube streaming API integration
    |-- twitchPlugin.js           # Twitch chat (tmi.js) integration
    |-- kickPlugin.js             # Kick chat integration
    |-- socketPlugins.js         # IRC, Nostr, NinjaChatter and Streamlabs
    `-- tiktokPlugin.js           # TikTok proxy-backed integration

shared/
|-- utils/
|   |-- html.js          # Shared HTML sanitizers used by Lite + websocket sources
|   |-- scriptLoader.js  # Shared script loader helper
|   `-- twitchEmotes.js  # Shared Twitch emote helpers
`-- vendor/
    `-- tmi.js           # Bundled Twitch client fallback
```

## Development Notes

- The page is built as ES modules without a bundler; load it via HTTP(S) so OAuth redirects succeed.
- `tmi.js` lives under `shared/vendor/` so the Lite site, extension, and Electron app all load the same copy; the npm package no longer ships `dist/` bundles on CDNs.
- Ship the entire `shared/` directory alongside `lite/` when deploying so shared helpers (script loader, vendor libs, etc.) continue to load in dock + extension surfaces that the Lite UI embeds; the profanity list now lives directly in `libs/objects.js`, so there is no extra `shared/data/badwords.json` asset to host.
- Messages relayed to the dock follow the existing `overlayNinja` payload conventions (e.g., `type`, `chatname`, `chatmessage`).
- Append `?debug=1` to the Lite URL (persisted in local storage) to surface verbose relay logs in the browser console and activity feed; use `?debug=0` to turn it back off.
- Activity logging stays lightweight unless debug mode is enabled; adjust in `app.js` if you need deeper instrumentation.

## Local validation

Run `node scripts/lite-obs-modes-regressions.cjs` for the standalone capture path, reload behavior, OAuth view restoration, and dock configuration. These are browser fixtures, not a live OBS authentication certification.

Run `node scripts/lite-ui-regressions.cjs` for onboarding, session links, reconnect controls, and mobile/popout/OBS layouts. Run `node scripts/lite-emote-rendering-regressions.cjs` for rich chat rendering, and `node --test tests/review-critical-regressions.test.cjs` for the shared regression suite. Browser checks use local fixtures and block external network requests; they do not establish live provider availability.

## Facebook (pending approval)

Facebook is implemented but disabled by `FACEBOOK_ENABLED = false` in `features.js`. It is not mounted or connected in any Lite view; there is no URL or saved-setting override. Leave the flag off until Meta approves `pages_show_list`, `pages_read_engagement`, and `pages_read_user_content`, and a live end-to-end check passes.

When enabled, Link Facebook opens the existing same-origin `../sources/websocket/facebook.html?autoconnect=0` sign-in page. Click **Sign in with Facebook** there, then return to Lite. Lite reads its existing `facebookApiAuth` Page credentials locally; it does not embed that capture page or depend on the extension. Page selection discovers the current live video; a video URL/ID skips discovery. Advanced Options accept a manual Page token (tab memory only) and optional Page ID. IDs do not bypass Meta permissions. Saved linked Pages and video configuration allow automatic connection on reload.

Comments go directly from Graph API to the normal Lite activity/dock/standalone-overlay relay. The initial snapshot and comments predating connection are suppressed. Disconnect cancels polling; it does not revoke Facebook authorization or erase the shared source's saved login. Tokens and raw API errors are excluded from relay/activity output. No viewer-count or Stars events are synthesized.

Before release: enable the flag locally, verify linking and Page selection on the same deployed origin as the source page, capture a fresh comment into normal dock and standalone overlay modes, verify reload/disconnect behavior, then update the public source list. No OAuth callback-service change is required by this implementation. Fixture coverage: `node --test tests/facebook-lite.test.cjs` and `node scripts/lite-facebook-regressions.cjs` (temporarily enables Facebook only in isolated browser responses).
