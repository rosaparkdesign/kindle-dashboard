"""Make the clickable simulator, with every style to compare: python3 simulator/build.py OUT ink=DIR pixel=DIR
Each DIR is the output of build.py --style NAME --out DIR."""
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
    css.write_text(faces + css.read_text())

    # window.name survives page changes inside the frame, so it carries the chosen text size.
    head = folder / "head.js"
    code = head.read_text()
    changed = code.replace("/ 28)", "/ (parseFloat(window.name) || 28))").replace("location.protocol === 'file:'", "true")
    assert changed.count("window.name") == 1 and "? 'js offline'" in changed and "location.protocol" not in changed
    head.write_text(changed + """
window.kindle = { messaging: { sendMessage: function () {
  document.body.className = '';
  document.getElementById('view').innerHTML = '<h1>My books</h1><p>Your Kindle library opens here.</p>';
} } };
window.addEventListener('message', function (e) {
  if (e.source !== window.parent) { return; }
  if (e.data.text && e.data.text !== window.name) { window.name = String(parseFloat(e.data.text) || 28); location.reload(); }
  if (e.data.go === 'home') { location.href = 'index.html'; }
  if (e.data.go === 'back') { history.back(); }
  if (e.data.style === 'ink' || e.data.style === 'pixel') { location.href = '../' + e.data.style + '/' + (location.pathname.split('/').pop() || 'index.html'); }
});
""")
shutil.copy(here / "index.html", out)
