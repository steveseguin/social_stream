# All URL Parameters for Social Stream Ninja

This is a comprehensive list of the URL parameters available for your live streaming chat overlay system. Each parameter can be added to the URL using standard query string format:

```
?parameter1=value&parameter2=value
```

For boolean parameters, simply including the parameter name enables it:
```
?darkmode&compact
```

For parameters requiring values:
```
?scale=1.5&limit=200&ttskey=YOUR_API_KEY
```

## URL Parameters for the Streaming Overlay (dock.html)

These are for the main streaming overlay
```
https://socialstream.ninja/dock.html?session=xxxxxxxxx&urlparameter=value
```
### Basic Configuration Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `session` or `s` or `id` | string | Sets the session ID for connecting to the chat |
| `password` | string | Sets a password for the session |
| `scale` | float | Adjusts the size scaling of the overlay (default: 1.0) |
| `limit` | number | Maximum number of messages to show before older ones are removed |
| `opacity` | 0.0-1.0 | Sets the opacity of the main overlay window |
| `hidemenu` or `nomenu` | boolean or "2" | Hides the menu bar. Value of "2" keeps scroll lock functionality |
| `css` | URL or CSS string | Applies custom CSS styling via URL or direct CSS |
| `cssb64` or `b64css` or `base64css` or `cssbase64` | base64 string | Applies custom CSS styling via base64 encoded string |
| `js` or `base64js` or `b64js` or `jsbase64` or `jsb64` | URL or base64 string | Loads external JavaScript (limited to trusted hosting contexts) |
| `label` | string | Assigns a label to this instance |

