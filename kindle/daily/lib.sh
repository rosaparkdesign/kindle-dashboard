# Shared by open.sh and watch.sh. Plain sh for the Kindle's busybox.
PATH=/usr/sbin:/sbin:/usr/bin:/bin:$PATH
URL="https://rosaparkdesign.github.io/kindle-dashboard/site.tar.gz"
HOME_DIR="/mnt/us/daily"
TARGET="/var/local/mesquite/daily"
APP_ID="com.dailypage.kindle"
LIBRARY="com.lab126.booklet.home"
DB="/var/local/appreg.db"
LOG="$HOME_DIR/log.txt"
FRESH_FOR=1800 # seconds before stories are fetched again
WIFI_WAIT=40   # seconds to wait for Wi-Fi after waking

log() { [ -d "$HOME_DIR" ] && echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }
active_app() { lipc-get-prop com.lab126.appmgrd activeApp 2>/dev/null; }
show() { lipc-set-prop com.lab126.appmgrd start "app://$APP_ID" 2>/dev/null; }
online() { [ "$(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)" = "CONNECTED" ]; }

# Put the saved pages where the app reads them, and tell the Kindle about the app.
install_app() {
	[ -s "$HOME_DIR/site/index.html" ] || return 1
	mkdir -p "$TARGET"
	cp "$HOME_DIR"/site/* "$HOME_DIR/config.xml" "$TARGET/" 2>> "$LOG" || return 1
	sqlite3 "$DB" 2>> "$LOG" <<EOF
INSERT OR IGNORE INTO interfaces(interface) VALUES('application');
INSERT OR IGNORE INTO handlerIds(handlerId) VALUES('$APP_ID');
INSERT OR REPLACE INTO properties(handlerId,name,value) VALUES('$APP_ID','lipcId','$APP_ID');
INSERT OR REPLACE INTO properties(handlerId,name,value) VALUES('$APP_ID','command','/usr/bin/mesquite -l $APP_ID -c file://$TARGET/');
INSERT OR REPLACE INTO properties(handlerId,name,value) VALUES('$APP_ID','supportedOrientation','U');
EOF
}

# Fetch new stories without getting in the way. The open page notices stamp.js and reloads itself.
update() {
	last=$(cat /var/tmp/daily.updated 2>/dev/null)
	now=$(date +%s)
	[ "$1" != "now" ] && [ $((now - ${last:-0})) -ge 0 ] && [ $((now - ${last:-0})) -lt $FRESH_FOR ] && return 0
	mkdir /tmp/daily.lock 2>/dev/null || return 0
	waited=0
	while ! online && [ $waited -lt $WIFI_WAIT ]; do sleep 2; waited=$((waited + 2)); done
	if ! online; then
		log "no Wi-Fi, keeping saved pages"
	else
		new=/tmp/daily.new
		rm -rf "$new"
		mkdir -p "$new"
		if curl -fsSL -m 30 -o /tmp/daily.tar.gz "$URL" 2>> "$LOG" &&
			tar -xzf /tmp/daily.tar.gz -C "$new" 2>> "$LOG" &&
			[ -s "$new/index.html" ] && [ -s "$new/word.html" ] && [ -s "$new/stamp.js" ] && [ -d "$HOME_DIR" ]; then
			rm -rf "$HOME_DIR/site"
			cp -r "$new" "$HOME_DIR/site"
			mkdir -p "$TARGET"
			mv "$new/stamp.js" /tmp/daily.stamp
			cp "$new"/* "$TARGET/" && cp /tmp/daily.stamp "$TARGET/stamp.js" # last, so the rest is ready
			date +%s > /var/tmp/daily.updated
			log "updated"
		else
			log "download failed, keeping saved pages"
		fi
		rm -rf "$new" /tmp/daily.tar.gz /tmp/daily.stamp
	fi
	rmdir /tmp/daily.lock
}
