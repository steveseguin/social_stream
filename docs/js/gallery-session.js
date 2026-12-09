// An SSN popup opens a new gallery tab with its session in the URL fragment.
// Keep it across Studio and Live overlays in that tab, including on reload.
(function () {
  var key = 'ssn-gallery-session';
  var fragment = new URLSearchParams(location.hash.slice(1));
  var credentials = new URLSearchParams();
  if (fragment.has('session')) {
    credentials.set('session', fragment.get('session'));
    if (fragment.get('password')) credentials.set('password', fragment.get('password'));
    fragment.delete('session');
    fragment.delete('password');
    var rest = fragment.toString();
    history.replaceState(history.state, '', location.pathname + location.search + (rest ? '#' + rest : ''));
    try { sessionStorage.setItem(key, credentials.toString()); } catch (_) {}
  } else {
    try { credentials = new URLSearchParams(sessionStorage.getItem(key) || ''); } catch (_) {}
  }
  if (credentials.get('session')) {
    document.addEventListener('DOMContentLoaded', function () {
      var session = document.getElementById('gallery-session');
      if (!session) return;
      var password = document.getElementById('gallery-password');
      session.value = credentials.get('session');
      password.value = credentials.get('password') || '';
      session.dispatchEvent(new Event('input'));
      // A visitor who edits the fields takes over from the popup for this visit.
      function forgetPopupSession() {
        try { sessionStorage.removeItem(key); } catch (_) {}
      }
      session.addEventListener('input', forgetPopupSession, { once: true });
      password.addEventListener('input', forgetPopupSession, { once: true });
    });
  }
})();
