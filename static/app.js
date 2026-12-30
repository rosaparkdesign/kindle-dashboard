/* ES5 only. One page holds everything: the news list, each story, and the game; one "doc" shows at a time.
   Long docs turn like book pages, which suits e-ink better than scrolling. */
(function () {
  var STORIES = 7, EDGE = 72; /* a tap this close to the top goes home */
  var INSPO = { saved: 'home', kept: 'saved', poet: 'reads' }; /* the Saved page, a piece opened from it, and the page about a poet (showPoet says from which poem), and where each leads back to */
  var SHEETS = { settings: 'home', networks: 'settings', password: 'networks', phone: 'settings' }; /* settings pages, and where each leads back to */
  var parent, doc, page = 0, pages = {}, places = {}, article, swiped = 0, view, spacer, starts, ends, height;
  function now() { return new Date().getTime(); }
  function el(id) { return document.getElementById(id); }

  /* Work out where each screen starts, so no headline or line of text is cut in half. */
  function measure() {
    var line = +doc.getAttribute('data-line') || window.LINE, blocks = [], node, i, top, bottom, start = 0, cut, whole;
    for (node = doc.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 1 && node.offsetHeight) { blocks.push(node); }
    }
    height = view.clientHeight;
    starts = [0];
    ends = [];
    for (i = 0; i < blocks.length; i++) {
      top = blocks[i].offsetTop;
      bottom = top + blocks[i].offsetHeight;
      while (bottom > start + height) {
        whole = blocks[i].nodeName !== 'P' && blocks[i].nodeName !== 'BLOCKQUOTE';
        cut = whole ? top : top + Math.max(0, Math.floor((start + height - top) / line)) * line;
        if (cut <= start) { cut = start + height; }
        ends.push(cut);
        starts.push(cut);
        start = cut;
      }
    }
    ends.push(start + height);
  }
  function show() {
    closeWord();
    view.scrollTop = starts[page];
    el('mask').style.height = Math.max(0, starts[page] + height - ends[page]) + 'px';
  }
  /* Fit the current doc to the screen, whose height changes when the Kindle's toolbar comes or goes. */
  function lay() {
    height = view.clientHeight;
    spacer.style.height = height + 'px'; /* room for the last page to start where it should */
    if (doc.id === 'news') { fitNews(height); }
    if (GAMES[doc.id]) { GAMES[doc.id].fit(height); }
    if (doc.id === 'home') { doc.firstChild.style.height = height + 'px'; }
    if (doc.id === 'settings') { fitSettings(height); }
    if (doc.className.indexOf(' work') > 0) { hang(doc); }
    measure();
  }
  /* A work of art or design gets one screen: the words take what they need, and the picture the rest. */
  function hang(doc) {
    var frame = doc.querySelector('.frame'), picture = frame.firstChild, room;
    frame.style.height = '0';
    room = Math.max(260, height - doc.offsetHeight);
    frame.style.height = frame.style.lineHeight = room + 'px';
    picture.style.maxHeight = room + 'px';
  }
  window.go = function (name) {
    var again, tab;
    if (name === 'reads') { name = article; }
    if (!el(name)) { return false; }
    el('more').className = '';
    again = doc && doc.id === name;
    if (name === 'poet' && doc && !again) { INSPO.poet = doc.id === 'kept' ? 'kept' : 'reads'; }
    if (doc) { pages[doc.id] = page; places[doc.id] = place(); doc.style.display = 'none'; }
    doc = el(name);
    tab = INSPO[name] ? 'reads' : doc.className.indexOf('article') > 0 ? 'reads' : GAMES[name] ? 'word' : name === 'home' ? name : SHEETS[name] ? 'settings' : name === 'shelf' ? 'books' : 'news';
    if (tab === 'reads' && !INSPO[name]) { article = name; sawPiece(name); }
    document.body.className = INSPO[name] || doc.className.indexOf('fromnews') > 0 ? 'story' : tab;
    /* Pages that open from another one get a way back to it. */
    parent = INSPO[name] ? INSPO[name] : document.body.className === 'story' ? 'news' : tab === 'settings' ? SHEETS[name] : tab === 'word' && name !== 'games' ? 'games' : '';
    el('top').className = parent ? 'on' : '';
    el('tab-news').className = tab === 'news' ? 'on' : '';
    el('tab-reads').className = tab === 'reads' ? 'on' : '';
    el('tab-word').className = tab === 'word' ? 'on' : '';
    el('tab-books').className = tab === 'books' ? 'on' : '';
    if (GAMES[name]) { GAMES[name].show(); }
    if (name === 'home') { showHome(); }
    if (name === 'settings') { showSettings(); }
    if (name === 'news') { showNews(); }
    if (name === 'networks') { showNetworks(); }
    if (name === 'password') { showPassword(); }
    if (name === 'shelf') { showShelf(); }
    if (name === 'saved') { showSaved(); }
    if (name === 'phone') { showPhone(); }
    showHeart(doc);
    closeWord();
    doc.style.display = 'block';
    lay();
    /* Lists and articles reopen where you left them; tapping the tab you are on starts over. */
    page = again || (document.body.className === 'story' && name !== 'saved') ? 0 : Math.min(pages[name] || 0, starts.length - 1);
    if (page && places[name].line !== window.LINE) { find(places[name]); } /* the text size has changed since */
    show();
    showPhotos(doc);
    return false;
  };
  /* A photo that doesn't fit on what is left of a screen moves on past the next words, so no large gap is left before it. */
  function fill() {
    var photos = doc.querySelectorAll('.photo'), i, tries, next, at;
    for (i = 0; i < photos.length; i++) {
      for (tries = 0; tries < 6 && photos[i].offsetHeight; tries++) {
        measure();
        at = ends.indexOf(photos[i].offsetTop);
        if (at < 0 || starts[at] + height - ends[at] < 60) { break; }
        next = photos[i].nextSibling;
        while (next && /^H\d$/.test(next.nodeName)) { next = next.nextSibling; } /* never between a heading and its text */
        if (!next || (next.nodeName !== 'P' && next.nodeName !== 'BLOCKQUOTE')) { break; }
        doc.insertBefore(photos[i], next.nextSibling);
      }
    }
    measure();
  }
  /* The words at the top of the screen, and the page they are on once the layout has changed. */
  function place() {
    var node = doc.firstChild, top = starts[page];
    while (node && (node.nodeType !== 1 || node.offsetTop + node.offsetHeight <= top)) { node = node.nextSibling; }
    return { node: page ? node : null, part: node ? Math.max(0, top - node.offsetTop) / node.offsetHeight : 0, line: window.LINE };
  }
  function find(was) {
    var at;
    if (!was.node) { return; }
    at = Math.ceil(was.node.offsetTop + was.part * was.node.offsetHeight);
    for (page = 0; page + 1 < starts.length && starts[page + 1] <= at;) { page++; }
  }
  /* Photos have come in while someone may be reading: change the page, and stay at the same words. */
  window.settle = function (change) {
    var was = place();
    if (!change()) { return; }
    lay();
    fill();
    find(was);
    show();
  };
  /* What the page shows has changed under it. */
  window.relay = function () { lay(); page = Math.min(page, starts.length - 1); show(); };
  /* The text size was changed on the settings page; every other page is laid out when it opens. */
  window.resized = function () { fitPoems(); relay(); };
  /* Where the reader is, or nothing in the middle of something. */
  window.reading = function () { return page === 0 ? doc.id : ''; };
  /* Pages with something to read, where a word can be looked up (define.js). */
  window.canDefine = function () { return /^(reads|story)$/.test(document.body.className) && doc.id !== 'saved'; };
  /* The menu behind the three dots on the home page. */
  window.more = function () { el('more').className = el('more').className ? '' : 'on'; return false; };
  window.back = function () { return go(parent || 'home'); };
  window.turn = function (by) {
    var to = Math.max(0, Math.min(starts.length - 1, page + by));
    if (to !== page) { page = to; show(); }
    else if (by > 0 && document.body.className === 'reads') { follow(1); } /* finished this one */
    return false;
  };
  /* The next piece in Inspo, which never ends, or the one before. */
  window.follow = function (by) {
    var name = nextPiece(article, by);
    if (!name) { return false; }
    pages[name] = 0;
    return go(name);
  };
  function swipe(dx, dy) {
    var sideways = Math.abs(dx) > Math.abs(dy), by = (sideways ? dx : dy) < 0 ? 1 : -1, kind = document.body.className;
    if (kind === 'reads' && !sideways) { follow(by); }
    else if ((kind === 'story' || kind === 'settings') && sideways && by < 0 && page === 0) { back(); }
    else { turn(by); }
  }
  window.swipe = swipe;
  /* Kindle apps get no touch or drag events. The Kindle names the direction the finger moved instead,
     through kindle.gestures, which kindle/daily/config.xml turns on. */
  function listenToKindle() {
    var ways = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    if (!window.kindle || !window.kindle.gestures) { return false; }
    window.kindle.gestures.onswipe = function (direction) {
      var way = ways[String(direction).toLowerCase()];
      if (!way || now() - swiped < 400) { return; }
      swiped = now();
      swipe(way[0], way[1]);
    };
    return true;
  }
  function listen() {
    var x, y;
    /* First of all: the top edge leads home from anywhere. Only the back arrow, the three dots and their menu, a piece's own heart and share, a word's meaning and News's refresh button keep their own taps. */
    document.addEventListener('click', function (e) {
      /* A tap anywhere else closes the menu, and does nothing more. */
      if (el('more').className && !el('more').contains(e.target) && !el('gear').contains(e.target)) { el('more').className = ''; e.preventDefault(); e.stopPropagation(); return; }
      if (e.clientY >= EDGE || now() - swiped < 600 || el('top').contains(e.target) || el('gear').contains(e.target) || el('more').contains(e.target) || el('own').contains(e.target) || el('meaning').contains(e.target) || el('renew').contains(e.target)) { return; }
      e.preventDefault();
      e.stopPropagation();
      if (doc.id !== 'home') { go('home'); }
    }, true);
    function down(e) { x = e.clientX; y = e.clientY; }
    function up(e) {
      var dx = e.clientX - x, dy = e.clientY - y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 60) { swiped = now(); swipe(dx, dy); }
    }
    view.addEventListener('touchstart', function (e) { down(e.touches[0]); }, false);
    view.addEventListener('touchmove', function (e) { e.preventDefault(); }, false);
    view.addEventListener('touchend', function (e) { up(e.changedTouches[0]); }, false);
    view.addEventListener('mousedown', down, false);
    view.addEventListener('mouseup', function (e) { if (now() - swiped > 600) { up(e); } }, false);
    view.addEventListener('dragstart', function (e) { e.preventDefault(); }, false);
    /* After a swipe, ignore the tap that some browsers add. A tap on text turns the page, as in a book. */
    view.addEventListener('click', function (e) {
      var node = e.target;
      if (now() - swiped < 600) { e.preventDefault(); e.stopPropagation(); return; }
      while (node && node !== view && node.nodeName !== 'A') { node = node.parentNode; }
      if (tapWord(e.clientX, e.clientY, node === view ? act : null)) { e.preventDefault(); e.stopPropagation(); return; }
      if (node === view) { act(); }
      function act() {
        /* In Inspo, the bottom quarter leads to the next article, like a swipe up. */
        if (doc.id === 'home') { nextFact(); }
        else if (document.body.className === 'reads' && e.clientY > height * 0.75) { follow(1); }
        else if (!GAMES[doc.id]) { turn(e.clientX < window.innerWidth * 0.3 ? -1 : 1); }
      }
    }, true);
  }
  /* Leave for the Kindle's own library. Two ways, because the toolbar is hidden and this must work. */
  window.openBooks = function () {
    try { window.kindle.appmgr.start('com.lab126.booklet.home'); } catch (e) { /* try the other way */ }
    try {
      window.kindle.messaging.sendMessage('com.lab126.pillow', 'interrogatePillow', {
        pillowId: 'default_status_bar',
        'function': "nativeBridge.setLipcProperty('com.lab126.appmgrd','start','app://com.lab126.booklet.home');"
      });
    } catch (e2) { /* waking the Kindle twice within 20 seconds also opens the library */ }
    return false;
  };
  /* In the Kindle app, new stories arrive while the page is open. Load them, but never in the middle of something. */
  window.watchStamp = function (mine) {
    if (location.protocol !== 'file:') { return; }
    window.gotStamp = function (latest) {
      if (latest === mine || page !== 0 || (doc.id !== 'news' && doc.id !== 'home')) { return; }
      try { localStorage.reopen = doc.id; } catch (e) { /* it opens on the home page */ }
      location.reload();
    };
    setInterval(function () {
      var old = el('stamp'), script = document.createElement('script');
      if (old) { old.parentNode.removeChild(old); }
      script.id = 'stamp';
      script.src = 'stamp.js?' + new Date().getTime();
      document.body.appendChild(script);
    }, 10000);
  };
  window.onload = function () {
    var rows, i, first = 'home';
    view = el('view');
    spacer = document.createElement('div');
    view.appendChild(spacer);
    for (rows = el('news').querySelectorAll('.item'), i = STORIES; i < rows.length; i++) { el('news').removeChild(rows[i]); } /* one front page */
    article = startStream();
    try { if (localStorage.reopen === 'news') { first = 'news'; } localStorage.removeItem('reopen'); } catch (e) { /* no matter */ }
    go(first);
    startPicking();
    listen();
    startDefine();
    if (!listenToKindle()) { setTimeout(listenToKindle, 1500); }
    /* Never reload here: loading can bring the toolbar back, which would resize the page again. */
    window.onresize = function () {
      var was = starts[page];
      if (view.clientHeight === height) { return; }
      if (doc.id === 'news') { was = page; lay(); page = Math.min(was, starts.length - 1); show(); return; }
      lay();
      page = 0;
      while (page + 1 < starts.length && starts[page + 1] <= was) { page++; }
      show();
    };
  };
}());
