(function() {
    'use strict';
    window.startManagedGiveaway = function() {
        document.body.classList.add('managed-giveaway');
        document.body.setAttribute('data-backdrop',urlParams.get('backdrop') === 'panel' ? 'panel' : 'transparent');
        var giveawayId = urlParams.get('giveaway') || 'default';
        var mode = urlParams.get('presentation') || 'card';
        if (['card', 'reel', 'wheel'].indexOf(mode) === -1) mode = 'card';
        document.body.setAttribute('data-presentation', mode);
        settings.theme = urlParams.get('theme') || 'midnight';
        if (!GIVEAWAY_THEMES[settings.theme]) settings.theme = 'midnight';
        document.body.setAttribute('data-theme', settings.theme);
        wheel.setTheme(resolveTheme(settings.theme));
        var stage = document.createElement('section');
        stage.className = 'giveaway-stage';
        if (window.applyChatOverlayFont) applyChatOverlayFont(urlParams.get('fontfamily'), stage);
        var fontSize = parseInt(urlParams.get('fontsize'), 10);
        if (fontSize >= 8 && fontSize <= 100) stage.style.fontSize = fontSize + 'px';
        stage.setAttribute('aria-live', 'polite');
        var title = document.createElement('h1');
        title.textContent = urlParams.get('title') || 'Giveaway';
        var stateLabel = document.createElement('p');
        stateLabel.textContent = 'Waiting for giveaway';
        var result = document.createElement('div');
        result.className = 'giveaway-result';
        result.textContent = 'Good luck!';
        var count = document.createElement('p');
        var countdown = document.createElement('p'), endsAt = null;
        countdown.setAttribute('aria-live', 'off');
        countdown.hidden = true;
        stage.appendChild(title); stage.appendChild(stateLabel); stage.appendChild(result); stage.appendChild(count); stage.appendChild(countdown);
        function updateCountdown() {
            countdown.hidden = !endsAt;
            if (endsAt) countdown.textContent = 'Draw in ' + Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) + 's';
        }
        var countdownTimer = setInterval(updateCountdown, 1000);
        window.addEventListener('beforeunload', function() { clearInterval(countdownTimer); });
        document.querySelector('.col-left').insertBefore(stage, document.querySelector('.col-left').firstChild);
        function fitWheel() {
            if (mode !== 'wheel') return;
            var card = document.querySelector('.col-left > .card');
            var cardStyle = getComputedStyle(card);
            var available = window.innerHeight - card.getBoundingClientRect().top -
                parseFloat(cardStyle.paddingTop) - parseFloat(cardStyle.paddingBottom) -
                parseFloat(cardStyle.marginBottom) - parseFloat(getComputedStyle(document.body).paddingBottom) - 4;
            var size = Math.max(0, Math.min(460, card.clientWidth -
                parseFloat(cardStyle.paddingLeft) - parseFloat(cardStyle.paddingRight), available));
            wheelBox.style.width = size + 'px';
            wheelBox.style.height = size + 'px';
            if (syncCanvasSize()) wheel.rebuildNow();
        }
        window.addEventListener('resize', fitWheel);
        if (mode === 'wheel' && (stage.style.fontFamily || stage.style.fontSize)) {
            canvas.style.fontFamily = stage.style.fontFamily;
            canvas.style.fontSize = stage.style.fontSize;
            if (document.fonts && document.fonts.addEventListener) {
                document.fonts.addEventListener('loadingdone', function () {
                    fitWheel();
                    wheel.invalidate();
                });
            }
        }
        var lastDraw = null, lastRevision = -1, lastEpoch = null, lastGeneration = -1, animation = null, finishTimer = null, wheelFrame = null;
        function cancelReveal() {
            clearInterval(animation); clearTimeout(finishTimer);
            if (wheelFrame !== null) cancelAnimationFrame(wheelFrame);
            wheelFrame = null; wheel.endSpin();
            animation = null; finishTimer = null;
        }
        function receive(payload) {
            var state = payload && payload.event === 'giveaway_state' && payload.meta && payload.meta.giveaway;
            if (!state || !Array.isArray(state.entrants) || !Array.isArray(state.winners)) return;
            if ((state.giveawayId || 'default') !== giveawayId) return;
            if (Number.isFinite(state.generation)) {if(state.generation < lastGeneration)return;lastGeneration=state.generation;}
            if (state.epoch !== lastEpoch) { lastEpoch = state.epoch; lastRevision = -1; lastDraw = null; }
            if (state.revision <= lastRevision) return;
            lastRevision = state.revision;
            endsAt = state.open ? state.endsAt : null;
            updateCountdown();
            stateLabel.textContent = state.open ? (state.config && state.config.ticketCost ? 'Enter: !ticket ' + giveawayId + ' 1' + (state.config.kind === 'coin' ? ' heads (or tails)' : '') : 'Type ' + state.keyword + ' to enter') : 'Entries closed';
            count.textContent = state.count + (state.count === 1 ? ' eligible entry' : ' eligible entries');
            if (state.config && state.config.kind === 'trivia') stateLabel.textContent = state.config.triviaQuestion + (state.open ? ' Answer with !answer ' + giveawayId + ' YOUR ANSWER' : ' - Entries closed');
            if (state.number && state.config && state.config.kind === 'guessnumber') {
                stateLabel.textContent = state.open ? 'Type a number in chat' + (state.config.membersOnly ? ' (members only)' : '') : 'Round closed';
                if (state.status === 'locked') stateLabel.textContent = 'Game paused';
                if (state.status === 'cancelled') stateLabel.textContent = 'Game cancelled';
                count.textContent = state.winners.length ? 'The number was ' + state.number.guesses[0].guess + '.' : state.open ? 'First correct guess wins!' : '';
            } else if(state.number){stateLabel.textContent=state.open?'Guess '+state.number.low+'–'+state.number.high+': !guess '+giveawayId+' NUMBER':'Round closed';count.textContent=state.number.guesses.map(function(g){return g.name+': '+g.guess+' ('+g.hint+')';}).join(' · ') || 'One guess per viewer every 5 seconds.';}
            var winner = state.winners[0];
            if (state.outcome) winner = {id:state.outcome,name:state.outcome.charAt(0).toUpperCase()+state.outcome.slice(1)};
            var newDraw = lastDraw !== null && state.draw !== lastDraw && winner;
            if (state.draw !== lastDraw) {
                cancelReveal();
                lastDraw = state.draw;
                var showResult = function () {
                    result.textContent = winner.name + ' wins!';
                    if (newDraw && window.SSNSound) SSNSound.cue("champion");
                };
                if (!winner) result.textContent = 'Good luck!';
                else if (!newDraw || mode === 'card' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) showResult();
                else {
                    result.textContent = 'Drawing...';
                    var names = state.entrants.map(function(entry) { return entry.name; });
                    names.push(winner.name);
                    var index = 0;
                    if (mode === 'reel') animation = setInterval(function() { result.textContent = names[(index++) % names.length]; }, 85);
                    finishTimer = setTimeout(function() { cancelReveal(); showResult(); }, 3200);
                }
            }
            if (!winner && state.config && state.config.kind === 'guessnumber')
                result.textContent = state.open ? '1 to 100' : '';
            if (mode === 'wheel') {
                fitWheel();
                var visible = state.entrants.filter(function(entry) { return !winner || entry.id !== winner.id; }).slice(0, 119);
                if(state.config && state.config.kind==='coin')visible=[{id:'heads',name:'Heads'},{id:'tails',name:'Tails'}].filter(function(e){return !winner || e.id!==winner.id;});
                if (winner) visible.push(winner);
                entrants.clear();
                visible.forEach(function(entry) { entrants.set(entry.id, entry); });
                wheel.rebuildNow();
                if (newDraw && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                    var angle = 360 / Math.max(1, visible.length);
                    var started = Date.now();
                    var destination = 2160 - ((visible.length - 0.5) * angle);
                    wheel.beginSpin();
                    function spin() {
                        var progress = Math.min(1, (Date.now() - started) / 3000);
                        wheel.setRotation(destination * (1 - Math.pow(1 - progress, 3)) * Math.PI / 180);
                        wheel.render();
                        if (progress < 1) wheelFrame = requestAnimationFrame(spin);
                        else { wheelFrame = null; wheel.endSpin(); }
                    }
                    spin();
                }
            }
        }
        // This is an audience-only view. The host owns entries, randomness, and controls.
        iframe = document.createElement('iframe');
        iframe.hidden = true;
        iframe.src = 'https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&password=' + encodeURIComponent(password) + '&solo&view=' + encodeURIComponent(roomID) + '&novideo&noaudio&label=giveaway&cleanoutput&room=' + encodeURIComponent(roomID);
        window.addEventListener('message', function(event) {
            if (event.source !== iframe.contentWindow) return;
            receive(event.data && event.data.dataReceived && event.data.dataReceived.overlayNinja);
        });
        if (roomID !== 'test' && !urlParams.has('preview')) document.body.appendChild(iframe);
        if (urlParams.has('preview')) {
            // Sample rounds only drive this display. No host, real entries or prizes are involved.
            var kind = urlParams.get('kind') || 'giveaway';
            var preview = {giveawayId:giveawayId, epoch:'preview', revision:0, keyword:urlParams.get('keyword') || '!enter', count:3, config:{kind:kind},
                entrants:[{id:'1',name:'Avery',platform:'youtube'},{id:'2',name:'Morgan',platform:'twitch'},{id:'3',name:'Sam',platform:'kick'}]};
            if (kind === 'coin' || (kind === 'giveaway' && urlParams.has('tickets'))) preview.config.ticketCost = 1;
            if (kind === 'trivia') preview.config.triviaQuestion = 'What is the capital of France?';
            if (kind === 'number' || kind === 'guessnumber') preview.number = {low:1, high:100, guesses:[]};
            var demoButton;
            if (urlParams.get('preview') === 'round') {
                demoButton = document.createElement('button');
                demoButton.className = 'giveaway-demo';
                demoButton.addEventListener('click', function() { showSample(preview.open); });
                stage.parentElement.insertBefore(demoButton, stage);
            }
            var showSample = function(won) {
                preview.revision++;
                preview.draw = won ? 1 : 0;
                preview.open = !won;
                preview.winners = won && kind !== 'coin' ? [preview.entrants[0]] : [];
                preview.outcome = won && kind === 'coin' ? 'heads' : null;
                if (preview.number) {
                    preview.number.guesses = [];
                    if (kind === 'number') {
                        preview.number.low = 26;
                        preview.number.guesses.push({name:'Sam',guess:25,hint:'Higher'});
                    }
                    if (won) preview.number.guesses.unshift({name:'Avery',guess:73,hint:'Correct'});
                }
                if (demoButton) demoButton.textContent = won ? 'Replay demo' : 'Show sample result';
                receive({event:'giveaway_state', meta:{giveaway:preview}});
            };
            showSample(urlParams.get('preview') === 'style');
        }
        syncCanvasSize();
        // An optional websocket follows the normal overlay receive channel.
        if ((urlParams.has('server') || urlParams.has('server2') || urlParams.has('localserver')) && roomID !== 'test' && !urlParams.has('preview')) {
            var socket;
            var stopped = false;
            function connect() {
                var displayFeed = urlParams.has('server2') && !urlParams.get('server');
                var server = SocialStreamLocalServer.getRelayUrl(urlParams, displayFeed ? 'server2' : 'server', displayFeed ? 'wss://io.socialstream.ninja/extension' : 'wss://io.socialstream.ninja/api');
                socket = new WebSocket(server);
                socket.onopen = function() {
                    socket.send(JSON.stringify({join:roomID.split(',')[0], out:displayFeed ? 3 : 1, in:displayFeed ? 4 : 2}));
                    socket.send(JSON.stringify({action:'getgiveawaystate'}));
                };
                socket.onmessage = function(event) { try { receive(JSON.parse(event.data)); } catch (error) {} };
                socket.onclose = function() { if (!stopped) setTimeout(connect, 2000); };
            }
            connect();
            window.addEventListener('beforeunload', function() { stopped = true; socket.close(); cancelReveal(); });
        }
    };
})();
