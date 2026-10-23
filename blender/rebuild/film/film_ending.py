"""The last shot of the film: back in the study, the old photo lies on the desk again, and now little Claude is in it
with the children. Claude is no longer on the desk. The camera rises slowly from the photo to the window as the
dusk turns to night; the title comes in the edit.

  blender -b blender/rebuild/film/film_study.blend --python blender/rebuild/film/film_ending.py -- [--test]
Frames go to renders/film/ending/####.png (144 frames, 6 s).
Chapter 02: run on film02_study.blend with --ch02; the photo on the desk is now the two brothers grown up, with Claude
at their feet (renders/film/ch02/photo_old_grown.png), and frames go to renders/film/ch02/ending/.
"""
import math
import os
import sys

import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

TEST = "--test" in F.argv()
CH02 = "--ch02" in F.argv()
SRC = os.path.join(F.OUT, "ch02") if CH02 else F.OUT
N = 144
sc = bpy.context.scene
F.render_settings(sc, samples=32)

# Claude has gone into the photo; the cursor is gone from the screen
for o in bpy.data.objects:
    if o.name.startswith(("claude:", "RIG claude", "cursor")):
        o.hide_render = True
        o.animation_data_clear()
txt = bpy.data.objects.get("prompt")
if txt:
    txt.data.body = "> claude"

# the photo, with Claude in it now, lying on the desk where it was found
photo = bpy.data.objects["old photo"]
photo.animation_data_clear()
img = bpy.data.images.load(os.path.join(SRC, "photo_old_grown.png" if CH02 else "photo_old_claude.png"))
mat = photo.data.materials[0]
for n in mat.node_tree.nodes:
    if n.type == "TEX_IMAGE":
        n.image = img
    if n.type == "EMISSION":
        n.inputs["Strength"].default_value = 0.85
if mat.node_tree.animation_data:
    mat.node_tree.animation_data_clear()  # the study keyed the photo's glow
photo.rotation_mode = "QUATERNION"
photo.location = (-0.17, 0.64, 0.771)
photo.rotation_quaternion = Quaternion((0, 0, 1), 0.2)

# night falls outside: the sky card darkens, the lamp carries the room
dusk = bpy.data.materials.get("dusk sky")
ramp = next(n for n in dusk.node_tree.nodes if n.type == "VALTORGB") if dusk else None
win = bpy.data.objects.get("window light")

sc.timeline_markers.clear()  # the study's camera cuts would take over
cam = F.camera("ending", 40)
sc.camera = cam
out = os.path.join(SRC, "ending_test" if TEST else "ending")
os.makedirs(out, exist_ok=True)
frames = [1, 72, 140] if TEST else range(1, N + 1)
for f in frames:
    k = F.ease((f - 1) / (N - 1))
    if ramp:
        e = ramp.color_ramp.elements
        e[0].color = (0.95 - 0.55 * k, 0.5 - 0.3 * k, 0.22 - 0.05 * k, 1)
        e[-1].color = (0.22 - 0.14 * k, 0.28 - 0.18 * k, 0.55 - 0.3 * k, 1)
    if win:
        win.data.energy = 120 * (1 - 0.8 * k)
    # from straight above the photo, rising and drawing back towards the window and the evening outside
    p0 = Vector((-0.17, 0.62, 1.05))
    p1 = Vector((-0.55, -0.35, 1.45))
    pos = p0.lerp(p1, k)
    look = Vector((-0.17, 0.64, 0.77)).lerp(Vector((0.0, 1.4, 1.35)), F.ease((f - 40) / (N - 40)))
    cam.location = pos
    F.look_at(cam, look)
    cam.data.lens = 40 - 12 * k
    sc.render.filepath = os.path.join(out, f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
    print("FRAME", f)
