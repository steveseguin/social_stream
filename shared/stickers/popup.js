(function () {
    'use strict';
    var panel = document.getElementById('sticker-rewards-settings');
    if (!panel) return;
    var config = SSNStickers.config({}), ready = false;
    var status = document.getElementById('sticker-settings-status');
    var points = document.getElementById('enablePointsSystem');
    var priceRows = [];
    function showPointsSetting(event) {
        event.preventDefault();
        points.closest('div').scrollIntoView({ block: 'center' });
        points.focus({ preventScroll: true });
    }
    function updateAvailability() {
        var paused = config.enabled && !points.checked;
        var blocked = paused && config.custom.length > 0;
        priceRows.forEach(function (row) {
            var unavailable = paused && config.packs.indexOf(row.id) !== -1 && config.prices[row.id] > 0;
            row.unit.hidden = unavailable;
            row.warning.hidden = !unavailable;
            if (unavailable) blocked = true;
        });
        status.textContent = blocked ? 'Paid stickers paused. Enable loyalty points or set animated packs to 0.' : '';
        return blocked;
    }
    points.addEventListener('change', updateAvailability);
    function save() {
        if (!ready) return;
        config.enabled = panel.querySelector('[name="sticker-enabled"]').checked;
        config.reply = panel.querySelector('[name="sticker-replies"]').checked;
        config.packs = Array.from(panel.querySelectorAll('[data-sticker-pack]:checked'), function (input) { return input.dataset.stickerPack; });
        priceRows.forEach(function (row) {
            if (row.price.value && row.price.validity.valid) config.prices[row.id] = Number(row.price.value);
        });
        ['duration', 'userCooldown', 'stickerCooldown', 'gap'].forEach(function (key) { config[key] = Number(panel.querySelector('[name="sticker-' + key + '"]').value); });
        config = SSNStickers.config(config);
        updateAvailability();
        // Keep the focused control alive while normalizing the saved values.
        priceRows.forEach(function (row) { row.price.value = config.prices[row.id]; });
        ['duration', 'userCooldown', 'stickerCooldown', 'gap'].forEach(function (key) { panel.querySelector('[name="sticker-' + key + '"]').value = config[key]; });
        chrome.runtime.sendMessage({ cmd: 'saveSetting', setting: 'stickerRewards', type: 'json', value: JSON.stringify(config) }, function () {
            if (chrome.runtime.lastError) status.textContent = 'Could not save sticker settings.';
            else if (!updateAvailability()) status.textContent = config.enabled ? 'Saved. Open the sticker overlay in OBS.' : 'Saved.';
        });
    }
    function render() {
        panel.querySelector('[name="sticker-enabled"]').checked = config.enabled;
        panel.querySelector('[name="sticker-replies"]').checked = config.reply;
        var list = document.getElementById('sticker-pack-options'); list.textContent = '';
        var animated = document.getElementById('sticker-alert-options');
        animated.textContent = '';
        priceRows = [];
        SSNStickers.allPacks.forEach(function (pack) {
            var row = document.createElement('div'), label = document.createElement('label'), checkbox = document.createElement('input'), price = document.createElement('input');
            checkbox.type = 'checkbox'; checkbox.dataset.stickerPack = pack.id; checkbox.checked = config.packs.indexOf(pack.id) >= 0;
            checkbox.id = 'sticker-pack-' + pack.id;
            label.className = 'switch';
            var slider = document.createElement('span'); slider.className = 'slider round';
            label.appendChild(checkbox); label.appendChild(slider);
            var name = document.createElement('label'); name.htmlFor = checkbox.id;
            name.textContent = ({arcade: '🚀', cozy: '☕', chaos: '🪿', studio: '🎵', garden: '🌿', party: '🎉',
                'honey-rush': '🐝', 'treasure-crit': '👑', 'moon-express': '🌙', 'cozy-paws': '🐾',
                'pixel-party': '🕹️', 'midnight-magic': '👻', 'confetti-club': '🎉', 'live-reactions': '😍'}[pack.id] || '🎟️') + ' ' + pack.name;
            price.type = 'number'; price.min = pack.animated ? '0' : '1'; price.max = '1000000'; price.value = config.prices[pack.id];
            price.dataset.stickerPrice = pack.id; price.setAttribute('aria-label', pack.name + ' points per sticker');
            var unit = document.createElement('span'), warning = document.createElement('a');
            unit.textContent = 'points';
            warning.href = '#enablePointsSystem';
            warning.textContent = 'Points off';
            warning.hidden = true;
            warning.title = 'Go to loyalty points settings';
            warning.onclick = showPointsSetting;
            priceRows.push({ id: pack.id, price: price, unit: unit, warning: warning });
            var cost = document.createElement('span');
            cost.className = 'sticker-price';
            cost.append(price, unit, warning);
            row.className = 'popup-toggle-row'; row.style.margin = '8px 0'; row.append(label, name, cost);
            (pack.animated ? animated : list).appendChild(row);
            if (pack.animated) {
                price.title = 'Set to 0 for free chat commands';
                var codes = document.createElement('small');
                codes.textContent = '!sticker ' + pack.rewards.map(function (item) { return item.id; }).join(' / ');
                codes.hidden = !checkbox.checked;
                checkbox.onchange = function () { codes.hidden = !checkbox.checked; };
                animated.appendChild(codes);
            }
        });
        ['duration', 'userCooldown', 'stickerCooldown', 'gap'].forEach(function (key) { panel.querySelector('[name="sticker-' + key + '"]').value = config[key]; });
        var custom = document.getElementById('sticker-custom-list'); custom.textContent = '';
        config.custom.forEach(function (item, index) {
            var row = document.createElement('div'), remove = document.createElement('button');
            row.textContent = '!sticker ' + item.id + ' · ' + item.cost + ' points ';
            remove.type = 'button'; remove.textContent = 'Remove'; remove.onclick = function () { config.custom.splice(index, 1); render(); save(); };
            row.appendChild(remove); custom.appendChild(row);
        });
    }
    // Reuse the popup's normal asynchronous hydration, including Electron startup retries.
    window.updateStickerRewardSettings = function (settings) {
        if (!settings) return;
        // The popup hydrates the points switch just after the sticker settings.
        Promise.resolve().then(updateAvailability);
        var incoming = SSNStickers.config(settings.stickerRewards);
        if (ready && JSON.stringify(incoming) === JSON.stringify(config)) return;
        config = incoming; render(); ready = true;
    };
    if (typeof lastResponse !== 'undefined' && lastResponse && lastResponse.settings) window.updateStickerRewardSettings(lastResponse.settings);
    panel.addEventListener('change', function (event) { if (!event.target.closest('#sticker-custom-form')) save(); });
    var uploadButton = document.getElementById('uploadStickerImageBtn');
    if (uploadButton) uploadButton.addEventListener('click', function () {
        openHostedMediaUploadForInput(document.getElementById('sticker-custom-url'), 'uploadStickerImage', null, function (file) {
            if (SSNStickers.mediaUrl(file.url) && (!file.contentType || /^image\/(png|jpeg|gif|webp|avif)$/i.test(file.contentType))) return true;
            status.textContent = 'Choose a PNG, JPEG, GIF, WebP or AVIF sticker.';
            return false;
        });
    });
    document.getElementById('sticker-custom-add').addEventListener('click', function () {
        if (!ready) return;
        var name = document.getElementById('sticker-custom-name').value.trim();
        var code = document.getElementById('sticker-custom-code').value.trim().toLowerCase();
        var url = SSNStickers.mediaUrl(document.getElementById('sticker-custom-url').value);
        var cost = Number(document.getElementById('sticker-custom-cost').value);
        var id = 'custom-' + code;
        if (!name || !/^[a-z0-9-]{1,32}$/.test(code) || !url || !Number.isSafeInteger(cost) || cost < 1 || cost > 1000000 || config.custom.length >= 12 || config.custom.some(function (r) { return r.id === id; })) {
            status.textContent = 'Use a unique short code, a name, a direct HTTPS image/GIF URL, and a positive whole-number price. Maximum 12 custom stickers.'; return;
        }
        config.custom.push({ id: id, name: name, url: url, cost: cost, motion: 'still' }); render(); save();
        status.textContent = 'Added. Chat command: !sticker ' + id;
    });
})();
