#!/bin/sh
# Name: The Daily Page
# Author: News, reads and Five Letters

URL="https://rosaparkdesign.github.io/kindle-dashboard/site.tar.gz"
HOME_DIR="/mnt/us/daily"
TARGET="/var/local/mesquite/daily"
APP_ID="com.dailypage.kindle"
DB="/var/local/appreg.db"
LOG="$HOME_DIR/log.txt"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }

echo "Opening The Daily Page..."
[ "$(wc -c < "$LOG" 2>/dev/null || echo 0)" -gt 50000 ] && rm -f "$LOG"
log "started as $(id -un 2>/dev/null)"

# Fetch the latest pages. Keep the old ones unless the new set is complete.
if [ "$(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)" = "CONNECTED" ]; then
	rm -rf /tmp/daily.new
	mkdir -p /tmp/daily.new
	if curl -fsSL -m 25 -o /tmp/daily.tar.gz "$URL" 2>> "$LOG" &&
		tar -xzf /tmp/daily.tar.gz -C /tmp/daily.new 2>> "$LOG" &&
		[ -s /tmp/daily.new/index.html ] && [ -s /tmp/daily.new/word.html ]; then
		rm -rf "$HOME_DIR/site"
		cp -r /tmp/daily.new "$HOME_DIR/site" && log "updated"
	else
		log "download failed, using saved pages"
	fi
	rm -rf /tmp/daily.new /tmp/daily.tar.gz
else
	log "no Wi-Fi, using saved pages"
fi

if [ ! -s "$HOME_DIR/site/index.html" ]; then
	log "no pages to show"
	echo "No pages yet. Turn on Wi-Fi and try again."
	exit 1
fi

# Close a copy that is still running, or it would show the old pages.
lipc-set-prop com.lab126.appmgrd stop "app://$APP_ID" 2>/dev/null
pkill -f "mesquite -l $APP_ID" 2>/dev/null

rm -rf "$TARGET"
mkdir -p "$TARGET"
cp "$HOME_DIR"/site/* "$HOME_DIR/config.xml" "$TARGET/" 2>> "$LOG"

sqlite3 "$DB" 2>> "$LOG" <<EOF
INSERT OR IGNORE INTO interfaces(interface) VALUES('application');
INSERT OR IGNORE INTO handlerIds(handlerId) VALUES('$APP_ID');
INSERT OR REPLACE INTO properties(handlerId,name,value) VALUES('$APP_ID','lipcId','$APP_ID');
INSERT OR REPLACE INTO properties(handlerId,name,value) VALUES('$APP_ID','command','/usr/bin/mesquite -l $APP_ID -c file://$TARGET/');
INSERT OR REPLACE INTO properties(handlerId,name,value) VALUES('$APP_ID','supportedOrientation','U');
EOF
log "registered (sqlite3 exit $?)"

sleep 1
nohup lipc-set-prop com.lab126.appmgrd start "app://$APP_ID" >> "$LOG" 2>&1 &
log "launch requested"
