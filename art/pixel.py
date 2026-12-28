"""Draws the pixel art into styles/pixel/. Needs Pillow: python3 art/pixel.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).parent.parent / "styles/pixel"
K, D, G, L, W, NONE = 0, 85, 170, 221, 255, 1  # NONE marks see-through cells


class Pic:
    def __init__(self, w, h):
        self.im = Image.new("L", (w, h), NONE)
        self.d = ImageDraw.Draw(self.im)

    def r(self, x, y, w, h, c=K):
        self.d.rectangle((x, y, x + w - 1, y + h - 1), fill=c)
        return self

    def blob(self, x, y, w, h, c, cut=2):
        """A block with stepped corners."""
        for i in range(h):
            edge = min(i, h - 1 - i)
            inset = max(0, cut - edge)
            self.r(x + inset, y + i, w - 2 * inset, 1, c)
        return self

    def rows(self, x, y, text, c=K):
        for j, line in enumerate(text.split("/")):
            for i, ch in enumerate(line):
                if ch != " ":
                    self.im.putpixel((x + i, y + j), {"#": c, "w": W, "g": G, "l": L, "d": D}[ch])
        return self

    def outline(self):
        src = self.im.copy()
        for y in range(src.height):
            for x in range(src.width):
                if src.getpixel((x, y)) == NONE and any(
                        0 <= x + a < src.width and 0 <= y + b < src.height and src.getpixel((x + a, y + b)) != NONE
                        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.im.putpixel((x, y), K)
        return self

    def put(self, other, x, y):
        self.im.paste(other.im, (x, y), other.im.point(lambda v: 0 if v == NONE else 255))
        return self

    def save(self, name, scale=4):
        self.im.point(lambda v: W if v == NONE else v).resize((self.im.width * scale, self.im.height * scale), Image.NEAREST).save(OUT / f"{name}.png", optimize=True)


LETTERS = {"A": " ### /## ##/## ##/#####/## ##/## ##/## ##", "B": "#### /## ##/## ##/#### /## ##/## ##/#### ",
           "C": " ####/##   /##   /##   /##   /##   / ####", "D": "#### /## ##/## ##/## ##/## ##/## ##/#### "}


def bear():
    p = Pic(42, 44)
    p.blob(7, 2, 8, 8, G).blob(27, 2, 8, 8, G).blob(5, 5, 32, 23, G, 4).blob(3, 22, 36, 20, G, 4)
    p.outline()
    p.r(10, 5, 2, 3, D).r(30, 5, 2, 3, D)
    p.r(13, 13, 3, 4).r(26, 13, 3, 4).r(13, 13, 1, 1, W).r(26, 13, 1, 1, W)
    p.blob(17, 15, 8, 7, W, 1).r(19, 16, 4, 2).r(20, 18, 2, 2)
    p.r(9, 18, 3, 1, D).r(30, 18, 3, 1, D)
    p.r(3, 24, 36, 15).r(4, 25, 16, 13, W).r(22, 25, 16, 13, W).r(20, 25, 2, 13, G)
    p.r(6, 27, 12, 2).r(6, 31, 5, 5, D)
    for y in (31, 33, 35):
        p.r(13, y, 5, 1, D)
    for y in (27, 29, 31):
        p.r(24, y, 12, 1, D)
    p.r(24, 34, 12, 3, G)
    p.r(1, 28, 5, 5).r(2, 29, 3, 3, G).r(36, 28, 5, 5).r(37, 29, 3, 3, G)
    p.r(9, 39, 8, 5).r(10, 40, 6, 3, G).r(25, 39, 8, 5).r(26, 40, 6, 3, G)
    return p


def cat():
    p = Pic(42, 22)
    p.blob(10, 6, 25, 15, W, 5).r(35, 17, 4, 3, W).r(37, 12, 3, 6, W)
    p.blob(2, 7, 16, 13, W, 2).r(3, 4, 3, 4, W).r(14, 4, 3, 4, W).r(4, 3, 1, 1, W).r(15, 3, 1, 1, W)
    p.outline()
    p.r(5, 12, 3, 1).r(12, 12, 3, 1).r(9, 14, 2, 1).r(8, 15, 1, 1).r(11, 15, 1, 1).r(4, 15, 2, 1, G).r(14, 15, 2, 1, G)
    for x in (21, 25, 29):
        p.r(x, 7, 2, 5, D)
    return p


def books():
    p = Pic(46, 21)
    for y, x, w, c in ((14, 1, 42, G), (7, 5, 40, D), (0, 2, 38, L)):
        p.r(x, y, w, 7).r(x + 1, y + 1, w - 2, 5, c)
        p.r(x + 5, y + 1, 2, 5, K).r(x + w - 7, y + 1, 2, 5, K)
    return p


def bird():
    p = Pic(34, 46)
    p.blob(17, 6, 10, 11, W, 2).r(19, 15, 6, 15, W).blob(8, 26, 20, 13, W, 3).r(4, 27, 6, 4, W)
    p.outline()
    p.r(19, 0, 7, 1).r(18, 1, 9, 5).r(15, 5, 15, 2).r(18, 3, 9, 1, G)
    p.r(23, 10, 2, 3)
    p.r(28, 11, 5, 1).r(27, 12, 7, 2, D).r(28, 14, 4, 1)
    p.r(11, 30, 9, 1).r(12, 31, 8, 2, G).r(14, 33, 5, 1)
    p.r(14, 39, 1, 6).r(21, 39, 1, 6).r(14, 45, 4, 1).r(21, 45, 4, 1)
    return p


def tile(letter, back=W):
    return Pic(13, 13).r(0, 0, 13, 13).r(1, 1, 11, 11, back).rows(4, 3, LETTERS[letter])


def scene():
    p = Pic(172, 78)
    p.r(0, 0, 172, 78, W)
    for y in range(0, 62, 6):  # wallpaper
        for x in range((y // 6 % 2) * 6, 172, 12):
            p.r(x, y, 1, 1, G)
    p.r(0, 66, 172, 12, L).r(0, 65, 172, 1)
    for x in range(0, 172, 24):
        p.r(x, 71, 14, 1, G).r(x + 12, 75, 12, 1, G)
    p.r(56, 1, 50, 30).r(58, 3, 46, 26, W).r(59, 4, 44, 24)  # window
    for x, y in ((64, 8), (72, 17), (79, 7), (68, 23), (86, 21), (98, 23), (84, 12)):
        p.r(x, y, 1, 1, W)
    p.rows(71, 10, " w /www/ w ")
    p.blob(89, 6, 10, 10, W, 3).blob(87, 5, 8, 8, K, 2)
    p.r(80, 4, 2, 24, W).r(53, 30, 56, 3).r(54, 31, 54, 1, G)
    p.r(112, 8, 13, 16).r(113, 9, 11, 14, W).rows(115, 11, " # # /#####/#####/ ### /  #  ", D).r(115, 19, 7, 1, G)  # picture
    p.r(18, 0, 1, 5).r(12, 5, 13, 1).r(10, 6, 17, 5).r(11, 7, 15, 3, L).r(15, 11, 7, 2, G)  # lamp
    p.put(bear(), 8, 28)
    p.put(books(), 62, 50).put(cat(), 62, 30)
    bx = 122
    p.put(tile("A"), bx - 5, 57).put(tile("B", G), bx + 8, 57).put(tile("C", L), bx + 1, 45)
    b = bird()
    b.im = b.im.transpose(Image.FLIP_LEFT_RIGHT)
    p.put(b, 138, 24)
    p.put(tile("D"), 126, 30)
    return p


def pigeon():
    p = Pic(40, 32)
    p.blob(11, 3, 12, 12, G, 3).blob(12, 11, 21, 13, G, 3).r(32, 11, 6, 4, G)
    p.outline()
    p.r(14, 7, 2, 3).r(7, 9, 4, 1).r(6, 10, 5, 2, D).r(7, 12, 4, 1)
    p.r(19, 14, 11, 1).r(20, 15, 10, 3, D).r(22, 18, 7, 1)
    p.r(17, 25, 1, 5).r(26, 25, 1, 5).r(14, 30, 4, 1).r(23, 30, 4, 1)
    p.r(0, 8, 7, 11).r(1, 9, 5, 9, W).r(2, 10, 3, 2, D).r(2, 13, 3, 1, D).r(2, 15, 3, 1, D)
    return p


def worm():
    p = Pic(40, 34)
    p.blob(13, 3, 14, 13, L, 3).r(15, 15, 10, 14, L)
    p.outline()
    p.r(15, 19, 10, 1, D).r(15, 23, 10, 1, D)
    p.r(13, 6, 7, 6).r(21, 6, 7, 6).r(14, 7, 5, 4, W).r(22, 7, 5, 4, W).r(16, 8, 2, 2).r(24, 8, 2, 2).r(18, 13, 5, 1)
    p.r(14, 0, 1, 2).r(25, 0, 1, 2)
    p.r(1, 21, 19, 12).r(20, 21, 19, 12).r(2, 22, 17, 9, W).r(21, 22, 17, 9, W)
    for y in (24, 26, 28):
        p.r(4, y, 13, 1, D).r(23, y, 13, 1, D)
    return p


def sprout(mood):
    p = Pic(40, 44)
    p.blob(9, 13, 22, 25, L, 5)
    p.outline()
    p.r(19, 7, 2, 6).rows(11, 2, " ####   /######  / #######/   #####").rows(21, 2, "   #### /  ######/####### /#####   ")
    p.r(13, 3, 3, 1, G).r(25, 3, 3, 1, G)
    p.r(14, 39, 2, 4).r(24, 39, 2, 4).r(12, 42, 4, 2).r(24, 42, 4, 2)
    if mood == "happy":
        p.rows(13, 20, " ## /#  #").rows(23, 20, " ## /#  #").r(16, 26, 8, 2).r(17, 28, 6, 2, D).r(18, 30, 4, 1)
        p.r(6, 21, 3, 2).r(4, 16, 2, 6).r(31, 21, 3, 2).r(34, 16, 2, 6)
    else:
        p.r(14, 20, 3, 4).r(23, 20, 3, 4).r(14, 20, 1, 1, W).r(23, 20, 1, 1, W)
        if mood == "think":
            p.r(18, 28, 5, 1).r(23, 17, 4, 1).r(6, 27, 2, 9).r(32, 27, 2, 9).r(33, 10, 2, 2).r(36, 7, 3, 3)
        else:
            p.r(18, 27, 4, 1).r(16, 28, 2, 2).r(22, 28, 2, 2).r(13, 25, 2, 3, D).r(6, 27, 2, 9).r(32, 27, 2, 9)
    p.r(11, 25, 2, 1, G).r(27, 25, 2, 1, G)
    return p


def cup():
    p = Pic(24, 24)
    p.r(3, 10, 14, 10).r(4, 11, 12, 8, L).r(4, 11, 12, 2, D).r(17, 12, 4, 1).r(20, 13, 1, 4).r(17, 17, 4, 1)
    p.r(5, 20, 10, 1).r(0, 21, 21, 2)
    p.rows(6, 1, " # /  #/ # /#  / # ", G).rows(11, 1, " # /  #/ # /#  / # ", G)
    return p


OUT.mkdir(parents=True, exist_ok=True)
scene().save("scene")
pigeon().save("news")
worm().save("reads")
for mood in ("think", "happy", "sad"):
    sprout(mood).save(mood)
cup().save("end")
dots = Pic(4, 4).r(0, 0, 4, 4, W).r(0, 0, 1, 1, D).r(2, 2, 1, 1, D)
dots.save("near", 3)
