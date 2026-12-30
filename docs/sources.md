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
- A few Guardian stories answer 403 to the key while others work; the reason is unknown. A story the Kindle could not fetch leaves the page and isn't chosen again for a day (`localStorage.missed`).
- Photos: `"photos": false` leaves out a source's front page photo, as for The Guardian: its free keys may only get an article's main image, and nobody has read the full terms.
- Photos inside stories, in News and Inspo, come only from the addresses under `"photos_from"`, at most four a story, with the caption because it names the photographer. That list is what keeps ads and banners out. `"photos_not"` can name adverts that come from an allowed address. ProPublica limits republishing photos, so only the Kindle ever fetches them. Never put them in this repository, the site or a shared simulator.

## Articles in Inspo

- In the stream, every other article comes from The Creative Independent or Reasons to be Cheerful, the favourites and first in `feeds.json`. The rest come from the other four, in turn.
- Of a source, it takes the newest piece not read yet. When everything has been read, the stream goes on without articles until a new one arrives.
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

- `catalogue.json` holds 1,100 works, art and design, from the open collections of the Art Institute of Chicago and the Cleveland Museum of Art. `museums/make.py` makes it. All are in the public domain, and the words are the museums' own, only cut after a whole sentence. Never rewrite them.
- Chicago's descriptions are CC BY 4.0, so its name and "words CC BY 4.0" stay on the page. Everything from Cleveland is CC0.
- The site holds only the words and the picture's address. The Kindle fetches the pictures a few swipes ahead (`works` in `serve.sh`). Don't load them from the page: Chicago's server doesn't allow that.
- The Kindle remembers its place in the list, so add new works at the end.
- `works.json` lists 30 works chosen by hand, with pictures in `works/`. They fill in when no museum picture has arrived. Write their `why` from the pages in `source` and `more`, not from memory.
- Other museums looked at: the V&A (strong on design; its terms allow private, non-commercial use, small pictures, and four weeks of keeping), Cooper Hewitt and the Smithsonian (both need a key), the Met (pictures but no descriptions). Internet Archive copies of museum pictures came without descriptions in a check of 141,000 from the Met.

## Poems

- `poems.json` lists 282 whole poems: 181 by Emily Dickinson, 101 by others, mostly Sara Teasdale, Robert Frost, Langston Hughes and Edna St. Vincent Millay. `static/stream.js` shows them in turn, one by Dickinson and one by someone else.
- Only texts first published before 1931, which are free to republish in the U.S. For Dickinson that means the early editions (1891, 1924), whose wording and punctuation differ from the later scholarly ones. Those are still under copyright.
- Copy the text from an early edition, for example a proofread scan on Wikisource, never from memory or a poem website. `source` names the edition. Wikisource limits requests, so ask for many pages at once.
- "The Lake Isle of Innisfree", "Leisure", "The Road Not Taken" and "Eternity" come from Wikisource pages without a scan beside them. Three slips in the copies were put right by hand: "traveled" in "The Road Not Taken", the full stop after "And not pick one" in "Afternoon on a Hill", and the comma after "none else" in "I Hear America Singing".
- In `text`, a line break is a new line of verse, an empty line a new stanza, and leading spaces an indent.
- Every poem must fit one 758x1024 screen. One with many lines is set a little smaller.

## Poets

- `poets.json` has a page for every poet in `poems.json`, written from the page in `source`, never from memory. Add one when you add a poet; without it the name is not a link.
- Portraits are in `poets/`, 250x310 and grey, all public domain from Wikimedia Commons (`picture_source`). Dickinson, Teasdale, Millay, Whitman, Henley and Davies have none yet, because Commons refused more downloads that day.

## Dictionary

- About 45,000 words from WordNet 3.1 by Princeton University, which may be republished with its licence (`static/WORDNET.txt`). `dictionary/make.py` chooses the words people meet, up to three meanings each, and packs them; `dictionary/extra.txt` adds old words that WordNet lacks, in our own words.
- Names of people and places are mostly missing.
- It takes about 2.8 MB of the Kindle's small partition, so don't let it grow much.

## Facts

- Facts on the home page work the same way: each entry in `facts.json` names the source it was checked against.
