/* ES5 only. The home page: a greeting that follows the Kindle's clock, and a fact with its picture.
   Each new day and each tap brings the next fact in the list, so none comes back until all have been seen. */
(function () {
  var greeted, today, at, ahead = new Image();
  function el(id) { return document.getElementById(id); }
  /* Shift the time so that the getUTC functions give the time on the wall. No zone set shows up as an offset of 0. */
  function wall() {
    var now = new Date(), offset = -now.getTimezoneOffset() || window.ZONE;
    return new Date(now.getTime() + offset * 60000);
  }
  function picture(n) { return 'home-' + FACTS[n % FACTS.length][0] + '.png'; }
  function tell(day, n) {
    today = day;
    at = n % FACTS.length;
    try { localStorage.fact = day + ':' + at; } catch (e) { /* the next visit starts from the date */ }
    el('picture').src = picture(at);
    el('fact').innerHTML = '';
    el('fact').appendChild(document.createTextNode(FACTS[at][1]));
    ahead.src = picture(at + 1); /* so that the next tap shows at once */
  }
  window.showHome = function () {
    var time = wall(), hour = time.getUTCHours(), day = Math.floor(time.getTime() / 86400000), last;
    var greeting = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
    /* Touch the page only when something changed: e-ink flickers. */
    if (greeting !== greeted) { el('greeting').innerHTML = greeted = greeting; }
    if (at === undefined) {
      try { last = /^(\d+):(\d+)$/.exec(localStorage.fact || ''); } catch (e) { /* as if new */ }
      if (last) { tell(day, +last[2] + (+last[1] === day ? 0 : 1)); } else { tell(day, day); }
    } else if (day !== today) { tell(day, at + 1); }
  };
  window.nextFact = function () { showHome(); tell(today, at + 1); };
  /* Also catches the hour passing, and the Kindle waking up. */
  setInterval(function () { if (document.body.className === 'home') { showHome(); } }, 5000);
}());
