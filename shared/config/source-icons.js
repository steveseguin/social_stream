/* Source icon options shared by the dock and its settings panel. */
window.SSNSourceIcons = (function () {
    'use strict';
    const platforms = 'altstream amazon antislave arena arenasocial bandlab beamstream bigo bilibili bitchute blaze bmac boltplus bongacams buzzit cam4 camsoda captions castr castyr cbox chatango chatroll chaturbate cherrytv chime chzzk cime circle claude cloudhub clouthub cozy crowdcast default discord dlive ebay estrim facebook fansly favorited fc2 flextv floatplane fourthwall gala generic global goodgame google gosh group houla ilmfix instagram instagramlive irc jaco joystick kick kiwiirc kofi kwai l2games lfg linkedin livacha livejasmin livepush livestorm livestream locals loco lumni meet meetme megaphonetv minnit mixcloud mixlr myfreecams nextcloud nicovideo nimo ninjabacker noice nonolive nostr odysee on24 onlinechurch openai openstreamingplatform owncast parti patreon peertube picarto piczel pilled pogden portal prime pumpfun quakenet quickchannel razo restream retake riverside robotstreamer rokfin roll20 rooter rplay rumble rutube sealteamsloth sessions shareplay simps slack slido socialstream socialstreamchat sooplive spotify stageten starvios steam streamate streamelements streamerbot streamlabs streamplace streamspace stripchat stripe substack sver tango teams telegram telegramk tellonym threads throne tikfinity tiktok tradingview truffle twitcasting twitch twitter unknown uscreen vaughn vdoninja velora vidstur view vimeovk vklive vkplay vkvideo vpzone wavevideo webex webinargeek whatnot whatsapp whop wix workplace worldswave wtv x xeenon xive xpsync younow youtube youtubeshorts zapstream zoom zylfr'.split(' ');
    const library = new Set(platforms);
    const popular = new Set('tiktok twitch youtube youtubeshorts kick facebook instagram instagramlive x twitter discord'.split(' '));
    const styles = ['original', 'dark', 'light', 'transparent'];
    const labels = {inherit: 'Default', original: 'Original', dark: 'Dark', light: 'Light', transparent: 'Transparent', sticker: 'Sticker', mono: 'Monochrome', upload: 'Uploaded'};
    const validKey = key => typeof key === 'string' && /^[a-z0-9][a-z0-9_-]*$/.test(key);

    function libraryKey(key) {
        if (key === 'zoom_poll') return 'zoom';
        if (['external', 'obs'].includes(key)) return 'generic';
        return library.has(key) ? key : '';
    }

    function stylesFor(key) {
        if (popular.has(key)) return styles.concat('sticker', 'mono');
        return libraryKey(key) ? styles : ['original'];
    }

    function uploadedURL(value) {
        try {
            const url = new URL(value);
            if (['https://fileuploads.socialstream.ninja', 'https://fileuploads.vdo.ninja'].includes(url.origin)
                && !url.username && !url.password && /^\/media\/[a-zA-Z0-9_-]+$/.test(url.pathname)) return url.href;
        } catch (_) {}
        return '';
    }

    function read(raw) {
        const result = {sources: Object.create(null)};
        let data;
        try { data = JSON.parse(raw); } catch (_) { return result; }
        if (!data || typeof data !== 'object') return result;
        if (styles.includes(data.style) && data.style !== 'original') result.style = data.style;
        if (Array.isArray(data.only)) result.only = Array.from(new Set(data.only.filter(validKey)));
        for (const [key, entry] of Object.entries(data.sources || {})) {
            if (!validKey(key) || !entry || typeof entry !== 'object') continue;
            const item = {};
            const url = entry.url && uploadedURL(entry.url);
            if (url) item.url = url;
            if (stylesFor(key).includes(entry.style) || (entry.style === 'upload' && url)) item.style = entry.style;
            if (Number.isInteger(entry.size) && entry.size >= 25 && entry.size <= 300 && entry.size !== 100) item.size = entry.size;
            if (Object.keys(item).length) result.sources[key] = item;
        }
        return result;
    }

    function imageURL(key, style, entry) {
        if (style === 'upload' && entry && entry.url) return entry.url;
        const base = libraryKey(key);
        if (base && style !== 'original' && stylesFor(key).includes(style)) return './sources/images/alt/' + base + '_' + style + '.png';
        return './sources/images/' + encodeURIComponent(base || key) + '.png';
    }

    // The icon and username color pickers use the same platform list.
    const brands = {tiktok:'TikTok', twitch:'Twitch', youtube:'YouTube', youtubeshorts:'YouTube Shorts', kick:'Kick', facebook:'Facebook', instagram:'Instagram', instagramlive:'Instagram Live', zoom_poll:'Zoom poll', obs:'OBS', ftjmedia:'FTJ Media', lora:'LoRa radio', netlogger:'NetLogger AIM', ragchew:'RagChew'};
    function platformLabel(key) {
        return Object.prototype.hasOwnProperty.call(brands, key) ? brands[key] : key.charAt(0).toUpperCase() + key.slice(1);
    }
    function platformKeys(extra) {
        const pinned = ['tiktok', 'twitch', 'youtube', 'kick', 'facebook', 'instagram'];
        const others = new Set(platforms.concat('zoom_poll', 'external', 'obs', 'ftjmedia', 'lora', 'netlogger', 'ragchew', extra));
        for (const key of pinned) others.delete(key);
        return pinned.concat(Array.from(others).sort());
    }

    return {platforms, platformKeys, platformLabel, styles, labels, stylesFor, uploadedURL, read, imageURL};
})();
