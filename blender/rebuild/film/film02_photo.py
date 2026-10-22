"""Chapter 02 (欢哥 · My Brother): the two photos, rendered in the courtyard of the village layout like Chapter 01's.

  default        the old photo: 欢哥 (about thirteen) with his arm over the little brother's shoulders, the dog at their feet
  --grown        the ending's photo: the two brothers grown up in the same pose, little Claude at their feet
  --lineup       a review sheet of the new people: 欢哥, the little brother grown up, the wife, the son and the daughter

  blender -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/film/film02_photo.py -- [--grown | --lineup]
Then film_photo_age.py ages the print (see its --ch02 options).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

ARGS = F.argv()
GROWN, LINEUP = "--grown" in ARGS, "--lineup" in ARGS
OUT = os.path.join(F.OUT, "ch02")
os.makedirs(OUT, exist_ok=True)

sc = bpy.context.scene
F.render_settings(sc, samples=48, res=(1600, 900) if LINEUP else (1200, 900))

# not in the photos; removed (hidden objects would still catch the floor rays)
for o in [o for o in bpy.data.objects if o.name.startswith(("umbrella open", "corn drying", "corn cob pile", "kid chair", "stool"))]:
    bpy.data.objects.remove(o, do_unlink=True)

dg = bpy.context.evaluated_depsgraph_get()


def floor(x, y):
    hit = sc.ray_cast(dg, Vector((x, y, 2.5)), Vector((0, 0, -1)))
    return hit[1].z if hit[0] else 0.2


c = bpy.data.collections.new("film people")
sc.collection.children.link(c)
F.K.palette_material()
F.refresh_palette("summer")

Y = -108.6


def place(p, x, y, yaw=0.0):
    p.root.location = (x, y, floor(x, y))
    p.root.rotation_euler = (0, 0, math.pi + yaw)
    p.reset()


def arm_over(big, small_side="R", lift=1.25, fwd=-0.12):
    """The big one's arm draped over the shoulders of the one beside him (on his right, as seen from the camera his left):
    the upper arm out across the shoulders, the forearm hanging over the far shoulder."""
    s = 1 if small_side == "R" else -1
    P = big.parts
    P[f"arm {small_side}"].rotation_euler = (fwd, -s * lift, 0)
    P[f"forearm {small_side}"].rotation_euler = (0.3, s * 0.5, 0)
    other = "L" if small_side == "R" else "R"
    P[f"arm {other}"].rotation_euler = (0.0, s * 0.08, 0)
    P["head"].rotation_euler = (0.02, -s * 0.12, 0)


if LINEUP:
    names = ("huan", "me", "wife", "son", "daughter")
    xs = (-32.6, -31.85, -31.1, -30.45, -29.9)
    for n, x in zip(names, xs):
        p = F.rig_object(F.person(c, n))
        place(p, x, Y)
        p.parts["arm L"].rotation_euler = (0.05, 0.12, 0)
        p.parts["arm R"].rotation_euler = (0.05, -0.12, 0)
    cam = F.camera("CAM lineup", lens=40)
    cam.location = (-31.25, -114.6, 1.15)
    F.look_at(cam, (-31.25, Y, 0.9))
    name = "lineup.png"
elif GROWN:
    huan = F.rig_object(F.person(c, "huan"))
    me = F.rig_object(F.person(c, "me"))
    place(huan, -31.0, Y + 0.05, -0.08)
    place(me, -31.52, Y - 0.05, 0.1)
    arm_over(huan, "R", lift=1.4, fwd=0.15)
    me.parts["arm R"].rotation_euler = (0.0, -0.1, 0)
    me.parts["arm L"].rotation_euler = (0.0, 0.05, 0)
    me.parts["head"].rotation_euler = (0.05, 0.1, 0)
    cl = F.claude_creature(c, 0.75)
    x, y = -30.5, Y - 0.45
    cl.root.location = (x, y, floor(x, y))
    cl.root.rotation_euler = (0, 0, math.pi + 0.25)
    F.creature(cl, 0, 0, 0)
    cl.parts["nub R"].rotation_euler.x = -1.6
    cl.parts["nub L"].rotation_euler.x = -0.4
    cam = F.camera("CAM grown photo", lens=50)
    cam.location = (-31.3, -113.6, 1.45)
    F.look_at(cam, (-31.3, Y, 1.1))
    name = "photo_raw_grown.png"
else:
    brother = F.rig_object(F.person(c, "brother"))
    kit = F.append_rigs(("child", "dog"))
    boy, dog = kit["child"], kit["dog"]
    place(brother, -31.0, Y + 0.05, -0.08)
    place(boy, -31.4, Y - 0.05, 0.08)
    place(dog, -30.6, Y - 0.75, 0.45)
    arm_over(brother, "R")
    P = boy.parts  # the little one leaning into his brother, grinning, hands behind his back
    P["arm L"].rotation_euler = (-0.35, 0.1, 0)
    P["arm R"].rotation_euler = (-0.35, -0.1, 0)
    P["head"].rotation_euler = (0.1, -0.12, 0)
    F.quad(dog, 0, 0, 0, sit=1.0, wag=0.2)
    dog.parts["head"].rotation_euler.x += 0.3
    cam = F.camera("CAM old photo", lens=36)
    cam.location = (-31.2, -112.9, 1.05)
    F.look_at(cam, (-31.2, Y, 0.85))
    name = "photo_raw.png"

sc.camera = cam
sc.render.filepath = os.path.join(OUT, name)
bpy.ops.render.render(write_still=True)
print("PHOTO", sc.render.filepath)
