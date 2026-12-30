/* ES5 only. The day's art, design and poems in Inspo: six works, three of each kind, and four poems,
   moving on through WORKS and POEMS (works.json, poems.json) every day. private.js adds the day's four articles.
   The page chooses, so they change even when the site has not been rebuilt. */
(function () {
  var shown;
  function add(parent, name, className, text) {
    var node = document.createElement(name);
    if (className) { node.className = className; }
    if (text) { node.appendChild(document.createTextNode(text)); }
    parent.appendChild(node);
    return node;
  }
  function fill(doc, work) {
    var facts = [], names = ['maker', 'year', 'place'], i, picture;
    for (i = 0; i < names.length; i++) { if (work[names[i]]) { facts.push(work[names[i]]); } }
    doc.innerHTML = '';
    doc.setAttribute('data-title', work.title);
    add(doc, 'p', 'from', work.kind);
    picture = add(add(doc, 'div', 'frame'), 'img'); /* app.js gives it whatever room the words leave */
    picture.alt = '';
    picture.src = work.image;
    add(doc, 'h2', '', work.title);
    add(doc, 'p', 'date', facts.join(' \u00b7 '));
    add(doc, 'p', '', work.why);
    if (work.credit) { add(doc, 'p', 'credit', work.credit); }
  }
  /* A long poem is set a little smaller, so that it stays on one screen. app.js needs to know its line height.
     A stanza is a paragraph, a line of verse is a span: when it has to wrap, the rest is indented (style.css). */
  function verse(doc, poem) {
    var stanzas = poem.text.split('\n\n'), small = poem.text.length > 600 || poem.text.split('\n').length > 18, lines, i, j, stanza, line, depth;
    doc.innerHTML = '';
    doc.setAttribute('data-title', poem.title);
    doc.className = doc.className.replace(' long', '') + (small ? ' long' : '');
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
  }
  /* The text size has changed, and with it the height of a line. */
  window.fitPoems = function () {
    var i, j, doc, small, all;
    for (i = 0; i < 4; i++) {
      doc = document.getElementById('v' + i);
      small = doc.className.indexOf(' long') > 0;
      doc.setAttribute('data-line', small ? Math.round(window.LINE * 0.82) : window.LINE);
      all = doc.querySelectorAll('.stanza');
      for (j = 0; small && j < all.length; j++) { all[j].style.lineHeight = doc.getAttribute('data-line') + 'px'; }
    }
  };
  /* The number of the day, by the time on the wall, as in home.js. */
  window.dayNumber = function () { return Math.floor((new Date().getTime() + window.ZONE * 60000) / 86400000); };
  window.placeWorks = function () {
    var day = dayNumber(), kinds = { Art: [], Design: [] }, poets = [[], []], i, some;
    if (day === shown) { return; }
    shown = day;
    for (i = 0; i < WORKS.length; i++) { kinds[WORKS[i].kind].push(WORKS[i]); }
    for (i = 0; i < 6; i++) {
      some = i % 2 ? kinds.Design : kinds.Art;
      fill(document.getElementById('w' + i), some[(day * 3 + Math.floor(i / 2)) % some.length]);
    }
    /* Two poems by Emily Dickinson, two by others. */
    for (i = 0; i < POEMS.length; i++) { poets[POEMS[i].poet === 'Emily Dickinson' ? 0 : 1].push(POEMS[i]); }
    for (i = 0; i < 4; i++) { some = poets[i % 2]; verse(document.getElementById('v' + i), some[(day * 2 + Math.floor(i / 2)) % some.length]); }
  };
  placeWorks();
  /* A new day while the page stays open. Never under the reader's eyes. */
  setInterval(function () { if (document.body.className !== 'reads') { placeWorks(); placeReads(); } }, 60000);
}());
