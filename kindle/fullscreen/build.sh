#!/bin/sh
# Builds the Kindle program. Needs: pip install ziglang
cd "$(dirname "$0")" && python3 -m ziglang cc -target arm-linux-musleabi -mcpu=cortex_a9 -Os -s -static -Wall -Wextra -o ../daily/fullscreen fullscreen.c
