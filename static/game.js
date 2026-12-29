/* ES5 only. Six tries at a five-letter word; the daily word follows the Kindle's own date. */
(function () {
  var ROWS = ['qwertyuiop', 'asdfghjkl', '<zxcvbnm>'];
  var answer, tries, current, done, daily, day, saveKey;
  function el(id) { return document.getElementById(id); }
  function today() {
    var d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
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
          '" onclick="return press(\'' + word + '\')">' + (word === '<' ? 'Del' : word === '>' ? 'Enter' : word) + '</a></td>';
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
  function begin(isDaily) {
    daily = isDaily; day = today(); saveKey = 'word' + day; tries = []; current = ''; done = false;
    /* 7 shares no factor with the list length (checked by build.py), so every word comes up once. */
    answer = ANSWERS[isDaily ? (day * 7) % ANSWERS.length : Math.floor(Math.random() * ANSWERS.length)];
    mood('think');
    say(isDaily ? 'Today\'s word' : 'Practice word');
    if (isDaily) {
      try { if (localStorage[saveKey]) { tries = localStorage[saveKey].split(','); finish(); } } catch (e) { tries = []; }
    }
    draw();
  }
  window.press = function (key) {
    if (done) { return false; }
    if (key === '<') { current = current.slice(0, -1); say(''); }
    else if (key === '>') {
      if (current.length < 5) { say('Five letters needed'); return false; }
      if (!known(current)) { say('Not in the word list'); return false; }
      tries.push(current); current = ''; say('');
      if (daily) { try { localStorage[saveKey] = tries.join(','); } catch (e) { /* progress just isn't kept */ } }
      finish();
    } else if (current.length < 5) { current += key; }
    draw();
    return false;
  };
  window.practice = function () { begin(false); return false; };
  /* Called each time the game comes up. A day-old word makes way for today's. */
  window.showGame = function () { if (!answer || (daily && day !== today())) { begin(true); } };
  /* Shrink the game until it fits; also called when the screen changes height. */
  window.fitGame = function () {
    var game = el('word'), room = el('view').clientHeight - 24, size = 100;
    game.style.fontSize = '';
    game.style.marginTop = 0;
    while (size > 50 && game.offsetHeight > room) { size -= 2; game.style.fontSize = size + '%'; }
    game.style.marginTop = Math.max(0, 24 + Math.floor((room - game.offsetHeight) / 2)) + 'px';
  };
}());
