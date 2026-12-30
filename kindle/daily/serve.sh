#!/bin/sh
# Answers the page, one question a run. $1 is the question, its arguments come in as lines, and what this prints is the answer.
# Started by the helper program. Passwords must never reach the log, a file or a command's arguments.
. /var/tmp/daily-lib.sh
BOOKS_DB=/var/local/cc.db
number() { lipc-get-prop "$1" "$2" 2>/dev/null | grep '^[0-9][0-9]*$' || echo null; }
# The value of $1 in what lipc-hash-prop printed. Quotes and backslashes in it stay escaped, which JSON wants too.
field() { sed -n "s/^[[:space:]]*$1[[:space:]]*=[[:space:]]*\"\(.*\)\"[[:space:]]*\$/\1/p" | head -n 1; }
quoted() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }
joined() { # the network in use, still escaped
	now=$(echo '{}' | lipc-hash-prop com.lab126.wifid currentEssid 2>/dev/null)
	[ "$(printf '%s\n' "$now" | field connected)" = "no" ] || printf '%s\n' "$now" | field essid
}
nearby() { echo '{}' | lipc-hash-prop com.lab126.wifid scanList 2>/dev/null; }
# One line for each network nearby: known, secured, bars from 0 to 4, name.
networks() {
	nearby | awk '
		function out() { if (name != "") printf "%s %s %d %s\n", known, secured, most ? int(signal * 4 / most + 0.5) : 0, name }
		function value() { sub(/^[^=]*=[ \t]*/, ""); sub(/[ \t]*$/, ""); return $0 }
		function text() { value(); sub(/^"/, ""); sub(/"$/, ""); return $0 }
		function amount() { value(); gsub(/[^0-9]/, ""); return $0 + 0 }
		/Hash Index/ { out(); name = ""; known = "no"; secured = "yes"; signal = 0; most = 5; next }
		/^[ \t]*essid[ \t]*=/ { name = text(); plain = name; gsub(/\\["\\]/, "", plain); if (plain ~ /["\\]/) name = "" } # an oddly written name would spoil the whole list
		/^[ \t]*known[ \t]*=/ { known = text() == "yes" ? "yes" : "no" }
		/^[ \t]*secured[ \t]*=/ { secured = text() == "no" ? "no" : "yes" }
		/^[ \t]*signal[ \t]*=/ { signal = amount() }
		/^[ \t]*signal_max[ \t]*=/ { most = amount() }
		END { out() }'
}

