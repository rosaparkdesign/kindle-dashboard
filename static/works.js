/* ES5 only. How a work of art or design and a poem look in Inspo. stream.js decides which ones come. */
(function () {
  function add(parent, name, className, text) {
    var node = document.createElement(name);
    if (className) { node.className = className; }
    if (text) { node.appendChild(document.createTextNode(text)); }
    parent.appendChild(node);
    return node;
  }
  /* picture: an image that has loaded already. */
  window.workPage = function (work, picture) {
    var doc = document.createElement('div'), facts = [], names = ['maker', 'year', 'place'], i;
    doc.className = 'doc article work';
    for (i = 0; i < names.length; i++) { if (work[names[i]]) { facts.push(work[names[i]]); } }
    doc.setAttribute('data-title', work.title);
    if (work.page) { doc.setAttribute('data-page', work.page); } /* the museum's own page, with the work in color */
    add(doc, 'p', 'from', work.kind);
    picture.alt = '';
    add(doc, 'div', 'frame').appendChild(picture); /* app.js gives it whatever room the words leave */
    add(doc, 'h2', '', work.title);
    add(doc, 'p', 'date', facts.join(' \u00b7 '));
    add(doc, 'p', '', work.why);
    if (work.credit) { add(doc, 'p', 'credit', work.credit); }
    return doc;
  };
  /* A long poem is set a little smaller, so that it stays on one screen. app.js needs to know its line height.
     A stanza is a paragraph, a line of verse is a span: when it has to wrap, the rest is indented (style.css). */
  window.poemPage = function (poem) {
    var doc = document.createElement('div'), stanzas = poem.text.split('\n\n'), small = poem.text.length > 600 || poem.text.split('\n').length > 18, lines, i, j, stanza, line, depth;
    doc.setAttribute('data-title', poem.title);
    doc.className = 'doc article poem' + (small ? ' long' : '');
    doc.setAttribute('data-line', small ? Math.round(window.LINE * 0.82) : window.LINE);
    add(doc, 'p', 'from', 'Poem');
    add(doc, 'h1', '', poem.title);
    add(doc, 'p', 'date', poem.poet + ' \u00b7 ' + poem.dates);
    linkPoet(doc);
    for (i = 0; i < stanzas.length; i++) {
      stanza = add(doc, 'p', 'stanza');
      if (small) { stanza.style.lineHeight = doc.getAttribute('data-line') + 'px'; }
      lines = stanzas[i].split('\n');
      for (j = 0; j < lines.length; j++) {
        depth = /^ */.exec(lines[j])[0].length;
        line = add(stanza, 'span', '', lines[j].slice(depth));
        if (depth) { line.style.marginLeft = depth / 2 + 'em'; }
      }
    }
    return doc;
  };
  /* A poet's name leads to a page about them (POETS, from poets.json). Poems saved before that get it too. */
  window.linkPoet = function (doc) {
    var line = doc.querySelector('.date'), parts, link;
    if (doc.className.indexOf(' poem') < 0 || !line) { return; }
    parts = line.textContent.split(' \u00b7 ');
    if (!POETS.hasOwnProperty(parts[0])) { return; }
    line.innerHTML = '';
    link = add(line, 'a', 'who');
    add(link, 'u', '', parts[0]);
    link.setAttribute('onclick', 'return showPoet(this)'); /* an attribute, so that a saved copy keeps it */
    line.appendChild(document.createTextNode(' \u00b7 ' + parts.slice(1).join(' \u00b7 ')));
  };
  window.showPoet = function (link) {
    var name = link.textContent, one = POETS[name], doc = document.getElementById('poet'), picture, i;
    if (!one) { return false; }
    doc.innerHTML = '';
    if (one.picture) {
      picture = add(doc, 'img', 'face');
      picture.src = one.picture;
      picture.alt = '';
    }
    add(doc, 'h1', '', name);
    add(doc, 'p', 'date', one.life);
    for (i = 0; i < one.about.length; i++) { add(doc, 'p', '', one.about[i]); }
    return go('poet');
  };
  /* The text size has changed, and with it the height of a line. */
  window.fitPoems = function () {
    var docs = document.querySelectorAll('.poem'), i, j, doc, small, all;
    for (i = 0; i < docs.length; i++) {
      doc = docs[i];
      small = doc.className.indexOf(' long') > 0;
      doc.setAttribute('data-line', small ? Math.round(window.LINE * 0.82) : window.LINE);
      all = doc.querySelectorAll('.stanza');
      for (j = 0; small && j < all.length; j++) { all[j].style.lineHeight = doc.getAttribute('data-line') + 'px'; }
    }
  };
}());
