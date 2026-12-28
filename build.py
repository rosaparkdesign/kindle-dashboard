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


TABS = (("news", "news.html", "News"), ("reads", "reads.html", "Articles"), ("word", "word.html", "Game"))


def page(title, body, tab="", top="", up="", scripts="", kind=""):
    """Every page has the same strip on top, and the same tabs below; up is where the current tab leads."""
    top = top or ('<div id="pager"><a id="prev" href="#" onclick="return turn(-1)"></a><span id="count"></span>'
                  '<a id="next" href="#" onclick="return turn(1)"></a></div>')
    nav = "".join(f'<td><a class="{name}{" on" if name == tab else ""}" href="{up if up and name == tab else href}"><i></i>{label}</a></td>'
                  for name, href, label in TABS)
    nav += '<td class="shelf"><a class="books" href="#" onclick="return openBooks()"><i></i>Books</a></td>'
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{e(title)}</title><link rel="stylesheet" href="style.css"><script src="head.js"></script></head><body class="{kind}">'
            f'<div id="top"><a id="logo" href="index.html">The Daily Page</a>{top}</div>'
            f'<div id="view">{body}</div><div id="mask"></div><div id="bar"><table><tr>{nav}</tr></table></div>'
            f'<script src="app.js"></script>{scripts}</body></html>')


def row(item, href, note):
    return f'<a class="item" id="{href[:-5]}" href="{href}"><b>{e(item["title"])}</b><span>{e(note)}</span></a>'


def build(config, load, out, now):
    news, reads = collect(config["news"], load), collect(config["reads"], load)
    if not news and not reads:
        raise SystemExit("Every feed failed; leaving the published pages alone.")
    out.mkdir(parents=True, exist_ok=True)
    for path in (ROOT / "static").iterdir():
        shutil.copy(path, out)

    def write(name, text):
        (out / name).write_text(text, encoding="utf-8")

    for prefix, items, tab in (("n", news, "news"), ("r", reads, "reads")):
        for number, item in enumerate(items):
            byline = " · ".join(x for x in (item["source"], item["author"], item["when"] and f'{item["when"]:%-d %B}') if x)
            body = "".join(f"<{tag}>{e(text)}</{tag}>" for tag, text in item["body"])
            link = item["link"] if item["link"].startswith(("https://", "http://")) else ""
            host = urllib.parse.urlsplit(link).netloc.removeprefix("www.")
            excerpt = "" if item["full_text"] else "This is only the opening. "
            more = f'<p class="site">{excerpt}The original is at {e(host)}.</p><p class="outside">{excerpt}<a href="{e(link)}"><u>Open the original page</u></a></p>' if link else ""
            credit = f'<p>{e(item["credit"])}</p>' if item["credit"] else ""
            write(f"{prefix}{number}.html", page(item["title"], f'<h1>{e(item["title"])}</h1><p class="date">{e(byline)}</p>{body}{credit}{more}<img class="end" src="end.png" alt="">',
                                               tab=tab, up=f"{tab}.html#{prefix}{number}"))

    write("news.html", page("News", '<div class="head"><img src="news.png" alt=""><h1>News</h1></div>' + "".join(row(i, f"n{n}.html", i["source"]) for n, i in enumerate(news)), tab="news"))
    write("reads.html", page("Articles", '<div class="head"><img src="reads.png" alt=""><h1>Articles</h1></div>' + "".join(row(i, f"r{n}.html", i["source"]) for n, i in enumerate(reads)), tab="reads"))

    stamp = f"{now:%Y%m%d%H%M%S}"
    # app.js drops the last of these when the screen has no room for them.
    picks = [(i, "n0.html") for i in news[:1]] + [(i, "r0.html") for i in reads[:1]] + [(i, f"n{n}.html") for n, i in enumerate(news[:4]) if n]
    home = ('<div id="picks">' + "".join(row({**i, "title": shorten(i["title"], 90)}, href, i["source"]) for i, href in picks)
            + '</div><img id="scene" src="scene.png" alt="">')
    write("index.html", page(config["title"], home, top=f'<span id="date">{now:%A, %-d %B}</span>', kind="home",
                             scripts=f'<script>watchStamp("{stamp}")</script>'))
    write("stamp.js", f'if(window.gotStamp){{gotStamp("{stamp}")}}')

    guesses = set((ROOT / "guesses.txt").read_text().split())
    answers = sorted(set(w for w in (ROOT / "answers.txt").read_text().split() if len(w) == 5) & guesses)
    while math.gcd(7, len(answers)) != 1:
        answers.pop()
    write("words.js", f"var ANSWERS='{' '.join(answers)}'.split(' ');var GUESSES='{' '.join(sorted(guesses))}';")
    game = ('<img id="mood" src="think.png" alt=""><table id="grid"></table><p id="say"></p><div id="keys"></div>'
            '<p class="key">Black: right place. Striped: wrong place. No box: not in the word.</p>')
    write("word.html", page("Five Letters", game, tab="word", kind="game",
                            top='<a id="practice" href="#" onclick="return practice()">Practice word</a>', scripts='<script src="words.js"></script><script src="game.js"></script>'))

    # The Kindle app downloads this one file, so it can show everything offline.
    files = sorted(p for p in out.iterdir() if p.suffix in (".html", ".css", ".js", ".png", ".ttf"))
    with tarfile.open(out / "site.tar.gz", "w:gz") as bundle:
        for path in files:
            bundle.add(path, arcname=path.name)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--out", type=Path, default=ROOT / "public")
    args.add_argument("--timezone", default="America/New_York")
    args.add_argument("--samples", type=Path, help="folder of saved feeds to use instead of the network")
    args = args.parse_args()
    loader = (lambda f: (args.samples / f"{f['name']}.xml").read_bytes()) if args.samples else fetch
    build(json.loads((ROOT / "feeds.json").read_text()), loader, args.out, datetime.now(ZoneInfo(args.timezone)))
