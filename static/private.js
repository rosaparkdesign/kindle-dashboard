/* ES5 only. Stories the Kindle fetched itself (fetch_private in kindle/daily/lib.sh), so they are never on the public site.
   Feeds are untrusted: they are read with patterns and shown only as text nodes, never as markup. */
(function () {
  var NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '\u2014', ndash: '\u2013', hellip: '\u2026',
    lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', eacute: '\u00e9' };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var KEEP = { p: 'p', li: 'p', blockquote: 'blockquote', h1: 'h2', h2: 'h2', h3: 'h3', h4: 'h3' };
  var SKIP = 'script|style|aside|figure|figcaption|iframe|table|form|noscript|svg|button';
  var BUTTONS = /^(subscribe( now)?|share|support|leave a comment|give a gift subscription|get more from .*|thanks for reading.*|(watch|read more|listen|more|related): .*|the post .* appeared first on .*|join the reasons to be cheerful community .*|join cancel anytime|weighed down by negative news\?|wait, you.re not a member yet\?|enter your email below .*|or click here to choose exactly .*|\[contact-form.*|(subscribe to|sign up for) our .*newsletter.*|grow your mind|independent journalism has never mattered more.*|(your|every|make a) (gift|donation) .*(doubled|matched|support).*)$/i;
  var found = [], pages = {};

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
  /* The Kindle's script leaves <photo>file original-name</photo> where a story had one it can fetch, often in a figure with a caption. */
  function photos(markup, out) {
    markup = markup.replace(/<(button|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<photo>\s*(photo-[a-z0-9]+\.(?:jpg|png))(?: ([^<]*))?<\/photo>(?:(?:(?!<photo>|<\/figure>|<\/?p\b)[\s\S]){0,600}?<(figcaption|p\b[^>]*caption-text)[^>]*>([\s\S]*?)<\/(?:figcaption|p)>)?/g, function (whole, file, name, kind, caption) {
      out.push({ file: file, name: name || '', caption: tidy((caption || '').replace(/<[^>]*>/g, ' ')).replace(/ ([.,;:)])/g, '$1') });
      return '<photo' + (out.length - 1) + '>';
    });
    /* Out of the figure, which is left out with whatever else is in it. */
    return markup.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, function (figure) { return (figure.match(/<photo\d+>/g) || []).join(''); });
  }
  /* The same picture has the same name, whatever its size or crop: photo-1024x683.jpg is photo.jpg. */
  function plainName(name) { return tidy(name).toLowerCase().replace(/\.(jpe?g|png|webp)$/, '').replace(/_(preview|max(width|height)_).*$/, '').replace(/^crop/, '').replace(/-e\d{9,}$/, '').replace(/-(\d+x\d+|scaled)$/, ''); }
  /* Reduce a story to [tag, lines] blocks. A photo is ['photo', [], what it is]. */
  function blocks(markup) {
    var out = [], tag = 'p', lines = [''], quote = false, strong = false, plain = false, i, parts, name, closing, pictures = [];
    function flush() {
      var kept = [], j, line;
      for (j = 0; j < lines.length; j++) { line = tidy(lines[j]); if (line) { kept.push(line); } }
      /* Interviewers' questions come as paragraphs all in bold. */
      if (tag === 'p' && kept.length && !plain) { tag = 'h3'; }
      plain = false;
      if (kept.length && !BUTTONS.test(kept.join(' '))) { out.push([tag, kept]); }
      lines = [''];
      tag = quote ? 'blockquote' : 'p';
    }
    markup = markup.replace(/<!--[\s\S]*?-->/g, '');
    /* The Conversation advertises its series between two rules, with a picture. */
    markup = markup.replace(/<hr\b[^>]*>(?:(?!<hr\b)[\s\S])*?read more from(?:(?!<hr\b)[\s\S])*<hr\b[^>]*>/gi, ' ');
    markup = photos(markup, pictures).replace(new RegExp('<(' + SKIP + ')\\b[^>]*>[\\s\\S]*?</\\1>', 'gi'), ' ');
    markup = markup.replace(/<(p|div|span)\b[^>]*class="[^"]*caption-text[^"]*"[^>]*>[\s\S]*?<\/\1>/gi, ' ');
    parts = markup.split(/(<[^>]*>)/);
    for (i = 0; i < parts.length; i++) {
      if (parts[i].charAt(0) !== '<') {
        lines[lines.length - 1] += parts[i];
        if (!strong && tidy(parts[i])) { plain = true; }
        continue;
      }
      if (/^<photo\d+>$/.test(parts[i])) { flush(); out.push(['photo', [], pictures[+parts[i].slice(6, -1)]]); continue; }
      name = (/^<\/?([a-z0-9]+)/i.exec(parts[i]) || ['', ''])[1].toLowerCase();
      closing = parts[i].charAt(1) === '/';
      if (name === 'br') { lines.push(''); }
      if (name === 'strong' || name === 'b') { strong = !closing; }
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
    var chunks = xml.split(/<(?:item|entry)(?:\s[^>]*)?>/).slice(1), items = [], i, body, last, at, when, whole, date;
    for (i = 0; i < chunks.length && items.length < count; i++) {
      whole = field(chunks[i], ['content:encoded', 'content']);
      whole = whole.replace(/<h\d[^>]*>\s*donating = loving[\s\S]*$/i, ''); /* The Marginalian's appeal, the same under every piece */
      body = blocks(whole || field(chunks[i], ['description', 'summary']));
      for (at = body.length - 1; at > 0 && body[at][0] === 'photo';) { at--; }
      last = body.length ? body[at][1].join(' ') : '';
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
  /* An empty place, which photos.js fills when the story is opened. */
  function photo(what) {
    var node = make('div', 'photo');
    node.setAttribute('data-file', what.file);
    node.appendChild(make('div'));
    if (what.caption) { node.appendChild(make('p', '', what.caption)); }
    return node;
  }
  function addBlocks(doc, body, before) {
    var i, j, node;
    for (i = 0; i < body.length; i++) {
      if (body[i][0] === 'photo') { doc.insertBefore(photo(body[i][2]), before); continue; }
      node = make(body[i][0]);
      for (j = 0; j < body[i][1].length; j++) {
        if (j) { node.appendChild(make('br')); }
        node.appendChild(document.createTextNode(body[i][1][j]));
      }
      doc.insertBefore(node, before);
    }
  }
  function story(item, id, kind) {
    var doc = make('div', 'doc ' + kind), byline = [], end = make('img', 'end');
    if (item.author && item.author !== item.source) { byline.push(item.author); }
    if (item.when) { byline.push(item.when); }
    doc.id = id;
    doc.setAttribute('data-title', item.title);
    doc.appendChild(make('p', 'from', item.source));
    doc.appendChild(make('h1', '', item.title));
    if (byline.length) { doc.appendChild(make('p', 'date', byline.join(' \u00b7 '))); }
    addBlocks(doc, item.body, null);
    end.src = 'end.png';
    doc.appendChild(end);
    return doc;
  }
  /* The sources take turns. */
  function mix(kind, shown) {
    var out = [], n, i, j, left, more = true;
    for (i = 0; i < found.length; i++) { /* no article that is already in News */
      left = [];
      for (j = 0; j < found[i].items.length; j++) { if (!shown.hasOwnProperty(found[i].items[j].title)) { left.push(found[i].items[j]); } }
      found[i].items = left.slice(0, found[i].count);
    }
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
  window.FEED = { field: field, tidy: tidy, months: MONTHS };
  window.gotFeed = function (kind, source, count, xml) {
    if (kind === 'news') { gotNews(source, count, xml); return; }
    try { found.push({ kind: kind, count: count, items: read(kind, source, count + 2, xml) }); } catch (e) { /* one odd feed must not take the page down */ }
  };
  /* Photos for the front page that the Kindle has fetched. */
  window.PHOTOS = {};
  window.gotPhoto = function (name) { PHOTOS[name] = true; };
  window.gotPage = function (link, markup) {
    try {
      /* The Guardian's API answers in JSON, so its text is still a JSON string here. */
      if (/^https:\/\/www\.theguardian\.com\//.test(link)) { markup = JSON.parse('"' + markup + '"'); }
      /* Invisible characters that old fonts can draw as boxes. */
      markup = markup.replace(/[\u00ad\u200b-\u200f\u2060-\u2064\ufeff]/g, '');
      pages[link] = blocks(field(markup, ['content:encoded']) || markup);
    } catch (e) { /* the summary stays */ }
  };
  /* The front page's photo opens the story too, unless the story has it already. */
  function lead(row, body) {
    var file = row && row.getAttribute('data-photo'), name = file && plainName(row.getAttribute('data-original') || ''), i;
    if (!file || !PHOTOS.hasOwnProperty(file)) { return body; }
    for (i = 0; i < body.length; i++) { if (body[i][0] === 'photo' && (!name || plainName(body[i][2].name) === name)) { return body; } }
    return [['photo', [], { file: file, name: name, caption: tidy(row.getElementsByTagName('small')[0].innerHTML) }]].concat(body);
  }
  /* Swap a news summary for the full story, if the Kindle has it. */
  function complete(doc, row) {
    var body = pages.hasOwnProperty(doc.getAttribute('data-link')) ? pages[doc.getAttribute('data-link')] : [], node, next;
    if (size(body) < 600) { return false; }
    for (node = doc.firstChild; node; node = next) {
      next = node.nextSibling;
      if (node.nodeName !== 'H1' && node.className !== 'from' && node.className !== 'date' && node.className !== 'end') { doc.removeChild(node); }
    }
    addBlocks(doc, lead(row, body), all(doc, 'end')[0]);
    return true;
  }
  /* Put them among the stories already on the page. Two private articles go before each public one. */
  window.placePrivate = function () {
    var view = document.getElementById('view'), word = document.getElementById('word');
    var docs, stories, rows, shown = {}, fetched = false, reads, i, j, spot, row;
    placeChoice();
    docs = all(view, 'article'); stories = all(view, 'fromnews'); rows = all(document.getElementById('news'), 'item');
    for (i in pages) { if (pages.hasOwnProperty(i)) { fetched = true; } }
    for (i = 0; i < stories.length; i++) {
      shown[stories[i].getAttribute('data-title')] = true;
      /* Only whole articles belong in News, so a story the Kindle could not fetch gives way to the next one. */
      for (row = null, j = 0; j < rows.length; j++) { if (rows[j].getAttribute('href') === '#' + stories[i].id) { row = rows[j]; } }
      if (!complete(stories[i], row) && fetched) {
        view.removeChild(stories[i]);
        if (row) { row.parentNode.removeChild(row); }
      }
    }
    reads = mix('reads', shown);
    for (i = 0; i < reads.length; i++) {
      spot = docs[Math.floor(i / 2)] || word;
      view.insertBefore(story(reads[i], 'pr' + i, 'article'), spot);
    }
  };
  if (document.documentElement.className.indexOf('offline') >= 0) { document.write('<script src="mine.js"><\/script>'); }
}());
