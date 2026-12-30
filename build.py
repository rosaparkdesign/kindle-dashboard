"""Build the Kindle dashboard as plain static pages. Standard library only."""
import argparse, html, json, math, re, shutil, sys, tarfile, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from email.utils import format_datetime, parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo

import curate

ROOT = Path(__file__).parent
CONTENT = "{http://purl.org/rss/1.0/modules/content/}encoded"
MEDIA = "{http://search.yahoo.com/mrss/}"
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


ATOM = "{http://www.w3.org/2005/Atom}"


def photo_name(link):
    """The same name in static/pick.js. Only the Kindle ever fetches the photo itself: this site is public."""
    number = 5381
    for letter in link:
        number = (number * 33 + ord(letter)) % 4294967296
    return f"photo-{number:08x}.jpg"


def picture(node, markup):
    """The address of the photo a feed names for its story, and the credit it gives."""
    address = next((x.get("url") for x in node.iter() if x.tag in (MEDIA + "content", MEDIA + "thumbnail", "enclosure") and x.get("url")), "")
    credit = node.findtext(".//" + MEDIA + "credit") or ""
    if not address:
        found = re.search(r'<img\b[^>]*?\ssrc="([^"]+)"', markup)
        if found:
            address = html.unescape(found[1])
            caption = re.match(r"(?:(?!<img\b|</figure>).)*?<figcaption\b[^>]*>(.*?)</figcaption>", markup[found.end():], re.S)
            credit = crediting(caption[1]) if caption else ""
    if re.match(r"https://(grist|kffhealthnews|stateline)\.org/", address):
        if "?" in address:  # a picture for some other story
            return "", ""
        address += "?w=1024&quality=75"  # else it can be the photographer's original
    if not re.match(r"https://[^|\s]+$", address) or not re.search(r"\.jpe?g\b", address, re.I):  # a PNG is mostly a chart or a logo
        return "", ""
    return address, " ".join(credit.split())[:80]


def crediting(caption):
    """A caption's last part names the photographer."""
    part = re.findall(r"<cite\b[^>]*>(.*?)</cite>", caption, re.S) or re.findall(r"<span\b[^>]*>(.*?)</span>", caption, re.S)[1:]
    text = " ".join(html.unescape(re.sub(r"<[^>]*>", "", part[-1] if part else caption)).split())
    return text if part else re.split(r"(?<=[a-z0-9\"”]\.) ", text)[-1]


def rss_item(entry):
    """An Atom entry in the shape of an RSS item, so the rest of parse() reads both."""
    node = ET.Element("item")
    link = next((x.get("href") for x in entry.iter(ATOM + "link") if x.get("rel", "alternate") == "alternate"), "")
    published = entry.findtext(ATOM + "published") or entry.findtext(ATOM + "updated") or ""
    for tag, text in (("title", entry.findtext(ATOM + "title")), ("link", link), ("description", entry.findtext(ATOM + "summary")),
                      ("content", entry.findtext(ATOM + "content")), (CREATOR, (entry.findtext(f"{ATOM}author/{ATOM}name") or "").split(",")[0]),
                      ("pubDate", published and format_datetime(datetime.fromisoformat(published)))):
        ET.SubElement(node, tag).text = text
    return node


def parse(xml, feed):
    items = []
    root = ET.fromstring(xml)
    for node in [*root.iter("item"), *map(rss_item, root.iter(ATOM + "entry"))]:
        summary = [(tag, re.sub(r" read article$| ?The post .* appeared first on .*$", "", text)) for tag, text in blocks(node.findtext("description"))]
        try:
            when = parsedate_to_datetime(node.findtext("pubDate") or "")
        except (TypeError, ValueError):
            when = None
        photo, photo_credit = picture(node, node.findtext(CONTENT) or node.findtext("content") or "") if feed.get("photos", True) else ("", "")
        items.append({
            "photo": photo, "photo_credit": photo_credit,
            "title": " ".join(html.unescape(node.findtext("title") or "").split()),
            "link": (node.findtext("link") or "").strip(),
            "author": (node.findtext(CREATOR) or "").strip(),
            "when": when, "source": feed["name"], "full_text": bool(feed.get("full_text")), "credit": feed.get("credit", ""),
            "summary": shorten(" ".join(t for _, t in summary), 220),
            "body": blocks(node.findtext(CONTENT)) if feed.get("full_text") else [("p", shorten(" ".join(t for _, t in summary), 400))],
            "feed": feed["url"], "signal": bool(feed.get("signal")),
        })
    return [i for i in items if i["title"]][:feed.get("count", 40)]


