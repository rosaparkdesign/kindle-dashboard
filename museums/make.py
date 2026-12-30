"""Make catalogue.json, the art and design that Inspo's stream goes through, from the museums' open collections.
python3 museums/make.py FOLDER. The first run saves the museums' answers in FOLDER, later ones reuse them.

Only works in the public domain, with a picture and the museum's own words about it. Those words are never rewritten, only cut
after a whole sentence. The Art Institute of Chicago shares its descriptions under CC BY 4.0, so its name must stay beside them.
Everything from Cleveland is CC0. The order matters: the Kindle remembers how far it got, so add new works at the end."""
import collections, html, json, random, re, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).parent.parent
MANY = {"Art": 640, "Design": 460}
ROOM = 500  # letters that fit beside a picture
CHICAGO = {"Art": ["Painting", "Print", "Drawing and Watercolor", "Sculpture", "Photograph", "Mask"],
           "Design": ["Textile", "Furniture", "Ceramics", "Glass", "Metalwork", "Vessel", "Decorative Arts", "Architectural Drawing",
                      "Costume and Accessories", "Miniature room", "Basketry", "Costume"]}
CLEVELAND = {"Art": ["Painting", "Print", "Drawing", "Sculpture", "Photograph", "Mask", "Portrait Miniature", "Manuscript", "Calligraphy", "Mosaic"],
             "Design": ["Ceramic", "Furniture and woodwork", "Glass", "Silver", "Metalwork", "Enamel", "Jewelry", "Textile", "Tapestry", "Garment",
                        "Lacquer", "Embroidery", "Timepiece", "Carpet", "Velvet", "Musical Instrument", "Lamp", "Leather", "Jade", "Ivory"]}
UNWANTED = re.compile(r"\b(erotic|rape|mummy|mummies|coffin|gallery \d+|on view|this exhibition|click|video)\b", re.I)
SHORT = re.compile(r"\b(St|Mt|Mr|Mrs|Ms|Dr|c|ca|no|vs|Jr|Sr|cat|fig|e\.g|i\.e|etc|[A-Z])\.$")


def ask(address, body=None):
    time.sleep(1)
    request = urllib.request.Request(address, json.dumps(body).encode() if body else None,
                                     {"User-Agent": "kindle-dashboard/1.0", **({"Content-Type": "application/json"} if body else {})})
    with urllib.request.urlopen(request, timeout=90) as answer:
        return json.load(answer)


def saved(path, make):
    if not path.exists():
        path.write_text(json.dumps(make()), encoding="utf-8")
    return json.loads(path.read_text(encoding="utf-8"))


def chicago():
    fields = ["id", "title", "artist_title", "date_display", "place_of_origin", "description", "short_description", "image_id", "is_boosted",
              "artwork_type_title", "thumbnail"]
    found = {}
    for kind in [k for kinds in CHICAGO.values() for k in kinds]:
        for page in range(1, 11):  # the museum's search gives a thousand at most
            answer = ask("https://api.artic.edu/api/v1/artworks/search", {"fields": fields, "limit": 100, "page": page, "query": {"bool": {"must": [
                {"term": {"is_public_domain": True}}, {"exists": {"field": "image_id"}}, {"exists": {"field": "description"}},
                {"match_phrase": {"artwork_type_title": kind}}]}}})
            found.update((a["id"], a) for a in answer["data"])
            if page >= answer["pagination"]["total_pages"]:
                break
    return list(found.values())


def cleveland():
    fields = "id,title,creation_date,creators,culture,description,type,images,url"
    address = f"https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&limit=500&fields={fields}"
    best = ask(address + "&highlight=1")["data"]
    found = {a["id"]: a for a in best}
    skip, total = 0, 1
    while skip < total:
        answer = ask(f"{address}&currently_on_view=1&skip={skip}")
        found.update((a["id"], a) for a in answer["data"])
        total = answer["info"]["total"]
        skip += 500
    for a in best:
        found[a["id"]]["hi"] = True
    return list(found.values())


def plain(text):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]*>", "", re.sub(r"</p>|<br */?>", " ", text or "")))).strip()


def cut(text):
    """As many whole sentences as fit."""
    parts, out = re.split(r"(?<=[.!?”\"’)])\s+(?=[A-Z“\"‘])", text), ""
    sentences = []
    for part in parts:
        if sentences and (SHORT.search(sentences[-1]) or not re.search(r"[.!?][”\"’)]*$", sentences[-1])):
            sentences[-1] += " " + part
        else:
            sentences.append(part)
    for sentence in sentences:
        if len(out) + len(sentence) > ROOM:
            break
        out = f"{out} {sentence}".strip()
    return out if re.search(r"[.!?][”\"’)]*$", out) else ""


