"""SmallVillage kit batch 6: the villagers, as part rigs in the same style as the child (and the film's people).

  blender -b --factory-startup --python blender/rebuild/kit/build_villagers.py -- [--sheet]

Ordinary village folk of the 1990s, generic and not portraits: a grandpa with a palm-leaf fan, a granny, a farmer
in a straw hat with a hoe over his shoulder, an aunt in a checked blouse, the shopkeeper, the postman in green with
his satchel, and two village children. Bodies and faces come from the film's person builder (film/film_lib.py);
the hats, tools and bags are extra parts here. Rigs face +Y in Blender (-Z in three.js) and use the part names of
the web page's biped gait (hips, torso, head, arm/forearm/leg/knee L/R).
Writes public/models/v2/villagers.glb and (with --sheet) kit/renders/villagers.png.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(os.path.dirname(HERE), "film")]
import film_lib as F  # noqa: E402

K, BC = F.K, F.BC
OUT_GLB = os.path.join(F.REPO, "public", "models", "v2", "villagers.glb")
argv = F.argv()

L, D = F.LOOKS, F.DIMS
base = dict(shoe="shoe", sole="shoe_sole", hair="hair")
L["grandpa"] = dict(base, top="cloth_cream", accent="cloth_cream", bottom="steel_dark", hair="concrete", style="crew", face="adult")
L["farmer"] = dict(base, top="cloth_blue", accent="frame_dark", bottom="frame_dark", style="crew", face="adult", sleeve=True, cuff="cloth_blue")
L["aunt"] = dict(base, top="flower_pink", accent="cloth_cream", bottom="steel_dark", style="ponytail", face="adult")
L["shopkeeper"] = dict(base, top="render_grey", accent="cloth_cream", bottom="frame_dark", style="crew", face="adult", sleeve=True,
                       cuff="cloth_cream", glasses="rect")
L["postman"] = dict(base, top="plastic_green", accent="plastic_green", bottom="plastic_green", style="crew", face="adult", sleeve=True,
                    cuff="plastic_green")
L["kid girl"] = dict(base, top="plastic_red", accent="plastic_red", bottom="cloth_blue", style="pigtails")
L["kid boy"] = dict(base, top="plastic_green", accent="ac_white", bottom="child_bottom", style="short")
# riders for the traffic on the roads (nobody here is also walking about the village)
L["driver"] = dict(base, top="ac_white", accent="ac_white", bottom="frame_dark", style="crew", face="adult")        # white vest
L["woman"] = dict(base, top="cloth_blue", accent="cloth_cream", bottom="steel_dark", style="ponytail", face="adult", sleeve=True, cuff="cloth_blue")
L["young man"] = dict(base, top="plastic_orange", accent="ac_white", bottom="cloth_blue", style="crew", face="adult")
L["jacket"] = dict(base, top="frame_dark", accent="frame_dark", bottom="steel_dark", hair="steel_dark", style="crew", face="adult", sleeve=True, cuff="frame_dark")
L["teen"] = dict(base, top="ac_white", accent="plastic_blue", bottom="plastic_blue", style="short")
D["driver"] = D["father"]
D["woman"] = D["mother"]
D["young man"] = D["huan"]
D["jacket"] = F._scaled(D["claude"], 0.98, chest=0.17, sh=0.21, hipw=0.093)
D["teen"] = F._scaled(D["brother"], 1.05, hr=0.12, chest=0.135, sh=0.18)
D["grandpa"] = F._scaled(D["claude"], 0.92, chest=0.16, hr=0.104, sh=0.2, hipw=0.09)
D["farmer"] = D["father"]
D["aunt"] = D["mother"]
D["shopkeeper"] = F._scaled(D["claude"], 0.96, chest=0.175, sh=0.21, hipw=0.095)
D["postman"] = D["huan"]
D["kid girl"] = F._scaled(D["sister"], 0.9, hr=0.118, chest=0.115, sh=0.15)
D["kid boy"] = F._scaled(D["brother"], 0.92, hr=0.12, chest=0.125, sh=0.165)


def hat(R, d):
    """A wide straw hat on the head part."""
    hr = d["hr"]
    def build(m, g):
        m.cyl((0, 0, hr * 1.8), (0, 0, hr * 1.86), hr * 2.3, hr * 2.2, "straw", segs=20)
        m.cyl((0, 0, hr * 1.82), (0, 0, hr * 2.75), hr * 1.18, hr * 0.78, "straw", segs=16)
        m.cyl((0, 0, hr * 1.85), (0, 0, hr * 2.0), hr * 1.17, hr * 1.12, "straw_d", segs=16)
    R.part("hat", tuple(R.pivots["head"]), build, "head")


def hoe(R, d):
    """A hoe carried over the right shoulder, the blade hanging behind."""
    tl, sh = d["tl"], d["sh"]
    def build(m, g):
        a, b = Vector((sh * 1.0, 0.3, tl * 0.62)), Vector((sh * 0.95, -0.58, tl * 1.08))
        m.cyl(a, b, 0.016, 0.016, "wood", segs=6)
        m.cyl(b, b + Vector((0, -0.02, -0.06)), 0.03, 0.03, "steel_dark", segs=6)
        m.box(b + Vector((0, -0.02, -0.12)), (0.15, 0.012, 0.14), "steel_dark")
    R.part("tool", tuple(R.pivots["torso"]), build, "torso")


def fan(R, d):
    """A round palm-leaf fan in the right hand."""
    fa = d["fa"]
    def build(m, g):
        m.cyl((0, 0.02, -fa - 0.05), (0, 0.08, -fa - 0.05), 0.008, 0.008, "bamboo", segs=5)
        m.cyl((-0.006, 0.17, -fa - 0.05), (0.006, 0.17, -fa - 0.05), 0.1, 0.1, "straw", segs=14)
    R.part("fan", tuple(R.pivots["forearm R"]), build, "forearm R")


def satchel(R, d):
    """The postman's leather bag on the left hip, its strap across the chest."""
    tl, c = d["tl"], d["chest"]
    def build(m, g):
        m.box((-c * 1.15, 0.02, tl * 0.05), (0.07, 0.2, 0.17), "wood_d")
        m.box((-c * 1.18, 0.02, tl * 0.05 + 0.06), (0.075, 0.205, 0.05), "frame_dark")
        m.cyl((-c * 1.0, 0.0, tl * 0.1), (c * 0.55, c * 1.0, tl * 0.92), 0.012, 0.012, "wood_d", segs=5)
        m.cyl((-c * 1.0, 0.0, tl * 0.1), (c * 0.55, -c * 1.0, tl * 0.92), 0.012, 0.012, "wood_d", segs=5)
    R.part("bag", tuple(R.pivots["torso"]), build, "torso")


