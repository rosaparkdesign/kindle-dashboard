/* ES5 only. The home page: a greeting that follows the Kindle's clock, and one fact a day with its picture. */
(function () {
  var greeted, told;
  function el(id) { return document.getElementById(id); }
  /* Shift the time so that the getUTC functions give the time on the wall. No zone set shows up as an offset of 0. */
  function wall() {
    var now = new Date(), offset = -now.getTimezoneOffset() || window.ZONE;
    return new Date(now.getTime() + offset * 60000);
  }
  window.showHome = function () {
    var time = wall(), hour = time.getUTCHours(), day = Math.floor(time.getTime() / 86400000) % FACTS.length;
    var greeting = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
    /* Touch the page only when something changed: e-ink flickers. */
    if (greeting !== greeted) { el('greeting').innerHTML = greeted = greeting; }
    if (day !== told) {
      told = day;
      el('picture').src = 'home-' + FACTS[day][0] + '.png';
      el('fact').innerHTML = '';
      el('fact').appendChild(document.createTextNode(FACTS[day][1]));
    }
  };
  /* Also catches the hour passing, and the Kindle waking up. */
  setInterval(function () { if (document.body.className === 'home') { showHome(); } }, 5000);
}());
