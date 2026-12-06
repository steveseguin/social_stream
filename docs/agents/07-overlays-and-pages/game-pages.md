# Game Pages

Status: heavy source pass for `games.html` and current `games/*.html` pages on 2026-06-24. This is source inspection, not rendered OBS/browser validation.

## Purpose

Use this page when a user asks how SSN chat games work, which game URL to open, what viewers should type, why a game ignores chat, or how to reset game state.

These pages are output/control surfaces. They do not capture platform chat by themselves. A source page, extension tab, standalone app source window, or compatible relay must still send normalized SSN chat payloads into the same session.

## Source Anchors

- `games.html`
- `games/chaosmode.html`
- `games/chatgarden.html`
- `games/chatwars.html`
- `games/chickenroyale.html`
- `games/colorsymphony.html`
- `games/colorwars.html`
- `games/dancingparade.html`
- `games/emojirain.html`
- `games/emojitower.html`
- `games/memorylane.html`
- `games/petrace.html`
- `games/phraseguess.html`
- `games/pixelbattle.html`
- `games/rhythmpulse.html`
- `games/treasurehunt.html`
- `games/wordchain.html`
- `games/wordstorm.html`

## Shared Runtime Pattern

### Stream presentation rules (November 2026)

Game pages are OBS Browser Sources watched at stream size, at 16:9 (usually 1920x1080) or 9:16 portrait. Nobody can click or type into them.

- Show only the game. No titles, taglines, instruction sentences, round labels, player counts, activity logs, stats panels, buttons or connection status. Allowed text: digits (score, timer), short chatter names where a player must find themself, and the literal chat command as a small chip.
- Check every change at 1920x1080 and 1080x1920. A small card in the corner of a 1080p window is a bug.
- The card games (Quick Call and the pages that load `games/audience-page.js`) are laid out once at a fixed width (780px, or 460px when the window is portrait) and scaled to the window by `games/fit-card.js`. Portrait-only rules use the `body.portrait` class it sets, not viewport media queries. `scale=0.2..1` shrinks the card and `align=left|right|top|bottom` (combinable) moves it. Elements the scripts or tests still read (`#round`, `#participants`, history logs) stay in the page as screen-reader-only text.

### Arcade games (November 2026)

`games/pegdrop.html`, `chatblocks.html`, `skydrop.html`, `towerduel.html`, `frontrow.html`, `keepitup.html` and `encore.html` are canvas games on the shared classic script `games/arcade-kit.js` (`window.SSNArcade`) with `games/arcade.css`. Each page is a shell plus one script named after the game.

- Peg Drop, Chat Blocks and Sky Drop are designed for 9:16 and keep a 720x1280 design box in any window (`align` moves it). Tower Duel uses only the sides of a 16:9 window so a 9:16 video fits in the middle (`gap` sets the clear share of the width); in a portrait window its two towers share the screen. Front Row (starting soon), Keep It Up (break) and Encore (end of show) fill any window.
- Commands: Peg Drop `!drop`; Chat Blocks a column number `1`-`8` or `spin`; Sky Drop `!jump`, then `left` / `right`; Tower Duel, Front Row, Keep It Up and Encore react to any chat message (Tower Duel can be limited with `command=!build`).
- The kit handles the chat transport the same way as the other games: `demo` never connects; `server` joins the relay with out 2 / in 1; otherwise the hidden dock-label iframe bridge is used, and only that iframe may deliver window messages. Chat names and messages are reduced to text; avatars load only from http(s) URLs and are drawn to canvas.
- Identity is platform type plus user ID (falling back to the display name). State is in memory and resets on reload. Idle games show a bobbing chat bubble instead of an instruction.
- Tests: `tests/arcade-games.test.cjs` (each game exposes a read-only `state()` hook such as `window.SSNPegDrop`).

### Arcade games, second batch, and drawn scenes (November 2026)

More pages on `games/arcade-kit.js`: `marblerace.html` (`!play`), `cliffclimb.html` (any chat; sides of a 16:9 frame), `streamboss.html` (any chat; paid messages and sub/raid events hit hard), `trivia.html` (`a`-`d`, packs in `games/trivia-packs.js`), `streambingo.html` (a square number `1`-`25`), `chatcrowd.html` (`!jump`, `!wave`, `!dance`, `!hug`, `!duel`), `rollcall.html`, `aquarium.html`, `groupphoto.html`, `podium.html` (`!stars`) and `rotation.html`.

