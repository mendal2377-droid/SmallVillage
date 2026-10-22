"""Age the rendered family photo into a faded 1990s print: warm colour shift, lower contrast, grain, vignette,
a soft crease, a white border and an orange camera date stamp. Plain Python with Pillow and NumPy.

  python blender/rebuild/film/film_photo_age.py [--with-claude]
  python blender/rebuild/film/film_photo_age.py --ch02 [--grown] [--date "'96 8 2"]

Chapter 02's grown-up photo is a recent print: only lightly faded, no crease and no date stamp.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "renders", "film")
rng = np.random.default_rng(7)

import sys
A = sys.argv
if "--ch02" in A:
    OUT = os.path.join(OUT, "ch02")
GROWN = "--grown" in A
SUFFIX = "_claude" if "--with-claude" in A else "_grown" if GROWN else ""
DATE = A[A.index("--date") + 1] if "--date" in A else "'98 7 15"
K = 0.35 if GROWN else 1.0  # how much of the ageing to apply
im = Image.open(os.path.join(OUT, f"photo_raw{SUFFIX}.png")).convert("RGB")
im = im.filter(ImageFilter.GaussianBlur(0.8))  # an old lens, a little soft
a = np.asarray(im).astype(np.float32) / 255.0
h, w, _ = a.shape

# faded colour: lift the blacks, lower the contrast, push towards warm yellow-magenta, a touch of desaturation
a0 = a.copy()
grey = a.mean(axis=2, keepdims=True)
a = a * 0.78 + grey * 0.22
a = 0.1 + a * 0.82
a *= np.array([1.06, 0.98, 0.82])
a[..., 0] += 0.02
# vignette and uneven fading towards one corner
yy, xx = np.mgrid[0:h, 0:w]
r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
a *= (1 - 0.28 * np.clip(r - 0.55, 0, 1) ** 1.4)[..., None]
fade = np.clip((xx / w * 0.6 + yy / h * 0.4) - 0.55, 0, 1)[..., None]
a = a * (1 - 0.25 * fade) + np.array([0.95, 0.9, 0.78]) * 0.25 * fade
a = a0 + (a - a0) * K
# grain
a += rng.normal(0, 0.03 * (0.5 + 0.5 * K), a.shape[:2])[..., None]
a = np.clip(a, 0, 1)
photo = Image.fromarray((a * 255).astype(np.uint8))

# a soft crease from a fold long ago
d = ImageDraw.Draw(photo, "RGBA")
for k in range(3 if not GROWN else 0):
    d.line([(int(w * 0.62) + k, 0), (int(w * 0.55) + k, h)], fill=(255, 250, 235, 26 - k * 7), width=2)
# the date stamp, bottom right, in the orange of a 1990s compact camera
try:
    font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 40)
except OSError:
    font = ImageFont.load_default()
if not GROWN:
    d.text((w - 260, h - 70), DATE, fill=(255, 140, 40, 220), font=font)

# the white border of a print, slightly yellowed
B = 46
card = Image.new("RGB", (w + 2 * B, h + 2 * B + 40), (247, 245, 238) if GROWN else (240, 234, 216))
card.paste(photo, (B, B))
c = np.asarray(card).astype(np.float32)
c += rng.normal(0, 3.0, c.shape[:2])[..., None]
card = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))
card.save(os.path.join(OUT, f"photo_old{SUFFIX}.png"))
print("AGED", os.path.join(OUT, f"photo_old{SUFFIX}.png"), card.size)