def words(*texts):
    """The first text of which something fits, and whether the rest had to go."""
    for text in map(plain, texts):
        if cut(text):
            return {"why": cut(text), "cut": len(cut(text)) < len(text)}
    return {"why": "", "cut": False}


def works(folder):
    for a in saved(folder / "aic.json", chicago):
        kind = next((k for k, kinds in CHICAGO.items() if a["artwork_type_title"] in kinds), None)
        size = a["thumbnail"] or {}
        yield {"kind": kind, "id": f"a{a['id']}", "title": a["title"], "maker": a["artist_title"] or "", "year": a["date_display"], "place": a["place_of_origin"] or "",
               **words(a["short_description"], a["description"]), "image": f"https://www.artic.edu/iiif/2/{a['image_id']}/full/600,/0/default.jpg",
               "from": "Art Institute of Chicago", "shape": (size.get("width") or 0) / (size.get("height") or 1), "wide": size.get("width") or 0,
               "rank": bool(a["is_boosted"]) * 2 + bool(a["short_description"])}
    for a in saved(folder / "cma.json", cleveland):
        kind = next((k for k, kinds in CLEVELAND.items() if a["type"] in kinds), None)
        web = (a["images"] or {}).get("web") or {}
        maker = next((c["description"] for c in a["creators"] or [] if c.get("role") in ("artist", None, "designer", "maker")), "")
        if float(web.get("filesize") or 9e9) > 600000:
            continue
        yield {"kind": kind, "id": f"c{a['id']}", "title": a["title"], "maker": re.sub(r"\s*\(.*", "", maker), "year": a["creation_date"], "place": (a["culture"] or [""])[0].split(",")[0].split("(")[0].strip(),
               **words(a["description"]), "image": web["url"], "from": "Cleveland Museum of Art",
               "shape": float(web["width"]) / float(web["height"]), "wide": float(web["width"]), "rank": 2 * bool(a.get("hi"))}


def good(w):
    return (w["kind"] and w["title"] and w["year"] and 170 <= len(w["why"]) and len(w["title"]) <= 80 and len(f"{w['maker']}{w['year']}{w['place']}") <= 75
            and 0.5 <= w["shape"] <= 2.1 and w["wide"] >= 600 and re.fullmatch(r"https://[A-Za-z0-9:/.,_%!-]+", w["image"]) and not UNWANTED.search(w["title"] + " " + w["why"]))


def main(folder):
    folder.mkdir(parents=True, exist_ok=True)
    chance = random.Random(1)
    known = {re.sub(r"\W", "", w["title"].lower()) for w in json.loads((ROOT / "works.json").read_text(encoding="utf-8"))}
    out = {}
    for kind, many in MANY.items():
        pool = [w for w in works(folder) if w["kind"] == kind and good(w)]
        print(kind, len(pool), collections.Counter(w["from"] for w in pool), collections.Counter(w["rank"] for w in pool))
        chance.shuffle(pool)
        pool.sort(key=lambda w: -w["rank"])  # the museums' own highlights first
        makers, titles, places, picked = collections.Counter(), set(known), collections.Counter(), []
        for w in pool:
            title = re.sub(r"\W", "", w["title"].lower())
            if title in titles or w["maker"] and makers[w["maker"]] >= 9 or places[w["place"]] >= many / 4 or len(picked) == many:
                continue
            titles.add(title); makers[w["maker"]] += 1; places[w["place"]] += 1
            picked.append(w)
        # Mixed, but with the best known early on, and neighbours that differ.
        mixed = sorted(enumerate(picked), key=lambda p: p[0] + chance.random() * 160)
        mixed = [w for _, w in mixed]
        for n in range(1, len(mixed)):
            for m in range(n, min(n + 30, len(mixed))):
                if mixed[m]["place"] != mixed[n - 1]["place"] and (mixed[m]["maker"] != mixed[n - 1]["maker"] or not mixed[m]["maker"]):
                    mixed.insert(n, mixed.pop(m))
                    break
        out[kind] = [{k: w[k] for k in ("id", "title", "maker", "year", "place", "why", "cut", "image", "from")} for w in mixed]
        print(kind, len(mixed), collections.Counter(w["from"] for w in mixed), places.most_common(6))
    (ROOT / "catalogue.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8")


main(Path(sys.argv[1]))
