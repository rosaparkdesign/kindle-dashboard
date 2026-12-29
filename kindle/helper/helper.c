/* Lets the page ask the Kindle for things. It listens on 127.0.0.1 only, so nothing outside the Kindle can reach it.
   Usage: DAILY_KEY=secret helper PORT SCRIPT
   A request is a POST whose body is lines: the key, a command, then its arguments. The command goes to SCRIPT as $1 and the
   arguments go to its input, so that a password never shows in a list of programs. What SCRIPT prints is the answer. */
#include <arpa/inet.h>
#include <ctype.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>

#define MOST 61440 /* less than a pipe holds */

static void answer(int to, const char *status) {
	char head[256];
	int n = snprintf(head, sizeof head, "HTTP/1.0 %s\r\nAccess-Control-Allow-Origin: *\r\nContent-Type: text/plain; charset=utf-8\r\n"
		"Cache-Control: no-store\r\nConnection: close\r\n\r\n", status);
	if (write(to, head, n) < 0) _exit(1);
}

/* The key is compared in full, so timing tells nothing. */
static int same(const char *a, const char *b) {
	size_t i, n = strlen(b);
	unsigned char odd = strlen(a) != n;
	for (i = 0; !odd && i < n; i++) odd |= a[i] ^ b[i];
	return !odd;
}

static void serve(int from, const char *key, const char *script) {
	static char in[MOST + 1];
	struct timeval limit = { 5, 0 };
	char *body = NULL, *command, *args, *p;
	size_t got = 0, length = 0;
	ssize_t n;
	int pipes[2];
	setsockopt(from, SOL_SOCKET, SO_RCVTIMEO, &limit, sizeof limit);
	while (got < MOST && (!body || got - (body - in) < length)) {
		if ((n = read(from, in + got, MOST - got)) <= 0) return;
		got += n;
		in[got] = 0;
		if (!body && (body = strstr(in, "\r\n\r\n"))) {
			for (p = in; p < body; p = strstr(p, "\r\n") + 2)
				if (!strncasecmp(p, "Content-Length:", 15)) length = strtoul(p + 15, NULL, 10);
			body += 4;
			if (length > MOST - (size_t)(body - in)) { answer(from, "413 Too Large"); return; }
		}
	}
	if (!body || strncmp(in, "POST ", 5)) { answer(from, "405 Not Allowed"); return; }
	if (strlen(body) != length || !(command = strchr(body, '\n'))) { answer(from, "400 Bad Request"); return; }
	*command++ = 0;
	if (!same(body, key)) { answer(from, "403 Forbidden"); return; }
	if ((args = strchr(command, '\n'))) *args++ = 0; else args = command + strlen(command);
	for (p = command; *p; p++) if (!islower((unsigned char)*p)) { answer(from, "400 Bad Request"); return; }
	if (pipe(pipes)) { answer(from, "500 Error"); return; }
	if (write(pipes[1], args, strlen(args)) < 0 || write(pipes[1], "\n", 1) < 0) return; /* fits in the pipe */
	close(pipes[1]);
	answer(from, "200 OK");
	dup2(pipes[0], 0);
	dup2(from, 1);
	close(pipes[0]);
	close(from);
	unsetenv("DAILY_KEY");
	execl("/bin/sh", "sh", script, command, (char *)NULL);
}

int main(int argc, char **argv) {
	const char *key = getenv("DAILY_KEY");
	struct sockaddr_in here;
	int on = 1, from, door;
	if (argc != 3 || !key || strlen(key) < 16) return 2;
	signal(SIGCHLD, SIG_IGN);
	signal(SIGPIPE, SIG_IGN);
	memset(&here, 0, sizeof here);
	here.sin_family = AF_INET;
	here.sin_port = htons(atoi(argv[1]));
	here.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
	door = socket(AF_INET, SOCK_STREAM, 0);
	setsockopt(door, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
	fcntl(door, F_SETFD, FD_CLOEXEC);
	if (door < 0 || bind(door, (struct sockaddr *)&here, sizeof here) || listen(door, 8)) { perror("helper"); return 1; }
	for (;;) {
		if ((from = accept(door, NULL, NULL)) < 0) { usleep(100000); continue; }
		if (!fork()) {
			signal(SIGCHLD, SIG_DFL);
			signal(SIGPIPE, SIG_DFL);
			serve(from, key, argv[2]);
			_exit(1);
		}
		close(from);
	}
}
