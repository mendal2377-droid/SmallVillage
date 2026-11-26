"""Edit a vertical social clip in Blender's sequencer from an edit list, and encode it (H.264 + AAC, 1080x1920).

  blender -b --factory-startup --python scripts/clips/clip_edit.py -- scripts/clips/edits/<name>.json [--norender]

The edit list: {"out": "file.mp4", "fps": 30, "audio": "file.wav", "items": [...], "texts": [...], "end_fade": 24}
  items, end to end: {"seq": folder, "first": 0, "count": 240}  frames captured by capture.mjs (renders/clips/<folder>)
                     {"still": path, "frames": 150, "zoom": [1, 1.2], "focus": [u, v], "fit": "FIT"}  an image, slowly zoomed
                     {"color": [r, g, b], "frames": 60}  a plain card
                     "xfade": 12 on an item dissolves it in over the one before
  texts: {"text": "...", "at": frame, "len": frames, "y": 0.8, "size": 72, "font": "brush" | "sans", "box": true}
Paths are relative to renders/clips unless absolute. The Chinese captions use Ma Shan Zheng (brush, OFL), the English
Microsoft YaHei; a soft dark box keeps them readable over bright skies.
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
CLIPS = os.environ.get("SV_CLIPS", "E:/smallvillage_clips")  # frames, audio and the finished clips (drive D is full)
BRUSH = os.path.join(REPO, "blender", "rebuild", "fonts", "MaShanZheng-Regular.ttf")
SANS = "C:/Windows/Fonts/msyh.ttc"
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
E = json.load(open(argv[0], encoding="utf8"))
W, H = E.get("size", [1080, 1920])
FPS = E.get("fps", 30)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
sc.render.fps = FPS
sc.view_settings.view_transform = "Standard"  # the frames are already final colours: no AgX tone curve on top
sc.view_settings.look = "None"
ed = sc.sequence_editor_create()
# strips come in at their own pixel size; fitting (FIT / FILL) and zooms are done with the transform below
try:
    sc.tool_settings.sequencer_tool_settings.fit_method = "ORIGINAL"
except AttributeError:
    pass
S = ed.strips
fonts = {}


def font(kind):
    if kind not in fonts:
        fonts[kind] = bpy.data.fonts.load(BRUSH if kind == "brush" else SANS)
    return fonts[kind]


def P(p):
    return p if os.path.isabs(p) else os.path.join(CLIPS, p)


def key(strip, path, frames_values):
    obj, attr = path
    for f, v in frames_values:
        setattr(obj, attr, v)
        obj.keyframe_insert(attr, frame=f)


at, chan, prev = 1, 1, None
for k, it in enumerate(E["items"]):
    xf = it.get("xfade", 0) if prev else 0
    start = at - xf
    if "seq" in it:
        d = os.path.join(CLIPS, it["seq"])
        ext = ".jpg" if os.path.exists(os.path.join(d, f"{it['first']:04d}.jpg")) else ".png"
        files = [f"{i:04d}{ext}" for i in range(it["first"], it["first"] + it["count"])]
        st = S.new_image(f"{k} {it['seq']}", os.path.join(d, files[0]), chan, start)
        for f in files[1:]:
            st.elements.append(f)
    elif "still" in it:
        st = S.new_image(f"{k} still", P(it["still"]), chan, start)
        st.frame_final_duration = it["frames"]
        mode = it.get("fit", "FIT")
        z0, z1 = it.get("zoom", [1, 1])
        foc = it.get("focus", [0.5, 0.5])
        f0, f1 = (foc[0], foc[1]) if isinstance(foc[0], list) else (foc, foc)  # a focus pair pans across the image
        # keep the focus point (u, v of the fitted image, v down) centred while zooming
        img = st.elements[0]
        iw, ih = img.orig_width or W, img.orig_height or H
        fit = min(W / iw, H / ih) if mode == "FIT" else max(W / iw, H / ih)
        t = st.transform
        e0, e1 = st.frame_final_start, st.frame_final_end
        for f, z, (u, v) in ((e0, z0, f0), (e1, z1, f1)):
            px, py = (u - 0.5) * iw * fit, (0.5 - v) * ih * fit
            t.scale_x = t.scale_y = fit * z
            t.offset_x, t.offset_y = -px * z, -py * z
            for a in ("scale_x", "scale_y", "offset_x", "offset_y"):
                t.keyframe_insert(a, frame=f)
    else:
        st = S.new_effect(f"{k} card", "COLOR", chan, start, length=it["frames"])
        st.color = it.get("color", [0, 0, 0])
    if xf and prev:
        S.new_effect(f"{k} dissolve", "CROSS", 5 + k % 2, start, length=xf, input1=prev, input2=st)
    prev, chan = st, 3 - chan
    at = st.frame_final_end
END = at

for k, tx in enumerate(E.get("texts", [])):
    t = S.new_effect(f"text {k}", "TEXT", 10 + k % 6, tx["at"], length=tx["len"])
    t.text = tx["text"]
    t.font = font(tx.get("font", "sans"))
    size = tx.get("size", 56)
    if any("一" <= ch <= "鿿" for ch in tx["text"]):  # Chinese lines do not wrap: shrink long ones to fit
        size = min(size, int(W * 0.9 / len(tx["text"])))
    t.font_size = size
    t.color = tuple(tx.get("color", [1, 0.98, 0.92])) + (1,)
    t.use_shadow = True
    t.shadow_color = (0, 0, 0, 0.75)
    if hasattr(t, "use_outline"):  # a thin dark outline keeps plain captions readable over bright skies and snow
        t.use_outline = True
        t.outline_color = (0.12, 0.08, 0.05, 0.85)
        t.outline_width = 0.05
    if tx.get("box", False):  # plain captions by default: text and a soft shadow, no block behind
        t.use_box = True
        t.box_color = (0.05, 0.04, 0.03, 0.42)
        t.box_margin = 0.02
    t.location = (0.5, tx.get("y", 0.8))
    t.alignment_x = "CENTER"
    t.wrap_width = 0.9
    t.blend_type = "ALPHA_OVER"
    a, b = tx["at"], tx["at"] + tx["len"]
    for f, v in ((a, 0), (a + 8, 1), (b - 8, 1), (b, 0)):
        t.blend_alpha = v
        t.keyframe_insert("blend_alpha", frame=f)

# a fade to black at the end, and the music fading with it
fo = E.get("end_fade", 24)
blk = S.new_effect("to black", "COLOR", 20, END - fo, length=fo)
blk.color = (0, 0, 0)
blk.blend_type = "ALPHA_OVER"
for f, v in ((END - fo, 0), (END, 1)):
    blk.blend_alpha = v
    blk.keyframe_insert("blend_alpha", frame=f)
if E.get("audio"):
    snd = S.new_sound("music", P(E["audio"]), 21, 1)
    for f, v in ((END - fo - 10, 1.0), (END, 0.0)):
        snd.volume = v
        snd.keyframe_insert("volume", frame=f)

sc.frame_start, sc.frame_end = 1, END - 1
r = sc.render
if hasattr(r.image_settings, "media_type"):
    r.image_settings.media_type = "VIDEO"
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format = "MPEG4"
r.ffmpeg.codec = "H264"
r.ffmpeg.constant_rate_factor = "HIGH"
r.ffmpeg.ffmpeg_preset = "GOOD"
r.ffmpeg.audio_codec = "AAC"
r.ffmpeg.audio_bitrate = 192
r.ffmpeg.audio_channels = "STEREO"
r.use_sequencer = True
r.filepath = os.path.join(CLIPS, E["out"])
if "--stills" in argv:  # review: a few frames of the finished edit as images
    r.image_settings.media_type = "IMAGE" if hasattr(r.image_settings, "media_type") else None
    r.image_settings.file_format = "JPEG"
    for f in [int(x) for x in argv[argv.index("--stills") + 1].split(",")]:
        sc.frame_set(f)
        r.filepath = os.path.join(CLIPS, "review", f"{os.path.splitext(E['out'])[0]}_{f:04d}.jpg")
        bpy.ops.render.render(write_still=True)
elif "--norender" not in argv:
    bpy.ops.render.render(animation=True)
print("CLIP", r.filepath, END - 1, "frames", f"{(END - 1) / FPS:.1f} s")
