/* Popup controls for platform icons on Main Chat links. */
(function () {
    'use strict';
    const panel = document.getElementById('dock-icon-picker');
    if (!panel) return;
    const icons = window.SSNSourceIcons;
    const el = name => document.getElementById('dock-icon-' + name);
    const field = el('config');
    const select = el('platform');
    const choices = el('choices');
    const status = el('status');
    const requests = new Map();
    const brands = {tiktok:'TikTok', twitch:'Twitch', youtube:'YouTube', youtubeshorts:'YouTube Shorts', kick:'Kick', facebook:'Facebook', instagram:'Instagram', instagramlive:'Instagram Live', zoom_poll:'Zoom poll', obs:'OBS'};
    const label = key => brands[key] || formatSourceLabel(key);
    let lastChoices = '';

    function platforms(config) {
        const pinned = ['tiktok', 'twitch', 'youtube', 'kick', 'facebook', 'instagram'];
        const others = new Set(icons.platforms.concat('zoom_poll', 'external', 'obs', 'ftjmedia', config.only || [], Object.keys(config.sources)));
        for (const key of pinned) others.delete(key);
        return pinned.concat(Array.from(others).sort());
    }

    function setSources(input, keys) {
        const previous = input.value;
        if (input.options.length === keys.length && keys.every((key, i) => input.options[i].value === key)) return;
        input.textContent = '';
        for (const key of keys) input.add(new Option(label(key), key));
        if (keys.includes(previous)) input.value = previous;
    }

    function render() {
        if (!panel.open) return;
        const config = icons.read(field.value);
        const keys = platforms(config);
        setSources(select, keys);
        const key = select.value;
        const entry = config.sources[key] || {};
        const currentStyle = entry.style || 'inherit';
        const globalStyle = config.style || 'original';
        el('style').value = globalStyle;
        el('mode').value = config.only ? 'selected' : 'all';
        el('selection').hidden = !config.only;
        if (config.only) {
            const available = keys.filter(id => !config.only.includes(id));
            setSources(el('add-source'), available);
            el('add').disabled = !available.length;
            const tags = el('tags');
            tags.textContent = '';
            for (const id of config.only) {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = label(id) + ' ×';
                button.setAttribute('aria-label', 'Remove ' + label(id));
                button.onclick = () => edit(state => { state.only = state.only.filter(value => value !== id); });
                tags.appendChild(button);
            }
            if (!config.only.length) tags.textContent = 'No platforms selected';
        }

        const styles = ['inherit'].concat(icons.stylesFor(key));
        if (entry.url) styles.push('upload');
        const signature = JSON.stringify([key, globalStyle, entry.url]);
        if (lastChoices !== signature) {
            choices.textContent = '';
            for (const style of styles) {
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.style = style;
                const img = document.createElement('img');
                img.alt = '';
                img.src = icons.imageURL(key, style === 'inherit' ? globalStyle : style, entry);
                button.append(img, document.createTextNode(icons.labels[style]));
                choices.appendChild(button);
            }
            lastChoices = signature;
        }
        for (const button of choices.children) button.setAttribute('aria-pressed', String(button.dataset.style === currentStyle));
        const size = entry.size || 100;
        el('size').value = size;
        const preview = el('preview');
        preview.src = icons.imageURL(key, entry.style || globalStyle, entry);
        preview.style.width = preview.style.height = (18 * size / 100) + 'px';
        el('reset').disabled = !config.sources[key];
    }

    function edit(change) {
        const config = icons.read(field.value);
        change(config);
        for (const key of Object.keys(config.sources)) {
            if (!Object.keys(config.sources[key]).length) delete config.sources[key];
        }
        if (!Object.keys(config.sources).length) delete config.sources;
        field.value = Object.keys(config).length ? JSON.stringify(config) : '';
        updateSettings(field, true);
        render();
    }

    function changeIcon(key, change) {
        edit(config => {
            const entry = config.sources[key] || {};
            change(entry);
            config.sources[key] = entry;
        });
    }

    choices.addEventListener('click', event => {
        const tile = event.target.closest('button[data-style]');
        if (!tile) return;
        requests.delete(select.value);
        changeIcon(select.value, entry => {
            if (tile.dataset.style === 'inherit') delete entry.style;
            else entry.style = tile.dataset.style;
        });
    });
    panel.addEventListener('toggle', render);
    field.addEventListener('sourceicons-loaded', render);
    select.addEventListener('change', () => { status.textContent = ''; render(); });
    el('style').addEventListener('change', event => edit(config => {
        if (event.target.value === 'original') delete config.style;
        else config.style = event.target.value;
    }));
    el('mode').addEventListener('change', event => edit(config => {
        if (event.target.value === 'selected') config.only = [];
        else delete config.only;
    }));
    el('add').addEventListener('click', () => edit(config => {
        const key = el('add-source').value;
        if (key && config.only && !config.only.includes(key)) config.only.push(key);
    }));
    el('size').addEventListener('change', event => {
        const size = Number(event.target.value);
        if (!event.target.value || !event.target.validity.valid) { render(); return; }
        changeIcon(select.value, entry => {
            if (size === 100) delete entry.size;
            else entry.size = size;
        });
    });
    el('reset').addEventListener('click', () => {
        requests.delete(select.value);
        edit(config => { delete config.sources[select.value]; });
        status.textContent = '';
    });
    el('upload').addEventListener('click', () => {
        const key = select.value;
        const request = {};
        requests.set(key, request);
        status.textContent = '';
        openHostedMediaUploadForInput(document.createElement('input'), 'dockIconUpload-' + key, (value, result) => {
            if (requests.get(key) !== request) return;
            const url = icons.uploadedURL(value);
            const mime = result && (result.contentType || result.content_type);
            const wrongType = mime && !['image/png', 'image/x-png', 'application/octet-stream'].includes(mime.toLowerCase());
            if (!url || (result.filename && !/\.png$/i.test(result.filename)) || wrongType) {
                status.textContent = 'Choose a PNG image for ' + label(key) + '.';
                return;
            }
            const image = new Image();
            image.onload = () => {
                if (requests.get(key) !== request) return;
                requests.delete(key);
                changeIcon(key, entry => { entry.url = url; entry.style = 'upload'; });
                status.textContent = 'Uploaded icon selected for ' + label(key) + '.';
            };
            image.onerror = () => {
                if (requests.get(key) === request) status.textContent = 'Could not load the uploaded image for ' + label(key) + '.';
            };
            image.src = url;
        });
    });
})();
