/* Turns a saved work of art into a sleep picture: the whole work, in the middle of a white 758x1024 screen, as an 8-bit grey PNG.
   Usage: picture IN.jpg OUT.png
   E-ink has 16 greys, so the ones between are mixed from dots (Floyd-Steinberg), or skies and skin would show steps.
   stb_image.h and stb_image_write.h are Sean Barrett's, in the public domain: github.com/nothings/stb */
#include <math.h>
#include <stdlib.h>
#define STB_IMAGE_IMPLEMENTATION
#define STBI_ONLY_JPEG
#define STBI_ONLY_PNG
#define STBI_MAX_DIMENSIONS 6000
#include "stb_image.h"
#define STB_IMAGE_WRITE_IMPLEMENTATION
#include "stb_image_write.h"

#define WIDE 758
#define TALL 1024
#define EDGE 44 /* white around the work, at least */

static float screen[TALL][WIDE];
static unsigned char out[TALL][WIDE];

/* One line of n values, step apart, made m long: a weighted mean of what lies around each new place. */
static void stretch(const float *from, int n, int step, float *to, int m, int skip) {
	float scale = (float)n / m, reach = scale > 1 ? scale : 1;
	int i, j;
	for (i = 0; i < m; i++) {
		float at = (i + 0.5f) * scale - 0.5f, sum = 0, all = 0;
		for (j = (int)ceilf(at - reach); j <= (int)floorf(at + reach); j++) {
			float weight = 1 - fabsf(j - at) / reach;
			int k = j < 0 ? 0 : j >= n ? n - 1 : j;
			sum += weight * from[k * step];
			all += weight;
		}
		to[i * skip] = sum / all;
	}
}

int main(int argc, char **argv) {
	int w, h, x, y, wide, tall, left, top;
	unsigned char *in;
	float *line, *part, scale, other;
	if (argc != 3) return 2;
	if (!stbi_info(argv[1], &w, &h, &x) || w < 1 || h < 1 || w > 6000 || h > 6000 || w * h > 12000000) return 1;
	if (!(in = stbi_load(argv[1], &w, &h, &x, 1))) return 1;
	scale = (float)(WIDE - 2 * EDGE) / w;
	other = (float)(TALL - 2 * EDGE) / h;
	if (other < scale) scale = other;
	wide = (int)(w * scale + 0.5f); if (wide < 1) wide = 1;
	tall = (int)(h * scale + 0.5f); if (tall < 1) tall = 1;
	left = (WIDE - wide) / 2;
	top = (TALL - tall) / 2;
	line = malloc(w * sizeof *line);
	part = malloc((size_t)wide * h * sizeof *part);
	if (!line || !part) return 1;
	for (y = 0; y < h; y++) {
		for (x = 0; x < w; x++) line[x] = in[(size_t)y * w + x];
		stretch(line, w, 1, part + (size_t)y * wide, wide, 1);
	}
	for (y = 0; y < TALL; y++) for (x = 0; x < WIDE; x++) screen[y][x] = 255;
	for (x = 0; x < wide; x++) stretch(part + x, h, wide, &screen[top][left + x], tall, WIDE);
	for (y = 0; y < TALL; y++) {
		for (x = 0; x < WIDE; x++) {
			float want = screen[y][x], miss;
			int grey = (int)(want / 17 + 0.5f);
			grey = grey < 0 ? 0 : grey > 15 ? 15 : grey;
			out[y][x] = grey * 17;
			miss = want - grey * 17;
			if (y < top || y >= top + tall || x < left || x >= left + wide) continue; /* the white stays white */
			if (x + 1 < left + wide) screen[y][x + 1] += miss * 7 / 16;
			if (y + 1 < top + tall) {
				if (x > left) screen[y + 1][x - 1] += miss * 3 / 16;
				screen[y + 1][x] += miss * 5 / 16;
				if (x + 1 < left + wide) screen[y + 1][x + 1] += miss / 16;
			}
		}
	}
	stbi_write_force_png_filter = 0; /* dots pack best as they are */
	return stbi_write_png(argv[2], WIDE, TALL, 1, out, WIDE) ? 0 : 1;
}
