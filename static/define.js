/* ES5 only. Look a word up without leaving the page: tap it twice, or tap the icon at the top right and then the word.
   The dictionary is on the Kindle, so it works without Wi-Fi. dictionary/make.py packs it; dict.js says which part holds a word. */
(function () {
  var TWICE = 400, NEAR = 26, WORD = /[A-Za-z\u00c0-\u024f]+(?:['\u2019][A-Za-z\u00c0-\u024f]+)*/g;
  var NAMES = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb', p: 'pronoun', c: 'conjunction', o: 'preposition', i: 'interjection' };
  /* Regular endings: what to take off, what to put on, and the kinds of word that have them. */
  var ENDINGS = [['ies', ['y'], 'nv'], ['es', ['', 'e'], 'nv'], ['s', [''], 'nv'], ['men', ['man'], 'n'], ['ied', ['y'], 'v'], ['ed', ['', 'e'], 'v'], ["'d", ['', 'e'], 'v'],
    ['ing', ['', 'e'], 'v'], ["in'", ['', 'e'], 'v'], ['ier', ['y'], 'a'], ['iest', ['y'], 'a'], ['er', ['', 'e'], 'a'], ['est', ['', 'e'], 'av'], ['eth', ['', 'e'], 'v'], ['ly', [''], 'a'], ['ness', [''], 'a']];
  var parts = [], calls = {}, first, codes, armed = false, asked = 0, last = null, timer;
  function el(id) { return document.getElementById(id); }
  function make(parent, name, className, text) {
    var node = document.createElement(name);
    if (className) { node.className = className; }
    if (text) { node.appendChild(document.createTextNode(text)); }
    return parent.appendChild(node);
  }

  /* The dictionary. */
  window.gotWords = function (number, text) { parts[number] = text; };
  function partOf(word) {
    var i;
    first = first || DICT.first.split(' ');
    for (i = first.length - 1; i > 0 && first[i] > word; i--) { /* look further back */ }
    return i;
  }
  /* Have these parts ready, then go on. */
  function load(numbers, done) {
    var left = 1, i;
    function one() { left--; if (!left) { done(); } }
    function get(number) {
      var script;
      if (parts[number] !== undefined) { return; }
      left++;
      if (calls[number]) { calls[number].push(one); return; }
      calls[number] = [one];
      script = document.createElement('script');
      script.src = 'dict-' + number + '.js';
      script.onload = script.onerror = function () {
        var waiting = calls[number], j;
        delete calls[number];
        script.parentNode.removeChild(script);
        for (j = 0; j < waiting.length; j++) { waiting[j](); }
      };
      document.body.appendChild(script);
    }
    for (i = 0; i < numbers.length; i++) { get(numbers[i]); }
    one();
  }
  function unpack(text) {
    var out = '', i, c;
    if (!codes) {
      codes = {};
      for (i = 0; i < DICT.from.length; i++) { codes[DICT.from.charAt(i)] = DICT.to[i]; }
    }
    for (i = 0; i < text.length; i++) { c = text.charAt(i); out += codes.hasOwnProperty(c) ? codes[c] : c; }
    return out;
  }
  /* { word, senses: [[kind, meaning]], of: [other words] }, or null. */
  function entry(word) {
    var text = parts[partOf(word)] || '', at = text.indexOf('|' + word + '='), out = { word: word, senses: [], of: [] }, all, i, kind = '';
    if (at < 0) { at = text.indexOf('|' + word + '>'); }
    if (at < 0) { return null; }
    all = unpack(text.slice(at + 1 + word.length, text.indexOf('|', at + 1))).split('>');
    out.of = all.slice(1);
    all = all[0].split('=').slice(1);
    for (i = 0; i < all.length; i++) {
      if (/^[a-z]:/.test(all[i])) { kind = all[i].charAt(0); all[i] = all[i].slice(2); }
      out.senses.push([kind, all[i]]);
    }
    return out;
  }
  /* Words this one may be a form of, each with the kinds of word that makes sense for. */
  function stems(word) {
    var out = [], i, j, stem;
    for (i = 0; i < ENDINGS.length; i++) {
      if (word.length < ENDINGS[i][0].length + 2 || word.slice(-ENDINGS[i][0].length) !== ENDINGS[i][0]) { continue; }
      stem = word.slice(0, -ENDINGS[i][0].length);
      for (j = 0; j < ENDINGS[i][1].length; j++) {
        out.push([stem + ENDINGS[i][1][j], ENDINGS[i][2]]);
        if (!ENDINGS[i][1][j] && /([b-df-hj-np-tv-z])\1$/.test(stem)) { out.push([stem.slice(0, -1), ENDINGS[i][2]]); } /* running */
      }
    }
    return out;
  }
  /* Up to two entries: the word itself, and the one it is a form of. */
  function find(word, done) {
    var tries = [[word, '']].concat(stems(word)), numbers = [], i;
    for (i = 0; i < tries.length; i++) { numbers.push(partOf(tries[i][0])); }
    load(numbers, function () {
      var own = entry(word), out = [], more = [], any = null, i, j, one;
      if (own && own.senses.length) { out.push(own); }
      if (own) { for (i = 0; i < own.of.length; i++) { more.push(partOf(own.of[i])); } }
      for (i = 1; !own && !out.length && i < tries.length; i++) {
        one = entry(tries[i][0]);
        for (j = 0; one && j < one.senses.length; j++) {
          if (tries[i][1].indexOf(one.senses[j][0]) >= 0) { out.push(one); break; }
          any = any || one; /* only the most used meanings are here, so the right kind may be missing: caged, from cage */
        }
      }
      if (!own && !out.length && any) { out.push(any); }
      load(more, function () {
        for (i = 0; own && i < own.of.length && out.length < 2; i++) { one = entry(own.of[i]); if (one && one.senses.length) { out.push(one); } }
        done(out);
      });
    });
  }
  /* The first of these spellings that the dictionary has. */
  function look(words, done) {
    find(words[0], function (found) { if (found.length || words.length < 2) { done(found); } else { look(words.slice(1), done); } });
  }

  /* The word at a place on the screen: { words: spellings to try, shown, box }. */
  function under(x, y) {
    var node = el('view'), best = null, walker, text, match, range = document.createRange(), boxes, i, dx, dy, far, parent, box, left, right, all;
    for (node = node.firstChild; node && !node.offsetHeight; node = node.nextSibling) { /* the page that shows */ }
    if (!node) { return null; }
    for (node = node.firstChild; node; node = node.nextSibling) {
      box = node.getBoundingClientRect && node.getBoundingClientRect();
      if (!box || box.bottom < y - NEAR || box.top > y + NEAR || !box.height) { continue; }
      walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null, false);
      while (walker.nextNode()) {
        text = walker.currentNode;
        parent = text.parentNode.getBoundingClientRect();
        if (parent.bottom < y - NEAR || parent.top > y + NEAR) { continue; }
        WORD.lastIndex = 0;
        while ((match = WORD.exec(text.data))) {
          range.setStart(text, match.index);
          range.setEnd(text, match.index + match[0].length);
          boxes = range.getClientRects();
          for (i = 0; i < boxes.length; i++) {
            dx = Math.max(boxes[i].left - x, 0, x - boxes[i].right);
            dy = Math.max(boxes[i].top - y, 0, y - boxes[i].bottom) || Math.abs((boxes[i].top + boxes[i].bottom) / 2 - y) / 100;
            far = dx + dy;
            if (dx < NEAR && dy < NEAR && (!best || far < best.far)) {
              best = { far: far, text: text.data, at: match.index, shown: match[0], box: { left: boxes[i].left, right: boxes[i].right, top: boxes[i].top, bottom: boxes[i].bottom } };
            }
          }
        }
      }
    }
    if (!best) { return null; }
    /* "well-known" may be a word of its own, and "'tis" or "climbin'" need their apostrophe. */
    left = /[A-Za-z]+-$/.exec(best.text.slice(0, best.at));
    right = /^-[A-Za-z]+/.exec(best.text.slice(best.at + best.shown.length));
    all = [];
    if (left || right) { all.push((left ? left[0] : '') + best.shown + (right ? right[0] : '')); }
    if (/['\u2018\u2019]$/.test(best.text.slice(0, best.at))) { all.push("'" + best.shown); }
    if (/in$/.test(best.shown) && /^['\u2019]/.test(best.text.slice(best.at + best.shown.length))) { all.push(best.shown + "'"); }
    all.push(best.shown.replace(/['\u2019]s$/, ''));
    for (i = 0; i < all.length; i++) { all[i] = all[i].replace(/\u2019/g, "'").toLowerCase(); }
    best.words = all;
    return best;
  }

  /* The box over the text, below the word or above it, whichever has more room. */
  function place(at) {
    var box = el('meaning'), mark = el('marked'), page = el('view').getBoundingClientRect(), below = page.bottom - at.box.bottom, above = at.box.top, tall;
    mark.style.left = at.box.left - 4 + 'px';
    mark.style.top = at.box.top + 'px';
    mark.style.width = at.box.right - at.box.left + 8 + 'px';
    mark.style.height = at.box.bottom - at.box.top + 'px';
    mark.style.display = box.style.display = 'block';
    box.style.maxHeight = Math.max(below, above) - 60 + 'px';
    tall = box.offsetHeight;
    box.style.top = (below >= tall + 24 || below >= above ? at.box.bottom + 14 : at.box.top - tall - 14) + 'px';
  }
  function show(at, found) {
    var box = el('meaning'), i, j, one, kind, line;
    box.innerHTML = '';
    if (!found.length) {
      make(box, 'h3', '', at.shown);
      make(box, 'p', '', 'Not in the dictionary.');
    }
    for (i = 0; i < found.length; i++) {
      one = found[i];
      make(box, 'h3', '', one.word);
      for (kind = '', j = 0; j < one.senses.length && j < (found.length > 1 ? 2 : 3); j++) {
        line = make(box, 'p');
        if (one.senses[j][0] !== kind) { kind = one.senses[j][0]; make(line, 'i', '', NAMES[kind]); }
        line.appendChild(document.createTextNode(one.senses[j][1]));
      }
    }
    place(at);
  }
  function arm(on) { armed = on; el('define').className = 'on' + (on ? ' armed' : ''); }
  function open(x, y) {
    var at = canDefine() && under(x, y), mine = ++asked;
    if (!at) { return false; }
    look(at.words, function (found) { if (mine === asked) { show(at, found); } });
    return true;
  }
  function isOpen() { return el('meaning').style.display === 'block'; }

  /* For app.js. */
  window.closeWord = function () {
    asked++;
    clearTimeout(timer);
    last = null;
    if (isOpen()) { el('meaning').style.display = el('marked').style.display = 'none'; }
    arm(false);
    el('define').className = canDefine() ? 'on' : '';
  };
  window.define = function () {
    var on = !armed;
    closeWord();
    arm(on);
    return false;
  };
  /* A tap on the page; act is what it does if it isn't about a word, or nothing. False when that should happen at once. A tap on
     a word waits a moment for a second one. Taps beside the words don't, so they turn the page without delay. */
  window.tapWord = function (x, y, act) {
    var first = last, was = armed;
    if (isOpen()) { closeWord(); return true; }
    closeWord();
    if (was) { open(x, y); return true; }
    if (first && Math.abs(first[0] - x) < 60 && Math.abs(first[1] - y) < 60) { open(first[0], first[1]); return true; }
    if (!act || !canDefine() || !under(x, y)) { return false; }
    last = [x, y];
    timer = setTimeout(function () { last = null; act(); }, TWICE);
    return true;
  };
  window.startDefine = function () {
    el('meaning').onclick = el('marked').onclick = function () { closeWord(); return false; };
  };
}());