### Visual Style Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `darkmode` | boolean | Enables dark theme with black background |
| `lightmode` | boolean | Enables light theme with white background |
| `transparent` or `transparency` | boolean | Makes background transparent and hides scrollbar |
| `chroma` | hex color | Sets a specific background color (without #) |
| `blur` or `blurred` | number | Applies blur effect to messages (value in pixels) |
| `noblur` | boolean | Disables blur rendering (including hidden-source blur and timed-out blur) |
| `compact` or `overlaymode` | boolean | Enables compact mode with less spacing |
| `inline` | boolean | In the standard row layout, keeps normal spacing while allowing the message to start beside the username and wrap naturally below. Specialized layouts such as `compact`, `horizontal`, `twolines`, `aligncenter`, `split`, `largeavatar`, and `bubble` take precedence |
| `padding` | number | Sets padding between messages in pixels |
| `sidepadding` | number (0–99) | Adds padding to the left and right edges of dock chat; defaults to 8 pixels when enabled without a value. Off by default |
| `largeavatar` | boolean | Shows larger user avatars on the left side |
| `emoji` or `emojis` | number | Sets emoji size scaling (percentage, default: 140) |
| `nooutline` | boolean | Removes text outline effects |
| `font` | string | Sets custom font family |
| `googlefont` | string | Loads and uses a Google Font |
| `color` or `colorednames` | boolean | Displays username colors supplied by the source |
| `randomcolor` | boolean | Preserves supplied username colors and deterministically generates a color when one is missing |
| `randomcolorall` | boolean | Deterministically generates every username color, overriding supplied colors |
| `namecolors` | platform rules | Override name colors per platform, e.g. `kick:53fc18,youtube:all,twitch:missing`. Use six hex digits, `all` to generate every color, or `missing` to fill in missing colors. |
| `avoidcolors` | hex colors | Skip nearby hues when generating name colors, e.g. `ff00ff,9147ff`. Supplied and fixed colors are unchanged. |
| `fontcolor` | hex color | Overrides the body text color |
| `namecolor` | hex color | Overrides the username text color |
| `fontweight` | number or keyword | Sets font weight for message text |
| `nameweight` | number or keyword | Sets font weight for usernames |
| `outlinewidth` | number | Width (px) of the outer outline highlight |
| `outlinecolor` | hex color | Color applied to the outer outline highlight |
| `strokewidth` or `stroke` | number | Width (px) for the text stroke effect |
| `strokecolor` or `strokeColor` | hex color (alpha supported) | Color applied to the text stroke effect (accepts 8-digit hex/rgba for transparency) |
| `border` | hex color | Adds a profile image border using the provided color (without `#`) |
| `pressedcolor` | hex color or empty | Custom highlight color for pinned/featured states |
| `donationhighlightcolor` | hex/color | Custom donation row highlight color; 6-digit colors are shown with stronger shading automatically |
| `memberhighlightcolor` | hex/color | Custom member row highlight color; 6-digit colors are shown with stronger shading automatically |
| `firsttimehighlightcolor` | hex/color | Custom first-time chatter row highlight color; 6-digit colors are shown with stronger shading automatically |
| `returninghighlight` | boolean | Highlight each returning viewer's first chat per platform per stream. Enable Highlight returning chatters in the popup and keep local history on. |
| `returninghighlightcolor` | hex/color | Custom background color for `returninghighlight` |
| `questionhighlightcolor` | hex/color | Custom question row highlight color; 6-digit colors are shown with stronger shading automatically |
| `trivialhighlightcolor` | hex/color | Custom trivial event background color, including host mentions, in row and bubble layouts. Requires `trivialevents`; leave empty to retain the supplied event colors |
| `hideshadow` | boolean | Removes alternating card drop shadows |
| `largecontent` | boolean or 1-5 | Enlarges content images, GIFs and videos. An optional multiplier scales the 240px size from 1x to 5x, capped to the message width; the bare flag keeps the existing 240px size. Regular emotes are unchanged |
| `donationright` | number | Sets donation amount margin-right in pixels |
| `bubbleopacity` | 0.0-1.0 | Sets message bubble background opacity |
| `namebubblecolor` | hex/color | Background color for the rounded name bubble |
| `namebubbletext` | hex/color | Text color for the rounded name bubble |
| `namebubbleradius` | number or CSS length | Border radius for the rounded name bubble |
| `namebubblepadding` | CSS padding string | Padding for the rounded name bubble |
| `bolder` | boolean | Applies a thicker drop shadow around text |
| `thinner` | boolean | Applies a thinner drop shadow around text |
| `unhighlight` | boolean | Uses an alternate style when un-featuring messages |
| `nofeaturedhightlight` | boolean | Disables the flash highlight when a card is featured |
| `nomemberhighlight` | boolean | Disables highlight color for member messages |
| `noquestionhightlight` | boolean | Disables highlight color for question cards |

### Layout Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `horizontal` | boolean | Makes messages scroll horizontally |
| `horizontalreverse` | boolean | When horizontal is enabled, enters left-to-right mode so newest messages slide in from the left |
| `alignbottom` | boolean | Makes messages start from bottom |
| `alignright` | boolean | Aligns messages to the right side |
| `aligncenter` | boolean | Centers each name above its message, with any visible icons and timestamp on the name line |
| `rtl` | boolean | Enables right-to-left text direction |
| `fixed` | boolean | Makes messages overlap each other |
| `twolines` | boolean | Places messages on a separate line below usernames |
| `split` | boolean | Shows names and messages in separate columns |
| `bubble` | boolean | Styles messages as chat bubbles |
| `namebubble` | boolean | Adds a separate rounded bubble behind usernames (bubble mode) |
| `cards` | boolean | Shows each message as its own card, with coloured cards for donations and members. Pair with `showtime` to make cards disappear after a set time |
| `fadedtop` | boolean | Fades out the top of the overlay |
| `reverse` | boolean | Displays the feed in reverse order (newest at the top) |
| `dropdown` | boolean | Enables reverse order with drop-down style animations |

### Animation Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `fadein` | boolean | Enables fade-in animation for new messages |
| `fadeout` | boolean | Enables fade-out animation when removing messages |
| `swipeleft` | boolean | Messages slide in from the right |
| `swiperight` | boolean | Messages slide in from the left |
| `swipeup` | boolean | Messages slide up from bottom |
| `smooth` | boolean | Enables smooth scrolling |
| `animatein` | string | Sets specific entrance animation (see animate.css) |
| `animateout` | string | Sets specific exit animation (see animate.css) |
| `typewriter` | boolean or number | Types chat text letter-by-letter with a blinking cursor; optional numeric value sets the per-character delay (ms) while messages wait for the current typing to finish |

### Message Display Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `showtime` | number | Auto-hides messages after specified milliseconds |
| `delaytime` | number | Delays showing messages by specified milliseconds |
| `trim` | number | Trims messages longer than specified characters |
| `trimname` | number | Trims usernames longer than specified characters |
| `hidenames` | boolean | Hides usernames completely |
| `firstnamesonly` or `firstname` or `firstnames` | boolean | Shows only first names of users |
| `youtubechannelname` or `youtubechanneltitle` | boolean | Featured Chat only: resolves YouTube WebSocket author channel IDs to channel titles before showing featured messages |
| `hidesource` | boolean | Hides the source platform icons (YouTube, Twitch, etc.) |
| `noavatar` or `noavatars` | boolean | Hides user avatars |
| `nobadges` or `hidebadges` | boolean | Hides user badges |
| `stripmemberships` | boolean | Hides membership labels (off by default). Works independently in dock.html and featured.html; keeps badge icons and chat messages. In the dock, member filtering, highlighting, and forwarded membership data are preserved. |
| `limitbadges` | number | Limits number of badges shown per message |
| `notime` or `notimestamp` or `nodate` | boolean | Hides timestamp |
| `24hr` | boolean | Displays timestamps using 24-hour format |
| `sequence` | boolean | Hides name/icons if sequential messages from same user |
| `attachmentsonly` | boolean | Displays only messages that include an attached image or clip |
| `hidequestions` | boolean | Hides cards flagged as questions |
| `onlyquestions` | boolean | Shows only messages that contain question metadata |
| `hidenumbers` | boolean | Hides messages that contain only digits |
| `showsourcename` | boolean | Displays the originating platform label on each card |
| `showviewercount` | boolean | Shows the current viewer count indicator |
| `viewercountorder` | comma-separated source types | Orders viewer counts from left to right, e.g. `twitch,youtube,kick`; other sources follow. Normally set by dragging platforms under **Viewer count order** in the app, which applies to every viewer-count overlay; this parameter overrides that for one link |
| `reserveviewercountspace` | boolean | Reserves vertical space so the viewer count bar does not cover chat messages |
| `nocolon` | boolean | Removes the colon between username and message body |
| `namefilter` | boolean | Applies filters to usernames instead of message text |
| `stripreplyto` | boolean | Removes “replying to” prefaces from imported messages |
| `normalize` | boolean | Normalizes characters (e.g., removes diacritics) for comparisons |
| `staticemotes` or `noanimatedemotes` or `freezeemotes` | boolean | Shows supported animated emotes (7TV, BTTV, FFZ, Twitch, Kick, cheermotes, Discord) as a still image instead |

### Filtering Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `hidecommands` | boolean | Hides messages starting with "!" |
| `hideshortmessages` | number | Hides messages shorter than specified length |
| `noemojisonly` | boolean | Filters out messages containing only emojis |
| `stripemoji` | boolean | Removes all emojis from messages |
| `stripnameemoji` | boolean | Removes all emojis from usernames |
| `striphtml` or `strip` | boolean | Removes HTML formatting from messages |
| `striplinks` | boolean | Removes links from messages |
| `allowbotlinks` | boolean | With `striplinks`, keeps links visible for bot messages |
| `allowhostlinks` | boolean | With `striplinks`, keeps links visible for host messages |
| `allowmodlinks` | boolean | With `striplinks`, keeps links visible for mod messages |
| `allowviplinks` | boolean | With `striplinks`, keeps links visible for VIP messages |
| `activelinks` | boolean | Makes URLs clickable |
| `shortlink` | boolean | Shortens displayed links |
| `onlytwitch` | boolean | Shows only Twitch messages |
| `hidetwitch` | boolean | Hides Twitch messages |
| `hidefrom` or `exclude` | comma-separated strings | Platforms to hide, e.g. `twitch,kick` |
| `onlyfrom` or `fromonly` | comma-separated strings | Show only these platforms, e.g. `twitch,youtube` |
| `badkarma` | 0.0-1.0 | Filters messages based on sentiment score |
| `showonlymods` | boolean | Shows messages from moderators only |
| `showonlyvips` | boolean | Shows messages from VIPs only |
| `excludefiltered` | boolean | Prevents filtered messages from being auto-featured |

### Message Selection & Queue Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `autoshow` | boolean | Automatically features new messages |
| `autoshowtime` | number | Custom timing for auto-show feature (milliseconds) |
| `chartime` | number | Time per character for auto-show duration |
| `autoshowdonos` | boolean | Auto-features only donation messages |
| `autoshowmembers` | boolean | Auto-features only member messages |
| `autoshowqueued` | boolean | Auto-shows queued messages |
| `autoshowcontentimages` | boolean | Auto-features queued messages that include image/content attachments |
| `queueonly` | boolean | Shows only queued messages |
| `pinnedonly` | boolean | Shows only pinned messages |
| `viewonly` | boolean | Disables chat, pin, and feature capabilities |
| `featuredmode` | boolean | Connects `dock.html` to the featured-message feed so it only receives selected messages |
| `chatmode` | boolean | Enables chat-only mode (no pin/feature) |
| `helpermode` | boolean | Enables view/pin/queue mode (no chat/feature) |
| `chatonly` | boolean | Moves the chat input into the toolbar for a chat-centric layout |
| `openchat` | boolean | Automatically opens the chat composer on load |
| `showmenu` | boolean | Forces the main toolbar to remain visible |
| `sync` or `synced` | boolean | Syncs message selection across multiple docks |
| `autopindonations` | boolean | Auto-pins donation cards as they arrive |
| `autopinquestions` or `autopinquestion` | boolean | Auto-pins cards marked as questions |
| `autoqueuedonations` or `autoqueuedonation` | boolean | Auto-queues donation cards |
| `autoqueuememberships` | boolean | Auto-queues YouTube membership alerts: new memberships, renewals, milestones, gift purchases, and gift recipients |
| `autoqueuequestions` or `autoqueuequestion` | boolean | Auto-queues question cards |
| `trackquestions` | boolean | Adds a pending-question filter and Answered/Dismiss controls to the host dock. Tracks visible question marks and identified questions. Keeps the latest 100 during normal vertical chat pruning; local to this dock and resets on reload. |
| `skipdonations` | boolean | Prevents donation cards from being auto-featured |
| `selfqueue` | comma-separated strings | Viewer commands that add themselves to the queue (e.g., `!queue`) |
| `deleteonlylast` | boolean | Only removes the most recent card when clearing messages |
| `disabletimeout` | boolean | Disables the auto-timeout on featured messages |
| `altselect` | boolean | Keeps the Feature button visible when menus are hidden |
| `autoscroll` | boolean | Scrolls to the latest message once and leaves scrolling unlocked |
| `manualscroll` | boolean | Disables automatic near-bottom scrolling unless Force scroll is enabled |
| `buffer` | boolean | Enables adaptive buffering for smoother message pacing |
| `bufferdelay` | number | Base delay (ms) used when buffering messages |
| `buffermin` | number | Minimum delay (ms) used when buffering messages |
| `buffermax` | number | Maximum delay (ms) used when buffering messages |
| `random` | boolean | Randomizes which queued message is featured next |

### Text-to-Speech (TTS) Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `speech` or `tts` | language code | Enables TTS with specified language (e.g., "en-US") |
| `volume` | 0.0-1.0 | Sets TTS volume |
| `ttsduck` | 0-100 | Lower Dock speech to this percentage of normal volume while talking. Omit to disable. [Mic setup](docs/tts-setup-guide.html#ducking) |
| `ttsduckmic` | `app` | Use the SSApp microphone for ducking. Omit to start a microphone in the Dock. |
| `ttsducksensitivity` | `low`, `high` | Use low sensitivity for background noise or high for soft voices. Omit for normal sensitivity. |
| `rate` | number | Sets TTS speaking rate |
| `pitch` | number | Sets TTS pitch |
| `voice` | string | Specifies TTS voice to use |
| `ttscommand` | string | Custom command to trigger TTS (default: "!say") |
| `ttscommandmembersonly` | boolean | Restricts TTS command to members only |
| `allowvoicecommands` | flag | Read chat that sounds like an English or Spanish voice command. Hosts, moderators and VIPs bypass this filter by default. |
| `simpletts` | boolean | Simplified TTS output without "says" phrases |
| `readevents` | boolean | Enables TTS for stream events |
| `readouturls` | boolean | Reads URLs instead of saying "link" |
| `kokororuntime` | `worker` | Generates Kokoro speech in a background worker; omitted uses standard processing |
| `kokoroplayback` | `stream` | Plays Kokoro sections as they finish generating; also enables background processing |
| `kokorodevice` | `auto`, `wasm`, `webgpu` | Kokoro processor: automatic, CPU, or WebGPU; use with `kokororuntime=worker` for background generation |
| `kokorodtype` | `auto`, `q8`, `fp16`, `fp32` | Kokoro model precision; FP32 also enables background processing; FP16 needs a compatible GPU |
| `kittenmodel` | `nano`, `micro`, `mini` | Selects a Kitten 0.8 model with background CPU generation; omitted keeps the original model |
| `kittenplayback` | `stream` | Plays Kitten 0.8 sections as they finish generating; requires a Kitten 0.8 model |

### Donation & Member Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `showonlydonos` | boolean | Shows only messages with donations |
| `showonlymembers` | boolean | Shows only messages from members |
| `stripdonations` | boolean | Removes donation data from messages |
| `nodonohighlight` | boolean | Disables background highlighting for donations |
| `autoyoutubememberchat` | boolean | Auto-features YouTube member milestone chat cards |
| `tiktokfans` | boolean | Treats TikTok fans as channel members for highlighting |
| `t1` | number | First donation threshold amount (USD) |
| `t1c` | hex/color | Color for first donation threshold messages |
| `t2` | number | Second donation threshold amount (USD) |
| `t2c` | hex/color | Color for second donation threshold messages |
| `t3` | number | Third donation threshold amount (USD) |
| `t3c` | hex/color | Color for third donation threshold messages |

### Bot & Host Control Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `myname` or `botlist` or `botnames` | comma-separated strings | List of bot usernames to identify |
| `hidebots` | boolean | Hides messages from identified bots |
| `hidebotnames` | boolean | Hides names of identified bots |
| `hidehosts` | boolean | Hides messages from hosts |
| `hidehostnames` | boolean | Hides names of hosts |
| `nobeepbot` | boolean | Disables notification sound for bot messages |
| `nobeephost` | boolean | Disables notification sound for host messages |
| `nobeepevent` | boolean | Disables notification sound for events |
| `nobeepmod` | boolean | Disables notification sound for moderator messages |
| `beeponlymod` | boolean | Enables notification sounds only for moderator messages |
| `showvipbadge` | boolean | Shows special badge for VIP users |
| `autofeaturevip` | boolean | Auto-features messages from VIP users |
| `autofeaturepriv` | boolean | Auto-features messages from privileged users |

### Notification & Sound Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `beep` | boolean | Enables sound notification for new messages |
| `beeponlymod` | boolean | Enables sound notifications only for moderator messages |
| `beepvolume` | 0-100 | Sets volume for notification sound (percentage) |
| `loudbeep` | boolean | Uses a louder built-in dock beep preset. Custom beep URLs take priority; still requires beeps to be enabled. |
| `custombeep` | URL | Custom sound file URL for notifications |
| `beepwords` | boolean | Replaces asterisks with "beep" in messages |
| `quietcommands` | boolean | Disables the TTS beep when command shortcuts trigger |

In Dock settings → Message Mechanics, enable **Louder built-in beep** and use **Preview louder beep** to try it at your Beep volume. Reopen the updated dock link (or update and refresh the OBS browser source) to apply it. The preset is compressed and peak-limited ahead of time; it does not amplify custom sounds or change the 0–100% volume range.

### OBS Integration Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `remote` | boolean/string | Enables OBS scene state display |
| `cycle` | boolean | Allows guests to change OBS scenes with !cycle |
| `startstop` | boolean | Allows privileged users to start/stop OBS |
| `server` | URL | Custom WebSocket server URL |
| `server2` | URL | Secondary WebSocket server URL |
| `server3` | URL | Tertiary WebSocket server URL |
| `lanonly` | boolean | Restricts P2P connections to LAN only |

### External Automation & Integrations

| Parameter | Values | Description |
|-----------|---------|-------------|
| `postserver` | URL | Endpoint that receives featured message data via POST |
| `putserver` | URL | Endpoint that receives featured message data via PUT |
| `h2rurl` | URL | Base URL for H2R Graphics API posts |
| `h2r` | string | Path or endpoint suffix appended to `h2rurl` |
| `spxserver` | URL | Base URL for SPX-GC |
| `spxfunction` | string | SPX function invoked when a message is featured |
| `spxlayer` | string | SPX template/layer identifier to update |
| `singular` | string | Singular.live data node ID for webhook updates |
| `passtts` | boolean | Allows the `!pass` shortcut to forward TTS to remote automation |
| `passttsmod` | boolean | Restricts the `!pass` TTS shortcut to moderators |
| `v` | string | Overrides the dock version used for remote compatibility checks |

### Export & Saving Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `save` | boolean | Auto-saves messages to downloads folder |
| `savesingle` | boolean | Saves last message to a file |
| `savefeatured` | boolean | Saves featured message to file |
| `saveimg` | boolean | Includes user avatar URLs when saving |
| `reload` | boolean | Reloads last ~50 messages on refresh |
| `loadlast` | number | Loads specified number of messages from database |

### Professional API Integration Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `ttskey` or `googlettskey` | string | Google Cloud TTS API key |
| `elevenlabskey` | string | ElevenLabs TTS API key |
| `speechifykey` | string | Speechify TTS API key |
| `geminikey` | string | Gemini TTS API key |
| `openaikey` or `customttskey` or `localttskey` | string | OpenAI or custom local TTS endpoint API key. Optional for local endpoints. |

### OpenAI-Compatible and Custom TTS Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `ttsprovider` | `openai`, `customtts`, `localtts` | Uses the OpenAI-compatible audio speech request format. `customtts` and `localtts` are aliases for local/self-hosted endpoints. |
| `openaiendpoint` or `customttsendpoint` or `localttsendpoint` | URL | OpenAI-compatible TTS endpoint, such as `http://127.0.0.1:8124/v1/audio/speech` |
| `voiceopenai` or `customttsvoice` or `localttsvoice` | string | Voice name, speaker ID, or cloned voice name accepted by the endpoint |
| `openaicustomvoice` | string | Custom voice value used when the popup voice selector is set to Custom |
| `openaimodel` or `customttsmodel` or `localttsmodel` | string | TTS model name sent in the request body |
| `openaicustommodelx` | string | Custom model value used when the popup model selector is set to Custom |
| `openaispeed` or `customttsspeed` or `localttsspeed` | float | Speaking speed sent to compatible endpoints |
| `openaiformat` or `customttsformat` or `localttsformat` | `mp3`, `wav`, `opus`, `aac`, `flac` | Preferred audio response format |

### Google Cloud TTS Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `googlerate` | float | Google TTS speaking rate |
| `googlepitch` | float | Google TTS pitch adjustment |
| `googleaudioprofile` | string | Audio profile (e.g., "handset-class-device") |
| `voicegoogle` | string | Google TTS voice name (e.g., "en-GB-Standard-A") |

### Gemini TTS Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `geminimodel` | string | Gemini TTS model (e.g., "gemini-2.5-flash-preview-tts") |
| `voicegemini` | string | Gemini prebuilt voice name (e.g., "Kore") |
| `geminilang` | BCP-47 code | Optional Gemini speech language code (e.g., "th-TH") |
| `geministyle` or `geminiprompt` | string | Gemini-only style instructions prepended to the TTS prompt |

### ElevenLabs TTS Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `elevenlatency` | 0-4 | Latency optimization level |
| `elevenstability` | 0.0-1.0 | Voice stability setting |
| `elevensimilarity` | 0.0-1.0 | Voice similarity boost |
| `elevenstyle` | 0.0-1.0 | Style intensity |
| `elevenrate` | float | Speaking rate |
| `elevenspeakerboost` | boolean | Enables speaker boost |
| `voice11` or `elevenlabsvoice` | string | Voice ID |
| `elevenlabsmodel` | string | Model selection |

### Speechify Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `speechifyspeed` | float | Speaking speed |
| `speechifymodel` | string | Model selection (e.g., 'simba-english') |
| `voicespeechify` | string | Voice selection |

### Event Handling Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `filterevents` | comma-separated strings | Exact event names or text keywords to filter when `data.event` is present |
| `trivialevents` | boolean | Allows background shading for minor events |
| `showonlyevents` | boolean | Shows only stream events |
| `hideallevents` | boolean | Hides all stream events |
| `sourceicons` | URL-encoded JSON | Platform icon visibility, style, size and uploaded artwork. Set these using Customize source icons in the Dock settings. |
| `hideeventsfrom` | comma-separated sources | Hides event rows from the listed platforms in this dock, e.g. `tiktok,kick`. |
| `dissolve` | boolean | Stream events fade away after 3s |

### Privacy & Security Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `privateonly` | boolean | Shows only private messages |
| `includeprivate` | boolean | Includes private messages |
| `password` | string | Sets password for connection |
| `localserver` | boolean | Uses local WebSocket server |
| `localserverport` | integer (1024-65535) | Overrides the local WebSocket server port (default: 3000) |

### Debug & Development Parameters

| Parameter | Values | Description |
|-----------|---------|-------------|
| `debug` | boolean | Enables debug mode |
| `notobs` | boolean | Disables OBS studio detection |
| `filtertid` | comma-separated numbers | Filter by thread IDs |
| `branded` | boolean | Shows channel icon |

## Pre-styled chat overlays

Append filters to each OBS Browser Source URL you want to change. For example, `&filterevents=reward&hidecommands` hides channel point redeems and chat commands on that overlay.

| Parameter | Values | Description |
|-----------|--------|-------------|
| `filterevents` | comma-separated names or keywords | Hides events by exact event name or text within the event, ignoring case. Example `reward,watch_streak` |
| `hideallevents` or `hideevents` | boolean | Hides all event rows |
| `hideeventsfrom` | comma-separated platforms | Hides events from the listed platforms while keeping their chat |
| `showonlyevents` | boolean | Shows event rows only |
| `hidecommands` | boolean | Hides messages starting with ! |
| `hidebots` | boolean | Hides messages from identified bots |
| `onlyfrom` or `onlytype` | comma-separated platforms | Shows only the listed platforms, e.g. `twitch,youtube` |
| `hidefrom` or `hidetype` | comma-separated platforms | Hides chat and events from the listed platforms |

## Viewer Count & Chat Activity (`hype.html`)

Choose **Display Style** under **Viewer Count & Chat Activity Overlay → Customize**, then copy the updated overlay link into OBS. Expand **Layout and appearance** to customize spacing, accent color, grid columns, or movement. Set the OBS Browser Source width and height to the area the overlay should occupy.

Original styles keep their existing sizing. New badge styles shrink to fit; Cards and Grid arrange platforms into columns; Vertical list stacks them. Scrolling ticker moves back and forth only when the row is too wide, and Rotating spotlight shows one platform at a time. Reduced-motion preferences use a stationary grid for these two animated layouts. Use a grid or ticker if shrinking makes a long row too small to read.

| Parameter | Values | Description |
|-----------|--------|-------------|
| `style` | `default`, `compact`, `modern`, `minimal`, `topbar`, `micro`, `pills`, `glass`, `neon`, `outline`, `broadcast`, `scoreboard`, `cards`, `vertical`, `grid`, `autofit`, `ticker`, `rotate` | Selects the viewer-count design. The first five styles retain their original defaults |
| `viewerlayout` | `fit`, `wrap`, `grid`, `vertical`, `ticker`, `rotate`, `fixed` | Overrides the style's layout. Fit shrinks a row; wrap adds rows; grid uses columns; vertical stacks platforms; ticker scrolls an overflowing row; rotate cycles platforms; fixed allows clipping. Omit to use the style default. Available with original and new styles |
| `viewerspacing` | `tight`, `normal`, `airy` | Space between platforms in new styles or an explicit `viewerlayout` |
| `vieweraccent` | CSS color | Border/highlight color in accented new styles, e.g. `&vieweraccent=ffcc66` |
| `viewercolumns` | integer, 1–12 | Column count for Cards or a grid layout; omitted means automatic |
| `viewermotion` | `slow`, `fast` | Ticker speed or rotation interval. Default rotation is 6 seconds per platform; slow is 10 seconds and fast is 3 seconds |
| `viewercountorder` | comma-separated source types | Platform order, e.g. `twitch,youtube,kick`; other sources follow alphabetically. Normally set by dragging platforms under **Viewer count order** in the app; this parameter overrides that for one link |
| `scale` | positive number | Overall size; fitting layouts can shrink below this size to stay within the browser-source area |
| `title` | string | Overrides the title with plain text, e.g. `&title=Watching%20now`. Missing, empty, or whitespace-only values keep the default title for the selected viewer/chatter mode |
| `hidetitle` | boolean | Hides the title, including a custom title. Minimal and Dock Style also hide the title |

## Tip Jar & Goal Meter Parameters (`tipjar.html`)

| Parameter | Values | Description |
|-----------|--------|-------------|
| `style` | `jar`, `meter`, `bar`, `compact`, `vertical`, `minimal`, `text`, `card`, `ring`, `lowerthird`, `segmented`, `counter`, `versus`, `glassjar`, `jar3d`, `beermug`, `coffeemug`, `potion`, `piggybank`, `chest`, `thermometer`, `battery`, `xpbar`, `healthbar`, `pixelbar`, `neonbar`, `terminal`, `milestones`, `gauge` | Selects the tip jar display style. `bar` is the fluid goal bar; `compact`/`vertical` are simple square-edged bars for corners; `text` is a one-line readout; `card`/`ring`/`lowerthird`/`segmented` are panel layouts; `counter` is a panel with a running total, no target, and the latest supporter; `versus` puts two sessions on one board, each with its own running count of new followers, kept by that session's host; `glassjar`, `jar3d`, `beermug`, `coffeemug`, `potion`, `piggybank`, `chest` and `thermometer` are physical containers that fill as the goal rises; `battery`, `xpbar`, `healthbar`, `pixelbar`, `neonbar`, `terminal`, `milestones` and `gauge` are goal bars |
| `goal` | number | Sets the target amount for the bar or jar. Not used by `counter` |
| `title` | string | Sets the visible goal title (e.g. `Star Goal`, `SuperChat Goal`) |
| `goalmetric` | `value`, `count`, `followers`, `subscribers` | Uses donation value by default. `count` adds one per qualifying donation event regardless of its monetary value and takes priority over Hype scoring. `followers` adds one per new follower (Twitch/Kick follows, public YouTube subscribers via the API source). `subscribers` adds one per new paid sub or YouTube member and per gifted sub; renewals are left out. Both ignore donations unless `donationpoints` is set |
| `countdonations` | boolean | Alias for `goalmetric=count` |
| `followergoal` | boolean | Alias for `goalmetric=followers` |
| `subscribergoal` | boolean | Alias for `goalmetric=subscribers` |
| `countresubs` | boolean | With `goalmetric=subscribers`, also counts renewals and resubscriptions |
| `tipjarevent` or `tipjarevents` | comma-separated event names | Counts only matching paid event types, such as `superchat`, `supersticker`, or `superchat,supersticker` |
| `countlabel` | string | Overrides the plural unit label used by count goals, such as `Super Chats` |
| `countsingular` | string | Optional singular label used for one counted event, such as `Super Chat` |
| `tipjartype` | `usd`, `stars`, `bits`, `coins`, `diamonds`, `kicks`, `jewels`, `tokens`, `hearts`, `gold` | Counts only that donation unit/type. When set, the jar uses the raw unit count instead of converting to USD |
| `tipjarunit` or `donationtype` | same as `tipjartype` | Alias for `tipjartype` |
| `tipjarunitlabel` | string | Overrides the displayed unit label for a filtered unit bar |
| `tipjarsource` | source type such as `facebook`, `youtube`, `twitch`, `kick`, `tiktok`, `stripe`, `kofi`, `bmac`, `fourthwall` | Counts only donations from that source while preserving the normal USD conversion unless `tipjartype` is also set |
| `donationsource` | same as `tipjarsource` | Alias for `tipjarsource` |
| `persistent` | boolean | Keeps the current amount between sessions. Filtered bars use separate saved totals. Not used by `versus`, whose score is kept by each session's host |
| `controls` | boolean | Shows reset/history/export controls |
| `sound` | boolean | Plays a sound on accepted donations |
| `hype` | boolean | Enables hype cup scoring mode |
| `notips`, `nosubs`, `noresubs`, `nogifts` | boolean | Excludes that contribution class from Hype scoring |
| `excludegiftpurchase` | boolean | Excludes YouTube gifted-membership purchase events from the Tip Jar, including Hype scoring |
| `excludejewels` | boolean | Skips YouTube Jewels in USD-converted money goals. By default, 2 Jewels add $0.01. |
| `levelsize` or `increment` | number | Turns the goal into repeating bands/levels of this size (e.g. `1000` stars or `50` dollars). The bar fills, celebrates, and rolls into the next level instead of stopping |
| `rollinggoal` or `cumulativegoal` | boolean or number | Keeps the displayed amount cumulative and advances the target to the next goal step after each completion. Example: `goal=50&rollinggoal` displays `$60 / $100` after a $60 total |
| `goalstep` or `goalincrement` | number | Optional step size for `rollinggoal`; defaults to `goal` |
| `fillstart` or `barcolorstart` | CSS color | Fill color when empty/low (default `#2196F3` blue). Applies to `bar`/`compact`/`vertical`, and recolors the `meter` fill |
| `fillend` or `barcolorend` | CSS color | Fill color when full (default `#f44336` red). Applies to `bar`/`compact`/`vertical`, and recolors the `meter` fill |
| `fillmode` | `progress`, `gradient`, `solid` | Fill behavior for `bar`, the goal bar styles, and the physical containers. `progress` (default) shifts the whole fill from start→end color as it fills; `gradient` reveals a fixed start→end gradient; `solid` uses only the start color |
| `barheight` | number | Track height (px) for `bar`/`compact`/`vertical` styles |
| `bartextsize` or `barfontsize` | number | Text size in px for the centered `bar` style amount text |
| `barradius` | number or CSS length | Corner radius for bar tracks. Use `0` for square corner-overlay edges |
| `noliquid` | boolean | Disables the flowing-liquid animation on the `bar` style |
| `theme` | `default`, `neon`, `gold` | Visual theme for the meter/bar |
| `celebration` | `hearts`, `confetti`, `fireworks`, `none` | Effect played on milestones/level-ups |
| `dropitem` | `hearts`, `coins`, `gems`, `stars`, `bills` | Item that falls into the `jar` physics cup and drops into the physical jar styles. Defaults to the golden heart on `jar` and a coin elsewhere |
| `jarlabel` | string | Sticker text on the `glassjar` style, up to 12 characters (default `TIPS`) |
| `hidetitle` | boolean | Hides the goal title above the physical jar styles and the caption on `counter` and `versus` |
| `hidelatest` | boolean | Hides the latest supporter's picture and name on `counter` and `versus` |
| `session2` | session ID | With `style=versus`, the session counted on the second side; `session` is the first side. Alias `room2`. Each side is reset and corrected from its own host with the Versus buttons in the Tip Jar settings, not with the Tip Jar reset |
| `password2` | string | Password for `session2` when it is not the same as `password` |
| `name`, `name2` | string | With `style=versus`, the name shown on each side (default `Player 1` and `Player 2`). `name1` is an alias for `name` |
| `avatar`, `avatar2` | image URL | With `style=versus`, a picture for each side in place of its initial. `avatar1` is an alias for `avatar` |
| `accent2` | six-digit hex color | With `style=versus`, the second side's color; `accent` sets the first |
| `every` | number | With `style=versus`, every this many on one side lands one reward on the other side, shown as dots filling up and a tally. Without it the board only counts |
| `everyicon` | `star`, `pie`, or an emoji | Picture used for the `every` reward (default `star`). `pie` also splats on the side it lands on |
| `hidepercent` | boolean | Hides the percentage on the physical jars and on the `card`/`ring`/`lowerthird`/`segmented` panels |
| `nospin` | boolean | Stops the `jar3d` cylinder from rotating |
| `accent` | six-digit hex color | Panel accent color, and the liquid color for the physical jars when no `fillstart`/`fillend` is set |

## Credits Roll Parameters (`credits.html`)

| Parameter | Values | Description |
|-----------|--------|-------------|
| `loop` | boolean | Restarts the credits animation when it reaches the end |
| `persistcredits` | boolean | Saves the collected credits list in the overlay's local storage so refreshes/source toggles keep the current stream's supporters until reset |
| `onlysupporters` | boolean | Only includes donors and members/subscribers; excludes regular chat-only participants |
| `onlydonors` | boolean | Only includes users with donation payloads |
| `donationpriority` | boolean | Groups/sorts donors first, then members, then participants |
| `showamounts` | boolean | Shows donation totals next to donors |
| `triggermode` | `auto`, `manual`, `background` | Starts on visibility, by button using page-local collection, or by button using app-background collection |

## Other options for other overlays.

WIP.

