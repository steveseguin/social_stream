# Managed giveaway/economy ownership

`service.js` is host-only. It uses the existing `PointsSystem` database and its
`userPoints` and `economyRecords` stores. `managed.js` is a read-only audience
renderer. `popup.js` and `control.js` are adapters to background commands, not
independent wallets. `core.js` preserves the older in-memory free-draw core.

## Invariants

- Read current balances and update balance, round and receipt in one readwrite
  transaction. Await only IndexedDB requests inside it; never await a network call.
- `pointsSpent` includes `pointsReserved`. Available balance remains
  `points - pointsSpent`; never subtract the reservation again.
- Price/prize rules freeze once entries exist. Point prizes are issuance; pot
  settlements redistribute stakes. Returning stake is not newly earned points.
- `userKey` retains the legacy exact `chatname:type` identity. Entries retain that
  key alongside the source identity. Do not merge accounts by display name.
- Every economic retry uses the original operation ID. The journal checks its
  parameters. Callback IDs alone do not guarantee business idempotency.
- Store the result before displaying it. Never trust a winner reported by an
  overlay. The managed Number Hunt secret stays on the host.
- A restart closes open rounds for review. Cancellation returns reservations;
  reset cannot discard them. Completed outcomes cannot be cancelled.
- `summary:` records are derived routing/list summaries, not settlement inputs.
  Audience snapshots contain at most 120 entries and 20 winners. Never settle
  or export the full participant book from those samples.

## Points games

`predict`, `derby`, `jackpot`, `crash`, `slots` and `duel` are round kinds in
`service.js`, not separate wallets. `games-host.js` is the background adapter for
their chat commands (`!bet`, `!spin`, `!duel`, `!accept`, `!decline`), the timer
that restarts a self-running round, and chat announcements. The pages under
`games/` built on `games/points-kit.js` only draw the snapshots they are sent.

- Every result (finishing order, crash point, reels, duel flip, jackpot ticket)
  is drawn on the host with the secure source and stored in the same transaction
  that pays it. A display replays a stored result; it never reports one.
- Pot games (`predict`, `derby`, `jackpot`, `duel`) only move stakes between
  players. A jackpot's `prizePoints` bonus is the one issuance. `crash` and
  `slots` pay from a table scaled by `rtp` (50-100), so they can issue or absorb
  points; at 100 they are even over time.
- `wagerNet` on an account is its running result across these games. Winnings
  first reverse that account's earlier wager losses (`pointsSpent`), and only the
  remainder is added to lifetime `points`. A loss first comes back off earlier
  winnings in lifetime `points`, and only the remainder stays in `pointsSpent`.
  So lifetime `points` is always earned points plus the net won, however often
  the same points change hands. Use `credit`/`debit`/`settleEntry`; do not add to
  `points` directly when paying a bet.
- A bet needs a source message ID so a replayed chat message cannot stake twice.
  The operation ID for anything typed in chat (`!bet`, `!spin`, `!ticket`, a
  keyword entry) is the message alone: not the round, not the game. The same
  message arriving again in a later round, or after the host switched games, is
  refused by its receipt. The request still carries the round ID the viewer was
  answering, so a bet that is being worked out while the round is replaced is
  refused instead of landing on a different question.
- One captured message spends points once, in one giveaway, whichever route
  brings it: the chat handler or an Event Flow action. `handleGiveawayAction`
  attaches `source` (`route` `chat` or `flow`, plus the message identity) and the
  service stores a message-wide claim with any paid action (ticket purchase with
  a price, spin, duel stake). The other route's attempt, in that giveaway or any
  other, is then answered as a duplicate. This covers a flow that continues
  asynchronously (no `meta.giveawayHandled` marker yet when the chat handler
  runs) and a message a flow bet with turning up again after the host opened a
  different game. Free entries and grants spend nothing and make no claim, so a
  flow that enters every chatter for free does not block their bets. The marker
  is still honoured, for the game it names only. A flow may act more than once
  for one message.
- `handleGiveawayAction` is the one gateway for anything a captured chat message
  does to a giveaway, from the chat handler (`chat:` operations) or an Event Flow
  action (`flow:`). The three rules below are applied there, to both routes. Do
  not re-implement them in a caller: four review rounds found the same fault each
  time a rule lived in only one of the callers.
