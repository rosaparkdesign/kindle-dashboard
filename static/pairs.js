/* ES5 only. Memory pairs: twenty cards, ten of the sixteen pictures each time. */
(function () {
  var PICTURES = 'bear bee cactus cat cloud cup fish frog moon mushroom owl penguin snail strawberry sun whale'.split(' ');
  var COLS = 4, ROWS = 5, CARDS = COLS * ROWS;
  var deck, found, open, turns, cells; /* open: the one or two cards turned up and not matched */
  function part(name) { return document.querySelector('#pairs .' + name); }
  function shuffle(list) {
    var i, j, swap;
    for (i = list.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); swap = list[i]; list[i] = list[j]; list[j] = swap; }
    return list;
  }
  function left() { return CARDS - found.join('').replace(/0/g, '').length; }
  /* Touch only the cards that changed, so the e-ink flickers as little as possible. */
  function draw() {
    var i, up, look;
    for (i = 0; i < CARDS; i++) {
      up = open.indexOf(i) >= 0;
      look = found[i] ? 'found' : up ? 'up' : 'down';
      if (cells[i].className === look) { continue; }
      cells[i].className = look;
      if (look === 'down') { cells[i].innerHTML = ''; }
      else if (!cells[i].firstChild) { cells[i].innerHTML = '<img src="card-' + PICTURES[deck[i]] + '.png" alt="">'; }
    }
    part('note').innerHTML = !left() ? 'All found in ' + turns + ' turns!' : turns === 1 ? '1 turn' : turns ? turns + ' turns' : 'Find the pairs';
    part('keys').innerHTML = left() ? '' : '<a onclick="return anotherPairs()">Another</a>';
  }
  function save() {
    try {
      if (left()) { localStorage.pairs = [deck.join(','), found.join(''), open.join(','), turns].join('|'); } else { localStorage.removeItem('pairs'); }
    } catch (e) { /* it just isn't kept */ }
  }
  function saved() {
    var parts;
    try { parts = /^((?:\d+,){19}\d+)\|([01]{20})\|((?:\d+(?:,\d+)?)?)\|(\d+)$/.exec(localStorage.pairs || ''); } catch (e) { parts = null; }
    if (!parts) { return false; }
    deck = parts[1].split(',').map(Number);
    found = parts[2].split('').map(Number);
    open = parts[3] ? parts[3].split(',').map(Number) : [];
    turns = +parts[4];
    return true;
  }
  function deal() {
    var i, some = [], pictures = shuffle(PICTURES.map(function (name, n) { return n; })).slice(0, CARDS / 2);
    deck = shuffle(pictures.concat(pictures));
    for (i = 0; i < CARDS; i++) { some.push(0); }
    found = some; open = []; turns = 0;
    save();
  }
  function board() {
    var r, c, html = '';
    for (r = 0; r < ROWS; r++) {
      html += '<tr>';
      for (c = 0; c < COLS; c++) { html += '<td><a class="down" onclick="return flip(' + (r * COLS + c) + ')"></a></td>'; }
      html += '</tr>';
    }
    part('board').innerHTML = html;
    cells = part('board').getElementsByTagName('a');
  }
  /* Two cards that differ stay up until the next tap, so there is all the time in the world to look at them. */
  window.flip = function (i) {
    if (found[i] || (open.length === 1 && open[0] === i)) { return false; }
    if (open.length === 2) { open = []; }
    open.push(i);
    if (open.length === 2) {
      turns++;
      if (deck[open[0]] === deck[i]) { found[open[0]] = found[i] = 1; open = []; }
    }
    save();
    draw();
    return false;
  };
  window.anotherPairs = function () { deal(); board(); draw(); return false; };
  GAMES.pairs = {
    show: function () {
      if (!cells) { ready(PICTURES.map(function (name) { return 'card-' + name; })); }
      if (!deck && saved()) { board(); }
      if (!deck || !left()) { deal(); board(); }
      draw();
    },
    /* 76 above keeps the cards clear of the top edge, which leads home; 84 below is for the button. */
    fit: function (height) {
      var size = Math.min(Math.floor((height - 160) / ROWS), Math.floor(part('note').offsetWidth / COLS));
      part('board').style.fontSize = size + 'px';
    }
  };
}());
