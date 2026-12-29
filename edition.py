"""Morning and evening editions of the news, with summaries that must come from the articles themselves.

python3 edition.py pick DIR     choose the stories and save the text of each article that may be summarised, in DIR
python3 edition.py finish DIR   check DIR/summaries.json against those articles and write edition.json

DIR/summaries.json: {"0": [{"text": "One paragraph.", "from": ["exact words from the article that support it", ...]}, ...], ...}
"""
import json, re, sys
from datetime import datetime, timezone
from pathlib import Path

import build
from curate import choose

ROOT = Path(__file__).parent
EDITION = ROOT / "edition.json"
KEEP = ("title", "link", "author", "source", "topic", "summary", "feed")


def plain(text):
    for a, b in (("’", "'"), ("‘", "'"), ("“", '"'), ("”", '"'), ("–", "-"), ("—", "-"), ("\u00a0", " ")):
        text = text.replace(a, b)
    return " ".join(text.split())


def article(item, sites):
    """The full text, found the way the Kindle finds it."""
    line = build.whole(item, sites).rstrip("\n")
    if not line:
        return ""
    _, address, start, end = line.split("|")
    page = " ".join(build.fetch({"url": address}).decode("utf-8", "replace").split("\n"))
    if start not in page:
        return ""
    page = page.split(start, 1)[1]
    if end not in page:
        return ""
    page = page.split(end, 1)[0]
    inside = re.search(r"<content:encoded><!\[CDATA\[(.*?)\]\]>", page, re.S)
    return "\n\n".join(text for _, text in build.blocks(inside[1] if inside else page))


def pick(folder):
    config = json.loads((ROOT / "feeds.json").read_text())
    folder.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc)
    news = build.pick_news(config, build.fetch, now)
    stories = []
    for number, item in enumerate(news):
        stories.append({**{k: item[k] for k in KEEP}, "when": item["when"] and item["when"].isoformat()})
        if item["no_summary"]:
            print(f"{number} {item['source']}: not summarised, the publisher asks AI tools to stay out")
            continue
        text = article(item, config["pages"])
        if any(f"appeared on {name}" in text or f"published by {name}" in text for name in config["no_summary"]):
            print(f"{number} {item['source']}: not summarised, a reprint from a publisher that asks AI tools to stay out")
            continue
        if len(text) < 600:
            print(f"{number} {item['source']}: not summarised, the full article could not be read")
            continue
        (folder / f"{number}.txt").write_text(f"{item['title']}\n\n{text}\n", encoding="utf-8")
        print(f"{number} {item['source']}: {folder / f'{number}.txt'}  {item['title']}")
    (folder / "stories.json").write_text(json.dumps({"made": now.isoformat(), "stories": stories}, indent=1))


def problems(paragraphs, source):
    """Everything in a summary that its article does not back up."""
    source, found = plain(source), []
    known = {w.lower() for w in re.findall(r"[\w']+", source)}
    known |= {w.removesuffix("'s").strip("'") for w in known}
    for p in paragraphs:
        text = plain(p["text"])
        if not p.get("from"):
            found.append(f"no supporting words given: {text[:60]}")
        for words in p.get("from", []):
            if len(words) < 20 or plain(words) not in source:
                found.append(f"not in the article: {words[:80]}")
        for quote in re.findall(r'"([^"]+)"', text):
            if quote.rstrip(".,!?") not in source:
                found.append(f"quote not in the article: {quote[:80]}")
        for number in re.findall(r"\$?\d[\d,.]*\d%?|\$?\d%?", text):
            if not re.search(rf"(?<![\d.,]){re.escape(number)}(?![\d%])(?![.,]\d)", source):
                found.append(f"number not in the article: {number}")
        for name in re.findall(r"\b[A-Z][\w'-]+", text):
            if not all(part.removesuffix("'s") in known for part in name.lower().split("-")):
                found.append(f"name or opening word not in the article: {name}")
    return found


def finish(folder):
    edition = json.loads((folder / "stories.json").read_text())
    written = json.loads((folder / "summaries.json").read_text())
    failed = False
    for number, paragraphs in written.items():
        wrong = problems(paragraphs, (folder / f"{number}.txt").read_text(encoding="utf-8"))
        for line in wrong:
            print(f"story {number}: {line}")
        failed = failed or bool(wrong)
        edition["stories"][int(number)]["paragraphs"] = [p["text"] for p in paragraphs]
    if failed:
        raise SystemExit("Nothing written. Correct the summaries from the article text, or leave the story out.")
    EDITION.write_text(json.dumps(edition, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"edition.json: {len(edition['stories'])} stories, {len(written)} summaries")


if __name__ == "__main__":
    {"pick": pick, "finish": finish}[sys.argv[1]](Path(sys.argv[2]))
