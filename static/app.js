/* ES5 only. Turns a long page into tap-to-turn screens, which suits e-ink better than scrolling.
   head.js has already set the text size and layout, so nothing moves after the first paint. */
(function () {
  var page = 0, swiped = 0, view, mask, starts, ends, height;

  /* Work out where each screen starts, so no headline or line of text is cut in half. */
  function measure() {
    var line = window.LINE, blocks = [], node, i, top, bottom, start = 0, cut, whole;
    for (node = view.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 1 && node.offsetHeight && node.id !== 'spacer') { blocks.push(node); }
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
    view.scrollTop = starts[page];
    mask.style.height = Math.max(0, starts[page] + height - ends[page]) + 'px';
    document.getElementById('pager').style.visibility = starts.length > 1 ? 'visible' : 'hidden';
    document.getElementById('count').innerHTML = (page + 1) + ' of ' + starts.length;
    document.getElementById('prev').className = page > 0 ? '' : 'off';
    document.getElementById('next').className = page + 1 < starts.length ? '' : 'off';
  }
  window.turn = function (by) {
    var to = Math.max(0, Math.min(starts.length - 1, page + by));
    if (to !== page) { page = to; show(); }
    return false;
  };
  /* Coming back from an article, open the list where that article is. */
  function findPage() {
    var item = location.hash && document.getElementById(location.hash.slice(1));
    if (!item) { return; }
    while (page + 1 < starts.length && starts[page + 1] <= item.offsetTop) { page++; }
  }
  /* As in a Kindle book: swipe to turn, or tap the text. A tap near the left edge goes back. */
  function listen() {
    var x, y;
    function down(e) { x = e.clientX; y = e.clientY; }
    function up(e) {
      var dx = e.clientX - x, dy = e.clientY - y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) { swiped = new Date().getTime(); turn(dx < 0 ? 1 : -1); }
    }
    view.addEventListener('touchstart', function (e) { down(e.touches[0]); }, false);
    view.addEventListener('touchend', function (e) { up(e.changedTouches[0]); }, false);
    view.addEventListener('mousedown', down, false);
    view.addEventListener('mouseup', function (e) { if (new Date().getTime() - swiped > 600) { up(e); } }, false);
    view.addEventListener('dragstart', function (e) { e.preventDefault(); }, false);
    view.addEventListener('click', function (e) {
      var node = e.target;
      if (new Date().getTime() - swiped < 600) { e.preventDefault(); return; }
      while (node && node !== view) { if (node.nodeName === 'A') { return; } node = node.parentNode; }
      turn(e.clientX < window.innerWidth * 0.3 ? -1 : 1);
    }, false);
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
  /* In the Kindle app, new stories arrive while the front page is open. Reload once they are there. */
  window.watchStamp = function (mine) {
    if (location.protocol !== 'file:') { return; }
    window.gotStamp = function (latest) { if (latest !== mine) { location.reload(); } };
    setInterval(function () {
      var old = document.getElementById('stamp'), script = document.createElement('script');
      if (old) { old.parentNode.removeChild(old); }
      script.id = 'stamp';
      script.src = 'stamp.js?' + new Date().getTime();
      document.body.appendChild(script);
    }, 10000);
  };
  /* The front page is one screen, so drop the last headlines if they don't fit. */
  var dropped = [];
  function fitPicks() {
    var picks = document.getElementById('picks'), scene = document.getElementById('scene'), limit = view.clientHeight;
    while (dropped.length) { picks.appendChild(dropped.pop()); }
    if (scene.offsetTop > picks.offsetTop) { limit = scene.offsetTop; } /* the picture is below them */
    while (picks.lastChild && picks.offsetTop + picks.offsetHeight > limit) { dropped.push(picks.removeChild(picks.lastChild)); }
  }
  /* The page grows when the Kindle's toolbar goes away. */
  function refit() {
    var was = starts && starts[page];
    /* Never reload here: loading can bring the toolbar back, which would resize the page again. */
    if (document.getElementById('picks')) { fitPicks(); }
    if (window.fitGame) { window.fitGame(); }
    if (!document.getElementById('pager') || view.clientHeight === height) { return; }
    measure();
    page = 0;
    while (page + 1 < starts.length && starts[page + 1] <= was) { page++; }
    document.getElementById('spacer').style.height = height + 'px';
    show();
  }
  window.onload = function () {
    var spacer;
    view = document.getElementById('view');
    mask = document.getElementById('mask');
    if (document.getElementById('pager')) {
      measure();
      /* Room below the text, so the last screen can start exactly where it should. */
      spacer = document.createElement('div');
      spacer.id = 'spacer';
      spacer.style.height = height + 'px';
      view.appendChild(spacer);
      findPage();
      show();
      listen();
    } else if (document.getElementById('picks')) { fitPicks(); }
    if (window.startGame) { window.startGame(); }
    window.onresize = refit;
  };
}());
