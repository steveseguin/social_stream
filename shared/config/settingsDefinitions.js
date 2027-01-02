// Auto-generated settings definitions based on popup.html analysis
// Do not edit by hand; update via the settings definition generation script.
const SETTINGS_CATEGORIES = Object.freeze({
  'streaming_chat_dock_overlay': { label: "Streaming chat (dock & overlay)", order: 0 },
  'more_tts_options': { label: "More TTS options", order: 5 },
  'text_to_speech_service_provider': { label: "Text-to-Speech Service Provider", order: 6 },
  'built_in_system_tts_options': { label: "Built-in System TTS Options", order: 7 },
  'kokoro_tts_options': { label: "Kokoro TTS Options", order: 8 },
  'kitten_tts_options': { label: "Kitten TTS Options", order: 9 },
  'elevenlabs_tts_options': { label: "ElevenLabs TTS Options", order: 10 },
  'google_cloud_tts_options': { label: "Google Cloud TTS Options", order: 11 },
  'speechify_tts_options': { label: "Speechify TTS Options", order: 12 },
  'openai_tts_options': { label: "OpenAI TTS Options", order: 13 },
  'customize_donation_colors_by_threshold': { label: "Customize Donation Colors by Threshold 🌈💰", order: 16 },
  'featured_chat_overlay': { label: "Featured chat overlay", order: 18 },
  'colors': { label: "Colors", order: 23 },
  'configure_llm_api': { label: "Configure LLM API 🦙", order: 29 },
  'chat_bot': { label: "Chat bot 🤖💬", order: 30 },
  'give_the_above_chat_bot_access_to_additional_custom_knowledge_that_you_can_provide': { label: "Give the above chat bot access to additional custom knowledge that you can provide", order: 31 },
  'enable_text_to_speech': { label: "Enable Text to Speech", order: 34 },
  'censor_bot_options': { label: "Censor bot options 🤖🚫🤬", order: 37 },
  'standalone_one_on_one_chat_bot': { label: "Standalone one-on-one chat bot", order: 38 },
  'sources_to_monitor': { label: "Sources to Monitor", order: 42 },
  'display_options': { label: "Display Options", order: 43 },
  'must_enable_the_trigger_to_use': { label: "Must enable the trigger to use", order: 47 },
  'other_customization_options': { label: "Other customization options", order: 48 },
  'configure_select_a_winner_draw_mode': { label: "Configure select-a-winner draw mode", order: 57 },
  'chat_control_commands': { label: "Chat control commands", order: 58 },
  'poll_settings': { label: "Poll Settings", order: 64 },
  'top_bar_settings': { label: "Top Bar Settings", order: 71 },
  'custom_gif_commands_settings': { label: "Custom GIF Commands Settings", order: 116 },
  'global_settings_and_tools': { label: "Global settings and tools", order: 117 },
  'opt_in_options': { label: "Opt-in options", order: 118 },
  'opt_out_options': { label: "Opt-out options", order: 119 },
  'miscellaneous_options_for_sites': { label: "Miscellaneous options for sites", order: 120 },
  'custom_injection': { label: "Custom Injection", order: 121 },
  'printer_control': { label: "Printer Control", order: 122 },
  'spotify_configuration': { label: "Spotify Configuration", order: 123 },
  'now_playing_features': { label: "Now Playing Features", order: 124 },
  'general_settings': { label: "General Settings", order: 126 },
  'commands': { label: "Commands", order: 127 },
  'management': { label: "Management", order: 128 },
  'custom_javascript': { label: "Custom JavaScript", order: 129 },
  'giphy_tenor_support': { label: "GIPHY GIFs and stickers", order: 130 },
  'trigger_webhook_url_by_a_command': { label: "Trigger webhook URL by a !command", order: 131 },
  'send_fixed_messages_at_intervals': { label: "Send fixed messages at intervals", order: 132 },
  'auto_responder': { label: "Auto-responder", order: 133 },
  'trigger_midi_note_on_command': { label: "Trigger MIDI note on command", order: 134 },
  'message_doubling_echos_duplicates_relayed': { label: "Message doubling / echos / duplicates / relayed", order: 135 },
  'other_filters': { label: "Other filters", order: 136 },
  'blocked_allowed_users': { label: "Blocked and approved users", order: 137 },
  'assign_roles_classes_to_certain_users': { label: "User roles and display names", order: 138 },
  'youtube_api': { label: "YouTube API", order: 139 },
  'opened_in_new_tab': { label: "Opened in new tab", order: 140 },
  'opened_in_new_window': { label: "Opened in new window", order: 141 },
  'custom': { label: "Custom", order: 142 },
  'hide_your_links': { label: "Link privacy", order: 151 },
  'miscellaneous': { label: "Miscellaneous", order: 9999 },
});