- Kit options on every arcade page: `membersonly` (aliases `showonlymembers`, `subsonly`; passes messages with `membership` or `hasDonation`), `scale`, `align`, `calm`, `onlytype`, `hidetype`, `fps` (`full`, or 15-60), `quality` (0.3-1). `membersonly` also works on the card, strip, hype and Quick Call games.
- Load governor: the kit lowers canvas resolution (1, 0.75, 0.56) and then the drawn frame rate (30, 20, 15) when the main thread is over about 70% busy, and remembers the level per page for 30 minutes in localStorage key `ssnArcade:load:<path>`. `K.load()` reports it. Chat bursts beyond 150 messages a frame are queued, and avatars load two at a time.
- Season stars: `games/season.js` (`window.SSNSeason`) keeps a per-session tally in localStorage key `ssnSeason:<session>`; games add to it at the end of a round and `podium.html` shows it. It ends after `season` quiet hours (default 12); `season=0` keeps nothing. Demo play never writes to it. It is shared only between pages on the same origin in the same browser profile (all browser sources in one OBS).
- `rotation.html` shows one game at a time in an iframe. Use `lineup=christmas` or another [stream pack](../../chat-games.html#stream-packs) for a themed quiz and three companion games. A valid explicit `games` list takes priority. The rotation passes connection and display options to each game and sends the selected pack to the quiz. It only opens a chat connection of its own with `vote`. The catalog omits its demo flag because the preview uses iframes.
- Hype games accept `skin=winter|spooky|autumn|spring|love|party`.
- Tug of War, Rock Paper Showdown, Minority Club, Meteor Shield, Beacon Relay, Crew Kitchen, Sum Squad, Memory Parade and Odd One Out keep their engines and hidden card (for screen readers and tests) but are drawn by a scene script (`tugofwar-scene.js`, `party-scene.js`, `shield-scene.js`, `relay-scene.js`, `kitchen-scene.js`, `sum-scene.js`, `memory-scene.js`, `odd-scene.js`). `audience-page.js` calls `window.SSNScene.sync(game, now)`, `.chat(message, game)` and, in demo, `.demo(receive, game)`; a scene uses the arcade kit for drawing only and must not open a second chat connection. Scene pages are transparent by default.
- Tests: `tests/arcade-games.test.cjs`.

### Points games (November 2026)

Six displays for the host-run betting games (`predict`, `derby`, `jackpot`, `crash`, `slots`, `duel` round kinds in `shared/giveaway/service.js`). They are built on `games/arcade-kit.js` for drawing and `games/points-kit.js` for data, and differ from every other game page in three ways:

- They never read chat and never decide anything. Bets, results and payouts are made by the host and arrive as `giveaway_state` snapshots (label `giveaway`, or the `server`/`server2` relay like `giveaway.html`). Viewers' commands (`!bet`, `!spin`, `!duel`, `!accept`, `!decline`) are handled by `shared/giveaway/games-host.js` in the background page.
- A page follows the giveaway whose ID is its kind's name (`predict`, `derby`, `jackpot`, `crash`, `slots`, `duel`), which is what the popup uses when Giveaway ID is left empty; `&giveaway=ID` overrides it.
- A page is invisible while its game is not running: before a round is opened, after a result has been on screen for `result.seconds` + 30 seconds, 12 seconds after a cancellation, and while Slots or Duels are closed. A host who sees a blank page has not opened the game in Giveaway Options.

The host runs them from the popup: Giveaway Options, Round type, Open game. Settings there: Biggest bet, Betting time, Racers (Derby), Bonus points (Jackpot), Paid back to players % (Crash, Slots), Start the next round automatically (Derby, Jackpot, Crash). Loyalty points must be on. Full host guide: `docs/giveaway-points-guide.html#betting`. Tests: `tests/points-games.test.cjs` (rules, commands, popup) and the display blocks in `tests/arcade-games.test.cjs`.

**Predictions** (`games/predictions.html`)

- `games/predictions.html` (script `games/predictions.js`, read-only hook `window.SSNPredictions`) is a display for the host-run `predict` game: it reads `giveaway_state` through `games/points-kit.js` and never reads chat or decides anything.
- Shows the question (wrapped and shrunk to fit; with no question the answers move up to fill the space) and one bar per answer (2 to 6; five or six go in two columns in a wide window). Each bar has the number to type, its share of the pot as a fill and a percentage, the payout multiplier (pot / that answer's pool, none while nothing is on it), the latest backers' faces and a `+N` count.
- A ring drains while `endsAt` runs; `locked` shows a padlock in its place. On a result the winning bar fills and glows, the rest dim, and up to five winners (three in a tall window) appear with face, name and points received. `result.refunded` or `cancelled` empties every bar and shows the stakes going back.
- A new `roundId` clears everything. A page that loads on a finished round shows the result without the animation.
- Options: `&giveaway=<game id>` (default `predict`), `&scale=`, `&align=`, `&calm`, `&chroma`, `?demo` (self-running rounds, no connection).

**Derby** (`games/derby.html`)

- `games/derby.html` (script `games/derby.js`, read-only hook `window.SSNDerby`) is a display for the host-run `derby` game: it reads `giveaway_state` through `games/points-kit.js` and never reads chat or decides anything.
- `lanes` racers (2 to 8), each a round character with its own colour, number and feature, in lanes running left to right in both window shapes. While bets are open each lane shows its payout multiplier (pot / that lane's pool), the points on it, the latest backers' faces and a `+N` count; the pot and a countdown ring (from the first bet) sit above, a padlock when `locked`.
- When the result arrives the page runs a race of about 12 seconds (0.6 x `result.seconds`, at most 12) that finishes in exactly `result.order`: every racer crosses the line at its own fixed time and only the path there varies (seeded by `roundId`, so a resize or a second screen shows the same race). Then the winning racer is shown large with up to five winners and their points, or the stakes going back when `result.refunded`.
- A new `roundId` clears everything and re-lays the lanes. A page that loads on a finished round shows the finish and the winners without running the race. `cancelled` shows the stakes going back.
- Options: `&giveaway=<game id>` (default `derby`), `&scale=`, `&align=`, `&calm`, `&chroma`, `?demo` (self-running rounds, no connection).

**Jackpot** (`games/jackpot.html`)

- `games/jackpot.html` (script `games/jackpot.js`, read-only hook `window.SSNJackpot`) is a display for the host-run `jackpot` game: it reads `giveaway_state` through `games/points-kit.js` and never reads chat or decides anything.
- A pot of coins in the middle with `pot` as digits; every new ticket sends coins from the buyer's face into it and the heap grows. Up to 26 ticket holders (the biggest, in arrival order) sit on an oval round the pot, larger with more tickets, each with a ticket-count badge and, while there are 14 or fewer, a name. Everyone else is a `+N` count. A countdown ring runs from the first ticket; a padlock when `locked`.
- While only one person holds tickets the host bonus is not in `pot`; it is shown under the pot as a locked `+bonus`.
- On the result a light runs round the holders, slows and stops on `winners[0]` (on the `+N` count when the winner is not one of the faces shown), then that face moves to the middle with a crown, the name and the points counting up. A lone holder at the draw (`result.refunded`) and `cancelled` are shown as stakes going back, not as a win.
- Options: `&giveaway=<game id>` (default `jackpot`), `&scale=`, `&align=`, `&calm`, `&chroma`, `?demo` (self-running rounds, no connection).

**Crash** (`games/crash.html`)

- `games/crash.html` (script `games/crash.js`, read-only hook `window.SSNCrash`) is a display for the host-run `crash` game: it reads `giveaway_state` through `games/points-kit.js` and never reads chat or decides anything.
- While bets are open it shows the rocket on its pad, the pot, the number of bettors, a countdown ring to `endsAt` (it starts with the first bet) and a board of bettors with face, name, stake and bail-out point. Up to 22 cards fit in a wide window and 40 in a tall one; past that the biggest stakes keep cards, the next biggest become a grid of faces, and everyone else is a `+N` count taken from `count`.
- A `completed` state that arrives while the round is on screen is flown: 0.9 s of ignition, then the counter climbs as `e^(0.23 t)` from 1.00x along a rescaling chart. Each bettor bails out under a parachute with their `won` as the counter passes their `target`; at `result.crash` the rocket explodes, whoever is left is marked lost, and the five biggest winners are shown. `crash` 100 explodes on the pad. The show fits inside the host's `result.seconds`.
- A page opened after the result shows the finished chart, board and winners without flying it. A new `roundId`, `cancelled` or `draft` clears everything.
- Options: `giveaway=ID` for a game that does not use the default ID, plus the kit's `scale`, `align`, `calm`, `chroma`, `fps`, `quality` and `demo`. In a tall window the chart centres itself over a short board unless `align` says top or bottom.

**Slots** (`games/slots.html`)

- `games/slots.html` (script `games/slots.js`, read-only hook `window.SSNSlots`) is a display for the host-run `slots` game: it reads `giveaway_state` through `games/points-kit.js` and never reads chat or decides anything.
- Six symbols, rarest first: crown 50x, gem 25x, star 10x, heart 5x, clover 3x, chat bubble 2x. The page's `PAY` table only labels the paytable and must match `SLOTS` in `shared/giveaway/service.js`; payouts always come from the state.
- Each spin in `spins` with a running number `n` above the last one played is queued and played once, oldest first: the spinner's face, name and stake go on the sign, the reels stop left to right on `reels`, and a third reel hangs for half a second when the first two match. A loss dims and moves on (about 3.3 s); a win counts up `payout` with coins, and from 10x adds light rays and confetti, from 25x a winner card over the reels. Spins play up to 2.2 times faster while others wait; waiting faces sit in the tray. The queue never exceeds the eight spins a state holds.
- Spins that were already in the first state a page receives are not replayed: their winners are listed and the newest result is left on the reels. The latest winners (7 wide, 8 tall) show face, name, payout, symbol and multiplier. A new `roundId` or `cancelled` empties the queue and the list.
- Options: `giveaway=ID` for a game that does not use the default ID, plus the kit's `scale`, `align`, `calm`, `chroma`, `fps`, `quality` and `demo`. The `!spin 10` chip and the idle paytable teaser show only while the machine is open.

**Duels** (`games/duel.html`)

- `games/duel.html` (script `games/duel.js`, read-only hook `window.SSNDuel`) is a display for the host-run `duel` game: it reads `giveaway_state` through `games/points-kit.js` and never reads chat or decides anything.
- Open challenges (`pending`, up to 20) are cards in number order: challenger face and name, stake, the name they called out or a `?` for an open spot, and a ring that drains to `expiresAt`. The oldest one also stands in the arena. The ring assumes a challenge lasts 60 seconds (`DUEL_SECONDS` in the host); the state does not carry the length.
- Each entry in `results` is played once, about 5 s: both faces square off, the stakes become a coin with a face on each side, it is tossed, lands on the winner, and the winner is shown `+stake` while the loser deflates. Results are remembered by `n` and played in the order they were settled (the list is newest first and `n` is the challenge number, so it is not in settle order). Up to six wait, and they play up to 1.8 times faster while others are behind them.
- Results already in the first state a page receives are not replayed; their winners go straight to the row of latest winners (3 wide, 5 tall). A new `roundId` or `cancelled` clears the arena, the queue and the row.
- Options: `giveaway=ID` for a game that does not use the default ID, plus the kit's `scale`, `align`, `calm`, `chroma`, `fps`, `quality` and `demo`. The chip reads `!accept` while a challenge waits and `!duel @name 50` otherwise, and shows only while the arena is open. The arena centres itself over a short board unless `align` says top or bottom.

### Winter and playground games (November 2026)

Five more pages on `games/arcade-kit.js`. All take the standard kit options (`membersonly`, `scale`, `align`, `calm`, `onlytype`, `hidetype`, `fps`, `quality`, `chroma`, `demo`) and are covered by `tests/arcade-games.test.cjs`.

**Snowball Fight** (`games/snowballfight.html`, hook `window.SSNSnowballFight`)

- A strip along the bottom of the window (42% of the height in a wide window, 22% in a tall one; `align=top` puts it at the top). Nothing else is drawn.
- Every chatter is put on the smaller of two teams with their first message and stays on it. Each message throws one snowball (at most one per chatter every 1.4 seconds). Most hit the other fort, some hit a visible opponent in the face (that chatter cannot throw for 2.6 seconds), some miss.
- A fort is 12 blocks and loses them as its strength drops. Strength is 10 plus 5 per active thrower on the other team (15-500), or fixed with `hp=`. A tip is a giant snowball worth 3-8 hits; a member's hit counts 1.5. The first fort with no strength left loses; the result shows for 7 seconds and both forts are rebuilt.
- A team with nobody on it is played by a snowman that throws every 2-3 seconds while the other team has members.
- Season stars: top three throwers of the winning team, one star for everyone else who threw. Options: `skin=beach`, `spread=0.35..1`, `hp=`, `command=!throw`.

**Trim the Tree** (`games/trimthetree.html`, hook `window.SSNTrimTheTree`)

- A corner piece: only the bottom right corner is drawn (`align=left`, `center`, `top` move it). No commands.
- A chatter's first message hangs a bauble with their face on one of 20 hooks; later messages make it swing. A full tree gives the hook of whoever has been quiet longest to a newcomer.
- The 37 string lights come on in proportion to distinct chatters so far against `goal` (default 12, 2-200). At the goal the star lights, everyone on the tree gets one season star, and the tree stays lit until the page reloads.
- A paid message leaves a present under the tree (up to 7 shown) with the sender's face on its tag. Option `skin=frost` for a winter tree.

**Red Light, Green Light** (`games/redlightgreenlight.html`, hook `window.SSNRedLight`)

- A strip along the bottom of the window, like Snowball Fight. A traffic light stands at the finish; a ring and a digit show the seconds left on the current light.
- A chatter's first message puts them on the track. On green (4-8 seconds) each message is one step, at most two a second per chatter. On red (3-5 seconds) a message sent after the `grace` period (default 1.2 seconds) sends that chatter back `back` steps (default 3), once per red light. Joining on red is not punished.
- `goal` steps (default 12) reach the finish. The race ends when three have finished (or everyone, with fewer racers), or 12 seconds after the first finisher. The result shows for 7 seconds; racers who never stepped are dropped and waiting chatters take their place.
- At most `max` racers at once (default 24); the rest queue for the next race. Options: `green=` and `red=` fix the light lengths, `command=!go`.

**Chat Grand Prix** (`games/grandprix.html`, hook `window.SSNGrandPrix`)

- One lap of a circuit that fills the window. There are three circuits, used in turn; a tall window gets the same circuit turned on its side. `scale=` and `align=` place a smaller copy.
- `racemetric=` chooses what earns a point: `chat` (default, any message), `emotes` (a message with an emoji or an emote image in it), `boost` (exactly `!boost`) or `donations` (any paid message). Whispers, bot messages and unpaid events such as follows never score.
- A viewer earns at most one point every `racecooldown` seconds (default 2; 0 turns the wait off; donations never wait). The first to `racegoal` points (default 25, from 2 to 1000) wins. The podium shows for 10 seconds, the top three earn season stars, and the next heat starts empty on the next circuit.
- The 20 leading cars are drawn and everyone is counted; `+N` under the standings is how many more are racing. The five leaders are listed inside the circuit with their points.
- A viewer seen with and without a user ID (one chat captured twice) is one driver. Only what moves is redrawn, and nothing at all while no car is moving.

**Four in a Row** (`games/fourinarow.html`)

- `games/fourinarow.html` is a two-team board game on `games/arcade-kit.js` (script `games/fourinarow.js`, read-only hook `window.SSNFourInARow`). Board 7 columns by 6 rows; teams are Coral and Mint.
- A chatter joins the smaller team (random when level) with their first valid vote and stays on it until the page reloads. A vote is a bare column number `1`-`7`, or `!drop 3`; with `command=!drop` only that command counts and it is shown as a chip. Only the team to move can vote, one vote per chatter per turn, movable; full columns are ignored.
- A turn lasts `turn` seconds (default 10, 4-60) and ends early, after 0.8 seconds, once every team member seen in the last two minutes has voted. The most-voted column is played (ties: the one voted for first) and the disc carries the first voter's face.
- The house plays for a team with no members (after 1.2 seconds) and for a team whose members did not vote in time: it takes a win, blocks a loss, otherwise plays a random column that does not hand over a win. With no chatter at all, or no valid vote for `max(45, turn x 3)` seconds, the board waits and shows the chat bubble.
- Four or more in a line wins; a full board is a draw. The result shows for about 7 seconds, the discs fall out, and the team that did not start last time starts the next game. Season stars: the top three of the winning team by votes that were played, one star for everyone else who voted; a draw gives one star each.
- State is in memory (teams, wins) and resets on reload. Up to 3,000 chatters per team. Standard kit options apply (`membersonly`, `scale`, `align`, `calm`, `onlytype`, `hidetype`, `fps`, `quality`, `chroma`, `demo`).

**Musical Chairs** (`games/musicalchairs.html`)

- `games/musicalchairs.html` (script `games/musicalchairs.js`, read-only hook `window.SSNMusicalChairs`) is an elimination game on `games/arcade-kit.js`. Join with `!join` or a bare `join`. The lobby countdown (`lobby`, default 20 seconds, 5-120) starts with the second player; one player alone waits. A game takes up to `max` players (default 24, 4-30). Anyone joining after that, or while a game is running, queues for the next game (queue capped at 200) and is shown as a small face along the bottom.
- A round: the record plays for a random 4-9 seconds (`music=1..30` fixes the length), then stops. For `sit` seconds (default 8, 3-30) any message from a standing player seats them on the nearest free chair. Chairs per round = players - max(1, round(players x 0.25)). The round closes early once every chair is taken, and everyone still standing is out.
- A player who types while the music is playing is dizzy (stars round the head) and cannot sit for the first 1.2 seconds after the stop.
- The last seated player wins. Season stars: winner 5, the last two eliminated 3 and 2, everyone else who played 1. If nobody sits in a round the game ends without a winner. Players who sat at least once, or typed `!join` again after going out, stay for the next lobby together with the queue; the rest are dropped.
- Stream delay is not compensated for; suggest a larger `sit` on delayed platforms. Names are shown under players while 12 or fewer remain, otherwise only for the latest few to sit or go out. State is in memory and resets on reload.
- Standard kit options apply (`membersonly`, `scale`, `align`, `calm`, `onlytype`, `hidetype`, `fps`, `quality`, `chroma`, `demo`).

### Last Balloon (November 2026)

`games/lastballoon.html` is a letter-guessing word game on `games/arcade-kit.js` (script `games/lastballoon.js`, words in `games/lastballoon-words.js`, read-only hook `window.SSNLastBalloon`).

- A single letter in chat is a vote. The first vote opens a turn of 2 seconds, each further voter adds half a second up to `turn` (default 7), and the letter with the most votes is played. One vote per chatter per turn, movable. Votes sent while a letter is being played count for the next turn.
- A right letter turns over its tiles (10 points per tile to each chatter who voted for it). A wrong letter pops one of `lives` balloons (default 6, 3-9). With none left the rider drops into the pool and the answer is shown. Typing the whole answer solves the word at once (50 points plus 25 per hidden tile). A moderator can type `!skip`.
- The top scorer of a solved word rides the balloons for the next word; after a loss the built-in mascot rides. Season stars are awarded per solved word.
- Words: `pack=animals,food,...` picks built-in packs (animals, food, places, sports, music, space, nature, gaming, streaming, household, jobs). `words=pizza,red panda,snack:taco` replaces them with the host's own (commas between, optional `clue:` prefix, or `clue=` for all). Accented Latin letters fold onto A-Z; other alphabets get keys built from the letters the list uses (up to 48). Entries with fewer than 2 letters, more than 28 characters, a word over 16 characters or more than 5 words are dropped; with nothing usable the built-in packs play.
- `command=!guess` requires `!guess e` / `!guess the answer` instead of bare chat. Standard kit options apply (`membersonly`, `scale`, `align`, `calm`, `onlytype`, `hidetype`, `fps`, `quality`, `chroma`, `demo`).
- Tests: `tests/arcade-games.test.cjs`.

### Cooperative games (September 2026)

`games/signallock.html` and `games/crowdquest.html` share the classic scripts `games/audience-engine.js` and `games/audience-page.js`, with `games/audience.css`. The public setup guide is `docs/chat-games.html`; both are in the existing popup game selector.

- Signal Lock: `!code 1234`, four digits from 1 through 6 including repeats, exact/misplaced feedback, 90 seconds from the first valid guess. Five-second per-viewer cooldown, duplicate guesses ignored.
- Crowd Quest: `!vote 1`, `!vote 2`, or `!vote 3`; five chapters, 30 seconds per chapter starting with the first valid vote. One changeable vote per platform account; outcomes shown in advance. Insufficient-supply routes are unavailable. Ties choose randomly.
- Both advance after a ten-second result screen. The page shows no host buttons or connection status. State resets on reload, with no loyalty spending or source-chat replies. At most 1,000 players per round; identity combines platform with user ID, username, or display name in that order.
- Parameters: `session` (aliases `room`, `s`, `id`), `password`, `server`, `demo`, `transparent`, `chroma`. `demo` never connects, even if a session is supplied. A missing session never joins a shared fallback room.
- Use either the normal dock-label iframe bridge or `server` WebSocket (out 2/in 1), never both. Array payloads and `content` envelopes are accepted. Bots, private/reflected traffic, and events are excluded. Only the created bridge may deliver window messages.
- Word Chain now uses `games/wordchain.css` and a chronological trail of eight words. Scoring, letter matching, themes, and timers remain unchanged.

| Area | Source-Backed Behavior |
| --- | --- |
| URL shape | Usually `https://socialstream.ninja/games/FILE.html?session=SESSION_ID`. Root Spam Power uses `https://socialstream.ninja/games.html?session=SESSION_ID`. |
| Source dependency | Games expect normalized SSN payloads with `chatname` and `chatmessage`, usually through a hidden VDO iframe using `label=dock`. |
| Message parsing | Most pages unwrap `data.content`, sanitize or strip HTML from `chatname`/`chatmessage`, and ignore payloads missing a name or message. |
| Common params | Most support `session`, `password`, `server`, and `demo`. Many also support `room`, `chroma`, and `darkmode`, but not all do. |
| Direct WebSocket | Most `games/*.html` pages with `server` join `{ join: session, out: 2, in: 1 }`. Phrase Guess is the main exception and joins `{ join: session, in: 2, out: 1 }`. |
| Extension relay | Root `games.html` and `chickenroyale.html` support `server2`/`server3` extension relay on `{ join: session, out: 3, in: 4 }`. |
| Demo mode | `demo` injects fake messages or actions for local visual testing. It does not prove that a real platform source emits matching payloads. |
| State | Most games keep state in memory and reset on reload. Persistent exceptions are Spam Power, Chicken Royale, and Phrase Guess. |
| Bot responses | Several games post a bot-style response to the parent page with `postMessage`. Treat that as page-local output unless the exact embedding or send-back path has been verified. |

## Game Matrix

| Page | Viewer Input | What It Does | State/Storage | First Failure Check |
| --- | --- | --- | --- | --- |
| `games.html` | Ordinary chat volume; no exact command required | Spam Power meter driven by chat rate, message volume, multipliers, goals, win streaks, and demo events | Local history for peak activity, wins, best streak, average win rate, recent goals | Same session, source sends ordinary chat, no stale localStorage if historical stats look wrong |
| `games/chaosmode.html` | Any chat, plus `!explode`, `!glitch`, `!shake`, `!portal` | Flying text, emoji effects, chaos waves, and command-triggered visual events | In-memory only | Message must include `chatmessage`; commands are substring checks, but blank/no-name payloads are ignored |
| `games/chatgarden.html` | Plant words such as flower, tree, rose, grass, plant, or built-in plant names | Grows labeled plants and visual garden effects from chat words | In-memory garden/contributor state | Message must contain a recognized plant word |
| `games/chatwars.html` | `!red`, `!blue`, `!green`, or `!yellow`, then normal chat from joined players | Team battle where joined chatters add team power and help capture territory | In-memory battle/team state | Battle must be active and the user must join a team first |
| `games/chickenroyale.html` | `!join`, `!play`, `!chicken`; `!start` can shorten lobby; chat during battle boosts a living chicken | 3D last-bird-standing battle royale with lobby countdown, auto-join option, donations as mega boost, and persistent dinner count | `localStorage` key `chickenRoyaleDinners` | Check lobby state, `maxplayers`, `jointime`, `autojoin`, and whether the battle already started |
| `games/colorsymphony.html` | Color words such as red, blue, green, yellow, purple, orange, pink, white, black, cyan | Creates musical/color notes, harmonies, and visual rhythm effects from color mentions | In-memory composer/note state | Message must contain a recognized color word |
| `games/colorwars.html` | `!red`, `!blue`, `!yellow`, or `!green` | Paints random map cells for a team, updates scores/leaderboard, and can collect power-ups | In-memory team/map state | Command must start with `!` and match an existing team exactly |
| `games/dancingparade.html` | `!join`, `!dance`, `!leave` | Adds dancers to a parade, triggers dance moves, and removes dancers | In-memory dancer state | User must join before `!dance` is useful |
| `games/emojirain.html` | Chat messages containing emoji | Drops emoji rain, tracks emoji rate, recent emoji, and combo streaks | In-memory emoji state | Plain text messages are ignored; send an actual emoji/image-style payload |
| `games/emojitower.html` | `!drop` | Drops emoji blocks into a tower-style stacking game | In-memory tower state | Command must be exactly `!drop` after sanitizing |
| `games/memorylane.html` | Memory-like messages, keywords, emoji, or messages longer than 20 characters | Builds photo/memory cards and tracks mood, nostalgia, contributors, and recent memories | In-memory memories, capped history | Very short plain messages without keywords/emojis may be ignored |
| `games/petrace.html` | `!join [dog|cat|rabbit|turtle|hamster]` | Adds racers, auto-starts with enough players, and runs a pet race | In-memory race state | Race max is 5 racers; duplicate joins and joins during an active race are rejected |
| `games/phraseguess.html` | Free-text guesses while game is active | Host/controller reveals a masked phrase over time; guesses are matched by similarity threshold | `localStorage` keys `ssnPhraseGameSettings` and `ssnPhrases` | Game must be started; guesses from the configured bot name are ignored; threshold defaults matter |
| `games/pixelbattle.html` | `paint color x y`, `color x y`, or `x y color` | Paints pixels on a shared canvas/grid with valid internal colors | In-memory pixel grid | Command must include a valid color and valid coordinates in one of the supported orders |
| `games/rhythmpulse.html` | Beat/music words such as kick, drum, bass, snare, clap, snap, hihat, cymbal, crash, beat, rhythm, music, sound, plus musical emoji | Creates beat circles, rhythm waves, note particles, drum-pad sounds, sync tracking, BPM, and genre stats | In-memory rhythm/musician state | Browser audio may need a user gesture or unmuted source; message must contain beat keywords or musical emoji |
| `games/treasurehunt.html` | `!dig B5` style coordinate commands | Lets viewers dig grid coordinates and find hidden treasures | In-memory grid/round state | Command must start with `!dig ` and use a valid coordinate |
| `games/wordchain.html` | Plain alphabetic words at least 3 letters long | Chains words by last letter, scores by word length, awards combos, and runs timed rounds | In-memory word/score state | Word must start with the current last letter and not already be used |
| `games/wordstorm.html` | Normal chat with meaningful words | Creates/upgrades word bubbles, counts words, builds combos, and keeps max visible word count under control | In-memory word counts | Common words, numeric-only text, very short words, and very long words are filtered |

## Parameter And Transport Matrix

| Page/Group | Params Found In Source | Transport Notes | Storage Notes |
| --- | --- | --- | --- |
| `games.html` | `session`, `room`, `password`, `lanonly`, `chroma`, `darkmode`, `demo`, `server`, `server2`, `server3` | Hidden VDO iframe with `label=dock`; `server` uses out 2/in 1; `server2`/`server3` use extension out 3/in 4 | Stores Spam Power history/statistics |
| Most visual mini-games | `session`, `room`, `password`, `server`, `demo`, often `chroma`, `darkmode` | Hidden VDO iframe with `label=dock`; optional `server` WebSocket usually out 2/in 1 | Usually in-memory only |
| Simple command mini-games | `session`, `password`, `server`, `demo` | Hidden VDO iframe with `label=dock`; optional `server` WebSocket out 2/in 1 | Usually in-memory only |
| `games/chickenroyale.html` | `session`, `room`, `password`, `lanonly`, `jointime`, `maxplayers`, `autojoin`, `chroma`, `darkmode`, `demo`, `server`, `server2`, `server3` | Hidden VDO iframe with `label=dock`; direct `server` out 2/in 1; extension relay `server2`/`server3` out 3/in 4 | Stores career wins in `chickenRoyaleDinners` |
| `games/phraseguess.html` | `session`, `password`, `server`, `demo` | Uses iframe push/peer flow for dock-label traffic; optional WebSocket joins `in:2`, `out:1` | Stores settings in `ssnPhraseGameSettings` and phrases in `ssnPhrases` |

## Command And Input Index

| Input | Games |
| --- | --- |
| Chat activity/volume | `games.html` |
| Chaos commands | `chaosmode.html`: `!explode`, `!glitch`, `!shake`, `!portal` |
| Plant words | `chatgarden.html` |
| Team join colors | `chatwars.html`, `colorwars.html`: `!red`, `!blue`, `!green`, `!yellow`; `colorwars.html` also supports `!yellow` |
| Color words | `colorsymphony.html` |
| Dancer commands | `dancingparade.html`: `!join`, `!dance`, `!leave` |
| Emoji messages | `emojirain.html`; `emojitower.html` uses `!drop` |
| Memory-style text | `memorylane.html` |
| Pet race join | `petrace.html`: `!join` with optional pet type |
| Phrase guesses | `phraseguess.html`: free text while active |
| Pixel painting | `pixelbattle.html`: `paint color x y`, `color x y`, or `x y color` |
| Beat/music words | `rhythmpulse.html` |
| Treasure dig | `treasurehunt.html`: `!dig COORDINATE` |
| Word chaining | `wordchain.html`: plain alphabetic word |
| Word storm | `wordstorm.html`: meaningful words in normal chat |
| Chicken Royale | `chickenroyale.html`: `!join`, `!play`, `!chicken`, `!start`, and ordinary chat boosts during battle |

## Phrase Guess Notes

Phrase Guess is more controller-like than the other mini-games.

- The page has host controls for Start/Stop, Skip Phrase, Reset, phrase list, and settings.
- It requires `session` unless `demo` is used.
- Defaults found in source include reveal interval 20 seconds, match threshold 70, initial mask 80, mask reduction 10, bot name `Phrase Bot`, and send mode `dock`.
- It ignores guesses while inactive and skips messages from the configured bot name.
- Exact phrase match or similarity above threshold wins. Similarity above 50 can trigger a warm hint response.
- WebSocket send mode can send `sendChat` for chat mode, or `extContent` for dock-style bot messages. Actual platform chat send-back still depends on the source/platform path.

## Chicken Royale Notes

Chicken Royale is the largest game page in this group.

- It is a Three.js 3D battle royale using `games/chickenroyale.html?session=...`.
- `jointime` is clamped from 10 to 600 seconds; default is 45 seconds.
- `maxplayers` is clamped from 2 to 200; default is 100.
- `autojoin` lets any chatter enter during lobby.
- The HUD keeps join instructions hidden until a chat transport is connected, shows when auto-join is active, and warns while reconnecting.
- `!start` shortens the lobby when there are at least 2 players. Non-mod users must already be in the lobby.
- During battle, ordinary chat from a living player boosts that player's chicken. Donation payloads with `hasDonation` grant a larger boost.
- Career wins are stored in localStorage as `chickenRoyaleDinners`.

## Troubleshooting

| Symptom | First Checks |
| --- | --- |
| Game page is blank or does not react | Confirm the source side is running, the URL has the same `session`, and the page is receiving ordinary chat payloads with `chatname` and `chatmessage`. |
| Demo works but real chat does not | Demo injects local fake data. Check the source tab/app source window, session ID, and hidden iframe or WebSocket bridge. |
| Commands are ignored | Verify exact command spelling and whether the command must be the whole message, at the start of the message, or merely present in the text. |
| Only some games ignore chat | Check that specific game's expected input. Many games ignore plain text unless it contains a command, color, plant word, emoji, coordinate, or valid word. |
| WebSocket mode does not work | Most games use `server` out 2/in 1, but Phrase Guess uses `in:2`, `out:1`; Chicken Royale and root Spam Power also support extension relay `server2`/`server3` out 3/in 4. |
| Bot response does not appear in platform chat | Most game responses are page-local `postMessage` responses. Do not promise real platform chat send-back unless the exact page, send mode, source, and platform support have been checked. |
| Old stats or winners keep returning | Clear the relevant localStorage key: Spam Power history in `games.html`, `chickenRoyaleDinners`, or Phrase Guess keys `ssnPhraseGameSettings` and `ssnPhrases`. |
| Rhythm Pulse has no sound | Browser audio can be muted, blocked by autoplay policy, or not captured by OBS. Click the page and verify OBS browser-source audio settings. Set volume in SSN Game Options or with `&volume=0` through `100` (default 50). |
| Chicken Royale is full or will not join | Check `maxplayers`, whether the battle already started, duplicate names, and whether `autojoin` is intended. |

## Answer Pattern

When answering a game question:

1. Name the exact game page and URL shape.
2. State that a source side must be active on the same session.
3. Give the viewer input or command.
4. Mention whether it stores persistent state.
5. Suggest `?demo` only as a local visual test.

Example:

```text
For Pet Race, open `https://socialstream.ninja/games/petrace.html?session=YOUR_SESSION`. Keep your source chat on the same session. Viewers join with `!join`, or `!join dog`, `!join cat`, `!join rabbit`, `!join turtle`, or `!join hamster`. If it ignores joins, check whether the race already started, whether the racer already joined, or whether the 5-racer limit is full.
```

## Follow-Up Extraction Needs

- Validate each game in a browser with controlled synthetic payloads and screenshots.
- Validate OBS rendering and performance for high-motion pages, especially Chicken Royale, Emoji Rain, Rhythm Pulse, and Pixel Battle.
- Trace and test page-local bot responses versus actual platform chat send-back.
- Generate exact URL parameter rows from source for every game page.
- Validate mobile/browser sizing and text overflow for command-heavy game UIs.

## Tug of War

`games/tugofwar.html` uses `tug-engine.js`, `tug-view.js`, and the shared `audience-page.js` transport. Join with `!join`; teams auto-balance and stay fixed per match. Each correct plain-chat answer (or `!answer VALUE`) adds one tug per player per 12-second prompt. Words alternate with generated arithmetic questions. Twenty net tugs or the lead after 180 seconds wins. Ties draw. Teams reset between matches. State is bounded to 1,000 players and 20,000 message IDs; no persistence, points, or outgoing chat commands. Supports standard session/password/server/demo/transparent/chroma parameters.

## Cooperative participation games

`crewkitchen.html`, `beaconrelay.html`, and `meteorshield.html` share `teamplay-engine.js`, `teamplay-view.js`, and the existing `audience-page.js` chat transport. Kitchen accepts current-recipe `!cook INGREDIENT` contributions every six seconds per viewer, two per ingredient, four orders in 90 seconds. Relay accepts `!pass` from alternating accounts, four seconds per account and 300ms globally, targeting 20 passes in 90 seconds. Shield accepts one changeable `!shield red|blue|gold` choice per account per 12-second wave, with six waves and six hull. Unblocked meteors damage hull; subsequent waves scale with participant count, capped at 12 meteors. All are opt-in by opening their game link, free of loyalty spending, and bounded to 1,000 players and 20,000 accepted message IDs per round.

## Puzzle party games

`memoryparade.html`, `oddoneout.html`, and `sumsquad.html` use `puzzle-party-engine.js`, `puzzle-party-view.js`, and the shared audience transport. Memory: `!ready` starts four 15-second sequences (five seconds visible, ten for answers), with one `!remember DIGITS` submission per viewer per sequence. Odd One Out: five distinct 12-second multiple-choice questions; `!odd 1|2|3` keeps the latest vote per account, limited to one change per second. Both award every correct viewer one score per question and reset scores each match. Sum Squad: alternate viewers using `!add 1` through `!add 9` to reach 20, 30, and 40 within 90 seconds; three-second account cooldown, 300ms global limit, and no overshoots. All use bounded per-match state, classic local scripts, and no loyalty spending or outgoing chat.

## Quiz games (typed answers)

`cluedrop.html`, `sneakpeek.html`, `emojicharades.html` and `quiznight.html` run on `games/quiz-kit.js` (rules, chat, scoring) and `games/quiz-view.js` (drawing) over `arcade-kit.js`. Viewers type the answer itself; there is no command. Clue Drop shows four clues one at a time (`quiz-clues.js`). Sneak Peek hides a picture behind tiles, a mosaic, a close-up, a spotlight or a shadow (emoji pictures in `quiz-emoji.js`, flags drawn by `quiz-flags.js`, or a host's own https pictures). Emoji Charades shows a row of emoji (`quiz-emoji.js`). Quiz Night rotates all three. The first three right answers score in order: the prize is 500 falling by 100 each fifth of the round, second place gets 60% and third 30%, and the round stays open `grace` seconds (default 6) after the first right answer. A two-round streak adds 50, the last round counts double when a game has four or more rounds, a top ten shows between rounds, and a podium ends the game and awards season stars. Matching ignores case, accents, punctuation and a leading article, accepts plurals and small typos, and never accepts a typo that is itself another answer in play. Options: `rounds` (2-30, default 8), `time` (5-180 seconds; default 40 for clues, 30 for pictures, 28 for emoji), `grace`, `level=easy|medium|hard`, `topic=` (alias `pack=`), `board=N` (top ten every N rounds, 0 for the end only), `letters=0`, `style=mosaic|tiles|zoom|spot|shadow`, `custom=Answer=alt|clue|clue;...` and `questions=https://...json` (objects with `answer`, `also`, one of `clues`, `emoji` or `image`, and optional `topic` and `level`). State hooks: `SSNClueDrop`, `SSNSneakPeek`, `SSNEmojiCharades`, `SSNQuizNight`; `state()` hides the answer while a round is open. Two rounds with no chat at all send the page to an idle screen until someone types. Emoji rounds are skipped on a machine that cannot draw colour emoji. Nothing is stored except season stars.

## Themed chat crowds

`monstermob.html`, `bitbunch.html`, `petparade.html`, `pixelheroes.html`, `botsquad.html` and `moonwalkers.html` are themed versions of Chat Crowd on a shared engine, `games/crowd-kit.js` (the crowd, walking, jumping, meeting, name tags over heads, speech bubbles); each theme file draws its characters and adds commands. Every chatter becomes one character in a strip along the bottom of the window; there is no join command. Shared options: `max` (4-60, default 30; Pet Parade 24, Monster Mob 22; a narrow window holds fewer), `idle` (minutes of silence before a character leaves, default 10), `scale`, `membersonly`, `onlytype`, `hidetype`, `chroma`. With more than 14 characters a name tag shows for six seconds after its owner chats. Pet Parade draws its animals with the Overlay Studio pet rig (`overlays/templates/petrig.js`): `!pet dog|cat|bunny|fox|raccoon|panda|capybara`, `!hat party|crown|cap|bow|flower|beanie|tophat|shades|headphones|santa|witch|off`, `!sit`, `!beg`, `!paw`, `!spin`, `!jump`, `!nap`, `!dig`, `!zoomies`, `!hug [name]`, `!fetch` (the nearest pets race for a ball; the winner earns a season star and brings it back). Pixel Heroes: `!class knight|mage|archer|rogue|healer`, 10 XP per chat message at most every two seconds, level n needs 30 x n more XP, a monster (slime, bat, mushroom, skeleton) appears every 25-40 seconds and any chat or `!attack` strikes it, the last blow earns a season star, `!jump`, `!cheer`, `!dance`, `!hug`, `!duel`. Bot Squad: the robot's screen shows the chatter's avatar; `!beep`, `!scan`, `!spin`, `!charge`, `!jump`/`!boost`, `!wave`/`!hi`, `!dance`/`!boogie`, `!hug`, `!duel`/`!zap`. Moon Walkers: low gravity; `!jump`, `!flip`, `!float`, `!wave`, `!dance`/`!moonwalk`, `!hug`, `!duel`/`!bump`, `!flag` (a flag in the chatter's colour for 90 seconds, at most eight). Monster Mob gives each chatter a monster from a seeded generator (14 bodies, 16 colours, fur, pattern, eyes, mouth, headgear, arms, legs, tail): the seed is a hash of the name, and of five candidates the one least like the monsters already present is used, so the street stays mixed. `!monster [words]` (also `!reroll`, `!mutate`, `!morph`, `!new`) rolls a new one, at most every 1.5 seconds, and takes part words: bodies `blob|wide|tall|box|pear|big|ghost|round|cone|drop|mushroom|peanut|longneck|slug`, the colours `red|orange|yellow|lime|green|teal|cyan|blue|indigo|purple|pink|magenta|brown|grey|white|black`, and `fuzzy|smooth`, `cyclops|spider|stalks|three`, `horns|unicorn|antennae|ears|bunny|bear|antlers|spikes|fin|sprout`, `wings|claws|tentacles`, `floating|pogo`, `tail`, `spots|stripes`, `fangs|beak`. `!roar`/`!rawr`/`!boo` startles smaller monsters within reach, `!cookie`/`!eat`, `!feed [name]`/`!share`, `!tickle [name]`/`!poke`, `!ride [name]`/`!stack` (a pile is at most three high and has to fit the strip; `!jump` or `!off` gets down; a ride lasts 11 seconds), `!nap`, `!jump`, `!wave`, `!dance`, `!hug`, `!duel`/`!bonk`. Outside demo mode an idle monster shares a cookie with, tickles or climbs on a neighbour every 14-26 seconds; a tip rains cookies on up to nine neighbours. Its pictures are sized per monster (`c.box`) and hover or bounce through `c.oy` without repainting. 8-Bit Bunch (`bitbunch.js`) is a cast of 35 hand-drawn pixel characters (`knight|slime|wizard|ninja|pirate|viking|astronaut|robot|cowboy|queen|archer|miner|jester|samurai|chef|vampire|diver|witch|ghost|skeleton|bat|frog|cat|penguin|dragon|crab|octopus|snake|bee|ufo|snowman|pumpkin|golem|rabbit|mimic`), each a letter grid of three frames (stand, step, action) drawn in whole screen pixels and tinted with one of thirteen colours; a newcomer gets the first character, in an order shuffled by their name, that nobody on the street is using. `!char [colour] [character]` (also `!hero`, `!be`, `!pick`, `!swap`) changes it, at most every 1.5 seconds. An ordinary message earns one coin at most every 1.5 seconds, shown as the name tag badge and kept for the page session; a coin falls on the street every 9-16 seconds and the nearest free character runs for it; every tenth coin gets a flourish. `!shoot [name]`/`!fire`/`!zap` (three second cooldown; the target flashes and is knocked back), `!power`/`!grow`/`!big` (double size for ten seconds, twenty second cooldown), `!warp`/`!teleport`, `!follow [name]`/`!party`/`!line` (fourteen seconds, `!stop` ends it, a line cannot follow its own tail, and followers jump when their leader does), `!jump`, `!wave`/`!cheer`, `!dance`, `!hug`, `!duel`/`!fight` (the winner also gets a coin). A tip drops a chest that throws eight coins across the street, gives the tipper five and doubles their size for fourteen seconds. In all six a paid message triggers a tip effect, duels award the winner one season star, and nothing else is stored. State hooks: `SSNMonsterMob`, `SSNBitBunch`, `SSNPetParade`, `SSNPixelHeroes`, `SSNBotSquad`, `SSNMoonWalkers`.
