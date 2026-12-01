(function () {
    'use strict';
    function siteText(label, values) {
        if (window.SSNSiteTranslate) return window.SSNSiteTranslate(label, values);
        return label.replace(/\{(\d+)\}/g, function (match, index) { return values && index < values.length ? values[index] : match; });
    }
    var search = document.getElementById('idea-search');
    var category = document.getElementById('idea-category');
    var sections = document.querySelectorAll('.idea-section');
    var status = document.getElementById('idea-count');
    var previouslyOpen = null;
    function filter() {
        var query = search.value.trim().toLowerCase(), count = 0;
        if (query && !previouslyOpen) {
            previouslyOpen = Array.from(document.querySelectorAll('.idea-section[open], .related-ideas[open]'));
        }
        sections.forEach(function (section) {
            var visible = 0;
            var heading = section.querySelector('summary, h3');
            var topicMatch = heading.textContent.toLowerCase().indexOf(query) !== -1;
            section.querySelectorAll('.idea').forEach(function (idea) {
                idea.hidden = (category && category.value !== 'all' && category.value !== section.dataset.category) ||
                    (!topicMatch && idea.textContent.toLowerCase().indexOf(query) < 0);
                if (!idea.hidden) visible++;
            });
            section.hidden = visible === 0;
            if (previouslyOpen) section.open = query ? visible > 0 : previouslyOpen.indexOf(section) !== -1;
            var related = section.querySelector('.related-ideas');
            if (related) {
                var spread = section.querySelector('.idea-spread');
                spread.hidden = !spread.querySelector('.idea:not([hidden])');
                spread.querySelector('.topic-art').hidden = !!query;
                related.hidden = !related.querySelector('.idea:not([hidden])');
                if (previouslyOpen) related.open = query ? !related.hidden : previouslyOpen.indexOf(related) !== -1;
            }
            count += visible;
        });
        if (!query) previouslyOpen = null;
        status.hidden = !query && !category;
        status.textContent = count ? siteText(count === 1 ? '{0} idea' : '{0} ideas', [count]) : siteText('No matching ideas. Try another search.');
    }
    function openLinkedTopic(hash) {
        var section = document.getElementById(hash.slice(1));
        if (!section || !section.matches('details.idea-section')) return;
        if (search.value) { search.value = ''; filter(); }
        section.open = true;
        section.scrollIntoView();
    }
    search.addEventListener('input', filter);
    if (category) category.addEventListener('change', filter);
    document.querySelectorAll('[data-direction]').forEach(function (link) {
        link.addEventListener('click', function () { search.value = ''; category.value = link.dataset.direction; filter(); });
    });
    document.querySelectorAll('.starter-links a[href^="#ideas-"]').forEach(function (link) {
        link.addEventListener('click', function () {
            openLinkedTopic(link.hash);
        });
    });
    window.addEventListener('hashchange', function () { openLinkedTopic(location.hash); });
    if (location.hash) {
        var startTopic = document.getElementById(location.hash.slice(1));
        var firstTopic = document.getElementById('ideas-chat');
        if (firstTopic && startTopic && startTopic !== firstTopic && startTopic.matches('details.idea-section')) firstTopic.open = false;
        openLinkedTopic(location.hash);
    }
})();
