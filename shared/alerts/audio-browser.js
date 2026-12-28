(function () {
    'use strict';
    var params = new URLSearchParams(location.search);
    var token = params.get('picker');
    var embedded = !!token && parent !== window;
    var board = embedded && params.has('board');
    var themes = window.SSNAudioThemes || {};
    var themePicker = embedded && params.has('alertThemes');
    var events = { follow: 'Follow', subscription: 'Subscription', donation: 'Donation', bits: 'Bits / cheer', raid: 'Raid', auction: 'Auction win', hype: 'Hype train', like: 'Like', purchase: 'Purchase', raidonly: 'Incoming raid', newsub: 'New subscriber', resub: 'Returning member', giftsub: 'Gifted subscription', superchat: 'Super Chat', supersticker: 'Super Sticker', paidgift: 'Paid gift' };
    var multiple = embedded && params.get('multiple') === '1';
    if (embedded && !themePicker) {
        document.body.classList.add('embedded');
        document.querySelector('h1').textContent = 'Choose a sound';
    }
    var filterToggle = document.getElementById('filter-toggle');
    function paintFilters() {
        var open = filterToggle.getAttribute('aria-expanded') === 'true';
        var count = ['event', 'language', 'style', 'duration'].filter(value).length;
        filterToggle.textContent = (open ? 'Fewer filters' : 'More filters') + (count ? ' (' + count + ')' : '');
    }
    filterToggle.addEventListener('click', function () {
        var open = filterToggle.getAttribute('aria-expanded') !== 'true';
        filterToggle.setAttribute('aria-expanded', String(open));
        paintFilters();
    });
    var choices = [];
    var sounds = window.SSNAudioCatalog || [];
    var tracks = !embedded && window.SSNSound && window.SSNSound.soundtracks || [];
    // Only the previews belong in the library. The full sets are local media downloads.
    var release = 'https://github.com/steveseguin/social_stream/releases/download/music-long-play/';
    function mix(name, use, time, size, art, description, tags, download) {
        var file = name.replace(/ /g, '-');
        var id = 'dj-preview-' + file.toLowerCase();
        return {
            id:id, name:name, category:'DJ mixes', art:art, description:description,
            tags:['dj sets', 'instrumental', use, tags, download ? '' : 'long play'],
            url:'./audio/catalog/' + id + '.mp3', duration:45,
            mix:{ url:release + (download || file + '.mp3'), use:use, time:time, size:size }
        };
    }
    var mixes = tracks.length ? [
        mix('Margin Notes', 'Study', '3h 20m', 481, 11, 'Piano, harp and soft jazz beats that settle into a quiet finish.', 'lofi lo-fi relaxing acoustic chill focus'),
        mix('Working Light', 'Work', '3h 19m', 478, 21, 'A steady pulse through downtempo, dub and deep house.', 'focus coding background productivity'),
        mix('Friday Upstairs', 'Friday night', '3h 31m', 505, 14, 'Afro house and disco build into progressive house and melodic techno.', 'dance party club edm'),
        mix('Night Run', 'Gaming', '3h 18m', 476, 30, 'Garage and breakbeats pick up speed into liquid drum and bass.', 'dnb drum & bass night drive'),
        mix('Night Shift', 'Warm-up', '57m', 137, 22, 'Deep house and Afro house give way to melodic techno and liquid drum and bass.', 'dnb drum & bass club progressive house dance party pre-stream', 'Night-Shift-Live-Mix.mp3')
    ] : [];
    var collectionSelect = document.getElementById('collection');
    var musicUse = document.getElementById('music-use');
    var timeline = document.getElementById('timeline');
    var seek = document.getElementById('seek');
    var selected = params.get('selected') || '';
    try { var storedChoices = JSON.parse(params.get('choices')); if (Array.isArray(storedChoices)) choices = sounds.filter(function (s) { return storedChoices.indexOf(s.url) !== -1; }).slice(0, 20).map(function (s) { return s.id; }); } catch (_) {}
    var favorites = readList('ssn-audio-favorites');
    var recent = readList('ssn-audio-recent');
    var limit = 36, active = null, activeId = '', serial = 0;
    var fields = ['search', 'collection', 'category', 'event', 'language', 'style', 'duration'];
    var languages = { en: 'English', es: 'Español', 'pt-BR': 'Português (Brasil)' };
    var styles = { friendly: 'Friendly', upbeat: 'Upbeat', playful: 'Playful', broadcast: 'Broadcast', cozy: 'Cozy', arcade: 'Arcade', sarcastic: 'Sarcastic', british: 'British' };
    var volume = document.getElementById('preview-volume');
    var theme = params.get('theme');
    if (theme === 'light' || (!theme && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches)) document.documentElement.classList.add('light');
    var initialVolume = Number(params.get('volume'));
    if (params.has('volume') && Number.isFinite(initialVolume)) volume.value = Math.round(Math.max(0, Math.min(1, initialVolume)) * 100);
    document.getElementById('volume-label').textContent = volume.value + '%';
    function readList(key) { try { var value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value.filter(function (id) { return typeof id === 'string'; }).slice(0, 500) : []; } catch (_) { return []; } }
    function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} }
    function send(type, id) { if (embedded) parent.postMessage({ type: type, token: token, id: id }, location.origin === 'null' ? '*' : location.origin); }
    function make(tag, text, className) { var el = document.createElement(tag); if (text) el.textContent = text; if (className) el.className = className; return el; }
    function button(text, label, fn, className) { var el = make('button', text, className); el.type = 'button'; el.setAttribute('aria-label', label); el.addEventListener('click', fn); return el; }
    function soundArt(sound) {
        var art = make('div', '', 'sound-art');
        art.setAttribute('aria-hidden', 'true');
        var tile = sound.art || 0;
        if (tile >= 9) {
            art.classList.add('effects');
            tile -= 9;
            art.style.backgroundPosition = (tile % 4 * 100 / 3) + '% ' + (Math.floor(tile / 4) * 100 / 11) + '%';
        } else {
            art.style.backgroundPosition = (tile % 3 * 50) + '% ' + (Math.floor(tile / 3) * 50) + '%';
        }
        return art;
    }
    function soundLabel(sound) {
        var label = sound.text || sound.name;
        return sound.language && sound.group !== 'Speech' ? label + ' (' + sound.group + ')' : label;
    }
    function listenButton(sound) {
        var name = soundLabel(sound);
        var listen = button('Listen', 'Preview ' + name, function () { preview(sound); });
        listen.setAttribute('data-preview', sound.id);
        listen.setAttribute('data-name', name);
        return listen;
    }
    function value(id) { return document.getElementById(id).value; }
    function paintChoices() { var use = document.getElementById('use-choices'); use.hidden = !multiple; use.disabled = choices.length < 2; use.textContent = 'Use random set (' + choices.length + ')'; }
    function status(text) { document.getElementById('play-status').textContent = text; }
    function paintPlayback() {
        document.querySelectorAll('[data-preview]').forEach(function (el) {
            var playing = el.getAttribute('data-preview') === activeId;
            el.textContent = playing ? 'Stop' : (el.dataset.previewLabel || 'Listen');
            el.setAttribute('aria-label', (playing ? 'Stop preview of ' : 'Preview ') + el.getAttribute('data-name'));
            el.setAttribute('aria-pressed', String(playing));
            el.closest('.sound-card').classList.toggle('is-playing', playing);
        });
        document.getElementById('stop').disabled = !active;
        document.body.classList.toggle('previewing', !!active);
        if (themePicker) paintThemeActions();
    }
    function clock(seconds) { return Math.floor(seconds / 60) + ':' + ('0' + Math.floor(seconds % 60)).slice(-2); }
    function showPosition(sound) {
        // Some servers don't support byte ranges, so the browser initially estimates Ogg duration.
        seek.max = Math.abs(active.duration - sound.duration) < 1 ? active.duration : sound.duration;
        seek.value = active.currentTime;
        var time = clock(active.currentTime) + ' / ' + clock(sound.duration);
        document.getElementById('track-time').textContent = time;
        seek.setAttribute('aria-valuetext', time);
        timeline.hidden = false;
    }
    seek.addEventListener('input', function () { if (active) active.currentTime = Number(seek.value); });
    function stop() {
        serial++;
        timeline.hidden = true;
        document.body.classList.remove('playing-track');
        if (previewList) {
            previewList.dispose();
            previewList = null;
            playList.textContent = 'Preview playlist';
        } else if (active) { active.ontimeupdate = null; active.pause(); active.removeAttribute('src'); active.load(); }
        active = null; activeId = ''; paintPlayback();
    }
    function preview(sound, next) {
        var wasPlaying = activeId === sound.id;
        stop();
        if (wasPlaying) { status('Preview stopped.'); return; }
        var current = serial;
        var player = new Audio(new URL(window.SSNHostedSoundPackURL(sound.url), location.href).href);
        active = player; activeId = sound.id; player.volume = Number(volume.value) / 100;
        document.getElementById('playing').textContent = soundLabel(sound);
        status('Loading preview…'); paintPlayback();
        player.onended = function () {
            if (current !== serial) return;
            stop();
            if (next && next.length) preview(next.shift(), next);
            else status('Preview finished.');
        };
        function failed() { if (current === serial) { stop(); status('Could not load this sound. Try again.'); } }
        if (!sound.loop) player.onerror = failed;
        var playing = sound.loop ? window.SSNSound.playAudio(player) : player.play();
        playing.then(function () {
            if (current !== serial) return;
            if (sound.loop || sound.mix) {
                document.body.classList.add('playing-track');
                player.onerror = failed;
                player.ontimeupdate = function () { if (current === serial) showPosition(sound); };
                showPosition(sound);
            }
            status(board ? 'Playing on this device.' : 'Playing locally. Your stream is unchanged.');
        }).catch(function (error) {
            if (error.name === 'NotSupportedError') return failed();
            if (current === serial) { stop(); status('Could not play. Check browser audio permissions.'); }
        });
    }
    function use(sound) {
        stop(); recent = [sound.id].concat(recent.filter(function (id) { return id !== sound.id; })).slice(0, 30); save('ssn-audio-recent', recent);
        if (embedded) { send('ssn-audio-select', sound.id); return; }
        var url = new URL(window.SSNHostedSoundPackURL(sound.url), location.href).href;
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { status('Sound URL copied. Paste it into an audio URL field.'); }, function () { showURL(url); });
        else showURL(url);
    }
    function showURL(url) { window.prompt('Copy this sound URL', url); }
    var playlistButton = document.getElementById('show-playlist');
    var playlistPanel = document.getElementById('playlist');
    var previewList, queue = [];
    var playList = document.getElementById('play-list');
    var copyList = document.getElementById('copy-list');
    function options() {
        return { ssnmusicvol:Number(volume.value), shuffle:document.getElementById('shuffle').checked,
            fade:Number(value('fade')), duck:document.getElementById('duck').checked };
    }
    function queueChanged() {
        if (previewList) stop();
        save('ssn-music-playlist', queue);
        paintQueue();
        status(queue.length ? queue.length + (queue.length === 1 ? ' track' : ' tracks') + ' in your playlist.' : 'Playlist empty.');
    }
    function paintQueue() {
        playlistButton.textContent = 'Playlist (' + queue.length + ')';
        copyList.disabled = playList.disabled = !queue.length;
        document.getElementById('empty-playlist').hidden = !!queue.length;
        var list = document.getElementById('queue');
        list.innerHTML = '';
        queue.forEach(function (id, i) {
            var track = tracks.find(function (s) { return s.id === id; });
            var row = make('li');
            row.appendChild(make('span',(i+1) + '. ' + track.name));
            function action(icon, label, delta) {
                var control = button(icon,label + ' ' + track.name,function () {
                    queue.splice(i,1);
                    if (delta) queue.splice(i + delta,0,id);
                    queueChanged();
                    var next = list.children[delta ? i+delta : Math.min(i,queue.length-1)];
                    if (next) next.querySelector('button:not([disabled])').focus();
                    else playlistButton.focus();
                });
                control.title = label;
                control.disabled = i + delta < 0 || i + delta >= queue.length;
                row.appendChild(control);
            }
            action('\u2191','Move up',-1);
            action('\u2193','Move down',1);
            action('\u00d7','Remove',0);
            list.appendChild(row);
        });
        document.querySelectorAll('[data-queue]').forEach(function (el) {
            var inList = queue.indexOf(el.dataset.queue) >= 0;
            el.textContent = inList ? '\u2713' : '+';
            el.title = (inList ? 'Remove from playlist' : 'Add to playlist');
            el.setAttribute('aria-label',el.title + ' - ' + el.dataset.name);
            el.setAttribute('aria-pressed',String(inList));
        });
    }
    if (tracks.length) {
        queue = readList('ssn-music-playlist').filter(function (id,i,list) {
            return list.indexOf(id) === i && tracks.some(function (track) { return track.id === id; });
        });
        var preferences = readList('ssn-playlist-options');
        if (['0','2','5','10'].indexOf(preferences[0]) !== -1) document.getElementById('fade').value = preferences[0];
        document.getElementById('shuffle').checked = preferences[1] === 'shuffle';
        document.getElementById('duck').checked = preferences[2] === 'duck';
        playlistButton.onclick = function () {
            var visible = !playlistPanel.hidden && playlistPanel.getBoundingClientRect().bottom > 0;
            playlistPanel.hidden = visible;
            playlistButton.setAttribute('aria-expanded',String(!visible));
            if (!visible) {
                playlistPanel.scrollIntoView({block:'start'});
                document.getElementById('fade').focus({preventScroll:true});
            }
        };
        playlistPanel.onchange = function () {
            if (previewList) { stop(); status('Preview stopped. Play to hear the new settings.'); }
            save('ssn-playlist-options',[value('fade'),document.getElementById('shuffle').checked ? 'shuffle' : 'order',
                document.getElementById('duck').checked ? 'duck' : 'full']);
        };
        playList.onclick = function () {
            if (previewList && queue.length > 1) { previewList.next(); return; }
            var playing = previewList;
            stop();
            if (playing) { status('Preview stopped.'); return; }
            previewList = window.SSNSound.playlist(queue,options(),function (track,audio) {
                active = audio; activeId = track.id;
                document.getElementById('playing').textContent = track.name;
                document.body.classList.add('playing-track');
                audio.ontimeupdate = function () { if (active === audio) showPosition(track); };
                showPosition(track);
                paintPlayback();
                status('Playing your playlist locally.');
                playList.textContent = queue.length > 1 ? 'Next track' : 'Stop playlist';
            },function () { stop(); status('Could not play the playlist. Check browser audio permissions.'); });
        };
        copyList.onclick = function () {
            var url = new URL(window.SSNSound.audioLink({},{})), settings = options();
            url.searchParams.set('ssnplaylist',queue.join(','));
            url.searchParams.set('ssnmusicvol',settings.ssnmusicvol);
            if (queue.length > 1 && settings.fade) url.searchParams.set('ssnfade',settings.fade);
            if (queue.length > 1 && settings.shuffle) url.searchParams.set('ssnshuffle','1');
            if (settings.duck) url.searchParams.set('ssnduck','app');
            if (!navigator.clipboard || !navigator.clipboard.writeText) return showURL(url.href);
            navigator.clipboard.writeText(url.href).then(function () {
                status('Playlist copied. Paste into an OBS Browser Source.');
            },function () { showURL(url.href); });
        };
    }
    function render() {
        paintFilters();
        var matches = window.SSNAudioSearch(value('search'));
        var collection = value('collection'), category = value('category'), language = value('language'), style = value('style'), event = value('event'), duration = Number(value('duration'));
        var dj = collection === 'dj-mixes';
        var music = collection === 'music' || dj;
        var pool = dj ? mixes : music ? tracks : sounds;
        if (tracks.length && (music !== document.body.classList.contains('browsing-music') || dj !== document.body.classList.contains('browsing-mixes'))) {
            playlistButton.hidden = !music || dj;
            if (playlistButton.hidden) {
                if (previewList) stop();
                playlistPanel.hidden = true;
                playlistButton.setAttribute('aria-expanded','false');
            }
            if (!active) {
                document.getElementById('playing').textContent = 'Listen before you choose';
                status('Only you hear this preview.');
            }
            document.body.classList.toggle('browsing-music', music);
            document.body.classList.toggle('browsing-mixes', dj);
            document.getElementById('intro').hidden = music;
            document.getElementById('music-intro').hidden = !music || dj;
            document.getElementById('mix-intro').hidden = !dj;
            document.querySelector('h1').textContent = dj ? 'DJ mixes' : music ? 'Music and ambience' : 'Find your sound.';
            document.querySelector('.search-label').firstChild.textContent = dj ? 'Search mixes' : music ? 'Search music' : 'Search sounds or phrases';
            document.getElementById('search').placeholder = dj ? 'Try study, house or gaming' : music ? 'Try piano, starting soon, or lo-fi' : originalPlaceholder;
            musicUse.parentNode.hidden = !music || dj;
            ['category', 'event', 'language', 'style', 'duration'].forEach(function (id) { document.getElementById(id).parentNode.hidden = music; });
        }
        var set = collection.indexOf('theme:') === 0 && themes[collection.slice(6)];
        var roles = new Map();
        if (set) Object.keys(set).forEach(function (role) { roles.set(set[role], role); });
        var recommendFor = event || params.get('recommendFor');
        function isRecommended(sound) {
            return !!sound.recommended && (!recommendFor || (sound.tags || []).indexOf(recommendFor) !== -1);
        }
        var filtered = pool.filter(function (sound) {
            if (music) return (dj || !musicUse.value || sound.category === musicUse.value) && matches(sound);
            if ((sound.loop || sound.mix) && language) return false;
            if (collection === 'recommended' && !isRecommended(sound)) return false;
            if (collection === 'favorites' && favorites.indexOf(sound.id) === -1) return false;
            if (collection === 'recent' && recent.indexOf(sound.id) === -1) return false;
            if (collection === 'new' && !sound.isNew) return false;
            if (set && !roles.has(sound.id)) return false;
            if (collection.indexOf('pack:') === 0 && collection !== 'pack:' + sound.group) return false;
            if (category && sound.category !== category) return false;
            if (language && (sound.language || 'none') !== language) return false;
            if (style && sound.style !== style) return false;
            if (event && (set && events[event] ? roles.get(sound.id) !== event : (sound.tags || []).indexOf(event) === -1)) return false;
            if (duration && sound.duration > duration) return false;
            return matches(sound);
        });
        if (set) {
            var order = Array.from(roles.keys());
            filtered.sort(function (a, b) { return order.indexOf(a.id) - order.indexOf(b.id); });
        }
        if (!collection) filtered.sort(function (a, b) { return Number(isRecommended(b)) - Number(isRecommended(a)); });
        if (collection === 'new') filtered.sort(function (a, b) {
            return Number(b.url.indexOf('./audio/stream/') === 0) - Number(a.url.indexOf('./audio/stream/') === 0);
        });
        if (collection === 'recent') filtered.sort(function (a, b) { return recent.indexOf(a.id) - recent.indexOf(b.id); });
        var grid = document.getElementById('sounds'); grid.textContent = '';
        filtered.slice(0, limit).forEach(function (sound) {
            var card = make('article', '', 'sound-card');
            if (selected === sound.url) { card.classList.add('is-selected'); card.setAttribute('aria-current', 'true'); }
            var top = make('div', '', 'card-top'), art = soundArt(sound);
            var title = make('div'); title.appendChild(make('h2', sound.text || sound.name));
            var durationLabel = sound.loop ? clock(sound.duration) + (sound.bpm ? ' · ' + sound.bpm + ' BPM' : '') : sound.duration ? sound.duration.toFixed(sound.duration < 0.1 ? 2 : 1) + 's' : '';
            var delivery = styles[sound.style];
            if (sound.category === 'Voice + effects') delivery += ' + FX';
            var meta = sound.mix ? [sound.mix.time, sound.mix.use] : [durationLabel, events[roles.get(sound.id)] || languages[sound.language] || sound.category, delivery];
            if (selected === sound.url) meta.unshift('Current');
            title.appendChild(make('p', meta.filter(Boolean).join(' · '), 'sound-meta'));
            top.appendChild(art); top.appendChild(title); card.appendChild(top);
            if (!set) {
                var description = sound.description || sound.group;
                if (sound.language) description = (sound.text === sound.name ? '' : sound.name + ' · ') + 'AI-generated voice';
                card.appendChild(make('p', description, 'sound-description'));
            }
            var controls = make('div', '', 'card-actions');
            var listen = listenButton(sound);
            controls.appendChild(listen);
            if (sound.mix) {
                listen.dataset.previewLabel = 'Preview ' + sound.duration + 's';
                var full = make('a', '↓ ' + sound.mix.size + ' MB', 'save-track use-sound mix-download');
                full.href = sound.mix.url;
                full.title = 'Download ' + sound.name + ' (MP3, ' + sound.mix.size + ' MB)';
                full.setAttribute('aria-label', full.title);
                controls.appendChild(full);
            } else {
                controls.appendChild(button(board ? 'Add to board' : embedded ? 'Use sound' : 'Copy URL', (board ? 'Add to board: ' : embedded ? 'Use ' : 'Copy URL for ') + soundLabel(sound), function () { use(sound); }, 'use-sound'));
            }
            if (sound.loop) {
                var loopActions = make('div','','loop-actions');
                loopActions.appendChild(button('Copy OBS link', 'Copy OBS Browser Source link for ' + sound.name, function () {
                    var config = {}, profile = {}, key = 'ssn' + sound.loop;
                    profile[sound.loop] = sound.track;
                    config[key] = true;
                    config[key + 'vol'] = Number(volume.value);
                    var url = window.SSNSound.audioLink(profile, config);
                    if (!navigator.clipboard || !navigator.clipboard.writeText) { showURL(url); return; }
                    navigator.clipboard.writeText(url).then(function () {
                        status('Loop link copied. Paste into an OBS Browser Source.');
                    }, function () { showURL(url); });
                }, 'use-sound'));
                var addTrack = button('+','Add to playlist',function () {
                    var at = queue.indexOf(sound.id);
                    if (at === -1) queue.push(sound.id);
                    else queue.splice(at,1);
                    queueChanged();
                });
                addTrack.dataset.queue = sound.id;
                addTrack.dataset.name = sound.name;
                loopActions.appendChild(addTrack);
                card.appendChild(loopActions);
                var download = make('a', '↓', 'save-track');
                download.href = sound.url;
                download.download = sound.name + '.ogg';
                if (download.origin !== location.origin) {
                    download.target = '_blank';
                    download.rel = 'noopener';
                }
                download.title = 'Download ' + sound.name + ' (OGG loop)';
                download.setAttribute('aria-label', download.title);
                controls.appendChild(download);
            }
            if (multiple) {
                var add = button(choices.indexOf(sound.id) === -1 ? '+' : '✓', 'Include in random set: ' + soundLabel(sound), function () {
                    var at = choices.indexOf(sound.id);
                    if (at === -1) { if (choices.length >= 20) { status('Choose up to 20 sounds for a random set.'); return; } choices.push(sound.id); } else choices.splice(at, 1);
                    add.textContent = at === -1 ? '✓' : '+'; add.setAttribute('aria-pressed', String(at === -1)); paintChoices();
                });
                add.className = 'random-choice';
                add.title = 'Include in random set';
                add.setAttribute('aria-pressed', String(choices.indexOf(sound.id) !== -1)); controls.appendChild(add);
            }
            var fav = button(favorites.indexOf(sound.id) !== -1 ? '★' : '☆', 'Favorite ' + soundLabel(sound), function () {
                var at = favorites.indexOf(sound.id); if (at === -1) favorites.push(sound.id); else favorites.splice(at, 1);
                save('ssn-audio-favorites', favorites); fav.textContent = at === -1 ? '★' : '☆'; fav.setAttribute('aria-pressed', String(at === -1));
                if (collection === 'favorites') { render(); document.getElementById('collection').focus(); }
            }, 'favorite'); fav.setAttribute('aria-pressed', String(favorites.indexOf(sound.id) !== -1)); controls.appendChild(fav);
            fav.title = 'Favorite';
            card.appendChild(controls); grid.appendChild(card);
        });
        var count = filtered.length === pool.length ? String(pool.length) : filtered.length + ' of ' + pool.length;
        document.getElementById('count').textContent = count + (dj ? ' mixes' : music ? ' tracks' : ' sounds') + (filtered.length > limit ? ' · showing ' + limit : '');
        document.getElementById('empty').hidden = !!filtered.length;
        document.getElementById('more').hidden = filtered.length <= limit;
        if (music && !dj) paintQueue();
        paintPlayback();
    }
    function selectedRoles() {
        return Array.from(document.querySelectorAll('#theme-sounds input:checked'), function (box) { return box.value; });
    }
    function paintThemeActions() {
        var count = selectedRoles().length;
        var apply = document.getElementById('apply-theme'), play = document.getElementById('preview-theme');
        apply.disabled = !count;
        apply.textContent = 'Apply ' + count + (count === 1 ? ' sound' : ' sounds');
        play.disabled = !count && !active;
        play.textContent = active ? 'Stop preview' : 'Preview selected';
    }
    function setupThemePicker() {
        var existing = (params.get('alertThemes') || '').split(',');
        // Don't silently override a custom category with a more specific voice.
        var parents = { raidonly:'raid', newsub:'subscription', resub:'subscription', giftsub:'subscription',
            paidgift:'donation', superchat:'donation', supersticker:'donation' };
        Object.keys(parents).forEach(function (key) {
            if (existing.indexOf(parents[key]) !== -1 && existing.indexOf(key) === -1) existing.push(key);
        });
        var checked = new Set(Object.keys(events).filter(function (role) { return role !== 'like' && existing.indexOf(role) === -1; }));
        var select = document.getElementById('sound-theme'), list = document.getElementById('theme-sounds');
        var apply = document.getElementById('apply-theme');
        document.body.classList.add('theme-picker');
        document.querySelector('h1').textContent = 'Alert sounds';
        document.getElementById('intro').textContent = 'Only checked sounds change. Applying turns on alert sounds.';
        document.getElementById('theme-picker').hidden = false;
        apply.hidden = false;
        var clips = new Map(sounds.map(function (sound) { return [sound.id, sound]; }));
        function showTheme() {
            stop();
            document.getElementById('playing').textContent = 'Listen before you choose';
            status('Only you hear this preview.');
            list.textContent = '';
            var set = themes[select.value];
            Object.keys(set).forEach(function (role) {
                var sound = clips.get(set[role]);
                var row = make('div', '', 'sound-card'), label = make('label'), box = make('input');
                box.type = 'checkbox'; box.value = role; box.checked = checked.has(role);
                var title = make('span');
                var name = existing.indexOf(role) === -1 ? events[role] : 'Replace ' + events[role].toLowerCase();
                title.appendChild(make('strong', name));
                title.appendChild(make('span', sound.text || sound.name, 'sound-meta'));
                box.addEventListener('change', function () {
                    if (box.checked) checked.add(role); else checked.delete(role);
                    if (active) { stop(); status('Preview stopped.'); }
                    paintThemeActions();
                });
                label.appendChild(box);
                label.appendChild(soundArt(sound));
                label.appendChild(title);
                row.appendChild(label);
                row.appendChild(listenButton(sound));
                list.appendChild(row);
            });
            paintPlayback();
        }
        select.addEventListener('change', showTheme);
        document.getElementById('preview-theme').addEventListener('click', function () {
            if (active) { stop(); status('Preview stopped.'); return; }
            var queue = selectedRoles().map(function (role) { return clips.get(themes[select.value][role]); });
            if (queue.length) preview(queue.shift(), queue);
        });
        apply.addEventListener('click', function () {
            stop();
            parent.postMessage({ type: 'ssn-audio-theme', token: token, id: select.value, roles: selectedRoles() }, location.origin === 'null' ? '*' : location.origin);
        });
        showTheme();
        select.focus();
    }
    var originalPlaceholder = document.getElementById('search').placeholder;
    if (tracks.length) {
        // Find either half of a mix by the name shown in Listening scenes.
        var rooms = {
          afterhours: 'Spin cycle (Lo-fi beats)', sundial: 'Lemon terrace (Bossa nova)', redline: 'Redline (Synthwave)',
          hearth: 'First snow (Acoustic folk)', jelly: 'Jellyfish lullaby (Dream pop)', wavelength: 'Island sound (Dub)',
          express: 'Coast express (City pop)', bluehour: 'Blue hour (Jazz)', fieldwork: 'Daisy chain (Indie folk)',
          zenith: 'Rings of dawn (Space ambient)', fern: 'Rain garden (Piano)', cosmos: 'Painted desert (Post-rock)',
          tokyo: 'Extra credit (Chiptune)', paper: 'Between chapters (Classical)', mango: 'Side B (R&B)',
          alpine: 'First lift (Melodic house)', koi: 'Lotus lantern (Meditation)', vinyl: 'Water tower (Hip-hop)',
          tide: 'Moon tide (Sleep)', solstice: 'Polar lights (Orchestral)', maple: 'Maple tea (Acoustic guitar)',
          sketch: 'Paris in pencil (Chamber pop)', workshop: 'First take (Future soul)', gym: 'Morning miles (Dance)',
          novel: 'The herbarium (Chamber folk)', feed: 'One more post (Chillhop)', sleeper: 'Night train (Sleep)',
          fireside: 'Ember blanket (Soft piano)'
        };
        var sources = {
          'music-open':['Starting soon / BRB / ending'], 'music-stages':['8-bit backgrounds'], 'music-cabinet':['Musical chairs'],
          'music-frost':['Winter village strip'], 'music-sunroom':['Seasonal island'], 'ambience-projector':['The Starlight Projectionist'],
          'ambience-glasshouse':['The Rainhouse Botanist'], 'ambience-rail':['Pixel Crossing'], 'ambience-festival':['Disco ball'],
          'music-nightline':['Pixel Crossing'], 'music-marigold':['Disco ball'], 'music-windows':['The Rainhouse Botanist']
        };
        Object.keys(rooms).forEach(function (id) {
          var profile = window.SSNSound.scene('listening', { scene:id });
          ['music', 'ambience'].forEach(function (kind) {
            var key = kind + '-' + profile[kind];
            if (!sources[key]) sources[key] = [];
            sources[key].push(rooms[id]);
          });
        });
        tracks.forEach(function (track) {
          if (!sources[track.id]) return;
          track.tags = track.tags.concat(sources[track.id]);
          track.description = sources[track.id].slice(0, 2).join(' · ');
        });
        var intro = document.getElementById('intro');
        intro.textContent = 'Sound effects, voices, ';
        var link = make('a', 'music and ambience');
        link.href = '#music';
        intro.appendChild(link);
        intro.appendChild(document.createTextNode(' and '));
        var djLink = make('a', 'DJ mixes');
        djLink.href = '#dj-mixes';
        intro.appendChild(djLink);
        intro.appendChild(document.createTextNode('.'));
        collectionSelect.add(new Option('Music and ambience', 'music'), 1);
        collectionSelect.add(new Option('DJ mixes', 'dj-mixes'), 2);
        Array.from(new Set(tracks.map(function (sound) { return sound.category; }))).forEach(function (category) {
            musicUse.add(new Option(category, category));
        });
        fields.push('music-use');
        sounds = sounds.concat(tracks, mixes);
        if (musicCollection(location.hash.slice(1))) collectionSelect.value = location.hash.slice(1);
        window.addEventListener('hashchange', function () {
            if (musicCollection(location.hash.slice(1))) collectionSelect.value = location.hash.slice(1);
            else if (musicCollection(collectionSelect.value)) collectionSelect.value = '';
            render();
        });
    }
    var themeGroup = make('optgroup');
    themeGroup.label = 'Alert themes';
    Object.keys(themes).forEach(function (name) {
        themeGroup.appendChild(new Option(name, 'theme:' + name));
        document.getElementById('sound-theme').appendChild(new Option(name, name));
    });
    if (themeGroup.childElementCount) document.getElementById('collection').appendChild(themeGroup);
    Array.from(new Set(sounds.map(function (s) { return s.category; }))).sort().forEach(function (category) { var opt = make('option', category); opt.value = category; document.getElementById('category').appendChild(opt); });
    var packs = make('optgroup');
    packs.label = 'Sound packs';
    var packNames = new Set();
    sounds.forEach(function (sound) {
        if (sound.group && sound.group !== sound.category) packNames.add(sound.group);
    });
    Array.from(packNames).sort().forEach(function (pack) {
        var option = make('option', pack + (themes[pack] ? ' (pack)' : ''));
        option.value = 'pack:' + pack;
        packs.appendChild(option);
    });
    if (packs.childElementCount) document.getElementById('collection').appendChild(packs);
    function musicCollection(name) { return name === 'music' || name === 'dj-mixes'; }
    function filterChanged() {
        if (tracks.length && (musicCollection(collectionSelect.value) || musicCollection(location.hash.slice(1)))) {
            var hash = musicCollection(collectionSelect.value) ? '#' + collectionSelect.value : '';
            if (hash !== location.hash) history.replaceState(null, '', location.href.split('#')[0] + hash);
        }
        limit = 36;
        render();
    }
    fields.forEach(function (id) { document.getElementById(id).addEventListener(id === 'search' ? 'input' : 'change', filterChanged); });
    document.getElementById('reset').addEventListener('click', function () { fields.forEach(function (id) { document.getElementById(id).value = ''; }); filterChanged(); document.getElementById('search').focus(); });
    document.getElementById('more').addEventListener('click', function () { limit += 36; render(); });
    document.getElementById('stop').addEventListener('click', function () { stop(); status('Preview stopped.'); });
    document.getElementById('use-choices').addEventListener('click', function () { if (choices.length < 2) return; stop(); parent.postMessage({ type: 'ssn-audio-choices', token: token, ids: choices }, location.origin === 'null' ? '*' : location.origin); });
    volume.addEventListener('input', function () { document.getElementById('volume-label').textContent = volume.value + '%'; if (previewList) previewList.volume(Number(volume.value) / 100); else if (active) active.volume = Number(volume.value) / 100; });
    document.getElementById('close-browser').hidden = !embedded;
    document.getElementById('random-help').hidden = !multiple;
    document.getElementById('close-browser').addEventListener('click', function () { stop(); send('ssn-audio-close'); });
    if (embedded) document.querySelector('.brand').removeAttribute('href');
    document.addEventListener('keydown', function (event) {
        if (!embedded) return;
        if (event.key === 'Escape') { stop(); send(board ? 'ssn-stop-board' : 'ssn-audio-close'); }
        if (board) return;
        if (event.key === 'Tab') {
            var controls = Array.from(document.querySelectorAll('button:not([disabled]),input,select,a[href]')).filter(function (el) { return !el.hidden && el.offsetParent !== null; });
            var first = controls[0], last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    if (themePicker) setupThemePicker();
    else {
        render();
        paintChoices();
        if (embedded) document.getElementById('search').focus();
    }
    if (board) {
        document.body.classList.add('board-picker');
        volume.parentElement.hidden = true;
        document.getElementById('close-browser').textContent = 'Back';
        status('Previews play on this device.');
        window.addEventListener('message', function (event) {
            if (event.source !== parent || event.origin !== location.origin || !event.data || event.data.token !== token) return;
            if (event.data.type === 'ssn-stop-preview') { stop(); status('Preview stopped.'); }
            if (event.data.type === 'ssn-preview-volume') {
                volume.value = event.data.volume;
                volume.dispatchEvent(new Event('input'));
            }
        });
    }
    if (embedded) send('ssn-audio-ready');
})();
