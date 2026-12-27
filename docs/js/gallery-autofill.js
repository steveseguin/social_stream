// Runs in the extension's isolated world, or on the hosted gallery and Studio editor inside SSApp.
// It gives those pages the visitor's own SSN session, so nobody has to find and paste it.
(function () {
  'use strict';
  if (window.top !== window || (location.origin !== 'https://socialstream.ninja' && location.origin !== 'https://beta.socialstream.ninja')) return;
  var galleryPath = location.pathname;
  var editor = /^\/(?:beta\/)?overlays\/editor\.html$/.test(galleryPath);
  if (!editor && !/^\/(?:beta\/)?(?:(?:es|pt-br|ru|fr|de|ja|zh-cn|zh-tw|it|pl|ko|uk|ar|tr|cs|th|et)\/)?docs\/overlay-gallery\.html$/.test(galleryPath)) return;
  // docs/js/gallery-session.js owns this key and its format: the session this tab knows.
  var key = 'ssn-gallery-session';

  // Tells the editor there is news about the session. "offered" means SSN may hold one the page has not been given.
  function announce(offered) {
    if (!editor) return;
    if (offered) document.documentElement.setAttribute('data-ssn-session', 'offered');
    else document.documentElement.removeAttribute('data-ssn-session');
    document.dispatchEvent(new Event('ssn-session-offer'));
  }

  // Leaves SSN's session where the Studio editor looks for it. A session the visitor typed into an editor in this
  // tab is theirs and stays, unless they ask for SSN's by pressing the editor's button.
  function share(values, asked) {
    try {
      var stored = new URLSearchParams(sessionStorage.getItem(key) || '');
      if (!asked && stored.get('session') && stored.get('from') !== 'ssn') return;
      var known = new URLSearchParams();
      if (values && values.streamID) {
        known.set('session', values.streamID);
        if (values.password) known.set('password', values.password);
        known.set('from', 'ssn');
      } else if (asked) return;
      if (known.toString() === stored.toString()) return;
      if (known.get('session')) sessionStorage.setItem(key, known.toString());
      else sessionStorage.removeItem(key);
    } catch (_) {}
  }

  // The gallery's own boxes. They are filled, and later brought up to date, while they hold nothing the visitor typed.
  var edited = false, filled = null;
  function fill(values) {
    var session = document.getElementById('gallery-session');
    var password = document.getElementById('gallery-password');
    if (editor || edited || !session || session.hasAttribute('data-imported') || !password || !values || !values.streamID) return;
    var next = { session: values.streamID, password: values.password || '' };
    var given = session.hasAttribute('data-ssn-filled') || (filled && session.value === filled.session && password.value === filled.password);
    if (!given && (session.value || password.value)) return;
    filled = next;
    if (session.value === next.session && password.value === next.password && session.hasAttribute('data-ssn-filled')) return;
    session.value = next.session;
    password.value = next.password;
    // docs/js/gallery-session.js shows its "filled in for you" note while this is set.
    session.setAttribute('data-ssn-filled', '');
    session.dispatchEvent(new Event('input'));
  }
  function give(values, asked) {
    if (location.pathname !== galleryPath) return;
    share(values, asked);
    fill(values);
  }
  // After the page's own scripts have set up and filled the boxes from what the tab already knew.
  function whenDrawn(run) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 0); });
    else setTimeout(run, 0);
  }
  if (!editor) {
    document.addEventListener('input', function (event) {
      if (event.isTrusted && event.target.matches && event.target.matches('#gallery-session, #gallery-password, #gallery-copy-setup input') &&
          !document.getElementById('gallery-session').hasAttribute('data-imported')) edited = true;
    }, true);
  }

  // This listener runs in the extension's isolated world or in the desktop gallery.
  // Only a real press on the editor's Apply button can request a preset change.
  var extension = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.storage;
  if (!editor && (extension || typeof window.ssappApplyChatPreset === 'function')) {
    function enableApply() {
      document.documentElement.setAttribute('data-ssn-apply', '');
    }
    if (document.documentElement) enableApply();
    else document.addEventListener('DOMContentLoaded', enableApply);
    window.addEventListener('click', function (event) {
      if (!event.isTrusted || location.pathname !== galleryPath) return;
      var button = document.getElementById('gallery-apply');
      if (!button || button.hidden || button.disabled || !button.contains(event.target)) return;
      if (!document.getElementById('gallery-fields').reportValidity()) return;
      var status = document.getElementById('gallery-edit-status');
      var path = button.dataset.preset, design = button.dataset.design;
      button.disabled = true;
      function finish(ok) {
        button.disabled = false;
        if (button.dataset.preset !== path || button.dataset.design !== design) return;
        if (ok && Number(new URLSearchParams(design).get('showtime')) > 999999) {
          status.textContent = 'Other settings applied. Copy the OBS link to keep the longer hide time.';
          return;
        }
        status.textContent = ok ? 'Matching settings applied. Copy the OBS link for the complete design.' :
          'Could not update the popup. Open SSN and try again.';
      }
      if (extension) {
        chrome.runtime.sendMessage({cmd: 'applyChatPreset', path: path, design: design}, function (response) {
          finish(!chrome.runtime.lastError && response && response.saved);
        });
      } else {
        window.ssappApplyChatPreset(path, design).then(finish, function () { finish(false); });
      }
    }, true);
  }

  if (typeof chrome !== 'undefined' && chrome && chrome.runtime && chrome.runtime.id && chrome.storage && chrome.storage.sync) {
    // The extension knows the session as soon as the page starts, and hears when it changes in the popup.
    var saved = {};
    var store = chrome.runtime.id === 'cppibjhfemifednoimlblfcmjgfhfjeg';
    function receive(values) {
      if (chrome.runtime.lastError || !values) return;
      saved = values;
      share(saved);
      announce(!!saved.streamID);
      whenDrawn(function () { give(saved); });
    }
    function readActiveSession() {
      chrome.runtime.sendMessage({ type: 'storeGallerySession' }, receive);
    }
    if (store) readActiveSession();
    else chrome.storage.sync.get(['streamID', 'password'], receive);
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (store) {
        if ((area === 'local' && changes.ssnDeviceSession) ||
            (area === 'sync' && (changes.streamID || changes.password || changes.ssnPassword))) readActiveSession();
        return;
      }
      if (area !== 'sync' || (!changes.streamID && !changes.password)) return;
      if (changes.streamID) saved.streamID = changes.streamID.newValue;
      if (changes.password) saved.password = changes.password.newValue;
      give(saved);
      announce(!!saved.streamID);
    });
    // Pressing the editor's "Use my session ID" asks for SSN's session, whatever the tab knew before.
    window.addEventListener('click', function (event) {
      if (!event.isTrusted || !event.target.closest || !event.target.closest('.ssn-session-offer')) return;
      give(saved, true);
    }, true);
  } else if (typeof window.ssappGallerySession === 'function') {
    // The app answers only while something on the page is being pressed, so the first press anywhere fetches the
    // session, and later presses pick up a change. Until then the editor is told there may be one to ask for.
    var readSession = window.ssappGallerySession, asked = 0;
    announce(true);
    var pressed = function (event) {
      if (!event.isTrusted || location.pathname !== galleryPath || event.button > 1 || !event.target.closest) return;
      var button = !!event.target.closest('.ssn-session-offer');
      // Copy and Open need the values during the press; other presses ask at most every few seconds.
      var live = button || !!event.target.closest('.gallery-copy, .gallery-open, .gallery-use-set, #gallery-setup > summary');
      if (!live && Date.now() - asked < 5000) return;
      asked = Date.now();
      var values = readSession();
      give(values, button);
      if (editor) announce(!values || !values.streamID ? false : document.documentElement.getAttribute('data-ssn-session') === 'offered');
    };
    window.addEventListener('click', pressed, true);
    window.addEventListener('auxclick', pressed, true);
  }
})();
