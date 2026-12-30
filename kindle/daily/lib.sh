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

# The helper program that lets the page read and change settings. It only answers on the Kindle itself, and only with the key in key.js.
HELPER=/var/local/daily-helper
HELPER_PORT=8377
helper_answers() { curl -s -m 10 --noproxy 127.0.0.1 --data-binary "$(printf '%s\nstate' "$1")" "http://127.0.0.1:$HELPER_PORT/" | grep -q wireless; }
start_helper() {
	place_saved
	pkill -f "$HELPER" 2>/dev/null
	sleep 1
	cp "$HOME_DIR/serve.sh" /var/tmp/daily-serve.sh && cp "$HOME_DIR/helper" "$HELPER" && chmod 755 "$HELPER" || { log "helper: missing"; return 1; }
	mkdir -p "$TARGET"
	key=$(sed -n 's/.*gotKey("\([0-9a-f]*\)".*/\1/p' "$TARGET/key.js" 2>/dev/null)
	if [ ${#key} -ne 32 ]; then
		key=$(head -c 64 /dev/urandom | md5sum | cut -c1-32)
		echo "if(window.gotKey){gotKey(\"$key\",$HELPER_PORT)}" > "$TARGET/key.js"
	fi
	DAILY_KEY=$key "$HELPER" $HELPER_PORT /var/tmp/daily-serve.sh > /var/tmp/daily-helper.log 2>&1 < /dev/null &
	(
		sleep 5
		if helper_answers "$key"; then log "helper: works"; exit; fi
		# The Kindle's firewall may be in the way. This only allows the Kindle to talk to itself.
		iptables -I INPUT -i lo -j ACCEPT 2>/dev/null
		if helper_answers "$key"; then log "helper: works, after allowing it"; else log "helper: no answer; $(head -n 2 /var/tmp/daily-helper.log | tr '\n' ';')"; fi
	) > /dev/null 2>&1 &
}

# Show our own pictures while the Kindle sleeps, unless daily/KINDLE_SLEEP exists. Nothing of the Kindle's is changed:
# our folder is laid over its folder of pictures (called bg_ss00.png to bg_ss19.png on this model), and a restart takes it off again.
SLEEP_FROM=/usr/share/blanket/screensaver
SLEEP_DIR=/var/local/daily-sleep
sleep_mounted() { grep -q " $SLEEP_FROM " /proc/mounts; }
right_size() { # a PNG file's first bytes say its size; these are for 758 by 1024
	printf '\211PNG\r\n\032\n\000\000\000\015IHDR\000\000\002\366\000\000\004\000' > /tmp/daily.png-start
	head -c 24 "$1" | cmp -s - /tmp/daily.png-start
}
set_sleep() {
	if [ -e "$HOME_DIR/KINDLE_SLEEP" ] || [ -e "$HOME_DIR/DISABLED" ]; then
		sleep_mounted && umount "$SLEEP_FROM" && log "sleep pictures: the Kindle's own"
		return 0
	fi
	[ -d "$SLEEP_FROM" ] || { log "sleep pictures: this Kindle keeps them somewhere else"; return 1; }
	good=""
	kind="ours"
	if [ "$(sleep_choice)" = "art" ]; then
		for id in $(sleep_works); do
			picture="$SAVED/$id.png"
			[ -s "$picture" ] || make_sleep_picture "$id"
			[ -s "$picture" ] && right_size "$picture" && good="$good $picture"
		done
		[ -n "$good" ] && kind="saved art"
	fi
	[ -n "$good" ] || for picture in "$TARGET"/sleep-*.png; do
		[ -s "$picture" ] && right_size "$picture" && good="$good $picture"
	done
	[ -n "$good" ] || return 0
	mkdir -p "$SLEEP_DIR"
	many=0
	changed=""
	for picture in $good; do
		place="$SLEEP_DIR/bg_ss$(printf '%02d' $many).png"
		cmp -s "$picture" "$place" || { cp "$picture" "$place.new" && mv "$place.new" "$place" && changed=1; }
		many=$((many + 1))
		[ $many -lt 20 ] || break
	done
	number=$many
	while [ $number -lt 20 ]; do # fewer than 20 are used more than once; a second name for the same file takes no room
		first="$SLEEP_DIR/bg_ss$(printf '%02d' $((number % many))).png"
		place="$SLEEP_DIR/bg_ss$(printf '%02d' $number).png"
		cmp -s "$first" "$place" || { { ln -f "$first" "$place.new" 2>/dev/null || cp "$first" "$place.new"; } && mv "$place.new" "$place" && changed=1; }
		number=$((number + 1))
	done
	if ! sleep_mounted; then
		mount -o bind "$SLEEP_DIR" "$SLEEP_FROM" 2>> "$LOG" || { log "sleep pictures: could not be put in place"; return 1; }
		changed=1
	fi
	[ -n "$changed" ] || return 0
	# Have the Kindle look at the folder again.
	lipc-set-prop com.lab126.blanket unload screensaver 2>/dev/null
	lipc-set-prop com.lab126.blanket load screensaver 2>/dev/null
	log "sleep pictures: $kind, $many"
}
# The choice in the settings: drawings, or art, for the works that were saved.
sleep_choice() { [ "$(cat "$HOME_DIR/sleep.txt" 2>/dev/null)" = "art" ] && echo art || echo drawings; }
# Up to eight saved works: the newest, and others that move on every day.
sleep_works() {
	[ -s "$SAVED/list.txt" ] || return 0
	sed -n 's/^{"id":"\([a-z0-9]*\)","kind":"work".*/\1/p' "$SAVED/list.txt" | awk -v day=$(($(date +%s) / 86400)) '
		{ id[NR] = $1 }
		END { if (NR) print id[NR]; for (i = 0; i < NR - 1 && i < 7; i++) print id[(NR > 8 ? (day + i) % (NR - 1) : i) + 1] }'
}
# kindle/picture (docs/kindle.md) makes the sleep picture. It runs from a copy, like the helper.
PICTURE=/var/local/daily-picture
make_sleep_picture() {
	cmp -s "$HOME_DIR/picture" "$PICTURE" || { cp "$HOME_DIR/picture" "$PICTURE.new" && mv "$PICTURE.new" "$PICTURE"; } 2>/dev/null || { log "picture program: missing"; return 1; }
	chmod 755 "$PICTURE"
	if "$PICTURE" "$SAVED/$1-w.jpg" "/mnt/us/daily/saved/$1.part" 2>> "$LOG"; then
		mv "$SAVED/$1.part" "$SAVED/$1.png"
	else
		log "could not make a sleep picture of $1"
		rm -f "/mnt/us/daily/saved/$1.part"
	fi
}
# Set them again after a change, one at a time, and never while one is showing.
change_sleep() {
	waited=0
	[ -d /tmp/daily.sleep-lock ] && [ $(($(date +%s) - $(date -r /tmp/daily.sleep-lock +%s))) -gt 600 ] && rmdir /tmp/daily.sleep-lock
	while ! mkdir /tmp/daily.sleep-lock 2>/dev/null; do
		sleep 1
		waited=$((waited + 1))
		[ $waited -lt 120 ] || return 1
	done
	case "$(lipc-get-prop com.lab126.powerd state 2>/dev/null)" in *creen*aver*) ;; *) set_sleep ;; esac
	rmdir /tmp/daily.sleep-lock
}

