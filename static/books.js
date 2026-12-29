/* ES5 only. Our own shelf of the books on the Kindle. window.DEVICE lists and opens them.
   Without it, the Books tab opens the Kindle's library instead. */
(function () {
  var device = window.DEVICE, shown, asked = 0, opening = false;
  function el(id) { return document.getElementById(id); }
  function line(kind, text) {
    var node = document.createElement(kind);
    node.appendChild(document.createTextNode(text));
    return node;
  }
  function add(title, author, action) {
    var link = document.createElement('a');
    link.className = 'book';
    link.appendChild(line('b', title));
    link.appendChild(line('span', author));
    link.onclick = action;
    el('shelf').appendChild(link);
    return link;
  }
  /* A way to the books that does not depend on this page. */
  function wayOut() {
    if (el('shelf').lastChild.id !== 'library') { add('Open the Kindle library', '', openBooks).id = 'library'; }
    if (el('shelf').offsetHeight) { relay(); }
  }
  function draw(list, note) {
    var all = el('shelf').childNodes, i;
    function opener(book) { return function () { return read(book, this); }; }
    while (all.length > 1) { el('shelf').removeChild(all[1]); }
    if (note) { add(note, list ? '' : 'Tap to look again', list ? null : function () { look(); return false; }); }
    for (i = 0; list && i < list.length; i++) { add(list[i].title || 'Untitled', list[i].author || '', opener(list[i])); }
    if (list) { if (el('shelf').offsetHeight) { relay(); } } else { wayOut(); }
  }
  /* The jailbreak leaves its own item in the library. It is no book, so it stays off the shelf. */
  function real(list) {
    var out = [], i, title;
    for (i = 0; list && i < list.length; i++) {
      title = (list[i].title || '').replace(/\s*\bJAILBROKEN\b\s*/g, ' ').replace(/^ | $/g, '');
      if (title || !list[i].title) { out.push({ id: list[i].id, title: title, author: list[i].author }); }
    }
    return list && out;
  }
  function look() {
    var mine = asked += 1;
    if (!shown) { draw([], 'Looking for your books'); }
    function answer(list) {
      var now;
      if (mine !== asked) { return; }
      asked++;
      if (!list && shown) { return; } /* better the old list than none */
      list = real(list);
      now = JSON.stringify(list);
      if (list && now === shown) { return; } /* e-ink flickers, so draw only what is new */
      shown = list ? now : '';
      draw(list, !list ? 'Could not find your books' : list.length ? '' : 'No books here yet');
    }
    device.books(answer);
    setTimeout(function () { answer(null); }, 20000);
  }
  function read(book, link) {
    var note = link.getElementsByTagName('span')[0], mine = {};
    function say(text) { note.innerHTML = ''; note.appendChild(document.createTextNode(text)); }
    if (opening) { return false; }
    opening = mine;
    say('Opening');
    device.openBook(book.id, function (how) {
      if (opening !== mine) { return; }
      opening = false;
      if (how === 'failed') { say('Could not open this one'); wayOut(); } else { say(book.author || ''); }
    });
    /* The Kindle may try for 30 seconds. A book that opens covers this page, and the row is back to normal when it closes. */
    setTimeout(function () { if (opening === mine) { opening = false; say(book.author || ''); } }, 32000);
    return false;
  }
  window.showShelf = look;
  window.goBooks = function () {
    for (var i = 0; device && i < device.can.length; i++) { if (device.can[i] === 'books') { return go('shelf'); } }
    return openBooks();
  };
}());
