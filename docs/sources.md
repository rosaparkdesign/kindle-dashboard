# News, articles and art

## Rules

- **Real content only.** Nothing made up, and no AI summaries: the owners considered them and chose full articles.
- **The site is public, so it never holds full articles or news photos.** It holds headlines, short descriptions and addresses. The Kindle fetches the rest for its owners. That is what `private`, `pages` and `photos.txt` are for.
- **Respect a refusal.** If a site blocks automated requests or its terms forbid them, leave it out. Don't work around it.
- No paywalled or partly paid sources.

## News

`feeds.json` lists the feeds by topic. `curate.py` and `static/pick.js` pick one story per topic, never the same subject twice, and only stories that can be read to the end.

- Stories come from PBS News, The Guardian and ProPublica only, as the owner asked on 29 December 2026. Stateline, KFF Health News, Grist, The Conversation and Al Jazeera were removed then.
- The BBC only signals what is widely covered (`"signal": true`). Its stories are not shown.
- **CNN** was wanted as a second signal, but its feeds stopped: top stories in May 2023, the last of them in August 2024. Its site and Google News both refuse robots, so there is no other way in.
- Ten topics for seven places: Climate, Technology and Health step in when a topic above them has nothing good.
- **The Guardian** needs a free personal key, limited to 500 requests a day. It is only in `daily/guardian-key.txt` on the Kindle. `{guardian-key}` in `feeds.json` is a placeholder that the Kindle fills in. Never replace it with the key.
- **ProPublica** forbids automated republishing, so its text is only ever fetched by the Kindle.
- Photos: `"photos": false` leaves out a source's front page photo, as for The Guardian: its free keys may only get an article's main image, and nobody has read the full terms.
- Photos inside stories, in News and Inspo, come only from the addresses under `"photos_from"`, at most four a story, with the caption because it names the photographer. That list is what keeps ads and banners out. `"photos_not"` can name adverts that come from an allowed address. ProPublica limits republishing photos, so only the Kindle ever fetches them. Never put them in this repository, the site or a shared simulator.

## Articles in Inspo

- Four a day, chosen by `static/private.js`: one from The Creative Independent and one from Reasons to be Cheerful, the favourites and first in `feeds.json`, and one from two of the other four, which take turns.
- Of a source, it takes the newest piece not shown before, then the one shown longest ago. The Kindle remembers this in `localStorage.reads`.
- `count` is how many of a source's latest pieces the Kindle keeps: their text plus three more, their photos plus one more.
- The mix should stay warm and curious, with some philosophy. Poetry Unbound and Raptitude were tried and removed.

Checked and possible: Design Observer, Colossal, Noema, JSTOR Daily, Open Culture, Atlas Obscura, Tiny Buddha, Paris Review Daily.

## Already ruled out

| Source | Why |
| --- | --- |
| NPR, Positive News, Hyperallergic, Print, Rattle, Zen Habits | refuse automated requests |
| Electric Literature | terms bar automated downloads |
| Aeon, Quanta, Undark, Knowable, Public Domain Review, Craig Mod | the feed holds only excerpts |
| Austin Kleon, Experimental History, Creative Fuel | some posts are paid |
| Medium (Human Parts) | about half the stories were cut off |
| New York Times API | closing, no new keys |
| NewsAPI, GNews, NewsData | no full text, or a day late |

These were checked in December 2026.

## Art and design works

- `works.json` lists 30 works, with pictures in `works/`. `static/works.js` shows six a day, three of each kind, chosen by date, so all are seen in six days.
- Only public domain or CC0 pictures, because the site is public. That rules out most design after about 1930.
- Good sources: the Art Institute of Chicago (`api.artic.edu`) and the Cleveland Museum of Art (`openaccess-api.clevelandart.org`). Wikimedia Commons limits requests, so go slowly.
- Each entry needs `kind` (Art or Design), `title`, `maker`, `year`, `place`, `why`, `image`, `credit`, `source` and `more`. Write `why` from the pages in `source` and `more`, not from memory.
- The whole download is about 1.9 MB, so keep pictures small.
## Poems

- `poems.json` lists 33 whole poems about life: 12 by Emily Dickinson, 21 by others. `static/works.js` shows four a day, two by Dickinson and two by others, chosen by date.
- Only texts first published before 1931, which are free to republish in the U.S. For Dickinson that means the early editions (1891, 1924), whose wording and punctuation differ from the later scholarly ones. Those are still under copyright.
- Copy the text from an early edition, for example a proofread scan on Wikisource, never from memory or a poem website. `source` names the edition. Wikisource limits requests, so ask for many pages at once.
- "The Lake Isle of Innisfree", "Leisure", "The Road Not Taken" and "Eternity" come from Wikisource pages without a scan beside them. Three slips in the copies were put right by hand: "traveled" in "The Road Not Taken", the full stop after "And not pick one" in "Afternoon on a Hill", and the comma after "none else" in "I Hear America Singing".
- In `text`, a line break is a new line of verse, an empty line a new stanza, and leading spaces an indent.
- Every poem must fit one 758x1024 screen. One with many lines is set a little smaller.

## Facts

- Facts on the home page work the same way: each entry in `facts.json` names the source it was checked against.
