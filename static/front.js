/* ES5 only. The front page of News: a strict grid that fills the screen, like a newspaper.
   Three columns and five rows. PLANS says which squares each story gets: column, row, width, height, and how its photo sits. */
(function () {
  var MAST = 84, HALF = 12; /* the space for the date, and half the gap between two blocks */
  var ROWS = [0, 0.17, 0.34, 0.56, 0.78, 1]; /* where the rows begin, as parts of the height */
  var PLANS = {
    7: [[0, 0, 2, 3, 'top'], [2, 0, 1, 2, 'top'], [2, 2, 1, 1], [0, 3, 1, 1], [1, 3, 2, 1, 'side'], [0, 4, 2, 1, 'side'], [2, 4, 1, 1]],
    6: [[0, 0, 2, 3, 'top'], [2, 0, 1, 2, 'top'], [2, 2, 1, 1], [0, 3, 1, 1], [1, 3, 2, 1, 'side'], [0, 4, 3, 1, 'side']],
    5: [[0, 0, 2, 3, 'top'], [2, 0, 1, 2, 'top'], [2, 2, 1, 1], [0, 3, 3, 1, 'side'], [0, 4, 3, 1, 'side']],
    4: [[0, 0, 2, 3, 'top'], [2, 0, 1, 3, 'top'], [0, 3, 3, 1, 'side'], [0, 4, 3, 1, 'side']],
    3: [[0, 0, 3, 3, 'top'], [0, 3, 3, 1, 'side'], [0, 4, 3, 1, 'side']],
    2: [[0, 0, 3, 3, 'top'], [0, 3, 3, 2, 'side']],
    1: [[0, 0, 3, 5, 'top']]
  };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function el(id) { return document.getElementById(id); }
  function box(node, left, top, width, height) {
    node.style.left = left + 'px'; node.style.top = top + 'px'; node.style.width = width + 'px';
    if (height !== undefined) { node.style.height = height + 'px'; }
  }
  function part(item, name) { return item.getElementsByTagName(name)[0]; }
  function rows() {
    var out = [], node;
    for (node = el('news').firstChild; node; node = node.nextSibling) { if ((' ' + node.className + ' ').indexOf(' item ') >= 0) { out.push(node); } }
    return out;
  }
  function photo(item) {
    var name = item.getAttribute('data-photo');
    return name && window.PHOTOS && PHOTOS.hasOwnProperty(name) ? name : '';
  }
  /* The most telling story stays first. After it, stories with a photo go where a photo fits. */
  function seat(items, plan) {
    var left = items.slice(1), out = [items[0]], i, j;
    for (i = 1; i < plan.length; i++) {
      for (j = 0; j < left.length; j++) { if (!photo(left[j]) === !plan[i][4]) { break; } }
      out.push(left.splice(j < left.length ? j : plan[i][4] ? 0 : left.length - 1, 1)[0]);
    }
    return out;
  }
  /* Leave out words until the text fits its box. */
  function trim(node, room) {
    var words, low = 0, high, middle;
    if (node.offsetHeight <= room) { return; }
    words = node.firstChild.nodeValue.split(' ');
    high = words.length;
    while (low < high - 1) {
      middle = (low + high) >> 1;
      node.firstChild.nodeValue = words.slice(0, middle).join(' ').replace(/[ ,.;:\u2013\u2014-]+$/, '') + '\u2026';
      if (node.offsetHeight <= room) { low = middle; } else { high = middle; }
    }
    node.firstChild.nodeValue = low ? words.slice(0, low).join(' ').replace(/[ ,.;:\u2013\u2014-]+$/, '') + '\u2026' : '';
  }
  function words(node, left, top, width, sizes, room) {
    var i;
    for (i = 0; i < sizes.length; i++) {
      node.style.fontSize = sizes[i] + 'px';
      node.style.lineHeight = Math.round(sizes[i] * 1.04) + 'px';
      box(node, left, top, width);
      if (node.offsetHeight <= room) { return; }
    }
    trim(node, room);
  }
  function full(node) { /* its whole text again, since the last drawing may have trimmed it */
    var text = node.getAttribute('data-all');
    if (text === null) { text = node.firstChild ? node.firstChild.nodeValue : ''; node.setAttribute('data-all', text); }
    node.innerHTML = '';
    node.appendChild(document.createTextNode(text));
  }
  function fill(item, spot, x, y, width, height) {
    var way = spot[4], picture = way && photo(item), big = spot[2] > 1 && spot[3] > 1, title = part(item, 'b'), label = part(item, 'span'), more = part(item, 'i');
    var frame = part(item, 'u'), credit = part(item, 'small'), left = spot[0] ? HALF : 0, top = spot[1] ? 11 : 14, room, wide, tall, bottom, moved;
    var inner = width - left - (spot[0] + spot[2] < 3 ? HALF : 0), dark = way === 'top' && !picture;
    item.className = 'item' + (spot[0] ? ' beside' : '') + (spot[1] ? ' under' : '') + (dark ? ' dark' : '');
    box(item, x, y, width - (spot[0] ? 1 : 0), height - (spot[1] ? 1 : 0));
    full(title);
    full(more);
    if (dark) { /* A black block is as newspaper-like as a photo, and suits a story without one. */
      box(part(item, 'em'), left, top, inner, height - top - 11);
      left += 16; inner -= 32; top += 14; height -= 12;
    }
    frame.style.display = picture ? 'block' : 'none';
    credit.style.display = picture && way === 'top' && credit.firstChild ? 'block' : 'none';
    if (picture) { frame.style.backgroundImage = 'url(' + picture + ')'; }
    bottom = height - 11;
    if (picture && way === 'side') {
      wide = Math.floor(inner * 0.46);
      box(frame, left + inner - wide, top, wide, bottom - top);
      inner -= wide + 14;
    } else if (picture) {
      tall = Math.floor((bottom - top) * (big ? 0.54 : 0.4));
      box(frame, left, top, inner, tall);
      top += tall + 5;
      if (credit.firstChild) { box(credit, left, top - 1, inner); top += 16; }
    }
    /* A narrow block names only the topic; the source is in the story. */
    label.firstChild.nodeValue = item.getAttribute('data-topic') + (inner > 280 ? ' \u00b7 ' + item.getAttribute('data-source') : '');
    box(label, left, top, inner);
    top += 23;
    room = bottom - top;
    words(title, left, top, inner, big ? (dark ? [56, 51, 46, 41, 37] : [42, 38, 35, 32]) : spot[3] > 1 ? [29, 27, 25, 23, 21] : inner > 300 ? [31, 28, 26, 24] : [27, 25, 23, 21], big ? Math.floor(room * 0.72) : room);
    top += title.offsetHeight + 7;
    room = bottom - top;
    more.style.display = room >= 46 && inner > 180 ? 'block' : 'none';
    if (room >= 46) { box(more, left, top, inner); trim(more, Math.floor(room / 23) * 23); }
    else if (picture && way === 'top' && room > 7) { /* the photo takes what is left, so the block is full */
      frame.style.height = tall + room + 'px';
      for (moved = [credit, label, title]; moved.length;) { more = moved.pop(); more.style.top = (parseInt(more.style.top, 10) || 0) + room + 'px'; }
    }
  }
  window.fitNews = function (height) {
    var items = rows(), plan = PLANS[Math.min(7, items.length)], total = el('news').offsetWidth, i, spot, down = height - MAST;
    function across(n) { return Math.round(total * n / 3); }
    function along(n) { return Math.round(down * ROWS[n]); }
    el('news').style.height = height + 'px';
    if (!plan) { return; }
    items = seat(items, plan);
    for (i = 0; i < plan.length; i++) {
      spot = plan[i];
      fill(items[i], spot, across(spot[0]), MAST + along(spot[1]), across(spot[0] + spot[2]) - across(spot[0]), along(spot[1] + spot[3]) - along(spot[1]));
    }
  };
  window.showNews = function () {
    var day = new Date(new Date().getTime() + window.ZONE * 60000);
    day = DAYS[day.getUTCDay()] + ', ' + MONTHS[day.getUTCMonth()] + ' ' + day.getUTCDate();
    if (el('today').innerHTML !== day) { el('today').innerHTML = day; }
  };
  /* Text can only be measured once its font is there. Load both fonts at once, and lay the page out again when one arrives. */
  function fontReady(name) {
    var probe = document.createElement('span'), first, tries = 0, timer;
    probe.className = 'probe';
    probe.appendChild(document.createTextNode('Headlines measure'));
    document.body.appendChild(probe);
    probe.style.fontFamily = 'monospace';
    first = probe.offsetWidth;
    probe.style.fontFamily = name + ',monospace';
    timer = setInterval(function () {
      if (probe.offsetWidth === first && (tries += 1) < 50) { return; }
      clearInterval(timer);
      if (tries && /news|story|reads/.test(document.body.className)) { settle(function () { return true; }); }
    }, 100);
  }
  fontReady('Familjen');
  fontReady('Newsreader');
}());
