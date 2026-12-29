/* ES5 only. The day's art and design in Inspo: two of each kind, moving on through WORKS (from works.json) every day.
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
  window.placeWorks = function () {
    /* The time on the wall, as in home.js. */
    var day = Math.floor((new Date().getTime() + window.ZONE * 60000) / 86400000), kinds = { Art: [], Design: [] }, i, some;
    if (day === shown) { return; }
    shown = day;
    for (i = 0; i < WORKS.length; i++) { kinds[WORKS[i].kind].push(WORKS[i]); }
    for (i = 0; i < 4; i++) {
      some = i % 2 ? kinds.Design : kinds.Art;
      fill(document.getElementById('w' + i), some[(day * 2 + Math.floor(i / 2)) % some.length]);
    }
  };
  placeWorks();
  /* A new day while the page stays open. Never under the reader's eyes. */
  setInterval(function () { if (document.body.className !== 'reads') { placeWorks(); } }, 60000);
}());