- Identity. `giveawayMessageKey` says which message this is: an ID in
  `meta.messageId`, or a text ID of 16 or more characters in `id` (Twitch's
  socket sends its own there), was given by the chat source and survives a host
  reload; any other `id` is the host's own counter and is tied to the page load.
  `giveawayMessageIdentity` adds the source type and nothing else. The user is
  not part of it: the same message can arrive with or without a user ID
  depending on how it was captured. Chat receipts, wallet claims, arrival records
  and Event Flow receipts all use it, so two captures of one chat line are one
  message. A source that sends no ID of its own cannot be recognised after a
  reload.
- Round. `noteGiveawayArrival` records which rounds were open when a message
  first arrives (top of `applyBotActions`, which every ingress path runs before
  Event Flow). The record is kept, not used up, so a second delivery or a flow
  acting later finds it. The gateway then binds every entry or bet to the round
  in that record: not open then, or replaced since, and it is refused. With no
  record at all (the message arrived before this host was keeping them) nothing
  that costs points is accepted. A direct call that skips the arrival step, as a
  test might make, must call `noteGiveawayArrival` first.
- A round is its rules. `startgiveaway` with different rules on a round nobody
  has entered gives it a new round ID and generation, so closing a prediction,
  editing its answers and reopening it cannot receive a bet made on the old
  answers. Reopening unchanged keeps the round. A duel challenge still waiting
  locks the rules the way a ticket does, and waiting challenges are refunded on
  close, cancel and restart whatever kind the round now is.
- What a message was answering is also stored in the wallet (`bind`), beside its
  claim, the first time it tries to spend points: the rounds open at its arrival
  and, for a duel reply, the one challenge `!accept` or `!decline` meant. That
  stored note wins over the page's memory from then on, so a bet refused because
  its round was replaced stays refused when the same message arrives again after
  a reload. It is kept per message, not per session. `acceptduel` and
  `declineduel` take `duelId`; a reply never passes to a challenge made later.
- Arrivals are recorded by `holdGiveawayArrival`, the first thing
  `processIncomingMessage` and `applyBotActions` do, before anything else in the
  host can hold the message (another feature waiting on a reply, a bot action, a
  saved flow). It makes no guess about the message: not what it says, not which
  flows exist. Every message is noted in page memory. On an installation that
  has ever run a giveaway the host is started if it was not, and every arrival
  is also written to `arrivals.js`, a small database of its own, so a reload
  forgets nothing from the last 30 minutes. It is not in the wallet's store: a
  busy wallet cannot hold the write up, and nothing of it is in a backup. One
  write at a time, so a burst is a few writes. Memory keeps an arrival for as
  long as the store does, with no count limit a busy chat can push past; what
  the store holds is read back once when the page loads.
- "Has ever run a giveaway" is one flag in localStorage. An installation from
  before the flag existed is asked once what its wallet's store holds.
- Spending for a message waits until its arrival is written. If it cannot be
  written, nothing is spent for it: a reload would otherwise forget what it
  was answering. If the host page dies before the write, the message is as
  good as never seen; nothing can be done about that from here.
- `getGiveawayHost` shows the host to the rest of the page only once its rounds
  are loaded. A message that arrives while it is starting waits for it instead
  of seeing a host with no rounds.
- Measured in the extension: 0.002 ms a message where no giveaway was ever run;
  about 0.5 ms a message one at a time otherwise; 3 writes for a burst of 2000.
- Only open rounds are noted; a giveaway that is not in the note was not open.
  Arrivals and the notes that never led to a spend are dropped after 30 minutes.
- A refusal because loyalty points or host controls are switched off is kept
  like any other refusal.
- The wallet recognises older chat and flow receipts across sessions. It matches
  the operation, action, giveaway and amounts even when a different capture
  supplies the viewer ID or the round has since changed. A saved flow that
  resumes skips purchases already completed by that node for that message.
  A paid purchase blocks a second charge through the other route. Free tickets
  leave the message eligible for a paid purchase.
- New ticket receipts record the points charged. For older receipts the wallet
  reads the ticket price in effect at the time. If the price cannot be recovered,
  it treats the purchase as paid.
- On startup the host copies recent arrivals from older wallets into the
  arrival store. It removes each batch from the wallet after the copy commits.
  If the copy fails, the next startup retries within the 30-minute retention period.
- A refusal is kept with its operation (`refuse`), for both routes: not enough
  points, round gone, game closed. The same message and action do not go
  through when they turn up again; a different flow action for the same message
  has its own operation. A receipt compares the wallet being played from, not
  the user ID or login, so the same operation seen through another capture of
  the chat is a duplicate, not a conflict.
