/* ES5 only. The heart on a piece in Inspo, the Saved page, and sending a work to the owner's phone. The Kindle's scripts write
   saved.js, which calls gotSaved; without it, as on the public site or with older scripts, nothing of this shows.
   What is saved, and the name of the phone's channel, stay on the Kindle: never publish them. */
(function () {
  var ROW = 3, queue = [], busy = false, doc = null, leaving = null, waiting = '', listening = false, sending = '';
  function el(id) { return document.getElementById(id); }
  function make(name, className, text) {
    var node = document.createElement(name);
    if (className) { node.className = className; }
    if (text) { node.appendChild(document.createTextNode(text)); }
    return node;
  }
  /* JSON of a text, on one line and in ASCII. */
  window.ascii = function (value) {
    return JSON.stringify(value).replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); });
  };
  function words(doc, className) { var node = doc.querySelector(className); return node ? node.textContent : ''; }
  /* The same piece always gets the same name. */
  function nameOf(doc) {
    var all = [doc.getAttribute('data-title'), words(doc, '.from'), words(doc, '.date')].join('|'), a = 5381, b = 52711, i;
    for (i = 0; i < all.length; i++) { a = (a * 33 + all.charCodeAt(i)) % 4294967296; b = (b * 31 + all.charCodeAt(i)) % 4294967296; }
    return 's' + a.toString(36) + b.toString(36);
  }
  function kindOf(doc) { return doc.className.indexOf(' work') > 0 ? 'work' : doc.className.indexOf(' poem') > 0 ? 'poem' : 'article'; }
  function find(id) { for (var i = 0; window.SAVED && i < SAVED.length; i++) { if (SAVED[i].id === id) { return i; } } return -1; }

  /* What the Kindle keeps of a piece. Its pictures are copied, because the stream throws its own away. */
  function pack(doc) {
    var id = nameOf(doc), kind = kindOf(doc), copy = doc.cloneNode(true), files = [], photos, i, head;
    function take(file, name) { files.push(name + '|' + file); return 'saved-' + name; }
    if (kind === 'work') {
      photos = copy.querySelector('.frame img');
      photos.setAttribute('src', take(photos.getAttribute('src').replace(/\?.*$/, ''), id + '-w.jpg'));
    }
    for (photos = copy.querySelectorAll('.photo'), i = 0; i < photos.length; i++) {
      photos[i].setAttribute('data-file', take(photos[i].getAttribute('data-file'), id + '-' + i + '.jpg'));
      photos[i].removeAttribute('style');
      photos[i].firstChild.innerHTML = '';
      photos[i].firstChild.removeAttribute('style');
    }
    head = { id: id, kind: kind, title: doc.getAttribute('data-title') || '', by: kind === 'article' ? words(doc, '.from') : words(doc, '.date').split(' \u00b7 ')[0] };
    if (kind === 'work') { head.picture = 'saved-' + id + '-w.jpg'; }
    return { id: id, one: head, head: ascii(head), files: files, /* serve.sh wants id and kind first in head */
      text: ascii({ look: doc.className, title: head.title, line: doc.getAttribute('data-line') || '', page: doc.getAttribute('data-page') || '', html: copy.innerHTML }) };
  }
  /* One thing at a time, or a quick second tap could overtake the first. */
  function next() {
    if (busy || !queue.length) { return; }
    busy = true;
    queue.shift()(function () { busy = false; next(); });
  }
  function keep(doc) {
    var piece = pack(doc);
    SAVED.push(piece.one);
    queue.push(function (done) {
      DEVICE.keep(piece, function (how) {
        if (how !== 'ok') {
          if (find(piece.id) >= 0) { SAVED.splice(find(piece.id), 1); }
          DEVICE.note('could not save a piece');
          draw();
        }
        done();
      });
    });
    next();
  }
  function drop(id) {
    if (find(id) >= 0) { SAVED.splice(find(id), 1); }
    queue.push(function (done) { DEVICE.unkeep(id, done); });
    next();
  }
  function draw() {
    var on = doc.className.indexOf(' article') > 0 && window.SAVED && window.DEVICE, id = on && nameOf(doc);
    el('origin').innerHTML = '';
    el('origin').appendChild(document.createTextNode(words(doc, '.from')));
    el('own').className = on || canDefine() ? 'on' : '';
    el('heart').className = !on ? '' : find(id) >= 0 && leaving !== id ? 'on full' : 'on';
    el('all').className = window.SAVED && window.DEVICE ? 'on' : '';
    el('send').className = on && doc.getAttribute('data-page') ? 'on ' + sending : '';
  }
  /* how: busy, sent or nothing, and a word only when something went wrong. */
  function tell(how, trouble) { sending = how; el('send').getElementsByTagName('span')[0].innerHTML = trouble || ''; draw(); }
  window.gotSaved = function (list, phone) { window.SAVED = list; listening = phone; };
  window.savedArt = function () {
    for (var i = 0; window.SAVED && i < SAVED.length; i++) { if (SAVED[i].kind === 'work') { return true; } }
    return false;
  };
  /* For app.js, whenever a page opens, before it is laid out. A saved piece whose heart was emptied goes only when the reader
     leaves it, so a second tap can still fill the heart. */
  window.showHeart = function (now) {
    var gone = leaving;
    if (gone && now !== doc && now.id !== 'poet' && now.id !== 'kept') { leaving = null; drop(gone); if (now.id === 'saved') { showSaved(); } }
    if (now === doc) { draw(); return; }
    doc = now;
    tell('');
  };
  window.heart = function () {
    var id = nameOf(doc);
    if (doc.id === 'kept') { leaving = leaving ? null : id; } else if (find(id) >= 0) { drop(id); } else { keep(doc); }
    draw();
    return false;
  };

  /* The newest first. */
  window.showSaved = function () {
    var page = el('saved'), row, i, one, tile;
    page.innerHTML = '';
    page.appendChild(make('h1', '', 'Saved'));
    if (!SAVED.length) { page.appendChild(make('p', '', 'Nothing here yet. Tap the heart on a piece in Inspo to keep it.')); }
    for (i = 0; i < SAVED.length; i++) {
      one = SAVED[SAVED.length - 1 - i];
      if (i % ROW === 0) { row = page.appendChild(make('div', 'wall')); }
      tile = row.appendChild(make('a'));
      tile.onclick = opener(one.id);
      if (one.picture) { tile.appendChild(make('u')).style.backgroundImage = 'url(' + one.picture + ')'; }
      else { tile.appendChild(make('b', '', one.title)); tile.appendChild(make('span', '', one.by)); }
    }
  };
  function opener(id) {
    return function () {
      var script = document.createElement('script');
      waiting = id;
      if (DEVICE.piece) { DEVICE.piece(id); return false; } /* the simulator has no files */
      script.src = 'saved-' + id + '.js?' + new Date().getTime();
      script.onload = script.onerror = function () { script.parentNode.removeChild(script); };
      document.body.appendChild(script);
      return false;
    };
  }
  window.gotPiece = function (id, piece) {
    var old = el('kept'), page, picture;
    if (waiting !== id || !el('saved').offsetHeight) { return; } /* the reader went elsewhere meanwhile */
    waiting = '';
    if (old) { old.parentNode.removeChild(old); }
    page = make('div', piece.look);
    page.id = 'kept';
    page.setAttribute('data-title', piece.title);
    if (piece.line) { page.setAttribute('data-line', piece.line); }
    if (piece.page) { page.setAttribute('data-page', piece.page); }
    page.innerHTML = piece.html; /* what pack took from this page, where feeds only ever become text */
    el('view').insertBefore(page, el('word'));
    linkPoet(page);
    fitPoems(); /* the text size may have changed since */
    picture = page.querySelector('.frame img');
    if (picture) { picture.onerror = function () { DEVICE.note('a saved picture did not show'); }; }
    go('kept');
  };

  /* A notification with the museum's page, where the work is in color. The first time, it leads to how to set up the phone. */
  window.sendPiece = function () {
    var piece = doc;
    if (!listening) { return go('phone'); }
    if (sending) { return false; }
    tell('busy');
    DEVICE.send(doc.getAttribute('data-title'), words(doc, '.date') || 'Tap to see it in color', doc.getAttribute('data-page'), function (how) {
      if (doc !== piece) { return; }
      tell(how === 'ok' ? 'sent' : '', how === 'ok' ? '' : how === 'offline' ? 'Needs Wi-Fi' : 'Try again');
    });
    return false;
  };
  window.showPhone = function () {
    var page = el('phone'), channel, test;
    while (page.childNodes.length > 1) { page.removeChild(page.lastChild); }
    page.appendChild(make('p', '', 'Get the free app ntfy from the App Store and allow its notifications.'));
    page.appendChild(make('p', '', 'In the app, tap + and type this name:'));
    channel = page.appendChild(make('p', 'channel', '\u2026'));
    page.appendChild(make('p', '', 'Keep the name to yourself: anyone who knows it can see what you send.'));
    test = page.appendChild(make('a', 'try', 'Send a test'));
    test.onclick = function () {
      test.innerHTML = 'Sending';
      DEVICE.send('Hello from your Kindle', 'Art you send will arrive like this.', 'https://www.artic.edu/artworks/24645', function (how) {
        test.innerHTML = how === 'ok' ? 'Sent. Look at your phone.' : how === 'offline' ? 'Needs Wi-Fi. Tap to try again' : 'That did not work. Tap to try again';
      });
      return false;
    };
    DEVICE.phone(function (name) {
      if (name) { listening = true; }
      channel.innerHTML = '';
      channel.appendChild(document.createTextNode(name || 'The Kindle gave no name. Come back in a moment.'));
      if (page.offsetHeight) { relay(); }
    });
  };
}());
