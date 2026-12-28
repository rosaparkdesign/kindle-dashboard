/* Hides the Kindle's status bar and toolbar for one app.
 *
 * The Kindle's window manager reads its instructions from each window's title, for example
 *   L:A_N:application_PC:TS_ID:com.dailypage.kindle
 * where PC lists the bars to show (T: top bar, S: search bar) and PC:N means none. This finds the
 * app's window and keeps PC:N in its title, because the app puts PC:TS back when it opens a page.
 * It changes nothing else, and ends when the window is gone.
 *
 * Usage: fullscreen APP_ID [X11_SOCKET]. The method comes from github.com/crizmo/KPomo issue 3.
 */
#include <errno.h>
#include <poll.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <time.h>
#include <unistd.h>

enum { WM_NAME = 39, STRING = 31, PROPERTY_CHANGE = 1 << 22, STRUCTURE = 1 << 17, WAIT_SECONDS = 90 };

static int x11;
static uint16_t sequence;
static uint32_t root, net_wm_name, utf8;
static union { uint32_t words[16384]; uint8_t bytes[65536]; } reply;

static int send_all(const void *data, size_t size) {
	const char *p = data;
	while (size) {
		ssize_t n = write(x11, p, size);
		if (n <= 0) { if (n < 0 && errno == EINTR) continue; return -1; }
		p += n; size -= n;
	}
	return 0;
}

static int read_all(void *data, size_t size) {
	char *p = data;
	while (size) {
		ssize_t n = read(x11, p, size);
		if (n <= 0) { if (n < 0 && errno == EINTR) continue; return -1; }
		p += n; size -= n;
	}
	return 0;
}

static int request(void *data, size_t size) { sequence++; return send_all(data, size); }

/* Read the rest of a reply whose first 32 bytes are in place. Returns -1 if it can't be used. */
static int read_rest(void) {
	size_t extra = (size_t)reply.words[1] * 4;
	if (extra <= sizeof reply - 33) return read_all(reply.bytes + 32, extra);
	while (extra) {
		char skip[4096];
		size_t n = extra < sizeof skip ? extra : sizeof skip;
		if (read_all(skip, n)) return -1;
		extra -= n;
	}
	return -1;
}

/* Wait for the reply to the last request. 1: reply, 0: X error (such as a closed window), -1: connection lost. */
static int get_reply(void) {
	for (;;) {
		if (read_all(reply.bytes, 32)) return -1;
		uint16_t about = reply.bytes[2] | reply.bytes[3] << 8;
		if (reply.bytes[0] == 1) return read_rest() ? -1 : 1;
		if (reply.bytes[0] == 0 && about == sequence) return 0;
		/* anything else is an event or an old error; the caller checks the title again anyway */
	}
}

static int connect_x11(const char *path) {
	struct sockaddr_un address = { .sun_family = AF_UNIX };
	uint16_t hello[6] = { 'l', 11, 0, 0, 0, 0 };
	if (strlen(path) >= sizeof address.sun_path) return -1;
	strcpy(address.sun_path, path);
	x11 = socket(AF_UNIX, SOCK_STREAM, 0);
	if (x11 < 0 || connect(x11, (struct sockaddr *)&address, sizeof address)) return -1;
	if (send_all(hello, sizeof hello) || read_all(reply.bytes, 8) || reply.bytes[0] != 1) return -1;
	size_t rest = (reply.bytes[6] | reply.bytes[7] << 8) * 4u;
	if (rest > sizeof reply - 8 || read_all(reply.bytes + 8, rest)) return -1;
	unsigned vendor = reply.bytes[24] | reply.bytes[25] << 8, formats = reply.bytes[29];
	size_t screen = 40 + ((vendor + 3) & ~3u) + formats * 8;
	if (screen + 4 > sizeof reply) return -1;
	memcpy(&root, reply.bytes + screen, 4);
	return 0;
}

static uint32_t atom(const char *name) {
	uint32_t message[16] = { 0 };
	uint16_t length = strlen(name), size = 2 + (length + 3) / 4;
	message[0] = 16 | (uint32_t)size << 16;
	message[1] = length;
	memcpy(message + 2, name, length);
	return request(message, size * 4u) || get_reply() != 1 ? 0 : reply.words[2];
}

