// Predefined flow templates for quick setup
// Node positions are arranged top-to-bottom to match visual flow direction
const FLOW_TEMPLATES = {
    'tag-questions': {
        name: 'Tag questions', active: false,
        description: 'Add [Q] to messages ending in a question mark.',
        nodes: [
            { id: 'question', type: 'trigger', triggerType: 'messageEndsWith', config: { text: '?' } },
            { id: 'tag', type: 'action', actionType: 'addPrefix', config: { prefix: '[Q] ' } }
        ],
        connections: [{ from: 'question', to: 'tag' }]
    },
    'hello-reply': {
        name: 'Reply to !hello', active: false,
        description: 'Reply in chat using the viewer\'s name.',
        nodes: [
            { id: 'hello', type: 'trigger', triggerType: 'messageEquals', config: { text: '!hello' } },
            { id: 'reply', type: 'action', actionType: 'sendMessage', config: { template: 'Hello {chatname}!', destination: 'reply', sanitizeMode: 'safe' } }
        ],
        connections: [{ from: 'hello', to: 'reply' }]
    },
    'flag-links': {
        name: 'Flag links', active: false,
        description: 'Label messages containing a link while keeping them visible.',
        nodes: [
            { id: 'link', type: 'trigger', triggerType: 'containsLink', config: {} },
            { id: 'tag', type: 'action', actionType: 'addPrefix', config: { prefix: '[Link] ' } }
        ],
        connections: [{ from: 'link', to: 'tag' }]
    },
    'feature-mod': {
        name: 'Feature a moderator announcement', active: false,
        description: 'When a moderator starts a message with !announce, remove the command and feature the message.',
        nodes: [
            { id: 'command', type: 'trigger', triggerType: 'messageStartsWith', config: { text: '!announce ' } },
            { id: 'moderator', type: 'trigger', triggerType: 'userRole', config: { role: 'mod' } },
            { id: 'both', type: 'logic', logicType: 'AND', config: {} },
            { id: 'strip', type: 'action', actionType: 'removeText', config: { removeType: 'removeCommand' } },
            { id: 'feature', type: 'action', actionType: 'featureMessage', config: {} }
        ],
        connections: [{ from: 'command', to: 'both' }, { from: 'moderator', to: 'both' },
            { from: 'both', to: 'strip' }, { from: 'strip', to: 'feature' }]
    },
    'platform-ban-sound': {
        name: 'Platform ban command + sound', active: false,
        description: 'Use !getout <username> in a supported platform chat. Only that channel\'s moderators and broadcaster can trigger it. The sound plays after a confirmed ban.',
        nodes: [
            { id: 'command', type: 'trigger', triggerType: 'messageStartsWith', x: 100, y: 50, config: { text: '!getout ' } },
            { id: 'ban', type: 'action', actionType: 'platformBanUser', x: 100, y: 230, config: { command: '!getout' } },
            { id: 'sound', type: 'action', actionType: 'playAudioClip', x: 100, y: 410, config: { audioUrl: './audio/chime.wav', volume: 0.35, audioPlayback: 'queue' } }
        ],
        connections: [{ from: 'command', to: 'ban' }, { from: 'ban', to: 'sound' }]
    },
    'streamdeck-workflow': {
        name: 'Stream Deck / API button', active: false,
        description: 'Starts disabled. Save and enable, then choose Run Workflow in Stream Deck and refresh. Open Flow Actions to see the text. Each press starts a run.',
        nodes: [
            { id: 'api_button', type: 'trigger', triggerType: 'apiTrigger', x: 100, y: 50, config: { trigger: 'intermission' } },
            { id: 'api_text', type: 'action', actionType: 'showText', x: 100, y: 230, config: { text: 'Back in five minutes', duration: 5000 } }
        ],
        connections: [{ from: 'api_button', to: 'api_text' }]
    },
    'obs-go-live': {
        name: 'Discord go-live alert',
        description: 'Add Flow Actions as a Browser Source in OBS. In Call Webhook, paste your Discord webhook URL and edit the message. Check Active and save before streaming.',
        active: false,
        nodes: [
            { id: 'start', type: 'trigger', triggerType: 'obsStreamStarted', x: 100, y: 50, config: {} },
            { id: 'announce', type: 'action', actionType: 'webhook', x: 100, y: 230, config: { url: '', method: 'POST', body: '{"content": "We\'re live!"}', includeMessage: false, syncMode: false, blockOnFailure: false } }
        ],
        connections: [{ from: 'start', to: 'announce' }]
    },
    'viewer-entrance': {
        name: "Personal entrance",
        description: "Set a chat name in Compare Property and choose a sound. Flow Actions plays it on their first chat message per source. User Memory resets on stream start.",
        active: false,
        nodes: [
            { id: 'viewer', type: 'trigger', triggerType: 'compareProperty', x: 50, y: 50, config: { property: 'chatname', operator: 'eq', value: 'ViewerName' } },
            { id: 'entrance', type: 'action', actionType: 'playAudioClip', x: 50, y: 230, config: { audioUrl: './audio/stream/voice-broadcast-vip-in-the-house.mp3', audioPlayback: 'queue', volume: 0.35, audioEntrance: true, targetNodeId: 'visitors' } },
            { id: 'visitors', type: 'state', stateType: 'USER_MEMORY', x: 340, y: 230, config: { name: 'Entrances', persistence: 'session', resetOnStreamStart: true } }
        ],
        connections: [{ from: 'viewer', to: 'entrance' }]
    },
    'donation-celebration': {
        name: "Donation: celebration + voice",
        description: "Output: Flow Actions overlay. Synthetic thank-you voice and celebration. Starts disabled: test, then enable. Disable donation sound in Multi-Alerts if both handle the same event.",
        active: false,
        nodes: [
            {"id": "trigger", "type": "trigger", "triggerType": "hasDonation", "x": 185, "y": 50, "config": {}},
            {"id": "media", "type": "action", "actionType": "playTenorGiphy", "x": 50, "y": 230, "config": {"mediaUrl": "./media/alerts/celebration.svg", "mediaType": "image", "duration": 5000, "width": 40, "height": 40, "x": 30, "y": 30}},
            {"id": "sound", "type": "action", "actionType": "playAudioClip", "x": 320, "y": 230, "config": {"audioUrl": "./audio/catalog/voice-en-friendly-thanks-donation.mp3", "volume": 0.35}}
        ],
        connections: [{"from": "trigger", "to": "media"}, {"from": "trigger", "to": "sound"}]
    },
    'donation-obs-effect': {
        name: "Donation: animation + sound + OBS filter",
        description: "Output: Flow Actions overlay and configured OBS connection. Starts disabled. Choose the same source and normally-off filter in both filter actions. Disable duplicate donation audio in Multi-Alerts.",
        active: false,
        nodes: [
            {"id": "trigger", "type": "trigger", "triggerType": "hasDonation", "x": 185, "y": 50, "config": {}},
            {"id": "media", "type": "action", "actionType": "playTenorGiphy", "x": 50, "y": 230, "config": {"mediaUrl": "./media/alerts/celebration.svg", "mediaType": "image", "duration": 5000, "width": 40, "height": 40, "x": 30, "y": 30}},
            {"id": "sound", "type": "action", "actionType": "playAudioClip", "x": 320, "y": 230, "config": {"audioUrl": "./audio/alerts/drumroll.wav", "volume": 0.35}},
            {"id": "delay", "type": "action", "actionType": "delay", "x": 320, "y": 410, "config": {"delayMs": 2000}},
            {"id": "filter-on", "type": "action", "actionType": "obsSetSourceFilter", "x": 320, "y": 590, "config": {"sourceName": "", "filterName": "", "enabled": "true"}},
            {"id": "hold", "type": "action", "actionType": "delay", "x": 320, "y": 770, "config": {"delayMs": 2000}},
            {"id": "filter-off", "type": "action", "actionType": "obsSetSourceFilter", "x": 320, "y": 950, "config": {"sourceName": "", "filterName": "", "enabled": "false"}}
        ],
        connections: [{"from": "trigger", "to": "media"}, {"from": "trigger", "to": "sound"}, {"from": "sound", "to": "delay"}, {"from": "delay", "to": "filter-on"}, {"from": "filter-on", "to": "hold"}, {"from": "hold", "to": "filter-off"}]
    },
    // === SIMPLE TEMPLATES ===
    'chat-voices': {
        name: 'Chat voices by person or role',
        description: 'Read chat aloud in Flow Actions. Select Speak Text to choose who gets read and which voice they use.',
        active: false,
        nodes: [
            { id: 'chat', type: 'trigger', triggerType: 'anyMessage', x: 100, y: 50, config: {} },
            { id: 'voices', type: 'action', actionType: 'ttsSpeak', x: 100, y: 230, config: {
                useMessageText: true, chatVoiceRules: [{ role: 'vip', voice: '' }, { role: 'member', voice: '' }]
            } }
        ],
        connections: [{ from: 'chat', to: 'voices' }]
    },
    'chat-relay': {
        name: 'Chat Relay to Discord',
        description: 'Forward chat messages to a Discord webhook',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'anyMessage', x: 100, y: 50, config: {} },
            { id: 'action_1', type: 'action', actionType: 'webhook', x: 100, y: 230, config: { url: 'https://discord.com/api/webhooks/YOUR_WEBHOOK_ID/YOUR_WEBHOOK_TOKEN', method: 'POST', body: '{"content": "{message}", "username": "{username}", "avatar_url": "{chatimg}"}', includeMessage: false, syncMode: false, blockOnFailure: false } }
        ],
        connections: [{ from: 'trigger_1', to: 'action_1' }]
    },
    'song-request': {
        name: 'Song Request (!sr)', active: false,
        description: 'Queue Spotify tracks from chat with !sr command',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'messageStartsWith', x: 100, y: 50, config: { text: '!sr ' } },
            { id: 'action_1', type: 'action', actionType: 'spotifyQueue', x: 100, y: 230, config: { useMessageText: true } }
        ],
        connections: [{ from: 'trigger_1', to: 'action_1' }]
    },
    'channel-points': {
        name: 'Channel Points Sound',
        description: 'Play a sound when channel points are redeemed',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'channelPointRedemption', x: 100, y: 50, config: { rewardName: '' } },
            { id: 'action_1', type: 'action', actionType: 'playAudioClip', x: 100, y: 230, config: { audioUrl: './audio/chime.wav', volume: 0.35 } }
        ],
        connections: [{ from: 'trigger_1', to: 'action_1' }]
    },
    'tts-chat': {
        name: 'TTS for Chat',
        description: 'Read chat messages aloud with text-to-speech',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'anyMessage', x: 100, y: 50, config: {} },
            { id: 'action_1', type: 'action', actionType: 'ttsSpeak', x: 100, y: 230, config: { text: '{username} says {message}', voice: '' } }
        ],
        connections: [{ from: 'trigger_1', to: 'action_1' }]
    },
    'donation-alert': {
        name: 'Donation Alert',
        description: 'Play sound and show text when someone donates',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'hasDonation', x: 185, y: 50, config: {} },
            { id: 'action_1', type: 'action', actionType: 'playAudioClip', x: 50, y: 230, config: { audioUrl: './audio/chime.wav', volume: 0.35 } },
            { id: 'action_2', type: 'action', actionType: 'showText', x: 320, y: 230, config: { text: '💰 {username} donated!', x: 50, y: 50, width: 50, fontSize: 48, fontFamily: 'Arial', fontWeight: 'bold', textAlign: 'center', color: '#FFD700', backgroundColor: 'rgba(0,0,0,0.8)', padding: 20, borderRadius: 10, animation: 'bounce', animationDuration: 500, duration: 5000 } }
        ],
        connections: [
            { from: 'trigger_1', to: 'action_1' },
            { from: 'trigger_1', to: 'action_2' }
        ]
    },
    'skip-song': {
        name: 'Skip Song Command',
        description: 'Let mods skip the current Spotify track with !skip',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'messageEquals', x: 50, y: 50, config: { text: '!skip' } },
            { id: 'trigger_2', type: 'trigger', triggerType: 'userRole', x: 320, y: 50, config: { role: 'mod' } },
            { id: 'logic_1', type: 'logic', logicType: 'AND', x: 185, y: 230, config: {} },
            { id: 'action_1', type: 'action', actionType: 'spotifySkip', x: 185, y: 410, config: {} }
        ],
        connections: [
            { from: 'trigger_1', to: 'logic_1' },
            { from: 'trigger_2', to: 'logic_1' },
            { from: 'logic_1', to: 'action_1' }
        ]
    },

    // === INTERMEDIATE TEMPLATES ===
    'obs-hourly-message': {
        name: 'Hourly message while OBS is live',
        description: 'Starts disabled. Choose your message and chat platform in Send Message, connect Flow Actions to OBS, then enable before starting your stream. Repeats every 3600 seconds while the switch is ON. The schedule does not restart with OBS; the first message may arrive sooner than one hour.',
        active: false,
        nodes: [
            { id: 'obs_started', type: 'trigger', triggerType: 'obsStreamStarted', x: 50, y: 50, config: {} },
            { id: 'hourly_timer', type: 'trigger', triggerType: 'timeInterval', x: 320, y: 50, config: { interval: 3600 } },
            { id: 'obs_stopped', type: 'trigger', triggerType: 'obsStreamStopped', x: 590, y: 50, config: {} },
            { id: 'switch_on', type: 'action', actionType: 'setGateState', label: 'Turn reminders ON', x: 50, y: 230, config: { targetNodeId: 'live_switch', state: 'ALLOW' } },
            { id: 'live_switch', type: 'state', stateType: 'GATE', x: 320, y: 230, config: { name: 'OBS live reminders', defaultState: 'BLOCK', autoResetMs: 0 } },
            { id: 'switch_off', type: 'action', actionType: 'setGateState', label: 'Turn reminders OFF', x: 590, y: 230, config: { targetNodeId: 'live_switch', state: 'BLOCK' } },
            { id: 'send_reminder', type: 'action', actionType: 'sendMessage', x: 320, y: 410, config: { destination: 'twitch', template: 'Enjoying the stream? Remember to follow and stay hydrated!', timeout: 0, sanitizeMode: 'safe' } }
        ],
        connections: [
            { from: 'obs_started', to: 'switch_on' },
            { from: 'hourly_timer', to: 'live_switch' },
            { from: 'live_switch', to: 'send_reminder' },
            { from: 'obs_stopped', to: 'switch_off' }
        ]
    },
    'bad-words-filter': {
        name: 'Bad Words Filter',
        description: 'Block messages containing profanity',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'anyMessage', x: 100, y: 50, config: {} },
            { id: 'logic_1', type: 'logic', logicType: 'CHECK_BAD_WORDS', x: 100, y: 230, config: {} },
            { id: 'action_1', type: 'action', actionType: 'blockMessage', x: 100, y: 410, config: {} }
        ],
        connections: [
            { from: 'trigger_1', to: 'logic_1' },
            { from: 'logic_1', to: 'action_1' }
        ]
    },
    'alert-overlay': {
        name: 'Chat Alert Overlay',
        description: 'Show avatar and text overlay for new messages',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'anyMessage', x: 100, y: 50, config: {} },
            { id: 'action_1', type: 'action', actionType: 'continueAsync', x: 100, y: 200, config: {} },
            { id: 'action_2', type: 'action', actionType: 'showAvatar', x: 100, y: 350, config: { avatarUrl: '', width: 15, height: 15, x: 5, y: 5, randomX: false, randomY: false, borderRadius: 50, borderWidth: 3, borderColor: '#ffffff', shadow: true, duration: 5000, clearFirst: true } },
            { id: 'action_3', type: 'action', actionType: 'showText', x: 100, y: 500, config: { text: '{username}: {message}', x: 25, y: 5, width: 70, fontSize: 32, fontFamily: 'Arial', fontWeight: 'bold', textAlign: 'left', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.7)', padding: 15, borderRadius: 10, outlineWidth: 0, outlineColor: '#000000', animation: 'fadeIn', animationDuration: 300, duration: 5000, clearFirst: false } },
            { id: 'action_4', type: 'action', actionType: 'delay', x: 100, y: 650, config: { delayMs: 5000 } },
            { id: 'action_5', type: 'action', actionType: 'clearLayer', x: 100, y: 800, config: { layer: 'all' } }
        ],
        connections: [
            { from: 'trigger_1', to: 'action_1' },
            { from: 'action_1', to: 'action_2' },
            { from: 'action_2', to: 'action_3' },
            { from: 'action_3', to: 'action_4' },
            { from: 'action_4', to: 'action_5' }
        ]
    },
    'vip-highlight': {
        name: 'VIP Message Highlight',
        description: 'Show special overlay for VIP/sub messages',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'userRole', x: 100, y: 50, config: { role: 'vip' } },
            { id: 'action_1', type: 'action', actionType: 'showText', x: 100, y: 230, config: { text: '⭐ {username}: {message}', x: 10, y: 80, width: 80, fontSize: 36, fontFamily: 'Arial', fontWeight: 'bold', textAlign: 'left', color: '#FFD700', backgroundColor: 'rgba(0,0,0,0.8)', padding: 15, borderRadius: 10, animation: 'slideInLeft', animationDuration: 300, duration: 6000 } }
        ],
        connections: [{ from: 'trigger_1', to: 'action_1' }]
    },
    'link-blocker': {
        name: 'Block Links (Non-Mods)',
        description: 'Block messages with links unless from mods',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'containsLink', x: 50, y: 50, config: {} },
            { id: 'trigger_2', type: 'trigger', triggerType: 'userRole', x: 320, y: 50, config: { role: 'mod' } },
            { id: 'logic_1', type: 'logic', logicType: 'NOT', x: 320, y: 230, config: {} },
            { id: 'logic_2', type: 'logic', logicType: 'AND', x: 185, y: 410, config: {} },
            { id: 'action_1', type: 'action', actionType: 'blockMessage', x: 185, y: 590, config: {} }
        ],
        connections: [
            { from: 'trigger_1', to: 'logic_2' },
            { from: 'trigger_2', to: 'logic_1' },
            { from: 'logic_1', to: 'logic_2' },
            { from: 'logic_2', to: 'action_1' }
        ]
    },
    'music-song-command': {
        name: 'Music Song Command',
        description: 'Reply to !song using the source selected in Music. Set song commands to Event Flow in Music first.',
        active: false,
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'messageEquals', x: 100, y: 50, config: { text: '!song' } },
            { id: 'action_1', type: 'action', actionType: 'musicNowPlaying', x: 100, y: 230, config: {} },
            { id: 'action_2', type: 'action', actionType: 'sendMessage', x: 100, y: 410, config: { destination: 'reply', template: '{meta.music.message}' } }
        ],
        connections: [
            { from: 'trigger_1', to: 'action_1' },
            { from: 'action_1', to: 'action_2' }
        ]
    },
    'now-playing': {
        name: 'Now Playing Command',
        description: 'Show current Spotify track with !np or !song',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'messageEquals', x: 50, y: 50, config: { text: '!np' } },
            { id: 'trigger_2', type: 'trigger', triggerType: 'messageEquals', x: 320, y: 50, config: { text: '!song' } },
            { id: 'logic_1', type: 'logic', logicType: 'OR', x: 185, y: 230, config: {} },
            { id: 'action_1', type: 'action', actionType: 'spotifyNowPlaying', x: 185, y: 410, config: { format: '🎵 Now playing: {song} by {artist}' } }
        ],
        connections: [
            { from: 'trigger_1', to: 'logic_1' },
            { from: 'trigger_2', to: 'logic_1' },
            { from: 'logic_1', to: 'action_1' }
        ]
    },

    // === ADVANCED TEMPLATES ===
    'song-request-filtered': {
        name: 'Safe Song Requests', active: false,
        description: 'Song requests with bad words filter',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'messageStartsWith', x: 185, y: 50, config: { text: '!sr ' } },
            { id: 'logic_1', type: 'logic', logicType: 'CHECK_BAD_WORDS', x: 185, y: 230, config: {} },
            { id: 'action_1', type: 'action', actionType: 'blockMessage', x: 50, y: 410, config: {} },
            { id: 'logic_2', type: 'logic', logicType: 'NOT', x: 320, y: 410, config: {} },
            { id: 'action_2', type: 'action', actionType: 'spotifyQueue', x: 320, y: 590, config: { useMessageText: true } }
        ],
        connections: [
            { from: 'trigger_1', to: 'logic_1' },
            { from: 'logic_1', to: 'action_1' },
            { from: 'logic_1', to: 'logic_2' },
            { from: 'logic_2', to: 'action_2' }
        ]
    },
    'raid-welcome': {
        name: 'Raid Welcome',
        description: 'Welcome raiders with sound and overlay',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'eventType', x: 185, y: 50, config: { eventType: 'raid' } },
            { id: 'action_1', type: 'action', actionType: 'playAudioClip', x: 50, y: 230, config: { audioUrl: './audio/chime.wav', volume: 0.35 } },
            { id: 'action_2', type: 'action', actionType: 'showText', x: 320, y: 230, config: { text: '🎉 RAID! Welcome {username} and their community!', x: 10, y: 40, width: 80, fontSize: 42, fontFamily: 'Arial', fontWeight: 'bold', textAlign: 'center', color: '#FF6B6B', backgroundColor: 'rgba(0,0,0,0.9)', padding: 25, borderRadius: 15, animation: 'bounce', animationDuration: 500, duration: 10000 } },
            { id: 'action_3', type: 'action', actionType: 'ttsSpeak', x: 185, y: 410, config: { text: 'Welcome raiders from {username}!', voice: '' } }
        ],
        connections: [
            { from: 'trigger_1', to: 'action_1' },
            { from: 'trigger_1', to: 'action_2' },
            { from: 'trigger_1', to: 'action_3' }
        ]
    },
    'random-highlight': {
        name: 'Random Message Highlight',
        description: 'Randomly highlight 10% of chat messages',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'anyMessage', x: 185, y: 50, config: {} },
            { id: 'logic_1', type: 'logic', logicType: 'RANDOM', x: 185, y: 230, config: { probability: 10 } },
            { id: 'action_1', type: 'action', actionType: 'playAudioClip', x: 50, y: 410, config: { audioUrl: 'https://vdo.ninja/media/join.wav', volume: 0.5 } },
            { id: 'action_2', type: 'action', actionType: 'showText', x: 320, y: 410, config: { text: '✨ {username}: {message}', x: 10, y: 10, width: 80, fontSize: 36, fontFamily: 'Arial', fontWeight: 'bold', textAlign: 'left', color: '#00FF00', backgroundColor: 'rgba(0,0,0,0.8)', padding: 15, borderRadius: 10, animation: 'pulse', animationDuration: 300, duration: 5000 } }
        ],
        connections: [
            { from: 'trigger_1', to: 'logic_1' },
            { from: 'logic_1', to: 'action_1' },
            { from: 'logic_1', to: 'action_2' }
        ]
    },
    'big-donation': {
        name: 'Big Donation Alert',
        description: 'Special alert for donations over $10',
        nodes: [
            { id: 'trigger_1', type: 'trigger', triggerType: 'hasDonation', x: 50, y: 50, config: {} },
            { id: 'trigger_2', type: 'trigger', triggerType: 'compareProperty', x: 320, y: 50, config: { property: 'donoValue', operator: 'gte', value: 10 } },
            { id: 'logic_1', type: 'logic', logicType: 'AND', x: 185, y: 230, config: {} },
            { id: 'action_1', type: 'action', actionType: 'playAudioClip', x: 50, y: 410, config: { audioUrl: './audio/chime.wav', volume: 0.35 } },
            { id: 'action_2', type: 'action', actionType: 'showText', x: 320, y: 410, config: { text: '🎉 BIG DONATION! {username} donated {hasDonation}!', x: 20, y: 30, width: 60, fontSize: 48, fontFamily: 'Arial', fontWeight: 'bold', textAlign: 'center', color: '#FFD700', backgroundColor: 'rgba(139,0,0,0.9)', padding: 30, borderRadius: 15, animation: 'bounce', animationDuration: 500, duration: 10000 } },
            { id: 'action_3', type: 'action', actionType: 'ttsSpeak', x: 320, y: 590, config: { text: 'Wow! {username} just donated {hasDonation}! Thank you so much!', voice: '' } }
        ],
        connections: [
            { from: 'trigger_1', to: 'logic_1' },
            { from: 'trigger_2', to: 'logic_1' },
            { from: 'logic_1', to: 'action_1' },
            { from: 'logic_1', to: 'action_2' },
            { from: 'action_2', to: 'action_3' }
        ]
    }
};

class EventFlowEditor {
    constructor(container, eventFlowSystem) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.eventFlowSystem = eventFlowSystem;
        this.currentFlow = {
            id: null,
            name: 'New Flow',
            description: '',
            active: true,
            nodes: [],
            connections: []
        };
		this.draggedFlowItem = null;
        this.selectedNode = null;
        this.draggedNode = null;
        this.draggedConnection = null;
        this.dragOffset = { x: 0, y: 0 };
        this.unsavedChanges = false;
        this.pendingFlowSaves = new WeakMap();
        this.customCodeEditorState = null;
        try {
            this.noFlowHelpDismissed = window.localStorage.getItem('ssn-eventflow-help-dismissed') === '1';
        } catch (error) {
            console.debug('Unable to read Event Flow help dismissal state', error);
            this.noFlowHelpDismissed = false;
        }
		
        // Initialize all node type definitions here
        // Grouped trigger types for collapsible sections (like actions)
        this.triggerGroups = [
            {
                id: 'stream-events',
                name: '📣 Stream Events',
                expanded: true,
                triggers: [
                    { id: 'eventNewFollower', name: '👋 New Follower' },
                    { id: 'eventNewSubscriber', name: '⭐ New Subscriber' },
                    { id: 'eventResub', name: '🔄 Resub/Renewal' },
                    { id: 'eventGiftSub', name: '🎁 Gift Sub' },
                    { id: 'eventDonation', name: '💰 Donation / Tip' },
                    { id: 'eventRaid', name: '🚀 Raid' },
                    { id: 'eventCheer', name: '💎 Cheer/Bits' },
                    { id: 'eventOther', name: '📋 Other Event...' },
                    { id: 'eventCustom', name: '✏️ Custom Event' }
                ]
            },
            {
                id: 'music-events',
                name: '🎧 Music',
                expanded: false,
                triggers: [
                    { id: 'musicTrackChanged', name: '🎶 Track Changed' },
                    { id: 'musicPlaybackChanged', name: '⏯️ Playback Changed' }
                ]
            },
            {
                id: 'obs-events',
                name: 'OBS Studio',
                expanded: false,
                triggers: [
                    { id: 'obsStreamStarted', name: 'OBS Stream Started' },
                    { id: 'obsStreamStopped', name: 'OBS Stream Stopped' },
                    { id: 'obsRecordingStarted', name: 'OBS Recording Started' },
                    { id: 'obsRecordingStopped', name: 'OBS Recording Stopped' },
                    { id: 'obsSceneChanged', name: 'OBS Scene Changed' },
                    { id: 'obsMediaEnded', name: 'OBS Media Ended' },
                    // Matches OBS obs-browser's official replay-buffer event casing.
                    { id: 'obsReplaybufferSaved', name: 'OBS Replay Buffer Saved' }
                ]
            },
            {
                id: 'chat-messages',
                name: '💬 Chat Messages',
                expanded: true,
                triggers: [
                    { id: 'anyMessage', name: '💬 Any Message' },
                    { id: 'messageContains', name: '🔍 Message Contains' },
                    { id: 'messageStartsWith', name: '▶️ Message Starts With' },
                    { id: 'messageEndsWith', name: '⏹️ Message Ends With' },
                    { id: 'messageEquals', name: '🟰 Message Equals' },
                    { id: 'messageRegex', name: '🔤 Message Regex' }
                ]
            },
            {
                id: 'message-properties',
                name: '📊 Message Properties',
                expanded: false,
                triggers: [
                    { id: 'messageLength', name: '📏 Message Length' },
                    { id: 'wordCount', name: '🔢 Word Count' },
                    { id: 'containsEmoji', name: '😀 Contains Emoji' },
                    { id: 'containsLink', name: '🔗 Contains Link' },
                    { id: 'hasDonation', name: '💰 Has Donation' },
                    { id: 'compareProperty', name: '⚖️ Compare Property' },
                    { id: 'messageProperties', name: '⚙️ Message Properties Filter' }
                ]
            },
            {
                id: 'user-source',
                name: '👤 User & Source',
                expanded: false,
                triggers: [
                    { id: 'fromSource', name: '📡 From Source' },
                    { id: 'fromChannelName', name: '📺 From Channel Name' },
                    { id: 'fromUser', name: '👤 From User' },
                    { id: 'userRole', name: '👑 User Role' },
                    { id: 'userInGroup', name: '👥 User in Group' },
                    { id: 'userMemoryContains', name: '🧠 User Is Remembered' },
                    { id: 'channelPointRedemption', name: '🎁 Channel Point Redemption' }
                ]
            },
            {
                id: 'timing-random',
                name: '⏰ Timing & Random',
                expanded: false,
                triggers: [
                    { id: 'randomChance', name: '🎲 Random Chance' },
                    { id: 'timeInterval', name: '⏰ Time Interval' },
                    { id: 'voicePhrase', name: '\uD83C\uDFA4 When I say...' },
                    { id: 'timeOfDay', name: '🕐 Time of Day' }
                ]
            },
            {
                id: 'midi',
                name: '🎹 MIDI',
                expanded: false,
                triggers: [
                    { id: 'midiNoteOn', name: '🎹 MIDI Note On' },
                    { id: 'midiNoteOff', name: '🎹 MIDI Note Off' },
                    { id: 'midiCC', name: '🎛️ MIDI Control Change' }
                ]
            },
            {
                id: 'remote-control', name: 'Stream Deck & API', expanded: false,
                triggers: [{ id: 'apiTrigger', name: '▶ Run from Stream Deck / API', canvasTitle: '▶ Stream Deck / API' }]
            },
            {
                id: 'legacy',
                name: '📦 Advanced',
                expanded: false,
                triggers: [
                    { id: 'eventType', name: '📣 Event Type (Advanced)' },
                    { id: 'customJs', name: 'Custom Code' }
                ]
            }
        ];

        // Flat list for backwards compatibility and lookups
        this.restreamEvents = {
            'restream.delayWarning': 'Upload delay',
            'restream.delayCritical': 'Critical upload delay',
            'restream.delayRecovered': 'Upload delay cleared',
            'restream.connecting': 'Connecting', 'restream.streaming': 'Streaming',
            'restream.waiting': 'Waiting for input', 'restream.standby': 'Standby',
            'restream.stalled': 'Upload stalled', 'restream.retrying': 'Retrying',
            'restream.queueGrowing': 'Queue growing', 'restream.queueDrained': 'Queue drained',
            'restream.stopping': 'Stopping', 'restream.stopped': 'Stopped', 'restream.failed': 'Failed',
            any: 'Any change'
        };
        this.triggerGroups.find(group => group.id === 'remote-control').triggers.push({
            id: 'restream', name: 'Multistream (desktop)', canvasTitle: 'Multistream'
        });
        this.triggerTypes = this.triggerGroups.flatMap(g => g.triggers);

        // Grouped action types for collapsible sections
        this.actionGroups = [
            {
                id: 'message',
                name: '💬 Message Actions',
                expanded: true,
                actions: [
                    { id: 'blockMessage', name: '🚫 Block Message' },
                    { id: 'returnMessage', name: '✅ Return Message' },
                    { id: 'continueAsync', name: '⚡ Continue Async' },
                    { id: 'modifyMessage', name: '✏️ Modify Message' },
                    { id: 'addPrefix', name: '⬅️ Add Prefix' },
                    { id: 'addSuffix', name: '➡️ Add Suffix' },
                    { id: 'findReplace', name: '🔄 Find & Replace' },
                    { id: 'removeText', name: '✂️ Remove Text' },
                    { id: 'setProperty', name: '🎨 Set Property' },
                    { id: 'featureMessage', name: '🌟 Feature Message' },
                    { id: 'pinMessage', name: 'Pin Message' },
                    { id: 'platformBanUser', name: 'Ban User on Platform' },
                    { id: 'banSender', name: 'Ban Message Sender' },
                    { id: 'muteSender', name: 'Mute Message Sender' },
                    { id: 'sendMessage', name: '💬 Send Message' },
                    { id: 'relay', name: '📢 Relay Chat' },
                    { id: 'reflectionFilter', name: '🪞 Reflection Filter' }
                ]
            },
            {
                id: 'integrations',
                name: '🔌 Integrations',
                expanded: true,
                actions: [
                    { id: 'customJs', name: 'Execute Custom Code' },
					{ id: 'printThermal', name: '🖨️ Print Thermal Label' },
                    { id: 'webhook', name: '🌐 Call Webhook' },
                    { id: 'addPoints', name: '⬆️ Add Points' },
                    { id: 'spendPoints', name: '⬇️ Spend Points' },
                    { id: 'giveawayControl', name: '🎁 Giveaway / Tickets' }
                ]
            },
            {
                id: 'media',
                name: '🎨 Media & Effects',
                expanded: true,
                actions: [
                    { id: 'showAiEventOverlay', name: '✨ Show AI Event Overlay' },
                    { id: 'playTenorGiphy', name: '🖼️ Display Media Overlay' },
                    { id: 'showAvatar', name: '👤 Show Avatar' },
                    { id: 'commerceControl', name: '\uD83D\uDECD Products & Support' },
                    { id: 'showText', name: '📝 Show Text' },
                    { id: 'clearLayer', name: '🗑️ Clear Layer' },
                    { id: 'playAudioClip', name: '🔊 Play Audio Clip' },
                    { id: 'stopAudioClips', name: '🔇 Stop Audio Clips' },
                    { id: 'delay', name: '⏱️ Delay' }
                ]
            },
            {
                id: 'obs',
                name: '🎬 OBS Studio',
                expanded: false,
                actions: [
                    { id: 'obsChangeScene', name: '🎬 Change Scene' },
                    { id: 'obsToggleSource', name: '👁️ Toggle Source' },
                    { id: 'obsSetText', name: '📝 Set Text Source' },
                    { id: 'obsMediaControl', name: '⏯️ Control Media Source' },
                    { id: 'obsSetVolume', name: '🔊 Set Source Volume' },
                    { id: 'obsRefreshBrowser', name: '🔄 Refresh Browser Source' },
                    { id: 'obsSetSourceFilter', name: '🎨 Toggle Filter' },
                    { id: 'obsMuteSource', name: '🔇 Mute/Unmute Audio' },
                    { id: 'obsStartRecording', name: '🔴 Start Recording' },
                    { id: 'obsStopRecording', name: '⏹️ Stop Recording' },
                    { id: 'obsStartStreaming', name: '📡 Start Streaming' },
                    { id: 'obsStopStreaming', name: '⏹️ Stop Streaming' },
                    { id: 'obsReplayBufferControl', name: '⏺️ Control Replay Buffer' },
                    { id: 'obsReplayBuffer', name: '💾 Save Replay Buffer' }
                ]
            },
            {
                id: 'music',
                name: '🎧 Music',
                expanded: false,
                actions: [
                    { id: 'musicNowPlaying', name: '🎶 Get Now Playing' }
                ]
            },
            {
                id: 'spotify',
                name: '🎵 Spotify',
                expanded: false,
                actions: [
                    { id: 'spotifySkip', name: '⏭️ Skip Track' },
                    { id: 'spotifyPrevious', name: '⏮️ Previous Track' },
                    { id: 'spotifyPause', name: '⏸️ Pause' },
                    { id: 'spotifyResume', name: '▶️ Resume' },
                    { id: 'spotifyToggle', name: '⏯️ Toggle Play/Pause' },
                    { id: 'spotifyVolume', name: '🔊 Set Volume' },
                    { id: 'spotifyQueue', name: '📋 Add to Queue' },
                    { id: 'spotifyNowPlaying', name: '🎵 Announce Now Playing' },
                    { id: 'spotifyShuffle', name: '🔀 Toggle Shuffle' },
                    { id: 'spotifyRepeat', name: '🔁 Set Repeat Mode' }
                ]
            },
            {
                id: 'tts',
                name: '🔊 Text to Speech',
                expanded: false,
                actions: [
                    { id: 'ttsSpeak', name: '🗣️ Speak Text' },
                    { id: 'ttsToggle', name: '🔇 Toggle TTS' },
                    { id: 'ttsSkip', name: '⏭️ Skip TTS' },
                    { id: 'ttsClear', name: '🗑️ Clear TTS Queue' },
                    { id: 'ttsVolume', name: '🔊 Set TTS Volume' }
                ]
            },
            {
                id: 'midi',
                name: '🎹 MIDI',
                expanded: false,
                actions: [
                    { id: 'midiSendNote', name: '🎹 Send Note' },
                    { id: 'midiSendCC', name: '🎛️ Send Control Change' }
                ]
            },
            {
                id: 'user-memory',
                name: '🧠 User Memory',
                expanded: true,
                actions: [
                    { id: 'rememberUser', name: '🧠 Remember User' },
                    { id: 'forgetUser', name: '👋 Forget User' },
                    { id: 'clearUserMemory', name: '🧹 Clear All Users' },
                    { id: 'pickRandomUser', name: '🎟️ Pick Random User' }
                ]
            },
            {
                id: 'state',
                name: '🔧 State Control',
                expanded: false,
                actions: [
                    { id: 'setGateState', name: '🚦 Set Gate State' },
                    { id: 'resetStateNode', name: '🔄 Reset State Node' },
                    { id: 'setCounter', name: '🔢 Set Counter Value' },
                    { id: 'incrementCounter', name: '➕ Increment Counter' }
                ]
            }
        ];

        const stateActionGroup = this.actionGroups.find(group => group.id === 'state');
        if (stateActionGroup && !stateActionGroup.actions.some(action => action.id === 'checkCounter')) {
            stateActionGroup.actions.push({ id: 'checkCounter', name: 'Check Counter' });
        }

        // Flatten for backward compatibility
        this.actionTypes = this.actionGroups.flatMap(group => group.actions);

        // Check if we're in ssapp context for cross-origin communication
        const urlParams = new URLSearchParams(window.location.search);
        this.isSSApp = urlParams.has('ssapp');
        
        // Ensure logicNodeTypes is initialized HERE
        this.logicNodeTypes = [
            { id: 'AND', name: '🔀 AND Gate', type: 'logic', logicType: 'AND' }, // Added type/logicType for consistency if needed elsewhere
            { id: 'OR', name: '🔄 OR Gate', type: 'logic', logicType: 'OR' },
            { id: 'NOT', name: '🚫 NOT Gate', type: 'logic', logicType: 'NOT' },
            { id: 'RANDOM', name: '🎲 RANDOM Gate', type: 'logic', logicType: 'RANDOM' },
            { id: 'CHECK_BAD_WORDS', name: '🚫 Check Bad Words', type: 'logic', logicType: 'CHECK_BAD_WORDS' }
        ];
        
        // State management nodes - maintain state between messages
        this.stateNodeTypes = [
            { id: 'GATE', name: '🚦 On/Off Switch', type: 'state', stateType: 'GATE' },
            { id: 'COUNTER', name: '🔢 Counter', type: 'state', stateType: 'COUNTER' },
            { id: 'THROTTLE', name: '⏲️ Rate Limiter', type: 'state', stateType: 'THROTTLE' },
            { id: 'USER_MEMORY', name: '🧠 User Memory', type: 'state', stateType: 'USER_MEMORY' }
        ];

        this.userMemoryUnsubscribe = this.eventFlowSystem && typeof this.eventFlowSystem.subscribeUserMemory === 'function'
            ? this.eventFlowSystem.subscribeUserMemory(snapshot => this.handleUserMemoryStateUpdate(snapshot))
            : null;
        if (this.eventFlowSystem && typeof this.eventFlowSystem.requestUserMemorySnapshots === 'function') {
            this.eventFlowSystem.requestUserMemorySnapshots();
        }

        this.init(); // init() will call createEditorLayout()
    }

    handleUserMemoryStateUpdate(snapshot) {
        if (!snapshot || !this.currentFlow || !Array.isArray(this.currentFlow.nodes)) return;
        const currentFlowId = String(this.currentFlow.id || 'draft');
        if (String(snapshot.flowId || 'draft') !== currentFlowId) return;

        const memoryNode = this.currentFlow.nodes.find(node => node.id === snapshot.nodeId && node.type === 'state' && node.stateType === 'USER_MEMORY');
        if (!memoryNode) return;

        this.renderNodeOnCanvas(memoryNode.id);
        const countElement = document.getElementById('user-memory-current-count');
        if (countElement && this.selectedNode === memoryNode.id) {
            countElement.textContent = String(snapshot.count || 0);
        }
    }

    // Helper method to escape HTML special characters to prevent XSS
    escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    getLocalMediaApi() {
        if (window.ninjafy && window.ninjafy.localMedia) return window.ninjafy.localMedia;
        if (window.ssappLocalMedia) return window.ssappLocalMedia;
        return null;
    }

    renderLocalMediaSource(node, options) {
        const config = node.config || {};
        const isLocal = config.sourceType === 'local' && !!config.localAssetId;
        const label = options.label;
        const inputId = options.inputId;
        const configKey = options.configKey;
        const uploadButtonId = options.uploadButtonId;
        const localName = this.escapeHtml(config.localAssetName || 'Selected local file');
        const localType = this.escapeHtml(config.localMediaType || options.mediaType || 'media');

        if (!isLocal) {
            return `<div class="property-group">
                <label class="property-label" for="${inputId}">${label}</label>
                <div style="display: flex; gap: 5px; flex-wrap: wrap;">
                    <input type="url" class="property-input" id="${inputId}" value="${this.escapeHtml(config[configKey] || '')}" style="flex: 1; min-width: 160px;">
                    <button type="button" id="${uploadButtonId}" title="Upload to Social Stream Ninja and select the uploaded file for this action." style="padding: 5px 10px; background: #667eea; color: white; border: none; border-radius: 4px; cursor: pointer;">Upload</button>
                    <button type="button" id="chooseLocalMediaBtn" title="Keep this file on your computer. Keep the desktop app running to play it." style="padding: 5px 10px; border: 1px solid #667eea; border-radius: 4px; cursor: pointer;">Choose Local File</button>
                </div>
            </div>`;
        }

        return `<div class="property-group">
            <label class="property-label">${label}</label>
            <div style="border: 1px solid rgba(102,126,234,0.55); border-radius: 6px; padding: 9px;">
                <div><strong>${localName}</strong> <span style="opacity: 0.7;">(${localType})</span></div>
                <div id="localMediaStatus" class="property-help" style="margin: 5px 0;">Checking local file…</div>
                <div style="display: flex; gap: 5px; flex-wrap: wrap;">
                    <button type="button" id="${uploadButtonId}" title="Upload to Social Stream Ninja and replace this action's local file after upload succeeds.">Upload</button>
                    <button type="button" id="chooseLocalMediaBtn">Choose Local File</button>
                    <button type="button" id="previewLocalMediaBtn">Preview</button>
                    <button type="button" id="revealLocalMediaBtn">Reveal in Folder</button>
                    <button type="button" id="changeLocalMediaPortBtn">Change Server Port</button>
                    <button type="button" id="useMediaUrlBtn">Use URL Instead</button>
                </div>
            </div>
            <button type="button" id="copyLocalFlowActionsUrlBtn" style="margin-top: 7px; width: 100%;">Copy Local Flow Actions URL for OBS</button>
        </div>`;
    }

    getCurrentFlowActionsSearch() {
        const link = document.getElementById('flowactionslink');
        try {
            if (link && link.href) return new URL(link.href, window.location.href).search;
        } catch (_) { }
        const search = window.location.search || '';
        // The embedded editor keeps the active password in the background page,
        // while its own URL only contains app configuration.
        if (typeof password === 'string' && password && !new URLSearchParams(search).has('password')) {
            return search + (search ? '&' : '?') + 'password=' + encodeURIComponent(password);
        }
        return search;
    }

    getCurrentSessionId() {
        const input = document.getElementById('sessionid');
        if (input && input.value) return input.value;
        try {
            if (typeof lastResponse !== 'undefined' && lastResponse && lastResponse.streamID) return lastResponse.streamID;
        } catch (_) { }
        // The embedded background editor stores its active session in streamID,
        // rather than in the popup's input/response or the background page URL.
        if (typeof streamID === 'string' && streamID) return streamID;
        const params = new URLSearchParams(window.location.search);
        return params.get('session') || params.get('s') || params.get('id') || '';
    }

    async refreshLocalMediaStatus(node) {
        const statusElement = document.getElementById('localMediaStatus');
        if (!statusElement || !node.config || !node.config.localAssetId) return;
        const api = this.getLocalMediaApi();
        if (!api) {
            statusElement.textContent = 'Local files require the Social Stream Ninja standalone app or a future Media Bridge.';
            return;
        }
        try {
            const [asset, server] = await Promise.all([api.get(node.config.localAssetId), api.status()]);
            if (!asset || asset.status === 'missing') {
                statusElement.textContent = 'File missing. Use Choose Local File to locate it.';
            } else if (node.actionType === 'playAudioClip' && typeof api.readAudio === 'function') {
                statusElement.textContent = 'Available';
                statusElement.title = 'Sent directly to Flow Actions over WebRTC. Use Upload or the Local Flow Actions URL for sounds over 16 MB.';
            } else if (!server || !server.running) {
                statusElement.textContent = `File available; local server is offline${server && server.lastError ? `: ${server.lastError}` : '.'}`;
            } else {
                statusElement.textContent = `Available — local server running on port ${server.port}.`;
            }
        } catch (error) {
            statusElement.textContent = `Unable to check local media: ${error && error.message ? error.message : error}`;
        }
    }

    // Helper to render source filter for event triggers
    renderEventSourceFilter(node, eventTypes) {
        const sources = [
            { value: 'youtube', label: 'YouTube' },
            { value: 'twitch', label: 'Twitch' },
            { value: 'kick', label: 'Kick' },
            { value: 'facebook', label: 'Facebook' },
            { value: 'tiktok', label: 'TikTok' },
            { value: 'instagram', label: 'Instagram' },
            { value: 'instagramlive', label: 'Instagram Live' },
            { value: 'rumble', label: 'Rumble' },
            { value: 'kofi', label: 'Ko-fi' },
            { value: 'bmac', label: 'Buy Me a Coffee' },
            { value: 'fourthwall', label: 'Fourthwall' },
            { value: 'stripe', label: 'Stripe' }
        ];
        const selectedSources = node.config.sources || [];

        return `
            <div class="property-group">
                <label class="property-label">Filter by Source (optional)</label>
                <div class="source-checkboxes" style="display: flex; flex-wrap: wrap; gap: 8px;">
                    ${sources.map(s => `
                        <label style="display: flex; align-items: center; gap: 4px; cursor: pointer;">
                            <input type="checkbox" class="source-checkbox" value="${s.value}"
                                ${selectedSources.includes(s.value) ? 'checked' : ''}>
                            ${s.label}
                        </label>
                    `).join('')}
                </div>
                <div class="property-help">Leave all unchecked to match any source. Events matched: <code>${eventTypes}</code></div>
            </div>
        `;
    }

    renderUserMemoryTargetField(node, helpText = '') {
        const memories = this.currentFlow?.nodes?.filter(candidate => candidate.type === 'state' && candidate.stateType === 'USER_MEMORY') || [];
        return `
            <div class="property-group user-memory-target-field">
                <label class="property-label">Target User Memory</label>
                <select class="property-input" id="prop-targetNodeId">
                    <option value="">Select User Memory...</option>
                    ${memories.map(memory => `<option value="${this.escapeHtml(memory.id)}" ${node.config?.targetNodeId === memory.id ? 'selected' : ''}>${this.escapeHtml(memory.config?.name || memory.label || 'User Memory')}</option>`).join('')}
                </select>
                ${memories.length
                    ? `<div class="property-help">${this.escapeHtml(helpText || 'Select the shared User Memory state object. The dashed purple link shows this relationship on the canvas.')}</div>`
                    : '<div class="property-help" style="color: #ff6b6b;">Add a User Memory from State Nodes first.</div>'}
            </div>`;
    }

    init() {
        this.createEditorLayout(); // Now this.logicNodeTypes will be defined
        this.initEventListeners();
        this.transfer = new EventFlowTransfer(this);
        this.loadFlowList();
    }

    createEditorLayout() {
        this.container.innerHTML = `
            <div class="flow-editor-container">
                <div class="flow-sidebar">
                    <div class="flow-list-container">
                        <div class="flow-list-heading">
                            <h3>Flows</h3>
                            <input type="search" id="flow-search" class="property-input" placeholder="Find a flow" aria-label="Find a saved flow by name" aria-controls="flow-list" hidden>
                        </div>
                        <div class="flow-list" id="flow-list"></div>
                        <p id="flow-search-empty" role="status" hidden>No matching flows</p>
                        <div id="flow-recovery"></div>
                        <div class="flow-start">
                            <button id="new-flow-btn" class="btn"><span style="color:#4CAF50">+</span>New Flow</button>
                            <button id="paste-flow-btn" class="btn" title="Paste a flow or selection (Ctrl/Cmd+V on the canvas)">📋 Paste</button>
                        </div>
                        <div class="flow-import-export" style="display: flex; gap: 5px; margin-top: 10px;">
                            <button id="import-flow-btn" class="btn" style="flex: 1; min-width: 0; padding: 8px 12px; font-size: 14px; white-space: nowrap;">📥 Import</button>
                            <button id="export-all-btn" class="btn" style="flex: 1; min-width: 0; padding: 8px 12px; font-size: 14px; white-space: nowrap;">📤 Export All</button>
                        </div>
                        <div class="flow-template-heading">
                            <label for="template-select">Templates</label>
                            <button type="button" id="browse-flows-btn" class="flow-link">Browse &amp; build</button>
                        </div>
                        <select id="template-select" class="btn" style="width: 100%; margin-top: 4px; padding: 8px 12px; font-size: 14px; cursor: pointer;">
                            <option value="">📋 Load Template...</option>
                            <optgroup label="Alerts (Flow Actions overlay)">
                                <option value="obs-go-live">Discord go-live alert</option>
                                <option value="viewer-entrance">Personal entrance</option>
                                <option value="donation-celebration">Donation: celebration + voice</option>
                                <option value="donation-obs-effect">Donation: animation + sound + OBS filter</option>
                            </optgroup>
                            <optgroup label="Simple">
                                <option value="chat-relay">Chat Relay to Discord</option>
                                <option value="song-request">Song Request (!sr)</option>
                                <option value="channel-points">Channel Points Sound</option>
                                <option value="tts-chat">TTS for Chat</option>
                                <option value="chat-voices">Chat voices by person or role</option>
                                <option value="donation-alert">Donation Alert</option>
                                <option value="skip-song">Skip Song Command (Mods)</option>
                            </optgroup>
                            <optgroup label="Intermediate">
                                <option value="streamdeck-workflow">Stream Deck / API button</option>
                                <option value="obs-hourly-message">Hourly message while OBS is live</option>
                                <option value="bad-words-filter">Bad Words Filter</option>
                                <option value="alert-overlay">Chat Alert Overlay</option>
                                <option value="vip-highlight">VIP Message Highlight</option>
                                <option value="link-blocker">Block Links (Non-Mods)</option>
                                <option value="now-playing">Now Playing Command</option>
                            </optgroup>
                            <optgroup label="Advanced">
                                <option value="song-request-filtered">Safe Song Requests</option>
                                <option value="raid-welcome">Raid Welcome</option>
                                <option value="random-highlight">Random Message Highlight</option>
                                <option value="big-donation">Big Donation Alert</option>
                            </optgroup>
                        </select>
                    </div>
                    <div class="node-palette">
                        <h3>Triggers</h3>
                        <div class="node-list" id="trigger-list">
                            ${this.triggerGroups.map(group => `
                                <div class="trigger-group" data-group="${group.id}">
                                    <div class="trigger-group-header ${group.expanded ? 'expanded' : 'collapsed'}" data-group="${group.id}">
                                        <span class="trigger-group-toggle">${group.expanded ? '▼' : '▶'}</span>
                                        <span class="trigger-group-name">${group.name}</span>
                                    </div>
                                    <div class="trigger-group-items" style="${group.expanded ? '' : 'display: none;'}">
                                        ${group.triggers.map(trigger => `
                                            ${(() => {
                                                const isDisabled = !this.eventFlowSystem.customJsEvalSupported && trigger.id === 'customJs';
                                                const label = isDisabled ? `${trigger.name} (Desktop only)` : trigger.name;
                                                return `<div class="node-item trigger ${isDisabled ? 'disabled-node-item' : ''}" data-nodetype="trigger" data-subtype="${trigger.id}" data-disabled="${isDisabled ? 'true' : 'false'}" draggable="${isDisabled ? 'false' : 'true'}" title="${isDisabled ? 'Unavailable in extension mode due browser CSP (unsafe-eval blocked).' : ''}" style="${isDisabled ? 'opacity:0.55; cursor:not-allowed;' : ''}">
                                                    ${label}
                                                </div>`;
                                            })()}
                                        `).join('')}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                        <h3>Actions</h3>
                        <div class="node-list" id="action-list">
                            ${this.actionGroups.map(group => `
                                <div class="action-group" data-group="${group.id}">
                                    <div class="action-group-header ${group.expanded ? 'expanded' : 'collapsed'}" data-group="${group.id}">
                                        <span class="action-group-toggle">${group.expanded ? '▼' : '▶'}</span>
                                        <span class="action-group-name">${group.name}</span>
                                    </div>
                                    <div class="action-group-items" style="${group.expanded ? '' : 'display: none;'}">
                                        ${group.actions.map(action => `
                                            ${(() => {
                                                const isDisabled = !this.eventFlowSystem.customJsEvalSupported && action.id === 'customJs';
                                                const label = isDisabled ? `${action.name} (Desktop only)` : action.name;
                                                return `<div class="node-item action ${isDisabled ? 'disabled-node-item' : ''}" data-nodetype="action" data-subtype="${action.id}" data-disabled="${isDisabled ? 'true' : 'false'}" draggable="${isDisabled ? 'false' : 'true'}" title="${isDisabled ? 'Unavailable in extension mode due browser CSP (unsafe-eval blocked).' : ''}" style="${isDisabled ? 'opacity:0.55; cursor:not-allowed;' : ''}">
                                                    ${label}
                                                </div>`;
                                            })()}
                                        `).join('')}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                        <h3>Logic Gates</h3>
                        <div class="node-list" id="logic-list">
                            ${this.logicNodeTypes.map(logicNode => `
                                <div class="node-item logic" data-nodetype="logic" data-subtype="${logicNode.id}" draggable="true">
                                    ${logicNode.name}
                                </div>
                            `).join('')}
                        </div>
                        <h3>State Nodes</h3>
                        <div class="node-list" id="state-list">
                            ${this.stateNodeTypes.map(stateNode => `
                                <div class="node-item state" data-nodetype="state" data-subtype="${stateNode.id}" draggable="true">
                                    ${stateNode.name}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
                <div class="flow-editor">
                    <div class="flow-editor-header">
						<input type="text" id="flow-name" aria-label="Flow name" placeholder="Flow Name">
						<div class="flow-controls">
							<button id="save-flow-btn" class="btn btn-primary">Save Flow</button>
							<button id="duplicate-flow-btn" class="btn">Duplicate</button>
                            <div class="flow-more">
                                <button class="btn" id="flow-more-btn" aria-label="More flow actions" title="More flow actions" aria-expanded="false" aria-controls="flow-more-list">•••</button>
                                <div id="flow-more-list" hidden>
                                    <button class="btn" id="flow-copy-btn">Copy for sharing</button>
                                    <button class="btn" id="nodes-copy-btn" title="Shift-click nodes to select more. Ctrl/Cmd+C copies the selection.">Copy selected nodes</button>
                                    <button class="btn" id="flow-arrange-btn">Arrange nodes</button>
                                </div>
                            </div>
							<label class="flow-active-toggle">
								<input type="checkbox" id="flow-active">
								<span class="slider round"></span>
								Active
							</label>
						</div>
					</div>
                    <div class="flow-help-banner" id="flow-help-banner">
                        <div class="flow-help-banner-text">
                            <strong>New to Event Flow?</strong> Tag questions in chat with two nodes.
                        </div>
                        <div class="flow-help-banner-actions">
                            <button class="btn btn-primary" data-guide-link="getting-started">Getting Started</button>
                            <button class="btn btn-ghost" id="flow-help-create-btn">Create Flow</button>
                        </div>
                        <button class="flow-help-dismiss" id="flow-help-dismiss" aria-label="Dismiss help banner">×</button>
                    </div>
                    <p id="flow-output-help" class="property-help" style="padding:8px 16px; margin:0;" role="status"></p>
                    <div id="flow-edit-status" role="status" hidden></div>
                    <div class="flow-canvas-container">
                        <div class="flow-canvas" id="flow-canvas" tabindex="0" aria-label="Flow canvas. Tab to a node and press Enter to edit. Shift-click to select multiple nodes. Ctrl or Command plus V to paste."></div>
                    </div>
                </div>
                <div class="node-properties" id="node-properties">
                    <h3>Node Properties<button class="flow-link" id="close-node-properties" type="button">Back to flows</button></h3>
                    <div class="node-properties-content" id="node-properties-content">
                        <p>Select a node to view properties</p>
                    </div>
                </div>
            </div>
            <div class="custom-code-editor-overlay" id="custom-code-editor-overlay" aria-hidden="true">
                <div class="custom-code-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="custom-code-editor-title">
                    <div class="custom-code-editor-header">
                        <div>
                            <h3 id="custom-code-editor-title">Custom JavaScript</h3>
                            <div class="custom-code-editor-context" id="custom-code-editor-context"></div>
                        </div>
                        <button type="button" class="custom-code-editor-close" id="custom-code-editor-close" aria-label="Close code editor">&times;</button>
                    </div>
                    <textarea id="custom-code-editor-input" class="custom-code-editor-input" spellcheck="false" autocomplete="off" aria-label="JavaScript code"></textarea>
                    <div class="custom-code-editor-status" id="custom-code-editor-status" role="alert" aria-live="polite"></div>
                    <div class="custom-code-editor-footer">
                        <span class="custom-code-editor-shortcuts">Tab inserts indentation &middot; Ctrl/Cmd+S saves</span>
                        <div class="custom-code-editor-actions">
                            <button type="button" class="btn" id="custom-code-editor-cancel">Cancel</button>
                            <button type="button" class="btn btn-primary" id="custom-code-editor-save">Save &amp; Close</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
		const saveButton = document.getElementById('save-flow-btn');
		if (saveButton) {
			saveButton.classList.add('disabled'); // Start with disabled state
		}
        this.renderNodePropertiesPlaceholder();
    }

    initEventListeners() {
        document.getElementById('close-node-properties').onclick = () => {
            const node = this.container.querySelector('.node.selected');
            this.selectNode(null);
            (node || document.getElementById('flow-canvas')).focus({ preventScroll: true });
        };
        const guides = document.querySelector('.editor-header .editor-guide-links');
        if (guides) {
            const toggle = document.createElement('button');
            toggle.className = 'btn flow-guides-toggle';
            toggle.type = 'button';
            toggle.textContent = 'Guides';
            guides.id = 'flow-guides';
            toggle.setAttribute('aria-controls', guides.id);
            toggle.setAttribute('aria-expanded', 'false');
            guides.before(toggle);
            toggle.onclick = () => toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
            guides.parentNode.addEventListener('keydown', event => {
                if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
                    toggle.setAttribute('aria-expanded', 'false');
                    toggle.focus();
                }
            });
            document.addEventListener('click', event => {
                if (event.target !== toggle && toggle.getAttribute('aria-expanded') === 'true') toggle.setAttribute('aria-expanded', 'false');
            });
        }
        document.getElementById('flow-search').addEventListener('input', () => this.filterFlowList());
        document.getElementById('new-flow-btn').addEventListener('click', () => this.createNewFlow());
        document.getElementById('save-flow-btn').addEventListener('click', () => this.saveCurrentFlow());
        document.getElementById('duplicate-flow-btn').addEventListener('click', () => this.duplicateCurrentFlow());
        document.getElementById('import-flow-btn').addEventListener('click', () => this.importFlows());
        document.getElementById('export-all-btn').addEventListener('click', () => this.exportAllFlows());
        document.getElementById('template-select').addEventListener('change', (e) => {
            if (e.target.value) {
                this.loadTemplate(e.target.value);
                e.target.value = ''; // Reset dropdown
            }
        });
        this.container.addEventListener('click', (e) => {
            const guideButton = e.target.closest('[data-guide-link]');
            if (guideButton) {
                e.preventDefault();
                this.openGuide(guideButton.dataset.guideLink);
                return;
            }
        });
        const helpBannerDismiss = document.getElementById('flow-help-dismiss');
        if (helpBannerDismiss) {
            helpBannerDismiss.addEventListener('click', () => this.dismissFlowHelpBanner());
        }
        const helpCreateBtn = document.getElementById('flow-help-create-btn');
        if (helpCreateBtn) {
            helpCreateBtn.addEventListener('click', () => this.createNewFlow());
        }
        this.initCustomCodeEditor();

        document.getElementById('flow-active').addEventListener('change', (e) => {
            if (this.currentFlow) {
                this.currentFlow.active = e.target.checked;
                this.markUnsavedChanges(true);
            }
        });
		document.getElementById('flow-name').addEventListener('input', (e) => {
			if (this.currentFlow) {
				// Store the raw input value as the flow name (no asterisks)
				this.currentFlow.name = e.target.value;
				
				// Only mark as unsaved if the name has actually changed
				if (this.currentFlow.name !== this.originalFlowName) {
					this.markUnsavedChanges(true);
				}
			}
		});

        const triggerItems = document.querySelectorAll('#trigger-list .node-item');
        triggerItems.forEach(item => {
            if (item.dataset.disabled === 'true') {
                item.setAttribute('draggable', 'false');
                item.addEventListener('click', () => {
                    this.showNotification('Custom Code is available in SSApp desktop only.', 'warning');
                });
                return;
            }
            item.addEventListener('dragstart', (e) => this.handleNodeDragStart(e, 'trigger', item.dataset.subtype)); // Changed to subtype
        });

        // Add click handlers for collapsible trigger groups
        const triggerGroupHeaders = document.querySelectorAll('.trigger-group-header');
        triggerGroupHeaders.forEach(header => {
            header.addEventListener('click', (e) => {
                const groupId = header.dataset.group;
                const group = this.triggerGroups.find(g => g.id === groupId);
                if (group) {
                    group.expanded = !group.expanded;
                    const toggle = header.querySelector('.trigger-group-toggle');
                    const items = header.nextElementSibling;
                    if (group.expanded) {
                        header.classList.remove('collapsed');
                        header.classList.add('expanded');
                        toggle.textContent = '▼';
                        items.style.display = '';
                    } else {
                        header.classList.remove('expanded');
                        header.classList.add('collapsed');
                        toggle.textContent = '▶';
                        items.style.display = 'none';
                    }
                }
            });
        });

        const actionItems = document.querySelectorAll('#action-list .node-item');
        actionItems.forEach(item => {
            if (item.dataset.disabled === 'true') {
                item.setAttribute('draggable', 'false');
                item.addEventListener('click', () => {
                    this.showNotification('Custom Code is available in SSApp desktop only.', 'warning');
                });
                return;
            }
            item.addEventListener('dragstart', (e) => this.handleNodeDragStart(e, 'action', item.dataset.subtype)); // Changed to subtype
        });

        // Add click handlers for collapsible action groups
        const actionGroupHeaders = document.querySelectorAll('.action-group-header');
        actionGroupHeaders.forEach(header => {
            header.addEventListener('click', (e) => {
                const groupId = header.dataset.group;
                const group = this.actionGroups.find(g => g.id === groupId);
                if (group) {
                    group.expanded = !group.expanded;
                    const toggle = header.querySelector('.action-group-toggle');
                    const items = header.nextElementSibling;
                    if (group.expanded) {
                        header.classList.remove('collapsed');
                        header.classList.add('expanded');
                        toggle.textContent = '▼';
                        items.style.display = '';
                    } else {
                        header.classList.remove('expanded');
                        header.classList.add('collapsed');
                        toggle.textContent = '▶';
                        items.style.display = 'none';
                    }
                }
            });
        });

		const logicItems = document.querySelectorAll('#logic-list .node-item');
        logicItems.forEach(item => {
            item.addEventListener('dragstart', (e) => this.handleNodeDragStart(e, 'logic', item.dataset.subtype));
        });
        const stateItems = document.querySelectorAll('#state-list .node-item');
        stateItems.forEach(item => {
            item.addEventListener('dragstart', (e) => this.handleNodeDragStart(e, 'state', item.dataset.subtype));
        });
		
        const canvas = document.getElementById('flow-canvas');
        canvas.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        });
        canvas.addEventListener('drop', (e) => this.handleCanvasDrop(e));
        canvas.addEventListener('click', (e) => {
            if (e.target === canvas) {
                this.selectNode(null);
            }
        });

        ['input', 'change'].forEach(eventType => {
            this.container.addEventListener(eventType, (e) => {
                if (e.target.closest('.node-properties') || e.target.closest('.flow-canvas')) {
                    // More specific checks might be needed if this is too broad
                    // For now, assume direct interaction implies a change
                    if (this.currentFlow && this.currentFlow.id) { // Only mark if a flow is loaded
                        this.markUnsavedChanges(true);
                    }
                }
            });
        });
    }
    
    renderNodePropertiesPlaceholder() {
        const propsContainer = document.getElementById('node-properties-content');
        if (!propsContainer) return;
        propsContainer.innerHTML = `
            <p>Select a node to view its properties.</p>
            <div class="node-help-links">
                <p class="node-help-question">Need some help?</p>
                <div class="node-help-buttons">
                    <button class="btn btn-ghost" data-guide-link="node-reference">Node Reference</button>
                    <button class="btn btn-ghost" data-guide-link="event-flow">📘 Event Flow Guide</button>
                    <button class="btn btn-ghost" data-guide-link="state-nodes">🎮 State Nodes Guide</button>
                    <button class="btn btn-ghost" data-guide-link="user-memory">🧠 User Memory Guide</button>
                    <button class="btn btn-ghost" data-guide-link="event-reference">📖 Event Reference</button>
                </div>
            </div>
        `;
    }

    isExtensionRuntimeAvailable() {
        const runtime = typeof chrome !== 'undefined' ? chrome.runtime : null;
        if (!runtime || typeof runtime.getURL !== 'function') {
            return false;
        }

        // Electron/SSApp may provide partial chrome shims; treat those as local-file contexts.
        if (
            this.isSSApp ||
            window.ssapp === true ||
            window.ninjafy ||
            window.electronApi ||
            (typeof process !== 'undefined' && process.versions && process.versions.electron)
        ) {
            return false;
        }

        return typeof runtime.id === 'string' && runtime.id.length > 0;
    }

    isActionsPageContext() {
        const path = (window.location && window.location.pathname) || '';
        return path.includes('/actions/') || path.endsWith('/actions');
    }

    resolveGuideTarget(guideKey) {
        const guideMap = {
            'getting-started': {
                extensionPath: 'actions/getting-started.html',
                rootPath: 'actions/getting-started.html',
                actionsPath: 'getting-started.html'
            },
            'node-reference': {
                extensionPath: 'actions/node-reference.html',
                rootPath: 'actions/node-reference.html',
                actionsPath: 'node-reference.html'
            },
            'event-flow': {
                extensionPath: 'actions/event-flow-guide.html',
                rootPath: 'actions/event-flow-guide.html',
                actionsPath: 'event-flow-guide.html'
            },
            'state-nodes': {
                extensionPath: 'actions/state-nodes-guide.html',
                rootPath: 'actions/state-nodes-guide.html',
                actionsPath: 'state-nodes-guide.html'
            },
            'user-memory': {
                extensionPath: 'actions/user-memory-guide.html',
                rootPath: 'actions/user-memory-guide.html',
                actionsPath: 'user-memory-guide.html'
            },
            'event-flow-about': {
                extensionPath: 'actions/event-flow-guide.html',
                rootPath: 'actions/event-flow-guide.html',
                actionsPath: 'event-flow-guide.html',
                hash: '#what-is-event-flow'
            },
            'event-reference': {
                extensionPath: 'docs/event-reference.html',
                rootPath: 'docs/event-reference.html',
                actionsPath: '../docs/event-reference.html'
            },
            'streamdeck-workflow': {
                url: 'https://socialstream.ninja/docs/streamdeck-event-flow.html'
            },
            'ai-event-overlay': {
                url: 'https://socialstream.ninja/beta/docs/index.html?file=ai-event-overlay.md'
            },
            'chat-voices': {
                extensionPath: 'docs/chat-voices.html',
                rootPath: 'docs/chat-voices.html',
                actionsPath: '../docs/chat-voices.html',
                hash: '#voices'
            },
            'event-reference-cross-platform': {
                extensionPath: 'docs/event-reference.html',
                rootPath: 'docs/event-reference.html',
                actionsPath: '../docs/event-reference.html',
                hash: '#cross-platform'
            }
        };

        const guide = guideMap[guideKey];
        if (!guide) return '';
        if (guide.url) return guide.url;

        if (this.isExtensionRuntimeAvailable()) {
            const extensionUrl = chrome.runtime.getURL(guide.extensionPath);
            return `${extensionUrl}${guide.hash || ''}`;
        }

        const localPath = this.isActionsPageContext() ? guide.actionsPath : guide.rootPath;
        try {
            return new URL(localPath, window.location.href).href + (guide.hash || '');
        } catch (error) {
            return `${localPath}${guide.hash || ''}`;
        }
    }

    openGuide(guideKey) {
        const guideTarget = this.resolveGuideTarget(guideKey);
        const target = window.SSNDocumentationURL ? window.SSNDocumentationURL(guideTarget) : guideTarget;
        if (!target) return;
        try {
            window.open(target, '_blank');
        } catch (error) {
            console.error('Failed to open guide', error);
        }
    }

    toggleFlowHelpBanner(showBanner) {
        const banner = document.getElementById('flow-help-banner');
        if (!banner) return;
        if (showBanner && !this.noFlowHelpDismissed) {
            banner.classList.add('visible');
        } else {
            banner.classList.remove('visible');
        }
    }

    dismissFlowHelpBanner() {
        this.noFlowHelpDismissed = true;
        try {
            window.localStorage.setItem('ssn-eventflow-help-dismissed', '1');
        } catch (error) {
            console.debug('Unable to persist Event Flow help dismissal', error);
        }
        this.toggleFlowHelpBanner(false);
    }
    
	markUnsavedChanges(hasChanges) {
        if (this.transfer) this.transfer.edited();
		this.unsavedChanges = hasChanges;
		const flowNameInput = document.getElementById('flow-name');
		const saveButton = document.getElementById('save-flow-btn');
		
		if (!flowNameInput || !saveButton || !this.currentFlow) return;
		
		// Update the visual indicator without modifying the input value
		if (hasChanges) {
			flowNameInput.classList.add('unsaved');
			saveButton.classList.remove('disabled');
		} else {
			flowNameInput.classList.remove('unsaved');
			saveButton.classList.add('disabled');
		}
	}

    async loadFlowList() {
        const flows = await this.eventFlowSystem.getAllFlows(); // Should be pre-sorted by order
        const flowListEl = document.getElementById('flow-list');
        flowListEl.innerHTML = ''; // Clear previous list

        flows.forEach(flow => {
            const item = document.createElement('div');
            item.className = `flow-item ${this.currentFlow && this.currentFlow.id === flow.id ? 'selected-flow' : ''}`;
            item.dataset.id = flow.id;
            item.title = flow.name || 'Unnamed Flow';
            // Keep the copy number visible when the name is clipped.
            const [, name, suffix] = item.title.match(/^([\s\S]*?)( \(\d+\))?$/);
            item.dataset.order = flow.order; // Store order for reference if needed
            item.draggable = true;

            item.innerHTML = `
                <span class="drag-handle">⠿</span>
                <div class="flow-item-name"><span>${this.escapeHtml(name)}</span>${suffix || ''}</div>
                <div class="flow-item-controls">
                    <span class="flow-item-status ${flow.active ? 'active' : 'inactive'}" title="${flow.active ? 'Active' : 'Inactive'}">
                        ${flow.active ? '✓' : '◯'}
                    </span>
                    <span class="flow-item-export" data-id="${this.escapeHtml(flow.id)}" title="Export Flow" style="cursor: pointer;">📤</span>
                    <span class="flow-item-delete" data-id="${this.escapeHtml(flow.id)}" title="Delete Flow">×</span>
                </div>
            `;
            flowListEl.appendChild(item);

            // Event listeners for each item
            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('flow-item-delete') || (e.target.parentElement && e.target.parentElement.classList.contains('flow-item-delete'))) {
                    return; // Deletion handled by its own listener
                }
                if (e.target.classList.contains('flow-item-export')) {
                    e.stopPropagation();
                    this.exportFlow(flow.id);
                    return;
                }
                if (e.target.classList.contains('drag-handle')) return; // Don't load if interacting with drag handle
                this.loadFlow(item.dataset.id);
            });

            item.addEventListener('dragstart', this.handleFlowDragStart.bind(this));
            item.addEventListener('dragover', this.handleFlowDragOver.bind(this));
            item.addEventListener('dragleave', this.handleFlowDragLeave.bind(this));
            item.addEventListener('drop', this.handleFlowDrop.bind(this));
            item.addEventListener('dragend', this.handleFlowDragEnd.bind(this));
        });

        if (flows.length === 0) {
            const emptyState = document.createElement('div');
            emptyState.className = 'flow-list-empty';
            emptyState.innerHTML = `
                <div class="flow-list-empty-title">No flows yet</div>
                <div class="flow-list-empty-copy">Create your first automation or open the Event Flow Guide for inspiration.</div>
            `;
            flowListEl.appendChild(emptyState);
        }
        const search = document.getElementById('flow-search');
        search.hidden = flows.length < 2;
        if (search.hidden) search.value = '';
        this.filterFlowList();
        this.toggleFlowHelpBanner(flows.length === 0 && !this.unsavedChanges);
        if (this.transfer) this.transfer.showRecovery();

        flowListEl.querySelectorAll('.flow-item-delete').forEach(button => {
            button.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteFlow(button.dataset.id); // Calls system's deleteFlow
            });
        });
    }
	
    filterFlowList() {
        const query = document.getElementById('flow-search').value.trim().toLowerCase();
        const items = document.querySelectorAll('#flow-list .flow-item');
        let matches = 0;
        for (const item of items) {
            const name = item.querySelector('.flow-item-name').textContent;
            item.hidden = !name.toLowerCase().includes(query);
            if (!item.hidden) matches++;
        }
        document.getElementById('flow-search-empty').hidden = !query || matches > 0;
    }

	handleFlowDragStart(e) {
        const targetItem = e.target.closest('.flow-item');
        if (!targetItem) return;
        this.draggedFlowItem = targetItem;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', targetItem.dataset.id);
        targetItem.classList.add('dragging');
    }
	
	handleFlowDragOver(e) {
        e.preventDefault();
        const targetItem = e.target.closest('.flow-item');
        if (!targetItem || targetItem === this.draggedFlowItem) return;
        
        targetItem.classList.remove('drag-over-top', 'drag-over-bottom'); // Clear previous
        const rect = targetItem.getBoundingClientRect();
        const offsetY = e.clientY - rect.top;
        if (offsetY < rect.height / 2) {
            targetItem.classList.add('drag-over-top');
        } else {
            targetItem.classList.add('drag-over-bottom');
        }
    }
	
	handleFlowDragLeave(e) {
        const targetItem = e.target.closest('.flow-item');
        if (targetItem) {
            targetItem.classList.remove('drag-over-top', 'drag-over-bottom');
        }
    }

    async handleFlowDrop(e) {
        e.preventDefault();
        if (!this.draggedFlowItem) return;

        const targetItem = e.target.closest('.flow-item');
        if (targetItem) {
            targetItem.classList.remove('drag-over-top', 'drag-over-bottom');
        }
        
        if (!targetItem || targetItem === this.draggedFlowItem) {
            this.draggedFlowItem.classList.remove('dragging');
            this.draggedFlowItem = null;
            return;
        }

        const flowListEl = document.getElementById('flow-list');
        const rect = targetItem.getBoundingClientRect();
        const offsetY = e.clientY - rect.top;

        if (offsetY < rect.height / 2) {
            flowListEl.insertBefore(this.draggedFlowItem, targetItem);
        } else {
            flowListEl.insertBefore(this.draggedFlowItem, targetItem.nextSibling);
        }
        
        this.draggedFlowItem.classList.remove('dragging');

        // Get the new order of flow IDs from the DOM
        const orderedFlowElements = Array.from(flowListEl.querySelectorAll('.flow-item'));
        const orderedFlowIds = orderedFlowElements.map(item => item.dataset.id);

        try {
            const result = await this.eventFlowSystem.updateFlowsOrder(orderedFlowIds);
            if (result.success) {
                console.log('Flows reordered and saved successfully.');
            } else {
                console.error("Failed to save new flow order:", result.message, result.error || '');
                // Optionally, show an alert to the user.
            }
        } catch (error) {
            console.error('Error during flow order update process:', error);
        } finally {
            this.draggedFlowItem = null;
            await this.loadFlowList(); // Refresh list from the source of truth (system)
                                       // to ensure UI consistency with DB state.
        }
    }

    handleFlowDragEnd(e) {
        if (this.draggedFlowItem) {
            this.draggedFlowItem.classList.remove('dragging');
        }
        document.querySelectorAll('.flow-item.drag-over-top, .flow-item.drag-over-bottom').forEach(el => {
            el.classList.remove('drag-over-top', 'drag-over-bottom');
        });
        this.draggedFlowItem = null;
    }

    async loadFlow(flowId) {
        if (this.unsavedChanges) {
            if (!confirm("You have unsaved changes. Are you sure you want to load another flow? Your current changes will be lost.")) {
                return;
            }
        }
        const flow = await this.eventFlowSystem.getFlowById(flowId);
        if (!flow) return;

        this.currentFlow = JSON.parse(JSON.stringify(flow)); // Deep copy
        if (!this.currentFlow.connections) this.currentFlow.connections = [];
        document.getElementById('flow-name').value = this.currentFlow.name || '';
        document.getElementById('flow-active').checked = this.currentFlow.active;

        document.querySelectorAll('.flow-item').forEach(item => {
            item.classList.toggle('selected-flow', item.dataset.id === flowId);
        });
        this.originalFlowName = this.currentFlow.name || '';
        this.markUnsavedChanges(false);
        this.renderFlow();
        this.selectNode(null);
        // A previous flow may have left the viewport far from this graph.
        const view = document.querySelector('.flow-canvas-container');
        const nodes = this.currentFlow.nodes;
        if (nodes.length && !nodes.some(node => node.x >= view.scrollLeft && node.x < view.scrollLeft + view.clientWidth &&
            node.y >= view.scrollTop && node.y < view.scrollTop + view.clientHeight)) {
            this.transfer.reveal([nodes.find(n => n.type === 'trigger') || nodes[0]]);
        }
    }

    createNewFlow() {
        if (this.unsavedChanges) {
            if (!confirm("Create a new flow? Any unsaved changes to the current flow will be lost.")) {
                return;
            }
        }
        
        // Determine the next order number
        // getAllFlows() from the system should give the current, sorted list
        const currentFlows = this.eventFlowSystem.flows; // Access the internal, sorted array
        let maxOrder = -1;
        if (currentFlows && currentFlows.length > 0) {
             currentFlows.forEach(f => {
                if (typeof f.order === 'number' && f.order > maxOrder) {
                    maxOrder = f.order;
                }
            });
        }
        const newOrder = (currentFlows.length > 0 && maxOrder > -1) ? maxOrder + 1 : 0;

        this.currentFlow = {
            id: null, 
            name: 'New Flow', 
            description: '', 
            active: true, 
            nodes: [], 
            connections: [],
            order: newOrder // Assign new order
        };
        this.markUnsavedChanges(false); 
		this.originalFlowName = 'New Flow';
		this.markUnsavedChanges(false); 

        document.getElementById('flow-name').value = this.currentFlow.name;
        document.getElementById('flow-active').checked = this.currentFlow.active;
        document.querySelectorAll('.flow-item.selected-flow').forEach(item => item.classList.remove('selected-flow'));
        
        this.renderFlow();
        this.selectNode(null);
        this.toggleFlowHelpBanner(false);
    }

    async generateFlowName(draft = this.currentFlow) {
        if (!draft || !draft.nodes) {
            return `Untitled Flow - ${new Date().toLocaleTimeString()}`;
        }

        const firstTrigger = draft.nodes.find(node => node.type === 'trigger');
        let firstActionOrLogic = draft.nodes.find(node => node.type === 'action' || node.type === 'logic');

        let baseName = "";
        if (firstTrigger) {
            baseName += `${this.getNodeTitle(firstTrigger).replace('Message ', '')}`; // Shorten
            if (firstActionOrLogic) {
                 // Try to find an action/logic connected to this trigger
                const findConnectedNode = (startNodeId) => {
                    const connection = draft.connections.find(c => c.from === startNodeId);
                    if (connection) {
                        return draft.nodes.find(n => n.id === connection.to && (n.type === 'action' || n.type === 'logic'));
                    }
                    return null;
                };
                const connectedActionLogic = findConnectedNode(firstTrigger.id);
                if (connectedActionLogic) {
                    firstActionOrLogic = connectedActionLogic;
                }
                baseName += ` to ${this.getNodeTitle(firstActionOrLogic)}`;
            }
        } else if (firstActionOrLogic) { // No trigger, but has action/logic
            baseName += `${this.getNodeTitle(firstActionOrLogic)}`;
        } else { // Empty flow
            baseName = `Untitled Flow`;
        }
        
        // Ensure name is not overly long
        if (baseName.length > 50) {
            baseName = baseName.substring(0, 47) + "...";
        }

        // Ensure uniqueness
        const allFlows = await this.eventFlowSystem.getAllFlows();
        let finalName = baseName;
        let counter = 1;
        // Check against current name too if it's an edit of an existing flow but name was cleared
        while (allFlows.some(flow => flow.name === finalName && (!draft.id || flow.id !== draft.id))) {
            finalName = `${baseName} ${counter}`;
            counter++;
        }
        return finalName;
    }

    // Helper method to safely notify parent window about flow changes
    async populateMIDIInputDevices(selectId, currentValue) {
        // Initialize MIDI if needed
        if (!this.eventFlowSystem.midiEnabled) {
            await this.eventFlowSystem.initializeMIDI();
        }
        
        setTimeout(() => {
            const select = document.getElementById(selectId);
            if (!select) return;
            
            // Clear existing options except the first
            while (select.options.length > 1) {
                select.remove(1);
            }
            
            // Add MIDI input devices
            const inputs = this.eventFlowSystem.midiInputs || [];
            inputs.forEach(input => {
                const option = document.createElement('option');
                option.value = input.id;
                option.textContent = input.name || `MIDI Input ${input.id}`;
                if (input.id === currentValue) {
                    option.selected = true;
                }
                select.appendChild(option);
            });
            
            if (inputs.length === 0) {
                const option = document.createElement('option');
                option.value = "";
                option.textContent = "No MIDI input devices found";
                option.disabled = true;
                select.appendChild(option);
            }
        }, 100);
    }
    
    async populateMIDIOutputDevices(selectId, currentValue) {
        // Initialize MIDI if needed
        if (!this.eventFlowSystem.midiEnabled) {
            await this.eventFlowSystem.initializeMIDI();
        }
        
        setTimeout(() => {
            const select = document.getElementById(selectId);
            if (!select) return;
            
            // Clear existing options except the first
            while (select.options.length > 1) {
                select.remove(1);
            }
            
            // Add MIDI output devices
            const outputs = this.eventFlowSystem.midiOutputs || [];
            outputs.forEach(output => {
                const option = document.createElement('option');
                option.value = output.id;
                option.textContent = output.name || `MIDI Output ${output.id}`;
                if (output.id === currentValue) {
                    option.selected = true;
                }
                select.appendChild(option);
            });
            
            if (outputs.length === 0) {
                const option = document.createElement('option');
                option.value = "";
                option.textContent = "No MIDI output devices found";
                option.disabled = true;
                select.appendChild(option);
            }
        }, 100);
    }
    
    notifyParentToReloadFlows() {
        try {
            if (this.isSSApp) {
                // In SSApp context, use postMessage for cross-origin communication
                console.log('[EventFlowEditor] Using postMessage to notify parent (SSApp mode)');
                window.parent.postMessage({
                    type: 'eventFlowRequest',
                    action: 'reloadFlows',
                    data: null
                }, '*');
            } else {
                // In regular context, try direct access
                if (window.parent && window.parent.eventFlowSystem && window.parent.eventFlowSystem !== this.eventFlowSystem) {
                    console.log('[EventFlowEditor] Notifying parent window to reload flows');
                    window.parent.eventFlowSystem.reloadFlows();
                }
            }
        } catch (error) {
            console.warn('[EventFlowEditor] Could not notify parent window:', error);
            // This is expected in cross-origin situations, not a critical error
        }
    }

    async saveCurrentFlow(options = {}) {
        if (this.transfer && this.currentFlow && this.currentFlow.active && !this.transfer.canRun()) return false;
        const suppressErrorAlert = options.suppressErrorAlert === true;
        if (!this.currentFlow) {
            if (!suppressErrorAlert) alert('No flow is currently active to save.');
            return false;
        }

        try {
            // Capture exactly what was on screen at this click, even if another write is pending.
            const draft = this.currentFlow;
            const snapshot = JSON.parse(JSON.stringify(draft));
            const reviewed = snapshot.active && snapshot.reviewBeforeRun;
            if (reviewed) delete snapshot.reviewBeforeRun;
            const name = snapshot.name;
            const input = document.getElementById('flow-name');
            const autoName = ['', 'New Flow', 'New Flow*'].includes((name || '').trim()) || (input && !input.value.trim());
            const save = async () => {
                // A previous click on this new draft may have assigned its ID by now.
                if (!snapshot.id && draft.id) snapshot.id = draft.id;
                if (autoName) snapshot.name = await this.generateFlowName(snapshot);
                const saved = await this.eventFlowSystem.saveFlow(snapshot);
                draft.id = saved.id;
                if (this.currentFlow !== draft) return;

                draft.order = saved.order;
                if (draft.name === name) {
                    draft.name = saved.name;
                    if (input) input.value = saved.name;
                }
                this.originalFlowName = saved.name || '';
                if (reviewed && JSON.stringify({ ...draft, reviewBeforeRun: undefined }) === JSON.stringify(saved)) {
                    delete draft.reviewBeforeRun;
                }
                this.markUnsavedChanges(JSON.stringify(draft) !== JSON.stringify(saved));

                const nodes = saved.nodes || [];
                if (nodes.some(n => n.type === 'action') && !nodes.some(n => n.type === 'trigger')) {
                    this.showNotification('This flow has no trigger, so it will never run. Add a trigger node (blue) to start it.', 'warning');
                }
            };
            const pending = this.pendingFlowSaves.get(draft);
            const write = pending ? pending.then(save, save) : save();
            this.pendingFlowSaves.set(draft, write);
            try {
                await write;
            } finally {
                if (this.pendingFlowSaves.get(draft) === write) this.pendingFlowSaves.delete(draft);
            }
            try {
                await this.loadFlowList(); // Refresh list
            } catch (refreshError) {
                console.warn('Flow saved, but the flow list could not be refreshed:', refreshError);
            }

            // Notify background instance to reload flows
            this.notifyParentToReloadFlows();

            // Re-select the current flow in the list
            document.querySelectorAll('.flow-item').forEach(item => {
                item.classList.toggle('selected-flow', !!this.currentFlow && item.dataset.id === this.currentFlow.id);
            });
            return true;
        } catch (error) {
            console.error('Error saving flow:', error);
            if (!suppressErrorAlert) alert('Failed to save flow. Check console for details.');
            return false;
        }
    }

    async duplicateCurrentFlow() {
        if (!this.currentFlow || !this.currentFlow.id) {
            alert('Please save the current flow first or select a flow to duplicate.'); return;
        }
        if (this.unsavedChanges) {
            if (!confirm("You have unsaved changes. Duplicate the saved version of the flow? Current unsaved changes will be lost from the new duplicated flow's perspective.")) {
                return;
            }
        }
        try {
            const duplicatedFlow = await this.eventFlowSystem.duplicateFlow(this.currentFlow.id);
            if (duplicatedFlow) {
                await this.loadFlowList();
                this.loadFlow(duplicatedFlow.id); // This will reset unsavedChanges flag
               // alert('Flow duplicated successfully!');
            } else {
                alert('Error duplicating flow.');
            }
        } catch (error) {
            console.error('Error duplicating flow:', error);
            alert('Failed to duplicate flow. Check console for details.');
        }
    }

    async deleteFlow(flowId) {
        if (!confirm('Are you sure you want to delete this flow? This action cannot be undone.')) return;
        try {
            await this.eventFlowSystem.deleteFlow(flowId);
            if (this.currentFlow && flowId === this.currentFlow.id) {
                this.createNewFlow(); // Will ask for confirmation if current flow has unsaved changes
            }
            this.loadFlowList();
           // alert('Flow deleted successfully.');
           
            // Notify background instance to reload flows
            this.notifyParentToReloadFlows();
        } catch (error) {
            console.error('Error deleting flow:', error);
            alert('Failed to delete flow. Check console for details.');
        }
    }

    async exportFlow(flowId, recovery = null) {
        try {
            const flow = recovery || await this.eventFlowSystem.getFlowById(flowId);
            if (!flow) {
                alert('Flow not found');
                return;
            }

            // Add metadata
            const exportData = {
                ...flow,
                exportDate: new Date().toISOString(),
                version: '1.0.0',
                exportedBy: 'Social Stream Ninja Event Flow System'
            };

            // Create downloadable JSON
            const jsonStr = JSON.stringify(recovery || exportData, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            
            // Create download link
            const a = document.createElement('a');
            a.href = url;
            const fileName = typeof flow.name === 'string' && flow.name || 'Untitled flow';
            a.download = `flow_${fileName.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            // Show success notification
            this.showNotification(`Flow "${fileName}" exported successfully!`, 'success');
        } catch (error) {
            console.error('Error exporting flow:', error);
            alert('Failed to export flow. Check console for details.');
        }
    }

    async exportAllFlows() {
        try {
            const flows = (await this.eventFlowSystem.getAllFlows()).concat(
                (this.eventFlowSystem.unreadableFlows || []).map(entry => entry.flow)
            );
            if (!flows.length) {
                alert('No flows to export');
                return;
            }

            // Add metadata
            const exportData = {
                flows: flows,
                exportDate: new Date().toISOString(),
                version: '1.0.0',
                exportedBy: 'Social Stream Ninja Event Flow System',
                totalFlows: flows.length
            };

            // Create downloadable JSON
            const jsonStr = JSON.stringify(exportData, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            
            // Create download link
            const a = document.createElement('a');
            a.href = url;
            a.download = `all_flows_backup_${Date.now()}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            // Show success notification
            this.showNotification(`Exported ${flows.length} flow(s) successfully!`, 'success');
        } catch (error) {
            console.error('Error exporting flows:', error);
            alert('Failed to export flows. Check console for details.');
        }
    }

    importFlows() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.multiple = true;
        input.onchange = () => this.transfer.importFiles(input.files);
        input.click();
    }

    async importSingleFlow(flowData, returnFlow = false) {
        try {
            // Remove metadata fields
            const cleanFlow = { ...flowData };
            delete cleanFlow.exportDate;
            delete cleanFlow.version;
            delete cleanFlow.exportedBy;
            delete cleanFlow.totalFlows;

            // Clear ID to force new one
            delete cleanFlow.id;
            if (typeof cleanFlow.name !== 'string' || !cleanFlow.name.trim()) cleanFlow.name = 'Untitled flow';

            // Check for duplicate names
            const flows = await this.eventFlowSystem.getAllFlows();
            const existingNames = flows.map(f => f.name);

            if (existingNames.includes(cleanFlow.name)) {
                // Add suffix to make unique
                let suffix = 1;
                const baseName = cleanFlow.name;
                while (existingNames.includes(`${baseName} (${suffix})`)) {
                    suffix++;
                }
                cleanFlow.name = `${baseName} (${suffix})`;
            }

            // Import the flow
            const savedFlow = await this.eventFlowSystem.importFlow(cleanFlow);

            // Return the saved flow if requested, otherwise return success boolean
            if (returnFlow) {
                return savedFlow;
            }
            return savedFlow !== null;
        } catch (error) {
            console.error('Error importing single flow:', error);
            return returnFlow ? null : false;
        }
    }

    async loadTemplate(templateId) {
        const template = FLOW_TEMPLATES[templateId];
        if (!template) return;

        try {
            // Deep copy the template to avoid modifying the original
            const flowData = JSON.parse(JSON.stringify(template));

            // The importer assigns fresh IDs and remaps both wires and state-node targets.
            const savedFlow = await this.importSingleFlow(flowData, true);
            if (savedFlow && savedFlow.id) {
                await this.loadFlowList();
                // Select the newly imported flow so it's visible in the editor
                await this.loadFlow(savedFlow.id);
                this.showNotification(`Template "${template.name}" loaded!`, 'success');
            } else {
                this.showNotification('Failed to load template', 'warning');
            }
        } catch (error) {
            console.error('Error loading template:', error);
            this.showNotification('Error loading template', 'warning');
        }
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `flow-notification ${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            background: ${type === 'success' ? '#4CAF50' : type === 'warning' ? '#FF9800' : '#2196F3'};
            color: white;
            border-radius: 4px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.3);
            z-index: 10000;
            animation: slideIn 0.3s ease;
            max-width: 300px;
        `;
        notification.textContent = message;
        notification.setAttribute('role', 'status');
        
        document.body.appendChild(notification);
        
        // Auto remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    renderFlow() {
        const outputHelp = document.getElementById('flow-output-help');
        if (outputHelp) outputHelp.textContent = this.currentFlow?.description || '';
        const canvas = document.getElementById('flow-canvas');
        canvas.innerHTML = '';
        if (!this.currentFlow || !this.currentFlow.nodes) return;
        this.currentFlow.nodes.forEach(node => this.renderNode(node));
        // Resolve built-in clip titles on imported flows without loading the library for other flows.
        if (window.SSNSoundLibrary && !window.SSNAudioCatalog) {
            const flow = this.currentFlow;
            const clips = flow.nodes.filter(n => n.actionType === 'playAudioClip' && typeof n.config?.audioUrl === 'string' && n.config.audioUrl.startsWith('./audio/'));
            if (clips.length) window.SSNSoundLibrary.loadCatalog().then(() => {
                if (flow === this.currentFlow) clips.forEach(n => this.renderNodeOnCanvas(n.id));
            }).catch(() => {}); // The original URL remains visible if the catalog is unavailable.
        }
        this.currentFlow.connections.forEach(connection => this.renderConnection(connection));
        this.renderStateReferences();
        this.highlightStateReferenceGroup(this.selectedNode);
    }

	renderNode(node) {
		const canvas = document.getElementById('flow-canvas');
		
		// It's good practice to remove the old element if re-rendering a specific node
		// However, if renderNode is always called as part of a full renderFlow that clears the canvas, this might not be strictly necessary.
		// For robustness if you later call renderNode to update a single node:
		const existingNodeEl = canvas.querySelector(`.node[data-id="${node.id}"]`);
		if (existingNodeEl) {
			existingNodeEl.remove();
		}

		const nodeEl = document.createElement('div');
		// Add 'logic' class for general styling of logic nodes if node.type is 'logic'
		nodeEl.className = 'node ' + (['trigger', 'logic', 'action', 'state'].includes(node.type) ? node.type : 'unknown');
		if (this.selectedNode === node.id) {
			nodeEl.classList.add('selected');
		}
		nodeEl.dataset.id = node.id;
		nodeEl.style.left = `${node.x}px`;
		nodeEl.style.top = `${node.y}px`;

		let inputPointsHTML = '';
		let outputPointsHTML = '';
		let stateReferencePointsHTML = '';

		if (node.type === 'trigger') {
			// Triggers that don't have a message get async output
			const noMessageTriggers = ['timeInterval', 'timeOfDay', 'midiNoteOn', 'midiNoteOff', 'midiCC'];
			if (noMessageTriggers.includes(node.triggerType)) {
				outputPointsHTML = '<div class="connection-point output async-output" data-point-type="output"></div>';
			} else {
				outputPointsHTML = '<div class="connection-point output" data-point-type="output"></div>';
			}
		} else if (node.type === 'action') {
			inputPointsHTML = '<div class="connection-point input" data-point-type="input"></div>';
			// Actions that continue asynchronously - downstream runs in background
			const asyncActions = [
				'returnMessage', 'blockMessage', 'continueAsync'
			];
			if (asyncActions.includes(node.actionType)) {
				outputPointsHTML = '<div class="connection-point output async-output" data-point-type="output"></div>';
			} else {
				outputPointsHTML = '<div class="connection-point output" data-point-type="output"></div>'; // Actions can lead to other nodes
			}
		} else if (node.type === 'logic') {
			let pointClasses = "connection-point input"; // Base classes for the input point
			
			// Check for AND/OR gates and count incoming connections
			if (node.logicType === 'AND' || node.logicType === 'OR') {
				let incomingConnectionsCount = 0;
				if (this.currentFlow && this.currentFlow.connections) {
					incomingConnectionsCount = this.currentFlow.connections.filter(conn => conn.to === node.id).length;
				}

				if (incomingConnectionsCount > 1) {
					pointClasses += " logic-input-multiple"; // Add class for multiple connections
				} else {
					pointClasses += " logic-input-single"; // Class for single or zero connections
				}
			} else if (node.logicType === 'NOT') {
				pointClasses += " logic-input-single"; // NOT gates expect a single input
			}
			
			inputPointsHTML = `<div class="${pointClasses}" data-point-type="input" data-logic-type="${this.escapeHtml(node.logicType)}"></div>`;
			outputPointsHTML = '<div class="connection-point output" data-point-type="output"></div>';
		} else if (node.type === 'state') {
			if (node.stateType === 'USER_MEMORY') {
				stateReferencePointsHTML = '<div class="state-reference-point target" data-state-reference-type="target" title="Link User Memory actions and checks here"></div>';
			} else {
			// State nodes have input and output points
			inputPointsHTML = '<div class="connection-point input" data-point-type="input"></div>';
			
			// Determine if this state node blocks or delays messages
			// Queue and Sequencer delay messages (async), others pass through synchronously
			const asyncStateNodes = ['QUEUE', 'SEQUENCER'];
			if (asyncStateNodes.includes(node.stateType)) {
				outputPointsHTML = '<div class="connection-point output async-output" data-point-type="output"></div>';
			} else {
				// Gate, Semaphore, Latch, Throttle can pass messages through synchronously
				outputPointsHTML = '<div class="connection-point output" data-point-type="output"></div>';
			}
			}
		}

		if (this.isUserMemoryReferenceNode(node)) {
			stateReferencePointsHTML += '<div class="state-reference-point source" data-state-reference-type="source" title="Drag to a User Memory state node"></div>';
		}

		nodeEl.innerHTML = `
			<div class="node-header">
				<div class="node-title">${this.escapeHtml(this.getNodeTitle(node, true))}</div>
				<div class="node-delete" title="Delete Node">×</div>
			</div>
			<div class="node-body">${this.escapeHtml(this.getNodeDescription(node))}</div>
			${inputPointsHTML}
			${outputPointsHTML}
			${stateReferencePointsHTML}
		`;
		canvas.appendChild(nodeEl);
		nodeEl.tabIndex = 0;
		nodeEl.setAttribute('role', 'button');
		nodeEl.setAttribute('aria-label', this.getNodeTitle(node) + '. Press Enter to edit.');
		nodeEl.addEventListener('keydown', (event) => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				event.stopPropagation();
				this.selectNode(node.id);
				const control = document.querySelector('#node-properties-content input:not([type=hidden]), #node-properties-content select, #node-properties-content button');
				if (control) control.focus();
			}
		});

		// Attach event listeners for the new node
		nodeEl.addEventListener('mousedown', (e) => {
			if (e.target.classList.contains('node-delete')) {
				this.deleteNode(node.id);
				return;
			}
			if (e.target.classList.contains('state-reference-point')) {
				if (e.target.dataset.stateReferenceType === 'source') {
					this.startStateReference(node.id, e);
				}
				return;
			}
			if (e.target.classList.contains('connection-point')) {
				 if (e.target.dataset.pointType === 'output') { // Only start dragging from output points
					this.startConnection(node.id, e.target.dataset.pointType, e);
					return;
				 }
				// Don't return for input points - allow drag to continue
			}
            if (this.transfer && (e.shiftKey || e.ctrlKey || e.metaKey)) {
                this.transfer.toggleNode(node.id);
                return;
            }
			this.selectNode(node.id);

			if (!e.target.classList.contains('connection-point') && !e.target.classList.contains('state-reference-point') && !e.target.classList.contains('node-delete')) {
				this.draggedNode = node.id;
                this.dragStartX = node.x;
                this.dragStartY = node.y;
				const rect = nodeEl.getBoundingClientRect();
				this.dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
				document.addEventListener('mousemove', this.handleNodeDragMove);
				document.addEventListener('mouseup', this.handleNodeDragEnd);
			}
		});
	}

    getNodeTitle(node, forCanvas = false) {
        if (node && typeof node.label === 'string' && node.label.trim()) {
            return node.label.trim();
        }

        let typesArray;
        let subtypeField;

        if (node.type === 'trigger') {
            typesArray = this.triggerTypes;
            subtypeField = 'triggerType';
        } else if (node.type === 'action') {
            typesArray = this.actionTypes;
            subtypeField = 'actionType';
        } else if (node.type === 'logic') { // NEW
            typesArray = this.logicNodeTypes;
            subtypeField = 'logicType';
        } else if (node.type === 'state') {
            typesArray = this.stateNodeTypes;
            subtypeField = 'stateType';
        } else {
            return 'Unknown Type';
        }
        const typeDef = typesArray.find(t => t.id === node[subtypeField]);
        if (forCanvas && typeDef && typeDef.canvasTitle) return typeDef.canvasTitle;
        return typeDef ? typeDef.name : 'Unknown node (' + node[subtypeField] + ')';
    }

    getUserMemoryNodeName(targetNodeId) {
        if (!targetNodeId || !this.currentFlow || !Array.isArray(this.currentFlow.nodes)) return 'Not linked';
        const target = this.currentFlow.nodes.find(node => node.id === targetNodeId && node.type === 'state' && node.stateType === 'USER_MEMORY');
        return target ? (target.config?.name || target.label || 'User Memory') : 'Missing memory';
    }

    isUserMemoryReferenceNode(node) {
        if (!node) return false;
        if (node.type === 'trigger' && node.triggerType === 'userMemoryContains') return true;
        if (node.type === 'action' && node.actionType === 'playAudioClip') return !!node.config.audioEntrance;
        if (node.type !== 'action') return false;
        return ['rememberUser', 'forgetUser', 'clearUserMemory', 'pickRandomUser', 'resetStateNode'].includes(node.actionType);
    }

    getUserMemoryReferenceTargetId(node) {
        if (!this.isUserMemoryReferenceNode(node)) return '';
        const targetNodeId = node.config?.targetNodeId || '';
        const target = this.currentFlow?.nodes?.find(candidate => candidate.id === targetNodeId);
        return target && target.type === 'state' && target.stateType === 'USER_MEMORY' ? targetNodeId : '';
    }

    // Check if a connection comes after a terminal action (message won't be returned)
    isPostTerminalConnection(connection) {
        if (!this.currentFlow || !this.currentFlow.nodes) return false;
        
        // Terminal actions are those that consume/block the message
        const terminalActions = ['blockMessage']; // Add more terminal actions here as needed
        
        // Check if the source node is a terminal action
        const sourceNode = this.currentFlow.nodes.find(n => n.id === connection.from);
        if (sourceNode && sourceNode.type === 'action' && terminalActions.includes(sourceNode.actionType)) {
            return true;
        }
        
        // Recursively check if any upstream node is a terminal action
        const visited = new Set();
        const checkUpstream = (nodeId) => {
            if (visited.has(nodeId)) return false;
            visited.add(nodeId);
            
            const node = this.currentFlow.nodes.find(n => n.id === nodeId);
            if (node && node.type === 'action' && terminalActions.includes(node.actionType)) {
                return true;
            }
            
            // Check all connections leading to this node
            const upstreamConnections = this.currentFlow.connections.filter(c => c.to === nodeId);
            for (const conn of upstreamConnections) {
                if (checkUpstream(conn.from)) {
                    return true;
                }
            }
            
            return false;
        };
        
        return checkUpstream(connection.from);
    }
    
    chatMessageSummary(node) {
        const target = node.config?.destination || (node.actionType === 'relay' ? 'All except source' : 'Default routing');
        const label = target === 'reply' ? 'Reply' : target === 'all' ? 'All' : target === 'all-except-source' ? 'All except source' : target;
        return label + ' - ' + this.eventFlowSystem.getChatMessageTemplate(node);
    }

    getNodeDescription(node) {
        if (!node.config) node.config = {}; // Ensure config exists
        if (node.type === 'trigger') {
            switch (node.triggerType) {
                case 'musicTrackChanged': return 'When the selected music track changes';
                case 'musicPlaybackChanged': return 'When playback changes';
                case 'messageContains':
                case 'messageStartsWith':
                case 'messageEndsWith':
                case 'messageEquals': return `Text: "${String(node.config.text ?? '').substring(0,15)}${(node.config.text || '').length > 15 ? '...' : ''}"`;
                case 'messageRegex': return `Pattern: "${String(node.config.pattern ?? '').substring(0,15)}${(node.config.pattern || '').length > 15 ? '...' : ''}"`;
                case 'messageLength': return `Length ${node.config.comparison || 'gt'} ${node.config.length || 100}`;
                case 'wordCount': return `Words ${node.config.comparison || 'gt'} ${node.config.count || 5}`;
                case 'containsEmoji': return 'Has emoji';
                case 'containsLink': return 'Contains URL';
                case 'fromSource': return `Source: ${node.config.source === '*' ? 'Any' : (node.config.source || 'Any')}`;
                case 'fromChannelName': return `Channel: ${node.config.channelName || 'Any'}`;
                case 'fromUser': return `User: ${node.config.username || 'Any'}`;
                case 'userInGroup': return node.config.group || 'Choose a chat group';
                case 'userRole': {
                    const roleLabels = { tiktokTeamMember: 'TikTok Team Member' };
                    return `Role: ${roleLabels[node.config.role] || node.config.role || 'Any'}`;
                }
                case 'userMemoryContains': return `Checks: ${this.getUserMemoryNodeName(node.config.targetNodeId)}`;
                case 'hasDonation': return 'Has donation';
                case 'channelPointRedemption': {
                    const rewardName = node.config.rewardName || '';
                    if (rewardName) return `Redeem: "${rewardName}"`;
                    return 'Any redemption';
                }
                case 'eventType': {
                    const eventType = node.config.eventType || '';
                    if (eventType) return `Event: ${eventType}`;
                    return 'Any event';
                }
                case 'compareProperty': {
                    const prop = node.config.property || 'donoValue';
                    const propLabel = prop === 'meta.teamMemberLevel' ? 'TikTok Team Level' : prop;
                    const op = node.config.operator || 'gt';
                    const val = node.config.value ?? 0;
                    const opSymbols = { gt: '>', lt: '<', eq: '=', gte: '>=', lte: '<=', ne: '!=' };
                    return `${propLabel} ${opSymbols[op] || op} ${val}`;
                }
                case 'randomChance': {
                    const prob = Math.round((node.config.probability ?? 0.1) * 100);
                    const cooldown = node.config.cooldownMs ? ` (${node.config.cooldownMs/1000}s cooldown)` : '';
                    const rateLimit = node.config.maxPerMinute ? ` max ${node.config.maxPerMinute}/min` : '';
                    return `${prob}% chance${cooldown}${rateLimit}`;
                }
                case 'messageProperties': {
                    const req = node.config.requiredProperties?.length || 0;
                    const forb = node.config.forbiddenProperties?.length || 0;
                    const mode = node.config.requireAll ? 'ALL' : 'ANY';
                    const parts = [];
                    if (req && forb) parts.push(`${mode}: ${req} required, ${forb} forbidden`);
                    else if (req) parts.push(`${mode}: ${req} required`);
                    else if (forb) parts.push(`${forb} forbidden`);
                    else parts.push('No property filters');

                    if (node.config.lastActivityFilter?.enabled) {
                        const lastCfg = node.config.lastActivityFilter;
                        const amount = lastCfg.amount ?? 0;
                        const unit = lastCfg.unit || 'minutes';
                        const modeLabel = lastCfg.mode === 'older' ? 'older than' : 'within';
                        parts.push(`Last activity ${modeLabel} ${amount} ${unit}`);
                    }

                    return parts.join('; ');
                }
                // New dedicated event triggers
                case 'eventNewFollower': {
                    const sources = Array.isArray(node.config.sources) && node.config.sources.length ? node.config.sources.join(', ') : 'All sources';
                    return `New follower (${sources})`;
                }
                case 'eventNewSubscriber': {
                    const sources = Array.isArray(node.config.sources) && node.config.sources.length ? node.config.sources.join(', ') : 'All sources';
                    return `New subscriber (${sources})`;
                }
                case 'eventResub': {
                    const sources = Array.isArray(node.config.sources) && node.config.sources.length ? node.config.sources.join(', ') : 'All sources';
                    return `Resub (${sources})`;
                }
                case 'eventGiftSub': {
                    const sources = Array.isArray(node.config.sources) && node.config.sources.length ? node.config.sources.join(', ') : 'All sources';
                    return `Gift sub (${sources})`;
                }
                case 'eventDonation': {
                    const sources = Array.isArray(node.config.sources) && node.config.sources.length ? node.config.sources.join(', ') : 'All';
                    const minAmt = node.config.minAmount > 0 ? ` ≥$${node.config.minAmount}` : '';
                    return `Donation event${minAmt} (${sources})`;
                }
                case 'eventRaid': {
                    const sources = Array.isArray(node.config.sources) && node.config.sources.length ? node.config.sources.join(', ') : 'All';
                    const minViewers = node.config.minViewers > 0 ? ` ≥${node.config.minViewers} viewers` : '';
                    return `Raid${minViewers} (${sources})`;
                }
                case 'eventCheer': {
                    const sources = Array.isArray(node.config.sources) && node.config.sources.length ? node.config.sources.join(', ') : 'All';
                    const minBits = node.config.minBits > 0 ? ` ≥${node.config.minBits} bits` : '';
                    return `Cheer${minBits} (${sources})`;
                }
                case 'eventOther': {
                    const eventType = node.config.eventType || 'Not set';
                    return `Event: ${eventType}`;
                }
                case 'apiTrigger': return `API: ${node.config.trigger || 'Set a trigger name'}`;
                case 'restream': return this.restreamEvents[node.config.event] || 'Multistream';
                case 'eventCustom': {
                    const eventType = node.config.eventType || 'Custom';
                    return `Custom: ${eventType}`;
                }
                case 'obsStreamStarted': return 'OBS stream started';
                case 'obsStreamStopped': return 'OBS stream stopped';
                case 'obsRecordingStarted': return 'OBS recording started';
                case 'obsRecordingStopped': return 'OBS recording stopped';
                case 'obsSceneChanged': return 'OBS scene changed';
                case 'obsMediaEnded': return `OBS media ended${node.config.sourceName ? `: ${node.config.sourceName}` : ''}`;
                case 'obsReplaybufferSaved': return 'OBS replay buffer saved';
                default: return `${this.getNodeTitle(node)}`;
            }
        } else if (node.type === 'action') {
             switch (node.actionType) {
                case 'musicNowPlaying': return 'Read the selected music source';
                case 'blockMessage': return 'Block message (async continue)';
                case 'returnMessage': return 'Return message (async continue)';
                case 'continueAsync': return 'Fork to background';
                case 'modifyMessage': return `New: "${String(node.config.newMessage ?? '').substring(0,15)}${(node.config.newMessage || '').length > 15 ? '...' : ''}"`;
                case 'addPrefix': return `Prefix: "${String(node.config.prefix ?? '').substring(0,15)}${(node.config.prefix || '').length > 15 ? '...' : ''}"`;
                case 'addSuffix': return `Suffix: "${String(node.config.suffix ?? '').substring(0,15)}${(node.config.suffix || '').length > 15 ? '...' : ''}"`;
                case 'findReplace': return `Find: "${String(node.config.find ?? '').substring(0,10)}..." → "${String(node.config.replace ?? '').substring(0,10)}..."`;
                case 'removeText': 
                    switch(node.config.removeType) {
                        case 'removeFirst': return `Remove first ${node.config.count || 1} char(s)`;
                        case 'removeCommand': return 'Remove first word';
                        case 'removeUntil': return `Remove until "${String(node.config.untilText ?? '').substring(0,10)}..."`;
                        case 'removePrefix': return `Remove prefix "${String(node.config.prefix ?? '').substring(0,10)}..."`;
                        case 'trimWhitespace': return 'Trim whitespace';
                        default: return 'Remove text';
                    }
                case 'setProperty': {
                    const prop = node.config.property || 'nameColor';
                    const value = String(node.config.value || '');
                    const shortValue = value.length > 15 ? value.substring(0, 15) + '...' : value;
                    return `${prop} = ${shortValue}`;
                }
                case 'showAiEventOverlay': return `${node.config.profile || 'Choose an overlay'}${node.config.variation ? ': ' + node.config.variation : ''}`;
                case 'featureMessage': return 'Feature in dock/overlay';
                case 'muteSender': return 'Mute sender for ' + (node.config.duration ?? 600) + ' seconds';
                case 'banSender': return 'Ban the sender of this message';
                case 'platformBanUser': return (node.config.command || '!getout') + ' <username>';
                case 'pinMessage': {
                    const modeMap = { pin: 'Pin', unpin: 'Unpin', nextPinned: 'Show next pinned' };
                    const pinConfig = node.config || {};
                    return modeMap[pinConfig.mode] || modeMap.pin;
                }
                case 'sendMessage': {
                    const text = this.chatMessageSummary(node);
                    return text.length > 60 ? text.slice(0, 59) + '...' : text;
                }
                case 'relay': return `Relay to: ${node.config.destination || 'All'}`;
				case 'printThermal': {
					const text = String(node.config.text || '{username}');
					return `Print ${node.config.fontSize || 18}pt: "${text.substring(0, 18)}${text.length > 18 ? '...' : ''}"`;
				}
                case 'reflectionFilter': {
                    const policyMap = { 'block-all': 'Block All', 'allow-first': 'Allow First', 'allow-all': 'Allow All' };
                    const srcMode = node.config.sourceMode || 'none';
                    const srcList = (node.config.sourceTypes || '').toString();
                    const pol = policyMap[node.config.policy] || policyMap['block-all'];
                    if (srcMode === 'none') return `Reflections: ${pol}`;
                    return `Reflections: ${pol} (${srcMode}: ${srcList || '—'})`;
                }
                case 'showAiEventOverlay': return `AI overlay: ${node.config.profile || 'default'}`;
                case 'addPoints': return `Add: ${node.config.amount || 100} points`;
                case 'spendPoints': return `Spend: ${node.config.amount || 100} points`;
                case 'giveawayControl': return `Giveaway: ${node.config.giveawayId || 'default'}`;
                case 'delay': return `Delay: ${node.config.delayMs || 1000}ms`;
                case 'obsChangeScene': return `Scene: ${node.config.sceneName || 'Not set'}`;
                case 'obsToggleSource': {
                    const visibility = node.config.visible === false || node.config.visible === 'false' ? 'Hide' : node.config.visible === true || node.config.visible === 'true' ? 'Show' : 'Toggle';
                    const target = node.config.groupName ? ` in ${node.config.groupName}` : node.config.sceneName ? ` in ${node.config.sceneName}` : '';
                    return `${node.config.sourceName || 'Source'}${target}: ${visibility}`;
                }
                case 'obsSetText': {
                    const text = String(node.config.text || '');
                    return `${node.config.sourceName || 'Text source'}: "${text.substring(0, 18)}${text.length > 18 ? '...' : ''}"`;
                }
                case 'obsMediaControl': {
                    const operation = node.config.operation || 'restart';
                    return `${node.config.sourceName || 'Media source'}: ${operation}`;
                }
                case 'obsSetVolume': return `${node.config.sourceName || 'Audio source'}: ${node.config.volumeDb ?? 0} dB`;
                case 'obsRefreshBrowser': return `Refresh: ${node.config.sourceName || 'Browser source'}`;
                case 'obsSetSourceFilter': return `Filter: ${node.config.filterName || 'Not set'}`;
                case 'obsMuteSource': return `${node.config.sourceName || 'Source'}: ${node.config.muted === true ? 'Mute' : node.config.muted === false ? 'Unmute' : 'Toggle'}`;
                case 'obsStartRecording': return 'Start Recording';
                case 'obsStopRecording': return 'Stop Recording';
                case 'obsStartStreaming': return 'Start Streaming';
                case 'obsStopStreaming': return 'Stop Streaming';
                case 'obsReplayBufferControl': return `${node.config.operation === 'stop' ? 'Stop' : node.config.operation === 'toggle' ? 'Toggle' : 'Start'} Replay Buffer`;
                case 'obsReplayBuffer': return 'Save Replay Buffer';
                // Spotify actions
                case 'spotifySkip': return 'Skip to next track';
                case 'spotifyPrevious': return 'Go to previous track';
                case 'spotifyPause': return 'Pause playback';
                case 'spotifyResume': return 'Resume playback';
                case 'spotifyVolume': return `Volume: ${node.config.volume || 50}%`;
                case 'spotifyQueue': {
                    const query = String(node.config.query || '');
                    const useMsg = node.config.useMessageText;
                    if (useMsg) return 'Queue: (from chat message)';
                    if (!query) return 'Queue: Not configured';
                    return `Queue: ${query.substring(0,20)}${query.length > 20 ? '...' : ''}`;
                }
                case 'spotifyToggle': return 'Toggle play/pause';
                case 'spotifyNowPlaying': {
                    const format = String(node.config.format || '');
                    if (!format) return 'Announce current track';
                    return `Announce: "${format.substring(0,25)}${format.length > 25 ? '...' : ''}"`;
                }
                case 'spotifyShuffle': {
                    const state = node.config.state;
                    if (state === true || state === 'true') return 'Shuffle: Enable';
                    if (state === false || state === 'false') return 'Shuffle: Disable';
                    return 'Shuffle: Toggle';
                }
                case 'spotifyRepeat': {
                    const mode = node.config.mode || 'off';
                    if (mode === 'track') return 'Repeat: Track';
                    if (mode === 'context') return 'Repeat: Playlist';
                    return 'Repeat: Off';
                }
                // Media & Layer actions
                case 'playTenorGiphy': {
					if (node.config.sourceType === 'local' && node.config.localAssetName) {
						return `${node.config.localAssetName} (${node.config.duration ?? 10000}ms)`;
					}
                    const url = String(node.config.mediaUrl || '');
                    const duration = node.config.duration ?? 10000;
                    const shortUrl = url.length > 25 ? url.substring(0, 25) + '...' : url;
                    return `${shortUrl} (${duration}ms)`;
                }
				case 'playAudioClip':
					if (node.config.sourceType === 'local' && node.config.localAssetName) return node.config.localAssetName;
					if (node.config.audioChoices?.length > 1) return 'Random set (' + node.config.audioChoices.length + ')';
					if (window.SSNSoundLibrary && !node.config.uploadedMediaName) {
						const clip = window.SSNSoundLibrary.sounds.find(sound => sound.url === node.config.audioUrl);
						if (clip) return window.SSNSoundLibrary.soundName(clip);
					}
					return node.config.uploadedMediaName || node.config.audioUrl || 'No audio selected';
                case 'showAvatar': {
                    const duration = node.config.duration || 5000;
                    const pos = `${node.config.x ?? 5}%,${node.config.y ?? 5}%`;
                    return `Avatar at ${pos} (${duration}ms)`;
                }
                case 'showText': {
                    const text = String(node.config.text || '');
                    const shortText = text.length > 20 ? text.substring(0, 20) + '...' : text;
                    return `"${shortText}"`;
                }
                case 'clearLayer': {
                    const layer = node.config.layer || 'all';
                    if (layer === 'all') return 'Clear all layers';
                    return `Clear ${layer} layer`;
                }
                // TTS actions
                case 'ttsSpeak': {
                    if (Array.isArray(node.config.chatVoiceRules) && node.config.useChatVoiceRules !== false) return 'Chat voices by person or role';
                    if (node.config.useMessageText) return 'Speak: (chat message)';
                    const text = String(node.config.text || '');
                    if (!text) return 'Speak: Not configured';
                    return `Speak: "${text.substring(0,20)}${text.length > 20 ? '...' : ''}"`;
                }
                case 'ttsToggle': {
                    const mode = node.config.enabled;
                    if (mode === true || mode === 'true') return 'TTS: Enable';
                    if (mode === false || mode === 'false') return 'TTS: Disable';
                    return 'TTS: Toggle';
                }
                case 'ttsSkip': return 'Skip current TTS';
                case 'ttsClear': return 'Clear TTS queue';
                case 'ttsVolume': return `TTS Volume: ${node.config.volume ?? 100}%`;
                case 'rememberUser': return `Remember in: ${this.getUserMemoryNodeName(node.config.targetNodeId)}`;
                case 'forgetUser': return `Forget from: ${this.getUserMemoryNodeName(node.config.targetNodeId)}`;
                case 'clearUserMemory': return `Clear: ${this.getUserMemoryNodeName(node.config.targetNodeId)}`;
                case 'pickRandomUser': return `Pick from: ${this.getUserMemoryNodeName(node.config.targetNodeId)}${node.config.removeSelected ? ' (remove winner)' : ''}`;
                case 'resetStateNode': {
                    const target = this.currentFlow?.nodes?.find(candidate => candidate.id === node.config.targetNodeId && candidate.type === 'state');
                    return `Reset: ${target ? (target.config?.name || target.label || target.stateType) : 'Not linked'}`;
                }
                default: return `${this.getNodeTitle(node)}`;
            }
        } else if (node.type === 'logic') { // NEW
            switch (node.logicType) {
                case 'AND': return 'All inputs must be true.';
                case 'OR': return 'Any input can be true.';
                case 'NOT': return 'Inverts the input signal.';
                case 'RANDOM': return `${node.config?.probability ?? 50}% chance`;
                case 'CHECK_BAD_WORDS': return 'Bad words? → TRUE/FALSE';
                default: return 'Logic Gate';
            }
        } else if (node.type === 'state') {
            switch (node.stateType) {
                case 'GATE': return `${node.config?.name || 'Switch'}: ${node.config?.defaultState === 'BLOCK' ? 'OFF' : 'ON'}`;
                case 'QUEUE': return `Max: ${node.config?.maxSize || 10}, ${node.config?.overflowStrategy || 'DROP_OLDEST'}`;
                case 'SEMAPHORE': return `Max concurrent: ${node.config?.maxConcurrent || 1}`;
                case 'LATCH': return node.config?.autoResetMs > 0 ? `Auto-reset: ${node.config.autoResetMs/1000}s` : 'Manual reset';
                case 'THROTTLE': return `${node.config?.name || 'Limiter'}: ${node.config?.messagesPerSecond || 1} msg/s`;
                case 'SEQUENCER': return `Delay: ${(node.config?.sequenceDelayMs || 1000)/1000}s`;
                case 'COUNTER': {
                    const name = node.config?.name || 'Counter';
                    const target = node.config?.targetCount || 5;
                    return `${name}: Triggers at ${target}`;
                }
                case 'USER_MEMORY': {
                    const name = node.config?.name || 'User Memory';
                    const summary = this.eventFlowSystem && typeof this.eventFlowSystem.getUserMemorySummary === 'function'
                        ? this.eventFlowSystem.getUserMemorySummary(node.id, this.currentFlow)
                        : null;
                    const count = summary ? summary.count : 0;
                    const persistence = node.config?.persistence === 'persistent' ? 'Saved' : 'Session';
                    const resets = [];
                    if (node.config?.resetOnStreamStart) resets.push('stream start');
                    if (node.config?.resetOnStreamStop) resets.push('stream stop');
                    if (node.config?.resetAfterMs > 0) resets.push(Math.round(node.config.resetAfterMs / 1000) + 's idle');
                    const reset = resets.length ? 'Reset on ' + resets.join(' or ') : 'manual reset';
                    return `${name} • ${count} user${count === 1 ? '' : 's'} • ${persistence} • ${reset}`;
                }
                case 'USERPOOL': {
                    const name = node.config?.poolName || 'default';
                    const max = node.config?.maxUsers || 10;
                    return `${name}: ${max} users max`;
                }
                case 'ACCUMULATOR': {
                    const thresh = node.config?.threshold || 100;
                    const op = node.config?.operation || 'sum';
                    return `${op} until ${thresh}`;
                }
                default: return 'State Node';
            }
        }
        return '';
    }

    renderConnection(connection) {
        const canvas = document.getElementById('flow-canvas');
        if (!this.currentFlow || !this.currentFlow.nodes) return;
        const sourceNodeData = this.currentFlow.nodes.find(n => n.id === connection.from);
        const targetNodeData = this.currentFlow.nodes.find(n => n.id === connection.to);
        if (!sourceNodeData || !targetNodeData) return;

        const sourceNodeEl = document.querySelector(`.node[data-id="${connection.from}"]`);
        const targetNodeEl = document.querySelector(`.node[data-id="${connection.to}"]`);
        if (!sourceNodeEl || !targetNodeEl) return;

        const sourcePoint = sourceNodeEl.querySelector('.connection-point.output');
        const targetPoint = targetNodeEl.querySelector('.connection-point.input');
        if (!sourcePoint || !targetPoint) return;
        
        const canvasRect = canvas.getBoundingClientRect();
        const sourceRect = sourcePoint.getBoundingClientRect();
        const targetRect = targetPoint.getBoundingClientRect();

        const startX = (sourceRect.left + sourceRect.width / 2) - canvasRect.left + canvas.scrollLeft;
        const startY = (sourceRect.top + sourceRect.height / 2) - canvasRect.top + canvas.scrollTop;
        const endX = (targetRect.left + targetRect.width / 2) - canvasRect.left + canvas.scrollLeft;
        const endY = (targetRect.top + targetRect.height / 2) - canvasRect.top + canvas.scrollTop;
        
        // Check if this connection comes after a terminal action (message already consumed)
        const isPostTerminal = this.isPostTerminalConnection(connection);

        let svgEl = canvas.querySelector(`svg.connection[data-from="${connection.from}"][data-to="${connection.to}"]`);
        if (svgEl) svgEl.remove();

        svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svgEl.setAttribute('class', 'connection');
        svgEl.dataset.from = connection.from;
        svgEl.dataset.to = connection.to;
        svgEl.style.position = 'absolute';
        svgEl.style.left = '0'; svgEl.style.top = '0';
        svgEl.style.width = canvas.scrollWidth + 'px'; 
        svgEl.style.height = canvas.scrollHeight + 'px';
        svgEl.style.pointerEvents = 'none'; // Disable pointer events on the SVG container
        
        // Create a wider invisible path for easier clicking
        const clickPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const controlYOffset = Math.max(50, Math.abs(endY - startY) * 0.3);
        const pathData = `M ${startX},${startY} C ${startX},${startY + controlYOffset} ${endX},${endY - controlYOffset} ${endX},${endY}`;
        clickPath.setAttribute('d', pathData);
        clickPath.setAttribute('stroke', 'transparent');
        clickPath.setAttribute('stroke-width', '30'); // Wide invisible area for clicking
        clickPath.setAttribute('fill', 'none');
        clickPath.style.cursor = 'pointer';
        clickPath.style.pointerEvents = 'stroke'; // Only respond to clicks on the stroke
        
        // Visible path
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathData);
        // Use purple (#9b59b6) for post-terminal connections, green for normal
        path.setAttribute('stroke', isPostTerminal ? '#9b59b6' : 'var(--primary-color)');
        path.setAttribute('stroke-width', '3');
        path.setAttribute('fill', 'none');
        path.style.pointerEvents = 'none';
        
        // If post-terminal, add a dashed pattern to make it more distinctive
        if (isPostTerminal) {
            path.setAttribute('stroke-dasharray', '10,5');
        }
        
        // Add hover effect to clickPath
        clickPath.addEventListener('mouseenter', () => {
            path.setAttribute('stroke', 'var(--alert-color)');
            path.setAttribute('stroke-width', '4');
        });
        
        clickPath.addEventListener('mouseleave', () => {
            // Restore the appropriate color based on post-terminal status
            path.setAttribute('stroke', isPostTerminal ? '#9b59b6' : 'var(--primary-color)');
            path.setAttribute('stroke-width', '3');
        });
        
        // Add click handler to clickPath (not the entire SVG)
        clickPath.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm('Delete this connection?')) {
                this.deleteConnection(connection.from, connection.to);
            }
        });
        
        svgEl.appendChild(clickPath); // Add invisible click area first
        svgEl.appendChild(path); // Add visible path on top
        canvas.insertBefore(svgEl, canvas.firstChild);
    }

    renderStateReferences() {
        const canvas = document.getElementById('flow-canvas');
        if (!canvas || !this.currentFlow || !Array.isArray(this.currentFlow.nodes)) return;
        canvas.querySelectorAll('svg.state-reference').forEach(reference => reference.remove());

        this.currentFlow.nodes.forEach(node => {
            const targetNodeId = this.getUserMemoryReferenceTargetId(node);
            if (targetNodeId) this.renderStateReference(node.id, targetNodeId);
        });
    }

    initCustomCodeEditor() {
        const overlay = document.getElementById('custom-code-editor-overlay');
        const input = document.getElementById('custom-code-editor-input');
        const saveButton = document.getElementById('custom-code-editor-save');
        const cancelButton = document.getElementById('custom-code-editor-cancel');
        const closeButton = document.getElementById('custom-code-editor-close');
        if (!overlay || !input || !saveButton || !cancelButton || !closeButton) return;

        saveButton.addEventListener('click', () => this.saveCustomCodeEditor());
        cancelButton.addEventListener('click', () => this.requestCloseCustomCodeEditor());
        closeButton.addEventListener('click', () => this.requestCloseCustomCodeEditor());
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) this.requestCloseCustomCodeEditor();
        });
        overlay.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                this.requestCloseCustomCodeEditor();
                return;
            }
            if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === 's') {
                event.preventDefault();
                event.stopPropagation();
                this.saveCustomCodeEditor();
            }
        });
        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return;
            event.preventDefault();
            const start = input.selectionStart;
            const end = input.selectionEnd;
            input.setRangeText('\t', start, end, 'end');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        input.addEventListener('input', () => this.clearCustomCodeEditorStatus());
        window.addEventListener('beforeunload', (event) => {
            if (!this.hasUnsavedCustomCodeDraft()) return;
            event.preventDefault();
            event.returnValue = '';
        });
    }

    isCustomCodeNode(node) {
        return !!(node && (
            (node.type === 'trigger' && node.triggerType === 'customJs') ||
            (node.type === 'action' && node.actionType === 'customJs')
        ));
    }

    getDefaultCustomCode(node) {
        if (node && node.type === 'trigger') {
            return 'return (message.chatmessage || "").includes("test");';
        }
        return 'message.chatmessage += " (edited)";\nreturn { modified: true, message };';
    }

    getCustomCode(node) {
        if (node && node.config && Object.prototype.hasOwnProperty.call(node.config, 'code')) {
            if (node.config.code === null || node.config.code === undefined) return '';
            return String(node.config.code);
        }
        return this.getDefaultCustomCode(node);
    }

    openCustomCodeEditor(nodeId, opener) {
        const node = this.currentFlow && this.currentFlow.nodes
            ? this.currentFlow.nodes.find(candidate => candidate.id === nodeId)
            : null;
        if (!this.isCustomCodeNode(node)) {
            this.showNotification('The selected node is not a Custom Code node.', 'warning');
            return;
        }

        const overlay = document.getElementById('custom-code-editor-overlay');
        const input = document.getElementById('custom-code-editor-input');
        const title = document.getElementById('custom-code-editor-title');
        const context = document.getElementById('custom-code-editor-context');
        if (!overlay || !input || !title || !context) return;

        const code = this.getCustomCode(node);
        const kind = node.type === 'trigger' ? 'Trigger' : 'Action';
        title.textContent = `${kind} Custom JavaScript`;
        context.textContent = node.type === 'trigger'
            ? 'Available argument: message. Return true or false.'
            : 'Available arguments: message and result. Return an updated result object.';
        input.value = code;
        this.customCodeEditorState = {
            flow: this.currentFlow,
            nodeId: node.id,
            initialCode: code,
            opener: opener || document.activeElement
        };
        this.clearCustomCodeEditorStatus();
        overlay.style.display = 'flex';
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('custom-code-editor-open');
        setTimeout(() => {
            input.focus();
            input.setSelectionRange(0, 0);
        }, 0);
    }

    hasUnsavedCustomCodeDraft() {
        const input = document.getElementById('custom-code-editor-input');
        return !!(this.customCodeEditorState && input && input.value !== this.customCodeEditorState.initialCode);
    }

    requestCloseCustomCodeEditor() {
        if (!this.customCodeEditorState) return;
        if (this.hasUnsavedCustomCodeDraft() && !confirm('Discard unsaved code changes?')) return;
        this.closeCustomCodeEditor();
    }

    closeCustomCodeEditor() {
        const overlay = document.getElementById('custom-code-editor-overlay');
        const opener = this.customCodeEditorState && this.customCodeEditorState.opener;
        if (overlay) {
            overlay.style.display = 'none';
            overlay.setAttribute('aria-hidden', 'true');
        }
        document.body.classList.remove('custom-code-editor-open');
        this.customCodeEditorState = null;
        this.clearCustomCodeEditorStatus();
        if (opener && opener.isConnected && typeof opener.focus === 'function') {
            opener.focus();
        }
    }

    setCustomCodeEditorStatus(message, type) {
        const status = document.getElementById('custom-code-editor-status');
        if (!status) return;
        status.textContent = message || '';
        status.className = `custom-code-editor-status${type ? ` ${type}` : ''}`;
    }

    clearCustomCodeEditorStatus() {
        this.setCustomCodeEditorStatus('', '');
    }

    validateCustomCode(node, code) {
        if (!this.isCustomCodeNode(node)) {
            return { valid: false, message: 'The Custom Code node is no longer available.' };
        }
        if (!this.eventFlowSystem || !this.eventFlowSystem.customJsEvalSupported) {
            return { valid: true };
        }
        try {
            if (node.type === 'trigger') {
                new Function('message', code);
            } else {
                new Function('message', 'result', code);
            }
            return { valid: true };
        } catch (error) {
            return { valid: false, message: error && error.message ? error.message : String(error) };
        }
    }

    async saveCustomCodeEditor() {
        const state = this.customCodeEditorState;
        const input = document.getElementById('custom-code-editor-input');
        const saveButton = document.getElementById('custom-code-editor-save');
        if (!state || !input || !saveButton) return false;
        if (saveButton.disabled) return false;
        if (this.currentFlow !== state.flow) {
            this.setCustomCodeEditorStatus('The active flow changed. Close the editor and reopen this node.', 'error');
            return false;
        }

        const node = this.currentFlow.nodes.find(candidate => candidate.id === state.nodeId);
        if (!this.isCustomCodeNode(node)) {
            this.setCustomCodeEditorStatus('The Custom Code node is no longer available.', 'error');
            return false;
        }
        const code = input.value;
        const validation = this.validateCustomCode(node, code);
        if (!validation.valid) {
            this.setCustomCodeEditorStatus(`Syntax error: ${validation.message}`, 'error');
            input.focus();
            return false;
        }

        node.config = node.config || {};
        node.config.code = code;
        state.initialCode = code;
        this.markUnsavedChanges(true);
        this.renderNodeOnCanvas(node.id);
        const inlineInput = document.getElementById('prop-code');
        if (inlineInput) inlineInput.value = code;

        saveButton.disabled = true;
        this.setCustomCodeEditorStatus('Saving flow...', 'info');
        const saved = await this.saveCurrentFlow({ suppressErrorAlert: true });
        saveButton.disabled = false;
        if (!saved) {
            this.setCustomCodeEditorStatus('The flow could not be saved. Your code remains in the current unsaved flow.', 'error');
            return false;
        }

        this.closeCustomCodeEditor();
        return true;
    }

    renderStateReference(sourceNodeId, targetNodeId) {
        const canvas = document.getElementById('flow-canvas');
        if (!canvas) return;
        const sourceNodeEl = canvas.querySelector(`.node[data-id="${sourceNodeId}"]`);
        const targetNodeEl = canvas.querySelector(`.node[data-id="${targetNodeId}"]`);
        const sourcePoint = sourceNodeEl?.querySelector('.state-reference-point.source');
        const targetPoint = targetNodeEl?.querySelector('.state-reference-point.target');
        if (!sourcePoint || !targetPoint) return;

        const canvasRect = canvas.getBoundingClientRect();
        const sourceRect = sourcePoint.getBoundingClientRect();
        const targetRect = targetPoint.getBoundingClientRect();
        const startX = sourceRect.left + sourceRect.width / 2 - canvasRect.left + canvas.scrollLeft;
        const startY = sourceRect.top + sourceRect.height / 2 - canvasRect.top + canvas.scrollTop;
        const endX = targetRect.left + targetRect.width / 2 - canvasRect.left + canvas.scrollLeft;
        const endY = targetRect.top + targetRect.height / 2 - canvasRect.top + canvas.scrollTop;
        const controlOffset = Math.max(70, Math.abs(endX - startX) * 0.35);
        const direction = endX >= startX ? 1 : -1;
        const pathData = `M ${startX},${startY} C ${startX + controlOffset * direction},${startY} ${endX - controlOffset * direction},${endY} ${endX},${endY}`;

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'state-reference');
        svg.dataset.source = sourceNodeId;
        svg.dataset.target = targetNodeId;
        Object.assign(svg.style, {
            position: 'absolute',
            left: '0',
            top: '0',
            width: `${canvas.scrollWidth}px`,
            height: `${canvas.scrollHeight}px`,
            pointerEvents: 'none'
        });

        const clickPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        clickPath.setAttribute('d', pathData);
        clickPath.setAttribute('stroke', 'transparent');
        clickPath.setAttribute('stroke-width', '24');
        clickPath.setAttribute('fill', 'none');
        clickPath.style.cursor = 'pointer';
        clickPath.style.pointerEvents = 'stroke';

        const visiblePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        visiblePath.setAttribute('d', pathData);
        visiblePath.setAttribute('stroke', '#c084fc');
        visiblePath.setAttribute('stroke-width', '3');
        visiblePath.setAttribute('stroke-dasharray', '7,6');
        visiblePath.setAttribute('fill', 'none');
        visiblePath.style.pointerEvents = 'none';

        clickPath.addEventListener('mouseenter', () => {
            visiblePath.setAttribute('stroke', 'var(--alert-color)');
            visiblePath.setAttribute('stroke-width', '4');
        });
        clickPath.addEventListener('mouseleave', () => {
            visiblePath.setAttribute('stroke', '#c084fc');
            visiblePath.setAttribute('stroke-width', '3');
        });
        clickPath.addEventListener('click', event => {
            event.stopPropagation();
            if (confirm('Unlink this node from the User Memory?')) {
                this.deleteStateReference(sourceNodeId);
            }
        });

        svg.appendChild(clickPath);
        svg.appendChild(visiblePath);
        canvas.insertBefore(svg, canvas.firstChild);
    }

    deleteStateReference(sourceNodeId) {
        const sourceNode = this.currentFlow?.nodes?.find(node => node.id === sourceNodeId);
        if (!sourceNode || !sourceNode.config) return;
        sourceNode.config.targetNodeId = '';
        this.markUnsavedChanges(true);
        this.renderFlow();
        if (this.selectedNode === sourceNodeId) this.showNodeProperties(sourceNode);
    }

    highlightStateReferenceGroup(nodeId) {
        const canvas = document.getElementById('flow-canvas');
        if (!canvas || !this.currentFlow || !Array.isArray(this.currentFlow.nodes)) return;
        canvas.querySelectorAll('.node.state-related').forEach(node => node.classList.remove('state-related'));
        canvas.querySelectorAll('svg.state-reference.state-related').forEach(reference => reference.classList.remove('state-related'));
        if (!nodeId) return;

        const selected = this.currentFlow.nodes.find(node => node.id === nodeId);
        if (!selected) return;
        const memoryId = selected.type === 'state' && selected.stateType === 'USER_MEMORY'
            ? selected.id
            : this.getUserMemoryReferenceTargetId(selected);
        if (!memoryId) return;

        canvas.querySelector(`.node[data-id="${memoryId}"]`)?.classList.add('state-related');
        this.currentFlow.nodes.forEach(node => {
            if (this.getUserMemoryReferenceTargetId(node) !== memoryId) return;
            canvas.querySelector(`.node[data-id="${node.id}"]`)?.classList.add('state-related');
            canvas.querySelector(`svg.state-reference[data-source="${node.id}"][data-target="${memoryId}"]`)?.classList.add('state-related');
        });
    }

    handleNodeDragStart(e, nodeType, nodeSubtype) { // Added nodeType and nodeSubtype parameters
        e.dataTransfer.setData('text/plain', JSON.stringify({
            type: nodeType, // Use the passed nodeType
            subtype: nodeSubtype, // Use the passed nodeSubtype
            name: e.target.textContent.trim() 
        }));
        e.dataTransfer.effectAllowed = 'copy';
    }

    handleCanvasDrop(e) { // For dropping new nodes from palette
        e.preventDefault();
        const dataString = e.dataTransfer.getData('text/plain'); // Reverted to text/plain
        if (!dataString) return;
        try {
            const nodeInfo = JSON.parse(dataString);
            const canvas = document.getElementById('flow-canvas');
            const canvasRect = canvas.getBoundingClientRect();
            const x = e.clientX - canvasRect.left + canvas.scrollLeft;
            const y = e.clientY - canvasRect.top + canvas.scrollTop;
            this.createNode(nodeInfo.type, nodeInfo.subtype, x, y);
            // No need to markUnsavedChanges here, createNode does it.
        } catch (err) {
            console.error('Error dropping node:', err);
        }
    }
	
	runTestFlow(testMessage) {
        testMessage = Object.assign({}, testMessage, {meta:Object.assign({}, testMessage.meta || {}, {economyTest:true})});
		if (!this.currentFlow) {
			alert('No flow is currently active. Please create or select a flow to test.');
			return { success: false, message: 'No active flow' };
		}

		// Create a temporary copy of the flow for testing
        if (this.transfer && !document.getElementById('test-all-active-flows').checked && !this.transfer.canRun(true)) {
            return { success: false, message: 'Test cancelled' };
        }
		const testFlow = JSON.parse(JSON.stringify(this.currentFlow));
		
		// Ensure it's active for testing
		testFlow.active = true;
		// A saved disabled flow must not cancel its own preview or share execution state.
		if (!this.previewFlowId) this.previewFlowId = 'preview_' + Date.now() + '_' + Math.random().toString(36).slice(2);
		this.eventFlowSystem.cancelFlowExecutions(this.previewFlowId);
		testFlow.id = this.previewFlowId;
		
		let testResult = { success: false, message: 'Test not run' };
		
		// Determine if we should test just this flow or all flows
		const testAllActiveFlows = document.getElementById('test-all-active-flows').checked;
		
		if (testAllActiveFlows) {
			// Test against all active flows in the system
			this.eventFlowSystem.processMessage(testMessage)
				.then(result => {
					testResult = {
						success: true,
						message: result ? 'Message was processed successfully' : 'Message was blocked',
						result: result
					};
					this.displayTestResults(testResult, testMessage);
				})
				.catch(error => {
					testResult = {
						success: false,
						message: 'Error testing flows: ' + error.message,
						error: error
					};
					this.displayTestResults(testResult, testMessage);
				});
		} else {
			// Test the flow directly - evaluateFlow takes the flow as a parameter
			// and doesn't need this.flows to be modified
			this.eventFlowSystem.evaluateFlow(testFlow, testMessage)
				.then(result => {
					testResult = {
						success: true,
						message: result.blocked ? 'Message was blocked by this flow' :
								 result.modified ? 'Message was modified by this flow' :
								 'Flow triggered but no actions affected the message',
						result: result
					};
					this.displayTestResults(testResult, testMessage);
				})
				.catch(error => {
					testResult = {
						success: false,
						message: 'Error testing flow: ' + error.message,
						error: error
					};
					this.displayTestResults(testResult, testMessage);
				});
		}
		
		return testResult;
	}

	parseTestDonationAmount(rawValue, fallback) {
		const raw = String(rawValue || '').replace(/,/g, '');
		const match = raw.match(/[+-]?(?:\d+\.?\d*|\.\d+)/);
		if (!match) return fallback;
		const parsed = parseFloat(match[0]);
		return isFinite(parsed) && parsed > 0 ? parsed : fallback;
	}

	buildTestDonationPayload(source, rawValue) {
		const platform = String(source || '').toLowerCase();

		if (platform === 'twitch') {
			const bits = Math.max(1, Math.round(this.parseTestDonationAmount(rawValue, 100)));
			return { hasDonation: bits + ' bits' };
		}

		if (platform === 'facebook') {
			const stars = Math.max(1, Math.round(this.parseTestDonationAmount(rawValue, 100)));
			return {
				hasDonation: stars + ' Stars',
				donoValue: stars / 100
			};
		}

		if (platform === 'kick') {
			const kicks = Math.max(1, Math.round(this.parseTestDonationAmount(rawValue, 10)));
			return { hasDonation: kicks + (kicks === 1 ? ' KICK' : ' KICKs') };
		}

		if (platform === 'tiktok') {
			const coins = Math.max(1, Math.round(this.parseTestDonationAmount(rawValue, 100)));
			return { hasDonation: coins + ' coins' };
		}

		const amount = this.parseTestDonationAmount(rawValue, 10);
		const payload = {
			hasDonation: '$' + amount.toFixed(2) + ' CAD'
		};

		if (platform === 'youtube' || platform === 'youtubeshorts') {
			payload.event = 'superchat';
			delete payload.donoValue;
		}

		return payload;
	}

	initTestPanel() {
		const testOverlay = document.getElementById('test-overlay');
		const testPanel = document.getElementById('test-panel');
		const openTestBtn = document.getElementById('open-test-panel');
		const closeTestBtn = document.getElementById('close-test-btn');
		const runTestBtn = document.getElementById('run-test-btn');
		const donationCheckbox = document.getElementById('test-donation');
		const donationAmountField = document.getElementById('donation-amount');
		const firstTimeCheckbox = document.getElementById('test-firsttime');
		const lastActivityToggle = document.getElementById('test-lastactivity');
		const lastActivityControls = document.getElementById('lastactivity-controls');
		const lastActivityValue = document.getElementById('test-lastactivity-value');
		const lastActivityUnit = document.getElementById('test-lastactivity-unit');
		const testSource = document.getElementById('test-source');
		const teamLevelGroup = document.getElementById('test-team-level-group');
		const teamLevelInput = document.getElementById('test-team-level');
		if (testSource && teamLevelGroup) {
			const updateTeamLevelVisibility = () => {
				teamLevelGroup.style.display = testSource.value === 'tiktok' ? '' : 'none';
			};
			testSource.addEventListener('change', updateTeamLevelVisibility);
			updateTeamLevelVisibility();
		}

		// Show/hide donation amount field based on checkbox
		donationCheckbox.addEventListener('change', function() {
			donationAmountField.style.display = this.checked ? 'block' : 'none';
		});

		// Toggle last-activity inputs
		if (lastActivityToggle) {
			lastActivityToggle.addEventListener('change', function() {
				if (lastActivityControls) {
					lastActivityControls.style.display = this.checked ? 'block' : 'none';
				}
			});
		}

		// Open test panel
		openTestBtn.addEventListener('click', function() {
			testOverlay.style.display = 'block';
			testPanel.style.display = 'flex';
		});
		openTestBtn.addEventListener('click', () => {
			this.prefillTestEventFromCurrentFlow();
		});

		// Close test panel
		closeTestBtn.addEventListener('click', function() {
			testOverlay.style.display = 'none';
			testPanel.style.display = 'none';
		});

		// Click outside to close
		testOverlay.addEventListener('click', function() {
			testOverlay.style.display = 'none';
			testPanel.style.display = 'none';
		});

		// Run test
		runTestBtn.addEventListener('click', () => {
			// Show warning if flow has unsaved changes
			document.getElementById('unsaved-flow-warning').style.display = 
				this.unsavedChanges ? 'block' : 'none';
			
			// Create test message from form inputs
			const isDonation = document.getElementById('test-donation').checked;
			const source = document.getElementById('test-source').value;
			const donationPayload = isDonation ? this.buildTestDonationPayload(source, document.getElementById('test-donation-amount').value) : {};
			const testMessage = {
				type: source,
				chatname: document.getElementById('test-username').value,
				userid: document.getElementById('test-username').value.toLowerCase(),
				chatmessage: document.getElementById('test-message').value,
				mod: document.getElementById('test-mod').checked,
				vip: document.getElementById('test-vip').checked,
				admin: document.getElementById('test-admin').checked,
				// Add other required properties
				timestamp: Date.now(),
			};
			Object.assign(testMessage, donationPayload);
			if (source === 'tiktok' && teamLevelInput && teamLevelInput.value.trim() !== '') {
				const level = Number(teamLevelInput.value);
				if (!teamLevelInput.reportValidity() || !Number.isSafeInteger(level) || level < 0) return;
				testMessage.meta = { teamMemberLevel: level };
			}

			const eventType = document.getElementById('test-event')?.value || document.getElementById('test-event-custom')?.value?.trim() || '';
			if (eventType) {
				testMessage.event = eventType;
			} else if (donationPayload.event) {
				testMessage.event = donationPayload.event;
			}

			// Apply first-time chatter flag
			if (firstTimeCheckbox?.checked) {
				testMessage.firsttime = true;
			}

			// Apply last-activity timestamp if requested
			if (lastActivityToggle?.checked) {
				const amount = Math.max(0, parseFloat(lastActivityValue?.value) || 0);
				const unit = lastActivityUnit?.value || 'minutes';
				const unitMap = { minutes: 60 * 1000, hours: 60 * 60 * 1000, days: 24 * 60 * 60 * 1000 };
				const windowMs = unitMap[unit] || unitMap.minutes;
				const ts = Math.max(0, Date.now() - (amount * windowMs));
				testMessage.lastactivity = ts;
				testMessage.lastActivity = ts; // support either casing
			}
			
			// Run the test
			this.runTestFlow(testMessage);
		});
	}

	prefillTestEventFromCurrentFlow() {
		const eventSelect = document.getElementById('test-event');
		const customEventInput = document.getElementById('test-event-custom');
		if (!eventSelect || eventSelect.value || customEventInput?.value || !this.currentFlow?.nodes) return;

		const eventTrigger = this.currentFlow.nodes.find(node => node.type === 'trigger' && [
			'eventNewFollower',
			'eventNewSubscriber',
			'eventResub',
			'eventGiftSub',
			'eventDonation',
			'eventRaid',
			'eventCheer',
			'eventType',
			'eventOther',
			'eventCustom'
		].includes(node.triggerType));

		if (!eventTrigger) return;

		const triggerToEvent = {
			eventNewFollower: 'new_follower',
			eventNewSubscriber: 'new_subscriber',
			eventResub: 'resub',
			eventGiftSub: 'subscription_gift',
			eventDonation: 'superchat',
			eventRaid: 'raid',
			eventCheer: 'cheer'
		};

		const eventValue = triggerToEvent[eventTrigger.triggerType] || eventTrigger.config?.eventType || '';
		if (!eventValue) return;

		const knownOption = Array.from(eventSelect.options).some(option => option.value === eventValue);
		if (knownOption) {
			eventSelect.value = eventValue;
		} else if (customEventInput) {
			customEventInput.value = eventValue;
		}
	}

	displayTestResults(testResult, originalMessage = {}) {
		const resultsEl = document.getElementById('test-results');
		if (!resultsEl) return;

		let html = `<h4>Test Results</h4>`;

		if (!testResult.success) {
			html += `<p class="test-error">${this.escapeHtml(testResult.message)}</p>`;
		} else {
			const result = testResult.result;

			if (result === null) {
				html += `<p class="test-blocked">Message was BLOCKED by a flow.</p>`;
			} else if (result.blocked) {
				html += `<p class="test-blocked">Message was BLOCKED by this flow.</p>`;
			} else if (result.modified) {
				html += `
					<p class="test-modified">Message was MODIFIED.</p>
					<div class="test-result-detail">
						<strong>New Message:</strong> ${this.escapeHtml(result.message.chatmessage || '')}
					</div>
				`;

				// Show any properties that were modified
				const originalKeys = Object.keys(originalMessage || {});
				const modifiedKeys = Object.keys(result.message || {}).filter(key =>
					!originalKeys.includes(key) || result.message[key] !== originalMessage[key]
				);

				if (modifiedKeys.length > 0) {
					html += `<div class="test-result-detail"><strong>Modified Properties:</strong><ul>`;
					modifiedKeys.forEach(key => {
						html += `<li>${this.escapeHtml(key)}: ${this.escapeHtml(JSON.stringify(result.message[key]))}</li>`;
					});
					html += `</ul></div>`;
				}
			} else {
				html += `<p class="test-passed">Flow was triggered but did not modify or block the message.</p>`;
			}
		}

		resultsEl.innerHTML = html;
	}

    buildNode(type, subtype, x, y) {
        const id = `node_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const node = { id, type, x: Math.round(x), y: Math.round(y), config: {} };

        if (type === 'trigger') {
            node.triggerType = subtype;
            switch (subtype) { /* Populate default configs */ 
                case 'anyMessage': node.config = {}; break;
                case 'messageContains': node.config = { text: 'keyword' }; break;
                case 'messageStartsWith': node.config = { text: '!' }; break;
                case 'messageEndsWith': node.config = { text: '?' }; break;
                case 'messageEquals': node.config = { text: 'hello' }; break;
                case 'messageRegex': node.config = { pattern: 'pattern', flags: 'i' }; break;
                case 'messageLength': node.config = { comparison: 'gt', length: 100 }; break;
                case 'wordCount': node.config = { comparison: 'gt', count: 5 }; break;
                case 'containsEmoji': node.config = {}; break;
                case 'containsLink': node.config = {}; break;
                case 'fromSource': node.config = { source: '*' }; break;
                case 'fromChannelName': node.config = { channelName: '' }; break;
                case 'fromUser': node.config = { username: 'user' }; break;
                case 'userRole': node.config = { role: 'mod' }; break;
                case 'userInGroup': node.config = { group: '' }; break;
                case 'userMemoryContains': node.config = { targetNodeId: '' }; break;
                case 'hasDonation': node.config = {}; break;
                case 'channelPointRedemption': node.config = { rewardName: '' }; break;
                case 'eventType': node.config = { eventType: 'reward' }; break;
                // New dedicated event triggers
                case 'eventNewFollower': node.config = { sources: [] }; break;
                case 'eventNewSubscriber': node.config = { sources: [] }; break;
                case 'eventResub': node.config = { sources: [] }; break;
                case 'eventGiftSub': node.config = { sources: [] }; break;
                case 'eventDonation': node.config = { sources: [], minAmount: 0 }; break;
                case 'eventRaid': node.config = { sources: [], minViewers: 0 }; break;
                case 'eventCheer': node.config = { sources: [], minBits: 0 }; break;
                case 'eventOther': node.config = { eventType: '' }; break;
                case 'apiTrigger': node.config = { trigger: '' }; break;
                case 'restream': node.config = { event: 'restream.delayWarning', destination: '' }; break;
                case 'eventCustom': node.config = { eventType: '', customCondition: '' }; break;
                case 'obsStreamStarted': node.config = {}; break;
                case 'obsStreamStopped': node.config = {}; break;
                case 'obsRecordingStarted': node.config = {}; break;
                case 'obsRecordingStopped': node.config = {}; break;
                case 'obsSceneChanged': node.config = {}; break;
                case 'obsMediaEnded': node.config = { sourceName: '' }; break;
                case 'obsReplaybufferSaved': node.config = {}; break;
                case 'compareProperty': node.config = { property: 'donoValue', operator: 'gt', value: 0 }; break;
                case 'randomChance': node.config = { probability: 0.1, cooldownMs: 0, maxPerMinute: 0, requireMessage: true }; break;
                case 'voicePhrase': node.config = { phrase: 'ninja celebration', cooldown: 5 }; break;
                case 'timeInterval': node.config = { interval: 60 }; break;
                case 'timeOfDay': node.config = { times: ['12:00'] }; break;
                case 'midiNoteOn': node.config = { deviceId: '', note: '', channel: 1 }; break;
                case 'midiNoteOff': node.config = { deviceId: '', note: '', channel: 1 }; break;
                case 'midiCC': node.config = { deviceId: '', controller: '', channel: 1 }; break;
                case 'messageProperties': node.config = { requiredProperties: [], forbiddenProperties: [], requireAll: true, lastActivityFilter: { enabled: false, mode: 'within', amount: 10, unit: 'minutes' } }; break;
                case 'customJs': node.config = { code: 'return (message.chatmessage || "").includes("test");' }; break;
            }
        } else if (type === 'action') {
            node.actionType = subtype;
            switch (subtype) { /* Populate default configs */
                case 'blockMessage':
					node.config = {}; break;
                case 'returnMessage':
					node.config = {}; break;
                case 'continueAsync':
					node.config = {}; break;
                case 'modifyMessage':
					node.config = { newMessage: 'modified text' }; break;
                case 'addPrefix':
					node.config = { prefix: '[{source}] ' }; break;
                case 'addSuffix':
					node.config = { suffix: ' - sent via Social Stream Ninja' }; break;
                case 'findReplace':
					node.config = { find: 'bad', replace: 'good', caseSensitive: false }; break;
                case 'removeText':
					node.config = { removeType: 'removeCommand' }; break;
                case 'setProperty':
					node.config = { property: 'nameColor', value: '#FF0000' }; break;
                case 'showAiEventOverlay':
                    node.config = { profile: 'default' }; break;
                case 'featureMessage':
                    node.config = {}; break;
                case 'pinMessage':
                    node.config = { mode: 'pin', messageId: '{id}', target: '' }; break;
                case 'muteSender':
                    node.config = { duration: 600 }; break;
                case 'banSender':
                    node.config = {}; break;
                case 'platformBanUser':
                    node.config = { command: '!getout' }; break;
                case 'sendMessage':
					node.config = { destination: 'reply', template: 'Thank you {username}!', timeout: 0, sanitizeMode: 'safe' }; break;
                case 'relay':
					node.config = { destination: '', template: '[{source}] {username}: {message}', timeout: 0 }; break;
                case 'webhook':
					node.config = { url: 'https://example.com/hook', method: 'POST', body: '{}', includeMessage: true, syncMode: false, blockOnFailure: false }; break;
				case 'printThermal':
					node.config = { text: '{username}\n{donation}', fontSize: 18, fontFamily: 'monospace', fontWeight: 'bold', textAlign: 'center', lineHeight: 1.15, copies: 1, printerName: '', labelHeight: 0 }; break;
                case 'addPoints':
					node.config = { amount: 100 }; break;
                case 'spendPoints':
					node.config = { amount: 100 }; break;
                case 'spotifyVolume':
                    node.config = { volume: 50 }; break;
                case 'ttsVolume':
                    node.config = { volume: 100 }; break;
                case 'giveawayControl':
                    node.config = { command:'entergiveaway', giveawayId:'default', count:1, side:'' }; break;
                case 'customJs':
					node.config = { code: 'message.chatmessage += " (edited)";\nreturn { modified: true, message };' }; break;
				case 'playTenorGiphy':
					node.config = { mediaUrl: 'https://giphy.com/embed/X9izlczKyCpmCSZu0l', mediaType: 'iframe', duration: 10000, width: 100, height: 100, x: 0, y: 0, randomX: false, randomY: false, useLayer: false, clearFirst: true };
					break;
				case 'showAvatar':
					node.config = { avatarUrl: '', width: 15, height: 15, x: 5, y: 5, randomX: false, randomY: false, borderRadius: 50, borderWidth: 3, borderColor: '#ffffff', shadow: true, duration: 5000, clearFirst: false };
					break;
				case 'showText':
					node.config = { text: 'Hello {username}!', x: 50, y: 50, width: 80, fontSize: 48, fontFamily: 'Arial', fontWeight: 'bold', textAlign: 'center', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.5)', padding: 20, borderRadius: 10, outlineWidth: 2, outlineColor: '#000000', animation: 'fadeIn', animationDuration: 500, duration: 5000, clearFirst: false };
					break;
				case 'commerceControl':
                    node.config = { command: 'show', url: '', seconds: 0 }; break;
				case 'clearLayer':
					node.config = { layer: 'all' };
					break;
				case 'triggerOBSScene':
					node.config = { sceneName: 'Your Scene Name' };
					break;
				case 'playAudioClip':
					node.config = { audioUrl: './audio/chime.wav', volume: 0.35, audioPlayback: 'queue', audioCooldown: 0 };
					break;
				case 'delay':
					node.config = { delayMs: 1000 };
					break;
				case 'obsChangeScene':
					node.config = { sceneName: 'Scene 1' };
					break;
				case 'obsToggleSource':
					node.config = { sourceName: 'Source 1', sceneName: '', groupName: '', visible: 'toggle' };
					break;
				case 'obsSetText':
					node.config = { sourceName: 'Text (GDI+)', text: '{username}: {message}' };
					break;
				case 'obsMediaControl':
					node.config = { sourceName: 'Media Source', operation: 'restart' };
					break;
				case 'obsSetVolume':
					node.config = { sourceName: 'Audio Source', volumeDb: 0 };
					break;
				case 'obsRefreshBrowser':
					node.config = { sourceName: 'Browser Source' };
					break;
				case 'obsSetSourceFilter':
					node.config = { sourceName: 'Source 1', filterName: 'Filter 1', enabled: 'toggle' };
					break;
				case 'obsMuteSource':
					node.config = { sourceName: 'Audio Source', muted: 'toggle' };
					break;
				case 'obsStartRecording':
					node.config = {};
					break;
				case 'obsStopRecording':
					node.config = {};
					break;
				case 'obsStartStreaming':
					node.config = {};
					break;
				case 'obsStopStreaming':
					node.config = {};
					break;
				case 'obsReplayBufferControl':
					node.config = { operation: 'start' };
					break;
				case 'obsReplayBuffer':
					node.config = {};
					break;
				case 'midiSendNote':
					node.config = { deviceId: '', note: 'C4', velocity: 127, duration: 100, channel: 1 };
					break;
				case 'midiSendCC':
					node.config = { deviceId: '', controller: 1, value: 64, channel: 1 };
					break;
				case 'setGateState':
					node.config = { targetNodeId: '', state: 'ALLOW' };
					break;
				case 'resetStateNode':
					node.config = { targetNodeId: '' };
					break;
				case 'setCounter':
					node.config = { targetNodeId: '', value: 0 };
					break;
				case 'incrementCounter':
					node.config = { targetNodeId: '', delta: 1 };
					break;
				case 'checkCounter':
					node.config = { targetNodeId: '' };
					break;
				case 'rememberUser':
					node.config = { targetNodeId: '', reason: '' };
					break;
				case 'forgetUser':
					node.config = { targetNodeId: '' };
					break;
				case 'clearUserMemory':
					node.config = { targetNodeId: '' };
					break;
				case 'pickRandomUser':
					node.config = { targetNodeId: '', removeSelected: false };
					break;
            }
        } else if (type === 'logic') { // NEW
            node.logicType = subtype; // subtype will be 'AND', 'OR', 'NOT', 'RANDOM'
            // Add default configs for configurable logic gates
            switch (subtype) {
                case 'RANDOM':
                    node.config = { probability: 50 }; // 50% chance by default
                    break;
                default:
                    node.config = {};
                    break;
            }
        } else if (type === 'state') {
            node.stateType = subtype;
            switch (subtype) {
                case 'GATE':
                    node.config = { name: 'Gate 1', defaultState: 'ALLOW', autoResetMs: 0 };
                    break;
                case 'QUEUE':
                    node.config = { name: 'Queue 1', maxSize: 10, overflowStrategy: 'DROP_OLDEST', processingDelayMs: 1000, ttlMs: 60000, autoDequeue: true };
                    break;
                case 'SEMAPHORE':
                    node.config = { maxConcurrent: 1, timeoutMs: 30000, queueOverflow: false };
                    break;
                case 'LATCH':
                    node.config = { autoResetMs: 0, resetOnFlow: false };
                    break;
                case 'THROTTLE':
                    node.config = { messagesPerSecond: 1, burstSize: 1, dropStrategy: 'DROP_NEWEST' };
                    break;
                case 'SEQUENCER':
                    node.config = { sequenceDelayMs: 1000, resetOnTimeout: true, timeoutMs: 60000 };
                    break;
                case 'COUNTER':
                    node.config = { name: 'Counter 1', initialCount: 0, targetCount: 5, resetOnTarget: true, mode: 'INCREMENT' };
                    break;
                case 'USER_MEMORY':
                    node.config = { name: 'User Memory 1', persistence: 'session', resetAfterMs: 0, resetOnStreamStart: false, resetOnStreamStop: false };
                    break;
                case 'USERPOOL':
                    node.config = { poolName: 'default', maxUsers: 10, requireEntry: true, entryKeyword: '!enter', resetOnFull: false, resetAfterMs: 0, allowReentry: false, scope: 'global' };
                    break;
                case 'ACCUMULATOR':
                    node.config = { accumulatorName: 'default', threshold: 100, propertyName: 'amount', operation: 'sum', triggerMode: 'gte', autoReset: false, scope: 'global', resetAfterMs: 0 };
                    break;
                default:
                    node.config = {};
            }
        }
        return node;
    }

    createNode(type, subtype, x, y) {
        const node = this.buildNode(type, subtype, x, y);
        const id = node.id;
        this.currentFlow.nodes.push(node);
        this.renderNode(node);
        this.selectNode(id);
        this.markUnsavedChanges(true);
    }

    deleteNode(nodeId) {
        if (!this.currentFlow) return;
        const nodeToDelete = this.currentFlow.nodes.find(node => node.id === nodeId);
        if (nodeToDelete && nodeToDelete.type === 'state' && nodeToDelete.stateType === 'USER_MEMORY') {
            const linkedNodes = this.currentFlow.nodes.filter(node => node.config?.targetNodeId === nodeId);
            if (linkedNodes.length && !confirm(`This User Memory is linked to ${linkedNodes.length} other node${linkedNodes.length === 1 ? '' : 's'}. Delete it and unlink them?`)) {
                return;
            }
            linkedNodes.forEach(node => {
                node.config.targetNodeId = '';
            });
        }
        this.currentFlow.nodes = this.currentFlow.nodes.filter(node => node.id !== nodeId);
        this.currentFlow.connections = this.currentFlow.connections.filter(
            conn => conn.from !== nodeId && conn.to !== nodeId
        );
        this.markUnsavedChanges(true);
        this.renderFlow();
        if (this.selectedNode === nodeId) {
            this.selectNode(null);
        }
    }

    deleteConnection(fromNodeId, toNodeId) {
        if (!this.currentFlow) return;
        this.currentFlow.connections = this.currentFlow.connections.filter(
            conn => !(conn.from === fromNodeId && conn.to === toNodeId)
        );
        this.markUnsavedChanges(true);
        this.renderFlow();
    }

    startStateReference(nodeId, event) {
        if (!this.currentFlow) return;
        this.draggedStateReference = { source: nodeId, tempLine: null };
        const canvas = document.getElementById('flow-canvas');
        const sourceRect = event.target.getBoundingClientRect();
        this.draggedStateReference.tempLine = this.createTemporaryStateReferenceLine(
            canvas,
            sourceRect.left + sourceRect.width / 2,
            sourceRect.top + sourceRect.height / 2,
            event.clientX,
            event.clientY
        );
        document.addEventListener('mousemove', this.handleStateReferenceDragMove);
        document.addEventListener('mouseup', this.handleStateReferenceDragEnd);
        event.stopPropagation();
    }

    createTemporaryStateReferenceLine(canvas, x1, y1, x2, y2) {
        let svg = canvas.querySelector('svg.temp-state-reference');
        if (!svg) {
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'temp-state-reference');
            Object.assign(svg.style, {
                position: 'absolute',
                left: '0',
                top: '0',
                width: `${canvas.scrollWidth}px`,
                height: `${canvas.scrollHeight}px`,
                pointerEvents: 'none',
                zIndex: '100'
            });
            canvas.appendChild(svg);
        }

        const canvasRect = canvas.getBoundingClientRect();
        const startX = x1 - canvasRect.left + canvas.scrollLeft;
        const startY = y1 - canvasRect.top + canvas.scrollTop;
        const endX = x2 - canvasRect.left + canvas.scrollLeft;
        const endY = y2 - canvasRect.top + canvas.scrollTop;
        const controlOffset = Math.max(60, Math.abs(endX - startX) * 0.35);
        const direction = endX >= startX ? 1 : -1;
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${startX},${startY} C ${startX + controlOffset * direction},${startY} ${endX - controlOffset * direction},${endY} ${endX},${endY}`);
        path.setAttribute('stroke', '#c084fc');
        path.setAttribute('stroke-width', '3');
        path.setAttribute('stroke-dasharray', '7,6');
        path.setAttribute('fill', 'none');
        svg.innerHTML = '';
        svg.appendChild(path);
        return svg;
    }

    handleStateReferenceDragMove = event => {
        if (!this.draggedStateReference) return;
        const canvas = document.getElementById('flow-canvas');
        const sourcePoint = canvas.querySelector(`.node[data-id="${this.draggedStateReference.source}"] .state-reference-point.source`);
        if (!sourcePoint) return;
        const sourceRect = sourcePoint.getBoundingClientRect();
        this.createTemporaryStateReferenceLine(
            canvas,
            sourceRect.left + sourceRect.width / 2,
            sourceRect.top + sourceRect.height / 2,
            event.clientX,
            event.clientY
        );
    };

    handleStateReferenceDragEnd = event => {
        document.removeEventListener('mousemove', this.handleStateReferenceDragMove);
        document.removeEventListener('mouseup', this.handleStateReferenceDragEnd);
        if (!this.draggedStateReference) return;
        if (this.draggedStateReference.tempLine) this.draggedStateReference.tempLine.remove();

        const targetElement = document.elementFromPoint(event.clientX, event.clientY);
        if (targetElement && targetElement.classList.contains('state-reference-point') && targetElement.dataset.stateReferenceType === 'target') {
            const targetNodeElement = targetElement.closest('.node');
            const sourceNode = this.currentFlow.nodes.find(node => node.id === this.draggedStateReference.source);
            const targetNode = targetNodeElement && this.currentFlow.nodes.find(node => node.id === targetNodeElement.dataset.id);
            if (sourceNode && targetNode && targetNode.type === 'state' && targetNode.stateType === 'USER_MEMORY') {
                sourceNode.config = sourceNode.config || {};
                sourceNode.config.targetNodeId = targetNode.id;
                this.markUnsavedChanges(true);
                this.renderFlow();
                if (this.selectedNode === sourceNode.id) this.showNodeProperties(sourceNode);
            }
        }
        this.draggedStateReference = null;
    };

    startConnection(nodeId, connPointType, event) {
        if (!this.currentFlow || connPointType !== 'output') return; // Only drag from output

        this.draggedConnection = { from: nodeId, tempLine: null };
        const canvas = document.getElementById('flow-canvas');
        
        const sourcePointEl = event.target; // The output connection point element
        const sourceRect = sourcePointEl.getBoundingClientRect();
        const canvasRect = canvas.getBoundingClientRect();

        const initialX = sourceRect.left + sourceRect.width / 2; 
        const initialY = sourceRect.top + sourceRect.height / 2;

        this.draggedConnection.tempLine = this.createTemporaryLine(canvas, initialX, initialY, event.clientX, event.clientY);

        document.addEventListener('mousemove', this.handleConnectionDragMove);
        document.addEventListener('mouseup', this.handleConnectionDragEnd);
        event.stopPropagation();
    }
    
    createTemporaryLine(canvas, x1, y1, x2, y2) {
        let svg = canvas.querySelector('svg.temp-connection');
        if (!svg) {
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'temp-connection');
            Object.assign(svg.style, { position: 'absolute', left: '0px', top: '0px', width: canvas.scrollWidth + 'px', height: canvas.scrollHeight + 'px', pointerEvents: 'none', zIndex: '100'});
            canvas.appendChild(svg);
        }
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const canvasRect = canvas.getBoundingClientRect();
        const relativeX1 = x1 - canvasRect.left + canvas.scrollLeft;
        const relativeY1 = y1 - canvasRect.top + canvas.scrollTop;
        const relativeX2 = x2 - canvasRect.left + canvas.scrollLeft;
        const relativeY2 = y2 - canvasRect.top + canvas.scrollTop;
        const controlYOffset = Math.max(30, Math.abs(relativeY2 - relativeY1) * 0.3);
        path.setAttribute('d', `M ${relativeX1},${relativeY1} C ${relativeX1},${relativeY1 + controlYOffset} ${relativeX2},${relativeY2 - controlYOffset} ${relativeX2},${relativeY2}`);
        Object.assign(path, { stroke: 'var(--secondary-color)', 'stroke-width': '2', fill: 'none', 'stroke-dasharray': '5,5' });
        svg.innerHTML = ''; 
        svg.appendChild(path);
        return svg;
    }

    handleConnectionDragMove = (e) => {
        if (!this.draggedConnection || !this.draggedConnection.tempLine) return;
        const canvas = document.getElementById('flow-canvas');
        const sourceNodeEl = document.querySelector(`.node[data-id="${this.draggedConnection.from}"] .connection-point.output`);
        if(!sourceNodeEl) return;
        const sourceRect = sourceNodeEl.getBoundingClientRect();
        const startX = sourceRect.left + sourceRect.width / 2;
        const startY = sourceRect.top + sourceRect.height / 2;
        this.createTemporaryLine(canvas, startX, startY, e.clientX, e.clientY);
    };

    handleConnectionDragEnd = (e) => {
        document.removeEventListener('mousemove', this.handleConnectionDragMove);
        document.removeEventListener('mouseup', this.handleConnectionDragEnd);
        if (this.draggedConnection && this.draggedConnection.tempLine) {
            this.draggedConnection.tempLine.remove();
        }

        const targetElement = document.elementFromPoint(e.clientX, e.clientY);
        // Only allow dropping on input points (we started from output)
        if (targetElement && targetElement.classList.contains('connection-point') && targetElement.dataset.pointType === 'input') {
            const targetNodeElement = targetElement.closest('.node');
            if (targetNodeElement) {
                const toNodeId = targetNodeElement.dataset.id;
                const fromNodeId = this.draggedConnection.from;
                
                if (fromNodeId !== toNodeId) {
                    const fromNodeData = this.currentFlow.nodes.find(n => n.id === fromNodeId);
                    const toNodeData = this.currentFlow.nodes.find(n => n.id === toNodeId);

                    let isValidConnection = false;
                    if (fromNodeData && toNodeData) {
                        // Check if this would be a post-terminal connection to Return Message
                        if (toNodeData.type === 'action' && toNodeData.actionType === 'returnMessage') {
                            // Check if the source is post-terminal (after a block)
                            const wouldBePostTerminal = this.isPostTerminalConnection({ from: fromNodeId, to: toNodeId });
                            if (wouldBePostTerminal) {
                                // Show error message
                                this.showNotification('Cannot connect to Return Message after a terminal action (Block Message)', 'error');
                                isValidConnection = false;
                            } else {
                                isValidConnection = true;
                            }
                        } else {
                            // Valid connections:
                            // - Trigger -> Action, Logic, or State
                            // - Logic -> Action, Logic, or State
                            // - Action -> Action, Logic, or State
                            // - State -> Action, Logic, or State
                            if ((fromNodeData.type === 'trigger' || fromNodeData.type === 'logic' || fromNodeData.type === 'action' || fromNodeData.type === 'state') &&
                                (toNodeData.type === 'action' || toNodeData.type === 'logic' || toNodeData.type === 'state')) {
                                isValidConnection = true;
                            }
                        }
                    }
                    
                    if (isValidConnection) {
                         this.createConnection(fromNodeId, toNodeId);
                    }
                }
            }
        }
        this.draggedConnection = null;
    };

    createConnection(fromNodeId, toNodeId) {
        if (!this.currentFlow) return;
        const existing = this.currentFlow.connections.find(c => c.from === fromNodeId && c.to === toNodeId);
        if (existing || fromNodeId === toNodeId) return;
        this.currentFlow.connections.push({
            id: `conn_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            from: fromNodeId, to: toNodeId
        });
        this.markUnsavedChanges(true);
        this.renderFlow();
    }

    selectNode(nodeId) {
        document.querySelectorAll('#flow-canvas .node.selected').forEach(el => el.classList.remove('selected'));
        this.selectedNode = nodeId; // Store ID
        this.container.classList.toggle('show-node-properties', nodeId != null);
        if (nodeId == null) {
            this.renderNodePropertiesPlaceholder();
            return;
        }
        const nodeEl = document.querySelector(`.node[data-id="${nodeId}"]`);
        if (nodeEl) nodeEl.classList.add('selected');
        this.highlightStateReferenceGroup(nodeId);
        const nodeData = this.currentFlow.nodes.find(n => n.id === nodeId);
        if (!nodeData) {
             document.getElementById('node-properties-content').innerHTML = '<p>Error: Node data not found.</p>';
            return;
        }
        this.showNodeProperties(nodeData);
    }

	showNodeProperties(node) {
        if (typeof window !== 'undefined' && window.SSNSoundLibrary) window.SSNSoundLibrary.stop();
		const propertiesContent = document.getElementById('node-properties-content');
		const eventReferenceUrl = this.escapeHtml(this.resolveGuideTarget('event-reference') || '#');
		const eventReferenceCrossPlatformUrl = this.escapeHtml(this.resolveGuideTarget('event-reference-cross-platform') || '#');
		let html = `<h4>${this.escapeHtml(this.getNodeTitle(node))} Properties</h4>
					<input type="hidden" id="node-id-prop" value="${this.escapeHtml(node.id)}">
					<div class="property-group">
						<label class="property-label">Display Name</label>
						<input type="text" class="property-input" id="node-label-prop" data-node-meta="true" value="${this.escapeHtml(node.label || '')}" placeholder="Optional custom name">
					</div>`;

		let typeArray, subtypeField; // Use subtypeField to get the specific type (triggerType, actionType, logicType)
		
		if (node.type === 'trigger') {
			typeArray = this.triggerTypes;
			subtypeField = 'triggerType';
		} else if (node.type === 'action') {
			typeArray = this.actionTypes;
			subtypeField = 'actionType';
		} else if (node.type === 'logic') {
			typeArray = this.logicNodeTypes; // Ensure this.logicNodeTypes is defined in your constructor
			subtypeField = 'logicType';
		} else if (node.type === 'state') {
			typeArray = this.stateNodeTypes;
			subtypeField = 'stateType';
		} else {
			propertiesContent.innerHTML = '<p>Unknown node type selected.</p>';
			return;
		}

		// Dropdown to change the subtype of the node (e.g., change a 'messageContains' to 'messageStartsWith')
		html += `<div class="property-group">
					<a class="node-guide-link" href="${this.escapeHtml(this.resolveGuideTarget('node-reference'))}#${encodeURIComponent(node.type + '-' + node[subtypeField])}" target="_blank" rel="noopener">Node help</a>
					<label class="property-label" for="node-subtype-prop">Type</label>
					<select class="property-input" id="node-subtype-prop" data-nodetype="${node.type}">
                        ${typeArray.some(opt => opt.id === node[subtypeField]) ? '' : '<option selected disabled>' + this.escapeHtml(node[subtypeField]) + '</option>'}
						${typeArray.map(opt => `<option value="${opt.id}" ${node[subtypeField] === opt.id ? 'selected' : ''}>${opt.name}</option>`).join('')}
					</select></div>`;

		if (!node.config) {
			node.config = {}; // Ensure config object exists
		}

		// Use node[subtypeField] for the switch, as it holds the actual subtype id like 'messageContains', 'AND', etc.
		switch (node[subtypeField]) {
			// --- Trigger Cases ---
			case 'messageContains':
			case 'messageStartsWith':
			case 'messageEndsWith':
			case 'messageEquals':
				html += `<div class="property-group"><label class="property-label">Text to Match</label><input type="text" class="property-input" id="prop-text" value="${this.escapeHtml(node.config.text || '')}"></div>`;
				break;
			case 'messageRegex':
				html += `<div class="property-group"><label class="property-label">Regex Pattern</label><input type="text" class="property-input" id="prop-pattern" value="${this.escapeHtml(node.config.pattern || '')}"></div>
						 <div class="property-group"><label class="property-label">Regex Flags</label><input type="text" class="property-input" id="prop-flags" value="${this.escapeHtml(node.config.flags || 'i')}"></div>`;
				break;
			case 'messageLength':
				html += `<div class="property-group"><label class="property-label">Comparison</label><select class="property-input" id="prop-comparison">
						   <option value="gt" ${node.config.comparison === 'gt' ? 'selected' : ''}>Greater than</option>
						   <option value="lt" ${node.config.comparison === 'lt' ? 'selected' : ''}>Less than</option>
						   <option value="eq" ${node.config.comparison === 'eq' ? 'selected' : ''}>Equals</option>
						 </select></div>
						 <div class="property-group"><label class="property-label">Length</label><input type="number" class="property-input" id="prop-length" value="${this.escapeHtml(node.config.length || 100)}" min="0"></div>`;
				break;
			case 'wordCount':
				html += `<div class="property-group"><label class="property-label">Comparison</label><select class="property-input" id="prop-comparison">
						   <option value="gt" ${node.config.comparison === 'gt' ? 'selected' : ''}>Greater than</option>
						   <option value="lt" ${node.config.comparison === 'lt' ? 'selected' : ''}>Less than</option>
						   <option value="eq" ${node.config.comparison === 'eq' ? 'selected' : ''}>Equals</option>
						 </select></div>
						 <div class="property-group"><label class="property-label">Word Count</label><input type="number" class="property-input" id="prop-count" value="${this.escapeHtml(node.config.count || 5)}" min="0"></div>`;
				break;
			case 'containsEmoji':
				html += `<p class="property-help">Triggers when the message contains any emoji character.</p>`;
				break;
			case 'containsLink':
				html += `<p class="property-help">Triggers when a message contains a URL (http://, https://, or www.)</p>`;
				break;
			case 'anyMessage':
				html += `<p class="property-help">Triggers on any message regardless of content.</p>`;
				break;
            case 'voicePhrase':
                html += `<div class="property-group"><label class="property-label">Exact spoken phrase</label><input class="property-input" id="prop-phrase" maxlength="160" value="${this.escapeHtml(node.config.phrase || '')}" placeholder="ninja celebration"></div><div class="property-group"><label class="property-label">Cooldown (seconds)</label><input type="number" class="property-input" id="prop-cooldown" min="1" max="300" value="${Math.max(1, Number(node.config.cooldown) || 5)}"></div><p class="property-help">Requires SSApp local voice control. Test your phrase before arming. No actions run while in Test mode.</p><a href="voice-control.html" target="_blank" rel="noopener">Open Voice Control</a>`;
                break;
			case 'timeInterval':
				html += `<div class="property-group">
					<label class="property-label">Interval (seconds)</label>
					<input type="number" class="property-input" id="prop-interval" value="${this.escapeHtml(node.config.interval || 60)}" min="1">
				</div>
				<p class="property-help">Triggers at regular intervals.</p>`;
				break;
			case 'timeOfDay':
				html += `<div class="property-group">
					<label class="property-label">Times (HH:MM format, comma separated)</label>
					<input type="text" class="property-input" id="prop-times" value="${this.escapeHtml(Array.isArray(node.config.times) ? node.config.times.join(', ') : (node.config.times ?? '12:00'))}" placeholder="09:00, 12:00, 18:00">
				</div>
				<p class="property-help">Triggers at specific times of day.</p>`;
				break;
			case 'midiNoteOn':
			case 'midiNoteOff':
				html += `<div class="property-group">
					<label class="property-label">MIDI Input Device</label>
					<select class="property-input" id="prop-deviceId">
						<option value="">Select MIDI Input Device...</option>
					</select>
				</div>
				<div class="property-group">
					<label class="property-label">Note (e.g., C4, D#5, or leave empty for any)</label>
					<input type="text" class="property-input" id="prop-note" value="${this.escapeHtml(node.config.note || '')}" placeholder="C4">
				</div>
				<div class="property-group">
					<label class="property-label">Channel (1-16)</label>
					<input type="number" class="property-input" id="prop-channel" value="${this.escapeHtml(node.config.channel || 1)}" min="1" max="16">
				</div>
				<p class="property-help">Triggers on MIDI ${node.triggerType === 'midiNoteOn' ? 'Note On' : 'Note Off'} events.</p>`;
				// Populate MIDI devices asynchronously
				this.populateMIDIInputDevices('prop-deviceId', node.config.deviceId);
				break;
			case 'midiCC':
				html += `<div class="property-group">
					<label class="property-label">MIDI Input Device</label>
					<select class="property-input" id="prop-deviceId">
						<option value="">Select MIDI Input Device...</option>
					</select>
				</div>
				<div class="property-group">
					<label class="property-label">Controller Number (0-127, or leave empty for any)</label>
					<input type="number" class="property-input" id="prop-controller" value="${this.escapeHtml(node.config.controller || '')}" min="0" max="127" placeholder="1">
				</div>
				<div class="property-group">
					<label class="property-label">Channel (1-16)</label>
					<input type="number" class="property-input" id="prop-channel" value="${this.escapeHtml(node.config.channel || 1)}" min="1" max="16">
				</div>
				<p class="property-help">Triggers on MIDI Control Change events.</p>`;
				this.populateMIDIInputDevices('prop-deviceId', node.config.deviceId);
				break;
			case 'fromSource':
				const isCustomSource = node.config.source !== undefined && node.config.source !== null && !['*', 'amazon', 'arenasocial', 'bandlab', 'beamstream', 'bigo', 'bilibili', 'bilibilicom',
  'bitchute', 'boltplus', 'buzzit', 'castr', 'cbox', 'chatroll', 'chaturbate', 'cherrytv', 'chime', 'chzzk', 'cime',
  'circle', 'cloudhub', 'cozy', 'crowdcast', 'discord', 'dlive', 'estrim', 'facebook', 'fansly', 'favorited',
  'fc2', 'floatplane', 'gala', 'generic', 'instafeed', 'instagram', 'instagramlive', 'jaco', 'joystick', 'kick',
  'kiwiirc', 'kofi', 'linkedin', 'livepush', 'livestorm', 'livestream', 'locals', 'loco', 'meetme', 'meets',
  'megaphonetv', 'minnit', 'mixcloud', 'mixlr', 'moonbeam', 'nextcloud', 'nicovideo', 'nimo', 'noice',
  'nonolive', 'odysee', 'on24', 'onlinechurch', 'openai', 'openstreamingplatform', 'owncast', 'parti', 'patreon',
  'peertube', 'picarto', 'piczel', 'pilled', 'quakenet', 'quickchannel', 'restream', 'riverside', 'rokfin',
  'roll20', 'rooter', 'rumble', 'rutube', 'sessions', 'shareplay', 'slack', 'slido', 'sooplive',
  'soulbound', 'stageten', 'steam', 'substack', 'teams', 'telegram', 'telegramk', 'tellonym', 'tiktok',
  'tradingview', 'truffle', 'twitcasting', 'twitch', 'uscreen', 'vdoninja', 'vercel', 'verticalpixelzone',
   'vimeo', 'vklive', 'vkplay', 'vkvideo', 'wavevideo', 'webex', 'webinargeek', 'whatnot', 'whatsapp', 'whop',
  'wix', 'wix2', 'workplace', 'x', 'xeenon', 'xpsync', 'younow', 'youtube', 'youtubeshorts', 'youtube_comments', 'zapstream', 'zoom',
  'bmac', 'fourthwall', 'stripe', 'other'].includes(node.config.source);
				
				html += `<div class="property-group"><label class="property-label">Source Platform</label><select class="property-input" id="prop-source">
						   <option value="*" ${node.config.source === '*' ? 'selected' : ''}>Any Source</option>
						    ${['amazon', 'arenasocial', 'bandlab', 'beamstream', 'bigo', 'bilibili', 'bilibilicom',
  'bitchute', 'boltplus', 'buzzit', 'castr', 'cbox', 'chatroll', 'chaturbate', 'cherrytv', 'chime', 'chzzk', 'cime',
  'circle', 'cloudhub', 'cozy', 'crowdcast', 'discord', 'dlive', 'estrim', 'facebook', 'fansly', 'favorited',
  'fc2', 'floatplane', 'gala', 'generic', 'instafeed', 'instagram', 'instagramlive', 'jaco', 'joystick', 'kick',
  'kiwiirc', 'kofi', 'linkedin', 'livepush', 'livestorm', 'livestream', 'locals', 'loco', 'meetme', 'meets',
  'megaphonetv', 'minnit', 'mixcloud', 'mixlr', 'moonbeam', 'nextcloud', 'nicovideo', 'nimo', 'noice',
  'nonolive', 'odysee', 'on24', 'onlinechurch', 'openai', 'openstreamingplatform', 'owncast', 'parti', 'patreon',
  'peertube', 'picarto', 'piczel', 'pilled', 'quakenet', 'quickchannel', 'restream', 'riverside', 'rokfin',
  'roll20', 'rooter', 'rumble', 'rutube', 'sessions', 'shareplay', 'slack', 'slido', 'sooplive',
  'soulbound', 'stageten', 'steam', 'substack', 'teams', 'telegram', 'telegramk', 'tellonym', 'tiktok',
  'tradingview', 'truffle', 'twitcasting', 'twitch', 'uscreen', 'vdoninja', 'vercel', 'verticalpixelzone',
   'vimeo', 'vklive', 'vkplay', 'vkvideo', 'wavevideo', 'webex', 'webinargeek', 'whatnot', 'whatsapp', 'whop',
  'wix', 'wix2', 'workplace', 'x', 'xeenon', 'xpsync', 'younow', 'youtube', 'youtubeshorts', 'youtube_comments', 'zapstream', 'zoom',
  'bmac', 'fourthwall', 'stripe', 'other'].map(s => `<option value="${s}" ${node.config.source === s ? 'selected' : ''}>${s.charAt(0).toUpperCase()
   + s.slice(1).replace(/_/g, ' ')}</option>`).join('')}
   						<option value="custom" ${isCustomSource ? 'selected' : ''}>🔧 Custom...</option>
						 </select></div>`;
				
				if (isCustomSource) {
					html += `<div class="property-group"><label class="property-label">Custom Source</label><input type="text" class="property-input" id="prop-source-custom" value="${this.escapeHtml(node.config.source || '')}" placeholder="Enter custom source"></div>`;
				}
				break;
			case 'fromChannelName':
				html += `<div class="property-group"><label class="property-label">Channel Name</label><input type="text" class="property-input" id="prop-channelName" value="${this.escapeHtml(node.config.channelName || '')}" placeholder="Enter channel name"></div>
						 <div class="property-help">Match messages from a specific channel name or host username</div>`;
				break;
			case 'fromUser':
				html += `<div class="property-group"><label class="property-label">Username</label><input type="text" class="property-input" id="prop-username" value="${this.escapeHtml(node.config.username || '')}"></div>`;
				break;
			case 'userInGroup':
				html += '<div class="property-group">' + this.renderChatGroupField(node.config.group, false) + '</div>';
				break;
			case 'userRole':
				const userRoles = [
					{ value: 'mod', label: 'Moderator' },
					{ value: 'vip', label: 'VIP' },
					{ value: 'admin', label: 'Admin' },
					{ value: 'subscriber', label: 'Subscriber' },
					{ value: 'member', label: 'Member' },
					{ value: 'follower', label: 'Follower' },
					{ value: 'tiktokTeamMember', label: 'TikTok Team Member' }
				];
				html += `<div class="property-group"><label class="property-label">User Role</label><select class="property-input" id="prop-role">
						   ${userRoles.map(role => `<option value="${role.value}" ${node.config.role === role.value ? 'selected' : ''}>${role.label}</option>`).join('')}
						 </select></div>
						 <div class="property-help">TikTok Team Member matches Fan Club/team levels and badges supplied with a TikTok message. For a minimum Fan Club level, use Compare Property → TikTok Team Level.</div>`;
				break;
			case 'userMemoryContains':
				html += this.renderUserMemoryTargetField(node, 'Outputs true when the current event belongs to a user stored in this memory.');
				html += `<div class="property-help">Use this like any other trigger: connect it to AND/OR gates or directly to an action.</div>`;
				break;
			case 'hasDonation': // Trigger type
				html += `<p class="property-help">Fires if the message includes donation information.</p>`;
				break;
			case 'channelPointRedemption':
				html += `
					<div class="property-group">
						<label class="property-label">Reward Name (optional)</label>
						<input type="text" class="property-input" id="prop-rewardName"
							value="${this.escapeHtml(node.config.rewardName || '')}" placeholder="Leave empty for any redemption">
						<div class="property-help">Filter by specific reward name. Leave empty to match any channel point redemption.</div>
					</div>
					<div class="property-group" style="background: #e8f5e9; color: #333; padding: 10px; border-radius: 4px;">
						<strong>🎁 Channel Point Redemption</strong><br>
						Triggers when a viewer redeems channel points (Twitch, Kick, etc.).<br><br>
						<strong>💡 Song Request Setup:</strong><br>
						1. Create a channel point reward like "Song Request"<br>
						2. Add this trigger with the reward name<br>
						3. Connect to "Add to Queue" action with "Use chat message" checked<br>
						4. Viewers redeem points with a song name to add it!
					</div>`;
				break;
			case 'eventType':
				const eventTypes = [
					{ value: 'reward', label: 'Channel Point Redemption' },
					{ value: 'newmember', label: 'New Member/Subscriber' },
					{ value: 'giftpurchase', label: 'Gift Sub Purchase' },
					{ value: 'gift', label: 'Gift' },
					{ value: 'giftcontribution', label: 'Gift Contribution' },
					{ value: 'giftfunded', label: 'Gift Fully Funded' },
					{ value: 'purchase', label: 'Product Purchase' },
					{ value: 'break_started', label: 'Break Started' },
					{ value: 'break_finished', label: 'Break Finished' },
					{ value: 'raid', label: 'Raid' },
					{ value: 'follow', label: 'Follow' },
					{ value: 'host', label: 'Host' },
					{ value: 'cheer', label: 'Cheer/Bits' },
					{ value: 'superchat', label: 'Super Chat' },
					{ value: 'membership', label: 'Membership' },
					{ value: '_custom', label: '-- Custom Event --' }
				];
				const isCustomEvent = !eventTypes.some(e => e.value === node.config.eventType && e.value !== '_custom');
				html += `
					<div class="property-group">
						<label class="property-label">Event Type</label>
						<select class="property-input" id="prop-eventType-select">
							${eventTypes.map(e => `<option value="${e.value}" ${(node.config.eventType === e.value || (isCustomEvent && e.value === '_custom')) ? 'selected' : ''}>${e.label}</option>`).join('')}
						</select>
					</div>
					<div class="property-group" id="custom-event-group" style="${isCustomEvent ? '' : 'display: none;'}">
						<label class="property-label">Custom Event Name</label>
						<input type="text" class="property-input" id="prop-eventType" value="${this.escapeHtml(isCustomEvent ? (node.config.eventType || '') : '')}" placeholder="e.g., reaction">
						<div class="property-help">Enter the exact event type from the message object</div>
					</div>
					<div class="property-group" style="background: #fff3e0; color: #333; padding: 10px; border-radius: 4px;">
						<strong>📣 Event Types (Legacy)</strong><br>
						Triggers on specific stream events. Consider using the dedicated Stream Events triggers for easier setup.
					</div>`;
				break;

			// === NEW DEDICATED EVENT TRIGGERS ===
			case 'eventNewFollower':
				html += this.renderEventSourceFilter(node, 'new_follower');
				html += `<div class="property-group" style="background: #e3f2fd; color: #333; padding: 10px; border-radius: 4px;">
					<strong>👋 New Follower</strong><br>
					Triggers when someone follows the channel.<br><br>
					<strong>⚡ Supported platforms:</strong><br>
					• <strong>Twitch:</strong> Real-time (WebSocket mode)<br>
					• <strong>Kick:</strong> Real-time (WebSocket mode)<br>
					• <strong>YouTube:</strong> Up to 4-hour delay (WebSocket mode)<br>
					• <strong>TikTok:</strong> Via DOM detection<br><br>
					<div style="background: #bbdefb; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
						⚠️ <strong>Twitch/YouTube/Kick require WebSocket mode</strong> in extension settings for follower events.
					</div>
							<a href="${eventReferenceCrossPlatformUrl}" data-guide-link="event-reference-cross-platform" style="color: #1976d2;">📖 Event Reference Documentation</a>
				</div>`;
				break;

			case 'eventNewSubscriber':
				html += this.renderEventSourceFilter(node, 'new_subscriber,sponsorship');
				html += `<div class="property-group" style="background: #e8f5e9; color: #333; padding: 10px; border-radius: 4px;">
					<strong>⭐ New Subscriber/Member</strong><br>
					Triggers when someone subscribes or becomes a member.<br><br>
					<strong>⚡ Supported platforms:</strong><br>
					• <strong>Twitch:</strong> New subs (WebSocket mode)<br>
					• <strong>YouTube:</strong> New memberships/sponsors (WebSocket mode)<br>
					• <strong>Kick:</strong> New subs (WebSocket mode)<br>
					• <strong>TikTok:</strong> Gift subs detected<br><br>
					<div style="background: #c8e6c9; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
						⚠️ <strong>Twitch/YouTube/Kick require WebSocket mode</strong> for subscription events.
					</div>
							<a href="${eventReferenceCrossPlatformUrl}" data-guide-link="event-reference-cross-platform" style="color: #2e7d32;">📖 Event Reference Documentation</a>
				</div>`;
				break;

			case 'eventResub':
				html += this.renderEventSourceFilter(node, 'resub');
				html += `<div class="property-group" style="background: #fff3e0; color: #333; padding: 10px; border-radius: 4px;">
					<strong>🔄 Resub/Renewal</strong><br>
					Triggers when someone renews their subscription or membership.<br><br>
					<strong>⚡ Supported platforms:</strong><br>
					• <strong>Twitch:</strong> Resub messages (WebSocket mode)<br>
					• <strong>YouTube:</strong> Membership renewals (WebSocket mode)<br><br>
					<div style="background: #ffe0b2; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
						⚠️ <strong>Requires WebSocket mode</strong> for Twitch/YouTube.
					</div>
							<a href="${eventReferenceCrossPlatformUrl}" data-guide-link="event-reference-cross-platform" style="color: #e65100;">📖 Event Reference Documentation</a>
				</div>`;
				break;

			case 'eventGiftSub':
				html += this.renderEventSourceFilter(node, 'subscription_gift,giftpurchase');
				html += `<div class="property-group" style="background: #fce4ec; color: #333; padding: 10px; border-radius: 4px;">
					<strong>🎁 Gift Sub</strong><br>
					Triggers when someone gifts subscriptions.<br><br>
					<strong>⚡ Supported platforms:</strong><br>
					• <strong>Twitch:</strong> Gift subs (WebSocket mode)<br>
					• <strong>YouTube:</strong> Gift memberships (WebSocket mode)<br>
					• <strong>TikTok:</strong> Gift subs detected<br><br>
					<div style="background: #f8bbd0; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
						⚠️ <strong>Requires WebSocket mode</strong> for Twitch/YouTube.
					</div>
							<a href="${eventReferenceCrossPlatformUrl}" data-guide-link="event-reference-cross-platform" style="color: #c2185b;">📖 Event Reference Documentation</a>
				</div>`;
				break;

			case 'eventDonation':
				html += this.renderEventSourceFilter(node, 'superchat,donation,cheer,supersticker,jeweldonation');
				html += `
					<div class="property-group">
						<label class="property-label">Minimum Amount (optional)</label>
						<input type="number" class="property-input" id="prop-minAmount"
							value="${this.escapeHtml(node.config.minAmount || 0)}" min="0" step="0.01">
						<div class="property-help">Set to 0 to trigger on any matched event amount</div>
					</div>
					<div class="property-group" style="background: #fff8e1; color: #333; padding: 10px; border-radius: 4px;">
						<strong>💰 Donation / Tip</strong><br>
						Matches any row with <code>hasDonation</code>, plus named <code>superchat</code>, legacy <code>donation</code>, <code>cheer</code>, <code>supersticker</code>, and <code>jeweldonation</code> events.<br><br>
						<strong>⚡ Supported platforms:</strong><br>
						• <strong>YouTube:</strong> Super Chat, Super Stickers, Jewels/Gifts<br>
						• <strong>Twitch:</strong> Cheers/Bits (WebSocket mode)<br>
						• <strong>Kick:</strong> Donations (WebSocket mode)<br>
						• <strong>Many others:</strong> Streamlabs, Ko-fi integrations, etc.<br><br>
						<div style="background: #ffecb3; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
								⚠️ <strong>Twitch/Kick require WebSocket mode</strong> for monetary events.
						</div>
								<a href="${eventReferenceCrossPlatformUrl}" data-guide-link="event-reference-cross-platform" style="color: #f57f17;">📖 Event Reference Documentation</a>
					</div>`;
				break;

			case 'eventRaid':
				html += this.renderEventSourceFilter(node, 'raid, redirect (YouTube)');
				html += `
					<div class="property-group">
						<label class="property-label">Minimum Viewers (optional)</label>
						<input type="number" class="property-input" id="prop-minViewers"
							value="${this.escapeHtml(node.config.minViewers || 0)}" min="0">
						<div class="property-help">Set to 0 to trigger on any raid</div>
					</div>
					<div class="property-group" style="background: #ede7f6; color: #333; padding: 10px; border-radius: 4px;">
						<strong>🚀 Raid</strong><br>
						Triggers when another streamer raids or redirects to the channel.<br><br>
						<strong>⚡ Supported platforms:</strong><br>
						• <strong>Twitch:</strong> Raid events (WebSocket mode)<br>
						• <strong>YouTube:</strong> Redirects (Standard mode)<br><br>
						<div style="background: #d1c4e9; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
							YouTube redirects have no viewer count. Leave Minimum Viewers at 0.
						</div>
								<a href="${eventReferenceCrossPlatformUrl}" data-guide-link="event-reference-cross-platform" style="color: #512da8;">📖 Event Reference Documentation</a>
					</div>`;
				break;

			case 'eventCheer':
				html += this.renderEventSourceFilter(node, 'cheer');
				html += `
					<div class="property-group">
						<label class="property-label">Minimum Bits (optional)</label>
						<input type="number" class="property-input" id="prop-minBits"
							value="${this.escapeHtml(node.config.minBits || 0)}" min="0">
						<div class="property-help">Set to 0 to trigger on any cheer</div>
					</div>
					<div class="property-group" style="background: #e1f5fe; color: #333; padding: 10px; border-radius: 4px;">
						<strong>💎 Cheer/Bits</strong><br>
						Triggers when someone cheers with bits.<br><br>
						<strong>⚡ Supported platforms:</strong><br>
						• <strong>Twitch:</strong> Bit cheers (WebSocket mode)<br><br>
						<div style="background: #b3e5fc; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
							⚠️ <strong>Twitch WebSocket mode required.</strong> Cheers/Bits are Twitch-specific.
						</div>
								<a href="${eventReferenceCrossPlatformUrl}" data-guide-link="event-reference-cross-platform" style="color: #0288d1;">📖 Event Reference Documentation</a>
					</div>`;
				break;

			case 'obsStreamStarted':
				html += `<div class="property-group" style="background: #e8f5e9; color: #333; padding: 10px; border-radius: 4px;">
					<strong>OBS Stream Started</strong><br>
					Triggers when OBS reports the stream output has started.<br><br>
					Requires Flow Actions with OBS WebSocket v5, or a dock/browser source running inside OBS.
				</div>`;
				break;

			case 'obsStreamStopped':
				html += `<div class="property-group" style="background: #ffebee; color: #333; padding: 10px; border-radius: 4px;">
					<strong>OBS Stream Stopped</strong><br>
					Triggers when OBS reports the stream output has stopped.<br><br>
					Requires Flow Actions with OBS WebSocket v5, or a dock/browser source running inside OBS.
				</div>`;
				break;

			case 'obsRecordingStarted':
				html += `<div class="property-group" style="background: #e8f5e9; color: #333; padding: 10px; border-radius: 4px;">
					<strong>OBS Recording Started</strong><br>
					Triggers when OBS starts recording.<br><br>
					Requires Flow Actions with OBS WebSocket v5, or a dock/browser source running inside OBS.
				</div>`;
				break;

			case 'obsRecordingStopped':
				html += `<div class="property-group" style="background: #ffebee; color: #333; padding: 10px; border-radius: 4px;">
					<strong>OBS Recording Stopped</strong><br>
					Triggers when OBS stops recording.<br><br>
					Requires Flow Actions with OBS WebSocket v5, or a dock/browser source running inside OBS.
				</div>`;
				break;

			case 'obsSceneChanged':
				html += `<div class="property-group" style="background: #e3f2fd; color: #333; padding: 10px; border-radius: 4px;">
					<strong>OBS Scene Changed</strong><br>
					Triggers when OBS changes the active program scene.<br><br>
					The scene name is available as <code>meta.sceneName</code>.
				</div>`;
				break;

			case 'obsMediaEnded':
				html += `
					<div class="property-group">
						<label class="property-label">Media Source Name (optional)</label>
						<input type="text" class="property-input" id="prop-sourceName"
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="Leave blank for any media source">
						<div class="property-help">Match the exact OBS media input name, or leave blank to trigger for every media source.</div>
					</div>
					<div class="property-group" style="background: #e3f2fd; color: #333; padding: 10px; border-radius: 4px;">
						<strong>OBS Media Ended</strong><br>
						Triggers when OBS reports that a media input has finished playback. The source name is available as <code>meta.inputName</code>.<br><br>
						Requires the Flow Actions page connected through OBS WebSocket v5.
					</div>`;
				break;

			case 'obsReplaybufferSaved':
				html += `<div class="property-group" style="background: #fff3e0; color: #333; padding: 10px; border-radius: 4px;">
					<strong>OBS Replay Buffer Saved</strong><br>
					Triggers when OBS saves the replay buffer.<br><br>
					Replay buffer must be enabled in OBS.
				</div>`;
				break;

			case 'musicTrackChanged':
			case 'musicPlaybackChanged': {
				const musicOptions = (options, selected) => options
					.map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`)
					.join('');
				html += `<div class="property-group">
						<label class="property-label">Music source</label>
						<select class="property-input" id="prop-source">
							${musicOptions([['', 'Selected source'], ['spotify', 'Spotify'], ['wnp', "What's Now Playing"], ['file', 'File']], node.config.source || '')}
						</select>
					</div>`;
				if (node.triggerType === 'musicPlaybackChanged') {
					html += `<div class="property-group">
						<label class="property-label">Playback</label>
						<select class="property-input" id="prop-status">
							${musicOptions([['', 'Any change'], ['playing', 'Playing'], ['paused', 'Paused'], ['stopped', 'Stopped']], node.config.status || '')}
						</select>
					</div>`;
				}
				html += '<p class="property-help">Enable Music in the popup. Connecting or restoring an overlay does not announce the current track again.</p>';
				break;
			}
			case 'eventOther':
				const otherEventTypes = [
					{ value: '', label: '-- Select Event --' },
					{ value: 'gift', label: 'Gift' },
					{ value: 'giftcontribution', label: 'Gift Contribution' },
					{ value: 'giftfunded', label: 'Gift Fully Funded' },
					{ value: 'purchase', label: 'Product Purchase' },
					{ value: 'channel_points', label: 'Channel Points (Twitch)' },
					{ value: 'membermilestone', label: 'Member Milestone (YouTube)' },
					{ value: 'giftredemption', label: 'Gift Received (YouTube)' },
					{ value: 'stream_online', label: 'Stream Online' },
					{ value: 'stream_offline', label: 'Stream Offline' },
					{ value: 'viewer_update', label: 'Viewer Count Update' },
					{ value: 'likes_update', label: 'Platform Like Count Update' },
					{ value: 'follower_update', label: 'Follower Count Update' },
					{ value: 'subscriber_update', label: 'Subscriber Count Update' },
					{ value: 'ad_break', label: 'Ad Break (Twitch)' }
				];
				html += `
					<div class="property-group">
						<label class="property-label">Event Type</label>
						<select class="property-input" id="prop-eventType">
							${otherEventTypes.map(e => `<option value="${e.value}" ${node.config.eventType === e.value ? 'selected' : ''}>${e.label}</option>`).join('')}
						</select>
						<div class="property-help">Select from other available stream events</div>
					</div>
					<div class="property-group" style="background: #eceff1; color: #333; padding: 10px; border-radius: 4px;">
						<strong>📋 Other Events</strong><br>
						Select from additional stream events not covered by dedicated triggers.<br><br>
						<div style="background: #cfd8dc; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
							⚠️ Most Twitch/YouTube/Kick events require <strong>WebSocket mode</strong> enabled in extension settings.
						</div>
								<a href="${eventReferenceUrl}" data-guide-link="event-reference" style="color: #455a64;">📖 Full Event Reference</a>
					</div>`;
				break;

            case 'restream':
                html += `<div class="property-group">
                    <label class="property-label" for="prop-event">Change</label>
                    <select class="property-input" id="prop-event">
                        ${Object.entries(this.restreamEvents).map(([key, label]) =>
                            `<option value="${key}" ${node.config.event === key ? 'selected' : ''}>${label}</option>`).join('')}
                    </select>
                </div>
                <div class="property-group">
                    <label class="property-label" for="prop-destination">Destination name, service or ID</label>
                    <input class="property-input" id="prop-destination" type="text" placeholder="All destinations" value="${this.escapeHtml(node.config.destination || '')}">
                </div>`;
                break;
			case 'apiTrigger':
                html += `
                    <div class="property-group">
                        <label class="property-label" for="prop-trigger">Trigger name</label>
                        <input type="text" class="property-input" id="prop-trigger" maxlength="100" value="${this.escapeHtml(node.config.trigger || '')}" placeholder="e.g., intermission">
                        <div class="property-help">Names are case-sensitive. Save and enable this flow, then select <strong>Run Workflow</strong> in Stream Deck.</div>
                    </div>
                    <div class="property-group">
                        <details>
                            <summary>API request</summary>
                            <pre id="workflow-api-request" class="property-help" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>
                        </details>
                        <a href="${this.escapeHtml(this.resolveGuideTarget('streamdeck-workflow'))}" data-guide-link="streamdeck-workflow" target="_blank" rel="noopener">Workflow setup and API guide</a>
                    </div>`;
                break;
			case 'eventCustom':
				html += `
					<div class="property-group">
						<label class="property-label">Event Type</label>
						<input type="text" class="property-input" id="prop-eventType"
							value="${this.escapeHtml(node.config.eventType || '')}" placeholder="e.g., custom_event">
						<div class="property-help">Enter the exact <code>data.event</code> value to match</div>
					</div>
					<div class="property-group">
						<label class="property-label">Additional Condition (optional)</label>
						<input type="text" class="property-input" id="prop-customCondition"
							value="${this.escapeHtml(node.config.customCondition || '')}" placeholder="e.g., data.type === 'youtube'">
						<div class="property-help">JavaScript expression for additional filtering (advanced)</div>
					</div>
					<div class="property-group" style="background: #f3e5f5; color: #333; padding: 10px; border-radius: 4px;">
						<strong>✏️ Custom Event</strong><br>
						Create a custom trigger for any event type. Use the Event Reference to find available event names.<br><br>
						<strong>Examples:</strong><br>
						• <code>new_follower</code> - New followers<br>
						• <code>sponsorship</code> - YouTube memberships<br>
						• <code>subscription_gift</code> - Gift subs<br><br>
						<div style="background: #e1bee7; padding: 6px 8px; border-radius: 3px; margin-bottom: 8px;">
							Source mode depends on the event. <strong>YouTube redirects require Standard mode.</strong> See the Event Reference for other events.<br>
							💡 <strong>TikTok</strong> provides many events via DOM detection without extra config.
						</div>
								<a href="${eventReferenceUrl}" data-guide-link="event-reference" style="color: #7b1fa2;">📖 Full Event Reference</a>
					</div>`;
				break;

			case 'compareProperty':
				const commonProperties = [
					{ value: 'donoValue', label: 'Donation Value' },
					{ value: 'donationAmount', label: 'Donation Amount (legacy)' },
					{ value: 'type', label: 'Source Type' },
					{ value: 'event', label: 'Event Name' },
					{ value: 'sourceName', label: 'Channel Name' },
					{ value: 'membership', label: 'Membership Status' },
					{ value: 'hasDonation', label: 'Donation Label' },
					{ value: 'karma', label: 'Karma Score (0-1)' },
					{ value: 'memberMonths', label: 'Member Months' },
					{ value: 'meta.teamMemberLevel', label: 'TikTok Team Level' },
					{ value: 'bitsAmount', label: 'Bits Amount (Twitch)' },
					{ value: 'superChatAmount', label: 'Super Chat Amount (YouTube)' },
					{ value: 'viewerCount', label: 'Viewer Count' },
					{ value: 'messageLength', label: 'Message Length' },
					{ value: 'wordCount', label: 'Word Count' },
					{ value: '_custom', label: '-- Custom Property --' }
				];
				const operators = [
					{ value: 'gt', label: 'Greater than (>)' },
					{ value: 'gte', label: 'Greater or equal (>=)' },
					{ value: 'lt', label: 'Less than (<)' },
					{ value: 'lte', label: 'Less or equal (<=)' },
					{ value: 'eq', label: 'Equals (=)' },
					{ value: 'ne', label: 'Not equals (!=)' }
				];
				const isCustomProp = !commonProperties.some(p => p.value === node.config.property && p.value !== '_custom');
				html += `
					<div class="property-group">
						<label class="property-label">Property to Compare</label>
						<select class="property-input" id="prop-property-select">
							${commonProperties.map(p => `<option value="${p.value}" ${(node.config.property === p.value || (isCustomProp && p.value === '_custom')) ? 'selected' : ''}>${p.label}</option>`).join('')}
						</select>
						<div class="property-help" id="team-level-property-help" style="${node.config.property === 'meta.teamMemberLevel' ? '' : 'display: none;'}">Exact Fan Club level supplied with the TikTok message, available as <code>meta.teamMemberLevel</code>. Missing levels do not match. Combine with a TikTok source condition.</div>
					</div>
					<div class="property-group" id="custom-property-group" style="${isCustomProp ? '' : 'display: none;'}">
						<label class="property-label">Custom Property Name</label>
						<input type="text" class="property-input" id="prop-property" value="${this.escapeHtml(isCustomProp ? (node.config.property || '') : '')}" placeholder="e.g., customField">
						<div class="property-help">Enter a field or nested path, such as meta.commerce.recipient or meta.commerce.quantity</div>
					</div>
					<div class="property-group">
						<label class="property-label">Operator</label>
						<select class="property-input" id="prop-operator">
							${operators.map(o => `<option value="${o.value}" ${node.config.operator === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
						</select>
					</div>
					<div class="property-group">
						<label class="property-label">Compare Value</label>
						<input type="text" class="property-input" id="prop-value" value="${this.escapeHtml(node.config.value ?? 0)}" placeholder="e.g. 10, youtube, donation">
						<div class="property-help">Use numbers for &gt;/&lt; comparisons, or text for = / != matches.</div>
					</div>
					<div class="property-group" style="background: #e3f2fd; color: #333; padding: 10px; border-radius: 4px;">
						<strong>💡 Examples:</strong><br>
						• donoValue > 50 (tips over $50)<br>
						• karma < 0.3 (low karma users)<br>
						• memberMonths >= 12 (1 year+ members)
					</div>`;
				break;
			case 'randomChance': // Random trigger
				const probability = (node.config.probability ?? 0.1) * 100; // Convert to percentage for display
				html += `
					<div class="property-group">
						<label class="property-label">Trigger Probability</label>
						<div style="display: flex; align-items: center; gap: 10px;">
							<input type="range" class="property-input" id="prop-probability-slider" 
								min="0" max="100" step="1" value="${probability}">
							<input type="number" class="property-input" id="prop-probability" 
								min="0" max="100" step="1" value="${probability}" style="width: 80px;">
							<span>%</span>
						</div>
						<div class="property-help">Chance this trigger will fire (0-100%)</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Cooldown (seconds)</label>
						<input type="number" class="property-input" id="prop-cooldownMs" 
							value="${(node.config.cooldownMs || 0) / 1000}" min="0" step="0.1">
						<div class="property-help">Minimum time between triggers (0 = no cooldown)</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Max Triggers Per Minute</label>
						<input type="number" class="property-input" id="prop-maxPerMinute" 
							value="${this.escapeHtml(node.config.maxPerMinute || 0)}" min="0" step="1">
						<div class="property-help">Rate limit (0 = unlimited)</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" class="property-input" id="prop-requireMessage"
								${node.config.requireMessage !== false ? 'checked' : ''}>
							Require Chat Message
						</label>
						<div class="property-help">Only trigger on actual chat messages (skip metadata updates)</div>
					</div>
					
					<details style="margin-top: 10px;">
						<summary style="cursor: pointer; color: #888;">Use Cases & Examples</summary>
						<div style="margin-top: 10px; padding: 10px; background: #2a2a2a; border-radius: 4px;">
							<strong>Giveaway Entry:</strong> 10% chance, 1 per minute max<br>
							<strong>Random Highlight:</strong> 5% chance, 30 second cooldown<br>
							<strong>A/B Testing:</strong> 50% chance for feature A vs B<br>
							<strong>Lottery System:</strong> 1% chance, once per user<br>
							<strong>Random Moderation:</strong> 20% chance to check for spam
						</div>
					</details>`;
				break;
			case 'messageProperties': // Advanced property filter
				const messagePropertyOptions = [
					// Basic Properties
					{ value: 'chatname', label: 'Username (chatname)', group: 'Basic' },
					{ value: 'chatmessage', label: 'Chat Message', group: 'Basic' },
					{ value: 'type', label: 'Source Type', group: 'Basic' },
					{ value: 'sourceName', label: 'Channel Name', group: 'Basic' },
					// Media Properties
					{ value: 'chatimg', label: 'User Avatar', group: 'Media' },
					{ value: 'contentimg', label: 'Content Image/Video', group: 'Media' },
					{ value: 'sourceImg', label: 'Source Image', group: 'Media' },
					// Status Properties
					{ value: 'moderator', label: 'Is Moderator', group: 'Status' },
					{ value: 'admin', label: 'Is Admin', group: 'Status' },
					{ value: 'bot', label: 'Is Bot', group: 'Status' },
					{ value: 'verified', label: 'Is Verified', group: 'Status' },
					{ value: 'firsttime', label: 'First-time chatter', group: 'Status', tooltip: 'Requires First timers enabled in global settings' },
					// Event Properties
					{ value: 'hasDonation', label: 'Has Donation', group: 'Events' },
					{ value: 'membership', label: 'Membership Event', group: 'Events' },
					{ value: 'event', label: 'Is Event', group: 'Events' },
					{ value: 'title', label: 'Event Title', group: 'Events' },
					{ value: 'subtitle', label: 'Event Subtitle', group: 'Events' },
					// Interaction Properties
					{ value: 'question', label: 'Is Question', group: 'Interaction' },
					{ value: 'private', label: 'Is Private', group: 'Interaction' },
					{ value: 'highKarma', label: 'High Karma (≥0.7)', group: 'Interaction', tooltip: 'Requires Add karma enabled in global settings' },
					{ value: 'lowKarma', label: 'Low Karma (<0.3)', group: 'Interaction', tooltip: 'Requires Add karma enabled in global settings' },
					// Metadata
					{ value: 'userid', label: 'User ID', group: 'Metadata' },
					{ /* Chat body representation only: true is literal text without added HTML; false permits sanitized HTML. This is not a trust flag for other fields. */ value: 'textonly', label: 'Text Only', group: 'Metadata' },
					{ value: 'chatbadges', label: 'Has Badges', group: 'Metadata' }
				];
				
				const currentRequired = node.config.requiredProperties || [];
				const currentForbidden = node.config.forbiddenProperties || [];
				const requireAll = node.config.requireAll !== false;
				const lastActivityConfig = node.config.lastActivityFilter || {};
				let lastActivityEnabled = !!lastActivityConfig.enabled;
				const lastActivityMode = lastActivityConfig.mode === 'older' ? 'older' : 'within';
				const lastActivityAmount = lastActivityConfig.amount ?? 10;
				const lastActivityUnit = lastActivityConfig.unit || 'minutes';
				const firstTimeChecked = currentRequired.includes('firsttime');

				// If first-time chatter is required, disable last-activity filter to keep mutual exclusivity
				if (firstTimeChecked && lastActivityEnabled) {
					lastActivityEnabled = false;
					if (node.config && node.config.lastActivityFilter) {
						node.config.lastActivityFilter.enabled = false;
					}
				}
				
				// Group properties by category
				const groupedProps = {};
				messagePropertyOptions.forEach(opt => {
					if (!groupedProps[opt.group]) groupedProps[opt.group] = [];
					groupedProps[opt.group].push(opt);
				});
				
				html += `
					<div class="property-group">
						<label class="property-label">Logic Mode</label>
						<div style="margin: 5px 0;">
							<label><input type="radio" name="prop-requireAll" value="true" ${requireAll ? 'checked' : ''}> Require ALL checked properties</label><br>
							<label><input type="radio" name="prop-requireAll" value="false" ${!requireAll ? 'checked' : ''}> Require ANY checked property</label>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">✓ Required Properties (must exist)</label>
						<div style="max-height: 200px; overflow-y: auto; border: 1px solid #444; padding: 5px; background: #2a2a2a;">`;
				
				Object.entries(groupedProps).forEach(([group, props]) => {
					html += `<div style="margin-bottom: 10px;"><strong style="color: #888;">${group}:</strong><br>`;
					props.forEach(prop => {
						const isChecked = currentRequired.includes(prop.value);
						const tooltip = prop.tooltip ? ` title="${prop.tooltip}"` : '';
						const infoIcon = prop.tooltip ? ` <span style="opacity:0.7; cursor: help;" title="${prop.tooltip}">ℹ️</span>` : '';
						html += `<label style="display: block; margin: 2px 0;">
							<input type="checkbox" class="prop-required" value="${prop.value}" ${isChecked ? 'checked' : ''}> 
							<span${tooltip}>${prop.label}</span>${infoIcon}
						</label>`;
					});
					html += `</div>`;
				});
				
				html += `</div></div>
					<div class="property-group">
						<label class="property-label">✗ Forbidden Properties (must NOT exist)</label>
						<div style="max-height: 200px; overflow-y: auto; border: 1px solid #444; padding: 5px; background: #2a2a2a;">`;
				
				Object.entries(groupedProps).forEach(([group, props]) => {
					html += `<div style="margin-bottom: 10px;"><strong style="color: #888;">${group}:</strong><br>`;
					props.forEach(prop => {
						const isChecked = currentForbidden.includes(prop.value);
						const tooltip = prop.tooltip ? ` title="${prop.tooltip}"` : '';
						const infoIcon = prop.tooltip ? ` <span style="opacity:0.7; cursor: help;" title="${prop.tooltip}">ℹ️</span>` : '';
						html += `<label style="display: block; margin: 2px 0;">
							<input type="checkbox" class="prop-forbidden" value="${prop.value}" ${isChecked ? 'checked' : ''}> 
							<span${tooltip}>${prop.label}</span>${infoIcon}
						</label>`;
					});
					html += `</div>`;
				});
				
				html += `</div></div>
					<div class="property-group">
						<label class="property-label">Last Activity (optional)</label>
						<label style="display: block; margin-bottom: 6px;">
							<input type="checkbox" id="prop-lastActivity-enabled" ${lastActivityEnabled ? 'checked' : ''}> Require last activity window
						</label>
						<div id="last-activity-controls" style="display: flex; flex-direction: column; gap: 8px; ${lastActivityEnabled ? '' : 'opacity: 0.6; pointer-events: none;'}">
							<div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
								<label><input type="radio" name="prop-lastActivity-mode" value="within" ${lastActivityMode === 'within' ? 'checked' : ''}> Within</label>
								<label><input type="radio" name="prop-lastActivity-mode" value="older" ${lastActivityMode === 'older' ? 'checked' : ''}> Older than</label>
								<input type="number" class="property-input" id="prop-lastActivity-value" value="${this.escapeHtml(lastActivityAmount)}" min="0" step="1" style="width: 90px;">
								<select class="property-input" id="prop-lastActivity-unit" style="width: 120px;">
									<option value="minutes" ${lastActivityUnit === 'minutes' ? 'selected' : ''}>Minutes</option>
									<option value="hours" ${lastActivityUnit === 'hours' ? 'selected' : ''}>Hours</option>
									<option value="days" ${lastActivityUnit === 'days' ? 'selected' : ''}>Days</option>
								</select>
							</div>
							<div style="display: flex; flex-wrap: wrap; gap: 6px;">
								<button type="button" class="btn btn-ghost btn-small quick-last-activity" data-amount="10" data-unit="minutes">10 min</button>
								<button type="button" class="btn btn-ghost btn-small quick-last-activity" data-amount="30" data-unit="minutes">30 min</button>
								<button type="button" class="btn btn-ghost btn-small quick-last-activity" data-amount="3" data-unit="hours">3 hours</button>
								<button type="button" class="btn btn-ghost btn-small quick-last-activity" data-amount="12" data-unit="hours">12 hours</button>
								<button type="button" class="btn btn-ghost btn-small quick-last-activity" data-amount="1" data-unit="days">1 day</button>
							</div>
							<div class="property-help">Filter by how recently a user last chatted (uses stored lastActivity timestamps; requires “First timers” enabled in global settings). First-time chatters fail this requirement because they have no prior activity timestamp.</div>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">First-time chatter</label>
						<label style="display: block; margin-bottom: 6px;">
							<input type="checkbox" id="prop-firsttime-only" ${firstTimeChecked ? 'checked' : ''} ${lastActivityEnabled ? 'disabled' : ''}> Require first-time chatter
						</label>
						<div class="property-help">Mutually exclusive with “Require last activity window”. Enabling one disables the other.</div>
					</div>
					<div class="property-help">Filter messages based on presence/absence of properties. Required properties must exist and be truthy. Forbidden properties must not exist or be falsy.</div>`;
				break;
			case 'counter': // Counter trigger
				html += `
					<div class="property-group">
						<label class="property-label">Counter Name</label>
						<input type="text" class="property-input" id="prop-counterName" 
							value="${this.escapeHtml(node.config.counterName || 'default')}" placeholder="e.g., donations, messages">
						<div class="property-help">Unique identifier for this counter</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Scope</label>
						<select class="property-input" id="prop-scope">
							<option value="global" ${node.config.scope === 'global' ? 'selected' : ''}>Global (all users)</option>
							<option value="perUser" ${(!node.config.scope || node.config.scope === 'perUser') ? 'selected' : ''}>Per User</option>
							<option value="perSource" ${node.config.scope === 'perSource' ? 'selected' : ''}>Per Source/Channel</option>
							<option value="perUserPerSource" ${node.config.scope === 'perUserPerSource' ? 'selected' : ''}>Per User Per Source</option>
						</select>
						<div class="property-help">How to track counts - globally or separately</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Trigger At Count</label>
						<input type="number" class="property-input" id="prop-threshold" 
							value="${this.escapeHtml(node.config.threshold || 10)}" min="1" step="1">
						<div class="property-help">Fire when counter reaches this value</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Trigger Mode</label>
						<select class="property-input" id="prop-triggerMode">
							<option value="exact" ${(!node.config.triggerMode || node.config.triggerMode === 'exact') ? 'selected' : ''}>Exact match (==)</option>
							<option value="multiple" ${node.config.triggerMode === 'multiple' ? 'selected' : ''}>Every multiple of</option>
							<option value="gte" ${node.config.triggerMode === 'gte' ? 'selected' : ''}>Greater or equal (≥)</option>
						</select>
						<div class="property-help">When to trigger based on count value</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" id="prop-autoReset" 
								${node.config.autoReset ? 'checked' : ''}>
							Auto-reset after trigger
						</label>
						<div class="property-help">Reset counter to 0 after triggering</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Count What</label>
						<select class="property-input" id="prop-countType">
							<option value="messages" ${(!node.config.countType || node.config.countType === 'messages') ? 'selected' : ''}>All messages</option>
							<option value="property" ${node.config.countType === 'property' ? 'selected' : ''}>Messages with property</option>
							<option value="value" ${node.config.countType === 'value' ? 'selected' : ''}>Property value sum</option>
						</select>
					</div>
					
					<div class="property-group" id="counter-property-group" style="${node.config.countType === 'property' || node.config.countType === 'value' ? '' : 'display: none;'}">
						<label class="property-label">Property Name</label>
						<input type="text" class="property-input" id="prop-propertyName" 
							value="${this.escapeHtml(node.config.propertyName || 'hasDonation')}" placeholder="e.g., hasDonation, amount">
						<div class="property-help">Which property to check/sum</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Reset After (seconds)</label>
						<input type="number" class="property-input" id="prop-resetAfterMs" 
							value="${(node.config.resetAfterMs || 0) / 1000}" min="0" step="1">
						<div class="property-help">Auto-reset after inactivity (0 = never)</div>
					</div>
					
					<details style="margin-top: 10px;">
						<summary style="cursor: pointer; color: #888;">Use Cases & Examples</summary>
						<div style="margin-top: 10px; padding: 10px; background: #2a2a2a; border-radius: 4px;">
							<strong>10th Message Reward:</strong> Every 10 messages from a user<br>
							<strong>Donation Goal:</strong> Sum donations until $100 reached<br>
							<strong>Spam Detection:</strong> User sends 5+ messages in 30 seconds<br>
							<strong>Engagement Milestone:</strong> 100 total chat messages<br>
							<strong>Command Cooldown:</strong> Allow command every 3 uses
						</div>
					</details>`;
				break;
			case 'userPool': // User Pool trigger
				html += `
					<div class="property-group">
						<label class="property-label">Pool Name</label>
						<input type="text" class="property-input" id="prop-poolName" 
							value="${this.escapeHtml(node.config.poolName || 'default')}" placeholder="e.g., giveaway, raffle">
						<div class="property-help">Unique identifier for this pool</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Maximum Users</label>
						<input type="number" class="property-input" id="prop-maxUsers" 
							value="${this.escapeHtml(node.config.maxUsers || 10)}" min="1" step="1">
						<div class="property-help">Trigger when pool reaches this many users</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" id="prop-requireEntry" 
								${node.config.requireEntry !== false ? 'checked' : ''}>
							Require Entry Keyword
						</label>
						<div class="property-help">Users must use keyword to enter pool</div>
					</div>
					
					<div class="property-group" id="pool-keyword-group" style="${node.config.requireEntry !== false ? '' : 'display: none;'}">
						<label class="property-label">Entry Keyword</label>
						<input type="text" class="property-input" id="prop-entryKeyword" 
							value="${this.escapeHtml(node.config.entryKeyword || '!enter')}" placeholder="e.g., !enter, !join">
						<div class="property-help">Keyword users must type to enter pool</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Scope</label>
						<select class="property-input" id="prop-scope">
							<option value="global" ${(!node.config.scope || node.config.scope === 'global') ? 'selected' : ''}>Global (all sources)</option>
							<option value="perSource" ${node.config.scope === 'perSource' ? 'selected' : ''}>Per Source/Channel</option>
						</select>
						<div class="property-help">Track pool globally or per channel</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" class="property-input" id="prop-resetOnFull"
								${node.config.resetOnFull ? 'checked' : ''}>
							Auto-reset when full
						</label>
						<div class="property-help">Clear pool after triggering</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" id="prop-allowReentry" 
								${node.config.allowReentry ? 'checked' : ''}>
							Allow Re-entry
						</label>
						<div class="property-help">Let users enter pool multiple times</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Reset After (seconds)</label>
						<input type="number" class="property-input" id="prop-resetAfterMs" 
							value="${(node.config.resetAfterMs || 0) / 1000}" min="0" step="1">
						<div class="property-help">Clear pool after inactivity (0 = never)</div>
					</div>
					
					<details style="margin-top: 10px;">
						<summary style="cursor: pointer; color: #888;">Use Cases & Examples</summary>
						<div style="margin-top: 10px; padding: 10px; background: #2a2a2a; border-radius: 4px;">
							<strong>Giveaway:</strong> 10 users, !enter keyword, reset on full<br>
							<strong>Waiting List:</strong> 5 users, no keyword, per source<br>
							<strong>Team Selection:</strong> 2 teams of 5, different pool names<br>
							<strong>Raffle:</strong> 100 users, !raffle keyword, allow reentry<br>
							<strong>Queue System:</strong> 3 users, !next keyword, auto-reset
						</div>
					</details>`;
				break;
			case 'accumulator': // Accumulator trigger
				html += `
					<div class="property-group">
						<label class="property-label">Accumulator Name</label>
						<input type="text" class="property-input" id="prop-accumulatorName" 
							value="${this.escapeHtml(node.config.accumulatorName || 'default')}" placeholder="e.g., donations, points">
						<div class="property-help">Unique identifier for this accumulator</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Operation</label>
						<select class="property-input" id="prop-operation">
							<option value="sum" ${(!node.config.operation || node.config.operation === 'sum') ? 'selected' : ''}>Sum</option>
							<option value="avg" ${node.config.operation === 'avg' ? 'selected' : ''}>Average</option>
							<option value="max" ${node.config.operation === 'max' ? 'selected' : ''}>Maximum</option>
							<option value="min" ${node.config.operation === 'min' ? 'selected' : ''}>Minimum</option>
							<option value="count" ${node.config.operation === 'count' ? 'selected' : ''}>Count</option>
						</select>
						<div class="property-help">How to accumulate values</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Property Name</label>
						<input type="text" class="property-input" id="prop-propertyName" 
							value="${this.escapeHtml(node.config.propertyName || 'amount')}" placeholder="e.g., amount, donoValue">
						<div class="property-help">Message property to accumulate</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Trigger Condition</label>
						<div style="display: flex; gap: 10px; align-items: center;">
							<select class="property-input" id="prop-triggerMode" style="width: auto;">
								<option value="gte" ${(!node.config.triggerMode || node.config.triggerMode === 'gte') ? 'selected' : ''}>≥ Greater or equal</option>
								<option value="exact" ${node.config.triggerMode === 'exact' ? 'selected' : ''}>= Exactly equal</option>
								<option value="lte" ${node.config.triggerMode === 'lte' ? 'selected' : ''}>≤ Less or equal</option>
							</select>
							<input type="number" class="property-input" id="prop-threshold" 
								value="${this.escapeHtml(node.config.threshold || 100)}" min="0" step="1" style="width: 100px;">
						</div>
						<div class="property-help">Trigger when accumulated value meets condition</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Scope</label>
						<select class="property-input" id="prop-scope">
							<option value="global" ${(!node.config.scope || node.config.scope === 'global') ? 'selected' : ''}>Global (all users)</option>
							<option value="perUser" ${node.config.scope === 'perUser' ? 'selected' : ''}>Per User</option>
							<option value="perSource" ${node.config.scope === 'perSource' ? 'selected' : ''}>Per Source/Channel</option>
							<option value="perUserPerSource" ${node.config.scope === 'perUserPerSource' ? 'selected' : ''}>Per User Per Source</option>
						</select>
						<div class="property-help">Track accumulation globally or separately</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" class="property-input" id="prop-autoReset"
								${node.config.autoReset ? 'checked' : ''}>
							Auto-reset after trigger
						</label>
						<div class="property-help">Reset accumulator to 0 after triggering</div>
					</div>
					
					<div class="property-group">
						<label class="property-label">Reset After (seconds)</label>
						<input type="number" class="property-input" id="prop-resetAfterMs" 
							value="${(node.config.resetAfterMs || 0) / 1000}" min="0" step="1">
						<div class="property-help">Auto-reset after inactivity (0 = never)</div>
					</div>
					
					<details style="margin-top: 10px;">
						<summary style="cursor: pointer; color: #888;">Use Cases & Examples</summary>
						<div style="margin-top: 10px; padding: 10px; background: #2a2a2a; border-radius: 4px;">
							<strong>Donation Goal:</strong> Sum donations until $100 reached<br>
							<strong>Average Viewer Time:</strong> Track average time property<br>
							<strong>Peak Viewers:</strong> Track maximum viewer count<br>
							<strong>Minimum Bid:</strong> Track lowest bid amount<br>
							<strong>Total Messages:</strong> Count all messages (operation: count)
						</div>
					</details>`;
				break;
			// --- Custom JS Trigger ---
			case 'customJs': // Assuming 'customJs' can be a trigger, action, or logic type based on context
				if (!this.eventFlowSystem.customJsEvalSupported) {
					html += `<div class="property-group"><div class="property-help" style="color:#f0ad4e;">Custom Code execution is disabled in extension mode due browser CSP restrictions. Use SSApp desktop.</div></div>`;
				}
				if (node.type === 'trigger') {
					 html += `<div class="property-group"><label class="property-label" for="prop-code">JavaScript Code</label><textarea class="property-input" id="prop-code" rows="10" spellcheck="false"></textarea>
							 <button type="button" class="btn btn-primary custom-code-editor-launch" id="open-custom-code-editor-btn">Open Code Editor</button>
							 <div class="property-help">Return true/false. \`message\` and \`convertCurrency(value, target, source)\` are available.</div></div>`;
				} else if (node.type === 'action') { // Custom JS Action
					 html += `<div class="property-group"><label class="property-label" for="prop-code">JavaScript Code</label><textarea class="property-input" id="prop-code" rows="10" spellcheck="false"></textarea>
							 <button type="button" class="btn btn-primary custom-code-editor-launch" id="open-custom-code-editor-btn">Open Code Editor</button>
							 <div class="property-help">\`message\`, \`result\`, and \`convertCurrency(value, target, source)\` are available. Return an object like \`{ modified: boolean, message: object, blocked: boolean }\`.</div></div>`;
				}
				// Potentially add a case for customJs if it were a logic node type
				break;

			// --- Action Cases ---
			case 'blockMessage':
				html += `<p class="property-help">Blocks the message immediately and continues processing downstream actions asynchronously in the background. The message will not be displayed.</p>`;
				break;
			case 'returnMessage':
				html += `<p class="property-help">Returns the message immediately for display, then continues processing downstream actions asynchronously in the background. Use this when you want the message to appear right away while other actions (like delays, OBS toggles) continue running.</p>`;
				break;
			case 'continueAsync':
				html += `<p class="property-help">Forks execution: the rest of this flow continues asynchronously in the background while other flows can proceed. Does not return or block the message - use this when you want parallel processing without affecting message display.</p>`;
				break;
			case 'modifyMessage':
				html += `<div class="property-group"><label class="property-label">New Message Content</label><textarea class="property-input" id="prop-newMessage" rows="3">${this.escapeHtml(node.config.newMessage || '')}</textarea><div class="property-help">Placeholders like {username}, {message}, etc. can be used.</div></div>`;
				break;
			case 'addPrefix':
				html += `<div class="property-group"><label class="property-label">Prefix Text</label><input type="text" class="property-input" id="prop-prefix" value="${this.escapeHtml(node.config.prefix || '')}"><div class="property-help">Text to add before the message. Supports {username}, {source} placeholders.</div></div>`;
				break;
			case 'addSuffix':
				html += `<div class="property-group"><label class="property-label">Suffix Text</label><input type="text" class="property-input" id="prop-suffix" value="${this.escapeHtml(node.config.suffix || '')}"><div class="property-help">Text to add after the message. Supports {username}, {source} placeholders.</div></div>`;
				break;
			case 'findReplace':
				html += `<div class="property-group"><label class="property-label">Find Text</label><input type="text" class="property-input" id="prop-find" value="${this.escapeHtml(node.config.find || '')}"></div>
						 <div class="property-group"><label class="property-label">Replace With</label><input type="text" class="property-input" id="prop-replace" value="${this.escapeHtml(node.config.replace || '')}"></div>
						 <div class="property-group"><label class="property-label"><input type="checkbox" id="prop-caseSensitive" ${node.config.caseSensitive ? 'checked' : ''}> Case Sensitive</label></div>`;
				break;
			case 'removeText':
				html += `<div class="property-group">
							<label class="property-label">Remove Type</label>
							<select class="property-input" id="prop-removeType">
								<option value="removeFirst" ${node.config.removeType === 'removeFirst' ? 'selected' : ''}>Remove First Characters</option>
								<option value="removeCommand" ${node.config.removeType === 'removeCommand' ? 'selected' : ''}>Remove First Word/Command</option>
								<option value="removeUntil" ${node.config.removeType === 'removeUntil' ? 'selected' : ''}>Remove Until Text</option>
								<option value="removePrefix" ${node.config.removeType === 'removePrefix' ? 'selected' : ''}>Remove Specific Prefix</option>
								<option value="trimWhitespace" ${node.config.removeType === 'trimWhitespace' ? 'selected' : ''}>Trim Whitespace</option>
							</select>
							<div class="property-help">Choose how to remove text from the message</div>
						</div>`;
				
				// Show additional fields based on removeType
				if (node.config.removeType === 'removeFirst') {
					html += `<div class="property-group">
								<label class="property-label">Number of Characters</label>
								<input type="number" class="property-input" id="prop-count" value="${this.escapeHtml(node.config.count || 1)}" min="1">
								<div class="property-help">How many characters to remove from the start</div>
							</div>`;
				} else if (node.config.removeType === 'removeUntil') {
					html += `<div class="property-group">
								<label class="property-label">Remove Until (and including)</label>
								<input type="text" class="property-input" id="prop-untilText" value="${this.escapeHtml(node.config.untilText || '')}">
								<div class="property-help">Remove everything up to and including this text</div>
							</div>`;
				} else if (node.config.removeType === 'removePrefix') {
					html += `<div class="property-group">
								<label class="property-label">Prefix to Remove</label>
								<input type="text" class="property-input" id="prop-prefix" value="${this.escapeHtml(node.config.prefix || '')}">
								<div class="property-help">Only removes if message starts with this exact text</div>
							</div>`;
				}
				break;
            case 'setProperty': {
                const commonProperties = [
                    { value: 'custom', label: '-- Custom Property --' },
                    // Styling
                    { value: 'nameColor', label: 'Name Color', type: 'color' },
                    { value: 'backgroundColor', label: 'Background Color', type: 'color' },
                    { value: 'textColor', label: 'Text Color', type: 'color' },
                    // Message basics
                    { value: 'chatmessage', label: 'Chat Message', type: 'text' },
                    { value: 'chatname', label: 'Username (chatname)', type: 'text' },
                    { value: 'type', label: 'Source Type (platform)', type: 'text' },
                    { value: 'sourceName', label: 'Source / Channel Name', type: 'text' },
                    { value: 'userid', label: 'User ID', type: 'text' },
                    // Media
                    { value: 'chatimg', label: 'Avatar URL (chatimg)', type: 'url' },
                    { value: 'contentimg', label: 'Content Image / Video (contentimg)', type: 'url' },
                    { value: 'sourceImg', label: 'Source Icon URL', type: 'url' },
                    // Event & metadata
                    { value: 'title', label: 'Event Title', type: 'text' },
                    { value: 'subtitle', label: 'Event Subtitle', type: 'text' },
                    { value: 'membership', label: 'Membership Details', type: 'text' },
                    { value: 'hasDonation', label: 'Donation Amount (hasDonation)', type: 'text' },
                    { value: 'event', label: 'Event Flag / Name', type: 'text' },
                    // Status flags
                    { value: 'mod', label: 'Is Moderator', type: 'boolean' },
                    { value: 'vip', label: 'Is VIP', type: 'boolean' },
                    { value: 'verified', label: 'Is Verified', type: 'boolean' },
                    { value: 'bot', label: 'Is Bot', type: 'boolean' },
                    { value: 'host', label: 'Is Host', type: 'boolean' },
                    { value: 'admin', label: 'Is Admin', type: 'boolean' },
                    { value: 'question', label: 'Is Question', type: 'boolean' },
                    { value: 'private', label: 'Is Private / DM', type: 'boolean' },
                    { /* Chat body representation only: true is literal text without added HTML; false permits sanitized HTML. This is not a trust flag for other fields. */ value: 'textonly', label: 'Text-only Message', type: 'boolean' }
                ];
                
                const selectedProp = commonProperties.find(p => p.value === node.config.property);
                const isCustom = !selectedProp || node.config.property === 'custom';
                const propType = selectedProp?.type || 'text';
                
                html += `
                    <div class="property-group">
                        <label class="property-label">Property to Set</label>
                        <select class="property-input" id="prop-property-select">
                            ${commonProperties.map(prop => 
                                `<option value="${prop.value}" ${node.config.property === prop.value ? 'selected' : ''}>
                                    ${prop.label}
                                </option>`
                            ).join('')}
                        </select>
                    </div>
                    
                    <div class="property-group" id="custom-property-name" style="${isCustom ? '' : 'display: none;'}">
                        <label class="property-label">Custom Property Name</label>
                        <input type="text" class="property-input" id="prop-property" 
                            value="${this.escapeHtml(isCustom ? (node.config.property || '') : '')}"
                            placeholder="e.g., customBadge, priority">
                        <div class="property-help">Enter the exact property name</div>
                    </div>
                    
                    <div class="property-group">
                        <label class="property-label">Value</label>`;
                
                // Different input types based on property type
                if (propType === 'color' && node.config.property !== 'custom') {
                    const colorPresets = [
                        { color: '#FF0000', name: 'Red' },
                        { color: '#00FF00', name: 'Green' },
                        { color: '#0000FF', name: 'Blue' },
                        { color: '#FFFF00', name: 'Yellow' },
                        { color: '#FF00FF', name: 'Magenta' },
                        { color: '#00FFFF', name: 'Cyan' },
                        { color: '#FFA500', name: 'Orange' },
                        { color: '#800080', name: 'Purple' },
                        { color: '#FFC0CB', name: 'Pink' },
                        { color: '#FFFFFF', name: 'White' },
                        { color: '#000000', name: 'Black' },
                        { color: '#808080', name: 'Gray' }
                    ];
                    
                    html += `
                        <div style="display: flex; gap: 10px; align-items: center;">
                            <input type="color" class="property-input" id="prop-value-color" 
                                value="${typeof node.config.value === 'string' && node.config.value.startsWith('#') ? this.escapeHtml(node.config.value) : '#FF0000'}"
                                style="width: 60px; height: 35px;">
                            <input type="text" class="property-input" id="prop-value" 
                                value="${this.escapeHtml(node.config.value || '#FF0000')}"
                                placeholder="#FF0000 or red or {source}_color"
                                style="flex: 1;">
                        </div>
                        <div class="property-help">Pick a color, use hex code, color name, or template like "{source}_color"</div>
                        <div style="margin-top: 10px;">
                            <label class="property-label">Quick Colors:</label>
                            <div style="display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px;">
                                ${colorPresets.map(preset => 
                                    `<button type="button" class="color-preset-btn" 
                                        data-color="${preset.color}" 
                                        style="background: ${preset.color}; width: 30px; height: 30px; border: 1px solid #555; cursor: pointer; border-radius: 4px;"
                                        title="${preset.name}"></button>`
                                ).join('')}
                            </div>
                        </div>`;
                } else if (propType === 'boolean') {
                    html += `
                        <select class="property-input" id="prop-value">
                            <option value="true" ${node.config.value === true || node.config.value === 'true' ? 'selected' : ''}>True</option>
                            <option value="false" ${node.config.value === false || node.config.value === 'false' ? 'selected' : ''}>False</option>
                        </select>
                        <div class="property-help">Set boolean flag</div>`;
                } else {
                    html += `
                        <input type="text" class="property-input" id="prop-value" 
                            value="${this.escapeHtml(node.config.value || '')}"
                            placeholder="${propType === 'url' ? 'https://example.com/image.png' : 'Enter value or use {username}, {source}, etc.'}">
                        <div class="property-help">Can use template variables: {username}, {source}, {message}, {type}</div>
                        ${propType === 'url' ? '<div class="property-help"><a href="https://fileuploads.socialstream.ninja/popup/upload" target="_blank" rel="noopener noreferrer">Upload an image and copy its URL</a></div>' : ''}`;
                }
                
                html += `</div>
                    
                    <details style="margin-top: 10px;">
                        <summary style="cursor: pointer; color: #888;">Examples & Use Cases</summary>
                        <div style="margin-top: 10px; padding: 10px; background: #2a2a2a; border-radius: 4px;">
                            <strong>Conditional Styling:</strong><br>
                            • Use with "From Source" trigger<br>
                            • Set different colors per platform
                    </div>
                    </details>`;
                break;
            }
            case 'featureMessage':
                html += `<div class="property-group">
                    <p class="property-help">Immediately features the triggering message in the dock and featured overlay, matching a manual click in the chat list.</p>
                    <div class="property-help">Use with a trigger like “Message Starts With” or “Channel Points” to auto-feature specific messages.</div>
                </div>`;
                break;
            case 'muteSender':
                html += `<div class="property-group"><label class="property-label" for="prop-duration">Mute duration (seconds)</label>
                    <input type="number" class="property-input" id="prop-duration" min="1" max="1209600" value="${Number(node.config.duration) || 600}"></div>`;
                break;
            case 'banSender':
                html += '<p class="property-help">Blocks the triggering sender in SSN and requests a channel ban when ban sync is on.</p>';
                break;
            case 'platformBanUser': {
                html += `<div class="property-group">
                    <label class="property-label" for="prop-command">Command</label>
                    <input type="text" class="property-input" id="prop-command" value="${this.escapeHtml(node.config.command || '!getout')}" placeholder="!getout">
                    <p class="property-help">Bans on the command's platform. Connect a sound after this action to play it when the ban succeeds.</p>
                    <a href="${this.escapeHtml(this.resolveGuideTarget('event-flow'))}#platform-ban-command" target="_blank" rel="noopener">Setup guide</a>
                </div>`;
                break;
            }
            case 'pinMessage': {
                const pinConfig = node.config || {};
                const pinMode = pinConfig.mode || 'pin';
                html += `<div class="property-group">
                            <label class="property-label">Dock Pin Action</label>
                            <select class="property-input" id="prop-mode">
                                <option value="pin" ${pinMode === 'pin' ? 'selected' : ''}>Pin triggering message</option>
                                <option value="unpin" ${pinMode === 'unpin' ? 'selected' : ''}>Unpin message by ID</option>
                                <option value="nextPinned" ${pinMode === 'nextPinned' ? 'selected' : ''}>Feature next pinned message</option>
                            </select>
                            <div class="property-help">Pins the incoming dock row, unpins an existing dock row, or shows the next pinned row.</div>
                        </div>
                        <div class="property-group" id="pin-message-id-group" style="${pinMode === 'nextPinned' ? 'display:none;' : ''}">
                            <label class="property-label">Message ID</label>
                            <input type="text" class="property-input" id="prop-messageId" value="${this.escapeHtml(pinConfig.messageId || '{id}')}">
                            <div class="property-help">Use <code>{id}</code> for the triggering message, or a template/custom ID for delayed actions.</div>
                        </div>
                        <div class="property-group">
                            <label class="property-label">Dock Label (optional)</label>
                            <input type="text" class="property-input" id="prop-target" value="${this.escapeHtml(pinConfig.target || '')}" placeholder="moderator-dock">
                            <div class="property-help">Leave blank for all docks. Set this only for a custom-labeled dock.</div>
                        </div>`;
                break;
            }
            case 'sendMessage':
				// Send Message allows sending generated messages (e.g., thank you messages, announcements)
				const sendDestinations = [
					{ value: 'reply', label: '↩️ Reply to Source' },
					{ value: 'all', label: '📢 All Platforms (Including Source)' },
					{ value: 'all-except-source', label: '🔄 All Platforms (Excluding Source)' },
					{ value: 'youtube', label: 'YouTube' },
					{ value: 'youtubeshorts', label: 'YouTube Shorts' },
					{ value: 'discord', label: 'Discord' },
					{ value: 'twitch', label: 'Twitch' },
					{ value: 'kick', label: 'Kick' },
					{ value: 'facebook', label: 'Facebook' },
					{ value: 'instagram', label: 'Instagram' },
					{ value: 'instagramlive', label: 'Instagram Live' },
					{ value: 'tiktok', label: 'TikTok' },
					{ value: 'x', label: 'X (Twitter)' },
					{ value: 'rumble', label: 'Rumble' },
					{ value: 'odysee', label: 'Odysee' },
					{ value: 'dlive', label: 'DLive' },
					{ value: 'telegram', label: 'Telegram' },
					{ value: 'whatsapp', label: 'WhatsApp' },
					{ value: 'zoom', label: 'Zoom' },
					{ value: 'teams', label: 'Teams' },
					{ value: 'slack', label: 'Slack' },
					{ value: 'vimeo', label: 'Vimeo' },
					{ value: 'bigo', label: 'Bigo Live' },
					{ value: 'bilibili', label: 'Bilibili' },
					{ value: 'chzzk', label: 'CHZZK' },
					{ value: 'nicovideo', label: 'Niconico' },
					{ value: 'picarto', label: 'Picarto' },
					{ value: 'chaturbate', label: 'Chaturbate' },
					{ value: 'custom', label: '🔧 Custom...' }
				];
				
				const isCustomSend = node.config.destination && !sendDestinations.find(p => p.value === node.config.destination);
				if (!node.config.destination) sendDestinations.unshift({ value: '', label: 'Default routing' });
                const currentSendDestination = isCustomSend ? 'custom' : (node.config.destination || '');
				
				html += `<div class="property-group">
							<label class="property-label">Send To</label>
							<select class="property-input" id="prop-destination-select">
								${sendDestinations.map(p => `<option value="${p.value}" ${currentSendDestination === p.value ? 'selected' : ''}>${p.label}</option>`).join('')}
							</select>
							<input type="text" class="property-input" id="prop-destination-custom" 
								   value="${this.escapeHtml(isCustomSend ? node.config.destination : '')}"
								   style="display: ${currentSendDestination === 'custom' ? 'block' : 'none'}; margin-top: 5px;"
								   placeholder="Enter custom destination (e.g., 'youtube', 'channel_name')">
                    <div class="property-help">Send generated messages (e.g., "Thank you" for donations, announcements, bot responses).</div>
                </div>
                <div class="property-group"><label class="property-label">Message Template</label><textarea class="property-input" id="prop-template" rows="3">${this.escapeHtml(this.eventFlowSystem.getChatMessageTemplate(node))}</textarea><div class="property-help">Use {username}, {message}, {source} placeholders</div></div>
                <div class="property-group"><label class="property-label">Timeout (ms)</label><input type="number" class="property-input" id="prop-timeout" value="${this.escapeHtml(node.config.timeout ?? 1000)}"><div class="property-help">Delay before sending (0 for immediate).</div></div>
                <div class="property-group">
                    <label class="property-label">Sanitization Mode</label>
                    <select class="property-input" id="prop-sanitizeMode">
                        <option value="safe" ${(node.config.sanitizeMode || 'safe') === 'safe' ? 'selected' : ''}>Safe - Full sanitization (default)</option>
                        <option value="preserveUrls" ${node.config.sanitizeMode === 'preserveUrls' ? 'selected' : ''}>Preserve URLs - Keep dots</option>
                        <option value="raw" ${node.config.sanitizeMode === 'raw' ? 'selected' : ''}>Raw - HTML stripping only</option>
                    </select>
                    <div class="property-help">Safe strips dots/commands to prevent loops. Preserve URLs keeps dots intact. Raw only removes HTML tags.</div>
                </div>
                <div id="sanitize-warning" style="display:${(node.config.sanitizeMode || 'safe') !== 'safe' ? 'block' : 'none'}; color: #ff6b6b; padding: 5px 0; font-size: 12px;">
                    ⚠️ Non-safe modes may cause reflection mismatches if platforms modify your message (URL shortening, etc.)
                </div>
                <div class="property-help">Destinations: <strong>Reply to Source</strong> posts back only to the originating tab; <strong>All</strong> includes the source; <strong>All (Excluding Source)</strong> prevents posting back to the origin.</div>
                <div class="property-help">Reflections: Sent messages are tagged as reflections when they re‑enter via the extension (to avoid loops). Add a <strong>Reflection Filter</strong> node in this flow to control whether those reflected posts appear in the dock/overlays: <em>Block All</em> hides them, <em>Allow First</em> lets only the first show within the window, <em>Allow All</em> shows all. The filter does not change sending; it only controls display on re‑ingest.</div>`;
				break;
            case 'relay':
                // Relay is for forwarding chat messages to other platforms
				const relayPlatforms = [
					{ value: '', label: 'All Platforms (Excluding Source)' },
					{ value: 'youtube', label: 'YouTube' },
					{ value: 'youtubeshorts', label: 'YouTube Shorts' },
					{ value: 'discord', label: 'Discord' },
					{ value: 'twitch', label: 'Twitch' },
					{ value: 'kick', label: 'Kick' },
					{ value: 'facebook', label: 'Facebook' },
					{ value: 'instagram', label: 'Instagram' },
					{ value: 'instagramlive', label: 'Instagram Live' },
					{ value: 'tiktok', label: 'TikTok' },
					{ value: 'x', label: 'X (Twitter)' },
					{ value: 'rumble', label: 'Rumble' },
					{ value: 'odysee', label: 'Odysee' },
					{ value: 'dlive', label: 'DLive' },
					{ value: 'telegram', label: 'Telegram' },
					{ value: 'whatsapp', label: 'WhatsApp' },
					{ value: 'zoom', label: 'Zoom' },
					{ value: 'teams', label: 'Teams' },
					{ value: 'slack', label: 'Slack' },
					{ value: 'vimeo', label: 'Vimeo' },
					{ value: 'bigo', label: 'Bigo Live' },
					{ value: 'bilibili', label: 'Bilibili' },
					{ value: 'chzzk', label: 'CHZZK' },
					{ value: 'nicovideo', label: 'Niconico' },
					{ value: 'picarto', label: 'Picarto' },
					{ value: 'chaturbate', label: 'Chaturbate' },
					{ value: 'custom', label: '🔧 Custom...' }
				];
				
				const isCustomRelayDest = node.config.destination && !relayPlatforms.find(p => p.value === node.config.destination);
				const currentDestination = isCustomRelayDest ? 'custom' : (node.config.destination || '');
				
				html += `<div class="property-group">
							<label class="property-label">Relay Destination</label>
							<select class="property-input" id="prop-destination-select">
								${relayPlatforms.map(p => `<option value="${p.value}" ${currentDestination === p.value ? 'selected' : ''}>${p.label}</option>`).join('')}
							</select>
							<input type="text" class="property-input" id="prop-destination-custom" 
								   value="${this.escapeHtml(isCustomRelayDest ? node.config.destination : '')}"
								   style="display: ${currentDestination === 'custom' ? 'block' : 'none'}; margin-top: 5px;"
								   placeholder="Enter custom destination (e.g., 'youtube', 'channel_name')">
                    <div class="property-help">Relays chat messages to other platforms. Source is always excluded to prevent loops.</div>
                </div>
                <div class="property-group"><label class="property-label">Message Template</label><textarea class="property-input" id="prop-template" rows="3">${this.escapeHtml(this.eventFlowSystem.getChatMessageTemplate(node))}</textarea></div>
                <div class="property-group"><label class="property-label">Timeout (ms)</label><input type="number" class="property-input" id="prop-timeout" value="${this.escapeHtml(node.config.timeout ?? 1000)}"><div class="property-help">Delay before sending (0 for immediate).</div></div>
                <div class="property-help">Behavior: Relayed chats are injected to target platform(s) and are tagged as reflections when read back by the extension. They won’t be re‑relayed. To control whether those reflections appear in the dock/overlays, add a <strong>Reflection Filter</strong> node to this flow. The filter doesn’t change what gets relayed; it only decides if the “echo” is shown after it comes back.</div>
                <div class="property-help">Destinations: Default <strong>All Platforms (Excluding Source)</strong> prevents echo loops. When targeting a specific platform, the origin tab is still excluded (using the source tab ID) to avoid posting back to origin.</div>`;
                break;

            case 'reflectionFilter':
                // Reflection control for Event Flow
                {
                    const policy = node.config.policy || 'block-all';
                    const sourceMode = node.config.sourceMode || 'none';
                    const windowMs = node.config.windowMs ?? 10000;
                    const sourceTypesText = (node.config.sourceTypes || '').toString();
                    html += `
                        <div class="property-group">
                            <label class="property-label">Reflection Policy</label>
                            <select class="property-input" id="prop-policy">
                                <option value="block-all" ${policy === 'block-all' ? 'selected' : ''}>Block All Reflections</option>
                                <option value="allow-first" ${policy === 'allow-first' ? 'selected' : ''}>Allow First Only (windowed)</option>
                                <option value="allow-all" ${policy === 'allow-all' ? 'selected' : ''}>Allow All Reflections</option>
                            </select>
                        </div>
                        <div class="property-group" id="reflection-window-group" style="${policy === 'allow-first' ? '' : 'display:none;'}">
                            <label class="property-label">First-Only Window (ms)</label>
                            <input type="number" class="property-input" id="prop-windowMs" value="${this.escapeHtml(windowMs)}" min="100" step="100">
                            <div class="property-help">How long to treat the first matching reflection as allowed before blocking repeats.</div>
                        </div>
                        <div class="property-group">
                            <label class="property-label">Source Type Filter</label>
                            <select class="property-input" id="prop-sourceMode">
                                <option value="none" ${sourceMode === 'none' ? 'selected' : ''}>No Source Filter</option>
                                <option value="allow" ${sourceMode === 'allow' ? 'selected' : ''}>Allow Only Listed</option>
                                <option value="block" ${sourceMode === 'block' ? 'selected' : ''}>Block Listed</option>
                            </select>
                            <input type="text" class="property-input" id="prop-sourceTypes" value="${this.escapeHtml(sourceTypesText)}" placeholder="Comma-separated types (e.g., youtube,twitch)">
                            <div class="property-help">Type values match message.type (youtube, twitch, kick, discord, etc.).</div>
                        </div>
                        <div class="property-group">
                            <div class="property-help"><strong>How it works with Relay/Send:</strong> This action applies only to <em>reflections</em> — messages previously sent/relayed by this system and then re‑ingested. Place it early in the flow to control dock/overlay visibility of relayed posts: <em>Block All</em> hides every reflection; <em>Allow First</em> shows one per window; <em>Allow All</em> shows all. It does not affect original incoming messages, and it does not change what Relay/Send transmit — those actions already skip when processing reflections.</div>
                            <div class="property-help">Global filters (e.g., “First Source Only”) remain unchanged and apply independently.</div>
                        </div>`;
                }
                break;
			case 'printThermal':
				html += `
					<div class="property-group">
						<label class="property-label">Label text</label>
						<textarea class="property-input" id="prop-text" rows="4" placeholder="{username}\n{donation}">${this.escapeHtml(node.config.text ?? '{username}\n{donation}')}</textarea>
						<div class="property-help">Use single braces: {username}, {message}, or fields from earlier nodes. New lines print on new lines.</div>
					</div>
					<div class="property-group">
						<label class="property-label">Text appearance</label>
						<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
							<label>Size (pt)<input type="number" class="property-input" id="prop-fontSize" value="${this.escapeHtml(node.config.fontSize ?? 18)}" min="6" max="96" step="1"></label>
							<label>Line spacing<input type="number" class="property-input" id="prop-lineHeight" value="${this.escapeHtml(node.config.lineHeight ?? 1.15)}" min="0.8" max="3" step="0.05"></label>
							<label>Font<input type="text" class="property-input" id="prop-fontFamily" value="${this.escapeHtml(node.config.fontFamily || 'monospace')}"></label>
							<label>Weight<select class="property-input" id="prop-fontWeight"><option value="bold" ${!['normal', 'selected'].includes(node.config.fontWeight) ? 'selected' : ''}>All bold</option><option value="normal" ${node.config.fontWeight === 'normal' ? 'selected' : ''}>Normal</option><option value="selected" ${node.config.fontWeight === 'selected' ? 'selected' : ''}>Selected text</option></select></label>
							<label>Alignment<select class="property-input" id="prop-textAlign"><option value="left" ${node.config.textAlign === 'left' ? 'selected' : ''}>Left</option><option value="center" ${node.config.textAlign !== 'left' && node.config.textAlign !== 'right' ? 'selected' : ''}>Center</option><option value="right" ${node.config.textAlign === 'right' ? 'selected' : ''}>Right</option></select></label>
							<label>Copies<input type="number" class="property-input" id="prop-copies" value="${this.escapeHtml(node.config.copies ?? 1)}" min="1" max="99" step="1"></label>
						</div>
						<div class="property-help">To bold just the supporter, choose Selected text and enter <code>**{username}**</code> above <code>{subtitle}</code>. Commerce events use {subtitle} for product names; {meta.commerce.quantity} prints a known quantity.</div>
					</div>
					<div class="property-group">
						<label class="property-label">Printer override (optional)</label>
						<input type="text" class="property-input" id="prop-printerName" list="eventflow-thermal-printers" value="${this.escapeHtml(node.config.printerName || '')}" placeholder="Use Printer Control setting">
						<datalist id="eventflow-thermal-printers"></datalist>
						<div class="property-help">Leave blank to use Printer Control during live flows, or the Windows default while testing directly in the editor.</div>
					</div>
					<div class="property-group">
						<label class="property-label">Fixed label length override (mm)</label>
						<input type="number" class="property-input" id="prop-labelHeight" value="${this.escapeHtml(node.config.labelHeight ?? 0)}" min="0" max="4000" step="0.1">
						<div class="property-help">0 uses the global setting or content-sized receipt paper. For die-cut labels, enter their exact feed-direction length; fixed labels do not add extra feed.</div>
					</div>
					<div class="property-help">Use <strong>Donation / Tip</strong> for tips and paid gifts, or <strong>Event Type: Purchase</strong> for sales. Check <code>meta.thermalPrintResult.success</code> in later nodes. Test Flow sends a physical label. <a href="../docs/thermal-printer-guide.html" target="_blank" rel="noopener">Printer guide</a></div>`;
				break;
			case 'webhook':
				html += `<div class="property-group"><label class="property-label">URL</label><input type="password" data-private-copy autocomplete="off" class="property-input" id="prop-url" value="${this.escapeHtml(node.config.url || '')}"></div>
						 <div class="property-group"><label class="property-label">Method</label><select class="property-input" id="prop-method">${['POST', 'GET', 'PUT', 'DELETE', 'PATCH'].map(m => `<option value="${m}" ${node.config.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
						 <div class="property-group"><label class="property-label"><input type="checkbox" class="property-input" id="prop-includeMessage" ${node.config.includeMessage !== false ? 'checked' : ''}> Include full message object as JSON body</label></div>
						 <div class="property-group" id="webhook-body-group" style="${node.config.includeMessage !== false ? 'display: none;' : ''};"><label class="property-label">Custom Body (JSON)</label><textarea class="property-input" id="prop-body" rows="5">${this.escapeHtml(node.config.body || '{}')}</textarea><div class="property-help">Used if "Include full message" is unchecked. Event Flow template variables work in JSON string values, such as <code>{username}</code>, <code>{message}</code>, <code>{source}</code>, and <code>{chatimg}</code>.</div></div>
						 <div class="property-group"><label class="property-label"><input type="checkbox" class="property-input" id="prop-syncMode" ${node.config.syncMode ? 'checked' : ''}> Synchronous mode (await webhook)</label><div class="property-help">When enabled, the flow waits for the webhook to finish. With "Block on error" enabled, a non-2xx or network error blocks this message; otherwise it proceeds and attaches any response.</div></div>
						 <div class="property-group"><label class="property-label"><input type="checkbox" class="property-input" id="prop-blockOnFailure" ${node.config.blockOnFailure ? 'checked' : ''}> Block on error (4xx/5xx or network)</label><div class="property-help">If "Synchronous mode" is OFF, the message is never blocked by webhook results. If ON, failures block the message when this is enabled.</div></div>`;
				break;
            case 'giveawayControl':
                html += `<div class="property-group"><label class="property-label" for="prop-command">Giveaway action</label><select id="prop-command" class="property-input">${[['entergiveaway','Enter free giveaway'],['buygiveawaytickets','Buy tickets (spend and enter)'],['grantgiveawaytickets','Grant free tickets'],['closegiveaway','Close entries'],['drawgiveaway','Draw winner'],['cancelgiveaway','Cancel and refund'],['getgiveawaystate','Query state']].map(([v,l])=>`<option value="${v}" ${node.config.command===v?'selected':''}>${l}</option>`).join('')}</select></div>
                <div class="property-group"><label class="property-label" for="prop-giveawayId">Giveaway ID</label><input class="property-input" id="prop-giveawayId" value="${this.escapeHtml(node.config.giveawayId || 'default')}" maxlength="64"></div>
                <div class="property-group"><label class="property-label" for="prop-count">Tickets</label><input class="property-input" id="prop-count" type="number" min="1" max="10000" value="${Number(node.config.count)||1}"></div>
                <div class="property-group"><label class="property-label" for="prop-side">Coin Flip Pot side</label><select class="property-input" id="prop-side"><option value="">Not a pot game</option><option value="heads" ${node.config.side==='heads'?'selected':''}>Heads</option><option value="tails" ${node.config.side==='tails'?'selected':''}>Tails</option></select></div>
                <p class="property-help">Uses the captured viewer. Failure stops dependent actions without hiding chat. Test runs do not charge or enter real rounds. <a href="../docs/giveaway-points-guide.html" target="_blank" rel="noopener">Guide</a></p>`;
                break;
			case 'addPoints':
				html += `<div class="property-group"><label class="property-label">Amount to Add</label><input type="number" class="property-input" id="prop-amount" value="${this.escapeHtml(node.config.amount || 100)}" min="0"></div>`;
				break;
			case 'showAiEventOverlay':
                html += `<div class="property-group"><label class="property-label" for="prop-profile">Saved overlay</label><input class="property-input" id="prop-profile" value="${this.escapeHtml(node.config.profile || 'default')}" placeholder="Overlay ID"></div><div class="property-group"><label class="property-label" for="prop-variation">Variation (optional)</label><input class="property-input" id="prop-variation" value="${this.escapeHtml(node.config.variation || '')}" placeholder="Approved phrase"></div><p id="ai-event-flow-status" class="property-help" role="status">Loading saved overlays…</p><p class="property-help"><a href="${this.escapeHtml(this.resolveGuideTarget('ai-event-overlay'))}" target="_blank" rel="noopener">AI overlay setup and rewards guide</a></p>`;
                break;
			case 'spendPoints':
				html += `<div class="property-group"><label class="property-label">Amount to Spend</label><input type="number" class="property-input" id="prop-amount" value="${this.escapeHtml(node.config.amount || 100)}" min="0"></div>`;
				break;
			
			// --- Logic Node Cases ---
			case 'AND':
				html += `<p class="property-help">This gate outputs TRUE only if all of its connected inputs are TRUE.</p>`;
				// Future enhancement: List connected input nodes.
				break;
			case 'OR':
				html += `<p class="property-help">This gate outputs TRUE if at least one of its connected inputs is TRUE.</p>`;
				// Future enhancement: List connected input nodes.
				break;
			case 'NOT':
				html += `<p class="property-help">This gate inverts its single input. It outputs TRUE if the input is FALSE, and FALSE if the input is TRUE.</p>`;
				break;
			case 'RANDOM':
				html += `<div class="property-group">
					<label class="property-label">Probability (%)</label>
					<input type="number" class="property-input" id="prop-probability" value="${this.escapeHtml(node.config?.probability ?? 50)}" min="0" max="100">
				</div>
				<p class="property-help">This gate randomly passes or blocks the input signal based on the probability. For example, 25% means the signal will pass through roughly 1 in 4 times.</p>`;
				break;
			case 'CHECK_BAD_WORDS':
				html += `
					<div class="property-group" style="background: #ffebee; color: #333; padding: 10px; border-radius: 4px;">
						<strong>🚫 Bad Words Check</strong><br>
						Outputs TRUE if the message contains bad words, FALSE if clean.<br><br>
						<strong>Configure your word list:</strong><br>
						Extension popup → Filter Settings → Blocked Words
					</div>
					<div class="property-group" style="background: #e3f2fd; color: #333; padding: 10px; border-radius: 4px; margin-top: 10px;">
						<strong>💡 Use Case:</strong> Filter song requests<br><br>
						<code>Channel Point Redemption</code> → <code>Check Bad Words</code><br>
						• TRUE path → Block Message<br>
						• FALSE path (via NOT gate) → Add to Queue
					</div>`;
				break;

			// State Node Configurations
			case 'GATE':
				html += `<div class="property-group">
					<label class="property-label">Variable Name</label>
					<input type="text" class="property-input" id="prop-name" value="${this.escapeHtml(node.config?.name || 'Switch 1')}" placeholder="e.g., Scene Active, Cooldown">
					<div class="property-help">Give this switch a meaningful name</div>
				</div>
				<div class="property-group">
					<label class="property-label">Default State</label>
					<select class="property-input" id="prop-defaultState">
						<option value="ALLOW" ${node.config?.defaultState === 'ALLOW' ? 'selected' : ''}>ON (Messages pass)</option>
						<option value="BLOCK" ${node.config?.defaultState === 'BLOCK' ? 'selected' : ''}>OFF (Messages blocked)</option>
					</select>
				</div>
				<p class="property-help">💡 <strong>Simple switch:</strong> ON = messages pass through, OFF = messages stop. Use "Set Gate State" action to flip the switch.</p>`;
				break;
				
			case 'QUEUE':
				html += `<div class="property-group">
					<label class="property-label">Max Queue Size</label>
					<input type="number" class="property-input" id="prop-maxSize" value="${this.escapeHtml(node.config?.maxSize || 10)}" min="1">
				</div>
				<div class="property-group">
					<label class="property-label">Overflow Strategy</label>
					<select class="property-input" id="prop-overflowStrategy">
						<option value="DROP_OLDEST" ${node.config?.overflowStrategy === 'DROP_OLDEST' ? 'selected' : ''}>Drop Oldest (Leaky)</option>
						<option value="DROP_NEWEST" ${node.config?.overflowStrategy === 'DROP_NEWEST' ? 'selected' : ''}>Drop Newest</option>
						<option value="DROP_RANDOM" ${node.config?.overflowStrategy === 'DROP_RANDOM' ? 'selected' : ''}>Drop Random</option>
					</select>
				</div>
				<div class="property-group">
					<label class="property-label">Processing Delay (ms)</label>
					<input type="number" class="property-input" id="prop-processingDelayMs" value="${this.escapeHtml(node.config?.processingDelayMs || 1000)}" min="0">
				</div>
				<div class="property-group">
					<label class="property-label">Message TTL (ms)</label>
					<input type="number" class="property-input" id="prop-ttlMs" value="${this.escapeHtml(node.config?.ttlMs || 60000)}" min="1000">
				</div>
				<div class="property-group">
					<label class="property-label">Auto Dequeue</label>
					<input type="checkbox" class="property-input" id="prop-autoDequeue" ${node.config?.autoDequeue ? 'checked' : ''}>
				</div>
				<p class="property-help">Queues messages and releases them sequentially. Perfect for preventing overlapping animations.</p>`;
				break;
				
			case 'SEMAPHORE':
				html += `<div class="property-group">
					<label class="property-label">Max Concurrent</label>
					<input type="number" class="property-input" id="prop-maxConcurrent" value="${this.escapeHtml(node.config?.maxConcurrent || 1)}" min="1">
				</div>
				<div class="property-group">
					<label class="property-label">Timeout (ms, 0 = no timeout)</label>
					<input type="number" class="property-input" id="prop-timeoutMs" value="${this.escapeHtml(node.config?.timeoutMs || 30000)}" min="0">
				</div>
				<div class="property-group">
					<label class="property-label">Queue on Overflow</label>
					<input type="checkbox" class="property-input" id="prop-queueOverflow" ${node.config?.queueOverflow ? 'checked' : ''}>
				</div>
				<p class="property-help">Limits how many operations can run simultaneously. E.g., allow only 2 scene effects at once.</p>`;
				break;
				
			case 'LATCH':
				html += `<div class="property-group">
					<label class="property-label">Auto Reset (ms, 0 = manual reset)</label>
					<input type="number" class="property-input" id="prop-autoResetMs" value="${this.escapeHtml(node.config?.autoResetMs || 0)}" min="0">
				</div>
				<div class="property-group">
					<label class="property-label">Reset on Flow Reload</label>
					<input type="checkbox" class="property-input" id="prop-resetOnFlow" ${node.config?.resetOnFlow ? 'checked' : ''}>
				</div>
				<p class="property-help">Triggers once and stays triggered until reset. Useful for one-shot events.</p>`;
				break;
				
			case 'THROTTLE':
				html += `<div class="property-group">
					<label class="property-label">Messages Per Second</label>
					<input type="number" class="property-input" id="prop-messagesPerSecond" value="${this.escapeHtml(node.config?.messagesPerSecond || 1)}" min="0.1" step="0.1">
				</div>
				<div class="property-group">
					<label class="property-label">Burst Size</label>
					<input type="number" class="property-input" id="prop-burstSize" value="${this.escapeHtml(node.config?.burstSize || 1)}" min="1">
				</div>
				<div class="property-group">
					<label class="property-label">Drop Strategy</label>
					<select class="property-input" id="prop-dropStrategy">
						<option value="DROP_NEWEST" ${node.config?.dropStrategy === 'DROP_NEWEST' ? 'selected' : ''}>Drop Newest</option>
						<option value="DROP_OLDEST" ${node.config?.dropStrategy === 'DROP_OLDEST' ? 'selected' : ''}>Drop Oldest</option>
					</select>
				</div>
				<p class="property-help">Limits message rate. Prevents spam and controls flow speed.</p>`;
				break;
				
			case 'SEQUENCER':
				html += `<div class="property-group">
					<label class="property-label">Sequence Delay (ms)</label>
					<input type="number" class="property-input" id="prop-sequenceDelayMs" value="${this.escapeHtml(node.config?.sequenceDelayMs || 1000)}" min="0">
				</div>
				<div class="property-group">
					<label class="property-label">Reset on Timeout</label>
					<input type="checkbox" class="property-input" id="prop-resetOnTimeout" ${node.config?.resetOnTimeout ? 'checked' : ''}>
				</div>
				<div class="property-group">
					<label class="property-label">Timeout (ms)</label>
					<input type="number" class="property-input" id="prop-timeoutMs" value="${this.escapeHtml(node.config?.timeoutMs || 60000)}" min="1000">
				</div>
				<p class="property-help">Enforces sequential execution with delays. Good for step-by-step processes.</p>`;
				break;
				
			case 'COUNTER':
				html += `<div class="property-group">
					<label class="property-label">Variable Name</label>
					<input type="text" class="property-input" id="prop-name" value="${this.escapeHtml(node.config?.name || 'Counter 1')}" placeholder="e.g., Hello Count, Points">
					<div class="property-help">Give this counter a meaningful name</div>
				</div>
				<div class="property-group">
					<label class="property-label">Trigger at Count</label>
					<input type="number" class="property-input" id="prop-targetCount" value="${this.escapeHtml(node.config?.targetCount || 5)}">
					<div class="property-help">Activates connected nodes when this number is reached</div>
				</div>
				<div class="property-group">
					<label class="property-label">Auto-Reset</label>
					<input type="checkbox" class="property-input" id="prop-resetOnTarget" ${node.config?.resetOnTarget ? 'checked' : ''}>
					<div class="property-help">Start over from 0 after triggering</div>
				</div>
				<p class="property-help">💡 <strong>Simple counter:</strong> Counts up by 1 each time a message passes. Triggers at your target number. Example: "Every 5th !hello"</p>`;
				break;

			case 'USER_MEMORY': {
				const memorySummary = this.eventFlowSystem && typeof this.eventFlowSystem.getUserMemorySummary === 'function'
					? this.eventFlowSystem.getUserMemorySummary(node.id, this.currentFlow)
					: null;
				const memoryCount = memorySummary ? memorySummary.count : 0;
				html += `
					<div class="property-group user-memory-summary">
						<strong>Current users: <span id="user-memory-current-count">${memoryCount}</span></strong>
						<div class="property-help">This node is the shared state object. Dashed purple links show every check or action that uses it.</div>
					</div>
					<div class="property-group">
						<label class="property-label">Memory Name</label>
						<input type="text" class="property-input" id="prop-name" value="${this.escapeHtml(node.config?.name || 'User Memory 1')}" placeholder="e.g., Heart Me Eligible">
					</div>
					<div class="property-group">
						<label class="property-label">Persistence</label>
						<select class="property-input" id="prop-persistence">
							<option value="session" ${node.config?.persistence !== 'persistent' ? 'selected' : ''}>This app session</option>
							<option value="persistent" ${node.config?.persistence === 'persistent' ? 'selected' : ''}>Save across restarts</option>
						</select>
						<div class="property-help">Session memory starts empty after Social Stream Ninja restarts. Saved memory remains until cleared.</div>
					</div>
					<div class="property-group">
						<label class="property-label">Clear After Inactivity (seconds)</label>
						<input type="number" class="property-input" id="prop-resetAfterMs" value="${Math.max(0, Number(node.config?.resetAfterMs) || 0) / 1000}" min="0" step="1">
						<div class="property-help">0 keeps users until another reset rule or action clears this memory.</div>
					</div>
					<div class="property-group">
						<label><input type="checkbox" class="property-input" id="prop-resetOnStreamStart" ${node.config?.resetOnStreamStart ? 'checked' : ''}> Clear on stream start</label>
					</div>
					<div class="property-group">
						<label><input type="checkbox" class="property-input" id="prop-resetOnStreamStop" ${node.config?.resetOnStreamStop ? 'checked' : ''}> Clear on stream stop</label>
					</div>
					<button type="button" class="btn" id="clear-user-memory-now" style="width: 100%; margin-top: 6px;">Clear All Users Now</button>
					<div class="property-help" style="margin-top: 8px;">Remembered identities use platform + user ID, with the displayed username as a fallback.</div>
					<button type="button" class="btn btn-ghost" data-guide-link="user-memory" style="width: 100%; margin-top: 12px;">Open User Memory Guide</button>`;
				break;
			}
				case 'playTenorGiphy': // This is node.actionType if node.type is 'action'
					html += `${this.renderLocalMediaSource(node, {
						label: 'Media URL or Local File',
						inputId: 'prop-mediaUrl',
						configKey: 'mediaUrl',
						uploadButtonId: 'uploadMediaBtn'
					})}
						 <div class="property-group">
							 <label class="property-label">Media Type</label>
							 <select class="property-input" id="prop-mediaType">
								 <option value="iframe" ${node.config.mediaType === 'iframe' ? 'selected' : ''}>Video/Embed (iframe)</option>
								 <option value="image" ${node.config.mediaType === 'image' ? 'selected' : ''}>Image (direct GIF/image link)</option>
								 <option value="video" ${node.config.mediaType === 'video' ? 'selected' : ''}>Local/direct video</option>
							 </select>
						 </div>
						 <div class="property-group">
							<label class="property-label">Duration (ms, 0 for manual close)</label>
							<input type="number" class="property-input" id="prop-duration" value="${this.escapeHtml(node.config.duration ?? 10000)}" min="0">
							<div class="property-help">How long the media stays on screen. 0 means it stays until the next 'play_media' action or manual intervention.</div>
						</div>
						<div class="property-group">
							<label class="property-label">Position and Size (0–100)</label>
							<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
								<div>
									<label style="display:block; font-size: 12px; opacity: 0.8;">Width (%)</label>
									<input type="number" class="property-input" id="prop-width" value="${this.escapeHtml(node.config.width ?? 100)}" min="0" max="100">
								</div>
								<div>
									<label style="display:block; font-size: 12px; opacity: 0.8;">Height (%)</label>
									<input type="number" class="property-input" id="prop-height" value="${this.escapeHtml(node.config.height ?? 100)}" min="0" max="100">
								</div>
								<div>
									<label style="display:block; font-size: 12px; opacity: 0.8;">X (%)</label>
									<input type="number" class="property-input" id="prop-x" value="${this.escapeHtml(node.config.x ?? 0)}" min="0" max="100">
								</div>
								<div>
									<label style="display:block; font-size: 12px; opacity: 0.8;">Y (%)</label>
									<input type="number" class="property-input" id="prop-y" value="${this.escapeHtml(node.config.y ?? 0)}" min="0" max="100">
								</div>
							</div>
							<div style="display:flex; gap: 16px; margin-top: 8px;">
								<label style="display:flex; align-items:center; gap:6px;">
									<input type="checkbox" class="property-input" id="prop-randomX" ${node.config.randomX ? 'checked' : ''}>
									<span>Randomize X</span>
								</label>
								<label style="display:flex; align-items:center; gap:6px;">
									<input type="checkbox" class="property-input" id="prop-randomY" ${node.config.randomY ? 'checked' : ''}>
									<span>Randomize Y</span>
								</label>
							</div>
							<div class="property-help">Percent values are relative to the page. Randomize X/Y keeps the media within bounds based on its width/height.</div>
						</div>
						<div class="property-group">
							<label style="display:flex; align-items:center; gap:6px;">
								<input type="checkbox" class="property-input" id="prop-useLayer" ${node.config.useLayer ? 'checked' : ''}>
								<span>Use Layer System</span>
							</label>
							<div class="property-help">Enable to display on the media layer (allows simultaneous avatar/text overlays)</div>
						</div>
						<div class="property-group">
							<label style="display:flex; align-items:center; gap:6px;">
								<input type="checkbox" class="property-input" id="prop-clearFirst" ${node.config.clearFirst !== false ? 'checked' : ''}>
								<span>Clear Layer First</span>
							</label>
							<div class="property-help">Clear existing media before showing new content</div>
						</div>`;
					break;

			case 'showAvatar':
				html += `<div class="property-group">
						 <label class="property-label">Avatar URL (optional)</label>
						 <input type="url" class="property-input" id="prop-avatarUrl" value="${this.escapeHtml(node.config.avatarUrl || '')}" placeholder="Leave empty to use message avatar">
						 <div class="property-help">Leave empty to use the sender's avatar. <a href="https://fileuploads.socialstream.ninja/popup/upload" target="_blank" rel="noopener noreferrer">Upload an image and copy its URL</a>.</div>
					 </div>
					 <div class="property-group">
						<label class="property-label">Position and Size (%)</label>
						<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Width (%)</label>
								<input type="number" class="property-input" id="prop-width" value="${this.escapeHtml(node.config.width ?? 15)}" min="1" max="100">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Height (%)</label>
								<input type="number" class="property-input" id="prop-height" value="${this.escapeHtml(node.config.height ?? 15)}" min="1" max="100">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">X (%)</label>
								<input type="number" class="property-input" id="prop-x" value="${this.escapeHtml(node.config.x ?? 5)}" min="0" max="100">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Y (%)</label>
								<input type="number" class="property-input" id="prop-y" value="${this.escapeHtml(node.config.y ?? 5)}" min="0" max="100">
							</div>
						</div>
						<div style="display:flex; gap: 16px; margin-top: 8px;">
							<label style="display:flex; align-items:center; gap:6px;">
								<input type="checkbox" class="property-input" id="prop-randomX" ${node.config.randomX ? 'checked' : ''}>
								<span>Randomize X</span>
							</label>
							<label style="display:flex; align-items:center; gap:6px;">
								<input type="checkbox" class="property-input" id="prop-randomY" ${node.config.randomY ? 'checked' : ''}>
								<span>Randomize Y</span>
							</label>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">Appearance</label>
						<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Border Radius (%)</label>
								<input type="number" class="property-input" id="prop-borderRadius" value="${this.escapeHtml(node.config.borderRadius ?? 50)}" min="0" max="50">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Border Width (px)</label>
								<input type="number" class="property-input" id="prop-borderWidth" value="${this.escapeHtml(node.config.borderWidth ?? 3)}" min="0" max="20">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Border Color</label>
								<input type="color" class="property-input" id="prop-borderColor" value="${this.escapeHtml(node.config.borderColor || '#ffffff')}">
							</div>
							<div>
								<label style="display:flex; align-items:center; gap:6px; margin-top: 16px;">
									<input type="checkbox" class="property-input" id="prop-shadow" ${node.config.shadow !== false ? 'checked' : ''}>
									<span>Drop Shadow</span>
								</label>
							</div>
						</div>
						<div class="property-help">50% border radius = circle</div>
					</div>
					<div class="property-group">
						<label class="property-label">Duration (ms, 0 = stay until cleared)</label>
						<input type="number" class="property-input" id="prop-duration" value="${this.escapeHtml(node.config.duration ?? 5000)}" min="0" step="100">
					</div>
					<div class="property-group">
						<label style="display:flex; align-items:center; gap:6px;">
							<input type="checkbox" class="property-input" id="prop-clearFirst" ${node.config.clearFirst ? 'checked' : ''}>
							<span>Clear Avatar Layer First</span>
						</label>
					</div>`;
				break;

			case 'showText':
				html += `<div class="property-group">
						 <label class="property-label">Text</label>
						 <textarea class="property-input" id="prop-text" rows="3" style="resize: vertical;">${this.escapeHtml(node.config.text || 'Hello {username}!')}</textarea>
						 <div class="property-help">Use placeholders: {username}, {message}, {source}, {donation}</div>
					 </div>
					 <div class="property-group">
						<label class="property-label">Position (%)</label>
						<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">X (%)</label>
								<input type="number" class="property-input" id="prop-x" value="${this.escapeHtml(node.config.x ?? 50)}" min="0" max="100">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Y (%)</label>
								<input type="number" class="property-input" id="prop-y" value="${this.escapeHtml(node.config.y ?? 50)}" min="0" max="100">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Max Width (%)</label>
								<input type="number" class="property-input" id="prop-width" value="${this.escapeHtml(node.config.width ?? 80)}" min="1" max="100">
							</div>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">Font</label>
						<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Size (px)</label>
								<input type="number" class="property-input" id="prop-fontSize" value="${this.escapeHtml(node.config.fontSize ?? 48)}" min="8" max="200">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Weight</label>
								<select class="property-input" id="prop-fontWeight">
									<option value="normal" ${node.config.fontWeight === 'normal' ? 'selected' : ''}>Normal</option>
									<option value="bold" ${node.config.fontWeight === 'bold' ? 'selected' : ''}>Bold</option>
									<option value="100" ${node.config.fontWeight === '100' ? 'selected' : ''}>100</option>
									<option value="300" ${node.config.fontWeight === '300' ? 'selected' : ''}>300</option>
									<option value="500" ${node.config.fontWeight === '500' ? 'selected' : ''}>500</option>
									<option value="700" ${node.config.fontWeight === '700' ? 'selected' : ''}>700</option>
									<option value="900" ${node.config.fontWeight === '900' ? 'selected' : ''}>900</option>
								</select>
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Family</label>
								<input type="text" class="property-input" id="prop-fontFamily" value="${this.escapeHtml(node.config.fontFamily || 'Arial')}">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Align</label>
								<select class="property-input" id="prop-textAlign">
									<option value="left" ${node.config.textAlign === 'left' ? 'selected' : ''}>Left</option>
									<option value="center" ${node.config.textAlign === 'center' ? 'selected' : ''}>Center</option>
									<option value="right" ${node.config.textAlign === 'right' ? 'selected' : ''}>Right</option>
								</select>
							</div>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">Colors</label>
						<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Text Color</label>
								<input type="color" class="property-input" id="prop-color" value="${this.escapeHtml(node.config.color || '#ffffff')}">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Outline Color</label>
								<input type="color" class="property-input" id="prop-outlineColor" value="${this.escapeHtml(node.config.outlineColor || '#000000')}">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Outline Width (px)</label>
								<input type="number" class="property-input" id="prop-outlineWidth" value="${this.escapeHtml(node.config.outlineWidth ?? 2)}" min="0" max="20">
							</div>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">Background</label>
						<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Background</label>
								<input type="text" class="property-input" id="prop-backgroundColor" value="${this.escapeHtml(node.config.backgroundColor || 'rgba(0,0,0,0.5)')}" placeholder="rgba(0,0,0,0.5) or transparent">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Padding (px)</label>
								<input type="number" class="property-input" id="prop-padding" value="${this.escapeHtml(node.config.padding ?? 20)}" min="0" max="100">
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Border Radius (px)</label>
								<input type="number" class="property-input" id="prop-borderRadius" value="${this.escapeHtml(node.config.borderRadius ?? 10)}" min="0" max="50">
							</div>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">Animation</label>
						<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; align-items: center;">
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Effect</label>
								<select class="property-input" id="prop-animation">
									<option value="none" ${node.config.animation === 'none' ? 'selected' : ''}>None</option>
									<option value="fadeIn" ${node.config.animation === 'fadeIn' ? 'selected' : ''}>Fade In</option>
									<option value="slideInLeft" ${node.config.animation === 'slideInLeft' ? 'selected' : ''}>Slide In Left</option>
									<option value="slideInRight" ${node.config.animation === 'slideInRight' ? 'selected' : ''}>Slide In Right</option>
									<option value="slideInTop" ${node.config.animation === 'slideInTop' ? 'selected' : ''}>Slide In Top</option>
									<option value="slideInBottom" ${node.config.animation === 'slideInBottom' ? 'selected' : ''}>Slide In Bottom</option>
									<option value="bounce" ${node.config.animation === 'bounce' ? 'selected' : ''}>Bounce</option>
									<option value="pulse" ${node.config.animation === 'pulse' ? 'selected' : ''}>Pulse</option>
									<option value="shake" ${node.config.animation === 'shake' ? 'selected' : ''}>Shake</option>
								</select>
							</div>
							<div>
								<label style="display:block; font-size: 12px; opacity: 0.8;">Animation Duration (ms)</label>
								<input type="number" class="property-input" id="prop-animationDuration" value="${this.escapeHtml(node.config.animationDuration ?? 500)}" min="0" max="5000" step="100">
							</div>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">Duration (ms, 0 = stay until cleared)</label>
						<input type="number" class="property-input" id="prop-duration" value="${this.escapeHtml(node.config.duration ?? 5000)}" min="0" step="100">
					</div>
					<div class="property-group">
						<label style="display:flex; align-items:center; gap:6px;">
							<input type="checkbox" class="property-input" id="prop-clearFirst" ${node.config.clearFirst ? 'checked' : ''}>
							<span>Clear Text Layer First</span>
						</label>
					</div>`;
				break;

            case 'commerceControl':
                html += `<div class="property-group"><label class="property-label" for="prop-command">Commerce control</label><select class="property-input" id="prop-command">${['show', 'next', 'hide', 'resume','boardSave','boardSpot','boardVisibility','saleAdd','saleRemove','salesClear','salesSettings','breakHighlight','breakStage','breakSettings'].map(command => `<option value="${command}" ${node.config.command === command ? 'selected' : ''}>${{show:'Show now',next:'Next product',hide:'Hide products',resume:'Resume schedule',boardSave:'Create / replace board',boardSpot:'Change spot state',boardVisibility:'Show / hide board',saleAdd:'Record confirmed sale',saleRemove:'Remove sale',salesClear:'Clear recent sales',salesSettings:'Sales display options',breakHighlight:'Breaks: highlight spot',breakStage:'Breaks: change stage',breakSettings:'Breaks: show / hide overlay'}[command]}</option>`).join('')}</select></div>
                <div id="commerce-product-fields"><div class="property-group"><label class="property-label" for="prop-url">Saved product URL (optional for Show)</label><input class="property-input" id="prop-url" type="url" value="${this.escapeHtml(node.config.url || '')}"></div>
                <div class="property-group"><label class="property-label" for="prop-seconds">Seconds (0 = until changed)</label><input class="property-input" id="prop-seconds" type="number" min="0" max="3600" value="${Number(node.config.seconds) || 0}"><div class="property-help">Uses saved Products &amp; support links. Hide keeps activity alerts running. Waits for SSN; failure stops this chain. Confirmed selection is in <code>meta.commerceControlResult.commerce</code>; OBS visibility is unknown. <a href="../docs/product-controls.html" target="_blank" rel="noopener">Guide</a></div></div>`;
                html += `</div><details id="commerce-board-fields"><summary>Board / sales fields</summary><div class="property-group"><label class="property-label" for="prop-data">Fields (JSON object)</label><textarea class="property-input" id="prop-data" rows="5" placeholder='{"id":"12","status":"claimed"}'>${this.escapeHtml(typeof node.config.data === 'string' ? node.config.data : JSON.stringify(node.config.data || {}, null, 2))}</textarea><div class="property-help">String values accept event variables such as {subtitle}. Use confirmed purchase events for sale actions; auction updates do not confirm payment. <a href="../docs/commerce-boards.html#automation" target="_blank" rel="noopener">Commands and fields</a></div></div></details>`;
                break;

			case 'clearLayer':
				html += `<div class="property-group">
						 <label class="property-label">Layer to Clear</label>
						 <select class="property-input" id="prop-layer">
							 <option value="all" ${node.config.layer === 'all' ? 'selected' : ''}>All Layers</option>
							 <option value="avatar" ${node.config.layer === 'avatar' ? 'selected' : ''}>Avatar Layer</option>
							 <option value="media" ${node.config.layer === 'media' ? 'selected' : ''}>Media Layer</option>
							 <option value="text" ${node.config.layer === 'text' ? 'selected' : ''}>Text Layer</option>
						 </select>
						 <div class="property-help">Choose which overlay layer(s) to clear.</div>
					 </div>`;
				break;

			case 'triggerOBSScene':
				html += `<div class="property-group">
							 <label class="property-label">OBS Scene Name</label>
							 <input type="text" class="property-input" id="prop-sceneName" value="${this.escapeHtml(node.config.sceneName || '')}">
							 <div class="property-help">The exact name of the OBS scene to switch to.</div>
						 </div>`;
				break;

			case 'delay':
				html += `<div class="property-group">
							 <label class="property-label">Delay Time (milliseconds)</label>
							 <input type="number" class="property-input" id="prop-delayMs" value="${this.escapeHtml(node.config.delayMs || 1000)}" min="0" step="100">
							 <div class="property-help">Delays the message by the specified time before continuing. 1000ms = 1 second.</div>
						 </div>`;
				break;
			
			// OBS Browser Source API Actions
			case 'obsChangeScene':
				html += `
					<div class="property-group">
						<label class="property-label">Scene Name</label>
						<input type="text" class="property-input" id="prop-sceneName" 
							value="${this.escapeHtml(node.config.sceneName || '')}" placeholder="e.g., Game Scene, Starting Soon">
						<div class="property-help">The exact name of the OBS scene to switch to</div>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>OBS WebSocket option:</strong><br>
						This action can also use OBS WebSocket v5 on OBS 28+ (default port 4455, password optional).<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #ff9800; color: #333; padding: 10px; border-radius: 4px;">
						<strong>⚠️ OBS Permission Required:</strong><br>
						Set your Browser Source permissions to "Advanced Access Level" to enable OBS control.
					</div>`;
				break;
				
			case 'obsToggleSource':
				html += `
					<div class="property-group">
						<label class="property-label">Source Name</label>
						<input type="text" class="property-input" id="prop-sourceName"
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="e.g., Webcam, Alert Box">
						<div class="property-help">The exact name of the OBS source to toggle</div>
					</div>
					<div class="property-group">
						<label class="property-label">Scene Name (optional)</label>
						<input type="text" class="property-input" id="prop-sceneName"
							value="${this.escapeHtml(node.config.sceneName || '')}" placeholder="Leave blank for current scene">
						<div class="property-help">Use this to target a scene that is not currently active</div>
					</div>
					<div class="property-group">
						<label class="property-label">Group Name (optional)</label>
						<input type="text" class="property-input" id="prop-groupName"
							value="${this.escapeHtml(node.config.groupName || '')}" placeholder="e.g., Alerts Group">
						<div class="property-help">Use this when the source is inside an OBS group</div>
					</div>
					<div class="property-group">
						<label class="property-label">Visibility</label>
						<select class="property-input" id="prop-visible">
							<option value="toggle" ${node.config.visible === 'toggle' ? 'selected' : ''}>Toggle</option>
							<option value="true" ${node.config.visible === true || node.config.visible === 'true' ? 'selected' : ''}>Show</option>
							<option value="false" ${node.config.visible === false || node.config.visible === 'false' ? 'selected' : ''}>Hide</option>
						</select>
						<div class="property-help">Set whether to show, hide, or toggle the source</div>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Version note:</strong><br>
						This action requires OBS WebSocket v5 on OBS 28+ (default port 4455). Password is optional; only add <code>&obspw=...</code> if OBS requires one.<br>
						Leave Scene and Group blank to target the current scene; set Scene for nested/non-active scenes, or Group for sources inside an OBS group.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>ℹ️ Requires OBS WebSocket:</strong><br>
						1. Enable in OBS: Tools → WebSocket Server Settings<br>
						2. Add a password only if your OBS server requires one<br>
						3. Flow Actions expects OBS WebSocket v5 on OBS 28+ (default port 4455)<br>
						Example: <code>actions.html?session=test&obsws=ws://127.0.0.1:4455</code>
					</div>`;
				break;

			case 'obsSetText':
				html += `
					<div class="property-group">
						<label class="property-label">Text Source Name</label>
						<input type="text" class="property-input" id="prop-sourceName"
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="e.g., Counter Text">
						<div class="property-help">The exact name of an OBS Text (GDI+) or Text (FreeType 2) source</div>
					</div>
					<div class="property-group">
						<label class="property-label">Text</label>
						<textarea class="property-input" id="prop-text" rows="4" placeholder="{username}: {message}">${this.escapeHtml(node.config.text ?? '')}</textarea>
						<div class="property-help">Supports message fields and flow-added placeholders, including {counterValue}, {counterTarget}, and {counterRemaining}.</div>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Requires OBS WebSocket:</strong><br>
						Enable OBS WebSocket v5 in OBS 28+ and keep the Flow Actions overlay open. The default server URL is <code>ws://127.0.0.1:4455</code>.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>`;
				break;

			case 'obsMediaControl':
				html += `
					<div class="property-group">
						<label class="property-label">Media Source Name</label>
						<input type="text" class="property-input" id="prop-sourceName"
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="e.g., Intro Video">
						<div class="property-help">The exact name of an OBS Media Source or VLC Video Source</div>
					</div>
					<div class="property-group">
						<label class="property-label">Playback Action</label>
						<select class="property-input" id="prop-operation">
							<option value="play" ${node.config.operation === 'play' ? 'selected' : ''}>Play / Resume</option>
							<option value="pause" ${node.config.operation === 'pause' ? 'selected' : ''}>Pause</option>
							<option value="restart" ${!node.config.operation || node.config.operation === 'restart' ? 'selected' : ''}>Restart</option>
							<option value="stop" ${node.config.operation === 'stop' ? 'selected' : ''}>Stop</option>
							<option value="next" ${node.config.operation === 'next' ? 'selected' : ''}>Next playlist item</option>
							<option value="previous" ${node.config.operation === 'previous' ? 'selected' : ''}>Previous playlist item</option>
						</select>
						<div class="property-help">Next and Previous apply to playlist-capable media inputs such as VLC Video Source.</div>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Requires OBS WebSocket v5:</strong><br>
						Keep the Flow Actions page open and connected to OBS 28+ on port <code>4455</code>.
					</div>`;
				break;

			case 'obsSetVolume':
				html += `
					<div class="property-group">
						<label class="property-label">Audio Source Name</label>
						<input type="text" class="property-input" id="prop-sourceName"
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="e.g., Music">
						<div class="property-help">The exact name of the OBS input whose volume should change</div>
					</div>
					<div class="property-group">
						<label class="property-label">Volume (dB)</label>
						<input type="number" class="property-input" id="prop-volumeDb"
							value="${this.escapeHtml(node.config.volumeDb ?? 0)}" min="-100" max="26" step="0.1">
						<div class="property-help">OBS accepts -100 dB (silent) through +26 dB. 0 dB is unchanged gain.</div>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Requires OBS WebSocket v5:</strong><br>
						Keep the Flow Actions page open and connected to OBS 28+ on port <code>4455</code>.
					</div>`;
				break;

			case 'obsRefreshBrowser':
				html += `
					<div class="property-group">
						<label class="property-label">Browser Source Name</label>
						<input type="text" class="property-input" id="prop-sourceName"
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="e.g., Alerts">
						<div class="property-help">The exact name of the OBS Browser Source to reload without cache</div>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Requires OBS WebSocket v5:</strong><br>
						This presses the Browser Source <em>Refresh cache of current page</em> action through OBS.
					</div>`;
				break;

			case 'obsSetSourceFilter':
				html += `
					<div class="property-group">
						<label class="property-label">Source Name</label>
						<input type="text" class="property-input" id="prop-sourceName" 
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="e.g., Webcam, Game Capture">
						<div class="property-help">The source that has the filter</div>
					</div>
					<div class="property-group">
						<label class="property-label">Filter Name</label>
						<input type="text" class="property-input" id="prop-filterName" 
							value="${this.escapeHtml(node.config.filterName || '')}" placeholder="e.g., Color Correction, Blur">
						<div class="property-help">The exact name of the filter to toggle</div>
					</div>
					<div class="property-group">
						<label class="property-label">State</label>
						<select class="property-input" id="prop-enabled">
							<option value="toggle" ${node.config.enabled === 'toggle' ? 'selected' : ''}>Toggle</option>
							<option value="true" ${node.config.enabled === true || node.config.enabled === 'true' ? 'selected' : ''}>Enable</option>
							<option value="false" ${node.config.enabled === false || node.config.enabled === 'false' ? 'selected' : ''}>Disable</option>
						</select>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Version note:</strong><br>
						This action requires OBS WebSocket v5 on OBS 28+ (default port 4455). Password is optional; only add <code>&obspw=...</code> if OBS requires one.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>ℹ️ Requires OBS WebSocket:</strong><br>
						1. Enable in OBS: Tools → WebSocket Server Settings<br>
						2. Add <code>&obspw=...</code> only if your OBS server requires a password
					</div>`;
				break;
				
			case 'obsMuteSource':
				html += `
					<div class="property-group">
						<label class="property-label">Audio Source Name</label>
						<input type="text" class="property-input" id="prop-sourceName" 
							value="${this.escapeHtml(node.config.sourceName || '')}" placeholder="e.g., Mic/Aux, Desktop Audio">
						<div class="property-help">The exact name of the audio source</div>
					</div>
					<div class="property-group">
						<label class="property-label">Mute State</label>
						<select class="property-input" id="prop-muted">
							<option value="toggle" ${node.config.muted === 'toggle' ? 'selected' : ''}>Toggle</option>
							<option value="true" ${node.config.muted === true || node.config.muted === 'true' ? 'selected' : ''}>Mute</option>
							<option value="false" ${node.config.muted === false || node.config.muted === 'false' ? 'selected' : ''}>Unmute</option>
						</select>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Version note:</strong><br>
						This action requires OBS WebSocket v5 on OBS 28+ (default port 4455). Password is optional; only add <code>&obspw=...</code> if OBS requires one.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>ℹ️ Requires OBS WebSocket:</strong><br>
						1. Enable in OBS: Tools → WebSocket Server Settings<br>
						2. Add <code>&obspw=...</code> only if your OBS server requires a password
					</div>`;
				break;
				
			case 'obsStartRecording':
				html += `
					<div class="property-group">
						<div class="property-help">Starts recording in OBS. Make sure recording is configured in OBS settings.</div>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Connection order:</strong><br>
						Event Flow now tries OBS WebSocket v5 first, then falls back to the OBS Browser Source API if the page is running inside OBS.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #ff9800; color: #333; padding: 10px; border-radius: 4px;">
						<strong>⚠️ OBS Permission Required:</strong><br>
						Browser Source needs "Advanced Access Level" permissions.
					</div>`;
				break;
				
			case 'obsStopRecording':
				html += `
					<div class="property-group">
						<div class="property-help">Stops the current recording in OBS.</div>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Connection order:</strong><br>
						Event Flow now tries OBS WebSocket v5 first, then falls back to the OBS Browser Source API if the page is running inside OBS.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #ff9800; color: #333; padding: 10px; border-radius: 4px;">
						<strong>⚠️ OBS Permission Required:</strong><br>
						Browser Source needs "Advanced Access Level" permissions.
					</div>`;
				break;
				
			case 'obsStartStreaming':
				html += `
					<div class="property-group">
						<div class="property-help">Starts streaming in OBS. Make sure stream settings are configured.</div>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Connection order:</strong><br>
						Event Flow now tries OBS WebSocket v5 first, then falls back to the OBS Browser Source API if the page is running inside OBS.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #ff9800; color: #333; padding: 10px; border-radius: 4px;">
						<strong>⚠️ OBS Permission Required:</strong><br>
						Browser Source needs "Advanced Access Level" permissions.
					</div>`;
				break;
				
			case 'obsStopStreaming':
				html += `
					<div class="property-group">
						<div class="property-help">Stops the current stream in OBS.</div>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Connection order:</strong><br>
						Event Flow now tries OBS WebSocket v5 first, then falls back to the OBS Browser Source API if the page is running inside OBS.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #ff9800; color: #333; padding: 10px; border-radius: 4px;">
						<strong>⚠️ OBS Permission Required:</strong><br>
						Browser Source needs "Advanced Access Level" permissions.
					</div>`;
				break;
				
			case 'obsReplayBufferControl':
				html += `
					<div class="property-group">
						<label class="property-label">Replay Buffer Action</label>
						<select class="property-input" id="prop-operation">
							<option value="start" ${!node.config.operation || node.config.operation === 'start' ? 'selected' : ''}>Start</option>
							<option value="stop" ${node.config.operation === 'stop' ? 'selected' : ''}>Stop</option>
							<option value="toggle" ${node.config.operation === 'toggle' ? 'selected' : ''}>Toggle</option>
						</select>
						<div class="property-help">Replay Buffer must first be enabled in OBS Settings → Output.</div>
					</div>
					<div class="property-group" style="background: #0d47a1; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Requires OBS WebSocket v5:</strong><br>
						Keep the Flow Actions page open and connected to OBS 28+ on port <code>4455</code>.
					</div>`;
				break;

			case 'obsReplayBuffer':
				html += `
					<div class="property-group">
						<div class="property-help">Saves the replay buffer. Replay buffer must be enabled and running in OBS.</div>
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>Connection order:</strong><br>
						Event Flow now tries OBS WebSocket v5 first, then falls back to the OBS Browser Source API if the page is running inside OBS.<br>
						Tester: <a href="../obs-websocket-test.html" target="_blank" rel="noopener" style="color: #fff; text-decoration: underline;">OBS WebSocket Tester</a>
					</div>
					<div class="property-group" style="background: #ff9800; color: #333; padding: 10px; border-radius: 4px;">
						<strong>⚠️ OBS Permission Required:</strong><br>
						Browser Source needs "Advanced Access Level" permissions.
					</div>
					<div class="property-group" style="background: #4CAF50; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>💡 Tip:</strong> Perfect for saving highlight moments triggered by donations or special messages!
					</div>`;
				break;

			// Spotify Actions
			case 'spotifySkip':
				html += `
					<div class="property-group">
						<div class="property-help">Skips to the next track in the current playlist or queue.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>`;
				break;

			case 'spotifyPrevious':
				html += `
					<div class="property-group">
						<div class="property-help">Goes back to the previous track.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>`;
				break;

			case 'spotifyPause':
				html += `
					<div class="property-group">
						<div class="property-help">Pauses the current playback.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>`;
				break;

			case 'spotifyResume':
				html += `
					<div class="property-group">
						<div class="property-help">Resumes playback if paused.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>`;
				break;

			case 'spotifyVolume':
				html += `
					<div class="property-group">
						<label class="property-label">Volume Level</label>
						<input type="range" class="property-input" id="prop-volume"
							value="${this.escapeHtml(node.config.volume ?? 50)}" min="0" max="100" step="5"
							oninput="document.getElementById('volume-display').textContent = this.value + '%'">
						<div style="text-align: center; margin-top: 5px;">
							<span id="volume-display">${this.escapeHtml(node.config.volume ?? 50)}%</span>
						</div>
						<div class="property-help">Set the playback volume (0-100%)</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>`;
				break;

			case 'spotifyQueue':
				html += `
					<div class="property-group">
						<label class="property-label">Song Search Query</label>
						<input type="text" class="property-input" id="prop-query"
							value="${this.escapeHtml(node.config.query || '')}" placeholder="e.g., Never Gonna Give You Up">
						<div class="property-help">Enter a song name, artist, or both. The top search result will be added to the queue.</div>
					</div>
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" class="property-input" id="prop-useMessageText"
								${node.config.useMessageText ? 'checked' : ''}>
							Use chat message as search query
						</label>
						<div class="property-help">If checked, the triggering chat message will be used as the song search query instead of the text above.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>💡 Tip:</strong> Combine with a "Message Starts With" trigger (e.g., "!sr") to let viewers request songs!
					</div>`;
				break;

			case 'spotifyToggle':
				html += `
					<div class="property-group">
						<div class="property-help">Toggles between play and pause based on current playback state.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>💡 Tip:</strong> Great for a "!pause" command that toggles playback!
					</div>`;
				break;

			case 'musicNowPlaying':
				html += '<p class="property-help">Reads the source selected in Music. Use {meta.music.message} for a complete reply, or format {meta.music.track.name} and {meta.music.track.artist}. The complete reply handles unavailable tracks.</p>';
				break;
			case 'spotifyNowPlaying':
				html += `
					<div class="property-group">
						<label class="property-label">Announcement Format</label>
						<input type="text" class="property-input" id="prop-format"
							value="${this.escapeHtml(node.config.format || '')}" placeholder="🎵 Now playing: {song} by {artist}">
						<div class="property-help">
							Use placeholders: <code>{song}</code>, <code>{artist}</code>, <code>{album}</code>
						</div>
					</div>
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" class="property-input" id="prop-sendToDock"
								${node.config.sendToDock !== false ? 'checked' : ''}>
							Send to dock/overlay
						</label>
						<div class="property-help">Sends the announcement to the dock as a chat message.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Connected in Social Stream Ninja settings<br>
						• Works when Spotify is playing (reads current track info)
					</div>
					<div class="property-group" style="background: #2196F3; color: #fff; padding: 10px; border-radius: 4px;">
						<strong>💡 Tip:</strong> Create a custom "!song" response with your own format!
					</div>`;
				break;

			case 'spotifyShuffle':
				html += `
					<div class="property-group">
						<label class="property-label">Shuffle Mode</label>
						<select class="property-input" id="prop-state">
							<option value="toggle" ${!node.config.state || node.config.state === 'toggle' ? 'selected' : ''}>Toggle (flip current state)</option>
							<option value="true" ${node.config.state === 'true' || node.config.state === true ? 'selected' : ''}>Enable shuffle</option>
							<option value="false" ${node.config.state === 'false' || node.config.state === false ? 'selected' : ''}>Disable shuffle</option>
						</select>
						<div class="property-help">Choose whether to toggle, enable, or disable shuffle mode.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>`;
				break;

			case 'spotifyRepeat':
				html += `
					<div class="property-group">
						<label class="property-label">Repeat Mode</label>
						<select class="property-input" id="prop-mode">
							<option value="off" ${!node.config.mode || node.config.mode === 'off' ? 'selected' : ''}>Off (no repeat)</option>
							<option value="track" ${node.config.mode === 'track' ? 'selected' : ''}>Repeat Track (loop current song)</option>
							<option value="context" ${node.config.mode === 'context' ? 'selected' : ''}>Repeat Playlist (loop playlist/album)</option>
						</select>
						<div class="property-help">Set the repeat mode for playback.</div>
					</div>
					<div class="property-group" style="background: #1DB954; padding: 10px; border-radius: 4px; color: white;">
						<strong>🎵 Spotify Requirements:</strong><br>
						• Spotify Premium account required<br>
						• Spotify must be open and playing on a device<br>
						• Connected in Social Stream Ninja settings
					</div>`;
				break;

			// TTS Actions
			case 'ttsSpeak':
				const chatVoicesEnabled = Array.isArray(node.config.chatVoiceRules) && node.config.useChatVoiceRules !== false;
				html += '<div class="property-group"><label class="property-label"><input type="checkbox" id="chat-voices-enabled"' +
					(chatVoicesEnabled ? ' checked' : '') + '> Chat voices by person or group</label></div>';
				if (chatVoicesEnabled) {
					html += this.renderChatVoiceRules(node.config.chatVoiceRules, node.config.requireChatVoiceRole);
					break;
				}
				html += `
					<div class="property-group">
						<label class="property-label">Text to Speak</label>
						<textarea class="property-input" id="prop-text" rows="3" placeholder="Enter text to speak...">${this.escapeHtml(node.config.text || '')}</textarea>
						<div class="property-help">The text that will be spoken aloud</div>
					</div>
					<div class="property-group">
						<label class="property-label">Voice Override (optional)</label>
						<input type="text" class="property-input" id="prop-voice"
							value="${this.escapeHtml(node.config.voice || '')}" placeholder="Use Flow Actions default voice">
						<div class="property-help">Enter a voice name or ID supported by the active Flow Actions TTS provider. Leave blank to use its configured default.</div>
					</div>
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" class="property-input" id="prop-useMessageText"
								${node.config.useMessageText ? 'checked' : ''}>
							Use chat message as text
						</label>
						<div class="property-help">If checked, the triggering chat message will be spoken instead of the text above.</div>
					</div>
					<div class="property-group">
						<label class="property-label">
							<input type="checkbox" class="property-input" id="prop-force"
								${node.config.force ? 'checked' : ''}>
							Force speak (even if TTS is disabled)
						</label>
						<div class="property-help">Will speak even when TTS is globally disabled.</div>
					</div>
					<div class="property-group" style="background: #9C27B0; padding: 10px; border-radius: 4px; color: white;">
						<strong>🔊 TTS Integration:</strong><br>
						Requires TTS to be enabled on the actions.html overlay page.
					</div>`;
				break;

			case 'ttsToggle':
				html += `
					<div class="property-group">
						<label class="property-label">TTS State</label>
						<select class="property-input" id="prop-enabled">
							<option value="toggle" ${node.config.enabled === 'toggle' || node.config.enabled === undefined ? 'selected' : ''}>Toggle</option>
							<option value="true" ${node.config.enabled === true || node.config.enabled === 'true' ? 'selected' : ''}>Enable</option>
							<option value="false" ${node.config.enabled === false || node.config.enabled === 'false' ? 'selected' : ''}>Disable</option>
						</select>
						<div class="property-help">Enable, disable, or toggle TTS on the actions overlay.</div>
					</div>`;
				break;

			case 'ttsSkip':
				html += `
					<div class="property-group">
						<div class="property-help">Skips the currently speaking TTS message and moves to the next in queue.</div>
					</div>
					<div class="property-group" style="background: #9C27B0; padding: 10px; border-radius: 4px; color: white;">
						<strong>🔊 TTS Integration:</strong><br>
						Requires TTS to be enabled on the actions.html overlay page.
					</div>`;
				break;

			case 'ttsClear':
				html += `
					<div class="property-group">
						<div class="property-help">Clears all queued TTS messages. The current message will finish playing.</div>
					</div>
					<div class="property-group" style="background: #9C27B0; padding: 10px; border-radius: 4px; color: white;">
						<strong>🔊 TTS Integration:</strong><br>
						Requires TTS to be enabled on the actions.html overlay page.
					</div>`;
				break;

			case 'ttsVolume':
				html += `
					<div class="property-group">
						<label class="property-label">Volume Level</label>
						<input type="range" class="property-input" id="prop-volume"
							value="${this.escapeHtml(node.config.volume ?? 100)}" min="0" max="100" step="5"
							oninput="document.getElementById('tts-volume-display').textContent = this.value + '%'">
						<div style="text-align: center; margin-top: 5px;">
							<span id="tts-volume-display">${this.escapeHtml(node.config.volume ?? 100)}%</span>
						</div>
						<div class="property-help">Set the TTS volume (0-100%)</div>
					</div>
					<div class="property-group" style="background: #9C27B0; padding: 10px; border-radius: 4px; color: white;">
						<strong>🔊 TTS Integration:</strong><br>
						Requires TTS to be enabled on the actions.html overlay page.
					</div>`;
				break;

			case 'midiSendNote':
				html += `<div class="property-group">
					<label class="property-label">MIDI Output Device</label>
					<select class="property-input" id="prop-deviceId">
						<option value="">Select MIDI Output Device...</option>
					</select>
				</div>
				<div class="property-group">
					<label class="property-label">Note (e.g., C4, D#5)</label>
					<input type="text" class="property-input" id="prop-note" value="${this.escapeHtml(node.config.note || 'C4')}" placeholder="C4">
				</div>
				<div class="property-group">
					<label class="property-label">Velocity (0-127)</label>
					<input type="number" class="property-input" id="prop-velocity" value="${this.escapeHtml(node.config.velocity ?? 127)}" min="0" max="127">
				</div>
				<div class="property-group">
					<label class="property-label">Duration (ms)</label>
					<input type="number" class="property-input" id="prop-duration" value="${this.escapeHtml(node.config.duration || 100)}" min="1">
				</div>
				<div class="property-group">
					<label class="property-label">Channel (1-16)</label>
					<input type="number" class="property-input" id="prop-channel" value="${this.escapeHtml(node.config.channel || 1)}" min="1" max="16">
				</div>
				<p class="property-help">Sends a MIDI note to the selected output device.</p>`;
				this.populateMIDIOutputDevices('prop-deviceId', node.config.deviceId);
				break;
			case 'midiSendCC':
				html += `<div class="property-group">
					<label class="property-label">MIDI Output Device</label>
					<select class="property-input" id="prop-deviceId">
						<option value="">Select MIDI Output Device...</option>
					</select>
				</div>
				<div class="property-group">
					<label class="property-label">Controller Number (0-127)</label>
					<input type="number" class="property-input" id="prop-controller" value="${this.escapeHtml(node.config.controller || 1)}" min="0" max="127">
				</div>
				<div class="property-group">
					<label class="property-label">Value (0-127)</label>
					<input type="number" class="property-input" id="prop-value" value="${this.escapeHtml(node.config.value || 64)}" min="0" max="127">
				</div>
				<div class="property-group">
					<label class="property-label">Channel (1-16)</label>
					<input type="number" class="property-input" id="prop-channel" value="${this.escapeHtml(node.config.channel || 1)}" min="1" max="16">
				</div>
				<p class="property-help">Sends a MIDI Control Change message to the selected output device.</p>`;
				this.populateMIDIOutputDevices('prop-deviceId', node.config.deviceId);
				break;

			case 'rememberUser':
				html += this.renderUserMemoryTargetField(node, 'Adds the current event user if they are not already present; repeat participation updates their count.');
				html += `
					<div class="property-group">
						<label class="property-label">Reason or Activity (optional)</label>
						<input type="text" class="property-input" id="prop-reason" value="${this.escapeHtml(node.config.reason || '')}" placeholder="e.g., Heart Me gift, liked stream">
						<div class="property-help">Supports template variables such as {event}, {message}, and {donation}.</div>
					</div>`;
				break;

			case 'forgetUser':
				html += this.renderUserMemoryTargetField(node, 'Removes only the current event user from the selected memory.');
				break;

			case 'clearUserMemory':
				html += this.renderUserMemoryTargetField(node, 'Clears every user from this memory object without affecting other memories or state nodes.');
				break;

			case 'pickRandomUser':
				html += this.renderUserMemoryTargetField(node, 'Selects one unique remembered user using secure randomness when available.');
				html += `
					<div class="property-group">
						<label><input type="checkbox" class="property-input" id="prop-removeSelected" ${node.config.removeSelected ? 'checked' : ''}> Remove selected user after the draw</label>
					</div>
					<div class="property-help">Downstream templates can use {selectedUser}, {selectedUserId}, {selectedUserSource}, {selectedUserParticipationCount}, and {userMemoryCount}.</div>`;
				break;
				
			case 'setGateState':
				html += `
					<div class="property-group" style="background: #f0f8ff; color: #333; padding: 10px; border-radius: 4px; margin-bottom: 10px;">
						<strong>💡 How this works:</strong><br>
						Controls an <strong>ON/OFF Switch</strong> node. First add a 🚦 ON/OFF Switch to your flow, then use this action to flip it ON or OFF.
					</div>
					<div class="property-group">
						<label class="property-label">Target Switch</label>
						<select class="property-input" id="prop-targetNodeId">
							<option value="">Select ON/OFF Switch...</option>
							${this.currentFlow?.nodes
								?.filter(n => n.type === 'state' && n.stateType === 'GATE')
								?.map(n => `<option value="${this.escapeHtml(n.id)}" ${node.config.targetNodeId === n.id ? 'selected' : ''}>${this.escapeHtml(n.config?.name || 'Unnamed Gate')}</option>`)
								?.join('') || ''}
						</select>
						${!this.currentFlow?.nodes?.some(n => n.type === 'state' && n.stateType === 'GATE') ? 
							'<div class="property-help" style="color: #ff6b6b;">⚠️ No ON/OFF Switch nodes found! Add one from the State Nodes section.</div>' : 
							'<div class="property-help">Select which switch to control</div>'}
					</div>
					<div class="property-group">
						<label class="property-label">Set State To</label>
						<select class="property-input" id="prop-state">
							<option value="ALLOW" ${node.config.state === 'ALLOW' ? 'selected' : ''}>ON - Let messages through</option>
							<option value="BLOCK" ${node.config.state === 'BLOCK' ? 'selected' : ''}>OFF - Block messages</option>
						</select>
					</div>`;
				break;
				
			case 'resetStateNode':
				html += `
					<div class="property-group">
						<label class="property-label">Target State Node</label>
						<select class="property-input" id="prop-targetNodeId">
							<option value="">Select State Node...</option>
							${this.currentFlow?.nodes
								?.filter(n => n.type === 'state')
								?.map(n => `<option value="${this.escapeHtml(n.id)}" ${node.config.targetNodeId === n.id ? 'selected' : ''}>${this.escapeHtml(n.config?.name || 'Unnamed')} (${this.escapeHtml(n.stateType)})</option>`)
								?.join('') || ''}
						</select>
						<div class="property-help">Resets the selected state node to its initial configuration</div>
					</div>`;
				break;
				
			case 'setCounter':
				html += `
					<div class="property-group" style="background: #f0f8ff; color: #333; padding: 10px; border-radius: 4px; margin-bottom: 10px;">
						<strong>💡 How this works:</strong><br>
						Sets a <strong>Counter</strong> node to a specific value. First add a 🔢 Counter to your flow, then use this to reset it or set it to any number.
					</div>
					<div class="property-group">
						<label class="property-label">Target Counter</label>
						<select class="property-input" id="prop-targetNodeId">
							<option value="">Select Counter...</option>
							${this.currentFlow?.nodes
								?.filter(n => n.type === 'state' && n.stateType === 'COUNTER')
								?.map(n => `<option value="${this.escapeHtml(n.id)}" ${node.config.targetNodeId === n.id ? 'selected' : ''}>${this.escapeHtml(n.config?.name || 'Unnamed Counter')}</option>`)
								?.join('') || ''}
						</select>
						${!this.currentFlow?.nodes?.some(n => n.type === 'state' && n.stateType === 'COUNTER') ? 
							'<div class="property-help" style="color: #ff6b6b;">⚠️ No Counter nodes found! Add one from the State Nodes section.</div>' : 
							'<div class="property-help">Select which counter to modify</div>'}
					</div>
					<div class="property-group">
						<label class="property-label">Set Value To</label>
						<input type="number" class="property-input" id="prop-value" 
							value="${this.escapeHtml(node.config.value || 0)}">
						<div class="property-help">Example: Set to 0 to reset the counter</div>
					</div>`;
				break;
				
			case 'incrementCounter':
				html += `
					<div class="property-group" style="background: #f0f8ff; color: #333; padding: 10px; border-radius: 4px; margin-bottom: 10px;">
						<strong>💡 How this works:</strong><br>
						Adds or subtracts from a <strong>Counter</strong> node. Use this when you want to add points, track multiple items, or count down.
					</div>
					<div class="property-group">
						<label class="property-label">Target Counter</label>
						<select class="property-input" id="prop-targetNodeId">
							<option value="">Select Counter...</option>
							${this.currentFlow?.nodes
								?.filter(n => n.type === 'state' && n.stateType === 'COUNTER')
								?.map(n => `<option value="${this.escapeHtml(n.id)}" ${node.config.targetNodeId === n.id ? 'selected' : ''}>${this.escapeHtml(n.config?.name || 'Unnamed Counter')}</option>`)
								?.join('') || ''}
						</select>
						${!this.currentFlow?.nodes?.some(n => n.type === 'state' && n.stateType === 'COUNTER') ? 
							'<div class="property-help" style="color: #ff6b6b;">⚠️ No Counter nodes found! Add one from the State Nodes section.</div>' : 
							'<div class="property-help">Select which counter to change</div>'}
					</div>
					<div class="property-group">
						<label class="property-label">Change Amount</label>
						<input type="number" class="property-input" id="prop-delta" 
							value="${this.escapeHtml(node.config.delta || 1)}">
						<div class="property-help">Examples: 1 to add one, -1 to subtract one, 10 to add ten points</div>
					</div>`;
				break;
				
			case 'checkCounter':
				html += `
					<div class="property-group">
						<label class="property-label">Target Counter Node</label>
						<select class="property-input" id="prop-targetNodeId">
							<option value="">Select Counter Node...</option>
							${this.currentFlow?.nodes
								?.filter(n => n.type === 'state' && n.stateType === 'COUNTER')
								?.map(n => `<option value="${this.escapeHtml(n.id)}" ${node.config.targetNodeId === n.id ? 'selected' : ''}>${this.escapeHtml(n.config?.name || 'Unnamed Counter')}</option>`)
								?.join('') || ''}
						</select>
						<div class="property-help">Adds {counterValue}, {counterTarget}, and {counterRemaining} to the message for downstream nodes</div>
					</div>`;
				break;
				
			case 'stopAudioClips':
                html += '<p class="property-help">Stops audio clips and clears the sound queue in the Flow Actions overlay.</p>';
                break;
			case 'playAudioClip':
				html += `${this.renderLocalMediaSource(node, {
						label: 'Audio URL or Local File',
						inputId: 'prop-audioUrl',
						configKey: 'audioUrl',
						uploadButtonId: 'uploadAudioBtn',
						mediaType: 'audio'
					})}
						 <div class="property-group">
							<label class="property-label" for="prop-volume">Volume (0 = silent, 1 = full volume)</label>
							<input type="number" class="property-input" id="prop-volume" value="${this.escapeHtml(node.config.volume ?? 1.0)}" min="0" max="1" step="0.1">
						</div>
                        <details class="property-group audio-playback-options"><summary>Playback options</summary>
                            ${node.config.audioEntrance || this.currentFlow.nodes.some(n => n.stateType === 'USER_MEMORY') ? `
                                <label><input type="checkbox" class="property-input" id="prop-audioEntrance" ${node.config.audioEntrance ? 'checked' : ''}> First chat per viewer</label>
                                <div id="entrance-memory" ${node.config.audioEntrance ? '' : 'hidden'}>
                                    ${this.renderUserMemoryTargetField(node, 'Plays once per viewer until this memory resets.')}
                                </div>` : ''}
                            <label class="property-label" for="prop-audioPlayback">When another clip is playing</label>
                            <select class="property-input" id="prop-audioPlayback">
                                <option value="overlap" ${!node.config.audioPlayback || node.config.audioPlayback === 'overlap' ? 'selected' : ''}>Play together</option>
                                <option value="queue" ${node.config.audioPlayback === 'queue' ? 'selected' : ''}>Wait in the sound queue</option>
                                <option value="interrupt" ${node.config.audioPlayback === 'interrupt' ? 'selected' : ''}>Replace the queued sound</option>
                            </select>
                            <label class="property-label" for="prop-audioCooldown">Cooldown for this action (seconds)</label>
                            <input class="property-input" id="prop-audioCooldown" type="number" min="0" max="3600" step="1" value="${Math.max(0, Number(node.config.audioCooldown) || 0)}">
                            <p class="property-help">The queue holds up to 30 waiting clips, each up to two minutes. For point rewards, put a Rate Limiter before Spend Points; skipping a sound does not refund a separate charge.</p>
                        </details>
                        <div class="property-help">Play live audio through the Flow Actions browser source. Mute the same event in other overlays to avoid hearing it twice. <a href="event-flow-guide.html" target="_blank" rel="noopener">Setup guide</a></div>`;
				break;

			default:
				html += `<p class="property-help">This node type (${this.escapeHtml(node[subtypeField])}) has no specific configurable properties.</p>`;
		}

		propertiesContent.innerHTML = html;
		if (node.type === 'action' && node.actionType === 'printThermal' && window.ninjafy?.listThermalPrinters) {
			window.ninjafy.listThermalPrinters().then(printers => {
				const datalist = document.getElementById('eventflow-thermal-printers');
				if (!datalist || !Array.isArray(printers)) return;
				datalist.replaceChildren(...printers.map(printer => {
					const option = document.createElement('option');
					option.value = printer.name;
					option.label = `${printer.displayName || printer.name}${printer.isDefault ? ' (default)' : ''}`;
					return option;
				}));
			}).catch(error => console.warn('[EventFlowEditor] Printer discovery failed:', error?.message || error));
		}
		if (this.isCustomCodeNode(node)) {
			const codeInput = document.getElementById('prop-code');
			if (codeInput) codeInput.value = this.getCustomCode(node);
		}
		this.addPropertiesEventListeners(node.id); // Pass node.id to correctly re-attach listeners
		if (node.actionType === 'showAiEventOverlay') this.loadAiEventChoices(node);
	}

    async loadAiEventChoices(node) {
        const status = document.getElementById('ai-event-flow-status');
        try {
            let choices;
            if (window.SSNAiEventBackground) choices = await window.SSNAiEventBackground.choices();
            else if (this.isExtensionRuntimeAvailable()) {
                choices = await new Promise((resolve, reject) => {
                    chrome.runtime.sendMessage({ cmd: 'aiEventFlow', action: 'list' }, response => {
                        if (chrome.runtime.lastError || !response || response.error) reject(new Error('Open SSN to load saved overlays.'));
                        else resolve(response.value);
                    });
                });
            } else throw new Error('Open the local SSN editor to choose saved overlays.');
            if (status !== document.getElementById('ai-event-flow-status')) return;
            if (!choices.length) { status.textContent = 'Create an overlay in SSN’s AI Event Overlay settings first.'; return; }
            const profile = document.createElement('select');
            profile.id = 'prop-profile'; profile.className = 'property-input';
            const option = (select, value, label) => { const item = document.createElement('option'); item.value = value; item.textContent = label; select.appendChild(item); };
            option(profile, '', 'Choose an overlay');
            choices.forEach(p => option(profile, p.id, p.name + (p.mode === 'flow' ? '' : ' (change trigger to Event Flow)')));
            if (node.config.profile && !choices.some(p => p.id === node.config.profile)) option(profile, node.config.profile, node.config.profile + ' (not found)');
            profile.value = node.config.profile || '';
            document.getElementById('prop-profile').replaceWith(profile);
            const variation = document.createElement('select');
            variation.id = 'prop-variation'; variation.className = 'property-input';
            document.getElementById('prop-variation').replaceWith(variation);
            const update = () => {
                const saved = choices.find(p => p.id === profile.value);
                variation.textContent = ''; option(variation, '', 'No variation');
                if (saved) saved.variations.forEach(value => option(variation, value, value));
                if (node.config.variation && (!saved || saved.variations.indexOf(node.config.variation) < 0)) option(variation, node.config.variation, node.config.variation + ' (not approved)');
                variation.value = node.config.variation || '';
                status.textContent = !saved ? 'Choose a saved overlay.' : saved.mode !== 'flow' ? 'Change its trigger to Event Flow in overlay settings.' : node.config.variation && saved.variations.indexOf(node.config.variation) < 0 ? 'Choose an approved variation.' : 'Keep this overlay’s Browser Source open in OBS.';
            };
            profile.addEventListener('change', () => { node.config.profile = profile.value; node.config.variation = ''; update(); this.markUnsavedChanges(true); this.renderNodeOnCanvas(node.id); });
            variation.addEventListener('change', () => { node.config.variation = variation.value; update(); this.markUnsavedChanges(true); this.renderNodeOnCanvas(node.id); });
            update();
        } catch (error) {
            if (status === document.getElementById('ai-event-flow-status')) status.textContent = error.message;
        }
    }

    renderChatGroupField(saved, voiceRule) {
        const field = voiceRule ? 'data-voice-field="group" data-node-meta="true"' : 'id="prop-group"';
        const name = this.escapeHtml(saved || '');
        return '<label class="property-label">Chat group<select class="property-input" data-chat-group ' + field +
            '><option value="">Choose a group</option>' + (name ? '<option value="' + name + '" selected>' + name + '</option>' : '') + '</select></label>';
    }

    async loadChatGroupOptions(select) {
        try {
            const names = await this.eventFlowSystem.getChatGroupNames();
            if (!select.isConnected) return;
            const current = select.value;
            select.length = 0;
            select.add(new Option(names.length ? 'Choose a group' : 'Create a group in Main Chat', ''));
            if (current && !names.includes(current)) names.push(current);
            names.forEach(name => select.add(new Option(name, name)));
            select.value = current;
        } catch (error) {
            select.options[0].text = 'Could not load chat groups';
        }
    }

    renderChatVoiceRules(rules, requireRole) {
        const roles = { person: 'People by name', vip: 'VIPs', member: 'Members', follower: 'Confirmed followers', group: 'Custom group' };
        const guide = this.escapeHtml(this.resolveGuideTarget('chat-voices'));
        let html = `<div class="property-group">
            <label class="property-label" title="Everyone, including people listed by name, must match a listed role or custom group.">
                <input type="checkbox" class="property-input" id="prop-requireChatVoiceRole" ${requireRole === true ? 'checked' : ''}>
                Require a listed role
            </label>
        </div>
        <p class="property-help">A person's voice takes priority, then the first matching role or group. Leave a voice blank to use the Flow Actions voice. <a href="${guide}" target="_blank" rel="noopener">Voice setup guide</a></p>`;
        rules.forEach((rule, index) => {
            if (!rule) return;
            const options = Object.keys(roles).map(key =>
                '<option value="' + key + '"' + (rule.role === key ? ' selected' : '') + '>' + roles[key] + '</option>').join('');
            html += `<fieldset class="property-group" data-chat-voice-row="${index}">
                <legend>Voice ${index + 1}</legend>
                <label class="property-label">Read messages from
                    <select class="property-input" data-voice-field="role" data-node-meta="true">${options}</select>
                </label>`;
            if (rule.role === 'group') {
                html += this.renderChatGroupField(rule.group, true);
            } else if (rule.role === 'person') {
                html += `<label class="property-label">Account names or IDs
                    <input class="property-input" data-voice-field="account" data-node-meta="true" value="${this.escapeHtml(rule.account || '')}" placeholder="alex:twitch, pat:kick">
                </label>`;
            }
            html += `<label class="property-label">Voice name or ID
                    <input class="property-input" data-voice-field="voice" data-node-meta="true" value="${this.escapeHtml(rule.voice || '')}" placeholder="Flow Actions default">
                </label>
                <button type="button" class="btn btn-small" data-remove-voice>Remove</button>
            </fieldset>`;
        });
        return html + '<button type="button" class="btn" id="add-chat-voice">Add person or group</button>';
    }

    addPropertiesEventListeners(nodeId) {
        const nodeData = this.currentFlow.nodes.find(n => n.id === nodeId);
        if (!nodeData) return;

        if (nodeData.type === 'trigger' && nodeData.triggerType === 'apiTrigger') {
            const trigger = document.getElementById('prop-trigger');
            const example = document.getElementById('workflow-api-request');
            const updateExample = () => {
                example.textContent = JSON.stringify({ action: 'triggerWorkflow', value: { trigger: trigger.value } }, null, 2);
            };
            trigger.addEventListener('input', updateExample);
            updateExample();
        }

        const chatVoices = document.getElementById('chat-voices-enabled');
        if (chatVoices) chatVoices.addEventListener('change', () => {
            nodeData.config.useChatVoiceRules = chatVoices.checked;
            if (chatVoices.checked && !Array.isArray(nodeData.config.chatVoiceRules)) {
                nodeData.config.chatVoiceRules = [{ role: 'group', group: '', voice: nodeData.config.voice || '' }];
            }
            this.markUnsavedChanges(true);
            this.showNodeProperties(nodeData);
            this.renderNodeOnCanvas(nodeData.id);
            document.getElementById('chat-voices-enabled').focus();
        });
        document.querySelectorAll('#node-properties-content [data-chat-group]').forEach(select => {
            this.loadChatGroupOptions(select);
            select.addEventListener('focus', () => this.loadChatGroupOptions(select));
        });
        const addVoice = document.getElementById('add-chat-voice');
        if (addVoice && Array.isArray(nodeData.config.chatVoiceRules)) {
            const rules = nodeData.config.chatVoiceRules;
            const refresh = () => {
                this.markUnsavedChanges(true);
                this.showNodeProperties(nodeData);
            };
            addVoice.addEventListener('click', () => {
                rules.push({ role: 'person', account: '', voice: '' });
                refresh();
                document.querySelector('#node-properties-content [data-chat-voice-row="' + (rules.length - 1) + '"] [data-voice-field="account"]').focus();
            });
            document.querySelectorAll('#node-properties-content [data-chat-voice-row]').forEach(row => {
                const index = Number(row.dataset.chatVoiceRow);
                row.querySelector('[data-remove-voice]').addEventListener('click', () => {
                    rules.splice(index, 1);
                    refresh();
                });
                row.querySelectorAll('[data-voice-field]').forEach(input => {
                    const field = input.dataset.voiceField;
                    input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', () => {
                        rules[index][field] = input.value;
                        if (field === 'role') {
                            refresh();
                            document.querySelector('#node-properties-content [data-chat-voice-row="' + index + '"] [data-voice-field="role"]').focus();
                        } else {
                            this.markUnsavedChanges(true);
                        }
                    });
                });
            });
        }

        const openCustomCodeEditorButton = document.getElementById('open-custom-code-editor-btn');
        if (openCustomCodeEditorButton) {
            openCustomCodeEditorButton.addEventListener('click', () => {
                this.openCustomCodeEditor(nodeData.id, openCustomCodeEditorButton);
            });
        }

        const subtypeSelect = document.getElementById('node-subtype-prop');
        if (subtypeSelect) {
            subtypeSelect.addEventListener('change', (e) => {
                const newSubtype = e.target.value;
                const nodeType = e.target.dataset.nodetype; // Should be 'trigger', 'action', or 'logic'
                
                if (nodeType === 'trigger') nodeData.triggerType = newSubtype;
                else if (nodeType === 'action') nodeData.actionType = newSubtype;
                else if (nodeType === 'logic') nodeData.logicType = newSubtype;
                else if (nodeType === 'state') nodeData.stateType = newSubtype;
                
                nodeData.config = {}; // Reset config when subtype changes
                if (nodeType === 'state') {
                    if (newSubtype === 'GATE') nodeData.config = { name: 'Gate 1', defaultState: 'ALLOW', autoResetMs: 0 };
                    else if (newSubtype === 'COUNTER') nodeData.config = { name: 'Counter 1', initialCount: 0, targetCount: 5, resetOnTarget: true, mode: 'INCREMENT' };
                    else if (newSubtype === 'THROTTLE') nodeData.config = { messagesPerSecond: 1, burstSize: 1, dropStrategy: 'DROP_NEWEST' };
                    else if (newSubtype === 'USER_MEMORY') nodeData.config = { name: 'User Memory 1', persistence: 'session', resetAfterMs: 0, resetOnStreamStart: false, resetOnStreamStop: false };
                }
                this.markUnsavedChanges(true);
                this.showNodeProperties(nodeData); // Rerender properties for the new subtype
                this.renderFlow();
            });
        }

        const labelInput = document.getElementById('node-label-prop');
        if (labelInput) {
            labelInput.addEventListener('input', (e) => {
                const label = e.target.value.trim();
                if (label) nodeData.label = label;
                else delete nodeData.label;
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        document.querySelectorAll('#node-properties-content .property-input:not([data-node-meta="true"])').forEach(input => {
            const propId = input.id.replace('prop-', '');
            input.addEventListener('input', (e) => { // 'change' for select/checkbox, 'input' for text/textarea
                if (nodeData.actionType === 'playAudioClip' && propId === 'audioUrl') {
                    delete nodeData.config.audioChoices;
                    delete nodeData.config.uploadedMediaName;
                }
                if (e.target.type === 'checkbox') {
                    nodeData.config[propId] = e.target.checked;
                    if (propId === 'includeMessage' && document.getElementById('webhook-body-group')) {
                        document.getElementById('webhook-body-group').style.display = e.target.checked ? 'none' : 'block';
                    }
                } else if (e.target.type === 'number') {
                    nodeData.config[propId] = parseFloat(e.target.value) || 0;
                } else if (nodeData.triggerType === 'timeOfDay' && propId === 'times') {
                    nodeData.config.times = e.target.value.split(',').map(time => time.trim()).filter(Boolean);
                } else {
                    nodeData.config[propId] = e.target.value;
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
             if (input.type === 'checkbox' || input.tagName === 'SELECT') { // Also listen for change for these
                input.addEventListener('change', (e) => { // Ensure changes are captured
                    if (e.target.type === 'checkbox') nodeData.config[propId] = e.target.checked;
                    else nodeData.config[propId] = e.target.value;
                    if (propId === 'audioEntrance') {
                        document.getElementById('entrance-memory').hidden = !e.target.checked;
                        this.renderFlow();
                    }

                     if (propId === 'includeMessage' && document.getElementById('webhook-body-group')) {
                        document.getElementById('webhook-body-group').style.display = e.target.checked ? 'none' : 'block';
                    }
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
        });

        if (nodeData.actionType === 'commerceControl') {
            const select = document.getElementById('prop-command');
            const products = document.getElementById('commerce-product-fields'), boards = document.getElementById('commerce-board-fields');
            if (select && products && boards) {
                const updateCommerceFields = () => { const isBoard = !['show','next','hide','resume'].includes(select.value); products.hidden = isBoard; boards.hidden = !isBoard; boards.open = isBoard; };
                select.addEventListener('change', updateCommerceFields); updateCommerceFields();
            }
        }

        // Special handling for relay destination dropdown
        const destinationSelect = document.getElementById('prop-destination-select');
        const destinationCustom = document.getElementById('prop-destination-custom');
        
        if (destinationSelect && destinationCustom) {
            destinationSelect.addEventListener('change', (e) => {
                if (e.target.value === 'custom') {
                    destinationCustom.style.display = 'block';
                    nodeData.config.destination = destinationCustom.value || '';
                } else {
                    destinationCustom.style.display = 'none';
                    nodeData.config.destination = e.target.value;
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
            
            destinationCustom.addEventListener('input', (e) => {
                nodeData.config.destination = e.target.value;
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        // Special handling for reflectionFilter window visibility
        const policySelect = document.getElementById('prop-policy');
        const windowGroup = document.getElementById('reflection-window-group');
        if (policySelect && windowGroup) {
            policySelect.addEventListener('change', (e) => {
                windowGroup.style.display = (e.target.value === 'allow-first') ? '' : 'none';
                // ensure config refresh
                if (nodeData && nodeData.config) {
                    nodeData.config.policy = e.target.value;
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        const pinModeSelect = document.getElementById('prop-mode');
        const pinMessageIdGroup = document.getElementById('pin-message-id-group');
        if (pinModeSelect && pinMessageIdGroup && nodeData.actionType === 'pinMessage') {
            pinModeSelect.addEventListener('change', (e) => {
                pinMessageIdGroup.style.display = e.target.value === 'nextPinned' ? 'none' : '';
                if (nodeData && nodeData.config) {
                    nodeData.config.mode = e.target.value;
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        // Special handling for sanitizeMode dropdown (Send Message node)
        const sanitizeModeSelect = document.getElementById('prop-sanitizeMode');
        if (sanitizeModeSelect) {
            sanitizeModeSelect.addEventListener('change', (e) => {
                const warning = document.getElementById('sanitize-warning');
                if (warning) {
                    warning.style.display = e.target.value === 'safe' ? 'none' : 'block';
                }
                if (nodeData && nodeData.config) {
                    nodeData.config.sanitizeMode = e.target.value;
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        // Special handling for compareProperty - show/hide custom property input
        const propertySelect = document.getElementById('prop-property-select');
        const customPropertyGroup = document.getElementById('custom-property-group');
        const customPropertyInput = document.getElementById('prop-property');
        if (propertySelect && customPropertyGroup) {
            propertySelect.addEventListener('change', (e) => {
                const teamLevelHelp = document.getElementById('team-level-property-help');
                if (teamLevelHelp) teamLevelHelp.style.display = e.target.value === 'meta.teamMemberLevel' ? '' : 'none';
                if (e.target.value === '_custom') {
                    customPropertyGroup.style.display = '';
                    // Use the custom input value
                    nodeData.config.property = customPropertyInput?.value || '';
                } else {
                    customPropertyGroup.style.display = 'none';
                    nodeData.config.property = e.target.value;
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        // Special handling for eventType - show/hide custom event input
        const eventTypeSelect = document.getElementById('prop-eventType-select');
        const customEventGroup = document.getElementById('custom-event-group');
        const customEventInput = document.getElementById('prop-eventType');
        if (eventTypeSelect && customEventGroup) {
            eventTypeSelect.addEventListener('change', (e) => {
                if (e.target.value === '_custom') {
                    customEventGroup.style.display = '';
                    // Use the custom input value
                    nodeData.config.eventType = customEventInput?.value || '';
                } else {
                    customEventGroup.style.display = 'none';
                    nodeData.config.eventType = e.target.value;
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        // Special handling for source checkboxes in event triggers
        const sourceCheckboxes = document.querySelectorAll('.source-checkbox');
        if (sourceCheckboxes.length > 0) {
            sourceCheckboxes.forEach(checkbox => {
                checkbox.addEventListener('change', () => {
                    const selectedSources = [];
                    document.querySelectorAll('.source-checkbox:checked').forEach(cb => {
                        selectedSources.push(cb.value);
                    });
                    nodeData.config.sources = selectedSources;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            });
        }

        // Special handling for randomChance probability slider
        if (nodeData.triggerType === 'randomChance' || nodeData.type === 'trigger' && this.selectedNode?.triggerType === 'randomChance') {
            const slider = document.getElementById('prop-probability-slider');
            const input = document.getElementById('prop-probability');
            const cooldownInput = document.getElementById('prop-cooldownMs');
            
            if (slider && input) {
                // Sync slider and input
                slider.addEventListener('input', (e) => {
                    const percentage = parseFloat(e.target.value);
                    input.value = percentage;
                    nodeData.config.probability = percentage / 100; // Store as decimal
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
                
                input.addEventListener('input', (e) => {
                    const percentage = Math.min(100, Math.max(0, parseFloat(e.target.value) || 0));
                    slider.value = percentage;
                    input.value = percentage;
                    nodeData.config.probability = percentage / 100; // Store as decimal
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
            
            // Convert cooldown from seconds to milliseconds
            if (cooldownInput) {
                cooldownInput.addEventListener('input', (e) => {
                    const seconds = parseFloat(e.target.value) || 0;
                    nodeData.config.cooldownMs = seconds * 1000; // Convert to ms
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
        }

        // Special handling for messageProperties checkboxes
        if (nodeData.triggerType === 'messageProperties' || nodeData.type === 'trigger' && this.selectedNode?.triggerType === 'messageProperties') {
            // Handle requireAll radio buttons
            document.querySelectorAll('input[name="prop-requireAll"]').forEach(radio => {
                radio.addEventListener('change', (e) => {
                    nodeData.config.requireAll = e.target.value === 'true';
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            });
            
            // Handle required properties checkboxes
            document.querySelectorAll('.prop-required').forEach(checkbox => {
                checkbox.addEventListener('change', (e) => {
                    if (!nodeData.config.requiredProperties) nodeData.config.requiredProperties = [];
                    
                    if (e.target.checked) {
                        if (!nodeData.config.requiredProperties.includes(e.target.value)) {
                            nodeData.config.requiredProperties.push(e.target.value);
                        }
                    } else {
                        nodeData.config.requiredProperties = nodeData.config.requiredProperties.filter(p => p !== e.target.value);
                    }

                    // Keep first-time chatter toggle and last-activity mutual exclusion in sync
                    if (e.target.value === 'firsttime') {
                        if (e.target.checked) {
                            if (firstTimeToggle) firstTimeToggle.checked = true;
                            if (lastToggle) {
                                lastToggle.checked = false;
                                ensureLastActivityConfig();
                                nodeData.config.lastActivityFilter.enabled = false;
                            }
                        } else {
                            if (firstTimeToggle) firstTimeToggle.checked = false;
                        }
                        updateMutualExclusion();
                    }
                    
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            });
            
            // Handle forbidden properties checkboxes
            document.querySelectorAll('.prop-forbidden').forEach(checkbox => {
                checkbox.addEventListener('change', (e) => {
                    if (!nodeData.config.forbiddenProperties) nodeData.config.forbiddenProperties = [];
                    
                    if (e.target.checked) {
                        if (!nodeData.config.forbiddenProperties.includes(e.target.value)) {
                            nodeData.config.forbiddenProperties.push(e.target.value);
                        }
                    } else {
                        nodeData.config.forbiddenProperties = nodeData.config.forbiddenProperties.filter(p => p !== e.target.value);
                    }
                    
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            });

            const ensureLastActivityConfig = () => {
                if (!nodeData.config.lastActivityFilter) {
                    nodeData.config.lastActivityFilter = { enabled: false, mode: 'within', amount: 10, unit: 'minutes' };
                }
            };

            const lastToggle = document.getElementById('prop-lastActivity-enabled');
            const lastControls = document.getElementById('last-activity-controls');
            const lastValue = document.getElementById('prop-lastActivity-value');
            const lastUnit = document.getElementById('prop-lastActivity-unit');
            const lastModeRadios = document.querySelectorAll('input[name="prop-lastActivity-mode"]');
            const quickButtons = document.querySelectorAll('.quick-last-activity');
            const firstTimeToggle = document.getElementById('prop-firsttime-only');

            const addRequiredProperty = (prop) => {
                if (!nodeData.config.requiredProperties) nodeData.config.requiredProperties = [];
                if (!nodeData.config.requiredProperties.includes(prop)) {
                    nodeData.config.requiredProperties.push(prop);
                }
            };

            const removeRequiredProperty = (prop) => {
                if (!nodeData.config.requiredProperties) nodeData.config.requiredProperties = [];
                nodeData.config.requiredProperties = nodeData.config.requiredProperties.filter(p => p !== prop);
            };

            const updateMutualExclusion = () => {
                const firstTimeActive = firstTimeToggle && firstTimeToggle.checked;
                const lastActiveEnabled = lastToggle && lastToggle.checked;

                if (firstTimeToggle) {
                    firstTimeToggle.disabled = Boolean(lastActiveEnabled);
                }
                if (lastToggle) {
                    lastToggle.disabled = Boolean(firstTimeActive);
                }
                if (lastControls) {
                    const disabled = firstTimeActive || !lastActiveEnabled;
                    lastControls.style.opacity = disabled ? '0.6' : '';
                    lastControls.style.pointerEvents = disabled ? 'none' : 'auto';
                }
            };

            if (lastToggle) {
                lastToggle.addEventListener('change', (e) => {
                    ensureLastActivityConfig();
                    nodeData.config.lastActivityFilter.enabled = e.target.checked;
                    if (e.target.checked && firstTimeToggle) {
                        firstTimeToggle.checked = false;
                        removeRequiredProperty('firsttime');
                    }
                    if (lastControls) {
                        lastControls.style.opacity = e.target.checked ? '' : '0.6';
                        lastControls.style.pointerEvents = e.target.checked ? 'auto' : 'none';
                    }
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                    updateMutualExclusion();
                });
            }

            if (lastValue) {
                lastValue.addEventListener('input', (e) => {
                    ensureLastActivityConfig();
                    const amount = Math.max(0, parseFloat(e.target.value) || 0);
                    nodeData.config.lastActivityFilter.amount = amount;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }

            if (lastUnit) {
                lastUnit.addEventListener('change', (e) => {
                    ensureLastActivityConfig();
                    nodeData.config.lastActivityFilter.unit = e.target.value;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                    updateMutualExclusion();
                });
            }

            if (lastModeRadios.length) {
                lastModeRadios.forEach(radio => {
                    radio.addEventListener('change', (e) => {
                        if (!e.target.checked) return;
                        ensureLastActivityConfig();
                        nodeData.config.lastActivityFilter.mode = e.target.value;
                        this.markUnsavedChanges(true);
                        this.renderNodeOnCanvas(nodeData.id);
                    });
                });
            }

            if (quickButtons.length) {
                quickButtons.forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        ensureLastActivityConfig();
                        const amount = parseFloat(btn.dataset.amount) || 0;
                        const unit = btn.dataset.unit || 'minutes';
                        nodeData.config.lastActivityFilter.amount = amount;
                        nodeData.config.lastActivityFilter.unit = unit;
                        nodeData.config.lastActivityFilter.enabled = true;
                        if (firstTimeToggle) {
                            firstTimeToggle.checked = false;
                            removeRequiredProperty('firsttime');
                        }
                        if (lastValue) lastValue.value = amount;
                        if (lastUnit) lastUnit.value = unit;
                        if (lastToggle) lastToggle.checked = true;
                        if (lastControls) {
                            lastControls.style.opacity = '';
                            lastControls.style.pointerEvents = 'auto';
                        }
                        this.markUnsavedChanges(true);
                        this.renderNodeOnCanvas(nodeData.id);
                        updateMutualExclusion();
                    });
                });
            }

            if (firstTimeToggle) {
                firstTimeToggle.addEventListener('change', (e) => {
                    if (e.target.checked) {
                        addRequiredProperty('firsttime');
                        if (lastToggle) {
                            lastToggle.checked = false;
                            ensureLastActivityConfig();
                            nodeData.config.lastActivityFilter.enabled = false;
                        }
                    } else {
                        removeRequiredProperty('firsttime');
                    }
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                    updateMutualExclusion();
                });
            }

            // Initialize mutual exclusion state on load
            updateMutualExclusion();
        }

        // Special handling for User Memory state nodes
        if (nodeData.type === 'state' && nodeData.stateType === 'USER_MEMORY') {
            const resetAfterInput = document.getElementById('prop-resetAfterMs');
            if (resetAfterInput) {
                resetAfterInput.addEventListener('input', event => {
                    const seconds = Math.max(0, parseFloat(event.target.value) || 0);
                    nodeData.config.resetAfterMs = seconds * 1000;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }

            const clearButton = document.getElementById('clear-user-memory-now');
            if (clearButton) {
                clearButton.addEventListener('click', async event => {
                    event.preventDefault();
                    const memoryName = nodeData.config?.name || 'this User Memory';
                    if (!confirm(`Clear every remembered user from "${memoryName}"?`)) return;
                    if (!this.eventFlowSystem || typeof this.eventFlowSystem.clearUserMemory !== 'function') return;
                    const clearResult = await this.eventFlowSystem.clearUserMemory(nodeData.id, this.currentFlow, 'editor');
                    if (clearResult && clearResult.success) {
                        this.showNotification(`Cleared ${clearResult.clearedCount} user${clearResult.clearedCount === 1 ? '' : 's'} from ${memoryName}.`, 'success');
                        this.renderNodeOnCanvas(nodeData.id);
                    } else {
                        this.showNotification(clearResult?.error || 'Unable to clear User Memory.', 'error');
                    }
                });
            }
        }

        // Special handling for counter trigger
        if (nodeData.triggerType === 'counter' || nodeData.type === 'trigger' && this.selectedNode?.triggerType === 'counter') {
            const countTypeSelect = document.getElementById('prop-countType');
            const propertyGroup = document.getElementById('counter-property-group');
            
            if (countTypeSelect) {
                countTypeSelect.addEventListener('change', (e) => {
                    nodeData.config.countType = e.target.value;
                    
                    // Show/hide property name field based on count type
                    if (propertyGroup) {
                        if (e.target.value === 'property' || e.target.value === 'value') {
                            propertyGroup.style.display = '';
                        } else {
                            propertyGroup.style.display = 'none';
                        }
                    }
                    
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
            
            // Handle reset after conversion from seconds to milliseconds
            const resetAfterInput = document.getElementById('prop-resetAfterMs');
            if (resetAfterInput) {
                resetAfterInput.addEventListener('input', (e) => {
                    const seconds = parseFloat(e.target.value) || 0;
                    nodeData.config.resetAfterMs = seconds * 1000; // Convert to ms
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
        }
        
        // Special handling for userPool trigger
        if (nodeData.triggerType === 'userPool' || nodeData.type === 'trigger' && this.selectedNode?.triggerType === 'userPool') {
            const requireEntryCheckbox = document.getElementById('prop-requireEntry');
            const keywordGroup = document.getElementById('pool-keyword-group');
            const resetAfterInput = document.getElementById('prop-resetAfterMs');
            
            if (requireEntryCheckbox) {
                requireEntryCheckbox.addEventListener('change', (e) => {
                    nodeData.config.requireEntry = e.target.checked;
                    
                    // Show/hide keyword field
                    if (keywordGroup) {
                        keywordGroup.style.display = e.target.checked ? '' : 'none';
                    }
                    
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
            
            // Handle reset after conversion from seconds to milliseconds
            if (resetAfterInput) {
                resetAfterInput.addEventListener('input', (e) => {
                    const seconds = parseFloat(e.target.value) || 0;
                    nodeData.config.resetAfterMs = seconds * 1000; // Convert to ms
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
        }
        
        // Special handling for accumulator trigger
        if (nodeData.triggerType === 'accumulator' || nodeData.type === 'trigger' && this.selectedNode?.triggerType === 'accumulator') {
            const resetAfterInput = document.getElementById('prop-resetAfterMs');
            
            // Handle reset after conversion from seconds to milliseconds
            if (resetAfterInput) {
                resetAfterInput.addEventListener('input', (e) => {
                    const seconds = parseFloat(e.target.value) || 0;
                    nodeData.config.resetAfterMs = seconds * 1000; // Convert to ms
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
        }

        // Special handling for setProperty action
        if (nodeData.actionType === 'setProperty' || nodeData.type === 'action' && this.selectedNode?.actionType === 'setProperty') {
            const propertySelect = document.getElementById('prop-property-select');
            const customPropertyDiv = document.getElementById('custom-property-name');
            const customPropertyInput = document.getElementById('prop-property');
            const valueInput = document.getElementById('prop-value');
            const colorInput = document.getElementById('prop-value-color');
            
            // Handle property dropdown change
            if (propertySelect) {
                propertySelect.addEventListener('change', (e) => {
                    const selectedValue = e.target.value;
                    
                    // Show/hide custom property name input
                    if (customPropertyDiv) {
                        customPropertyDiv.style.display = selectedValue === 'custom' ? '' : 'none';
                    }
                    
                    // Update the property value
                    if (selectedValue !== 'custom') {
                        nodeData.config.property = selectedValue;
                    } else if (customPropertyInput) {
                        nodeData.config.property = customPropertyInput.value || 'customProperty';
                    }
                    
                    // Refresh the properties panel to show appropriate value input
                    this.markUnsavedChanges(true);
                    this.showNodeProperties(nodeData);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
            
            // Handle custom property name input
            if (customPropertyInput) {
                customPropertyInput.addEventListener('input', (e) => {
                    nodeData.config.property = e.target.value;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
            
            // Handle color picker
            if (colorInput) {
                colorInput.addEventListener('input', (e) => {
                    const color = e.target.value;
                    if (valueInput) {
                        valueInput.value = color;
                    }
                    nodeData.config.value = color;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            }
            
            // Handle color preset buttons
            document.querySelectorAll('.color-preset-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const color = e.target.dataset.color;
                    if (valueInput) {
                        valueInput.value = color;
                    }
                    if (colorInput) {
                        colorInput.value = color;
                    }
                    nodeData.config.value = color;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                });
            });
        }

        // Special handling for source dropdown
        const sourceSelect = document.getElementById('prop-source');
        const sourceCustomInput = document.getElementById('prop-source-custom');
        
        if (sourceSelect) {
            sourceSelect.addEventListener('change', (e) => {
                if (e.target.value === 'custom') {
                    // Show custom input
                    if (!sourceCustomInput) {
                        // Need to re-render the properties to show the custom input
                        nodeData.config.source = '';
                        this.showNodeProperties(nodeData);
                    }
                } else {
                    // Hide custom input and use dropdown value
                    nodeData.config.source = e.target.value;
                    if (sourceCustomInput) {
                        // Re-render to hide the custom input
                        this.showNodeProperties(nodeData);
                    }
                }
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }
        
        if (sourceCustomInput) {
            sourceCustomInput.addEventListener('input', (e) => {
                nodeData.config.source = e.target.value;
                this.markUnsavedChanges(true);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        const openNodeMediaUpload = (popupName, configKey) => {
            const applyUploadUrl = (uploadedUrl, filename) => {
                let parsed;
                try { parsed = new URL(uploadedUrl); } catch (_) { return; }
                if (parsed.protocol !== 'https:' || !['fileuploads.socialstream.ninja', 'fileuploads.vdo.ninja'].includes(parsed.hostname) ||
                    parsed.username || parsed.password || !/^\/media\/[a-zA-Z0-9_-]+$/.test(parsed.pathname)) return;
                nodeData.config[configKey] = uploadedUrl;
                nodeData.config.sourceType = 'url';
                delete nodeData.config.localAssetId;
                delete nodeData.config.localAssetName;
                delete nodeData.config.localMediaType;
                delete nodeData.config.audioChoices;
                nodeData.config.uploadedMediaName = typeof filename === 'string' ? filename.slice(0, 200) : '';
                this.markUnsavedChanges(true);
                this.showNodeProperties(nodeData);
                this.renderNodeOnCanvas(nodeData.id);
                this.showNotification('Uploaded file selected. Save Flow to use it.', 'success');
            };

            if (window.ninjafy && typeof window.ninjafy.startMediaUpload === 'function') {
                window.ninjafy.startMediaUpload({ popupName })
                    .then((result) => {
                        if (result && result.success && result.url) {
                            applyUploadUrl(result.url, result.filename);
                        }
                    })
                    .catch((error) => {
                        console.warn('Hosted media upload failed:', error && error.message ? error.message : error);
                        this.showNotification('Upload did not finish. Try Upload again, or paste the uploaded file URL.', 'warning');
                    });
                return;
            }

            const uploadWindow = window.open('https://fileuploads.socialstream.ninja/popup/upload', popupName, 'width=640,height=640');

            window.addEventListener('message', function handleMessage(event) {
                if (event.origin !== 'https://fileuploads.socialstream.ninja' || event.source !== uploadWindow) return;

                if (event.data && event.data.type === 'media-uploaded') {
                    applyUploadUrl(event.data.url, event.data.filename);
                    window.removeEventListener('message', handleMessage);
                }
            });
        };

        // Add upload button handlers
        const uploadMediaBtn = document.getElementById('uploadMediaBtn');
        if (uploadMediaBtn) {
            uploadMediaBtn.addEventListener('click', () => {
                openNodeMediaUpload('uploadMedia', 'mediaUrl');
            });
        }

        // Handle removeType dropdown changes
        const removeTypeSelect = document.getElementById('prop-removeType');
        if (removeTypeSelect) {
            removeTypeSelect.addEventListener('change', (e) => {
                nodeData.config.removeType = e.target.value;
                this.markUnsavedChanges(true);
                this.showNodeProperties(nodeData); // Refresh to show/hide relevant fields
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        const uploadAudioBtn = document.getElementById('uploadAudioBtn');
        if (nodeData.actionType === 'playAudioClip' && window.SSNSoundLibrary) {
            const host = document.createElement('div');
            const properties = document.getElementById('node-properties-content');
            properties.prepend(host);
            const input = document.getElementById('prop-audioUrl');
            window.SSNSoundLibrary.attach({
                container: host, input, id: 'eventflow-audio', label: 'Sound clip',
                getValue: () => nodeData.config.sourceType === 'local' ? '' : (nodeData.config.audioUrl || ''),
                getSelectedLabel: () => nodeData.config.sourceType === 'local' ? '' : (nodeData.config.uploadedMediaName || ''),
                getVolume: () => nodeData.config.volume === undefined ? 0.35 : nodeData.config.volume,
                getChoices: () => nodeData.config.audioChoices || [],
                setChoices: values => {
                    nodeData.config.sourceType = 'url';
                    nodeData.config.audioUrl = values[0];
                    delete nodeData.config.uploadedMediaName;
                    nodeData.config.audioChoices = values;
                    delete nodeData.config.localAssetId;
                    delete nodeData.config.localAssetName;
                    delete nodeData.config.localMediaType;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                    this.showNodeProperties(nodeData);
                },
                setValue: value => {
                    delete nodeData.config.audioChoices;
                    nodeData.config.sourceType = 'url';
                    nodeData.config.audioUrl = value;
                    delete nodeData.config.uploadedMediaName;
                    delete nodeData.config.localAssetId;
                    delete nodeData.config.localAssetName;
                    delete nodeData.config.localMediaType;
                    this.markUnsavedChanges(true);
                    this.renderNodeOnCanvas(nodeData.id);
                    if (input) {input.value = value;} else {
                        this.showNodeProperties(nodeData);
                        document.getElementById('eventflow-audio-library').focus();
                    }
                }
            });
            const help = document.createElement('p');
            help.className = 'property-help';
            help.textContent = nodeData.config.audioChoices?.length > 1
                ? 'Random set (' + nodeData.config.audioChoices.length + '). Choosing one clip replaces the set.'
                : 'Listen previews the clip on this device.';
            host.appendChild(help);
        }
        if (uploadAudioBtn) {
            uploadAudioBtn.addEventListener('click', () => {
                openNodeMediaUpload('uploadAudio', 'audioUrl');
            });
        }

        const localMediaApi = this.getLocalMediaApi();
        const chooseLocalMediaBtn = document.getElementById('chooseLocalMediaBtn');
        if (chooseLocalMediaBtn) {
            chooseLocalMediaBtn.addEventListener('click', async () => {
                if (!localMediaApi) {
                    this.showNotification('Local files require the Social Stream Ninja standalone app or Media Bridge.', 'warning');
                    return;
                }
                const isAudio = nodeData.actionType === 'playAudioClip';
                try {
                    const result = await localMediaApi.select({
                        assetId: nodeData.config.sourceType === 'local' ? nodeData.config.localAssetId : '',
                        mediaType: isAudio ? 'audio' : '',
                        allowedMediaTypes: isAudio ? ['audio'] : ['image', 'video']
                    });
                    if (!result || !result.success || !result.asset) return;
                    nodeData.config.sourceType = 'local';
                    delete nodeData.config.uploadedMediaName;
                    nodeData.config.localAssetId = result.asset.id;
                    nodeData.config.localAssetName = result.asset.displayName || result.asset.fileName;
                    nodeData.config.localMediaType = result.asset.mediaType;
                    if (!isAudio) nodeData.config.mediaType = result.asset.mediaType;
                    this.markUnsavedChanges(true);
                    this.showNodeProperties(nodeData);
                    this.renderNodeOnCanvas(nodeData.id);
                } catch (error) {
                    this.showNotification(`Unable to select local media: ${error && error.message ? error.message : error}`, 'error');
                }
            });
        }

        const useMediaUrlBtn = document.getElementById('useMediaUrlBtn');
        if (useMediaUrlBtn) {
            useMediaUrlBtn.addEventListener('click', () => {
                nodeData.config.sourceType = 'url';
                delete nodeData.config.localAssetId;
                delete nodeData.config.localAssetName;
                delete nodeData.config.localMediaType;
                this.markUnsavedChanges(true);
                this.showNodeProperties(nodeData);
                this.renderNodeOnCanvas(nodeData.id);
            });
        }

        const previewLocalMediaBtn = document.getElementById('previewLocalMediaBtn');
        if (previewLocalMediaBtn) {
            previewLocalMediaBtn.addEventListener('click', async () => {
                if (!localMediaApi || !nodeData.config.localAssetId) return;
                try {
                    await localMediaApi.start();
                    const result = await localMediaApi.getMediaUrl(nodeData.config.localAssetId);
                    // Media previews can contain active SVG content; keep them separate from the editor's app bridge.
                    if (result && result.url) window.open(result.url, '_blank', 'noopener');
                } catch (error) {
                    this.showNotification(`Unable to preview local media: ${error && error.message ? error.message : error}`, 'error');
                }
            });
        }

        const revealLocalMediaBtn = document.getElementById('revealLocalMediaBtn');
        if (revealLocalMediaBtn) {
            revealLocalMediaBtn.addEventListener('click', async () => {
                if (!localMediaApi || !nodeData.config.localAssetId) return;
                try {
                    await localMediaApi.reveal(nodeData.config.localAssetId);
                } catch (error) {
                    this.showNotification(`Unable to reveal local media: ${error && error.message ? error.message : error}`, 'error');
                }
            });
        }

        const copyLocalFlowActionsUrlBtn = document.getElementById('copyLocalFlowActionsUrlBtn');
        if (copyLocalFlowActionsUrlBtn) {
            copyLocalFlowActionsUrlBtn.addEventListener('click', async () => {
                if (!localMediaApi) return;
                try {
                    await localMediaApi.start();
                    const flowUrlParams = new URLSearchParams(window.location.search);
                    const result = await localMediaApi.getFlowActionsUrl({
                        sessionId: this.getCurrentSessionId(),
                        search: this.getCurrentFlowActionsSearch(),
                        localserver: flowUrlParams.has('localserver'),
                        localserverport: flowUrlParams.get('localserverport')
                    });
                    if (!result || !result.url) throw new Error('The local Flow Actions URL was unavailable.');
                    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        await navigator.clipboard.writeText(result.url);
                        this.showNotification('Local Flow Actions URL copied. Paste it into an OBS Browser Source.', 'success');
                    } else {
                        SSNLinkPrivacy.selectForCopy(copyLocalFlowActionsUrlBtn, result.url);
                    }
                } catch (error) {
                    this.showNotification(`Unable to copy the local Flow Actions URL: ${error && error.message ? error.message : error}`, 'error');
                }
            });
        }

        const changeLocalMediaPortBtn = document.getElementById('changeLocalMediaPortBtn');
        if (changeLocalMediaPortBtn) {
            changeLocalMediaPortBtn.addEventListener('click', async () => {
                if (!localMediaApi || typeof localMediaApi.setPort !== 'function') return;
                try {
                    const status = await localMediaApi.status();
                    const rawPort = window.prompt('Local media server port (1024–65535):', String(status && status.port ? status.port : 3001));
                    if (rawPort === null) return;
                    const port = Number.parseInt(rawPort, 10);
                    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
                        this.showNotification('Choose a port from 1024 through 65535.', 'warning');
                        return;
                    }
                    await localMediaApi.setPort(port);
                    this.showNotification('Local media port updated. Copy the Local Flow Actions URL into OBS again.', 'success');
                    this.refreshLocalMediaStatus(nodeData);
                } catch (error) {
                    this.showNotification(`Unable to change the local media port: ${error && error.message ? error.message : error}`, 'error');
                }
            });
        }

        this.refreshLocalMediaStatus(nodeData);
    }
    
    renderNodeOnCanvas(nodeId) {
        const nodeData = this.currentFlow.nodes.find(n => n.id === nodeId);
        if (!nodeData) return;
        const existingNodeEl = document.querySelector(`.node[data-id="${nodeId}"]`);
        if (existingNodeEl) {
            const titleEl = existingNodeEl.querySelector('.node-title');
            if (titleEl) titleEl.textContent = this.getNodeTitle(nodeData, true);
            const bodyEl = existingNodeEl.querySelector('.node-body');
            if (bodyEl) {
                const height = nodeData.actionType === 'playAudioClip' ? existingNodeEl.offsetHeight : 0;
                bodyEl.textContent = this.getNodeDescription(nodeData);
                if (height && height !== existingNodeEl.offsetHeight) this.redrawConnectionsForNode(nodeId);
            }
        }
    }

    handleNodeDragMove = (e) => {
        if (!this.draggedNode || !this.currentFlow) return; // draggedNode is an ID
        const nodeEl = document.querySelector(`.node[data-id="${this.draggedNode}"]`);
        if (!nodeEl) return;

        const canvas = document.getElementById('flow-canvas');
        const canvasRect = canvas.getBoundingClientRect();
        let newX = e.clientX - canvasRect.left + canvas.scrollLeft - this.dragOffset.x;
        let newY = e.clientY - canvasRect.top + canvas.scrollTop - this.dragOffset.y;
        
        // Optional: Add boundary checks here if needed
        // newX = Math.max(0, Math.min(newX, canvas.scrollWidth - nodeEl.offsetWidth));
        // newY = Math.max(0, Math.min(newY, canvas.scrollHeight - nodeEl.offsetHeight));

        nodeEl.style.left = `${newX}px`;
        nodeEl.style.top = `${newY}px`;

        const nodeData = this.currentFlow.nodes.find(n => n.id === this.draggedNode);
        if (nodeData) {
            nodeData.x = newX;
            nodeData.y = newY;
        }
        // No need to mark unsaved changes on every move, do it on dragEnd
        this.redrawConnectionsForNode(this.draggedNode);
    };

    redrawConnectionsForNode(nodeId) {
        if (!this.currentFlow || !this.currentFlow.connections) return;
        this.currentFlow.connections.forEach(conn => {
            if (conn.from === nodeId || conn.to === nodeId) {
                const oldSvg = document.querySelector(`svg.connection[data-from="${conn.from}"][data-to="${conn.to}"]`);
                if (oldSvg) oldSvg.remove();
                this.renderConnection(conn);
            }
        });
        this.renderStateReferences();
        this.highlightStateReferenceGroup(this.selectedNode);
    }

    handleNodeDragEnd = () => {
        document.removeEventListener('mousemove', this.handleNodeDragMove);
        document.removeEventListener('mouseup', this.handleNodeDragEnd);
        if (this.draggedNode) { // draggedNode is an ID
            const nodeData = this.currentFlow.nodes.find(n => n.id === this.draggedNode);
            const nodeEl = document.querySelector(`.node[data-id="${this.draggedNode}"]`);
            if (nodeData && nodeEl) { // Ensure both data and element exist
                nodeData.x = parseInt(nodeEl.style.left, 10);
                nodeData.y = parseInt(nodeEl.style.top, 10);
                if (this.dragStartX !== nodeData.x || this.dragStartY !== nodeData.y) this.markUnsavedChanges(true);
            }
        }
        this.draggedNode = null;
    };
}
