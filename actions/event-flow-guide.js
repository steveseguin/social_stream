// Restore expanded examples before the browser restores the scroll position.
(function () {
    'use strict';

    function openSections() {
        return (history.state && history.state.openFlowSections) || [];
    }

    function saveSections() {
        var expanded = Array.from(document.querySelectorAll('main details[open] > summary'), function (summary) {
            return summary.textContent;
        });
        if (JSON.stringify(expanded) === JSON.stringify(openSections())) return;
        history.replaceState(Object.assign({}, history.state, { openFlowSections: expanded }), '');
    }

    var saved = openSections();
    document.querySelectorAll('main details').forEach(function (section) {
        if (saved.includes(section.querySelector('summary').textContent)) section.open = true;
        section.addEventListener('toggle', saveSections);
    });

    // Following a section link creates a new history entry.
    window.addEventListener('hashchange', saveSections);
}());
