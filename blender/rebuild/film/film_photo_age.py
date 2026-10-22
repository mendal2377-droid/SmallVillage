"""Age the rendered family photo into a faded 1990s print: warm colour shift, lower contrast, grain, vignette,
a soft crease, a white border and an orange camera date stamp. Plain Python with Pillow and NumPy.

  python blender/rebuild/film/film_photo_age.py
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "renders", "film")
rng = np.random.default_rng(7)

import sys
SUFFIX = "_claude" if "--with-claude" in sys.argv else ""
im = Image.open(os.path.join(OUT, f"photo_raw{SUFFIX}.png")).convert("RGB")
im = im.filter(ImageFilter.GaussianBlur(0.8))  # an old lens, a little soft
a = np.asarray(im).astype(np.float32) / 255.0
h, w, _ = a.shape

# faded colour: lift the blacks, lower the contrast, push towards warm yellow-magenta, a touch of desaturation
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
# grain
a += rng.normal(0, 0.03, a.shape[:2])[..., None]
a = np.clip(a, 0, 1)
photo = Image.fromarray((a * 255).astype(np.uint8))

# a soft crease from a fold long ago
d = ImageDraw.Draw(photo, "RGBA")
for k in range(3):
    d.line([(int(w * 0.62) + k, 0), (int(w * 0.55) + k, h)], fill=(255, 250, 235, 26 - k * 7), width=2)
# the date stamp, bottom right, in the orange of a 1990s compact camera
try:
    font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 40)
except OSError:
    font = ImageFont.load_default()
d.text((w - 260, h - 70), "'98 7 15", fill=(255, 140, 40, 220), font=font)

# the white border of a print, slightly yellowed
B = 46
card = Image.new("RGB", (w + 2 * B, h + 2 * B + 40), (240, 234, 216))
card.paste(photo, (B, B))
c = np.asarray(card).astype(np.float32)
c += rng.normal(0, 3.0, c.shape[:2])[..., None]
card = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))
card.save(os.path.join(OUT, f"photo_old{SUFFIX}.png"))
print("AGED", os.path.join(OUT, f"photo_old{SUFFIX}.png"), card.size)
