# Popup settings and overlay link controls

[SSN quick reference](../../../llms.txt) / [Feature and file directory](feature-file-directory.md)

Search for the label or the exact key. The section is the menu's `data-panel-section`. Each binding is an attribute on the control in [popup.html](../../../popup.html), shown without the `data-` prefix. The target is the control's named destination or the numbered destination from `getTargetMap()` in [popup.js](../../../popup.js). Some controls save a setting and also change an overlay link. Copy the updated link into OBS when changing a URL option.

In **Interactive Games > [Game Options](../../chat-games.html#game-timing)**, the following controls use `optionparam20`. The popup saves each setting with its game name, so `trivia-time` and `cluedrop-time` both use `time` in their own OBS links.

| Game | Control and URL option |
| --- | --- |
| Trivia | Seconds to answer (`time`), Rounds (`rounds`), Question pack (`pack`) |
| Clue Drop, Quiz Night, Sneak Peek, Emoji Charades | Seconds per round (`time`), Seconds after first correct answer (`grace`), Rounds (`rounds`), Difficulty (`level`) |
| Four in a Row | Seconds per turn (`turn`) |
| Guess the Sketch | Seconds to draw (`drawtime`) |
| Marble Race | Seconds to join (`lobby`), Max players (`max`) |
| Cliff Climb | Hops to win (`goal`), Seconds between hops (`hopcooldown`) |

Under **Interactive Games > Retro arcade**, use Game Options for seconds per vote in Turbo Bluff (`lanevote`), per cast in Echo Keep (`casttime`) or per game in Honeycomb Pinball (`tabletime`). [Chat and host controls](../../chat-games.html#retro-arcade).

In **Interactive Games**, choose [Pixel Pals](../../chat-games.html#pixel-pals) and open Game Options. Walking chat characters sets admission (`crowd`) and minutes before leaving (`idle`). Theme (`theme`), Ground (`street`), Names (`names`), Avatar size (`scale`) and Max avatars (`max`) use `optionparam20`. Disable automatic play uses `param20` (`noauto`). Use Custom sprites (`sprites`) for 8-bit and Poly 64 or Character pack (`palpack`) for Nintendo NES, Nintendo 64 and Crossover Arcade. Console controls include scenery, walking speed, bottom offset, bubbles, platform icons, name color, tip threshold, power-up duration, reward events, command permissions and frame rate. Share the [character picker](../../pixel-pals.html) for the selected theme.

In **Interactive Games**, pick [Break Time](../../games-gallery.html?pack=breaktime) under Game Rotation. Game Options sets the minutes per game (`every`), random order (`shuffle`) and chat voting (`vote`). Individual puzzles offer seconds per puzzle (`turn`). Races offer seconds per race (`heat`) and points to win (`goal`). These use `optionparam20` for numbers and `param20` for switches.

Use **Hide after 15s** for [timed lists](../../event-overlays.html#timed-lists). In Multi-Stream Alert Box this enables `stack`, clears `keep` and sets `showtime` to 15000. Events uses `eventduration` 15.

In SSApp, right-click a display link and choose **Pin overlay...** to preview that link over a game or app. Click **Pin** to pass clicks through. **Window > Pin overlay...** also accepts custom URLs and other presets.

Under **Pre-styled chat overlays**, **Customize** opens the selected preset in the [live gallery](../../overlay-gallery.html). **Browse editable presets** lists alternatives when the selected preset has no editor. **Apply to popup** updates matching controls from the gallery. SSApp also offers [Open over gameplay](../../overlay-template-quick-start.html#gameplay). Enable **Open click-through** to send mouse clicks to the game until you switch back to the overlay window. This leaves copied links unchanged.

Under **More free resources**, open [Live chat & alerts](../../overlay-gallery.html) with your SSN session. For Overlay Studio, open the [break screens](../../../overlays/#collection=breaks) or [arcade gallery](../../../overlays/#collection=backgrounds&group=arcade). Select tags to narrow either collection.

In **Reactions Overlay**, **Test source reactions** previews the chosen source's like notice, counted taps or native emoji and requests a test in the open overlay. An exact-name search opens the hidden Reactions Overlay section temporarily. [Reactions guide](../../reactions-guide.html)

**Like games & goals** in Reactions Overlay opens [the like games in Overlay Studio](../../../overlays/index.html#collection=activities&tags=likes). **[9:16 portrait](../../../overlays/index.html#collection=activities&tags=likes&features=vertical)** opens the vertical designs. Each design has its own preview buttons. [Supported inputs](../../reactions-guide.html#games)

Under **Custom images & GIFs**, **Upload image** fills the sticker reward's URL field. The product and wishlist item editors link to the [image uploader](https://fileuploads.socialstream.ninja/popup/upload) beside their optional image URLs.

Multi-alert keys use `{n}` for the alert number. For example, `effect2media` sets the media for alert 2. For URL option values, see [Settings and parameters](../../settings.html) and [parameters.md](../../../parameters.md). For keys read inside individual source adapters, see the [source catalog](source-catalog.md).

| Key or fixed key=value | Label or input hint | Menu section / binding / target |
| --- | --- | --- |
| `24hr` | Use 24-hour time for timestamp | dock / param1 / dock |
| `accent` | Accent color (all alert types) / Accent color / Accent color (hex or CSS color) | eventsdashboard / optionparam17 / eventsdashboard • multialerts / textparam25 / multialerts • spotify / textparam22 / spotify • tipjar / optionparam12 / tipjar |
| `accentby` | Accent colors | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `activelinks` | Make URLs in chat clickable links | dock / param1 / dock • overlay / param2 / overlay |
| `addkarma` | Add sentiment scores to messages | global / setting |
| `adminnames` | Privileged users | global / textsetting |
| `admintts` | Only privilleged users can have messages read | dock / param1 / dock |
| `aiAutoTranslate` | Enable auto translate | ai / setting |
| `aiAutoTranslateBlockMode` | Drop messages when translation fails or cannot keep up | ai / setting |
| `aiAutoTranslateContext` | Include context (AI provider only) | ai / setting |
| `aiAutoTranslateOutgoing` | Translate outgoing messages before sending | ai / setting |
| `aiAutoTranslateOutgoingTargetLanguage` | Outgoing target language | ai / textsetting |
| `aiAutoTranslateTargetLanguage` | Target language (default: en-US) | ai / textsetting |
| `aiAutoTranslateTimeout` | Translation timeout | ai / numbersetting |
| `aiChatbotEnabled` | Enable the LLM AI chat bot | ai / setting |
| `aiOverlayAvatar` | Avatar image URL | ai / textsetting |
| `aiOverlayFromChatBot` | Also send primary chat bot replies to this overlay | ai / setting |
| `aiOverlayHideBubble` | Hide speech bubble | ai / setting |
| `aiOverlayHideIdle` | Hide stage when idle | ai / setting |
| `aiOverlayLabel` | Overlay label / target | ai / textsetting |
| `aiOverlayName` | Display name | ai / textsetting |
| `aiOverlayPosition` | Position | ai / optionsetting |
| `aiOverlayScale` | Scale | ai / numbersetting |
| `aiOverlayTts` | Enable overlay TTS | ai / setting |
| `aiProvider` |  | ai / optionsetting |
| `aiReplyMentionUser` | Mention the viewer in replies | ai / setting |
| `aiReplySameYouTubeStream` | Reply only to the originating YouTube chat | ai / setting |
| `aiTranslateEngine` | Translator | ai / optionsetting |
| `align` | Chat position / Alignment / Align reactions to | chatoverlaytemplate / optionparam30 / chatoverlaytemplate • captions / optionparam35 / captionsoverlay • reactions / optionparam27, param27 / reactions |
| `align=center` | Center align alert box / Align overlay to the center / Align center | hypemeter / param4 / hypemeter • meta / param29 / hypetrain • meta / param24 / meta • multialerts / param25 / multialerts |
| `alignbottom` | Messages start at bottom rather than top | dock / param1 / dock |
| `aligncenter` | Center align chat / Align overlay to the center/middle | dock / param1 / dock • waitlist / param5 / waitlist |
| `alignright` | Messages align to the right-side / Right align alert box / Align overlay to the right-side / Align right | dock / param1 / dock • hypemeter / param4 / hypemeter • meta / param29 / hypetrain • meta / param24 / meta • multialerts / param25 / multialerts • overlay / param2 / overlay • tipjar / param12 / tipjar • waitlist / param5 / waitlist |
| `aligntop` | Align comment to top | overlay / param2 / overlay |
| `allmemberchat` | Only mark YouTube milestones as memberships | global / setting-old |
| `allowbotlinks` | Allow links from bots | dock / param1 / dock • overlay / param2 / overlay |
| `allowbottts` | Allow bot messages to be read out | dock / param1 / dock |
| `allowChatBot` | Enable private chat bot option | ai / setting |
| `allowExternalGifs` | Allow external GIF links | global / setting |
| `allowhostlinks` | Allow links from hosts | dock / param1 / dock • overlay / param2 / overlay |
| `allowhosttts` | Allow host messages to be read out | dock / param1 / dock |
| `allowLLMSummary` | Users can trigger an AI chat !summary | ai / setting |
| `allowmodlinks` | Allow links from mods | dock / param1 / dock • overlay / param2 / overlay |
| `allowviplinks` | Allow links from VIPs | dock / param1 / dock • overlay / param2 / overlay |
| `allowvoicecommands` | Allow risky voice commands | ai / param10 / chatbot • chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • overlay / param2 / overlay |
| `allwords` | Count words from all chat messages | wordcloud / param7 / wordcloud |
| `altselect` | Must manually select via context-menu | dock / param1 / dock |
| `alwaysRespondLLM` | Do not screen out any of the bot's replies | ai / setting |
| `amountsize` | Total text size (12-96 px) | tipjar / optionparam12 / tipjar |
| `anchor` | Chat position | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `animated` | Enable animations | leaderboard / param19 / leaderboard |
| `animatein` | Animate in effects | dock / optionparam1 / dock |
| `animateout` | Animate out effects | dock / optionparam1 / dock |
| `animation` | Entrance animation | multialerts / optionparam25 / multialerts |
| `animations` | Enable animations | scoreboard / param21 / scoreboard |
| `animationspeed` | Animation speed 1.0s / Animation speed / Animation speed (ms) | dock / numbersetting • dock / param1 / dock • eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `anyroletts` | Match any selected role | dock / param1 / dock |
| `attachmentsonly` | Show attachments only | dock / param1 / dock |
| `auction` | Show auction updates | meta / param24 / meta |
| `auctionsound` | Auction win sound | multialerts / textparam25 / multialerts |
| `auctionstyle` | Auction win preset | multialerts / optionparam25 / multialerts |
| `auctionwins` | Show auction winner alerts (Whatnot/eBay) | multialerts / param25 / multialerts |
| `audience` | Audience preset | eventsdashboard / param17 / eventsdashboard |
| `autofeaturepriv` | Auto-feature messages from privileged users | dock / param1 / dock |
| `autofeaturevip` | Auto-feature messages from VIP users | dock / param1 / dock |
| `autoflip` | Auto-flip cards periodically | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `autohi` | Auto-reply to "hi" messages | global / setting |
| `autohide` | Auto-hide based on reply length / Hide after inactivity | ai / param10 / chatbot • leaderboard / param19 / leaderboard |
| `autojoin` | Auto-join: anyone who chats enters the lobby | games / param20 / games |
| `autopindonations` | Auto-pin messages with donations | dock / param1 / dock |
| `autopinquestions` | Auto-pin messages identified as questions | dock / param1 / dock |
| `autoqueuedonations` | Auto-queue messages with donations | dock / param1 / dock |
| `autoqueuememberships` | Auto-queue YouTube membership alerts | dock / param1 / dock |
| `autoqueuequestions` | Auto-queue messages identified as questions | dock / param1 / dock |
| `autoqueuesuperchats` | Auto-queue YouTube Super Chats only | dock / param1 / dock |
| `autoscroll` | Enable auto-scrolling to the bottom by default | dock / param1 / dock |
| `autoshow` | Automatically feature new messages (no dock required) | dock / param1 / dock • overlay / param2 / overlay |
| `autoshowcontentimages` | Auto-feature messages with a content image | dock / param1 / dock |
| `autoshowdonos` | Auto-feature donations | dock / param1 / dock |
| `autoshowmembers` | Auto-feature messages from members | dock / param1 / dock |
| `autoshowqueued` | Auto-feature queued messages | dock / param1 / dock |
| `autoshowtime` | Custom auto-select show time ms / Custom auto-select show time | dock / numbersetting • dock / param1 / dock |
| `autostart` | Start listening when the page opens / Start automatically when the page loads | captions / param34 / captions • timer / param26 / timer |
| `autoyoutubememberchat` | Auto-feature YouTube monthly member chat | dock / param1 / dock |
| `avatar` | Show avatars | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `avoidcolors` | Colors to avoid (hex) | dock / textparam1 / dock • chatoverlaytemplate / textparam30 / chatoverlaytemplate (Compact Classic and Ultra) |
| `backdrop` | Background | giveaway / optionparam14 / giveaway |
| `bademotes` | Emotes to filter out. eg: 🍆💩 | emoteswall / param3, textparam3 / emoteswall |
| `badgebytitle` | Place platform badge beside alert title | multialerts / param25 / multialerts |
| `badkarma` | Filter out messages with bad karma | dock / param1 / dock |
| `baronly` | Fluid Goal Bar: only show the bar, with text inside | tipjar / param12 / tipjar |
| `bartextsize` | Fluid Goal Bar / Banner text size (px): | tipjar / optionparam12 / tipjar |
| `bedrockAccessKey` | AWS Access Key | ai / textsetting |
| `bedrockmodel` | Bedrock Model to use | ai / textsetting |
| `bedrockRegion` | AWS Region | ai / textsetting |
| `bedrockSecretKey` | AWS Secret Key | ai / textsetting |
| `beep` | Beep when there is a new message / Play alert sound | dock / param1 / dock • multialerts / param25 / multialerts • overlay / param2 / overlay |
| `beepdono` | Beep when there is a new donation | overlay / param2 / overlay |
| `beepfirsttime` | Dock beep for first-time chatters | dock / param1 / dock |
| `beeponlymod` | Beep only for moderator messages | dock / param1 / dock |
| `beepreturning` | Beep for new or returning chatters | global / setting |
| `beepvolume` | Beep volume 30% / Beep volume / Sound volume 35% / Sound volume | dock / numbersetting • dock / param1 / dock • multialerts / numbersetting25, param25 / multialerts • overlay / numbersetting2, param2 / overlay |
| `bgcolor` | Background color | scoreboard / param21, textparam21 / scoreboard |
| `bigbubbles` | Extra large bubbles | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `biggestlabel` | Biggest donation label | meta / textparam24 / meta |
| `bigtip` | Big tip threshold | chatoverlaytemplate / textparam30 / chatoverlaytemplate |
| `bitslabel` | Bits label | meta / textparam24 / meta |
| `bitssound` | Bits/Cheer sound | multialerts / textparam25 / multialerts |
| `bitsstyle` | Bits/Cheer preset | multialerts / optionparam25 / multialerts |
| `blacklist` | Replace swear words with asterisks | global / setting |
| `blacklistblockmessages` | Block messages that contain swear words | global / setting |
| `blacklistname` | Replace common bad words in user names | global / setting |
| `blacklistusers` | Hide blocked users | global / textsetting |
| `blacklistuserstoggle` | Hide blocked users | global / setting |
| `blockChannelPointRelays` | Block channel point redemptions from relays | global / setting |
| `blockedwords` | Contains text or name | dock / param1, textparam1 / dock |
| `blocklistedwords` | Block listed words | global / setting |
| `blockpremiumshorts` | Block YouTube Shorts donations and memberships | global / setting |
| `blockrelayaccountroles` | Do not relay through these SSApp account roles | global / textsetting |
| `blur` | Just blur messages from hidden sources | dock / param1 / dock |
| `board` | Board name (for separate scenes) | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `bolder` | Increase text outline by 50% | dock / param1 / dock |
| `botnamesext` | Bots | global / textsetting |
| `botreplyaccountroles` | Send bot replies through these SSApp account roles | global / textsetting |
| `botReplyMessageFull` | Trigger only if full message matches exactly | global / setting |
| `bottriggerwords` | List of words to trigger bot | ai / textsetting |
| `bottts` | Only bot marked users can have messages read | dock / param1 / dock |
| `branded` | Show channel icon | dock / param1 / dock • overlay / param2 / overlay |
| `btkeepalive` | Keep Bluetooth speaker awake with a near-silent ping | dock / param1 / dock |
| `bttv` | Add BTTV emotes (global+) | global / setting |
| `bubble` | Turn message portion into a rounded bubble | dock / param1 / dock |
| `bubbleopacity` | Bubble opacity (0-1) / Bubble opacity | dock / numbersetting • dock / param1 / dock |
| `buffer` | Smooth message buffering (prevents message floods) | dock / param1 / dock |
| `burst` | Burst count per like event: / Minimum emotes per message: | emoteswall / numbersetting3, param3 / emoteswall • reactions / numbersetting27, param27 / reactions |
| `captionninja` | Show captions from a room | captions / setting |
| `captionninjaroom` | Caption.Ninja room | captions / textsetting |
| `captionsdockonly` | Dock only, do not post to chat | captions / setting |
| `captionsgap` | Seconds between posts | captions / numbersetting |
| `captionslanguages` | Translate for a chat or dock | captions / textsetting |
| `captionstargets` | Only post to these chats | captions / textsetting |
| `capturejoinedevent` | Capture "joined" stream events | global / setting |
| `capturelikeevent` | Include individual likes in the event feed | global / setting |
| `captureliketotals` | Send platform like totals | global / setting |
| `disabletiktoklikes` | Disable TikTok like capture | global / setting |
| `cardbg` | Card background color / Card / row background | eventsdashboard / optionparam17 / eventsdashboard • multialerts / textparam25 / multialerts |
| `cardopacity` | Card background opacity (%) | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `cards` | Show each message as a card | dock / param1 / dock |
| `cardseconds` | Card duration (seconds) | chatoverlaytemplate / textparam30 / chatoverlaytemplate |
| `carryover` | Carry extra points after completion | tipjar / param12 / tipjar |
| `casttime` | Seconds per cast | games / optionparam20 / Echo Keep |
| `category` | Display Mode | leaderboard / optionparam19 / leaderboard |
| `celebration` | Celebration Effect: | tipjar / optionparam12 / tipjar |
| `censorModel` | Censor model | ai / optionsetting |
| `center` | Split mode (align overlay to center) | overlay / param2 / overlay |
| `centerorigin` | Spawn reactions from the center | reactions / param27 / reactions |
| `chartime=100` | Increase the minimum time messages auto-show for | dock / param1 / dock |
| `chatart` | Artwork (Standard, Low graphics, Still artwork, Still (low graphics)) | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `chatbotHistoryTotal` | Number of past user messages to include: | ai / numbersetting |
| `chatbotRespondToReflections` | Allow replies to host reflections | ai / setting |
| `chatbotTimestamps` | Include detailed timestamps in the chat history | ai / setting |
| `chat-click-through` | Open click-through | chatoverlaytemplate / SSApp only / saved per preset |
| `chatcolors` | Name colors (Compact Classic and Ultra) | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `chatgptApiKey` | OpenAI API Key | ai / textsetting |
| `chatgptmodel` | ChatGPT Model to use | ai / textsetting |
| `chatmode` | View & Chat-only mode. (Can't pin or feature) | dock / param1 / dock |
| `chatname` | Name color (Compact Classic and Ultra) | chatoverlaytemplate / textparam30 / chatoverlaytemplate |
| `chatonly` | Make chat input the full menu bar | dock / param1 / dock |
| `chatPageBackgrounds` | Overlay background (Default, Transparent, Custom color and opacity) per preset | chatoverlaytemplate / textsetting / `chatpagebg` |
| `chatpoints` | Count chat messages as temporary points | scoreboard / param21 / scoreboard |
| `chatspeech` | Read aloud (Compact and Vertical chat) | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `chattersonly` | Show only active chatters | hypemeter / param4 / hypemeter |
| `chatwebhookpost` | Use POST instead of GET for webhook calls | global / setting |
| `chatwebhookstrict` | Trigger only if full message matches exactly | global / setting |
| `chime` | Capture Chime chat | global / setting |
| `chroma` | Green page background / Chroma key background (hex) / Transparent background (for overlays) / Green screen background | chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / param1 / dock • games / param20 / games • overlay / param2 / overlay |
| `chroma=00ff00` | Green page background | multialerts / param25 / multialerts |
| `chroma=fff` | White page background | dock / param1 / dock |
| `chromaalpha` | Translucent page background 40% / Translucent page background | dock / numbersetting • dock / param1 / dock |
| `chromacolor` | Solid background color | dock / param1, textparam1 / dock |
| `cohostFeaturedChatControl` | Featured chat controls | ai / setting |
| `cohostObsControl` | OBS scene controls | ai / setting |
| `cohostObsScenes` | Allowed scene names (comma-separated) | ai / textsetting |
| `localApiObsScenes` | Local API OBS scenes | ai / setting |
| `localApiObsStreaming` | Local API OBS streaming | ai / setting |
| `cohostSpotifyControl` | Spotify controls | ai / setting |
| `collecttwitchpoints` | Automatically collect Twitch channel points | global / setting |
| `color` | Use source-provided username colors / Prefer platform name colors over custom name color | dock / param1 / dock • overlay / param2 / overlay |
| `colorofsource` | Set username color to match the site's branding | global / setting |
| `colorofsourcebg` | Match featured backgrounds to source colors | global / setting |
| `colorseed` | Seed value used for color assignment | global / numbersetting |
| `combineall` | Combine all sources into one global count | hypemeter / param4 / hypemeter |
| `combineyoutube` | Combine YouTube and YouTube Shorts | hypemeter / param4 / hypemeter |
| `comment_background` | Comment background color | overlay / textsetting |
| `comment_color` | Comment font color | overlay / textsetting |
| `commerce` | Show commerce/catalog updates | meta / param24 / meta |
| `compact` | Compact mode (name & message on one line) / Compact alert cards / Compact spacing / Compact mode (smaller height) / Compact layout | dock / param1 / dock • leaderboard / param19 / leaderboard • meta / param24 / meta • multialerts / param25 / multialerts • spotify / param22 / spotify |
| `completiondelay` | Completion reset delay (ms): | tipjar / optionparam12 / tipjar |
| `confetti` | Drop confetti when a name is selected | waitlist / param5 / waitlist |
| `controls` | Show control panel | tipjar / param12 / tipjar |
| `cooldown` | Cooldown between alerts ms / Cooldown between alerts | multialerts / numbersetting25, param25 / multialerts |
| `counter` | Like counter | hypemeter / optionparam4 / hypemeter |
| `counterall` | Allow viewer adds | meta / param24 / meta |
| `counters` | Counter definitions | meta / textparam24 / meta |
| `countgiftredemptions` | Count individual gift recipients too | tipjar / param12 / tipjar |
| `countlabel` | Count unit label: | tipjar / optionparam12 / tipjar |
| `css` | Custom CSS URL | flowactions / param18, textparam18 / flowactions |
| `cssb64` | Custom CSS | chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / textparam1 / dock • overlay / textparam2 / overlay • tipjar / textparam12 / tipjar |
| `currency` | Show USD conversion for all donations / Currency | chatoverlaytemplate / optionparam30 / chatoverlaytemplate • eventsdashboard / param17 / eventsdashboard |
| `crowd` | Who can join | games / optionparam20 / walking chat characters |
| `custom1_url` | Custom URL 1 | global / textsetting |
| `custom1_url_newwindow` | Custom URL 1 / New window | global / setting |
| `custom2_url` | Custom URL 2 | global / textsetting |
| `custom2_url_newwindow` | Custom URL 2 / New window | global / setting |
| `custom3_url` | Custom URL 3 | global / textsetting |
| `custom3_url_newwindow` | Custom URL 3 / New window | global / setting |
| `custom4_url` | Custom URL 4 | global / textsetting |
| `custom4_url_newwindow` | Custom URL 4 / New window | global / setting |
| `custom5_url` | Custom URL 5 | global / textsetting |
| `custom5_url_newwindow` | Custom URL 5 / New window | global / setting |
| `custom6_url` | Custom URL 6 | global / textsetting |
| `custom6_url_newwindow` | Custom URL 6 / New window | global / setting |
| `custom7_url` | Custom URL 7 | global / textsetting |
| `custom7_url_newwindow` | Custom URL 7 / New window | global / setting |
| `custom8_url` | Custom URL 8 | global / textsetting |
| `custom8_url_newwindow` | Custom URL 8 / New window | global / setting |
| `custom9_url` | Custom URL 9 | global / textsetting |
| `custom9_url_newwindow` | Custom URL 9 / New window | global / setting |
| `customAIApiKey` | Optional API Key | ai / textsetting |
| `customAIEndpoint` | Custom OpenAI-compatible endpoint | ai / textsetting |
| `customAIModel` | Model to use (server model id, not the .gguf filename) | ai / textsetting |
| `custombeep` | URL for custom beep audio file / Custom sound URL (all alerts) | dock / textparam1 / dock • multialerts / textparam25 / multialerts • overlay / textparam2 / overlay |
| `customdiscordchannel` | Discord channels to allow (all default) | global / textsetting |
| `customDonationThankYou` | Custom donation thank-you text | dock / textsetting |
| `customJsEnabled` | Enable custom JavaScript | global / setting |
| `customkickaccount` | Kick channel name to allow | global / textsetting |
| `customkickstate` | Disable Kick chat | global / setting |
| `customriversideaccount` | Riverside channel name to allow | global / textsetting |
| `customriversidestate` | Disable Riverside | global / setting |
| `customsound` | URL for custom sound audio file / Custom timer sound URL | timer / textparam26 / timer • waitlist / textparam5 / waitlist |
| `customtiktokaccount` | TikTok channel name to allow | global / textsetting |
| `customtiktokstate` | TikTok channel name to allow | global / setting |
| `customtriggers` | Accept custom score fields from Event Flow payloads | scoreboard / param21 / scoreboard |
| `customtwitchaccount` | Twitch channel name to allow | global / textsetting |
| `customTikTokFollowMessage` | TikTok follow message ({name}) | global / textsetting |
| `customTwitchFollowMessage` | Twitch follow message ({name}) | global / textsetting |
| `customTwitchResubscribedMessage` | Twitch resubscription message ({name}) | global / textsetting |
| `customtwitchstate` | Twitch channel name to allow | global / setting |
| `customTwitchSubscribedAtTierMessage` | Twitch subscription message ({name}, {tier}) | global / textsetting |
| `customTwitchSubscribedMessage` | Twitch subscription without tier ({name}) | global / textsetting |
| `customwaitlistcommand` | Enables this page | waitlist / textsetting |
| `customwaitlistmessage` | Use a custom message / title | waitlist / textsetting |
| `customwaitlistmessagetoggle` | Use a custom message / title | waitlist / setting |
| `customyoutubeaccount` | YouTube channel name to allow | global / textsetting |
| `customyoutubestate` | Disable YouTube chat | global / setting |
| `cycle` | Guests can use !cycle to change the scene in OBS* | dock / param1 / dock |
| `danger` | Danger at s / Danger at | timer / numbersetting26, param26 / timer |
| `darkmode` | Dark mode - Black page background / Dark mode / Dark mode variant / Dark mode (night island) | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • emoteswall / param3 / emoteswall • games / param20 / games • hypemeter / param4 / hypemeter • waitlist / param5 / waitlist |
| `debug` | Debug mode (console logs) | dock / param1 / dock • multialerts / param25 / multialerts • overlay / param2 / overlay |
| `deepseekApiKey` | DeepSeek API Key | ai / textsetting |
| `deepseekmodel` | DeepSeek Model to use | ai / textsetting |
| `defaultavatar` | Default avatar image URL | global / textsetting |
| `delaykick` | Delay Kick chat for moderation | global / setting |
| `delaytime` | Delay showing messages for ms / Delay showing messages for | dock / numbersetting • dock / param1 / dock |
| `delaytwitch` | Delay Twitch chat for moderation | global / setting |
| `delayyoutube` | Delay YouTube chat for moderation | global / setting |
| `deleteonlylast` | Only delete last message if unsure which to 🗑️ | dock / param1 / dock |
| `demo` | Enable demo mode (auto-messages) / Enable demo mode (auto-spammers) / Enable demo mode (auto-emojis) / Enable demo mode (auto-teams) / Enable demo mode (auto-words) / Enable demo mode (auto-chaos) / Enable demo mode (auto-colors) / Enable demo mode (auto-garden) / Enable demo mode (auto-artists) / Enable demo mode (auto-memories) / Enable demo mode (auto-beats) / Enable demo mode (auto-racers) / Enable demo mode / Enable demo builders / Enable demo painters / Enable demo hunters / Enable demo dancers / Enable demo mode (auto-chickens) | chatoverlaytemplate / param30 / chatoverlaytemplate • games / param20 / games |
| `denseparticles` | Dense particle mode | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `detailscale` | Detail text size 1.00x / Detail text size | multialerts / numbersetting25, param25 / multialerts |
| `detweet` | Use Twitter branding instead of X | global / setting |
| `dice` | Respond with a random dice roll on !dice | global / setting |
| `direction` | Direction | reactions / optionparam27 / reactions |
| `disableAutoLiveYoutube` | Do not auto-select Live Chat in YouTube Popout | global / setting |
| `disablebits` | Skip bits/cheer alerts | multialerts / param25 / multialerts |
| `disableDB` | Disable the local message database | global / setting |
| `disabledonos` | Skip donation alerts | multialerts / param25 / multialerts |
| `disablefollows` | Skip follow alerts | multialerts / param25 / multialerts |
| `disablehost` | Disable the host chat and block functions | global / setting |
| `disableraids` | Skip raid/host alerts | multialerts / param25 / multialerts |
| `disableRelayThrottle` | Disable relay message throttling | global / setting |
| `disablesubs` | Skip subscription/member alerts | multialerts / param25 / multialerts |
| `disabletiktokpoke` | Disable TikTok keep-alive | global / setting |
| `disabletimeout` | Keep featured message until cleared | dock / param1 / dock |
| `disableYoutubeAutoScroll` | Disable YouTube Popout auto-scroll keeper | global / setting |
| `discord` | Capture Discord chat | global / setting |
| `discord_channelid` | Discord channel ID | global / textsetting |
| `discord_serverid` | Discord server ID | global / textsetting |
| `discordmemberships` | Treat Discord roles as memberships | global / setting |
| `display` | Display style | ticker / optionparam6 / ticker |
| `dissolve` | Stream events fade up and away after 3s | dock / param1 / dock |
| `donationhighlightcolor` | Donation highlight color | dock / textparam1 / dock |
| `donationpoints` | Donation points per USD: / Count donation amounts as temporary points | scoreboard / param21 / scoreboard • tipjar / optionparam12 / tipjar |
| `donationpriority` | Prioritize donors (show donors first) | credits / param13 / credits |
| `donationright` | Align donations to the right-side | dock / param1 / dock |
| `donations` | Include donations in rankings | leaderboard / param19 / leaderboard |
| `donationsonly` | Only show donations (hide other events) | eventsdashboard / param17 / eventsdashboard |
| `donosonly` | Only show if includes a donation | overlay / param2 / overlay |
| `donosound` | Donation sound | multialerts / textparam25 / multialerts |
| `donostyle` | Donation preset | multialerts / optionparam25 / multialerts |
| `drawmode` | Configure as winner-draw mode instead of queue / Show draw results | waitlist / setting • waitlist / param5 / waitlist |
| `dropdown` | Messages drop down (reversed order) | dock / param1 / dock |
| `dropitem` | Falling item | tipjar / optionparam12 / tipjar |
| `duration` | Default media duration (ms) / Duration x / Cross time (seconds) / Default time s / Default time | chatoverlaytemplate / textparam30 / chatoverlaytemplate • credits / numbersetting13, param13 / credits • flowactions / numbersetting18, param18 / flowactions • timer / numbersetting26, param26 / timer |
| `dynamictiming` | Skip auto-message if chat is too quiet | global / setting |
| `edgerate` | Speed | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `effect{n}enabled` |  | multialerts / optionparam25 / multialerts |
| `effect{n}max` | No upper limit | multialerts / textparam25 / multialerts |
| `effect{n}media` | Direct GIF/image/video URL (not a Giphy page link) | multialerts / textparam25 / multialerts |
| `effect{n}min` | Any amount | multialerts / textparam25 / multialerts |
| `effect{n}sound` | Sound URL (.mp3, .ogg, .wav) | multialerts / textparam25 / multialerts |
| `effect{n}type` |  | multialerts / optionparam25 / multialerts |
| `elevenlabskey` | ElevenLabs API Key | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `elevenlabsmodel` |  | ai / optionparam10, param10 / chatbot • dock / optionparam1, param1 / dock • flowactions / optionparam18, param18 / flowactions • overlay / optionparam2, param2 / overlay |
| `elevenlatency` | ElevenLabs Latency Optimization | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `elevenrate` | Speaking Rate | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `elevensimilarity` | Similarity Boost | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `elevenspeakerboost` | Use Speaker Boost | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions |
| `elevenstability` | Stability | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `elevenstyle` | Style | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `emoji` | Make emojis larger | dock / param1 / dock |
| `emoteonlymode` | Keep only emotes; discard empty results | global / setting |
| `emptytext` | Empty scoreboard message | scoreboard / textparam21 / scoreboard |
| `enableCustomGifCommands` | Enable Custom GIF Commands | custom-gif-commands / setting |
| `enableLeaderboardCommand` | Enable !leaderboard command | global / setting |
| `enablePointsCommand` | Enable !points command | global / setting |
| `enablePointsSystem` | Enable loyalty points system | global / setting |
| `enableRewardsCommand` | Enable !rewards command | global / setting |
| `endmessage` | Custom end message | credits / textparam13 / credits |
| `engagementWindow` | Engagement window (minutes) | global / numbersetting |
| `espeakpitch` | Pitch | chatoverlaytemplate / textparam30 / chatoverlaytemplate |
| `espeakspeed` | Speaking rate / Speech rate | ai / numbersetting10, param10 / chatbot • chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `espeakvoice` | Voice to use: / Voice | ai / optionparam10 / chatbot • chatoverlaytemplate / optionparam30 / chatoverlaytemplate • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `eventduration` | Remove events after (seconds) | eventsdashboard / optionparam17 / eventsdashboard |
| `eventsSources` | youtube,twitch,tiktok,etc | eventsdashboard / textsetting |
| `exactblockedmessages` | Exact message | dock / param1, textparam1 / dock |
| `exclude=kick` | Hide messages from Kick | dock / param1 / dock |
| `exclude=kofi` | Hide messages from Kofi | dock / param1 / dock |
| `exclude=youtube` | Hide messages from YouTube | dock / param1 / dock |
| `excludeAlertsDock` | Exclude alert events from dock | multialerts / setting |
| `excludefiltered` | Exclude filtered messages from auto-selecting | dock / param1 / dock |
| `excludegiftpurchase` | Exclude YouTube gifted memberships | tipjar / param12 / tipjar |
| `excludejewels` | Exclude YouTube Jewels | tipjar / param12 / tipjar |
| `excludesubgifts` | Exclude gifted subs | tipjar / param12 / tipjar |
| `excludeReplyingTo` | Exclude 'Replying to @user' from replies | global / setting |
| `exit` | Exit Animation: | overlay / optionparam2 / overlay |
| `exitmotion` | Exit animation | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `facebook_username` | Facebook | global / textsetting |
| `fade` | Fade in/out instead | overlay / param2 / overlay |
| `fadedtop` | Fade out the top of the overlay | dock / param1 / dock |
| `fadein` | Messages fade in | dock / param1 / dock |
| `fadeout` | Messages fade out when hiding | dock / param1 / dock |
| `faces=off` | Hide profile pictures | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `fadezone` | Top fade height (px) | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `fallbackimg` | Use a custom fallback avatar when none is provided / Custom fallback avatar image URL | overlay / param2, textparam2 / overlay |
| `fastype` | Fast typing mode | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `featuredmode` | Only receive featured messages from another dock | dock / param1 / dock |
| `featuredOverlayStyle` | Preset Style: | overlay / optionsetting |
| `ffz` | Add FFZ emotes (global+) | global / setting |
| `fillend` | Fill end color (full): | tipjar / optionparam12 / tipjar |
| `fillmode` | Fill behavior: | tipjar / optionparam12 / tipjar |
| `fillstart` | Fill start color (empty/low): | tipjar / optionparam12 / tipjar |
| `filtercommands` | Filter out messages starting with: ! | global / setting |
| `filtercommandscustomtoggle` | Custom filter out list of start words | global / setting |
| `filtercommandscustomwords` | Custom filter out list of start words | global / textsetting |
| `filterevents` | Hide specific events / Hide exact event names (comma-separated) | dock / textparam1 / dock • eventsdashboard / optionparam17 / eventsdashboard • global / textsetting • overlay / textparam2 / overlay |
| `filtereventstoggle` | Hide specific events | global / setting |
| `filterfeaturedusers` | Allowed featured users (filter only; does not auto-feature) | overlay / textparam2 / overlay |
| `firstnames` | Use first names only | dock / param1 / dock • overlay / param2 / overlay |
| `firstsourceonly` | Show only your first reply across chats | global / setting |
| `firsttimehighlightcolor` | First-time chatter highlight color | dock / textparam1 / dock |
| `firsttimerbadge` | Mark first-time chatters with a custom badge | global / setting |
| `firsttimers` | First-time chatter detection | global / setting |
| `fishendpoint` | Bridge URL (required for OBS / browsers) | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `fishkey` | API Key / Bridge Token | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `fishmodel` | Model | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `fishspeed` | Use custom Fish Audio speaking rate / Speaking rate | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `fixed` | Messages overlap on another | dock / param1 / dock |
| `flat` | Flat cards (solid fills, no blur/glow) | multialerts / param25 / multialerts |
| `flipYoutube` | Flip the YouTube watch page layout | global / setting |
| `floatup` | Emotes float up, rather than bounce around | emoteswall / param3 / emoteswall |
| `followergoal` | Follower goal (count new followers/subscribers) | tipjar / param12 / tipjar |
| `followertts` | Only confirmed followers | dock / param1 / dock |
| `followpoints` | Follow/subscribe points: | tipjar / optionparam12 / tipjar |
| `followsound` | Follow sound | multialerts / textparam25 / multialerts |
| `giftsubsound` | Gifted subscription sound | multialerts / textparam25 / multialerts |
| `newsubsound` | New subscriber sound | multialerts / textparam25 / multialerts |
| `paidgiftsound` | Paid gift sound | multialerts / textparam25 / multialerts |
| `purchasesound` | Purchase sound | multialerts / textparam25 / multialerts |
| `raidonlysound` | Incoming raid sound | multialerts / textparam25 / multialerts |
| `resubsound` | Returning member sound | multialerts / textparam25 / multialerts |
| `superchatsound` | Super Chat sound | multialerts / textparam25 / multialerts |
| `superstickersound` | Super Sticker sound | multialerts / textparam25 / multialerts |
| `waitforsound` | Read after sound | multialerts / param25 / multialerts |
| `purchasestyle` | Purchase preset (Test Alert Overlay includes Purchase) | multialerts / optionparam25 / multialerts |
| `followstyle` | Follow preset (Use Follow preset for all copies it to every alert type) | multialerts / optionparam25 / multialerts |
| `font` | Font family / Font size / Font size (px) | chatoverlaytemplate / textparam30 / chatoverlaytemplate • credits / optionparam13 / credits • dock / optionparam1 / dock • eventsdashboard / optionparam17 / eventsdashboard • hypemeter / optionparam4 / hypemeter • overlay / optionparam2 / overlay • scoreboard / optionparam21 / scoreboard • ticker / optionparam6 / ticker • waitlist / optionparam5 / waitlist • wordcloud / optionparam7 / wordcloud |
| `fontcolor` | Message font color | dock / textparam1 / dock |
| `fontfamily` | Font family / Installed font name | captions / optionparam35 / captionsoverlay • chatoverlaytemplate / optionparam30, textparam30 / chatoverlaytemplate • giveaway / optionparam14 / giveaway • leaderboard / optionparam19 / leaderboard • multialerts / optionparam25 / multialerts |
| `fontfit` | Reduce font-size if message gets too long | overlay / param2 / overlay |
| `fontsize` | Font size / Font size (px) / Text size / Text size (px) | captions / optionparam35 / captionsoverlay • eventsdashboard / optionparam17 / eventsdashboard • giveaway / textparam14 / giveaway • leaderboard / textparam19 / leaderboard |
| `fontweight` | Message font weight | dock / textparam1 / dock |
| `forwardcommands2kick` | Forward chat !commands to Kick | global / setting |
| `forwardcommands2twitch` | Forward chat !commands to Twitch | global / setting |
| `forwardcommands2youtube` | Forward chat !commands to YouTube | global / setting |
| `fullmessage` | Don't truncate long messages | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `gaming` | Enhanced gaming mode | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `gap` | Space between alerts (px) / Space between events (px) / Extra padding per item px | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts • ticker / numbersetting6, param6 / ticker |
| `geminiApiKey` | Google API Key | ai / textsetting |
| `geminikey` | Gemini API Key | dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam10 / chatbot • overlay / textparam2 / overlay |
| `geminilang` | Language | dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam10 / chatbot • overlay / optionparam2 / overlay |
| `geminimodel` | Model / Model ID | ai / textsetting • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam10 / chatbot • overlay / optionparam2 / overlay |
| `geministyle` | Style instructions | dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam10 / chatbot • overlay / textparam2 / overlay |
| `giftburst` | Gift subs per highlight | chatoverlaytemplate / textparam30 / chatoverlaytemplate |
| `giftedsubsonly` | Only show gift subs | eventsdashboard / param17 / eventsdashboard |
| `giftpoints` | Gifted sub/member points: | tipjar / optionparam12 / tipjar |
| `giphy` | Include a GIF when !giphy is used | global / setting |
| `giphy2` | Include a GIF when #keyword (GIF) or ##keyword (sticker) is used | global / setting |
| `giphyKey` | Giphy API key here if wanting Giphy support | global / textsetting |
| `giveaway` | Giveaway ID | giveaway / textparam14 / giveaway |
| `giveawayAnnounce` | Announce in chat | giveaway / setting |
| `giveawayAnswer` | Correct answer | giveaway / textsetting |
| `giveawayBonus` | Bonus points added to the pot | giveaway / numbersetting |
| `giveawayCost` | Points per ticket (0 = free) | giveaway / numbersetting |
| `giveawayDuration` | Auto-draw after (seconds) | giveaway / numbersetting |
| `giveawayKeyword` | Entry keyword | giveaway / textsetting |
| `giveawayKind` | Round type, including [Guess My Number](../../giveaway-points-guide.html#choose-your-number) | giveaway / optionsetting |
| `giveaway-compare` | [Compare giveaways](../../giveaway-gallery.html) | giveaway / Round type |
| `giveaway-preview` | Play demo | giveaway / Round type |
| `giveaway-style-preview` | Preview display | giveaway / Presentation |
| `giveaway-styles` | [Browse styles](../../giveaway-gallery.html#styles) | giveaway / Presentation |
| `giveaway-style-sample` | Preview selected style | giveaway / Presentation / Illustrated |
| `giveaway-secret` | Your secret number (1-100) | giveaway / Guess My Number, current round only |
| `giveaway-guess-announce` | Announce in chat | giveaway / Guess My Number only |
| `giveawayLanes` | Racers (2 to 8) | giveaway / numbersetting |
| `giveawayLimit` | Tickets per viewer, maximum | giveaway / numbersetting |
| `giveawayLoop` | Start the next round automatically | giveaway / setting |
| `giveawayMatch` | Match messages | giveaway / optionsetting |
| `giveawayMaxBet` | Biggest bet (points) | giveaway / numbersetting |
| `giveawayMembersOnly` | Only members can enter | giveaway / setting |
| `giveawayOptions` | Answers, separated by commas | giveaway / textsetting |
| `giveawayPrediction` | Question | giveaway / textsetting |
| `giveawayPrize` | Point prize per winner (0 = none) | giveaway / numbersetting |
| `giveawayQuestion` | Question | giveaway / textsetting |
| `giveawayRepeatWinners` | Allow repeat winners | giveaway / setting |
| `giveawayRtp` | Paid back to players (%) | giveaway / numbersetting |
| `giveawayWinners` | Number of prizes | giveaway / numbersetting |
| `glowcolor` | Glow color | dock / textparam1 / dock |
| `glowwidth` | Glow size / softness (px, default 10) | dock / textparam1 / dock |
| `goal` | Goal target: | tipjar / optionparam12 / tipjar |
| `goalend` | End date (YYYY-MM-DD) | tipjar / optionparam12 / tipjar |
| `goalmetric` | Goal measures: | tipjar / optionparam12 / tipjar |
| `goalreset` | Reset goal | tipjar / optionparam12 / tipjar |
| `goalrewards` | Named rewards | tipjar / optionparam12 / tipjar |
| `goodwordslist` | Allow only approved words | global / setting |
| `googleaudioprofile` | Audio Profile | ai / optionparam10, param10 / chatbot • dock / optionparam1, param1 / dock |
| `googlefont` | Specify a Google Font name | credits / textparam13 / credits • dock / textparam1 / dock • eventsdashboard / textparam17 / eventsdashboard • hypemeter / textparam4 / hypemeter • overlay / textparam2 / overlay • scoreboard / textparam21 / scoreboard • ticker / textparam6 / ticker • waitlist / textparam5 / waitlist • wordcloud / textparam7 / wordcloud |
| `googlelang` |  | ai / optionparam10, param10 / chatbot • dock / optionparam1, param1 / dock • flowactions / optionparam18, param18 / flowactions |
| `googlepitch` | Pitch (semitones) | ai / numbersetting10, param10 / chatbot • dock / numbersetting, param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `googlerate` | Speaking rate | ai / numbersetting • ai / param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `groqApiKey` | Groq API Key | ai / textsetting |
| `groqmodel` | Groq Model to use | ai / textsetting |
| `h2r` | Send all to H2R server | global / setting |
| `h2rserver` | Send all to H2R server | global / textsetting |
| `headlinescale` | Headline size 1.00x / Headline size | multialerts / numbersetting25, param25 / multialerts |
| `helpermode` | View, Pin, and Queue. (Can't chat or feature) | dock / param1 / dock |
| `hideactivity` | Hide joins, likes, shares and watch streaks | eventsdashboard / param17 / eventsdashboard |
| `hideads` | Hide ad notices | eventsdashboard / param17 / eventsdashboard |
| `hideaftertts` | Hide after TTS finishes | ai / param10 / chatbot |
| `hidealbum` | Hide album title | spotify / param22 / spotify |
| `hidealertevents` | Hide alert events (follows, subs, donations, bits, raids) | dock / param1 / dock |
| `hideallcaps` | Filter ALL CAPS messages | dock / param1 / dock |
| `hideallevents` | Hide all stream events | dock / param1 / dock |
| `hideallreplies` | Do not capture / show any of your replies | global / setting |
| `hideamount` | Hide amount / value pills | multialerts / param25 / multialerts |
| `hideamounts` | Hide amount badges and USD conversions | eventsdashboard / param17 / eventsdashboard |
| `hideart` | Hide album art | spotify / param22 / spotify |
| `hideauctionextras` | Hide auction extra fields (seller/category/shipping/tags/action/source) | meta / param24 / meta |
| `hideavatar` | Hide avatars / Hide user avatars | multialerts / param25 / multialerts • scoreboard / param21 / scoreboard |
| `hideavatars` | Hide avatars | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `hidebadges` | Hide chat badges | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `hidebotnames` | Delete names for bots | dock / param1 / dock |
| `hidebotnamesext` | Hide bot names | global / setting |
| `hidebots` | Filter out messages for listed bots / Hide emotes from bots / Hide bot messages (dock still shows them) / Hide bots | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • emoteswall / param3 / emoteswall |
| `hidebotsext` | Hide bot messages | global / setting |
| `hidecategories` | Hide category headers (Donors, Chatters, etc.) | credits / param13 / credits |
| `hidecategorytag` | Hide category tag | eventsdashboard / param17 / eventsdashboard |
| `hidecertainbadges` | Remove commonly unwanted badges | global / setting |
| `hidecommands` | Hide messages that start with: ! / Hide commands | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock |
| `hidecommerceextras` | Hide commerce extra fields (navigation/live/upcoming breakdowns) | meta / param24 / meta |
| `hidecompletions` | Hide completion count | tipjar / param12 / tipjar |
| `hidecontentimg` | Hide attachment and Super Sticker images | eventsdashboard / param17 / eventsdashboard |
| `hidecurrency` | Hide dollar signs | tipjar / param12 / tipjar |
| `hidedebugmeta` | Hide technical/debug fields (index/profile/url/source-mode/image) | meta / param24 / meta |
| `hidedelay` | Inactivity delay (seconds) | leaderboard / optionparam19 / leaderboard |
| `hidedevice` | Hide device details | spotify / param22 / spotify |
| `hidedonations` | Hide messages with donations | overlay / param2 / overlay |
| `hidedupes` | Filter out duplicate emotes per message | emoteswall / param3 / emoteswall |
| `hideempty` | Hide the waiting message when empty / Hide when empty | eventsdashboard / param17 / eventsdashboard • leaderboard / param19 / leaderboard |
| `hideeventlabels` | Hide event labels on rows | eventsdashboard / param17 / eventsdashboard |
| `hideevents` | Hide all stream events / Hide stream events (follows, likes, subs) | global / setting • overlay / param2 / overlay |
| `hideeventsfrom` | Hide events from | dock / textparam1 / dock |
| `hideExternalGifUrl` | Hide the GIF link after the image loads | global / setting |
| `hidefields` | Hide fields by keyword (comma-separated) | meta / textparam24 / meta |
| `hidefollows` | Hide follows / free YouTube subscriptions / Hide follows | chatoverlaytemplate / param30 / chatoverlaytemplate • eventsdashboard / param17 / eventsdashboard |
| `hidegiftmemberships` | Hide gifted subscriptions / memberships | eventsdashboard / param17 / eventsdashboard |
| `hidegifts` | Hide virtual / wishlist gifts and contributions | eventsdashboard / param17 / eventsdashboard |
| `hidegiphytrigger` | Hide the GIF trigger word or sentence | global / setting |
| `hidehostnames` | Delete names for hosts | dock / param1 / dock |
| `hidehosts` | Filter out messages for listed hosts | dock / param1 / dock |
| `hidehostsext` | Hide host messages | global / setting |
| `hidehypetrain` | Hide Hype Trains | eventsdashboard / param17 / eventsdashboard |
| `hidemedia` | Hide GIF / media attachments | multialerts / param25 / multialerts |
| `hidememberships` | Hide subscriptions, memberships and milestones | eventsdashboard / param17 / eventsdashboard |
| `hidemenu` | Hide menu bar | dock / param1 / dock |
| `hidemessage` | Hide message text / Hide message / summary text | eventsdashboard / param17 / eventsdashboard • multialerts / param25 / multialerts |
| `hidemeta` | Hide metadata details under messages | eventsdashboard / param17 / eventsdashboard |
| `hidemodsext` | Hide moderator messages | global / setting |
| `hidenames` | Delete names entirely / Hide names | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • overlay / param2 / overlay |
| `hidenosong` | Hide when no song is playing | spotify / param22 / spotify |
| `hidenumbers` | Hide messages that are numbers only | dock / param1 / dock |
| `hideoffline` | Hide when no song is active | spotify / param22 / spotify |
| `hideother` | Hide other / unclassified notices | eventsdashboard / param17 / eventsdashboard |
| `hidepaid` | Hide tips, Super Chats, Super Stickers and cheers | eventsdashboard / param17 / eventsdashboard |
| `hidePaidPromotion` | Hide YouTube "Paid Promotion" banners | global / setting |
| `hidepaused` | Hide when paused | spotify / param22 / spotify |
| `hidepercent` | Hide percentage | tipjar / param12 / tipjar |
| `hideplatform` | Hide platform icons | scoreboard / param21 / scoreboard |
| `hideplatformicons` | Hide platform icons on rows | eventsdashboard / param17 / eventsdashboard |
| `hidepoints` | Hide points values | scoreboard / param21 / scoreboard |
| `hideprogress` | Hide progress bar | multialerts / param25 / multialerts • spotify / param22 / spotify |
| `hidepurchases` | Hide purchases | eventsdashboard / param17 / eventsdashboard |
| `hidequestions` | Hide messages marked as questions | dock / param1 / dock |
| `hideraids` | Hide raids / YouTube redirects / Hide raid pills | chatoverlaytemplate / param30 / chatoverlaytemplate • eventsdashboard / param17 / eventsdashboard |
| `hiderank` | Hide rank numbers | scoreboard / param21 / scoreboard |
| `hidereason` | Hide update reason | scoreboard / param21 / scoreboard |
| `hidereplies` | Exclude message @replies emojies | emoteswall / param3 / emoteswall |
| `hiderewards` | Hide channel point redemptions | eventsdashboard / param17 / eventsdashboard |
| `hidescrollbar` | Hide scrollbar | dock / param1 / dock |
| `hideshadow` | No alternating background shading | dock / param1 / dock |
| `hideshortmessages` | Hide basic messages shorter than chars / Hide basic messages shorter than | dock / numbersetting • dock / param1 / dock |
| `hidesource` | Hide source icon (e.g, ) / Hide source badges / Hide platform icon | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • multialerts / param25 / multialerts |
| `hidesourceids` | Exclude channel/source match(es) | multialerts / textparam25 / multialerts |
| `hidesources` | Exclude platform(s) | multialerts / textparam25 / multialerts |
| `hidestatus` | Hide count updates and stream status rows / Hide status badge | eventsdashboard / param17 / eventsdashboard • spotify / param22 / spotify |
| `hidesubtitle` | Hide subtitle row | multialerts / param25 / multialerts |
| `hidetitle` | Hide alert title / Hide overlay title / Hide title | hypemeter / param4 / hypemeter • meta / param24 / meta • multialerts / param25 / multialerts • tipjar / param12 / tipjar • waitlist / param5 / waitlist |
| `hidetwitch` | Hide Twitch messages (other sources allowed) | dock / param1 / dock • overlay / param2 / overlay |
| `hideunknownavatar` | Hide unknown avatar placeholder image | dock / param1 / dock |
| `hideViewerCountSources` | Hide viewer counts from these sources | dock / textsetting |
| `hideviewereye` | Hide eye icon | hypemeter / param4 / hypemeter |
| `hideviewerplatforms` | Hide per-platform viewer rows (keep total only) | meta / param24 / meta |
| `hideyourlinks` | Blur full URLs | global / setting |
| `highlightchanges` | Highlight score changes | scoreboard / param21 / scoreboard |
| `highlightHostMentions` | Mark @host messages as trivial events | global / setting |
| `highlightvalue` | Highlight high-value donations | eventsdashboard / param17 / eventsdashboard |
| `highlightword` | Mark as trivial event if body contains | global / textsetting |
| `history` | Enable history browsing (scroll up to load older messages) | dock / param1 / dock |
| `historyhours` | Keep saved history for (hours) | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `horizontal` | Horizontal scrolling messages | dock / param1 / dock |
| `horizontalreverse` | Horizontal ticker slides left-to-right | dock / param1 / dock |
| `hostedLLMEndpoint` | Hosted LLM endpoint override | ai / textsetting |
| `hostedLLMModel` | Hosted LLM model override | ai / textsetting |
| `hostedLLMToken` | Hosted LLM token override | ai / textsetting |
| `hostFirstSimilarOnly` | Hide duplicate messages from 'hosts' | global / setting |
| `hostnamesext` | Hosts | global / textsetting |
| `hosttts` | Only hosts can have messages read | dock / param1 / dock |
| `hype` | Show Hype Train progress bar / Count memberships, subscriptions, and donations as points | meta / param24 / meta • tipjar / param12 / tipjar |
| `hypehighlights` | Hype Train | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `hypemode` | Track active chatters | hypemeter / setting |
| `hypesound` | Hype train sound | multialerts / textparam25 / multialerts |
| `hypestyle` | Hype train preset | multialerts / optionparam25 / multialerts |
| `hypetrain` | Show hype train level alerts (Twitch) | multialerts / param25 / multialerts |
| `idle` | Leave after (minutes) | games / optionparam20 / walking chat characters |
| `identifyQuestions` | Identify questions in chat messages | global / setting |
| `ignorealternatives` | Filter out 3rd-party relayed messages | global / setting |
| `ignorepartibacklog` | Skip existing Parti messages | global / setting |
| `includeBotResponses` | Include bot's replies with user's chat history | ai / setting |
| `includemessage` | Show join message next to each entry | waitlist / param5 / waitlist |
| `includeprivate` | Include private messages | dock / param1 / dock |
| `includeweekly` | Include weekly stats (default: daily only) | leaderboard / param19 / leaderboard |
| `inline` | Inline name and message (keep normal spacing) | dock / param1 / dock |
| `instagram` | Capture Instagram non-live comment | global / setting |
| `instagramlive_username` | Instagram Live | global / textsetting |
| `intensegfx` | Intense glitch effects mode | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `jarimage` | Custom Jar Image URL: | tipjar / optionparam12 / tipjar |
| `jarlabel` | Jar label | tipjar / optionparam12 / tipjar |
| `jointime` | Join time (seconds) | games / optionparam20 / games |
| `joke` | Tell joke on !joke message | global / setting |
| `joystick_username` | Joystick Bot WebSocket | global / textsetting |
| `jsb64` | Custom Javascript | dock / textparam1 / dock |
| `jumbo` | Emote-only messages | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `kaletinyvoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kalevoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `keep` | Keep alerts until replaced (stack only) | multialerts / param25 / multialerts |
| `kick_username` | Kick | global / textsetting |
| `kickchatroomscout` | Scout Kick chatroom IDs (experimental) | global / setting |
| `kittenminivoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kittenmodel` | Model | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kittenpicovoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kittenplayback` | Playback | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kittenspeed` | Speaking rate | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `kittenvoice` | Voice to use: | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kokorodevice` | Processor | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kokorodtype` | Model quality | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kokoroplayback` | Playback | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kokororuntime` | Processing | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `kokorospeed` | Speaking rate | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `label` | Left label text / Timer label | chatoverlaytemplate / textparam30 / chatoverlaytemplate • timer / textparam26 / timer |
| `lanes` | Vertical lanes | chatoverlaytemplate / textparam30 / chatoverlaytemplate |
| `melovoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `reeltime` | Seconds to reel in | games / optionparam20 / Lantern Lake |
| `diglayers` | Layers per column | games / optionparam20 / Fossil Club |
| `snaptime` | Seconds per photo | games / optionparam20 / Shutter Safari |
| `lanevote` | Seconds per vote | games / optionparam20 / Turbo Bluff |
| `lang` | Select the system TTS language / Select the default text to speech language / Subtitle language / Spoken language / System voice | ai / optionparam10, param10 / chatbot • captions / optionparam34 / captions • captions / optionparam35 / captionsoverlay • chatoverlaytemplate / optionparam30 / chatoverlaytemplate • dock / optionparam1, param1 / dock • flowactions / optionparam18, param18 / flowactions • overlay / optionparam2, param2 / overlay |
| `lanonly` | P2P connections via LAN only | dock / param1 / dock • global / setting • overlay / param2 / overlay |
| `largeavatar` | Large avatar profile pic on left side | dock / param1 / dock |
| `largechannelicon` | Use a larger channel icon | dock / param1 / dock • overlay / param2 / overlay |
| `largecontent` | Make content-images larger (giphy,etc) / Content image size | dock / numbersetting • dock / param1 / dock |
| `latency` | ElevenLabs Latency Optimization | overlay / numbersetting2, param2 / overlay |
| `layout` | Layout / Layout style / Layout Style | eventsdashboard / optionparam17 / eventsdashboard • leaderboard / optionparam19 / leaderboard • meta / optionparam24 / meta • multialerts / optionparam25 / multialerts • reactions / optionparam27, param27 / reactions • scoreboard / optionparam21 / scoreboard |
| `legacyiframe` | Use legacy iframe transport | global / setting |
| `levelsize` | Recurring goal increment: | tipjar / optionparam12 / tipjar |
| `light` | Light mode | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `lightencolorname` | Lighten and desaturate name colors | global / setting |
| `lightmode` | Light mode - White page background / Use light theme instead of dark / Light mode / Light mode - Black text, white outline | dock / param1 / dock • emoteswall / param3 / emoteswall • eventsdashboard / param17 / eventsdashboard • hypemeter / param4 / hypemeter • waitlist / param5 / waitlist |
| `likealerts` | Like alerts | multialerts / param25 / multialerts |
| `likesound` | Like sound | multialerts / textparam25 / multialerts |
| `likestyle` | Like preset / Like style | multialerts / optionparam25 / multialerts • reactions / optionparam27 / reactions |
| `listedwordaction` | On match (hide, mute, or ban) | global / optionsetting |
| `listedwordduration` | Mute duration (seconds) | global / numbersetting |
| `listedwords` | Words and phrases | global / textsetting |
| `listedwordspellings` | Match disguised spellings | global / setting |
| `listedwordsplit` | Match across messages | global / setting |
| `limit` | Limit total messages to / Message limit / Visible alerts / Maximum visible reactions: / Limit emotes shown: | chatoverlaytemplate / optionparam30, textparam30 / chatoverlaytemplate • dock / numbersetting • dock / param1 / dock • emoteswall / numbersetting3, param3 / emoteswall • multialerts / optionparam25 / multialerts • overlay / optionparam2 / overlay • reactions / numbersetting27, param27 / reactions |
| `limitbadges` | Badge limit (Compact Classic and Ultra) | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `limitbadges=2` | Show just the first 2 badges | dock / param1 / dock |
| `limitcharacters` | Max length of dock/relayed chat | global / numbersetting |
| `limitcharactersstate` |  | global / setting |
| `limitedtwitchmemberchat` | Only mark Twitch sub alerts as memberships | global / setting |
| `limitedyoutubememberchat` | Only mark YouTube milestones as memberships | global / setting |
| `lines` | Lines shown | captions / optionparam35 / captionsoverlay |
| `lineup` | Stream pack | games / game-stream-pack / Game Rotation |
| `llmsummary` | Include chat summaries to chat bot | ai / setting |
| `loadlast` | Load last ~30-msgs from the database on load | dock / param1 / dock |
| `lobby` | Host Starts | games / param20 / games |
| `lobbytime=30` | Increase lobby wait time to 30s | games / param20 / games |
| `localgemmahost` | Self-hosted browser model asset origin | ai / textsetting |
| `localgemmamodel` | Local Gemma model id / folder override | ai / textsetting |
| `localqwenmodel` | Local Qwen model id / folder override | ai / textsetting |
| `localTranslateSourceLanguage` | Incoming source language | ai / textsetting |
| `loop` | Loop credits continuously | credits / param13 / credits |
| `loudbeep` | Louder built-in beep | dock / param1 / dock |
| `manualscroll` | Manual scroll mode (disable auto-scroll unless Force Scroll is enabled) | dock / param1 / dock |
| `mapautofit` | Auto-fit map to votes (zoom when markers appear) | map / param23 / map |
| `mapcolorintensity` | Red color intensity (more votes = darker red) | map / param23 / map |
| `mapEnabled` | Enable Map | map / setting / map |
| `maphidenumbers` | Hide vote count numbers (show dots only) | map / param23 / map |
| `mapopacity` | Base map visibility: | map / optionparam23 / map |
| `mapscale` | HUD Scale: | map / optionparam23 / map |
| `mapspam` | Allow multiple votes per user | map / param23 / map |
| `mapstyle` | Map Style/Theme: | map / optionparam23 / map |
| `maptype` | Map Type: | map / optionparam23 / map |
| `maxentries` | Maximum entries to show | leaderboard / numbersetting19, param19 / leaderboard |
| `maxevents` | Maximum events to display: | eventsdashboard / numbersetting17, param17 / eventsdashboard |
| `maxplayers` | Player limit | games / optionparam20 / games |
| `maxtime` | Maximum length-based time ms / Maximum length-based time | ai / numbersetting10, param10 / chatbot |
| `maxusers` | Maximum users to display | scoreboard / numbersetting21 / scoreboard |
| `mediascale` | Gift / media size 1.00x / Gift / media size | multialerts / numbersetting25, param25 / multialerts |
| `meet` | Capture Google Meet chat | global / setting |
| `memberchatonly` | Filter out messages from non-members | global / setting |
| `memberhighlightcolor` | Member highlight color | dock / textparam1 / dock |
| `memberLLMonly` | Reply to members only | ai / setting |
| `membersonly` | Only show emojis from members (paid subs) | emoteswall / param3 / emoteswall |
| `membertts` | Only members can have messages read | dock / param1 / dock |
| `mesmvoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `messagesize` | Message text scale | waitlist / optionparam5 / waitlist |
| `midi` | Enable MIDI hotkeys | global / setting |
| `midiOutputChannel` |  | global / optionsetting |
| `midiOutputDevice` |  | global / optionsetting |
| `mindonation` | Minimum donation / bits value (USD) | multialerts / textparam25 / multialerts |
| `minlikes` | Minimum likes per combo | reactions / numbersetting27, param27 / reactions |
| `minpoints` | Minimum points threshold | scoreboard / textparam21 / scoreboard |
| `mintime` | Minimum length-based time ms / Minimum length-based time | ai / numbersetting10, param10 / chatbot |
| `minvalue=5` | Hide donations under $5 | eventsdashboard / param17 / eventsdashboard |
| `mode` | Timer mode | timer / optionparam26 / timer |
| `modLLMonly` | Will respond to Moderators only | ai / setting |
| `modnamesext` | Moderators | global / textsetting |
| `modtts` | Only specific mods can have messages read | dock / param1 / dock |
| `monoicons` | Grayscale icons and badges (Compact Classic and Ultra) | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `motion` | Entry animation | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `multi-alert-packs` | [Choose alert pack](../../alert-effects.html#packs) | multialerts / button / stickers, custom media, gifts, donation choices and shared sets (`alertpack`, textparam25), `beep` and `beepvolume` |
| `sticker-alert-packs` | [Animated alert packs](../../sticker-gallery.html#setup) | global / Points System / Sticker rewards / pack toggles and prices in `stickerRewards` (0 for free), Points off links to `enablePointsSystem` |
| `multi-alert-sound-themes` | [Choose a sound theme](../../alert-effects.html#testing) | multialerts / button / sets checked per-type sounds (`textparam25`) and enables `beep` |
| `multipleChoiceOptions` | Options (comma separated): | poll / textsetting / poll |
| `musicCommandOwner` | Song commands | spotify / optionsetting |
| `musicEnabled` | Enable Music | spotify / setting |
| `musicFileFormat` | File format | spotify / optionsetting |
| `musicSource` | Source | spotify / optionsetting |
| `musicStaleSeconds` | Track expiry (seconds) | spotify / numbersetting |
| `musicWnpUrl` | Web server address | spotify / textsetting |
| `muted` | Mute media | custom-gif-commands / param9 / custom-gif-commands |
| `mutedcolor` | Secondary text color | eventsdashboard / optionparam17 / eventsdashboard |
| `name_background` | Name background color | overlay / textsetting |
| `name_color` | Default name font color | overlay / textsetting |
| `namebubble` | Add a rounded bubble behind the name | dock / param1 / dock |
| `namebubblecolor` | Name bubble color | dock / textparam1 / dock |
| `namebubblepadding` | Name bubble padding | dock / textparam1 / dock |
| `namebubbleradius` | Name bubble radius (px) | dock / textparam1 / dock |
| `namebubbletext` | Name bubble text color | dock / textparam1 / dock |
| `namecolor` | Default name font color | dock / textparam1 / dock • chatoverlaytemplate / textparam30 / chatoverlaytemplate (Spotlight Chat) |
| `namecolors` | Name colors by platform | dock / textparam1 / dock • chatoverlaytemplate / textparam30 / chatoverlaytemplate (Compact Classic and Ultra) |
| `namefilter` | Alt-keyword filter will match on name-only | dock / param1 / dock |
| `nanoedgevoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `neurosync` | Send TTS as PCM audio to 127.0.0.1:5000 instead | ai / param10 / chatbot • dock / param1 / dock |
| `noanimation` | Disable entry animation | eventsdashboard / param17 / eventsdashboard |
| `noavatar` | Hide avatars | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • overlay / param2 / overlay |
| `noavatarifmissing` | No placeholder avatars | overlay / param2 / overlay |
| `nobadges` | Hide badges / Hide chat badges | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • overlay / param2 / overlay |
| `nobar` | Transparent bar (no background strip) | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `nobeepbot` | Do not trigger the beep for bot messages | dock / param1 / dock |
| `nobeepevent` | Do not trigger the beep for events | dock / param1 / dock |
| `nobeephost` | Do not trigger the beep for host messages | dock / param1 / dock |
| `nobeepmod` | Mute moderator beeps | dock / param1 / dock |
| `nobg` | Transparent bar background / Transparent chip backgrounds / Transparent background (hide overlay background) | credits / param13 / credits • meta / param29 / hypetrain • meta / param24 / meta |
| `noblur` | Never blur hidden or timed-out messages | dock / param1 / dock |
| `nocolon` | Hide colon after names | dock / param1 / dock |
| `nocomputers` | Disable computer players | games / param20 / games |
| `nodeltas` | Hide count changes | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `nodonohighlight` | No background shading for donations | dock / param1 / dock |
| `noduplicates` | Filter out messages that echo / double | global / setting |
| `noemojisonly` | Ignore emoji-only messages | dock / param1 / dock |
| `nofade` | Disable fade-out at the top edge | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `nofeature` | Disable click-to-feature | eventsdashboard / param17 / eventsdashboard |
| `nofeaturedhightlight` | No background shading for any selected | dock / param1 / dock |
| `nofirsttimehighlight` | No background shading for first-time chatters | dock / param1 / dock |
| `nogifts` | Gifted memberships and subscriptions | tipjar / param12 / tipjar |
| `noheader` | Hide page heading | eventsdashboard / param17 / eventsdashboard |
| `nohostreflections` | Hide relayed reflections of 'hosts' | global / setting |
| `noicon` | Hide icons / Hide platform icons | chatoverlaytemplate / param30 / chatoverlaytemplate • meta / param24 / meta |
| `noinstructions` | Hide setup instructions | credits / param13 / credits |
| `nolabel` | Hide labels / Hide the left label box | chatoverlaytemplate / param30 / chatoverlaytemplate • meta / param24 / meta |
| `noliquid` | Disable liquid animation | tipjar / param12 / tipjar |
| `nollmcontext` | Do not include past message context | ai / setting |
| `nomemberhighlight` | No background shading for members | dock / param1 / dock |
| `nonames` | Hide names | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `noollamabotname` | Do not include the bot's name when responding | ai / setting |
| `nooutline` | No text outlining / Disable text outlining | dock / param1 / dock • hypemeter / param4 / hypemeter • meta / param29 / hypetrain • meta / param24 / meta • waitlist / param5 / waitlist |
| `noquestionhightlight` | No background shading for "questions" | dock / param1 / dock |
| `noraidcards` | Hide raid cards | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `norelfectionstts` | Do not read out reflections (your replies) | dock / param1 / dock |
| `noresetoncomplete` | Keep total after hype goals | tipjar / param12 / tipjar |
| `noresubs` | Renewals and resubscriptions | tipjar / param12 / tipjar |
| `normalize` | Diacritic folding / Accent normalization | dock / param1 / dock |
| `nosaid` | Do not include 'User Said:' with relays" | global / setting |
| `nosave` | Do not save chat history | ai / param15 / privatechatbot |
| `nosound` | Disable terminal sounds | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `nosourcecolors` | Ignore platform and custom colors | overlay / param2 / overlay |
| `nosourcetype` | Hide source type images | credits / param13 / credits |
| `nospin` | Stop jar rotation | tipjar / param12 / tipjar |
| `nosubcolor` | Do not color names based on member status | global / setting |
| `nosubs` | New memberships and subscriptions | tipjar / param12 / tipjar |
| `notiktokdonations` | Exclude TikTok gifts from donations | global / setting |
| `notiktoklinks` | Do not post links into TikTok's chat | global / setting |
| `notime` | Hide timestamp | dock / param1 / dock • eventsdashboard / param17 / eventsdashboard |
| `notips` | Donations and paid messages | tipjar / param12 / tipjar |
| `notitle` | Hide title | leaderboard / param19 / leaderboard |
| `notoast` | Hide donation popups | tipjar / param12 / tipjar |
| `notopdonors` | Hide donor rankings | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `novalue` | Hide values | meta / param24 / meta |
| `nowrap` | Keep text on one line | eventsdashboard / param17 / eventsdashboard • multialerts / param25 / multialerts |
| `obsdebug` | Show OBS connection status badge on overlay | flowactions / param18 / flowactions |
| `obspw` | OBS WebSocket Password | flowactions / textparam18 / flowactions |
| `obsws` | OBS WebSocket URL | flowactions / textparam18 / flowactions |
| `offset=100` | Raise overlay higher | overlay / param2 / overlay |
| `ollamabotname` | Customize bot name | ai / textsetting |
| `ollamaCensorBot` | Enable the censor bot. (non-blocking by default) | ai / setting |
| `ollamaCensorBotBlockMode` | Block messages until approved by the censor bot | ai / setting |
| `ollamaendpoint` | Ollama API endpoint | ai / textsetting |
| `ollamaKeepAlive` | Keep-alive model time (minutes) | ai / numbersetting |
| `ollamaMaxParallelAgents` | Max parallel bot replies | ai / numbersetting |
| `ollamamodel` | Ollama Model to use | ai / textsetting |
| `ollamaoverlayonly` | Bot replies ONLY go to the bot overlay page | ai / setting |
| `ollamaprompt` | Additional Bot Instructions (Optional) | ai / textsetting |
| `ollamaRagEnabled` | Use a custom knowledge base (RAG) | ai / setting |
| `ollamaRateLimitPerTab` | Rate limit for responses per tab / source | ai / numbersetting |
| `ollamatts` | Enable TTS for the chat bot Note: Text to Speech for the chat bot requires the bot's overlay page to be opened | ai / setting |
| `onlydonors` | Only include donors | credits / param13 / credits |
| `onlyquestions` | Only show messages marked as questions | dock / param1 / dock |
| `onlysupporters` | Only include supporters | credits / param13 / credits |
| `onlytwitch` | Only show Twitch messages (no other sources) | dock / param1 / dock • overlay / param2 / overlay |
| `opacity` | Page opacity 0.30 / Page opacity / Panel opacity 1.00 / Panel opacity | dock / numbersetting • dock / param1 / dock • meta / numbersetting29, param29 / hypetrain • meta / numbersetting24, param24 / meta • waitlist / numbersetting5, param5 / waitlist |
| `openai` | Capture OpenAI chat | global / setting |
| `openaicustommodelx` | Custom model name | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `openaicustomvoice` | Custom voice name | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `openaiendpoint` | Custom / Local API Endpoint | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `openaiformat` | Audio Format | ai / optionparam10, param10 / chatbot • dock / optionparam1, param1 / dock • flowactions / optionparam18, param18 / flowactions • overlay / optionparam2, param2 / overlay |
| `openaikey` | API Key (optional for local endpoints) | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `openaimodel` |  | ai / optionparam10, param10 / chatbot • dock / optionparam1, param1 / dock • flowactions / optionparam18, param18 / flowactions • overlay / optionparam2, param2 / overlay |
| `openaispeed` | Speaking rate | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `openchat` | Open chats when the dock connects or refreshes | global / param1 / dock |
| `opencodeApiKey` | OpenCode API Key | ai / textsetting |
| `opencodemodel` | OpenCode Model to use | ai / optionsetting |
| `openrouterApiKey` | OpenRouter API Key | ai / textsetting |
| `openroutermodel` | OpenRouter Model to use | ai / textsetting |
| `operator` | Show operator buttons / Show operator controls on the page | eventsdashboard / param17 / eventsdashboard • timer / param26 / timer |
| `order` | New events appear | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `othermeta` | Show other/debug meta events | meta / param24 / meta |
| `outlinecolor` | Custom Outline color | dock / textparam1 / dock |
| `outlinewidth` | Custom Outline size (px) | dock / textparam1 / dock |
| `overlapbeep` | Allow overlapping beeps (experimental) | dock / param1 / dock |
| `overlayPreset` | Preset | chatoverlaytemplate / optionsetting |
| `padding` | Padding between messages / Row padding (px) | dock / numbersetting • dock / param1 / dock • eventsdashboard / optionparam17 / eventsdashboard |
| `pack` | Stream pack | games / game-stream-pack / How Smart Is Chat? and Chat vs. the Streamer |
| `pagebg` | Solid page background / Page background color / Page background / Custom page background color | credits / param13, textparam13 / credits • emoteswall / param3, textparam3 / emoteswall • eventsdashboard / optionparam17 / eventsdashboard • hypemeter / param4, textparam4 / hypemeter • meta / param29, textparam29 / hypetrain • meta / param24, textparam24 / meta • multialerts / param25, textparam25 / multialerts • reactions / param27, textparam27 / reactions • waitlist / param5, textparam5 / waitlist |
| `pageopacity` | Page opacity 0.30 / Page opacity | hypemeter / numbersetting4, param4 / hypemeter |
| `palbottom` | Bottom offset (px) | games / optionparam20 / Pixel Pals |
| `palbubbles` | Chat bubbles | games / optionparam20 / Pixel Pals |
| `palcast` | Automatic cast | games / optionparam20 / Crossover Arcade |
| `palentrance` | Raid entrance | games / optionparam20 / Crossover Arcade |
| `palfavorites` | Favorite character IDs | games / textparam20 / Crossover Arcade |
| `palcommands` | Command permissions | games / optionparam20 / Pixel Pals |
| `palfps` | Frame rate | games / optionparam20 / Pixel Pals |
| `palicons` | Platform icons | games / optionparam20 / Pixel Pals |
| `palink` | Name color | games / textparam20 / Pixel Pals |
| `palpack` | Character pack | games / textparam20 / Pixel Pals |
| `palpower` | Power-up duration (seconds) | games / optionparam20 / Pixel Pals |
| `palrewards` | Power-ups | games / optionparam20 / Pixel Pals |
| `palscene` | Scenery | games / optionparam20 / Pixel Pals |
| `palplatforms` | Jump platforms | games / optionparam20 / Pixel Pals |
| `palspeed` | Walking speed | games / optionparam20 / Pixel Pals |
| `paltip` | Minimum tip (USD) | games / optionparam20 / Pixel Pals |
| `panelopacity` | Panel opacity (0-1) | tipjar / optionparam12 / tipjar |
| `paradeevoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `passtts` | Next TTS message control via chat !pass | dock / param1 / dock |
| `passttsmod` | Mod-only TTS message control via !pass | dock / param1 / dock |
| `password` | Session password | global / special |
| `period` | Ranking period | leaderboard / optionparam19 / leaderboard |
| `persistcredits` | Save credits list in this overlay | credits / param13 / credits |
| `persistdata` | Persist data between sessions (7 days max) | leaderboard / param19 / leaderboard |
| `persistent` | Keep amount between sessions | tipjar / param12 / tipjar |
| `phononvoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `picarto_username` | Picarto | global / textsetting |
| `pinnedonly` | Only see pinned messages (for use with &sync) | dock / param1 / dock |
| `piperspeed` | Customize Piper speech pace / Speech pace | ai / numbersetting10, param10 / chatbot • chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `pipervoice` | Voice to use: / Voice | ai / optionparam10 / chatbot • chatoverlaytemplate / optionparam30 / chatoverlaytemplate • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `pitch` | Pitch / Pitch: | ai / numbersetting10, param10 / chatbot • chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `platformcolors` | Color alerts by platform instead of alert type | multialerts / param25 / multialerts |
| `platformcounts` | Per-platform viewers | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `platformlikes` | Per-platform likes | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `pluralmind` | Identify PluralMind members on Twitch | global / setting |
| `pointsPerEngagement` | Points per engagement | global / numbersetting |
| `pointstext` | Points label | scoreboard / textparam21 / scoreboard |
| `pollDonationWeighted` | Donation-weighted voting (Dono Poll) | poll / setting / poll |
| `pollEnabled` | Enable Poll | poll / setting / poll |
| `pollFontFamily` | Font family | poll / optionsetting / poll |
| `pollFontSize` | Font size (%): | poll / numbersetting / poll |
| `pollMatchMode` | Vote Matching: | poll / optionsetting / poll |
| `pollQuestion` | Poll Question: | poll / textsetting / poll |
| `pollSpam` | Allow multiple votes per user | poll / setting / poll |
| `pollStyle` | Poll Style/Theme: | poll / optionsetting / poll |
| `pollTally` | Show number of votes instead of percent | poll / setting / poll |
| `pollTimer` | Timer (seconds): | poll / numbersetting |
| `pollTimerState` | Timer (seconds): | poll / setting |
| `pollType` | Poll Type: | poll / optionsetting / poll |
| `position` | Placement | meta / optionparam24 / meta |
| `post` | Send all to POST server | global / setting |
| `postalldiscord` | Publish all messages to Discord | global / setting |
| `postallserverdiscord` | Publish all messages to Discord | global / textsetting |
| `postallserverdiscordsimple` | Use simple Discord webhook formatting | global / setting |
| `postdiscord` | Donations published to Discord | global / setting |
| `postserver` | Send all to POST server / Send bot replies to a POST server | ai / param10, textparam10 / chatbot • global / textsetting |
| `postserverdiscord` | Donations published to Discord | global / textsetting |
| `presentation` | Giveaway display | giveaway / optionparam14 / giveaway |
| `preserveSpaces` | Preserve spaces & blank lines from the text file | ticker / param6 / ticker |
| `printerFeed` | Extra feed (mm) | global / numbersetting |
| `printerLabelHeight` | Fixed label length | global / numbersetting |
| `printerMarginBottom` | Bottom safe margin | global / numbersetting |
| `printerMarginLeft` | Left safe margin | global / numbersetting |
| `printerMarginMode` | Driver margins Use printable area Use full paper | global / optionsetting |
| `printerMarginRight` | Right safe margin | global / numbersetting |
| `printerMarginTop` | Top safe margin | global / numbersetting |
| `printerName` | Enter printer name (e.g., 'POS-58') | global / textsetting |
| `printerPaperWidth` | Paper width (mm) | global / numbersetting |
| `privateonly` | Show private messages only | dock / param1 / dock |
| `pronouns` | Add user pronouns (Twitch) via third-party | global / setting |
| `pronounscombined` | Show combined Twitch pronouns | global / setting |
| `pumpTheNumbers` | Multiply viewer count by 1.75x | global / setting |
| `putserver` | Send bot replies to a PUT server | ai / param10, textparam10 / chatbot |
| `quantity` | Quantity | reactions / optionparam27 / reactions |
| `questionhighlightcolor` | Question highlight color | dock / textparam1 / dock |
| `questionKeywords` | Custom question keywords | global / setting, textsetting |
| `queue` | Queue overlapping alerts | multialerts / param25 / multialerts |
| `queueonly` | Show queued messages only | dock / param1 / dock |
| `queuetime` | Queue + Show messages for at least ms / Queue + Show messages for at least | overlay / numbersetting2, param2 / overlay |
| `quietcommands` | "Don't TTS/Beep if messages starts with ! | dock / param1 / dock |
| `racecooldown` | Seconds between points | games / optionparam20 / games |
| `racegoal` | Points to win | games / optionparam20 / games |
| `racemetric` | Earn a race point for | games / optionparam20 / games |
| `radius` | Corner radius 7px / Corner radius / Corner radius (px) | eventsdashboard / optionparam17 / eventsdashboard • multialerts / numbersetting25, param25 / multialerts |
| `ragFilesOnly` | Answer only from my files | ai / setting |
| `ragSearchMode` | Search method | ai / optionsetting |
| `raidsound` | Raid sound | multialerts / textparam25 / multialerts |
| `raidstyle` | Raid preset | multialerts / optionparam25 / multialerts |
| `rail` | Platform icons | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `railalign` | Icon alignment | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `railsize` | Icon size (px) | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `random` | Messages appear randomly on the screen | dock / param1 / dock |
| `randomcolor` | Generate colors for uncolored names / Add a random color to uncolored names | dock / param1 / dock • global / setting |
| `randomcolorall` | Generate colors for every name / Override all name colors with a random color | dock / param1 / dock • global / setting |
| `randomgif` | Select random gif from top 10 results | global / setting |
| `randomize` | List re-randomizes on every update | waitlist / param5 / waitlist |
| `rankby` | Rank by (standard layouts) | leaderboard / optionparam19 / leaderboard |
| `rankedtext` | Ranked viewers text ({count}) | scoreboard / textparam21 / scoreboard |
| `rankperiod` | Ranking period | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `rate` | Speaking rate / Custom speaking rate for the TTS / Speech rate | ai / numbersetting10, param10 / chatbot • chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • overlay / numbersetting2, param2 / overlay |
| `readevents` | Include any stream events when using TTS | dock / param1 / dock |
| `readouturls` | Read out URLs rather than saying "link". | ai / param10 / chatbot • dock / param1 / dock • overlay / param2 / overlay |
| `realtime` | Real-time updates | scoreboard / param21 / scoreboard |
| `reasontext` | Replacement text for all update reasons | scoreboard / textparam21 / scoreboard |
| `refresh` | Refresh classic styles | tipjar / param12 / tipjar |
| `region` | Region filter: / Screen region | chatoverlaytemplate / optionparam30 / chatoverlaytemplate • map / optionparam23 / map |
| `relayaccountroles` | Only relay through these SSApp account roles | global / textsetting |
| `relayall` | Relay all messages (!NOT RECOMMENDED!) | global / setting |
| `relaydonos` | Announce donations across all chats | global / setting |
| `relayhostonly` | Only relay if message is from a 'host'" | global / setting |
| `relaytargets` | Pick relay destinations . (None implies all) | global / textsetting |
| `reload` | Reload last ~50-msgs when refreshing the page | dock / param1 / dock |
| `remember` | Remember visible events after refresh | eventsdashboard / param17 / eventsdashboard • multialerts / param25 / multialerts |
| `remote` | Show current OBS scene in corner | dock / param1 / dock |
| `removeContentImage` | Remove original content images from messages | global / setting |
| `replycolor` | Custom quoted reply text color / Quoted reply text color | dock / param1, textparam1 / dock |
| `replylabelcolor` | Custom "Replying to name" color / "Replying to name" color | dock / param1, textparam1 / dock |
| `reserveviewercountspace` | Reserve space for the viewer count bar | dock / param1 / dock |
| `reset` | Reset interval (hours) | leaderboard / optionparam19 / leaderboard |
| `resetoncomplete` | Reset completed goals | tipjar / param12 / tipjar |
| `retro` | Enhanced retro mode | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `returningafter` | Minimum time away (hours) | dock, global / numbersetting |
| `returningbadge` | Returning chatter badge | global / setting |
| `returninghighlight` | Highlight returning chatters | dock / param1 / dock |
| `returninghighlightcolor` | Returning chatter highlight color | dock / textparam1 / dock |
| `reverse` | Reverse order (top down new messages) / Newest messages on top | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock |
| `rollinggoal` | Keep total and advance target after each goal | tipjar / param12 / tipjar |
| `rotate` | Rotate last messages every ms | overlay / param2 / overlay |
| `rotatecount` | Rotate through the last N highlighted messages endlessly, showing each for the specified duration. | overlay / numbersetting2 / overlay |
| `rotateinterval` | Rotation interval seconds / Hold each line for ms (rotate mode) | leaderboard / numbersetting19 / leaderboard • ticker / numbersetting6, param6 / ticker |
| `rotateorder` | Order when rotating | ticker / optionparam6 / ticker |
| `rotatepause` | Pause after a full loop for ms | ticker / numbersetting6, param6 / ticker |
| `rotatetime` | Rotate through the last N highlighted messages endlessly, showing each for the specified duration. / Rotation interval (seconds) | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts • overlay / numbersetting2 / overlay |
| `rounded=10` | Round edges | overlay / param2 / overlay |
| `rowicons=off` | Hide icons beside names | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `rowwidth` | Maximum row width (px) | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `rtl` | Force right-to-left text reading | dock / param1 / dock • overlay / param2 / overlay |
| `rumble_username` | Rumble username / channel | global / textsetting |
| `rumble_video_id` | Rumble video URL / ID | global / textsetting |
| `safe=0` | Disable safe margins | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `sanovoice` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `save` | Auto-save messages to downloads folder | dock / param1 / dock |
| `savefeatured` | Save featured message to file | dock / param1 / dock |
| `saveimage` | Save avatar image to disk (click on page to setup) | overlay / param2 / overlay |
| `saveimg` | Include the user's avatar URL/Blob | dock / param1 / dock |
| `savesingle` | Save last message to a file | dock / param1 / dock |
| `scale` | Chat Output Scale 1.00x / Chat Output Scale / Scale multiplier 1.00x / Scale multiplier / Scale 1.00x / Scale / Emoji scale 1.00x / Emoji scale / Word cloud scale 1.00x | chatoverlaytemplate / optionparam30, textparam30 / chatoverlaytemplate • dock / numbersetting • dock / param1 / dock • emoteswall / numbersetting3, param3 / emoteswall • eventsdashboard / numbersetting17, param17 / eventsdashboard • hypemeter / numbersetting4, param4 / hypemeter • meta / numbersetting29, param29 / hypetrain • meta / numbersetting24, param24 / meta • multialerts / numbersetting25, param25 / multialerts • overlay / numbersetting2, param2 / overlay • reactions / numbersetting27, param27 / reactions • scoreboard / optionparam21 / scoreboard • timer / optionparam26 / timer • waitlist / numbersetting5, param5 / waitlist • wordcloud / numbersetting7, param7 / wordcloud |
| `scrollspeed` | Scrolling cycle (seconds) / Scroll Speed | eventsdashboard / optionparam17 / eventsdashboard • leaderboard / optionparam19 / leaderboard • multialerts / optionparam25 / multialerts |
| `selfqueue` | Chat command to auto-queue the message | dock / textparam1 / dock |
| `separator` | Separator symbol (optional) | ticker / textparam6 / ticker |
| `sequence` | Hide name/icons if sequential from same user | dock / param1 / dock |
| `send-tab-to-desktop` | [Send this tab to SSN Desktop](../../chrome-tab-to-desktop.html) | global / Chrome tab button |
| `server` | Enable Dock to use and publish via API server &server | global / both |
| `server2` | Send chat to the API server &server2 | global / both |
| `server2additivedelivery` | Also send API chat to docks and overlays (experimental) | global / setting |
| `server3` | Send dock commands via the API server &server3 | global / both |
| `session` | Session ID | global / special |
| Synced session prompt | Unlock, Recover from OBS link, Start a separate session | Chrome Web Store only / [Session options](../../sessions-passwords-relay-modes.html#read-section-2) |
| `useSyncedSession` | Use synced session | Session Options / Chrome Web Store only, while using a device session |
| `seventv` | Add 7TV emotes (global+) | global / setting |
| `sharestreamid` | Allow certain sites access to your session ID | global / setting |
| `shortlink` | Shorten long links ... | dock / param1 / dock • overlay / param2 / overlay |
| `showamounts` | Show donation amounts | credits / param13 / credits |
| `showavatar` | Show avatars when available / Show avatar images / Show user avatars | credits / param13 / credits • eventsdashboard / param17 / eventsdashboard • leaderboard / param19 / leaderboard |
| `showbitrate` | Show bitrate metadata if available; top-right [?] | dock / param1 / dock |
| `showchannelname` | Show originating channel name | dock / param1 / dock • overlay / param2 / overlay |
| `showdeleted` | Show deleted messages / Show deletions | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock |
| `showdisplaynameusername` | Show display name (username) | global / setting |
| `showdocksentmessages` | Show my sent messages in the dock | global / setting |
| `floatinglikes` | Float reactions from the bottom left | dock / param1 / dock |
| `showlikecount` | Show like totals per source; top-right | dock / param1 / dock |
| `showmenu` | Force Show menu bar (using MELD?) | dock / param1 / dock |
| `showonlydonos` | Only show if includes a donation / Tips only | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock |
| `showonlyevents` | Show only stream events | dock / param1 / dock |
| `showonlymembers` | Show only messages from members | dock / param1 / dock |
| `showonlymods` | Only show messages from moderators | dock / param1 / dock |
| `showonlyvips` | Only show messages from VIPs | dock / param1 / dock |
| `showqueue` | Show Spotify request queue | spotify / param22 / spotify |
| `showreplydestinations` | Show destination count | global / setting |
| `showsessiondetails` | Show session ID and password | global / setting |
| `showsource` | Show source icon (e.g, ) / Show platform icons / Show source platform | leaderboard / param19 / leaderboard • overlay / param2 / overlay • waitlist / param5 / waitlist |
| `showsourcename` | Show source name as text next to icon | dock / param1 / dock |
| `showtime` | Auto-hide message after ms / Auto-hide message after / Custom display time ms / Custom display time / Display time / Show each alert for ms / Show each alert for / Auto-hide after ms / Auto-hide after / Auto-hide messages / Hide after (ms) / Minimum default playout time ms | ai / numbersetting10, param10 / chatbot • captions / optionparam35 / captionsoverlay • chatoverlaytemplate / numbersetting30, param30 / chatoverlaytemplate • custom-gif-commands / numbersetting9, param9 / custom-gif-commands • dock / numbersetting • dock / param1 / dock • multialerts / numbersetting25, param25 / multialerts • overlay / numbersetting2, param2 / overlay |
| `showtime=20000` | Show messages for 20s, rather than 5s. | emoteswall / param3 / emoteswall |
| `showtwitchwatchstreaks` | Show Twitch Watch Streaks | global / setting |
| `showvalue` | Show monetary value for gifts (instead of count) | leaderboard / param19 / leaderboard |
| `showviewercount` | Show viewer count per source; top-right / Show viewer count bar in the top-right | dock / param1 / dock • eventsdashboard / param17 / eventsdashboard |
| `showvipbadge` | Give VIP marked users a special badge | dock / param1 / dock |
| `sidepadding` | Side padding / Pixels on each side | dock / numbersetting • dock / param1 / dock |
| `simpletts` | Do not say "says" or "someone says" with TTS / Do not say "says" or "The bot says" with TTS | ai / param10 / chatbot • dock / param1 / dock • overlay / param2 / overlay |
| `simpletts2` |  | ai / param10 / chatbot • dock / param1 / dock • overlay / param2 / overlay |
| `skipdonations` | Skip messages containing donations | dock / param1 / dock |
| `skipmessages=3` | If using TTS, only announce every 3rd message | dock / param1 / dock |
| `skiptwitchgiftbatches` | Skip Twitch gift summaries | tipjar / param12 / tipjar |
| `slack` | Capture Slack chat | global / setting |
| `smooth` | Messages smoothly scroll in | dock / param1 / dock |
| `socketserver` | Enable remote API control of extension | global / setting |
| `sound` | Play sound on donation / Play a sound when there a name selected / Play a sound when the timer completes | timer / param26 / timer • tipjar / param12 / tipjar • waitlist / param5 / waitlist |
| `soundvolume` | Sound volume 30% | waitlist / numbersetting5, param5 / waitlist |
| `source` | Overlay input | spotify / optionparam22 / spotify |
| `sourceicons` | Customize source icons | dock / textparam1 / dock |
| `sourceids` | Only allow channel/source match(es) | multialerts / textparam25 / multialerts |
| `sources` | Only allow platform(s) / youtube,twitch,tiktok,etc | eventsdashboard / textparam17 / eventsdashboard • multialerts / textparam25 / multialerts |
| `speech` | Read incoming messages aloud / Read featured messages aloud | dock / param1 / dock • overlay / param2 / overlay |
| `speechifykey` | Speechify API Key | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `speechifylang` |  | ai / optionparam10, param10 / chatbot • dock / optionparam1, param1 / dock |
| `speechifymodel` | Model | ai / optionparam10, param10 / chatbot • dock / optionparam1, param1 / dock • flowactions / optionparam18, param18 / flowactions |
| `speechifyspeed` | Speed | ai / numbersetting10, param10 / chatbot • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions |
| `speed` | Float speed 1.00x / Float speed / Scroll speed x / Crawl speed (px/sec) / Scroll speed (px/sec) / Speed (relative) x | chatoverlaytemplate / textparam30 / chatoverlaytemplate • credits / numbersetting13, param13 / credits • reactions / numbersetting27, param27 / reactions • ticker / numbersetting6, param6 / ticker |
| `speed=2` | Double the emotes' movement speed | emoteswall / param3 / emoteswall |
| `speedmode=time` | FPS-independent speed (recommended for OBS) | ticker / param6 / ticker |
| `split` | Split mode (two columns) | dock / param1 / dock |
| `spotifyAnnounceFormat` | Announcement format | spotify / textsetting |
| `spotifyAnnounceNewTrack` | Announce new tracks in overlays (not sent to platform chat) | spotify / setting |
| `spotifyBotName` | Bot name for messages | spotify / textsetting |
| `spotifyClientId` | Spotify Client ID | spotify / textsetting |
| `spotifyClientSecret` | Spotify Client Secret | spotify / textsetting |
| `spotifycredit` | Show Spotify credit | spotify / param22 |
| `spotifytracklink` | Link song title to Spotify | spotify / param22 |
| `spotifyEnabled` | Enable Spotify integration | spotify / setting |
| `spotifyManagedQueue` | Use managed queue for song requests (enables !revoke) | spotify / setting |
| `spotifyPollingInterval` | Polling interval (seconds): | spotify / numbersetting |
| `spokentips` | Spoken tips (NinjaBacker), Provider and Voice | monetization / OBS overlays / multialerts |
| `spotlightlang` | Language | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `spotlightlook` | Look | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `spotlightmotion` | Overlay motion | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `spotlightspeech` | Read aloud | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `spotlightstats` | Stats strip | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `squaresource` | Make platform source icons square | dock / param1 / dock • overlay / param2 / overlay |
| `ssc` | Send messages to Ninja Chatter | global / setting |
| `sscapikey` | Ingress API Key | global / textsetting |
| `stack` | Old messages stay and stack (WIP) (I'd suggest you use the dock link instead for stacking multiple messages) / Show multiple alerts | multialerts / param25 / multialerts • overlay / param2 / overlay |
| `startamount` | Starting amount: | tipjar / optionparam12 / tipjar |
| `startstop` | Allow privileged users to !start or !stop OBS | dock / param1 / dock |
| `staticart` | Keep artwork and lettering still (Multi-Alerts), Keep illustrated characters still | chatoverlaytemplate / param30 / chatoverlaytemplate • multialerts / param25 / multialerts • overlay / param2 / overlay |
| `staticemotes` | Freeze animated emotes | dock / param1 / dock |
| `stats` | Stats to show | meta / optionparam24 / meta |
| `statsreset` | Reset totals | meta / optionparam24 / meta |
| `streaktext` | Streak label | scoreboard / textparam21 / scoreboard |
| `streamerbot` | Enable Streamer.bot websocket support | global / setting |
| `streamerbotactionid` | Streamer.bot Action ID | global / textsetting |
| `streamerbotendpoint` | Streamer.bot Websocket endpoint | global / textsetting |
| `streamerbotpassword` | Streamer.bot password | global / textsetting |
| `streamlabsExclusive` | Streamlabs: only Cloudbot/Merch/Tips | global / setting |
| `stretch` | Stretch media to fit | custom-gif-commands / param9 / custom-gif-commands |
| `stripatext` | Remove @ from display names | global / setting |
| `stripdonations` | Remove donation data from messages / Strip out donations | dock / param1 / dock • overlay / param2 / overlay |
| `stripemoji` | Strip text-based emojis from messages | dock / param1 / dock |
| `striphtml` | Strip HTML/images from messages and donations | dock / param1 / dock |
| `striplinks` | Replace links in messages with just '[Link]' | dock / param1 / dock • overlay / param2 / overlay |
| `stripmemberships` | Hide membership labels / Hide membership labels (subscriber/sponsorship) | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock • overlay / param2 / overlay |
| `stripnameemoji` | Strip emojis from usernames | dock / param1 / dock |
| `stripreplyto` | Strips 'Replying to @user' if present / Hide reply quotes | chatoverlaytemplate / param30 / chatoverlaytemplate • dock / param1 / dock |
| `stripsubtitles` | Strip out user sub-titles | overlay / param2 / overlay |
| `strokecolor` | Stroke color | dock / textparam1 / dock |
| `strokewidth` | Stroke size (px) | dock / textparam1 / dock |
| `style` | Feed style / Display Style / Style preset / Credits Style / Coloring and basic styling option | credits / optionparam13 / credits • eventsdashboard / optionparam17 / eventsdashboard • hypemeter / optionparam4 / hypemeter • meta / optionparam24 / meta • spotify / optionparam22 / spotify • ticker / optionparam6 / ticker • timer / optionparam26 / timer • tipjar / optionparam12 / tipjar • waitlist / optionparam5 / waitlist • wordcloud / optionparam7 / wordcloud |
| `subathon` | Starting time (blank = off) | meta / textparam24 / meta |
| `subathonbits` | Minutes per 100 Bits | meta / textparam24 / meta |
| `subathonfollow` | Minutes per follow | meta / textparam24 / meta |
| `subathonmax` | Maximum time (optional) | meta / textparam24 / meta |
| `subathonraid` | Minutes per raid | meta / textparam24 / meta |
| `subathonrules` | Show rules | meta / param24 / meta |
| `subathonstart` | Start subathon automatically | meta / param24 / meta |
| `subathonsub` | Minutes per sub | meta / textparam24 / meta |
| `subathontip` | Minutes per $1 tipped | meta / textparam24 / meta |
| `subpoints` | Sub/member points: | tipjar / optionparam12 / tipjar |
| `subrenewals` | Include resub alerts | tipjar / param12 / tipjar |
| `subslabel` | Subs label | meta / textparam24 / meta |
| `subsound` | Subscription sound | multialerts / textparam25 / multialerts |
| `substyle` | Subscription preset | multialerts / optionparam25 / multialerts |
| `subvalues` | Include estimated sub values | tipjar / param12 / tipjar |
| `swipe` | Slide out to the left | overlay / param2 / overlay |
| `swipeleft` | Messages slide in from the right | dock / param1 / dock |
| `swiperight` | Slide in from the left | dock / param1 / dock |
| `swipeup` | Slide in from the top | dock / param1 / dock |
| `sync` | Multiple docks will stay in sync as to selected messages | dock / param1 / dock |
| `t1` | Enable donation color threshold 1 / Threshold (USD) | dock / numbersetting • dock / param1 / dock |
| `t1c` | Donation color | dock / textparam1 / dock |
| `t2` | Enable donation color threshold 2 / Threshold (USD) | dock / numbersetting • dock / param1 / dock |
| `t2c` | Donation color | dock / textparam1 / dock |
| `t3` | Enable donation color threshold 3 / Threshold (USD) | dock / numbersetting • dock / param1 / dock |
| `t3c` | Donation color | dock / textparam1 / dock |
| `tabletime` | Seconds per game | games / optionparam20 / Honeycomb Pinball |
| `teams` | Capture Teams chat | global / setting |
| `telegram` | Capture Telegram chat | global / setting |
| `tenor` | Include a GIF when !tenor is used | global / setting |
| `textalign` | Text alignment | eventsdashboard / optionparam17 / eventsdashboard • multialerts / optionparam25 / multialerts |
| `textcolor` | Text color | credits / param13, textparam13 / credits • eventsdashboard / optionparam17 / eventsdashboard • multialerts / textparam25 / multialerts • scoreboard / param21, textparam21 / scoreboard |
| `textglow` | Enable text glow halo (pair with "No text outlining" to use glow only) | dock / param1 / dock |
| `textonly` | Text only (strip emotes/images) | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `textonlymode` | Strip HTML/images from messages and donations | global / setting |
| `theme` | Theme: / Style / Theme Style | giveaway / optionparam14 / giveaway • leaderboard / optionparam19 / leaderboard • scoreboard / optionparam21 / scoreboard • tipjar / optionparam12 / tipjar |
| `thinner` | Decrease text outline by 33% | dock / param1 / dock |
| `thissourceonly` | Only show your replies from: | global / setting |
| `thissourceonlytype` | Only show replies from you if they are from the selected source | global / optionsetting |
| `ticker` | Enable | ticker / setting |
| `tickerscroll` | Ticker scroll mode (continuous scrolling) | leaderboard / param19 / leaderboard |
| `tiktok_username` | TikTok | global / textsetting |
| `tiktokfans` | Treat TikTok fans/teamer as members | dock / param1 / dock |
| `time` | Show timestamps | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `tipjarevent` | Paid event filter: | tipjar / optionparam12 / tipjar |
| `tipjarsource` | Source filter: | tipjar / optionparam12 / tipjar |
| `tipjartype` | Donation type filter: | tipjar / optionparam12 / tipjar |
| `title` | Custom title / Optional header title / Custom Title: / Display title / Custom leaderboard title / Custom scoreboard title | giveaway / textparam14 / giveaway • hypemeter / textparam4 / hypemeter • leaderboard / textparam19 / leaderboard • meta / textparam24 / meta • scoreboard / textparam21 / scoreboard • tipjar / optionparam12 / tipjar |
| `top` | Place bar at the top | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `totalcolors` | Max number of random colors to use | global / numbersetting |
| `trackcolor` | Track color (unfilled bar): | tipjar / optionparam12 / tipjar |
| `trackquestions` | Track unanswered questions | dock / param1 / dock |
| `transitionstyle` | Transition Style | leaderboard / optionparam19 / leaderboard |
| `translationlanguage` | Select a different translation | menu / optionsetting |
| `transparent` | Force transparent background (OBS Browser Source is already transparent by default) / Force transparent background (Useful for standalone pop-out overlays) / Transparent background / Force transparent background | dock / param1 / dock • emoteswall / param3 / emoteswall • eventsdashboard / param17 / eventsdashboard • hypemeter / param4 / hypemeter • multialerts / param25 / multialerts • overlay / param2 / overlay • scoreboard / param21 / scoreboard • ticker / param6 / ticker • waitlist / param5 / waitlist |
| `triggermode` | Trigger Mode | credits / optionparam13 / credits |
| `trim=200` | Trim messages to 200 characters... | dock / param1 / dock |
| `trimname` | Trim names longer than | dock / numbersetting • dock / param1 / dock |
| `triple` | 3x reactions released for each reaction event | reactions / param27 / reactions |
| `trivialevents` | Allow background shading for trivial events | dock / param1 / dock |
| `trivialhighlightcolor` | Trivial event highlight color | dock / textparam1 / dock |
| `ttsadaptive` | Adaptive speed | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttscatchup` | Catch up | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttschatlimit` | Chat queue | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `ttsclicked` | Enable text-to-speech for clicked messages only | overlay / param2 / overlay |
| `ttscommand` | Read text after | dock / param1, textparam1 / dock |
| `ttscommandmembersonly` | Only members can use the TTS command | dock / param1 / dock |
| `ttsdiagnostics` | Show diagnostics | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttsdonos` | Only donations can have messages read out / Enable text-to-speech for donations only | dock / param1 / dock • overlay / param2 / overlay |
| `ttsduck` | Lower TTS when speaking / Ducked volume | dock / param1, numbersetting / dock |
| `ttsduckmic` | Microphone | dock / optionparam1 / dock |
| `ttsducksensitivity` | Mic sensitivity | dock / optionparam1 / dock |
| `ttsexpressive` | Reactions | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttshost` | Generate in SSApp | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttskey` | Google API Key | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `ttslearnphrases` | Learn phrases | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttslowlatency` | Low latency | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttsnewmembers` | Enable text-to-speech for new members only | overlay / param2 / overlay |
| `ttsProvider` |  | ai / optionsetting10 / chatbot • dock / optionsetting • flowactions / optionsetting18 / flowactions • overlay / optionsetting2 / overlay |
| `ttspronounce` | Pronunciation | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `ttspitch` | Pitch shift (semitones) | ai / numbersetting10 / chatbot • dock / numbersetting / dock • flowactions / numbersetting18 / flowactions • overlay / numbersetting2 / overlay |
| `ttsprovider` | Provider | ai / optionparam10 / chatbot • chatoverlaytemplate / optionparam30 / chatoverlaytemplate • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `ttsquick` | Read only the first 100-characters / Character limit | chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / param1 / dock |
| `ttssavephrases` | Save greetings | ai / param10 / chatbot • dock / param1 / dock • flowactions / param18 / flowactions • overlay / param2 / overlay |
| `ttssources` | Only read messages from (empty allows all sources) | dock / textparam1 / dock |
| `tvoverlay` | Send chat to TvOverlay | global / setting |
| `tvoverlayaddress` | TvOverlay IP address and port | global / textsetting |
| `twichadannounce` | Announce when an ad plays/stops in Twitch | global / setting |
| `twichadmute` | Automatically mute Twitch video ads | global / setting |
| `twitch_username` | Twitch | global / textsetting |
| `twitchcheckfollowers` | Check Twitch chatters for follower status | global / setting |
| `twitchtier1` | Twitch Tier 1 / Prime | tipjar / optionparam12 / tipjar |
| `twitchtier2` | Twitch Tier 2 | tipjar / optionparam12 / tipjar |
| `twitchtier3` | Twitch Tier 3 | tipjar / optionparam12 / tipjar |
| `twolines` | Message appears on its own line under name | dock / param1 / dock |
| `typewriter=30` | Messages get typed in char-by-char | dock / param1 / dock |
| `ultra` | Extra compact rows | chatoverlaytemplate / param30 / chatoverlaytemplate |
| `unhighlight` | No background shading for past-selected | dock / param1 / dock |
| `uniqueid` | Unique identifier for this overlay | hypemeter / param4 / hypemeter |
| `unit` | Point unit label: | tipjar / optionparam12 / tipjar |
| `unlimitedDB` | Override the DB's 30-day storage limit | global / setting |
| `updateinterval` | Update interval seconds (0 = disabled) | leaderboard / numbersetting19 / leaderboard |
| `valign=middle` | Vertically center alert box | multialerts / param25 / multialerts |
| `valign=top` | Top align alert box | multialerts / param25 / multialerts |
| `vdoninjadiscord` | Add view-links to live videos in Discord | global / setting |
| `videostatsapikey` | API key / Authorization header | global / textsetting |
| `videostatsapplication` | Application | global / textsetting |
| `videostatsinterval` | Poll interval (sec) | global / numbersetting |
| `videostatskey` | Stream key/name | global / textsetting |
| `videostatslabel` | Meta label | global / textsetting |
| `videostatspassword` | Password | global / textsetting |
| `videostatspoller` | Enable video stats polling | global / setting |
| `videostatspublisher` | Publisher / stream id | global / textsetting |
| `videostatssource` | Stats source type | global / optionsetting |
| `videostatsurl` | Stats URL | global / textsetting |
| `videostatsusername` | Username | global / textsetting |
| `vieweraccent` | Accent color (new styles) | hypemeter / textparam4 / hypemeter |
| `viewerbarbg` | Custom viewer bar background color / Viewer bar background color | dock / param1, textparam1 / dock • eventsdashboard / param17, textparam17 / eventsdashboard • hypemeter / param4, textparam4 / hypemeter |
| `viewercolumns` | Grid columns | hypemeter / optionparam4 / hypemeter |
| `viewerCountOrder` |  | dock / textsetting |
| `viewericongap` | Icon gap (px) | hypemeter / textparam4 / hypemeter |
| `viewericonsize` | Icon size (px) | hypemeter / textparam4 / hypemeter |
| `viewerlayout` | Layout | hypemeter / optionparam4 / hypemeter |
| `viewermilestone` | Viewer milestone interval | chatoverlaytemplate / textparam30 / chatoverlaytemplate |
| `viewermotion` | Scroll / rotation speed | hypemeter / optionparam4 / hypemeter |
| `viewers` | Show viewer updates | meta / param24 / meta |
| `viewersonly` | Show only viewer counts | hypemeter / param4 / hypemeter |
| `viewerspacing` | Platform spacing | hypemeter / optionparam4 / hypemeter |
| `viewertextsize` | Text size (px) | hypemeter / textparam4 / hypemeter |
| `viewonly` | View-only mode. (Can't chat, pin, or feature) | dock / param1 / dock |
| `viplistusers` | VIPs | global / textsetting |
| `viptts` | Only VIP marked users can have messages read | dock / param1 / dock |
| `voice11` | ElevenLabs Voice ID | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `voiceedge` | Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `voicefish` | Voice ID | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `voicegemini` | Voice | dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam10 / chatbot • overlay / optionparam2 / overlay |
| `voicegoogle` | Google Voice Name | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `voicekokoro` | Kokoro voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `voiceopenai` | Select the OpenAI TTS Voice | ai / optionparam10 / chatbot • dock / optionparam1 / dock • flowactions / optionparam18 / flowactions • overlay / optionparam2 / overlay |
| `voicespeechify` | Speechify Voice ID | ai / textparam10 / chatbot • dock / textparam1 / dock • flowactions / textparam18 / flowactions • overlay / textparam2 / overlay |
| `volume` | Volume of speech / The volume has a max of 1.0 (100%) / Media Volume 1.00 / Media Volume / Volume (0 to 1) / Volume (%) | ai / numbersetting10, param10 / chatbot • chatoverlaytemplate / textparam30 / chatoverlaytemplate • dock / numbersetting • dock / param1 / dock • flowactions / numbersetting18, param18 / flowactions • games / optionparam20 / games • overlay / numbersetting2, param2 / overlay |
| `vpzone_username` | VPZONE WebSocket | global / textsetting |
| `waitingtext` | Waiting subtitle | scoreboard / textparam21 / scoreboard |
| `waitlistallowrejoin` | Allow removed users to rejoin | waitlist / setting |
| `waitlistcommandhighlight` | Highlight top entry command | waitlist / textsetting |
| `waitlistcommandremove` | Remove top entry command | waitlist / textsetting |
| `waitlistcommandreset` | Reset command | waitlist / textsetting |
| `waitlistcommandselect` | Select name command | waitlist / textsetting |
| `waitlistcommandstop` | Stop entries command | waitlist / textsetting |
| `waitlistcontrolcommands` | Enable waitlist control commands | waitlist / setting |
| `waitlistmembersonly` | Only members can enter | waitlist / setting |
| `waitlistmode` | Enables this page | waitlist / setting |
| `warn` | Warn at s / Warn at | timer / numbersetting26, param26 / timer |
| `webhookrelay` | Relay incoming webhooks | global / setting |
| `whatsapp` | Capture WhatsApp chat | global / setting |
| `whitelistusers` | Show only approved users | global / textsetting |
| `whitelistuserstoggle` | Show only approved users | global / setting |
| `wordcloud` | Enable | wordcloud / setting |
| `width` | Chat width (px) | chatoverlaytemplate / optionparam30 / chatoverlaytemplate |
| `xaiApiKey` | xAI API Key | ai / textsetting |
| `xaimodel` | xAI Model to use | ai / textsetting |
| `xcapture` | Enable X (Twitter) embedded page features | global / setting |
| `youtube_username` | YouTube | global / textsetting |
| `youtubeapikey` | YouTube API key | global / textsetting |
| `youtubeAudioPicker` | Show YouTube audio output picker | global / setting |
| `youtubechannelname` | Use YouTube channel names (WebSocket) | overlay / param2 / overlay |
| `youtubeLargerFont` | Larger YouTube popout chat text | global / setting |
| `ytlevels` | YouTube levels (one per line) | tipjar / textparam12 / tipjar |
| `ytmember` | YouTube default | tipjar / optionparam12 / tipjar |

## Popup actions

Find a button by its label, action key or menu section. An action performs an operation when pressed. The control's attributes in [popup.html](../../../popup.html) and its handler in [popup.js](../../../popup.js) define its target and arguments.

| Action binding | Operation | Button text or title | Menu section |
| --- | --- | --- | --- |
| id | `open-stream-info` | [Stream Info](feature-file-directory.md#stream-info) | global |
| id | `disableButton` | Switch SSN on or off. The desktop app shows ON or OFF next to the service status. In the extension, choose Restart background tab if the background tab stops answering. | menu |
| id | `extensionChangeLog` | Change log | Manual extension update notice |
| field | `game-search`, `game-category` | Search games by name, description or chat command and filter by category | Interactive Games |
| select | `games-preset-select` | Choose a game for the overlay link | Interactive Games |
| button | `game-search-toggle`, `game-choose` | Open game search or select the highlighted result | Interactive Games |
| link | `game-demo` | Play demo without connecting to chat | Interactive Games |
| id | `manageViewerTriggers` | Manage viewer triggers | flowactions |
| id | `globalViewerTriggers` | Manage viewer triggers | global / Commands |
| id | `openSoundboard` | Soundboard | global / Commands |
| link | `whatnot-report.html` | Open a local Whatnot CSV report | monetization / Connected platforms / Whatnot seller orders |
| form | `whatnot-bin-start`, `whatnot-bin-manual` | Start a show's private buyer bins and find or assign a buyer's number | monetization / Connected platforms / Whatnot seller orders / Live buyer bins |
| link | `whatnot-bin-tab` | Keep the bin list open in a Chrome tab | monetization / Connected platforms / Whatnot seller orders / Live buyer bins |
| button | `whatnot-bin-pause`, `whatnot-bin-clear` | Pause or resume tracking, or clear a paused bin list | monetization / Connected platforms / Whatnot seller orders / Live buyer bins |
| form | `whatnot-order-form` | Find orders by show link, Seller Hub order link or order number | monetization / Connected platforms / Whatnot seller orders |
| link | `whatnot-open-order` | View the selected order in Seller Hub | monetization / Connected platforms / Whatnot seller orders |
| action | `bigwipe` | Reset settings | global |
| action | `clearRag` | Clear all files | ai |
| action | `cleardock` | Clear All | menu |
| action | `closepoll` | End Poll | poll |
| action | `createNewPoll` | Create New Poll | poll |
| action | `downloadwaitlist` | Download list | waitlist |
| action | `enableYouTube` | Connect YouTube API | global |
| action | `excelsave` | Choose location | global |
| action | `excelsaveStop` | Stop saving | global |
| action | `export` | Export settings | global |
| action | `fakemeta` | Fake Auction Meta / Fake Commerce Meta / Fake Hype Train / Fake Viewer Meta / Random | meta |
| action | `fakemsg` | Send Test message | menu |
| action | `highlightwaitlist` | Highlight top entry | waitlist |
| action | `import` | Import settings | global |
| action | `livestatssave` | Choose location | global |
| action | `livestatssaveStop` | Stop saving | global |
| action | `loadmidi` | Load config | global |
| action | `loadtickerfile` | Select the ticker source file | ticker |
| action | `metastats` | Pause / Start | meta |
| action | `openchat` | Open chat / Open chat pop-ups | global |
| action | `pausemap` | Pause | map |
| action | `pausetimer` | Pause | timer |
| action | `removefromwaitlist` | Remove top entry | waitlist |
| action | `resetmap` | Reset | map |
| action | `resetmetastats` | Reset stream stats | meta |
| action | `resetpoll` | Reset Poll | poll |
| action | `resettimer` | Reset | timer |
| action | `resettipjar` | Reset saved amount | tipjar |
| action | `resetversus` | Reset my Versus count | tipjar |
| action | `resetwaitlist` | Reset draw / Reset queue | waitlist |
| action | `savePoll` | Save Current Poll | poll |
| action | `saveProfile` | Save profile | global |
| action | `savenames` | Choose location | global |
| action | `savenamesClear` | Reset list | global |
| action | `savenamesStop` | Stop saving | global |
| action | `selectwinner` | Select a name / Select winner | waitlist |
| action | `settipjaramount` | Set connected amount | tipjar |
| action | `setversuscount` | Set my Versus count | tipjar |
| action | `singlesave` | Choose location | global |
| action | `singlesaveStop` | Stop saving | global |
| action | `startgame` | Start the game | games |
| action | `startmap` | Start | map |
| action | `starttimer` | Start | timer |
| action | `stopentries` | Stop entries | waitlist |
| action | `tellajoke` | Tell a joke now | global |
| action | `timeradd` | 10m / 1m / 30s / 5m | timer |
| action | `timersubtract` | 10m / 1m / 30s / 5m | timer |
| action | `uploadRAGfile` | Add file | ai |
| board-command | `clear` | Clear | eventsdashboard |
| board-command | `clear` | Clear | multialerts |
| board-command | `mute` | Mute | multialerts |
| board-command | `pause` | Pause | eventsdashboard |
| board-command | `pause` | Pause | multialerts |
| board-command | `pin` | Pin | eventsdashboard |
| board-command | `pin` | Pin | multialerts |
| board-command | `remove` | Remove | eventsdashboard |
| board-command | `remove` | Remove | multialerts |
| board-command | `replay` | Replay | multialerts |
| board-command | `resume` | Resume | eventsdashboard |
| board-command | `resume` | Resume | multialerts |
| board-command | `skip` | Skip | multialerts |
| board-command | `unmute` | Unmute | multialerts |
| board-command | `unpin` | Unpin | eventsdashboard |
| board-command | `unpin` | Unpin | multialerts |
| giveaway-action | `cancelgiveaway` | Cancel and refund | giveaway |
| giveaway-action | `closegiveaway` | Close entries | giveaway |
| giveaway-action | `drawgiveaway` | Draw winner | giveaway |
| giveaway-action | `getgiveawaystate` | Refresh status | giveaway |
| giveaway-action | `resetgiveaway` | New round | giveaway |
| giveaway-action | `startgiveaway` | Open entries / Start & announce / Start giveaway | giveaway |
| nc-op | `disconnect` | Disconnect | global |
| nc-op | `pair` | Connect a room | global |
| nc-op | `pause` | Pause | global |
| nc-op | `resume` | Resume | global |
| nc-op | `save` | Save connection options | global |
| nc-op | `test` | Test Cheer | global |
| tipjar-test | `facebook-stars` | Facebook Stars | tipjar |
| tipjar-test | `tiktok-hearts` | TikTok Hearts | tipjar |
| tipjar-test | `twitch-bits` | Twitch Bits | tipjar |
| tipjar-test | `youtube-superchat` | YouTube SuperChat | tipjar |
