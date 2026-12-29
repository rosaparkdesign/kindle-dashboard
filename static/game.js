/* ES5 only. Six tries at a five-letter word. A finished game makes way for a new word the next time the game is opened. */
(function () {
  var ROWS = ['qwertyuiop', 'asdfghjkl', '>zxcvbnm<'];
  var answer, number, tries, current, done;
  function el(id) { return document.getElementById(id); }
  function known(word) { return (' ' + GUESSES + ' ').indexOf(' ' + word + ' ') >= 0; }
  function score(word) {
    var out = [], left = {}, i, c;
    for (i = 0; i < 5; i++) {
      c = answer.charAt(i);
      if (word.charAt(i) === c) { out[i] = 'hit'; } else { left[c] = (left[c] || 0) + 1; }
    }
    for (i = 0; i < 5; i++) {
      c = word.charAt(i);
      if (out[i]) { continue; }
      if (left[c]) { out[i] = 'near'; left[c]--; } else { out[i] = 'miss'; }
    }
    return out;
  }
  function draw() {
    var r, c, word, marks, html = '', best = {}, rank = { miss: 1, near: 2, hit: 3 };
    for (r = 0; r < 6; r++) {
      word = r < tries.length ? tries[r] : (r === tries.length ? current : '');
      marks = r < tries.length ? score(word) : [];
      html += '<tr>';
      for (c = 0; c < 5; c++) {
        html += '<td><div class="' + (marks[c] || (word.charAt(c) ? 'typed' : '')) + '">' + (word.charAt(c) ? '<b>' + word.charAt(c) + '</b>' : '&nbsp;') + '</div></td>';
        if (marks[c] && rank[marks[c]] > (rank[best[word.charAt(c)]] || 0)) { best[word.charAt(c)] = marks[c]; }
      }
      html += '</tr>';
    }
    el('grid').innerHTML = html;
    html = '';
    for (r = 0; r < 3; r++) {
      html += '<table><tr>';
      for (c = 0; c < ROWS[r].length; c++) {
        word = ROWS[r].charAt(c);
        html += '<td' + (word === '<' || word === '>' ? ' class="wide"' : '') + '><a href="#" class="' + (best[word] || '') +
          '" onclick="return typeLetter(\'' + word + '\')">' + (word === '<' ? 'Del' : word === '>' ? 'Enter' : word) + '</a></td>';
      }
      html += '</tr></table>';
    }
    el('keys').innerHTML = html;
  }
  function mood(name) { el('mood').src = name + '.png'; }
  function say(text) { el('say').innerHTML = text || '&nbsp;'; }
  function finish() {
    var won = tries[tries.length - 1] === answer;
    if (!won && tries.length < 6) { return; }
    done = true;
    mood(won ? 'happy' : 'sad');
    say(won ? 'Solved in ' + tries.length + '!' : 'The word was ' + answer.toUpperCase() + '.');
  }
  /* The Kindle keeps the word's number and the tries, so an unfinished game is still there tomorrow. */
  function save() { try { localStorage.game = number + ':' + tries.join(','); } catch (e) { /* it just isn't kept */ } }
  function saved() {
    var parts;
    try { parts = /^(\d+):([a-z,]*)$/.exec(localStorage.game || ''); } catch (e) { parts = null; }
    return parts && { number: +parts[1], tries: parts[2] ? parts[2].split(',') : [] };
  }
  function begin(which, already) {
    number = which; tries = already; current = ''; done = false;
    /* 7 shares no factor with the list length (checked by build.py), so every word comes up before any repeats. */
    answer = ANSWERS[(number * 7) % ANSWERS.length];
    mood('think');
    say('');
    if (tries.length) { finish(); }
  }
  function next() {
    var last = number === undefined ? saved() : { number: number };
    begin(last ? (last.number + 1) % ANSWERS.length : Math.floor(Math.random() * ANSWERS.length), []);
    save();
  }
  window.typeLetter = function (key) {
    if (done) { return false; }
    if (key === '<') { current = current.slice(0, -1); say(''); }
    else if (key === '>') {
      if (current.length < 5) { say('Five letters needed'); return false; }
      if (!known(current)) { say('Not in the word list'); return false; }
      tries.push(current); current = ''; say('');
      save();
      finish();
    } else if (current.length < 5) { current += key; }
    draw();
    return false;
  };
  window.another = function () { next(); draw(); return false; };
  /* Called each time the game is opened. */
  function show() {
    var last = number === undefined && saved();
    if (last) { begin(last.number, last.tries); }
    if (number === undefined || done) { next(); }
    draw();
  }
  /* Shrink the game until it fits; also called when the screen changes height. */
  function fit(height) {
    var game = el('word'), room = height - 24, size = 100;
    game.style.fontSize = '';
    game.style.marginTop = 0;
    while (size > 50 && game.offsetHeight > room) { size -= 2; game.style.fontSize = size + '%'; }
    game.style.marginTop = Math.max(0, 24 + Math.floor((room - game.offsetHeight) / 2)) + 'px';
  }
  /* What app.js needs from each page of the Game tab: show() as it opens, fit() when the screen's height is known. */
  /* Load a game's pictures as it opens, so none arrives late, in a second flicker. */
  window.ready = function (names) { for (var i = 0; i < names.length; i++) { new Image().src = names[i] + '.png'; } };
  window.GAMES = {
    word: { show: show, fit: fit },
    games: { show: function () {}, fit: function (height) { el('games').style.paddingTop = Math.max(28, Math.floor((height - 738) / 2)) + 'px'; } }
  };
}());