const SETTINGS_DEFINITIONS = Object.freeze({
  "addkarma": {
    type: "boolean",
    category: "custom_injection",
    description: "When enabled, add sentiment scores to messages."
  },
  "adminnames": {
    type: "text",
    category: "assign_roles_classes_to_certain_users",
    description: "Note: Specify privileged/admin name(s) to help identify them in chat. The list of names should be comma separated."
  },
  "aiProvider": {
    type: "select",
    category: "configure_llm_api",
    description: "Choose which LLM provider powers the chat bot and automation features."
  },
  "allmemberchat": {
    type: "boolean",
    category: "custom_injection",
    description: "Mark a message as a memberchat only when its a highlighted membership message"
  },
  "allowChatBot": {
    type: "boolean",
    category: "standalone_one_on_one_chat_bot",
    description: "Allow for private communication with the chat bot. Currently doesn't have access to RAG."
  },
  "allowLLMSummary": {
    type: "boolean",
    category: "chat_bot",
    description: "Include chat summaries with past context"
  },
  "alwaysRespondLLM": {
    type: "boolean",
    category: "chat_bot",
    description: "By default the bot is told not if it doesn't see value in doing so. You can disable that instruction here though"
  },
  "disableAutoLiveYoutube": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Do not automatically select Live Chat in the YouTube chat popout."
  },
  "disableYoutubeAutoScroll": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Turn off the YouTube Popout chat auto-scroll keeper."
  },
  "autohi": {
    type: "boolean",
    category: "management",
    description: "When enabled, auto-reply to \" hi messages."
  },
  "autoshowtime": {
    type: "number",
    category: "streaming_chat_dock_overlay",
    description: "Set custom auto-select show time ms."
  },
  "bedrockAccessKey": {
    type: "text",
    category: "configure_llm_api",
    description: "AWS access key used when authenticating to Bedrock."
  },
  "bedrockRegion": {
    type: "text",
    category: "configure_llm_api",
    description: "AWS region where your Bedrock deployment runs, such as us-east-1."
  },
  "bedrockSecretKey": {
    type: "text",
    category: "configure_llm_api",
    description: "AWS secret key paired with the Bedrock access key."
  },
  "bedrockmodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Bedrock model identifier to request (for example anthropic.claude-sonnet-5)."
  },
  "beepvolume": {
    type: "number",
    category: "streaming_chat_dock_overlay",
    description: "Lower the beep's volume"
  },
  "blacklist": {
    type: "boolean",
    category: "other_filters",
    description: "Censor common bad words with asterixis. Create badwords.txt to make your own blocklist."
  },
  "blacklistblockmessages": {
    type: "boolean",
    category: "other_filters",
    description: "Block entire chat messages if they contain words from the bad word list."
  },
  "blacklistname": {
    type: "boolean",
    category: "other_filters",
    description: "Censor common bad words with asterixis in usernames"
  },
  "blacklistusers": {
    type: "text",
    category: "blocked_allowed_users",
    description: "Usernames or user IDs to hide in SSN, optionally limited to a source."
  },
  "blacklistuserstoggle": {
    type: "boolean",
    category: "blocked_allowed_users",
    description: "Hide messages from blocked users in SSN."
  },
  "blockpremiumshorts": {
    type: "boolean",
    category: "custom_injection",
    description: "Block donations/memberships from Youtube Shorts. Requires &shorts added to the Youtube chat pop out also."
  },
  "botReplyMessageFull": {
    type: "boolean",
    category: "auto_responder",
    description: "When enabled, trigger only if full message matches exactly."
  },
  "botnamesext": {
    type: "text",
    category: "assign_roles_classes_to_certain_users",
    description: "Note: Bot name(s) to help identify them. The list of names should be comma separated.."
  },
  "bottriggerwords": {
    type: "text",
    category: "chat_bot",
    description: "Leave empty to trigger always. The bot may however still choose to not respond on its own though."
  },
  "bttv": {
    type: "boolean",
    category: "custom_injection",
    description: "Enable BTTV emotes - YT/TW channels + globals"
  },
  "hideevents": {
    type: "boolean",
    category: "custom_injection",
    description: "Block stream events (follows, likes, subs) from appearing anywhere."
  },
  "showtwitchwatchstreaks": {
    type: "boolean",
    category: "custom_injection",
    description: "Opt in to Twitch Watch Streak notices shared by viewers."
  },
  "capturejoinedevent": {
    type: "boolean",
    category: "custom_injection",
    description: "Don't block 'joined' stream events in TikTok"
  },
  "capturelikeevent": {
    type: "boolean",
    category: "custom_injection",
    description: "Include individual 'liked' events in the main event feed and API"
  },
  "disabletiktoklikes": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Stop capturing TikTok likes and like totals while keeping chat"
  },
  "captureliketotals": {
    type: "boolean",
    category: "custom_injection",
    description: "Send absolute platform like totals to the dock feed and custom consumers"
  },
  "captureyoutubelikes": {
    type: "boolean",
    category: "youtube_api",
    description: "Legacy compatibility alias for captureliketotals"
  },
  "chatbotHistoryTotal": {
    type: "number",
    category: "chat_bot",
    description: "There's 10 included by default; this is user, not entire, chat history."
  },
  "chatbotRespondToReflections": {
    type: "boolean",
    category: "chat_bot",
    description: "When enabled, the chat bot can answer reflections created by dock/API messages from the host."
  },
  "chatbotTimestamps": {
    type: "boolean",
    category: "chat_bot",
    description: "Include timestamp in chat history (toLocaleString)."
  },
  "chatgptApiKey": {
    type: "text",
    category: "configure_llm_api",
    description: "OpenAI API key used when the ChatGPT provider is selected."
  },
  "cohostSpotifyControl": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Allow explicitly requested co-host Spotify controls."
  },
  "cohostObsControl": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Allow explicitly requested co-host OBS scene changes."
  },
  "localApiObsScenes": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Allow SSN Desktop local API requests for approved OBS scenes."
  },
  "localApiObsStreaming": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Allow SSN Desktop publishing clients to start or stop OBS streaming through Flow Actions."
  },
  "cohostObsScenes": {
    type: "text",
    category: "configure_llm_api",
    description: "Comma-separated OBS scene names the co-host is allowed to select."
  },
  "cohostFeaturedChatControl": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Allow explicitly requested co-host feature and clear chat actions."
  },
  "chatgptmodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Model slug to request from OpenAI (for example gpt-5.4-mini)."
  },
  "chatwebhookpost": {
    type: "boolean",
    category: "trigger_webhook_url_by_a_command",
    description: "When enabled, use POST instead of GET for webhook calls."
  },
  "chatwebhookstrict": {
    type: "boolean",
    category: "trigger_webhook_url_by_a_command",
    description: "When enabled, trigger only if full message matches exactly."
  },
  "chime": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture Chime chat."
  },
  "chromaalpha": {
    type: "number",
    category: "streaming_chat_dock_overlay",
    description: "This won't work in Chrome"
  },
  "collecttwitchpoints": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "If you enable this, it will work even if the extension itself is set to inactive"
  },
  "colorofsource": {
    type: "boolean",
    category: "other_filters",
    description: "Sets the color for a name to the color of the source's branding. This does not cause a name to be displayed as colorful though- you need to enable that option."
  },
  "colorofsourcebg": {
    type: "boolean",
    category: "other_filters",
    description: "Sets the color for a background to the color of the source's branding. Featured messages only."
  },
  "colorseed": {
    type: "number",
    category: "other_filters",
    description: "Set seed value used for color assignment."
  },
  "comment_background": {
    type: "text",
    category: "colors",
    description: "Hex or CSS color used for comment card backgrounds on overlays."
  },
  "comment_color": {
    type: "text",
    category: "colors",
    description: "Color applied to the comment text on overlays."
  },
  "custom1_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 1 quick-launch button is clicked."
  },
  "custom1_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 1 on new window."
  },
  "custom2_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 2 quick-launch button is clicked."
  },
  "custom2_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 2 on new window."
  },
  "custom3_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 3 quick-launch button is clicked."
  },
  "custom3_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 3 on new window."
  },
  "custom4_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 4 quick-launch button is clicked."
  },
  "custom4_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 4 on new window."
  },
  "custom5_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 5 quick-launch button is clicked."
  },
  "custom5_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 5 on new window."
  },
  "custom6_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 6 quick-launch button is clicked."
  },
  "custom6_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 6 on new window."
  },
  "custom7_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 7 quick-launch button is clicked."
  },
  "custom7_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 7 on new window."
  },
  "custom8_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 8 quick-launch button is clicked."
  },
  "custom8_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 8 on new window."
  },
  "custom9_url": {
    type: "text",
    category: "custom",
    description: "URL opened when the Custom 9 quick-launch button is clicked."
  },
  "custom9_url_newwindow": {
    type: "boolean",
    category: "custom",
    description: "When enabled, open custom URL 9 on new window."
  },
  "customAIApiKey": {
    type: "text",
    category: "configure_llm_api",
    description: "API key for your custom OpenAI-compatible endpoint (optional)."
  },
  "customAIEndpoint": {
    type: "text",
    category: "configure_llm_api",
    description: "Base URL for the custom OpenAI-compatible API to call."
  },
  "customAIModel": {
    type: "text",
    category: "configure_llm_api",
    description: "Model identifier exposed by the custom OpenAI-compatible service."
  },
  "hostedLLMEndpoint": {
    type: "text",
    category: "configure_llm_api",
    description: "Optional endpoint override for the SSN Hosted Trial LLM."
  },
  "hostedLLMModel": {
    type: "text",
    category: "configure_llm_api",
    description: "Optional model override for the SSN Hosted Trial LLM."
  },
  "hostedLLMToken": {
    type: "text",
    category: "configure_llm_api",
    description: "Optional token override for the SSN Hosted Trial LLM."
  },
  "localgemmahost": {
    type: "text",
    category: "configure_llm_api",
    description: "Self-hosted origin used to fetch Local browser model assets."
  },
  "localgemmamodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Model identifier or folder name override for the Local Gemma browser model."
  },
  "localqwenmodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Model identifier or folder name override for the Local Qwen browser model."
  },
  "customJsEnabled": {
    type: "boolean",
    category: "custom_javascript",
    description: "Upload custom JavaScript to extend functionality"
  },
  "customdiscordchannel": {
    type: "text",
    category: "opt_in_options",
    description: "Comma separated Discord channel identifiers to capture; leave blank to allow every channel."
  },
  "customkickaccount": {
    type: "text",
    category: "opt_out_options",
    description: "Kick channel name to keep capturing when the Kick opt-out toggle is enabled."
  },
  "customkickstate": {
    type: "boolean",
    category: "opt_out_options",
    description: "Disable capturing Kick chat except for channels listed in the allow field."
  },
  "customriversideaccount": {
    type: "text",
    category: "opt_out_options",
    description: "Riverside room identifier to keep capturing when the opt-out toggle is enabled."
  },
  "customriversidestate": {
    type: "boolean",
    category: "opt_out_options",
    description: "Disable capturing Riverside chat except for the allow list."
  },
  "customtiktokaccount": {
    type: "text",
    category: "opt_out_options",
    description: "TikTok channel handle to keep capturing when the opt-out toggle is enabled."
  },
  "customtiktokstate": {
    type: "boolean",
    category: "opt_out_options",
    description: "Disable capturing TikTok chat except for the allow list."
  },
  "customtwitchaccount": {
    type: "text",
    category: "opt_out_options",
    description: "Twitch channel name to keep capturing when the opt-out toggle is enabled."
  },
  "customtwitchstate": {
    type: "boolean",
    category: "opt_out_options",
    description: "Disable capturing Twitch chat except for the allow list."
  },
  "customwaitlistcommand": {
    type: "text",
    category: "must_enable_the_trigger_to_use",
    description: "Custom chat command viewers type (for example !queue) to join the waitlist overlay."
  },
  "customwaitlistmessage": {
    type: "text",
    category: "other_customization_options",
    description: "Headline text displayed on the waitlist overlay; supports the {trigger} placeholder."
  },
  "customwaitlistmessagetoggle": {
    type: "boolean",
    category: "other_customization_options",
    description: "Display the custom waitlist message instead of the default prompt."
  },
  "customyoutubeaccount": {
    type: "text",
    category: "opt_out_options",
    description: "YouTube channel ID to keep capturing when the opt-out toggle is enabled."
  },
  "customyoutubestate": {
    type: "boolean",
    category: "opt_out_options",
    description: "Disable capturing YouTube chat except for the allow list."
  },
  "deepseekApiKey": {
    type: "text",
    category: "configure_llm_api",
    description: "DeepSeek API key used when that provider is active."
  },
  "deepseekmodel": {
    type: "text",
    category: "configure_llm_api",
    description: "DeepSeek model name to request (e.g., deepseek-v4-flash)."
  },
  "defaultavatar": {
    type: "text",
    category: "other_filters",
    description: "Fallback avatar image URL to use when a message has no profile picture."
  },
  "delaykick": {
    type: "boolean",
    category: "custom_injection",
    description: "Delay capturing messages from Kick to give time for messages to be deleted if needed; 3 extra seconds of delay"
  },
  "delaytime": {
    type: "number",
    category: "streaming_chat_dock_overlay",
    description: "This option gives you time to delete a message with another dock that doesn't have the delay; censorship-friendly then"
  },
  "delaytwitch": {
    type: "boolean",
    category: "custom_injection",
    description: "Delay capturing messages from Twitch to give time for messages to be deleted if needed; 3 extra seconds of delay"
  },
  "delayyoutube": {
    type: "boolean",
    category: "custom_injection",
    description: "Delay capturing messages from Youtube to give time for messages to be deleted if needed; 3 extra seconds of delay"
  },
  "detweet": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "If you enable this, it will work even if the extension itself is set to inactive"
  },
  "dice": {
    type: "boolean",
    category: "management",
    description: "The user can use !dice 10 to have it out of ten; by default it is out 1 to 6"
  },
  "disableDB": {
    type: "boolean",
    category: "custom_injection",
    description: "By default all inbound messages are saved to a local database for later look-up reference"
  },
  "disablehost": {
    type: "boolean",
    category: "printer_control",
    description: "Disable the host chat option in the dock and the api. Featured chat remains enabled."
  },
  "disableRelayThrottle": {
    type: "boolean",
    category: "global_settings_and_tools",
    description: "Send relayed chat messages without per-site throttling or queues."
  },
  "discord": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture Discord chat."
  },
  "discord_channelid": {
    type: "text",
    category: "opened_in_new_tab",
    description: "Discord channel ID appended when opening the Discord chat shortcut."
  },
  "discord_serverid": {
    type: "text",
    category: "opened_in_new_tab",
    description: "Discord server (guild) ID used for the Discord chat shortcut."
  },
  "discordmemberships": {
    type: "boolean",
    category: "custom_injection",
    description: "Treat Discord roles as Memberships"
  },
  "drawmode": {
    type: "boolean",
    category: "configure_select_a_winner_draw_mode",
    description: "When enabled, configure as winner-draw mode instead of queue."
  },
  "duration": {
    type: "number",
    category: "other_customization_options",
    description: "Duration takes priority over speed in most cases; Star Wars has a fixed speed."
  },
  "dynamictiming": {
    type: "boolean",
    category: "send_fixed_messages_at_intervals",
    description: "If less than 10 messages total have come in, skip the automated message interval"
  },
  "elevenlatency": {
    type: "number",
    category: "elevenlabs_tts_options",
    description: "Set elevenLabs Latency Optimization."
  },
  "elevenrate": {
    type: "number",
    category: "elevenlabs_tts_options",
    description: "Set speaking Rate."
  },
  "elevensimilarity": {
    type: "number",
    category: "elevenlabs_tts_options",
    description: "Set similarity Boost."
  },
  "elevenstability": {
    type: "number",
    category: "elevenlabs_tts_options",
    description: "Set stability."
  },
  "elevenstyle": {
    type: "number",
    category: "elevenlabs_tts_options",
    description: "ElevenLabs style intensity parameter (0.0-1.0)."
  },
  "enableCustomGifCommands": {
    type: "boolean",
    category: "custom_gif_commands_settings",
    description: "Enable to custom GIF Commands"
  },
  "enableLeaderboardCommand": {
    type: "boolean",
    category: "commands",
    description: "Enable to !leaderboard command"
  },
  "enablePointsCommand": {
    type: "boolean",
    category: "commands",
    description: "Enable to !points command"
  },
  "enablePointsSystem": {
    type: "boolean",
    category: "general_settings",
    description: "Enable to loyalty points system"
  },
  "enableRewardsCommand": {
    type: "boolean",
    category: "commands",
    description: "Enable to !rewards command"
  },
  "engagementWindow": {
    type: "number",
    category: "general_settings",
    description: "Set engagement window (minutes):."
  },
  "eventsSources": {
    type: "text",
    category: "sources_to_monitor",
    description: "Enter youtube,twitch,tiktok,etc"
  },
  "excludeReplyingTo": {
    type: "boolean",
    category: "other_filters",
    description: "Exclude 'Replying to @user' text when available from supported sources"
  },
  "facebook_username": {
    type: "text",
    category: "opened_in_new_tab",
    description: "Facebook page or profile slug opened by the chat shortcut."
  },
  "featuredOverlayStyle": {
    type: "select",
    category: "featured_chat_overlay",
    description: "This link will only show selected messages, one at a time. Requires the dock to select messages."
  },
  "ffz": {
    type: "boolean",
    category: "custom_injection",
    description: "Enable FFZ emotes - YT/TW channels + globals"
  },
  "filtercommands": {
    type: "boolean",
    category: "other_filters",
    description: "Filter out messages that might be chat commands."
  },
  "filtercommandscustomtoggle": {
    type: "boolean",
    category: "other_filters",
    description: "Enable the custom command filter so messages starting with listed words are blocked."
  },
  "filtercommandscustomwords": {
    type: "text",
    category: "other_filters",
    description: "Provide comma separated values; messages that start with the word will be blocked. eg: playlist,hello,subscribe"
  },
  "filterevents": {
    type: "text",
    category: "custom_injection",
    description: "Provide comma separated values; values that match a word in the event will be rejected. eg: joined,banned,gifted"
  },
  "filtereventstoggle": {
    type: "boolean",
    category: "custom_injection",
    description: "Enable the event filter to hide events containing the provided keywords."
  },
  "firstsourceonly": {
    type: "boolean",
    category: "message_doubling_echos_duplicates_relayed",
    description: "Filter out duplicate messages as a result of you replying to multiple chat sites. Only the first reply is captured"
  },
  "firsttimers": {
    type: "boolean",
    category: "custom_injection",
    description: "Enable first-time chatter detection and include last activity timestamps. The popup turns on the local database automatically when this is enabled."
  },
  "firsttimerbadge": {
    type: "boolean",
    category: "custom_injection",
    description: "Prepend a custom leaf badge to messages flagged as first-time chatters."
  },
  "flipYoutube": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Flip Youtube watch page layout"
  },
  "forwardcommands2twitch": {
    type: "boolean",
    category: "management",
    description: "When enabled, forward chat !commands to Twitch."
  },
  "forwardcommands2kick": {
    type: "boolean",
    category: "management",
    description: "When enabled, forward chat !commands to Kick."
  },
  "forwardcommands2youtube": {
    type: "boolean",
    category: "management",
    description: "When enabled, forward chat !commands to YouTube."
  },
  "geminiApiKey": {
    type: "text",
    category: "configure_llm_api",
    description: "Google AI Studio API key required for Gemini access."
  },
  "geminimodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Gemini model identifier to call (for example gemini-2.5-flash)."
  },
  "allowExternalGifs": {
    type: "boolean",
    category: "giphy_tenor_support",
    description: "Display the first direct HTTP(S) GIF link in chat, including .gif URLs with query parameters. Disabled by default; no API key required. External images are not content-filtered."
  },
  "hideExternalGifUrl": {
    type: "boolean",
    category: "giphy_tenor_support",
    description: "Hide a detected external GIF link in the dock and featured overlay only after its image loads. Preserve other text and keep the link on failure. Disabled by default."
  },
  "giphy": {
    type: "boolean",
    category: "giphy_tenor_support",
    description: "When enabled, include a GIF when !giphy is used."
  },
  "giphy2": {
    type: "boolean",
    category: "giphy_tenor_support",
    description: "When enabled, search GIPHY for #keyword GIFs and ##keyword stickers."
  },
  "giphyKey": {
    type: "text",
    category: "giphy_tenor_support",
    description: "Giphy API key used to enable GIF search support."
  },
  "goodwordslist": {
    type: "boolean",
    category: "other_filters",
    description: "Allow only words in the goodwords.txt file, otherwise they will be turned into asterixis."
  },
  "googlepitch": {
    type: "number",
    category: "google_cloud_tts_options",
    description: "Pitch adjustment (-20 to +20) for Google Cloud TTS voices."
  },
  "googlerate": {
    type: "number",
    category: "google_cloud_tts_options",
    description: "Set speaking rate."
  },
  "groqApiKey": {
    type: "text",
    category: "configure_llm_api",
    description: "Groq API key used when leveraging Groq-hosted models."
  },
  "groqmodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Model slug provided by Groq (for example openai/gpt-oss-120b)."
  },
  "h2r": {
    type: "boolean",
    category: "printer_control",
    description: "Send all captured events to the configured H2R Graphics endpoint."
  },
  "h2rserver": {
    type: "text",
    category: "printer_control",
    description: "H2R Graphics server identifier or full URL to receive forwarded events."
  },
  "hidePaidPromotion": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Hide"
  },
  "hideallreplies": {
    type: "boolean",
    category: "message_doubling_echos_duplicates_relayed",
    description: "Do not capture your responses that you make to chat. They will be filtered out, so will not appear in the dock"
  },
  "hidebotnamesext": {
    type: "boolean",
    category: "assign_roles_classes_to_certain_users",
    description: "When enabled, delete names for specified bots."
  },
  "hidebotsext": {
    type: "boolean",
    category: "assign_roles_classes_to_certain_users",
    description: "When enabled, filter out messages for listed bots."
  },
  "hideViewerCountSources": {
    type: "text",
    category: "other_filters",
    description: "Selected source types to exclude from viewer-count totals while leaving chat capture enabled."
  },
  "viewerCountOrder": {
    type: "text",
    category: "streaming_chat_dock_overlay",
    description: "Source types in the order their viewer counts are listed, e.g. twitch, youtube, kick. Used by every overlay that shows per-platform viewer counts; other sources follow."
  },
  "stripatext": {
    type: "boolean",
    category: "streaming_chat_dock_overlay",
    description: "Remove @ from the start of display names."
  },
  "hidegiphytrigger": {
    type: "boolean",
    category: "giphy_tenor_support",
    description: "Hide the GIF trigger word or sentence."
  },
  "hidehostsext": {
    type: "boolean",
    category: "assign_roles_classes_to_certain_users",
    description: "When enabled, filter out messages for listed hosts."
  },
  "hidemodsext": {
    type: "boolean",
    category: "assign_roles_classes_to_certain_users",
    description: "When enabled, filter out messages for listed mods."
  },
  "hideshortmessages": {
    type: "number",
    category: "openai_tts_options",
    description: "Set hide basic messages shorter than chars."
  },
  "hideyourlinks": {
    type: "boolean",
    category: "hide_your_links",
    description: "Hide the full overlay URLs in this menu."
  },
  "showsessiondetails": {
    type: "boolean",
    category: "hide_your_links",
    description: "Show the session ID and password in settings and the ID in Status and Logs."
  },
  "highlightHostMentions": {
    type: "boolean",
    category: "management",
    description: "Highlight messages that mention a host name"
  },
  "highlightword": {
    type: "text",
    category: "other_filters",
    description: "Trivial events can be highlighted in the dock using &trivialevents"
  },
  "hostFirstSimilarOnly": {
    type: "boolean",
    category: "management",
    description: "Hide duplicate messages from 'hosts'."
  },
  "hostnamesext": {
    type: "text",
    category: "assign_roles_classes_to_certain_users",
    description: "Note: Host name(s) to help identify them. The list of names should be comma separated. This is like the previous list of names, except with its own flag/options"
  },
  "hypemode": {
    type: "boolean",
    category: "viewer_count_and_chat_activity_overlay",
    description: "Track active chatters"
  },
  "identifyQuestions": {
    type: "boolean",
    category: "management",
    description: "Automatically identifies questions in chat messages based on keywords like ?, how, what, etc."
  },
  "ignorealternatives": {
    type: "boolean",
    category: "message_doubling_echos_duplicates_relayed",
    description: "Filter out third party relayed messages from capture; restream.io, beam, etc"
  },
  "includeBotResponses": {
    type: "boolean",
    category: "chat_bot",
    description: "Include the bot's own replies to user in chat history. This can confuse an LLM, so avoid it."
  },
  "instagram": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture Instagram non-live comment."
  },
  "instagramlive_username": {
    type: "text",
    category: "opened_in_new_tab",
    description: "Instagram account handle used for the open chat shortcut."
  },
  "joke": {
    type: "boolean",
    category: "management",
    description: "When enabled, tell joke on !joke message."
  },
  "kick_username": {
    type: "text",
    category: "opened_in_new_tab",
    description: "Kick channel slug opened by the chat shortcut."
  },
  "kickchatroomscout": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Experimental: on kick.com pages, check bridge lookup first and seed chatroom cache when missing."
  },
  "kittenspeed": {
    type: "number",
    category: "kitten_tts_options",
    description: "Set speaking rate."
  },
  "kokorospeed": {
    type: "number",
    category: "kokoro_tts_options",
    description: "Set speaking rate."
  },
  "lanonly": {
    type: "boolean",
    category: "printer_control",
    description: "Only others on the same network/computer as yours can connect to this via p2p"
  },
  "latency": {
    type: "number",
    category: "elevenlabs_tts_options",
    description: "Set elevenLabs Latency Optimization."
  },
  "lightencolorname": {
    type: "boolean",
    category: "other_filters",
    description: "Makes it easier to see names on darker backgrounds."
  },
  "limit": {
    type: "number",
    category: "openai_tts_options",
    description: "Set limit emotes shown:."
  },
  "limitcharacters": {
    type: "number",
    category: "management",
    description: "Set max length of dock/relayed chat."
  },
  "limitcharactersstate": {
    type: "boolean",
    category: "management",
    description: "Enable truncating relayed chat to the maximum length specified below."
  },
  "limitedyoutubememberchat": {
    type: "boolean",
    category: "custom_injection",
    description: "Mark a message as a memberchat only when its a highlighted membership message"
  },
  "llmsummary": {
    type: "boolean",
    category: "chat_bot",
    description: "Include chat summaries with past context"
  },
  "maxentries": {
    type: "number",
    category: "display_options",
    description: "Set maximum entries to show."
  },
  "maxevents": {
    type: "number",
    category: "display_options",
    description: "Set maximum events to display:."
  },
  "maxusers": {
    type: "number",
    category: "display_options",
    description: "Set maximum users to display."
  },
  "meet": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture Google Meet chat."
  },
  "memberchatonly": {
    type: "boolean",
    category: "other_filters",
    description: "Totally filter out messages from non-members"
  },
  "midi": {
    type: "boolean",
    category: "auto_responder",
    description: "Enable to mIDI hotkeys"
  },
  "midiOutputDevice": {
    type: "select",
    category: "trigger_midi_note_on_command",
    description: "Default MIDI output device used for trigger commands."
  },
  "modLLMonly": {
    type: "boolean",
    category: "chat_bot",
    description: "The bot will only ever respond to mods"
  },
  "modnamesext": {
    type: "text",
    category: "assign_roles_classes_to_certain_users",
    description: "Note: Mod name(s) to help identify them. The list of names should be comma separated. This is like the previous list of names, except with its own flag/options"
  },
  "multipleChoiceOptions": {
    type: "text",
    category: "poll_settings",
    description: "Comma separated answer list for multiple choice polls."
  },
  "name_background": {
    type: "text",
    category: "colors",
    description: "Custom background color behind usernames in overlays."
  },
  "name_color": {
    type: "text",
    category: "colors",
    description: "Custom text color for usernames in overlays."
  },
  "noduplicates": {
    type: "boolean",
    category: "message_doubling_echos_duplicates_relayed",
    description: "Filter out duplicate messages that might occur with a specific source only."
  },
  "nohostreflections": {
    type: "boolean",
    category: "management",
    description: "Hide relayed reflections of 'hosts'."
  },
  "nollmcontext": {
    type: "boolean",
    category: "chat_bot",
    description: "Include message history as context for the bot. Will slow things down.."
  },
  "noollamabotname": {
    type: "boolean",
    category: "chat_bot",
    description: "When enabled, do not include the bot's name when responding."
  },
  "nosaid": {
    type: "boolean",
    category: "management",
    description: "When enabled, do not include 'User Said:' with relays\"."
  },
  "nosubcolor": {
    type: "boolean",
    category: "other_filters",
    description: "Members on Youtube won't have green names, for example."
  },
  "notiktokdonations": {
    type: "boolean",
    category: "custom_injection",
    description: "Do not treat coin-bought items as gifts on Tiktok, such as roses"
  },
  "notiktoklinks": {
    type: "boolean",
    category: "custom_injection",
    description: "Remove links when sending messages to Tiktok from Social Stream Ninja"
  },
  "aiChatbotEnabled": {
    type: "boolean",
    category: "chat_bot",
    description: "Enable the LLM AI Bot responder."
  },
  "ollamaCensorBot": {
    type: "boolean",
    category: "censor_bot_options",
    description: "Use the bot to moderate messages, deleting messages that it thinks aren't fit. It will skip messages if it can't keep up."
  },
  "ollamaCensorBotBlockMode": {
    type: "boolean",
    category: "censor_bot_options",
    description: "Only approved messages get thru, but this may slow things down and messages will get skipped."
  },
  "aiAutoTranslate": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Translate incoming chat messages to the target language using the selected AI provider."
  },
  "aiAutoTranslateOutgoing": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Translate outgoing host messages before sending them to chat sources."
  },
  "aiAutoTranslateBlockMode": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Wait for translation before showing messages; drop messages if the translator is busy, times out, or fails."
  },
  "aiAutoTranslateContext": {
    type: "boolean",
    category: "configure_llm_api",
    description: "Include the last 10 chat messages as context for AI translation."
  },
  "aiAutoTranslateTargetLanguage": {
    type: "text",
    category: "configure_llm_api",
    description: "Target language for AI-translated incoming chat messages. Defaults to en-US."
  },
  "aiAutoTranslateOutgoingTargetLanguage": {
    type: "text",
    category: "configure_llm_api",
    description: "Target language for AI-translated outgoing host messages. Defaults to the incoming translation target."
  },
  "aiAutoTranslateTimeout": {
    type: "number",
    category: "configure_llm_api",
    description: "Maximum time in milliseconds to wait for each AI translation request. Defaults to 10000."
  },
  "ollamaKeepAlive": {
    type: "number",
    category: "configure_llm_api",
    description: "Time to keep the model in memory; -1 unlimited. In minutes"
  },
  "ollamaRagEnabled": {
    type: "boolean",
    category: "give_the_above_chat_bot_access_to_additional_custom_knowledge_that_you_can_provide",
    description: "Enable the RAG mode, which has the LLM bot access a local database containing additional knowledge that if may reference in its responses."
  },
  "ollamaRateLimitPerTab": {
    type: "number",
    category: "chat_bot",
    description: "There's a minimum of 5-seconds by default"
  },
  "ollamabotname": {
    type: "text",
    category: "chat_bot",
    description: "Display name the Ollama bot uses when replying."
  },
  "ollamaendpoint": {
    type: "text",
    category: "configure_llm_api",
    description: "HTTP endpoint where your local Ollama server is reachable."
  },
  "ollamamodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Ollama model tag to load (for example gemma3:1b)."
  },
  "ollamaoverlayonly": {
    type: "boolean",
    category: "chat_bot",
    description: "Do not relay bot messages"
  },
  "aiReplySameYouTubeStream": {
    type: "boolean",
    category: "chat_bot",
    description: "Only post AI replies to the originating YouTube video. Separate bot accounts must match that video; skip sending if no destination matches. Off by default."
  },
  "aiReplyMentionUser": {
    type: "boolean",
    category: "chat_bot",
    description: "Add @name to AI replies posted into chat, using the viewer's handle or displayed name. Off by default."
  },
  "ollamaprompt": {
    type: "text",
    category: "chat_bot",
    description: "System prompt prepended to every Ollama bot response. Supports {CURRENT_DATE_TIME} and timezone-aware forms like {CURRENT_DATE_TIME:Europe/Berlin}."
  },
  "ollamatts": {
    type: "boolean",
    category: "enable_text_to_speech",
    description: "Text to speech bot messages"
  },
  "opacity": {
    type: "number",
    category: "streaming_chat_dock_overlay",
    description: "This won't work in Chrome"
  },
  "openai": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture OpenAI chat."
  },
  "openaispeed": {
    type: "number",
    category: "openai_tts_options",
    description: "Set speaking rate."
  },
  "openrouterApiKey": {
    type: "text",
    category: "configure_llm_api",
    description: "OpenRouter API key, or comma-separated backup keys for quota and rate-limit errors."
  },
  "openroutermodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Model identifier from the OpenRouter catalog (e.g., openai/gpt-5.4-mini)."
  },
  "overlayPreset": {
    type: "select",
    category: "streaming_chat_dock_overlay",
    description: "This link will display chat messages as a streaming list. Use as an overlay or as a control dock."
  },
  "padding": {
    type: "number",
    category: "openai_tts_options",
    description: "Set padding between messages px."
  },
  "picarto_username": {
    type: "text",
    category: "opened_in_new_window",
    description: "Picarto channel name used by the open chat button."
  },
  "pitch": {
    type: "number",
    category: "built_in_system_tts_options",
    description: "Pitch multiplier (0.1-2.0) for the system TTS voice."
  },
  "pointsPerEngagement": {
    type: "number",
    category: "general_settings",
    description: "Set points per engagement:."
  },
  "pollEnabled": {
    type: "boolean",
    category: "poll_settings",
    description: "Enable to poll"
  },
  "pollQuestion": {
    type: "text",
    category: "poll_settings",
    description: "Prompt shown to viewers when the poll overlay is active."
  },
  "pollMatchMode": {
    type: "select",
    category: "poll_settings",
    description: "Controls whether poll votes must match the whole message or can use hashtags anywhere in the message."
  },
  "pollSpam": {
    type: "boolean",
    category: "poll_settings",
    description: "Allow multiple votes per user."
  },
  "pollStyle": {
    type: "select",
    category: "poll_settings",
    description: "Visual theme applied to the poll overlay."
  },
  "pollTally": {
    type: "boolean",
    category: "poll_settings",
    description: "Show number of votes instead of perecent."
  },
  "pollTimer": {
    type: "number",
    category: "poll_settings",
    description: "Set timer (seconds):."
  },
  "pollTimerState": {
    type: "boolean",
    category: "poll_settings",
    description: "When enabled, timer (seconds):."
  },
  "pollType": {
    type: "select",
    category: "poll_settings",
    description: "Poll mode (free-form, yes/no, or multiple choice)."
  },
  "post": {
    type: "boolean",
    category: "printer_control",
    description: "Forward all captured events to the custom POST endpoint below."
  },
  "postalldiscord": {
    type: "boolean",
    category: "printer_control",
    description: "Forward all captured messages to the Discord webhook URL."
  },
  "postallserverdiscord": {
    type: "text",
    category: "printer_control",
    description: "Discord webhook URL that receives every captured message."
  },
  "postallserverdiscordsimple": {
    type: "boolean",
    category: "printer_control",
    description: "Post all-message Discord webhooks without embeds, timestamps, or platform thumbnails."
  },
  "postdiscord": {
    type: "boolean",
    category: "printer_control",
    description: "Forward only donation events to the Discord webhook URL."
  },
  "postserver": {
    type: "text",
    category: "printer_control",
    description: "Custom HTTP endpoint or identifier to receive forwarded events."
  },
  "postserverdiscord": {
    type: "text",
    category: "printer_control",
    description: "Discord webhook URL that receives donation events."
  },
  "printerName": {
    type: "text",
    category: "printer_control",
    description: "Local printer name to use when printing chat from the dock."
  },
  "printerPaperWidth": {
    type: "number",
    category: "printer_control",
    description: "Thermal printer paper width in millimetres."
  },
  "printerLabelHeight": {
    type: "number",
    category: "printer_control",
    description: "Fixed thermal label length in millimetres; zero uses content-sized receipt paper."
  },
  "printerMarginLeft": {
    type: "number",
    category: "printer_control",
    description: "Extra left safe margin for thermal printing in millimetres."
  },
  "printerMarginRight": {
    type: "number",
    category: "printer_control",
    description: "Extra right safe margin for thermal printing in millimetres."
  },
  "printerMarginTop": {
    type: "number",
    category: "printer_control",
    description: "Extra top safe margin for thermal printing in millimetres."
  },
  "printerMarginBottom": {
    type: "number",
    category: "printer_control",
    description: "Extra bottom safe margin for thermal printing in millimetres."
  },
  "printerFeed": {
    type: "number",
    category: "printer_control",
    description: "Extra paper feed after each thermal print in millimetres."
  },
  "printerMarginMode": {
    type: "select",
    category: "printer_control",
    description: "Use the printer driver's printable area or the full configured paper width."
  },
  "pluralmind": {
    type: "boolean",
    category: "custom_injection",
    description: "Identify PluralMind members in Twitch chat. Looks up Twitch user IDs or usernames via pluralmind.chat; message matching stays local."
  },
  "pronouns": {
    type: "boolean",
    category: "custom_injection",
    description: "Enable Pronoun support - https://pr.alejo.io/"
  },
  "pronounscombined": {
    type: "boolean",
    category: "custom_injection",
    description: "When enabled, show combined Twitch pronouns when available (example: She/They). Uses Alejo's legacy deprecated API because the current v1 API does not include combined pronoun sets."
  },
  "pumpTheNumbers": {
    type: "boolean",
    category: "custom_injection",
    description: "When enabled, multiply viewer count by 1.75x."
  },
  "questionKeywords": {
    type: "boolean",
    category: "management",
    description: "Comma-separated keywords to identify questions (default: ?,Q:,question:,how,what,when,where,why,who,which,could,would,should,can,will)"
  },
  "queuetime": {
    type: "number",
    category: "featured_chat_overlay",
    description: "Set queue + Show messages for at least ms."
  },
  "randomcolor": {
    type: "boolean",
    category: "other_filters",
    description: "If a name lacks color data, randomly add one. This does not cause a name to be displayed as colorful though- you need to enable that option."
  },
  "randomcolorall": {
    type: "boolean",
    category: "other_filters",
    description: "Randomly sets the color for a name. This does not cause a name to be displayed as colorful though- you need to enable that option."
  },
  "randomgif": {
    type: "boolean",
    category: "giphy_tenor_support",
    description: "When enabled, select random gif from top 10 results."
  },
  "rate": {
    type: "number",
    category: "built_in_system_tts_options",
    description: "Set speaking rate."
  },
  "relayall": {
    type: "boolean",
    category: "management",
    description: "When enabled, relay all messages (!NOT RECOMMENDED!)."
  },
  "relayaccountroles": {
    type: "text",
    category: "management",
    description: "Comma-separated SSApp account roles that may send relayed messages. Blank allows all roles. Roles: normal, host, bot, relay."
  },
  "blockrelayaccountroles": {
    type: "text",
    category: "management",
    description: "Comma-separated SSApp account roles that must not send relayed messages. Roles: normal, host, bot, relay."
  },
  "botreplyaccountroles": {
    type: "text",
    category: "management",
    description: "Comma-separated SSApp account roles used for bot and auto-reply output. Blank keeps the original source tab behavior."
  },
  "blockChannelPointRelays": {
    type: "boolean",
    category: "management",
    description: "When enabled, channel point redemptions are not relayed."
  },
  "relaydonos": {
    type: "boolean",
    category: "management",
    description: "When enabled, announce donations across all chats."
  },
  "relayhostonly": {
    type: "boolean",
    category: "management",
    description: "When enabled, only relay if message is from a 'host'\"."
  },
  "relaytargets": {
    type: "text",
    category: "management",
    description: "Note: List of sources that you want to allow the relay to work with. Nothing implies all."
  },
  "removeContentImage": {
    type: "boolean",
    category: "other_filters",
    description: "Remove original content images from messages (stickers, twitter post images)"
  },
  "rotateinterval": {
    type: "number",
    category: "top_bar_settings",
    description: "Set rotation interval seconds."
  },
  "s10": {
    type: "boolean",
    category: "printer_control",
    description: "Enable the Stage TEN Chat API relay."
  },
  "s10apikey": {
    type: "text",
    category: "printer_control",
    description: "Stage TEN API key used when the relay is enabled."
  },
  "s10relay": {
    type: "boolean",
    category: "printer_control",
    description: "Relay messages from other sites to Stage TEN"
  },
  "scale": {
    type: "number",
    category: "streaming_chat_dock_overlay",
    description: "Set emoji scale 1.00x."
  },
  "legacyiframe": {
    type: "boolean",
    category: "global_settings_and_tools",
    description: "Use the legacy iframe connection."
  },
  "seventv": {
    type: "boolean",
    category: "custom_injection",
    description: "Enable 7TV emotes - YT/TW channels + globals"
  },
  "sharestreamid": {
    type: "boolean",
    category: "printer_control",
    description: "Some sites may wish to access your stream ID for custom third party integrations"
  },
  "showtime": {
    type: "number",
    category: "streaming_chat_dock_overlay",
    description: "Set auto-hide message after ms."
  },
  "slack": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture Slack chat."
  },
  "socketserver": {
    type: "boolean",
    category: "printer_control",
    description: "See documentation on socialstream.ninja for details."
  },
  "server2additivedelivery": {
    type: "boolean",
    category: "printer_control",
    description: "Temporary experimental option to also send API-routed chat through normal dock/overlay connections."
  },
  "soundvolume": {
    type: "number",
    category: "other_customization_options",
    description: "Lower the 🎵 volume"
  },
  "speechifyspeed": {
    type: "number",
    category: "speechify_tts_options",
    description: "Speechify speaking speed multiplier (0.5-3), applied through SSML prosody."
  },
  "speed": {
    type: "number",
    category: "other_customization_options",
    description: "Set scroll speed x."
  },
  "spotifyAnnounceFormat": {
    type: "text",
    category: "now_playing_features",
    description: "Template used when announcing tracks in chat (supports {song} and {artist})."
  },
  "spotifyAnnounceNewTrack": {
    type: "boolean",
    category: "now_playing_features",
    description: "When enabled, Social Stream Ninja announces new tracks in its overlays/relays (not posted to platform chat)."
  },
  "spotifyBotName": {
    type: "text",
    category: "now_playing_features",
    description: "Display name used when Spotify announcements are sent to chat."
  },
  "spotifyClientId": {
    type: "text",
    category: "spotify_configuration",
    description: "Client ID from your Spotify developer app."
  },
  "spotifyClientSecret": {
    type: "text",
    category: "spotify_configuration",
    description: "Client secret from your Spotify developer app."
  },
  "spotifyEnabled": {
    type: "boolean",
    category: "spotify_configuration",
    description: "Enable to spotify integration"
  },
  "spotifyManagedQueue": {
    type: "boolean",
    category: "spotify_configuration",
    description: "Use managed queue for Spotify chat requests (enables !revoke; queues one request at a time)."
  },
  "spotifyPollingInterval": {
    type: "number",
    category: "now_playing_features",
    description: "Set polling interval (seconds): (3-60 seconds)."
  },
  "streamerbot": {
    type: "boolean",
    category: "printer_control",
    description: "Enable to streamer.bot websocket support"
  },
  "streamerbotactionid": {
    type: "text",
    category: "printer_control",
    description: "Streamer.bot action GUID triggered for relayed events."
  },
  "streamerbotendpoint": {
    type: "text",
    category: "printer_control",
    description: "Streamer.bot WebSocket endpoint URL."
  },
  "streamerbotpassword": {
    type: "text",
    category: "printer_control",
    description: "Password used when connecting to the Streamer.bot WebSocket."
  },
  "t1": {
    type: "number",
    category: "customize_donation_colors_by_threshold",
    description: "Set threshold: $ USD, Color:."
  },
  "t2": {
    type: "number",
    category: "customize_donation_colors_by_threshold",
    description: "Set threshold: $ USD, Color:."
  },
  "t3": {
    type: "number",
    category: "customize_donation_colors_by_threshold",
    description: "Set threshold: $ USD, Color:."
  },
  "teams": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture Teams chat."
  },
  "telegram": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture Telegram chat."
  },
  "tenor": {
    type: "boolean",
    category: "giphy_tenor_support",
    description: "Enable the legacy !tenor command alias using the GIPHY API key."
  },
  "tenorKey": {
    type: "text",
    category: "giphy_tenor_support",
    description: "Deprecated Tenor API key; retained for saved-settings compatibility. Set giphyKey instead."
  },
  // Chat body representation only: true is literal text without added HTML; false permits sanitized HTML. This is not a trust flag for other fields.
  "textonlymode": {
    type: "boolean",
    category: "other_filters",
    description: "Just text is captured. No HTML, so no BTTV emotes, etc."
  },
  "thissourceonly": {
    type: "boolean",
    category: "message_doubling_echos_duplicates_relayed",
    description: "Only show replies from you if they are from the selected source"
  },
  "thissourceonlytype": {
    type: "select",
    category: "message_doubling_echos_duplicates_relayed",
    description: "Only show replies from you if they are from the selected source"
  },
  "ticker": {
    type: "boolean",
    category: "must_enable_the_trigger_to_use",
    description: "Enable to 📄 Select the ticker source file"
  },
  "tiktok_username": {
    type: "text",
    category: "opened_in_new_window",
    description: "TikTok channel handle opened by the chat shortcut."
  },
  "totalcolors": {
    type: "number",
    category: "other_filters",
    description: "Set max number of random colors to use."
  },
  "translationlanguage": {
    type: "select",
    category: "miscellaneous",
    description: "Choose a different translation. Note: Re-open menu to apply any langugage changes to it."
  },
  "customTikTokFollowMessage": {
    type: "text",
    category: "miscellaneous",
    description: "Override the TikTok follow message. Supports {name}."
  },
  "customTwitchFollowMessage": {
    type: "text",
    category: "miscellaneous",
    description: "Override the selected translation for Twitch follow event messages. Supports {name}."
  },
  "customTwitchSubscribedAtTierMessage": {
    type: "text",
    category: "miscellaneous",
    description: "Override the selected translation for Twitch subscription event messages with a tier. Supports {name} and {tier}."
  },
  "customTwitchSubscribedMessage": {
    type: "text",
    category: "miscellaneous",
    description: "Override the selected translation for Twitch subscription event messages without a tier. Supports {name}."
  },
  "customTwitchResubscribedMessage": {
    type: "text",
    category: "miscellaneous",
    description: "Override the selected translation for Twitch resubscription fallback messages. Supports {name}."
  },
  "trimname": {
    type: "number",
    category: "customize_donation_colors_by_threshold",
    description: "Set trim names longer than chars."
  },
  "ttsProvider": {
    type: "select",
    category: "text_to_speech_service_provider",
    description: "Choose text-to-Speech Service Provider."
  },
  "twichadannounce": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Trigger an inbound message starting when there is an ad starting/stopping"
  },
  "twichadmute": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "If you enable this, it will work even if the extension itself is set to inactive"
  },
  "twitch_username": {
    type: "text",
    category: "opened_in_new_window",
    description: "Twitch channel name opened in a new window."
  },
  "unlimitedDB": {
    type: "boolean",
    category: "custom_injection",
    description: "Keep local history beyond 30 days. YouTube subscriber alerts expire after 7 days and other YouTube API messages after 30 days."
  },
  "updateinterval": {
    type: "number",
    category: "display_options",
    description: "Set update interval seconds (0 = disabled)."
  },
  "vdoninjadiscord": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Make Discord Videos available as VDO.Ninja view links"
  },
  "viplistusers": {
    type: "text",
    category: "assign_roles_classes_to_certain_users",
    description: "Note: VIP name(s) to help identify them. The list of names should be comma separated. This is like the previous list of names, except with its own flag/options"
  },
  "ttsduck": {
    type: "number",
    category: "more_tts_options",
    description: "Lower TTS when speaking to a percentage of normal volume"
  },
  "ttsduckmic": {
    type: "select",
    category: "more_tts_options",
    description: "Microphone source for TTS ducking"
  },
  "ttsducksensitivity": {
    type: "select",
    category: "more_tts_options",
    description: "Mic sensitivity for TTS ducking"
  },
  "volume": {
    type: "number",
    category: "more_tts_options",
    description: "The volume has a max of 1.0 (100%)"
  },
  "waitlistmembersonly": {
    type: "boolean",
    category: "other_customization_options",
    description: "When enabled, only members can enter."
  },
  "waitlistallowrejoin": {
    type: "boolean",
    category: "other_customization_options",
    description: "Allow removed users to join the waitlist again."
  },
  "waitlistcommandhighlight": {
    type: "text",
    category: "chat_control_commands",
    description: "Chat command to highlight the top or numbered waitlist entry."
  },
  "waitlistcommandremove": {
    type: "text",
    category: "chat_control_commands",
    description: "Chat command to remove the top or numbered waitlist entry."
  },
  "waitlistcommandreset": {
    type: "text",
    category: "chat_control_commands",
    description: "Chat command to reset the waitlist."
  },
  "waitlistcommandselect": {
    type: "text",
    category: "chat_control_commands",
    description: "Chat command to select one or more names."
  },
  "waitlistcommandstop": {
    type: "text",
    category: "chat_control_commands",
    description: "Chat command to stop new waitlist entries."
  },
  "waitlistcontrolcommands": {
    type: "boolean",
    category: "chat_control_commands",
    description: "Enable mod/host/admin chat commands for waitlist controls."
  },
  "waitlistmode": {
    type: "boolean",
    category: "must_enable_the_trigger_to_use",
    description: "Enable the waitlist/queue overlay and listen for the join command."
  },
  "webhookrelay": {
    type: "boolean",
    category: "printer_control",
    description: "Relay Ko-fi, Stripe, Buy Me a Coffee, and Fourthwall webhook payloads to your custom endpoint"
  },
  "whatsapp": {
    type: "boolean",
    category: "opt_in_options",
    description: "When enabled, capture WhatsApp chat."
  },
  "whitelistusers": {
    type: "text",
    category: "blocked_allowed_users",
    description: "Approved usernames or user IDs, optionally limited to a source."
  },
  "whitelistuserstoggle": {
    type: "boolean",
    category: "blocked_allowed_users",
    description: "Show only approved users. The block list still applies."
  },
  "wordcloud": {
    type: "boolean",
    category: "must_enable_the_trigger_to_use",
    description: "Enable the word cloud overlay trigger."
  },
  "xaiApiKey": {
    type: "text",
    category: "configure_llm_api",
    description: "xAI (Grok) API key for authenticated requests."
  },
  "xaimodel": {
    type: "text",
    category: "configure_llm_api",
    description: "Model slug to call via the xAI API."
  },
  "xcapture": {
    type: "boolean",
    category: "opt_in_options",
    description: "Enable to x.com embedded page features"
  },
  "youtubeLargerFont": {
    type: "boolean",
    category: "miscellaneous_options_for_sites",
    description: "Increase the font size of chat messages in the Youtube Live chat popout"
  },
  "youtube_username": {
    type: "text",
    category: "opened_in_new_window",
    description: "YouTube channel ID used when opening the pop-out chat window."
  },
  "youtubeapikey": {
    type: "text",
    category: "youtube_api",
    description: "YouTube Data API key used for overlays that query YouTube."
  },
});

export function getSettingDefinition(settingKey) {
  return SETTINGS_DEFINITIONS[settingKey] || null;
}

export function listSettingDefinitions() {
  return Object.entries(SETTINGS_DEFINITIONS).map(([key, value]) => ({ key, ...value }));
}

export const SETTINGS_CATEGORY_INFO = SETTINGS_CATEGORIES;
export default SETTINGS_DEFINITIONS;
