/* ES5 only. The Kindle makes its own front page, the way curate.py does for the site: the best story for each topic,
   and never the same subject twice. feeds.js holds the headlines, and fresh.js says when they change.
   NEWS (feeds, topics, sites, word lists) comes from build.py. Feeds are untrusted: they are shown only as text. */
(function () {
  var WORD = /[A-Za-z\u00c0-\u00ff0-9]+(?:\.[A-Za-z]\.?)*/g, CHECK = 60000, SPARE = 6;
  var chosen, wanted, current = {}, feeds, busy = false, due = false, timer;
  function el(id) { return document.getElementById(id); }
  function has(map, key) { return map.hasOwnProperty(key); }
  function can(name) {
    for (var i = 0; window.DEVICE && i < DEVICE.can.length; i++) { if (DEVICE.can[i] === name) { return true; } }
    return false;
  }
  function shorten(text, limit) {
    return text.length <= limit ? text : text.slice(0, limit).replace(/ [^ ]*$/, '').replace(/[,.;:]+$/, '') + '\u2026';
  }

  /* Reading a feed. The Kindle's script has left out the article itself and every attribute, but kept the first picture. */
  function plain(markup) {
    return FEED.tidy(markup.replace(/<(script|style|figure|figcaption|iframe|table|form|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<\/?(p|blockquote|h[1-4]|li|br)\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, ''));
  }
  /* The same name as photo_name in build.py. */
  function photoName(link) {
    var number = 5381, i;
    for (i = 0; i < link.length; i++) { number = (number * 33 + link.charCodeAt(i)) % 4294967296; }
    return 'photo-' + ('0000000' + number.toString(16)).slice(-8) + '.jpg';
  }
  function crediting(caption) {
    var part = caption.match(/<cite>[\s\S]*?<\/cite>/g) || (caption.match(/<span>[\s\S]*?<\/span>/g) || []).slice(1), text, cut;
    text = FEED.tidy((part.length ? part[part.length - 1] : caption).replace(/<[^>]*>/g, ''));
    if (part.length) { return text; }
    cut = /^[\s\S]*[a-z0-9"\u201d]\. ([\s\S]*)$/.exec(text);
    return cut ? cut[1] : text;
  }
  /* The first picture that is a photo for this story. */
  function picture(chunk) {
    var parts = chunk.split('<photo>').slice(1), i, address, caption;
    for (i = 0; i < parts.length; i++) {
      address = FEED.tidy(parts[i].split('</photo>')[0]);
      if (/^https:\/\/(grist|kffhealthnews|stateline)\.org\//.test(address)) {
        if (address.indexOf('?') >= 0) { continue; } /* a picture for some other story */
        address += '?w=1024&quality=75';
      }
      if (!/^https:\/\/[^|\s]+$/.test(address) || !/\.jpe?g\b/i.test(address)) { continue; }
      caption = /^[^<]*<\/photo>\s*(?:<\/a>\s*)?<figcaption>([\s\S]*?)<\/figcaption>/.exec(parts[i]);
      return [address, (FEED.tidy(FEED.field(chunk, ['media:credit'])) || (caption ? crediting(caption[1]) : '')).slice(0, 80)];
    }
    return ['', ''];
  }
  function moment(text) {
    var iso = /^\s*(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d+)?(Z|([+-])(\d\d):?(\d\d))\s*$/.exec(text), time;
    if (!iso) { return new Date(text).getTime() || 0; }
    time = Date.UTC(+iso[1], iso[2] - 1, +iso[3], +iso[4], +iso[5], +iso[6]);
    return iso[8] ? time - (iso[8] === '-' ? -1 : 1) * (iso[9] * 60 + +iso[10]) * 60000 : time;
  }
  function read(number, count, xml) {
    var chunks = xml.split(/<(?:item|entry)(?:\s[^>]*)?>/).slice(1), feed = NEWS.feeds[number], out = [], i, title, link, photo, id;
    for (i = 0; i < chunks.length && out.length < count; i++) {
      title = FEED.tidy(FEED.field(chunks[i], ['title']));
      link = FEED.tidy(FEED.field(chunks[i], ['link']));
      id = /<id>tag:theconversation\.com,2011:article\/(\d+)<\/id>/.exec(chunks[i]); /* its link was an attribute */
      if (id) { link = 'https://theconversation.com/article-' + id[1]; }
      if (!title) { continue; }
      photo = feed.photos ? picture(chunks[i]) : ['', ''];
      out.push({
        title: title, link: link, source: feed.name, feed: feed.url, signal: feed.signal, photo: photo[0], credit: photo[1],
        author: FEED.tidy(FEED.field(chunks[i], ['dc:creator', 'name'])).replace(/,.*/, ''),
        when: moment(FEED.field(chunks[i], ['pubDate', 'published', 'updated'])),
        summary: shorten(plain(FEED.field(chunks[i], ['description', 'summary'])).replace(/ read article$/, '').replace(/ ?The post .* appeared first on .*$/, ''), 220)
      });
    }
    return out;
  }

  /* Choosing: a port of curate.py, which explains the rules. Words are looked up by their first four letters, for speed. */
  function set(list) { var out = {}, i; for (i = 0; i < list.length; i++) { out[list[i]] = true; } return out; }
  function alike(a, b) { return a === b || (Math.min(a.length, b.length) > 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)); }
  function choose(lists, now) {
    var common = set(NEWS.common.split(' ')), skip = new RegExp(NEWS.skip, 'i'), minor = new RegExp(NEWS.minor), light = set(NEWS.light);
    var all = {}, titles = [], names = {}, telling = {}, ordinary = {}, nearby = {}, hard = {}, picks = [], used = {}, newest = 0, i, j, k, t, item, topic, list, some, age, score, near, taken, count;
    var missed = {}, today = new Date().getTime(); /* stories that could not be fetched, from private.js */
    try { missed = JSON.parse(localStorage.missed || '{}'); } catch (e) { /* none */ }
    function text(title) { return title.replace(/\u2019/g, "'").replace(/'s/g, ''); }
    function add(index, word, n) { var key = '.' + word.slice(0, 4); (index[key] = index[key] || []).push([word, n]); }
    function subject(one) {
      var name = {}, word = {}, found = text(one.title).match(WORD) || [], n, w;
      for (n = 0; n < found.length; n++) {
        w = found[n].toLowerCase().replace(/\.+$/, '');
        if (found[n].charAt(0) !== found[n].charAt(0).toLowerCase() && w.length > 1 && !has(common, w) && !has(ordinary, w)) { name[w] = true; }
      }
      found = text(one.title + ' ' + one.summary).match(WORD) || [];
      for (n = 0; n < found.length; n++) { w = found[n].toLowerCase().replace(/\.+$/, ''); if (w.length > 3 && !has(common, w)) { word[w] = true; } }
      return [name, word];
    }
    /* Every story on the same subject: a shared name, or four shared telling words. */
    function matches(title) {
      var out = {}, hits = {}, one = all['.' + title].about, w, spot, n, seen;
      if (has(nearby, '.' + title)) { return nearby['.' + title]; }
      for (w in one[0]) { for (spot = names['.' + w.slice(0, 4)] || [], n = 0; n < spot.length; n++) { if (alike(w, spot[n][0])) { out[spot[n][1]] = true; } } }
      for (w in one[1]) {
        for (seen = {}, spot = telling['.' + w.slice(0, 4)] || [], n = 0; n < spot.length; n++) {
          if (!seen[spot[n][1]] && alike(w, spot[n][0])) { seen[spot[n][1]] = true; hits[spot[n][1]] = (hits[spot[n][1]] || 0) + 1; }
        }
      }
      for (n in hits) { if (hits[n] >= 4) { out[n] = true; } }
      return (nearby['.' + title] = out);
    }
    for (t = 0; t < lists.length; t++) {
      for (i = 0; i < lists[t][1].length; i++) {
        for (j = 0; j < lists[t][1][i].length; j++) {
          item = lists[t][1][i][j];
          newest = Math.max(newest, item.when);
          if (!has(all, '.' + item.title)) { titles.push(item.title); all['.' + item.title] = { n: titles.length - 1 }; }
          all['.' + item.title].item = item;
          if (t < 3) { hard[all['.' + item.title].n] = true; }
        }
      }
    }
    if (newest) { now = Math.min(now, newest); }
    for (i = 0; i < titles.length; i++) {
      item = all['.' + titles[i]].item;
      some = (item.title + ' ' + item.summary).match(/[\w\u00c0-\u024f]+/g) || [];
      for (j = 0; j < some.length; j++) { if (/^[a-z\u00e0-\u00ff]+$/.test(some[j])) { ordinary[some[j]] = true; } }
    }
    for (i = 0; i < titles.length; i++) {
      item = all['.' + titles[i]];
      item.about = subject(item.item);
      for (k in item.about[0]) { add(names, k, i); }
      for (k in item.about[1]) { add(telling, k, i); }
    }
    function cover(title) {
      var sources = {}, near = matches(title), n, out = [0, 0], who;
      for (n in near) { out[1]++; who = all['.' + titles[n]].item.source; if (!has(sources, who)) { sources[who] = true; out[0]++; } }
      return out;
    }
    for (t = 0; t < lists.length; t++) {
      topic = lists[t][0];
      list = [];
      for (i = 0; i < lists[t][1].length; i++) {
        for (j = 0; j < lists[t][1][i].length; j++) {
          item = lists[t][1][i][j];
          age = item.when ? (now - item.when) / 86400000 : 9;
          if (item.signal || item.link.indexOf('/show/') >= 0 || age > 7 || skip.test(item.title) || today - (missed[item.link] || 0) < 86400000) { continue; }
          near = matches(item.title);
          for (taken = false, k = 0; k < picks.length; k++) { if (near[all['.' + picks[k].title].n]) { taken = true; } }
          if (has(light, topic)) { for (k in near) { if (hard[k] && titles[k] !== item.title) { taken = true; } } }
          if (taken) { continue; }
          score = -0.1 * j - 0.8 * i - (t < 3 ? 1.5 : 0.7) * age - (minor.test(item.title) ? 1.5 : 0) - 0.8 * (used[item.source] || 0);
          if (t < 3) { count = cover(item.title); score += 2 * count[0] + Math.min(count[1], 12) * (t ? 0.1 : 0.5); }
          list.push([score, list.length, item]);
        }
      }
      list.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
      for (i = 0; i < Math.min(SPARE, list.length); i++) { if (line(list[i][2])) { break; } }
      if (i < Math.min(SPARE, list.length)) {
        item = list[i][2];
        used[item.source] = (used[item.source] || 0) + 1;
        picks.push({ topic: topic, title: item.title, link: item.link, source: item.source, author: item.author, when: item.when,
          summary: item.summary, photo: item.photo, credit: item.credit, line: line(item) });
      }
    }
    return picks;
  }
  /* Where the full story is; the same as whole() in build.py. */
  function line(item) {
    var site = NEWS.sites[item.source], parts = [item.link, item.feed, '<link>' + item.link + '</link>', '</item>'];
    if (site) { parts = [item.link, site.api ? site.api.replace('{path}', item.link.replace(/^https:\/\/[^\/]*\/?|[?#].*$/g, '')) : item.link, site.start, site.end]; }
    return /^https:\/\/[^|\s]+$/.test(item.link) && parts.join('').indexOf('|') < 0 ? parts.join('|') : '';
  }

  /* The page: put the Kindle's choice in place of the site's. private.js then adds the full stories. */
  function make(name, text, className) {
    var node = document.createElement(name);
    if (className) { node.className = className; }
    if (text) { node.appendChild(document.createTextNode(text)); }
    return node;
  }
  function row(item, id) {
    var node = make('a', '', 'item'), parts = [['em'], ['u'], ['small', item.credit], ['b', shorten(item.title, 120)], ['span', item.topic], ['i', item.summary]], i;
    node.setAttribute('href', '#' + id);
    node.setAttribute('data-topic', item.topic);
    node.setAttribute('data-source', item.source);
    node.setAttribute('data-photo', item.photo ? photoName(item.link) : '');
    node.setAttribute('data-original', item.photo || '');
    node.onclick = function () { return go(id); };
    for (i = 0; i < parts.length; i++) { node.appendChild(make(parts[i][0], parts[i][1])); }
    return node;
  }
  function story(item, id) {
    var doc = make('div', '', 'doc fromnews'), end = make('img', '', 'end'), day = item.when && new Date(item.when + ZONE * 60000), byline = [];
    if (item.author) { byline.push(item.author); }
    if (day) { byline.push(day.getUTCDate() + ' ' + FEED.months[day.getUTCMonth()]); }
    doc.id = id;
    doc.setAttribute('data-title', item.title);
    doc.setAttribute('data-link', item.link);
    doc.appendChild(make('p', item.source, 'from'));
    doc.appendChild(make('h1', item.title));
    if (byline.length) { doc.appendChild(make('p', byline.join(' \u00b7 '), 'date')); }
    doc.appendChild(make('p', item.summary));
    end.src = 'end.png';
    doc.appendChild(end);
    return doc;
  }
  window.gotChoice = function (text) { try { chosen = JSON.parse(text); } catch (e) { /* the site's own choice stays */ } };
  window.placeChoice = function () {
    var news = el('news'), view = el('view'), old, i, n;
    if (chosen && chosen.length) {
      for (old = document.querySelectorAll('#news .item, .fromnews'), i = 0; i < old.length; i++) { old[i].parentNode.removeChild(old[i]); }
      for (n = 0; n < chosen.length; n++) {
        news.appendChild(row(chosen[n], 'n' + n));
        view.insertBefore(story(chosen[n], 'n' + n), news.nextSibling);
      }
    }
    for (old = document.querySelectorAll('.fromnews'), i = 0; i < old.length; i++) { current[old[i].getAttribute('data-title')] = true; }
  };

  /* Choosing again. */
  function load(file, done) {
    var script = document.createElement('script');
    script.src = file + '?' + new Date().getTime();
    script.onload = script.onerror = function () { document.body.removeChild(script); done(); };
    document.body.appendChild(script);
  }
  window.gotNews = function (number, count, xml) { try { if (feeds) { feeds[number] = read(number, count, xml); } } catch (e) { /* one odd feed must not stop the others */ } };
  window.pickNews = function () {
    var lists = [], i, j, some;
    for (i = 0; i < NEWS.topics.length; i++) {
      for (some = [], j = 0; j < NEWS.topics[i][1].length; j++) { if (feeds[NEWS.topics[i][1][j]]) { some.push(feeds[NEWS.topics[i][1][j]]); } }
      lists.push([NEWS.topics[i][0], some]);
    }
    return choose(lists, new Date().getTime());
  };
  /* done hears 'new', 'same' or 'failed'. */
  function again(done) {
    var id = wanted, began, loaded;
    function end(how) { busy = false; feeds = null; if (how !== 'failed' && id) { try { localStorage.picked = id; } catch (e) { /* it chooses again next time */ } } done(how); }
    busy = true;
    feeds = {};
    began = new Date().getTime();
    load('feeds.js', function () {
      var picks, pages = [], photos = [], other = false, i;
      loaded = new Date().getTime();
      try { picks = pickNews(); } catch (e) { picks = []; }
      if (DEVICE.note) { DEVICE.note('chose ' + picks.length + ' stories: feeds took ' + (loaded - began) / 1000 + ' s, choosing ' + (new Date().getTime() - loaded) / 1000 + ' s'); }
      if (picks.length < 4) { end('failed'); return; }
      for (i = 0; i < picks.length; i++) {
        pages.push(picks[i].line);
        delete picks[i].line;
        if (picks[i].photo) { photos.push(photoName(picks[i].link) + '|' + picks[i].photo); picks[i].photo = picks[i].photo.replace(/[?#].*$/, '').replace(/^.*\//, ''); }
        if (!has(current, picks[i].title)) { other = true; }
      }
      if (!other) { end('same'); return; }
      DEVICE.pick({ pages: pages, photos: photos, data: JSON.stringify(picks) }, function (how) { end(how === 'ok' ? 'new' : 'failed'); });
    });
  }
  function quiet() { var at = window.reading(); return at === 'news' || at === 'home'; }
  function reload() {
    try { localStorage.reopen = window.reading(); } catch (e) { /* it opens on the home page */ }
    location.reload();
  }
  window.gotFresh = function (id) { wanted = id; };
  function check() {
    if (busy) { return; }
    if (due) { if (quiet()) { reload(); } return; }
    load('fresh.js', function () {
      var last = '';
      try { last = localStorage.picked; } catch (e) { /* choose again */ }
      if (busy || !wanted || wanted === last || !quiet()) { return; }
      again(function (how) { if (how === 'new') { due = true; if (quiet()) { reload(); } } });
    });
  }
  function say(text) {
    var place = el('renew').getElementsByTagName('span')[0];
    clearTimeout(timer);
    place.innerHTML = '';
    place.appendChild(document.createTextNode(text));
  }
  function finish(text) { say(text); timer = setTimeout(function () { say(''); }, 8000); }
  /* The refresh button: fetch the feeds, choose, fetch the stories and photos, and show them. */
  window.renew = function () {
    if (busy) { return false; }
    busy = true;
    say('Looking for news');
    DEVICE.refresh(function (how) {
      function end(got) {
        busy = false;
        if (got === 'new') { due = true; say(''); if (quiet()) { reload(); } }
        else { finish(got === 'same' ? 'No newer stories' : 'Couldn\u2019t get news'); }
      }
      if (how === 'failed' || !can('pick')) { end(how); return; }
      load('fresh.js', function () { say('Making your page'); again(end); });
    });
    return false;
  };
  window.startPicking = function () {
    if (can('refresh')) { el('renew').className = 'on'; }
    if (can('pick')) { setTimeout(check, 5000); setInterval(check, CHECK); }
  };
}());