# Pieces of Inspo saved with the heart. They live on the big partition: list.txt has a line of JSON for each, oldest first,
# ID.js holds the piece itself, ID-w.jpg the picture of a work, and ID-0.jpg and so on the photos in an article.
# The page finds them in its own folder under names that start with "saved". Never publish them.
SAVED="$HOME_DIR/saved"
place_saved() {
	[ -d "$HOME_DIR" ] || return 0
	mkdir -p "$SAVED" "$TARGET"
	for old in "$TARGET"/saved-*; do
		name="${old##*/saved-}"
		[ -s "$SAVED/$name" ] || rm -f "/var/local/mesquite/daily/saved-$name"
	done
	for one in "$SAVED"/*.js "$SAVED"/*.jpg; do
		[ -s "$one" ] || continue
		place="$TARGET/saved-${one##*/}"
		[ -s "$place" ] && continue
		case "$one" in *.jpg) [ "$(df -k /var/local | tail -n 1 | awk '{ print $(NF - 2) }')" -gt 11000 ] || { ln -sf "$one" "$place"; continue; } ;; esac
		cp "$one" "$place.new" && mv "$place.new" "$place"
	done
	{
		printf 'if(window.gotSaved){gotSaved(['
		[ -s "$SAVED/list.txt" ] && grep '^{.*}$' "$SAVED/list.txt" | awk '{ printf "%s%s", (NR > 1 ? "," : ""), $0 }'
		printf '],%s)}\n' "$([ -s "$PHONE" ] && echo true || echo false)"
	} > "$TARGET/saved.new" && mv "$TARGET/saved.new" "$TARGET/saved.js"
}
# The channel at ntfy.sh that brings links to the owner's phone. Whoever knows its name can read along, so it is made here,
# hard to guess, and stays on this Kindle: never in the log, the repository or a command's arguments.
PHONE="$HOME_DIR/phone.txt"
phone_channel() {
	[ -s "$PHONE" ] || head -c 400 /dev/urandom | tr -dc 'a-hjkmnp-z2-9' | cut -c1-16 | sed 's/\(....\)\(....\)\(....\)\(....\)/kindle-\1-\2-\3-\4/' > "$PHONE"
	head -n 1 "$PHONE" | tr -cd 'a-z0-9-'
}
online() { [ "$(lipc-get-prop com.lab126.wifid cmState 2>/dev/null)" = "CONNECTED" ]; }

