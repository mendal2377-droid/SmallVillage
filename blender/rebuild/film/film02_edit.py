"""The edit of Chapter 02 (欢哥 · My Brother): every shot in Blender's sequencer, the captions, the dedication, the closing
title and the music, encoded as H.264 with AAC.
  study (15 s) . white . swirl (6 s) . white . beat 1-3 the childhood (68 s) . beat 4 school (21 s) . beat 5 two roads
  (17 s) . beat 6 the hard years (49 s, with the van home from the village road) . beat 7 now (13 s) . the ending on
  the desk (6 s) with the dedication . a hold with the title "Old Memory Series Chapter 02 / 回忆录系列 2 · 欢哥"

  blender -b --factory-startup --python blender/rebuild/film/film02_edit.py [-- --stills]
Writes renders/film/ch02/my_brother.mp4 (--stills: a few frames as PNGs in renders/film/ch02/edit_stills/).
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

sc = bpy.context.scene
sc.name = "Edit 02"
F.render_settings(sc)
ed = sc.sequence_editor_create()
S = ed.strips
R = os.path.join(F.OUT, "ch02")
FONT = next(p for p in ("C:/Windows/Fonts/NotoSerifSC-VF.ttf", "C:/Windows/Fonts/STSONG.TTF") if os.path.exists(p))
chan = [1]


def images(name, folder, first, count, at):
    """frames first .. first+count-1 of a folder, placed at a frame; alternating channels"""
    files = [f"{i:04d}.png" for i in range(first, first + count)]
    st = S.new_image(name, os.path.join(R, folder, files[0]), chan[0], at)
    for f in files[1:]:
        st.elements.append(f)
    chan[0] = 3 - chan[0]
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


def line(name, text, size, y, at, length, channel, font=FONT, rgb=(1, 1, 1)):
    st = S.new_effect(name, "TEXT", channel, at, length=length)
    st.text = text
    st.font = bpy.data.fonts.load(font, check_existing=True)
    st.font_size = size
    st.location = (0.5, y)
    st.alignment_x = "CENTER"
    st.color = (*rgb, 1)
    st.use_shadow = True
    st.shadow_color = (0, 0, 0, 0.6)
    st.use_outline = True  # readable over a white shirt or a bright sky
    st.outline_color = (0.05, 0.04, 0.03, 0.75)
    st.outline_width = 0.06
    st.blend_type = "ALPHA_OVER"
    fade(st, [(at, 0), (at + 14, 1), (at + length - 14, 1), (at + length, 0)])
    return st


def caption(name, zh, en, at, length):
    line(f"{name} zh", zh, 40, 0.13, at, length, 6)
    line(f"{name} en", en, 28, 0.075, at, length, 7)


# ---- the shots, end to end
t = 1
study = images("study", "study", 1, 360, t)
swirl = images("swirl", "swirl", 1, 144, 361)
C0 = 505
images("childhood", "childhood", 1, 1632, C0)
S0 = C0 + 1632
images("school", "school", 1, 504, S0)
R0 = S0 + 504
images("roads", "roads", 1, 408, R0)
A0 = R0 + 408                      # 6A-6E
images("6A-6E", "adult", 1, 480, A0)
B0 = A0 + 480                      # 6F-6I
images("6F-6I", "adult", 481, 456, B0)
H0 = B0 + 456                      # 6J the van home
images("6J", "home", 1, 96, H0)
K0 = H0 + 96                       # 6K the print shop
images("6K", "adult", 937, 144, K0)
N0 = K0 + 144                      # 7A, 7B
images("7A-7B", "adult", 1081, 312, N0)
E0 = N0 + 312                      # the ending on the desk
ending = images("ending", "ending", 1, 144, E0)
hold = S.new_image("ending hold", os.path.join(R, "ending", "0144.png"), chan[0], E0 + 144)
hold.frame_final_end = hold.frame_final_start + 144
END = E0 + 288

# ---- white around the swirl; short dips to black between the beats
color("glow", (1, 0.97, 0.9), 5, 330, 50, [(330, 0), (360, 1), (368, 1), (380, 0)])
color("into white", (1, 0.97, 0.9), 5, 488, 36, [(488, 0), (504, 1), (510, 1), (524, 0)])
for b in (C0 + 516, C0 + 876, S0, R0, A0, B0, H0, N0, E0):
    color(f"dip {b}", (0, 0, 0), 5, b - 12, 26, [(b - 12, 0), (b, 1), (b + 2, 1), (b + 14, 0)])

# ---- the captions
caption("cap 1", "小时候，我总跟在他身后。", "As a kid, I always walked behind him.", C0 + 24, 96)
caption("cap 2", "那一棍，我至今记得。", "I still remember that swing.", C0 + 790, 84)
caption("cap 3", "他替我藏了起来，我给他送饭。", "He hid for me. I brought him lunch.", C0 + 1262, 110)
caption("cap 4", "人说穷人家的孩子早当家。那说的是他，不是我。", "They say poor kids grow up early. That was him, not me.", S0 + 296, 196)
caption("cap 5", "后来，我们走向了不同的城市。", "Then we went to different cities.", R0 + 40, 104)
caption("cap 6a", "他拼命工作，成了家，也有了自己的事业。", "He worked hard, married, built something of his own.", A0 + 20, 300)
caption("cap 6b", "而我，陷进了还不清的债。", "And I fell into a debt I couldn't climb out of.", B0 + 12, 104)
caption("cap 6c", "他几乎拿出了所有。", "He gave almost everything he had.", B0 + 120 + 40, 96)
caption("cap 6d", "然后，那一年来了。", "Then that year came.", B0 + 312 + 10, 100)
caption("cap 6e", "他回到小城，从头再来。", "He went back to the small town and started again.", H0 + 10, 200)
caption("cap 7", "他笑着说：总有一天，你带我出去看看。", "He smiles and says: one day, take me with you.", N0 + 96 + 80, 130)
# the dedication over the photo on the desk
D0 = E0 + 20
color("dedication dim", (0, 0, 0), 5, D0, 160, [(D0, 0), (D0 + 18, 0.5), (D0 + 142, 0.5), (D0 + 160, 0.25)])
for k, (text, size, y) in enumerate((("致欢哥，和千千万万普通而坚强的人。", 38, 0.24), ("你们无数次拯救自己于沼泽中，你们是自己生活的英雄。", 38, 0.17),
                                      ("To Brother Huan, and to countless ordinary, tough people.", 26, 0.115),
                                      ("Again and again you pulled yourselves out of the mire. You are the heroes of your own lives.", 24, 0.07))):
    line(f"dedication {k}", text, size, y, D0, 160, 8 + k)
# the closing title over the held photo, as in Chapter 01
T0 = E0 + 180
color("dim", (0, 0, 0), 12, T0, END - T0, [(T0, 0), (T0 + 24, 0.45), (END, 0.45)])
for k, (text, size, y) in enumerate((("Old Memory Series Chapter 02", 56, 0.56), ("回忆录系列 2 · 欢哥", 48, 0.45))):
    line(f"title {k}", text, size, y, T0 + 10, END - T0 - 10, 13 + k, font="C:/Windows/Fonts/msyh.ttc", rgb=(1, 0.97, 0.9))
color("to black", (0, 0, 0), 16, END - 36, 36, [(END - 36, 0), (END, 1)])

# ---- the music
S.new_sound("music", os.path.join(R, "music.wav"), 18, 1)

sc.frame_start, sc.frame_end = 1, END
r = sc.render
r.use_sequencer = True
if "--stills" in F.argv():
    for f in (C0 + 40, S0 + 330, A0 + 60, B0 + 60, B0 + 170, B0 + 340, H0 + 40, N0 + 200, E0 + 60, END - 60):
        sc.frame_set(f)
        r.filepath = os.path.join(R, "edit_stills", f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
else:
    r.image_settings.media_type = "VIDEO"
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "HIGH"
    r.ffmpeg.ffmpeg_preset = "GOOD"
    r.ffmpeg.audio_codec = "AAC"
    r.ffmpeg.audio_bitrate = 192
    r.ffmpeg.audio_channels = "STEREO"
    r.filepath = os.path.join(R, "my_brother.mp4")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(F.HERE, "film02_edit.blend"))
    bpy.ops.render.render(animation=True)
print("FILM", r.filepath, END, "frames", END / F.FPS, "s")
