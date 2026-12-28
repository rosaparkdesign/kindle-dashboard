/* ES5 only. Turns a long page into tap-to-turn screens, which suits e-ink better than scrolling.
   head.js has already set the text size and layout, so nothing moves after the first paint. */
(function () {
  var page = 0, view, mask, starts, ends, height;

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
    var where = document.getElementById('where'), back = document.getElementById('back');
    view.scrollTop = starts[page];
    mask.style.height = Math.max(0, starts[page] + height - ends[page]) + 'px';
    where.style.visibility = page + 1 < starts.length ? 'visible' : 'hidden';
    back.innerHTML = page > 0 ? '&lsaquo; Back' : back.getAttribute('data-up');
  }
  window.turn = function (by) {
    if (by < 0 && page === 0) { return true; } /* follow the link up */
    page = Math.max(0, Math.min(starts.length - 1, page + by));
    show();
    return false;
  };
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
    var picks = document.getElementById('picks'), scene = document.getElementById('scene'), limit = window.innerHeight;
    while (dropped.length) { picks.appendChild(dropped.pop()); }
    if (scene.offsetTop > picks.offsetTop) { limit = scene.offsetTop; } /* the picture is below them */
    while (picks.lastChild && picks.offsetTop + picks.offsetHeight > limit) { dropped.push(picks.removeChild(picks.lastChild)); }
  }
  /* The page grows when the Kindle's toolbar goes away. */
  function refit() {
    var was = starts && starts[page];
    /* Never reload here: loading can bring the toolbar back, which would resize the page again. */
    if (document.getElementById('picks')) { fitPicks(); }
    if (!document.getElementById('where') || view.clientHeight === height) { return; }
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
    if (document.getElementById('where')) {
      measure();
      /* Room below the text, so the last screen can start exactly where it should. */
      spacer = document.createElement('div');
      spacer.id = 'spacer';
      spacer.style.height = height + 'px';
      view.appendChild(spacer);
      show();
    } else if (document.getElementById('picks')) { fitPicks(); }
    if (window.startGame) { window.startGame(); }
    window.onresize = refit;
  };
}());
