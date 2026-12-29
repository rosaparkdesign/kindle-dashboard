#!/bin/sh
# Shows The Daily Page after a restart, and on waking unless a book (or anything else) was open.
# Started by daily-page.conf from a copy in /var/tmp, so the USB drive can still be unmounted.
. /var/tmp/daily-lib.sh
log "watching (pid $$)"
install_app || log "no saved pages yet"

# The library opens itself a little after start-up, so keep at it until the page has stayed in front.
steady=0
tries=0
while [ $steady -lt 2 ] && [ $tries -lt 24 ]; do
	sleep 5
	tries=$((tries + 1))
	case "$(active_app)" in
		"") ;;
		"$LIBRARY") steady=0; show ;;
		*) steady=$((steady + 1)) ;;
	esac
done
log "start-up done after $tries checks, showing $(active_app)"
update &

# Waking twice within 20 seconds opens the library: a way out that needs nothing on the screen.
last_wake=0
lipc-wait-event -m com.lab126.powerd outOfScreenSaver | while read -r event; do
	[ -e "$HOME_DIR/DISABLED" ] && continue
	sleep 1
	now=$(date +%s)
	if [ $((now - last_wake)) -lt 20 ]; then
		last_wake=0
		log "woke up twice, opening the library"
		show_library
		continue
	fi
	last_wake=$now
	front=$(active_app)
	log "woke up, showing $front"
	if [ "$front" = "$LIBRARY" ]; then
		show
		sleep 3
		log "opened on waking, now showing $(active_app)"
	fi
	update &
done
