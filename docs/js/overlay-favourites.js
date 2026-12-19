(function () {
  'use strict';
  var key = 'ssn-overlay-favourites';
  var shelf = document.getElementById('overlay-favourites');
  if (!shelf) return;
  var list = shelf.querySelector('ul');
  var status = document.getElementById('favourites-status');
  var saved = [];
  var studioEditor = '../overlays/editor.html';
  if (window.SSNSiteSourceURL) studioEditor = window.SSNSiteSourceURL(studioEditor);
  var studioReturn = '';
  var memoryOnly = false;

  function read() {
    if (memoryOnly) return;
    try {
      var entries = JSON.parse(localStorage.getItem(key) || '[]');
      saved = Array.isArray(entries) ? entries.filter(function (item) {
        return item && (item.kind === 'live' || item.kind === 'studio') &&
          typeof item.path === 'string' && typeof item.name === 'string';
      }) : [];
    } catch (error) { saved = []; }
  }
  function id(item) { return item.kind + ':' + item.path; }
  function selected(value) { return saved.some(function (item) { return id(item) === value; }); }
  function mark(button) {
    var pressed = selected(button.dataset.favouriteId);
    button.setAttribute('aria-pressed', String(pressed));
    button.textContent = pressed ? '★' : '☆';
    button.title = pressed ? 'Remove from favourites' : 'Add to favourites';
  }
  function draw() {
    list.textContent = '';
    shelf.hidden = !saved.length;
    saved.forEach(function (item, index) {
      var row = document.createElement('li');
      var link = document.createElement('a');
      if (item.kind === 'studio') link.href = studioEditor + '?' + item.path + studioReturn;
      else {
        var livePage = document.getElementById('gallery-session') ? '' : '../docs/overlay-gallery.html';
        link.href = livePage + '#overlay=' + encodeURIComponent(item.path);
      }
      link.textContent = item.name;
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.title = 'Remove ' + item.name + ' from favourites';
      remove.setAttribute('aria-label', remove.title);
      remove.addEventListener('click', function () {
        change(item, false);
        var next = list.children[Math.min(index, list.children.length - 1)];
        (next ? next.querySelector('button') : document.querySelector('input[type="search"]')).focus();
      });
      row.appendChild(link);
      row.appendChild(remove);
      list.appendChild(row);
    });
    document.querySelectorAll('.overlay-star').forEach(mark);
  }
  function change(item, add) {
    read();
    saved = saved.filter(function (entry) { return id(entry) !== id(item); });
    if (add) saved.unshift(item);
    try { localStorage.setItem(key, JSON.stringify(saved)); }
    catch (error) {
      memoryOnly = true;
      status.textContent = 'Favourites are available for this visit. Your browser could not save them.';
    }
    draw();
  }

  // Read the selected variant at click time. Only catalogue paths are saved.
  window.overlayFavouriteButton = function (getItem) {
    var button = document.createElement('button');
    button.className = 'overlay-star';
    button.type = 'button';
    function update() {
      var item = getItem();
      button.dataset.favouriteId = id(item);
      button.setAttribute('aria-label', 'Favourite ' + item.name);
      mark(button);
    }
    button.addEventListener('click', function () {
      var item = getItem();
      change(item, button.getAttribute('aria-pressed') !== 'true');
    });
    update();
    return { button: button, update: update };
  };
  function refresh() { read(); draw(); }
  window.setStudioFavouriteReturn = function (filters) {
    var fragment = '#gallery=' + encodeURIComponent(filters);
    if (fragment === studioReturn) return;
    studioReturn = fragment;
    if (saved.length) draw();
  };
  window.addEventListener('storage', function (event) {
    if (event.key === key || event.key === null) refresh();
  });
  window.addEventListener('pageshow', function (event) { if (event.persisted) refresh(); });
  refresh();
})();
