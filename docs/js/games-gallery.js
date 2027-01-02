(function(){
    'use strict';
    function siteText(label, values) {
        if (window.SSNSiteTranslate) return window.SSNSiteTranslate(label, values);
        return label.replace(/\{(\d+)\}/g, function (match, index) { return values && index < values.length ? values[index] : match; });
    }
    function sourceURL(value) { return window.SSNSiteSourceURL ? window.SSNSiteSourceURL(value) : new URL(value, location.href).href; }

    var grid=document.getElementById('game-grid'),search=document.getElementById('game-search'),category='all';
    var session=document.getElementById('game-session'),password=document.getElementById('game-password'),params=new URLSearchParams(location.search);
    var crowdAccess=document.getElementById('crowd-access'),crowdIdle=document.getElementById('crowd-idle');
    var palsOptions=document.getElementById('pals-options'), palsTheme=['nes','n64','poly64','crossover'].indexOf(params.get('theme'))>=0?params.get('theme'):'';
    var consoleFields=document.getElementById('pals-console-fields'), pickerLink;
    var consoleInputs=consoleFields?Array.from(consoleFields.querySelectorAll('[data-pal-option]')):[];
    consoleInputs.forEach(function(field){field.value=params.get(field.dataset.palOption)||'';});
    function consoleTheme(){return palsTheme==='nes'||palsTheme==='n64'||palsTheme==='crossover';}
    function addConsoleOptions(url,picker){
        if(!consoleTheme()) return;
        consoleInputs.forEach(function(field){
            var key=field.dataset.palOption;
            if (field.closest('[data-crossover-field]') && palsTheme!=='crossover') return;
            if((!picker||key==='palpack'||key==='palfavorites') && field.value && field.checkValidity()) url.searchParams.set(key,field.value);
        });
    }
    var crowds=['chatcrowd','pixelpals','bitbunch','pixelheroes','petparade','monstermob','moonwalkers','botsquad'];
    var packSelect=document.getElementById('game-stream-pack'),packs=window.SSNStreamPacks,pack=packs.get(params.get('pack'));
    packs.addOptions(packSelect,siteText);
    if(pack) packSelect.value=pack.id;
    function galleryAddress(){
        var u=new URL(location.href);
        if(u.searchParams.has('session')||u.searchParams.has('password')) u.search='';
        if(pack) u.searchParams.set('pack',pack.id); else u.searchParams.delete('pack');
        return u.pathname+u.search+u.hash;
    }
    session.value=params.get('session')||'';password.value=params.get('password')||'';
    // Keep session credentials out of screenshots, copied gallery URLs, and outgoing referrers.
    if(params.has('session')||params.has('password')){try{history.replaceState(null,'',galleryAddress());}catch(_){}}
    function el(tag,text,cls){var n=document.createElement(tag);if(text!=null)n.textContent=siteText(text);if(cls)n.className=cls;return n;}
    var optionsByGame=Object.create(null);
    function gameOptions(game,copy,actions){
        var fields=game.options||[];
        if(['vowelvault','linkword','mirrorflip','wiretrail','gemmath'].indexOf(game.id)!==-1){
            fields.push(['turn','Seconds per puzzle',25,5,180]);
        }else if(['lanternlift','reefrush','skiweave','orbitdash'].indexOf(game.id)!==-1){
            fields.push(['goal','Points to win',15,3,200],['heat','Seconds per race',90,15,900]);
        }else if(game.id==='grandprix'){
            fields.push(['racegoal','Points to win',25,2,1000],['racecooldown','Seconds between points',2,0,600,0.5]);
        }else if(game.id==='turbobluff') fields.push(['lanevote','Seconds per vote',15,5,90]);
        else if(game.id==='echokeep') fields.push(['casttime','Seconds per cast',25,5,180]);
        else if(game.id==='honeycomb') fields.push(['tabletime','Seconds per game',75,20,300]);
        else if(game.id==='lanternlake') fields.push(['reeltime','Seconds to reel in',5,3,15]);
        else if(game.id==='fossilclub') fields.push(['diglayers','Layers per column',4,3,7]);
        else if(game.id==='shuttersafari') fields.push(['snaptime','Seconds per photo',16,6,60]);
        var sound=window.SSNSound && SSNSound.games[game.id];
        var mic=window.SSNMic && SSNMic.games.indexOf(game.id)!==-1;
        if(!fields.length && !sound && !mic) return;
        var options=el('details',null,'game-options'), controls=optionsByGame[game.id]=[];
        options.appendChild(el('summary','Game options'));
        fields.forEach(function(f){
            var label=el('label',f[1]), choices=typeof f[2]==='object', input=el(choices?'select':'input');
            input.name=f[0];
            if(choices){
                Object.keys(f[2]).forEach(function(value){input.add(new Option(siteText(f[2][value]),value));});
            }else{
                input.type='number';input.min=f[3];input.max=f[4];input.placeholder=f[2];
                if(f[5])input.step=f[5];
            }
            label.appendChild(input);options.appendChild(label);controls.push(input);
        });
        if(fields.length){
            var rate=el('select'), label=el('label','Frame rate');
            rate.name='fps';
            var rates=game.studio?[['30 fps',''],['24 fps','24'],['20 fps','20'],['15 fps','15']]:[['Auto',''],['30 fps','30'],['20 fps','20'],['15 fps','15']];
            rates.forEach(function(pair){
                rate.add(new Option(siteText(pair[0]),pair[1]));
            });
            controls.push(rate);label.appendChild(rate);options.appendChild(label);
            label=el('label','Reduced effects');
            var calm=el('input');
            calm.type='checkbox';calm.name='calm';controls.push(calm);label.appendChild(calm);options.appendChild(label);
        }
        if(sound) Object.keys(SSNSound.labels).forEach(function(kind){
            if(!sound[kind])return;
            var row=el('label'),enable=el('input'),listen=el('button','Listen'),volume=el('input');
            var key='ssn'+kind, name=SSNSound.labels[kind];
            enable.type='checkbox';enable.name=key;
            row.appendChild(el('span',name));row.appendChild(enable);options.appendChild(row);
            var settings=el('div',null,'game-audio');
            volume.type='range';volume.min=0;volume.max=100;volume.defaultValue=SSNSound.levels[kind];volume.name=key+'vol';
            volume.setAttribute('aria-label',siteText(name+' volume'));
            volume.oninput=function(){volume.title=volume.value+'%';};
            volume.oninput();
            listen.type='button';listen.setAttribute('aria-label',siteText('Preview')+' '+siteText(name));listen.setAttribute('aria-pressed','false');
            listen.onclick=function(){
                var config={};config[volume.name]=Number(volume.value);
                if(adaptive && adaptive.checked && !adaptive.disabled)config.ssnmusictrack='bit-rush-countdown';
                SSNSound.listen(listen,sound,kind,config);
            };
            settings.appendChild(volume);settings.appendChild(listen);options.appendChild(settings);
            controls.push(enable,volume);
            if (game.id==='trivia' && kind==='music') {
                var adaptive=el('input'),label=el('label');
                adaptive.name='ssnadaptive';adaptive.type='checkbox';adaptive.disabled=true;
                label.className='adaptive-option';
                label.title=siteText('Enable Music to change tracks for questions, the final five seconds and the podium.');
                label.appendChild(el('span','Adaptive music'));label.appendChild(adaptive);options.appendChild(label);
                enable.addEventListener('input',function(){
                    adaptive.disabled=!enable.checked;
                    label.classList.toggle('enabled',enable.checked);
                });
                controls.push(adaptive);
            }
        });
        if(mic) SSNMic.controls(options,controls,game.id==='christmasmouse'||game.id==='cranberryturkey');
        options.oninput=function(){
            var current=cards.find(function(item){return item.game===game;});
            if(current.preview)current.preview.href=gameURL(game,true);
            if(game.studio){
                var edit=new URL(sourceURL('../overlays/editor.html?t='+game.id));
                var demo=new URL(gameURL(game,true,true));
                demo.searchParams.forEach(function(value,key){
                    if(key!=='demo')edit.searchParams.set(key,value);
                });
                actions.querySelector('.game-customize').href=edit.href;
            }
            current.use.href=session.value.trim()?gameURL(game):'#game-connection';
        };
        actions.addEventListener('click',function(e){
            var invalid=controls.find(function(input){return !input.validity.valid;});
            if(!invalid)return;
            e.preventDefault();e.stopPropagation();options.open=true;invalid.reportValidity();
        },true);
        copy.appendChild(options);
    }
    function gameURL(game,preview,editor){
        var u=new URL(sourceURL('../'+game.path));
        if(preview) u.search='?demo';
        else {u.searchParams.set('session',session.value.trim());if(password.value)u.searchParams.set('password',password.value);}
        if(crowds.indexOf(game.id)!==-1){
            if(crowdAccess.value) u.searchParams.set('crowd',crowdAccess.value);
            var minutes=Number(crowdIdle.value);
            if(minutes>=1 && minutes<=240 && minutes!==10) u.searchParams.set('idle',String(minutes));
        }
        if(game.id==='pixelpals' && palsTheme) u.searchParams.set('theme',palsTheme);
        if(game.id==='pixelpals') addConsoleOptions(u,false);
        if(game.id==='pixelpals' && palsOptions){
            ['street','names','scale','max'].forEach(function(key){
                var field=document.getElementById('pals-'+key);
                if(field.value && field.checkValidity()) u.searchParams.set(key,key==='scale'?String(field.value/100):field.value);
            });
        }
        var controlsForGame=optionsByGame[game.id]||[];
        controlsForGame.forEach(function(input){
            if(input.name.indexOf('ssn')===0){
                if(preview && !editor)return;
                if(input.disabled)return;
                if(input.type==='range'){
                    var flag=controlsForGame.find(function(control){return control.name+'vol'===input.name;});
                    if(!flag.checked || input.value===input.defaultValue)return;
                }
            }
            if(input.type==='checkbox'){
                if(input.checked)u.searchParams.set(input.name,'1');
            }else if(input.value && input.validity.valid)u.searchParams.set(input.name,input.value);
        });
        var key=packs.parameterFor(game.path);
        if(pack && key) u.searchParams.set(key,pack.id);
        return u.href;
    }
    var titles={};
    window.SSNGamesCatalog.forEach(function(game){titles[game.id]=siteText(game.title);});
    var cards=[],favorites=new Set(),favoritesOnly=false,favoriteKey='ssn-game-favorites';
    try {
        var saved=JSON.parse(localStorage.getItem(favoriteKey)||'[]');
        if(Array.isArray(saved))window.SSNGamesCatalog.forEach(function(game){if(saved.indexOf(game.id)!==-1)favorites.add(game.id);});
    } catch(_) {}
    function saveFavorites(){
        try {localStorage.setItem(favoriteKey,JSON.stringify(Array.from(favorites)));}
        catch(_) {document.getElementById('favorite-status').hidden=false;document.getElementById('favorite-status').textContent='Favorites work for this visit, but this browser could not save them.';}
    }

    window.SSNGamesCatalog.forEach(function(game){
        var card=el('article',null,'game-card'),shot=el('button',null,'game-shot'),img=el('img');card.id=game.id;shot.type='button';shot.setAttribute('aria-label',siteText('Enlarge {0} screenshot',[siteText(game.title)]));
        var imagePath=game.image;
        img.src=sourceURL(imagePath);img.alt=siteText('{0} in Social Stream Ninja',[siteText(game.title)]);img.loading='lazy';img.width=1280;img.height=800;shot.appendChild(img);card.appendChild(shot);
        shot.onclick=function(){var dialog=document.getElementById('game-preview');document.getElementById('preview-image').src=sourceURL(imagePath);document.getElementById('preview-image').alt=img.alt;document.getElementById('preview-caption').textContent=siteText(game.title)+': '+description.textContent;if(dialog.showModal)dialog.showModal();else window.open(sourceURL(imagePath),'_blank','noopener');};
        var copy=el('div',null,'game-copy');copy.appendChild(el('span',game.category,'game-type'));copy.appendChild(el('h2',game.title));copy.appendChild(el('span',game.audience,'game-audience'));var description=el('p',game.description);copy.appendChild(description);
        if (game.inspiration) {
            var credit = el('p');
            credit.textContent = siteText("Inspired by {0}'s", [game.inspiration.author]);
            var project = el('a', game.inspiration.name, 'guide');
            project.href = game.inspiration.url;
            project.rel = 'noreferrer';
            credit.appendChild(document.createTextNode(' '));
            credit.appendChild(project);
            credit.appendChild(document.createTextNode('.'));
            copy.appendChild(credit);
        }
        var favorite=el('button',null,'game-favorite');favorite.type='button';
        function favoriteState(){var selected=favorites.has(game.id);favorite.textContent=selected?'\u2605':'\u2606';favorite.setAttribute('aria-label',siteText('Favorite {0}',[siteText(game.title)]));favorite.setAttribute('aria-pressed',String(selected));favorite.title=selected?'Remove from favorites':'Save to favorites';}
        favoriteState();favorite.onclick=function(){if(favorites.has(game.id))favorites.delete(game.id);else favorites.add(game.id);favoriteState();saveFavorites();filter();};card.appendChild(favorite);
        var actions=el('div',null,'game-actions');
        if(game.demo){var preview=el('a','Preview');preview.target='_blank';preview.rel='noopener noreferrer';actions.appendChild(preview);}
        var use=el('a','Use game','use-game');use.target='_blank';use.rel='noopener noreferrer';
        use.onclick=function(e){if(!session.value.trim()){e.preventDefault();document.getElementById('game-connection').open=true;session.focus();}else use.href=gameURL(game);};actions.appendChild(use);
        var copyLink=el('button','Copy OBS link');copyLink.type='button';copyLink.onclick=function(){if(!session.value.trim()){document.getElementById('game-connection').open=true;session.focus();return;}var url=gameURL(game);function fallback(){window.prompt(siteText('Copy this OBS browser-source link'),url);}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(function(){copyLink.textContent='Copied';setTimeout(function(){copyLink.textContent='Copy OBS link';},1800);},fallback);else fallback();};actions.appendChild(copyLink);
        if(game.id==='pixelpals'){
            var picker=el('a','Character picker'), theme=el('select'), label=el('label','Theme','pals-theme');
            theme.id='pals-theme';
            theme.add(new Option('8-bit',''));
            theme.add(new Option(siteText('Poly 64 (3D)'),'poly64'));
            theme.add(new Option('Nintendo NES','nes')); theme.add(new Option('Nintendo 64','n64')); theme.add(new Option('Crossover Arcade','crossover'));
            theme.value=palsTheme;
            label.appendChild(theme);
            copy.appendChild(label);
            picker.target='_blank';picker.rel='noopener noreferrer';
            actions.appendChild(picker);
            function applyTheme(){
                palsTheme=theme.value;
                imagePath=palsTheme?'images/games/pixelpals-'+(palsTheme==='poly64'?'64':palsTheme)+'.jpg':game.image;
                img.src=sourceURL(imagePath);
                var address=new URL(sourceURL('pixel-pals.html'));
                if(palsTheme) address.searchParams.set('theme',palsTheme);
                if(consoleFields) { consoleFields.hidden=!consoleTheme(); consoleFields.querySelectorAll('[data-crossover-field]').forEach(function(label){label.hidden=palsTheme!=='crossover';}); }
                addConsoleOptions(address,true);
                picker.href=address.href;
            }
            pickerLink=applyTheme; applyTheme();
            theme.onchange=function(){applyTheme();links();};
        }
        if(game.studio){
            var customize=el('a','Customize','game-customize');
            customize.target='_blank';customize.rel='noopener noreferrer';
            customize.href=sourceURL('../overlays/editor.html?t='+game.id);
            actions.appendChild(customize);
        }
        gameOptions(game,copy,actions);
        copy.appendChild(actions);card.appendChild(copy);grid.appendChild(card);cards.push({node:card,game:game,use:use,preview:preview,description:description});
    });
    function links(){
        cards.forEach(function(c){
            c.use.href=session.value.trim()?gameURL(c.game):'#game-connection';
            if(c.preview)c.preview.href=gameURL(c.game,true);
        });
    }
    function showPack(resetOrder){
        // Keep keyboard navigation in the same order as the games on screen.
        if(pack){
            ['rotation','chatbrain','chatstreamer'].concat(pack.games.slice(1)).reverse().forEach(function(id){
                grid.insertBefore(document.getElementById(id),grid.firstChild);
            });
        }else if(resetOrder){
            cards.forEach(function(c){grid.appendChild(c.node);});
        }
        cards.forEach(function(c){
            if(c.game.id==='chatbrain') c.description.textContent=pack?siteText(pack.quiz):siteText(c.game.description);
            if(c.game.id==='rotation') c.description.textContent=pack?pack.games.map(function(id){return titles[id];}).join(' / '):siteText(c.game.description);
        });
    }
    session.addEventListener('input',links);password.addEventListener('input',links);
    crowdAccess.addEventListener('change',links);crowdIdle.addEventListener('input',links);
    if(palsOptions) palsOptions.addEventListener('input',function(){if(pickerLink) pickerLink();links();});
    links();showPack();
    function filter(){
        var q=search.value.toLowerCase().trim(),count=0;
        cards.forEach(function(c){
            var game=c.game;
            var inPack=!pack || packs.parameterFor(game.path) || pack.games.indexOf(game.id)!==-1;
            var words=[siteText(game.title),c.description.textContent,game.command,game.title,game.description].concat(game.aliases||[]);
            var visible=inPack && (!favoritesOnly||favorites.has(game.id)) && (category==='all'||game.category===category) && words.join(' ').toLowerCase().indexOf(q)>=0;
            c.node.hidden=!visible;
            if(visible)count++;
        });
        document.getElementById('game-count').textContent=siteText(count===1?'{0} game or chat interaction':'{0} games & chat interactions',[count]);
        var empty=document.getElementById('game-empty');
        empty.hidden=!!count;
        empty.textContent=favoritesOnly&&!favorites.size?'No favorites yet. Turn off Favorites and star a game to save it here.':'No matches. Try another word or category.';
    }
    document.getElementById('favorites-only').onclick=function(){favoritesOnly=!favoritesOnly;this.setAttribute('aria-pressed',String(favoritesOnly));filter();};
    var categoryBar=document.getElementById('game-filters');
    var categoryMenu=document.createElement('select');
    categoryMenu.id='game-category';
    categoryMenu.setAttribute('aria-label',categoryBar.getAttribute('aria-label'));
    categoryBar.parentNode.insertBefore(categoryMenu,categoryBar);
    var categoryButtons=categoryBar.querySelectorAll('[data-category]');
    function chooseCategory(value){
        category=value;
        categoryMenu.value=value;
        categoryButtons.forEach(function(button){button.setAttribute('aria-pressed',String(button.dataset.category===value));});
        filter();
    }
    categoryButtons.forEach(function(button){
        categoryMenu.add(new Option(button.textContent,button.dataset.category));
        button.onclick=function(){chooseCategory(button.dataset.category);};
    });
    categoryMenu.onchange=function(){chooseCategory(this.value);};
    packSelect.onchange=function(){
        pack=packs.get(packSelect.value);
        try{history.replaceState(null,'',galleryAddress());}catch(_){}
        links();showPack(true);filter();
    };
    search.addEventListener('input',filter);
    filter();
    document.getElementById('close-preview').onclick=function(){document.getElementById('game-preview').close();};
})();
