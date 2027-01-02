# Viewer Triggers

Let viewers trigger sounds and GIFs, request rewards, get chat replies, or send commands to your bot.

## Play your first sound or GIF

Open [Social Stream Ninja](https://socialstream.ninja/docs/download.html), switch it on, and open your chats. In the SSN menu, open **Global settings and tools > Commands > Manage viewer triggers**. You can also search for **Manage viewer triggers** or open it from **Flow Actions**.

If you opened Viewer Triggers directly, paste your session ID or an SSN link and click **Connect**. The command choices appear when SSN answers.

![Flow Actions in the SSN menu with separate controls for copying the OBS source and managing viewer triggers.](images/chat-commands/section.png?v=fab445adb3eb)

1. **Pick a trigger.** Preview `!airhorn` for an arena horn or `!celebrate` for confetti and applause. Click **Enable** to save it. For a saved trigger, **Edit** opens its settings and on/off switch.
2. **Add Flow Actions to OBS.** Click **Copy OBS browser source link** and paste it into a **Browser** source in your scene. If step 2 directs you to SSN, search the SSN menu for **Flow Actions** and copy the configured link there. If you already use Flow Actions, use that source.
3. **Test on stream.** Show the source and click **Test on stream**. The test plays on the overlay and costs no points.

![Sound or GIF setup with starter previews and Test on stream.](images/chat-commands/page.png?v=d30589682947)

Click **Browse sound library** to preview more sounds and add several at once. Open **My commands** to edit a sound, add a GIF link, or change the command name. **Add a command** brings you back to setup.

## Reply in the viewer's chat

Choose **Chat reply**, enter `!discord` and your Discord invite link, then click **Add reply**. The form clears so you can enter the next command. When a viewer starts a message with `!discord`, SSN posts the link back to that chat. Use a source signed in to post there. If you restrict bot replies by account role, the source account must have an allowed role. A reply works without an OBS source.

To add or edit a reply on an existing command, open its row and edit **Chat reply**. When that command or an alias starts a message, the Auto-responder skips rules matching that word. Leave **Chat reply** empty to let the Auto-responder answer alongside a sound or GIF.

## Forward commands to your bot

Choose **Forward to bot**, enter a command your bot knows and choose the chat where it listens. Click **Add forwarding command**. Enter another command for that chat, or open **My commands** and use **Paste a list** in the forwarding group. Forwarding alone does not need an OBS source.

## Fulfill a reward yourself

Use a manual reward for something you do on stream, like taking a viewer's challenge.

1. Choose **Add a command > Manual reward**. Enter `!challenge` and a price in points. Use zero for a free request. For a paid reward, enable **Points System** in SSN.
2. To accept up to five challenges, set **Total quantity** to `5`. Leave it blank for unlimited requests. Click **Add reward**.
3. Have a viewer type `!challenge Play the next round using only the keyboard.` SSN holds the points and saves the request, even if you restart.
4. Click **Requests** at the top of Viewer Triggers. Choose **Complete** when you've done it, **Refund** to return the points, or **Dismiss** to decline a free request.

![Manual reward setup for five challenges at 500 points each.](images/chat-commands/manual-create.png?v=0629f058b3fa)

![Two viewer requests with their messages, prices, expiry times and Complete and Refund buttons.](images/chat-commands/manual-requests.png?v=9bd695f0679b)

Unfinished requests expire after 24 hours. SSN returns the original points automatically, including on the next startup if SSN was closed.

**My commands** shows how many are left. Each request reserves one spot. Completing it uses that spot. A refund, dismissal or expiry frees it. When the reward sells out, new requests cost no points.

To add two more spots, raise **Total quantity** from `5` to `7`. Set it to `0` to stop new requests. The count carries over between streams. Only requests made while a limit was set count toward it.

To use an existing command, open it in **My commands** and switch on **Fulfill manually**. This pauses its automatic actions and group forwarding until you switch it off. Choose a name that no other reward or paid flow uses.

**Moving to a new host?** [Save and restore a full backup](giveaway-points-guide.html#recovery-checklist) to keep manual rewards, remaining quantities and waiting requests together. Open **Viewer Triggers**, check the prices and quantities, then enable the restored commands. If an older backup only restores requests, finish or refund those first and recreate each reward with the quantity still available.

## Manage groups

Commands in a group share settings. Open **Sounds** or **Bot commands**, or click **New group** to make another.

- **Viewers type in**: click the chats where the commands should work. Leave them all unpicked for **Any chat**.
- **Gets sent to**: click a chat only if you want the command posted there. Leave it at **Nowhere** for a group that plays sounds.

### You already have a bot (Firebot, Mix It Up, Streamer.bot)

Your bot hears one chat, usually Twitch. Pick that chat under **Gets sent to**. A viewer who types `!velkhana` on another site then has `!velkhana` posted in Twitch from your account, and your bot plays the sound it already has for it.

Only the command itself is posted. Switch on **With the words typed after it** if your bot needs the rest of the message.

### You want SSN to play the sound

Leave **Gets sent to** at **Nowhere** and add sounds in the next step.

## Add and manage commands

Open the group and use one of these:

- **Paste a list.** Paste your commands, one per line, or paste anything that has them in it. The page shows which are new before it adds them.
- **Browse sound library.** Tick single sounds or a whole pack. Each sound becomes a command named after it: *Arena horn* becomes `!arenahorn`.
- **Add one.** Type a single command.

![Pasting a list of commands. The page shows 200 new commands before adding them.](images/chat-commands/paste.png)

Click a command to change its name, give it a second name, pick its sound, add a picture, or give it its own price.

![The sound library with one pack ticked, ready to add 19 commands.](images/chat-commands/library.png)

Use **Find a command** to search names, aliases and labels across groups. Tick individual results or click **Select all N matching** to include every page. You can untick exceptions, switch the selection on or off, move it to a group, or delete it. Use **Set chat reply** to apply the same text to the selection, or apply an empty reply to clear it. Moved commands inherit the destination group's settings.

## Prices, waits and limits

These are set on the group and apply to every command in it.

- **Costs** sets a price in points. Switch on the **Points System** in the menu's Settings tab first. Points are taken when the sound or picture starts. For a command that only replies or forwards, SSN needs confirmation of a post from the source or a copy from your own account. Otherwise the points are returned.
- **For SSN to know your account** in a chat it types into, put the name you chat with under **User roles and display names > Hosts** in the menu. Name one account per chat site; write it as `name:twitch` to name it for one site only. With no name, or with several hosts named for the same site (a co-host, say), SSN cannot tell which account its post came from: a priced command that only posts into that chat is still sent, but not charged.
- **Waits**: seconds between any two commands in the group, and seconds each viewer waits before their next one.
- **Per stream**: the most uses in total, and for each viewer. **Reset limits** starts them again. They also restart with SSN.
- **Who can use it**: everyone, members and subs, VIPs and mods, or mods only.

You never pay or wait for your own commands. Mods skip the waits.

## Soundboard

Search for **Soundboard** in Social Stream Ninja (SSN) or open **Global settings and tools > Commands > Soundboard**. Click a button to play it and click again to stop. Hotkeys work while **My buttons** has focus. **Esc** stops board playback.

- **Add sound** picks a library clip. Use the three dots on a button to rename it, move it, set a hotkey, adjust volume or loop it.
- **Audio editor** opens a button, an audio file or a microphone recording. Drag across the waveform or enter start and end times. Preview the selection, then add it as a new button or download a WAV.
- **Copy dock link** gives you a private URL for **Docks > Custom Browser Docks** in OBS. Capture the board's device audio in OBS. Use **Board settings > Export board** and **Import board** to move your buttons and recordings between browsers or into the dock.

### Share a viewer soundboard

1. Add **Flow Actions** as an OBS Browser Source. Open **Viewer settings** on your soundboard.
2. Choose a library sound, enter a command and click **Enable in chat**. Set a price if the Points System is on. Change limits or disable commands in **Manage viewer triggers**.
3. Select the commands to include, click **Copy viewer link** and share it with your audience. Viewers can preview sounds for free and paste a command into the stream chat. SSN checks the viewer's permissions, points and cooldowns there.

The link lists the sounds and prices you selected. Share a fresh link after changes. Local recordings, edited clips and private dock settings stay off the viewer page.

## While you are live

- **Pause all** stops new commands and cancels chat posts still waiting in line. Viewers get their reserved points back for canceled posts.
- **Skip** stops the sound that is playing. **Stop sounds** empties the line.
- **Just now** lists what viewers used and why a command did not run.
- **New in chat** collects commands viewers typed that are not in a group. Tick them and click **Add**, or **Hide** the ones you do not want.

## For your viewers

- Viewers type `!commands` to get your list in chat. Change the word under **List command**, or empty the box to switch it off.
- **Copy list** copies every command and price as text, for a channel panel or Discord.
- **Save as web page** saves a searchable page you can upload anywhere.
- **Explain skipped commands in chat** tells a viewer why their command did not run, at most once every 20 seconds each.

## If something does not work

- **Nothing plays.** Check that the page says **Overlay connected**, and that the overlay's source is visible in the OBS scene that is live. **Test on stream** says what went wrong. An overlay opened in an ordinary browser tab needs one click before it may play sound.
- **A command is not sent to my other chat.** That chat has to be open in Social Stream Ninja and signed in. **Just now** says whether the chat was not open, did not take the post, or never showed it.
- **A command says "does nothing yet".** Add a sound, picture or chat reply, or choose a chat under **Gets sent to**.
- **A priced command does nothing.** The Points System is switched off, or the viewer does not have enough points.
- **Several viewers use the same priced command at once.** SSN queues identical posts when it relies on the chat showing its own copy. A post that waits 20 seconds for its turn is canceled. If you switch the destination tab to another chat, the waiting post is canceled too.
- **"Sent, not charged."** The viewer keeps their points when SSN cannot tell whose request succeeded. If the posting account is unknown, name it under **User roles and display names > Hosts**. After two identical requests produce just one copy, SSN briefly queues the next repeat. Charging resumes automatically.
- **Your own post shows up in the dock.** In a chat that does not tell SSN who wrote a message, a post of SSN's that takes more than four seconds to appear is shown like any other message. SSN does not run it again. Naming your account, as above, hides it.
- **Every command reaches my other chat, not only the listed ones.** An older **Forward chat !commands** switch is still on. The page shows a line at the top with a **Send listed commands only** button.
- **Hide chat commands is on.** Listed commands still work. They are only kept out of your dock and overlays.

Your groups are stored in this copy of Social Stream Ninja. They are not part of the settings export, so set them up again if you move to another computer.