def fetch(feed):
    request = urllib.request.Request(feed["url"], headers={"User-Agent": "kindle-dashboard/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def gather(feeds, load):
    found = []
    for feed in feeds:
        try:
            items = parse(load(feed), feed)
            print(f"{feed['name']}: {len(items)} items")
            found.append(items)
        except Exception as error:  # one broken source must not take the others down
            print(f"{feed['name']}: skipped ({error})", file=sys.stderr)
    return found


def collect(feeds, load):
    found = gather(feeds, load)
    # Take turns between sources, so the first screen is a mix.
    return [items[n] for n in range(max(map(len, found), default=0)) for items in found if n < len(items)]


def e(text):
    return html.escape(text, quote=True)


TABS = (("reads", "Inspo", "return go('reads')"), ("news", "News", "return go('news')"),
        ("word", "Games", "return go('games')"), ("books", "Books", "return goBooks()"))
PART = 60  # museum works in one file
GAMES = (("word", "Five letters"), ("pairs", "Memory pairs"), ("mines", "Minesweeper"))


# On the Kindle, static/device.js says which of these work; settings.js hides the rest.
SETTINGS = (("airplane", "Airplane Mode"), ("wifi", "Wi-Fi"), ("light", "Brightness"), ("text", "Text size"), ("sleep", "Sleep screen"), ("phone", "Your phone"), ("battery", "Battery"),
            ("refresh", "Get the latest stories"), ("restart", "Restart"))


def setting(name, label):
    if name in ("light", "text"):  # a value with − and + around it
        change = {"light": "setLight", "text": "setText"}[name]
        return (f'<div class="set step" id="set-{name}"><b>{label}</b><a onclick="return {change}(1)">+</a><span></span>'
                f'<a onclick="return {change}(-1)">−</a></div>')
    return f'<div class="set" id="set-{name}"><a onclick="return setting(\'{name}\')"><b>{label}</b><span></span></a></div>'


def row(item, name):
    """front.js lays these out as a newspaper page; static/pick.js makes the same rows from what the Kindle chose."""
    photo = photo_name(item["link"]) if item["photo"] else ""
    original = urllib.parse.urlsplit(item["photo"]).path.rsplit("/", 1)[-1]  # tells whether the story itself has the same photo
    return (f'<a class="item" href="#{name}" data-topic="{e(item["topic"])}" data-source="{e(item["source"])}" data-photo="{photo}" data-original="{e(original)}" onclick="return go(this.hash.slice(1))">'
            f'<em></em><u></u><small>{e(item["photo_credit"])}</small><b>{e(shorten(item["title"], 120))}</b><span>{e(item["topic"])}</span><i>{e(item["summary"])}</i></a>')


def whole(item, sites):
    """Where the Kindle finds the full story: name|address to fetch|text it starts after|text it ends before."""
    site = sites.get(item["source"])
    if site:
        address = item["link"]
        if "api" in site:  # the Kindle puts in its own key
            address = site["api"].replace("{path}", urllib.parse.urlsplit(item["link"]).path.lstrip("/"))
        line = (item["link"], address, site["start"], site["end"])
    else:  # the feed itself holds the full text
        line = (item["link"], item["feed"], f"<link>{item['link']}</link>", "</item>")
    return "" if any("|" in x or "\n" in x for x in line) or not item["link"].startswith("https://") else "|".join(line) + "\n"


def readable(item, sites, load):
    """Can the Kindle show the whole article? Only looks: the text is not published."""
    line = whole(item, sites).rstrip("\n")
    if not line:
        return False
    _, address, start, end = line.split("|")
    if "{guardian-key}" in address:  # only the Kindle has the key
        return True
    try:
        page = load({"url": address}).decode("utf-8", "replace").replace("\n", " ")
    except OSError as error:  # says nothing about the article, and the Kindle makes its own check
        print(f"Could not check {address}: {error}", file=sys.stderr)
        return True
    inside = page.partition(start)[2].partition(end)
    words = sum(len(text.split()) for _, text in blocks(inside[0].replace("<![CDATA[", "").replace("]]>", "")))
    if not inside[1] or words < 150:
        print(f"Left out, no full article: {item['title']}")
        return False
    return True


def story(item, name, kind):
    byline = " · ".join(x for x in (item["author"], item["when"] and f'{item["when"]:%-d %B}') if x)
    body = "".join(f"<{tag}>{e(text)}</{tag}>" for tag, text in item["body"])
    link = item["link"] if item["link"].startswith(("https://", "http://")) else ""
    host = urllib.parse.urlsplit(link).netloc.removeprefix("www.")
    excerpt = "" if item["full_text"] else "This is only the opening. "
    more = (f'<p class="site">{excerpt}The original is at {e(host)}.</p>'
            f'<p class="outside">{excerpt}<a href="{e(link)}"><u>Open the original page</u></a></p>') if link else ""
    credit = f'<p>{e(item["credit"])}</p>' if item["credit"] else ""
    return (f'<div class="doc {kind}" id="{name}" data-title="{e(item["title"])}" data-link="{e(link)}"><p class="from">{e(item["source"])}</p><h1>{e(item["title"])}</h1>'
            + (f'<p class="date">{e(byline)}</p>' if byline else "") + f'{body}{credit}{more}<img class="end" src="end.png" alt=""></div>')


def build(config, load, out, now):
    public = {kind: [feed for feed in config[kind] if not feed.get("private")] for kind in ("news", "reads")}
    topics = list(dict.fromkeys(feed["topic"] for feed in public["news"]))
    news = curate.choose([(t, gather([f for f in public["news"] if f["topic"] == t], load)) for t in topics], now,
                  (lambda item: readable(item, config["pages"], load)) if load is fetch else lambda item: True)
    reads = collect(public["reads"], load)
    if (public["news"] or public["reads"]) and not news and not reads:
        raise SystemExit("Every feed failed; leaving the published pages alone.")
    # The scripts share one page, so two functions with one name would silently break whichever loads first.
    names = [n for path in (ROOT / "static").glob("*.js") for n in set(re.findall(r"window\.(\w+) = ", path.read_text(encoding="utf-8")))]
    if len(names) != len(set(names)):
        raise SystemExit(f"Two scripts define the same name: {sorted(n for n in set(names) if names.count(n) > 1)}")
    out.mkdir(parents=True, exist_ok=True)
    for path in (ROOT / "static").iterdir():
        shutil.copy(path, out)
    works = json.loads((ROOT / "works.json").read_text(encoding="utf-8"))
    poems = json.loads((ROOT / "poems.json").read_text(encoding="utf-8"))
    for item in works:
        shutil.copy(ROOT / "works" / item["image"], out)
    poets = json.loads((ROOT / "poets.json").read_text(encoding="utf-8"))
    for item in poets.values():
        if "picture" in item:
            shutil.copy(ROOT / "poets" / item["picture"], out)
    for path in (ROOT / "dictionary").glob("*.js"):  # made by dictionary/make.py
        shutil.copy(path, out)

    def write(name, text):
        (out / name).write_text(text, encoding="utf-8")

    game = ('<img id="mood" src="think.png" alt=""><table id="grid"></table><p id="say"></p><div id="keys"></div>'
            '<p class="key">Black: right place. Dark grey: wrong place. Light grey: not in the word.</p>'
            '<p class="key"><a href="#" onclick="return another()"><u>Another</u></a></p>')
    choices = "".join(f'<a onclick="return go(\'{name}\')"><img src="pick-{name}.png" alt="">{label}</a>' for name, label in GAMES)
    # Everything is one page: loading another can flash the Kindle's toolbar back for a moment.
    home = '<div class="doc" id="home"><table><tr><td><img id="picture" alt=""><h1 id="greeting"></h1><p id="fact"></p></td></tr></table></div>'
    docs = (home + '<div class="doc" id="news"><h1 id="today"></h1><a id="renew" onclick="return renew()"><span></span><img src="renew.png" alt="Look for newer stories"></a>' + "".join(row(i, f"n{n}") for n, i in enumerate(news)) + "</div>"
            + "".join(story(i, f"n{n}", "fromnews") for n, i in enumerate(news))
            + "".join(story(i, f"r{n}", "article") for n, i in enumerate(reads))
            + f'<div class="doc" id="word">{game}</div>'
            + '<div class="doc play" id="pairs"><p class="note"></p><table class="board"></table><p class="keys"></p></div>'
            + '<div class="doc play" id="mines"><p class="note"></p><table class="board"></table><p class="keys"></p></div>'
            + f'<div class="doc" id="games">{choices}</div>'
            + '<div class="doc" id="settings"><div class="head"><img src="settings.png" alt=""><h1>Settings</h1></div>' + "".join(setting(*s) for s in SETTINGS) + "</div>"
            + '<div class="doc" id="networks"><div class="head"><img src="wifi.png" alt=""><h1>Wi-Fi</h1></div></div>'
            + '<div class="doc" id="password"><div class="head"><h1 id="joining"></h1></div><p id="typed"></p><div id="board"></div></div>'
            + '<div class="doc" id="shelf"><div class="head"><img src="spot-1.png" alt=""><h1>Books</h1></div></div>'
            + '<div class="doc" id="saved"></div><div class="doc fromnews" id="poet"></div>'
            + '<div class="doc" id="phone"><div class="head"><h1>Your phone</h1></div></div>')
    stamp = f"{now:%Y%m%d%H%M%S}"
    nav = "".join(f'<td class="{name}"><a id="tab-{name}" onclick="{action}">{label}</a></td>' for name, label, action in TABS)
    write("index.html",
          '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
          '<meta name="viewport" content="width=device-width, initial-scale=1">'
          f'<title>{e(config["title"])}</title><link rel="stylesheet" href="style.css"><script src="head.js"></script></head><body>'
          '<div id="top"><a onclick="return back()"><img src="back.png" alt="Back"></a></div>'
          '<a id="gear" onclick="return go(\'settings\')"><img src="dots.png" alt="Settings"></a>'
          '<a id="all" onclick="return go(\'saved\')"><img src="heart.png" alt="Saved"></a>'
          '<div id="origin"></div><div id="own"><a id="define" onclick="return define()"><img src="look.png" alt="Look up a word"><img src="look-on.png" alt="Now tap a word"></a><a id="send" onclick="return sendPiece()"><span></span><img src="share.png" alt="Send to my phone"><img src="sent.png" alt="Sent"></a>'
          '<a id="heart" onclick="return heart()"><img src="heart.png" alt="Save"><img src="heart-full.png" alt="Saved"></a></div>'
          f'<div id="view">{docs}</div><div id="mask"></div><div id="marked"></div><div id="meaning"></div>'
          f'<div id="bar"><table><tr>{nav}</tr></table></div>'
          '<script src="facts.js"></script><script src="poems.js"></script><script src="poets.js"></script><script src="dict.js"></script><script src="define.js"></script><script src="stock.js"></script><script src="works.js"></script><script src="news.js"></script><script src="pick.js"></script><script src="private.js"></script><script>placePrivate()</script>'
          '<script src="words.js"></script><script src="game.js"></script><script src="pairs.js"></script><script src="mines.js"></script><script src="home.js"></script><script src="photos.js"></script>'
          + ('<script src="device.js"></script>' if (ROOT / "static/device.js").exists() else "") +
          '<script src="keep.js"></script><script src="saved.js"></script><script src="settings.js"></script><script src="wifi.js"></script><script src="books.js"></script><script src="front.js"></script><script src="stream.js"></script><script src="app.js"></script>'
          f'<script>watchStamp("{stamp}")</script></body></html>')
    # The Kindle checks for this file before it accepts an update.
    write("word.html", '<!DOCTYPE html><title>Moved</title><script>location.replace("index.html")</script>')
    # The Kindle fetches these itself. Their stories must never be written here: these pages are public.
    numbers = {url: n for n, url in enumerate(dict.fromkeys(feed["url"] for feed in public["news"]))}
    write("private.txt", "".join(f"news|{n}|40|{url}\n" for url, n in numbers.items())
          + "".join(f"reads|{feed['name']}|{feed['count']}|{feed['url']}\n" for feed in config["reads"] if feed.get("private")))
    # What static/pick.js needs to choose from those news feeds as curate.py does.
    by_url = {feed["url"]: feed for feed in public["news"]}
    write("news.js", "var NEWS=" + json.dumps({
        "feeds": [{"name": by_url[url]["name"], "url": url, "photos": by_url[url].get("photos", True), "signal": bool(by_url[url].get("signal"))} for url in numbers],
        "topics": [[t, [numbers[f["url"]] for f in public["news"] if f["topic"] == t]] for t in topics], "sites": config["pages"],
        "common": " ".join(sorted(curate.COMMON)), "skip": curate.SKIP.pattern, "minor": curate.MINOR.pattern, "light": curate.LIGHT}) + ";")
    # Full news stories are for the Kindle's owner only, so it fetches those itself too.
    for item in news:
        print("Chosen:", item["source"], "|", item["title"], "|", item["link"])
    write("pages.txt", "".join(whole(item, config["pages"]) for item in news))
    # Photos inside a story may come from these addresses only, so ads never get in. The Kindle fetches them; see with_photos in lib.sh.
    write("hosts.txt", "".join(f"{start}\n" for start in config.get("photos_from", []))
          + "".join(f"!{words}\n" for words in config.get("photos_not", [])))
    write("photos.txt", "".join(f'{photo_name(i["link"])}|{i["photo"]}\n' for i in news if i["photo"]))
    write("stamp.js", f'if(window.gotStamp){{gotStamp("{stamp}")}}')

    # The greeting uses this offset, since the Kindle's own time zone may be wrong.
    facts = [[f["picture"], f["fact"]] for f in json.loads((ROOT / "facts.json").read_text(encoding="utf-8"))]
    write("facts.js", f"var FACTS={json.dumps(facts)};var WORKS={json.dumps([{**{x: w[x] for x in w if x not in ('source', 'more')}, 'page': w['source']} for w in works])};var ZONE={int(now.utcoffset().total_seconds() // 60)};")

    # Inspo's stream. The museum works come in parts, loaded when their turn comes; the pictures are fetched by the Kindle.
    write("poems.js", f"var POEMS={json.dumps([{x: p[x] for x in ('title', 'poet', 'dates', 'text')} for p in poems])};")
    write("poets.js", f"var POETS={json.dumps({name: {x: p[x] for x in ('life', 'picture', 'about') if x in p} for name, p in poets.items()})};")
    stock = json.loads((ROOT / "catalogue.json").read_text(encoding="utf-8"))
    for kind, some in stock.items():
        for start in range(0, len(some), PART):
            write(f"stock-{kind.lower()}-{start // PART}.js", f"gotStock({json.dumps(kind)},{start},{json.dumps(some[start:start + PART])});")
    write("stock.js", f"var STOCK={json.dumps({'part': PART, **{kind: len(some) for kind, some in stock.items()}})};")

    guesses = set((ROOT / "guesses.txt").read_text().split())
    answers = sorted(set(w for w in (ROOT / "answers.txt").read_text().split() if len(w) == 5) & guesses)
    while math.gcd(7, len(answers)) != 1:
        answers.pop()
    write("words.js", f"var ANSWERS='{' '.join(answers)}'.split(' ');var GUESSES='{' '.join(sorted(guesses))}';")
    # The Kindle app downloads this one file, so it can show everything offline.
    files = sorted(p for p in out.iterdir() if p.suffix in (".html", ".css", ".js", ".png", ".jpg", ".ttf", ".txt"))
    with tarfile.open(out / "site.tar.gz", "w:gz") as bundle:
        for path in files:
            bundle.add(path, arcname=path.name)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--out", type=Path, default=ROOT / "public")
    args.add_argument("--timezone", default="America/Los_Angeles")
    args.add_argument("--samples", type=Path, help="folder of saved feeds to use instead of the network")
    args = args.parse_args()
    def sample(feed):  # sources without a saved feed use invented stories, so there is always something to show
        path = args.samples / f"{feed['name']}.xml"
        return (path if path.exists() else args.samples / "Sample.xml").read_bytes()
    loader = sample if args.samples else fetch
    build(json.loads((ROOT / "feeds.json").read_text()), loader, args.out, datetime.now(ZoneInfo(args.timezone)))
