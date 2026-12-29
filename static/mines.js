/* ES5 only. Minesweeper on eight by eight squares, each about a centimetre wide so a finger can't miss.
   Holding a finger down does nothing on the Kindle, so a switch below the board says what a tap does: dig or flag. */
(function () {
  var N = 8, MINES = 10, ALL = N * N;
  var mines, dug, flags, flagging, over, hit, cells; /* mines, dug and flags hold a 0 or 1 for each square */
  function part(name) { return document.querySelector('#mines .' + name); }
  function none() { var list = [], i; for (i = 0; i < ALL; i++) { list.push(0); } return list; }
  function count(list) { return list.join('').replace(/0/g, '').length; }
  function around(i) {
    var list = [], x = i % N, y = Math.floor(i / N), dx, dy;
    for (dy = -1; dy <= 1; dy++) {
      for (dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N) { list.push((y + dy) * N + x + dx); }
      }
    }
    return list;
  }
  function near(i) { return around(i).filter(function (j) { return mines[j]; }).length; }
  /* The mines are laid after the first dig, never under or beside it, so every game starts with some open ground. */
  function lay(first) {
    var safe = around(first).concat(first), i;
    mines = none();
    while (count(mines) < MINES) {
      i = Math.floor(Math.random() * ALL);
      if (safe.indexOf(i) < 0) { mines[i] = 1; }
    }
  }
  function open(i) {
    var queue = [i], j;
    while (queue.length) {
      j = queue.pop();
      if (dug[j] || flags[j]) { continue; }
      dug[j] = 1;
      if (!near(j)) { queue = queue.concat(around(j)); }
    }
  }
  /* Touch only what changed, so the e-ink flickers as little as possible. */
  function put(node, look, html) {
    var key = look + ' ' + html;
    if (node.drawn === key) { return; }
    node.drawn = key;
    node.className = look;
    node.innerHTML = html;
  }
  function draw() {
    var i, look, html, still = MINES - count(flags);
    for (i = 0; i < ALL; i++) {
      look = dug[i] ? 'dug' : 'down';
      html = dug[i] && near(i) ? '<b>' + near(i) + '</b>' : '';
      if (flags[i]) { html = '<img src="flag.png" alt="flag">'; }
      if (over === 'lost' && flags[i] && !mines[i]) { look = 'wrong'; }
      if (over === 'lost' && mines[i] && !flags[i]) { look = i === hit ? 'hit' : 'down'; html = '<img src="mine.png" alt="mine">'; }
      put(cells[i], look, html);
    }
    put(part('note'), 'note', over === 'won' ? 'All clear!' : over === 'lost' ? 'Oh no, a mine!' : still === 1 ? '1 mine left' : still + ' mines left');
    put(part('keys'), 'keys', '<img src="' + (over === 'won' ? 'happy' : over === 'lost' ? 'sad' : 'think') + '.png" alt="">' +
      (over ? '<a class="on" onclick="return anotherMines()">Another</a>'
        : '<a class="' + (flagging ? '' : 'on') + '" onclick="return flagMode(false)">Dig</a><a class="' + (flagging ? 'on' : '') + '" onclick="return flagMode(true)">Flag</a>'));
  }
  function save() {
    try {
      if (over) { localStorage.removeItem('mines'); } else { localStorage.mines = [mines, dug, flags].map(function (list) { return list.join(''); }).join('|'); }
    } catch (e) { /* it just isn't kept */ }
  }
  function saved() {
    var parts;
    try { parts = /^[01]{64}\|[01]{64}\|[01]{64}$/.test(localStorage.mines || '') && localStorage.mines.split('|'); } catch (e) { parts = null; }
    if (!parts) { return false; }
    parts = parts.map(function (text) { return text.split('').map(Number); });
    mines = parts[0]; dug = parts[1]; flags = parts[2];
    over = ''; flagging = false;
    return true;
  }
  function begin() { mines = none(); dug = none(); flags = none(); over = ''; hit = -1; flagging = false; }
  function board() {
    var r, c, html = '';
    for (r = 0; r < N; r++) {
      html += '<tr>';
      for (c = 0; c < N; c++) { html += '<td><a onclick="return dig(' + (r * N + c) + ')"></a></td>'; }
      html += '</tr>';
    }
    part('board').innerHTML = html;
    cells = part('board').getElementsByTagName('a');
  }
  window.flagMode = function (on) { flagging = on; draw(); return false; };
  window.dig = function (i) {
    if (over || dug[i]) { return false; }
    if (flagging) { flags[i] = flags[i] ? 0 : 1; }
    else if (flags[i]) { return false; } /* a flag guards its square */
    else {
      if (!count(mines)) { lay(i); }
      if (mines[i]) { over = 'lost'; hit = i; }
      else {
        open(i);
        if (count(dug) === ALL - MINES) { over = 'won'; flags = mines.slice(); }
      }
    }
    save();
    draw();
    return false;
  };
  window.anotherMines = function () { begin(); draw(); return false; };
  GAMES.mines = {
    show: function () {
      if (!cells) { ready(['flag', 'mine', 'happy', 'sad', 'think']); board(); if (!saved()) { begin(); } }
      if (over) { begin(); }
      draw();
    },
    fit: function (height) {
      var size = Math.min(Math.floor((height - 172) / N), Math.floor(part('note').offsetWidth / N));
      part('board').style.fontSize = size + 'px';
    }
  };
}());
