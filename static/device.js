/* ES5 only. What the settings and books pages can do on a real Kindle. A small program there, kindle/helper, does the work.
   It wants a key, which kindle/daily/lib.sh writes to key.js beside this page. Without that file, window.DEVICE stays undefined. */
(function () {
  if (window.DEVICE || !window.kindle || location.protocol !== 'file:') { return; }

  /* Every argument is one line. done gets the answer, or null when there is none. */
  function ask(port, key, lines, done) {
    var x = new XMLHttpRequest(), over = false;
    function end(value) { if (!over) { over = true; if (done) { done(value); } } }
    x.onreadystatechange = function () {
      var value = null;
      if (x.readyState !== 4) { return; }
      try { if (x.status === 200) { value = JSON.parse(x.responseText); } } catch (e) { /* no answer */ }
      end(value);
    };
    try {
      x.open('POST', 'http://127.0.0.1:' + port + '/', true);
      x.setRequestHeader('Content-Type', 'text/plain');
      x.send([key].concat(lines).join('\n'));
    } catch (e) { end(null); }
  }
  function text(hex) {
    try { return decodeURIComponent(hex.replace(/../g, '%$&')); } catch (e) { return ''; }
  }
  function author(credits) {
    var names = [], i, one;
    try {
      credits = JSON.parse(credits);
      for (i = 0; i < credits.length; i++) {
        one = credits[i].name && credits[i].name.display;
        if (one && (!credits[i].kind || credits[i].kind === 'Author')) { names.push(one.split(', ').reverse().join(' ')); }
      }
    } catch (e) { /* no author */ }
    return names.join(', ');
  }
  window.gotKey = function (key, port) {
    function call(lines, done) { ask(port, key, lines, done); }
    window.DEVICE = {
      can: ['airplane', 'wifi', 'networks', 'light', 'battery', 'refresh', 'restart', 'books'],
      read: function (done) {
        call(['state'], function (now) {
          var out = {};
          if (!now) { return; }
          if (now.wireless === 0 || now.wireless === 1) { out.airplane = now.wireless === 0; }
          if (typeof now.wifi === 'string') { out.wifi = now.wifi; }
          if (typeof now.light === 'number') { out.light = Math.min(24, now.light); }
          if (typeof now.battery === 'number') { out.battery = now.battery; }
          done(out);
        });
      },
      airplane: function (on) { call(['airplane', on ? 1 : 0]); },
      light: function (level) { call(['light', Math.max(0, Math.min(24, Math.round(level)))]); },
      refresh: function () { call(['refresh']); },
      restart: function () { call(['restart']); },
      networks: function (done) { call(['networks'], done); },
      join: function (name, password, done) { call(['join', name, password], function (how) { done(how || 'failed'); }); },
      books: function (done) {
        call(['books'], function (list) {
          var out = [], i;
          for (i = 0; list && i < list.length; i++) { out.push({ id: list[i][0], title: text(list[i][1]), author: author(text(list[i][2])) }); }
          done(list && out);
        });
      },
      openBook: function (id, done) { call(['open', id], function (how) { if (how !== 'ok') { done('failed'); } }); }
    };
  };
  document.write('<script src="key.js"><\/script>');
}());
