# Kindle dashboard

A small set of static pages for the Kindle Paperwhite's built-in browser: headlines, longer reads and three games (five-letter word, memory pairs, minesweeper). They also run as a full-screen app on a jailbroken Kindle.

Working on this with a coding agent? It should start with [AGENTS.md](AGENTS.md). [STATUS.md](STATUS.md) says what is on the shared Kindle and what is still untested.

- **Change what appears:** edit `feeds.json`. Any RSS feed with `<item>` entries works. Keep `full_text` false unless the source's licence allows republishing, because the published pages are public.
- **News topics:** each news source has a `topic`. `curate.py` picks one story for each topic, in the order the topics first appear, and never the same subject twice. `static/front.js` lays them out as a newspaper page.
- **The Kindle's own choice:** the Kindle also fetches the news feeds itself, and `static/pick.js` chooses from them by the rules of `curate.py`, so the page is fresh between builds and after a tap on the refresh button. Change the rules in both files.
- **News photos:** only the address a feed names is published, in `photos.txt`. The Kindle fetches the photo itself. `"photos": false` leaves out a source's photos.
- **Full news stories:** the published pages hold only a summary. The Kindle fetches the full text of the chosen stories itself, from the source's feed, or from the story's page if the source is listed under `pages`, with the text that comes just before and after the story. `"signal": true` marks a source that only helps judge what is widely covered.
- **Stories that may not be republished:** add `"private": true` to the source. They are left out of the published pages; the Kindle app fetches them itself, every three hours at most. `static/private.js` shows them.
- **Home page:** a greeting for the time of day and a fact, new each day and at each tap, from `facts.json`, each with the source it was checked against. `picture` names a drawing from `art/home.js`.
- **Change the game's words:** edit `answers.txt`.
- **Try it locally:** `python3 build.py`, then open `public/index.html`. Add `--samples tests/samples` to build with invented stories, without a network.
- **Art and design works:** `catalogue.json`, made by `museums/make.py` from museums' open collections, plus 30 chosen by hand in `works.json`. This site is public, so use only pictures and words that anyone may republish.
- **Dictionary:** `dictionary/make.py` makes the word meanings that `static/define.js` shows.
- **Poets:** `poets.json` holds the page about each poet, `poets/` the portraits.
- **Poems:** `poems.json` lists them. Only texts that are free to republish; see `docs/sources.md`.
- **Change the pictures:** edit `art/ink.js` (small drawings), `art/home.js` (home page) or `art/sleep.js` (sleep screens, exactly 758x1024 in grey), then run it to redraw them into `static/`.
- **Time zone:** `build.py --timezone`, Los Angeles by default. The home page's greeting goes by this zone, because the Kindle's own may be wrong.

Everything is one page, `index.html`, so moving around never reloads. It opens on the home page, and tapping the top edge of the screen always goes back there. News lists seven stories on one screen; Inspo shows one at a time, swipe up for the next and sideways to keep reading.

## Publishing

1. Put these files in a GitHub repository. Pages is free for public repositories.
2. In Settings > Pages, set Source to "GitHub Actions".
3. In Actions, run "Publish dashboard". It is also set to refresh hourly, but GitHub may run that late or skip it, so the Kindle doesn't depend on it.

GitHub pauses scheduled runs in a public repository after 60 days without activity; the Actions tab has a button to resume them.

## On the Kindle

Open the browser from the menu (it may be called Experimental Browser), enter the page's address, and bookmark it.

## As an app on a jailbroken Kindle

Copy `kindle/daily` to the top level of the Kindle's drive, unpack the published `site.tar.gz` into `daily/site`, and copy `kindle/daily.sh` into `documents`. "The Daily Page" then appears in the library. It shows the saved stories at once and fetches new ones if Wi-Fi is on.

The first time it opens, it also sets itself to show after a restart, and on waking unless a book was open. That adds one file to the system partition, `/etc/upstart/daily-page.conf`. To turn this off, connect the Kindle over USB, make an empty file named `DISABLED` in `daily/`, and restart. Opening the app after that also removes the system file.

The app hides the Kindle's toolbar with a small program, `kindle/fullscreen/fullscreen.c`. The settings, Wi-Fi and books pages talk to the Kindle through `static/device.js`, which asks a small program, `kindle/helper/helper.c`. It listens only on the Kindle itself, wants a key made on that Kindle, and runs `kindle/daily/serve.sh` for each request. To reach the library, put the Kindle to sleep and wake it twice within 20 seconds. To keep the toolbar, make an empty file named `TOOLBAR` in `daily/`.

News comes from the feeds in `private.txt`, which the Kindle reads itself; the page then chooses the stories, and `serve.sh` fetches them and their photos. The site is downloaded only when it has changed.

While the Kindle sleeps it shows `static/sleep-*.png`. They are laid over its own pictures, which stay as they were. To get those back, make an empty file named `KINDLE_SLEEP` in `daily/` and restart. The settings can show saved art instead, which `kindle/picture/picture.c` turns into sleep pictures.

The heart in Inspo keeps a full copy of a piece in `daily/saved/` on the Kindle, and the share icon sends a link through [ntfy.sh](https://ntfy.sh). `static/keep.js` does both. What is saved and the name in `daily/phone.txt` are private and never belong here.

`daily/log.txt` records what happened.

## Simulator

`simulator/` wraps the built pages in a clickable Kindle at the device's real screen size, to try a design before it is published:

    python3 build.py --out public && python3 simulator/build.py /tmp/simulator ink=public
