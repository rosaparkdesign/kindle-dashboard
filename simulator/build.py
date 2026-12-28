"""Make the clickable simulator: python3 build.py --out public && python3 simulator/build.py public OUT"""
import shutil, sys
from datetime import datetime
from pathlib import Path

here, site, out = Path(__file__).parent, Path(sys.argv[1]), Path(sys.argv[2])
shutil.copytree(site, out / "site", ignore=shutil.ignore_patterns("*.tar.gz"))
for font in here.glob("fonts/*.woff2"):
    shutil.copy(font, out / "site")
shutil.copy(here / "index.html", out)

css = out / "site/style.css"
faces = "".join(f"@font-face{{font-family:Bookerly;font-weight:{w};src:url(literata-latin-{w}-normal.woff2)}}\n" for w in (400, 700))
css.write_text(faces + css.read_text())

# window.name survives page changes inside the frame, so it carries the chosen text size.
head = out / "site/head.js"
code = head.read_text()
changed = code.replace("/ 28)", "/ (parseFloat(window.name) || 28))").replace("location.protocol === 'file:'", "true")
assert changed.count("window.name") == 1 and "? 'js offline'" in changed and "location.protocol" not in changed
head.write_text(changed + """
window.kindle = { messaging: { sendMessage: function () {
  document.getElementById('view').innerHTML = '<h1>My books</h1><p>Your Kindle library opens here.</p>';
} } };
window.addEventListener('message', function (e) {
  if (e.source !== window.parent) { return; }
  if (e.data.text && e.data.text !== window.name) { window.name = String(parseFloat(e.data.text) || 28); location.reload(); }
  if (e.data.go === 'home') { location.href = 'index.html'; }
  if (e.data.go === 'back') { history.back(); }
});
""")
