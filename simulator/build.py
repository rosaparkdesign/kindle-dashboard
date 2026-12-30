"""Make the clickable simulator: python3 simulator/build.py OUT ink=DIR
DIR is the output of build.py --out DIR. To compare designs, add more NAME=DIR pairs."""
import shutil, sys
from pathlib import Path

here, out = Path(__file__).parent, Path(sys.argv[1])
faces = "".join(f"@font-face{{font-family:Bookerly;font-weight:{w};src:url(literata-latin-{w}-normal.woff2)}}\n" for w in (400, 700))

for name, site in (pair.split("=") for pair in sys.argv[2:]):
    folder = out / name
    shutil.copytree(site, folder, ignore=shutil.ignore_patterns("*.tar.gz"))
    for font in here.glob("fonts/*.woff2"):
        shutil.copy(font, folder)
    css = folder / "style.css"
    css.write_text(faces + css.read_text() + ".item u,.photo img{-webkit-filter:grayscale(1);filter:grayscale(1)}\n")  # as on e-ink

    (folder / "saved.js").write_text("gotSaved([], false);")

    # mine.js may be older than the page here: keep the news it doesn't know, and show the photos that are there.
    private, page = folder / "private.js", folder / "index.html"
    assert "&& fetched)" in private.read_text() and "<script>placePrivate()" in page.read_text()
    private.write_text(private.read_text().replace("&& fetched)", "&& false)"))
    photos = "".join(f"gotPhoto('{p.name}');" for p in sorted(folder.glob("photo-*.jpg")))
    page.write_text(page.read_text().replace("<script>placePrivate()", f"<script>{photos}placePrivate()"))

    # localStorage may be off limits inside the frame. window.name survives page changes there, so it keeps the text size.
    head = folder / "head.js"
    code = head.read_text()
    changed = code.replace("localStorage.text", "window.name").replace("location.protocol === 'file:'", "true")
    assert changed.count("window.name") == 2 and "? 'js offline'" in changed and "location.protocol" not in changed
    head.write_text(changed + """
window.kindle = { messaging: { sendMessage: function () {
  if (!document.getElementById('library')) {
    document.getElementById('view').insertAdjacentHTML('afterbegin', '<div class="doc" id="library"><p style="font-size:28px;padding-top:40px">Your Kindle library opens here.</p></div>');
  }
  go('library');
} } };
// A pretend Kindle for the settings page. Nothing here touches a real device.
window.DEVICE = (function () {
  var now = { airplane: false, wifi: 'Home Wi-Fi', light: 12, battery: 83, sleep: 'drawings' }, pieces = {}, saved = { 'Home Wi-Fi': 1 };
  var near = [['Home Wi-Fi', true, 4], ['Corner Cafe', false, 3], ['Neighbors 5G', true, 2], ['Garden Studio', true, 1]];
  function asleep() {
    var art = Object.keys(pieces).map(function (id) { return pieces[id].one.picture; }).filter(Boolean);
    parent.postMessage({ art: now.sleep === 'art' ? art : [] }, '*');
  }
  return {
    can: ['airplane', 'wifi', 'networks', 'light', 'battery', 'refresh', 'restart', 'books', 'sleep', 'phone'],
    read: function (done) { done({ airplane: now.airplane, wifi: now.airplane ? '' : now.wifi, light: now.light, battery: now.battery, sleep: now.sleep }); },
    airplane: function (on) { now.airplane = on; },
    light: function (level) { now.light = level; },
    refresh: function (done) { setTimeout(function () { if (done) { done('same'); } }, 2500); }, // nothing newer here
    // Saved pieces last until the page is loaded again. The simulator's sleep button wants to know which pictures to show.
    keep: function (piece, done) {
      piece.files.forEach(function (f) { f = f.split('|'); piece.text = piece.text.split('saved-' + f[0]).join(f[1]); if (piece.one.picture === 'saved-' + f[0]) { piece.one.picture = f[1]; } });
      pieces[piece.id] = piece; asleep(); done('ok');
    },
    unkeep: function (id, done) { delete pieces[id]; asleep(); done('ok'); },
    piece: function (id) { setTimeout(function () { gotPiece(id, JSON.parse(pieces[id].text)); }, 200); },
    sleep: function (choice) { now.sleep = choice; asleep(); },
    phone: function (done) { setTimeout(function () { done('kindle-this-is-an-example'); }, 400); },
    send: function (title, line, address, done) { setTimeout(function () { done('ok'); }, 1200); }, // nothing is sent from here
    note: function () {},
    restart: function () { location.reload(); },
    networks: function (done) {
      setTimeout(function () {
        done(near.map(function (n) { return { name: n[0], secure: n[1], strength: n[2], known: !!saved[n[0]], joined: n[0] === now.wifi }; }));
      }, 1200);
    },
    books: function (done) {
      setTimeout(function () {
        done([['Pride and Prejudice', 'Jane Austen'], ['Twenty Thousand Leagues Under the Seas: An Underwater Tour of the World', 'Jules Verne'],
          ['The Secret Garden', 'Frances Hodgson Burnett'], ['Walden', 'Henry David Thoreau'], ['Middlemarch', 'George Eliot'],
          ['The Wind in the Willows', 'Kenneth Grahame'], ['Meditations', 'Marcus Aurelius'], ['Little Women', 'Louisa May Alcott'],
          ['A Room with a View', 'E. M. Forster'], ['The Time Machine', 'H. G. Wells']].map(function (b, i) { return { id: String(i), title: b[0], author: b[1] }; }));
      }, 800);
    },
    openBook: function (id, done) { setTimeout(function () { done('failed'); }, 1000); }, // there is no reader here
    // Any password works here, except "wrongwrong". Like the Kindle, it cannot say why joining failed.
    join: function (name, password, done) {
      setTimeout(function () {
        if (password === 'wrongwrong') { done('failed'); return; }
        now.wifi = name; saved[name] = 1; done('ok');
      }, 1500);
    }
  };
}());
// A trackpad swipe or mouse wheel counts as one swipe on the Kindle.
var sumX = 0, sumY = 0, spent = false, quiet;
window.addEventListener('wheel', function (e) {
  clearTimeout(quiet);
  quiet = setTimeout(function () { sumX = sumY = 0; spent = false; }, 180);
  sumX += e.deltaX; sumY += e.deltaY;
  if (!spent && Math.max(Math.abs(sumX), Math.abs(sumY)) > 50) { spent = true; swipe(-sumX, -sumY); }
});
""")
shutil.copy(here / "index.html", out)
