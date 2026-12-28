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
show() {
	lipc-set-prop com.lab126.appmgrd start "app://$APP_ID" 2>/dev/null
	fullscreen
}
show_library() { lipc-set-prop com.lab126.appmgrd start "app://$LIBRARY" 2>/dev/null; }

# Hide the Kindle's own bars while the page is open, unless daily/TOOLBAR exists.
# It runs from a copy, and logs elsewhere at first, so the USB drive can still be unmounted.
FULLSCREEN=/var/local/daily-fullscreen
fullscreen() {
	[ -e "$HOME_DIR/TOOLBAR" ] && return
	pidof daily-fullscreen > /dev/null && return
	cmp -s "$HOME_DIR/fullscreen" "$FULLSCREEN" || cp "$HOME_DIR/fullscreen" "$FULLSCREEN" || return
	chmod 755 "$FULLSCREEN"
	"$FULLSCREEN" "$APP_ID" > /var/tmp/daily-fullscreen.log 2>&1 &
	(sleep 15; log "full screen: $(head -n 3 /var/tmp/daily-fullscreen.log | tr '\n' ';')") > /dev/null 2>&1 &
}
online() { [ "$(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)" = "CONNECTED" ]; }

# Put the saved pages where the app reads them, and tell the Kindle about the app.
install_app() {
	mkdir -p "$TARGET"
	if ! cmp -s "$HOME_DIR/site/stamp.js" "$TARGET/stamp.js"; then
		cp "$HOME_DIR"/site/* "$TARGET/" 2>/dev/null || log "saved pages could not all be copied"
	fi
	[ -s "$TARGET/index.html" ] || return 1
	cp "$HOME_DIR/config.xml" "$TARGET/" 2>> "$LOG"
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
	# One update at a time; a lock older than five minutes was left behind.
	[ -d /tmp/daily.lock ] && [ $((now - $(date -r /tmp/daily.lock +%s))) -gt 300 ] && rmdir /tmp/daily.lock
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
			# Copy beside the old pages and swap, so they are never missing for more than a moment.
			rm -rf /mnt/us/daily/site.new /mnt/us/daily/site.old
			cp -r "$new" "$HOME_DIR/site.new"
			mv "$HOME_DIR/site" "$HOME_DIR/site.old" 2>/dev/null
			mv "$HOME_DIR/site.new" "$HOME_DIR/site"
			rm -rf /mnt/us/daily/site.old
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

# Make the page open at start-up and on waking, unless daily/DISABLED exists. Safe to run every time.
# This is the only thing that touches the system partition: it adds or removes one file.
CONF=/etc/upstart/daily-page.conf
set_startup() {
	if [ -e "$HOME_DIR/DISABLED" ]; then
		[ -f "$CONF" ] || return 0
		initctl stop daily-page > /dev/null 2>&1
		mount -o remount,rw / && rm -f /etc/upstart/daily-page.conf
		sync
		mount -o remount,ro /
		[ -f "$CONF" ] && { log "startup: could not turn off"; return 1; }
		log "startup: off"
		return 0
	fi
	if ! cmp -s "$HOME_DIR/daily-page.conf" "$CONF"; then
		mount -o remount,rw / && cp "$HOME_DIR/daily-page.conf" "$CONF.new" &&
			cmp -s "$HOME_DIR/daily-page.conf" "$CONF.new" && chmod 644 "$CONF.new" && mv "$CONF.new" "$CONF"
		rm -f /etc/upstart/daily-page.conf.new
		sync
		mount -o remount,ro /
		cmp -s "$HOME_DIR/daily-page.conf" "$CONF" || { log "startup: could not turn on"; return 1; }
		log "startup: on"
		initctl reload-configuration > /dev/null 2>&1
	fi
	# Start it now, and again if its scripts have changed since it started.
	if initctl status daily-page 2>/dev/null | grep -q running &&
		cmp -s "$HOME_DIR/watch.sh" /var/tmp/daily-watch.sh && cmp -s "$HOME_DIR/lib.sh" /var/tmp/daily-lib.sh; then
		return 0
	fi
	initctl stop daily-page > /dev/null 2>&1
	initctl start daily-page > /dev/null 2>&1
	log "startup: $(initctl status daily-page 2>&1)"
}