# Put the saved pages where the app reads them, and tell the Kindle about the app.
install_app() {
	mkdir -p "$TARGET"
	if ! cmp -s "$HOME_DIR/site/stamp.js" "$TARGET/stamp.js"; then
		rm -f /var/tmp/daily.etag # these may not be the pages that were downloaded last
		cp "$HOME_DIR"/site/* "$TARGET/" 2>/dev/null || log "saved pages could not all be copied"
	fi
	[ -s "$PRIVATE_DIR/mine.js" ] && cp "$PRIVATE_DIR/mine.js" "$TARGET/mine.js"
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

# Stories that must not be on the public site come straight from their feeds to this Kindle.
# $1 lists them, one "kind|name|count|address" a line. static/private.js reads the result, mine.js.
PRIVATE_DIR="$HOME_DIR/private"
PRIVATE_FRESH_FOR=10800
js_text() { # Make a feed safe inside a JavaScript string, and leave out attributes, which are most of its size. $1: stories wanted, $2 and $3: see with_photos.
	tr '\n\r\t' '   ' | tr -d '\000-\010\013\014\016-\037' | sed -e 's/<\/item>/&\n/g' -e 's/<\/entry>/&\n/g' | head -n $(($1 + 3)) |
		with_photos "$2" "$3" $(($1 + 1)) | sed -e 's/<\([a-zA-Z][a-zA-Z0-9]*\) [^<>]*>/<\1>/g' | js_escape
}
# Photos inside a story become <photo>file original-name</photo>, and the addresses go to $2 as "file|address" lines, for inner_photos.
# $1 lists where pictures may come from, one start of an address a line, and after a "!" words that no address may have. Anything else (ads, banners, logos, counters) is left out,
# and without that list there are no photos. A line of input is a story; only the first $3 lines get photos, four each.
with_photos() {
	[ -s "$1" ] || { : > "$2"; cat; return; }
	: > "$2"
	LC_ALL=C awk -v hosts="$1" -v list="$2" -v most="$3" '
		BEGIN {
			while ((getline line < hosts) > 0) {
				if (line ~ /^https:\/\/[^\/]+\//) allowed[++many] = line
				else if (line ~ /^!./) unwanted[++others] = substr(line, 2)
			}
			for (i = 1; i < 256; i++) code[sprintf("%c", i)] = i
		}
		function value(tag, name) {
			if (!match(tag, "[ ]" name "=\"[^\"]*\"")) return ""
			tag = substr(tag, RSTART + length(name) + 3, RLENGTH - length(name) - 4)
			gsub(/&#0?38;|&amp;/, "\\&", tag)
			return tag
		}
		function fits(address,   i) {
			for (i = 1; i <= others; i++) if (index(address, unwanted[i])) return 0
			for (i = 1; i <= many; i++) if (index(address, allowed[i]) == 1) return 1
			return 0
		}
		function photo(tag,   address, set, one, wide, best, name, a, b, i, c, low) {
			address = value(tag, "src")
			wide = value(tag, "width") + 0
			if (!fits(address) || address ~ /[|"\\<>]/ || (wide && wide < 250)) return ""
			low = tolower(address " " value(tag, "class"))
			if (low ~ /[-_\/ ](ads?|adverts?|advertisement|banner|logo|icon|avatar|badge|button|promo|sponsor|sponsored|pixel|cover)([-_.\/ 0-9]|$)/) return ""
			# Of the sizes on offer, the smallest that fills the screen.
			set = value(tag, "srcset")
			best = 0
			while (match(set, /https:[^ ]* [0-9]+w/)) {
				one = substr(set, RSTART, RLENGTH - 1)
				set = substr(set, RSTART + RLENGTH)
				wide = one; sub(/^.* /, "", wide); wide += 0
				sub(/ [0-9]+$/, "", one)
				if (wide >= 700 && (!best || wide < best) && fits(one)) { best = wide; address = one }
			}
			if (!best && address !~ /\?/) {
				if (address ~ /^https:\/\/(grist|kffhealthnews|stateline)\.org\//) address = address "?w=1024&quality=75"
				if (address ~ /^https:\/\/i[0-9]\.wp\.com\//) address = address "?w=760"
			}
			a = 7; b = 11
			for (i = 1; i <= length(address); i++) { c = code[substr(address, i, 1)]; a = (a * 31 + c) % 16777213; b = (b * 37 + c) % 16777199 }
			name = address; sub(/\?.*$/, "", name); gsub(/%2F/, "/", name); sub(/^.*\//, "", name); sub(/\.[a-zA-Z]+$/, "", name)
			sub(/-[0-9]+x[0-9]+(-[0-9])?$/, "", name); gsub(/[^A-Za-z0-9_-]/, "", name)
			one = sprintf("photo-i%06x%06x.jpg", a, b)
			print one "|" address > list
			return "<photo>" one " " substr(name, 1, 80) "</photo>"
		}
		{
			out = ""; left = $0; found = 0
			while (NR <= most && found < 4 && match(left, /<img [^<>]*>/)) {
				tag = substr(left, RSTART, RLENGTH)
				out = out substr(left, 1, RSTART - 1)
				left = substr(left, RSTART + RLENGTH)
				tag = photo(tag)
				if (tag != "" && !index(out, tag)) { out = out tag; found++ }
			}
			print out left
		}'
}

# The same for a news feed, of which the page needs no article text, only headlines, summaries and pictures.
# Picture addresses become <photo>address</photo>. Of the article, the first picture stays, with its caption for the credit.
news_text() {
	tr '\n\r\t' '   ' | tr -d '\000-\010\013\014\016-\037' | sed -e 's/<\/item>/&\n/g' -e 's/<\/entry>/&\n/g' | head -n $(($1 + 3)) |
		awk '
		function picture(text,   tag, from, end) {
			if (index(text, "&lt;img ")) { # this feed escapes its markup
				gsub(/&amp;/, "\\&", text); gsub(/&lt;/, "<", text); gsub(/&gt;/, ">", text); gsub(/&quot;/, "\"", text)
			}
			while (match(text, /<img [^<>]*>/)) {
				tag = substr(text, RSTART, RLENGTH); text = substr(text, RSTART + RLENGTH)
				if (!match(tag, / src="https:[^"]*"/)) continue
				tag = "<photo>" substr(tag, RSTART + 6, RLENGTH - 7) "</photo>"
				from = substr(text, 1, 1500); end = index(from, "</figcaption>")
				return end && !index(substr(from, 1, end), "<img ") ? tag substr(from, 1, end + 12) : tag
			}
			return ""
		}
		{
			if (i = index($0, "<content")) { # the whole article, up to its last closing tag
				rest = substr($0, i); end = 0
				while (j = index(substr(rest, end + 1), "</content")) end += j
				if (end) $0 = substr($0, 1, i - 1) picture(substr(rest, 1, end - 1)) substr(rest, end + index(substr(rest, end), ">"))
			}
			print
		}' | sed -e 's/<\(media:content\|media:thumbnail\|enclosure\|img\) \([^<>]* \)*\(url\|src\)="\(https:[^"<>]*\)"[^<>]*>/<photo>\4<\/photo>/g' \
		-e 's/<\([a-zA-Z][a-zA-Z0-9]*\) [^<>]*>/<\1>/g' | js_escape
}
js_escape() {
	tr -d '\000-\010\013\014\016-\037' | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' \
		-e "s/$(printf '\342\200\250')/ /g" -e "s/$(printf '\342\200\251')/ /g" | tr -d '\n'
}
# The full text of the chosen news stories. $1 lists them: "name|address|text before the story|text after it".
# Each is fetched once and kept while it is listed.
fetch_pages() {
	mkdir -p "$PRIVATE_DIR/pages"
	kept=" "
	hosts="$2"
	slot='{guardian-key}' # in a variable, because old shells can stumble over a brace inside ${}
	while IFS='|' read -r name address begin end; do
		case "$address" in https://*) ;; *) continue ;; esac
		[ -n "$begin" ] && [ -n "$end" ] || continue
		file="$(printf '%s' "$name" | tr -c 'A-Za-z0-9' '_' | tail -c 100).js"
		saved="$PRIVATE_DIR/pages/$file"
		kept="$kept$file "
		real="$address"
		case "$address" in *"$slot"*)
			# The key lives only on this Kindle, and is only ever sent to The Guardian. Its articles are not kept for longer than a day.
			key=$(cat "$HOME_DIR/guardian-key.txt" 2>/dev/null | tr -cd 'A-Za-z0-9-')
			case "$address" in "https://content.guardianapis.com/"*) ;; *) continue ;; esac
			[ -n "$key" ] || { log "no Guardian key, skipping $name"; rm -f "$PRIVATE_DIR/pages/$file"; continue; }
			real="${address%%$slot*}$key${address#*$slot}"
			[ -f "$saved" ] && [ $(($(date +%s) - $(date -r "$saved" +%s))) -ge 86400 ] && rm -f "$PRIVATE_DIR/pages/$file"
		;; esac
		if [ ! -s "$saved" ] || { [ -s "$hosts" ] && [ ! -f "${saved%.js}.list" ]; }; then # the list is missing if it was saved before photos were
			if curl -fsSL -m 25 --max-filesize 4000000 -o /tmp/daily.feed "$real" 2>> "$LOG"; then
				tr '\n\r\t' '   ' < /tmp/daily.feed | BEGIN="$begin" END="$end" awk '{
					i = index($0, ENVIRON["BEGIN"]); if (!i) exit
					s = substr($0, i + length(ENVIRON["BEGIN"]))
					j = index(s, ENVIRON["END"]); if (!j) exit
					print substr(s, 1, j - 1) }' > /tmp/daily.part
				if [ -s /tmp/daily.part ]; then
					{
						printf 'gotPage("%s","' "$(printf '%s' "$name" | tr -d '"\\')"
						with_photos "$hosts" "${saved%.js}.list" 1 < /tmp/daily.part | js_escape
						printf '");\n'
					} > /tmp/daily.one && cp /tmp/daily.one "$saved" && log "fetched story $name"
				else
					log "no story found in $address"
				fi
			else
				log "could not fetch story $address"
			fi
			sleep 1 # be polite: several stories can come from one site
		fi
		[ -s "$saved" ] && cat "$saved" >> /tmp/daily.mine
		[ -s "${saved%.js}.list" ] && cat "${saved%.js}.list" >> /tmp/daily.inner
	done < "$1"
	for saved in "$PRIVATE_DIR"/pages/*.js; do
		name="${saved##*/}"
		case "$kept" in *" $name "*) ;; *) rm -f "$PRIVATE_DIR/pages/$name" "$PRIVATE_DIR/pages/${name%.js}.list" ;; esac
	done
	rm -f /tmp/daily.part
}
# Photos for the front page. $1 lists them, one "file|address" a line. Each is fetched once and kept while it is listed.
fetch_photos() {
	kept=" "
	while IFS='|' read -r file address; do
		case "$file" in photo-*.jpg | photo-*.png) ;; *) continue ;; esac
		case "$file" in *[!a-z0-9.-]*) continue ;; esac
		case "$address" in https://*) ;; *) continue ;; esac
		kept="$kept$file "
		get_photo "$file" "$address" || break
		[ -s "$TARGET/$file" ] && printf 'gotPhoto("%s");\n' "$file" >> /tmp/daily.mine
	done < "$1"
	for saved in "$TARGET"/photo-*; do
		case "$saved" in */photo-i*) continue ;; esac # those of inner_photos
		case "$kept" in *" ${saved##*/} "*) ;; *) drop_photo "${saved##*/}" ;; esac
	done
}
drop_photo() { rm -f "$TARGET/$1" "$HOME_DIR/photos/$1"; }
get_photo() { # $1: file, $2: address. Fails only when there is no room left.
	[ -s "$TARGET/$1" ] && return 0
	# The page's folder is on a small partition. When that gets full, the file goes to the big one and the page gets a link to it.
	place="$TARGET"
	if [ "$(df -k /var/local | tail -n 1 | awk '{ print $(NF - 2) }')" -le 11000 ]; then
		place="$HOME_DIR/photos"
		[ -d "$HOME_DIR" ] && mkdir -p "$place" && [ "$(df -k "$HOME_DIR" | tail -n 1 | awk '{ print $(NF - 2) }')" -gt 100000 ] || { log "no room for photos"; return 1; }
	fi
	rm -f "/tmp/$1"
	code=$(curl -fsSL -m 25 --max-filesize 1500000 -H "Accept: image/jpeg,image/png;q=0.9" -w '%{http_code}' -o "/tmp/$1" "$2" 2>> "$LOG")
	why=$?
	if [ $why -eq 0 ] && [ "$(wc -c < "/tmp/$1")" -le 1500000 ] && real_photo "/tmp/$1"; then
		rm -f "$TARGET/$1"
		cp "/tmp/$1" "$place/$1.new" && mv "$place/$1.new" "$place/$1"
		[ "$place" = "$TARGET" ] || ln -s "$place/$1" "$TARGET/$1"
	else
		log "no usable photo at $2 ($why $code $(head -c 12 "/tmp/$1" 2>/dev/null | tr -cd 'A-Za-z0-9'))"
		# Refused, gone, too big (63) or no photo at all: don't ask again at every update. Anything else may pass.
		case "$why $code" in 0\ * | 63\ * | 22\ 40[0-6] | 22\ 41[0-5]) echo "$1" >> "$PRIVATE_DIR/unusable.txt" ;; esac
	fi
	rm -f "/tmp/$1"
	return 0
}
# Pictures of art and design works, which the page asks for a few swipes ahead (works in serve.sh), in that order.
# A newer list takes over at once, and pictures it doesn't name are deleted.
WORKS="$PRIVATE_DIR/works.txt"
work_photos() {
	[ -d /tmp/daily.works-lock ] && [ $(($(date +%s) - $(date -r /tmp/daily.works-lock +%s))) -gt 1800 ] && rmdir /tmp/daily.works-lock
	mkdir /tmp/daily.works-lock 2>/dev/null || return 0 # the one at work sees the new list
	again=1
	while [ -n "$again" ]; do
		again=""
		cp "$WORKS" /tmp/daily.works-now
		for saved in "$TARGET"/work-*.jpg; do
			grep -q "^${saved##*/}|" /tmp/daily.works-now || drop_photo "${saved##*/}"
		done
		while IFS='|' read -r file address; do
			cmp -s "$WORKS" /tmp/daily.works-now || { again=1; break; }
			grep -q "^$file\$" "$PRIVATE_DIR/unusable.txt" 2>/dev/null && continue
			get_photo "$file" "$address" || break
		done < /tmp/daily.works-now
		cmp -s "$WORKS" /tmp/daily.works-now || again=1
	done
	rm -f /tmp/daily.works-now
	rmdir /tmp/daily.works-lock
}
# The photos inside the stories. They come last and in the background, so the text never waits for them.
inner_photos() {
	list="$PRIVATE_DIR/inner.txt"
	[ -d /tmp/daily.inner-lock ] && [ $(($(date +%s) - $(date -r /tmp/daily.inner-lock +%s))) -gt 1800 ] && rmdir /tmp/daily.inner-lock
	mkdir /tmp/daily.inner-lock 2>/dev/null || return 0 # the one at work looks at the list again when it is done
	while [ -f "$list" ]; do
		cp "$list" /tmp/daily.inner-now
		kept=" "
		while IFS='|' read -r file address; do
			case "$file" in photo-i*[!a-z0-9.-]*) continue ;; photo-i*.jpg) ;; *) continue ;; esac
			case "$address" in https://*) ;; *) continue ;; esac
			kept="$kept$file "
			grep -q "^$file\$" "$PRIVATE_DIR/unusable.txt" 2>/dev/null && continue
			get_photo "$file" "$address" || break
		done < /tmp/daily.inner-now
		cmp -s "$list" /tmp/daily.inner-now && break
	done
	for saved in "$TARGET"/photo-i*; do
		case "$kept" in *" ${saved##*/} "*) ;; *) drop_photo "${saved##*/}" ;; esac
	done
	[ "$(wc -l < "$PRIVATE_DIR/unusable.txt" 2>/dev/null || echo 0)" -gt 200 ] && : > "$PRIVATE_DIR/unusable.txt"
	log "photos in stories: $(ls "$TARGET" | grep -c '^photo-i'), art: $(ls "$TARGET" | grep -c '^work-'), on the big partition: $(ls "$HOME_DIR/photos" 2>/dev/null | grep -c .), $(df -k /var/local | tail -n 1 | awk '{ print $(NF - 2) }') KB free"
	rm -f /tmp/daily.inner-now
	rmdir /tmp/daily.inner-lock
}
real_photo() { # a JPEG or PNG by its first bytes, whatever its name says
	printf '\377\330\377' > /tmp/daily.jpeg-start
	printf '\211PNG\r\n\032\n' > /tmp/daily.png-start
	head -c 3 "$1" | cmp -s - /tmp/daily.jpeg-start || head -c 8 "$1" | cmp -s - /tmp/daily.png-start
}
# $1: feeds, $2: stories, $3: photos, $4: where photos inside stories may come from. Once the page has chosen its own front page (pick in serve.sh), that replaces the last two.
# News feeds go to feeds.js, for the page to choose from. fresh.js tells it when they hold other stories.
NEWS_FRESH_FOR=600
PICKED="$PRIVATE_DIR/picked"
fetch_private() {
	mkdir -p "$PRIVATE_DIR"
	: > /tmp/daily.mine
	: > /tmp/daily.feeds
	: > /tmp/daily.inner
	hosts="$4"
	pages="$2"
	photos="$3"
	if [ -s "$PICKED/choice.js" ]; then
		cat "$PICKED/choice.js" >> /tmp/daily.mine
		pages="$PICKED/pages.txt"
		photos="$PICKED/photos.txt"
	fi
	while IFS='|' read -r kind name count address; do
		case "$kind" in news | reads) ;; *) continue ;; esac
		case "$count" in '' | *[!0-9]*) continue ;; esac
		case "$address" in https://*) ;; *) continue ;; esac
		saved="$PRIVATE_DIR/$(echo "$address" | tr -c 'A-Za-z0-9\n' '_').js"
		into=/tmp/daily.mine
		old=$PRIVATE_FRESH_FOR
		[ "$kind" = "news" ] && { saved="${saved%.js}.news.js"; into=/tmp/daily.feeds; old=$NEWS_FRESH_FOR; }
		age=$old
		[ -s "$saved" ] && age=$(($(date +%s) - $(date -r "$saved" +%s)))
		[ "$kind" = "reads" ] && [ -s "$hosts" ] && [ ! -f "${saved%.js}.list" ] && age=$old # saved before photos were
		if [ $age -ge $old ] || [ $age -lt 0 ]; then
			if curl -fsSL -m 25 --max-filesize 4000000 -o /tmp/daily.feed "$address" 2>> "$LOG" && grep -q -e '<item' -e '<entry' /tmp/daily.feed; then
				{
					printf 'gotFeed("%s","%s",%s,"' "$kind" "$(printf '%s' "$name" | tr -d '"\\')" "$count"
					if [ "$kind" = "news" ]; then
						news_text "$count" < /tmp/daily.feed
						printf '","%s");\n' "$(printf '%s' "$address" | tr -d '"\\')"
					else
						js_text "$count" "$hosts" "${saved%.js}.list" < /tmp/daily.feed
						printf '");\n'
					fi
				} > /tmp/daily.one && cp /tmp/daily.one "$saved" && { [ "$kind" = "news" ] || log "fetched $name"; }
			else
				log "could not fetch $name, keeping what was saved"
			fi
		fi
		[ -s "$saved" ] && cat "$saved" >> $into
		[ "$kind" = "reads" ] && [ -s "${saved%.js}.list" ] && cat "${saved%.js}.list" >> /tmp/daily.inner
	done < "$1"
	[ -f "$pages" ] && fetch_pages "$pages" "$hosts"
	[ -f "$photos" ] && fetch_photos "$photos"
	if [ -s /tmp/daily.feeds ]; then
		cp /tmp/daily.feeds "$TARGET/feeds.new" && mv "$TARGET/feeds.new" "$TARGET/feeds.js"
		# Feeds say when they were made, so only the addresses of their stories count.
		echo "if(window.gotFresh){gotFresh(\"$(tr '<' '\n' < /tmp/daily.feeds | grep -e '^link>h' -e '^id>' -e '^guid>' | sort -u | md5sum | cut -c1-32)\")}" > "$TARGET/fresh.new" &&
			mv "$TARGET/fresh.new" "$TARGET/fresh.js"
	fi
	cp /tmp/daily.inner "$PRIVATE_DIR/inner.txt"
	cp /tmp/daily.mine "$PRIVATE_DIR/mine.js"
	cp /tmp/daily.mine "$TARGET/mine.js"
	rm -f /tmp/daily.inner /tmp/daily.feed /tmp/daily.feeds /tmp/daily.one /tmp/daily.mine
}

