"""Choose the news: the best story for each topic, and never the same subject twice."""
import re
from datetime import timedelta

WORD = re.compile(r"[A-Za-zÀ-ÿ0-9]+(?:\.[A-Za-z]\.?)*")
# In too many headlines to show that two stories share a subject.
COMMON = set("""a about after again against all amid an and are as at be been before but by can could did do does down for from get
has have he her his how i if in into is it its just may more most new news no not of off on one or our out over people says say said she should
so some still than that the their them they this to two three up us was we were what when where which who why will with would year years
first last day days week month government president minister country world state states report reports america american americans
u.s u.k uk trump european eu un north south east west january february march april june july august september october november december
monday tuesday wednesday thursday friday saturday sunday christmas bbc pbs""".split())
# Clips, live pages, round-ups and quizzes, which make poor reading.
SKIP = re.compile(r"^(watch|listen|live|photos|in pictures|quiz|news wrap)\b|\blive:|\bquiz\b|\bmost[- ]read\b|[-–—|] (as it happened|live)\b|^letters?:|\bobituary$|^starwatch\b|^\S+( \S+)? and \S+( \S+)? on ", re.I)


# Said by someone, or mostly for readers in Britain, where the BBC is: fine, but not the first choice.
MINOR = re.compile(r"^['\"‘“I]|\b(UK|England|Scotland|Wales|NHS|Boxing Day|Strictly)\b|£")
# Topics for a change of mood: hard news that a feed files here belongs in the topics above them.
LIGHT = ("Science & health", "Arts")


def words(text):
    return {w.lower().rstrip(".").removesuffix("'s") for w in WORD.findall(text.replace("’", "'").replace("'s", ""))}


def subject(item, ordinary):
    """Names in the headline, and every telling word in the headline and summary."""
    title = item["title"].replace("’", "'").replace("'s", "")
    names = {w.lower().rstrip(".") for w in WORD.findall(title) if w[0].isupper()} - COMMON - ordinary
    return {n for n in names if len(n) > 1}, {w for w in words(title + " " + item["summary"]) if len(w) > 3} - COMMON


def alike(a, b):
    """Cuba and Cuban are the same name; so are Serbia and Serbian."""
    return a == b or (min(len(a), len(b)) > 3 and (a.startswith(b) or b.startswith(a)))


def same(one, other):
    return any(alike(a, b) for a in one[0] for b in other[0]) or sum(any(alike(a, b) for b in other[1]) for a in one[1]) >= 4


def choose(topics, now, readable=lambda item: True):
    """topics: [(label, [feed, ...])], each feed a list of items. The first topic is the most covered story.
    readable(item) says whether the whole article can be shown; the next best story is taken when it can't."""
    everything = {i["title"]: i for _, feeds in topics for feed in feeds for i in feed}.values()
    # Measure age from the newest story, so saved sample feeds work too.
    now = min([now, max((i["when"] for i in everything if i["when"]), default=now)])
    # A word also seen in lower case is only a capital at the start of a headline, not a name.
    ordinary = {w for i in everything for w in re.findall(r"\b[a-zà-ÿ]+\b", i["title"] + " " + i["summary"])}
    about = {i["title"]: subject(i, ordinary) for i in everything}

    def coverage(item):
        return len({(i["source"]) for i in everything if same(about[item["title"]], about[i["title"]])}), \
            sum(same(about[item["title"]], about[i["title"]]) for i in everything)

    hard = [i for label, feeds in topics[:3] for feed in feeds for i in feed]
    chosen, used = [], []
    for number, (label, feeds) in enumerate(topics):
        candidates = []
        for preference, feed in enumerate(feeds):
            for place, item in enumerate(feed):
                age = (now - item["when"]) / timedelta(days=1) if item["when"] else 9
                # Signals only show what is widely covered. PBS shows are transcripts of television, not articles.
                if item["signal"] or "/show/" in item["link"] or age > 7 or SKIP.search(item["title"]) or any(same(about[item["title"]], about[c["title"]]) for c in chosen):
                    continue
                if label in LIGHT and any(h["title"] != item["title"] and same(about[item["title"]], about[h["title"]]) for h in hard):
                    continue
                score = -0.1 * place - 0.8 * preference - (1.5 if number < 3 else 0.7) * age - (1.5 if MINOR.search(item["title"]) else 0)
                score -= 0.8 * used.count(item["source"])
                if number < 3:
                    sources, stories = coverage(item)
                    score += 2 * sources + min(stories, 12) * (0.5 if number == 0 else 0.1)
                candidates.append((score, item))
        candidates.sort(key=lambda c: -c[0])
        best = next((item for _, item in candidates[:6] if readable(item)), None)
        if best:
            chosen.append({**best, "topic": label})
            used.append(best["source"])
    return chosen
