# Viewer Triggers

Use this page when a user asks about sound alerts from chat commands, a `!command` that plays a sound or shows a picture, sending `!commands` from one chat to another (Firebot, Mix It Up, Streamer.bot listening on Twitch), a missing `!` on a relayed command, commands that cost points, command cooldowns, or managing a long list of commands.

User guide: `docs/chat-commands.md` (`https://socialstream.ninja/docs/index.html?file=chat-commands.md`).

## Source Anchors

- `commands.html`, `shared/commands/control.js`, `shared/commands/control.css`: the manager page.
- `shared/commands/core.js`: names, matching, waits, limits, the chat list.
- `shared/commands/background.js`: storage, points, delivery to the overlay, sending to other chats (`window.ssnCommands`).
- `shared/commands/player.js`: playback on `actions.html`.
- `background.js`: `ssnCommands.claim` in `applyBotActions`, `ssnCommands.run` at the end of `sendToDestinations`, `ssnCommands.hidden` at the `filtercommands` checks, the `commands` operator action, the `ssnCommands` runtime message, `commandReceipt`.
- In `popup.html`, **Global settings and tools > Commands > Manage viewer triggers** and **Flow Actions > Manage viewer triggers** open the command editor. **Copy OBS browser source link** in Flow Actions copies the configured overlay.

## What It Is

A page where the streamer keeps chat commands in groups. A group's settings apply to every command in it. A command is matched on the first word of a chat message, ignoring capitals. `!roar` matches `!roar` and `!roar loud`, not `!roaring`.

A command can do any of these:

- Reply in the originating chat with its saved **Chat reply**. An active row with reply text takes precedence over Auto-responder rules matching its command word or the alias the viewer used.
- Play a sound on the Flow Actions overlay (`actions.html`). Sounds come from the packaged sound library or an `https` link.
- Show a picture or GIF (an `https` link) on the same overlay.
- Be posted into another chat from the streamer's own account, when its group has a **Gets sent to** chat.

Typical URL:

```text
https://socialstream.ninja/commands.html?session=SESSION_ID
```

The page talks to the host over the session's own connection (peer-to-peer, or the relay with `server3`), like the Captions page. It needs the session ID; without one it asks for it.

## Fast Answers

- **"My relayed command lost its `!`."** Open **Viewer Triggers**, choose **Forward to bot**, and select the chat your bot reads. The older **Forward chat !commands to Twitch/Kick/YouTube** switches forward every command to the chosen chat.
- **"Do I set up every alert one by one?"** No. Make one group, pick the chats once, and paste the whole list. **Paste a list** takes one command per line or any text that contains them.
- **"The forwarded command shows my name."** Expected. SSN posts it from the streamer's connected account, so the bot sees the streamer as the sender.
- **"Nothing plays."** The Flow Actions overlay must be open in OBS and its source visible in the live scene. The page shows **Overlay connected** when a display is there. **Test on stream** on a command checks it.
- **"A priced command does nothing."** The Points System must be on, and the viewer needs enough points. Points are held first and only taken once the sound has started on the overlay, or once the destination chat has confirmed the post. Otherwise they are returned.
- **"Hide chat commands is on."** Listed commands still run. They are only kept out of the dock and overlays.
- **"Where are my commands after moving computers?"** Groups are stored in that browser's or app's own storage (IndexedDB `ssnCommandsDB`). They are not in the settings export.

## First Use And Bulk Edits

- The page was called **Chat Commands** until 2026-11-29. The file and link are unchanged (`commands.html`).
- Connect to SSN to use **Add a command**. Choose a sound or GIF, a chat reply, or bot forwarding. **Preview** plays locally. **Enable** saves a preset, and **Edit** opens its row. **Browse sound library** can add several sounds at once.
- **My commands** opens the list without creating a group. **Add a command** returns to the same three choices. After adding a reply or a forwarding command, enter the next one in the same form. Use **Paste a list** in the forwarding group to add several at once.
- **Waiting for SSN** means the page has a connection but has not received a recent host reply. Open SSN and switch it on. The page checks again automatically.
- **Find a command** searches names, extra names and labels in every group, 40 results to a page. Ticks are kept from page to page. **Select all N matching** takes every page; unticking a row leaves that one out. The selection can be switched on, switched off, moved to a group, or deleted.
- Changing one row from the results (its switch, its name, deleting it) keeps the other ticks. If the list was changed anywhere else in between (a second open page, **New in chat**), the bulk action is refused with "Commands changed. Search again and review your selection." and nothing is changed.
- A bulk move into a group that would pass 5,000 commands is refused whole.

## Group Settings

- **Viewers type in**: chats the group listens in. None picked means any chat.
- **Gets sent to**: chats the command is posted into. Only the command itself is posted unless **With the words typed after it** is on.
- **Who can use it**: everyone, members and subs, VIPs and mods, or mods only. The host is always allowed.
- **Costs**: points per use. A command can have its own price.
- **Waits**: seconds between any two commands in the group, and seconds per viewer. Mods and the host skip waits.
- **Per stream**: most uses in total and per viewer. Counts restart with SSN, after six quiet hours, or with **Reset limits**.
- **Sound**: volume, and one at a time or on top of each other.
- **Picture stays**: seconds a picture is shown.

## Behaviour Worth Knowing

