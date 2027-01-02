(function() {
    'use strict';
    // These palettes belong only to the managed display. The standalone wheel has its own picker.
    var illustrated = {
        luckycat: ['#ffcf5a', '#db2539', '#00685f', '#9f1837', '#19515b'],
        nightdrive: ['#69fbff', '#8626b5', '#1e1d79', '#c51475', '#2635ac'],
        deepbite: ['#d9ff5b', '#07587a', '#0b7376', '#ac362d', '#03384a'],
        oracle: ['#ffda85', '#5b285b', '#211530', '#8c1c43', '#390f39'],
        mainevent: ['#ffdb35', '#da212e', '#141424', '#174595', '#22192f'],
        liftoff: ['#ff9944', '#173291', '#b43920', '#102360', '#1758ca'],
        onecut: ['#ff4245', '#15151a', '#bf1e34', '#383438', '#91172c'],
        capsule: ['#ffec87', '#98276e', '#087477', '#b43552', '#644299'],
        hoard: ['#ffd66c', '#096155', '#44242d', '#34623d', '#8c3417'],
        foxglove: ['#ffc86d', '#b14126', '#164443', '#8f5123', '#444524'],
        pixelvault: ['#8cff82', '#116b6a', '#4a2f78', '#ad4817', '#312657'],
        grandprix: ['#ffe239', '#d3202d', '#15191e', '#495058', '#88131a'],
        rosewater: ['#ffd4c5', '#9b4359', '#52344b', '#704561', '#28655e'],
        hellfire: ['#ff971f', '#a22a0c', '#271111', '#771307', '#483033'],
        marquee: ['#ffe488', '#a6112b', '#431624', '#8c4231', '#240c24'],
        boba: ['#ffe4f2', '#c02a64', '#604190', '#0d7076', '#813254'],
        foil: ['#a0fffa', '#5942b5', '#181244', '#b12d8d', '#235f99'],
        aurora: ['#9dffdd', '#215774', '#1d1f53', '#5047a2', '#126955'],
        mixtape: ['#edff26', '#bc0963', '#2c2040', '#026687', '#872aad'],
        wire: ['#fcfcfc', '#c42330', '#1e2634', '#364758', '#821e2e']
    };
    window.startManagedGiveaway = function() {
        document.body.classList.add('managed-giveaway');
        document.body.setAttribute('data-backdrop',urlParams.get('backdrop') === 'panel' ? 'panel' : 'transparent');
        var giveawayId = urlParams.get('giveaway') || 'default';
        var mode = urlParams.get('presentation') || 'card';
        if (['card', 'reel', 'wheel', 'tickets', 'gift'].indexOf(mode) === -1) mode = 'card';
        document.body.setAttribute('data-presentation', mode);
        settings.theme = urlParams.get('theme') || 'midnight';
        var colors = Object.prototype.hasOwnProperty.call(illustrated, settings.theme) && illustrated[settings.theme];
        if (!colors && !GIVEAWAY_THEMES[settings.theme]) settings.theme = 'midnight';
        document.body.setAttribute('data-theme', settings.theme);
        if (colors) {
            document.body.classList.add('illustrated');
            wheelBox.style.setProperty('--rim', colors[0]);
            wheelBox.style.setProperty('--enamel', colors[2]);
            wheel.setTheme({
                palette: colors.slice(1), rim: colors[0], rimPointer: true, segmentStroke: colors[0], labelColor: '#fff',
                hub: ['#fff', colors[0], colors[1]], pointer: ['#fff', colors[0], colors[0]]
            });
        } else wheel.setTheme(resolveTheme(settings.theme));
        var stage = document.createElement('section');
        stage.className = 'giveaway-stage';
        if (mode === 'gift' || mode === 'tickets') {
            document.body.style.setProperty('--trim', colors ? colors[0] : 'var(--accent)');
            document.body.style.setProperty('--wrap', colors ? colors[1] : '#6741c6');
        }
        if (window.applyChatOverlayFont) applyChatOverlayFont(urlParams.get('fontfamily'), stage);
        if (colors && stage.style.fontFamily) stage.style.setProperty('--heading', stage.style.fontFamily);
        var fontSize = parseInt(urlParams.get('fontsize'), 10);
        if (fontSize >= 8 && fontSize <= 100) stage.style.fontSize = fontSize + 'px';
        stage.setAttribute('aria-live', 'polite');
        var title = document.createElement('h1');
        title.textContent = urlParams.get('title') || 'Giveaway';
        var stateLabel = document.createElement('p');
        stateLabel.className = 'giveaway-instruction';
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
        var ticketWindow, gift;
        if (mode === 'tickets') {
            ticketWindow = document.createElement('div');
            ticketWindow.className = 'ticket-window';
            ticketWindow.setAttribute('aria-hidden', 'true');
            ticketWindow.hidden = true;
            stage.parentNode.insertBefore(ticketWindow, stage.nextSibling);
        }
        // The strip illustrates the draw. The host's winning entry always lands under the pointer.
        function showTickets(state, winner, rolling) {
            var players = state.config && state.config.kind === 'coin' ?
                [{id:'heads',name:'Heads'},{id:'tails',name:'Tails'}] : state.entrants.slice(-24);
            if (winner) {
                players = players.filter(function(entry) { return entry.id !== winner.id; });
                players.push(winner);
            }
            ticketWindow.textContent = '';
            ticketWindow.hidden = !players.length;
            if (!players.length) return;
            ticketWindow.classList.toggle('show-pointer', !!winner);
            rolling = rolling && players.length > 1;
            var track = document.createElement('div');
            track.className = 'ticket-track';
            if (rolling) track.classList.add('rolling');
            else if (winner) track.classList.add('landed');
            var center = winner ? players.length - 1 : Math.floor(players.length / 2);
            // Leave the spare slots empty when there are fewer people than visible tickets.
            var first = rolling ? -24 : -Math.min(3, Math.floor(players.length / 2));
            var last = rolling ? 3 : Math.min(3, players.length + first - 1);
            track.style.setProperty('--stop', first * 100 + '%');
            for (var i = first; i <= last; i++) {
                var ticket = document.createElement('span');
                var index = (center + i) % players.length;
                ticket.textContent = players[index < 0 ? index + players.length : index].name;
                if (!i) ticket.className = 'selected';
                track.appendChild(ticket);
            }
            ticketWindow.appendChild(track);
        }
        if (mode === 'gift') {
            gift = document.createElement('div');
            gift.className = 'gift-wrap';
            gift.setAttribute('aria-hidden', 'true');
            gift.appendChild(document.createElement('span'));
            stage.appendChild(gift);
        }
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
            if (gift) stage.classList.remove('unwrapping');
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
            if (state.config && state.config.kind === 'trivia') {
                var prompt = colors ? '\n!answer ' : ' Answer with !answer ';
                stateLabel.textContent = state.config.triviaQuestion + (state.open ? prompt + giveawayId + ' YOUR ANSWER' : ' - Entries closed');
            }
            if (state.number && state.config && state.config.kind === 'guessnumber') {
                stateLabel.textContent = state.open ? 'Type a number in chat' + (state.config.membersOnly ? ' (members only)' : '') : 'Round closed';
                if (state.status === 'locked') stateLabel.textContent = 'Game paused';
                if (state.status === 'cancelled') stateLabel.textContent = 'Game cancelled';
                count.textContent = state.winners.length ? 'The number was ' + state.number.guesses[0].guess + '.' : state.open ? 'First correct guess wins!' : '';
            } else if(state.number){stateLabel.textContent=state.open?'Guess '+state.number.low+'–'+state.number.high+': !guess '+giveawayId+' NUMBER':'Round closed';count.textContent=state.number.guesses.map(function(g){return g.name+': '+g.guess+' ('+g.hint+')';}).join(' · ') || 'One guess per viewer every 5 seconds.';}
            var winner = state.winners[0];
            if (state.outcome) winner = {id:state.outcome,name:state.outcome.charAt(0).toUpperCase()+state.outcome.slice(1)};
            if (colors) stage.classList.toggle('entry-prompt', !!state.open && !(state.config && state.config.kind === 'guessnumber'));
            var newDraw = lastDraw !== null && state.draw !== lastDraw && winner;
            var animate = newDraw && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (ticketWindow && (state.draw !== lastDraw || !winner)) showTickets(state, winner, animate);
            if (state.draw !== lastDraw) {
                cancelReveal();
                lastDraw = state.draw;
                if (colors || gift || ticketWindow) stage.classList.remove('revealed', 'has-winner', 'long-name');
                var showResult = function () {
                    result.textContent = winner.name + ' wins!';
                    if (colors) {
                        stage.classList.add('has-winner');
                        if (String(winner.name).length > 10) stage.classList.add('long-name');
                    }
                    if (animate && (colors || gift || ticketWindow)) stage.classList.add('revealed');
                    if (newDraw && window.SSNSound) SSNSound.cue("champion");
                };
                if (!winner) result.textContent = 'Good luck!';
                else if (!animate || mode === 'card') showResult();
                else {
                    result.textContent = 'Drawing...';
                    if (gift) stage.classList.add('unwrapping');
                    if (mode === 'reel') {
                        var names = state.entrants.map(function(entry) { return entry.name; });
                        names.push(winner.name);
                        var index = 0;
                        animation = setInterval(function() { result.textContent = names[(index++) % names.length]; }, 85);
                    }
                    finishTimer = setTimeout(function() {
                        cancelReveal();
                        showResult();
                        if (ticketWindow) showTickets(state, winner, false);
                        if (colors && mode === 'wheel') fitWheel();
                    }, 3200);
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
                if (colors) {
                    wheelBox.classList.toggle('decorated', !!visible.length);
                    // With no spin (reduced motion or an already completed draw), point to the winning slice.
                    if (winner && wheelFrame === null && !animate)
                        wheel.setRotation(Math.PI / visible.length);
                }
                wheel.rebuildNow();
                if (animate) {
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
