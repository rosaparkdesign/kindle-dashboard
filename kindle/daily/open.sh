#!/bin/sh
# Opens The Daily Page at once with the saved stories, then looks for new ones.
. /mnt/us/daily/lib.sh
[ -f /mnt/us/daily/log.txt ] && [ "$(wc -c < /mnt/us/daily/log.txt)" -gt 50000 ] && : > /mnt/us/daily/log.txt
[ -s "$HOME_DIR/site/index.html" ] || update now
if ! install_app; then
	log "could not open: no pages, or they could not be copied"
	echo "No pages yet. Turn on Wi-Fi and try again."
	exit 1
fi
# Start afresh, so changes to the app itself are picked up.
lipc-set-prop com.lab126.appmgrd stop "app://$APP_ID" 2>/dev/null
pkill -f "mesquite -l $APP_ID" 2>/dev/null
pkill -f daily-fullscreen 2>/dev/null
sleep 1
show
log "opened"
update now > /dev/null 2>&1 &
set_startup || echo "It could not be set to open at startup."