- A command name must be unique across all groups, including extra names.
- Names starting with `/` or `.` are refused, because chat sites read those as their own commands.
- The host never pays or waits. A bot's messages never trigger commands.
- With a group sending a command to a chat, Relay all messages does not also relay that command, and the older forward switch does not send it to that chat a second time.
- A command is sent only to open chats of the selected platform. Switching the selected tab to another chat cancels the waiting post.
- A post counts as sent when the platform's own result says so (the Twitch source's answer, YouTube's send result), or when the posting account's own copy shows up in that chat (see below for how the account is known). A source that only acknowledges the request has not sent anything yet. In the desktop app, YouTube's own sender reports its real result too. When the sender cannot type into a chat's message box, the command is returned at once. A post that is typed but has not shown up after eight seconds is recorded as not confirmed and is not charged.
- SSN starts looking for a copy when it presses Enter or sends the request. If the sender reports that it could not post, a message held while it waited for that result is treated as a viewer's message.
- When a sender stops answering, its attempt times out after 15 seconds. A send that resumes after timing out cannot start a new post. SSN removes the command from its reply filter when the send fails or its wait for a copy ends.
- While a post is unaccounted for (up to eight seconds), a message with the same words from that chat tab gets one of four answers: **own** (SSN's post: dropped, not run), **viewer** (shown and run), **seen** (may be either: shown, even when the host hides their own replies, but not run again), or nothing (not about a command post; the host's usual reply rules apply).
- Who wrote it decides. (1) The source signed in and reported its posting account, today only the Twitch WebSocket source (`ssnCaptions.accountSent`): its account is own, any other account is a viewer at once. (2) Exactly one host is named for that platform under **User roles and display names > Hosts** (`hostnamesext`, `name` or `name:platform`), or the source flags the host and none is named: that name is own; anyone else is seen, and the post stays open for its real copy. (3) Several hosts are named for the platform: a message from any of them is seen and proves nothing. (4) Nothing is known, which is most chat pages: the first identical message within four seconds of the post is taken for it (own); between four and eight seconds one is seen; either way the next identical message is a viewer's.
- A priced command that only posts waits up to eight seconds for the source to confirm that send or for enough identified copies to account for it. If identical words appear but the send is still uncertain, activity shows "sent, not charged" (`unproven`). The points go back and the viewer keeps their wait. A free command is listed as sent as soon as identical words appear.
- Identical paid posts wait their turn when the destination confirms them by echo. A repeat sent within 20 seconds of a missing post needs a separate confirmation. If only one copy appears, SSN gives the next repeat time to wait for the other copy. A command that waits 20 seconds for its turn is canceled. Pause all also cancels waiting posts and returns their reserved points.
- A message answered **seen** is also left alone by the older "forward chat !commands to Twitch / Kick / YouTube" switches and by Relay all messages (`ssnCommands.copy`), so one command never reaches another chat twice. Other features treat it as an ordinary message.
- Known limits where nothing is known about the account: a viewer who posts the identical command within four seconds of SSN's post, before that post shows up, is taken for it and dropped, and SSN's own post arriving after it is then handled as a viewer's message under the streamer's name; a post of SSN's that takes longer than four seconds to show up appears in the dock as a message from the streamer's account. Neither is charged to anyone or run twice. A late viewer and a late copy cannot be told apart, which is why both are shown and neither is run.
- The overlay tells the host when a sound is in line. When its turn comes it asks the host first, and starts only when the host answers "go", which the host does only while the viewer's points are still held. It then reports that it really started, or that it will not play (blocked by the browser, hidden in OBS, could not load, stopped, too much already waiting, no go-ahead within four seconds, or its turn not reached within a minute). The minute is checked again when the go-ahead arrives. Sounds keep the order they were asked for in. A request the host has given up on gets no go-ahead, so nothing plays after its points were returned.
- How long the host waits follows from who has the request at that moment: a display with it in line has 75 seconds from when it took it, a display told to go has ten seconds to say it started. One display dropping out never shortens what another was given.
- With several displays open, every display that is on screen plays the reward, and it is paid for once. No display is picked: each one asks and is told to go, also after another display has already started it. One refusing or dropping out (for example its scene was switched away between asking and the answer) does not cancel a reward another display can still show. Once a request has gone out over the relay it stays open for eight seconds, so a slow display can still answer; a request that reaches a display later than that is not shown.
- **Test on stream** plays at once, on top of anything playing, and does not wait in line.
- Viewers can type `!commands` (the word can be changed or switched off) to get the list in chat, cut into numbered pieces. A command with its own price shows it, including `(free)`.
- **Explain skipped commands in chat** sends a reason to the viewer's chat at most once every 20 seconds per viewer.
- **New in chat** collects up to 300 unlisted `!commands` seen while at least one group exists.

## Limits

- 200 groups, 5,000 commands in a group, 20,000 in total.
- 40-character names, 10 extra names per command.
- 30 sounds or pictures waiting on the overlay at once, and no more than about 45 seconds of them in line; further requests are refused and not charged. A picture counts for the time it stays up.

## Not Covered

- No direct link to Firebot, Mix It Up or Streamer.bot. A command reaches those bots only as a chat message.
- No local sound or picture files; a sound is from the library or an `https` link.
- No hosted public list for viewers. **Copy list** and **Save as web page** produce something the streamer posts or uploads.
