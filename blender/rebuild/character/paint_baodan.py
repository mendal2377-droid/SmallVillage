"""Paint the texture atlas for BaoDan, the village child (1024 x 1024 PNG next to this script).

  python blender/rebuild/character/paint_baodan.py

Layout (pixels, origin top left; Blender's UV v = 1 - y / 1024):
  0..512    x 0..512     8 x 8 cells of flat colour (CELLS below, row by row), each 64 px
  512..1024 x 0..512     the T-shirt front: white, with the red "BaoDan" logo across the chest
  0..256    x 512..768   an eye: white, big brown iris, black pupil, two highlights, a dark upper lash line
  256..512  x 512..768   an eyelid: skin, with a dark lash line along its lower edge
  512..768  x 512..768   the mouth: dark red, a pink tongue at the bottom, a strip of teeth at the top
  768..1024 x 512..768   a blush: pink fading to skin at the edge
"""
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
N = 1024
CELLS = [
    # skin, skin shade, ear inner, nose, blush, lips
    "#f7c9a3", "#e9ad86", "#eeb08c", "#efb48f", "#f29a90", "#d9786e", "#ffffff", "#000000",
    # hair, hair highlight, brow, eye dark
    "#3b2416", "#5c3a26", "#2e1a10", "#1c1410", "#7a4a30", "#000000", "#000000", "#000000",
    # shirt white, shirt shade, red trim, red trim shade
    "#f6f4ef", "#dcd9d2", "#d32b2b", "#a81e22", "#000000", "#000000", "#000000", "#000000",
    # shorts, shorts dark, shorts seam, button
    "#2f3034", "#232427", "#3d3f44", "#55575d", "#000000", "#000000", "#000000", "#000000",
    # sock white, sock shade
    "#f4f4f2", "#d8d8d4", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000",
    # shoe red, shoe red dark, sole white, sole grey, strap white, lace hole
    "#d8282c", "#a81c20", "#f2f0ea", "#b8b8b0", "#ffffff", "#7a1a1a", "#000000", "#000000",
    # mouth dark, tongue, teeth
    "#6e1a1e", "#e8707a", "#ffffff", "#000000", "#000000", "#000000", "#000000", "#000000",
    "#000000", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000", "#000000",
]


def main():
    img = Image.new("RGBA", (N, N), (255, 0, 255, 255))
    d = ImageDraw.Draw(img)
    for i, c in enumerate(CELLS):
        x, y = (i % 8) * 64, (i // 8) * 64
        d.rectangle([x, y, x + 63, y + 63], fill=c)
    # ---- the shirt front with the logo
    d.rectangle([512, 0, 1023, 511], fill="#f6f4ef")
    font = None
    for f in ["C:/Windows/Fonts/seguibl.ttf", "C:/Windows/Fonts/ariblk.ttf", "C:/Windows/Fonts/arialbd.ttf"]:
        if os.path.exists(f):
            font = ImageFont.truetype(f, 92)
            break
    text = "BaoDan"
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    # chest height: the logo sits a little above the middle of the region (the region spans waist to collar)
    cx, cy = 768, 210
    d.text((cx - w / 2 - box[0], cy - h / 2 - box[1]), text, font=font, fill="#d32b2b")
    # ---- an eye
    eye = Image.new("RGBA", (256, 256), "#ffffff")
    e = ImageDraw.Draw(eye)
    e.ellipse([40, 46, 216, 236], fill="#3a1c0e")                       # iris rim
    e.ellipse([52, 58, 204, 224], fill="#6a3418")
    e.ellipse([70, 90, 186, 214], fill="#8a4a22")                       # lighter lower iris
    e.ellipse([86, 92, 170, 186], fill="#120a06")                       # pupil
    e.ellipse([70, 66, 120, 116], fill="#ffffff")                       # highlights
    e.ellipse([150, 160, 172, 182], fill="#ffffff")
    e.rectangle([0, 0, 255, 30], fill="#1c1410")                        # the upper lash line
    e.ellipse([-20, 10, 276, 70], fill=None, outline="#1c1410", width=16)
    img.paste(eye, (0, 512))
    # ---- an eyelid
    lid = Image.new("RGBA", (256, 256), "#f7c9a3")
    l = ImageDraw.Draw(lid)
    l.rectangle([0, 214, 255, 255], fill="#1c1410")
    img.paste(lid, (256, 512))
    # ---- the mouth
    mouth = Image.new("RGBA", (256, 256), "#6e1a1e")
    m = ImageDraw.Draw(mouth)
    m.ellipse([30, 150, 226, 330], fill="#e8707a")
    m.rounded_rectangle([52, 0, 204, 24], radius=8, fill="#ffffff")  # the top teeth, in the middle only
    img.paste(mouth, (512, 512))
    # ---- a blush
    blush = Image.new("RGBA", (256, 256), "#f7c9a3")
    b = ImageDraw.Draw(blush)
    b.ellipse([40, 40, 216, 216], fill="#f2958a")
    blush = blush.filter(ImageFilter.GaussianBlur(26))
    img.paste(blush, (768, 512))
    out = os.path.join(HERE, "baodan_atlas.png")
    img.convert("RGB").save(out)
    print("ATLAS", out)


if __name__ == "__main__":
    main()
