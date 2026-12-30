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
