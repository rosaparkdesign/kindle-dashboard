# Kindle dashboard

A small set of static pages for the Kindle Paperwhite's built-in browser: headlines, longer reads and three games (five-letter word, memory pairs, minesweeper). Nothing is installed on the Kindle.

- **Change what appears:** edit `feeds.json`. Any RSS feed with `<item>` entries works. Keep `full_text` false unless the source's licence allows republishing, because the published pages are public.
- **News topics:** each news source has a `topic`. `curate.py` picks one story for each topic, in the order the topics first appear, and never the same subject twice. `static/front.js` lays them out as a newspaper page.
- **The Kindle's own choice:** the Kindle also fetches the news feeds itself, and `static/pick.js` chooses from them by the rules of `curate.py`, so the page is fresh between builds and after a tap on the refresh button. Change the rules in both files.
- **News photos:** only the address a feed names is published, in `photos.txt`. The Kindle fetches the photo itself. `"photos": false` leaves out a source's photos.
- **Full news stories:** the published pages hold only a summary. The Kindle fetches the full text of the chosen stories itself, from the source's feed, or from the story's page if the source is listed under `pages`, with the text that comes just before and after the story. `"signal": true` marks a source that only helps judge what is widely covered.
- **Stories that may not be republished:** add `"private": true` to the source. They are left out of the published pages; the Kindle app fetches them itself, every three hours at most. `static/private.js` shows them.
- **Home page:** a greeting for the time of day and a fact, new each day and at each tap, from `facts.json`, each with the source it was checked against. `picture` names a drawing from `art/home.js`.
- **Change the game's words:** edit `answers.txt`.
- **Try it locally:** `python3 build.py`, then open `public/index.html`. Add `--samples tests/samples` to build without a network.
- **Art and design works:** `works.json` lists them, with their pictures in `works/`. Four a day appear among the articles. This site is public, so use only pictures that anyone may republish.
- **Change the pictures:** edit `art/ink.js` (small drawings), `art/home.js` (home page) or `art/sleep.js` (sleep screens, exactly 758x1024 in grey), then run it to redraw them into `static/`.
- **Time zone:** `build.py --timezone`, Los Angeles by default. The home page's greeting goes by the Kindle's own clock, and by this zone only if the Kindle has none set.

Everything is one page, `index.html`, so moving around never reloads. It opens on the home page, and tapping the top edge of the screen always goes back there. News lists seven stories on one screen; Inspo shows one at a time, swipe up for the next and sideways to keep reading.

## Publishing

1. Put these files in a GitHub repository. Pages is free for public repositories.
2. In Settings > Pages, set Source to "GitHub Actions".
3. In Actions, run "Publish dashboard". It then refreshes hourly.

GitHub pauses scheduled runs in a public repository after 60 days without activity; the Actions tab has a button to resume them.

## On the Kindle

Open the browser from the menu (it may be called Experimental Browser), enter the page's address, and bookmark it.

## As an app on a jailbroken Kindle

Copy `kindle/daily` to the top level of the Kindle's drive, unpack the published `site.tar.gz` into `daily/site`, and copy `kindle/daily.sh` into `documents`. "The Daily Page" then appears in the library. It shows the saved stories at once and fetches new ones if Wi-Fi is on.

The first time it opens, it also sets itself to show after a restart, and on waking unless a book was open. That adds one file to the system partition, `/etc/upstart/daily-page.conf`. To turn this off, connect the Kindle over USB, make an empty file named `DISABLED` in `daily/`, and restart. Opening the app after that also removes the system file.

The app hides the Kindle's toolbar with a small program, `kindle/fullscreen/fullscreen.c`. The settings and Wi-Fi pages talk to the Kindle through `static/device.js`; `kindle/daily/watch.sh` handles what only a script can do, such as restarting. Ways to the library: "My books" on the page, or put the Kindle to sleep and wake it twice within 20 seconds. To keep the toolbar, make an empty file named `TOOLBAR` in `daily/`.

`daily/log.txt` records what happened.

## Simulator

`simulator/` wraps the built pages in a clickable Kindle at the device's real screen size, to try a design before it is published:

    python3 build.py --out public && python3 simulator/build.py public /tmp/simulator
