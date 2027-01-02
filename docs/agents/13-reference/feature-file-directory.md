# Feature and file directory

Use [llms.txt](../../../llms.txt) for a short answer and this directory to find a specific page, guide, setting or desktop component. The feature groups below cover the root HTML and JavaScript files and top-level HTML docs in the shared repository. The collection table points to the actual files for individual sources, templates, games and controls. A file can be a setup page, output, example or diagnostic. Check its connection mode and release channel before recommending it.

## Sources, settings and nested collections

Search the [platform catalog](source-catalog.md) by site name or capture file, the [visual catalog](visual-catalog.md) by design, preset, game or theme, and the [popup control catalog](popup-control-catalog.md) by option, button label or setting key.

| Looking for | Where to look |
| --- | --- |
| Browser capture, exact URL or a site's filename | [Supported sites](../../supported-sites.html) uses `docs/js/sites.js` for browser instructions and shares [desktop setup and URL examples](../../../settings/sites.json) with **Browse sites** in SSApp. In `manifest.json`, read the matching `content_scripts` row including its scripts, frames and execution world. The [source implementation map](../08-platform-sources/public-site-implementation-map.md) helps when the platform name and filename differ. |
| WebSocket/API capture, manual capture or a helper script | Inspect `sources/websocket/` for connection pages, JavaScript and auth helpers. Also check `sources/static/`, `sources/inject/`, `sources/helpers/` and `providers/`. `sources/graveyard/` contains archived code. The platform options offered in SSApp also depend on its source setup and OS-specific files in `settings/`. |
| Setup from a browser or phone | See [Lite on mobile and in OBS](../../lite.html) and the [source settings](../../../lite/guide.html#sources). Sources are in `lite/plugins/`. The [phone reader](../../lite.html#reader) shares Lite's Chat tab, `lite/utils/reader.js` and `lite/utils/dockMessenger.js`. Desktop headless hosting has its own [guide](../../headless-server-guide.html). The [SSN Cloud project](https://github.com/steveseguin/ssn-cloud) owns its capture service and portal. |
| Exact menu label, keyword, setting, URL parameter or default | Search `popup.html` for the visible label and its `data-*` attribute. `popup.js` handles the control and generates links. `shared/utils/linkPrivacy.js` masks private values and handles temporary reveal. `docs/js/settings.js` builds the settings reference from the popup and `shared/config/`. The setting attribute and the target URL matter when the same key appears on several controls. Validate page-specific options in the receiving HTML or JS. `settings/options.html` edits the extension session ID and password. `settings/index.html` inspects browser user-agent client hints. |
| Pixel Pals | [Character picker](../../pixel-pals.html), [commands and custom characters](../../chat-games.html#pixel-pals), `games/pixelpals.html`, `games/pixelpals.js`, `games/pixelpals-art.js`, `games/pixelpals-64.js`, `games/pixelpals-console.js`, `games/pixelpals-showtime.js`, `games/pixelpals-stage-art.js`, `games/pixelpals-photo.js`, `games/pixelpals-crossover.js`, `games/pixelpals-adventure.js`, `games/pals/`, `games/crowd-kit.js`, `games/crowd-access.js`, `docs/js/pixel-pals*.js` and `docs/css/pixel-pals.css`. |
| Psychedelic break screens | [Groovy Intermission](../../animated-stream-backgrounds.html#groovetrip) has [Studio presets](../../../overlays/#type=groovetrip) in `overlays/templates/groove.js`, animation in `groove-art.js` and lettering in `groove-type.js`. |
| Pixel train and ferry | [Pixel Crossing](../../animated-stream-backgrounds.html#pixelcrossing) backgrounds and [Pixel Arrival](../../../overlays/#type=pixelarrival) alerts share `overlays/templates/crossing.js` and `overlays/templates/crossing-art.js`. |
| Microphone reactions | [Input choices and OBS setup](../../overlay-microphone.html) and [Beat visualizer](../../../overlays/editor.html?t=visualizer). `shared/overlay-mic.js` handles input and gallery controls. SSApp **File > Overlay microphone** opens `resources/overlay-microphone.html` with `resources/overlay-microphone-preload.js` and shares meters over loopback through `resources/overlay-microphone.js`. `overlays/microphone.js` connects artwork and effects. `overlays/editor.js` handles previews, saved setups and section resets. |
| Overlay sounds and game music | [Studio](../../../overlays/editor.html?t=rainhouse), [game options](../../games-gallery.html), [alert sounds](../../../audio-library.html) and [sound and music licenses](../../audio-license.html). `shared/overlay-audio.js` lists [music and ambience](../../../audio-library.html#music) and plays clips under `audio/studio/`. [Scene audio](../../../overlays/audio.html) plays the selected mix or playlist with volume, shuffle, crossfade and optional ducking. [DJ mixes](../../../audio-library.html#dj-mixes) use short previews in `audio/catalog/` and link to full MP3s, MIDI and lighting cues on GitHub Releases. The sound library and Viewer Triggers share search in `shared/alerts/audio-catalog.js`. Multi-Alerts uses `shared/alerts/sound-library.js` and `shared/alerts/audio-browser.js` to preview and apply [sound themes](../../alert-effects.html#testing). |
| New Year countdown | [Studio presets](../../../overlays/midnight/index.html) use [midnight.js](../../../overlays/templates/midnight.js) for schedules, [midnight-scenes.js](../../../overlays/templates/midnight-scenes.js) for artwork and [celebrate.js](../../../overlays/templates/celebrate.js) for fireworks. [Sticker rewards](../../sticker-gallery.html#pack-midnight) use [catalog.js](../../../shared/stickers/catalog.js). |
| Overlay Studio templates, themes or games | `overlays/index.html`, `overlays/editor.html` and `overlays/view.html` are the gallery, editor and display. Gallery collections, search terms and preview artwork are mapped in `overlays/gallery-collections.js`. Matching webcam frames and scenes are paired in `overlays/templates/broadcast-companions.js`. Template IDs are registered from `overlays/templates/` with `overlays/core.js`. The self-playing platformer uses `overlays/templates/retroplay.js`, `retroplay-art.js` and `retro8.js`. Listening scenes use `overlays/templates/listening.js` for presets and audio input, `overlays/templates/listening-motion.js` for character animation and `shared/overlay-audio.js` for optional sound, with artwork in `overlays/scenery/listening/` and previews in `overlays/thumbs/listening/`. The quiet pixel scenes use `overlays/templates/pixelscenes.js` for the scene list and template, `pixelkit.js` and `pixelart.js` for the painter and shared effects, and one file per scene in `overlays/templates/pixelscenes/`, loaded when that scene is chosen. TMNT Manhattan Mission, its individual levels and the Turtle Van overworld use `overlays/templates/tmnt.js` and the sprite and stage art in `overlays/turtles/`. Johnny Castaway uses `overlays/templates/johnny-castaway.js`, `castaway-data.js` and the player in `thirdparty/johnny-reborn/`. The idle story screensavers use the quiet-shifts scripts in `overlays/templates/` and illustrated backdrops, characters and film reels in `overlays/scenery/quiet-shifts/`. The lighthouse, glasshouse and rooftop cinema have their own story scripts in `quiet-shifts-lighthouse.js`, `quiet-shifts-rainhouse.js` and `quiet-shifts-cinema.js`. The arcade fighter uses `overlays/templates/retrofight.js` for combat and `overlays/fighters/` for its character and arena art. For Stop the Hordes, Sky Patrol, Relic Party, arcade intermissions and quiet journeys, see `hordes.js`, `starpatrol.js`, `relicparty.js` and `arcade-breaks.js` in `overlays/templates/`. Their optional audience feed is in `arcade-kit.js`. [Clover the garden bunny](../../../overlays/editor.html?t=clover) uses the same feed, with viewer rewards in `overlays/templates/clover.js` and illustrated poses and choreography in `overlays/scenery/clover/`. [The Giving Tree](../../../overlays/editor.html?t=givingtree) uses the same feed, with gift history in `overlays/templates/support-display.js` and illustrated decorations in `overlays/scenery/giving-tree/`. [Gingerbread Lane](../../../overlays/editor.html?t=gingerbreadlane) and [Midnight Atlas](../../../overlays/editor.html?t=midnightatlas) use the same gift reader and the artwork in `overlays/scenery/seasonal-keepsakes/`. The [games gallery](../../games-gallery.html#game-connection) sets walking character admission through `games/crowd-access.js`. Direct donation effects use the existing `multi-alerts.js` receiver and hosted Studio player. Screen impacts live in `impacts.js`, the donation plane in `thanks.js` and the meteor in `megafx.js`. Fixed-camera scenes use `locked-scenes.js` and `future-worlds.js`, with pictures and films in `overlays/scenery/`. The Eye Electric projector and its illustrated plates live in `overlays/scenery/eye-electric/`. The tunnel player in `overlays/scenery/tunnel-player.js` runs Nacre Drift (`nacre-drift.js`) and the WebGL tunnels (`kinetic-tunnels.js`), with Moonflower Passage and Inside the Break in `living-passages.js`. Local scene time and weather use `maps.js`. The two overlay galleries share browser-local favourites through `docs/js/overlay-favourites.js`. Public Studio design pages use `overlays/<design ID>/index.html`. Rebuild them from the Studio registry with `scripts/build-overlay-gallery.cjs --directories`. Browse `themes/` recursively for individual chat, featured and event skins. `docs/data/overlay-gallery.json` gives gallery names and display paths. For individual games and game templates use `games/` and the [games gallery](../../games-gallery.html). |
| Connect a Live overlays gallery preset to SSN | `docs/js/gallery-session.js` receives the session from a popup link and keeps it for that tab, for the gallery and for Overlay Studio. `docs/js/gallery-autofill.js` fills the gallery fields and the Studio editor's session box from the Chrome extension (as the page loads, and again when the session changes in SSN) or from SSApp (at the first press on the page). Both pages say when the session was filled in for the visitor. The boxes show dots, and the Studio editor (`overlays/editor.js`) keeps the session out of the link it displays and out of its own address; Copy link and Open use the working link. |
| Event Flow editor, action, condition, state or user memory | `actions/index.html`, `actions/EventFlowEditor.js` and `actions/EventFlowSystem.js` define the editor and runtime. The root `actions.html` displays media. [Getting started and examples](../../../actions/getting-started.html), [Discord go-live alert](../../../actions/getting-started.html#obs-go-live), [node reference](../../../actions/node-reference.html), [editor](../../../actions/event-flow-guide.html), [OBS](../../../actions/obs-control-guide.html), [state nodes](../../../actions/state-nodes-guide.html), [user memory](../../../actions/user-memory-guide.html). |
| Named integrations and optional features | NinjaChatter audience-room pairing and Cheer live in `shared/audience-room/` with a [setup guide](../../ninjachatter-audience.md). [Viewer Triggers](../../chat-commands.md) uses `shared/commands/`. [Role filters](../../role-based-controls.md) cover bots, links and display rules. [Kick rewards](../../kick-channel-points-event-flow.md) can drive Event Flow. The [Stream Deck controls guide](../../../streamdeck/guide.html) accompanies the [plugin repository](https://github.com/steveseguin/ssn-streamdeck). |
| Global controls without their own page | In `popup.html`, the `global` section contains event translations, history and storage, capture, message processing, connections, points, commands, message visibility and styling, **Blocked and approved users**, **User roles and display names**, quick-open chats, profiles, import/export and sessions. Search the visible label there, then follow the setting key into `popup.js`, `background.js` or the destination. |
| Custom rules or a new integration | For a custom Dock or Featured page, start with `custom_sample.js`. For a source adapter, start with the [source development guide](../12-development/adding-a-source.md). For session commands and message listeners use `api.md`, `sampleapi.html` and the [command index](action-command-index.md). |
| An integration setting stored inside another feature | Look in the owning module under `shared/`, including `ai/`, `aiEventOverlay/`, `aiPrompt/`, `alerts/`, `captions/`, `giveaway/`, `integrations/`, `monetization/`, `stickers/` and `tts/`. For example Patreon membership alerts are in [creator store setup](../../creator-store-setup.html#patreon) and Shopify has a [separate guide](../../shopify-setup.html). |
| Language strings, translated pages, tests or sample fixtures | Language tooling starts at `translations/index.html`, with site translations under `translations/site/`. Product regression fixtures live in `tests/` and `scripts/`. For cross-repo terminology, see the [glossary](glossary.md). |

## Feature pages and guides

Page and script filenames in this section are relative to the `social_stream` root. Popup section keys are searchable values of `data-panel-section` in `popup.html`.

### Install, choose a source, get help

Use the platform picker for the capture method, then check the event guide for what that method can deliver. Desktop startup, updates and backups have separate guides.

- **Pages** `index.html`, `landing.html`, `beta.html`, `404.html`, `privacy.html`, `TOS.html`.
- **Guides** [Getting started](../../getting-started.html), [Features](../../features.html), [Platform setup picker](../../platform-setup-picker.html), [Source types](../../source-types-guide.html), [Supported sites](../../supported-sites.html), [Download](../../download.html), [Standalone app](../../ssapp.html), [Standalone app modes](../../standalone-app-modes.html), [Desktop app won't open](../../desktop-app-wont-open.html), [Network and firewall troubleshooting](../../network-troubleshooting.html), [Windows administrator mode](../../windows-administrator-mode.html), [Updates and backups](../../safe-updates-backups.html), [Export settings for support](../../export-settings-for-support.html), [Guide directory](../../guides.html), [Documentation search](../../index.html), [Support knowledge base](../../knowledge-base.html), [Support](../../support.html), [Hire a freelancer](../../services.html), [Inspiration](../../inspiration.html).

### Connect accounts, receive events and send replies

A source may read chat while lacking the account permissions to reply, moderate or report subscriber events. SharePlay's callback returns sign-in to the connector. The manifest loads the adapters under `sources/` for Teams and Vercel. Root files with the same names are separate copies.

- **[Forward a Chrome tab to SSApp](../../chrome-tab-to-desktop.html)** `popup.js`, `js/desktop-chat.js`, `background.js`, `../ssapp/resources/chrome-chat.js`, `../ssapp/main.js` and `../ssapp/index.html`.
- **[Ham radio chat with NetLogger AIM and RagChew](../../ham-radio-chat.html)** uses `../ssapp/resources/netlogger.html` and `netlogger.js` for read-only monitoring, or `sources/ragchew.js` for a signed-in operator using RagChew.
- **LoRa radio chat** in the desktop app uses `../ssapp/resources/lora.html`, `lora.js` and `lora-radio.js` for MeshCore and Meshtastic over Bluetooth or USB Serial. `background.js` routes Dock replies.
- **Pages** `shareplay-callback.html`, [TikTok via Euler for the Chrome extension](../../../sources/websocket/tiktok.html). [Receive webhook alerts](../../kick-setup-authentication.html#webhook-alerts) is in `sources/websocket/kick.html` and `sources/websocket/kick.js`.
- **Root scripts** `teams.js`, `vercel.js`.
- **Guides** [Disconnect Social Stream Ninja](../../disconnect.html), [YouTube setup](../../youtube-setup-guide.html), [YouTube API project](../../youtube-project-setup.html), [Twitch EventSub](../../twitch-eventsub-setup.html), [Twitch bot accounts](../../twitch-bot-account-chatbot.html), [Joystick.TV chat setup](../../joystick-setup.html), [Kick sign-in](../../kick-setup-authentication.html), [TikTok quick start](../../tiktok-quick-start.html), [TikTok](../../tiktok-guide.html), [TikTok app modes](../../tiktok-app-modes-guide.html), [TikTok signing](../../tiktok-signing.html), [TikFinity setup](../../tikfinity-setup.html), [StreamElements chat](../../streamelements-chat-guide.html), [Events by platform and capture mode](../../events-alerts-compatibility.html), [Event reference](../../event-reference.html).

### Dock, spotlight, chat roles and moderation

Use the Dock to operate chat and Featured for a chosen message. Spotlight Chat, the chat input bar and Septapus CSS chat each have their own renderer.

- **Pages** `dock.html`, `featured.html`, `stream-chat.html`, `input.html`, `septapus.html`.
- **[Read chat aloud](../../overlay-template-quick-start.html#chat-speech)** Compact and Vertical presets use `chatspeech=chat` or `chatspeech=tips` with [the chat overlay script](../../../shared/tts/chat-overlay.js). Spotlight uses `spotlightspeech`. Both use [tts.js](../../../tts.js).
- **Chat artwork** [Tabletop chat and scenes](../../overlay-template-quick-start.html#tabletop), [Setup and samples](../../overlay-template-quick-start.html#artwork-chat), [materials and motion](../../../themes/studio-chat.js), [pixel and shader scenes](../../../themes/scene-chat.js), [scene artwork](../../../themes/scenes/).
- **Chat appearance** [Compact Classic and Ultra](../../overlay-template-quick-start.html#compact-classic) use `themes/compact-classic.html` for badge limits, generated name colors, color exclusions and grayscale icons. Compact, Vertical and Spotlight chat use `shared/config/chat-overlay-style.js` for optional text, icon and card styles. The gallery previews use `docs/js/chat-demo.js` or the theme's built-in samples.
- **Glass chat presets** [Homepage Chat](../../overlay-gallery.html?search=Homepage%20Chat) uses `themes/homepage-chat.css` and the homepage chat styling. The gallery uses `docs/js/overlay-customizer.js` for [chat settings](../../overlay-template-quick-start.html#chat-fonts) and [timed event lists](../../event-overlays.html#timed-lists). [Liquid Glass setup](../../overlay-template-quick-start.html#liquid-glass), `themes/compact-glass.html`, `themes/liquid-glass.css`. [Animated chat presets](../../overlay-template-quick-start.html#animated-chat) use `themes/kinetic-chat.css`, `themes/kinetic-chat.js` and `themes/kinetic-timber.js`.
- **[Name colors by platform](../../name-colors.html#platforms)** The Dock and Compact Classic and Ultra use `shared/config/name-colors.js` for name colors and chroma key exclusions. The popup and gallery share `shared/config/name-color-picker.js`.
- **Dock platform icons** [Settings and usage](../../dock-live-guide.html#source-icons), `shared/config/source-icons.js`, `shared/config/source-icon-picker.js` and `sources/images/alt/`.
- **Root scripts** `dock-chat-groups.js`, `dock-questions.js`.
- **Guides** [Using the Dock](../../dock-live-guide.html), [Chat customization](../../chat-customization-guide.html), [Featured customization](../../featured-customization-guide.html), [Channel names in chat](../../channel-names-guide.html), [Name colors](../../name-colors.html), [First-time chatters](../../first-time-chatters.html), [Moderation and filtering](../../moderation-filtering-guide.html), [Chat relay](../../chat-relay-guide.html), [Transparent desktop Dock](../../transparent-dock-non-obs.html), [On-screen chat](../../on-screen-chat-overlay.html).
- **Popup section keys** `dock`, `overlay`.

### Settings, sessions, history and recovery

The popup builds session links. Use the history browser to find or export messages, replay to play them back, and Recover to recover settings from a saved link.

- **Pages** `popup.html`, `background.html`, `chathistory.html`, `replaymessages.html`, `recover.html`, `urleditor.html`.
- **Root scripts** `background.js`, `dashboard.js`, `loader.js`, `service_worker.js`, `popup.js`, `db.js`, `chathistory.js`, `recover.js`, `replaymessages.js`.
- **Guides** [Settings](../../settings.html), [Sessions passwords relay modes](../../sessions-passwords-relay-modes.html), [Chat history](../../chat-history-guide.html).
- **Popup section** `global` includes **Profiles** (`libs/profiles.js`), **Session options**, **Export, import and reset** and **Save chat and stats to files**. See [Backups and recovery](../../safe-updates-backups.html).

### Design, combine, import or generate overlays

Combine layers existing browser sources. The widget importer handles compatible StreamElements/Streamlabs chat skins. The AI builder creates overlays that the AI overlay player displays. The chat-overlay shortcut opens that player.

- **Pages** `combine.html`, `fonts.html`, `streamelements-importer.html`, `aiprompt.html`, `aioverlay.html`, `chat-overlay.html`, `baretempate.html`, `sampleoverlay.html`, `samplefeatured.html`.
- **Root scripts** `combine.js`, `streamelements-importer.js`, `custom_sample.js`.
- **Guides** [Overlay template quick start](../../overlay-template-quick-start.html), [Overlay gallery](../../overlay-gallery.html), [Overlay customization](../../overlay-customization-guide.html), [Templates](../../templates.html), [Custom fonts](../../custom-fonts.html), [Multiple overlays](../../multiple-overlays-guide.html), [External overlay sources](../../external-overlay-sources.html), [Animated stream backgrounds](../../animated-stream-backgrounds.html) with [fixed-camera scenes](../../animated-stream-backgrounds.html#fixed-scenes) and [psychedelic light shows](../../animated-stream-backgrounds.html#psychedelic), [AI Overlay Builder](../../ai-overlay-builder-guide.html).
- **Pre-styled chat overlays** (`chatoverlaytemplate`) use `shared/config/chat-overlay-editor.js`, `shared/config/chat-overlay-style.js`, `docs/js/overlay-gallery.js` and `docs/js/overlay-customizer.js`. `recover.js` opens existing links in the gallery. `docs/js/gallery-autofill.js` connects **Apply to popup** to `background.js`. [Live preview and background settings](../../overlay-template-quick-start.html#chat-fonts).

### Stream Info

Open **Stream Info** or **Multistream > Edit title & game** in SSApp. In the extension, find **Stream Info** under **Global settings and tools**. Select channels, edit the shared fields and click **Update**. Expand a channel to edit it separately. Only changed fields are sent.

- SSApp restores active, signed-in Stream Info editors in the background on restart. If you closed one, use **Reopen editor**. Use **Add account** to choose a platform or session. A chat login may still need permission to edit stream details.
- Twitch and Kick share title, game or category, and available tags. In a narrow dock, open **More details** for tags and the YouTube description.
- When Kick shows **Update accepted**, SSN checks the change automatically. If verification is unavailable, check the Kick dashboard before submitting again.
- Expand YouTube to choose a live or scheduled broadcast and its category. If there is no broadcast, create one in OBS or YouTube Studio, then click **Refresh**.
- Joystick.TV uses the authorized bot for title and tags. VPZone uses the channel owner's title and category.
- For OBS, copy the private link from **OBS dock** into **Docks > Custom Browser Docks**. Keep Social Stream Ninja running. In the extension, keep the signed-in editor tabs open. **Reset link** disconnects existing Stream Info docks.
- The [editor](../../../stream-info.html) and [shared controls](../../../shared/stream-info/) use the existing [source editors](../../../sources/websocket/). Multistream is optional.

### OBS, camera and stream video

The remote camera link generator and Auto Mixer address camera/video layouts. The OBS control dock drives broadcast controls. The WebSocket tester checks an OBS connection.

- **Pages** `vdo.html`, `automix.html`, `obs-control-dock.html`, `obs-websocket-test.html`.
- **Guides** [OBS quick start](../../obs-quick-start.html), [OBS Studio](../../obs-studio-guide.html), [Multistream video with the standalone app](../../video-restreaming.html), [Multistream alerts and AI checks](../../multistream-alerts.html), [OBS troubleshooting](../../obs-troubleshooting.html), [OBS Control Dock](../../obs-control-dock-guide.html), [VDO.Ninja native app](../../vdo-native-social-stream-guide.html), [Incoming bitrate and video stats](../../video-stats-bitrate.html), [Meld Studio](../../meld-guide.html).
- **Self-hosted Multistream** [Server setup, private OBS tunnel, bandwidth estimate and automatic starts](../../self-host-multistream.html).

### Events, effects, stickers, credits and tickers

Events is an activity feed. Multi-alerts presents alert pop-ups. Minecraft is an alert style. Use the appropriate effects page for GIFs, confetti, reactions, emotes or stickers.

- **Pages** `events.html`, `multi-alerts.html`, `minecraft.html`, `gif.html`, `confetti.html`, `reactions.html`, `emotes.html`, `content.html`, `sampleemote.html`, `stickers.html`, `credits.html`, `ticker.html`.
- **Root scripts** `multi-alerts.js`. Featured and Multi-Alerts share the artwork and lettering in [themes/illustrated-packs](../../../themes/illustrated-packs).
- **[Alert packs](../../alert-effects.html#packs)** in Multi-Stream Alert Box use `shared/alerts/pack-picker.html`, `pack-picker.js` and `pack-picker.css`. The picker, OBS and [chat sticker rewards](../../sticker-gallery.html#setup) share `shared/alerts/packs.js`, `packs.css` and `themes/illustrated-packs/`. Chat prices and display confirmations use `shared/stickers/`.
- **Guides** [Event overlays](../../event-overlays.html), [Reactions Overlay](../../reactions-guide.html), [Alert effects](../../alert-effects.html), [Alerts customization](../../alerts-customization-guide.html), [Effects customization](../../effects-customization-guide.html), [Sticker gallery](../../sticker-gallery.html), [Stream celebrations](../../stream-celebrations.html) and [illustrated donation animations](../../../overlays/templates/donation-effects.js) in [donation screen effects](../../stream-celebrations.html#screen-impacts), [holiday donation alerts](../../stream-celebrations.html#holiday-donations), [Credits roll](../../credits-roll-guide.html), [Credits customization](../../credits-customization-guide.html), [Ticker customization](../../ticker-customization-guide.html).
- **Popup section keys** `eventsdashboard`, `multialerts`, `emoteswall`, `reactions`, `credits`, `ticker`, `custom-gif-commands`.
- **[Like games & goals](../../reactions-guide.html#games)** opens the [Studio collection](../../../overlays/index.html#collection=activities&tags=likes) from Reactions Overlay. In `overlays/templates/`, see `heart-games.js` for settings, `heart-input.js` for scoring and `heart-art.js` for canvas helpers.
  - Named viewers use `heart-league.js`, `critter-cup.js`, `heart-reef.js` and `crown-rush.js`.
  - Community games use `heart-express.js`, `honey-jar.js`, `dragon-hatch.js`, `peg-party.js`, `orbit-rush.js`, `dare-drop.js`, `snack-stack.js` and `panda-climb.js`.
  - Covers use `crystal-break.js`, `velvet-reveal.js` and `moonlit-gate.js`.
  - The [9:16 portrait filter](../../../overlays/index.html#collection=activities&tags=likes&features=vertical) includes Panda Climb, Moonlit Gate and Crown Rush. Reward displays use `penny-rain.js` and `prize-ladder.js`. The other portrait games use `spark-sprint.js`, `lucky-lines.js`, `balloon-parade.js` and `follow-garden.js`.

### Viewer counts, sub goals, points and timers

Hype displays viewer/chatter counts. Tip Jar measures incoming goal events. Meta consumes structured updates. Leaderboard, Scoreboard and Timer have separate inputs.

- **Pages** `hype.html`, `meta.html`, `tipjar.html`, `tipjar-preview.html`, `leaderboard.html`, `scoreboard.html`, `timer.html`.
- **Root scripts** `currency.js`, `points.js`, `pointsactions.js`.
- **Guides** [Stats customization](../../stats-customization-guide.html), [Tip Jar and goal meter](../../tip-jar-goal-meter.html), [Goals customization](../../goals-customization-guide.html), [Hype Train top bar](../../hype-train-top-bar.html), [Loyalty points](../../loyalty-points-guide.html), [Timer customization](../../timer-customization-guide.html).
- **Popup section keys** `hypemeter`, `meta`, `tipjar`, `leaderboard`, `scoreboard`, `timer`.

### Polls, queues, giveaways, word clouds, maps and games

Poll collects votes and Waitlist queues viewers. Giveaways have private controls and audience displays. The root games page is Spam Power. Separate games live under `games/`.

- **Pages** `poll.html`, `waitlist.html`, `giveaway.html`, `giveaway-control.html`, `giveaway-obs-entries.html`, `wordcloud.html`, `map.html`, `games.html`, `battle.html`.
- **[Giveaway gallery](../../giveaway-gallery.html)** compares round types and [display styles](../../giveaway-gallery.html#styles). The popup links to sample rounds in `shared/giveaway/managed.js` and points game demos in `games/catalog.js`. Illustrated designs use `shared/giveaway/illustrated.css` and `shared/giveaway/styles/`.
- **[Guess My Number](../../giveaway-points-guide.html#choose-your-number)** uses `shared/giveaway/popup.js` for the host's number, `background.js` for plain chat guesses and announcements, `shared/giveaway/service.js` for the winner and `shared/giveaway/managed.js` for the audience display.
- **Illustrated chat games** [Game rules](../../chat-games.html#tabletop-games), [shared game display](../../../games/tabletop.js), [Backseat Manual host plate](../../../games/backseatmanual-host.html).
- **Group votes** [Chat Chess](../../../games/chatchess.html) and [How Smart Is Chat?](../../../games/chatbrain.html) count each viewer's latest valid choice. [Rules and science benchmark](../../chat-games.html#group-votes).
- **[Game Options](../../chat-games.html#game-timing)** [games/catalog.js](../../../games/catalog.js) lists quiz, turn, drawing, climbing and marble race controls shared by [the popup](../../../popup.js) and [games gallery](../../js/games-gallery.js). [Quiz rules](../../../games/quiz-kit.js), [Trivia](../../../games/trivia.js) and [Cliff Climb](../../../games/cliffclimb.js).
- **Stream packs** [games/stream-packs.js](../../../games/stream-packs.js) lists themed rotations for the popup and gallery. [games/stream-pack-questions.js](../../../games/stream-pack-questions.js) supplies the matching questions for both group quizzes. [Pack picker and rules](../../chat-games.html#stream-packs).
- **Team challenges** [Chat vs. the Streamer](../../../games/chatstreamer.html), [How Many?](../../../games/howmany.html) and [Beat Yesterday's Chat](../../../games/beatyesterday.html) share the [quiz display](../../../games/group-quiz.js). [Mate in One](../../../games/mateinone.html) shares the [chessboard](../../../games/chess-board.js) with Chat Chess. [How to play](../../chat-games.html#chat-challenges).
- **[Pixel field trips](../../chat-games.html#field-trips)** [Lantern Lake](../../../games/lanternlake.html), [Fossil Club](../../../games/fossilclub.html) and [Shutter Safari](../../../games/shuttersafari.html) use `games/field-trip.js` and the same [Studio settings](../../../overlays/templates/field-trips.js), [chat and scenery](../../../overlays/templates/field-trips-play.js) and per-game script in `overlays/templates/`.
- **[Retro arcade](../../chat-games.html#retro-arcade)** [Turbo Bluff](../../../games/turbobluff.html), [Echo Keep](../../../games/echokeep.html) and [Honeycomb Pinball](../../../games/honeycomb.html) each load the matching game script and `games/retro-arcade.js` for pixel art, sound and host input. Chat uses `games/arcade-kit.js`.
- **[Break Time](../../chat-games.html#break-time)** The nine race and puzzle pages share `games/chat-races.js` or `games/break-puzzles.js`, `games/arcade-kit.js` and `games/arcade-display.js`. `games/stream-packs.js` lists the rotation and `games/stream-pack-questions.js` supplies the quiz.
- **Chat arcade** [Don't Wake the Dragon](../../../games/dontwakethedragon.html), [Spot the Change](../../../games/spotthechange.html), [Chat Mini Golf](../../../games/chatminigolf.html), [Claw Machine](../../../games/clawmachine.html). The full list is in [games/catalog.js](../../../games/catalog.js).
- **Guides** [Polls giveaways waitlists](../../polls-giveaways-waitlists-guide.html), [Poll customization](../../poll-customization-guide.html), [Waitlist customization](../../waitlist-customization-guide.html), [Giveaway](../../giveaway-guide.html), [Giveaway points and recovery](../../giveaway-points-guide.html), [Giveaway customization](../../giveaway-customization-guide.html), [Community customization](../../community-customization-guide.html), [Games gallery](../../games-gallery.html), [Chat games](../../chat-games.html), [Build a game](../../making-games.html), [Game overlay troubleshooting](../../game-overlay-troubleshooting.html).
- **Popup section keys** `poll`, `waitlist`, `giveaway`, `wordcloud`, `map`, `games`.

### AI providers, chatbots, co-host and generated event presentations

Use the public bot output, private chatbot or co-host according to who should hear or see the response. AI event setup and its presentation overlay are separate pages.

- **Pages** `ai.html`, `bot.html`, `chatbot.html`, `cohost.html`, `cohost-overlay.html`, `aievent.html`, `aievent-overlay.html`, `local-browser-model-host.html`.
- **Root scripts** `ai.js`, `local-browser-model-host.js`, `local-browser-model-worker.js`, `cohost-local-qwen-worker.js`.
- **Co-host** [GPT Live](../../ai-cohost-guide.html#gpt-live) uses `cohost.html` and the `background.js` OpenAI broker. [Co-host controls](../../cohost-controls.html) covers provider permissions and saved controls. Desktop tools use SSApp `resources/cohost-tools.js` and `resources/desktop-controls.js`.
- **Guides** [AI modes](../../ai-modes-guide.html), [Chatbot setup](../../chatbot-basics-guide.html), [Chatbot knowledge files](../../chatbot-knowledge-guide.html), [AI co-host](../../ai-cohost-guide.html).
- **Popup section keys** `ai`.

### Speech, captions, music and sound

TTS reads text. Captions transcribe speech. Desktop Voice Control matches spoken phrases to actions. Spotify has setup and Now Playing pages. The sound library supplies alert audio.

- **Pages** `tts.html`, `tts-compare.html`, `captions.html`, `captions-overlay.html`, `voice-control.html`, `spotify.html`, `spotify-overlay.html`, `audio-library.html`.
- **Generate in SSApp and Edge Natural** `shared/tts/edge-client.js` receives audio from `handleEdgeTtsRequest` in `background.js`. [Voice comparison and playback](../../local-tts.html#compare).
- **[Alert sounds](../../alert-effects.html) and [game music](../../chat-games.html)** `shared/alerts/audio-catalog.js`, `shared/alerts/audio-browser.js`, `shared/alerts/sound-library.js`, `shared/alerts/packs.js`, `shared/overlay-audio.js`, `audio/stream/`, `audio/studio/`.
- **Voice suggestions, saved greetings and catch up** `shared/tts/compare.js`, `shared/tts/melo.js`, `shared/tts/compact-voices.js`, `shared/tts/compact-engines.js`, `shared/tts/sano.js`, `shared/tts/neural-worker.js`, `shared/tts/neural-client.js`.
- **Root scripts** `tts.js`, `captions.js`, `captions-overlay.js`, `voice-control.js`, `spotify.js`, `spotify-auth-helper.js`, `spotify-callback.js`, `electron-spotify-handler.js`.
- **Guides** [TTS voices](../../tts.html), [TTS setup](../../tts-setup-guide.html), [Local TTS](../../local-tts.html), [Speechify setup](../../speechify-setup-guide.html), [Chat roles and voices](../../chat-voices.html), [Music](../../music.html), [Media customization](../../media-customization-guide.html).
- **Popup section keys** `captions`, `spotify`.

### Viewer commands, Event Flow, hardware and external tools

Viewer Triggers runs chat commands. Event Flow runs connected triggers and actions. The Windows thermal-label action uses the desktop print service. MIDI Monitor and the API samples help with external controls.

- **Pages** `commands.html`, `soundboard.html`, `soundboard-viewer.html`, `actions.html`, `midimonitor.html`, `streamerbot.html`, `sampleapi.html`, `simple_api_client.html`, `sample_wss_source.html`, `createtestmessage.html`.
- **Root scripts** `custom_actions.js`.
- **Guides** [Alerts and chat commands](../../alerts-and-chat-commands.html), [Event Flow recipes](../../event-flow-recipes.html), [Commands](../../commands.html), [Stream Deck and Event Flow](../../streamdeck-event-flow.html), [Mix It Up](../../mix-it-up.html), [Thermal printer](../../thermal-printer-guide.html), [Test message](../../test-message-guide.html).
- **Popup sections** `global` includes **Manage viewer triggers** under **Commands**. `flowactions` includes **Manage viewer triggers** and **Open Event Flow Editor**.

### Shops, products, support links, commerce boards and breaks

Use the creator store to connect products, product controls to feature them, and boards or QR overlays for viewers. Card breaks also have a private operator workspace.

- **Pages** `monetization.html`, `shop.html`, `shop_the_stream.html`, `commerce-board.html`, `affiliate.html`.
- **Guides** [Monetization](../../monetization.html), [Creator store setup](../../creator-store-setup.html), [Shopify setup](../../shopify-setup.html), [NinjaBacker](../../ninjabacker.html), [Spoken tips in OBS](../../paid-chat.html), [Product controls and viewer links](../../product-controls.html), [Commerce boards](../../commerce-boards.html), [Commerce customization](../../commerce-customization-guide.html), [Breaks](../../breaks.html).
- **Popup section keys** `monetization`.
- **Whatnot seller orders** [Search a CSV report or look up an order](../../monetization.html#whatnot-orders) in Connected platforms. `whatnot-report.html` and `shared/monetization/whatnot-report.js` open local reports. `shared/monetization/whatnot-orders.js` handles API lookups and the private buyer bin controls. `shared/monetization/background.js` stores the bin list for the selected show.

### Local services, desktop AI control and diagnostics

Choose the chat relay, local media server or desktop control API according to which application connects. The giveaway WebRTC page diagnoses giveaway communication. `eslint.config.js` configures development linting.

- **Pages** `test-giveaway-webrtc.html`.
- **Root scripts** `eslint.config.js`.
- **Guides** [Local services](../../local-services-guide.html), [Local WebSocket server](../../local-websocket-server-guide.html), [Local media for Event Flow](../../media-hosting-event-flow.html), [Desktop AI control and MCP](../../llm-control-guide.html), [Headless server](../../headless-server-guide.html).

## Desktop file owners

Paths in this section are relative to [ssn_app](https://github.com/steveseguin/ssn_app), usually checked out as `../ssapp/` from the shared repository. These groups include the top-level JavaScript and HTML files in the desktop root, `resources/` and `tiktok/`. Start with [the desktop app guide](https://github.com/steveseguin/ssn_app/blob/main/docs/DESKTOP_APP.md) for the user workflow.

- **Dashboard, source setup, windows, sessions, history and dialogs** `bootstrap.js`, `main.js`, `index.html`, `renderer.js`, `resources/source-picker.js`, `source-setup.js`, `state.js`, `libs.js`, `thumbnail.js`, `hidden-window-keepalive.js`, `chathistory.html`, `chathistory.js`, `resources/resource-usage.html`, `resources/resource-usage-preload.js`, `prompt.html`, `resources/app-dialog-service.js`, `resources/app-window-control-service.js`.
- **Shared-source loading, preloads, sign-in and connection diagnostics** `manifest.js`, `preload.js`, `preload-kick.js`, `preload-kasada.js`, `preload-mock.js`, `resources/signin-origin-rule.js`, `resources/source-basic-auth.html`, `resources/source-basic-auth.js`, `resources/source-basic-auth-preload.js`, `resources/custom-js-page-trust.js`, `resources/background-script-loader.js`, `resources/social-stream-source-mirrors.js`, `websocket-monitor.js`, `resources/connection-diagnostics.js`, `circular-buffer.js`, `error-reporter.js`.
- **Platform setup and native connections** `discord.js`, `resources/discord-bot-client.js`, `resources/electron-discord-handler.js`, `ebay.js`, `seller-streams.js`, `resources/whatnot-discovery.js`, `youtube.js`, `resources/electron-youtube-handler.js`, `resources/electron-twitch-handler.js`, `resources/electron-kick-handler.js`, `resources/kick-ws-client.js`, `resources/electron-facebook-handler.js`, `resources/electron-instagram-handler.js`, `resources/electron-rumble-handler.js`, `resources/electron-vpzone-handler.js`, `resources/electron-velora-handler.js`, `resources/shareplay-ui.js`, `resources/shareplay-client.js`, `resources/electron-shareplay-handler.js`, `resources/x-live-relay.js`.
- **TikTok authentication, WebSocket, polling, TikFinity and recovery** `tiktok-auth.js`, `tiktok-badges.js`, `tiktok/connection-manager.js`, `tiktok/node-bootstrap.js`, `tiktok/node-runtime.js`, `tiktok/node-recovery.js`, `tiktok/tikfinity-connection.js`, `resources/tiktok-troubleshooting.js`.
- **Speech, microphones and local models** `tts-worker.js`, `stt-worker.js`, `voice-capture.html`, `voice-capture.js`, `voice-capture-preload.js`, `voice-control-service.js`, `voice-native-whisper.js`, `download-model.js`, `resources/windows-system-tts.js`, `resources/edge-tts.js`, `resources/edge-tts-token.js`, `resources/local-model-service.js`, `resources/local-model-preload.js`, `resources/llm-request-diagnostics.js`.
- **Event Flow media, music, thermal printers and local relay** `resources/electron-local-media-server.js`, `resources/electron-media-upload-handler.js`, `resources/electron-music-file.js`, `resources/electron-spotify-handler.js`, `resources/electron-thermal-printer.js`, `resources/local-websocket-config.js`.
- **Local AI control API, MCP, human viewer and browser controls** `resources/electron-control-api.js`, `resources/mcp-launch-config.js`, `resources/ssapp-mcp.js`, `resources/browser-control-service.js`, `resources/source-observation-service.js`, `resources/human-control-service.js`, `resources/human-control.js`, `resources/human-control.html`.
- **Live show controls, Multistream publishing and notifications** `resources/desktop-controls.js`, `resources/restream-control.js`, `resources/restream-webhooks.js`, `resources/video-restream.js`, `resources/video-restream-ui.js`. See the [automation guide](https://github.com/steveseguin/ssn_app/blob/main/docs/AUTOMATION.md#multistream).
- **Settings, encrypted session transfer, portable profiles and restore** `settings-backup.js`, `transfer-backup.js`, `transfer-backup-runner.js`, `transfer-restore-runner.js`, `resources/settings-export-service.js`, `resources/portable-data-paths.js`, `resources/portable-migration-runner.js`.
- **Packaging hooks and chat-filter diagnostic** `afterPack.js`, `afterSign.js`, `customSign.js`, `test-chat-filter.js`.

For TikTok signing, SSApp also has a `tiktok-signing/` submodule. Read `docs/DISCORD_NATIVE.md`, `docs/SHAREPLAY.md`, `docs/ebay-live-setup.md` or `docs/source-signin-config.md` for the corresponding desktop connection. Read `docs/AUTOMATION.md` for desktop automation, `docs/HUMAN_CONTROL.md` for the human viewer, `docs/CLOUD_HOSTING.md` for headless operation and `RELEASE.md` for packaging.

## Look up a newer addition

From the `social_stream` root, these read-only commands list current tracked paths or find a setting in the implementations that consume it.

```shell
git ls-files -- ':(top,glob)*.html' ':(top,glob)*.js' ':(top,glob)docs/*.html'
git ls-files -- sources/ providers/ games/ themes/ overlays/templates/ lite/plugins/
rg -n -F 'data-panel-section=' popup.html
rg -n -F 'beepfirsttime' popup.html popup.js dock.html
git grep -n -F 'Auto-ban senders permanently' origin/main -- sources/websocket/
```
