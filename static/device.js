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
    /* Start something that takes long, then ask how it went until it is over, for five minutes at most. */
    function wait(lines, done) {
      var tries = 0;
      function look() {
        call(['result'], function (how) {
          if (how && how !== 'busy') { done(how); }
          else if ((tries += 1) < 100) { setTimeout(look, 3000); }
          else { done('failed'); }
        });
      }
      call(lines, function (how) { if (how === 'ok') { setTimeout(look, 3000); } else { done('failed'); } });
    }
    window.DEVICE = {
      can: ['airplane', 'wifi', 'networks', 'light', 'battery', 'refresh', 'restart', 'books', 'pick', 'works', 'sleep', 'phone'],
      read: function (done) {
        call(['state'], function (now) {
          var out = {};
          if (!now) { return; }
          if (now.wireless === 0 || now.wireless === 1) { out.airplane = now.wireless === 0; }
          if (typeof now.wifi === 'string') { out.wifi = now.wifi; }
          if (now.sleep) { out.sleep = now.sleep; }
          if (typeof now.light === 'number') { out.light = Math.min(24, now.light); }
          if (typeof now.battery === 'number') { out.battery = now.battery; }
          done(out);
        });
      },
      airplane: function (on) { call(['airplane', on ? 1 : 0]); },
      light: function (level) { call(['light', Math.max(0, Math.min(24, Math.round(level)))]); },
      refresh: function (done) { wait(['refresh'], done || function () {}); },
      pick: function (choice, done) {
        var lines = ['pick'], i;
        for (i = 0; i < choice.pages.length; i++) { lines.push('S ' + choice.pages[i].replace(/[\r\n]+/g, '')); }
        for (i = 0; i < choice.photos.length; i++) { lines.push('P ' + choice.photos[i].replace(/[\r\n]+/g, '')); }
        lines.push('D ' + JSON.stringify(String(choice.data)).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'));
        wait(lines, done);
      },
      /* Fetch pictures into the page's folder, in this order, at most 40: "work-name.jpg|https://...". Those not listed are deleted. */
      works: function (list, done) { call(['works'].concat(list.slice(0, 40)), function (how) { if (done) { done(how === 'ok' ? 'ok' : 'failed'); } }); },
      /* Save a piece: { id, head, text, files }. The text goes in parts, because the Kindle's program takes 60 KB at a time. */
      keep: function (piece, done) {
        var PART = 40000, at = 0;
        function next(how) {
          var part = piece.text.slice(at * PART, (at + 1) * PART);
          if (how !== 'ok') { done('failed'); return; }
          if (part) { call(['keeptext', piece.id, at++, part], next); return; }
          call(['keep', piece.id, piece.head].concat(piece.files), function (how) { done(how === 'ok' ? 'ok' : 'failed'); });
        }
        next('ok');
      },
      unkeep: function (id, done) { call(['unkeep', id], function (how) { done(how === 'ok' ? 'ok' : 'failed'); }); },
      sleep: function (choice) { call(['sleep', choice]); },
      /* The name of the channel that brings links to the phone. */
      phone: function (done) { call(['phone'], done); },
      send: function (title, line, address, done) {
        call(['send', ascii(title), ascii(line), ascii(address)], function (how) { done(how || 'failed'); });
      },
      note: function (text) { call(['note', String(text).replace(/[\r\n]+/g, ' ')]); },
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
      openBook: function (id, done) { call(['open', id], function (how) { done(how === 'ok' ? 'ok' : 'failed'); }); }
    };
  };
  document.write('<script src="key.js"><\/script>');
}());
