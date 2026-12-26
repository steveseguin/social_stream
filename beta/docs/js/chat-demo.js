(function () {
    'use strict';
    // Decorative sample chat for the site: messages from several platforms arrive in one feed.
    var root = new URL('../../', document.currentScript.src).href;
    var sources = ['youtube', 'twitch', 'tiktok', 'kick', 'facebook', 'discord'];
    var tints = ['#7c5cff', '#e2557a', '#1f9d8b', '#d9822b', '#3f7fe0', '#b0559f'];
    // name, platform, message, avatar photo, tip
    var chat = [
        ['Jess', 'youtube', 'Hello from Toronto!', 'media/user2.jpg'],
        ['Nova', 'twitch', 'First time catching you live'],
        ['Sol', 'kick', 'That was a new record.', 'media/user3.jpg'],
        ['Mika', 'tiktok', 'Replay that last jump!'],
        ['Devon', 'youtube', 'For the victory lap!', '', '$5.00'],
        ['Amara', 'facebook', 'The sound is great today', 'media/user5.jpg'],
        ['Riley', 'discord', 'One more round?'],
        ['Pat', 'twitch', 'gg', 'media/user4.png'],
        ['Juniper', 'kick', 'Love the new setup'],
        ['Kai', 'tiktok', 'Watching from the train']
    ];
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

    window.previewHomepageChat = function (render, gallery) {
        if (gallery && window.adjustMessageWrapperScroll) {
            window.addEventListener('resize', window.adjustMessageWrapperScroll);
        }
        var next = 0;
        function add() {
            var item = chat[next % chat.length];
            var data = {id: 'preview-' + next++, chatname: item[0], type: item[1], chatmessage: item[2],
                chatimg: item[3] ? root + item[3] : '', hasDonation: item[4] || '', textonly: true};
            if (gallery) {
                if (!data.chatimg && next % 3 === 1) data.chatimg = root + 'media/user1.jpg';
                if (next % 3 === 2) data.chatbadges = [root + 'icons/bot.png'];
                if (next % 5 === 3) data.membership = 'Member';
                if (next % chat.length === 4) {
                    data.bot = true;
                    data.chatname = 'ReplayBot';
                }
            }
            render(data);
        }
        for (var i = 0; i < 6; i++) add();
        setInterval(function () { if (!document.hidden && !(still && still.matches)) add(); }, 2300);
    };

    function element(tag, className, text) {
        var node = document.createElement(tag);
        node.className = className;
        if (text) node.textContent = text;
        return node;
    }
    function icon(type, className) {
        var image = element('img', className);
        image.src = root + 'sources/images/' + type + '.png';
        image.alt = '';
        image.decoding = 'async';
        return image;
    }
    function row(item, index) {
        var line = element('div', 'ssn-demo-row');
        var face;
        if (item[3]) {
            face = element('img', 'ssn-demo-avatar');
            face.src = root + item[3];
            face.alt = '';
        } else {
            face = element('span', 'ssn-demo-avatar', item[0].charAt(0));
            face.style.backgroundColor = tints[index % tints.length];
        }
        var body = element('div', 'ssn-demo-body');
        var head = element('div', 'ssn-demo-head');
        head.appendChild(element('span', 'ssn-demo-name', item[0]));
        head.appendChild(icon(item[1], 'ssn-demo-icon'));
        if (item[4]) head.appendChild(element('span', 'ssn-demo-tip', item[4]));
        body.appendChild(head);
        var message = window.SSNSiteTranslate ? window.SSNSiteTranslate(item[2]) : item[2];
        body.appendChild(element('div', 'ssn-demo-text', message));
        line.appendChild(face);
        line.appendChild(body);
        line.setAttribute('data-source', item[1]);
        return line;
    }

    function start(demo) {
        var feed = demo.querySelector('.ssn-demo-feed');
        var rail = demo.querySelector('.ssn-demo-sources');
        if (!feed) return;
        var list = element('div', 'ssn-demo-list');
        var chips = {};
        var next = 0, timer = 0, visible = true;
        feed.textContent = '';
        feed.appendChild(list);
        if (rail) {
            sources.forEach(function (type) {
                var chip = element('span', 'ssn-demo-source');
                chip.appendChild(icon(type, ''));
                rail.appendChild(chip);
                chips[type] = chip;
            });
        }
        function add(animate) {
            var item = chat[next % chat.length];
            var line = row(item, next);
            next++;
            list.appendChild(line);
            // Rows that have scrolled out of the window are no longer needed.
            while (list.children.length > 9) list.removeChild(list.firstChild);
            if (!animate) return;
            var rise = line.offsetHeight + (parseFloat(getComputedStyle(list).rowGap) || 0);
            list.style.transition = 'none';
            list.style.transform = 'translateY(' + rise + 'px)';
            line.classList.add('is-arriving');
            void list.offsetHeight;
            list.style.transition = '';
            list.style.transform = '';
            var chip = chips[item[1]];
            if (chip) {
                chip.classList.add('is-active');
                setTimeout(function () { chip.classList.remove('is-active'); }, 900);
            }
        }
        for (var i = 0; i < 6; i++) add(false);
        function run() {
            clearInterval(timer);
            timer = 0;
            if (visible && !document.hidden && !(still && still.matches)) {
                timer = setInterval(function () { add(true); }, 2300);
            }
        }
        if (window.IntersectionObserver) {
            new IntersectionObserver(function (entries) {
                visible = entries[entries.length - 1].isIntersecting;
                run();
            }).observe(demo);
        }
        document.addEventListener('visibilitychange', run);
        if (still) {
            if (still.addEventListener) still.addEventListener('change', run);
            else if (still.addListener) still.addListener(run);
        }
        demo.classList.add('is-ready');
        run();
    }

    function init() {
        Array.prototype.forEach.call(document.querySelectorAll('.ssn-demo'), start);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
