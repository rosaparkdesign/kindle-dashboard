# Status

Where things stand, for both people and both agents. Keep it short and replace lines that are out of date.

Last updated: 29 December 2026

## On the shared Kindle

- **Scripts copied over USB:** the versions of `helper`, `lib.sh`, `serve.sh` and `watch.sh` in commit `a163f5f`, on 29 December 2026. If `git diff a163f5f -- kindle/daily` shows anything, the Kindle is behind `main`.
- **Pages:** the Kindle fetches the latest `main` by itself.

## Confirmed on the real Kindle

- The page opens at start-up and on waking, full screen.
- Taps, swipes, the word game's layout and the home page.
- Newsletters and full news stories download by themselves.
- Settings show real values, Airplane Mode can be switched, and the bookshelf lists the books.

## Not confirmed there yet

- **Opening a book from the bookshelf.** It failed the first time. `serve.sh` now tries three forms of address, and nobody has tried since. Look for "opened a book, way N" in the log.
- **The newspaper front page:** its speed, the Kindle's own choice of stories, and the photos. Look for "page: ...", "the page chose", "no usable photo" and "no room for photos".
- Finding and joining a network on our own Wi-Fi page ("looked for networks", "joined after").
- Typing in the word game after a fix, and the art works and poems in Inspo.
- The sleep pictures: the log says they are in place, but nobody has said they saw one.

## Known problems

- GitHub's hourly rebuild rarely runs. News doesn't depend on it, because the Kindle reads the feeds itself. New art works and poems appear without a rebuild too.

## Ideas not started

- More games: hidden objects, spot the difference, sliding puzzle, nonograms, Sudoku, word groups.

## Being worked on

Add a line with your branch when you start something large, and remove it when it is merged.

- Photos inside stories: branch `story-photos`. Needs a USB copy of `lib.sh` and `serve.sh`; the pages can be merged before it.
