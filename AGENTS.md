# The Daily Page: notes for coding agents

An old Kindle turned into a personal page: news, longer reads, art, games and a bookshelf. Two people share this repository **and one physical Kindle**, each with their own agent. An agent can't see the other person's chats, memory or files, so anything the other one needs to know has to be written here.

Read `STATUS.md` before you start. Then read what the task touches:

| Task | Read |
| --- | --- |
| Anything visible, or how taps and swipes behave | `docs/design.md` |
| News, articles, photos, art works, poems | `docs/sources.md` |
| Scripts on the Kindle, USB copies, recovery | `docs/kindle.md` |
| What each file and setting does | `README.md` |

## Three facts that matter most

1. **A push to `main` reaches the shared Kindle.** GitHub Actions publishes the site, and the Kindle downloads it over Wi-Fi when it next updates. There is no separate release step.
2. **Files under `kindle/` don't travel that way.** They need a USB copy by whoever has the Kindle, then a restart. Merging them changes nothing on the device. Pages on `main` must keep working with the scripts now on the Kindle, so copy the scripts first and merge the pages that need them after.
3. **This repository and its site are public.** Never commit:
   - keys or passwords. The Guardian key and the name of the phone's ntfy channel live only in files on the Kindle.
   - the Kindle's serial number or MAC address, its log, or photos of its Device Info screen.
   - the full text of articles, `mine.js`, or a simulator built with `simulator/private.sh`. Those are for the Kindle's owners only.
   - personal details about either person.

## Working together

- Fetch first, and start a new branch from the latest `main`. Never force-push `main` or rewrite the other person's branch.
- Show your person the change in the simulator, and merge once they like it.
- `docs/design.md` records choices already made. If a change would undo one, open a pull request and let the other person see it before merging. Small fixes and additions don't need that.
- Before merging, merge the latest `main` into your branch and repeat the checks below.
- Keep a change to one subject, with a commit message that says what is different for the reader.
- Update `STATUS.md` in the same change when something is finished, found broken, confirmed on the Kindle or copied over USB. Put lasting decisions in `docs/`. Replace old lines instead of adding a diary.
- "Works in the simulator" and "works on the Kindle" are different claims. Say which one you checked.

## Setup and checks

Python 3.9 or newer is enough to build; there is nothing to install. Node with Playwright is needed only to redraw pictures or to test in a browser.

```sh
python3 build.py --samples tests/samples --out /tmp/site   # invented stories, no network needed
python3 build.py --out /tmp/site                           # the real feeds
sh simulator/private.sh /tmp/site                          # optional, after a real build: full articles and photos. Never publish the result
python3 simulator/build.py /tmp/simulator ink=/tmp/site    # then open /tmp/simulator/index.html
```

Use a new or empty `/tmp/simulator` each time. The folder name `ink` is required.

There is no automated test suite. Before merging:

- Build with the samples. The build stops if two scripts define the same `window` name.
- Open the changed pages in a browser at 758x1024 and at 758x905 (the height when the Kindle's toolbar shows). Look for cut text and script errors. Outside the Kindle, a missing `mine.js` is normal. The Kindle always has one, and `placePrivate` and `pick.js` then remove and replace every `.fromnews` page, so also try the page with a `mine.js` such as `gotPage("address of a story","<p>long text</p>");`.
- For shell scripts: `for f in kindle/daily/*.sh; do sh -n "$f"; done`.
- After pushing `main`, check that the "Publish dashboard" action succeeded. If it failed, use "Re-run jobs" in the Actions tab.

In a cloud session, the feed sites may be blocked by the network settings. Use the samples, or ask your person to allow the hosts in `feeds.json`.

## Code rules

- Everything in `static/*.js` is **ES5**: `var`, no arrow functions, template strings, `let`, `const`, promises or `fetch`. The Kindle's browser is an old WebKit. A modern browser will not warn you.
- No flexbox, grid, CSS variables or animation. Use tables, floats and fixed positions.
- `index.html` is one page that never navigates, because loading a page can bring the Kindle's toolbar back. All scripts share it, so every `window.*` name must be unique.
- Feeds are untrusted: show them only as text.
- `static/pick.js` repeats the rules of `curate.py`. Change both together.
- Scripts in `kindle/daily` run in the Kindle's old busybox `sh`: no bash features.
- `kindle/daily/helper`, `kindle/daily/fullscreen` and `kindle/daily/picture` are compiled from the C files. After changing those, run the `build.sh` beside them and commit both.
