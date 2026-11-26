"""Paint the Spring Festival couplets (春联) in brush script for the web village. Plain Python with Pillow.

  python blender/rebuild/festival/paint_couplets.py

Reads src/v2/couplets.json and writes public/textures/festival/:
  strips.png   上联 (row 0) and 下联 (row 1) of every couplet, one column per couplet (tile 96 x 672)
  banners.png  the 横批, one row per couplet (tile 480 x 120), written right to left as tradition has it
  fu.png       the upside-down 福 on a red diamond, for the village gates
  school_*.png the school gate's couplet (书山有路勤为径 · 学海无涯苦作舟)
  home_*.png   the old home's couplet, and its 斗方 福 after the owner's photo (gold outline and flourishes)
Brush lettering: Ma Shan Zheng (马善政毛笔楷书), SIL Open Font License, in blender/rebuild/fonts/. Only these
images are published, not the font.
"""
import json
import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
FONT = os.path.join(os.path.dirname(HERE), "fonts", "MaShanZheng-Regular.ttf")
OUT = os.path.join(REPO, "public", "textures", "festival")
DATA = json.load(open(os.path.join(REPO, "src", "v2", "couplets.json"), encoding="utf8"))
RED, RED_D, GOLD, INK = (204, 30, 36), (184, 22, 40), (226, 180, 72), (32, 12, 8)
rng = random.Random(1998)


def paper(w, h, border=True):
    """Red paper, a little uneven in tone, with a thin gold border (the 横批 has none)."""
    im = Image.new("RGBA", (w, h), RED + (255,))
    d = ImageDraw.Draw(im)
    for _ in range(int(w * h / 900)):
        x, y = rng.randrange(w), rng.randrange(h)
        c = tuple(max(0, min(255, v + rng.randint(-10, 8))) for v in RED)
        d.ellipse((x - 6, y - 6, x + 6, y + 6), fill=c + (255,))
    if border:
        m = max(3, w // 32)
        d.rectangle((m, m, w - 1 - m, h - 1 - m), outline=GOLD + (255,), width=max(2, w // 48))
    return im, d


def glyph(ch, size, stroke=0, ink=INK):
    """One brush character on a transparent square, optionally outlined in gold."""
    f = ImageFont.truetype(FONT, size)
    pad = size // 3
    im = Image.new("RGBA", (size + 2 * pad, size + 2 * pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((im.width / 2, im.height / 2), ch, font=f, fill=ink + (255,), anchor="mm", stroke_width=stroke, stroke_fill=GOLD + (255,))
    return im


def vertical(text, w, h):
    im, _ = paper(w, h)
    chars = list(text)
    step = min(w * 0.95, (h - w * 0.4) / len(chars))
    size = int(step * 0.92)
    top = (h - step * len(chars)) / 2
    for i, ch in enumerate(chars):
        g = glyph(ch, size)
        im.alpha_composite(g, (int(w / 2 - g.width / 2), int(top + step * (i + 0.5) - g.height / 2)))
    return im


def horizontal(text, w, h):
    im, _ = paper(w, h, border=False)
    chars = list(text)[::-1]  # right to left
    step = min(h * 1.0, (w - h * 0.5) / len(chars))
    size = int(min(step * 0.95, h * 0.8))
    left = (w - step * len(chars)) / 2
    for i, ch in enumerate(chars):
        g = glyph(ch, size)
        im.alpha_composite(g, (int(left + step * (i + 0.5) - g.width / 2), int(h / 2 - g.height / 2)))
    return im


def diamond(size, fancy):
    """A red diamond of paper with the 福 upside down; fancy: deckled edge, gold flourishes, gold-outlined letter."""
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c, R = size / 2, size * 0.47
    pts = []
    corners = [(c, c - R), (c + R, c), (c, c + R), (c - R, c)]
    for i in range(4):
        (x0, y0), (x1, y1) = corners[i], corners[(i + 1) % 4]
        for k in range(48 if fancy else 1):
            t = k / (48 if fancy else 1)
            j = rng.uniform(-1.6, 1.6) * size / 256 if fancy else 0
            pts.append((x0 + (x1 - x0) * t + j, y0 + (y1 - y0) * t + j))
    d.polygon(pts, fill=RED + (255,))
    if fancy:
        # gold sprigs and fans in a ring round the letter
        for i in range(18):
            a = i / 18 * math.tau + 0.2
            r = size * (0.27 + 0.02 * (i % 3))
            x, y = c + math.cos(a) * r, c + math.sin(a) * r
            if i % 2:
                for k in range(-2, 3):
                    b = a + k * 0.3
                    d.line((x, y, x + math.cos(b) * size * 0.05, y + math.sin(b) * size * 0.05), fill=GOLD + (255,), width=max(2, size // 120))
            else:
                for k in range(-1, 2):
                    d.ellipse((x + k * size * 0.02 - size * 0.022, y - k * size * 0.012 - size * 0.009,
                               x + k * size * 0.02 + size * 0.022, y - k * size * 0.012 + size * 0.009), fill=GOLD + (255,))
    g = glyph("福", int(size * 0.5), stroke=max(2, size // 70) if fancy else 0, ink=(58, 18, 10) if fancy else INK)
    g = g.rotate(180)  # 福倒了 (福到了)
    im.alpha_composite(g, (int(c - g.width / 2), int(c - g.height / 2)))
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    C = DATA["couplets"]
    n = len(C)
    TW, TH = 96, 672
    strips = Image.new("RGBA", (TW * n, TH * 2))
    for i, (up, down, _) in enumerate(C):
        strips.paste(vertical(up, TW, TH), (i * TW, 0))
        strips.paste(vertical(down, TW, TH), (i * TW, TH))
    strips.convert("RGB").save(os.path.join(OUT, "strips.png"), optimize=True)
    BW, BH = 480, 120
    banners = Image.new("RGBA", (BW, BH * n))
    for i, (_, _, top) in enumerate(C):
        banners.paste(horizontal(top, BW, BH), (0, i * BH))
    banners.convert("RGB").save(os.path.join(OUT, "banners.png"), optimize=True)
    diamond(256, False).save(os.path.join(OUT, "fu.png"), optimize=True)
    up, down, top = DATA["home"]
    vertical(up, 128, 896).convert("RGB").save(os.path.join(OUT, "home_up.png"), optimize=True)
    vertical(down, 128, 896).convert("RGB").save(os.path.join(OUT, "home_down.png"), optimize=True)
    horizontal(top, 640, 144).convert("RGB").save(os.path.join(OUT, "home_banner.png"), optimize=True)
    diamond(512, True).save(os.path.join(OUT, "home_fu.png"), optimize=True)
    # the village school's gate pillars (wide strips, no lintel for a 横批)
    up, down, _ = DATA["school"]
    vertical(up, 128, 640).convert("RGB").save(os.path.join(OUT, "school_up.png"), optimize=True)
    vertical(down, 128, 640).convert("RGB").save(os.path.join(OUT, "school_down.png"), optimize=True)
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(os.path.join(OUT, f)))


if __name__ == "__main__":
    main()
