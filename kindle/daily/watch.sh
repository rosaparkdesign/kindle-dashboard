#!/bin/sh
# Keeps The Daily Page as the Kindle's main screen, and does what its settings page asks.
# Started by daily-page.conf from a copy in /var/tmp, so the USB drive can still be unmounted.
. /var/tmp/daily-lib.sh
log "watching (pid $$), $(cut -d. -f1 /proc/uptime) seconds after the Kindle started"

# Open at once. The library also opens itself around now, so go back to the page until it has stayed for 10 seconds.
show
install_app || log "no saved pages yet"
steady=0
tries=0
while [ $steady -lt 10 ] && [ $tries -lt 90 ]; do
	sleep 1
	tries=$((tries + 1))
	case "$(active_app)" in
		"") ;;
		"$LIBRARY") steady=0; [ $((tries % 3)) -eq 1 ] && show ;;
		*) steady=$((steady + 1)) ;;
	esac
done
log "start-up done after $tries checks, showing $(active_app)"
update &

# The page can't read everything itself. If it gets no answer from the Kindle, it asks for this file.
write_state() {
	wifi=""
	online && wifi="Connected"
	printf 'if(window.gotState){gotState({"wireless":%d,"light":%d,"battery":%d,"wifi":"%s"})}\n' \
		"$(lipc-get-prop com.lab126.cmd wirelessEnable)" "$(lipc-get-prop com.lab126.powerd flIntensity)" \
		"$(lipc-get-prop com.lab126.powerd battLevel)" "$wifi" > "$TARGET/state.js"
}

last_wake=0
before=""
{
	lipc-wait-event -m com.lab126.powerd goingToScreenSaver,outOfScreenSaver &
	lipc-wait-event -m com.lab126.appmgrd appActivating &
	lipc-wait-event -m com.lab126.pillow dailyPage &
	wait
} | while read -r event; do
	[ -e "$HOME_DIR/DISABLED" ] && continue
	case "$event" in
		goingToScreenSaver*)
			# Falling asleep in the library: open the page now, so it is what the Kindle wakes up to.
			[ "$(active_app)" = "$LIBRARY" ] && { show; log "asleep, opening the page for later"; }
			;;
		outOfScreenSaver*)
			sleep 1
			now=$(date +%s)
			# Waking twice within 20 seconds opens the library: a way out that needs nothing on the screen.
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
			;;
		appActivating*)
			# Going home from the Kindle's settings or browser leads to the page. From a book, it leads to the library.
			case "$event" in
				*'"'"$LIBRARY"'"'*)
					case "$before" in *com.lab126.booklet.settings*|*com.lab126.browser*) show; log "back from the Kindle's own screens" ;; esac ;;
			esac
			before=$event
			;;
		dailyPage*state*) write_state ;;
		dailyPage*refresh*) log "asked for new stories"; update now & ;;
		dailyPage*restart*) log "asked to restart"; sync; /sbin/reboot ;;
	esac
done
