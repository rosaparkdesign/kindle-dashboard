#!/bin/sh
# Name: Daily Page at startup
# Author: Tap to turn on or off
. /mnt/us/daily/lib.sh
CONF=/etc/upstart/daily-page.conf
NEW=/mnt/us/daily/daily-page.conf

writable() { mount -o remount,rw /; }
readonly_again() { sync; mount -o remount,ro /; }

if [ -f "$CONF" ]; then
	initctl stop daily-page > /dev/null 2>&1
	writable && rm -f "$CONF"
	readonly_again
	if [ -f "$CONF" ]; then
		log "startup: could not turn off"
		echo "That didn't work. Nothing was changed."
		exit 1
	fi
	log "startup: off"
	echo "OFF. The Kindle opens to your library again."
	exit 0
fi

rm -f /mnt/us/daily/DISABLED
writable && cp "$NEW" "$CONF.new" && cmp -s "$NEW" "$CONF.new" && chmod 644 "$CONF.new" && mv "$CONF.new" "$CONF"
rm -f "$CONF.new"
readonly_again
if ! cmp -s "$NEW" "$CONF"; then
	log "startup: could not turn on"
	echo "That didn't work. Nothing was changed."
	exit 1
fi
log "startup: on"
echo "ON. The Daily Page will open in a moment."
initctl reload-configuration > /dev/null 2>&1
initctl start daily-page > /dev/null 2>&1 &
