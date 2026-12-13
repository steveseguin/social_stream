(function () {
    'use strict';
    var siteRoot = new URL('../../', document.currentScript.src);
    if (siteRoot.origin === 'https://beta.socialstream.ninja' && !document.querySelector('script[data-doc-media]')) {
        var mediaScript = document.createElement('script');
        mediaScript.src = new URL('shared/utils/hostedAssets.js', siteRoot).href;
        mediaScript.setAttribute('data-doc-media', '');
        document.head.appendChild(mediaScript);
    }
    var translations;
    function t(label, values) {
        if (window.SSNSiteLanguage) return window.SSNSiteTranslate(label, values);
        if (!translations) {
            var config = document.getElementById('ssn-site-language');
            if (config) {
                try { translations = JSON.parse(config.textContent); } catch (_) { translations = {}; }
            }
        }
        var result = translations && Object.prototype.hasOwnProperty.call(translations, label) ? translations[label] : label;
        if (values) result = result.replace(/\{(\d+)\}/g, function (match, index) {
            return index < values.length ? String(values[index]) : match;
        });
        return result;
    }
    if (!window.SSNSiteTranslate) window.SSNSiteTranslate = t;
    var media = window.matchMedia('(prefers-color-scheme: dark)');
    function preference() { try { return localStorage.getItem('darkMode'); } catch (_) { return null; } }
    function apply(dark, save) {
        document.documentElement.classList.toggle('dark-mode', dark);
        document.documentElement.classList.toggle('light-mode', !dark);
        if (document.body) document.body.classList.toggle('dark-mode', dark);
        if (save) { try { localStorage.setItem('darkMode', String(dark)); } catch (_) {} }
        document.querySelectorAll('.site-theme').forEach(function (button) {
            button.setAttribute('aria-label', t(dark ? 'Switch to light theme' : 'Switch to dark theme'));
        });
        var readerTheme = document.getElementById('themeToggle');
        if (readerTheme) { readerTheme.textContent = t(dark ? 'Light mode' : 'Dark mode'); readerTheme.setAttribute('aria-pressed', String(dark)); }
    }
    function defaultDark() { return media.matches; }
    var saved = preference(); apply(saved === null ? defaultDark() : saved === 'true', false);
    window.SSNSiteTheme = { apply: apply };
    document.addEventListener('DOMContentLoaded', function () {
        // Give older guide screenshots the same full-size link as newer figures.
        document.querySelectorAll('figure.guide-figure > img, figure.guide-shot > img, .guide-card > img.guide-image').forEach(function (image) {
            if (!image.getAttribute('src') || image.closest('a, button')) return;
            var link = document.createElement('a');
            link.className = 'guide-image-link';
            link.href = image.src;
            image.parentNode.insertBefore(link, image);
            link.appendChild(image);
        });
        var actions = document.querySelector('.site-header .site-actions');
        var alternate = document.querySelector('meta[name="ssn-language-alternate"]');
        if (actions && alternate && !document.querySelector('[data-site-language-picker]')) {
            var languageLink = document.createElement('a');
            languageLink.href = new URL(alternate.content, location.href).href;
            languageLink.className = 'site-language-link';
            languageLink.lang = alternate.getAttribute('data-lang');
            languageLink.hreflang = languageLink.lang;
            languageLink.textContent = alternate.getAttribute('data-label');
            actions.insertBefore(languageLink, actions.querySelector('.site-theme'));
        }
        var picker = document.querySelector('.site-header [data-site-language-picker]');
        if (actions && picker) actions.insertBefore(picker, actions.querySelector('.site-theme'));
        document.querySelectorAll('.site-language-link').forEach(function (languageLink) {
            var languageUrl = new URL(languageLink.href, location.href);
            function updateLanguageUrl() {
                languageUrl.search = location.search;
                languageUrl.hash = location.hash;
                languageLink.href = languageUrl.href;
            }
            updateLanguageUrl();
            // Download tabs change the hash without firing hashchange.
            languageLink.addEventListener('click', updateLanguageUrl);
        });
        apply(document.documentElement.classList.contains('dark-mode'), false);
        var toggle = document.querySelector('.site-menu'), nav = document.getElementById('ssn-site-nav');
        function open(value) {
            nav.classList.toggle('is-open', value); toggle.setAttribute('aria-expanded', String(value));
            toggle.setAttribute('aria-label', t(value ? 'Close navigation menu' : 'Open navigation menu'));
            toggle.querySelector('span').textContent = value ? '\u2715' : '\u2630';
        }
        if (toggle && nav) {
            var header = nav.closest('.site-header');
            function fitNavigation() {
                header.classList.remove('site-nav-compact');
                if (window.innerWidth <= 1050) return;
                var items = Array.from(nav.children);
                var gap = parseFloat(getComputedStyle(nav).columnGap) || 0;
                var needed = items.reduce(function (width, item) { return width + item.getBoundingClientRect().width; }, 0);
                if (needed + gap * (items.length - 1) + 32 > nav.clientWidth) {
                    header.classList.add('site-nav-compact');
                } else {
                    open(false);
                }
            }
            toggle.addEventListener('click', function () { open(toggle.getAttribute('aria-expanded') !== 'true'); });
            nav.addEventListener('click', function (event) { if (event.target.closest('a')) open(false); });
            document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && nav.classList.contains('is-open')) { open(false); toggle.focus(); } });
            document.addEventListener('click', function (event) { if (!event.target.closest('.site-header') || event.target.closest('[data-site-language-picker]')) open(false); });
            window.addEventListener('resize', fitNavigation);
            fitNavigation();
            if (document.fonts) document.fonts.ready.then(fitNavigation);
        }
        document.querySelectorAll('.site-theme').forEach(function (button) { button.onclick = function () { apply(!document.documentElement.classList.contains('dark-mode'), true); }; });
        var year = document.getElementById('current-year'); if (year) year.textContent = new Date().getFullYear();
    });
    function changed() { if (preference() === null) apply(defaultDark(), false); }
    if (media.addEventListener) media.addEventListener('change', changed); else if (media.addListener) media.addListener(changed);
    window.addEventListener('storage', function (event) { if (event.key === 'darkMode') apply(event.newValue === null ? defaultDark() : event.newValue === 'true', false); });
})();