# What the page has now, to see whether an update brought anything.
edition() { cat "$TARGET/stamp.js" "$TARGET/fresh.js" 2>/dev/null; }
RESULT=/var/tmp/daily.result # new, same or failed, for the page's refresh button

# Fetch new stories without getting in the way. The open page notices stamp.js and reloads itself.
update() {
	last=$(cat /var/tmp/daily.updated 2>/dev/null)
	now=$(date +%s)
	[ "$1" != "now" ] && [ $((now - ${last:-0})) -ge 0 ] && [ $((now - ${last:-0})) -lt $FRESH_FOR ] && return 0
	# One update at a time; a lock older than ten minutes was left behind.
	[ -d /tmp/daily.lock ] && [ $((now - $(date -r /tmp/daily.lock +%s))) -gt 600 ] && rmdir /tmp/daily.lock
	mkdir /tmp/daily.lock 2>/dev/null || return 0
	before_update=$(edition)
	result=failed
	waited=0
	while ! online && [ $waited -lt $WIFI_WAIT ]; do sleep 2; waited=$((waited + 2)); done
	if ! online; then
		log "no Wi-Fi, keeping saved pages"
	else
		new=/tmp/daily.new
		rm -rf "$new"
		mkdir -p "$new"
		etag=$(cat /var/tmp/daily.etag 2>/dev/null)
		[ -s "$TARGET/index.html" ] && [ -s "$TARGET/private.txt" ] || etag=""
		rm -f /tmp/daily.tar.gz
		# The site is big, so download it only when it has changed.
		code=$(curl -fsSL -m 150 -H "If-None-Match: ${etag:-none}" -D /tmp/daily.head -w '%{http_code}' -o /tmp/daily.tar.gz "$URL" 2>> "$LOG") || code=failed
		if [ "$code" = "304" ]; then
			fetch_private "$TARGET/private.txt" "$TARGET/pages.txt" "$TARGET/photos.txt" "$TARGET/hosts.txt"
			date +%s > /var/tmp/daily.updated
			[ "$(sleep_choice)" = "art" ] && change_sleep # they take turns by the day
			log "updated, the site itself is unchanged"
			[ "$(edition)" = "$before_update" ] && result=same || result=new
		elif [ "$code" != "failed" ] &&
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
			[ -f "$new/private.txt" ] && fetch_private "$new/private.txt" "$new/pages.txt" "$new/photos.txt" "$new/hosts.txt"
			cp "$new"/* "$TARGET/" && cp /tmp/daily.stamp "$TARGET/stamp.js" # last, so the rest is ready
			date +%s > /var/tmp/daily.updated
			change_sleep
			sed -n 's/^[Ee][Tt][Aa][Gg]: *//p' /tmp/daily.head | tail -n 1 | tr -d '\r\n' > /var/tmp/daily.etag
			log "updated"
			[ "$(edition)" = "$before_update" ] && result=same || result=new
		else
			log "download failed, keeping saved pages"
		fi
		rm -rf "$new" /tmp/daily.tar.gz /tmp/daily.stamp /tmp/daily.head
	fi
	echo $result > $RESULT
	rmdir /tmp/daily.lock
	[ $result = failed ] || inner_photos
}

# Make the page open at start-up and on waking, unless daily/DISABLED exists. Safe to run every time.
# This is the only thing that touches the system partition: it adds or removes one file.
CONF=/etc/upstart/daily-page.conf
set_startup() {
	if [ -e "$HOME_DIR/DISABLED" ]; then
		pkill -f "$HELPER" 2>/dev/null
		rm -f /var/local/mesquite/daily/key.js # so the page doesn't offer what can't work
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
		cmp -s "$HOME_DIR/watch.sh" /var/tmp/daily-watch.sh && cmp -s "$HOME_DIR/lib.sh" /var/tmp/daily-lib.sh &&
		cmp -s "$HOME_DIR/serve.sh" /var/tmp/daily-serve.sh && cmp -s "$HOME_DIR/helper" "$HELPER"; then
		return 0
	fi
	initctl stop daily-page > /dev/null 2>&1
	initctl start daily-page > /dev/null 2>&1
	log "startup: $(initctl status daily-page 2>&1)"
}
