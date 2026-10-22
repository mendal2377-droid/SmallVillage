"""The edit: all the shots in Blender's sequencer, with the transitions, the title and the music, encoded as H.264.
  study (15 s) . glow to white . swirl (6 s) . white, then Claude's eyes open and blink . the village (26 s)
  . dissolves through the six seasons (about 26 s) . dissolve to the ending (6 s + a 3 s hold) with the closing title
    "Old Memory Series Chapter 01 / 回忆录系列 1"

  blender -b --factory-startup --python blender/rebuild/film/film_edit.py
Writes renders/film/into_the_photo.mp4.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

sc = bpy.context.scene
sc.name = "Edit"
F.render_settings(sc)
ed = sc.sequence_editor_create()
S = ed.strips
R = F.OUT


def images(name, folder, first, count, channel, at):
    files = [f"{i:04d}.png" for i in range(first, first + count)]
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


def cross(a, b, channel):
    return S.new_effect(f"dissolve {a.name}", "CROSS", channel, b.frame_final_start, length=a.frame_final_end - b.frame_final_start,
                        input1=a, input2=b)


# ---- the shots, end to end on two alternating channels, with small overlaps for the dissolves
study = images("study", "study", 1, 360, 1, 1)
swirl = images("swirl", "swirl", 1, 144, 2, 361)
village = images("village", "village", 1, 624, 1, 505)
SEASONS = [("spring", 1, 108), ("summer", 109, 120), ("shower", 229, 96), ("autumn", 325, 108), ("winter", 433, 108), ("night", 541, 108)]
OV = 10
at = village.frame_final_end - OV
prev = village
chan = 2
season_strips = []
for name, first, n in SEASONS:
    st = images(name, "seasons", first, n, chan, at)
    cross(prev, st, 5 + len(season_strips) % 2)
    season_strips.append(st)
    prev = st
    at = st.frame_final_end - OV
    chan = 3 - chan
ending = images("ending", "ending", 1, 144, chan, prev.frame_final_end - 18)
cross(prev, ending, 7)
hold = S.new_image("ending hold", os.path.join(R, "ending", "0144.png"), chan, ending.frame_final_end)
hold.frame_final_duration = 80
END = hold.frame_final_end

# ---- white and black: the study glows white into the swirl; the swirl ends in white and Claude's eyes open, blinking
color("into white", (1, 1, 1), 9, 340, 40, [(340, 0), (358, 1), (364, 1), (380, 0)])
color("out of white", (1, 1, 1), 9, 492, 34, [(492, 0), (503, 1), (508, 1), (526, 0)])
color("blink", (0, 0, 0), 10, 528, 30, [(528, 0), (533, 1), (537, 1), (542, 0), (548, 0), (552, 1), (554, 1), (557, 0)])

# ---- the closing title over the ending: the series and its first chapter
T0 = ending.frame_final_start + 70
for name, text, size, y in (("title en", "Old Memory Series Chapter 01", 56, 0.24), ("title zh", "回忆录系列 1", 48, 0.14)):
    title = S.new_effect(name, "TEXT", 11 if name.endswith("en") else 12, T0, length=END - T0)
    title.text = text
    try:
        title.font = bpy.data.fonts.load("C:/Windows/Fonts/msyh.ttc")
    except RuntimeError:
        pass
    title.font_size = size
    title.color = (1, 0.97, 0.9, 1)
    title.use_shadow = True
    title.shadow_color = (0.1, 0.08, 0.06, 0.6)
    title.location = (0.5, y)
    title.alignment_x = "CENTER"
    title.blend_type = "ALPHA_OVER"
    fade(title, [(T0, 0), (T0 + 30, 1), (END - 20, 1), (END, 0)])
color("to black", (0, 0, 0), 14, END - 36, 36, [(END - 36, 0), (END, 1)])

# ---- the music
music = S.new_sound("music", os.path.join(R, "music.wav"), 15, 6)

sc.frame_start, sc.frame_end = 1, END
r = sc.render
if hasattr(r.image_settings, "media_type"):
    r.image_settings.media_type = "VIDEO"  # Blender 5: video output is a media type
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format = "MPEG4"
r.ffmpeg.codec = "H264"
r.ffmpeg.constant_rate_factor = "HIGH"
r.ffmpeg.ffmpeg_preset = "GOOD"
r.ffmpeg.audio_codec = "AAC"
r.ffmpeg.audio_bitrate = 192
r.ffmpeg.audio_channels = "STEREO"
sc.render.use_sequencer = True
sc.render.filepath = os.path.join(R, "into_the_photo.mp4")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(F.HERE, "film_edit.blend"))
if "--norender" not in F.argv():
    bpy.ops.render.render(animation=True)
print("FILM", sc.render.filepath, END, "frames", END / F.FPS, "s")
