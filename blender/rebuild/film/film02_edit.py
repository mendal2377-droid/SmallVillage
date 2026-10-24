"""The edit of Chapter 02 (欢哥 · My Brother): every shot in Blender's sequencer, the captions, the dedication, the closing
title and the music, encoded as H.264 with AAC.
  study (15 s) . white . swirl (6 s) . white . beats 1-3 the childhood (54.5 s) . beat 4 school (21 s) . beat 5 two
  roads (17 s) . beat 6 the hard years (53 s: the city, the debt, that year, the van home, the print shop) . beat 7
  now (13 s) . the ending on the desk (6 s) and a hold, with the title "Old Memory Series Chapter 02 / 回忆录系列 2 · 欢哥"

  blender -b --factory-startup --python blender/rebuild/film/film02_edit.py [-- --stills]
Writes renders/film/ch02/my_brother.mp4 (--stills: a few frames as PNGs in renders/film/ch02/edit_stills/).
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402
import film02_timeline as TL  # noqa: E402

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


# ---- the shots, end to end (the section starts are in film02_timeline.py, shared with the music)
images("study", "study", 1, 360, TL.STUDY)
images("swirl", "swirl", 1, 144, TL.SWIRL)
images("childhood", "childhood", 1, 1308, TL.CHILD)
images("school", "school", 1, 504, TL.SCHOOL)
images("roads", "roads", 1, 408, TL.ROADS)
images("6A-6E", "adult", 1, 480, TL.CITY)
images("6F-6H", "adult", 481, 312, TL.DEBT)
images("6L-6I", "adult", 793, 240, TL.YEAR)
images("6J", "home", 1, 96, TL.HOME)
images("6K", "adult", 1033, 144, TL.SHOP)
images("7A-7D", "adult", 1177, 696, TL.NOW)
images("ending", "ending", 1, 144, TL.ENDING)
hold = S.new_image("ending hold", os.path.join(R, "ending", "0144.png"), chan[0], TL.ENDING + 144)
hold.frame_final_end = TL.END
END = TL.END

# ---- white around the swirl; short dips to black between the beats
color("glow", (1, 0.97, 0.9), 5, 330, 50, [(330, 0), (360, 1), (368, 1), (380, 0)])
color("into white", (1, 0.97, 0.9), 5, 488, 36, [(488, 0), (504, 1), (510, 1), (524, 0)])
for b in (TL.FIGHT, TL.HIDE, TL.SCHOOL, TL.ROADS, TL.CITY, TL.DEBT, TL.YEAR, TL.HOME, TL.NOW, TL.ENDING):
    color(f"dip {b}", (0, 0, 0), 5, b - 12, 26, [(b - 12, 0), (b, 1), (b + 2, 1), (b + 14, 0)])

# ---- the captions
caption("cap 1", "小时候，我总跟在他身后。", "As a kid, I always walked behind him.", TL.CHILD + 24, 96)
caption("cap 2", "那一棍，我至今记得。", "I still remember that swing.", TL.FREEZE + 4, 66)
caption("cap 3", "他替我藏了起来，我给他送饭。", "He hid for me. I brought him lunch.", TL.MEAL + 4, 110)
caption("cap 4", "人说穷人家的孩子早当家。那说的是他，不是我。", "They say poor kids grow up early. That was him, not me.", TL.SCHOOL + 296, 196)
caption("cap 5", "后来，我们走向了不同的城市。", "Then we went to different cities.", TL.ROADS + 40, 104)
caption("cap 6a", "他拼命工作，成了家，也有了自己的事业。", "He worked hard, married, built something of his own.", TL.CITY + 20, 300)
caption("cap 6b", "而我，陷进了还不清的债。", "And I fell into a debt I couldn't climb out of.", TL.DEBT + 12, 104)
caption("cap 6c", "他几乎拿出了所有。", "He gave almost everything he had.", TL.DEBT + 160, 96)
caption("cap 6d", "然后，那一年来了。", "Then that year came.", TL.YEAR + 10, 110)
caption("cap 6e", "他回到小城，从头再来。", "He went back to the small town and started again.", TL.HOME + 10, 200)
caption("cap 7", "他笑着说：总有一天，你带我出去看看。", "He smiles and says: one day, take me with you.", TL.STREET + 80, 130)
caption("cap 8", "像欢哥一样的人，有千千万万，", "He is just one of countless ordinary people.", TL.RISE + 40, 200)
# on the ending screen, over the photos: the second half of the owner's line, then the title
color("closing dim", (0, 0, 0), 4, TL.ENDING + 16, 140, [(TL.ENDING + 16, 0), (TL.ENDING + 34, 0.5), (TL.ENDING + 156, 0.45)])
caption("cap 9", "他们平凡而伟大。", "They are ordinary, yet great.", TL.ENDING + 24, 120)
# the closing title over the photo on the desk, as in Chapter 01 (the owner asked for no dedication line at the end)
T0 = TL.ENDING + 150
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
    for f in (TL.SWING + 20, TL.MEAL + 30, TL.SCHOOL + 450, TL.YEAR + 40, TL.SHOP + 60, TL.KIND + 70, TL.RISE + 100, TL.RISE + 230, TL.ENDING + 70, END - 60):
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
