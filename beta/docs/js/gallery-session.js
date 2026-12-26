// An SSN popup opens a new gallery tab with its session in the URL fragment.
// Keep it across Studio and Live overlays in that tab, including on reload.
(function () {
  var key = 'ssn-gallery-session';
  var fragment = new URLSearchParams(location.hash.slice(1));
  var credentials = new URLSearchParams();
  if (fragment.has('session')) {
    credentials.set('session', fragment.get('session'));
    if (fragment.get('password')) credentials.set('password', fragment.get('password'));
    // Marks a session SSN handed over, as opposed to one typed into a Studio editor in this tab.
    credentials.set('from', 'ssn');
    fragment.delete('session');
    fragment.delete('password');
    var rest = fragment.toString();
    history.replaceState(history.state, '', location.pathname + location.search + (rest ? '#' + rest : ''));
    try { sessionStorage.setItem(key, credentials.toString()); } catch (_) {}
  } else {
    try { credentials = new URLSearchParams(sessionStorage.getItem(key) || ''); } catch (_) {}
  }
  document.addEventListener('DOMContentLoaded', function () {
    var session = document.getElementById('gallery-session');
    if (!session) return;
    var password = document.getElementById('gallery-password');
    var note = document.getElementById('gallery-session-note');
    // data-ssn-filled marks a session the page was given (here, or by docs/js/gallery-autofill.js) and that is still
    // the one in the box. The page says so, because the box itself only shows dots.
    function tell() {
      if (note) note.hidden = !(session.value && session.hasAttribute('data-ssn-filled'));
    }
    // A visitor who edits the fields takes over from SSN for this visit.
    function edited(event) {
      if (event.isTrusted && !session.hasAttribute('data-imported')) {
        session.removeAttribute('data-ssn-filled');
        try { sessionStorage.removeItem(key); } catch (_) {}
      }
      tell();
    }
    session.addEventListener('input', edited);
    password.addEventListener('input', edited);
    if (credentials.get('session') && !session.hasAttribute('data-imported')) {
      session.value = credentials.get('session');
      password.value = credentials.get('password') || '';
      session.setAttribute('data-ssn-filled', '');
      session.dispatchEvent(new Event('input'));
    }
  });
})();
