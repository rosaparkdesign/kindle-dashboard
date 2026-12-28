"""Build the Kindle dashboard as plain static pages. Standard library only."""
import argparse, html, json, math, shutil, sys, tarfile, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).parent
CONTENT = "{http://purl.org/rss/1.0/modules/content/}encoded"
NEAR = {"ink": "Striped", "pixel": "Dotted"}
CREATOR = "{http://purl.org/dc/elements/1.1/}creator"
KEEP = {"p": "p", "blockquote": "blockquote", "h1": "h2", "h2": "h2", "h3": "h3", "h4": "h3", "li": "p"}
SKIP = {"script", "style", "figure", "figcaption", "iframe", "table", "form", "noscript"}


class Blocks(HTMLParser):
    """Reduce feed HTML to (tag, text) blocks, so no feed markup reaches the page."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks, self.tag, self.text, self.skip = [], "p", "", 0

    def flush(self):
        text = " ".join(self.text.split())
        if text:
            self.blocks.append((self.tag, text))
        self.text, self.tag = "", "p"

    def handle_starttag(self, tag, attrs):
        if tag in SKIP:
            self.skip += 1
        elif tag in KEEP:
            in_quote = self.tag == "blockquote" and tag == "p"
            self.flush()
            self.tag = "blockquote" if in_quote else KEEP[tag]
        elif tag == "br":
            self.text += " "

    def handle_endtag(self, tag):
        if tag in SKIP:
            self.skip = max(0, self.skip - 1)
        elif tag in KEEP:
            self.flush()

    def handle_data(self, data):
        if not self.skip:
            self.text += data


def blocks(markup):
    parser = Blocks()
    parser.feed(markup or "")
    parser.close()
    parser.flush()
    return parser.blocks


def shorten(text, limit):
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


def parse(xml, feed):
    items = []
    for node in ET.fromstring(xml).iter("item"):
        summary = [(tag, text.removesuffix(" read article")) for tag, text in blocks(node.findtext("description"))]
        try:
            when = parsedate_to_datetime(node.findtext("pubDate") or "")
        except (TypeError, ValueError):
            when = None
        items.append({
            "title": " ".join(html.unescape(node.findtext("title") or "").split()),
            "link": (node.findtext("link") or "").strip(),
            "author": (node.findtext(CREATOR) or "").strip(),
            "when": when, "source": feed["name"], "full_text": bool(feed.get("full_text")), "credit": feed.get("credit", ""),
            "summary": shorten(" ".join(t for _, t in summary), 220),
            "body": blocks(node.findtext(CONTENT)) if feed.get("full_text") else summary,
        })
    return [i for i in items if i["title"]][:feed["count"]]


def fetch(feed):
    request = urllib.request.Request(feed["url"], headers={"User-Agent": "kindle-dashboard/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def collect(feeds, load):
    found = []
    for feed in feeds:
        try:
            items = parse(load(feed), feed)
            print(f"{feed['name']}: {len(items)} items")
            found.append(items)
        except Exception as error:  # one broken source must not take the others down
            print(f"{feed['name']}: skipped ({error})", file=sys.stderr)
    # Take turns between sources, so the first screen is a mix.
    return [items[n] for n in range(max(map(len, found), default=0)) for items in found if n < len(items)]


def e(text):
    return html.escape(text, quote=True)


def page(title, body, up=None, scripts="", kind=""):
    bar = ""
    if up:
        bar = (f'<div id="bar"><table><tr><td><a id="back" data-up="{e(up[1])}" href="{up[0]}" onclick="return turn(-1)">{e(up[1])}</a></td>'
               '<td><a href="index.html">Home</a></td>'
               '<td><a id="where" href="#" onclick="return turn(1)">Next &rsaquo;</a></td></tr></table></div>')
    kind = f' class="{"paged" if bar else kind}"'
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{e(title)}</title><link rel="stylesheet" href="style.css"><script src="head.js"></script></head><body{kind}>'
            f'<div id="view">{body}</div><div id="mask"></div>{bar}<script src="app.js"></script>{scripts}</body></html>')


def row(item, href, note):
    return f'<a class="item" href="{href}"><b>{e(item["title"])}</b><span>{e(note)}</span></a>'


def build(config, load, out, now, style):
    news, reads = collect(config["news"], load), collect(config["reads"], load)
    if not news and not reads:
        raise SystemExit("Every feed failed; leaving the published pages alone.")
    out.mkdir(parents=True, exist_ok=True)
    for path in [*(ROOT / "static").iterdir(), *(ROOT / "styles" / style).iterdir()]:
        if path.name != "style.css":
            shutil.copy(path, out)
    (out / "style.css").write_text("".join((ROOT / folder / "style.css").read_text() for folder in ("static", f"styles/{style}")))

    def write(name, text):
        (out / name).write_text(text, encoding="utf-8")

    for prefix, items, up in (("n", news, ("news.html", "News")), ("r", reads, ("reads.html", "Reads"))):
        for number, item in enumerate(items):
            byline = " · ".join(x for x in (item["source"], item["author"], item["when"] and f'{item["when"]:%-d %B}') if x)
            body = "".join(f"<{tag}>{e(text)}</{tag}>" for tag, text in item["body"])
            link = item["link"] if item["link"].startswith(("https://", "http://")) else ""
            host = urllib.parse.urlsplit(link).netloc.removeprefix("www.")
            excerpt = "" if item["full_text"] else "This is only the opening. "
            more = f'<p class="site">{excerpt}The original is at {e(host)}.</p><p class="outside">{excerpt}<a href="{e(link)}"><u>Open the original page</u></a></p>' if link else ""
            credit = f'<p>{e(item["credit"])}</p>' if item["credit"] else ""
            write(f"{prefix}{number}.html", page(item["title"], f'<h1>{e(item["title"])}</h1><p class="date">{e(byline)}</p>{body}{credit}{more}<img class="end" src="end.png" alt="">', up))

    write("news.html", page("News", '<div class="head"><img src="news.png" alt=""><h1>News</h1></div>' + "".join(row(i, f"n{n}.html", i["source"]) for n, i in enumerate(news)), ("index.html", "")))
    write("reads.html", page("Reads", '<div class="head"><img src="reads.png" alt=""><h1>Reads</h1></div>' + "".join(row(i, f"r{n}.html", i["source"]) for n, i in enumerate(reads)), ("index.html", "")))

    stamp = f"{now:%Y%m%d%H%M%S}"
    scene = '<img id="scene" src="scene.png" alt="">'
    home = (f'<div id="top"><p class="date">{now:%A, %-d %B}</p><h1>{e(config["title"])}</h1></div>{scene}'
            '<div id="menu"><a href="news.html">News</a><i>, </i><a href="reads.html">Reads</a><i>, </i><br>'
            '<a href="word.html">Five Letters</a><span class="books"><i>, </i><a href="#" onclick="return openBooks()">My books</a></span></div>')
    # app.js drops the last of these when the screen has no room for them.
    picks = [(i, "n0.html") for i in news[:1]] + [(i, "r0.html") for i in reads[:1]] + [(i, "n1.html") for i in news[1:2]]
    home += '<div id="picks">' + "".join(row({**i, "title": shorten(i["title"], 90)}, href, i["source"]) for i, href in picks) + "</div>"
    write("index.html", page(config["title"], home, kind="home", scripts=f'<script>watchStamp("{stamp}")</script>'))
    write("stamp.js", f'if(window.gotStamp){{gotStamp("{stamp}")}}')

    guesses = set((ROOT / "guesses.txt").read_text().split())
    answers = sorted(set(w for w in (ROOT / "answers.txt").read_text().split() if len(w) == 5) & guesses)
    while math.gcd(7, len(answers)) != 1:
        answers.pop()
    write("words.js", f"var ANSWERS='{' '.join(answers)}'.split(' ');var GUESSES='{' '.join(sorted(guesses))}';")
    game = ('<img id="mood" src="think.png" alt=""><table id="grid"></table><p id="say"></p><div id="keys"></div>'
            f'<p class="key">Black: right place. {NEAR[style]}: wrong place. No box: not in the word.</p>'
            '<table style="margin-top:.6em;text-align:center"><tr><td><a href="index.html"><u>Home</u></a></td>'
            '<td><a href="#" onclick="return practice()"><u>Practice word</u></a></td></tr></table>')
    write("word.html", page("Five Letters", game, kind="game", scripts='<script src="words.js"></script><script src="game.js"></script>'))

    # The Kindle app downloads this one file, so it can show everything offline.
    files = sorted(p for p in out.iterdir() if p.suffix in (".html", ".css", ".js", ".png", ".ttf"))
    with tarfile.open(out / "site.tar.gz", "w:gz") as bundle:
        for path in files:
            bundle.add(path, arcname=path.name)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--out", type=Path, default=ROOT / "public")
    args.add_argument("--timezone", default="America/New_York")
    args.add_argument("--style", choices=("ink", "pixel"), default="ink")
    args.add_argument("--samples", type=Path, help="folder of saved feeds to use instead of the network")
    args = args.parse_args()
    loader = (lambda f: (args.samples / f"{f['name']}.xml").read_bytes()) if args.samples else fetch
    build(json.loads((ROOT / "feeds.json").read_text()), loader, args.out, datetime.now(ZoneInfo(args.timezone)), args.style)