/* Fetch a window's title. Returns its length, 0 if there is none, -1 if the connection is lost. */
static int get_title(uint32_t window, uint32_t property, char *title, size_t room, uint32_t *type) {
	uint32_t message[6] = { 20 | 6 << 16, window, property, 0, 0, 256 };
	if (!property) return 0;
	if (request(message, sizeof message)) return -1;
	int got = get_reply();
	if (got != 1) return got;
	uint32_t length = reply.words[4];
	*type = reply.words[2];
	if (reply.bytes[1] != 8 || !length || length >= room) return 0;
	memcpy(title, reply.bytes + 32, length);
	title[length] = 0;
	return length;
}

static int set_title(uint32_t window, uint32_t property, uint32_t type, const char *title) {
	uint32_t message[6 + 256] = { 0 };
	uint32_t length = strlen(title), size = 6 + (length + 3) / 4;
	message[0] = 18 | size << 16;
	message[1] = window;
	message[2] = property;
	message[3] = type;
	message[4] = 8;
	message[5] = length;
	memcpy(message + 6, title, length);
	return request(message, size * 4);
}

/* Make sure one title property says PC:N. Returns 1 if changed, 0 if fine or absent, -1 if lost. */
static int fix(uint32_t window, uint32_t property) {
	char title[1024], wanted[1100];
	uint32_t type = STRING;
	int length = get_title(window, property, title, sizeof title - 8, &type);
	if (length <= 0) return length;
	char *flag = strstr(title, "_PC:");
	if (!flag) return 0;
	char *end = strchr(flag + 1, '_');
	if (!end) end = flag + strlen(flag);
	if (end - flag == 5 && flag[4] == 'N') return 0;
	snprintf(wanted, sizeof wanted, "%.*s_PC:N%s", (int)(flag - title), title, end);
	if (strlen(wanted) > 1000) return 0;
	printf("%s -> %s\n", title, wanted);
	fflush(stdout);
	return set_title(window, property, type, wanted) ? -1 : 1;
}

/* Search the window tree for the app's title. */
static uint32_t find(uint32_t window, const char *id, int depth) {
	char title[1024];
	uint32_t type, children[128], message[2] = { 15 | 2 << 16, window };
	if (get_title(window, WM_NAME, title, sizeof title, &type) > 0) {
		char *at = strstr(title, id);
		if (at && (at[strlen(id)] == 0 || at[strlen(id)] == '_')) return window;
	}
	if (depth > 6 || request(message, sizeof message) || get_reply() != 1) return 0;
	unsigned count = reply.bytes[16] | reply.bytes[17] << 8;
	if (count > 128) count = 128;
	memcpy(children, reply.bytes + 32, count * 4);
	for (unsigned i = 0; i < count; i++) {
		uint32_t found = find(children[i], id, depth + 1);
		if (found) return found;
	}
	return 0;
}

static int alive(uint32_t window) {
	uint32_t message[2] = { 14 | 2 << 16, window }; /* GetGeometry */
	return !request(message, sizeof message) && get_reply() == 1;
}

int main(int count, char **args) {
	char id[128];
	uint32_t window = 0;
	time_t start = time(0);
	if (count < 2 || strlen(args[1]) > 100) return 2;
	snprintf(id, sizeof id, "_ID:%s", args[1]);
	if (connect_x11(count > 2 ? args[2] : "/tmp/.X11-unix/X0")) { puts("cannot reach the display"); return 1; }
	net_wm_name = atom("_NET_WM_NAME");
	utf8 = atom("UTF8_STRING");
	while (!(window = find(root, id, 0))) {
		if (time(0) - start > WAIT_SECONDS || time(0) < start) { puts("the app's window did not appear"); return 1; }
		usleep(100000);
	}
	/* Ask to hear about title changes and closing, then look at the title now and after every change. */
	uint32_t watch[4] = { 2 | 4 << 16, window, 1 << 11, PROPERTY_CHANGE | STRUCTURE };
	if (request(watch, sizeof watch)) return 1;
	while (alive(window)) {
		if (fix(window, WM_NAME) < 0 || fix(window, net_wm_name) < 0) break;
		struct pollfd wait = { x11, POLLIN, 0 };
		int ready = poll(&wait, 1, 10000);
		if (ready < 0 && errno != EINTR) break;
		if (ready > 0) {
			char drop[4096]; /* events only: every reply was read above */
			if (read(x11, drop, sizeof drop) <= 0) break;
		}
	}
	puts("the app's window is gone");
	return 0;
}
