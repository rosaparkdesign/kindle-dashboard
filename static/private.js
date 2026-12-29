/* ES5 only. Stories the Kindle fetched itself (fetch_private in kindle/daily/lib.sh), so they are never on the public site.
   Feeds are untrusted: they are read with patterns and shown only as text nodes, never as markup. */
(function () {
  var NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '\u2014', ndash: '\u2013', hellip: '\u2026',
    lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', eacute: '\u00e9' };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var KEEP = { p: 'p', li: 'p', blockquote: 'blockquote', h1: 'h2', h2: 'h2', h3: 'h3', h4: 'h3' };
  var SKIP = 'script|style|figure|figcaption|iframe|table|form|noscript|svg|button';
  var BUTTONS = /^(subscribe( now)?|share|leave a comment|give a gift subscription|get more from .*|thanks for reading.*)$/i;
  var found = [];

  function decode(text) {
    return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, function (all, code) {
      var number;
      if (code.charAt(0) !== '#') { return NAMED.hasOwnProperty(code) ? NAMED[code] : all; }
      number = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (number > 0xffff) { number -= 0x10000; return String.fromCharCode(0xd800 + (number >> 10), 0xdc00 + (number & 0x3ff)); }
      return String.fromCharCode(number);
    });
  }
  function tidy(text) { return decode(text).replace(/\s+/g, ' ').replace(/^ | $/g, ''); }
  function field(xml, names) {
    var i, match;
    for (i = 0; i < names.length; i++) {
      match = new RegExp('<' + names[i] + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + names[i] + '>').exec(xml);
      if (match) {
        return /^\s*<!\[CDATA\[/.test(match[1]) ? match[1].replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '') : decode(match[1]);
      }
    }
    return '';
  }
  /* Reduce a story to [tag, lines] blocks. */
  function blocks(markup) {
    var out = [], tag = 'p', lines = [''], quote = false, i, parts, name, closing;
    function flush() {
      var kept = [], j, line;
      for (j = 0; j < lines.length; j++) { line = tidy(lines[j]); if (line) { kept.push(line); } }
      if (kept.length && !BUTTONS.test(kept.join(' '))) { out.push([tag, kept]); }
      lines = [''];
      tag = quote ? 'blockquote' : 'p';
    }
    markup = markup.replace(/<!--[\s\S]*?-->/g, '').replace(new RegExp('<(' + SKIP + ')\\b[^>]*>[\\s\\S]*?</\\1>', 'gi'), ' ');
    parts = markup.split(/(<[^>]*>)/);
    for (i = 0; i < parts.length; i++) {
      if (parts[i].charAt(0) !== '<') { lines[lines.length - 1] += parts[i]; continue; }
      name = (/^<\/?([a-z0-9]+)/i.exec(parts[i]) || ['', ''])[1].toLowerCase();
      closing = parts[i].charAt(1) === '/';
      if (name === 'br') { lines.push(''); }
      if (name === 'div') { flush(); }
      if (!KEEP.hasOwnProperty(name)) { continue; }
      if (name === 'blockquote') { quote = !closing; }
      flush();
      if (!closing && !quote) { tag = KEEP[name]; }
    }
    flush();
    return out;
  }
  function read(kind, source, count, xml) {
    var chunks = xml.split(/<(?:item|entry)(?:\s[^>]*)?>/).slice(1), items = [], i, body, last, when, whole, date;
    for (i = 0; i < chunks.length && items.length < count; i++) {
      whole = field(chunks[i], ['content:encoded', 'content']);
      body = blocks(whole || field(chunks[i], ['description', 'summary']));
      last = body.length ? body[body.length - 1][1].join(' ') : '';
      /* Skip posts for paying readers and cut-off ones: Articles are read whole. */
      if (!body.length || (kind === 'reads' && (/^(read more|continue reading)/i.test(last) || size(body) < 1200))) { continue; }
      date = field(chunks[i], ['pubDate', 'published', 'updated']);
      when = /(\d{4})-(\d\d)-(\d\d)/.exec(date);
      when = when ? new Date(+when[1], when[2] - 1, +when[3]) : new Date(date);
      items.push({
        title: tidy(field(chunks[i], ['title'])), source: source, body: body,
        author: tidy(field(chunks[i], ['dc:creator', 'name'])).replace(/, .*/, ''),
        when: isNaN(when.getTime()) ? '' : when.getDate() + ' ' + MONTHS[when.getMonth()]
      });
    }
    return items;
  }
  function size(body) {
    var total = 0, i;
    for (i = 0; i < body.length; i++) { total += body[i][1].join(' ').length; }
    return total;
  }
  function make(name, className, text) {
    var node = document.createElement(name);
    if (className) { node.className = className; }
    if (text) { node.appendChild(document.createTextNode(text)); }
    return node;
  }
  function story(item, id, kind) {
    var doc = make('div', 'doc ' + kind), byline = [item.source], i, j, node, end = make('img', 'end');
    if (item.author && item.author !== item.source) { byline.push(item.author); }
    if (item.when) { byline.push(item.when); }
    doc.id = id;
    doc.setAttribute('data-title', item.title);
    doc.appendChild(make('h1', '', item.title));
    doc.appendChild(make('p', 'date', byline.join(' \u00b7 ')));
    for (i = 0; i < item.body.length; i++) {
      node = make(item.body[i][0]);
      for (j = 0; j < item.body[i][1].length; j++) {
        if (j) { node.appendChild(make('br')); }
        node.appendChild(document.createTextNode(item.body[i][1][j]));
      }
      doc.appendChild(node);
    }
    end.src = 'end.png';
    doc.appendChild(end);
    return doc;
  }
  function row(item, id, topic) {
    var link = make('a', 'item'), title = item.title;
    if (title.length > 98) { title = title.slice(0, 98).replace(/\s\S*$/, '').replace(/[,.;:]+$/, '') + '\u2026'; }
    link.href = '#' + id;
    link.onclick = function () { return go(id); };
    link.appendChild(make('b', '', title));
    link.appendChild(make('span', '', topic ? topic + ' \u00b7 ' + item.source : item.source));
    return link;
  }
  /* The build has already chosen one story for each topic. Does this one repeat a name or two words from any of them? */
  function repeats(title, rows) {
    var mine = title.replace(/['\u2019]s\b/g, '').match(/[A-Za-z\u00c0-\u00ff0-9]{4,}/g) || [], i, j, theirs, shared, named;
    for (i = 0; i < rows.length; i++) {
      theirs = ' ' + (rows[i].getAttribute('data-words') || '');
      shared = named = 0;
      for (j = 0; j < mine.length; j++) {
        /* The first five letters, so that Cuban counts as Cuba. */
        if (/^(trump|with|from|that|this|what|when|after|over|have|will|your|more|than|says|year|years|their|about)$/i.test(mine[j])) { continue; }
        if (theirs.indexOf(' ' + mine[j].slice(0, mine[j].length > 5 ? 5 : 4).toLowerCase()) >= 0) {
          shared++;
          if (j && /^[A-Z]/.test(mine[j])) { named++; }
        }
      }
      if (named || shared > 1) { return true; }
    }
    return false;
  }
  function listed(title, items) {
    for (var i = 0; i < items.length; i++) { if (items[i].title === title) { return true; } }
    return false;
  }
  /* The sources take turns. */
  function mix(kind) {
    var out = [], n, i, more = true;
    for (n = 0; more; n++) {
      more = false;
      for (i = 0; i < found.length; i++) {
        if (found[i].kind === kind && found[i].items[n]) { out.push(found[i].items[n]); more = true; }
      }
    }
    return out;
  }
  function all(parent, className) {
    var out = [], node;
    for (node = parent.firstChild; node; node = node.nextSibling) {
      if ((' ' + node.className + ' ').indexOf(' ' + className + ' ') >= 0) { out.push(node); }
    }
    return out;
  }
  window.gotFeed = function (kind, source, count, xml) {
    try { found.push({ kind: kind, items: read(kind, source, count, xml) }); } catch (e) { /* one odd feed must not take the page down */ }
  };
  /* Put them among the stories already on the page. Two private articles go before each public one. */
  window.placePrivate = function () {
    var view = document.getElementById('view'), list = document.getElementById('news'), word = document.getElementById('word');
    var news = mix('news'), reads = mix('reads'), rows = all(list, 'item'), docs = all(view, 'article'), i, spot;
    /* One longer read closes the first screen of news. Rows after it are spares. */
    for (i = 0; i < news.length && (repeats(news[i].title, rows) || listed(news[i].title, reads)); i++) { /* look further */ }
    if (i < news.length) {
      list.insertBefore(row(news[i], 'pn0', 'Ideas'), rows[6] || null);
      view.insertBefore(story(news[i], 'pn0', 'fromnews'), word);
    }
    for (i = 0; i < reads.length; i++) {
      spot = docs[Math.floor(i / 2)] || word;
      view.insertBefore(story(reads[i], 'pr' + i, 'article'), spot);
    }
  };
  if (document.documentElement.className.indexOf('offline') >= 0) { document.write('<script src="mine.js"><\/script>'); }
}());
