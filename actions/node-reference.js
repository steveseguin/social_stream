(function () {
    'use strict';

    var search = document.getElementById('search');
    var group = document.getElementById('group');
    var count = document.querySelector('output');
    var sections = document.querySelectorAll('#nodes section');
    var entries = [];

    sections.forEach(function (section) {
        var title = section.firstElementChild.textContent;
        if (section.parentElement.tagName === 'SECTION') {
            title = section.parentElement.firstElementChild.textContent + ' / ' + title;
        }
        group.add(new Option(title, section.id));
        section.querySelectorAll(':scope > article').forEach(function (article) {
            var heading = article.querySelector('h4');
            var context = document.createElement('a');
            context.className = 'node-group';
            context.href = '#' + section.id;
            context.textContent = title;
            var label = document.createElement('div');
            article.insertBefore(label, heading);
            label.appendChild(heading);
            label.appendChild(context);
            entries.push({
                node: article,
                section: section,
                text: article.textContent.toLowerCase()
            });
        });
    });

    function filter() {
        var words = search.value.toLowerCase().trim().split(/\s+/);
        var matches = 0;
        sections.forEach(function (section) { section.hidden = true; });
        entries.forEach(function (entry) {
            var section = entry.section;
            var parent = section.parentElement;
            var inGroup = !group.value || group.value === section.id || group.value === parent.id;
            entry.node.hidden = !inGroup || !words.every(function (word) {
                return entry.text.indexOf(word) !== -1;
            });
            if (!entry.node.hidden) {
                section.hidden = false;
                if (parent.tagName === 'SECTION') parent.hidden = false;
                matches++;
            }
        });
        count.textContent = matches + (matches === 1 ? ' node' : ' nodes');
        document.getElementById('empty').hidden = matches !== 0;
    }

    function update() {
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        filter();
        window.scrollTo(0, 0);
    }

    function showLinkedNode() {
        var target = document.getElementById(location.hash.slice(1));
        if (!target || target.tagName !== 'ARTICLE') return;
        if (target.hidden) {
            search.value = '';
            group.value = '';
            filter();
        }
        target.scrollIntoView();
    }

    search.addEventListener('input', update);
    group.addEventListener('change', update);
    document.getElementById('reset').addEventListener('click', function () {
        search.value = '';
        group.value = '';
        update();
        search.focus();
    });
    document.querySelector('.filters').hidden = false;
    window.addEventListener('hashchange', showLinkedNode);
    filter();
    showLinkedNode();
}());
