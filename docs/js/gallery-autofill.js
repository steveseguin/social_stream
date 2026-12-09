// Runs in the extension's isolated world, or on the hosted gallery inside SSApp.
(function () {
  'use strict';
  if (window.top !== window || (location.origin !== 'https://socialstream.ninja' && location.origin !== 'https://beta.socialstream.ninja')) return;
  var galleryPath = location.pathname;
  if (!/^\/(?:beta\/)?(?:(?:es|pt-br|ru|fr|de|ja|zh-cn|zh-tw|it|pl|ko|uk|ar|tr|cs|th|et)\/)?docs\/overlay-gallery\.html$/.test(galleryPath)) return;

  var readSession;
  if (window.chrome && chrome.runtime && chrome.runtime.id && chrome.storage && chrome.storage.sync) {
    // Copy and Open need the values during the click, while clipboard and tab access are available.
    var saved = {};
    chrome.storage.sync.get(['streamID', 'password'], function (values) {
      if (!chrome.runtime.lastError && values) saved = values;
    });
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'sync') return;
      if (changes.streamID) saved.streamID = changes.streamID.newValue;
      if (changes.password) saved.password = changes.password.newValue;
    });
    readSession = function () { return saved; };
  } else if (typeof window.ssappGallerySession === 'function') {
    readSession = window.ssappGallerySession;
  } else return;

  var edited = false;
  document.addEventListener('input', function (event) {
    if (event.target.matches && event.target.matches('#gallery-session, #gallery-password, #gallery-copy-setup input')) edited = true;
  }, true);

  function fillForLiveAction(event) {
    if (!event.isTrusted || edited || location.pathname !== galleryPath || event.button > 1 || !event.target.closest) return;
    if (!event.target.closest('.gallery-copy, .gallery-open, .gallery-use-set, #gallery-setup > summary')) return;
    var session = document.getElementById('gallery-session');
    var password = document.getElementById('gallery-password');
    if (!session || !password || session.value || password.value) return;
    var values = readSession();
    if (!values || !values.streamID) return;
    session.value = values.streamID;
    password.value = values.password || '';
    session.dispatchEvent(new Event('input'));
  }
  window.addEventListener('click', fillForLiveAction, true);
  window.addEventListener('auxclick', fillForLiveAction, true);
})();
