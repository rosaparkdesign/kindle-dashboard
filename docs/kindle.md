# The Kindle itself

Kindle Paperwhite 2 (sold as "6th generation"), firmware 5.12.2.2, Wi-Fi only. It was jailbroken on 28 December 2026 with [WinterBreak](https://github.com/KindleModding/WinterBreak). **Don't update its firmware or reset it**: that can remove the jailbreak.

## How it works

- `/etc/upstart/daily-page.conf` starts `watch.sh`, which opens the page at start-up and on waking. That is the only file added to the system partition.
- `lib.sh` downloads the site and fetches feeds, full stories and photos. It also puts the sleep pictures in place.
- `helper` is a small web server that only the Kindle itself can reach, on port 8377. It runs `serve.sh` for each request from `static/device.js`, and wants a key made on the Kindle.
- `picture` (source in `kindle/picture`) turns the picture of a saved work into a sleep picture.
- `saved/` holds what was saved with the heart, on the big partition. `place_saved` in `lib.sh` brings it to the page, and `saved.js` tells the page that these scripts are there: without it, the page shows no heart. **Private: never publish it.**
- `phone.txt` is the name of a channel at [ntfy.sh](https://ntfy.sh), made at random on the Kindle. The share icon sends a work's title, maker and museum address there, and the owner's phone listens with the ntfy app. Whoever knows the name can read along, so **keep it out of the repository, the log and chats**. To get a new name, delete the file and subscribe again on the phone.
- `fullscreen` hides the Kindle's toolbar.
- `log.txt` in `daily/` says what happened. Read it first when something is wrong. Don't commit it.

Over USB, all of this is in the folder `daily` at the top of the Kindle's drive.

## Copying scripts over USB

Only the person who has the Kindle can do this, so agree with them first. Tell them the risk and how to undo it before copying anything that changes the system.

1. Connect the Kindle to a computer. On a Mac it appears as `/Volumes/Kindle`.
2. Save the present `helper`, `picture`, `lib.sh`, `serve.sh` and `watch.sh` from `daily/` in a dated folder on the computer. Copy `log.txt` too.
3. Copy the new files from `kindle/daily` on `main` into `daily/`. Leave `guardian-key.txt`, `phone.txt`, `saved/` and `private/` alone.
4. Compare every file with the original, for example with `cmp`. `watch.sh` once arrived empty.
5. Eject the Kindle, unplug it and restart it.
6. Write the commit and date in `STATUS.md`.

Setting up a Kindle from nothing is described in `README.md`.

## Ways out

| To do this | Do this |
| --- | --- |
| Reach the Kindle's own library | Put it to sleep and wake it twice within 20 seconds, or tap Books |
| Turn the page off | Make an empty file `daily/DISABLED` over USB, then restart |
| Show the Kindle's toolbar | Make an empty file `daily/TOOLBAR` |
| Get the Kindle's sleep pictures back | Make an empty file `daily/KINDLE_SLEEP`, then restart |
| Go back to the drawn sleep pictures | Settings, Sleep screen, or delete `daily/sleep.txt` and restart |
| Undo a script change | Copy back the files saved in step 2, then restart |

A backup of the Kindle from the day of the jailbreak is on the repository owner's computer. WinterBreak replaced the Kindle Store page; getting the Store back needs that backup.

## Careful

- Passwords must never reach the log, a file or a command's arguments. `serve.sh` is written that way.
- Leave the startup logo and other system files alone. A mistake there can make the Kindle unusable.
- The partition of the page's folder is small. Below about 11 MB free, `lib.sh` puts new photos in `daily/photos` on the big one and links to them; whether the page shows linked photos is not confirmed on the Kindle.
- The Kindle's clock may be in the wrong time zone. The greeting uses the zone given to `build.py`, Los Angeles by default.
