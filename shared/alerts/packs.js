/* Multi-Alerts and its local picker share the same stickers, captions and sound mix. */
(function (root) {
    'use strict';
    var roles = ['follow', 'subscription', 'donation', 'large', 'bits', 'raid'];
    var cells = ['follow', 'subscription', 'donation', 'hype', 'bits', 'raid'];
    // Stable ID, artwork, matching sound, packaged file and gain at the selected volume.
    var packs = [
        { id: 'honey-rush', name: 'Honey Rush', description: 'Soft taps and chimes', alerts: [
            ['bee', 'Honeybee', 'Fluttering wings', './audio/studio/fx/wing.ogg', 0.520],
            ['queen', 'Queen bee', 'Flower opens', './audio/studio/fx/bloom.ogg', 0.753],
            ['jar', 'Honey jar', 'Tip saucer', './audio/catalog/cue-tip-saucer.mp3', 0.978],
            ['sunflower', 'Sunflower', 'Wishing stars', './audio/catalog/cue-wishing-stars.mp3', 1.198],
            ['honeycomb', 'Honeycomb', 'Drop in the well', './audio/catalog/cue-drop-in-the-well.mp3', 1.677],
            ['swarm', 'Swarm', 'Party bells', './audio/studio/fx/party.ogg', 0.766]
        ] },
        { id: 'treasure-crit', name: 'Treasure Crit', description: 'Coins and fanfares', alerts: [
            ['mimic', 'Mimic chest', 'Treasure chest chomp', './audio/studio/fx/mimic.ogg', 0.506],
            ['crown', 'Crown', 'Rare discovery', './audio/studio/fx/rare.ogg', 0.667],
            ['purse', 'Coin purse', 'Shower of coins', './audio/studio/fx/coins.ogg', 0.461],
            ['die', 'Golden die', 'Treasure unlocked', './audio/studio/fx/unlock.ogg', 0.994],
            ['gems', 'Gemstones', 'Gem drop', './audio/studio/fx/gem.ogg', 0.592],
            ['shield', 'Royal shield', 'Champion fanfare', './audio/studio/fx/champion.ogg', 0.911]
        ] },
        { id: 'moon-express', name: 'Moon Express', description: 'Space and synths', alerts: [
            ['rocket', 'Rocket', 'Electronic zoom', './audio/studio/fx/zoom.ogg', 0.847],
            ['helmet', 'Helmet', 'Starlight bells', './audio/studio/fx/starlight.ogg', 0.556],
            ['planet', 'Golden planet', 'Single star', './audio/studio/fx/twinkle.ogg', 0.829],
            ['comet', 'Comet', 'Nova burst', './audio/studio/fx/nova.ogg', 0.852],
            ['rocks', 'Space rocks', 'Crystal cascade', './audio/studio/fx/crystal.ogg', 0.484],
            ['saucers', 'Flying saucers', 'Warp tunnel', './audio/studio/fx/warp.ogg', 1.113]
        ] }
    ];
    var clips = Object.create(null);
    packs.forEach(function (pack) {
        pack.alerts = pack.alerts.map(function (row, i) {
            var clip = { id: row[0], name: row[1], sound: row[2], url: row[3], gain: row[4], pack: pack.id, cell: cells[i] };
            clips[clip.id] = clip;
            return clip;
        });
    });

    // The link contains just a pack ID and any changes. Prices are integer USD cents.
    function parse(value) {
        if (!value || typeof value !== 'string' || value.length > 512) return null;
        var parts = value.split('~');
        var id = parts.shift();
        var pack = packs.find(function (item) { return item.id === id; });
        if (!pack) return null;
        var result = { id: id, min: 2500, caption: true, events: {} };
        roles.forEach(function (role, index) {
            var key = pack.alerts[index].id;
            result.events[role] = { enabled: true, art: key, sound: key };
        });
        for (var i = 0; i < parts.length; i++) {
            var fields = parts[i].split('.');
            var key = fields[0];
            if (key === 'plain' && fields.length === 1) result.caption = false;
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
        if (!config.caption) parts.push('plain');
        if (config.min !== defaults.min) parts.push('min.' + config.min);
        roles.forEach(function (role) {
            var item = config.events[role];
            if (!item.enabled) parts.push('off.' + role);
            if (item.art !== defaults.events[role].art || item.sound !== defaults.events[role].sound) {
                parts.push([role, item.art, item.sound].join('.'));
            }
        });
        return parts.join('~');
    }

    function match(config, category, usd) {
        if (!config || roles.indexOf(category) === -1) return null;
        if (category === 'donation' && config.events.large.enabled && Math.round(usd * 100) >= config.min) category = 'large';
        var choice = config.events[category];
        return choice.enabled ? choice : null;
    }

    function art(element, id) {
        var clip = clips[id];
        element.dataset.pack = clip.pack;
        element.dataset.sticker = id;
        element.classList.add('category-' + clip.cell);
    }

    function sticker(choice, name, detail) {
        var block = document.createElement('div');
        block.className = 'pack-sticker';
        art(block, choice.art);
        var drawing = document.createElement('div');
        drawing.className = 'pack-drawing';
        drawing.setAttribute('aria-hidden', 'true');
        var picture = document.createElement('span');
        picture.className = 'pack-illustration';
        drawing.appendChild(picture);
        for (var i = 0; i < 8; i++) {
            var fleck = document.createElement('i');
            fleck.style.setProperty('--step', i);
            drawing.appendChild(fleck);
        }
        block.appendChild(drawing);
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

    root.SSNAlertPacks = { packs: packs, roles: roles, clips: clips, parse: parse, encode: encode, match: match, art: art, sticker: sticker };
})(window);
