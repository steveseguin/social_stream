# Chat commands: sounds, pictures and sending commands to another chat

Let viewers type a command such as `!roar` to play a sound, show a picture, or pass the command on to another chat where your bot is listening. Commands live in groups, and you set a group up once for every command in it.

![The Chat Commands page with two groups. One sends commands to Twitch, the other plays sounds.](images/chat-commands/page.png)

You need [Social Stream Ninja](https://socialstream.ninja/docs/download.html). Sounds and pictures also need the Flow Actions overlay in OBS.

## 1. Open Chat Commands

1. Open Social Stream Ninja, switch it on, and open your chats as you normally do.
2. If the menu says you are in beginner mode, click **Switch to full mode**.
3. Select the **Interactive** tab and scroll to **Chat Commands**. It is also on the **Bots & AI** tab.
4. Click the link under the **Chat Commands** title.

![The Chat Commands section in the Social Stream Ninja menu, with its link and a Copy link button.](images/chat-commands/section.png)

## 2. Make a group

Click **New group** and type a name. Then choose two things:

- **Viewers type in**: click the chats where the commands should work. Leave them all unpicked for **Any chat**.
- **Gets sent to**: click a chat only if you want the command posted there. Leave it at **Nowhere** for a group that plays sounds.

### You already have a bot (Firebot, Mix It Up, Streamer.bot)

Your bot hears one chat, usually Twitch. Pick that chat under **Gets sent to**. A viewer who types `!velkhana` on another site then has `!velkhana` posted in Twitch from your account, and your bot plays the sound it already has for it.

Only the command itself is posted. Switch on **With the words typed after it** if your bot needs the rest of the message.

### You want SSN to play the sound

Leave **Gets sent to** at **Nowhere** and add sounds in the next step.

## 3. Add commands

Open the group and use one of these:

- **Paste a list.** Paste your commands, one per line, or paste anything that has them in it. The page shows which are new before it adds them.
- **Add from sound library.** Tick single sounds or a whole pack. Each sound becomes a command named after it: *Arena horn* becomes `!arenahorn`.
- **Add one.** Type a single command.

![Pasting a list of commands. The page shows 200 new commands before adding them.](images/chat-commands/paste.png)

Click a command to change its name, give it a second name, pick its sound, add a picture, or give it its own price.

![The sound library with one pack ticked, ready to add 19 commands.](images/chat-commands/library.png)

## 4. Add the overlay to OBS

Sounds and pictures play on the **Flow actions** overlay.

1. At the top of the Chat Commands page, click **Copy overlay link**. The button is hidden once an overlay is connected.
2. In OBS, add a **Browser** source and paste the link.
3. Wait for the page to say **Overlay connected**.
4. Open a command and click **Test on stream**.

If you already use Flow actions in OBS, you are done. Commands use the same overlay.

## 5. Prices, waits and limits

These are set on the group and apply to every command in it.

- **Costs**: a price in points. Switch on the **Points System** in the menu's Settings tab first. Points are taken when the sound starts playing. For a command that only posts into another chat, they are taken when SSN is sure its own post went out: the chat's source confirms it (a signed-in Twitch or YouTube source), or the post comes back from your own account. Otherwise they are returned.
- **For SSN to know your account** in a chat it types into, put the name you chat with under **User display names > Identify the hosts' name** in the menu. Name one account per chat site; write it as `name:twitch` to name it for one site only. With no name, or with several hosts named for the same site (a co-host, say), SSN cannot tell which account its post came from: a priced command that only posts into that chat is still sent, but not charged.
- **Waits**: seconds between any two commands in the group, and seconds each viewer waits before their next one.
- **Per stream**: the most uses in total, and for each viewer. **Reset limits** starts them again. They also restart with SSN.
- **Who can use it**: everyone, members and subs, VIPs and mods, or mods only.

You never pay or wait for your own commands. Mods skip the waits.

## 6. While you are live

- **Pause all** stops new commands and cancels chat posts still waiting in line. Viewers get their reserved points back for canceled posts.
- **Skip** stops the sound that is playing. **Stop sounds** empties the line.
- **Just now** lists what viewers used and why a command did not run.
- **New in chat** collects commands viewers typed that are not in a group. Tick them and click **Add**, or **Hide** the ones you do not want.

## For your viewers

- Viewers type `!commands` to get your list in chat. Change the word under **List command**, or empty the box to switch it off.
- **Copy list** copies every command and price as text, for a channel panel or Discord.
- **Save as web page** saves a searchable page you can upload anywhere.
- **Answer in chat** tells a viewer why their command did not run, at most once every 20 seconds each.

## If something does not work

- **Nothing plays.** Check that the page says **Overlay connected**, and that the overlay's source is visible in the OBS scene that is live. **Test on stream** says what went wrong. An overlay opened in an ordinary browser tab needs one click before it may play sound.
- **A command is not sent to my other chat.** That chat has to be open in Social Stream Ninja and signed in. **Just now** says whether the chat was not open, did not take the post, or never showed it.
- **A command says "does nothing yet".** It has no sound or picture, and its group sends it nowhere. Give it one of them.
- **A priced command does nothing.** The Points System is switched off, or the viewer does not have enough points.
- **Several viewers use the same priced command at once.** SSN queues identical posts when it relies on the chat showing its own copy. A post that waits 20 seconds for its turn is canceled. If you switch the destination tab to another chat, the waiting post is canceled too.
- **"Sent, not charged."** The viewer keeps their points when SSN cannot tell whose request succeeded. If the posting account is unknown, name it under **Identify the hosts' name**. After two identical requests produce just one copy, SSN briefly queues the next repeat. Charging resumes automatically.
- **Your own post shows up in the dock.** In a chat that does not tell SSN who wrote a message, a post of SSN's that takes more than four seconds to appear is shown like any other message. SSN does not run it again. Naming your account, as above, hides it.
- **Every command reaches my other chat, not only the listed ones.** An older **Forward chat !commands** switch is still on. The page shows a line at the top with a **Send listed commands only** button.
- **Hide chat commands is on.** Listed commands still work. They are only kept out of your dock and overlays.

Your groups are stored in this copy of Social Stream Ninja. They are not part of the settings export, so set them up again if you move to another computer.
