# Kindle dashboard

A small set of static pages for the Kindle Paperwhite's built-in browser: headlines, longer reads and a five-letter word game. Nothing is installed on the Kindle.

- **Change what appears:** edit `feeds.json`. Any RSS feed with `<item>` entries works. Keep `full_text` false unless the source's licence allows republishing, because the published pages are public.
- **Change the game's words:** edit `answers.txt`.
- **Try it locally:** `python3 build.py`, then open `public/index.html`. Add `--samples tests/samples` to build without a network.
- **Time zone:** `build.py --timezone`, New York by default.

## Publishing

1. Put these files in a GitHub repository. Pages is free for public repositories.
2. In Settings > Pages, set Source to "GitHub Actions".
3. In Actions, run "Publish dashboard". It then refreshes hourly.

GitHub pauses scheduled runs in a public repository after 60 days without activity; the Actions tab has a button to resume them.

## On the Kindle

Open the browser from the menu (it may be called Experimental Browser), enter the page's address, and bookmark it.
