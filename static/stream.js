/* ES5 only. Inspo never ends: this makes the next piece while the reader is on the one before it. Nothing comes back until everything
   of its kind has been seen, and the Kindle remembers how far it got (localStorage.stream).
   The mix is ORDER, over and over: w a work, art and design in turn; v a poem, by Emily Dickinson and by others in turn; r an article.
   The museum works (catalogue.json) are only words and an address. The Kindle fetches their pictures ahead of time (works in
   kindle/daily/serve.sh), and one without its picture is not shown. If there are none, the works in works.json fill in. */
(function () {
  var ORDER = 'wvwrwvwrwvrwvr', KINDS = ['Art', 'Design'], AHEAD = 2, BEHIND = 6, READY = 4, WANTED = 16, SKIP = 24;
  var now = { step: 0, work: 0, poem: 0, read: 0, spare: { Art: 0, Design: 0 }, poems: [0, 0], at: { Art: 0, Design: 0 }, done: { Art: [], Design: [] }, reads: {}, last: null };
  var stock = { Art: [], Design: [] }, asked = {}, poets = [[], []], pieces = [], ready = { Art: [], Design: [] }, trying = 0, tried = {}, device = '', sent = '', count = 0, plan;
  function el(id) { return document.getElementById(id); }
  function has(map, key) { return map.hasOwnProperty(key); }
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function remember() { try { localStorage.stream = JSON.stringify(now); } catch (e) { /* then it starts over next time */ } }
  function recall() {
    var old, key;
    try { old = JSON.parse(localStorage.stream); } catch (e) { return; }
    for (key in now) { if (old && has(old, key) && typeof old[key] === typeof now[key]) { now[key] = old[key]; } }
  }

  /* The museum works, in parts. */
  window.gotStock = function (kind, start, some) { for (var i = 0; i < some.length; i++) { some[i].kind = kind; stock[kind][start + i] = some[i]; } };
  function want(kind, number) {
    var part = Math.floor(number / STOCK.part), name = kind.toLowerCase() + '-' + part, script;
    if (stock[kind][number] || asked[name]) { return; }
    asked[name] = true;
    script = document.createElement('script');
    script.src = 'stock-' + name + '.js';
    script.onload = supply;
    document.body.appendChild(script);
  }
  /* The numbers of the next works of a kind that were not seen yet. */
  function coming(kind, many) {
    var out = [], n = now.at[kind], i;
    for (i = 0; i < STOCK[kind] && out.length < many; i++) {
      if (now.done[kind].indexOf(n) < 0) { out.push(n); want(kind, n); }
      n = (n + 1) % STOCK[kind];
    }
    return out;
  }
  function sawWork(kind, number) {
    var done = now.done[kind];
    if (done.indexOf(number) < 0) { done.push(number); }
    /* Move on past those seen. One whose picture never comes is left behind in the end. */
    while (done.length > SKIP || done.indexOf(now.at[kind]) >= 0) {
      if (done.indexOf(now.at[kind]) >= 0) { done.splice(done.indexOf(now.at[kind]), 1); }
      now.at[kind] = (now.at[kind] + 1) % STOCK[kind];
    }
  }
  function file(work) { return 'work-' + work.id + '.jpg'; }
  function load(address, done) {
    var picture = new Image(), over = false;
    function end(good) { if (!over) { over = true; done(good && picture.naturalWidth > 200 ? picture : null); } }
    picture.onload = function () { end(true); };
    picture.onerror = function () { end(false); };
    setTimeout(function () { end(false); }, 30000);
    picture.src = address;
  }
  /* Only the Kindle's own program can fetch pictures. The museums don't let other pages show them. */
  function able() { return window.DEVICE && DEVICE.works && device !== 'failed'; }
  /* Tell the Kindle which pictures to fetch, soonest first. It keeps no others, so those just seen are on the list too. */
  function order() {
    var list = [], next = [coming(KINDS[0], WANTED), coming(KINDS[1], WANTED)], i, k, work;
    if (!able()) { return; }
    for (i = 0; i < WANTED; i++) {
      for (k = 0; k < 2; k++) { work = stock[KINDS[k]][next[k][i]]; if (work) { list.push(file(work) + '|' + work.image); } }
    }
    for (i = pieces.length - 1; i >= 0 && list.length < 40; i--) { if (pieces[i].work && list.indexOf(pieces[i].work) < 0) { list.push(pieces[i].work); } }
    if (!list.length || list.join() === sent) { return; }
    sent = list.join();
    DEVICE.works(list, function (how) { device = how; });
  }
  /* Look for pictures that have arrived, until a few works are ready. */
  function supply() {
    var k, i, kind, next, taken, work;
    if (!able()) { return; }
    for (k = 0; k < 2; k++) {
      kind = KINDS[k];
      if (ready[kind].length >= READY / 2 || trying > 3) { continue; }
      next = coming(kind, WANTED);
      for (i = 0; i < next.length && trying < 4; i++) {
        taken = kind + next[i];
        work = stock[kind][next[i]];
        if (!work || (tried[taken] && new Date().getTime() - tried[taken] < 20000)) { continue; }
        tried[taken] = new Date().getTime();
        attempt(kind, next[i], work);
        break;
      }
    }
  }
  function attempt(kind, number, work) {
    function end(picture) {
      trying--;
      if (picture) { tried[kind + number] = Infinity; ready[kind].push({ kind: kind, number: number, work: work, picture: picture }); prepare(); }
      supply();
    }
    trying++;
    load(file(work) + '?' + new Date().getTime(), end); /* it may have been missing a moment ago */
  }

  /* The next piece. plan runs ahead of now, which only counts what was really seen. */
  function work(must) {
    var kind = KINDS[plan.work % 2], other = KINDS[(plan.work + 1) % 2], one = ready[kind].shift() || ready[other].shift(), some, number, picture, facts;
    if (one) {
      facts = { kind: one.kind, title: one.work.title, maker: one.work.maker, year: one.work.year, place: one.work.place, why: one.work.why, page: museum(one.work),
        credit: one.work.from + (/Chicago/.test(one.work.from) ? ' \u00b7 words CC BY 4.0' + (one.work.cut ? ', shortened' : '') : ', CC0') };
      return { doc: workPage(facts, one.picture), work: file(one.work) + '|' + one.work.image, saw: function () { sawWork(one.kind, one.number); now.last = ['w', one.kind, one.number]; } };
    }
    if (!must) { return null; }
    some = spares(kind);
    number = plan.spare[kind]++ % some.length;
    return { doc: spare(kind, number), saw: function () { now.spare[kind] = number + 1; now.last = ['s', kind, number]; } };
  }
  function museum(work) {
    var number = /clevelandart\.org\/([^\/]+)\//.exec(work.image);
    return work.id.charAt(0) === 'a' ? 'https://www.artic.edu/artworks/' + work.id.slice(1) : number ? 'https://clevelandart.org/art/' + number[1] : '';
  }
  function spares(kind) { var out = [], i; for (i = 0; i < WORKS.length; i++) { if (WORKS[i].kind === kind) { out.push(WORKS[i]); } } return out; }
  function spare(kind, number) {
    var one = spares(kind)[number], picture = new Image();
    picture.src = one.image;
    return workPage(one, picture);
  }
  function poem() {
    var who = plan.poem++ % 2, number = plan.poems[who]++ % poets[who].length;
    return { doc: poemPage(poets[who][number]), saw: function () { now.poems[who] = number + 1; now.last = ['v', who, number]; } };
  }
  function article() {
    var doc = takeRead(plan.read, plan.reads), title;
    plan.read++;
    if (!doc) { return null; }
    title = doc.getAttribute('data-title');
    plan.reads[title] = 1;
    return { doc: doc, saw: function () { now.reads[title] = 1; now.last = ['r', title]; } };
  }
  function add(piece) {
    var saw = piece.saw, after = { step: plan.step, work: plan.work, poem: plan.poem, read: plan.read };
    piece.id = piece.doc.id = 'i' + count++;
    piece.saw = function () { var key; if (saw) { saw(); } for (key in after) { if (has(after, key)) { now[key] = after[key]; } } };
    document.getElementById('view').insertBefore(piece.doc, el('word'));
    pieces.push(piece);
  }
  function more(must) {
    var piece = null, tries, what;
    for (tries = 0; !piece && tries < ORDER.length; tries++) {
      what = ORDER.charAt(plan.step % ORDER.length);
      if (what === 'w') {
        piece = work(must);
        if (!piece) { return false; } /* its picture may be about to arrive */
        plan.work++;
      } else { piece = what === 'v' ? poem() : article(); }
      plan.step++;
    }
    if (piece) { add(piece); }
    return !!piece;
  }
  function place(id) { for (var i = 0; i < pieces.length; i++) { if (pieces[i].id === id) { return i; } } return -1; }
  var current = '';
  function prepare() { while (pieces.length - 1 - place(current) < AHEAD && more(false)) { /* another */ } }

  /* For app.js. */
  window.nextPiece = function (id, by) {
    var at = place(id) + by;
    if (at >= pieces.length) { more(true); }
    return pieces[at] ? pieces[at].id : '';
  };
  window.sawPiece = function (id) {
    var at = place(id), old;
    if (id === current || at < 0) { return; }
    current = id;
    if (pieces[at].saw) { pieces[at].saw(); pieces[at].saw = null; remember(); }
    while (at > BEHIND) { old = pieces.shift(); old.doc.parentNode.removeChild(old.doc); at--; }
    /* After the page has been drawn. */
    setTimeout(function () { prepare(); supply(); order(); }, 300);
  };
  /* Begin with the piece the reader was on. */
  function again() {
    var last = now.last, doc = null;
    if (!last) { return; }
    if (last[0] === 'v' && poets[last[1]][last[2]]) { doc = poemPage(poets[last[1]][last[2]]); }
    if (last[0] === 'r') { doc = takeRead(now.read, {}, last[1]); }
    if (last[0] === 's' && spares(last[1])[last[2]]) { doc = spare(last[1], last[2]); }
    if (doc) { add({ doc: doc }); pieces[0].saw = null; }
  }
  window.startStream = function () {
    var i;
    for (i = 0; i < POEMS.length; i++) { poets[POEMS[i].poet === 'Emily Dickinson' ? 0 : 1].push(POEMS[i]); }
    recall();
    plan = copy(now);
    again();
    if (!pieces.length) {
      while (ORDER.charAt(plan.step % ORDER.length) === 'w') { plan.step++; } /* no picture can be ready yet */
      more(true);
    }
    setTimeout(function () { supply(); order(); }, 2000);
    setInterval(function () { supply(); order(); }, 20000);
    return pieces[0].id;
  };
}());
