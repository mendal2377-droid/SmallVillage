"""The old photo in the film: the older sister, the little boy and the older brother in the courtyard in front
of the house, with the dog sitting at their feet. Rendered from the village layout, then aged into a faded
print (film_photo_age.py).

  blender -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/film/film_photo.py
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

sc = bpy.context.scene
F.render_settings(sc, samples=48, res=(1200, 900))
os.makedirs(F.OUT, exist_ok=True)

# not in the photos
# not in the photos; removed (hidden objects would still catch the floor rays)
for o in [o for o in bpy.data.objects if o.name.startswith(("umbrella open", "corn drying", "corn cob pile", "kid chair", "stool green"))]:
    bpy.data.objects.remove(o, do_unlink=True)

dg = bpy.context.evaluated_depsgraph_get()


def floor(x, y):
    hit = sc.ray_cast(dg, Vector((x, y, 2.5)), Vector((0, 0, -1)))
    return hit[1].z if hit[0] else 0.2


c = bpy.data.collections.new("film people")
sc.collection.children.link(c)
K = F.K
K.palette_material()
F.refresh_palette('summer')
sister = F.rig_object(F.person(c, "sister"))
brother = F.rig_object(F.person(c, "brother"))
kit = F.append_rigs(("child", "dog"))
boy, dog = kit["child"], kit["dog"]

Y = -108.6
spots = {"sister": (-32.1, Y + 0.1), "boy": (-31.35, Y - 0.15), "brother": (-30.68, Y + 0.05), "dog": (-30.95, Y - 0.8)}
for name, p in (("sister", sister), ("boy", boy), ("brother", brother), ("dog", dog)):
    x, y = spots[name]
    p.root.location = (x, y, floor(x, y))
    p.root.rotation_euler = (0, 0, math.pi + {"sister": 0.12, "boy": 0.0, "brother": -0.1, "dog": 0.5}[name])
    p.reset()

P = sister.parts  # a little shy: hands together in front, head tilted
P["arm L"].rotation_euler = (0.45, -0.28, 0)
P["arm R"].rotation_euler = (0.45, 0.28, 0)
P["forearm L"].rotation_euler = (0.8, -0.25, 0)
P["forearm R"].rotation_euler = (0.8, 0.25, 0)
P["head"].rotation_euler = (0.05, 0.14, 0)
P = boy.parts  # the little one, beaming, one hand up
P["arm R"].rotation_euler = (2.6, -0.3, 0)
P["arm L"].rotation_euler = (0.1, 0.1, 0)
P["head"].rotation_euler = (0.12, 0, 0)
P = brother.parts  # a hand on the little brother's shoulder (his right hand side faces the boy)
P["arm R"].rotation_euler = (0.25, -0.95, 0)
P["forearm R"].rotation_euler = (0.35, 0.75, 0)
P["arm L"].rotation_euler = (0.0, -0.08, 0)
P["head"].rotation_euler = (0.02, -0.08, 0)
F.quad(dog, 0, 0, 0, sit=1.0, wag=0.2)
dog.parts["head"].rotation_euler.x += 0.3

# the ending's photo: little Claude is in it now, beside the boy and the dog, its nubs raised in a wave
WITH = "--with-claude" in F.argv()
if WITH:
    cl = F.claude_creature(c, 1.1)
    x, y = -30.15, Y - 0.6
    cl.root.location = (x, y, floor(x, y))
    cl.root.rotation_euler = (0, 0, math.pi - 0.25)
    F.creature(cl, 0, 0, 0)
    cl.parts["nub R"].rotation_euler.x = -1.6
    cl.parts["nub L"].rotation_euler.x = -0.4

cam = F.camera("CAM old photo", lens=34)
cam.location = (-31.2, -113.4, 1.2)
F.look_at(cam, (-31.25, Y, 1.0))
sc.camera = cam
sc.render.filepath = os.path.join(F.OUT, "photo_raw_claude.png" if WITH else "photo_raw.png")
bpy.ops.render.render(write_still=True)
print("PHOTO", sc.render.filepath)
