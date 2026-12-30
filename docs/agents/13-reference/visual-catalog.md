# Overlay templates, gallery presets, games and themes

[SSN quick reference](../../../llms.txt) / [Feature and file directory](feature-file-directory.md)

## Static overlay editor

Find the design by its gallery name, preset or `t` value. Use the editor link to generate a browser source URL or download channel art. The implementation link opens the file that registers the template. The keys in each entry come from its editor fields. Overlays other than still images also accept `huecycle`, `scenes`, `replay`, `fadein`, `cycleshow`, `cyclehide`. See [the core registry](../../../overlays/core.js), [editor](../../../overlays/editor.js) and [viewer](../../../overlays/view.js) for field handling.

[Sound options](../../../shared/overlay-audio.js) are shared by the editor and the [games gallery](../../games-gallery.html). Supported channels start off. Use `ssnsfx=1`, `ssnambience=1` and `ssnmusic=1` independently. Set their levels with `ssnsfxvol`, `ssnambiencevol` and `ssnmusicvol` (0 to 100). Leave `ssnambiencetrack` and `ssnmusictrack` empty to match the scene. Alerts with a clip selector use `sound` and `volume` instead, including `sound=` for silence.

[Microphone reactions](../../animated-stream-backgrounds.html#microphone) start off. [Studio designs](../../../overlays/microphone.js) and [supported games and standalone overlays](../../../shared/overlay-mic.js) accept `ssnmic=1` for volume, `ssnmic=talk` for a speaking indicator or `ssnmic=peak` for a loud sound. One-shot effects use `peak` only. Live Studio alert sessions keep their event triggers. Select `ssninput=mic`, `share` or `obs` and start the input on the display, or select `ssninput=app` for levels shared by **File > Overlay microphone** in SSApp. Listening scenes use `sync=app`. Studio offers live tests, calibration, voice focus (`ssnvoice=1`), music ducking (`ssnduck=1`) and extra effects (`ssnlook=glow`, `color` or `pulse`) where supported. Adjust `ssngain` (1 to 60), `ssngate` (-80 to -15 dB) and `ssncooldown` (0.5 to 60 seconds). The [music and ambience library](../../../audio-library.html#music) and Studio's **Copy audio link** create audio-only [Browser Source links](../../../overlays/audio.html) with the selected tracks and levels. Use **+** and **Playlist** in the library for shuffle and crossfade.

Browse all presets or choose a collection in [Overlay Studio](../../../overlays/). Backgrounds & worlds groups matching designs on one card. Choose a preset on the card, or turn off **Group matching designs** under **View options** to browse each preset separately. Under **Filters**, use the **SSN input** filter to find donation alerts, live chat, moments played by Multi-Alerts, or designs that run without SSN input. For a donation alert, enter a session ID, optional password and minimum USD value per donation in its editor.

### Banners & socials

**Contact line** (`socialline`) [Editor](../../../overlays/editor.html?t=socialline) / [overlays/templates/socials.js](../../../overlays/templates/socials.js)

- Controls `socials`, `icons`, `orient`, `layout`, `spread`, `extend`, `line`, `bulb`, `sag`, `linecolor`, `lineopacity`, `linewidth`, `travel`, `node`, `nodebg`, `nodesize`, `fg`, `shadow`, `font`, `fontsize`, `weight`, `upper`, `netlabel`
- Presets Clean white line, Gold travelling light, Chips on a dashed line, Neon fade, Fairy lights, Fairy lights (rose), Vertical sidebar

**Header / footer bar** (`headerbar`) [Editor](../../../overlays/editor.html?t=headerbar) / [overlays/templates/themebar.js](../../../overlays/templates/themebar.js)

- Controls `pos`, `name`, `logo`, `messages`, `mode`, `hold`, `speed`, `socials`, `socmode`, `theme`, `accent`, `fg`, `icons`, `font`, `bodyfont`, `height`, `fontsize`, `align`
- Presets Clean footer, Plain black, Plain white, High contrast, No background, Solid colour, Frosted glass header, Heavy metal, Metal on fire, Blackletter metal header, Gamer HUD, Gamer HUD (red), Neon nights, Cute & pink, Cute header, Lavender dreams, Mint & fresh, Love & hearts, Cat café, Music / beats, Piano, Guitar, Spooky night, Creepy drips, Snowy footer, Icicle header, Autumn, Cozy brick, Scrolling message

**Info rotator** (`infocycle`) [Editor](../../../overlays/editor.html?t=infocycle) / [overlays/templates/themebar.js](../../../overlays/templates/themebar.js)

- Controls `layout`, `pos`, `socials`, `soctitle`, `rules`, `rulestitle`, `schedule`, `schedtitle`, `messages`, `hold`, `theme`, `accent`, `fg`, `icons`, `font`, `bodyfont`, `fontsize`
- Presets Clean card, Plain black card, Plain white card, High-contrast bar, Glass bar, No-background bar, Metal card, Metal fire bar, Gamer HUD card, Gamer HUD bar, Cute card, Cat café card, Love card, Lavender card, Mint card, Music bar, Piano card, Guitar card, Neon card, Spooky card, Creepy bar, Snowy card, Autumn card, Cozy brick bar

**Like & subscribe** (`cta`) [Editor](../../../overlays/editor.html?t=cta) / [overlays/templates/socials.js](../../../overlays/templates/socials.js)

- Controls `buttons`, `every`, `cursor`, `enter`, `exit`, `bg`, `fg`, `accent`, `done`, `radius`, `font`, `fontsize`
- Presets YouTube style, Twitch follow, Light, Kick green

**Merch shelf** (`merch`) [Editor](../../../overlays/editor.html?t=merch) / [overlays/templates/promo.js](../../../overlays/templates/promo.js)

- Controls `title`, `products`, `link`, `code`, `badge`, `qr`, `hold`, `shirt`, `print`, `printcolor`, `style`, `accent`, `font`, `fontsize`
- Presets Streetwear drop, Clean store card, Neon merch, Cute sticker shop

**Message banner** (`banner`) [Editor](../../../overlays/editor.html?t=banner) / [overlays/templates/socials.js](../../../overlays/templates/socials.js)

- Controls `messages`, `socials`, `socialsin`, `icons`, `mode`, `hold`, `transition`, `speed`, `label`, `align`, `bg`, `bgopacity`, `fg`, `accent`, `border`, `radius`, `height`, `blur`, `shadow`, `bgstyle`, `channelno`, `newsdesk`, `stationclock`, `country`, `flagmono`, `flagdark`, `flagwave`, `bg2`, `deco`, `tilt`, `glow`, `mascot`, `font`, `fontsize`, `weight`, `upper`, `sep`, `fx`, `fx1`, `fx2`, `fx3`
- [Cape Signal 86 news desk](../../../overlays/#q=Cape%20Signal) rotates roleplay headlines beside an editable station number and optional local or time-zone clock. [Press Wire news desk](../../../overlays/#q=Press%20Wire) rotates headlines beside a newspaper masthead.
- Presets Under-cam black, Under-cam white, Breaking news, Neon, Frosted glass, Cat café, Retro pixel, Bold label, Spicy flames, Punk xerox, Ransom note, Metal studs, Blocky dirt, Console blue, Console green, Handheld red, Kawaii pastel, Cozy cocoa, Vaporwave, Hacker terminal, Spooky drips, Gold luxe, Cyber glitch, Comic pow, Patriot black & white, Patriot white, Stars & stripes, Canada pride, Mexico pride, Brazil pride, Argentina pride, Colombia pride, United Kingdom pride, Ireland pride, France pride, Germany pride, Italy pride, Spain pride, Portugal pride, Netherlands pride, Sweden pride, Norway pride, Poland pride, Ukraine pride, India pride, Philippines pride, Japan pride, South Korea pride, Australia pride, New Zealand pride, South Africa pride, Nigeria pride, Jamaica pride, Puerto Rico pride, Spooky cobwebs, Bat flight, Pumpkin spice, Christmas lights, Snowy pine, New Year gold, Countdown party, DJ now spinning, Afterhours neon, Y2K chrome, Emo night, Rainbow rave
- [themes.js](../../../overlays/templates/themes.js) adds Patriot black & white, Patriot white, Stars & stripes, Canada pride, Mexico pride, Brazil pride, Argentina pride, Colombia pride, United Kingdom pride, Ireland pride, France pride, Germany pride, Italy pride, Spain pride, Portugal pride, Netherlands pride, Sweden pride, Norway pride, Poland pride, Ukraine pride, India pride, Philippines pride, Japan pride, South Korea pride, Australia pride, New Zealand pride, South Africa pride, Nigeria pride, Jamaica pride, Puerto Rico pride, Spooky cobwebs, Bat flight, Pumpkin spice, Christmas lights, Snowy pine, New Year gold, Countdown party.
- [music.js](../../../overlays/templates/music.js) adds DJ now spinning, Afterhours neon, Y2K chrome, Emo night, Rainbow rave.

**QR code card** (`qrcard`) [Editor](../../../overlays/editor.html?t=qrcard) / [overlays/templates/extra.js](../../../overlays/templates/extra.js)

- Controls `link`, `title`, `caption`, `net`, `style`, `scan`, `bg`, `fg`, `accent`, `dark`, `font`, `fontsize`, `qrsize`
- Presets Discord card, Neon QR, Tip jar sticker, Pixel QR, Just the code, Will Call community pass

**Rotating logo cube** (`logocube`) [Editor](../../../overlays/editor.html?t=logocube) / [overlays/templates/extra.js](../../../overlays/templates/extra.js)

- Controls `faces`, `rows`, `subsize`, `hold`, `move`, `shape`, `axis`, `turn`, `reverse`, `size`, `facew`, `faceh`, `fit`, `bg`, `bg2`, `fg`, `font`, `fontsize`
- Presets Console cube, Sponsor prism, Neon hexagon, Message block, Spinning marquee, Slow glide sponsor block, Logo carousel (non-stop)

**Shout-out card** (`shoutout`) [Editor](../../../overlays/editor.html?t=shoutout) / [overlays/templates/party.js](../../../overlays/templates/party.js)

- Raid, follow, subscription, donation, Bits, first-time chat and Hype Train styles can play from a session. Choose Play on to change the event.
- Controls `playon`, `session`, `password`, `mindonation`, `text`, `sub`, `style`, `rain`, `stay`, `every`, `onshow`, `color`, `color2`, `font`, `fontsize`
- Presets RAID INCOMING, WELCOME RAIDERS, Thank you for the support, Thanks for the tips, HYPE!, New challengers, Welcome new friends, Lurkers, we see you, Thanks mods, GG, Raid ribbon, Thank you for the raid, Welcome new followers, Thanks for the subs, Thanks for the bits, Hype train, Make it rain, You're amazing, Welcome back, First-time chatters, Pizza party, Peel Club follower sticker, Gatecrash raid alert, Last Reel slots celebration

**Social cycler** (`socialcycle`) [Editor](../../../overlays/editor.html?t=socialcycle) / [overlays/templates/socials.js](../../../overlays/templates/socials.js)

- Controls `socials`, `icons`, `prefix`, `netlabel`, `hold`, `transition`, `align`, `bg`, `bgopacity`, `brandbg`, `fg`, `radius`, `font`, `fontsize`, `shadow`, `weight`
- Presets Dark pill, Brand colours, Minimal text, Light tag

**Socials card** (`socialcard`) [Editor](../../../overlays/editor.html?t=socialcard) / [overlays/templates/socials.js](../../../overlays/templates/socials.js)

- Controls `title`, `subtitle`, `socials`, `icons`, `layout`, `netlabel`, `qr`, `qrcaption`, `bg`, `bgopacity`, `rowbg`, `rowopacity`, `tint`, `fg`, `accent`, `border`, `radius`, `blur`, `flagbg`, `flagmono`, `font`, `fontsize`, `width`
- Presets Dark card, Light card, Brand rows, Glass + QR, Row strip, Patriot card, Canada card, Halloween card, Christmas card
- [themes.js](../../../overlays/templates/themes.js) adds Patriot card, Canada card, Halloween card, Christmas card.

**Socials list** (`sociallist`) [Editor](../../../overlays/editor.html?t=sociallist) / [overlays/templates/promo.js](../../../overlays/templates/promo.js)

- Controls `socials`, `style`, `layout`, `align`, `title`, `netlabel`, `spotlight`, `icons`, `fg`, `accent`, `font`, `fontsize`, `gap`
- Presets Clean white, Clean dark text, Soft pills, Outlined, Brand circles, Brand blocks, Terminal, Handwritten, Neon, Glass card, Labels above, Pixel, Elegant serif, Sticker stamps, Row of pills, Row, clean, Plain white, no shadow, Plain black text, Black boxes, White boxes, Colour boxes, High contrast, High contrast row, Compact row with dividers, Compact row, brand icons, Tiny black tags, Tiny white tags, Mini brand tags, Tiny pills, Micro outline tags, Micro neon tags, Small stamps
- [party.js](../../../overlays/templates/party.js) adds Mini brand tags, Tiny pills, Micro outline tags, Micro neon tags, Small stamps.

**Sponsor logo strip** (`logostrip`) [Editor](../../../overlays/editor.html?t=logostrip) / [overlays/templates/extra.js](../../../overlays/templates/extra.js)

- Controls `images`, `captions`, `title`, `speed`, `direction`, `logoheight`, `gap`, `bg`, `bgopacity`, `fg`, `font`, `fontsize`
- Presets Dark strip, No background, Thanks to our sponsors, Still row

**Tip bar (compact)** (`tipbar`) [Editor](../../../overlays/editor.html?t=tipbar) / [overlays/templates/party.js](../../../overlays/templates/party.js)

- Controls `text`, `methods`, `mode`, `icon`, `style`, `accent`, `font`, `fontsize`
- Presets Dark pill, Light pill, Neon, Price tag, Text only

**Tip request** (`tipcta`) [Editor](../../../overlays/editor.html?t=tipcta) / [overlays/templates/promo.js](../../../overlays/templates/promo.js)

- Controls `title`, `lines`, `methods`, `qr`, `art`, `hold`, `bg`, `bgopacity`, `fg`, `accent`, `font`, `fontsize`
- Presets Buy me a coffee, Tip jar, Show some love, Neon support, Clean with QR

**Wishlist** (`wishlist`) [Editor](../../../overlays/editor.html?t=wishlist) / [overlays/templates/promo.js](../../../overlays/templates/promo.js)

- Controls `title`, `sub`, `net`, `link`, `items`, `qr`, `bg`, `bgopacity`, `fg`, `box`, `ribbon`, `font`, `fontsize`
- Presets Throne wishlist, Amazon wishlist, Pastel gifts

### Text & info

**Chat rules** (`rules`) [Editor](../../../overlays/editor.html?t=rules) / [overlays/templates/music.js](../../../overlays/templates/music.js)

- Controls `title`, `rules`, `layout`, `hold`, `numbers`, `theme`, `accent`, `backdrop`, `font`, `fontsize`
- Presets Neon house rules, Good vibes corner, Rules ticker, Pre-stream rules screen, Paper & tape, Kawaii rules, Punk rules

**Goal bar (manual)** (`manualgoal`) [Editor](../../../overlays/editor.html?t=manualgoal) / [overlays/templates/text.js](../../../overlays/templates/text.js)

- Controls `label`, `current`, `goal`, `unit`, `style`, `bg`, `fill`, `fill2`, `fg`, `font`, `fontsize`
- Presets Green bar, XP bar, Pixel hearts, Thin line, Peel Club stamp goal

**Info card** (`infocard`) [Editor](../../../overlays/editor.html?t=infocard) / [overlays/templates/text.js](../../../overlays/templates/text.js)

- Controls `title`, `rows`, `mode`, `hold`, `icon`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `divider`, `font`, `fontsize`
- Presets PC specs, Chat rules, Commands, Now playing (rotating), Minecraft panel, DJ gear list, Genres, Touchline sports scorebug
- [music.js](../../../overlays/templates/music.js) adds DJ gear list, Genres.

**Name sign** (`streamername`) [Editor](../../../overlays/editor.html?t=streamername) / [overlays/templates/promo.js](../../../overlays/templates/promo.js)

- Controls `text`, `sub`, `style`, `color`, `color2`, `board`, `font`, `fontsize`, `flicker`
- Presets Pink neon, Blue neon script, LED dot matrix, Marquee bulbs, Split-flap board, Embroidered patch, LED strip

**Sticky note** (`note`) [Editor](../../../overlays/editor.html?t=note) / [overlays/templates/text.js](../../../overlays/templates/text.js)

- Controls `title`, `body`, `list`, `done`, `paper`, `color`, `ink`, `tape`, `tilt`, `font`, `fontsize`
- Presets Yellow sticky, Index card, Chalkboard, Kraft paper, Graph paper goals

**Stream schedule** (`schedule`) [Editor](../../../overlays/editor.html?t=schedule) / [overlays/templates/text.js](../../../overlays/templates/text.js)

- Controls `title`, `rows`, `tzlabel`, `layout`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `font`, `fontsize`
- Presets Dark list, Day cards, Cozy cafe, Blocky

**Tip & request menu** (`tipmenu`) [Editor](../../../overlays/editor.html?t=tipmenu) / [overlays/templates/music.js](../../../overlays/templates/music.js)

- Controls `title`, `items`, `note`, `theme`, `accent`, `font`, `fontsize`
- Presets Club menu, Neon menu, Cute menu, Glass menu

**Title text** (`title`) [Editor](../../../overlays/editor.html?t=title) / [overlays/templates/text.js](../../../overlays/templates/text.js)

- Controls `text`, `hold`, `anim`, `align`, `plate`, `fx`, `fx1`, `fx2`, `fx3`, `fg`, `font`, `fontsize`, `weight`, `upper`, `spacing`
- Presets Spicy fire, Ice cold, Neon sign, Cyber glitch, Punk ransom note, Punk tape, Graffiti, 80s chrome, Gold luxe, Comic POW, Horror, Pixel game, Kawaii bubble, Vaporwave, Rainbow, Clean simple, Happy Halloween, Merry Christmas, Happy New Year, Welcome to the crew, Good beats, good people
- [themes.js](../../../overlays/templates/themes.js) adds Happy Halloween, Merry Christmas, Happy New Year.
- [music.js](../../../overlays/templates/music.js) adds Welcome to the crew, Good beats, good people.

**Typing terminal** (`terminal`) [Editor](../../../overlays/editor.html?t=terminal) / [overlays/templates/text.js](../../../overlays/templates/text.js)

- Controls `lines`, `title`, `speed`, `pause`, `chrome`, `bg`, `bgopacity`, `fg`, `glow`, `scan`, `font`, `fontsize`
- Presets Hacker green, Amber retro, Code editor

### Gaming

**Achievement pop-up** (`toast`) [Editor](../../../overlays/editor.html?t=toast) / [overlays/templates/gaming.js](../../../overlays/templates/gaming.js)

- Controls `items`, `style`, `icon`, `every`, `stay`, `score`, `fontsize`
- Presets Blocky advancement, Green achievement, Trophy earned, PC achievement, Arcade high score

**Blocky hotbar** (`hotbar`) [Editor](../../../overlays/editor.html?t=hotbar) / [overlays/templates/gaming.js](../../../overlays/templates/gaming.js)

- Controls `socials`, `icons`, `slots`, `hold`, `theme`, `hearts`, `slot`
- Presets Classic hotbar, Dark glass, Wood bar

**Controller input display** (`gamepad`) [Editor](../../../overlays/editor.html?t=gamepad) / [overlays/templates/gaming.js](../../../overlays/templates/gaming.js)

- Controls `player`, `labels`, `hideidle`, `body`, `bodyopacity`, `idle`, `active`, `text`
- Presets Dark, Light, Shape buttons, Neon outline

**Controller prompts** (`prompt`) [Editor](../../../overlays/editor.html?t=prompt) / [overlays/templates/gaming.js](../../../overlays/templates/gaming.js)

- Controls `items`, `pad`, `mode`, `hold`, `hint`, `bg`, `bgopacity`, `fg`, `font`, `fontsize`
- Presets Shape buttons, Letter buttons, Handheld, PC keys

**Player card** (`playercard`) [Editor](../../../overlays/editor.html?t=playercard) / [overlays/templates/gaming.js](../../../overlays/templates/gaming.js)

- Controls `name`, `cls`, `level`, `avatar`, `hp`, `mp`, `xp`, `drain`, `style`, `font`, `fontsize`
- Presets Fantasy RPG, Sci-fi HUD, Pixel hero, Clean

### Clocks & timers

**New Year countdown** (`midnight`) [Presets](../../../overlays/#type=midnight) / [Editor](../../../overlays/editor.html?t=midnight) / [midnight.js](../../../overlays/templates/midnight.js) / [midnight-scenes.js](../../../overlays/templates/midnight-scenes.js)

- Controls `look`, `accent`, `burst`, `showsize`, `canvas`, `route`, `zones`, `advance`, `standby`, `corner`, `clocksize`, `ms`, `intro`, `duration`, `greeting`, `shells`, `demo`
- Presets Crystal ball drop, Mirrorball disco, Arcade coin drop, Vancouver harbour, Lantern festival, Northern lights, Grand station clock, Midnight departures, Neon coast, Championship clock, Orbital sunrise, Champagne toast

**Clock** (`clock`) [Presets](../../../overlays/#type=clock) / [Editor](../../../overlays/editor.html?t=clock) / [time.js](../../../overlays/templates/time.js) / [clock-art.js](../../../overlays/templates/clock-art.js)

- Controls `tz`, `style`, `h12`, `seconds`, `date`, `label`, `hourly`, `picture`, `image`, `strength`, `imagefit`, `imagex`, `imagey`, `scale`, `boxwidth`, `boxheight`, `bg`, `bgopacity`, `fg`, `accent`, `corners`, `border`, `radius`, `shadow`, `glow`, `font`, `fontsize`, `align`, `ssnsfx`, `ssnsfxvol`
- Presets Simple digital, Big date clock, Analog, Flip cards, Neon local time, Framed date bar, Plain date line, Black date card, News desk, Metro LED, Pocket LCD, Station dial, Seconds ring, Alpine sunrise, After hours, Moonvault, Lucky cat, Cuckoo cottage, Rocket launch, Coin quest, Steam express

**Countdown** (`countdown`) [Editor](../../../overlays/editor.html?t=countdown) / [overlays/templates/time.js](../../../overlays/templates/time.js)

- Controls `target`, `minutes`, `remember`, `label`, `endtext`, `style`, `hideend`, `scale`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `shadow`, `glow`, `font`, `fontsize`, `align`, `picture`, `image`, `strength`, `imagefit`, `imagex`, `imagey`, `ssnsfx`, `ssnsfxvol`
- Presets Starting in 5, Unit boxes, Progress ring, Progress bar, New Year countdown, Christmas countdown, Halloween countdown, Christmas progress bar
- [themes.js](../../../overlays/templates/themes.js) adds New Year countdown, Christmas countdown, Halloween countdown.
- [winterfx.js](../../../overlays/templates/winterfx.js) adds Christmas progress bar.

**Countdown screen** (`countscreen`) [Editor](../../../overlays/editor.html?t=countscreen) / [overlays/templates/countscreen.js](../../../overlays/templates/countscreen.js)

- Controls `title`, `subtitle`, `minutes`, `target`, `remember`, `endtext`, `hideend`, `style`, `motion`, `channelplate`, `accent`, `fg`, `urgent`, `clocksize`, `font`, `backdrop`, `c1`, `c2`, `dim`
- Presets Neon ring, Flip clock, LED scoreboard, Glass blocks on aurora, Big numbers, Radar pulse, Ring over your stream, Flip clock over your stream, LED over your stream, Glass blocks on nebula, Break timer, Bathroom break timer, Hourglass countdown, New Year's countdown, Radar over your stream, Grid marshal Starting Soon, Splitline match countdown

**Live for… timer** (`livetimer`) [Editor](../../../overlays/editor.html?t=livetimer) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `label`, `format`, `gap`, `since`, `obsonly`, `offline`, `dot`, `key`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `font`, `fontsize`, `align`
- Presets Live for, Marathon (days), Broadcast clock

**Next stream** (`nextstream`) [Editor](../../../overlays/editor.html?t=nextstream) / [overlays/templates/promo.js](../../../overlays/templates/promo.js)

- Controls `slots`, `hours`, `layout`, `h12`, `bg`, `bgopacity`, `fg`, `accent`, `live`, `font`, `fontsize`
- Presets Next stream card, Week strip, Month calendar, Neon schedule

**Pomodoro / study timer** (`pomodoro`) [Editor](../../../overlays/editor.html?t=pomodoro) / [overlays/templates/extra.js](../../../overlays/templates/extra.js)

- Controls `work`, `rest`, `long`, `start`, `worktext`, `resttext`, `rounds`, `style`, `workcolor`, `restcolor`, `bg`, `bgopacity`, `fg`, `font`, `fontsize`
- Presets Study ring, Tomato, Lo-fi bar

**Stopwatch / uptime** (`stopwatch`) [Editor](../../../overlays/editor.html?t=stopwatch) / [overlays/templates/time.js](../../../overlays/templates/time.js)

- Controls `since`, `remember`, `label`, `tenths`, `hours`, `inline`, `scale`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `shadow`, `glow`, `font`, `fontsize`, `align`, `picture`, `image`, `strength`, `imagefit`, `imagex`, `imagey`
- Presets Stream uptime, Speedrun timer, Since 9 AM

**Weather & local time** (`weather`) [Editor](../../../overlays/editor.html?t=weather) / [overlays/templates/maps.js](../../../overlays/templates/maps.js)

- Controls `place`, `label`, `tz`, `units`, `conditions`, `time`, `h12`, `bg`, `bgopacity`, `fg`, `radius`, `shadow`, `font`, `fontsize`, `align`
- Presets Dark pill, Plain text, Fahrenheit, Corner badge

**World clocks** (`worldclocks`) [Editor](../../../overlays/editor.html?t=worldclocks) / [overlays/templates/time.js](../../../overlays/templates/time.js)

- Controls `zones`, `h12`, `daynight`, `day`, `layout`, `cards`, `scale`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `shadow`, `glow`, `font`, `fontsize`, `align`, `picture`, `image`, `strength`, `imagefit`, `imagex`, `imagey`
- Presets Cards row, Plain column, Office wall

### Scenes & frames

**Animated background** (`backdrop`) [Editor](../../../overlays/editor.html?t=backdrop) / [overlays/templates/scenes.js](../../../overlays/templates/scenes.js)

- Controls `engine`, `localtime`, `liveweather`, `place`, `c1`, `c2`, `c3`, `speed`, `country`, `flagmono`, `minutes`, `words`, `count`, `transparent`
- Presets Nebula, Fractal infinite zoom, Morphing Julia fractal, Neon tunnel, Lava lamp, Aurora borealis, Ocean sunset, Hyperspace warp, Spiral galaxy, Neon jellyfish, Aquarium, Maze that solves itself, Night drive through the city, Flappy bird that never loses, Fireflies in the forest, Hangman word reveal, Waving flag (any country), Fireworks, Halloween night, Snowy Christmas night, Snowy Christmas day, Snowy Christmas sunset, Storm Field by Loktar, Patriot flag (B&W), Canada flag, Club lasers, Equalizer wall, Snake (self-playing), Pong rally, Plinko board, Realistic reef, Cozy fireplace, Christmas fireplace, Snowy night, Autumn leaves, Christmas village at night, North Pole workshop, Snow day meadow, Gingerbread village, Skating pond at dusk, Town square with a giant tree, Frosted window, Cherry blossom park, Summer beach day, Tropical sunset, Harvest field at dusk, Spring shower in the garden, Pool party at night, Misty autumn forest path, Easter meadow, Valentine's evening, St. Patrick's clover hills, Lunar New Year lanterns, Diwali festival of lights, Hanukkah lights in the window, Splats: coral reef aquarium, Splats: moonlit cottage, Splats: campfire at night, Garden hedge maze, Clockwork marble maze, Snow fox maze
- [mazes.js](../../../overlays/templates/mazes.js) adds Garden hedge maze, Clockwork marble maze and Snow fox maze.
- [themes.js](../../../overlays/templates/themes.js) adds Patriot flag (B&W), Canada flag.
- [music.js](../../../overlays/templates/music.js) adds Club lasers, Equalizer wall.
- [games.js](../../../overlays/templates/games.js) adds Snake (self-playing), Pong rally, Plinko board.
- [reef.js](../../../overlays/templates/reef.js) adds Realistic reef.
- [cozy.js](../../../overlays/templates/cozy.js) adds Cozy fireplace, Christmas fireplace, Snowy night, Autumn leaves.
- [winterscenes.js](../../../overlays/templates/winterscenes.js) adds Christmas village at night, North Pole workshop, Snow day meadow, Gingerbread village, Skating pond at dusk, Town square with a giant tree, Frosted window.
- [seasons.js](../../../overlays/templates/seasons.js) adds Cherry blossom park, Summer beach day, Tropical sunset, Harvest field at dusk, Spring shower in the garden, Pool party at night, Misty autumn forest path, Easter meadow, Valentine's evening, St. Patrick's clover hills, Lunar New Year lanterns, Diwali festival of lights, Hanukkah lights in the window.
- [splat.js](../../../overlays/templates/splat.js) adds Splats: coral reef aquarium, Splats: moonlit cottage, Splats: campfire at night.

**Animated lower third** (`lowerthirdfx`) [Editor](../../../overlays/editor.html?t=lowerthirdfx) / [overlays/templates/lowerfx.js](../../../overlays/templates/lowerfx.js)

- Controls `name`, `tagline`, `social`, `icons`, `style`, `deco`, `bg`, `accent`, `fg`, `fg2`, `speed`, `every`, `stay`, `onshow`, `align`, `font`, `fontsize`, `upper`
- Presets Broadcast news, Frosted glass, Neon sign, Esports, Stacked blocks, Brush stroke, Ribbon, Terminal prompt, Minimal line, Pop pill, Glitch, Autumn brush, Snow day, Cherry blossom, Beach day, Holiday lights, Spooky season, Valentine, Winner

**Fireplace scene** (`fireplace`) [Editor](../../../overlays/editor.html?t=fireplace) / [overlays/templates/cozy.js](../../../overlays/templates/cozy.js)

- Controls `decor`, `fire`, `coat`, `c1`, `c2`, `title`, `subtitle`, `textpos`, `fg`, `font`, `fontsize`
- Presets Cozy fireplace, Cozy BRB, Christmas fireplace, Spooky hearth, Romantic fireplace, Cat by the fire, Blue gas fire, Black cat, purple fire

**Lower third** (`lowerthird`) [Editor](../../../overlays/editor.html?t=lowerthird) / [overlays/templates/scenes.js](../../../overlays/templates/scenes.js)

- Controls `name`, `tagline`, `social`, `flag`, `icons`, `style`, `vhfchannel`, `bg`, `accent`, `fg`, `fg2`, `anim`, `every`, `stay`, `align`, `font`, `fontsize`, `upper`
- Presets Broadcast slab, Tabletop character nameplate, Split tag, Clean underline, Playful bubble, Text only, Gamer tag, Punk sticker, Blocky sign, Elegant gold, Spicy, Patriot, Canadian, Brazilian, German, Halloween, Christmas, DJ lineup
- [themes.js](../../../overlays/templates/themes.js) adds Patriot, Canadian, Brazilian, German, Halloween, Christmas.
- [music.js](../../../overlays/templates/music.js) adds DJ lineup.
- [Broadcast companions](../../../overlays/templates/broadcast-companions.js) adds Director's slate guest nameplate and Marina dispatch RP - GTA 6. The marina radio has an editable channel number. [Southpaw walkout nameplate](../../../overlays/#q=Southpaw) has an optional player number. [Close Mic podcast guest](../../../overlays/#q=Close%20Mic) shows the guest and podcast names. [Double Letter Scrabble rack](../../../overlays/#q=Double%20Letter) displays a word with English tile values. Use ? for a blank tile.
- [looks.js](../../../overlays/templates/looks.js) adds seven matching looks: Signal, Aurora glass, Two-ink print, Swiss monogram, Marshmallow, Apex and Neon sign. Each look is a set of ten pieces: a webcam frame drawn in [look-frames.js](../../../overlays/templates/look-frames.js), a nameplate, Starting Soon, Be Right Back and Ending presets on the [countdown screen](../../../overlays/editor.html?t=countscreen), a Now Playing card, an alert card on the shout-out template, a goal bar, a scorebug layout on the info card and a QR card. The gallery lists them together under [Matching sets](../../../overlays/index.html#collection=kits); a preset joins a set through its `kit` id, and `SSO.kits` names the sets. The Ending presets set `noclock`, which skips the countdown and opens on the end words. They are drawn from the colour fields only, so every one recolours; `accent2` is the second colour where a look uses two. In a live alert these cards lead with the viewer name and move the alert text to the tag.

**Starting soon / BRB / ending** (`screen`) [Editor](../../../overlays/editor.html?t=screen) / [overlays/templates/scenes.js](../../../overlays/templates/scenes.js)

- Controls `title`, `subtitle`, `minutes`, `target`, `countlabel`, `endtext`, `messages`, `words`, `socials`, `icons`, `socialsfade`, `qr`, `qrcaption`, `backdrop`, `motion`, `fireheight`, `treelights`, `snow`, `roomblur`, `ticketshop`, `mazetimer`, `localtime`, `liveweather`, `place`, `c1`, `c2`, `c3`, `country`, `flagmono`, `speed`, `dim`, `layout`, `panel`, `camspot`, `fg`, `accent`, `font`, `fontsize`, `upper`, `fx`, `fx1`, `fx2`, `fx3`
- [Christmas break screens](../../../overlays/#collection=breaks&tags=christmas%20tree) include Starting soon, Be right back and Stream ending for the snow lodge, farmhouse, library and city apartment.
- Presets Nebula, The Copper Griffin - short rest (BRB), Moonvault - session starting soon, Storm Field by Loktar, Neon jellyfish, Fractal dive, Morphing Julia, Neon tunnel, Hyperspace, Spiral galaxy, Aurora night, Lo-fi lava lamp, Ocean sunset - ending, Night drive, Flappy BRB, Maze BRB, Hangman BRB, Aquarium BRB, Bathroom break, Fireflies - ending, Thanks + QR, Starting soon - aurora, Be right back - stars, Synthwave, Rainy window BRB, Hacker matrix, Embers (spicy), VHS tape, Blocky world, Horror night, Kawaii pastel, Webcam spot, Technical difficulties, Ad break, Intermission, Patriot - starting soon, Patriot - be right back, Patriot - ending, Canada - starting soon, United States - starting soon, Mexico - starting soon, Brazil - starting soon, Argentina - starting soon, Colombia - starting soon, United Kingdom - starting soon, Ireland - starting soon, France - starting soon, Germany - starting soon, Italy - starting soon, Spain - starting soon, Portugal - starting soon, Netherlands - starting soon, Sweden - starting soon, Norway - starting soon, Halloween - starting soon, Halloween - BRB, Christmas - starting soon, Christmas - ending, New Year's Eve countdown, Happy New Year, DJ set starts soon - lasers, DJ - equalizer wall, Afterhours - ending, Vinyl session BRB, Throwback night, Snake BRB, Pong BRB, Plinko starting soon, Reef BRB, Reef ending, Fireside starting soon, Fireside BRB, Christmas by the fire, Haunted hearth, Snowy night starting, Snowy night BRB, Autumn starting soon, Autumn ending, Christmas day - starting soon, Christmas sunset - be right back, Christmas village - starting soon, North Pole - starting soon, Snow day - be right back, Skating pond - be right back, Town square - starting soon, Gingerbread - starting soon, Frosted window - ending, Spring blossoms starting soon, Beach day BRB, Vacation mode - ending, Harvest starting soon, Happy Thanksgiving, Spring shower BRB, Pool party starting soon, Autumn walk BRB, Autumn forest ending, Happy Easter, Valentine's Day, St. Patrick's Day, Lunar New Year, Happy Diwali, Happy Hanukkah, Tropical starting soon, Cherry blossom ending, Splats: hourglass, starting soon, Splats: coffee break BRB, Splats: bathroom break, Splats: technical difficulties, Splats: thanks for watching, Splats: good night, ending, Splats: reef, gone swimming, Splats: campfire intermission, Splats: starting soon, text on the left, Splats: stream ending, text on the left, Island starting soon, Christmas island countdown, Spring island BRB, Haunted island, Summer island ending, City: neon megacity, starting soon, City: sunset bay, thanks for watching, City: rainy street, be right back, City: rooftop at dusk, intermission, City: pixel city, loading, City: harbour at dawn, good morning, Wild places: misty valley, good morning, Wild places: above the clouds, starting soon, Wild places: thunderstorm, be right back, Wild places: desert night, thanks for watching, Living places: old forest, starting soon, Living places: koi pond, be right back, Living places: lava fields, starting soon, Living places: planet rise, stand by, Diorama: island village, starting soon, Diorama: lighthouse, be right back, Diorama: night market, starting soon, Diorama: castle, stream ending, Diorama: streamer's room, BRB, Diorama: campsite, good night, Tiny world: ski hill, starting soon, Tiny world: harbour, be right back, Tiny world: model railway, intermission, Tiny world: ant farm, loading, Tiny world: city junction at night, ending, 8-bit: forest, starting soon, 8-bit: city at night, be right back, 8-bit: castle, starting soon, 8-bit: robot factory, loading, 8-bit: sky islands, be right back, 8-bit: desert at sunset, thanks for watching, 8-bit 3D: flight over islands, starting soon, 8-bit 3D: dungeon walk, be right back, 8-bit 3D: canyon run, starting soon, 8-bit 3D: vector ride, starting soon, 8-bit 3D: open road, thanks for watching, Garden hedge maze BRB, Clockwork marble maze BRB, Snow fox maze BRB
- [mazes.js](../../../overlays/templates/mazes.js) adds the garden, clockwork and snow fox BRB presets.
- [themes.js](../../../overlays/templates/themes.js) adds Patriot - starting soon, Patriot - be right back, Patriot - ending, Canada - starting soon, United States - starting soon, Mexico - starting soon, Brazil - starting soon, Argentina - starting soon, Colombia - starting soon, United Kingdom - starting soon, Ireland - starting soon, France - starting soon, Germany - starting soon, Italy - starting soon, Spain - starting soon, Portugal - starting soon, Netherlands - starting soon, Sweden - starting soon, Norway - starting soon, Halloween - starting soon, Halloween - BRB, Christmas - starting soon, Christmas - ending, New Year's Eve countdown, Happy New Year.
- [music.js](../../../overlays/templates/music.js) adds DJ set starts soon - lasers, DJ - equalizer wall, Afterhours - ending, Vinyl session BRB, Throwback night.
- [Night heron BRB](../../../overlays/#q=Night%20heron) has a moonlit marsh and an optional return timer.
- [Emerald fanlight sign-off](../../../overlays/#q=Emerald%20fanlight) closes the show in a cinema. [Palm Run Starting Soon](../../../overlays/#q=Palm%20Run) counts down outside a neon motel. [Aftershift garage BRB](../../../overlays/#q=Aftershift%20garage) puts the return timer on a service ticket with an editable shop name. [Switchback lookout BRB](../../../overlays/#q=Switchback%20lookout) counts down beside a mountain fire lookout. [Spoke Check BMX break](../../../overlays/#q=Spoke%20Check) pairs a BMX print with a return countdown. [Gravel Hour starting grid](../../../overlays/#q=Gravel%20Hour) counts down to a night rally. These scenes support the Motion control. [Button Room poker blind clock](../../../overlays/#q=Button%20Room) shows blinds, ante and time left in the level. [Rouge Hour after-dark cabaret](../../../overlays/#q=Rouge%20Hour) counts down to curtain up. [The Variation chess study](../../../overlays/#q=The%20Variation) shows a FEN position and can play a legal move when the timer expires.
- [games.js](../../../overlays/templates/games.js) adds Snake BRB, Pong BRB, Plinko starting soon.
- [reef.js](../../../overlays/templates/reef.js) adds Reef BRB, Reef ending.
- [cozy.js](../../../overlays/templates/cozy.js) adds Fireside starting soon, Fireside BRB, Christmas by the fire, Haunted hearth, Snowy night starting, Snowy night BRB, Autumn starting soon, Autumn ending.
- [winterscenes.js](../../../overlays/templates/winterscenes.js) adds Christmas day - starting soon, Christmas sunset - be right back, Christmas village - starting soon, North Pole - starting soon, Snow day - be right back, Skating pond - be right back, Town square - starting soon, Gingerbread - starting soon, Frosted window - ending.
- [seasons.js](../../../overlays/templates/seasons.js) adds Spring blossoms starting soon, Beach day BRB, Vacation mode - ending, Harvest starting soon, Happy Thanksgiving, Spring shower BRB, Pool party starting soon, Autumn walk BRB, Autumn forest ending, Happy Easter, Valentine's Day, St. Patrick's Day, Lunar New Year, Happy Diwali, Happy Hanukkah, Tropical starting soon, Cherry blossom ending.
- [splat.js](../../../overlays/templates/splat.js) adds Splats: hourglass, starting soon, Splats: coffee break BRB, Splats: bathroom break, Splats: technical difficulties, Splats: thanks for watching, Splats: good night, ending, Splats: reef, gone swimming, Splats: campfire intermission, Splats: starting soon, text on the left, Splats: stream ending, text on the left.
- [three3d.js](../../../overlays/templates/three3d.js) adds Island starting soon, Christmas island countdown, Spring island BRB, Haunted island, Summer island ending.
- [cityscapes.js](../../../overlays/templates/cityscapes.js) adds City: neon megacity, starting soon, City: sunset bay, thanks for watching, City: rainy street, be right back, City: rooftop at dusk, intermission, City: pixel city, loading, City: harbour at dawn, good morning.
- [wilds.js](../../../overlays/templates/wilds.js) adds Wild places: misty valley, good morning, Wild places: above the clouds, starting soon, Wild places: thunderstorm, be right back, Wild places: desert night, thanks for watching.
- [habitats.js](../../../overlays/templates/habitats.js) adds Living places: old forest, starting soon, Living places: koi pond, be right back, Living places: lava fields, starting soon, Living places: planet rise, stand by.
- [stackworld.js](../../../overlays/templates/stackworld.js) adds Diorama: island village, starting soon, Diorama: lighthouse, be right back, Diorama: night market, starting soon, Diorama: castle, stream ending, Diorama: streamer's room, BRB, Diorama: campsite, good night.
- [tinyworlds.js](../../../overlays/templates/tinyworlds.js) adds Tiny world: ski hill, starting soon, Tiny world: harbour, be right back, Tiny world: model railway, intermission, Tiny world: ant farm, loading, Tiny world: city junction at night, ending.
- [retro8.js](../../../overlays/templates/retro8.js) adds 8-bit: forest, starting soon, 8-bit: city at night, be right back, 8-bit: castle, starting soon, 8-bit: robot factory, loading, 8-bit: sky islands, be right back, 8-bit: desert at sunset, thanks for watching.
- [retroplay.js](../../../overlays/templates/retroplay.js) adds the 8-bit game starting soon, be right back and thanks for watching screens.
- [retro3d.js](../../../overlays/templates/retro3d.js) adds 8-bit 3D: flight over islands, starting soon, 8-bit 3D: dungeon walk, be right back, 8-bit 3D: canyon run, starting soon, 8-bit 3D: vector ride, starting soon, 8-bit 3D: open road, thanks for watching.

**Webcam frame** (`frame`) [Editor](../../../overlays/editor.html?t=frame) / [overlays/templates/scenes.js](../../../overlays/templates/scenes.js)

- Controls `style`, `camtrim`, `camfreq`, `color`, `color2`, `wintitle`, `winfg`, `width`, `radius`, `inset`, `motion`, `tag`, `tagpos`, `tagbg`, `tagfg`, `font`, `fontsize`, `cat`
- Presets Clean white, Retro app window, Browser window, Neon, Gradient, Corner brackets, Gamer RGB, On fire, Blocky, Taped punk, Kawaii, Photo print + cat, Patriot frame, Spooky frame, Festive frame, Running light, Frosted glass, Ornate gold, HUD scanner, Marquee lights, Comic book, Holographic foil, Marching ants, Pencil sketch, Chalkboard, Film strip, Offset shadow, Postage stamp, Autumn leaves, Cherry blossoms, Tropical bamboo, Winter frost, Cobwebs & bats, String of hearts
- [themes.js](../../../overlays/templates/themes.js) adds Patriot frame, Spooky frame, Festive frame.
- [frames2.js](../../../overlays/templates/frames2.js) adds Running light, Frosted glass, Ornate gold, HUD scanner, Marquee lights, Comic book, Holographic foil, Marching ants, Pencil sketch, Chalkboard, Film strip, Offset shadow, Postage stamp, Autumn leaves, Cherry blossoms, Tropical bamboo, Winter frost, Cobwebs & bats, String of hearts.
- [facecam-art.js](../../../overlays/templates/facecam-art.js) adds Slipstream GT, Pit wall checkers, Obsidian blade, Vector sprint, Airlock latch, Crimson rapier, Violet horizon, Night line interchange, Rooftop afterglow, Stereo pulse, Afterhours ribbon, Orbital neon, Starport departure, Ghost run, Three hearts left, Coin hill, Spruce pass, Moonstone keep, Fern fronds, Citrus grove, Mushroom glade, Wisteria canopy, Velvet moth, Water lily, Emerald fanlight, Lunar almanac, Porcelain koi, Watchmaker's bench, Mariner's astrolabe, Moonvault tabletop frame, Midnight Deco, Mixtape deck, Director's slate, Contact sheet, Four track mixer, Pocket rangefinder, Shortwave dial.
- [broadcast-frames.js](../../../overlays/templates/broadcast-frames.js) adds Grid marshal, Velvet FM, Night heron, Vesper stained glass and Pirate Air, plus the Palm Run motel and roadside marquee frames for GTA 6. Select a full surround, open sides or a lower rail with `camtrim`. Velvet FM sets the dial with `camfreq`.

### Corner decorations

**Corner decorations** (`corners`) [Editor](../../../overlays/editor.html?t=corners) / [overlays/templates/corners.js](../../../overlays/templates/corners.js)

- Controls `kind`, `where`, `size`, `seed`, `motion`, `twinklespeed`, `drift`, `rest`, `c1`, `c2`, `shadow`, `canvas`
- Presets Autumn harvest corners, Thanksgiving pumpkins (bottom corners), Maple boughs (top corners), Golden autumn corners, Crimson maple corners, Christmas garland corners, Christmas garland (top corners), Presents and lantern (bottom corners), Icy blue Christmas corners, Candy Christmas corners, Winter frost corners, Icicles and frost (top corners), Snow drift and lantern (bottom corners), Winter dusk corners, Northern lights corners, Birthday party corners, Birthday balloons (top corners), Cake and presents (bottom corners), Pastel party corners, Black and gold celebration corners, Cozy nook corners, Hanging plants and lights (top corners), Books, mug and candle (bottom corners), Fresh morning corners, Lo-fi night corners, Hearts and roses corners, Rose swag and hanging hearts (top corners), Bouquet and candles (bottom corners), Blush pink rose corners, Ivory and gold rose corners, Spring blossom corners, Cherry blossom boughs (top corners), Tulips and daffodils (bottom corners), Easter corners, Wild meadow corners, Tropical summer corners, Palm fronds and hibiscus (top corners), Beach corner (bottom corners), Tropical sunset corners, Tiki night corners, Crystal cavern corners, Hanging crystals (top corners), Crystals and glowing mushrooms (bottom corners), Emerald cavern corners, Ember cavern corners, Halloween corners, Cobweb and spider (top corners), Jack-o'-lanterns and cat (bottom corners), Ghost light corners, Sweet Halloween corners

- [corners-lights.js](../../../overlays/templates/corners-lights.js) adds eight [string light presets](../../../overlays/#type=corners&tags=string%20lights). Choose Classic Christmas string lights, Warm Christmas fairy lights, Christmas icicle lights, Peppermint Christmas lights, New Year champagne lights, New Year gold star lights, New Year disco lights or New Year sparkler lights.

**Seasonal corner visitors** (`seasonalvisitor`) [Editor](../../../overlays/editor.html?t=seasonalvisitor) / [overlays/templates/seasonal-visitors.js](../../../overlays/templates/seasonal-visitors.js)

- Controls `visitor`, `side`, `size`, `interval`, `canvas`
- Presets Christmas mouse and fairy lights, Thanksgiving cranberry turkey

### Backgrounds & worlds

| Fixed-camera scene | Variations |
| --- | --- |
| [Toronto after midnight](../../../overlays/editor.html?t=nightqueue) | A cyclist and pedestrians pass the marquee in rain, snow or clearing weather. |
| [Blue hour ferry](../../../overlays/editor.html?t=ferrywatch) | A moored passenger ferry and a pilot patrol with gulls and a channel buoy. |
| [High orbit](../../../overlays/editor.html?t=orbitaldock) | Cargo transfer, inspection tender, freighter convoy and fleet engagement. |
| [Enceladus plume survey](../../../overlays/editor.html?t=deepspace&scene=plumewatch) | Ice vents erupt beneath Saturn as a survey lander crosses the valley. |
| [Umbra lunar relay](../../../overlays/editor.html?t=deepspace&scene=umbrastation) | Watch a lunar rover cross the crater as the sun slips into eclipse. |
| [Lantern Line night market](../../../overlays/editor.html?t=world2077&scene=railmarket) | Commuter trains cross above steaming food stalls in the rain. |
| [Last wash, 2077](../../../overlays/editor.html?t=world2077&scene=washhouse) | Three drums wash, rinse and spin beside a rain-streaked city window. |
| [Venus weather port](../../../overlays/editor.html?t=world2277&scene=cloudport) | Airships pass the streamers of a weather station above the cloud deck. |
| [Pacific listening room](../../../overlays/editor.html?t=world2277&scene=deepreef) | A manta ray and schools of fish cross the observatory window. |

| Psychedelic light show | Projection |
| --- | --- |
| [Oil and ink](../../../overlays/editor.html?t=liquidlight&scene=oil) | Translucent dyes merge, separate and catch the projector light. |
| [Prism rose](../../../overlays/editor.html?t=liquidlight&scene=glass) | Overlapping panes of coloured glass turn around a ten-point rose. |
| [Acid Subway](../../../overlays/editor.html?t=liquidlight&scene=subway) | Ride a corkscrewing tunnel of enamel chevrons and jewel-coloured lamps. |
| [Mercury Orchard](../../../overlays/editor.html?t=liquidlight&scene=mercury) | A chrome sculpture sheds and gathers silver droplets under a ringed planet. |
| [Spore Choir](../../../overlays/editor.html?t=liquidlight&scene=grove) | Luna moths weave between blacklight mushrooms as spores fall from their gills. |
| [Phosphor Loom](../../../overlays/editor.html?t=liquidlight&scene=loom) | Braided light ribbons with an optional transparent background. |
| [Paper Sun](../../../overlays/editor.html?t=liquidlight&scene=paper) | Birds cross a tangerine sun above rolling layers of striped printer's ink. |
| [The Eye Electric](../../../overlays/editor.html?t=liquidlight&scene=mesmer) | Fly through a moth's folding wings, a spiral shell and a working shutter in a collection of 256 animated subjects. Choose the original three-scene film under Reel. |
| [Nacre Drift](../../../overlays/editor.html?t=liquidlight&scene=nacre) | Drift through a winding pearl-lined tunnel. Amber and turquoise light slide over ridges etched with Julia-set spirals. |
| [Escapement Hall](../../../overlays/editor.html?t=liquidlight&scene=escapement) | Watch rows of brass pendulums fall out of step and swing together again. Each swing is reflected in the dark marble floor. |
| [Lantern Shoal](../../../overlays/editor.html?t=liquidlight&scene=shoal) | Follow the lights along a lanternfish as striped bannerfish turn, ribbon eels undulate and spotted rays glide over the seabed. |
| [Counterweave](../../../overlays/editor.html?t=liquidlight&scene=counterweave) | Follow a gold-edged ribbon through a moving weave of crimson and blue silk. The two sets turn in opposite directions. |
| [Moonflower Passage](../../../overlays/editor.html?t=liquidlight&scene=moonbloom) | Hawk moths bank between moonflowers, then hover and uncoil their tongues to feed. |
| [Inside the Break](../../../overlays/editor.html?t=liquidlight&scene=swell) | Ride inside a curling turquoise wave. Sunlight catches the ripples in the trough as spray peels from the lip. |
| [Mirrorball Matinee](../../../overlays/editor.html?t=liquidlight&scene=disco) | A mirrorball scatters amber and teal light above the decks. Set the BPM to pace the chasing footlights. |
| [Velvet Moon Theatre](../../../overlays/editor.html?t=liquidlight&scene=velvet) | A paper sun and moon swing above rolling cutout waves. Place a host or avatar between the curtains. |
| [Comb Jelly Afterglow](../../../overlays/editor.html?t=liquidlight&scene=pelagia) | Rainbow combs ripple along drifting sea jellies. Open water on the left leaves room for a study timer. |
| [Marbler's Rake](../../../overlays/editor.html?t=liquidlight&scene=marble) | Teal, ochre and plum inks fold into feathered bands and pools of colour for a studio break. |

**8-bit 3D backgrounds** (`retro3d`) [Editor](../../../overlays/editor.html?t=retro3d) / [overlays/templates/retro3d.js](../../../overlays/templates/retro3d.js)

- Controls `liveweather`, `place`, `scene`, `flyover`, `dungeon`, `canyon`, `vector`, `road`, `life`, `c1`, `c2`, `c3`, `speed`, `motion`, `pixels`, `tube`, `fps`
- Presets Flight over islands by local time, Flight over islands, sunny day, Flight over islands at sunset, Night flight, moon on the sea, Winter flight over snowy islands, Torch-lit dungeon walk, Mossy crypt, ghostly light, Ice cave walk, Fire halls of the dungeon, Canyon run at sunset, Canyon run at midday, Canyon by moonlight, Alien canyon, ringed sun, Neon vector ride, Green screen vector ride, Amber screen vector ride, Ice-blue vector space, ringed planet, Coast road at sunset, Night city drive, Desert road at noon, Snowy mountain pass, Old TV: pink dusk flight, big pixels, Old TV: teal midnight drive, big pixels

**8-bit backgrounds** (`retro8`) [Editor](../../../overlays/editor.html?t=retro8) / [overlays/templates/retro8.js](../../../overlays/templates/retro8.js)

- Controls `liveweather`, `place`, `scene`, `time`, `palette`, `pixels`, `tube`, `tv`, `scroll`, `life`, `speed`
- Presets 8-bit sky substation, 8-bit forest by local time, 8-bit forest by day, 8-bit forest at sunset, 8-bit forest at night, fireflies, 8-bit city at night, 8-bit city at sunset, 8-bit robot factory at night, 8-bit robot factory at sunset, 8-bit castle at sunset, 8-bit castle by moonlight, bats, 8-bit castle on a sunny day, 8-bit desert ruins, 8-bit desert at sunset, 8-bit desert under the stars, 8-bit ice peaks, northern lights, 8-bit ice peaks on a bright day, 8-bit ice peaks at sunset, 8-bit under the sea, 8-bit deep sea at night, jellyfish, 8-bit sky islands, 8-bit sky islands at sunset, Still wallpaper: sky islands at night, Handheld green forest, Handheld grey castle, Old TV: sepia desert, Old TV: robot factory by day, Cold blue city by day, On a curved TV: city at night, Arcade monitor: robot factory, Worn video tape: desert at sunset, Handheld screen: green forest, On a curved TV: sky islands at sunset

**8-bit game that plays itself** (`retroplay`) [Editor](../../../overlays/editor.html?t=retroplay) / [overlays/templates/retroplay.js](../../../overlays/templates/retroplay.js)

- Controls `stage`, `era`, `world`, `time`, `hero`, `boss`, `flight`, `session`, `password`, `c1`, `c2`, `hud`, `canvas`, `pixels`, `tv`, `speed`
- Presets 8-bit game that plays itself: the full tour, Run and fly: ground stages and orbital patrol, Robot run on a 16-bit console, Robot against the internet: pop-ups, spam and buffering, Robot run on an 8-bit console, Green handheld: forest run, Home computer: knight at the castle, Ninja on the city rooftops at night, On an old television: the full tour, Curved TV tube: robot works, Arcade cabinet: ninja in the city, Worn video tape: castle at sunset, Handheld screen: green forest, Home computer, bright colours: desert, Office PC in four colours, Under the sea, no score, Ice peaks under the northern lights, Vertical: sky islands run, Vertical: the full tour

**Arcade fighters: winner stays on** (`retrofight`) [Editor](../../../overlays/editor.html?t=retrofight) / [overlays/templates/retrofight.js](../../../overlays/templates/retrofight.js)

- Controls `names`, `session`, `password`, `stage`, `time`, `era`, `tv`, `canvas`, `pixels`, `speed`
- Presets Arcade fighters: winner stays on, Arcade cabinet fighters, Fighters on a curved TV, 8-bit console, Neon Wharf fights at night, Iron Chapel fights at sunset, Handheld fighters, green screen, Vertical: fighters

**Retro arcade worlds and intermissions** ([screenshots](../../animated-stream-backgrounds.html#arcade-worlds))

| Overlay | Presets | Studio editor |
| --- | --- | --- |
| Stop the Hordes | Vesper Gate, Frostwatch and Cinder Keep. Connect chat for supplies, named Warden hits and raid waves. | [hordes](../../../overlays/editor.html?t=hordes) |
| Sky Patrol | Copper rings, Glacier Isles on an arcade monitor and Ember Foundry. Enable **Fly between stages** in the platformer to alternate ground and flight. | [starpatrol](../../../overlays/editor.html?t=starpatrol) |
| Relic Party | Open with the Moth Regent, Glacial Wyrm or Cinder Stag. The four adventurers continue to the next encounter. | [relicparty](../../../overlays/editor.html?t=relicparty) |
| Arcade intermission | Starting soon, be right back and ending. Customize the marquee, countdown and blinking prompt. A chat session replaces the house scores with viewer standings. | [arcadebreak](../../../overlays/editor.html?t=arcadebreak) |
| Quiet retro journeys | Sunset coast drive, night train window and island footpath. | [retrojourney](../../../overlays/editor.html?t=retrojourney) |

**Johnny Castaway** ([editor](../../../overlays/editor.html?t=johnnycastaway), [scene](../../../overlays/templates/johnny-castaway.js))

- Presets include the original island, Starting soon and Be right back. Extend scenery fills widescreen, square and vertical sources around the original 4:3 frame. Turn it off for black borders. Set a break message or enable the original sounds. The story follows the local calendar and saves progress in the display browser.

**Pixel field trips** ([how to play](../../chat-games.html#field-trips))

Connect chat, show or hide viewer names and instructions, let the guide play during quiet spells, and set a break message, clock, countdown, weather, time of day, frame rate and canvas orientation.

- [Lantern Lake](../../../overlays/editor.html?t=lanternlake) adjusts seconds to reel in with `reeltime`. [Presets](../../../overlays/#type=lanternlake) include Lantern Lake, Moonlight fishing, Snow over the pier, Fishing break, First cast, Lantern Lake vertical.
- [Fossil Club](../../../overlays/editor.html?t=fossilclub) adjusts layers per column with `diglayers`. [Presets](../../../overlays/#type=fossilclub) include Fossil Club, Midnight excavation, Red rock canyon, Dig site break, Expedition starting soon, Pocket dig site.
- [Shutter Safari](../../../overlays/editor.html?t=shuttersafari) adjusts seconds per photo with `snaptime`. [Presets](../../../overlays/#type=shuttersafari) include Shutter Safari, Winter wildlife, Night watch, Forest photo break, Rainforest starting soon, Shutter Safari vertical.

**Groovy Intermission** ([editor](../../../overlays/editor.html?t=groovetrip), [presets](../../../overlays/#type=groovetrip))

- Choose a scene or the whole trip, seconds per scene, flower wipe or dissolve, message, small print, lettering size, position and colour, clock or countdown, closing text, motion speed, gentle motion, visiting characters, paper grain, frame rate and canvas.
- Presets include The whole trip BRB, Sunshine Freeway BRB, Bubblegum Bay BRB, Mushroom Moon BRB, Cosmic Bloom BRB, Five-minute flower break, Pocket flower power BRB, Sunshine starting soon, Moon garden intermission, Cosmic Bloom backdrop and Psychedelic road show.

**Pixel Crossing** ([editor](../../../overlays/editor.html?t=pixelcrossing), [presets](../../../overlays/#type=pixelcrossing))

- Choose the railway or ferry, local time or a timed cycle, weather and location, clock or countdown, closing text, caption size and position, colour, direction, speed, interval, detail, canvas and vehicle-only transparency.
- Presets The Skyline Express, The Skyline Express BRB, Snowbound station, Sunset commuter, Firefly Ferry, Firefly Ferry starting soon, Firefly Ferry BRB, Morning mist on the lake, Commuter along the bottom.

**Pixel Arrival** ([editor](../../../overlays/editor.html?t=pixelarrival), [presets](../../../overlays/#type=pixelarrival))

- Choose a trigger, session, amount range or exact USD amount, train or ferry, name, caption, amount, colour, size, height, direction, canvas and duration.
- Presets Tip train, New follower ferry, First ride, Bits on the river, Heart line, Share boat, Raid express.

**Idle story screensavers** ([scenes](../../../overlays/templates/quiet-shifts.js))

| Overlay | Setting | Editor |
| --- | --- | --- |
| North Pole Layover | A bush pilot splits firewood and warms his hands beneath the aurora. | [Open editor](../../../overlays/editor.html?t=northpolelayover) |
| The Last Lighthouse Keeper | A keeper polishes his lamp and watches for signals over a moving sea. | [Open editor](../../../overlays/editor.html?t=lastlighthouse) |
| Lunar Castaway | A stranded astronaut rebuilds a radio in the shadow of his broken lander. | [Open editor](../../../overlays/editor.html?t=lunarcastaway) |
| The Moon Janitor | A lunar caretaker sweeps mysterious tracks and wipes dust from the solar array. | [Open editor](../../../overlays/editor.html?t=moonjanitor) |
| The Rainhouse Botanist | Tend a rain-spattered glasshouse and discover what grows from a mystery seed. | [Open editor](../../../overlays/editor.html?t=rainhouse) |
| The Starlight Projectionist | Run a rooftop picture house with hand-tinted films and unexpected guests. | [Open editor](../../../overlays/editor.html?t=starlightcinema) |

Each has a scene-only, Starting soon and Be right back preset. Set the caption size, position and colour. Choose local time or a countdown with a closing message. Story discoveries carry over in the same display browser.

**TMNT overlays** ([gallery](../../../overlays/index.html#q=TMNT), [scene code](../../../overlays/templates/tmnt.js))

| Overlay | Scene | Editor |
| --- | --- | --- |
| TMNT Manhattan Mission | One continuous rooftop, sewer and dam patrol with a score panel and weapon icons | [tmnt](../../../overlays/editor.html?t=tmnt) |
| TMNT Manhattan rooftops in the rain | Scenery only, with independent scrolling and rain controls | [Rooftop scenery](../../../overlays/editor.html?t=tmntrooftop&turtle=none) |
| TMNT Rooftop Patrol | Rainy rooftops, steam vents and Foot soldiers | [tmntrooftop](../../../overlays/editor.html?t=tmntrooftop) |
| TMNT Sewer Run | Pipe-lined sewers, snapping Mousers and a fight with Bebop | [tmntsewer](../../../overlays/editor.html?t=tmntsewer) |
| TMNT Dam Dive | Swim through electric seaweed and disarm the charges | [tmntdam](../../../overlays/editor.html?t=tmntdam) |
| TMNT Turtle Van Overworld | Drive the overhead street map between manholes | [tmntvan](../../../overlays/editor.html?t=tmntvan) |

Each overlay has pace, screen and canvas controls. The side-view scenes can rotate the four turtles, follow one brother or show scenery only. The Turtle Van has an optional Foot patrol.

**City backgrounds** (`city`) [Editor](../../../overlays/editor.html?t=city) / [overlays/templates/cityscapes.js](../../../overlays/templates/cityscapes.js)

- Controls `place`, `scene`, `time`, `weather`, `festival`, `dolphins`, `showers`, `c1`, `c2`, `c3`, `speed`, `detail`, `sharp`, `fps`
- Presets Neon megacity at night, Neon megacity in the rain, Neon megacity, teal and amber, Neon megacity in fog, Sunset across the bay, The bay at golden hour, The bay at dusk, The bay at pink dawn, Rainy street at night, Snowy street, red lanterns, Rooftop at dusk, Rooftop on a clear night, Pixel city night, Pixel city at sunset, Pixel city in the snow, Harbour at dawn, Harbour in the morning mist, Harbour at night, Harbour fireworks, Dolphins at golden hour, Rooftop showers

**Living places** (`habitats`) [Editor](../../../overlays/editor.html?t=habitats) / [overlays/templates/habitats.js](../../../overlays/templates/habitats.js)

- Controls `scene`, `forest`, `pond`, `lava`, `world`, `pondlength`, `pondrain`, `ducklings`, `daylength`, `showers`, `life`, `c1`, `c2`, `c3`, `speed`, `sharp`, `fps`
- Presets Old forest, summer morning, Old forest, misty blue dawn, Old forest in golden autumn, Forest at night, fireflies, Koi pond on a bright day, Koi pond, evening lanterns, Koi pond in the rain, Koi pond in autumn, Night pond, glowing koi, Lava fields at night, Blue sulphur fire, Cooling lava field, bright cracks, Volcano at dusk, Blue planet rising, Ringed giant rising, Red desert world rising, Ice world rising, World of fire, seen from an asteroid, Old forest, day to night, Koi pond, day to night

**Pixel dioramas** (`diorama`) [Editor](../../../overlays/editor.html?t=diorama) / [overlays/templates/stackworld.js](../../../overlays/templates/stackworld.js)

- Controls `scene`, `time`, `turn`, `zoom`, `tilt`, `c1`, `c2`, `c3`, `transparent`, `life`, `sharp`
- Presets Floating island village, Lighthouse rock at dusk, Neon night market, Castle keep at golden hour, Streamer's room at night, Campsite in the pines, Village by lamplight, Village at golden hour, Lighthouse on a bright day, Castle under the moon, Market at dusk, close up, The desk, close up, Corner decoration: island, no sky, Corner decoration: campfire, no sky

**Listening scenes** (`listening`) [Editor](../../../overlays/editor.html?t=listening) / [overlays/templates/listening.js](../../../overlays/templates/listening.js)

- Controls `scene`, `sync`, `bpm`, `strength`, `speed`, `fps`, `ssnmusic`, `ssnmusictrack`, `ssnmusicvol`, `ssnambience`, `ssnambiencetrack`, `ssnambiencevol`, `ssnsfx`, `ssnsfxvol`
- Presets Spin cycle (Lo-fi beats), Lemon terrace (Bossa nova), Redline (Synthwave), First snow (Acoustic folk), Jellyfish lullaby (Dream pop), Island sound (Dub), Coast express (City pop), Blue hour (Jazz), Daisy chain (Indie folk), Rings of dawn (Space ambient), Rain garden (Piano), Painted desert (Post-rock), Extra credit (Chiptune), Between chapters (Classical), Side B (R&B), First lift (Melodic house), Lotus lantern (Meditation), Water tower (Hip-hop), Moon tide (Sleep), Polar lights (Orchestral), Maple tea (Acoustic guitar), Paris in pencil (Chamber pop), First take (Future soul), Morning miles (Dance), The herbarium (Chamber folk), One more post (Chillhop), Night train (Sleep), Ember blanket (Soft piano)

**Quiet pixel scenes** (`pixelscenes`) [Editor](../../../overlays/editor.html?t=pixelscenes) / [overlays/templates/pixelscenes.js](../../../overlays/templates/pixelscenes.js)

- Controls `scene`, `life`, `speed`
- Presets Morning at the swimming dock, Five more minutes, Under the beach umbrella, One more episode, The kitchen window, Sunday rain delay, The empty terminal, The old exclusion zone, The mall atrium, The dead interchange, Reserved parking, Lane three, The putting green, The CRT repair shop, The old watermill, Low tide at the causeway, First batch at the bakery, The fire lookout, The book barge, The hilltop radio station, The last chairlift

**Tiny living worlds** (`tinyworld`) [Editor](../../../overlays/editor.html?t=tinyworld) / [overlays/templates/tinyworlds.js](../../../overlays/templates/tinyworlds.js)

- Controls `world`, `time`, `weather`, `place`, `busy`, `camera`, `speed`, `sharp`, `c1`, `c2`, `c3`
- Presets Ski hill, following the skiers, Ski hill, the whole mountain by day, Ski hill under the floodlights, Harbour, following the work, Harbour at sunset, the whole quay, Harbour at night, lighthouse and rain, Harbour in the morning fog, Model railway, the whole layout, Model railway, riding with the trains, Model railway by lamplight, Ant farm, the whole nest, Ant farm, down among the ants, Ant farm at night, fireflies above, City junction, a busy day from above, City junction on a rainy night, City junction at dusk, drifting over

**Wild places** (`wilds`) [Editor](../../../overlays/editor.html?t=wilds) / [overlays/templates/wilds.js](../../../overlays/templates/wilds.js)

- Controls `scene`, `valley`, `clouds`, `storm`, `dunes`, `flash`, `wind`, `detail`, `c1`, `c2`, `c3`, `sharp`
- Presets Misty valley at sunrise, Misty valley, blue hour, Misty valley, golden afternoon, Misty valley by moonlight, Above the clouds at golden hour, Above the clouds, pink dawn, Above the clouds at bright noon, Above the clouds by moonlight, Thunderstorm, violet night, Afternoon squall, green-grey sky, Storm breaking at sunset, Storm out at sea, gentle lightning, Desert night under the Milky Way, Desert moonrise, Desert dawn, the stars fading, Desert at midday, shimmering heat

### Photo backgrounds & frames

**Photo background** (`photo`) [Editor](../../../overlays/editor.html?t=photo) / [overlays/templates/photos.js](../../../overlays/templates/photos.js)

- Controls `scene`, `motion`, `fireheight`, `treelights`, `snow`, `speed`, `roomblur`, `playrain`, `length`
- Presets Snowy bay window, Rainy loft office, Basement arcade, Attic reading nook, Stadium press box, Starship observation lounge, Walnut hillside office, Late-night radio booth, Retro console den, Garage pool room, Cedar lakeside cabin, Midnight cafe booth, Esports presenter booth, Esports commentary desk, Drummer's view of the main stage, Backstage at soundcheck, Analog producer's studio, Sunlit painter's loft, Electronics workbench, After hours at the garage, Candlelit stone tavern, The wizard's study, The Copper Griffin taproom, Moonvault observatory, Underwater research station, Blue hour on the rooftop, Campfire by the lake, Thunderstorm on the porch, Fireside Christmas, Rainy winter bookstore, Morning cafe, Alpine lake at sunrise, Clouds over the rooftops, Christmas with a sleeping puppy, Blue Mountain chalet, Blue-lit winter square, Heartland winter sunset, Moonlit winter canyon, Autumn pumpkin path, Coyote in the moonlight, Milkweed at twilight, Sunlit prism reading nook, Quiet horizon, Moonlit winter hillside, Christmas at the snow lodge, Farmhouse Christmas morning, Christmas Eve in the library, Christmas above the city

**Photo foreground frame** (`photoframe`) [Editor](../../../overlays/editor.html?t=photoframe) / [overlays/templates/photos.js](../../../overlays/templates/photos.js)

- Controls `scene`
- Presets Snowy porch frame, Winter home frame, Holiday frame

### Vertical 9:16

**Live selling card (vertical)** (`vshop`) [Editor](../../../overlays/editor.html?t=vshop) / [overlays/templates/portrait.js](../../../overlays/templates/portrait.js)

- Controls `lot`, `title`, `now`, `was`, `badge`, `stock`, `ship`, `image`, `steps`, `pay`, `minutes`, `timerlabel`, `endtext`, `style`, `pos`, `bg`, `fg`, `accent`, `font`, `zoom`, `safetop`, `safebottom`, `saferight`, `guides`
- Presets Clean product card, Dark glass card, Bold sale card, Price tag, Neon deal with timer, Auction lot, Slim price bar, New drop (top of screen)

**Side panels for vertical video** (`sidepanels`) [Editor](../../../overlays/editor.html?t=sidepanels) / [overlays/templates/portrait.js](../../../overlays/templates/portrait.js)

- Controls `aspect`, `winw`, `pos`, `pad`, `radius`, `frame`, `framecolor`, `framew`, `look`, `engine`, `c1`, `c2`, `c3`, `speed`, `dim`, `motion`, `opacity`, `deco`, `decoamount`, `cards`, `cardbg`, `cardop`, `l1`, `l2`, `l3`, `r1`, `r2`, `r3`, `mirror`, `swap`, `valign`, `kicker`, `title`, `subtitle`, `fx`, `fx1`, `fx2`, `fx3`, `sochead`, `socials`, `icons`, `msghead`, `messages`, `msgtime`, `tz`, `h12`, `schhead`, `schedule`, `image`, `imgshape`, `imgcap`, `qr`, `qrcap`, `suphead`, `support`, `stepshead`, `steps`, `priceshead`, `prices`, `tickhead`, `ticker`, `tickspeed`, `coat`, `petsay`, `fg`, `accent`, `font`, `zoom`
- Presets Neon gamer panels, Clean pro panels, Cozy corner panels, Cute pastel panels, Live shopping panels, Cherry blossom panels, Beach day panels, Harvest panels, Snowy night panels, Aurora glass panels, Big sideways name, One wide panel, Square video panels, Thank-you roll, Pixel rain panels, Halloween panels, Christmas panels

**Top & bottom panels for wide video** (`topbottom`) [Editor](../../../overlays/editor.html?t=topbottom) / [overlays/templates/portrait.js](../../../overlays/templates/portrait.js)

- Controls `aspect`, `winw`, `vpos`, `pad`, `radius`, `frame`, `framecolor`, `framew`, `look`, `engine`, `c1`, `c2`, `c3`, `speed`, `dim`, `motion`, `opacity`, `deco`, `decoamount`, `cards`, `cardbg`, `cardop`, `t1`, `t2`, `b1`, `b2`, `mirror`, `swap`, `kicker`, `title`, `subtitle`, `fx`, `fx1`, `fx2`, `fx3`, `sochead`, `socials`, `icons`, `msghead`, `messages`, `msgtime`, `tz`, `h12`, `schhead`, `schedule`, `image`, `imgshape`, `imgcap`, `qr`, `qrcap`, `suphead`, `support`, `stepshead`, `steps`, `priceshead`, `prices`, `tickhead`, `ticker`, `tickspeed`, `coat`, `petsay`, `fg`, `accent`, `font`, `zoom`
- Presets Gameplay in the middle, Clean stack, Video up top, Cute pastel stack, Beach day stack, Live shopping stack

**Vertical screen (starting soon / BRB)** (`vscreen`) [Editor](../../../overlays/editor.html?t=vscreen) / [overlays/templates/portrait.js](../../../overlays/templates/portrait.js)

- Controls `kicker`, `title`, `subtitle`, `minutes`, `target`, `cstyle`, `countlabel`, `endtext`, `messages`, `socials`, `icons`, `soclayout`, `qr`, `qrcaption`, `look`, `engine`, `c1`, `c2`, `c3`, `speed`, `dim`, `motion`, `layout`, `panel`, `fg`, `accent`, `font`, `fontsize`, `upper`, `fx`, `fx1`, `fx2`, `fx3`, `safetop`, `safebottom`, `saferight`, `guides`
- Presets Starting soon (vertical), Neon tunnel countdown, Be right back (lava lamp), Thanks for watching + QR, Live sale opens soon, Cherry blossom BRB, Beach day starting soon, Harvest evening, Snowy night starting, Halloween countdown, Christmas countdown, Synth grid, Cute pastel, Big and minimal

**Vertical stream kit** (`vkit`) [Editor](../../../overlays/editor.html?t=vkit) / [overlays/templates/portrait.js](../../../overlays/templates/portrait.js)

- Controls `headpos`, `name`, `handle`, `avatar`, `livedot`, `badgepos`, `badge`, `badgestyle`, `socpos`, `socials`, `icons`, `notepos`, `notehead`, `note`, `goalpos`, `goallabel`, `goalnow`, `goalmax`, `msgpos`, `messages`, `msgtime`, `theme`, `bg`, `fg`, `accent`, `accent2`, `font`, `zoom`, `safetop`, `safebottom`, `saferight`, `guides`
- Presets Glass kit, Neon kit, Bold blocks kit, Soft and cute kit, Clean white kit, Text only kit, Live seller kit, Just a name tag, Cozy autumn kit

### 3D scenes

**Disco ball (3D)** (`disco3d`) [Editor](../../../overlays/editor.html?t=disco3d) / [overlays/templates/three3d.js](../../../overlays/templates/three3d.js)

- Controls `theme`, `color`, `pos`, `size`, `spin`, `spots`, `beams`, `glints`
- Presets Disco ball, Classic mirror ball, New Year's gold, Retro pink and blue, Dance break (big, centre), Corner ball, spots only

**Gaussian splat scene** (`splat`) [Editor](../../../overlays/editor.html?t=splat) / [overlays/templates/splat.js](../../../overlays/templates/splat.js)

- Controls `scene`, `splaturl`, `flip`, `bg`, `c1`, `c2`, `move`, `speed`, `angle`, `dist`, `camy`, `animate`, `detail`, `quality`, `title`, `textpos`, `fg`, `font`, `fontsize`
- Presets Snowy Christmas tree, Jack-o'-lantern, Autumn maple, Cherry blossom, Tropical island, Campfire night, Floating island, Winner's trophy, Spiral galaxy, Bonsai, Trophy, no background, Floating island, no background, Autumn be right back, Galaxy starting soon, Coral reef aquarium, Reef, no background, Hourglass, Coffee break, Bathroom break, Please stand by, Thanks for watching, Moonlit cottage

**Raining coins & cash (3D)** (`coins3d`) [Editor](../../../overlays/editor.html?t=coins3d) / [overlays/templates/three3d.js](../../../overlays/templates/three3d.js)

- Controls `session`, `password`, `mindonation`, `kind`, `mode`, `amount`, `size`, `speed`, `when`, `every`, `length`, `onshow`, `metal`, `color`, `symbol`, `bill`, `star`, `starcolor`, `glints`
- Presets Gold coin rain, Making it rain (3D), Jackpot fountain, Gem shower, Winner payout (when shown), Gold and silver, Bitcoin rain, Coin fountain, Heart tokens, Star fountain, Star shower, Rainbow star fountain

**Seasonal island (3D)** (`island3d`) [Editor](../../../overlays/editor.html?t=island3d) / [overlays/templates/three3d.js](../../../overlays/templates/three3d.js)

- Controls `season`, `time`, `sky`, `c1`, `c2`, `fall`, `clouds`, `spin`, `angle`, `zoom`, `tilt`, `title`, `subtitle`, `textpos`, `fg`, `font`, `fontsize`
- Presets Autumn island, Christmas island, Spring blossom island, Summer beach island, Winter island, Haunted island, Starting soon (spring), Snowy night BRB, Floating island (transparent), Halloween sunset

**Sky lanterns (3D)** (`lanterns3d`) [Editor](../../../overlays/editor.html?t=lanterns3d) / [overlays/templates/three3d.js](../../../overlays/templates/three3d.js)

- Controls `style`, `palette`, `color`, `motion`, `amount`, `size`, `speed`, `sky`, `c1`, `c2`, `moon`, `title`, `subtitle`, `textpos`, `fg`, `font`, `fontsize`
- Presets Sky lanterns, Lunar New Year lanterns, Festival of lights, Pastel wishes, Goodnight lanterns, Lanterns over your scene, Hanging paper lanterns, New Year's wish

**Trophy (3D)** (`trophy3d`) [Editor](../../../overlays/editor.html?t=trophy3d) / [overlays/templates/three3d.js](../../../overlays/templates/three3d.js)

- Controls `shape`, `metal`, `color`, `jewel`, `plinth`, `spin`, `line1`, `name`, `font`, `rays`, `glow`, `sparkles`, `confetti`, `every`, `colors`, `onshow`
- Presets Gold cup, Champion's crown, Gold star MVP, First place medal, Diamond prize, Ruby prize, Silver cup, Bronze medal, Giveaway winner, Rose gold crown, Floating star (no plinth)

### Dice, wheels & draws

**Card draw** (`carddraw`) [Editor](../../../overlays/editor.html?t=carddraw) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `count`, `jokers`, `deal`, `session`, `back`, `backcol`, `label`, `callout`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Pick a card, Five card hand, High card duel, Deal through the deck, Three card reading, Pick a card (portrait), Three cards (portrait)

**Coin flip** (`coinflip`) [Editor](../../../overlays/editor.html?t=coinflip) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `heads`, `tails`, `count`, `look`, `col1`, `col2`, `label`, `callout`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Heads or tails, Yes or no, Red team or blue team, Silver dollar, Five coin toss, Neon flip, Heads or tails (portrait)

**Crystal ball answers** (`crystalball`) [Editor](../../../overlays/editor.html?t=crystalball) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `kind`, `answers`, `label`, `glow`, `glow2`, `base`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Crystal ball, Yes or no oracle, Emerald fortune, Rose quartz, Stream dares, Crystal ball (portrait)

**Dice roll** (`dice`) [Editor](../../../overlays/editor.html?t=dice) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `kind`, `count`, `mod`, `total`, `crit`, `look`, `body`, `ink`, `label`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Pair of dice, Roll for initiative (d20), Casino craps, Neon d20, Five dice, Damage roll 2d8 + 3, Healing draught (2d4 + 2), Percentile dice, Wooden d12, Tiny pyramids (3d4), Pair of dice (portrait), d20 (portrait)

**Pick from a list** (`listdraw`) [Editor](../../../overlays/editor.html?t=listdraw) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `entries`, `style`, `pick`, `teams`, `teamnames`, `remove`, `session`, `accent`, `tile`, `label`, `wintext`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Pick a viewer, Name reel, Team picker, Three winners, Game night reels, Four squads, Chore picker, Pick a viewer (portrait), Team picker (portrait)

**Random number draw** (`numberdraw`) [Editor](../../../overlays/editor.html?t=numberdraw) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `min`, `max`, `step`, `count`, `repeats`, `sort`, `norepeat`, `session`, `style`, `ballset`, `ballcolors`, `pad`, `face`, `ink`, `accent`, `label`, `prefix`, `suffix`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Lucky numbers, Winning ticket, Flip board 1-100, LED counter, Bingo caller, Pick 3, Percent roll, Gold raffle balls, Lucky numbers (portrait), Winning ticket (portrait)

**Rock, paper, scissors** (`rps`) [Editor](../../../overlays/editor.html?t=rps) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `mode`, `name1`, `name2`, `col1`, `col2`, `label`, `callout`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Streamer vs chat, Single throw, Red vs blue, Streamer vs chat (portrait)

**Spin the wheel** (`spinner`) [Editor](../../../overlays/editor.html?t=spinner) / [overlays/templates/random.js](../../../overlays/templates/random.js)

- Controls `source`, `entries`, `from`, `to`, `remove`, `session`, `theme`, `colors`, `accent`, `label`, `wintext`, `font`, `fg`, `format`, `rolltime`, `onload`, `onshow`, `onscene`, `every`, `stay`, `sound`, `landsound`, `volume`, `landvolume`
- Presets Challenge wheel, What's for dinner?, Casino number wheel, Neon game picker, Raffle (winner comes off), Weighted prize wheel, Yes or no, Challenge wheel (portrait), Number wheel (portrait)

### Winners, raids & giveaways

**Auction card** (`auction`) [Editor](../../../overlays/editor.html?t=auction) / [overlays/templates/moments.js](../../../overlays/templates/moments.js)

- Controls `lot`, `title`, `pricelabel`, `price`, `note`, `image`, `buyer`, `state`, `opensecs`, `stepsecs`, `onshow`, `opentext`, `soldtext`, `layout`, `theme`, `accent`, `accent2`, `font`, `sound`, `volume`
- Presets Auction house, Marketplace lot, Neon auction, Bold yellow lot, Black & gold, Sold!, Going twice, Auction bar, Buy it now bar

**Big moment stinger** (`moment`) [Editor](../../../overlays/editor.html?t=moment) / [overlays/templates/moments.js](../../../overlays/templates/moments.js)

- The raid and hype kinds accept a session. Raids show the arriving channel and reported viewer count. Hype shows the train level.
- Controls `session`, `password`, `kind`, `headline`, `subline`, `showsub`, `art`, `style`, `accent`, `accent2`, `fg`, `pos`, `canvas`, `dim`, `effects`, `amount`, `crew`, `font`, `fontsize`, `onload`, `onshow`, `every`, `length`, `after`, `sound`, `volume`
- Presets Raid incoming, Giveaway time, Sold! stamp, Auction time, Break time, New item drop, Last call, Hype!, Arcade raid, Neon giveaway, Ninja raid (vertical), Sold (vertical), Flash sale, Big news

**Break board (spots & teams)** (`breakboard`) [Editor](../../../overlays/editor.html?t=breakboard) / [overlays/templates/moments.js](../../../overlays/templates/moments.js)

- Controls `title`, `subtitle`, `spots`, `price`, `footer`, `foottext`, `fulltext`, `cols`, `theme`, `accent`, `accent2`, `numbers`, `pulse`, `font`
- Presets Team break board, Card table felt, Neon spots, Bright board, Break is full, Tall break board (vertical)

**Fireworks show** (`fireworks`) [Editor](../../../overlays/editor.html?t=fireworks) / [overlays/templates/celebrate.js](../../../overlays/templates/celebrate.js)

- Controls `mode`, `onload`, `onshow`, `every`, `length`, `finale`, `volley`, `rate`, `shells`, `palette`, `colors`, `size`, `density`, `height`, `from`, `trails`, `glow`, `dim`, `sound`, `volume`
- Presets Fireworks show, Golden willows, Show with a grand finale, Red, white & blue, Neon bursts, Hearts & rings, Glitter & crackle, New Year's Eve, Red, green & gold, Subtle, no dimming, Pastel pops

**Giveaway card** (`giveaway`) [Editor](../../../overlays/editor.html?t=giveaway) / [overlays/templates/moments.js](../../../overlays/templates/moments.js)

- Controls `headline`, `prize`, `howto`, `minutes`, `target`, `countlabel`, `endtext`, `state`, `remember`, `onshow`, `layout`, `theme`, `accent`, `accent2`, `sparkle`, `font`
- Presets Giveaway ticket, Raffle ticket, Neon giveaway, Giveaway bar, Holiday giveaway, Giveaway closed, Giveaway panel (vertical), Tall neon panel (vertical)

**Raid welcome** (`raid`) [Editor](../../../overlays/editor.html?t=raid) / [overlays/templates/moments.js](../../../overlays/templates/moments.js)

- Optional session. An incoming raid welcomes the channel and shows the reported party size.
- Controls `session`, `password`, `raider`, `count`, `headline`, `tagline`, `countlabel`, `message`, `crew`, `crowd`, `from`, `confetti`, `style`, `accent`, `accent2`, `fg`, `pos`, `canvas`, `dim`, `font`, `fontsize`, `namesize`, `onload`, `onshow`, `every`, `length`, `after`, `sound`, `volume`
- Presets Raid welcome, Ninja raid, Royal raid, Robot raid, Cat raid, Ghost raid, Raid welcome (vertical)

**Winner announcement** (`winner`) [Editor](../../../overlays/editor.html?t=winner) / [overlays/templates/celebrate.js](../../../overlays/templates/celebrate.js)

- Controls `headline`, `name`, `prize`, `art`, `metal`, `badge`, `rays`, `fireworks`, `cannons`, `spots`, `sparklers`, `money`, `coins`, `balloons`, `amount`, `palette`, `colors`, `dim`, `anim`, `plate`, `accent`, `platefg`, `pos`, `fg`, `font`, `fontsize`, `namesize`, `fx`, `fx1`, `fx2`, `fx3`, `onload`, `onshow`, `every`, `length`, `after`, `sound`, `volume`
- Presets Giveaway winner, Jackpot!, Champion crown, Neon winner, Birthday party, Goal reached, First place medal, New high score, Top supporter, Silver runner-up, Clean confetti, Happy New Year

**Winner reveal (wheel / reel)** (`namedraw`) [Editor](../../../overlays/editor.html?t=namedraw) / [overlays/templates/celebrate.js](../../../overlays/templates/celebrate.js)

- Controls `names`, `winner`, `seed`, `style`, `spin`, `wheelpal`, `plate`, `accent`, `platefg`, `title`, `wintitle`, `fg`, `font`, `fontsize`, `fx`, `fx1`, `fx2`, `fx3`, `cannons`, `fireworks`, `spots`, `dim`, `onload`, `onshow`, `every`, `length`, `after`, `sound`, `winsound`, `volume`
- Presets Prize wheel, Golden name reel, Casino wheel, Neon wheel, Pastel raffle wheel, Black & gold wheel, Clean name reel

**Winners podium** (`podium`) [Editor](../../../overlays/editor.html?t=podium) / [overlays/templates/celebrate.js](../../../overlays/templates/celebrate.js)

- Controls `title`, `n1`, `s1`, `n2`, `s2`, `n3`, `s3`, `style`, `accent`, `crown`, `fg`, `font`, `fontsize`, `titlesize`, `fx`, `fx1`, `fx2`, `fx3`, `cannons`, `fireworks`, `spots`, `dim`, `onload`, `onshow`, `every`, `length`, `after`, `sound`, `volume`
- Presets Winners podium, Neon stage, Frosted glass, Top gifters, Tournament results, Cute top 3

### Follows, subs & tips

**Gingerbread Lane** ([editor](../../../overlays/editor.html?t=gingerbreadlane)) and **Midnight Atlas** ([editor](../../../overlays/editor.html?t=midnightatlas))

- Add the lane at 460 x 202 or the atlas at 280 x 368. Tips, cheers, subs and gifts build a named cottage or light a star. More gifts from the same viewer improve their existing keepsake. Use the editor to set the clock tower or nova threshold and the group goal for the carousel or fireworks.
- The gingerbread courier visits the giver's house. Each group of seven stargazers reveals a bear, Orion or a swan. Street lights and the atlas dial show progress toward the stream goal. Earlier streets and constellations return in rotation. Gifts stay in the display browser for 14 hours per SSN session. [Templates](../../../overlays/templates/seasonal-keepsakes.js)
- Controls `session`, `password`, `major`, `subvalue`, `goalby`, `gifts`, `dollars`, `corner`.

**[Like games & goals](../../../overlays/index.html#collection=activities&tags=likes)** / [templates](../../../overlays/templates/heart-games.js) / [supported sources](../../reactions-guide.html#games)

Use `wording` to set the audience label. Custom wording supports `unitName`, `actionText` and `symbol` where shown. Community inputs use `source` for likes and reactions, `match` for a specific reaction and `activitySource` for follows and subscriptions. Milestone displays also support `startAt` and `firstTotal`.

All like games support optional `ssnsfx` and `ssnsfxvol` for milestones, wins or changes of leader. Use Listen in Studio to preview a cue.

| Design | Presets | Controls |
| --- | --- | --- |
| [Heart League](../../../overlays/editor.html?t=heartleague) (`heartleague`) | Heart League, Top three tappers, Like champion | `title`, `rows`, `latest`, `team` |
| [Heart Express](../../../overlays/editor.html?t=heartexpress) (`heartexpress`) | Heart Express, Starlight Express | `count`, `goal`, `prize`, `sky` |
| [Crystal Break](../../../overlays/editor.html?t=crystalbreak) (`crystalbreak`) | Crystal Break, Amethyst mystery, Fire opal scatter | `count`, `goal`, `title`, `meter`, `mineral`, `pattern`, `pieces` |
| [Honey Jar Race](../../../overlays/editor.html?t=honeyjar) (`honeyjar`) | Honey Jar Race, Maple grove sprint | `count`, `goal`, `seconds`, `season` |
| [Critter Cup](../../../overlays/editor.html?t=crittercup) (`crittercup`) | Critter Cup, Neon City rally | `goal`, `track`, `drivers` |
| [Dragon Hatchery](../../../overlays/editor.html?t=dragonhatch) (`dragonhatch`) | Dragon Hatchery, Frost cavern | `count`, `goal`, `habitat`, `collection` |
| [Peg Party](../../../overlays/editor.html?t=pegparty) (`pegparty`) | Peg Party, Cosmic marbles | `count`, `goal`, `machine` |
| [Velvet Reveal](../../../overlays/editor.html?t=velvetreveal) (`velvetreveal`) | Velvet Reveal, Midnight premiere, Plum velvet | `count`, `goal`, `title`, `meter`, `fabric`, `opening` |
| [Heart Reef](../../../overlays/editor.html?t=heartreef) (`heartreef`) | Heart Reef, Midnight lagoon | `goal`, `water`, `names` |
| [Orbit Rush](../../../overlays/editor.html?t=orbitrush) (`orbitrush`) | Orbit Rush, Lava moon launch | `count`, `goal`, `coast`, `planet` |
| [Dare Drop](../../../overlays/editor.html?t=daredrop) (`daredrop`) | Dare Drop, Chat picks | `count`, `goal`, `dares`, `hold`, `palette` |
| [Snack Stack](../../../overlays/editor.html?t=snackstack) (`snackstack`) | Snack Stack, Pancake house | `count`, `goal`, `rush`, `menu` |
| [Panda Climb](../../../overlays/editor.html?t=pandaclimb) (`pandaclimb`) | Panda Climb, Cherry blossom climb, Room for chat | `count`, `goal`, `prize`, `side`, `high`, `season` |
| [Moonlit Gate](../../../overlays/editor.html?t=moonlitgate) (`moonlitgate`) | Moonlit Gate, Sunstone doors | `count`, `goal`, `title`, `glass`, `unlock` |
| [Crown Rush](../../../overlays/editor.html?t=crownrush) (`crownrush`) | Crown Rush, Emerald crown | `seconds`, `court`, `rivals` |
| [Penny Drop](../../../overlays/editor.html?t=pennyrain) (`pennyrain`) | Penny Drop, 160K giveaway | `count`, `goal`, `prize`, `coin`, `metal` |
| [Prize Ladder](../../../overlays/editor.html?t=prizeladder) (`prizeladder`) | Prize Ladder, Boardwalk tickets | `count`, `steps`, `side`, `venue` |
| [Spark Sprint](../../../overlays/editor.html?t=sparksprint) (`sparksprint`) | Spark Sprint, Solar flare | `count`, `goal`, `seconds`, `prize`, `neon` |
| [Balloon Parade](../../../overlays/editor.html?t=balloonparade) (`balloonparade`) | Balloon Parade, Blue hour | `count`, `goal`, `names`, `prize`, `sky` |
| [Follow Garden](../../../overlays/editor.html?t=followgarden) (`followgarden`) | Follow Garden, Cosmos club | `count`, `goal`, `names`, `prize`, `bloom` |
| [Lucky Lines](../../../overlays/editor.html?t=luckylines) (`luckylines`) | Lucky Lines, Mint chip bingo | `count`, `goal`, `ink`, `prize` |

All accept `session`, `password`, `source`, `save` and `run`. Use a new run name to start over. Heart Express, Crystal Break, Dragon Hatchery, Peg Party, Velvet Reveal, Snack Stack, Panda Climb and Moonlit Gate also accept `count=support` for paid contributions.

**The Giving Tree** (`givingtree`) [Editor](../../../overlays/editor.html?t=givingtree) / [template](../../../overlays/templates/giving-tree.js)

- Add the display link as a 360 x 448 OBS Browser Source. Tips, Bits, subs and gifts hang named glass baubles. Gifts worth US$5 hang portrait lockets, and gifts worth US$25 also leave a wrapped present. Set both thresholds and the value to use for unpriced subscriptions in the editor.
- Choose a contribution count or USD total for the stream. The tree grows and lights up as gifts arrive, with a gold star at goal. New decorations take occupied spots when the tree fills. Earlier donors return to the foreground for dedications.
- Each gift stays for 14 hours in the display browser for its SSN session. A gifted-sub bundle or cumulative TikTok gift streak counts once toward the contribution goal. A growing streak can upgrade its decoration.
- Controls `session`, `password`, `locket`, `parcel`, `subvalue`, `avatars`, `goalby`, `gifts`, `dollars`, `corner`.

**A toast: glasses clink** (`clink`) [Editor](../../../overlays/editor.html?t=clink) / [overlays/templates/thanks.js](../../../overlays/templates/thanks.js)

- Controls `name`, `label`, `drink`, `color`, `ribbon`, `size`, `density`, `pos`, `dim`, `canvas`, `font`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Champagne flutes, Coffee mugs, Tea cups, Soda with ice, Frothy mugs, Pink champagne (vertical)

**Donation banner flyover** (`tipplane`) [Editor](../../../overlays/editor.html?t=tipplane) / [scene](../../../overlays/templates/thanks.js)

- Presets Barnstormer donation flyover and Paper plane thank-you. Choose the aircraft, flight path and banner colours.

**Flying donuts** (`donuttoss`) [Editor](../../../overlays/editor.html?t=donuttoss) / [scene](../../../overlays/templates/impacts.js)

- Presets Pink sprinkle barrage, Chocolate donut toss and Mixed box. Choose an exact or minimum donation and whether to show the donor and amount.

**Illustrated donation animations** [UFO cattle call](../../../overlays/editor.html?t=ufopickup), [Cookie heist](../../../overlays/editor.html?t=cookieheist), [Popcorn panic](../../../overlays/editor.html?t=popcornpanic), [Kraken ink](../../../overlays/editor.html?t=krakenink), [Cuckoo call](../../../overlays/editor.html?t=cuckoocall), [Potion spill](../../../overlays/editor.html?t=potionspill), [Arcade prize claw](../../../overlays/editor.html?t=prizeclaw), [Piñata party](../../../overlays/editor.html?t=pinataparty). [Scenes](../../../overlays/templates/donation-effects.js)

**Holiday donation alerts** [Nutcracker drumroll](../../../overlays/editor.html?t=nutcrackerdrum), [North Pole parcel express](../../../overlays/editor.html?t=northpoleparcel), [Midnight ball drop](../../../overlays/editor.html?t=midnightspire), [Penguin's midnight toast](../../../overlays/editor.html?t=penguintoast), [Frostbite mimic](../../../overlays/editor.html?t=frostmimic). [Scenes](../../../overlays/templates/holiday-donations.js)

**Tomato splat** (`tomatosplat`) and **Breaking glass** (`glassbreak`) [Flying tomatoes](../../../overlays/editor.html?t=tomatosplat) / [Shop window shatter](../../../overlays/editor.html?t=glassbreak) / [scenes](../../../overlays/templates/impacts.js)

- Both support a donor caption, duration, sound and landscape or vertical canvas.

**Cheers: gem cascade** (`cheergems`) [Editor](../../../overlays/editor.html?t=cheergems) / [overlays/templates/rewards.js](../../../overlays/templates/rewards.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `tier`, `size`, `density`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Purple gem cascade, Grey sprinkle, Green thousand, Blue five thousand, Red ten thousand, Rainbow jackpot (vertical)

**Gifted subs: parachute gifts** (`giftdrop`) [Editor](../../../overlays/editor.html?t=giftdrop) / [overlays/templates/rewards.js](../../../overlays/templates/rewards.js)

- Optional session. A gift purchase drops presents for the gifter. Gift recipient notices are skipped.
- Controls `session`, `password`, `name`, `label`, `count`, `wrap`, `size`, `density`, `dim`, `canvas`, `font`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Classic presents, Festive red and green, Neon drop, Pastel party, Gold foil, Classic presents (vertical)

**Level up: pillar of light** (`levelup`) [Editor](../../../overlays/editor.html?t=levelup) / [overlays/templates/thanks.js](../../../overlays/templates/thanks.js)

- Controls `name`, `label`, `count`, `look`, `color`, `size`, `density`, `pos`, `dim`, `canvas`, `font`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Arcane gold, Frost, three months, Crimson rank up, Cosmic violet, Pixel level up, Emerald streak (vertical)

**Likes & shares: sticker pop** (`stickerpop`) [Editor](../../../overlays/editor.html?t=stickerpop) / [overlays/templates/thanks.js](../../../overlays/templates/thanks.js)

- Controls `playon`, `session`, `password`, `name`, `label`, `art`, `color`, `pos`, `size`, `dim`, `canvas`, `font`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Heart for a like, Thumbs-up, bottom left, Share arrow, top middle, First message bubble, Paw print, bottom right, Wave hello (vertical), Live like heart, Live share arrow

**Mega moment: dragon flyby** (`dragon`) [Editor](../../../overlays/editor.html?t=dragon) / [overlays/templates/megafx.js](../../../overlays/templates/megafx.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `look`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `intensity`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Red fire dragon, Frost dragon, Jade serpent, Shadow dragon, Golden dragon, Red dragon (vertical)

**Mega moment: lightning storm** (`storm`) [Editor](../../../overlays/editor.html?t=storm) / [overlays/templates/megafx.js](../../../overlays/templates/megafx.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `look`, `rain`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `intensity`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets White-blue lightning storm, Violet storm, Toxic green storm, Red storm, Golden storm, Lightning storm (vertical)

**Mega moment: meteor strike** (`meteor`) [Editor](../../../overlays/editor.html?t=meteor) / [overlays/templates/megafx.js](../../../overlays/templates/megafx.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `look`, `from`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `intensity`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Fire meteor, Ice comet, Emerald meteor, Golden meteor, Void meteor, Fire meteor (vertical)

**Mega moment: rocket launch** (`launch`) [Editor](../../../overlays/editor.html?t=launch) / [overlays/templates/megafx.js](../../../overlays/templates/megafx.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `look`, `size`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `intensity`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Classic rocket launch, Retro rocket, Sci-fi launch, Toy rocket, Golden rocket, Classic rocket (vertical)

**Mega moment: supernova** (`supernova`) [Editor](../../../overlays/editor.html?t=supernova) / [overlays/templates/megafx.js](../../../overlays/templates/megafx.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `look`, `shape`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `intensity`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Blue-white supernova, Magenta nebula, Golden starburst, Teal supernova, Rainbow starburst, Blue supernova (vertical)

**Mega moment: the vault opens** (`vault`) [Editor](../../../overlays/editor.html?t=vault) / [overlays/templates/megafx.js](../../../overlays/templates/megafx.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `look`, `size`, `density`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `intensity`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Steel bank vault, Golden vault, Dark bronze vault, Sci-fi vault, Ice vault, Steel vault (vertical)

**Neon thank-you sign** (`neonthanks`) [Editor](../../../overlays/editor.html?t=neonthanks) / [overlays/templates/thanks.js](../../../overlays/templates/thanks.js)

- Controls `name`, `label`, `pair`, `color`, `color2`, `shape`, `frame`, `board`, `size`, `pos`, `dim`, `canvas`, `font`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Pink and cyan heart, Warm white on dark brick, Green and yellow on wood, Purple script on a clear sheet, Ice blue on steel mesh, Purple and orange (vertical)

**New follower: heart swarm** (`followburst`) [Editor](../../../overlays/editor.html?t=followburst) / [overlays/templates/rewards.js](../../../overlays/templates/rewards.js)

- Optional session. A follow plays the heart swarm with the follower's name.
- Controls `session`, `password`, `name`, `label`, `shape`, `color`, `color2`, `ribbon`, `size`, `density`, `pos`, `dim`, `canvas`, `font`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Heart swarm, Gold star shower, Big thumbs-up, Paw prints, Snowflake flurry, Purple hearts (vertical)

**New subscriber: badge forge** (`subforge`) [Editor](../../../overlays/editor.html?t=subforge) / [overlays/templates/rewards.js](../../../overlays/templates/rewards.js)

- Optional session. A subscription or renewal forges a badge with the subscriber's name and reported months.
- Controls `session`, `password`, `name`, `label`, `count`, `emblem`, `metal`, `color`, `size`, `density`, `pos`, `dim`, `canvas`, `font`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Gold shield, Silver star, Rose gold crown, Emerald hexagon, Obsidian shield, red glow, Amethyst crown (vertical)

**Raid: the fleet arrives** (`raidfleet`) [Editor](../../../overlays/editor.html?t=raidfleet) / [overlays/templates/thanks.js](../../../overlays/templates/thanks.js)

- Optional session. Incoming raids launch the fleet with the raiding channel and reported party size.
- Controls `session`, `password`, `name`, `label`, `count`, `fleet`, `color`, `color2`, `size`, `density`, `pos`, `dim`, `canvas`, `font`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Paper planes, Airships, gold and red, Rocket ships, Pirate galleons, Little UFOs, Blue paper planes (vertical)

**Tip: treasure chest** (`tipchest`) [Editor](../../../overlays/editor.html?t=tipchest) / [overlays/templates/rewards.js](../../../overlays/templates/rewards.js)

- Controls `session`, `password`, `mindonation`, `name`, `amount`, `label`, `chest`, `loot`, `color`, `size`, `density`, `dim`, `canvas`, `font`, `amountsize`, `namesize`, `onload`, `onshow`, `every`, `length`, `sound`, `volume`
- Presets Pirate chest of gold, Royal chest of gems, Dark iron hoard, Sci-fi cash crate, Chest full of hearts, Pirate chest (vertical)

### Maps

**Day & night world map** (`daynight`) [Editor](../../../overlays/editor.html?t=daynight) / [overlays/templates/maps.js](../../../overlays/templates/maps.js)

- Controls `theme`, `look`, `proj`, `center`, `twilight`, `darkness`, `grid`, `sun`, `places`, `times`, `h12`, `radius`, `font`, `fontsize`
- Presets Atlas, Dot matrix, Paper map, Sunlit globe, Minimal white, Continents, Continents at night

**Real sky light** (`skylight`) [Editor](../../../overlays/editor.html?t=skylight) / [overlays/templates/maps.js](../../../overlays/templates/maps.js)

- Controls `place`, `tz`, `style`, `strength`, `height`, `weather`, `info`, `units`
- Presets Sky glow, Window to the sky, Subtle tint, Tokyo edges

**Where's the sun** (`sunpath`) [Editor](../../../overlays/editor.html?t=sunpath) / [overlays/templates/maps.js](../../../overlays/templates/maps.js)

- Controls `place`, `tz`, `label`, `style`, `h12`, `bg`, `bgopacity`, `fg`, `sun`, `font`, `fontsize`
- Presets Sun path, Daylight ring, Sky compass, Southern sun

### Pets

Choose **Wake on** in [Stream pets](../../../overlays/editor.html?t=pets&wake=donations), Nap corner, Cartoon cat, Pip the little owl, Maple the sleepy fox, Ember the little dragon or Clover. **Donations only** includes tips, Super Chats, Super Stickers, Bits and paid gifts. Enter an SSN session ID for live viewer events. Use **Custom** for separate reactions to subscriptions, follows, commands, other events or a timer. OBS events and timers work without a session. Use **Test** beside a custom event to preview its reaction.

**Play on** uses the same controls for Seasonal corner visitors, Character parade, Santa's sleigh fly-by and the dog in [Lane three](../../../overlays/editor.html?t=pixelscenes&scene=flamingo). Other pixel scenes keep their usual routines.

- Shared controls [pet-events.js](../../../overlays/templates/pet-events.js) uses `wake=donations`, `wakematch` (minimum or exact), `wakemin` and `wakemax` (exclusive, zero for no limit) in USD. For `wake=custom`, the editor builds `wakerules`. Bubble text can include `{name}` and `{amount}`.
- Use **Copy link** to include the masked `session` and optional `password` in the OBS link. Setting the Stream pets timer to zero only stops scheduled wake-ups.

**Clover the garden bunny** (`clover`) [Editor](../../../overlays/editor.html?t=clover) / [template](../../../overlays/templates/clover.js)

- Preset Clover's meadow, a 384 x 256 transparent pet for OBS. Bits and donations feed Clover, gifts bring a toy, subscriptions give head rubs and follows get a happy hop. Each reward can be reassigned or turned off.
- The first meal plants a seedling. Meals at least 45 minutes after the last growth, or on a new local day, grow buds and flowers in three plots. The first meal of each feeding week brings a woodland visitor. The garden stays in the display browser for that SSN session.
- Feed Clover on different days to help a robin raise a family. Twigs appear on the third feeding day, blue eggs after 14, and chicks after 21. The young birds try their wings after 35 feeding days. Feeding days can be weeks apart.
- A willow ball stays for six hours. A gift worth US$5, one gifted sub, or three paid interactions from the same viewer in seven days earns a plush radish. US$15, three gifted subs, or five paid interactions earn a patchwork quilt. The radish and quilt last seven days. US$50 or ten gifted subs earn a wicker bed for fourteen days.
- Clover plays with her toys, sleeps in her bed and occasionally thinks of a giver by name. The plush and bedding look worn in their final third. A smaller gift leaves the better item in place. Turn off **Show viewer names** to hide dedications and name bubbles.
- Controls `session`, `password`, `donation`, `bits`, `sub`, `gift`, `follow`, `names`, `hints`

**Ember the little dragon** (`ember`) [Editor](../../../overlays/editor.html?t=ember) / [overlays/templates/ember.js](../../../overlays/templates/ember.js)

- Ember peeks up on scene changes and sneezes fire when you go live. Choose **Donations only** for a fiery sneeze or **Custom** to trigger a peek, wing stretch or crystal glow.
- Controls `scales`, `crystal`, `size`, `corner`, `smoke`, `sleepy`
- Presets Ember and the sunstone, Midnight frost, Lavender dream

**Maple the sleepy fox** (`fox`) [Editor](../../../overlays/editor.html?t=fox) / [overlays/templates/fox.js](../../../overlays/templates/fox.js)

- Maple perks up on a scene change and waves when you go live. Choose **Donations only** for a tail hug or set **Custom** to catch a leaf on her nose.
- Controls `coat`, `light`, `size`, `corner`, `sleepy`
- Presets Maple at sunset, Arctic moon, Silver sunrise

**Pip the little owl** (`owl`) [Editor](../../../overlays/editor.html?t=owl) / [overlays/templates/owl.js](../../../overlays/templates/owl.js)

- Pip tilts his head on scene changes and flutters his wings when you go live. Use **Custom** to add a wink or follow a firefly. Turn off **Branch** to perch Pip on a frame.
- Controls `light`, `size`, `corner`, `branch`, `sleepy`
- Presets Pip at dusk, Moonlit perch

**Nap corner** (`napcorner`) [Editor](../../../overlays/editor.html?t=napcorner) / [overlays/templates/party.js](../../../overlays/templates/party.js)

- Controls `pet`, `coat`, `dogcoat`, `bed`, `extra`, `lights`, `zzz`, `label`, `font`, `fontsize`
- Presets Cat in a basket, Pup on a cushion, Black cat, candle, Box cat, Best friends, Fairy-light nap, Husky nap, lurk mode

**Stream pets** (`pets`) [Editor](../../../overlays/editor.html?t=pets) / [overlays/templates/pets.js](../../../overlays/templates/pets.js)

- Controls `animal`, `coat`, `hat`, `name`, `animal2`, `coat2`, `hat2`, `size`, `sleepy`, `every`, `toy`, `flies`, `pee`, `bed`, `home`, `onscene`, `scenesay`, `scenesmart`, `scenerules`, `onlive`, `livetext`, `milestones`, `socials`, `icons`, `line`, `linecolor`, `tagbg`, `tagfg`, `clip`, `floor`, `font`, `fontsize`, `bubblebg`, `bubblefg`
- Presets Napping cat, Good dog, Cat & dog, Black cat in a box, Bunny meadow, Fox den, Husky zoomies, Capybara, unbothered, Trash panda, Red panda, Gamer cat (headphones), Shiba & tuxedo cat, Party animals, Royal corgi-ish (crown), Just a pet (no socials), Halloween black cat, Christmas pup, Sleepy cat, fairy lights, Two sleepy pups, Cat nap (no socials)
- [themes.js](../../../overlays/templates/themes.js) adds Halloween black cat, Christmas pup.
- [party.js](../../../overlays/templates/party.js) adds Sleepy cat, fairy lights, Two sleepy pups, Cat nap (no socials).

### Reacts to OBS

**BRB timer (starts itself)** (`scenetimer`) [Editor](../../../overlays/editor.html?t=scenetimer) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `when`, `mode`, `minutes`, `label`, `labeldown`, `donetext`, `hide`, `stack`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `font`, `fontsize`, `align`
- Presets Away for…, Back in 5, Cozy break, Arcade continue?, Neon pause

**Grows during the stream** (`growth`) [Editor](../../../overlays/editor.html?t=growth) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `kind`, `hours`, `height`, `density`, `start`, `gap`, `sway`, `key`
- Presets Wildflowers, Grass, Dandelions, Creeping vines, Mushroom patch, Crystal cave, Snow day

**LIVE / REC badges** (`status`) [Editor](../../../overlays/editor.html?t=status) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `showlive`, `showrec`, `showreplay`, `livetext`, `rectext`, `replaytext`, `offtext`, `style`, `livecolor`, `reccolor`, `fg`, `font`, `fontsize`, `align`
- Presets Pills, Broadcast boxes, Minimal dots

**Scene name card** (`scenename`) [Editor](../../../overlays/editor.html?t=scenename) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `names`, `prefix`, `stay`, `onload`, `anim`, `fx`, `fx1`, `fx2`, `fx3`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `font`, `fontsize`, `align`
- Presets Clean card, Neon sign, Game title

**Show rundown** (`rundown`) [Editor](../../../overlays/editor.html?t=rundown) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `title`, `items`, `ticks`, `showtime`, `layout`, `dim`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `font`, `fontsize`, `align`
- Presets Today's show, Progress row, Podcast segments, Game night levels, Cozy to-do, Cue Desk show rundown

**Slow colour drift** (`ambient`) [Editor](../../../overlays/editor.html?t=ambient) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `style`, `palette`, `minutes`, `strength`, `size`
- Presets Sunset edges, Vaporwave corners, Ocean floor glow, Rainbow frame, Real sky

**Stream recap card** (`recap`) [Editor](../../../overlays/editor.html?t=recap) / [overlays/templates/obs.js](../../../overlays/templates/obs.js)

- Controls `title`, `show`, `when`, `live`, `changes`, `clips`, `top`, `footer`, `gap`, `key`, `fx`, `fx1`, `fx2`, `fx3`, `bg`, `bgopacity`, `fg`, `accent`, `radius`, `font`, `fontsize`, `align`
- Presets Thanks for watching, GG stats, Cozy goodnight, Broadcast sign-off, Neon outro

### Countries & holidays

**Christmas webcam frame** (`xmasframe`) [Editor](../../../overlays/editor.html?t=xmasframe) / [overlays/templates/winterfx.js](../../../overlays/templates/winterfx.js)

- Controls `style`, `color`, `color2`, `width`, `radius`, `inset`, `snow`, `animate`, `tag`, `tagbg`, `tagfg`, `font`, `fontsize`
- Presets Candy cane frame, Pine garland frame, Gift wrapped, Snow and icicles, Gingerbread frame, Green candy cane

**Country flag** (`flag`) [Editor](../../../overlays/editor.html?t=flag) / [overlays/templates/themes.js](../../../overlays/templates/themes.js)

- Controls `country`, `style`, `opacity`, `darken`, `speed`, `text`, `fg`, `font`, `fontsize`
- Presets Patriot black & white, Canada waving, USA waving, Brazil waving, Germany faded, Mexico badge, UK ribbon, Japan pennant, Philippines waving, India waving, Australia faded

**Falling presents & ornaments** (`xmasfall`) [Editor](../../../overlays/editor.html?t=xmasfall) / [overlays/templates/winterfx.js](../../../overlays/templates/winterfx.js)

- Controls `kind`, `mode`, `amount`, `size`, `speed`, `spin`, `flakes`
- Presets Falling presents & ornaments, Raining presents, Hanging ornaments, Candy shower, Hanging stars & snowflakes, Gentle ornaments

**Holiday decorations** (`seasonal`) [Editor](../../../overlays/editor.html?t=seasonal) / [overlays/templates/themes.js](../../../overlays/templates/themes.js)

- Controls `kind`, `amount`, `size`, `every`
- Presets Cobwebs & spider, Bat swarm, Pumpkin patch, Christmas lights, Pine garland, Snowfall, Autumn leaves, New Year confetti, New Year fireworks

**Santa's sleigh fly-by** (`sleighflyby`) [Editor](../../../overlays/editor.html?t=sleighflyby) / [overlays/templates/winterfx.js](../../../overlays/templates/winterfx.js)

- Controls `every`, `duration`, `path`, `dir`, `height`, `size`, `team`, `trail`, `drops`
- Presets Sleigh fly-by, Loop-the-loop, Low pass with presents, Tiny sleigh in the distance

**Seasonal effects** (`seasonfx`) [Editor](../../../overlays/editor.html?t=seasonfx) / [overlays/templates/seasondecor.js](../../../overlays/templates/seasondecor.js)

- Controls `kind`, `amount`, `size`, `speed`, `where`, `sun`, `color`
- Presets Cherry blossom corners, Butterflies, Fireflies at dusk, Summer sun rays, Tropical corners, Floating hearts, Paper lanterns, Hot-air balloons, Falling shamrocks, Spring rain, Party bunting, Autumn maple corners, Frosted corners, Blossoms all around, Tropical frame, Golden lanterns, Blue morpho butterflies, Heavy rain, Pastel bunting, Frosted window

**Seasonal scene strip** (`seasonstrip`) [Editor](../../../overlays/editor.html?t=seasonstrip) / [overlays/templates/seasondecor.js](../../../overlays/templates/seasondecor.js)

- Controls `scene`, `height`, `busy`, `speed`, `seed`, `drift`
- Presets Spring garden, Summer beach, Autumn harvest, Halloween graveyard, Easter meadow, Valentine's garden, St. Patrick's Day, Busy beach day, Thanksgiving harvest (tall), Haunted graveyard (tall), Quiet spring meadow

**Winter village strip** (`winterstrip`) [Editor](../../../overlays/editor.html?t=winterstrip) / [overlays/templates/winterstrip.js](../../../overlays/templates/winterstrip.js)

- Controls `scene`, `height`, `busy`, `speed`, `seed`, `snowfall`, `santa`, `truck`
- Presets Christmas town, Snow day, Town and snow field, Busy Christmas market, Quiet snowy field, Tall winter strip

### Cute & fun

**Bouncing logo** (`bounce`) [Editor](../../../overlays/editor.html?t=bounce) / [overlays/templates/extra.js](../../../overlays/templates/extra.js)

- Controls `text`, `image`, `speed`, `recolor`, `corner`, `fg`, `font`, `fontsize`
- Presets BRB screensaver, Bouncing cat, Pixel AFK

**Campfire** (`campfire`) [Editor](../../../overlays/editor.html?t=campfire) / [overlays/templates/party.js](../../../overlays/templates/party.js)

- Controls `style`, `intensity`, `sparks`, `glow`, `color`
- Presets Campfire, Fireplace, Candles, Spooky green fire, Magic fire

**Cartoon cat** (`cat`) [Editor](../../../overlays/editor.html?t=cat) / [overlays/templates/fun.js](../../../overlays/templates/fun.js)

- Controls `pose`, `fur`, `size`, `pos`, `peekaboo`, `every`, `messages`, `hold`, `bubblebg`, `bubblefg`, `font`, `fontsize`
- Presets Peeking orange, Black cat says hi, Sitting grey, Napping calico, Peekaboo white

**Character parade** (`parade`) [Editor](../../../overlays/editor.html?t=parade) / [overlays/templates/party.js](../../../overlays/templates/party.js)

- Controls `count`, `gap`, `speed`, `size`, `names`, `talk`, `theme`, `ground`, `font`, `fontsize`
- Presets Everyone, On the sidewalk, Spooky parade, Holiday parade, Heroes

**Confetti & money rain** (`skyfall`) [Editor](../../../overlays/editor.html?t=skyfall) / [overlays/templates/party.js](../../../overlays/templates/party.js)

- Controls `kind`, `amount`, `speed`, `size`, `depth`, `mode`, `every`, `onshow`, `colors`
- Presets Confetti, Making it rain, Gold coins, Bills & coins burst, Gold & white confetti, Sakura petals, Autumn leaves, Gentle snow, Blizzard, Big soft flakes, Falling leaves (heavy), Party streamers, New year gold

**Fairy-light garland** (`garland`) [Editor](../../../overlays/editor.html?t=garland) / [overlays/templates/party.js](../../../overlays/templates/party.js)

- Controls `loops`, `sag`, `bulbs`, `bulb`, `colors`, `wire`, `twinkle`, `flip`, `leaves`
- Presets Warm fairy lights, Rainbow globes, Christmas bulbs, Cool white, Halloween lights, Bottom string

**Fish tank** (`fishtank`) [Editor](../../../overlays/editor.html?t=fishtank) / [overlays/templates/extra.js](../../../overlays/templates/extra.js)

- Controls `shape`, `count`, `realistic`, `water`, `water2`, `sand`, `opacity`, `speed`, `label`
- Presets Fish bowl, Office aquarium, Bottom of the screen, Night tank, Realistic bowl, Realistic tank
- [reef.js](../../../overlays/templates/reef.js) adds Realistic bowl, Realistic tank.

**Floating emoji** (`floaties`) [Editor](../../../overlays/editor.html?t=floaties) / [overlays/templates/fun.js](../../../overlays/templates/fun.js)

- Controls `emoji`, `rate`, `size`, `speed`, `sway`, `dir`
- Presets Hearts, Snowfall, Party, Cat paws

**Image slideshow** (`slideshow`) [Editor](../../../overlays/editor.html?t=slideshow) / [overlays/templates/extra.js](../../../overlays/templates/extra.js)

- Controls `images`, `captions`, `hold`, `fit`, `transition`, `radius`, `shuffle`, `font`, `fontsize`
- Presets Fade, Photo pile, Sponsor slow zoom

**Kaiju city** (`kaiju`) [Editor](../../../overlays/editor.html?t=kaiju) / [overlays/templates/kaiju.js](../../../overlays/templates/kaiju.js)

- Controls `socials`, `signs`, `skin`, `glow`, `monstersize`, `breath`, `citysize`, `speed`
- Presets Kaiju attack, Red-eyed beast, Purple menace

### Music & DJ

**Beat visualizer** (`visualizer`) [Editor](../../../overlays/editor.html?t=visualizer) / [overlays/templates/music.js](../../../overlays/templates/music.js)

- Controls `bpm`, `energy`, `style`, `bands`, `c1`, `c2`, `c3`, `glow`, `center`, `bg`
- Presets Neon bars, Mirrored club, Radial logo ring, Waveform, LED equalizer, Sunset bars, Monochrome

**BPM beat counter** (`bpm`) [Editor](../../../overlays/editor.html?t=bpm) / [overlays/templates/music.js](../../../overlays/templates/music.js)

- Controls `bpm`, `label`, `phrase`, `style`, `accent`, `fg`, `font`, `fontsize`
- Presets Club display, Neon pulse, Minimal

**DJ booth** (`decks`) [Editor](../../../overlays/editor.html?t=decks) / [overlays/templates/music.js](../../../overlays/templates/music.js)

- Controls `layout`, `finish`, `rpm`, `bpm`, `label1`, `label2`, `brand`, `accent`, `accent2`, `font`
- Presets Two turntables, Black vinyl decks, CDJ setup, Single turntable, Single CDJ

**Now playing / track ID** (`nowplaying`) [Editor](../../../overlays/editor.html?t=nowplaying) / [overlays/templates/music.js](../../../overlays/templates/music.js)

- Controls `tracks`, `hold`, `label`, `style`, `art`, `bpm`, `bg`, `bgopacity`, `fg`, `accent`, `font`, `fontsize`
- Presets Spinning vinyl, Mixtape cassette, Glass card, Minimal track ID, Throwback neon, Velvet FM Now Playing, Sidecut dubplate track ID

### Live data & trivia

**Crypto prices** (`crypto`) [Editor](../../../overlays/editor.html?t=crypto) / [overlays/templates/live.js](../../../overlays/templates/live.js)

- Controls `coins`, `currency`, `layout`, `speed`, `label`, `bg`, `bgopacity`, `fg`, `accent`, `font`, `fontsize`
- Presets Crypto ticker, Price cards

**Dad joke** (`dadjoke`) [Editor](../../../overlays/editor.html?t=dadjoke) / [overlays/templates/live.js](../../../overlays/templates/live.js)

- Controls `every`, `delay`, `title`, `bg`, `bgopacity`, `fg`, `accent`, `font`, `fontsize`
- Presets Dad joke card, Dark joke card

**Data from a link** (`remotedata`) [Editor](../../../overlays/editor.html?t=remotedata) / [overlays/templates/live.js](../../../overlays/templates/live.js)

- Controls `url`, `mode`, `cell`, `template`, `display`, `label`, `refresh`, `speed`, `sep`, `bg`, `bgopacity`, `fg`, `accent`, `font`, `fontsize`
- Presets Google Sheet value, Ticker from a text file, Rotating lines

**News ticker** (`newsticker`) [Editor](../../../overlays/editor.html?t=newsticker) / [overlays/templates/live.js](../../../overlays/templates/live.js)

- Controls `source`, `label`, `count`, `speed`, `sep`, `bg`, `bgopacity`, `fg`, `accent`, `font`, `fontsize`
- Presets World news, On this day, Tech headlines

**Top songs chart** (`topsongs`) [Editor](../../../overlays/editor.html?t=topsongs) / [overlays/templates/live.js](../../../overlays/templates/live.js)

- Controls `country`, `count`, `layout`, `hold`, `title`, `bg`, `bgopacity`, `fg`, `accent`, `font`, `fontsize`
- Presets Chart countdown, Top 10 list, Canada chart

**Trivia** (`trivia`) [Editor](../../../overlays/editor.html?t=trivia) / [overlays/templates/live.js](../../../overlays/templates/live.js)

- Optional session. Viewers can submit a letter or answer text. The reveal names the first correct viewer. Each viewer gets one valid guess per round.
- Controls `session`, `password`, `category`, `difficulty`, `think`, `reveal`, `pause`, `style`, `font`, `fontsize`
- Presets Game show, Video game trivia, Music trivia, Chalkboard quiz

### Channel page art

**Channel panels** (`panels`) [Download editor](../../../overlays/editor.html?t=panels) / [overlays/templates/channelart.js](../../../overlays/templates/channelart.js)

- Controls `theme`, `c1`, `c2`, `c3`, `c4`, `font`, `bodyfont`, `size`, `mode`, `same`, `icons`, `res`, `abouth`, `aboutx`, `rulesh`, `rulesx`, `rulesn`, `soch`, `socials`, `socicons`, `schedh`, `schedx`, `tiph`, `tipx`, `tiplink`, `ex1h`, `ex1x`, `ex1i`, `ex2h`, `ex2x`, `ex2i`
- Presets Neon panels, Aurora glass panels, Kawaii panels, Clean broadcast panels, Pixel arcade panels, Notebook panels, Comic panels, Brush stroke panels, Minimal dark panels, Minimal light panels, Toxic green neon panels, Sunset glass panels, Esports red panels, Ocean brush panels, Mint kawaii panels, Title strips (text goes on the site)

**Offline screen & banners** (`channelbanner`) [Download editor](../../../overlays/editor.html?t=channelbanner) / [overlays/templates/channelart.js](../../../overlays/templates/channelart.js)

- Controls `kind`, `title`, `sub`, `lines`, `socials`, `socicons`, `theme`, `c1`, `c2`, `c3`, `c4`, `font`, `bodyfont`, `size`
- Presets Neon offline screen, Aurora glass offline screen, Kawaii offline screen, Clean broadcast offline screen, Pixel arcade offline screen, Notebook offline screen, Comic offline screen, Brush stroke offline screen, Minimal offline screen, Twitch profile banner (aurora), Twitch profile banner (neon), YouTube banner (clean broadcast), YouTube banner (kawaii)

### Shared template files

These scripts load with the gallery and provide helpers, presets, tags or effects to the registered templates.

- [overlays/templates/cornerkit.js](../../../overlays/templates/cornerkit.js)
- [overlays/templates/corners-cozy.js](../../../overlays/templates/corners-cozy.js)
- [overlays/templates/corners-crystal.js](../../../overlays/templates/corners-crystal.js)
- [overlays/templates/corners-harvest.js](../../../overlays/templates/corners-harvest.js)
- [overlays/templates/corners-haunt.js](../../../overlays/templates/corners-haunt.js)
- [overlays/templates/corners-lights.js](../../../overlays/templates/corners-lights.js)
- [overlays/templates/corners-love.js](../../../overlays/templates/corners-love.js)
- [overlays/templates/corners-party.js](../../../overlays/templates/corners-party.js)
- [overlays/templates/corners-spring.js](../../../overlays/templates/corners-spring.js)
- [overlays/templates/corners-tropic.js](../../../overlays/templates/corners-tropic.js)
- [overlays/templates/corners-winter.js](../../../overlays/templates/corners-winter.js)
- [overlays/templates/corners-xmas.js](../../../overlays/templates/corners-xmas.js)
- [overlays/templates/countries.js](../../../overlays/templates/countries.js)
- [overlays/templates/engines.js](../../../overlays/templates/engines.js)
- [overlays/templates/frames2.js](../../../overlays/templates/frames2.js)
- [overlays/templates/fxkit.js](../../../overlays/templates/fxkit.js)
- [overlays/templates/games.js](../../../overlays/templates/games.js)
- [games/petrig.js](../../../games/petrig.js)
- [overlays/templates/photo-room-motion.js](../../../overlays/templates/photo-room-motion.js)
- [overlays/templates/reef.js](../../../overlays/templates/reef.js)
- [overlays/templates/seasons.js](../../../overlays/templates/seasons.js)
- [overlays/templates/seasontags.js](../../../overlays/templates/seasontags.js)
- [overlays/templates/winter.js](../../../overlays/templates/winter.js)
- [overlays/templates/winterscenes.js](../../../overlays/templates/winterscenes.js)

## Reactions Overlay

Choose a **Like style** beside the preview. The choices are Classic hearts, Pixel hearts, Emoji mix, Platform reaction, Neon hearts, Bubble hearts, Comic pop and Gold stars. Use **Quantity** for a single icon or burst and **Direction** to rise or fall. Use **Minimum likes per combo** to release the effect when a TikTok viewer reaches the selected number of taps. Ten seconds between batches starts a new combo. [Reactions Overlay](../../../reactions.html)

Select **Left corner** or **Right corner** under **Align reactions to** for a fixed launch point. **Rise** starts at the bottom and **Fall** starts at the top. Open **Test source reactions** to compare examples from TikTok, YouTube Live, Zoom, eBay Live, MeetMe and Instagram. [Reactions guide](../../reactions-guide.html)

In **Viewer Count & Chat Activity**, choose **Like counter** to show platform totals alone or beside viewers. [Viewer Count overlay](../../../hype.html)

## Animated Multi-Alerts presets

Choose a preset for each alert type in the Multi-Stream Alert Box. [Browse the animated alert gallery](../../overlay-gallery.html?search=animated%20alert).

| Preset | URL style value | Animation |
| --- | --- | --- |
| Arc Strike | `arc-strike` | Lightning snaps the name into place. A follow sends a second arc back over the letters. |
| Signal Decode | `signal-decode` | A scan line resolves scrambled characters into the viewer's name and reveals their message. |
| Afterburn | `afterburn` | Italic lettering brakes against three exhaust trails as the message slides in. |
| Gravity Well | `gravity-well` | Letters spin in from opposite directions and settle between two starlit orbits. |
| Instant Photo | `instant-photo` | The name tumbles into focus as a camera flashes and prints the viewer's portrait. |
| Split-Flap Board | `split-flap` | The top and bottom halves of each letter fold into the viewer's name. |
| Pinball | `pinball` | The name bounces as a chrome ball ricochets between two illuminated bumpers. |
| Koi Pond | `koi-pond` | A brushstroke reveals the message while a watercolor koi swims beneath the name. |

## New Year sticker rewards

Choose packs under Points System > Sticker rewards. [Preview the artwork and motions](../../sticker-gallery.html#pack-midnight) or use `!sticker` with an enabled command.

| Pack | Still | Moving |
| --- | --- | --- |
| Strike Twelve | `midnight` | `ticktock`, `chime` |
| Dance Floor | `mirrorball` | `balldrop`, `boogie` |
| Light the Sky | `fireworks` | `skyburst`, `finale` |

## Illustrated Featured Chat and alert packs

[Spoken tips (NinjaBacker)](../../paid-chat.html) uses the Multi-Stream Alert Box donation preset and sound. Under Money > Shops & support > OBS overlays, choose a voice, preview a sample tip and copy the OBS link.

In Multi-Stream Alert Box, [Choose alert pack](../../alert-effects.html#packs) pairs animated stickers with sounds for follows, subscriptions, donations, Bits and raids. Use `alertpack=honey-rush` with `&beep` for sound. The picker saves custom pairs, gift choices and the larger donation threshold in the OBS link. The same eight built-in packs are available in Sticker rewards.

| Alert pack | alertpack value |
| --- | --- |
| Honey Rush | `honey-rush` |
| Treasure Crit | `treasure-crit` |
| Moon Express | `moon-express` |
| Cozy Paws | `cozy-paws` |
| Pixel Party | `pixel-party` |
| Midnight Magic | `midnight-magic` |
| Confetti Club | `confetti-club` |
| Live Reactions | `live-reactions` |

Choose a pack in Featured Chat or use its per-event artwork in Multi-Alerts. [Preview all six packs](../../overlay-gallery.html?search=illustrated%20theme%20pack).

| Preset | URL style value | Alert artwork |
| --- | --- | --- |
| Riff Riot | `riff-riot` | Backstage passes, gold records and a wall of speakers. |
| Kraken Call | `kraken-call` | A captain for follows, a treasure coin for tips and a pirate ship for raids. |
| Treasure Crit | `treasure-crit` | Heart potions, loot bags and a twenty-sided die. |
| Moon Express | `moon-express` | Heart satellites, orbiting gold and a fleet of flying saucers. |
| Honey Rush | `honey-rush` | A queen bee for subscribers, honey jars for tips and a buzzing swarm for raids. |
| Phantom Waltz | `phantom-waltz` | Spectral lockets, masquerade masks and a candlelit finale. |

## Games and themes

The game name, category and chat example come from [the games catalog](../../../games/catalog.js). The scripts column lists local JavaScript in the same collection loaded directly by the page. The options column shows literal URL keys in that page or those scripts read through the URL parser or arcade option helpers. Shared session and transport options are described in [parameters.md](../../../parameters.md).

### Game pages

| Name and page | Category / chat example | Local scripts | URL keys |
| --- | --- | --- | --- |
| Lantern Lake / [games/lanternlake.html](../../../games/lanternlake.html) | Cooperative (!cast 1, !cast 2 or !cast 3) | [field-trip.js](../../../games/field-trip.js), [lanternlake.js](../../../overlays/templates/lanternlake.js) | `reeltime`, `demo`, `fps`, `calm`, `idleplay`, `session`, `password` |
| Fossil Club / [games/fossilclub.html](../../../games/fossilclub.html) | Cooperative (!dig 1 to !dig 5) | [field-trip.js](../../../games/field-trip.js), [fossilclub.js](../../../overlays/templates/fossilclub.js) | `diglayers`, `demo`, `fps`, `calm`, `idleplay`, `session`, `password` |
| Shutter Safari / [games/shuttersafari.html](../../../games/shuttersafari.html) | Cooperative (!snap 1, !snap 2 or !snap 3) | [field-trip.js](../../../games/field-trip.js), [shuttersafari.js](../../../overlays/templates/shuttersafari.js) | `snaptime`, `demo`, `fps`, `calm`, `idleplay`, `session`, `password` |
| Turbo Bluff / [games/turbobluff.html](../../../games/turbobluff.html) | Party (!lane 1, !lane 2 or !lane 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [retro-arcade.js](../../../games/retro-arcade.js), [turbobluff.js](../../../games/turbobluff.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `lanevote`, `membersonly`, `onlytype`, `quality`, `scale`, `season`, `session` |
| Echo Keep / [games/echokeep.html](../../../games/echokeep.html) | Cooperative (!run UURR (up, down, left, right)) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [retro-arcade.js](../../../games/retro-arcade.js), [echokeep.js](../../../games/echokeep.js) | `align`, `calm`, `casttime`, `demo`, `fps`, `hidetype`, `membersonly`, `onlytype`, `quality`, `scale`, `season`, `session` |
| Honeycomb Pinball / [games/honeycomb.html](../../../games/honeycomb.html) | Party (!grow B2) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [retro-arcade.js](../../../games/retro-arcade.js), [honeycomb.js](../../../games/honeycomb.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `membersonly`, `onlytype`, `quality`, `scale`, `season`, `session`, `tabletime` |
| Vowel Vault / [games/vowelvault.html](../../../games/vowelvault.html) | Puzzle (Type the complete answer) | [break-puzzles.js](../../../games/break-puzzles.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [quiz-clues.js](../../../games/quiz-clues.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `turn` |
| Link Word / [games/linkword.html](../../../games/linkword.html) | Puzzle (Type the missing word) | [break-puzzles.js](../../../games/break-puzzles.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `turn` |
| Mirror Flip / [games/mirrorflip.html](../../../games/mirrorflip.html) | Puzzle (Type the tile number) | [break-puzzles.js](../../../games/break-puzzles.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `turn` |
| Wire Trail / [games/wiretrail.html](../../../games/wiretrail.html) | Puzzle (Type the socket number) | [break-puzzles.js](../../../games/break-puzzles.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `turn` |
| Gem Math / [games/gemmath.html](../../../games/gemmath.html) | Puzzle (Type the total) | [break-puzzles.js](../../../games/break-puzzles.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `turn` |
| Lantern Lift / [games/lanternlift.html](../../../games/lanternlift.html) | Party (Chat or type !rise during an updraft) | [chat-races.js](../../../games/chat-races.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `goal`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `heat` |
| Reef Rush / [games/reefrush.html](../../../games/reefrush.html) | Party (Chat or type !dive or !surface) | [chat-races.js](../../../games/chat-races.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `goal`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `heat` |
| Switchback Sprint / [games/skiweave.html](../../../games/skiweave.html) | Party (Chat or type !left or !right) | [chat-races.js](../../../games/chat-races.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `goal`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `heat` |
| Orbit Dash / [games/orbitdash.html](../../../games/orbitdash.html) | Party (Chat or type !boost when ready) | [chat-races.js](../../../games/chat-races.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js) | `align`, `calm`, `demo`, `fps`, `goal`, `hidetype`, `membersonly`, `onlytype`, `scale`, `season`, `session`, `heat` |
| Counterweight / [games/counterweight.html](../../../games/counterweight.html) | Puzzle (1 to 4) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [counterweight.js](../../../games/counterweight.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Signal Box / [games/signalbox.html](../../../games/signalbox.html) | Cooperative (1 or 2 to switch, 3 to dispatch) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [signalbox.js](../../../games/signalbox.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Shadow Theatre / [games/shadowtheatre.html](../../../games/shadowtheatre.html) | Puzzle (1 to 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [shadowtheatre.js](../../../games/shadowtheatre.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Creature Choir / [games/creaturechoir.html](../../../games/creaturechoir.html) | Creative (!sing frog 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [creaturechoir.js](../../../games/creaturechoir.js) | `align`, `bpm`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `sound`, `subsonly`, `turn` |
| Dead Letter Office / [games/deadletteroffice.html](../../../games/deadletteroffice.html) | Puzzle (1 to 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [deadletteroffice.js](../../../games/deadletteroffice.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Tide Market / [games/tidemarket.html](../../../games/tidemarket.html) | Cooperative (1 to 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [tidemarket.js](../../../games/tidemarket.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Night Courier / [games/nightcourier.html](../../../games/nightcourier.html) | Party (1 to 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [nightcourier.js](../../../games/nightcourier.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Prism Press / [games/prismpress.html](../../../games/prismpress.html) | Creative (!ink 1 or !print) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [prismpress.js](../../../games/prismpress.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Pocket Headlines / [games/pocketheadlines.html](../../../games/pocketheadlines.html) | Creative (!write 231, then 1 to 4) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [pocketheadlines.js](../../../games/pocketheadlines.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Backseat Manual / [games/backseatmanual.html](../../../games/backseatmanual.html) | Cooperative (1 to 3 for dials, 4 to print) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [weather-press.js](../../../games/weather-press.js), [backseatmanual.js](../../../games/backseatmanual.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Starline / [games/starline.html](../../../games/starline.html) | Puzzle (Vote for a numbered star) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [starline.js](../../../games/starline.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `shader`, `showonlymembers`, `subsonly`, `turn` |
| Kite Parade / [games/kiteparade.html](../../../games/kiteparade.html) | Creative (!kite diamond sun) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [tabletop.js](../../../games/tabletop.js), [kiteparade.js](../../../games/kiteparade.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Battlefield Mayhem / [battle.html](../../../battle.html) | Teams (!join) |  | `id`, `lanonly`, `lobby`, `lobbytime`, `localserver`, `nocomputers`, `password`, `s`, `server`, `server2`, `server3`, `session`, `v` |
| Spam Power / [games.html](../../../games.html) | Party (Hello crew!) |  | `chroma`, `darkmode`, `demo`, `lanonly`, `localserver`, `password`, `room`, `server`, `server2`, `server3`, `session`, `transparent`, `v` |
| Chat Aquarium / [games/aquarium.html](../../../games/aquarium.html) | Show (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [aquarium.js](../../../games/aquarium.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `idle`, `membersonly`, `minutes`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `water` |
| Beacon Relay / [games/beaconrelay.html](../../../games/beaconrelay.html) | Cooperative (!pass) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [relay-scene.js](../../../games/relay-scene.js), [teamplay-engine.js](../../../games/teamplay-engine.js), [teamplay-view.js](../../../games/teamplay-view.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Chaos Mode / [games/chaosmode.html](../../../games/chaosmode.html) | Creative (party chaos boom) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |
| Chat Blocks / [games/chatblocks.html](../../../games/chatblocks.html) | Cooperative (1 to 8, or spin) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [chatblocks.js](../../../games/chatblocks.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Chat Campfire / [games/chatcampfire.html](../../../games/chatcampfire.html) | Hype (Say anything in chat) | [hype-engine.js](../../../games/hype-engine.js), [hype-page.js](../../../games/hype-page.js) | `align`, `chroma`, `demo`, `id`, `membersonly`, `password`, `position`, `room`, `s`, `sensitivity`, `session`, `showonlymembers`, `side`, `size`, `skin`, `style`, `subsonly`, `theme` |
| Chat Crowd / [games/chatcrowd.html](../../../games/chatcrowd.html) | Creative (!jump, !wave, !dance, !hug, !duel) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [crowd-access.js](../../../games/crowd-access.js), [chatcrowd.js](../../../games/chatcrowd.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `crowd`, `id`, `idle`, `max`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Chat Garden / [games/chatgarden.html](../../../games/chatgarden.html) | Creative (flower rose tree) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |
| Chat Mini Golf / [games/chatminigolf.html](../../../games/chatminigolf.html) | Cooperative (1 to 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [chatminigolf.js](../../../games/chatminigolf.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Chat Chess / [games/chatchess.html](../../../games/chatchess.html) | Cooperative (vote a legal move) | [chess-board.js](../../../games/chess-board.js), [chatchess.js](../../../games/chatchess.js), [chess rules](../../../thirdparty/chess-0.10.3.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [fit-card.js](../../../games/fit-card.js) | `align`, `demo`, `hidetype`, `membersonly`, `onlytype`, `password`, `scale`, `session`, `turn` |
| How Smart Is Chat? / [games/chatbrain.html](../../../games/chatbrain.html) | Puzzle (type the answer or its letter) | [group-quiz.js](../../../games/group-quiz.js), [chatbrain.js](../../../games/chatbrain.js), [questions](../../../games/chatbrain-questions.js), [stream packs](../../../games/stream-pack-questions.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [fit-card.js](../../../games/fit-card.js) | `align`, `demo`, `hidetype`, `membersonly`, `onlytype`, `pack`, `password`, `scale`, `session` |
| Mate in One / [games/mateinone.html](../../../games/mateinone.html) | Puzzle | [mateinone.js](../../../games/mateinone.js), [chess-board.js](../../../games/chess-board.js) | `align`, `demo`, `onlytype`, `hidetype`, `scale`, `session`, `turn` |
| Chat vs. the Streamer / [games/chatstreamer.html](../../../games/chatstreamer.html) | Party | [chatstreamer.js](../../../games/chatstreamer.js), [group-quiz.js](../../../games/group-quiz.js), [chatbrain-questions.js](../../../games/chatbrain-questions.js), [stream packs](../../../games/stream-pack-questions.js) | `align`, `demo`, `pack`, `onlytype`, `hidetype`, `scale`, `session` |
| How Many? / [games/howmany.html](../../../games/howmany.html) | Puzzle | [howmany.js](../../../games/howmany.js), [group-quiz.js](../../../games/group-quiz.js) | `align`, `demo`, `onlytype`, `hidetype`, `scale`, `session` |
| Beat Yesterday's Chat / [games/beatyesterday.html](../../../games/beatyesterday.html) | Cooperative | [beatyesterday.js](../../../games/beatyesterday.js), [group-quiz.js](../../../games/group-quiz.js), [daily-score.js](../../../games/daily-score.js) | `align`, `demo`, `onlytype`, `hidetype`, `scale`, `session` |
| Chat Volcano / [games/chatvolcano.html](../../../games/chatvolcano.html) | Hype (Say anything in chat) | [hype-engine.js](../../../games/hype-engine.js), [hype-page.js](../../../games/hype-page.js) | `align`, `chroma`, `demo`, `id`, `membersonly`, `password`, `position`, `room`, `s`, `sensitivity`, `session`, `showonlymembers`, `side`, `size`, `skin`, `style`, `subsonly`, `theme` |
| Chat Wars / [games/chatwars.html](../../../games/chatwars.html) | Teams (!red) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |
| Chicken Royale / [games/chickenroyale.html](../../../games/chickenroyale.html) | Party (!join) |  | `autojoin`, `chroma`, `darkmode`, `demo`, `jointime`, `lanonly`, `maxplayers`, `password`, `room`, `server`, `server2`, `server3`, `session`, `transparent`, `v` |
| Christmas Mouse / [games/christmasmouse.html](../../../games/christmasmouse.html) | Show (!visit) | [arcade-kit.js](../../../games/arcade-kit.js), [seasonal-visitors.js](../../../games/seasonal-visitors.js) | `align`, `calm`, `demo`, `fps`, `id`, `interval`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly` |
| Claw Machine / [games/clawmachine.html](../../../games/clawmachine.html) | Party (!join or 1 to 4) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [clawmachine.js](../../../games/clawmachine.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Clue Drop / [games/cluedrop.html](../../../games/cluedrop.html) | Puzzle (Type the answer in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [quiz-clues.js](../../../games/quiz-clues.js), [quiz-view.js](../../../games/quiz-view.js), [quiz-kit.js](../../../games/quiz-kit.js), [cluedrop.js](../../../games/cluedrop.js) | `align`, `board`, `calm`, `chroma`, `custom`, `demo`, `fps`, `grace`, `id`, `letters`, `level`, `membersonly`, `pack`, `password`, `quality`, `questions`, `room`, `rounds`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `time`, `topic` |
| Cliff Climb / [games/cliffclimb.html](../../../games/cliffclimb.html) | Party (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [cliffclimb.js](../../../games/cliffclimb.js) | `align`, `calm`, `chroma`, `command`, `demo`, `fps`, `gap`, `goal`, `hopcooldown`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Color Symphony / [games/colorsymphony.html](../../../games/colorsymphony.html) | Creative (red blue green) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |
| Color Wars / [games/colorwars.html](../../../games/colorwars.html) | Teams (!red) |  | `demo`, `password`, `session`, `transparent` |
| Comet Rally / [games/cometrally.html](../../../games/cometrally.html) | Teams (!boost) | [ambient-engine.js](../../../games/ambient-engine.js), [ambient-page.js](../../../games/ambient-page.js) | `chroma`, `demo`, `fullscreen`, `id`, `membersonly`, `password`, `room`, `s`, `session`, `showonlymembers`, `subsonly` |
| Cranberry Turkey / [games/cranberryturkey.html](../../../games/cranberryturkey.html) | Show (!visit) | [arcade-kit.js](../../../games/arcade-kit.js), [seasonal-visitors.js](../../../games/seasonal-visitors.js) | `align`, `calm`, `demo`, `fps`, `id`, `interval`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly` |
| Crash / [games/crash.html](../../../games/crash.html) | Points (!bet 50 2.5) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [points-kit.js](../../../games/points-kit.js), [crash.js](../../../games/crash.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `giveaway`, `id`, `localserver`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `server`, `server2`, `session`, `showonlymembers`, `subsonly` |
| Crew Kitchen / [games/crewkitchen.html](../../../games/crewkitchen.html) | Cooperative (!cook tomato) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [kitchen-scene.js](../../../games/kitchen-scene.js), [teamplay-engine.js](../../../games/teamplay-engine.js), [teamplay-view.js](../../../games/teamplay-view.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Crowd Quest / [games/crowdquest.html](../../../games/crowdquest.html) | Cooperative (!vote 2) | [audience-engine.js](../../../games/audience-engine.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `chroma`, `demo`, `id`, `managed`, `membersonly`, `password`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Dancing Parade / [games/dancingparade.html](../../../games/dancingparade.html) | Creative (!join) |  | `demo`, `password`, `session` |
| Derby / [games/derby.html](../../../games/derby.html) | Points (!bet 50 3) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [points-kit.js](../../../games/points-kit.js), [derby.js](../../../games/derby.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `giveaway`, `id`, `localserver`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `server`, `server2`, `session`, `showonlymembers`, `subsonly` |
| Duels / [games/duel.html](../../../games/duel.html) | Points (!duel @name 50) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [points-kit.js](../../../games/points-kit.js), [duel.js](../../../games/duel.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `giveaway`, `id`, `localserver`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `server`, `server2`, `session`, `showonlymembers`, `subsonly` |
| Don't Wake the Dragon / [games/dontwakethedragon.html](../../../games/dontwakethedragon.html) | Party (grab or leave) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [dontwakethedragon.js](../../../games/dontwakethedragon.js) | `align`, `calm`, `demo`, `fps`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Emoji Charades / [games/emojicharades.html](../../../games/emojicharades.html) | Puzzle (Type the answer in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [quiz-emoji.js](../../../games/quiz-emoji.js), [quiz-view.js](../../../games/quiz-view.js), [quiz-kit.js](../../../games/quiz-kit.js), [emojicharades.js](../../../games/emojicharades.js) | `align`, `board`, `calm`, `chroma`, `custom`, `demo`, `fps`, `grace`, `id`, `letters`, `level`, `membersonly`, `pack`, `password`, `quality`, `questions`, `room`, `rounds`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `time`, `topic` |
| Emoji Rain / [games/emojirain.html](../../../games/emojirain.html) | Creative (Use emojis in chat) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |
| Emoji Tower / [games/emojitower.html](../../../games/emojitower.html) | Cooperative (!drop) |  | `demo`, `password`, `session`, `transparent` |
| Encore / [games/encore.html](../../../games/encore.html) | Show (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [encore.js](../../../games/encore.js) | `align`, `calm`, `chroma`, `crowd`, `demo`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Firefly Catch / [games/fireflycatch.html](../../../games/fireflycatch.html) | Puzzle (!catch) | [ambient-engine.js](../../../games/ambient-engine.js), [ambient-page.js](../../../games/ambient-page.js) | `chroma`, `demo`, `fullscreen`, `id`, `membersonly`, `password`, `room`, `s`, `session`, `showonlymembers`, `subsonly` |
| Four in a Row / [games/fourinarow.html](../../../games/fourinarow.html) | Teams (1 to 7) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [fourinarow.js](../../../games/fourinarow.js) | `align`, `calm`, `chroma`, `command`, `demo`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn` |
| Front Row / [games/frontrow.html](../../../games/frontrow.html) | Show (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [frontrow.js](../../../games/frontrow.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `minutes`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `until` |
| Chat Grand Prix / [games/grandprix.html](../../../games/grandprix.html) | Party (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [grandprix.js](../../../games/grandprix.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `password`, `quality`, `racecooldown`, `racegoal`, `racemetric`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Group Photo / [games/groupphoto.html](../../../games/groupphoto.html) | Show (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [groupphoto.js](../../../games/groupphoto.js) | `align`, `calm`, `chroma`, `crowd`, `demo`, `every`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Guess the Sketch / [games/guessthesketch.html](../../../games/guessthesketch.html) | Puzzle (Type the object in chat) | [arcade-kit.js](../../../games/arcade-kit.js), [guess-the-sketch-drawings.js](../../../games/guess-the-sketch-drawings.js), [guessthesketch.js](../../../games/guessthesketch.js) | `align`, `calm`, `demo`, `drawtime`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly` |
| Hype Flight / [games/hypeflight.html](../../../games/hypeflight.html) | Hype (Say anything in chat) | [hype-engine.js](../../../games/hype-engine.js), [hype-page.js](../../../games/hype-page.js) | `align`, `chroma`, `demo`, `id`, `membersonly`, `password`, `position`, `room`, `s`, `sensitivity`, `session`, `showonlymembers`, `side`, `size`, `skin`, `style`, `subsonly`, `theme` |
| Hype Rocket / [games/hyperocket.html](../../../games/hyperocket.html) | Hype (Say anything in chat) | [hype-engine.js](../../../games/hype-engine.js), [hype-page.js](../../../games/hype-page.js) | `align`, `chroma`, `demo`, `id`, `membersonly`, `password`, `position`, `room`, `s`, `sensitivity`, `session`, `showonlymembers`, `side`, `size`, `skin`, `style`, `subsonly`, `theme` |
| Jackpot / [games/jackpot.html](../../../games/jackpot.html) | Points (!bet 50) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [points-kit.js](../../../games/points-kit.js), [jackpot.js](../../../games/jackpot.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `giveaway`, `id`, `localserver`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `server`, `server2`, `session`, `showonlymembers`, `subsonly` |
| Keep It Up / [games/keepitup.html](../../../games/keepitup.html) | Show (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [keepitup.js](../../../games/keepitup.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `minutes`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Last Balloon / [games/lastballoon.html](../../../games/lastballoon.html) | Puzzle (A letter, or the whole word) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [lastballoon-words.js](../../../games/lastballoon-words.js), [lastballoon.js](../../../games/lastballoon.js) | `align`, `calm`, `chroma`, `clue`, `command`, `demo`, `fps`, `id`, `lives`, `membersonly`, `pack`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `turn`, `words` |
| Marble Race / [games/marblerace.html](../../../games/marblerace.html) | Party (!play) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [marblerace.js](../../../games/marblerace.js) | `align`, `calm`, `chroma`, `command`, `demo`, `fps`, `id`, `lobby`, `max`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Maze Raid / [games/mazeraid.html](../../../games/mazeraid.html) | Party (Say anything in chat) | [ambient-engine.js](../../../games/ambient-engine.js), [ambient-page.js](../../../games/ambient-page.js) | `chroma`, `demo`, `fullscreen`, `id`, `membersonly`, `password`, `room`, `s`, `session`, `showonlymembers`, `subsonly` |
| Memory Lane / [games/memorylane.html](../../../games/memorylane.html) | Creative (I remember childhood school friends) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |
| Memory Parade / [games/memoryparade.html](../../../games/memoryparade.html) | Puzzle (!ready) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [memory-scene.js](../../../games/memory-scene.js), [puzzle-party-engine.js](../../../games/puzzle-party-engine.js), [puzzle-party-view.js](../../../games/puzzle-party-view.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Meteor Shield / [games/meteorshield.html](../../../games/meteorshield.html) | Cooperative (!shield red) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [shield-scene.js](../../../games/shield-scene.js), [teamplay-engine.js](../../../games/teamplay-engine.js), [teamplay-view.js](../../../games/teamplay-view.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Minority Club / [games/minorityclub.html](../../../games/minorityclub.html) | Party (!pick sun) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [party-scene.js](../../../games/party-scene.js), [party-engine.js](../../../games/party-engine.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Musical Chairs / [games/musicalchairs.html](../../../games/musicalchairs.html) | Party (!join) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [musicalchairs.js](../../../games/musicalchairs.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `lobby`, `max`, `membersonly`, `music`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `sit`, `subsonly` |
| Number Hunt / [games/numberhunt.html](../../../games/numberhunt.html) | Puzzle (!guess 50) | [party-engine.js](../../../games/party-engine.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `chroma`, `demo`, `id`, `managed`, `membersonly`, `password`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Odd One Out / [games/oddoneout.html](../../../games/oddoneout.html) | Puzzle (!odd 1) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [odd-scene.js](../../../games/odd-scene.js), [puzzle-party-engine.js](../../../games/puzzle-party-engine.js), [puzzle-party-view.js](../../../games/puzzle-party-view.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Peg Drop / [games/pegdrop.html](../../../games/pegdrop.html) | Party (!drop) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [pegdrop.js](../../../games/pegdrop.js) | `align`, `calm`, `chroma`, `command`, `demo`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `round`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Pet Race / [games/petrace.html](../../../games/petrace.html) | Party (!join dog) |  | `demo`, `password`, `session`, `transparent` |
| Phrase Guess / [games/phraseguess.html](../../../games/phraseguess.html) | Private host tool (viewers guess in chat) |  | `demo`, `localserver`, `password`, `server`, `server2`, `session` |
| Pixel Pals / [games/pixelpals.html](../../../games/pixelpals.html) | Creative ([8-bit](../../pixel-pals.html), [Poly 64](../../pixel-pals.html?theme=poly64), [Nintendo NES](../../pixel-pals.html?theme=nes), [Nintendo 64](../../pixel-pals.html?theme=n64), [Crossover Arcade](../../pixel-pals.html?theme=crossover)) | [pixelpals.js](../../../games/pixelpals.js), [pixelpals-art.js](../../../games/pixelpals-art.js), [pixelpals-64.js](../../../games/pixelpals-64.js), [pixelpals-console.js](../../../games/pixelpals-console.js), [pixelpals-crossover.js](../../../games/pixelpals-crossover.js), [pixelpals-adventure.js](../../../games/pixelpals-adventure.js), [crowd-kit.js](../../../games/crowd-kit.js), [crowd-access.js](../../../games/crowd-access.js), [arcade-kit.js](../../../games/arcade-kit.js) | `theme`, `demo`, `session`, `password`, `crowd`, `idle`, `max`, `names`, `scale`, `street`, `noauto`, `sprites`, `palpack`, `palscene`, `palplatforms`, `palspeed`, `palbottom`, `palbubbles`, `palicons`, `palink`, `paltip`, `palpower`, `palrewards`, `palcommands`, `palcast`, `palfavorites`, `palentrance`, `palfps`, `calm`, `onlytype`, `hidetype`, `membersonly`, `chroma`, `fps`, `quality` |
| Pixel Battle / [games/pixelbattle.html](../../../games/pixelbattle.html) | Creative (red 3 4) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |
| Winners' Podium / [games/podium.html](../../../games/podium.html) | Show (!stars) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [podium.js](../../../games/podium.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `top` |
| Predictions / [games/predictions.html](../../../games/predictions.html) | Points (!bet 50 1) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [points-kit.js](../../../games/points-kit.js), [predictions.js](../../../games/predictions.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `giveaway`, `id`, `localserver`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `server`, `server2`, `session`, `showonlymembers`, `subsonly` |
| Quake City / [games/quakecity.html](../../../games/quakecity.html) | Hype (Say anything in chat) | [hype-engine.js](../../../games/hype-engine.js), [hype-page.js](../../../games/hype-page.js) | `align`, `chroma`, `demo`, `id`, `membersonly`, `password`, `position`, `room`, `s`, `sensitivity`, `session`, `showonlymembers`, `side`, `size`, `skin`, `style`, `subsonly`, `theme` |
| Quiz Night / [games/quiznight.html](../../../games/quiznight.html) | Puzzle (Type the answer in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [quiz-clues.js](../../../games/quiz-clues.js), [quiz-emoji.js](../../../games/quiz-emoji.js), [quiz-flags.js](../../../games/quiz-flags.js), [quiz-view.js](../../../games/quiz-view.js), [quiz-kit.js](../../../games/quiz-kit.js), [quiznight.js](../../../games/quiznight.js) | `align`, `board`, `calm`, `chroma`, `custom`, `demo`, `fps`, `grace`, `id`, `letters`, `level`, `membersonly`, `pack`, `password`, `quality`, `questions`, `room`, `rounds`, `s`, `scale`, `season`, `session`, `showonlymembers`, `style`, `subsonly`, `time`, `topic` |
| Quick Call / [games/quickcall.html](../../../games/quickcall.html) | Party (!quick) | [quickcall-engine.js](../../../games/quickcall-engine.js), [fit-card.js](../../../games/fit-card.js), [quickcall.js](../../../games/quickcall.js) | `align`, `chroma`, `demo`, `id`, `membersonly`, `password`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly` |
| Red Light, Green Light / [games/redlightgreenlight.html](../../../games/redlightgreenlight.html) | Party (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [redlightgreenlight.js](../../../games/redlightgreenlight.js) | `align`, `back`, `calm`, `chroma`, `command`, `demo`, `fps`, `goal`, `grace`, `green`, `id`, `max`, `membersonly`, `password`, `quality`, `red`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Rhythm Pulse / [games/rhythmpulse.html](../../../games/rhythmpulse.html) | Creative (kick snare boom) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent`, `volume` |
| Rock Paper Showdown / [games/rockpapershowdown.html](../../../games/rockpapershowdown.html) | Party (!throw rock) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [party-scene.js](../../../games/party-scene.js), [party-engine.js](../../../games/party-engine.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Roll Call / [games/rollcall.html](../../../games/rollcall.html) | Show (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [rollcall.js](../../../games/rollcall.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `minutes`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `until` |
| Game Rotation / [games/rotation.html](../../../games/rotation.html) | Show (1, 2 or 3 to vote) | [catalog.js](../../../games/catalog.js), [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [rotation.js](../../../games/rotation.js), [lineups](../../../games/stream-packs.js) | `align`, `calm`, `demo`, `every`, `fps`, `games`, `id`, `lineup`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `shuffle`, `subsonly`, `vote` |
| Chat Quake / [games/seismograph.html](../../../games/seismograph.html) | Hype (Say anything in chat) | [hype-engine.js](../../../games/hype-engine.js), [hype-page.js](../../../games/hype-page.js) | `align`, `chroma`, `demo`, `id`, `membersonly`, `password`, `position`, `room`, `s`, `sensitivity`, `session`, `showonlymembers`, `side`, `size`, `skin`, `style`, `subsonly`, `theme` |
| Signal Lock / [games/signallock.html](../../../games/signallock.html) | Puzzle (!code 1234) | [audience-engine.js](../../../games/audience-engine.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `chroma`, `demo`, `id`, `managed`, `membersonly`, `password`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Sky Drop / [games/skydrop.html](../../../games/skydrop.html) | Party (!jump) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [skydrop.js](../../../games/skydrop.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `password`, `quality`, `room`, `round`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Slots / [games/slots.html](../../../games/slots.html) | Points (!spin 10) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [points-kit.js](../../../games/points-kit.js), [slots.js](../../../games/slots.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `giveaway`, `id`, `localserver`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `server`, `server2`, `session`, `showonlymembers`, `subsonly` |
| Sneak Peek / [games/sneakpeek.html](../../../games/sneakpeek.html) | Puzzle (Type the answer in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [quiz-emoji.js](../../../games/quiz-emoji.js), [quiz-flags.js](../../../games/quiz-flags.js), [quiz-view.js](../../../games/quiz-view.js), [quiz-kit.js](../../../games/quiz-kit.js), [sneakpeek.js](../../../games/sneakpeek.js) | `align`, `board`, `calm`, `chroma`, `custom`, `demo`, `fps`, `grace`, `id`, `letters`, `level`, `membersonly`, `pack`, `password`, `quality`, `questions`, `room`, `rounds`, `s`, `scale`, `season`, `session`, `showonlymembers`, `style`, `subsonly`, `time`, `topic` |
| Snowball Fight / [games/snowballfight.html](../../../games/snowballfight.html) | Teams (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [snowballfight.js](../../../games/snowballfight.js) | `align`, `calm`, `chroma`, `command`, `demo`, `fps`, `hp`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `skin`, `spread`, `subsonly` |
| Spot the Change / [games/spotthechange.html](../../../games/spotthechange.html) | Puzzle (Type the object in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [arcade-display.js](../../../games/arcade-display.js), [spotthechange.js](../../../games/spotthechange.js) | `align`, `calm`, `demo`, `fps`, `guess`, `hidetype`, `id`, `membersonly`, `onlytype`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `study`, `subsonly` |
| Stream Bingo / [games/streambingo.html](../../../games/streambingo.html) | Cooperative (1 to 25) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [streambingo.js](../../../games/streambingo.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `lines`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `squares`, `subsonly`, `votes` |
| Stream Boss / [games/streamboss.html](../../../games/streamboss.html) | Cooperative (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [streamboss.js](../../../games/streamboss.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `hp`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Sum Squad / [games/sumsquad.html](../../../games/sumsquad.html) | Cooperative (!add 5) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [sum-scene.js](../../../games/sum-scene.js), [puzzle-party-engine.js](../../../games/puzzle-party-engine.js), [puzzle-party-view.js](../../../games/puzzle-party-view.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Coin rocket · SSN starter / [games/templates/coin-rocket.html](../../../games/templates/coin-rocket.html) |  | [starter.js](../../../games/templates/starter.js) | `clean`, `controls`, `demo`, `lanonly`, `password`, `session` |
| Gift and event garden · SSN starter / [games/templates/event-garden.html](../../../games/templates/event-garden.html) |  | [starter.js](../../../games/templates/starter.js) | `clean`, `controls`, `demo`, `lanonly`, `password`, `session` |
| Shared support goal · SSN starter / [games/templates/support-goal.html](../../../games/templates/support-goal.html) |  | [starter.js](../../../games/templates/starter.js) | `clean`, `controls`, `demo`, `lanonly`, `password`, `session` |
| Tower Duel / [games/towerduel.html](../../../games/towerduel.html) | Teams (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [towerduel.js](../../../games/towerduel.js) | `align`, `calm`, `chroma`, `command`, `demo`, `fps`, `gap`, `goal`, `id`, `membersonly`, `panel`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly` |
| Treasure Hunt / [games/treasurehunt.html](../../../games/treasurehunt.html) | Puzzle (!dig A1) |  | `demo`, `password`, `session`, `transparent` |
| Trim the Tree / [games/trimthetree.html](../../../games/trimthetree.html) | Creative (Say anything in chat) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [trimthetree.js](../../../games/trimthetree.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `goal`, `id`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `skin`, `subsonly` |
| Trivia / [games/trivia.html](../../../games/trivia.html) | Puzzle (a, b, c or d) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [trivia-packs.js](../../../games/trivia-packs.js), [trivia.js](../../../games/trivia.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `membersonly`, `pack`, `password`, `quality`, `questions`, `room`, `rounds`, `s`, `scale`, `season`, `session`, `showonlymembers`, `ssnadaptive`, `ssnmusic`, `ssnmusicvol`, `ssnsfx`, `ssnsfxvol`, `subsonly`, `time` |
| Tug of War / [games/tugofwar.html](../../../games/tugofwar.html) | Teams (!join) | [season.js](../../../games/season.js), [arcade-kit.js](../../../games/arcade-kit.js), [tugofwar-scene.js](../../../games/tugofwar-scene.js), [tug-engine.js](../../../games/tug-engine.js), [tug-view.js](../../../games/tug-view.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `calm`, `chroma`, `demo`, `fps`, `id`, `managed`, `membersonly`, `password`, `quality`, `room`, `s`, `scale`, `season`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Word Chain / [games/wordchain.html](../../../games/wordchain.html) | Puzzle (ORANGE) |  | `demo`, `password`, `session`, `transparent` |
| Word Shuffle / [games/wordshuffle.html](../../../games/wordshuffle.html) | Puzzle (!solve lantern) | [party-engine.js](../../../games/party-engine.js), [fit-card.js](../../../games/fit-card.js), [audience-page.js](../../../games/audience-page.js) | `align`, `chroma`, `demo`, `id`, `managed`, `membersonly`, `password`, `room`, `s`, `scale`, `session`, `showonlymembers`, `subsonly`, `title`, `transparent` |
| Word Storm / [games/wordstorm.html](../../../games/wordstorm.html) | Creative (community sparkle rocket) |  | `chroma`, `darkmode`, `demo`, `password`, `room`, `session`, `transparent` |

### Theme pages

Pre-styled chat overlays share [event, bot, command and platform filters](../../overlay-template-quick-start.html#chat-filters). Add them to the URL alongside the options listed below.

| Name and page | Category / chat example | Local scripts | URL keys |
| --- | --- | --- | --- |
| From LuckyLootTube with Love / [themes/LuckyLootTube/luckyloottube.html](../../../themes/LuckyLootTube/luckyloottube.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `lanonly`, `password`, `session`, `showtime` |
| Some Title Here / [themes/Neutron/chatOnly.html](../../../themes/Neutron/chatOnly.html) |  |  | `chroma`, `darkmode`, `font`, `fontfamily`, `hidebots`, `pass`, `password`, `pw`, `session`, `showtime` |
| Some Title Here / [themes/Neutron/stream.html](../../../themes/Neutron/stream.html) |  |  | `chroma`, `darkmode`, `font`, `fontfamily`, `hidebots`, `pass`, `password`, `pw`, `session`, `showtime` |
| Windows Retro - Chat Overlay / [themes/Windows3.1/index.html](../../../themes/Windows3.1/index.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `retro`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Compact Classic Chat Overlay / [themes/compact-classic.html](../../../themes/compact-classic.html) |  |  | `align`, `avatar`, `bg`, `chroma`, `deleteonlylast`, `fadezone`, `font`, `fontfamily`, `hidebots`, `limit`, `localserver`, `nobadges`, `noicon`, `password`, `reverse`, `server`, `server2`, `server3`, `session`, `showtime`, `stripmemberships`, `time`, `ultra`, `v`, `width` |
| Compact Clean Chat Overlay / [themes/compact-clean.html](../../../themes/compact-clean.html) | Last Train Home, Reef School, First Batch, Perseid Watch, Canal Ferry, Copper Forge, Aurora Sound, Solar Limb, Midnight Drifters, Basalt Flow, Photon Ring, Polar Facets | [scene-chat.js](../../../themes/scene-chat.js), [scene-sprites.js](../../../themes/scene-sprites.js), [scene-shaders.js](../../../themes/scene-shaders.js) | `chatart`, `motion`, `quality`, `artheight`, `preview`, `align`, `chroma`, `deleteonlylast`, `fadezone`, `font`, `fontfamily`, `hidebots`, `light`, `limit`, `localserver`, `noavatar`, `nobadges`, `noicon`, `password`, `reverse`, `server`, `server2`, `server3`, `session`, `showtime`, `staticart`, `stripmemberships`, `style`, `time`, `ultra`, `v`, `width` |
| Compact Glass Chat Overlay / [themes/compact-glass.html](../../../themes/compact-glass.html) | Homepage Chat, Compact Glass, Liquid Glass - Smoke, Sea Glass and Opal, Timber Drop, Phase Shift, Soft Alloy, Paste-Up, Thermal Roll, Ferrofluid, Switchboard, Jacquard, Darkroom, Blueprint Plotter, Night Route, Chladni Plate, Caustic Pool, Apartment Lights, Paper Theatre, Cloud Courier, Wayfarer's Journal, The Copper Griffin, Moonvault | [Homepage Chat](../../overlay-template-quick-start.html#homepage-chat), [homepage-chat.css](../../../themes/homepage-chat.css), [liquid-glass.css](../../../themes/liquid-glass.css), [kinetic-chat.js](../../../themes/kinetic-chat.js), [kinetic-timber.js](../../../themes/kinetic-timber.js), [studio-chat.js](../../../themes/studio-chat.js) | `rail`, `railalign`, `railsize`, `rowicons`, `faces`, `avatarsize`, `square`, `namesize`, `bold`, `shadow`, `inset`, `radius`, `padding`, `gap`, `opacity`, `noborder`, `cardbg`, `textcolor`, `namecolor`, `chatart`, `motion`, `quality`, `preview`, `physics`, `style`, `align`, `avatar`, `chroma`, `deleteonlylast`, `fadezone`, `font`, `fontfamily`, `hidebots`, `light`, `limit`, `localserver`, `nobadges`, `noicon`, `password`, `reverse`, `server`, `server2`, `server3`, `session`, `showtime`, `stripmemberships`, `time`, `ultra`, `v`, `width` |
| Chat Overlay / [themes/deuks_overlay/overlay1.html](../../../themes/deuks_overlay/overlay1.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Chat Overlay / [themes/deuks_overlay/overlay2.html](../../../themes/deuks_overlay/overlay2.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `size`, `v` |
| Moderator Dashboard / [themes/events/index.html](../../../themes/events/index.html) |  |  | `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `v` |
| Featured Message - 3D Styles / [themes/featured-styles/featured-3d.html](../../../themes/featured-styles/featured-3d.html) |  |  | `password`, `pitch`, `rate`, `room`, `session`, `showtime`, `style`, `tts` |
| Featured Message - Animated Styles / [themes/featured-styles/featured-animated.html](../../../themes/featured-styles/featured-animated.html) |  |  | `password`, `pitch`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `tts`, `voice` |
| Featured Message - Cyberpunk Effects / [themes/featured-styles/featured-cyberpunk.html](../../../themes/featured-styles/featured-cyberpunk.html) |  |  | `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Dynamic Physics / [themes/featured-styles/featured-dynamic.html](../../../themes/featured-styles/featured-dynamic.html) |  |  | `ambient`, `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Elegant & Sophisticated / [themes/featured-styles/featured-elegant.html](../../../themes/featured-styles/featured-elegant.html) |  |  | `ambient`, `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Gaming Themed / [themes/featured-styles/featured-gaming.html](../../../themes/featured-styles/featured-gaming.html) |  |  | `ambient`, `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Glassmorphism Effects / [themes/featured-styles/featured-glass.html](../../../themes/featured-styles/featured-glass.html) |  |  | `ambient`, `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Gradient Animations / [themes/featured-styles/featured-gradient.html](../../../themes/featured-styles/featured-gradient.html) |  |  | `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Modern Styles / [themes/featured-styles/featured-modern.html](../../../themes/featured-styles/featured-modern.html) |  |  | `autoshow`, `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `staticart`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Neon Glow Effects / [themes/featured-styles/featured-neon.html](../../../themes/featured-styles/featured-neon.html) |  |  | `ambient`, `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Particle Effects / [themes/featured-styles/featured-particles.html](../../../themes/featured-styles/featured-particles.html) |  |  | `ambient`, `password`, `pitch`, `rate`, `room`, `session`, `showtime`, `style`, `tts` |
| Featured Message - Retro/Synthwave Style / [themes/featured-styles/featured-retro.html](../../../themes/featured-styles/featured-retro.html) |  |  | `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| Featured Message - Slide Animations / [themes/featured-styles/featured-slide.html](../../../themes/featured-styles/featured-slide.html) |  |  | `lang`, `pass`, `password`, `pitch`, `pw`, `rate`, `room`, `roomid`, `session`, `showtime`, `style`, `timer`, `tts`, `voice` |
| First-Time Chatter Welcome / [themes/first-chatters.html](../../../themes/first-chatters.html) |  |  | `b64css`, `base64css`, `chroma`, `css`, `cssb64`, `cssbase64`, `font`, `fontfamily`, `localserver`, `maxqueue`, `noavatar`, `noicon`, `nomessage`, `password`, `scale`, `server`, `server2`, `server3`, `session`, `showtime`, `staticart`, `style`, `tagline`, `text`, `v`, `width` |
| Horizontal Chat Overlay / [themes/horizontal.html](../../../themes/horizontal.html) |  |  | `chroma`, `font`, `fontfamily`, `fullmessage`, `hideavatars`, `hidebadges`, `hidebots`, `hidenames`, `hidesource`, `limit`, `localserver`, `noavatars`, `nobadges`, `nonames`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `textonly`, `textwidth`, `v` |
| Chat Overlay / [themes/huan-kiara/index.html](../../../themes/huan-kiara/index.html) |  |  | `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `size`, `v` |
| Overlay Gallery / [themes/index.html](../../../themes/index.html) |  |  |  |
| Chat Overlay / [themes/notimeoutmessages.html](../../../themes/notimeoutmessages.html) |  |  | `limit`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `v` |
| Bubble Chat Overlay / [themes/overlay-bubbles.html](../../../themes/overlay-bubbles.html) |  |  | `bigbubbles`, `chroma`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Card Flip 3D Chat Overlay / [themes/overlay-cards.html](../../../themes/overlay-cards.html) |  |  | `autoflip`, `chroma`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Comic Pop Classic Dock Overlay / [themes/overlay-comic-classic.html](../../../themes/overlay-comic-classic.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `limit`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Comic Pop Dock Overlay / [themes/overlay-comic-pop.html](../../../themes/overlay-comic-pop.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `limit`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Movie Credits Chat Overlay / [themes/overlay-credits.html](../../../themes/overlay-credits.html) |  |  | `chroma`, `deleteonlylast`, `font`, `fontfamily`, `hideavatars`, `hidebadges`, `hidebots`, `hidenames`, `hidesource`, `limit`, `localserver`, `noavatars`, `nobadges`, `nofade`, `nonames`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `speed`, `v` |
| Danmaku Bullet Chat Overlay / [themes/overlay-danmaku.html](../../../themes/overlay-danmaku.html) |  |  | `chroma`, `duration`, `font`, `fontfamily`, `hidebots`, `hidenames`, `lanes`, `localserver`, `noavatar`, `noavatars`, `nonames`, `password`, `region`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Neon Cyberpunk Chat Overlay / [themes/overlay-neon-cyberpunk.html](../../../themes/overlay-neon-cyberpunk.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `intensegfx`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Particle System Chat Overlay / [themes/overlay-particles.html](../../../themes/overlay-particles.html) |  |  | `chroma`, `denseparticles`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| News Ticker Chat Overlay / [themes/overlay-ticker-news.html](../../../themes/overlay-ticker-news.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `hidenames`, `hidesource`, `label`, `localserver`, `nobar`, `noicon`, `nolabel`, `nonames`, `password`, `server`, `server2`, `server3`, `session`, `showtime`, `speed`, `top`, `v` |
| Typewriter Terminal Chat Overlay / [themes/overlay-typewriter.html](../../../themes/overlay-typewriter.html) |  |  | `chroma`, `fastype`, `font`, `fontfamily`, `hidebots`, `localserver`, `nosound`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Chat Overlay / [themes/overlay-xacception.html](../../../themes/overlay-xacception.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Social Stream Ninja - Dashboard / [themes/pretty.html](../../../themes/pretty.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `pass`, `password`, `pw`, `session`, `showtime` |
| Rainbow Chat Overlay / [themes/rainbowpuke/index.html](../../../themes/rainbowpuke/index.html) |  |  | `chroma`, `font`, `fontfamily`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Chat Overlay (Reverse Scroll) / [themes/sampleoverlay_reverse.html](../../../themes/sampleoverlay_reverse.html) |  |  | `deleteonlylast`, `limit`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Spiritveil Overlay / [themes/spiritoverlay.html](../../../themes/spiritoverlay.html) |  |  | `fadeout`, `limit`, `localserver`, `pass`, `password`, `pw`, `server`, `server2`, `server3`, `session`, `v` |
| Chat Overlay / [themes/t3nk3y/index.html](../../../themes/t3nk3y/index.html) |  |  | `chroma`, `font`, `fontfamily`, `gaming`, `hidebots`, `localserver`, `pass`, `password`, `pw`, `reverse`, `server`, `server2`, `server3`, `session`, `showtime`, `v` |
| Vertical Chat Overlay / [themes/vertical-chat.html](../../../themes/vertical-chat.html) |  |  | `align`, `b64css`, `base64css`, `chroma`, `css`, `cssb64`, `cssbase64`, `deleteonlylast`, `fadezone`, `font`, `fontfamily`, `hidebots`, `light`, `limit`, `localserver`, `noavatar`, `nobadges`, `noicon`, `password`, `safe`, `scale`, `server`, `server2`, `server3`, `session`, `showtime`, `stripmemberships`, `style`, `time`, `v`, `width` |