- The chat handler answers a command once (`bind` with `mark`), `!decline`
  included. A second
  sight of the same message, as another capture of the same chat line or after
  a reload, is ignored whatever the first answer was, including answers the chat
  handler gave by itself (which game?, spin cooldown). `!ticket` follows the
  same rule. Flows are not marked: a flow may act more than once for a message.
- An entrant is matched by wallet first, then by whatever is known about the
  viewer (`sameViewer`): two captures of one chat, one with a user ID and one
  without, are the same entrant. Only a user ID or login that both captures
  know and that differs makes two entrants, which is still refused as two
  people sharing one name-keyed wallet.
- A duplicate is answered with the round it belonged to; `handleGiveawayAction`
  ignores that reply when the round has been replaced, so it cannot become the
  live state or restart a timer.
- A by-hand close, cancel, reset or open stops a self-running game before the
  action runs, unless the request names an earlier round.
- Bots, replays, private and history messages never bet. A viewer cannot change
  side or cash-out point after betting, and cannot accept their own duel. A
  choice is stored as text: `1` and `"1"` are the same answer.
- Crash pays whole points; the odd hundredths of a payout are settled by a draw
  with that probability, so the expected return does not depend on bet size.
- `PointsSystem.recoverEconomyBackup` validates these rounds too: their rules, and
  pending duel stakes, which count toward each account's held points. The restore
  itself hands those stakes back and empties the waiting list, because the new
  host has no opponent and no timer for them. Do not rely on `recoverRounds` for
  that: it only sees rounds of the session the host is running.
- Slots and duel rounds stay open across a restart; waiting duel stakes are
  refunded. Other open rounds lock for review like any paid round.

Run `node tests/points-games.test.cjs`: the rules on real IndexedDB, the chat
command parser, then the popup, manager and host timers in the real extension.

## Records and recovery

The points DB is version 2. New business records use version 1, with stable IDs:
`giveaway:` current rounds, `archive:` prior rounds, `operation:` dedupe receipts,
`summary:` lightweight lists, `redemption:` sticker payment receipts, and
`migration` to prevent unintended reconstruction after a reset/recovery.

Complete backups include both stores in one read transaction. Recovery accepts
only a fresh target and validates reservation totals before writing. It does not
merge journals or rewind a populated host. Balance-only imports remain separate.

Optional server backup/sync is a future concern. No transport or credentials belong
in this module. A future adapter must handle authority and operation reconciliation;
merging balances with `max()` is not safe. Settings synchronization is separate from
settling pending purchases. This implementation provides local snapshot recovery,
not cross-device synchronization or a complete replication protocol.

## Limits and tests

Current rounds support 10,000 participants and 1,000,000 total tickets. Entries are
counts, not one object per ticket. One transaction commits each draw, including pot
allocation. Large rounds should be benchmarked before raising these limits; do not
split settlement into unjournaled batches. History/receipts currently have no
automatic deletion policy.

Run `node tests/giveaway-economy.test.cjs` for real IndexedDB concurrency, failures,
recovery and payouts. `giveaway-popup.test.cjs` clicks the isolated extension UI and
manager. `giveaway-overlay.test.cjs` checks audience modes and transport handling.
`eventflow-giveaway.test.cjs` checks failure isolation and simulation. Run the popup
search and existing points/sticker regression tests too. Do not launch SSApp unless
Steve expressly requests that runtime's tests. Native plugin tests live in the
separate `ssn-streamdeck` repository.

`node tests/giveaway-recovery.test.cjs` forcibly terminates only its own Windows
Chromium process tree to check committed purchase/payout recovery and an
interrupted draw transaction. The popup suite also imports its downloaded backup
through the manager in a fresh extension profile, restores the original session
through the popup, and refunds recovered tickets.

Optional integration checks (never part of an automatic app-launch suite):

- Set `SSN_GIVEAWAY_PLUGIN_BUNDLE` to the built `.sdPlugin` directory, then run
  `node tests/giveaway-popup.test.cjs`. It copies the plugin to a temporary directory
  and drives protocol key events against the real isolated extension. It does not
  modify device profiles or press physical keys.
- With OBS already running, idle, and its existing unauthenticated loopback
  WebSocket on port 4455 available, set `SSN_OBS_GIVEAWAY_TEST=1` and run
  `node tests/giveaway-obs.test.cjs`. It uses a temporary scene, returns to the
  original scene, and removes its own sources. It never changes OBS security,
  starts a stream/recording, or launches SSApp. Screenshots go to the OS temp folder.
