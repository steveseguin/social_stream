    function siteText(label, values) {
        if (window.SSNSiteTranslate) return window.SSNSiteTranslate(label, values);
        return label.replace(/\{(\d+)\}/g, function (match, index) { return values && index < values.length ? values[index] : match; });
    }
    function sourceURL(value) { return window.SSNSiteSourceURL ? window.SSNSiteSourceURL(value) : new URL(value, location.href).href; }
document.addEventListener('DOMContentLoaded', function() {
    const sitesData = [
        {
            name: 'YouTube Live',
            icon: 'youtube.png',
            description: 'The world\'s largest video platform with live streaming capabilities.',
            type: 'popout', guide: 'youtube-setup-guide.html',
            instructions: `
                <ul>
                    <li>Pop out the chat to trigger (studio or guest view)</li>
                    <li>Alternatively, add &socialstream to the YouTube link</li>
                </ul>
            `,
            notes: 'YouTube Live chat loads automatically when using the popout chat. For best results, use the "Popout Chat" option from YouTube\'s menu.'
        },
        {
            name: 'YouTube Static Comments',
            icon: 'youtube.png',
            description: 'Regular non-live YouTube video comments.',
            type: 'manual',
            instructions: `
                <ul>
                    <li>Click SSN in the top right corner of YouTube</li>
                    <li>Select the message you wish to publish inside the YT comment section via the new buttons there</li>
                </ul>
            `
        },
        {
            name: 'Twitch',
            icon: 'twitch.png',
            description: 'Popular gaming and creative content live streaming platform.',
            type: 'popout', guide: 'twitch-eventsub-setup.html',
            instructions: `
                <ul>
                    <li>Pop out the chat to trigger</li>
                    <li>URL format: https://*.twitch.tv/popout/*</li>
                </ul>
            `,
            notes: 'Twitch chat popout automatically connects when opened. Channel points redemptions are also supported.'
        },
        {
            name: 'Facebook Live',
            icon: 'facebook.png',
            description: 'Live streaming on Facebook\'s social media platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>In the desktop app, choose Facebook and use Standard mode. Enter a username or paste a profile, Page, or Gaming creator link to open that creator's live video.</li>
                    <li>Works with guest view, publisher view, or the producer's pop-up chat on the web</li>
                    <li>No need to pop out the chat</li>
                </ul>
            `,
            notes: 'Facebook Live chat integration works on the main page. Also works with Workplace.com (using the same setup as Facebook). A creator-owned API bridge is also available at <code>sources/websocket/facebook.html</code>.'
        },
        {
            name: 'Instagram Live',
            icon: 'instagram.png',
            description: 'Live streaming on Instagram\'s social media platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL format: instagram.com/*/live/</li>
                    <li>No need to pop out the chat</li>
                </ul>
            `,
            notes: 'Payload type: <code>instagramlive</code>. CSS note for styling: [data.type = "instagramlive"]'
        },
        {
            name: 'Instagram Post Comments', desktop: false,
            icon: 'instagram.png',
            description: 'Non-live Instagram post comments.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture Instagram non-live comment</strong>.</li>
                    <li>Navigate to any Instagram post to capture comments</li>
                </ul>
            `,
            notes: 'Payload type: <code>instagram</code>. CSS note for styling: [data.type = "instagram"]'
        },
        {
            name: 'X Live (Twitter)',
            icon: 'x.png',
            description: 'Live video streaming on X (formerly Twitter).',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Open the chat pop out: https://x.com/XXXXXXXXXX/chat</li>
                    <li>Make sure chat permissions are enabled</li>
                </ul>
            `
        },
        {
            name: 'X Static Posts',
            icon: 'x.png',
            description: 'Static posts on X (formerly Twitter).',
            type: 'manual',
            instructions: `
                <ul>
                    <li>Click "Enable Overlay" in the lower right of X to enable support</li>
                    <li>Manually click posts to select which ones to display</li>
                </ul>
            `
        },
        {
            name: 'Threads.net',
            icon: 'threads.png',
            description: 'Meta\'s text-based social platform.',
            type: 'manual',
            instructions: `
                <ul>
                    <li>Click the little funky star icon, right of the share icon, to select a thread to push to dock</li>
                </ul>
            `
        },
        {
            name: 'TikTok Live',
            icon: 'tiktok.png',
            description: 'Live streaming on the popular short-form video platform.',
            type: 'standard', guide: 'tiktok-quick-start.html',
            instructions: `
                <ul>
                    <li>URL format: tiktok.com/*/live</li>
                    <li>The chat must be left open/visible if using the extension version</li>
                    <li>Chrome extension: <a href="../sources/websocket/tiktok.html" target="_blank" rel="noopener">Connect TikTok via Euler</a> to capture chat and viewer counts in a background tab.</li>
                </ul>
            `
        },
        {
            name: 'Discord',
            icon: 'discord.png',
            description: 'Popular communication platform for communities.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture Discord chat</strong>.</li>
                    <li>Works with the web version (discord.com)</li>
                </ul>
            `,
            notes: 'See this video for help with toggled integrations: <a href="https://www.youtube.com/watch?v=L3l0_8V1t0Q" target="_blank">https://www.youtube.com/watch?v=L3l0_8V1t0Q</a>'
        },
        {
            name: 'Zoom',
            icon: 'zoom.png',
            description: 'Video conferencing platform with chat functionality.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Works with web version (zoom.us)</li>
                    <li>No need to pop out chat</li>
                </ul>
            `
        },
        {
            name: 'Google Meet', desktop: 'meets',
            icon: 'meet.png',
            description: 'Google\'s video conferencing platform.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture Google Meet chat</strong>.</li>
                    <li>You can specify your own name, rather than "You", via the host/bot section in the extension menu</li>
                </ul>
            `
        },
        {
            name: 'WhatsApp Web',
            icon: 'whatsapp.png',
            description: 'Web version of the popular messaging platform.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture WhatsApp chat</strong>.</li>
                    <li>Use at https://web.whatsapp.com</li>
                </ul>
            `,
            notes: 'No avatar support available for WhatsApp integration.'
        },
        {
            name: 'Telegram',
            icon: 'telegram.png',
            description: 'Cloud-based messaging service.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture Telegram chat</strong>.</li>
                    <li>Use web.telegram.org in stream mode</li>
                </ul>
            `,
            notes: 'See this video for help with toggled integrations: <a href="https://www.youtube.com/watch?v=L3l0_8V1t0Q" target="_blank">https://www.youtube.com/watch?v=L3l0_8V1t0Q</a>'
        },
        {
            name: 'Altstream',
            icon: 'altstream.png',
            description: 'Live channel chat on altstream.online.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Open https://altstream.online/USERNAME/chat</li>
                    <li>With the extension, enable Social Stream Ninja and keep the chat page open</li>
                </ul>
            `,
            notes: 'Only new chat messages are captured. Send a new message to check your setup. Enable Show viewer count in SSN to include the live viewer total.'
        },
        {
            name: 'VPZone.tv',
            icon: 'vpzone.png',
            description: 'Live streaming platform with on-page chat capture and an authenticated API page option. Supports Pixels tips as donations, dock delete/block sync, and a stream title/category editor for channel owners.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Open the regular stream page with the chat column visible</li>
                    <li>URL: https://vpzone.tv/watch/USERNAME</li>
                </ul>
            `,
            notes: 'An API-backed source is also available at <code>sources/websocket/vpzone.html?channel=USERNAME</code>.'
        },
        {
            name: 'Slack',
            icon: 'slack.png',
            description: 'Business communication platform.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture Slack chat</strong>.</li>
                    <li>Use at https://app.slack.com/</li>
                </ul>
            `,
            notes: 'See this video for help with toggled integrations: <a href="https://www.youtube.com/watch?v=L3l0_8V1t0Q" target="_blank">https://www.youtube.com/watch?v=L3l0_8V1t0Q</a>'
        },
        {
            name: 'LinkedIn Events',
            icon: 'linkedin.png',
            description: 'Professional network\'s live events platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Works with linkedin.com/videos/live/* or linkedin.com/videos/events/* or linkedin.com/events/*</li>
                    <li>No need to pop out the chat</li>
                </ul>
            `
        },
        {
            name: 'VDO.Ninja',
            icon: 'vdoninja.png',
            description: 'Free, peer-to-peer, broadcasting tool.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop-out chat feature</li>
                </ul>
            `
        },
        {
            name: 'Microsoft Teams',
            icon: 'teams.png',
            description: 'Microsoft\'s collaboration platform.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture Teams chat</strong>.</li><li>Works with teams.live.com and teams.microsoft.com</li>
                    <li>No need to pop out the chat</li>
                </ul>
            `
        },
        {
            name: 'Restream.io Chat',
            icon: 'restream.png',
            description: 'Multi-platform streaming service\'s chat.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://chat.restream.io/chat</li>
                </ul>
            `
        },
        {
            name: 'Owncast',
            icon: 'owncast.png',
            description: 'Self-hosted streaming platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Use the demo page: watch.owncast.online</li>
                    <li>For pop-out chat: https://watch.owncast.online/embed/chat/readwrite/</li>
                </ul>
            `
        },
        {
            name: 'Twitch IRC WebSocket', desktop: false,
            icon: 'twitch.png',
            description: 'WebSocket connection to Twitch chat.',
            type: 'websocket', guide: 'twitch-eventsub-setup.html',
            instructions: `
                <ul>
                    <li>URL: https://socialstream.ninja/sources/websocket/twitch</li>
                </ul>
            `
        },
        {
            name: 'Joystick Bot WebSocket', desktop: false,
            icon: 'joystick.png',
            description: 'Read Joystick chat through a bot authorized for your channel.',
            type: 'websocket', guide: 'joystick-setup.html#websocket',
            instructions: `
                <ul>
                    <li>In the desktop app, select WebSocket on your Joystick source. With the extension, open the <a href="../sources/websocket/joystick.html">Joystick WebSocket source</a>.</li>
                    <li>Enter your bot's Client ID and Client Secret. Once the bot is installed on your channel, select <strong>Connect WebSocket</strong>.</li>
                </ul>
            `
        },
        {
            name: 'IRC WebSocket',
            icon: 'irc.png',
            description: 'WebSocket connection to IRC networks.',
            type: 'websocket',
            instructions: `
                <ul>
                    <li>URL: http://socialstream.ninja/sources/websocket/irc</li>
                    <li>Supports Libera Chat and custom IRC servers</li>
                </ul>
            `
        },
        {
            name: 'Hou.la',
            icon: 'houla.png',
            description: 'Live streaming and live shopping.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>For your own streams, choose Hou.la and select WebSocket to capture comments, gifts, follows and viewer counts. Add and activate the source, then enter your Hou.la Studio event key in its window. Extension users can enter the key at https://socialstream.ninja/sources/websocket/houla.html.</li>
                    <li>For Standard capture, choose Hou.la, select Standard and paste https://hou.la/studio/live/comments for your own chat while signed in. For someone else's chat, choose a stream at https://hou.la/a/live and paste that stream's URL.</li>
                </ul>
            `,
            notes: 'Use one capture mode per live to avoid duplicate chat. Enter your hle_ event key here and keep your stream key for broadcasting. You can reuse the event key across streams. If you regenerate or revoke it, replace the saved key.'
        },
        {
            name: 'Kick.com',
            icon: 'kick.png',
            description: 'Emerging live streaming platform.',
            type: 'popout', guide: 'kick-setup-authentication.html',
            instructions: `
                <ul>
                    <li>Use the pop out chat</li>
                    <li>URL formats: https://kick.com/*/chatroom or https://kick.com/popout/*/chat</li>
                </ul>
            `
        },
        {
            name: 'GoodGame.ru',
            icon: 'goodgame.png',
            description: 'Live streaming platform with a standalone popout chat page.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop out chat page</li>
                    <li>URL format: https://goodgame.ru/*/chat</li>
                </ul>
            `
        },
        {
            name: 'Rumble',
            icon: 'rumble.png',
            description: 'Video sharing and streaming platform.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop out chat</li>
                    <li>URL: https://rumble.com/chat/popup/*</li>
                </ul>
            `,
            notes: 'A creator-owned API-backed source is also available at <code>sources/websocket/rumble.html?apiUrl=...</code>.'
        },
        {
            name: 'Rumble API URL', desktop: false,
            icon: 'rumble.png',
            description: 'Read-only creator API bridge for Rumble chat and stream events.',
            type: 'websocket',
            instructions: `
                <ul>
                    <li>URL: https://socialstream.ninja/sources/websocket/rumble.html</li>
                    <li>Paste the Live Stream API URL from https://rumble.com/account/livestream-api</li>
                </ul>
            `,
            notes: 'Read-only mode. The API URL is secret and includes your live stream key; Rumble currently documents no separate OAuth requirement for reading it. The page can also resolve the normal <code>https://rumble.com/chat/popup/&lt;stream-id&gt;</code> URL so you can open the injected popup directly without first scraping the <code>/live</code> page.'
        },
        {
            name: 'Lumni',
            icon: 'lumni.png',
            description: 'Lumni live channels: chat, gifts, joins and guest requests, with replies from the dock posted to Lumni chat as the streamer.',
            type: 'websocket',
            instructions: `
                <ul>
                    <li>URL: https://socialstream.ninja/sources/websocket/lumni.html</li>
                    <li>In Lumni, open Settings › Social Stream Ninja, turn the connection on and copy the connection key</li>
                    <li>Paste the key into the page and press Connect</li>
                </ul>
            `,
            notes: 'Keep the key private: this source uses it to read events and send chat as you. The page saves it locally for the selected Lumni server. Disconnect stops the connection; Forget key also removes the saved key.'
        },
        {
            name: 'Odysee',
            icon: 'odysee.png',
            description: 'Blockchain-based media platform.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop out chat</li>
                    <li>URL: https://odysee.com/$/popout/*</li>
                </ul>
            `
        },
        {
            name: 'Amazon Live',
            icon: 'amazon.png',
            description: 'Amazon\'s live shopping platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://www.amazon.com/live</li>
                </ul>
            `
        },
        {
            name: 'Vimeo',
            icon: 'vimeo.png',
            description: 'High-quality video platform with live streaming.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Works with vimeo.com/events/xxx pages or https://vimeo.com/live-chat/xxxxxxxxx/interaction/</li>
                </ul>
            `
        },
        {
            name: 'Picarto.tv',
            icon: 'picarto.png',
            description: 'Art streaming platform.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop-out chat</li>
                    <li>URL: https://picarto.tv/chatpopout/CHANNELNAMEHERE/public</li>
                </ul>
            `
        },
        {
            name: 'Crowdcast.io',
            icon: 'crowdcast.png',
            description: 'Interactive webinar platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://www.crowdcast.io/e/*</li>
                    <li>No pop out needed</li>
                </ul>
            `
        },
        {
            name: 'Mixcloud Live',
            icon: 'mixcloud.png',
            description: 'Audio streaming platform.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop out chat</li>
                    <li>URL: https://www.mixcloud.com/live/*/chat/</li>
                </ul>
            `
        },
        {
            name: 'Bilibili.tv',
            icon: 'bilibili.png',
            description: 'Chinese video sharing and streaming platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Use the regular view page with chat; no pop out needed</li>
                    <li>URL: https://bilibili.tv/*/live/*</li>
                </ul>
            `
        },
		{
            name: 'Whop',
            icon: 'whop.png',
            description: 'Pay to view crypto videos.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Use the regular view page with chat; no pop out needed</li>
                    <li>URL: https://whop.com/*</li>
                </ul>
            `
        },
        {
            name: 'Bilibili.com',
            icon: 'bilibili.png',
            description: 'Chinese video sharing website (main domain).',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Use the regular view page with chat; no pop out needed</li>
                    <li>URL: https://live.bilibili.com/*</li>
                </ul>
            `
        },
		{
			name: 'VK Play Live', desktop: 'vkvideo',
			icon: 'vkplay.png',
			description: 'Russian streaming platform (formerly vkplay.live).',
			type: 'popout',
            instructions: `
                <ul>
                    <li>Pop out the chat</li>
                    <li>URL: https://live.vkplay.ru/*/only-chat?*</li>
				</ul>
			`
		},
		{
			name: 'VK Live', desktop: 'vklive',
			icon: 'vk.png',
			description: 'Live streaming on VK.com.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://vk.com/*</li>
				</ul>
			`
		},
		{
			name: 'Piczel.tv',
			icon: 'piczel.png',
			description: 'Art streaming platform.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop out chat</li>
                    <li>URL: https://piczel.tv/chat/* or https://piczel.tv/watch/*</li>
                </ul>
            `
        },
        {
            name: 'Locals.com',
            icon: 'locals.png',
            description: 'Subscription-based community platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out needed</li>
                    <li>URL: https://*.locals.com/post/* or https://*.locals.com/feed/*</li>
                </ul>
            `
        },
        {
            name: 'Nimo.TV',
            icon: 'nimo.png',
            description: 'Global gaming live streaming platform.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Use the pop out chat</li>
                    <li>URL: https://www.nimo.tv/popout/chat/xxxx</li>
                </ul>
            `
        },
        {
            name: 'Amazon Chime',
            icon: 'chime.png',
            description: 'Amazon\'s communication service.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture Chime chat</strong>.</li><li>URL: https://app.chime.aws/meetings/xxxxxxxxx</li>
                </ul>
            `
        },
        {
            name: 'NonOLive',
            icon: 'nonolive.png',
            description: 'Live streaming platform popular in Asia.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out needed</li>
                    <li>Only partial support added so far</li>
                </ul>
            `
        },
        {
            name: 'StageTEN.tv',
            icon: 'generic.png',
            description: 'Interactive live streaming platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://*.stageten.tv/* or https://stageten.tv/*</li>
                </ul>
            `
        },
		{
            name: 'Blaze.stream',
            icon: 'blaze.png',
            description: 'Live streaming platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out chat support</li>
                    <li>Just pause the video while keeping the chat open</li>
                </ul>
            `
        },
        {
            name: 'BandLab',
            icon: 'bandlab.png',
            description: 'Music creation and sharing platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out available</li>
                    <li>Just pause the video while keeping the chat open</li>
                </ul>
            `
        },
        {
            name: 'FloatPlane',
            icon: 'floatplane.png',
            description: 'Subscription-based video platform.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Pop out chat</li>
                    <li>URL: https://*.floatplane.com/popout/livechat</li>
                    <li>Main window must remain open</li>
                </ul>
            `
        },
        {
            name: 'ChatGPT',
            icon: 'openai.png',
            description: 'Capture new User and ChatGPT turns from an open browser conversation, or use the tab as an experimental relay companion.',
            type: 'toggle',
            instructions: `
                <ul>
                    <li>In the browser extension, turn on <strong>Capture OpenAI chat</strong>.</li>
                    <li>Open or reload https://chatgpt.com/ after enabling it</li>
                    <li>Only new conversation turns are captured; existing history is ignored</li>
                    <li>For experimental companion mode, set relay destinations to <code>openai</code></li>
                </ul>
            `,
            notes: 'No OpenAI API key is used for browser capture. This is separate from the ChatGPT API provider. Regular text chat is the most reliable target; ChatGPT Voice mode and page controls can change. See the <a href="ai-modes-guide.html#browser-companion">ChatGPT browser companion guide</a>.'
        },
        {
            name: 'Livestorm.io',
            icon: 'livestorm.png',
            description: 'Professional video communication platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Open the 'external sidebar', which might be a plugin, to capture chat</li>
                </ul>
            `
        },
        {
            name: 'Cozy.tv',
            icon: 'cozy.png',
            description: 'Alternative streaming platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out needed</li>
                    <li>Just open the view page</li>
                </ul>
            `
        },
        {
            name: 'Steam Broadcasts',
            icon: 'steam.png',
            description: 'Steam\'s built-in broadcasting feature.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://steamcommunity.com/broadcast/chatonly/XXXXXXXX</li>
                </ul>
            `
        },
        {
            name: 'Whatnot',
            icon: 'whatnot.png',
            description: 'Live shopping and auction platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>In the desktop app, add Whatnot and paste a show link, or enter a seller's username and choose a show. Activate the source to capture without video.</li>
                    <li>With the Chrome extension, keep the live show page open during capture.</li>
                </ul>
            `
        },
        {
            name: 'eBay Live',
            icon: 'ebay.png',
            description: 'Live shopping and auction streaming on eBay.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out needed</li>
                    <li>Just open the watch page</li>
                </ul>
            `
        },
        {
            name: 'Sessions.us',
            icon: 'sessions.png',
            description: 'Video meeting platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Use the meeting video chat, not popped out</li>
                    <li>You can specify your own name, rather than "You", via the host/bot section in the extension menu</li>
                </ul>
            `
        },
        {
            name: 'Chzzk.naver.com',
            icon: 'chzzk.png',
            description: 'Korean streaming platform by Naver.',
            type: 'popout',
            instructions: `
                <ul>
                    <li>Pop out the chat</li>
                    <li>URL: https://chzzk.naver.com/live/*/chat or https://chzzk.naver.com/iframe/live/*/chat</li>
                </ul>
            `
        },
        {
            name: 'IRC Quakenet', desktop: 'quakenet',
            icon: 'irc.png',
            description: 'QuakeNet IRC web client.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://webchat.quakenet.org</li>
                </ul>
            `
        },
        {
            name: 'IRC KiwiIRC',
            icon: 'kiwiirc.png',
            description: 'KiwiIRC web client.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://kiwiirc.com/nextclient/*</li>
                </ul>
            `
        },
        {
            name: 'Webex',
            icon: 'webex.png',
            description: 'Cisco\'s video conferencing platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Use the live chat (not the pop out)</li>
                </ul>
            `
        },
        {
            name: 'Riverside.fm',
            icon: 'riverside.png',
            description: 'Professional recording platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>Just open the chat bar</li>
                    <li>Note: you can opt-out of capture via the extension menu</li>
                </ul>
            `
        },
		{
			name: 'Fansly',
			icon: 'fansly.png',
			description: 'Creator subscription platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>Open your stream chat on Fansly and pop it out. Copy the address from the chat window. It starts with <code>https://fansly.com/chatroom/</code>.</li>
					<li>With the extension, keep the popout open.</li>
				</ul>
			`
		},
		{
			name: 'Camsoda',
			icon: 'camsoda.png',
			description: 'Adult live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://www.camsoda.com/*</li>
				</ul>
			`
		},
		{
			name: 'MyFreeCams',
			icon: 'myfreecams.png',
			description: 'Adult live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://myfreecams.com/* or https://www.myfreecams.com/*</li>
				</ul>
			`
		},
		{
			name: 'Bongacams',
			icon: 'bongacams.png',
			description: 'Adult live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://bongacams.com/* or https://www.bongacams.com/*</li>
				</ul>
			`
		},
		{
			name: 'CAM4',
			icon: 'cam4.png',
			description: 'Adult live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://cam4.com/* or https://www.cam4.com/*</li>
				</ul>
			`
		},
		{
			name: 'Stripchat',
			icon: 'stripchat.png',
			description: 'Adult live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://stripchat.com/*</li>
				</ul>
			`
		},
		{
			name: 'TwitCasting',
			icon: 'twitcasting.png',
			description: 'Japanese live streaming platform.',
			type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out needed</li>
                    <li>URL: https://*.twitcasting.tv/* or https://twitcasting.tv/*</li>
                </ul>
            `
        },
        {
            name: 'Bigo.tv',
            icon: 'bigo.png',
            description: 'Global live streaming platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>No pop out needed</li>
                    <li>URL: https://www.bigo.tv/*</li>
                </ul>
            `
        },
        {
            name: 'Substack',
            icon: 'substack.png',
            description: 'Newsletter and publishing platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://substack.com/*?liveStream=* or https://*.substack.com/live-stream/*</li>
                </ul>
            `
        },
        {
            name: 'Roll20',
            icon: 'roll20.png',
            description: 'Virtual tabletop for roleplaying games.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://*.roll20.net/* or https://roll20.net/*</li>
                </ul>
            `
        },
        {
            name: 'On24',
            icon: 'on24.png',
            description: 'Webinar and virtual event platform.',
            type: 'standard',
            instructions: `
                <ul>
                    <li>URL: https://*.on24.com/view/*</li>
                    <li>Q&A questions supported</li>
                </ul>
            `
        },
		{
			name: 'Chaturbate',
			icon: 'chaturbate.png',
			description: 'Adult live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>Open the broadcaster's room with chat visible. Its address looks like <code>https://chaturbate.com/CHANNEL/</code>.</li>
					<li>With the extension, keep the room open.</li>
				</ul>
			`
		},
		{
			name: 'Cherry TV',
			icon: 'cherrytv.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://cherry.tv/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Truffle.vip',
			icon: 'truffle.png',
			description: 'Chat platform for creators.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://chat.truffle.vip/chat/*</li>
				</ul>
			`
		},
		{
			name: 'Favorited',
			icon: 'favorited.png',
			description: 'Streaming platform for creators.',
			type: 'popout',
			instructions: `
				<ul>
					<li>Use the studio popout chat</li>
					<li>URL: https://studio.favorited.com/popout/chat</li>
				</ul>
			`
		},
		{
			name: 'Simps',
			icon: 'simps.png',
			description: 'Streaming platform with app-based chat.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://simps.com/app/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Pilled.net',
			icon: 'pilled.png',
			description: 'Alternative social media platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://pilled.net/*</li>
					<li>Pop out the chat</li>
				</ul>
			`
		},
		{
			name: 'Portal',
			icon: 'portal.png',
			description: 'Streaming portal platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://portal.abs.xyz/stream/*</li>
				</ul>
			`
		},
		{
			name: 'Pump.fun',
			icon: 'pumpfun.png',
			description: 'Live trading and chat for Pump.fun coins.',
			type: 'standard',
			instructions: `
				<ul>
					<li>No pop out needed</li>
					<li>URL: https://pump.fun/coin/*</li>
				</ul>
			`,
			notes: 'Keep the coin page open with the live chat visible.'
		},
		{
			name: 'NicoVideo',
			icon: 'nicovideo.png',
			description: 'Japanese video streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://live.nicovideo.jp/watch/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Rutube',
			icon: 'rutube.png',
			description: 'Russian video streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>URL: https://rutube.ru/live/chat/*/</li>
				</ul>
			`
		},
		{
			name: 'FC2',
			icon: 'fc2.png',
			description: 'Japanese content platform with streaming.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://live.fc2.com/*/</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Vertical Pixel Zone', desktop: 'verticalpixelzone',
			icon: 'generic.png',
			description: 'Streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://verticalpixelzone.com/*</li>
				</ul>
			`
		},
		{
			name: 'Mixlr',
			icon: 'mixlr.png',
			description: 'Audio streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.mixlr.com/events/*</li>
					<li>Note: May be paywalled and limited support</li>
				</ul>
			`
		},
		{
			name: 'Jaco.live',
			icon: 'jaco.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://jaco.live/golive</li>
				</ul>
			`
		},
		{
			name: 'Gala Music',
			icon: 'gala.png',
			description: 'Music streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://music.gala.com/streaming/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Circle.so', desktop: 'circle',
			icon: 'generic.png',
			description: 'Community platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.circle.so/*</li>
					<li>Also works with community.insidethe.show and similar Circle-powered domains</li>
				</ul>
			`
		},
		{
			name: 'Estrim',
			icon: 'estrim.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://estrim.com/publications/view/*</li>
				</ul>
			`
		},
		{
			name: 'Online Church',
			icon: 'onlinechurch.png',
			description: 'Church streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.online.church/</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Parti',
			icon: 'parti.png',
			description: 'Chat platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>URL: https://parti.com/USERNAME or https://parti.com/popout-chat?id=USER_ID</li>
					<li>Profile chat and popout chat are supported</li>
				</ul>
			`
		},
		{
			name: 'Wave Video',
			icon: 'wavevideo.png',
			description: 'Video creation and streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://wave.video/*</li>
				</ul>
			`
		},
		{
			name: 'WorldsWave',
			icon: 'worldswave.png',
			description: 'Social media and live streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>Open the live stream page with chat visible, or use the chat-only popout</li>
					<li>Popout URL: https://worldswave.com/kn_livecmd.php?cmd=viewStream&amp;streamId=STREAM_ID&amp;chatonly=1</li>
				</ul>
			`,
			notes: 'Captures new rendered chat messages. Viewer counts require Show viewer count or Hype Mode.'
		},
		{
			name: 'WebinarGeek',
			icon: 'webinargeek.png',
			description: 'Webinar platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.webinargeek.com/webinar/* or https://*.webinargeek.com/watch/*</li>
					<li>Chat only, no pop out needed</li>
				</ul>
			`
		},
		{
			name: 'uScreen',
			icon: 'uscreen.png',
			description: 'Video monetization platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://www.ilmfix.de/programs/*</li>
				</ul>
			`
		},
		{
			name: 'Zap.stream',
			icon: 'zapstream.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://zap.stream/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'MeetMe',
			icon: 'meetme.png',
			description: 'Social discovery app.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.meetme.com/* or https://meetme.com/*</li>
				</ul>
			`
		},
		{
			name: 'SoopLive',
			icon: 'sooplive.png',
			description: 'Streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>Open https://play.sooplive.com/USERNAME/ with chat visible (legacy play.sooplive.co.kr links are also supported).</li>
					<li>Browser popouts need their original player kept open. SSApp uses the full player because detached popouts cannot connect.</li>
				</ul>
			`
		},
		{
			name: 'FLEX TV',
			icon: 'flextv.png',
			description: 'Korean live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://www.flextv.co.kr/channels/*/live</li>
					<li>Open the live page with the chat panel visible</li>
				</ul>
			`,
			notes: 'Chat capture is based on the rendered chat panel and starts with new messages after Social Stream Ninja attaches.'
		},
		{
			name: 'NetLogger AIM',
			icon: 'netlogger.png',
			description: 'Monitor amateur radio net messages in the desktop app.',
			type: 'standard', guide: 'ham-radio-chat.html#netlogger',
			instructions: `<ol>
				<li>Choose Browse sites, NetLogger AIM, then Choose net.</li>
				<li>Select an active net and click Monitor. New messages appear in the Dock. Earlier messages stay in the source window.</li>
			</ol>`,
			notes: 'SSN checks for messages every 20 seconds. To reply, use the RagChew source instead.'
		},
		{
			name: 'RagChew',
			icon: 'ragchew.png',
			description: 'Monitor a ham radio net and reply to AIM as the signed-in operator.',
			type: 'standard', guide: 'ham-radio-chat.html#ragchew',
			instructions: `<ol>
				<li>Open your net on <a href="https://ragchew.site/">RagChew</a>. In the desktop app, paste the net page link into the RagChew source.</li>
				<li>Sign in with QRZ on RagChew and click Monitor this Net.</li>
				<li>To reply, select only that RagChew net in the Dock. All chats skips RagChew.</li>
			</ol>`,
			notes: 'Use one source per net to avoid duplicate messages.'
		},
		{
			name: 'LoRa radio',
			icon: 'lora.png',
			description: 'MeshCore or Meshtastic channel chat in the desktop app.',
			type: 'standard',
			instructions: `<ul>
				<li>Choose Browse sites, then LoRa radio and Open radio.</li>
				<li>Select the firmware and connect by Bluetooth or USB Serial. Disconnect other apps using the radio first.</li>
				<li>Select a channel and click Start chat. Type in the radio window to send to that channel.</li>
				<li>To send from the Dock, enable Dock replies and select only that channel in the Dock. Repeat after switching channels or reconnecting.</li>
			</ul>`,
			notes: 'Starting MeshCore chat empties the radio inbox, including direct messages. Only new messages from the selected channel appear in SSN. Sending to All skips the radio.'
		},
		{
			name: 'FTJ Media',
			icon: 'ftjmedia.png',
			description: 'Public live chat and Superchats.',
			type: 'standard',
			instructions: `<ul>
				<li>With the extension on, open your live stream on ftjmedia.com or use Pop out chat.</li>
			</ul>`,
			notes: 'Only new FTJ messages appear. Chat history, private whispers and messages relayed from other platforms are skipped.'
		},
		{
			name: 'Beamstream',
			icon: 'beamstream.png',
			description: 'Live streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>Open the chat popout on Beamstream.</li>
					<li>In the desktop app, paste the popout URL into the Beamstream source. The channel address can differ from the display name.</li>
				</ul>
			`
		},
		{
			name: 'l2.games',
			icon: 'l2games.png',
			description: 'Lineage 2 community chat.',
			type: 'popout',
			instructions: `<ul><li>Open https://l2.games/popout/chat/USERNAME, replacing USERNAME with the streamer name.</li></ul>`,
			notes: 'Captures new messages after the chat opens. Keep the browser pop-out visible so the site refreshes its chat. In the desktop app, choose l2.games and enter the username or chat pop-out URL.'
		},
		{
			name: 'Seal Team Sloth',
			icon: 'sealteamsloth.png',
			description: 'Live streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>URL: https://sealteamsloth.com/USERNAME?popout=1</li>
					<li>Open the streamer's pop-out chat while signed in</li>
				</ul>
			`,
			notes: 'Captures new chat messages, emotes, avatars, name colors, message IDs, and optional viewer-count updates.'
		},
		{
			name: 'Starvios',
			icon: 'starvios.png',
			description: 'Live streaming platform with pop-out chat.',
			type: 'popout',
			instructions: `<ul><li>Open https://starvios.com/popout/chat/USERNAME</li><li>Sign in to Starvios to use the chat input for replies.</li></ul>`,
			notes: 'Captures new chat text, emotes, name colors, and displayed Starvies amounts. Existing history and separate pinned cards are skipped. Reply focusing is supported; authenticated sending has not yet been verified.'
		},
		{
			name: 'w.tv',
			icon: 'wtv.png',
			description: 'Live streaming platform with pop-out chat.',
			type: 'popout',
			instructions: `<ul><li>Open https://w.tv/USERNAME/chat and keep the chat scrolled to the newest messages.</li></ul>`,
			notes: 'Captures newly rendered chat, name colors, and inline emotes. Older messages, pinned cards, and reply previews are excluded. The popup does not expose a verified stream viewer count.'
		},
		{
			name: 'Prime',
			icon: 'prime.png',
			description: 'Live streaming platform with pop-out chat.',
			type: 'popout',
			instructions: `<ul><li>Open https://prime.gs/USERNAME?chat_popout=1</li><li>Sign in on Prime if the chat requires it.</li></ul>`,
			notes: 'Captures newly rendered chat, user IDs, name colors, and inline emotes. Existing history, pinned messages, and reply previews are excluded; no viewer count is inferred from the popup.'
		},
		{
			name: 'Gosh',
			icon: 'gosh.png',
			description: 'Live channel chat on Gosh.com.',
			type: 'standard',
			instructions: `<ul><li>Open https://gosh.com/USERNAME with the chat visible.</li><li>Keep chat scrolled to the newest messages. A separate chat popout is not required.</li></ul>`,
			notes: 'Captures new chat messages, name colors, and inline images/GIFs. Existing history and system notices are excluded.'
		},
		{
			name: 'Livacha',
			icon: 'livacha.png',
			description: 'Live chat rooms on Livacha.com.',
			type: 'standard',
			instructions: `<ul><li>Open https://livacha.com/chat/ROOM with chat visible.</li></ul>`,
			notes: 'Captures new messages, names, avatars, name colors, and inline images/emotes. Existing history, timestamps, and reaction menus are excluded.'
		},
		{
			name: 'Stream.space (experimental)',
			icon: 'streamspace.png',
			description: 'Live streaming platform with pop-out chat.',
			type: 'popout',
			instructions: `
				<ul>
					<li>Open https://beta.stream.space/chat-popup.php?channel=USERNAME</li>
					<li>The same popup path on https://stream.space is also recognized.</li>
				</ul>
			`,
			notes: 'Experimental: captures newly rendered chat, emotes, avatars, level badges, and optional viewer counts. The beta chat was stuck loading during validation; live capture and the production popup remain unverified.'
		},
		{
			name: 'Vaughn Live',
			icon: 'vaughn.png',
			description: 'Live streaming platform with channel chat.',
			type: 'standard',
			instructions: `<ul><li>Open https://vaughn.live/USERNAME with chat visible.</li></ul>`,
			notes: 'Captures individual messages in grouped and compact chat, avatars, name colors, badges, and emotes.'
		},
		{
			name: 'Vidstur',
			icon: 'vidstur.png',
			description: 'Video and live streaming platform with live chat.',
			type: 'standard',
			instructions: `<ul><li>Open https://vidstur.com/live/USERNAME. The tab can stay in the background.</li></ul>`,
			notes: 'Captures new messages after the page opens, with avatars and verified or artist badges. Messages removed by a moderator are removed here too. Viewer counts are available. Chat replays on past streams are not captured.'
		},
		{
			name: 'Castyr',
			icon: 'castyr.png',
			description: 'Live streaming platform with standalone pop-out chat.',
			type: 'popout',
			instructions: `
				<ul>
					<li>URL: https://castyr.live/homebeta/popout-chat/USERNAME</li>
					<li>Open the streamer's pop-out chat</li>
				</ul>
			`,
			notes: 'Captures new rendered chat messages, name colors, inline emotes, and optional viewer-count updates.'
		},
		{
			name: 'RobotStreamer',
			icon: 'robotstreamer.png',
			description: 'Live streaming platform with pop-out chat.',
			type: 'popout',
			instructions: `<ul><li>Open the channel chat popout: https://robotstreamer.com/chat.html?c=CHANNEL_ID</li><li>Keep Stream Chat selected to capture only that channel. Global Chat includes other channels.</li></ul>`,
			notes: 'Captures new messages individually, including grouped messages, avatars, badges, name colors, and emotes. Loaded history and system notices are excluded. Remove moderated messages in the SSN dock if needed; RobotStreamer deletions are not forwarded.'
		},
		{
			name: 'CI.ME',
			icon: 'cime.png',
			description: 'Korean live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://ci.me/@USERNAME/live</li>
					<li>Keep the on-page chat visible; no pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Castr',
			icon: 'castr.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://chat.castr.io/room/XXXXXXXX</li>
				</ul>
			`
		},
		{
			name: 'Chatango',
			icon: 'chatango.png',
			description: 'Group chat, including embedded Chatango rooms.',
			type: 'standard',
			instructions: `
				<ul>
					<li>Open your room at https://ROOM.chatango.com/ and keep it open while capturing.</li>
					<li>The extension also captures Chatango rooms embedded in other websites.</li>
				</ul>
			`
		},
		{
			name: 'Chatroll',
			icon: 'chatroll.png',
			description: 'Embeddable chat service.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://chatroll.com/embed/chat/*</li>
				</ul>
			`
		},
		{
			name: 'Tellonym', desktop: 'tellonym',
			icon: 'generic.png',
			description: 'Anonymous messaging platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://tellonym.me/*</li>
				</ul>
			`
		},
		{
			name: 'LivePush',
			icon: 'livepush.png',
			description: 'Multi-platform chat solution.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://multichat.livepush.io/*</li>
					<li>No input field support</li>
				</ul>
			`
		},
		{
			name: 'MegaphoneTV',
			icon: 'megaphonetv.png',
			description: 'MegaChatter live chat and Studio UGC comments.',
			type: 'standard',
			instructions: `
				<ul>
					<li>For MegaChatter, open the event's mega.page chat link.</li>
					<li>The optional viewer count shows how many visitors are connected to the MegaChatter event page.</li>
					<li>For Studio comments, select UGC and open Recent messages (https://apps.megaphonetv.com/socialharvest/live/*).</li>
				</ul>
			`
		},
		{
			name: 'NextCloud',
			icon: 'nextcloud.png',
			description: 'Self-hosted productivity platform with chat.',
			type: 'standard',
			instructions: `
				<ul>
					<li>Requires domain to be added</li>
					<li>Example URL: https://cloud.malte-schroeder.de/call/*</li>
				</ul>
			`
		},
		{
			name: 'PeerTube',
			icon: 'peertube.png',
			description: 'Decentralized video platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*/plugins/livechat/*router/webchat/room/* or https://*/p/livechat/room?room=*</li>
				</ul>
			`
		},
		{
			name: 'Bitchute',
			icon: 'bitchute.png',
			description: 'Video hosting platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://www.bitchute.com/video/*</li>
					<li>No pop out chat</li>
				</ul>
			`
		},
		{
			name: 'Buzzit',
			icon: 'buzzit.png',
			description: 'Community platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://www.buzzit.ca/event/*/chat</li>
					<li>Community member submitted integration</li>
				</ul>
			`
		},
		{
			name: 'Joystick.tv',
			icon: 'joystick.png',
			description: 'Read chat from the Joystick popout using your Joystick account.',
			type: 'standard', guide: 'joystick-setup.html',
			instructions: `
				<ul>
					<li>Open <strong>Chat Settings</strong> in the Joystick channel and select <strong>Popout Chat</strong>. Copy the address, which looks like <code>https://joystick.tv/u/CHANNEL/chat</code>.</li>
					<li>In the desktop app, use Standard mode and sign in to Joystick. With the extension, keep the signed-in popout open.</li>
				</ul>
			`
		},
		{
			name: 'Rooter',
			icon: 'rooter.png',
			description: 'Game streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.rooter.gg/*</li>
					<li>No pop out available - just pause the video if needed</li>
				</ul>
			`
		},
		{
			name: 'Loco.gg',
			icon: 'loco.png',
			description: 'Game streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.loco.gg/* or https://loco.gg/streamers/*</li>
					<li>No pop out available - just pause the video if needed</li>
				</ul>
			`,
			notes: 'Also works with loco.com domains'
		},
		{
			name: 'Arena Social',
			icon: 'arenasocial.png',
			description: 'Social streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://arena.social/live/*</li>
				</ul>
			`
		},
		{
			name: 'Versus.cam',
			icon: 'generic.png',
			description: 'Testing platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://versus.cam/?testchat</li>
					<li>Testing platform</li>
				</ul>
			`
		},
		{
			name: 'Vercel Demo',
			icon: 'generic.png',
			description: 'Social Stream Ninja demo.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://maestro-launcher.vercel.app/</li>
					<li>Demo launcher</li>
				</ul>
			`
		},
		{
			name: 'CBOX',
			icon: 'cbox.png',
			description: 'Embeddable chat service.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.cbox.ws/box/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Wix Live',
			icon: 'wix.png',
			description: 'Live streaming on Wix websites.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://*.wix.com/*</li>
					<li>Also supports embedded Wix video widgets</li>
				</ul>
			`,
			notes: 'Also works with: https://manage.wix.com/dashboard/*/live-video/* and embedded widgets at https://editor.wixapps.net/render/prod/modals/wix-vod-widget/*'
		},
		{
			name: 'Razo.tv',
			icon: 'razo.png',
			description: 'Razo live chat.',
			type: 'standard',
			instructions: `
				<ul>
					<li>Open https://razo.tv/watch/USERNAME.</li>
					<li>You can also use the signed-in dashboard chat popout or the complete Chat overlay link from Creator Studio.</li>
				</ul>
			`
		},
		{
			name: 'Cabal.live (Retake)',
			icon: 'retake.png',
			description: 'Twitch chat on Cabal.live channel pages.',
			type: 'standard',
			instructions: `
				<ul>
					<li>Open https://cabal.live/CHANNEL. To reply, log in and connect Twitch in the chat panel.</li>
					<li>Use either Cabal.live or Twitch for the same chat to avoid duplicate messages.</li>
				</ul>
			`
		},
		{
			name: 'BoltPlus.tv',
			icon: 'boltplus.png',
			description: 'Live streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>URL: https://boltplus.tv/chatpopout*</li>
					<li>Use the chat popout</li>
				</ul>
			`
		},
		{
			name: 'Velora.tv',
			icon: 'velora.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://velora.tv/*</li>
					<li>Dashboard popout is supported: https://velora.tv/dashboard/stream/popout?panels=chat%2Cactivity&amp;channel=CHANNEL&amp;layout=vertical</li>
					<li>OBS chat popout is supported: https://velora.tv/dashboard/stream/popout/CHANNEL/obs-chat</li>
					<li>Login URL: https://velora.tv/login</li>
				</ul>
			`
		},
		{
			name: 'Tango Live',
			icon: 'tango.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>Open a live stream on tango.me and copy its /stream/ link.</li>
					<li>Viewer counts need viewer-count capture or hype mode</li>
				</ul>
			`
		},
		{
			name: 'Zylfr',
			icon: 'zylfr.png',
			description: 'Live streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>https://zylfr.online/c/CHANNEL?popout=chat</li>
					<li>Use the chat popout</li>
				</ul>
			`
		},
		{
			name: 'Xive',
			icon: 'xive.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>https://thexive.com/channel/CHANNEL</li>
					<li>Keep the channel page open</li>
				</ul>
			`
		},
		{
			name: 'S.V.E.R',
			icon: 'sver.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>https://sver.tv/CHANNEL/chat</li>
					<li>Use the chat page</li>
				</ul>
			`
		},
		{
			name: 'Pogden',
			icon: 'pogden.png',
			description: 'Live streaming platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>https://www.pogden.com/en/popout/chat/CHANNEL</li>
					<li>Use the chat popout</li>
				</ul>
			`
		},
		{
			name: 'RokFin',
			icon: 'rokfin.png',
			description: 'Creator-focused content platform.',
			type: 'popout',
			instructions: `
				<ul>
					<li>URL: https://rokfin.com/popout/chat/*</li>
					<li>Use the chat popout</li>
				</ul>
			`
		},
		{
			name: 'Stream.place',
			icon: 'streamplace.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://stream.place/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'TradingView Streams',
			icon: 'tradingview.png',
			description: 'Financial charting platform with live streams.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://www.tradingview.com/streams/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'SharePlay.tv',
			icon: 'shareplay.png',
			description: 'Live streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://shareplay.tv/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'CloutHub',
			icon: 'cloudhub.png',
			description: 'Social media and community platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://app.clouthub.com/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Slido',
			icon: 'slido.png',
			description: 'Audience interaction and Q&A platform for webinars.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://admin.sli.do/event/*, https://app.sli.do/event/*, or https://wall.sli.do/event/*</li>
					<li>Works with admin, app, and wall views</li>
				</ul>
			`
		},
		{
			name: 'YouNow',
			icon: 'younow.png',
			description: 'Live broadcasting platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://www.younow.com/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'QuickChannel',
			icon: 'quickchannel.png',
			description: 'Live streaming and video platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://play.quickchannel.com/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Instafeed', desktop: 'instafeed',
			icon: 'generic.png',
			description: 'Instagram feed aggregation service.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://instafeed.me/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Patreon',
			icon: 'patreon.png',
			description: 'Creator subscription and membership platform.',
			type: 'standard', guide: 'creator-store-setup.html#patreon',
			instructions: `
				<ul>
					<li>Sign in to Patreon and open the event or chat page.</li>
				</ul>
			`
		},
		{
			name: 'Minnit Chat',
			icon: 'minnit.png',
			description: 'Embeddable chat service.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://minnit.chat/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'LFG.tv',
			icon: 'lfg.png',
			description: 'Gaming and esports streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://lfg.tv/*</li>
					<li>No pop out needed</li>
				</ul>
			`
		},
		{
			name: 'Kwai Studio',
			icon: 'kwai.png',
			description: 'Kwai live-streaming studio chat and activity feed.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://studio.kwai.com/*</li>
					<li>Keep the chat or activity-feed panel visible</li>
				</ul>
			`
		},
		{
			name: 'Livestream.com',
			icon: 'livestream.png',
			description: 'Live video and event streaming platform.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://livestream.com/accounts/*</li>
					<li>Open the event page with chat visible</li>
				</ul>
			`
		},
		{
			name: 'Open Streaming Platform',
			icon: 'openstreamingplatform.png',
			description: 'Open-source video streaming platform with chat-only views.',
			type: 'popout',
			instructions: `
				<ul>
					<li>Open the chat-only view ending in chatOnly=True</li>
					<li>Example: https://demo.openstreamingplatform.com/view/*chatOnly=True*</li>
				</ul>
			`
		},
		{
			name: 'StreamElements',
			icon: 'streamelements.png',
			description: 'Overlay relay for tips, subscriptions, follows, and other alerts.',
			type: 'standard',
			instructions: `
				<ul>
					<li>Open your https://streamelements.com/overlay/* page</li>
					<li>Keep the overlay page open while streaming</li>
					<li>To capture StreamElements bot replies from the overlay's Twitch chat widget, add <code>?ssnbotchat</code> to the StreamElements URL (or <code>&amp;ssnbotchat</code> if it already contains <code>?</code>). Leave this off if another source already captures those replies.</li>
				</ul>
			`
		},
		{
			name: 'TikFinity Activity Feed',
			icon: 'tikfinity.png',
			description: 'Read-only TikTok chat and event ingestion through TikFinity.',
			type: 'standard', guide: 'tikfinity-setup.html',
			instructions: `
				<ul>
					<li>Open the TikFinity activity-feed widget</li>
					<li>URL: https://tikfinity.zerody.one/widget/activity-feed*</li>
				</ul>
			`,
			notes: 'Events are normalized as TikTok events; chat send-back is not supported through this feed.'
		},
		{
			name: 'XP Sync',
			icon: 'xpsync.png',
			description: 'Live chat platform with replies, follows, Sparks, and viewer updates.',
			type: 'standard',
			instructions: `
				<ul>
					<li>URL: https://xpsync.com/* or https://www.xpsync.com/*</li>
					<li>Open the live page with chat visible</li>
				</ul>
			`
		},
		{
			name: 'Streamlabs',
			icon: 'streamlabs.png',
			description: 'Alert box relay for donations, subs, follows, and more.',
			type: 'websocket',
			instructions: `
				<ul>
					<li>Open your Streamlabs alert box URL (https://streamlabs.com/alert-box/...) and keep it open</li>
					<li>Alternatively, use the token-based socket bridge (sources/websocket/streamlabs.html): paste your Socket API token and connect</li>
				</ul>
			`,
			notes: 'Send a test alert from Streamlabs to verify events are flowing.'
		}
    ];
    
    // Sort sites alphabetically
    sitesData.sort((a, b) => a.name.localeCompare(b.name));
    
    const sitesGrid = document.getElementById('sitesGrid');
    const siteSearch = document.getElementById('siteSearch');
    const empty = document.getElementById('sitesEmpty');
    const siteModal = document.getElementById('siteModal');
    const modalClose = document.querySelector('.close-modal');
    const desktopHelp = document.createElement('details');
    document.getElementById('modalInstructions').after(desktopHelp);
    desktopHelp.hidden = true;
    let selectedSite;

    // Keep the browser instructions available when the desktop directory is offline.
    fetch(sourceURL('../settings/sites.json')).then(response => response.ok ? response.json() : null).then(directory => {
        if (!directory) return;
        sitesData.forEach(site => {
            if (site.type === 'manual' || site.desktop === false) return;
            const key = site.desktop || site.icon.replace(/\.png$/, '');
            site.setup = directory[key];
        });
        if (siteSearch.value) filterSites();
        if (selectedSite) showDesktopHelp(selectedSite);
    }).catch(() => {});

    function showDesktopHelp(site) {
        desktopHelp.hidden = !site.setup;
        desktopHelp.open = false;
        if (!site.setup) return;
        const setup = site.setup;
        const summary = document.createElement('summary');
        summary.textContent = siteText('Desktop app');
        const steps = document.createElement('p');
        steps.textContent = siteText('Choose Browse sites, then {0}.', [setup.name]);
        if (setup.hint) steps.textContent += ' ' + siteText(setup.hint);
        desktopHelp.textContent = '';
        desktopHelp.append(summary, steps);
        if (setup.example) {
            const example = document.createElement('code');
            example.textContent = setup.example;
            desktopHelp.append(example);
        }
    }
    
    // Populate sites grid
    function populateSites(sites) {
        sitesGrid.innerHTML = '';
        empty.hidden = sites.length !== 0;
        
        sites.forEach(site => {
            const siteItem = document.createElement('button');
            siteItem.type = 'button';
            siteItem.setAttribute('aria-haspopup', 'dialog');
            siteItem.className = 'site-item';
            siteItem.setAttribute('data-site', site.name);
            
            // Add tag based on type
            let tagText = '';
            let tagClass = '';
            
            switch(site.type) {
                case 'popout':
                    tagText = 'Popout';
                    tagClass = 'popout';
                    break;
                case 'websocket':
                    tagText = 'WebSocket';
                    tagClass = 'websocket';
                    break;
                case 'toggle':
                    tagText = 'Extension toggle';
                    tagClass = 'toggle';
                    break;
                case 'manual':
                    tagText = 'Manual Selection';
                    tagClass = 'manual';
                    break;
            }
            
            if(tagText) {
                const tag = document.createElement('span');
                tag.className = `site-item-tag ${tagClass}`;
                tag.textContent = tagText;
                siteItem.appendChild(tag);
            }
            
            // Site content
            siteItem.innerHTML += `
                <img src="${sourceURL('../sources/images/' + site.icon)}" alt="" class="site-icon">
                <span class="site-name">${site.name}</span>
            `;
            
            siteItem.querySelector('img').onerror = function () { this.onerror = null; this.src = sourceURL('../sources/images/generic.png'); };
            // Event listener for opening modal
            siteItem.addEventListener('click', () => openSiteModal(site));
            
            sitesGrid.appendChild(siteItem);
        });
    }
    
    // Search functionality
    siteSearch.addEventListener('input', filterSites);
    function filterSites() {
        const searchValue = siteSearch.value.trim().toLowerCase();
        
        if(searchValue === '') {
            populateSites(sitesData);
            return;
        }
        
        const filteredSites = sitesData.filter(site => 
            site.name.toLowerCase().includes(searchValue) ||
            (site.setup && [site.setup.name, site.setup.aliases, site.setup.example, site.setup.url].join(' ').toLowerCase().includes(searchValue)) ||
            (site.description + ' ' + siteText(site.description)).toLowerCase().includes(searchValue)
        );
        
        populateSites(filteredSites);
    }
    
    // Keep links shareable without adding a history entry for every selection.
    function updateSiteLink(site) {
        const url = new URL(location.href);
        // Preserve ordinary anchors like #siteSearch when the dialog closes.
        const parts = url.hash.slice(1).split('&').filter(part => part && !part.startsWith('site='));
        if (site) parts.push('site=' + encodeURIComponent(site.name));
        url.hash = parts.join('&');
        if (url.href !== location.href) history.replaceState(history.state, '', url);
    }

    function openSiteModal(site) {
        selectedSite = site;
        showDesktopHelp(site);
        // Set modal content
        const modalIcon = document.getElementById('modalIcon');
        modalIcon.onerror = function() { this.onerror = null; this.src = sourceURL('../sources/images/generic.png'); };
        modalIcon.src = sourceURL('../sources/images/' + site.icon);
        document.getElementById('modalTitle').textContent = site.name;
        document.getElementById('modalDescription').textContent = site.description;
        document.getElementById('modalInstructions').innerHTML = site.instructions + (site.guide ? '<p><a href="' + site.guide + '">Step-by-step setup guide</a></p>' : '');
        
        // Set notes if they exist
        const modalNotes = document.getElementById('modalNotes');
        if(site.notes) {
            modalNotes.innerHTML = `<h4>Additional Notes:</h4><p>${site.notes}</p>`;
            modalNotes.classList.remove('hidden');
        } else {
            modalNotes.classList.add('hidden');
        }
        
        // Show modal
        if (siteModal.showModal && !siteModal.open) siteModal.showModal();
        siteModal.classList.add('show');
        siteModal.scrollTop = 0;
        document.body.style.overflow = 'hidden';
        modalClose.focus();
        updateSiteLink(site);
    }
    
    // Close modal
    function closeSiteModal() {
        selectedSite = null;
        if (siteModal.open) siteModal.close();
        siteModal.classList.remove('show');
        document.body.style.overflow = '';
        updateSiteLink(null);
    }
    modalClose.addEventListener('click', closeSiteModal);
    siteModal.addEventListener('cancel', closeSiteModal);
    siteModal.addEventListener('click', (e) => {
        if (e.target === siteModal) closeSiteModal();
    });
    
    // Close modal on escape key
    document.addEventListener('keydown', (e) => {
        if(e.key === 'Escape' && siteModal.classList.contains('show')) {
            closeSiteModal();
        }
    });
    
    function showLinkedSite() {
        const name = new URLSearchParams(location.hash.slice(1)).get('site');
        const match = sitesData.find(site => site.name === name);
        if (match && match !== selectedSite) openSiteModal(match);
        else if (!match && selectedSite) closeSiteModal();
    }

    populateSites(sitesData);
    window.addEventListener('hashchange', showLinkedSite);
    showLinkedSite();
});
