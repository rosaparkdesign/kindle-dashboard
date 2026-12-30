# Status

Where things stand, for both people and both agents. Keep it short and replace lines that are out of date.

Last updated: 30 December 2026

## On the shared Kindle

- **Scripts copied over USB:** `lib.sh`, `serve.sh` and `picture` from commit `184ac33`, on 30 December 2026, not restarted yet when this was written; `helper` and `watch.sh` from `a163f5f`. If `git diff 184ac33 -- kindle/daily` shows anything, the Kindle is behind `main`.
- **Pages:** the Kindle fetches the latest `main` by itself.

## Confirmed on the real Kindle

- The page opens at start-up and on waking, full screen.
- Taps, swipes, the word game's layout and the home page.
- Newsletters and full news stories download by themselves.
- The newspaper front page: the Kindle chooses its own stories in about 3 seconds, and the photos show.
- Settings show real values, Airplane Mode can be switched, and the bookshelf lists the books.
- The log says a book opened from the bookshelf on the first form of address, and that 24 to 32 photos inside stories were downloaded.

## Not confirmed there yet

- **How photos inside stories look**, and the serif of their text. Two Reasons to be Cheerful photos were unusable; the log now says why.
- **Text size in the settings**, and that the Kindle still remembers it after a restart (`localStorage.text`).
- Finding and joining a network on our own Wi-Fi page ("looked for networks", "joined after").
- **Everything about saving:** tested with these scripts on a computer only. On the Kindle, look for "saved ...", "sleep pictures: saved art", "sent to the phone: 0 200", "a saved picture did not show" in the log. Whether the Kindle can reach ntfy.sh is not known yet.
- Typing in the word game after a fix.
- **Inspo as an endless stream**, and News from three sources only. The log says 32 museum pictures arrived, 11 of them as links to the big partition; nobody has said how they look, or whether the linked ones show.
- The sleep pictures: the log says they are in place, but nobody has said they saw one.

## Known problems

- GitHub's hourly rebuild rarely runs. News doesn't depend on it, because the Kindle reads the feeds itself. Inspo's stream doesn't need a rebuild either.

## Ideas not started

- More games: hidden objects, spot the difference, sliding puzzle, nonograms, Sudoku, word groups.

## Being worked on

Add a line with your branch when you start something large, and remove it when it is merged.

- Nothing listed.
