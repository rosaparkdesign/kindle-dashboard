/* ES5 only. Turns a long page into tap-to-turn screens, which suits e-ink better than scrolling. */
(function () {
  var page = 0, view, bar, step, line;
  function pages() { return Math.max(1, Math.ceil((view.scrollHeight - line) / step)); }
  function show() {
    view.scrollTop = page * step;
    var where = document.getElementById('where');
    if (where) { where.innerHTML = page + 1 < pages() ? 'Next &rsaquo;' : 'End'; }
    var back = document.getElementById('back');
    if (back) { back.innerHTML = page > 0 ? '&lsaquo; Back' : back.getAttribute('data-up'); }
  }
  function layout() {
    var width = window.innerWidth || 758, size = Math.max(14, Math.round(width / 28));
    document.body.style.fontSize = size + 'px';
    if (!bar) { return; }
    document.body.className = 'paged';
    line = Math.round(size * 1.4);
    var height = window.innerHeight - bar.offsetHeight;
    view.style.height = height + 'px';
    if (!document.getElementById('where')) { return; }
    step = height - line * 2; /* overlap two lines so nothing is lost at the edge */
    page = Math.min(page, pages() - 1);
    show();
  }
  window.turn = function (by) {
    if (by < 0 && page === 0) { return true; } /* follow the link up */
    page = Math.max(0, Math.min(pages() - 1, page + by));
    show();
    return false;
  };
  window.onload = function () {
    view = document.getElementById('view');
    bar = document.getElementById('bar');
    /* Inside the Kindle app an outside page would have no way back, so hide those links. */
    if (location.protocol === 'file:') { document.body.id = 'offline'; }
    layout();
    if (window.startGame) { window.startGame(); }
  };
  window.onresize = layout;
}());
