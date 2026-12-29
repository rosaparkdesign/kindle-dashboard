/* ES5 only. Our own Wi-Fi screens: the networks nearby, and a keyboard for a password.
   window.DEVICE does the work. The password is only ever handed to DEVICE.join, and forgotten when the page closes. */
(function () {
  var LEAST = 8, MOST = 63; /* the shortest and longest passwords most Wi-Fi allows */
  var LETTERS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'], SIGNS = ['!@#$%^&*()', '-_=+[]{}\\|', ';:\'",.<>/', '?`~'];
  var found = [], chosen, typed = '', upper = false, signs = false, busy = false, asked = 0, device = window.DEVICE;
  function el(id) { return document.getElementById(id); }
  function write(place, text) { place.innerHTML = ''; place.appendChild(document.createTextNode(text)); }
  function open(id) { return el(id).offsetHeight > 0; }

  /* The list */
  function row(label, value, action) {
    var box = document.createElement('div'), link = document.createElement('a'), name = document.createElement('b'), note = document.createElement('span');
    box.className = 'net';
    write(name, label);
    write(note, value);
    link.appendChild(name);
    link.appendChild(note);
    link.onclick = action;
    box.appendChild(link);
    el('networks').appendChild(box);
  }
  function clear() {
    var all = el('networks').childNodes;
    while (all.length > 1) { el('networks').removeChild(all[1]); }
  }
  function draw(note) {
    var i;
    function pick(network) { return function () { return choose(network); }; }
    clear();
    if (note) { row(note, '', null); }
    for (i = 0; i < found.length; i++) {
      row(found[i].name, found[i].note || (found[i].joined ? 'Connected' : found[i].known ? 'Saved' : found[i].secure ? 'Password' : 'Open'), pick(found[i]));
    }
    if (busy) { /* nothing else to tap until the Kindle answers */ }
    else if (airplaneOn()) { row('Turn off Airplane Mode', '', function () { setting('airplane'); look(9000); return false; }); }
    else { row('Look again', '', function () { look(0); return false; }); }
    if (open('networks')) { relay(); }
  }
  function tidy(list) {
    var best = {}, all = [], i, n;
    for (i = 0; i < list.length; i++) { /* one row per name, though big homes send the same name from several boxes */
      n = list[i];
      if (!n.name) { continue; }
      if (!best['=' + n.name]) { best['=' + n.name] = n; all.push(n); }
      else if (n.joined) { best['=' + n.name].joined = true; }
    }
    return all.sort(function (a, b) {
      return (b.joined ? 1 : 0) - (a.joined ? 1 : 0) || (b.known ? 1 : 0) - (a.known ? 1 : 0) || b.strength - a.strength;
    });
  }
  function look(wait) {
    var mine = asked += 1;
    found = [];
    busy = true;
    draw('Looking for networks');
    function answer(list) {
      if (mine !== asked) { return; }
      asked++;
      busy = false;
      found = tidy(list || []);
      draw(found.length ? '' : list ? 'No networks nearby' : 'Could not look for networks');
    }
    setTimeout(function () { if (mine === asked) { device.networks(answer); } }, wait);
    setTimeout(function () { answer(null); }, wait + 30000);
  }
  window.showNetworks = function () {
    typed = '';
    if (busy) { return; } /* still looking, or joining */
    if (airplaneOn()) { found = []; draw('Airplane Mode is on'); } else { look(0); }
  };
  function join(network, password) {
    var mine = asked += 1, i;
    for (i = 0; i < found.length; i++) { found[i].note = ''; }
    network.note = 'Connecting';
    busy = true;
    draw();
    function answer(how) {
      if (mine !== asked) { return; }
      asked++;
      busy = false;
      network.note = how === 'ok' ? '' : how === 'password' ? 'Wrong password' : 'Could not connect';
      if (how === 'ok') {
        for (i = 0; i < found.length; i++) { found[i].joined = false; }
        network.joined = network.known = true;
      }
      draw();
    }
    device.join(network.name, password, answer);
    setTimeout(function () { answer('failed'); }, 60000);
  }
  function choose(network) {
    if (busy || network.joined) { return false; }
    /* A saved password that did not work can be typed again. */
    if (network.secure && (!network.known || network.note)) {
      chosen = network;
      typed = '';
      upper = signs = false;
      return go('password');
    }
    join(network, '');
    return false;
  }

  /* The keyboard */
  function key(face, code, kind) {
    return '<td' + (kind ? ' class="' + kind + '"' : '') + '><a onclick="return press(\'' + code + '\')">' + face + '</a></td>';
  }
  function board() {
    var lines = signs ? SIGNS : LETTERS, html = '', i, j, cells, one;
    for (i = 0; i < 4; i++) {
      cells = '';
      for (j = 0; j < lines[i].length; j++) {
        one = upper && !signs ? lines[i].charAt(j).toUpperCase() : lines[i].charAt(j);
        cells += key('&#' + one.charCodeAt(0) + ';', one.charCodeAt(0));
      }
      if (i === 3) { cells = (signs ? '' : key('Shift', 'shift', upper ? 'wide lit' : 'wide')) + cells + key('Del', 'del', 'wide'); }
      html += '<table class="line' + i + '"><tr>' + cells + '</tr></table>';
    }
    html += '<table><tr>' + key(signs ? 'abc' : '#+=', 'signs', 'wide') + key('Space', '32', 'space') + key('Join', 'join', 'wide join') + '</tr></table>';
    el('board').innerHTML = html;
  }
  function field() {
    write(el('typed'), typed ? typed : 'Password');
    el('typed').className = typed ? '' : 'empty';
    el('typed').scrollLeft = 9999;
    el('board').className = typed.length >= LEAST ? 'ready' : '';
  }
  window.showPassword = function () {
    write(el('joining'), chosen ? chosen.name : '');
    board();
    field();
  };
  window.press = function (code) {
    if (code === 'join') {
      if (typed.length < LEAST) { return false; }
      code = typed;
      busy = true; /* so the list stays as it is */
      go('networks');
      join(chosen, code);
      return false;
    }
    if (code === 'shift') { upper = !upper; board(); }
    else if (code === 'signs') { signs = !signs; board(); }
    else if (code === 'del') { typed = typed.slice(0, -1); }
    else if (typed.length < MOST) {
      typed += String.fromCharCode(code);
      if (upper) { upper = false; if (!signs) { board(); } } /* Shift is for one letter */
    }
    field();
    return false;
  };
}());
