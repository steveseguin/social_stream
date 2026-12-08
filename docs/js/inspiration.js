(function () {
    'use strict';
    function siteText(label, values) {
        if (window.SSNSiteTranslate) return window.SSNSiteTranslate(label, values);
        return label.replace(/\{(\d+)\}/g, function (match, index) { return values && index < values.length ? values[index] : match; });
    }
    function all(selector, parent) { return Array.prototype.slice.call((parent || document).querySelectorAll(selector)); }

    var search = document.getElementById('idea-search');
    var list = document.querySelector('#ideas .topic-list');
    var sections = all('.idea-section');
    var status = document.getElementById('idea-count');
    var previouslyOpen = null;

    // Opening a topic reflows the grid. Bring the card back when it has moved out of view.
    function keepInView(element) {
        var top = element.getBoundingClientRect().top;
        if (top < 84 || top > window.innerHeight * 0.55) element.scrollIntoView({ block: 'start' });
    }
    sections.forEach(function (section) {
        var related = section.querySelector('.related-ideas');
        var byUser = false;
        related.querySelector('summary').addEventListener('click', function () { byUser = true; });
        related.addEventListener('toggle', function () {
            section.classList.toggle('is-open', related.open);
            if (byUser && !search.value.trim()) keepInView(section);
            byUser = false;
        });
    });

    function filter() {
        var query = search.value.trim().toLowerCase(), count = 0;
        if (query && !previouslyOpen) previouslyOpen = all('.related-ideas[open]');
        list.classList.toggle('is-searching', !!query);
        sections.forEach(function (section) {
            var visible = 0;
            var topicMatch = section.querySelector('h3').textContent.toLowerCase().indexOf(query) !== -1;
            all('.idea', section).forEach(function (idea) {
                idea.hidden = !topicMatch && idea.textContent.toLowerCase().indexOf(query) < 0;
                if (!idea.hidden) visible++;
            });
            section.hidden = visible === 0;
            var leads = section.querySelector('.lead-ideas');
            var related = section.querySelector('.related-ideas');
            leads.hidden = !leads.querySelector('.idea:not([hidden])');
            related.hidden = !related.querySelector('.idea:not([hidden])');
            if (previouslyOpen) {
                related.open = query ? !related.hidden : previouslyOpen.indexOf(related) !== -1;
                section.classList.toggle('is-open', related.open);
            }
            count += visible;
        });
        if (!query) previouslyOpen = null;
        status.classList.toggle('is-empty', !count);
        status.textContent = count ? siteText(count === 1 ? '{0} idea' : '{0} ideas', [count]) : siteText('No matching ideas. Try another search.');
    }
    function openLinkedTopic(hash) {
        var section = hash.length > 1 && document.getElementById(hash.slice(1));
        if (!section || !section.classList.contains('idea-section')) return;
        if (search.value) { search.value = ''; filter(); }
        section.querySelector('.related-ideas').open = true;
        section.classList.add('is-open');
        section.scrollIntoView();
    }
    // The total is shown from the start; it is only announced once a search changes it.
    status.setAttribute('aria-live', 'off');
    status.hidden = false;
    filter();
    search.addEventListener('input', function () { status.setAttribute('aria-live', 'polite'); filter(); });

    // Stream types: the tiles become tabs for the panels they link to.
    var picker = document.querySelector('.stream-picker');
    var tabs = all('.stream-tile', picker);
    var panels = tabs.map(function (tab) { return document.getElementById(tab.getAttribute('href').slice(1)); });
    function selectType(index, focus, reveal) {
        tabs.forEach(function (tab, i) {
            tab.setAttribute('aria-selected', i === index ? 'true' : 'false');
            tab.tabIndex = i === index ? 0 : -1;
            panels[i].classList.toggle('is-active', i === index);
        });
        if (focus) tabs[index].focus();
        // On phones the tiles are a rail. Keep the chosen one in sight without moving the page.
        if (picker.scrollWidth > picker.clientWidth) {
            var tile = tabs[index].getBoundingClientRect(), rail = picker.getBoundingClientRect();
            if (tile.left < rail.left + 16 || tile.right > rail.right - 16) picker.scrollLeft += tile.left - rail.left - 20;
        }
        // A choice made with the panel below the fold scrolls just far enough to show the result.
        if (reveal) panels[index].scrollIntoView({ block: 'nearest' });
    }
    function selectLinkedType(hash) {
        var index = panels.indexOf(hash.length > 1 ? document.getElementById(hash.slice(1)) : null);
        if (index !== -1) selectType(index);
        return index !== -1;
    }
    if (tabs.length && panels.indexOf(null) === -1) {
        picker.setAttribute('role', 'tablist');
        tabs.forEach(function (tab, i) {
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-controls', panels[i].id);
            panels[i].setAttribute('role', 'tabpanel');
            panels[i].setAttribute('aria-labelledby', tab.id);
            tab.addEventListener('click', function (event) {
                event.preventDefault();
                selectType(i, false, true);
            });
        });
        picker.addEventListener('keydown', function (event) {
            var current = tabs.indexOf(document.activeElement);
            if (current === -1 || event.altKey || event.ctrlKey || event.metaKey) return;
            var forward = getComputedStyle(picker).direction === 'rtl' ? -1 : 1;
            var next;
            if (event.key === 'ArrowRight') next = current + forward;
            else if (event.key === 'ArrowLeft') next = current - forward;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = tabs.length - 1;
            else if (event.key === ' ' || event.key === 'Spacebar') next = current;
            else return;
            event.preventDefault();
            selectType((next + tabs.length) % tabs.length, true, true);
        });
        if (!selectLinkedType(location.hash)) selectType(0);
        document.querySelector('.stream-panels').classList.add('is-enhanced');
    }

    all('.starter-links a[href^="#ideas-"]').forEach(function (link) {
        link.addEventListener('click', function () { openLinkedTopic(link.hash); });
    });
    window.addEventListener('hashchange', function () {
        if (!selectLinkedType(location.hash)) openLinkedTopic(location.hash);
    });
    openLinkedTopic(location.hash);
})();
