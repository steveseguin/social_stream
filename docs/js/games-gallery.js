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
    var crowds=['chatcrowd','bitbunch','pixelheroes','petparade','monstermob','moonwalkers','botsquad'];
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
    function gameURL(game,preview){
        var u=new URL(sourceURL('../'+game.path));
        if(preview) u.search='?demo';
        else {u.searchParams.set('session',session.value.trim());if(password.value)u.searchParams.set('password',password.value);}
        if(crowds.indexOf(game.id)!==-1){
            if(crowdAccess.value) u.searchParams.set('crowd',crowdAccess.value);
            var minutes=Number(crowdIdle.value);
            if(minutes>=1 && minutes<=240 && minutes!==10) u.searchParams.set('idle',String(minutes));
        }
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
        img.src=sourceURL(game.image);img.alt=siteText('{0} in Social Stream Ninja',[siteText(game.title)]);img.loading='lazy';img.width=1280;img.height=800;shot.appendChild(img);card.appendChild(shot);
        shot.onclick=function(){var dialog=document.getElementById('game-preview');document.getElementById('preview-image').src=sourceURL(game.image);document.getElementById('preview-image').alt=img.alt;document.getElementById('preview-caption').textContent=siteText(game.title)+': '+description.textContent;if(dialog.showModal)dialog.showModal();else window.open(sourceURL(game.image),'_blank','noopener');};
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
