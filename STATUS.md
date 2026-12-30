# Status

Where things stand, for both people and both agents. Keep it short and replace lines that are out of date.

Last updated: 30 December 2026

## On the shared Kindle

- **Scripts copied over USB:** `lib.sh` and `serve.sh` from commit `5bb2b28`, on 30 December 2026; `helper` and `watch.sh` from `a163f5f`. If `git diff 5bb2b28 -- kindle/daily` shows anything, the Kindle is behind `main`.
- **Waiting for a USB copy:** `lib.sh`, `serve.sh` and the new `picture`, for the heart, the Saved page, saved art as sleep pictures and "To my phone". Until then the pages show none of these.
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
- **Inspo as an endless stream**, and News from three sources only. Museum pictures need a restart after the USB copy. Look for "art: N, on the big partition: N" and "no usable photo" in the log.
- The sleep pictures: the log says they are in place, but nobody has said they saw one.

## Known problems

- GitHub's hourly rebuild rarely runs. News doesn't depend on it, because the Kindle reads the feeds itself. Inspo's stream doesn't need a rebuild either.

## Ideas not started

- More games: hidden objects, spot the difference, sliding puzzle, nonograms, Sudoku, word groups.

## Being worked on

Add a line with your branch when you start something large, and remove it when it is merged.

- Nothing listed.