def apron(R, d):
    """The shopkeeper's cream apron over the jumper."""
    tl, c = d["tl"], d["chest"]
    def build(m, g):
        m.box((0, c * 1.02, tl * 0.32), (c * 1.5, 0.01, tl * 0.75), "cloth_cream")
    R.part("apron", tuple(R.pivots["torso"]), build, "torso")


EXTRAS = {"farmer": (hat, hoe), "grandpa": (fan,), "postman": (satchel,), "shopkeeper": (apron,)}
NAMES = ["grandpa", "granny", "farmer", "aunt", "shopkeeper", "postman", "kid girl", "kid boy", "driver", "woman", "young man", "jacket", "teen",
         # the owner's family for the New Year dinner (looks from the Chapter 02 film): parents, the elder brother, his wife
         # and their son and daughter, the owner and his wife
         "father", "mother", "huan", "wife", "son", "daughter", "me", "girl"]


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    c = bpy.data.collections.new("KIT villagers")
    bpy.context.scene.collection.children.link(c)
    K.palette_material()
    rigs = []
    for n in NAMES:
        R = F.person(c, n)
        for extra in EXTRAS.get(n, ()):
            extra(R, D[n])
        rigs.append(R)
    for m in list(bpy.data.materials):
        if m.name.startswith("slot:"):
            bpy.data.materials.remove(m)
    return rigs


def sheet(rigs):
    import style_lib as SL
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = 1800, 700
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("sheet")
    sc.world = w
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.8, 0.85, 0.9, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.5
    ld = bpy.data.lights.new("sun", "SUN")
    ld.energy = 4.5
    sun = bpy.data.objects.new("sun", ld)
    sc.collection.objects.link(sun)
    sun.rotation_mode = "QUATERNION"
    sun.rotation_quaternion = Vector((-0.4, -0.7, 0.6)).normalized().to_track_quat("Z", "Y")
    ng = SL.toon_group()
    ng.nodes["global lit"].outputs[0].default_value = (1.12, 1.03, 0.9, 1)
    bpy.ops.mesh.primitive_plane_add(size=60)
    bpy.context.object.data.materials.append(SL.toon("ground", (0.66, 0.62, 0.54, 1), var=0.3))
    cd = bpy.data.cameras.new("cam")
    cd.type = "ORTHO"
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    x = 0.0
    top = max(r.root["sv_height"] for r in rigs)
    for r in rigs:
        r.root.location = (x + 0.35, 0, 0)
        r.root.rotation_euler = (0, 0, math.radians(180 + 28))
        x += 0.8
    cd.ortho_scale = max(x, top * 1.25 * 1800 / 700) * 1.05
    cam.location = (x / 2, -20, top * 0.55 + 20 * math.tan(math.radians(6)))
    cam.rotation_euler = (math.radians(84), 0, 0)
    sc.render.filepath = os.path.join(HERE, "renders", "villagers.png")
    bpy.ops.render.render(write_still=True)
    print("SHEET", sc.render.filepath)


def export(rigs):
    objs = []
    for r in rigs:
        r.root.location = (0, 0, 0)
        r.root.rotation_euler = (0, 0, 0)
        objs.append(r.root)
        objs += list(r.parts.values())
    for o in bpy.context.view_layer.objects:
        o.select_set(o in objs)
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
                              export_materials="NONE", export_extras=True, export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=6, export_animations=False, export_cameras=False,
                              export_lights=False)
    tris = {r.name: sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in r.parts.values()) for r in rigs}
    print("EXPORTED", OUT_GLB, os.path.getsize(OUT_GLB), tris)


if __name__ == "__main__":
    rigs = build()
    if "--sheet" in argv:
        sheet(rigs)
    export(rigs)
