/* Multi-Alerts and its local picker share the same stickers, captions and sound mix. */
(function (root) {
    'use strict';
    var roles = ['follow', 'subscription', 'donation', 'large', 'bits', 'raid'];
    var cells = ['follow', 'subscription', 'donation', 'hype', 'bits', 'raid'];
    // Stable ID, artwork, matching sound, packaged file and gain at the selected volume.
    var packs = [
        { id: 'honey-rush', name: 'Honey Rush', description: 'Soft taps and chimes', alerts: [
            ['bee', 'Honeybee', 'Honey bounce', './audio/studio/fx/bounce.ogg', 0.61],
            ['queen', 'Queen bee', 'Flower opens', './audio/studio/fx/bloom.ogg', 0.753],
            ['jar', 'Honey jar', 'Sweet reveal', './audio/studio/fx/reveal.ogg', 0.81],
            ['sunflower', 'Sunflower', 'Wishing stars', './audio/catalog/cue-wishing-stars.mp3', 1.198],
            ['honeycomb', 'Honeycomb', 'Drop in the well', './audio/catalog/cue-drop-in-the-well.mp3', 1.05],
            ['swarm', 'Swarm', 'Party bells', './audio/studio/fx/party.ogg', 0.766]
        ] },
        { id: 'treasure-crit', name: 'Treasure Crit', description: 'Coins and fanfares', alerts: [
            ['mimic', 'Mimic chest', 'Treasure chest chomp', './audio/studio/fx/mimic.ogg', 0.506],
            ['crown', 'Crown', 'Rare discovery', './audio/studio/fx/rare.ogg', 0.667],
            ['purse', 'Coin purse', 'Shower of coins', './audio/studio/fx/coins.ogg', 0.461],
            ['die', 'Golden die', 'Treasure unlocked', './audio/studio/fx/unlock.ogg', 0.994],
            ['gems', 'Gemstones', 'Gem drop', './audio/studio/fx/gem.ogg', 0.48],
            ['shield', 'Royal shield', 'Champion fanfare', './audio/studio/fx/champion.ogg', 0.911]
        ] },
        { id: 'moon-express', name: 'Moon Express', description: 'Space and synths', alerts: [
            ['rocket', 'Rocket', 'Electronic zoom', './audio/studio/fx/zoom.ogg', 0.847],
            ['helmet', 'Helmet', 'Starlight bells', './audio/studio/fx/starlight.ogg', 0.556],
            ['planet', 'Golden planet', 'Single star', './audio/studio/fx/twinkle.ogg', 0.829],
            ['comet', 'Comet', 'Nova burst', './audio/studio/fx/nova.ogg', 0.852],
            ['rocks', 'Space rocks', 'Crystal cascade', './audio/studio/fx/crystal.ogg', 0.484],
            ['saucers', 'Flying saucers', 'Warp tunnel', './audio/studio/fx/warp.ogg', 1.113]
        ] },
        { id: 'cozy-paws', name: 'Cozy Paws', description: 'Paws and chirps', six: true, alerts: [
            ['kitten', 'Waving kitten', 'Paw taps', './audio/studio/fx/paw.ogg', 1.021],
            ['bunny', 'Royal bunny', 'Bunny hop', './audio/studio/fx/hop.ogg', 0.79],
            ['corgi', 'Lucky corgi', 'Penny drop', './audio/studio/fx/penny-drop.ogg', 0.603],
            ['panda', 'Red panda', 'Big hug', './audio/studio/fx/heal.ogg', 1.006],
            ['penguin', 'Penguin', 'Baby chirp', './audio/studio/fx/chirp.ogg', 1.117],
            ['otters', 'Otter pals', 'River bubbles', './audio/studio/fx/bubbles.ogg', 0.605]
        ] },
        { id: 'pixel-party', name: 'Pixel Party', description: 'Retro arcade', six: true, alerts: [
            ['joystick', 'Joystick', 'Arcade jump', './audio/studio/fx/jump.ogg', 1.144],
            ['heart', 'Winged heart', 'Extra life', './audio/studio/fx/life.ogg', 1.022],
            ['coin', 'Pixel coin', 'Coin pickup', './audio/studio/fx/pickup.ogg', 1.220],
            ['trophy', 'High score', 'Level up', './audio/studio/fx/level.ogg', 0.869],
            ['diamond', 'Pixel diamond', 'Bonus', './audio/studio/fx/bonus.ogg', 0.716],
            ['alien', 'Space invader', 'Robot hello', './audio/studio/fx/robot.ogg', 0.947]
        ] },
        { id: 'midnight-magic', name: 'Midnight Magic', description: 'Spells and potions', six: true, alerts: [
            ['ghost', 'Little ghost', 'Ghost puff', './audio/studio/fx/puff.ogg', 0.705],
            ['witch', 'Witch cat', 'Magic spell', './audio/studio/fx/cast.ogg', 0.519],
            ['pumpkin', 'Pumpkin', 'Pumpkin bite', './audio/studio/fx/chomp.ogg', 0.48],
            ['potion', 'Potion', 'Witch brew', './audio/studio/fx/potion.ogg', 0.46],
            ['crystals', 'Amethysts', 'Magic shard', './audio/studio/fx/shard.ogg', 0.553],
            ['bat', 'Bat', 'Night fog', './audio/studio/fx/fog.ogg', 0.53]
        ] },
        { id: 'confetti-club', name: 'Confetti Club', description: 'Party and sparkle', six: true, alerts: [
            ['balloons', 'Balloons', 'Party whistle', './audio/studio/fx/whistle.ogg', 0.77],
            ['hat', 'Party hat', 'Party favor', './audio/studio/fx/gift.ogg', 0.660],
            ['present', 'Present', 'Unwrapping', './audio/studio/fx/present.ogg', 0.790],
            ['cake', 'Birthday cake', 'Birthday toast', './audio/studio/fx/toast.ogg', 0.65],
            ['disco', 'Disco ball', 'Ice shimmer', './audio/studio/fx/ice.ogg', 0.52],
            ['popper', 'Party popper', 'Party burst', './audio/studio/fx/pinata.ogg', 0.520]
        ] },
        { id: 'live-reactions', name: 'Live Reactions', description: 'Cheers and laughs', six: true, alerts: [
            ['adore', 'Heart eyes', 'Full bloom', './audio/studio/fx/full-bloom.ogg', 0.632],
            ['thumb', 'Thumbs up', 'High five', './audio/studio/fx/hi-five.ogg', 0.829],
            ['ribbon', 'Gift heart', 'Thank you', './audio/studio/fx/tip.ogg', 0.587],
            ['wow', 'Star eyes', 'Winner', './audio/studio/fx/win.ogg', 0.806],
            ['laugh', 'Tears of joy', 'Popping corn', './audio/studio/fx/popcorn.ogg', 0.582],
            ['fire', 'On fire', 'Power boost', './audio/studio/fx/boost.ogg', 1.012]
        ] }
    ];
    var clips = Object.create(null);
    packs.forEach(function (pack) {
        pack.alerts = pack.alerts.map(function (row, i) {
            var clip = { id: row[0], name: row[1], sound: row[2], url: row[3], gain: row[4], pack: pack.id, six: pack.six, cell: cells[i] };
            clips[clip.id] = clip;
            return clip;
        });
    });

    function media(value, sound) {
        if (typeof value !== 'string' || !value || value.length > 2048) return '';
        try {
            var url = new URL(value);
            if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 2048) return '';
            var hosted = (url.origin === 'https://fileuploads.socialstream.ninja' || url.origin === 'https://fileuploads.vdo.ninja') &&
                /^\/media\/[a-zA-Z0-9_-]+$/.test(url.pathname);
            var extensions = sound ? /\.(mp3|ogg|wav|m4a|opus|webm)$/i : /\.(png|jpe?g|gif|webp|avif)$/i;
            return hosted || extensions.test(url.pathname) ? url.href : '';
        } catch (_) { return ''; }
    }

    function sound(item) {
        return item.soundUrl ? { sound: 'Custom sound', url: item.soundUrl, gain: 1 } : clips[item.sound];
    }

    // Only optional media and exact gift matches need escaping. Keep ordinary links readable.
    function readExtras(result, data) {
        try {
            var bytes = atob(data.replace(/-/g, '+').replace(/_/g, '/'));
            var extras = JSON.parse(new TextDecoder().decode(Uint8Array.from(bytes, function (ch) { return ch.charCodeAt(0); })));
            return Array.isArray(extras) && extras.length <= roles.length && extras.every(function (row) {
                if (!Array.isArray(row) || row.length !== 4 || roles.indexOf(row[0]) === -1) return false;
                var item = result.events[row[0]];
                if (row[1] !== '' && !(item.imageUrl = media(row[1], false))) return false;
                if (row[2] !== '' && !(item.soundUrl = media(row[2], true))) return false;
                if (typeof row[3] !== 'string' || row[3].length > 64) return false;
                item.gift = row[3].trim();
                return true;
            });
        } catch (_) { return false; }
    }

    // The link contains just a pack ID and any changes. Prices are integer USD cents.
    function parse(value) {
        if (!value || typeof value !== 'string' || value.length > 12000) return null;
        var parts = value.split('~');
        var id = parts.shift();
        var pack = packs.find(function (item) { return item.id === id; });
        if (!pack) return null;
        var result = { id: id, min: 2500, caption: true, events: {} };
        roles.forEach(function (role, index) {
            var key = pack.alerts[index].id;
            result.events[role] = { enabled: true, art: key, sound: key, large: role === 'large' };
        });
        for (var i = 0; i < parts.length; i++) {
            var fields = parts[i].split('.');
            var key = fields[0];
            if (key === 'play' && fields.length === 1) result.play = true;
            else if ((key === 'animate' || key === 'still') && fields.length === 1) result.motion = key;
            else if (key === 'x' && fields.length === 2) {
                if (!readExtras(result, fields[1])) return null;
            } else if (key === 'plain' && fields.length === 1) result.caption = false;
            else if (key === 'min' && fields.length === 2 && /^[1-9]\d{0,8}$/.test(fields[1])) result.min = Number(fields[1]);
            else if (roles.indexOf(key) !== -1 && fields.length === 3 && clips[fields[1]] && (clips[fields[2]] || fields[2] === 'silent')) {
                result.events[key].art = fields[1];
                result.events[key].sound = fields[2];
            } else if (key === 'off' && roles.indexOf(fields[1]) !== -1 && fields.length === 2) {
                result.events[fields[1]].enabled = false;
            } else return null;
        }
        return result;
    }

    function encode(config) {
        var defaults = parse(config.id), parts = [config.id];
        var extras = [];
        if (config.play) parts.push('play');
        if (config.motion) parts.push(config.motion);
        if (!config.caption) parts.push('plain');
        if (config.min !== defaults.min) parts.push('min.' + config.min);
        roles.forEach(function (role) {
            var item = config.events[role];
            if (item.imageUrl || item.soundUrl || item.gift) extras.push([role, item.imageUrl || '', item.soundUrl || '', item.gift || '']);
            if (!item.enabled) parts.push('off.' + role);
            if (item.art !== defaults.events[role].art || item.sound !== defaults.events[role].sound) {
                parts.push([role, item.art, item.sound].join('.'));
            }
        });
        if (extras.length) {
            var bytes = new TextEncoder().encode(JSON.stringify(extras));
            parts.push('x.' + btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
        }
        return parts.join('~');
    }

    function playCommand(category, payload) {
        var text = String(payload.chatmessage || '').trim();
        if (category === 'bits' && payload.type === 'twitch' && /!play\s/i.test(text)) {
            // Twitch keeps the cheer in the message, sometimes as an image followed by the amount.
            if (!payload.textonly && /<img\b/i.test(text)) {
                var template = document.createElement('template');
                template.innerHTML = text;
                var images = template.content.querySelectorAll('img');
                for (var i = 0; i < images.length; i++) {
                    if (!/^cheer(?:\s*\d+)?$/i.test(images[i].alt)) return null;
                    images[i].replaceWith('Cheer');
                }
                text = template.content.textContent.trim();
            }
            text = text.replace(/(^|\s)cheer\s*\d+(?=\s|$)/gi, ' ').trim();
        }
        return text.match(/^!play\s+([1-6])$/i);
    }

    function match(config, category, usd, payload, giftName) {
        if (!config || roles.indexOf(category) === -1) return null;
        if (category === 'donation' && config.events.large.enabled && Math.round(usd * 100) >= config.min) category = 'large';
        var choice = config.events[category];
        if (!choice.enabled) return null;
        if (!payload || payload.bot || payload.private || payload.reflection ||
            ['donation', 'large', 'bits'].indexOf(category) < 0) return choice;
        var meta = payload.meta || {};
        var gifts = [giftName, meta.giftName, meta.giftSlug, meta.giftId];
        var command = config.play && playCommand(category, payload);
        var role = roles.find(function (key) {
            var target = config.events[key];
            return target.enabled && target.gift && gifts.some(function (value) {
                return value != null && String(value).trim().toLowerCase() === target.gift.toLowerCase();
            });
        });
        if (!role && command) role = roles[Number(command[1]) - 1];
        if (!role || !config.events[role].enabled) return choice;
        return Object.assign({}, config.events[role], { large: choice.large });
    }

    function art(element, id) {
        var clip = clips[id];
        if (clip.six) element.classList.add('pack-six');
        element.dataset.pack = clip.pack;
        element.dataset.sticker = id;
        element.classList.add('category-' + clip.cell);
    }

    function customImage(picture, url, onError, drawing) {
        var img = document.createElement('img');
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        // Reserve the space, but start the entrance only once we know which image to show.
        picture.style.backgroundImage = 'none';
        if (drawing) drawing.classList.add('pack-loading');
        img.onload = function () {
            picture.appendChild(img);
            if (drawing) drawing.classList.remove('pack-loading');
        };
        img.onerror = function () {
            picture.style.backgroundImage = '';
            if (drawing) drawing.classList.remove('pack-loading');
            if (onError && picture.isConnected) onError();
        };
        img.src = url;
    }

    // Moving parts share the original atlas cell. Thumbnails keep the whole image.
    var pieces = {
        kitten: ['body', 'paw'], joystick: ['console', 'stick'],
        bat: ['center', 'west', 'east'], heart: ['center', 'west', 'east'],
        cake: ['icing', 'candles'], fire: ['ember', 'flame'],
        bee: ['body', 'wing'], queen: ['body', 'wing'],
        jar: ['glass', 'drip'], sunflower: ['stem', 'flower'],
        swarm: ['scout', 'worker', 'guard'],
        mimic: ['jaw', 'lid'], gems: ['emerald', 'amethyst', 'ruby'],
        rocket: ['plume', 'ship'], planet: ['world', 'orbit'],
        rocks: ['stone', 'chip', 'shard'], saucers: ['left', 'right', 'leader']
    };

    function sticker(choice, name, detail, media, motion, onError) {
        var block = document.createElement('div');
        block.className = choice.large ? 'pack-sticker pack-large' : 'pack-sticker';
        if (motion === 'animate') block.classList.add('pack-animate');
        art(block, choice.art);
        var drawing = document.createElement('div');
        drawing.className = 'pack-drawing';
        drawing.setAttribute('aria-hidden', 'true');
        var picture = document.createElement('span');
        picture.className = 'pack-illustration';
        if (choice.imageUrl) {
            block.dataset.sticker = 'custom';
            customImage(picture, choice.imageUrl, onError, drawing);
        } else if (pieces[choice.art]) {
            picture.classList.add('pack-split');
            pieces[choice.art].forEach(function (part) {
                var layer = document.createElement('span');
                layer.className = 'pack-piece pack-' + part;
                picture.appendChild(layer);
            });
        }
        drawing.appendChild(picture);
        for (var i = 0; i < (choice.large ? 12 : 8); i++) {
            var fleck = document.createElement('i');
            fleck.style.setProperty('--step', i);
            drawing.appendChild(fleck);
        }
        if (media) {
            var scene = document.createElement('div');
            scene.className = 'pack-scene';
            scene.appendChild(drawing);
            scene.appendChild(media);
            block.appendChild(scene);
        } else block.appendChild(drawing);
        if (name || detail) {
            var caption = document.createElement('div');
            caption.className = 'pack-caption';
            caption.textContent = name;
            var tail = document.createElement('span');
            tail.textContent = detail ? ' ' + detail : '';
            caption.appendChild(tail);
            block.appendChild(caption);
        }
        return block;
    }

    // Keep random sets in the same URL field as a single sound. Only built-in
    // relative audio paths may be combined. Custom URLs stay single values.
    function soundChoices(value) {
        if (typeof value !== 'string' || value.indexOf('ssnset:') !== 0) return [];
        var paths = value.slice(7).split(',');
        if (paths.length < 2 || paths.length > 20 || new Set(paths).size !== paths.length) return [];
        if (!paths.every(function (path) { return /^(?:[\w-]+\/)*[\w-]+\.(?:wav|mp3|ogg)$/i.test(path); })) return [];
        return paths.map(function (path) { return './audio/' + path; });
    }

    function encodeChoices(urls) {
        if (!urls.every(function (url) { return url.indexOf('./audio/') === 0; })) return '';
        var value = 'ssnset:' + urls.map(function (url) { return url.slice(8); }).join(',');
        return soundChoices(value).length ? value : '';
    }

    function pickSound(value, previous) {
        var available = soundChoices(value).filter(function (url) { return url !== previous; });
        return available.length ? available[Math.floor(Math.random() * available.length)] : value;
    }

    root.SSNAlertPacks = { packs: packs, soundChoices: soundChoices, encodeChoices: encodeChoices, pickSound: pickSound, roles: roles, media: media, customImage: customImage, sound: sound, clips: clips, parse: parse, encode: encode, match: match, art: art, sticker: sticker };
})(typeof globalThis !== 'undefined' ? globalThis : window);
