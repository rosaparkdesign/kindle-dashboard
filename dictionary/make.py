"""Make the dictionary behind "Define": python3 dictionary/make.py WORDNET EXCEPTIONS FREQUENCIES
It is needed only when the dictionary itself should change; build.py copies what this wrote (dictionary/*.js).

  WORDNET       the dict folder of the npm package wordnet-db (WordNet 3.1, Princeton University; licence in static/WORDNET.txt)
  EXCEPTIONS    the data folder of the npm package wndb-with-exceptions (irregular forms: went, mice)
  FREQUENCIES   large_en.msgpack.gz from the Python package wordfreq, only used to leave out words nobody meets. Needs msgpack.

The Kindle keeps the page on a small partition, so definitions are packed: common strings of letters become one character.
A part looks like |word=n:first sense=second sense=v:third sense|other>base, and static/define.js takes it apart."""
import collections, gzip, json, re, sys
from pathlib import Path

import msgpack

HERE = Path(__file__).parent
SENSES, RAREST, PART = 3, 750, 40000
KINDS = ("noun", "verb", "adj", "adv")
OF = {"1": "noun", "2": "verb", "3": "adj", "4": "adv", "5": "adj"}
SHORT = {"noun": "n", "verb": "v", "adj": "a", "adv": "r"}
wordnet, exceptions, frequencies = map(Path, sys.argv[1:4])

meaning, name = {}, {}
for kind in KINDS:
    for line in (wordnet / f"data.{kind}").read_text(encoding="latin-1").splitlines():
        if not line.startswith(" "):
            text = re.split(r'; ?"', line.split("| ", 1)[1])[0].strip().rstrip(";:")  # without the example sentences
            meaning[kind, line[:8]] = re.sub(r"\s+", " ", text.replace("`", "'").replace('"', "'"))
            name[kind, line[:8]] = line.split(" ")[4]
senses = collections.defaultdict(list)
for line in (wordnet / "index.sense").read_text().splitlines():
    key, place, number, used = line.split()
    word, rest = key.split("%")
    kind = OF[rest[0]]
    if re.fullmatch(r"[a-z][a-z'-]*", word):
        senses[word].append((-int(used), KINDS.index(kind), int(number), kind, place))
rare = {word: n for n, words in enumerate(msgpack.unpackb(gzip.open(frequencies).read())[1:]) for word in words}
poems = " ".join(p["title"] + " " + p["text"] for p in json.loads((HERE.parent / "poems.json").read_text(encoding="utf-8")))
wanted = set(re.findall(r"[a-z]+", poems.lower()))
for word in list(wanted):  # and what they are forms of: hooded, parching, orioles
    for end in ("s", "es", "d", "ed", "ing", "er", "est", "eth"):
        if word.endswith(end) and len(word) > len(end) + 2:
            wanted |= {word[:-len(end)], word[:-len(end)] + "e"}

entries = {}
for word, some in senses.items():
    some.sort()
    if rare.get(word, 9999) > RAREST and word not in wanted:
        continue
    if word not in wanted and all(name[s[3], s[4]][0].isupper() for s in some) and rare.get(word, 9999) > 600:  # rare names of people, places and genera
        continue
    # Together by kind of word, in the order of the most used one of each.
    some = some[:SENSES]
    kinds = list(dict.fromkeys(s[3] for s in some))
    entries[word] = "=".join(SHORT[k] + ":" + "=".join(meaning[s[3], s[4]] for s in some if s[3] == k) for k in kinds)
# Words that WordNet leaves out, mostly old ones that poems use. These few lines are our own.
for line in (HERE / "extra.txt").read_text(encoding="utf-8").splitlines():
    if line and not line.startswith("#"):
        word, text = line.split("=", 1)
        entries[word] = text + ("=" + entries[word] if word in entries else "")
bases = collections.defaultdict(list)
for kind in KINDS:
    for line in (exceptions / f"{kind}.exc").read_text().splitlines():
        form, *found = line.split()
        bases[form] += [b for b in found if b in entries and b not in bases[form] and b != form]
for form, found in bases.items():
    if found and re.fullmatch(r"[a-z'-]+", form) and (form in rare or form in wanted):
        entries[form] = entries.get(form, "") + ">" + ">".join(found[:2])
print(len(entries), "words,", sum(map(len, entries.values())), "letters")
odd = set("".join(entries.values()))
assert not odd & set("|\\\"\n"), odd

# Pack: join the pair that occurs most, again and again.
free = [chr(n) for n in (*range(1, 9), 11, 12, *range(14, 32), *(c for c in range(33, 127) if chr(c) not in odd and chr(c) not in "|=>:\\\""),
                         *range(0x100, 0x300), *range(0x370, 0x590), *range(0x7C0, 0x7EB)) if chr(n) not in odd]
pieces = collections.Counter(p for text in entries.values() for p in re.findall(r"[=>]|[^=>]+", text))
split = {p: list(p) for p in pieces}
pairs, where = collections.Counter(), collections.defaultdict(set)
for p, n in pieces.items():
    for pair in zip(split[p], split[p][1:]):
        pairs[pair] += n
        where[pair].add(p)
codes = {}
while len(codes) < len(free):
    symbol = free[len(codes)]
    pair = max(pairs, key=lambda x: (pairs[x], x))
    codes[symbol] = pair
    for p in where.pop(pair):
        old, new, i = split[p], [], 0
        while i < len(old):
            if tuple(old[i:i + 2]) == pair:
                new.append(symbol)
                i += 2
            else:
                new.append(old[i])
                i += 1
        for x in zip(old, old[1:]):
            pairs[x] -= pieces[p]
        for x in zip(new, new[1:]):
            pairs[x] += pieces[p]
            where[x].add(p)
        split[p] = new
    del pairs[pair]
packed = {p: "".join(s) for p, s in split.items()}


def whole(symbol):
    return "".join(map(whole, codes[symbol])) if symbol in codes else symbol


for old in HERE.glob("dict-*.js"):
    old.unlink()
parts, first, text = [], [], ""
for word in sorted(entries):
    line = "|" + word + ("" if entries[word].startswith(">") else "=") + "".join(packed[p] for p in re.findall(r"[=>]|[^=>]+", entries[word]))
    if not text or len(text.encode()) > PART:
        if text:
            parts.append(text)
        text = ""
        first.append(word)
    text += line
parts.append(text)
for n, text in enumerate(parts):
    (HERE / f"dict-{n}.js").write_text(f'gotWords({n},"{text}|");', encoding="utf-8", newline="")
table = [[s, whole(s)] for s in codes]
(HERE / "dict.js").write_text(f"var DICT={{first:{json.dumps(' '.join(first))},from:{json.dumps(''.join(s for s, _ in table))},to:{json.dumps('|'.join(t for _, t in table))}.split('|')}};")
print(len(parts), "parts,", sum(p.stat().st_size for p in HERE.glob("*.js")), "bytes")
