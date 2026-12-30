#!/bin/sh
# Adds the private stories and photos to a built site, using the Kindle's own script, so the simulator shows them too.
# Usage: sh simulator/private.sh SITE_FOLDER    Never publish the result on a public page.
site=$(cd "$1" && pwd) || exit 1
. "$(dirname "$0")/../kindle/daily/lib.sh"
HOME_DIR=$(mktemp -d); TARGET=$site; LOG=$HOME_DIR/log.txt; PRIVATE_DIR=$HOME_DIR/private
df() { echo "x 1 1 99999 1 /"; } # the room there is on a Kindle doesn't matter here
fetch_private "$site/private.txt" "$site/pages.txt" "$site/photos.txt" "$site/hosts.txt"
inner_photos
rm -f "$site/feeds.js" "$site/fresh.js"
cat "$LOG"
rm -rf "$HOME_DIR"
