# Status

Where things stand, for both people and both agents. Keep it short and replace lines that are out of date.

Last updated: 30 December 2026

## On the shared Kindle

- **Scripts copied over USB:** `lib.sh` and `serve.sh` from commit `9f50228`, on 30 December 2026; `helper` and `watch.sh` from `a163f5f`. If `git diff 9f50228 -- kindle/daily` shows anything, the Kindle is behind `main`.
- **Pages:** the Kindle fetches the latest `main` by itself.

## Confirmed on the real Kindle

- The page opens at start-up and on waking, full screen.
- Taps, swipes, the word game's layout and the home page.
- Newsletters and full news stories download by themselves.
- The newspaper front page: the Kindle chooses its own stories in about 3 seconds, and the photos show.
- Settings show real values, Airplane Mode can be switched, and the bookshelf lists the books.

## Not confirmed there yet

- **Opening a book from the bookshelf.** It failed the first time. `serve.sh` now tries three forms of address, and nobody has tried since. Look for "opened a book, way N" in the log.
- **Photos inside stories**, and the serif of their text. Look for "photos in stories", "no usable photo" and "no room for photos". Those from Substack and The Marginalian were never tested anywhere.
- **Text size in the settings**, and that the Kindle still remembers it after a restart (`localStorage.text`).
- Finding and joining a network on our own Wi-Fi page ("looked for networks", "joined after").
- Typing in the word game after a fix, and the art works and poems in Inspo.
- **Inspo's new mix** (six works, four poems, four articles) and its change at midnight, and News from three sources only.
- The sleep pictures: the log says they are in place, but nobody has said they saw one.

## Known problems

- GitHub's hourly rebuild rarely runs. News doesn't depend on it, because the Kindle reads the feeds itself. New art works and poems appear without a rebuild too.

## Ideas not started

- More games: hidden objects, spot the difference, sliding puzzle, nonograms, Sudoku, word groups.

## Being worked on

Add a line with your branch when you start something large, and remove it when it is merged.

- Art pictures fetched ahead for an endless Inspo: `works-photos` (scripts, needs a USB copy of `lib.sh` and `serve.sh`) and `endless` (pages).
