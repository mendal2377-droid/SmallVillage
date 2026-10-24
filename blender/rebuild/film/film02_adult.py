"""Chapter 02 (欢哥 · My Brother), beats 6 and 7: the hard years and now. Small stage sets, built only as far as the
camera sees, with painted backdrop cards; the symbolic moments are in the memory space (a void of one colour).
Each set stands at its own place in one empty scene; the shots show one at a time.

Beat 6, the hard years
  6A  a city office at night: 欢哥 at his desk under the towers' lit windows
  6B  the wedding: 欢哥 and his bride (his high-school classmate) before the red wall and the gold 囍; a bow, confetti
  6C  the baby: he rocks the bundle in his arms, his wife's head on his shoulder
  6D  his own events company: a lit stage, truss and coloured spotlights, rows of chairs; he directs on a walkie-talkie
  6E  past midnight: alone at a small desk, the clock at two, rubbing his eyes, working on
  6F  memory space, storm grey: the little brother stands small while a tower of paper grows round him to the sky
  6G  one lamp over the family table: father, mother, the sister, 欢哥 and the little one; heads down; then 欢哥 pushes
      an envelope across the table to his brother
  6H  memory space, dusk: the new house with a red 已售 (sold) sign; its windows go dark one by one
  6L  that year: the street locked down, every shop shuttered, a barrier and cones, a notice on the door, nobody
  6I  the covid year: the same stage, grey and empty, chairs stacked, one bare bulb; masked, he sits on the edge of the
      stage and a letter with a red stamp falls beside him
  (6J, the van driving home, is on the village road: film02_home.py)
  6K  the print shop: a hand on the printer's panel, paper coming out; he lifts a fresh sheet to check it, wipes his brow
Beat 7, now
  7A  a plane window above the clouds: the little brother, grown, turns to look out
  7K  the shop street: an old neighbour cannot lift a box onto her tricycle; 欢哥 comes out, lifts it on for her, waves
      her off
  7B  the street before the print shop: 欢哥 with his son and daughter, his wife in the doorway; a plane crosses the sky;
      he looks up, smiles and points
  7D  dusk: the camera rises from the shop over the small town while its windows light up, one after another, each
      with someone at their ordinary work (a noodle cook, a delivery rider, a street sweeper, a mother and child, a
      man at his desk), until the shop is one light among thousands

  blender -b --factory-startup --python blender/rebuild/film/film02_adult.py -- [--test] [--only 6A,6B]
Frames go to renders/film/ch02/adult/####.png.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

ARGS = F.argv()
TEST, ONLY = "--test" in ARGS, (ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None)
bpy.ops.wm.read_factory_settings(use_empty=True)
import film02_lib as L  # noqa: E402

sc = bpy.context.scene
sc.name = "Adult years"
F.render_settings(sc, samples=24)
F.K.palette_material()
F.refresh_palette("summer")
yaw_to, ease, lerp = F.yaw_to, F.ease, F.lerp
rng = random.Random(31)
T = F.SL.toon
PR = L.Props()
ng = F.SL.toon_group()
FONT = bpy.data.fonts.load(next(p for p in ("C:/Windows/Fonts/STZHONGS.TTF", "C:/Windows/Fonts/STSONG.TTF", "C:/Windows/Fonts/simhei.ttf") if os.path.exists(p)))

w = bpy.data.worlds.new("adult")
sc.world = w
bg = w.node_tree.nodes["Background"]
sd = bpy.data.lights.new("sun", "SUN")
sd.angle = math.radians(6)
sun = bpy.data.objects.new("sun", sd)
sc.collection.objects.link(sun)


def mood(void, strength, lit, shadow, sun_color, sun_energy, sun_rot=(50, 0, 200)):
    bg.inputs["Color"].default_value = (*void, 1)
    bg.inputs["Strength"].default_value = strength
    ng.nodes["global lit"].outputs[0].default_value = (*lit, 1)
    ng.nodes["global shadow"].inputs["B"].default_value = (*shadow, 1)
    sd.color, sd.energy = sun_color, sun_energy
    sun.rotation_euler = tuple(math.radians(a) for a in sun_rot)


def light(name, kind, loc, color, energy, groups, size=0.1):
    ld = bpy.data.lights.new(name, kind)
    ld.color, ld.energy = color, energy
    if kind == "AREA":
        ld.size = size
    else:
        ld.shadow_soft_size = size
    o = bpy.data.objects.new(name, ld)
    sc.collection.objects.link(o)
    o.location = loc
    return PR.add(name, o, groups)


def text(body, size, mat, loc, rot, groups, align="CENTER"):
    cu = bpy.data.curves.new(body, "FONT")
    cu.body = body
    cu.font = FONT
    cu.size = size
    cu.align_x = align
    cu.extrude = 0.004
    cu.materials.append(mat)
    o = bpy.data.objects.new(body, cu)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return PR.add(f"text {body}", o, groups)


def room(o, w_, d, h, wall, floor_c, groups, back=True, left=True, right=True):
    """a floor and walls round an origin; the front (-Y) is open to the camera"""
    PR.box("floor", o + Vector((0, 0, -0.01)), (w_, d, 0.02), floor_c, groups)
    if back:
        PR.box("back wall", o + Vector((0, d / 2, h / 2)), (w_, 0.08, h), wall, groups)
    if left:
        PR.box("left wall", o + Vector((-w_ / 2, 0, h / 2)), (0.08, d, h), wall, groups)
    if right:
        PR.box("right wall", o + Vector((w_ / 2, 0, h / 2)), (0.08, d, h), wall, groups)


def card(name, center, size, c_low, c_high, groups, yaw=0.0):
    """a painted backdrop: a vertical gradient that glows a little"""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    o_ = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].color, e[1].color = (*c_low, 1), (*c_high, 1)
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], em.inputs["Color"])
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs[0], o_.inputs["Surface"])
    o = PR.box(name, center, size, m, groups)
    o.rotation_euler = (0, 0, yaw)
    return o


def city(o, groups, night=True, n=26, depth=0.0):
    """a skyline card: towers with lit windows"""
    tower = T("tower night" if night else "tower day", (0.12, 0.14, 0.24) if night else (0.62, 0.66, 0.74))
    lit = L.emission_mat("lit window", (1.0, 0.82, 0.45), 1.3) if night else T("window day", (0.78, 0.86, 0.95))
    for k in range(n):
        x = (k - n / 2) * 1.6 + rng.uniform(-0.4, 0.4)
        hh = rng.uniform(4, 14)
        ww = rng.uniform(1.0, 1.5)
        y = o.y + rng.uniform(0, 3) + depth
        PR.box(f"tower {k}", Vector((o.x + x, y, o.z + hh / 2)), (ww, 1.0, hh), tower, groups)
        for j in range(int(hh / 0.9)):
            for i in range(int(ww / 0.45)):
                if rng.random() < (0.45 if night else 0.8):
                    PR.box("window", Vector((o.x + x - ww / 2 + 0.25 + i * 0.45, y - 0.51, o.z + 0.6 + j * 0.9)), (0.22, 0.02, 0.38), lit, groups)


# ---------------------------------------------------------------- materials
wall_cream, wall_white, floor_wood, floor_grey = T("wall cream", (0.86, 0.8, 0.68)), T("wall white", (0.9, 0.9, 0.88)), T("floor wood", (0.5, 0.34, 0.2)), T("floor grey", (0.45, 0.46, 0.48))
dark_wood, desk_m, metal, black = T("dark wood", (0.28, 0.17, 0.09)), T("desk", (0.55, 0.4, 0.26)), T("metal", (0.6, 0.62, 0.66)), T("black", (0.06, 0.06, 0.07))
red_wall, gold, red_lantern = T("red wall", (0.68, 0.08, 0.07)), T("gold", (0.95, 0.72, 0.25)), T("lantern", (0.85, 0.12, 0.08))
paper_m, cream_m = T("paper", (0.97, 0.96, 0.92), var=0.1), T("cream cloth", (0.95, 0.9, 0.8))
screen_m = L.emission_mat("screen", (0.55, 0.75, 1.0), 1.4)
bulb_m = L.emission_mat("bulb", (1.0, 0.85, 0.55), 5.0)

# ---------------------------------------------------------------- the sets
OFFICE, WED, NURSE, STAGE, DESK2, TABLE, SHOP, PLANE, STREET = (Vector((40.0 * k, 0, 0)) for k in range(9))
MEM = Vector((1000.0, 0, 0))

# 6A the city office at night
room(OFFICE, 6, 5, 3, wall_cream, floor_grey, "6A", back=False)
for dx in (-2.2, 2.2):  # the back wall with a wide window between
    PR.box("office wall", OFFICE + Vector((dx, 2.5, 1.5)), (1.6, 0.08, 3), wall_cream, "6A")
PR.box("office sill", OFFICE + Vector((0, 2.5, 0.4)), (2.8, 0.08, 0.8), wall_cream, "6A")
PR.box("office head", OFFICE + Vector((0, 2.5, 2.75)), (2.8, 0.08, 0.5), wall_cream, "6A")
card("night sky", OFFICE + Vector((0, 26, 8)), (80, 0.2, 30), (0.2, 0.22, 0.42), (0.03, 0.04, 0.12), "6A")
city(OFFICE + Vector((0, 12, -6)), "6A")
PR.box("office desk", OFFICE + Vector((-0.3, 0.9, 0.73)), (0.7, 1.4, 0.04), desk_m, "6A")
PR.box("office desk legs", OFFICE + Vector((-0.3, 0.9, 0.36)), (0.6, 1.3, 0.72), dark_wood, "6A")
mon = PR.box("monitor", OFFICE + Vector((-0.55, 0.9, 1.02)), (0.04, 0.55, 0.36), black, "6A")
PR.box("monitor glow", OFFICE + Vector((-0.52, 0.9, 1.02)), (0.01, 0.5, 0.31), screen_m, "6A")
PR.box("office chair", OFFICE + Vector((0.45, 0.9, 0.45)), (0.45, 0.45, 0.06), black, "6A")
PR.box("office chair back", OFFICE + Vector((0.7, 0.9, 0.75)), (0.05, 0.45, 0.6), black, "6A")
light("monitor light", "AREA", OFFICE + Vector((-0.35, 0.9, 1.05)), (0.6, 0.75, 1.0), 25, "6A", size=0.5).rotation_euler = (0, math.radians(90), 0)
light("desk lamp", "POINT", OFFICE + Vector((-0.4, 1.5, 1.4)), (1.0, 0.8, 0.5), 30, "6A")

# 6B the wedding
room(WED, 6, 4, 3.4, red_wall, T("carpet", (0.6, 0.1, 0.08)), "6B", left=False, right=False)
text("囍", 1.1, gold, WED + Vector((0, 1.94, 1.55)), (math.pi / 2, 0, 0), "6B")
lanterns = []
for dx in (-1.6, 1.6):
    lt = PR.ball("lantern", WED + Vector((dx, 1.5, 2.5)), 0.3, red_lantern, "6B")
    lt.scale = (1, 1, 0.8)
    PR.box("lantern tassel", WED + Vector((dx, 1.5, 2.12)), (0.04, 0.04, 0.22), gold, "6B")
    lanterns.append(lt)
confetti = []
for k in range(70):
    c = [gold, red_lantern, T("confetti pink", (1.0, 0.6, 0.7))][k % 3]
    o = PR.box(f"confetti {k}", (0, 0, 0), (0.035, 0.025, 0.003), c, "6B")
    confetti.append((o, Vector((rng.uniform(-1.6, 1.6), rng.uniform(-0.8, 0.8), 0)), rng.uniform(0, 1), rng.uniform(0, 6)))
light("wedding light", "AREA", WED + Vector((0, -1.5, 3.0)), (1.0, 0.85, 0.7), 300, "6B", size=3)

# 6C the baby, in a warm bedroom
room(NURSE, 5, 4, 3, T("wall peach", (0.9, 0.78, 0.66)), floor_wood, "6C", left=False)
PR.box("window frame", NURSE + Vector((-1.2, 1.97, 1.6)), (1.2, 0.06, 1.0), wall_white, "6C")
card("evening window", NURSE + Vector((-1.2, 1.94, 1.6)), (1.05, 0.02, 0.85), (1.0, 0.62, 0.35), (0.55, 0.45, 0.62), "6C")
PR.box("bed", NURSE + Vector((1.2, 1.0, 0.25)), (1.6, 2.0, 0.5), cream_m, "6C")
light("bedroom lamp", "POINT", NURSE + Vector((0.6, 0.3, 2.2)), (1.0, 0.8, 0.55), 80, "6C", size=0.3)
baby = PR.ball("baby bundle", (0, 0, 0), 1.0, T("swaddle", (0.98, 0.9, 0.82)), "6C")
baby.scale = (0.085, 0.16, 0.075)
bhead = PR.ball("baby head", (0, 0, 0), 0.055, T("baby skin", (0.98, 0.8, 0.68)), "6C")

# 6D / 6I the events stage, and 6E the small office of the company
room(STAGE, 14, 12, 7, T("hall wall", (0.18, 0.18, 0.22)), T("hall floor", (0.25, 0.25, 0.28)), "6D 6I")
PR.box("stage", STAGE + Vector((0, 3.6, 0.3)), (9, 3.4, 0.6), T("stage black", (0.12, 0.12, 0.14)), "6D 6I")
banner = card("banner", STAGE + Vector((0, 5.85, 3.0)), (8, 0.05, 3.2), (0.95, 0.45, 0.2), (0.35, 0.2, 0.6), "6D")
for dx in (-4.2, 4.2):
    PR.box("truss post", STAGE + Vector((dx, 2.2, 2.6)), (0.25, 0.25, 5.2), metal, "6D 6I")
PR.box("truss beam", STAGE + Vector((0, 2.2, 5.2)), (8.7, 0.25, 0.25), metal, "6D 6I")
beam_cols = [(1.0, 0.35, 0.6), (0.3, 0.6, 1.0), (1.0, 0.8, 0.3), (0.5, 1.0, 0.6)]
beams = []
for k, c in enumerate(beam_cols):
    x = -3 + k * 2
    m = bpy.data.materials.new(f"beam {k}")
    m.node_tree.nodes.clear()
    so = m.node_tree.nodes.new("ShaderNodeOutputMaterial")
    tr = m.node_tree.nodes.new("ShaderNodeBsdfTransparent")
    em = m.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*c, 1)
    em.inputs["Strength"].default_value = 1.0
    mx = m.node_tree.nodes.new("ShaderNodeMixShader")
    mx.inputs["Fac"].default_value = 0.22
    m.node_tree.links.new(tr.outputs[0], mx.inputs[1])
    m.node_tree.links.new(em.outputs[0], mx.inputs[2])
    m.node_tree.links.new(mx.outputs[0], so.inputs["Surface"])
    m.surface_render_method = "BLENDED"
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.9, radius2=0.08, depth=4.5)
    cone = PR.add(f"light beam {k}", bpy.context.object, "6D")
    cone.data.materials.append(m)
    cone.location = STAGE + Vector((x, 2.6, 2.9))
    beams.append(cone)
    light(f"spot {k}", "SPOT", STAGE + Vector((x, 2.2, 5.0)), c, 600, "6D", size=0.2).rotation_euler = (math.radians(-15), 0, 0)
chairs, stacked = [], []
chair_m = T("chair red", (0.6, 0.14, 0.14))
for r in range(4):
    for c in range(9):
        o = PR.box(f"chair {r} {c}", STAGE + Vector((-4 + c, -0.4 - r * 1.1, 0.25)), (0.5, 0.5, 0.5), chair_m, "6D")
        chairs.append(o)
for k in range(4):  # the covid year: the chairs stacked at the side
    for j in range(7):
        PR.box(f"stacked chair {k} {j}", STAGE + Vector((-6.0 + k * 0.7, -2.0, 0.25 + j * 0.32)), (0.5, 0.5, 0.3), chair_m, "6I")
light("hall fill", "AREA", STAGE + Vector((0, -6, 6)), (0.8, 0.8, 1.0), 400, "6D", size=6)
cord = PR.stick("bulb cord", 0.006, black, "6I")
bare = PR.ball("bare bulb", (0, 0, 0), 0.07, bulb_m, "6I")
bare_light = light("bare bulb light", "POINT", (0, 0, 0), (1.0, 0.82, 0.55), 420, "6I", size=0.05)
letter = PR.box("letter", (0, 0, 0), (0.3, 0.42, 0.004), paper_m, "6I")
stamp = PR.ball("red stamp", (0, 0, 0.004), 0.04, T("stamp red", (0.8, 0.08, 0.06)), "6I", sub=2)
stamp.scale = (1, 1, 0.08)
stamp.parent = letter
stamp.location = (0.04, -0.07, 0.003)

room(DESK2, 4, 3.5, 3, T("wall grey", (0.7, 0.7, 0.68)), floor_grey, "6E")
card("night window", DESK2 + Vector((1.0, 1.72, 1.7)), (1.0, 0.04, 0.9), (0.1, 0.12, 0.25), (0.02, 0.03, 0.08), "6E")
PR.box("desk 2", DESK2 + Vector((0, 0.3, 0.73)), (1.4, 0.7, 0.04), desk_m, "6E")
PR.box("desk 2 legs", DESK2 + Vector((0, 0.3, 0.36)), (1.3, 0.6, 0.72), dark_wood, "6E")
for k in range(5):
    PR.box(f"paper pile {k}", DESK2 + Vector((-0.5 + k * 0.08, 0.2, 0.78 + k * 0.03)), (0.3, 0.22, 0.03), paper_m, "6E")
PR.box("laptop 2", DESK2 + Vector((0.15, 0.3, 0.76)), (0.34, 0.24, 0.015), metal, "6E")
lap_screen = PR.box("laptop 2 screen", DESK2 + Vector((0.15, 0.17, 0.88)), (0.34, 0.012, 0.22), metal, "6E")
lap_screen.rotation_euler = (math.radians(12), 0, 0)
light("laptop glow", "AREA", DESK2 + Vector((0.15, 0.25, 1.0)), (0.6, 0.75, 1.0), 12, "6E", size=0.3).rotation_euler = (math.radians(-90), 0, 0)
clock_face = PR.add("clock", bpy.data.objects.new("clock", bpy.data.meshes.new("clock")), "6E")
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.2, depth=0.03, location=DESK2 + Vector((-1.0, 1.72, 2.1)), rotation=(math.pi / 2, 0, 0))
clock = PR.add("clock face", bpy.context.object, "6E")
clock.data.materials.append(wall_white)
for k, (ang, ln) in enumerate(((math.radians(60), 0.11), (0.0, 0.16))):  # two o'clock: hour hand at 60 degrees, minute hand at 12
    s = PR.stick(f"clock hand {k}", 0.008, black, "6E")
    c0 = DESK2 + Vector((-1.0, 1.69, 2.1))
    L.set_stick(s, c0, c0 + Vector((math.sin(ang) * ln, 0, math.cos(ang) * ln)))
light("desk 2 lamp", "POINT", DESK2 + Vector((-0.4, 0.5, 1.35)), (1.0, 0.8, 0.5), 35, "6E", size=0.1)
PR.ball("desk 2 bulb", DESK2 + Vector((-0.5, 0.35, 1.25)), 0.04, bulb_m, "6E")

# 6F / 6H the memory space: a floor of one colour into the void
mem_floor_m = T("memory floor", (0.6, 0.62, 0.68), var=0.1)
PR.box("memory floor", MEM + Vector((0, 0, -0.01)), (400, 400, 0.02), mem_floor_m, "6F 6H")
sheets = []
for k in range(260):  # the paper tower and smaller drifts of paper round him
    if k < 200:
        c = MEM + [Vector((1.0, 0.8, 0)), Vector((-1.2, 1.4, 0)), Vector((0.2, 2.6, 0))][k % 3]
        z = (k // 3) * [0.13, 0.08, 0.1][k % 3]
    else:
        a = rng.uniform(0, math.tau)
        c = MEM + Vector((math.cos(a) * rng.uniform(0.8, 2.2), math.sin(a) * rng.uniform(0.8, 2.2), 0))
        z = rng.uniform(0, 0.6)
    o = PR.box(f"sheet {k}", (0, 0, 0), (0.7, 0.5, 0.05), paper_m, "6F")
    sheets.append((o, c, z, rng.uniform(-0.25, 0.25), k))
cloud_m = T("storm cloud", (0.32, 0.34, 0.4), var=0.2)
storm = []
for k in range(26):
    o = PR.ball(f"storm {k}", MEM + Vector((rng.uniform(-4, 5), rng.uniform(-1, 4), 9 + rng.uniform(0, 2))), rng.uniform(1.0, 2.0), cloud_m, "6F")
    storm.append((o, o.location.copy()))
HOUSE = MEM + Vector((0, 60, 0))
PR.box("new house", HOUSE + Vector((0, 0, 3.0)), (6, 5, 6), T("house white", (0.92, 0.9, 0.86)), "6H")
PR.box("new house roof", HOUSE + Vector((0, 0, 6.15)), (6.4, 5.4, 0.3), T("house roof", (0.55, 0.25, 0.2)), "6H")
house_windows = []
for j in range(2):
    for i in range(3):
        o = PR.box(f"house window {i} {j}", HOUSE + Vector((-1.8 + i * 1.8, -2.52, 1.6 + j * 2.6)), (1.0, 0.04, 1.1), L.emission_mat(f"house light {i}{j}", (1.0, 0.8, 0.45), 1.2), "6H")
        house_windows.append(o)
PR.box("house door", HOUSE + Vector((0, -2.52, 0.95)), (1.0, 0.04, 1.9), T("house door", (0.45, 0.3, 0.2)), "6H")
PR.box("sold sign post", HOUSE + Vector((2.0, -4.0, 0.6)), (0.06, 0.06, 1.2), dark_wood, "6H")
PR.box("sold sign", HOUSE + Vector((2.0, -4.04, 1.2)), (0.9, 0.04, 0.5), T("sign red", (0.78, 0.1, 0.08)), "6H")
text("已售", 0.3, T("sign white", (1, 1, 1)), HOUSE + Vector((2.0, -4.08, 1.08)), (math.pi / 2, 0, 0), "6H")

# 6G the family table under one lamp
room(TABLE, 6, 5, 3, T("wall dim", (0.62, 0.56, 0.48)), floor_wood, "6G")
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.75, depth=0.05, location=TABLE + Vector((0, 0.3, 0.75)))
PR.add("round table", bpy.context.object, "6G").data.materials.append(dark_wood)
PR.box("table foot", TABLE + Vector((0, 0.3, 0.37)), (0.12, 0.12, 0.74), dark_wood, "6G")
bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.28, radius2=0.06, depth=0.18, location=TABLE + Vector((0, 0.3, 1.95)))
PR.add("lamp shade", bpy.context.object, "6G").data.materials.append(T("shade green", (0.25, 0.4, 0.3)))
PR.stick("lamp cord", 0.006, black, "6G").location = TABLE + Vector((0, 0.3, 2.5))
PR.ball("table bulb", TABLE + Vector((0, 0.3, 1.86)), 0.045, bulb_m, "6G")
light("table lamp", "POINT", TABLE + Vector((0, 0.3, 1.8)), (1.0, 0.78, 0.48), 90, "6G", size=0.08)
envelope = PR.box("envelope", (0, 0, 0), (0.22, 0.12, 0.012), T("envelope", (0.8, 0.66, 0.42)), "6G")
stools = []
SEATS = {"father": (0, 1.25, math.pi), "mother": (0.75, 1.0, math.pi + 0.7), "sister_adult": (-0.75, 1.0, math.pi - 0.7),
         "huan": (1.0, 0.25, math.pi / 2), "me": (-1.0, 0.25, -math.pi / 2)}
for k, (x, y, yaw) in SEATS.items():
    PR.box(f"stool {k}", TABLE + Vector((x, y, 0.22)), (0.36, 0.36, 0.44), T("stool", (0.45, 0.3, 0.18)), "6G")

# 6K the print shop
room(SHOP, 6, 4.5, 3.2, T("shop wall", (0.85, 0.85, 0.8)), floor_grey, "6K", right=False)
card("street outside", SHOP + Vector((3.6, 0.5, 1.6)), (0.05, 3.5, 3.2), (0.86, 0.82, 0.72), (0.6, 0.75, 0.9), "6K")
for j in range(3):  # shelves of paper reams in many colours
    PR.box(f"shelf {j}", SHOP + Vector((-1.4, 2.0, 0.5 + j * 0.6)), (2.4, 0.4, 0.04), dark_wood, "6K")
    for i in range(9):
        c = [(0.95, 0.95, 0.92), (0.95, 0.85, 0.5), (0.6, 0.8, 0.95), (0.95, 0.6, 0.6), (0.7, 0.9, 0.7)][(i + j) % 5]
        PR.box(f"ream {i} {j}", SHOP + Vector((-2.4 + i * 0.25, 2.0, 0.6 + j * 0.6)), (0.22, 0.3, 0.16), T(f"ream {(i + j) % 5}", c), "6K")
PR.box("printer", SHOP + Vector((0.6, 1.3, 0.55)), (1.4, 0.8, 1.1), T("printer", (0.82, 0.83, 0.85)), "6K")
PR.box("printer top", SHOP + Vector((0.6, 1.3, 1.12)), (1.4, 0.8, 0.06), T("printer top", (0.25, 0.27, 0.3)), "6K")
PR.box("printer panel", SHOP + Vector((1.1, 0.88, 0.95)), (0.3, 0.02, 0.18), screen_m, "6K")
PR.box("output tray", SHOP + Vector((0.6, 0.72, 0.62)), (0.5, 0.4, 0.02), T("tray", (0.35, 0.36, 0.4)), "6K")
prints = [PR.box(f"print {k}", (0, 0, 0), (0.3, 0.42, 0.003), paper_m, "6K") for k in range(40)]
PR.box("work table", SHOP + Vector((-1.2, 0.3, 0.42)), (1.2, 0.7, 0.84), desk_m, "6K")
light("shop light", "AREA", SHOP + Vector((0, 0.5, 3.0)), (1.0, 0.95, 0.85), 250, "6K", size=3)

# 7A the plane window above the clouds
cabin_m = T("cabin", (0.88, 0.87, 0.84))
cab = PR.box("cabin wall", PLANE + Vector((0, 1.0, 1.3)), (3.0, 0.12, 2.0), cabin_m, "7A")
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.22, depth=0.6, location=PLANE + Vector((0, 1.0, 1.35)), rotation=(math.pi / 2, 0, 0))
hole = bpy.context.object
hole.scale = (1, 1.45, 1)
bm = cab.modifiers.new("window", "BOOLEAN")
bm.object = hole
bm.operation = "DIFFERENCE"
hole.hide_render = True
hole.hide_viewport = True
PR.add("window cutter", hole, "")
bpy.ops.mesh.primitive_torus_add(major_radius=0.22, minor_radius=0.03, location=PLANE + Vector((0, 0.93, 1.35)), rotation=(math.pi / 2, 0, 0))
rim = PR.add("window rim", bpy.context.object, "7A")
rim.scale = (1, 1.45, 1)
rim.data.materials.append(T("rim", (0.95, 0.95, 0.94)))
card("high sky", PLANE + Vector((0, 30, 5)), (80, 0.2, 40), (0.95, 0.85, 0.7), (0.3, 0.5, 0.85), "7A")
cloud_white = T("cloud white", (1.0, 1.0, 1.0), var=0.15)
sky_clouds = []
for k in range(30):
    o = PR.ball(f"sky cloud {k}", (0, 0, 0), rng.uniform(1.2, 2.6), cloud_white, "7A")
    o.scale = (1.6, 1.0, 0.55)
    sky_clouds.append((o, Vector((rng.uniform(-25, 25), rng.uniform(12, 26), rng.uniform(-1.5, 1.2)))))
city(PLANE + Vector((0, 40, -26)), "7A", night=False, n=20)
PR.box("seat back", PLANE + Vector((0.62, 0.62, 0.95)), (0.12, 0.55, 0.9), T("seat blue", (0.18, 0.28, 0.5)), "7A")
PR.box("seat", PLANE + Vector((0.35, 0.62, 0.45)), (0.55, 0.5, 0.12), T("seat blue", (0.18, 0.28, 0.5)), "7A")

# 7B the street before the print shop
PR.box("street", STREET + Vector((0, -2, -0.01)), (30, 14, 0.02), T("street", (0.5, 0.5, 0.5)), "7B 6L")
PR.box("pavement", STREET + Vector((0, 1.5, 0.05)), (30, 3, 0.1), T("pavement", (0.72, 0.7, 0.66)), "7B 6L")
PR.box("shop facade", STREET + Vector((0, 3.4, 3.0)), (6, 0.4, 6), T("facade", (0.92, 0.88, 0.8)), "7B 6L")
PR.box("shop door", STREET + Vector((0, 3.18, 1.25)), (2.4, 0.06, 2.5), T("shop dark", (0.25, 0.27, 0.3)), "7B")
PR.box("shop sign", STREET + Vector((0, 3.12, 3.1)), (5.0, 0.08, 0.8), T("sign blue", (0.15, 0.3, 0.6)), "7B")
text("图文 · 印刷", 0.5, T("sign letters", (1, 1, 0.95)), STREET + Vector((0, 3.05, 2.9)), (math.pi / 2, 0, 0), "7B")
for k, dx in enumerate((-6.5, 6.5, -12.5, 12.5)):
    c = [(0.85, 0.75, 0.6), (0.75, 0.82, 0.86), (0.9, 0.82, 0.78), (0.8, 0.85, 0.75)][k]
    PR.box(f"neighbour {k}", STREET + Vector((dx, 3.6, 3.5 + k * 0.3)), (5.8, 0.6, 7 + k * 0.6), T(f"neighbour {k}", c), "7B 6L")
card("town sky", STREET + Vector((0, 40, 15)), (120, 0.2, 50), (0.98, 0.9, 0.78), (0.45, 0.62, 0.9), "7B 6L")
plane_m = T("plane", (0.96, 0.96, 0.97))
jet = bpy.data.objects.new("film:jet", None)
sc.collection.objects.link(jet)
PR.add("jet", jet, "7B")
for nm, loc, size in (("fuselage", (0, 0, 0), (5.4, 0.75, 0.75)), ("wings", (0.3, 0, 0), (1.3, 6.3, 0.12)), ("tail", (-2.4, 0, 0.68), (0.9, 0.12, 1.2)), ("stab", (-2.4, 0, 0.15), (0.6, 2.1, 0.09))):
    PR.box(f"jet {nm}", loc, size, plane_m, "7B").parent = jet
trail = PR.stick("contrail", 0.12, T("trail", (1, 1, 1), var=0.0), "7B")
# 6L that year: every shop shuttered, a barrier across the street, cones, a notice; nobody
shutter_m, rib_m = T("shutter", (0.62, 0.64, 0.66)), T("shutter rib", (0.48, 0.5, 0.52))
for k, dx in enumerate((0.0, -6.5, 6.5, -12.5, 12.5)):
    y = 3.17 if k == 0 else 3.27
    PR.box(f"shutter {k}", STREET + Vector((dx, y, 1.3)), (2.6 if k == 0 else 3.2, 0.05, 2.6), shutter_m, "6L")
    for j in range(9):
        PR.box(f"shutter rib {k} {j}", STREET + Vector((dx, y - 0.03, 0.2 + j * 0.28)), (2.6 if k == 0 else 3.2, 0.02, 0.03), rib_m, "6L")
stripe_r, stripe_w = T("barrier red", (0.82, 0.12, 0.1)), T("barrier white", (0.96, 0.96, 0.94))
for i in range(10):
    PR.box(f"barrier {i}", STREET + Vector((-4.5 + i * 1.0, -2.8, 0.9)), (1.0, 0.08, 0.16), stripe_r if i % 2 else stripe_w, "6L")
for dx in (-4.9, 4.9):
    PR.box("barrier leg", STREET + Vector((dx, -2.8, 0.45)), (0.08, 0.5, 0.9), stripe_w, "6L")
for k, dx in enumerate((-3.0, 0.6, 3.6)):
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.18, radius2=0.03, depth=0.55, location=STREET + Vector((dx, -1.9 + k * 0.2, 0.28)))
    PR.add(f"cone {k}", bpy.context.object, "6L").data.materials.append(T("cone orange", (0.95, 0.45, 0.1)))
PR.box("notice", STREET + Vector((-0.3, 3.12, 1.55)), (0.5, 0.02, 0.7), T("notice paper", (0.97, 0.96, 0.92)), "6L")
PR.box("notice stamp", STREET + Vector((-0.2, 3.105, 1.35)), (0.12, 0.01, 0.12), T("notice red", (0.8, 0.1, 0.08)), "6L")
leaf_m = T("dry leaf", (0.6, 0.45, 0.25))
leaves = [PR.box(f"blown leaf {k}", (0, 0, 0), (0.08, 0.05, 0.005), leaf_m, "6L") for k in range(6)]
# 7K the neighbour's cargo tricycle and the box
TRI = STREET + Vector((1.3, -0.5, 0))
tri_m, box7_m = T("tricycle", (0.25, 0.45, 0.6)), T("cardboard", (0.72, 0.55, 0.35))
PR.box("tricycle bed", TRI + Vector((0, 0, 0.55)), (1.0, 0.75, 0.08), tri_m, "7K 7D")
for dy in (-0.38, 0.38):
    PR.box("tricycle side", TRI + Vector((0, dy, 0.7)), (1.0, 0.04, 0.25), tri_m, "7K 7D")
PR.box("tricycle front", TRI + Vector((0.5, 0, 0.7)), (0.04, 0.75, 0.25), tri_m, "7K 7D")
PR.box("tricycle stem", TRI + Vector((0.95, 0, 0.75)), (0.05, 0.05, 0.6), black, "7K 7D")
PR.box("tricycle bars", TRI + Vector((0.95, 0, 1.05)), (0.05, 0.6, 0.04), black, "7K 7D")
for k, (dx, dy) in enumerate(((-0.3, -0.42), (-0.3, 0.42), (0.95, 0.0))):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.25, depth=0.07, location=TRI + Vector((dx, dy, 0.25)), rotation=(math.pi / 2, 0, 0))
    PR.add(f"tricycle wheel {k}", bpy.context.object, "7K 7D").data.materials.append(black)
for k in range(2):
    PR.box(f"tricycle load {k}", TRI + Vector((-0.2 + k * 0.4, 0.15, 0.79)), (0.36, 0.36, 0.4), box7_m, "7K 7D")
heavy = PR.box("heavy box", (0, 0, 0), (0.45, 0.4, 0.38), box7_m, "7K 7D")

# 7D the town at dusk: blocks of houses round the street, their windows lighting up from the shop outwards
town_m = [T(f"town {k}", c) for k, c in enumerate(((0.78, 0.72, 0.64), (0.7, 0.72, 0.76), (0.82, 0.76, 0.7), (0.66, 0.6, 0.56)))]
roof_m, dark_win, lit_win = T("town roof", (0.4, 0.36, 0.36)), T("dark window", (0.2, 0.22, 0.3)), L.emission_mat("lit town window", (1.0, 0.78, 0.42), 1.4)
town_windows = []
_quads = {"dark": []}


def merged(name, boxes, mat, groups):
    """many boxes (center, size) as one mesh"""
    vs, fs = [], []
    for c, (sx, sy, sz) in boxes:
        i = len(vs)
        for dx in (-0.5, 0.5):
            for dy in (-0.5, 0.5):
                for dz in (-0.5, 0.5):
                    vs.append((c.x + dx * sx, c.y + dy * sy, c.z + dz * sz))
        fs += [(i, i + 1, i + 3, i + 2), (i + 4, i + 6, i + 7, i + 5), (i, i + 4, i + 5, i + 1),
               (i + 2, i + 3, i + 7, i + 6), (i, i + 2, i + 6, i + 4), (i + 1, i + 5, i + 7, i + 3)]
    return PR.mesh(name, vs, fs, mat, groups)


for gx in range(-6, 7):
    for gy in range(-4, 9):
        cx, cy = STREET.x + gx * 14 + rng.uniform(-2, 2), 10 + gy * 14 + rng.uniform(-2, 2)
        if abs(cx - STREET.x) < 17 and cy < 10:
            continue  # the shop street, and the open square south of it where the camera rises
        w_, d_, h_ = rng.uniform(7, 11), rng.uniform(7, 10), rng.choice((6.5, 6.5, 9.5, 9.5, 12.5))  # a small town: two to four floors
        PR.box("town house", Vector((cx, cy, h_ / 2)), (w_, d_, h_), town_m[(gx + gy) % 4], "7D")
        PR.box("town roof", Vector((cx, cy, h_ + 0.1)), (w_ + 0.3, d_ + 0.3, 0.2), roof_m, "7D")
        for j in range(int(h_ / 3)):
            for i in range(int(w_ / 2.2)):
                p = Vector((cx - w_ / 2 + 1.2 + i * 2.2, cy - d_ / 2 - 0.04, 1.6 + j * 3))
                _quads["dark"].append((p, (1.1, 0.04, 1.3)))
                band = int(max(0.0, (p - STREET).length + rng.uniform(-6, 6)) / 6)
                _quads.setdefault(band, []).append((p - Vector((0, 0.02, 0)), (1.1, 0.04, 1.3)))
merged("town windows", _quads.pop("dark"), dark_win, "7D")
for band, boxes in _quads.items():  # the lit windows in rings of distance from the shop, switched on ring by ring
    town_windows.append((merged(f"town lights {band}", boxes, lit_win, "7D"), band * 6 + 3))
PR.box("town ground", STREET + Vector((0, 40, -0.02)), (240, 240, 0.02), T("town ground", (0.42, 0.42, 0.44)), "7D")
# the street's own lights and people: lit upper windows on the neighbours with figures in them, the shop lit inside,
# lamp posts, a noodle stall with steam
for k, dx in enumerate((-6.5, 6.5, -12.5, 12.5)):
    for i in range(2):
        PR.box(f"neighbour window {k} {i}", STREET + Vector((dx - 1.2 + i * 2.4, 3.27, 4.6)), (1.4, 0.04, 1.3), lit_win, "7D")
fig_m = T("figure in window", (0.12, 0.1, 0.12))
for dx, dz, sc_ in ((-7.7, 0.0, 1.0), (-7.3, -0.25, 0.65), (5.3, 0.0, 1.0), (13.7, 0.0, 1.0), (-11.3, 0.0, 1.0)):
    PR.box("window figure body", STREET + Vector((dx, 3.3, 4.25 + dz + 0.25 * sc_)), (0.32 * sc_, 0.02, 0.55 * sc_), fig_m, "7D")
    PR.ball("window figure head", STREET + Vector((dx, 3.3, 4.25 + dz + 0.68 * sc_)), 0.13 * sc_, fig_m, "7D", sub=1)
PR.box("desk in window", STREET + Vector((5.3, 3.28, 4.15)), (0.9, 0.03, 0.12), fig_m, "7D")
PR.box("shop lit", STREET + Vector((0, 3.15, 1.25)), (2.3, 0.04, 2.4), L.emission_mat("shop glow", (1.0, 0.86, 0.6), 1.1), "7D")
for dx in (-8.0, 8.0):
    PR.box("lamp post", STREET + Vector((dx, -0.3, 2.2)), (0.1, 0.1, 4.4), black, "7D")
    PR.ball("lamp", STREET + Vector((dx, -0.3, 4.45)), 0.18, bulb_m, "7D")
    light(f"street lamp {dx}", "POINT", STREET + Vector((dx, -0.3, 4.2)), (1.0, 0.8, 0.5), 300, "7D", size=0.2)
STALL = STREET + Vector((-4.6, -0.9, 0))
PR.box("noodle cart", STALL + Vector((0, 0, 0.5)), (1.4, 0.7, 1.0), T("cart", (0.7, 0.2, 0.15)), "7D")
PR.box("cart canopy", STALL + Vector((0, 0, 2.1)), (1.7, 1.1, 0.06), T("canopy", (0.95, 0.85, 0.5)), "7D")
for dx in (-0.8, 0.8):
    PR.box("cart pole", STALL + Vector((dx, -0.5, 1.55)), (0.04, 0.04, 1.1), black, "7D")
PR.ball("pot", STALL + Vector((0.2, 0.05, 1.08)), 0.2, metal, "7D")
light("stall lamp", "POINT", STALL + Vector((0, -0.2, 1.9)), (1.0, 0.75, 0.45), 120, "7D", size=0.1)
steam = [PR.ball(f"steam {k}", (0, 0, 0), 0.12, L.emission_mat(f"steam {k}", (0.95, 0.95, 0.95), 0.6), "7D", sub=1) for k in range(5)]
broom = PR.stick("broom", 0.015, T("broom", (0.55, 0.4, 0.2)), "7D")
scooter = PR.box("scooter", (0, 0, 0), (1.3, 0.3, 0.45), T("scooter", (0.15, 0.55, 0.45)), "7D")
deliv = PR.box("delivery box", (0, 0, 0), (0.42, 0.42, 0.42), T("delivery", (0.95, 0.75, 0.15)), "7D")

# 6I his mask
mask = PR.box("mask", (0, 0, 0), (0.15, 0.03, 0.085), T("mask blue", (0.65, 0.82, 0.92)), "6I")

# ---------------------------------------------------------------- the cast
people = bpy.data.collections.new("film people")
sc.collection.children.link(people)
NAMES = ("huan", "wife", "groom", "bride", "me", "father", "mother", "sister_adult", "son", "daughter",
         "granny", "cook", "rider", "sweeper")
P_ = {n: L.person(people, n) for n in NAMES}
claude = F.claude_creature(people, 1.0)
CAST = tuple(P_.values()) + (claude,)
cam = L.camera("adult", 30)


def only(*names, claude_on=False):
    for n, p in P_.items():
        if n not in names:
            L.offstage(p)
    if not claude_on:
        L.offstage(claude)


def type_(p, t, speed=14):
    for s, k in (("L", -1), ("R", 1)):
        p.parts[f"arm {s}"].rotation_euler = (0.95, k * 0.25, 0)
        p.parts[f"forearm {s}"].rotation_euler = (0.65 + 0.06 * math.sin(t * speed + k), k * 0.35, 0)


def seat(p, at, yaw, seat_h=0.45):
    d = F.DIMS[p.kind]
    L.place(p, at.x, at.y, yaw, at.z + seat_h - d["hip"] + 0.03)
    L.sit(p, 0.0)


def s6a(f, n):
    t, k = f / F.FPS, f / n
    h = P_["huan"]
    only("huan")
    seat(h, OFFICE + Vector((0.45, 0.9, 0)), yaw_to(-1, 0))
    type_(h, t)
    h.parts["torso"].rotation_euler.x = -0.1
    h.parts["head"].rotation_euler.x = -0.05
    L.aim(cam, OFFICE + Vector((1.9 - k * 0.3, -1.6 + k * 0.4, 1.35)), OFFICE + Vector((0.1, 1.4, 1.2)), lens=30)


def s6b(f, n):
    t, k = f / F.FPS, f / n
    g, b = P_["groom"], P_["bride"]
    only("groom", "bride", claude_on=True)
    L.place(g, WED.x - 0.38, 0.7, math.pi, 0.0)
    L.place(b, WED.x + 0.38, 0.7, math.pi, 0.0)
    bow = math.sin(min(1, max(0, (t - 0.8) / 1.4)) * math.pi)
    for p in (g, b):
        F.biped(p, t, 0, 0)
        p.parts["torso"].rotation_euler.x = -0.55 * bow
        p.parts["head"].rotation_euler.x = -0.2 * bow
    look = ease((t - 2.5) / 0.4)
    L.head_turn(g, -0.6 * look)
    L.head_turn(b, 0.6 * look)
    b.parts["arm R"].rotation_euler = (0.3, 0.35, 0)  # her arm through his
    g.parts["arm L"].rotation_euler = (0.2, -0.15, 0)
    L.place(claude, WED.x + 1.05, 0.15, math.pi - 0.4, 0.0)
    claude.root.scale = (0.8, 0.8, 0.8)
    F.creature(claude, t, 0, 0, hop=0.06 * abs(math.sin(t * 4)) if t > 2.5 else 0)
    for o, off, ph, sp in confetti:
        r = (t * 0.28 + ph) % 1
        o.location = WED + Vector((0, 0.6, 0)) + off + Vector((math.sin(t * 1.5 + sp) * 0.2, 0, 3.0 - r * 3.0))
        o.rotation_euler = (t * 3 + sp, t * 2, sp)
    for k_, lt in enumerate(lanterns):
        lt.rotation_euler = (0, math.sin(t * 1.2 + k_) * 0.06, 0)
    L.aim(cam, WED + Vector((0.0, -3.6 + k * 0.5, 1.35)), WED + Vector((0, 0.8, 1.35)), lens=32)


def s6c(f, n):
    t, k = f / F.FPS, f / n
    h, wf = P_["huan"], P_["wife"]
    only("huan", "wife")
    sway = math.sin(t * 1.6) * 0.06
    L.place(h, NURSE.x - 0.1, 0.4, math.pi + sway, 0.0)
    F.biped(h, t, 0, 0)
    for s, kk in (("L", -1), ("R", 1)):
        h.parts[f"arm {s}"].rotation_euler = (0.55, kk * 0.2, 0)
        h.parts[f"forearm {s}"].rotation_euler = (1.0, kk * 0.55, 0)
    h.parts["head"].rotation_euler.x = -0.4  # looking down at the baby
    bpy.context.view_layer.update()
    mid = (L.hand(h, "L") + L.hand(h, "R")) / 2
    baby.location = mid + Vector((0, -0.02, 0.05))
    baby.rotation_euler = (0, 0, math.pi / 2 + sway)
    bhead.location = baby.location + Vector((-0.13, -0.01, 0.04))
    L.place(wf, NURSE.x + 0.42, 0.55, math.pi - 0.35, 0.0)
    F.biped(wf, t, 0, 0)
    wf.parts["head"].rotation_euler = (-0.2, -0.3, 0)  # her head towards his shoulder
    wf.parts["arm R"].rotation_euler = (0.5, 0.6, 0)
    L.aim(cam, NURSE + Vector((-0.5, -2.4 + k * 0.4, 1.45)), NURSE + Vector((0.1, 0.5, 1.15)), lens=34)


def s6d(f, n):
    t, k = f / F.FPS, f / n
    h = P_["huan"]
    only("huan")
    L.place(h, STAGE.x + 0.8, 1.2, yaw_to(-0.3, 1), 0.6)
    F.biped(h, t, 0, 0)
    h.parts["arm R"].rotation_euler = (2.2, -0.2, 0)   # the walkie-talkie at his mouth
    h.parts["forearm R"].rotation_euler = (1.7, 0, 0)
    h.parts["arm L"].rotation_euler = (2.3 + 0.1 * math.sin(t * 2), 0.3, 0)  # pointing up at the truss
    for k_, c in enumerate(beams):
        c.rotation_euler = (math.sin(t * 0.9 + k_) * 0.25, math.cos(t * 0.7 + k_ * 2) * 0.25, 0)
    L.aim(cam, STAGE + Vector((2.0 - k * 1.0, -6.2 + k * 1.2, 2.0)), STAGE + Vector((0.2, 2.6, 1.9)), lens=26)


def s6e(f, n):
    t, k = f / F.FPS, f / n
    h = P_["huan"]
    only("huan")
    seat(h, DESK2 + Vector((0.1, 0.9, 0)), math.pi)
    rub = math.sin(min(1, max(0, (t - 0.8) / 1.6)) * math.pi)
    type_(h, t)
    h.parts["arm L"].rotation_euler = (lerp(0.95, 2.1, rub), -0.25, 0)  # rubbing his eyes under the glasses
    h.parts["forearm L"].rotation_euler = (lerp(0.65, 1.9, rub), -0.35 + 0.3 * rub, 0)
    h.parts["torso"].rotation_euler.x = -0.18
    h.parts["head"].rotation_euler.x = -0.15 - 0.15 * rub
    L.aim(cam, DESK2 + Vector((0.5, -1.7, 1.35)), DESK2 + Vector((-0.2, 0.9, 1.3)), lens=30)


def s6f(f, n):
    t, k = f / F.FPS, f / n
    m = P_["me"]
    only("me", claude_on=True)
    L.place(m, MEM.x, MEM.y, math.pi, 0.0)
    F.biped(m, t, 0, 0)
    m.parts["head"].rotation_euler.x = -0.35
    m.parts["torso"].rotation_euler.x = -0.08
    grow = ease(t / 4.2)
    for o, c, z, rot, i in sheets:
        if i < 200:
            show = i / 200 < grow
            o.location = c + Vector((math.sin(i * 0.7) * 0.03, math.cos(i * 0.9) * 0.03, z))
        else:
            show = (i - 200) / 60 < grow * 1.5
            o.location = c + Vector((0, 0, z * 0.1 + 0.01))
        o.hide_render = not show
        o.rotation_euler = (0, 0, rot + i * 0.01)
    for o, home in storm:
        o.location = home + Vector((math.sin(t * 0.3 + home.x) * 0.4, 0, -1.5 * ease(t / 5)))
    L.place(claude, MEM.x - 1.6, MEM.y - 0.4, math.pi - 0.6, 0.0)
    claude.root.scale = (1, 1, 1)
    F.creature(claude, t, 0, 0, lean=-0.1)
    # from his face, the camera draws back and tilts up the tower
    L.aim(cam, MEM + Vector((0.3, -7.5 - k * 1.5, 1.1)), MEM + Vector((0.1, 1.0, 1.5 + ease(k) * 2.3)), lens=22)


def s6g(f, n):
    t, k = f / F.FPS, f / n
    names = ("father", "mother", "sister_adult", "huan", "me")
    only(*names)
    for nm in names:
        x, y, yaw = SEATS[nm]
        p = P_[nm]
        seat(p, TABLE + Vector((x, y, 0)), yaw, 0.44)
        p.parts["head"].rotation_euler.x = -0.3
        for s in ("L", "R"):
            p.parts[f"arm {s}"].rotation_euler = (0.9, 0.2 if s == "L" else -0.2, 0)
            p.parts[f"forearm {s}"].rotation_euler = (0.5, 0, 0)
    P_["father"].parts["head"].rotation_euler.x = -0.55  # the father bowed lowest
    P_["me"].parts["head"].rotation_euler.x = -0.5
    push = ease((t - 2.0) / 1.0)
    h = P_["huan"]
    h.parts["arm R"].rotation_euler = (lerp(0.9, 1.45, push), -0.1, 0)
    h.parts["forearm R"].rotation_euler = (lerp(0.5, 0.1, push), 0, 0)
    h.parts["head"].rotation_euler.x = lerp(-0.3, -0.1, push)
    envelope.location = TABLE + Vector((lerp(0.45, -0.35, push), 0.2, 0.785))
    envelope.rotation_euler = (0, 0, 0.2)
    if t > 3.3:
        P_["me"].parts["head"].rotation_euler.x = lerp(-0.5, 0.0, ease((t - 3.3) / 0.6))  # he looks up at his brother
    L.aim(cam, TABLE + Vector((0.2, -2.3, 1.55)), TABLE + Vector((0, 0.45, 0.95)), lens=30)


def s6h(f, n):
    t, k = f / F.FPS, f / n
    only()
    for i, o in enumerate(house_windows):
        o.hide_render = t > 0.8 + i * 0.35
    L.aim(cam, HOUSE + Vector((-2.0 + k * 0.8, -19.0 + k * 2.0, 2.4)), HOUSE + Vector((0, 0, 3.0)), lens=30)


def s6i(f, n):
    t, k = f / F.FPS, f / n
    h = P_["huan"]
    only("huan")
    edge = STAGE + Vector((-0.6, 1.72, 0))  # on the front edge of the stage, legs hanging over
    d = F.DIMS["huan"]
    L.place(h, edge.x, edge.y, math.pi, 0.6 - d["hip"] + 0.03)
    L.sit(h, 0.0, legs=1.4, knees=-1.5)
    h.parts["torso"].rotation_euler.x = -0.2
    h.parts["head"].rotation_euler.x = -0.3
    for s in ("L", "R"):
        h.parts[f"arm {s}"].rotation_euler = (0.7, 0.25 if s == "L" else -0.25, 0)
        h.parts[f"forearm {s}"].rotation_euler = (0.8, 0, 0)
    sw = math.sin(t * 1.4) * 0.12
    top = STAGE + Vector((-0.2, 1.6, 6.6))
    bulb = top + Vector((math.sin(sw) * 2.2, 0, -2.2 * math.cos(sw)))
    L.set_stick(cord, top, bulb)
    bare.location = bulb
    bare_light.location = bulb + Vector((0, 0, -0.1))
    fall = ease((t - 2.2) / 2.2)
    lp = STAGE + Vector((-0.05, 2.15, 0.0))
    letter.location = lp + Vector((math.sin(t * 3) * 0.25 * (1 - fall), 0, lerp(3.0, 0.605, fall)))
    letter.rotation_euler = ((1 - fall) * math.sin(t * 2.5) * 0.6, (1 - fall) * math.cos(t * 2) * 0.4, 0.3)
    letter.hide_render = t < 2.2
    if t > 4.5:
        L.head_turn(h, -0.5 * ease((t - 4.5) / 0.6))
    bpy.context.view_layer.update()
    hr = F.DIMS["huan"]["hr"]
    mask.matrix_world = h.parts["head"].matrix_world @ __import__("mathutils").Matrix.Translation((0, hr * 0.92, hr * 0.78))
    mask.scale = (0.15, 0.03, 0.085)
    L.aim(cam, STAGE + Vector((3.4, -4.4, 1.7)), STAGE + Vector((-2.4, 0.6, 1.0)), lens=24)


def s6k(f, n):
    t, k = f / F.FPS, f / n
    h = P_["huan"]
    only("huan", claude_on=True)
    # at the side of the printer: a hand on its panel; paper comes out; he lifts a fresh sheet to check it, sets it
    # down, and wipes his brow
    L.place(h, SHOP.x + 1.45, 0.45, yaw_to(-0.6, 1), 0.0)
    F.biped(h, t, 0, 0)
    P = h.parts
    P["arm R"].rotation_euler = (1.15, -0.1, 0)
    P["forearm R"].rotation_euler = (0.35, 0, 0)
    look = math.sin(min(1, max(0, (t - 1.4) / 2.2)) * math.pi)  # the sheet up before his eyes, then down
    P["arm L"].rotation_euler = (lerp(0.15, 1.25, look), lerp(0.1, -0.35, look), 0)
    P["forearm L"].rotation_euler = (lerp(0.2, 1.35, look), 0, 0)
    P["head"].rotation_euler.x = -0.15 - 0.1 * look
    if t > 4.0:  # wiping his brow with the back of his hand
        u = math.sin(min(1, (t - 4.0) / 1.4) * math.pi)
        P["arm R"].rotation_euler = (lerp(1.15, 2.4, u), lerp(-0.1, -0.2, u), 0)
        P["forearm R"].rotation_euler = (lerp(0.35, 1.9, u), 0.4 * u, 0)
    out = int(t * 3.2)
    for i, o in enumerate(prints):
        if 0 < i < out:
            a = min(1.0, t * 3.2 - i)
            o.location = SHOP + Vector((0.6, lerp(1.05, 0.72, a), 0.64 + min(i, 25) * 0.003))
            o.rotation_euler = (0, 0, (i % 3 - 1) * 0.03)
            o.hide_render = False
        else:
            o.hide_render = True
    sheet = prints[0]  # the one in his hand
    sheet.hide_render = look < 0.05
    bpy.context.view_layer.update()
    hl = L.hand(h, "L")
    sheet.location = hl + Vector((0, 0.04, 0.12))
    sheet.rotation_euler = (math.radians(80) * look, 0, h.root.rotation_euler.z)
    L.place(claude, SHOP.x - 1.5, 0.3, math.pi - 0.3, 0.84)
    claude.root.scale = (0.6, 0.6, 0.6)
    F.creature(claude, t, 0, 0, blink=1.0 if 80 <= f <= 83 else 0)
    L.aim(cam, SHOP + Vector((-0.9 + k * 0.3, -1.7, 1.5)), SHOP + Vector((0.9, 0.9, 1.0)), lens=28)


def s7k(f, n):
    t, k = f / F.FPS, f / n
    h, g = P_["huan"], P_["granny"]
    only("huan", "granny", claude_on=True)
    box_at = TRI + Vector((-0.15, -0.95, 0))
    # the old neighbour tries to lift the box, cannot, and straightens with a hand to her back
    L.place(g, TRI.x - 0.95, TRI.y - 0.95, yaw_to(1, 0.2), 0.1)
    F.biped(g, t, 0, 0)
    tryl = math.sin(min(1, max(0, (t - 0.2) / 1.2)) * math.pi)
    g.parts["torso"].rotation_euler.x = -0.6 * tryl
    for s_ in ("L", "R"):
        g.parts[f"arm {s_}"].rotation_euler = (0.9 * tryl, 0, 0)
    if t > 1.4:
        g.parts["arm R"].rotation_euler = (-0.5, 0.3, 0)  # a hand to her back
        g.parts["forearm R"].rotation_euler = (1.4, 0, 0)
    thanks = math.sin(min(1, max(0, (t - 3.7) / 0.6)) * math.pi) + math.sin(min(1, max(0, (t - 4.4) / 0.6)) * math.pi)
    g.parts["torso"].rotation_euler.x -= 0.3 * thanks  # a little bow of thanks, twice
    # 欢哥 comes out of the shop, lifts the box onto the tricycle, waves her off
    walk = ease((t - 0.9) / 1.2)
    hp = Vector((STREET.x - 0.3, 1.0, 0)).lerp(box_at + Vector((0, -0.55, 0)), walk)
    L.place(h, hp.x, hp.y, yaw_to(box_at.x - hp.x, box_at.y - hp.y + 0.3) if walk < 1 else 0.0, 0.1)
    F.biped(h, t, 1.2 if 0 < walk < 1 else 0, t * 5)
    lift = ease((t - 2.2) / 0.9)
    bend = math.sin(min(1, max(0, (t - 2.1) / 0.7)) * math.pi * 0.5) * (1 - lift)
    h.parts["torso"].rotation_euler.x = -0.7 * bend
    if 2.0 < t < 3.4:
        for s_, kk in (("L", -1), ("R", 1)):
            h.parts[f"arm {s_}"].rotation_euler = (1.0 + 0.3 * lift, kk * 0.25, 0)
            h.parts[f"forearm {s_}"].rotation_euler = (0.3 + 0.4 * lift, kk * 0.35, 0)
    z0 = 0.1 + 0.19
    on_bed = TRI + Vector((0.1, -0.1, 0.59 + 0.19))
    if t < 2.2:
        heavy.location = box_at + Vector((0, 0, z0))
    elif t < 3.3:
        u = ease((t - 2.2) / 1.1)
        heavy.location = (box_at + Vector((0, 0, z0))).lerp(on_bed, u) + Vector((0, 0, math.sin(u * math.pi) * 0.35))
    else:
        heavy.location = on_bed
    if t > 3.6:  # a wave
        h.parts["arm R"].rotation_euler = (2.5, -0.3 + 0.3 * math.sin(t * 9), 0)
    jet.hide_render = True
    trail.hide_render = True
    L.place(claude, STREET.x - 1.2, 0.2, math.pi + 0.3, 0.1)
    claude.root.scale = (0.9, 0.9, 0.9)
    F.creature(claude, t, 0, 0, hop=0.05 * abs(math.sin(t * 6)) if t > 3.5 else 0)
    L.aim(cam, STREET + Vector((0.6, -6.6, 1.4)), TRI + Vector((-0.6, -0.4, 0.9)), lens=28)


def s7d(f, n):
    t, k = f / F.FPS, f / n
    # dusk; the family has gone in, the shop is lit; the town's ordinary people at work; the camera rises, the windows
    # light up from the shop outwards until the whole town glows
    only("cook", "rider", "sweeper", claude_on=False)
    jet.hide_render = True
    trail.hide_render = True
    for o in PR.groups["7B"]:
        if o.name.startswith("film:town sky"):
            o.hide_render = True
    for o, d in town_windows:
        o.hide_render = d > 8 + t * 8
    c = P_["cook"]
    L.place(c, STALL.x, STALL.y + 0.75, math.pi, 0.1)
    F.biped(c, t, 0, 0)
    c.parts["arm R"].rotation_euler = (1.3 + 0.25 * math.sin(t * 5), -0.2, 0)  # stirring the pot
    c.parts["forearm R"].rotation_euler = (0.6, 0, 0)
    for i, o in enumerate(steam):
        a = (t * 0.5 + i / 5) % 1
        o.location = STALL + Vector((0.2 + math.sin(a * 6 + i) * 0.1, 0.05, 1.3 + a * 1.0))
        o.scale = [0.6 + a * 1.4] * 3
    sw = P_["sweeper"]
    L.place(sw, STREET.x + 6.4, -1.4, yaw_to(-1, -0.2), 0.0)
    F.biped(sw, t, 0, 0)
    swing = math.sin(t * 2.4)
    sw.parts["arm R"].rotation_euler = (0.8 + 0.3 * swing, -0.3, 0)
    sw.parts["arm L"].rotation_euler = (1.0 + 0.3 * swing, 0.3, 0)
    sw.parts["torso"].rotation_euler.x = -0.3
    bpy.context.view_layer.update()
    hand_ = L.hand(sw, "R")
    L.set_stick(broom, hand_ + Vector((0, 0, 0.3)), hand_ + Vector((-0.7 + 0.3 * swing, -0.3, -1.05)))
    rd = P_["rider"]
    rx = STREET.x + 12 - t * 4.0  # the delivery rider passes along the street
    scooter.location = (rx, -3.4, 0.45)
    deliv.location = (rx + 0.45, -3.4, 1.0)
    L.place(rd, rx - 0.1, -3.4, yaw_to(-1, 0), 0.55 - F.DIMS["rider"]["hip"] + 0.35)
    L.sit(rd, 0.0)
    for part in ("leg L", "leg R", "knee L", "knee R"):
        rd.parts[part].hide_render = True
    for s_ in ("L", "R"):
        rd.parts[f"arm {s_}"].rotation_euler = (1.2, 0, 0)
    # from the street up and back, over the roofs, until the town is a field of lights
    u = ease(k * 1.05)
    loc = Vector((0.4, -6.2, 1.3)).lerp(Vector((0.0, -62.0, 52.0)), u)
    tgt = Vector((0, 1.5, 2.4)).lerp(Vector((0, 30.0, 0.0)), u)
    L.aim(cam, STREET + loc, STREET + tgt, lens=lerp(24, 30, u))


def s6l(f, n):
    t, k = f / F.FPS, f / n
    only()
    for i, o in enumerate(leaves):  # a few dry leaves blown along the empty street
        a = (t * 0.35 + i / 6) % 1
        o.location = STREET + Vector((-7 + a * 14, -1.2 + (i % 3) * 0.5, 0.03 + abs(math.sin(a * 9 + i)) * 0.25))
        o.rotation_euler = (a * 7, a * 5 + i, i)
    L.aim(cam, STREET + Vector((1.2 - k * 1.2, -7.6 + k * 1.0, 1.6)), STREET + Vector((0, 1.0, 1.6)), lens=24)


def s7a(f, n):
    t, k = f / F.FPS, f / n
    m = P_["me"]
    only("me", claude_on=True)
    seat(m, PLANE + Vector((0.3, 0.62, 0)), yaw_to(-1, 0), 0.5)
    m.parts["head"].rotation_euler = (0.05, 0, -0.9 * ease((t - 0.3) / 0.6))  # turning to the window on his right
    for side, kk in (("L", 1), ("R", -1)):  # hands resting in his lap; only his eyes go to the window
        m.parts[f"arm {side}"].rotation_euler = (0.3, kk * 0.12, 0)
        m.parts[f"forearm {side}"].rotation_euler = (0.9, kk * 0.3, 0)
    for o, p in sky_clouds:
        o.location = PLANE + p + Vector((-((t * 3.0 + p.x + 25) % 50) + 25 - p.x, 0, 0))
    L.place(claude, PLANE.x + 0.35, 0.05, yaw_to(-1, 0.3), 0.5)
    claude.root.scale = (0.45, 0.45, 0.45)
    F.creature(claude, t, 0, 0)
    L.aim(cam, PLANE + Vector((-1.25, -0.25, 1.35)), PLANE + Vector((0.15, 0.75, 1.3)), lens=28)


def s7b(f, n):
    t, k = f / F.FPS, f / n
    h, wf, so, da = P_["huan"], P_["wife"], P_["son"], P_["daughter"]
    only("huan", "wife", "son", "daughter", claude_on=True)
    L.place(h, STREET.x, 0.5, math.pi, 0.1)
    L.place(so, STREET.x - 0.7, 0.25, math.pi + 0.3, 0.1)
    L.place(da, STREET.x + 0.65, 0.2, math.pi - 0.3, 0.1)
    L.place(wf, STREET.x - 0.6, 2.2, math.pi, 0.1)
    for p in (h, wf, so, da):
        F.biped(p, t, 0, 0)
    see = ease((t - 2.0) / 0.6)
    point = ease((t - 3.0) / 0.5)
    h.parts["head"].rotation_euler = (0.55 * see, 0, -0.3 * see)
    h.parts["arm R"].rotation_euler = (2.5 * point, -0.35 * point, 0)
    h.parts["forearm R"].rotation_euler = (0.1, 0, 0)
    h.parts["arm L"].rotation_euler = (0.3 * point, -0.5 * point, 0)  # his other hand on his daughter's shoulder
    for p, d_ in ((so, 3.4), (da, 3.8), (wf, 4.2)):
        p.parts["head"].rotation_euler.x = 0.5 * ease((t - d_) / 0.5)
    da.parts["arm R"].rotation_euler.x = 2.6 * ease((t - 4.4) / 0.4) + 0.2 * math.sin(t * 10) * ease((t - 4.4) / 0.4)  # waving
    wf.parts["arm L"].rotation_euler = (0.9, -0.2, 0)
    # the plane, high over the roofs, from right to left, its trail growing behind it
    jp = STREET + Vector((lerp(14, -14, t / 9.0), 30, 23))
    jet.location = jp
    jet.rotation_euler = (0, 0, math.pi)
    L.set_stick(trail, jp + Vector((2.0, 0, 0)), jp + Vector((2.0 + min(30, t * 4), 0, 0)))
    L.place(claude, STREET.x + 1.3, 0.1, math.pi - 0.5, 0.1)
    claude.root.scale = (1, 1, 1)
    F.creature(claude, t, 0, 0, hop=0.05 * abs(math.sin(t * 5)) if t > 3.5 else 0)
    if t > 3.5:
        claude.parts["body"].rotation_euler.x = 0.25
    L.aim(cam, STREET + Vector((0.4, -6.2, 1.3)), STREET + Vector((0, 1.5, 2.8 + k * 0.4)), lens=20)


def setup(group, *m):
    def go():
        mood(*m)
        PR.show(group)
    return go


NIGHT = ((0.04, 0.05, 0.12), 1.0, (0.85, 0.85, 1.0), (0.35, 0.36, 0.55), (0.6, 0.7, 1.0), 0.4)
WARM = ((0.9, 0.82, 0.7), 1.0, (1.05, 0.95, 0.82), (0.62, 0.55, 0.62), (1.0, 0.88, 0.75), 2.0)
DUSK = ((0.1, 0.12, 0.24), 1.0, (1.0, 0.82, 0.7), (0.28, 0.3, 0.5), (1.0, 0.6, 0.4), 0.7, (82, 0, 250))
SHOTS = [
    ("6A", 96, setup("6A", *NIGHT), s6a),
    ("6B", 96, setup("6B", *WARM), s6b),
    ("6C", 96, setup("6C", *WARM), s6c),
    ("6D", 96, setup("6D", (0.05, 0.05, 0.08), 1.0, (1.0, 0.95, 0.9), (0.35, 0.33, 0.45), (1, 1, 1), 0.3), s6d),
    ("6E", 96, setup("6E", *NIGHT), s6e),
    ("6F", 120, setup("6F", (0.55, 0.58, 0.66), 1.0, (0.85, 0.88, 0.95), (0.38, 0.4, 0.5), (0.8, 0.85, 1.0), 1.6), s6f),
    ("6G", 120, setup("6G", (0.1, 0.08, 0.06), 1.0, (1.0, 0.9, 0.75), (0.32, 0.28, 0.35), (1.0, 0.85, 0.7), 0.15), s6g),
    ("6H", 72, setup("6H", (0.62, 0.55, 0.68), 1.0, (0.95, 0.85, 0.9), (0.45, 0.4, 0.55), (1.0, 0.75, 0.7), 1.4, (12, 0, 200)), s6h),
    ("6L", 96, setup("6L", (0.62, 0.64, 0.68), 1.0, (0.85, 0.86, 0.9), (0.5, 0.52, 0.58), (0.85, 0.87, 0.92), 1.0, (40, 0, 200)), s6l),
    ("6I", 144, setup("6I", (0.2, 0.2, 0.22), 1.0, (0.85, 0.85, 0.88), (0.34, 0.34, 0.38), (0.8, 0.8, 0.85), 0.5), s6i),
    ("6K", 144, setup("6K", *WARM), s6k),
    ("7A", 96, setup("7A", (0.8, 0.85, 0.95), 1.0, (1.05, 1.0, 0.95), (0.6, 0.62, 0.72), (1.0, 0.95, 0.85), 2.4, (35, 0, 170)), s7a),
    ("7K", 120, setup("7K 7B", (0.75, 0.82, 0.95), 1.0, (1.05, 0.97, 0.88), (0.6, 0.58, 0.68), (1.0, 0.9, 0.78), 3.2, (40, 0, 200)), s7k),
    ("7B", 216, setup("7B", (0.75, 0.82, 0.95), 1.0, (1.05, 0.97, 0.88), (0.6, 0.58, 0.68), (1.0, 0.9, 0.78), 3.2, (40, 0, 200)), s7b),
    ("7D", 264, setup("7B 7D", *DUSK), s7d),
]

if __name__ == "__main__":
    L.render_shots(SHOTS, os.path.join(F.OUT, "ch02", "adult_test" if TEST else "adult"), TEST, ONLY, cast=CAST)
