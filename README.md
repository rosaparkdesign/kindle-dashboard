# Kindle dashboard

A small set of static pages for the Kindle Paperwhite's built-in browser: headlines, longer reads and a five-letter word game. Nothing is installed on the Kindle.

- **Change what appears:** edit `feeds.json`. Any RSS feed with `<item>` entries works. Keep `full_text` false unless the source's licence allows republishing, because the published pages are public.
- **Change the game's words:** edit `answers.txt`.
- **Try it locally:** `python3 build.py`, then open `public/index.html`. Add `--samples tests/samples` to build without a network.
- **Change the look:** `build.py --style ink` (hand-drawn) or `--style pixel`. Each style lives in `styles/`; `art/ink.js` and `art/pixel.py` draw its pictures.
- **Time zone:** `build.py --timezone`, New York by default.

## Publishing

1. Put these files in a GitHub repository. Pages is free for public repositories.
2. In Settings > Pages, set Source to "GitHub Actions".
3. In Actions, run "Publish dashboard". It then refreshes hourly.

GitHub pauses scheduled runs in a public repository after 60 days without activity; the Actions tab has a button to resume them.

## On the Kindle

Open the browser from the menu (it may be called Experimental Browser), enter the page's address, and bookmark it.

## As an app on a jailbroken Kindle

Copy `kindle/daily` to the top level of the Kindle's drive, unpack the published `site.tar.gz` into `daily/site`, and copy the two scripts in `kindle/` into `documents`. Two items appear in the library:

- **The Daily Page** opens the app with the saved stories, then fetches new ones if Wi-Fi is on.
- **Daily Page at startup** turns start-up mode on or off. It adds or removes one file on the system partition, `/etc/upstart/daily-page.conf`. When on, the page shows after a restart, and on waking unless a book was open.

If start-up mode misbehaves, connect the Kindle over USB, make an empty file named `DISABLED` in `daily/`, and restart. `daily/log.txt` records what happened.

## Simulator

`simulator/` wraps the built pages in a clickable Kindle at the device's real screen size, to try a design before it is published:

    python3 build.py --out public && python3 simulator/build.py public /tmp/simulator