case "$1" in
	state)
		name=""
		online && { name=$(joined); [ -n "$name" ] || name="Connected"; }
		printf '{"wireless":%s,"light":%s,"battery":%s,"wifi":"%s"}\n' "$(number com.lab126.cmd wirelessEnable)" \
			"$(number com.lab126.powerd flIntensity)" "$(number com.lab126.powerd battLevel)" "$name"
		;;
	airplane)
		read -r on
		case "$on" in 1) lipc-set-prop -i com.lab126.cmd wirelessEnable 0 ;; 0) lipc-set-prop -i com.lab126.cmd wirelessEnable 1 ;; *) exit ;; esac
		log "airplane mode $on: $?"
		echo '"ok"'
		;;
	light)
		read -r level
		case "$level" in [0-9] | 1[0-9] | 2[0-4]) lipc-set-prop -i com.lab126.powerd flIntensity "$level" && echo '"ok"' ;; esac
		;;
	refresh)
		log "asked for new stories"
		echo busy > $RESULT
		(update now) < /dev/null > /dev/null 2>&1 &
		echo '"ok"'
		;;
	result) # of a refresh or a pick, which can take minutes, so the page asks again and again
		case "$(cat $RESULT 2>/dev/null)" in new) echo '"new"' ;; same) echo '"same"' ;; ok) echo '"ok"' ;; busy) echo '"busy"' ;; *) echo '"failed"' ;; esac
		;;
	pick)
		# The page chose its own front page. Lines start with S for a story, P for a photo and D for what the page wants back.
		mkdir -p "$PICKED"
		: > "$PICKED/pages.new"
		: > "$PICKED/photos.new"
		data=""
		while IFS= read -r line; do
			case "$line" in
				"S "*) printf '%s\n' "${line#S }" >> "$PICKED/pages.new" ;;
				"P "*) printf '%s\n' "${line#P }" >> "$PICKED/photos.new" ;;
				"D "*) data=${line#D } ;;
			esac
		done
		[ -s "$PICKED/pages.new" ] && [ -n "$data" ] || { log "an empty choice came in"; exit; }
		echo busy > $RESULT
		(
			waited=0
			while ! mkdir /tmp/daily.lock 2>/dev/null; do # an update is running
				sleep 2
				waited=$((waited + 2))
				[ $waited -lt 180 ] || { echo failed > $RESULT; exit; }
			done
			printf 'if(window.gotChoice){gotChoice(%s)}\n' "$data" > "$PICKED/choice.new"
			for part in pages.txt photos.txt choice.js; do mv "$PICKED/${part%.*}.new" "$PICKED/$part"; done
			log "the page chose $(wc -l < "$PICKED/pages.txt") stories and $(wc -l < "$PICKED/photos.txt") photos"
			fetch_private "$TARGET/private.txt" "" "" "$TARGET/hosts.txt"
			echo ok > $RESULT
			rmdir /tmp/daily.lock
			inner_photos
		) < /dev/null > /dev/null 2>&1 &
		echo '"ok"'
		;;
	works) # pictures the page will want soon, one "file|address" a line
		mkdir -p "$PRIVATE_DIR"
		count=0
		: > "$WORKS.$$"
		while [ $count -lt 40 ] && IFS='|' read -r file address; do
			case "$file" in *[!a-z0-9.-]*) continue ;; work-?*.jpg) ;; *) continue ;; esac
			case "$address" in *[!A-Za-z0-9:/.,_%!-]*) continue ;; https://www.artic.edu/iiif/2/?* | https://openaccess-cdn.clevelandart.org/?*) ;; *) continue ;; esac
			echo "$file|$address" >> "$WORKS.$$"
			count=$((count + 1))
		done
		if [ $count -gt 0 ]; then
			mv "$WORKS.$$" "$WORKS"
			(work_photos) < /dev/null > /dev/null 2>&1 & # in brackets, or the answer waits for it
			echo '"ok"'
		else
			rm -f "$WORKS.$$"
			echo '"failed"'
		fi
		;;
	note) # a line for the log, such as how long the page took
		read -r line
		log "page: $(printf '%s' "$line" | tr -cd 'A-Za-z0-9 .,:-' | cut -c1-120)"
		;;
	restart)
		log "asked to restart"
		echo '"ok"'
		sync
		(sleep 1; /sbin/reboot) < /dev/null > /dev/null 2>&1 &
		;;
	networks)
		lipc-set-prop -s com.lab126.wifid scan "" 2>/dev/null
		tries=0
		while sleep 1; do
			tries=$((tries + 1))
			[ $tries -ge 20 ] && break
			[ $tries -ge 3 ] && [ "$(lipc-get-prop com.lab126.wifid scanState 2>/dev/null)" = "idle" ] && break
		done
		networks > /tmp/daily.networks.$$
		log "looked for networks: $(wc -l < /tmp/daily.networks.$$) after $tries seconds"
		here=""
		online && here=$(joined)
		comma=""
		printf '['
		while read -r known secured bars name; do
			[ "$known" = "yes" ] && known=true || known=false
			[ "$secured" = "no" ] && secured=false || secured=true
			[ "$name" = "$here" ] && mine=true || mine=false
			printf '%s{"name":"%s","secure":%s,"known":%s,"joined":%s,"strength":%s}' "$comma" "$name" "$secured" "$known" "$mine" "$bars"
			comma=,
		done < /tmp/daily.networks.$$
		echo ']'
		rm -f /tmp/daily.networks.$$
		;;
	join)
		IFS= read -r name
		IFS= read -r password
		[ -n "$name" ] || exit
		safe=$(quoted "$name")
		new=""
		if [ -n "$password" ]; then
			[ ${#password} -ge 8 ] || { echo '"password"'; exit; }
			lipc-set-prop -s com.lab126.wifid deleteProfile "$name" > /dev/null 2>&1
			printf '{ essid = "%s", secured = "yes", psk = "%s", store_nw_user_pref = (0) }\n' "$safe" "$(quoted "$password")" |
				lipc-hash-prop com.lab126.wifid createProfile > /dev/null 2>&1
			log "joining a network with a password: saving it gave $?"
			new=1
		elif [ -z "$(networks | while read -r known secured bars one; do [ "$known" = "yes" ] && [ "$one" = "$safe" ] && echo yes; done)" ]; then
			printf '{ essid = "%s", secured = "no", store_nw_user_pref = (0) }\n' "$safe" |
				lipc-hash-prop com.lab126.wifid createProfile > /dev/null 2>&1
			log "joining an open network: saving it gave $?"
			new=1
		fi
		password=""
		lipc-set-prop -s com.lab126.cmd ensureConnection "wifi:$name" 2>/dev/null
		tries=0
		while [ $tries -lt 20 ]; do
			sleep 2
			tries=$((tries + 1))
			online && [ "$(joined)" = "$safe" ] && { log "joined after $((tries * 2)) seconds"; echo '"ok"'; exit; }
		done
		log "could not join: $(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)"
		# Forget what did not work, so the Kindle does not keep trying it.
		[ -n "$new" ] && lipc-set-prop -s com.lab126.wifid deleteProfile "$name" > /dev/null 2>&1
		echo '"failed"'
		;;
	books)
		comma=""
		list=$(sqlite3 "$BOOKS_DB" "SELECT hex(p_uuid)||' '||hex(p_titles_0_nominal)||' '||hex(coalesce(j_credits,'')) FROM Entries
			WHERE p_type='Entry:Item' AND p_location LIKE '/mnt/us/%' AND coalesce(p_isArchived,0)=0 AND p_cdeType IN ('EBOK','PDOC')
			AND p_location NOT LIKE '%.sh' AND p_location NOT LIKE '%/My Clippings.txt' ORDER BY p_lastAccess DESC LIMIT 200;" 2>> "$LOG") || { log "could not list books"; echo null; exit; }
		log "books: $(printf '%s' "$list" | grep -c .)"
		printf '['
		printf '%s\n' "$list" | while read -r id title credits; do
			[ -n "$id" ] || continue
			printf '%s["%s","%s","%s"]' "$comma" "$id" "$title" "$credits"
			comma=,
		done
		echo ']'
		;;
	open)
		read -r id
		case "$id" in "" | *[!0-9A-F]*) exit ;; esac
		file=$(sqlite3 "$BOOKS_DB" "SELECT p_location FROM Entries WHERE hex(p_uuid)='$id' LIMIT 1;" 2>> "$LOG")
		[ -f "$file" ] || { log "that book has no file"; echo '"failed"'; exit; }
		where=$(printf '%s' "$file" | LC_ALL=C awk 'BEGIN { for (i = 1; i < 256; i++) code[sprintf("%c", i)] = i }
			{ for (i = 1; i <= length($0); i++) { c = substr($0, i, 1); if (c ~ /[A-Za-z0-9\/._-]/) printf "%s", c; else printf "%%%02X", code[c] } }')
		name=$(sqlite3 "$BOOKS_DB" "SELECT p_uuid FROM Entries WHERE hex(p_uuid)='$id' LIMIT 1;" 2>> "$LOG")
		me=$$
		way=0
		echo $me > /var/tmp/daily.reading
		# The reader can take a while to start, and which way of writing the address it wants is not known for sure.
		for address in "$where" "$file" "/?asin=$name"; do
			said=$(lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.reader$address" 2>&1)
			way=$((way + 1))
			tries=0
			while [ $tries -lt 9 ]; do
				sleep 1
				tries=$((tries + 1))
				[ "$(cat /var/tmp/daily.reading 2>/dev/null)" = "$me" ] || exit # closed already, or another book was asked for
				case "$(active_app)" in *reader*) log "opened a book, way $way, after $tries seconds"; echo '"ok"'; exit ;; esac
			done
			log "a book did not open, way $way, showing $(active_app) ${said:+(an error came back)}"
		done
		rm -f /var/tmp/daily.reading
		echo '"failed"'
		;;
esac
