"""Chapter 02 (欢哥 · My Brother): a rough preview edit of what is rendered so far, for review. There is no music yet.
  study (15 s) . glow to white . swirl (6 s) . white . beats 1-3 (68 s) . beat 4, school (21 s) . beat 5, two roads
  (17 s), with a dip to black between beats and the first five captions

  blender -b --factory-startup --python blender/rebuild/film/film02_preview.py [-- --stills]
Writes renders/film/ch02/preview_beats1-5.mp4.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

sc = bpy.context.scene
sc.name = "Preview"
F.render_settings(sc)
ed = sc.sequence_editor_create()
S = ed.strips
R = os.path.join(F.OUT, "ch02")
FONT = next(p for p in ("C:/Windows/Fonts/NotoSerifSC-VF.ttf", "C:/Windows/Fonts/STSONG.TTF") if os.path.exists(p))


def images(name, folder, count, channel, at):
    files = [f"{i:04d}.png" for i in range(1, count + 1)]
    st = S.new_image(name, os.path.join(R, folder, files[0]), channel, at)
    for f in files[1:]:
        st.elements.append(f)
    return st


def fade(strip, keys):
    for frame, a in keys:
        strip.blend_alpha = a
        strip.keyframe_insert("blend_alpha", frame=frame)


def color(name, rgb, channel, at, length, keys):
    st = S.new_effect(name, "COLOR", channel, at, length=length)
    st.color = rgb
    st.blend_type = "ALPHA_OVER"
    fade(st, keys)
    return st


def caption(name, zh, en, at, length, channel):
    """two lines, Chinese over English, white serif low in the frame, fading in and out"""
    font = bpy.data.fonts.load(FONT, check_existing=True)
    for k, (text, size, y) in enumerate(((zh, 40, 0.13), (en, 28, 0.075))):
        st = S.new_effect(f"{name} {k}", "TEXT", channel + k, at, length=length)
        st.text = text
        st.font = font
        st.font_size = size
        st.location = (0.5, y)
        st.alignment_x = "CENTER"
        st.color = (1, 1, 1, 1)
        st.use_shadow = True
        st.shadow_color = (0, 0, 0, 0.6)
        st.use_outline = True  # readable over a white shirt or a bright sky
        st.outline_color = (0.05, 0.04, 0.03, 0.75)
        st.outline_width = 0.06
        st.blend_type = "ALPHA_OVER"
        fade(st, [(at, 0), (at + 14, 1), (at + length - 14, 1), (at + length, 0)])


study = images("study", "study", 360, 1, 1)
swirl = images("swirl", "swirl", 144, 2, 361)
C0 = 505
child = images("childhood", "childhood", 1632, 1, C0)
S0 = C0 + 1632
school = images("school", "school", 504, 2, S0)
R0 = S0 + 504
roads = images("roads", "roads", 408, 1, R0)
END = R0 + 408
# the photo's glow fills the screen with white, the swirl comes out of white and goes back into it
color("glow", (1, 0.97, 0.9), 5, 330, 50, [(330, 0), (360, 1), (368, 1), (380, 0)])
color("into white", (1, 0.97, 0.9), 5, 488, 36, [(488, 0), (504, 1), (510, 1), (524, 0)])
# short dips to black between the beats
for b in (C0 + 516, C0 + 876, S0, R0):
    color(f"dip {b}", (0, 0, 0), 5, b - 12, 26, [(b - 12, 0), (b, 1), (b + 2, 1), (b + 14, 0)])
# the captions of beats 1-5
caption("cap 1", "小时候，我总跟在他身后。", "As a kid, I always walked behind him.", C0 + 24, 96, 6)
caption("cap 2", "那一棍，我至今记得。", "I still remember that swing.", C0 + 790, 84, 6)
caption("cap 3", "他替我藏了起来，我给他送饭。", "He hid for me. I brought him lunch.", C0 + 1262, 110, 6)
caption("cap 4", "人说穷人家的孩子早当家。那说的是他，不是我。", "They say poor kids grow up early. That was him, not me.", S0 + 296, 196, 6)
caption("cap 5", "后来，我们走向了不同的城市。", "Then we went to different cities.", R0 + 40, 104, 6)
color("fade out", (0, 0, 0), 5, END - 24, 24, [(END - 24, 0), (END - 1, 1)])

sc.frame_start, sc.frame_end = 1, END - 1
r = sc.render
r.image_settings.media_type = "VIDEO"
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format = "MPEG4"
r.ffmpeg.codec = "H264"
r.ffmpeg.constant_rate_factor = "HIGH"
r.ffmpeg.audio_codec = "NONE"
r.filepath = os.path.join(R, "preview_beats1-5.mp4")
if "--stills" in F.argv():  # a few frames of the edit as PNGs, to check the captions and fades
    r.image_settings.media_type = "IMAGE"
    F.render_settings(sc)
    for f in (2440, 2700, 2900, 3000):
        sc.frame_set(f)
        r.filepath = os.path.join(R, "preview_stills", f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
else:
    bpy.ops.render.render(animation=True)
print("WROTE", r.filepath)
