"""Review renders of BaoDan: a turnaround (front, 3/4 front, side, 3/4 back, back) in the idle pose, the T-pose,
the expressions and frames from the walk, run and jump.

  blender -b --python blender/rebuild/character/render_baodan.py -- OUTDIR
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "E:/smallvillage_clips/review/baodan"
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "baodan.blend"))
sc = bpy.context.scene
body, rig = bpy.data.objects["BaoDan"], bpy.data.objects["BaoDan_Rig"]
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y = 600, 900
sc.render.film_transparent = False
sc.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.93, 0.93, 0.92, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
sc.world = world
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.2
sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-30))
sc.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 1.3
sc.collection.objects.link(cam)
sc.camera = cam
floor = bpy.data.objects.new("floor", bpy.data.meshes.new("floor"))
import bmesh  # noqa: E402

bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=3)
bm.to_mesh(floor.data)
fm = bpy.data.materials.new("floor")
fm.diffuse_color = (0.95, 0.95, 0.94, 1)
floor.data.materials.append(fm)
sc.collection.objects.link(floor)


def play(track_name, frame):
    """show one NLA track (and its face track) at a frame"""
    for ad in (rig.animation_data, body.data.shape_keys.animation_data):
        if not ad:
            continue
        for t in ad.nla_tracks:
            t.mute = t.name != track_name
    sc.frame_set(frame)


def shot(name, yaw_deg, target=Vector((0, 0, 0.53)), dist=4, scale=1.3, h=0.2):
    a = math.radians(yaw_deg)
    cam.data.ortho_scale = scale
    cam.location = target + Vector((math.sin(a) * dist, -math.cos(a) * dist, h))
    d = target - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)


play("Idle", 1)
for name, yaw in (("front", 0), ("front34", 40), ("side", 90), ("back34", 140), ("back", 180)):
    shot(f"turn_{name}", yaw)
# the T-pose: all tracks off
for ad in (rig.animation_data, body.data.shape_keys.animation_data):
    for t in ad.nla_tracks:
        t.mute = True
for p in rig.pose.bones:
    p.rotation_quaternion = (1, 0, 0, 0)
    p.location = (0, 0, 0)
sc.render.resolution_x = 900
shot("tpose", 0, scale=1.3)
sc.render.resolution_x, sc.render.resolution_y = 500, 500
# expressions (face close-ups)
kb = body.data.shape_keys.key_blocks
EXPR = {"smile": {"Smile_Open": 1, "Brows_Up": 0.3}, "neutral": {}, "surprise": {"O": 1, "Brows_Up": 1}, "angry": {"Brows_Angry": 1, "Frown": 0.7},
        "laugh": {"Smile_Open": 1, "Blink": 1}, "sad": {"Brows_Sad": 1, "Frown": 1}, "wink": {"Smile_Open": 0.8, "Blink.L": 1}}
for name, vals in EXPR.items():
    for k in kb:
        k.value = vals.get(k.name, 0.0)
    shot(f"face_{name}", 15, target=Vector((0, 0, 0.9)), scale=0.42, h=0.0)
for k in kb:
    k.value = 0.0
sc.render.resolution_x, sc.render.resolution_y = 600, 900
for track, frames in (("Walk", (1, 7, 13, 19)), ("Run", (1, 5, 9, 13)), ("Jump", (1, 8, 12, 18, 25))):
    for f in frames:
        play(track, f)
        shot(f"anim_{track.lower()}_{f:02d}", 60, target=Vector((0, 0, 0.6)), scale=1.5)
print("RENDERED", OUT)
