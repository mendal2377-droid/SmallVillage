"""Shots 1-3 of the film: a study at dusk. On the desk a laptop types "> claude"; the cursor glows, jumps out of
the screen and becomes Claude, the little block creature. Claude toddles to an old photo lying on the desk,
lifts it to see it closely, and the camera pushes into the photo as it begins to glow.

  blender -b --factory-startup --python blender/rebuild/film/film_study.py -- [--test] [--ch02]   (--test: a few stills)
Frames go to renders/film/study/####.png (360 frames, 15 s at 24 fps). --ch02: the same scene for Chapter 02, with the
brothers' photo on the desk (renders/film/ch02/study/, saved as film02_study.blend).
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

SL, K = F.SL, F.K
TEST = "--test" in F.argv()
CH02 = "--ch02" in F.argv()
SRC = os.path.join(F.OUT, "ch02") if CH02 else F.OUT
N = 360

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = "Study"
F.render_settings(sc, samples=32)
sc.frame_start, sc.frame_end = 1, N
K.palette_material()
F.refresh_palette("autumn")
ng = SL.toon_group()  # evening light inside: warm lit side, deep blue shadows
ng.nodes["global lit"].outputs[0].default_value = (1.05, 0.9, 0.72, 1)
ng.nodes["global shadow"].inputs["B"].default_value = (0.55, 0.55, 0.75, 1)

room = bpy.data.collections.new("study")
sc.collection.children.link(room)


def box(name, center, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.name = name
    o.scale = size
    o.data.materials.append(mat)
    for c in o.users_collection:
        c.objects.unlink(o)
    room.objects.link(o)
    return o


def cyl(name, center, r, h, mat, verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=center)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    for c in o.users_collection:
        c.objects.unlink(o)
    room.objects.link(o)
    return o


T = SL.toon
wood = T("desk wood", (0.36, 0.2, 0.09))
wood_d = T("dark wood", (0.2, 0.11, 0.05))
wall = T("study wall", (0.72, 0.66, 0.55))
floor_m = T("study floor", (0.42, 0.28, 0.16))
cream = T("cream", (0.85, 0.8, 0.66))
# room: floor, back wall with a window, a side wall
box("floor", (0, 0.5, -0.01), (6, 5, 0.02), floor_m)
for (cx, w) in ((-1.95, 2.7), (1.95, 2.7)):
    box("back wall", (cx, 1.25, 1.4), (w, 0.1, 2.8), wall)
box("back wall low", (0, 1.25, 0.47), (1.2, 0.1, 0.94), wall)
box("back wall high", (0, 1.25, 2.45), (1.2, 0.1, 0.7), wall)
box("window frame top", (0, 1.21, 2.1), (1.24, 0.06, 0.06), wood_d)
box("window frame low", (0, 1.21, 0.96), (1.24, 0.06, 0.06), wood_d)
box("window mullion", (0, 1.21, 1.53), (0.05, 0.05, 1.14), wood_d)
box("side wall", (-2.4, 0.5, 1.4), (0.1, 5, 2.8), wall)
box("ceiling", (0, 0.5, 2.82), (6, 5, 0.04), wall)
# outside the window: a dusk sky with a far line of houses and poplars, painted on a card
sky = bpy.data.materials.new("dusk sky")
nt = sky.node_tree
nt.nodes.clear()
o_ = nt.nodes.new("ShaderNodeOutputMaterial")
em = nt.nodes.new("ShaderNodeEmission")
tc = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
ramp = nt.nodes.new("ShaderNodeValToRGB")
e = ramp.color_ramp.elements
e[0].position, e[0].color = 0.0, (0.95, 0.5, 0.22, 1)
e.new(0.35).color = (0.9, 0.62, 0.45, 1)
e[1].position, e[1].color = 1.0, (0.22, 0.28, 0.55, 1)
nt.links.new(tc.outputs["Generated"], sep.inputs[0])
nt.links.new(sep.outputs["Z"], ramp.inputs[0])
nt.links.new(ramp.outputs[0], em.inputs["Color"])
em.inputs["Strength"].default_value = 1.4
nt.links.new(em.outputs[0], o_.inputs["Surface"])
box("dusk", (0, 4.5, 1.5), (8, 0.05, 4), sky)
far = T("far houses", (0.16, 0.14, 0.2))
# a low line of village roofs and poplars just above the sill, far away
for k in range(14):
    hh = 0.1 + (k % 3) * 0.05
    box(f"far house {k}", (-2.6 + k * 0.4, 4.3, 0.98 + hh / 2), (0.32, 0.05, hh), far)
for k in range(10):
    cyl(f"far poplar {k}", (-2.5 + k * 0.55 + (k % 2) * 0.13, 4.25, 1.12 + (k % 3) * 0.05), 0.035, 0.32 + (k % 3) * 0.12, far, verts=8)

# desk, chair, lamp and things on the desk
box("desk top", (0, 0.78, 0.75), (1.4, 0.66, 0.04), wood)
for x in (-0.66, 0.66):
    for y in (0.5, 1.06):
        box("desk leg", (x, y, 0.37), (0.05, 0.05, 0.74), wood)
box("drawer", (0.42, 0.47, 0.66), (0.5, 0.04, 0.12), wood_d)
box("chair seat", (0, 0.05, 0.45), (0.46, 0.44, 0.05), wood_d)
box("chair back", (0, -0.17, 0.78), (0.44, 0.04, 0.62), wood_d)
for x in (-0.2, 0.2):
    for y in (-0.15, 0.25):
        box("chair leg", (x, y, 0.22), (0.04, 0.04, 0.44), wood_d)
for k, c in enumerate(((0.55, 0.2, 0.15), (0.2, 0.32, 0.45), (0.65, 0.55, 0.2), (0.3, 0.25, 0.2))):
    box(f"book {k}", (-0.5, 0.98, 0.79 + k * 0.035), (0.24 - k * 0.012, 0.17, 0.032), T(f"book {k}", c))
mug = cyl("mug", (0.5, 0.6, 0.82), 0.04, 0.1, T("mug", (0.85, 0.82, 0.74)))
cyl("pot", (-0.58, 0.62, 0.8), 0.05, 0.09, T("pot", (0.55, 0.28, 0.16)))
for k in range(5):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.05, location=(-0.58 + math.cos(k) * 0.04, 0.62 + math.sin(k) * 0.04, 0.88 + k * 0.012))
    leaf = bpy.context.object
    leaf.data.materials.append(T("leaf", (0.2, 0.42, 0.15)))
# the desk lamp: base, two arms, a shade with a warm bulb, and a real light
lamp_m = T("lamp", (0.2, 0.32, 0.28))
cyl("lamp base", (0.52, 0.92, 0.78), 0.07, 0.025, lamp_m)
box("lamp arm 1", (0.52, 0.92, 0.95), (0.02, 0.02, 0.34), lamp_m).rotation_euler = (0.35, 0, 0)
box("lamp arm 2", (0.52, 0.8, 1.12), (0.02, 0.02, 0.26), lamp_m).rotation_euler = (1.2, 0, 0)
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.09, radius2=0.03, depth=0.12, location=(0.52, 0.68, 1.1))
shade = bpy.context.object
shade.rotation_euler = (math.radians(-35), 0, 0)
shade.data.materials.append(lamp_m)
bulb_m = bpy.data.materials.new("bulb")
bulb_m.node_tree.nodes.clear()
bo = bulb_m.node_tree.nodes.new("ShaderNodeOutputMaterial")
be = bulb_m.node_tree.nodes.new("ShaderNodeEmission")
be.inputs["Color"].default_value = (1, 0.8, 0.5, 1)
be.inputs["Strength"].default_value = 8
bulb_m.node_tree.links.new(be.outputs[0], bo.inputs["Surface"])
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.025, location=(0.52, 0.66, 1.06))
bpy.context.object.data.materials.append(bulb_m)
ld = bpy.data.lights.new("lamp light", "POINT")
ld.energy = 45
ld.color = (1, 0.78, 0.5)
ld.shadow_soft_size = 0.05
lamp = bpy.data.objects.new("lamp light", ld)
lamp.location = (0.5, 0.64, 1.0)
room.objects.link(lamp)
# dusk light through the window and a dim blue room
ws = bpy.data.lights.new("window", "AREA")
ws.energy = 120
ws.size = 1.2
ws.color = (1.0, 0.62, 0.4)
win = bpy.data.objects.new("window light", ws)
win.location = (0, 1.6, 1.6)
win.rotation_euler = (math.radians(-100), 0, 0)
room.objects.link(win)
w = bpy.data.worlds.new("room")
sc.world = w
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.18, 0.2, 0.32, 1)
w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.35

# ---- the photo: a thin card with the aged print on its face
img = bpy.data.images.load(os.path.join(SRC, "photo_old.png"))
pm = bpy.data.materials.new("old photo")
pn = pm.node_tree
pn.nodes.clear()
po = pn.nodes.new("ShaderNodeOutputMaterial")
tex = pn.nodes.new("ShaderNodeTexImage")
tex.image = img
pe = pn.nodes.new("ShaderNodeEmission")
pe.name = "glow"
pe.inputs["Strength"].default_value = 0.85
pn.links.new(tex.outputs["Color"], pe.inputs["Color"])
pn.links.new(pe.outputs[0], po.inputs["Surface"])
PW, PH = 0.15, 0.15 * 1032 / 1292
bpy.ops.mesh.primitive_plane_add(size=1)
photo = bpy.context.object
photo.name = "old photo"
photo.scale = (PW, PH, 1)
bpy.ops.object.transform_apply(scale=True)
photo.data.materials.append(pm)
photo.rotation_mode = "QUATERNION"
if CH02:
    # Chapter 01's photo (the three children, and Claude with them now) still lies on the desk beside the new one
    fm = bpy.data.materials.new("first photo")
    fn = fm.node_tree
    fn.nodes.clear()
    fo = fn.nodes.new("ShaderNodeOutputMaterial")
    ft = fn.nodes.new("ShaderNodeTexImage")
    ft.image = bpy.data.images.load(os.path.join(F.OUT, "photo_old_claude.png"))
    fe = fn.nodes.new("ShaderNodeEmission")
    fe.inputs["Strength"].default_value = 0.85
    fn.links.new(ft.outputs["Color"], fe.inputs["Color"])
    fn.links.new(fe.outputs[0], fo.inputs["Surface"])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(-0.1, 0.87, 0.7705))
    first = bpy.context.object
    first.name = "first photo"
    first.scale = (PW, PH, 1)
    first.rotation_euler = (0, 0, 0.42)
    first.data.materials.append(fm)

# ---- the laptop, its terminal typing "> claude", and the cursor that becomes Claude
grey = T("laptop", (0.55, 0.56, 0.6))
LAP = Vector((0.22, 0.98, 0.77))
box("laptop base", LAP + Vector((0, 0, 0.008)), (0.34, 0.24, 0.016), grey)
screen_back = box("laptop screen", LAP + Vector((0, 0.12, 0.115)), (0.34, 0.012, 0.22), grey)
screen_back.rotation_euler = (math.radians(-12), 0, 0)
scr = bpy.data.materials.new("terminal")
scr.node_tree.nodes.clear()
so = scr.node_tree.nodes.new("ShaderNodeOutputMaterial")
se = scr.node_tree.nodes.new("ShaderNodeEmission")
se.inputs["Color"].default_value = (0.03, 0.03, 0.04, 1)
se.inputs["Strength"].default_value = 1
scr.node_tree.links.new(se.outputs[0], so.inputs["Surface"])
glass = box("terminal", LAP + Vector((0, 0.112, 0.118)), (0.31, 0.004, 0.19), scr)
glass.rotation_euler = screen_back.rotation_euler
glass.parent = None


def emission(name, color, strength):
    m = bpy.data.materials.new(name)
    m.node_tree.nodes.clear()
    o_ = m.node_tree.nodes.new("ShaderNodeOutputMaterial")
    e_ = m.node_tree.nodes.new("ShaderNodeEmission")
    e_.inputs["Color"].default_value = (*color, 1)
    e_.inputs["Strength"].default_value = strength
    m.node_tree.links.new(e_.outputs[0], o_.inputs["Surface"])
    return m, e_


font = bpy.data.fonts.load("C:/Windows/Fonts/consola.ttf")
td = bpy.data.curves.new("prompt", "FONT")
td.font = font
td.size = 0.032
td.body = ">"
txt = bpy.data.objects.new("prompt", td)
room.objects.link(txt)
txt_m, _ = emission("prompt text", (0.86, 0.84, 0.8), 1.6)
td.materials.append(txt_m)
# the text sits on the screen, facing the room (-Y), a little in front of the glass
tilt = screen_back.rotation_euler.x
txt.rotation_euler = (math.pi / 2 + tilt, 0, 0)
TXT0 = LAP + Vector((-0.12, 0.105, 0.115))
txt.location = TXT0
cur_m, cur_e = emission("cursor", F.CLAUDE_SALMON, 0.9)
bpy.ops.mesh.primitive_cube_add(size=1)
cursor = bpy.context.object
cursor.name = "cursor"
cursor.scale = (0.016, 0.004, 0.03)
cursor.data.materials.append(cur_m)
cursor.rotation_euler = (tilt, 0, 0)

# a soft warm fill from the room side, so Claude reads salmon rather than purple in the desk's shade
fl = bpy.data.lights.new("fill", "AREA")
fl.energy = 18
fl.size = 1.0
fl.color = (1.0, 0.82, 0.68)
fill = bpy.data.objects.new("fill light", fl)
fill.location = (-0.6, 0.0, 1.3)
F.look_at(fill, (0.0, 0.65, 0.8))
room.objects.link(fill)

people = bpy.data.collections.new("people")
sc.collection.children.link(people)
SIZE = 0.32  # on the desk Claude is about as tall as a cup
claude = F.claude_creature(people, SIZE)
DESK_Z = 0.77
TYPED = "> claude"
CHAR_W = 0.0176  # advance of one monospace character at this size


def cursor_at(n):
    """where the cursor block stands after n typed characters (screen space)"""
    right = Vector((1, 0, 0))
    up = Vector((0, math.sin(tilt), math.cos(tilt)))
    return TXT0 + right * (CHAR_W * n + 0.006) + up * 0.011 + Vector((0, -0.002, 0))


START = Vector((0.2, 0.66, DESK_Z))   # where Claude lands on the desk
REST = Vector((-0.17, 0.64, DESK_Z + 0.001))  # the photo lying on the desk
REST_Q = Quaternion((0, 0, 1), 0.2)
WALK_TO = Vector((-0.17, 0.53, DESK_Z))  # in front of the photo


def frame_state(f):
    t = f / F.FPS
    # typing: one character every five frames, then the cursor blinks
    n = min(len(TYPED), max(1, (f - 4) // 5 + 1))
    td.body = TYPED[:n]
    cpos = cursor_at(n)
    cursor.hide_render = False
    blink_on = f < 50 or int(t * 2.2) % 2 == 0
    cursor.scale = (0.016, 0.004, 0.03)
    cursor.location = cpos
    cur_e.inputs["Strength"].default_value = 0.9
    cursor.hide_render = not blink_on
    # the cursor swells and glows, then jumps out of the screen and becomes Claude on the desk
    grow = F.ease((f - 72) / 24)
    if f >= 72:
        cur_e.inputs["Strength"].default_value = 0.9 + 0.7 * grow
        cursor.scale = (0.016 * (1 + 2.2 * grow), 0.004 + 0.02 * grow, 0.03 * (1 + 0.8 * grow))
    fly = (f - 96) / 22
    if 0 <= fly <= 1:
        k = F.ease(fly)
        p = cpos.lerp(START + Vector((0, 0, 0.06)), k)
        p.z += math.sin(k * math.pi) * 0.12
        cursor.location = p
        cursor.rotation_euler = (tilt * (1 - k), 0, k * math.tau)
    appear = F.ease((f - 112) / 12)
    if f >= 72:
        cursor.hide_render = False
    if f >= 118:
        cursor.hide_render = True
    # Claude: appears with a bounce, toddles to the photo, lifts it, blinks, leans in
    scale = 0.0001 if f < 112 else 0.4 + 0.6 * appear + math.sin(min(1, (f - 112) / 18) * math.pi * 2) * 0.08 * (1 - appear)
    claude.root.scale = (scale, scale, scale)
    walk = F.ease((f - 140) / 60)
    pos = START.lerp(WALK_TO, walk)
    d = WALK_TO - START
    # lands facing the camera (a first look at Claude's eyes), turns to the photo, walks, faces the photo
    hello = F.yaw_to(-0.25, -0.54)
    yaw = F.lerp(hello, F.yaw_to(d.x, d.y), F.ease((f - 128) / 14)) if f < 200 else 0.0
    claude.root.location = pos
    claude.root.rotation_euler = (0, 0, yaw)
    speed = 0.6 if 0.02 < walk < 0.98 else 0.0
    blink = 1.0 if 232 <= f <= 236 or 300 <= f <= 303 else 0.0
    lean = -0.1 * F.ease((f - 250) / 30) + 0.06 * F.ease((f - 215) / 15) * (1 - F.ease((f - 250) / 30))
    F.creature(claude, t, speed, t * 10, blink=blink, lean=lean)
    P = claude.parts
    lift = F.ease((f - 205) / 30)
    for side in ("L", "R"):
        P[f"nub {side}"].rotation_euler.x -= 1.3 * lift  # the nubs come up to hold the photo
    # the photo: on the desk, then lifted upright in front of Claude's face, tilted back a little
    claude.root.update_tag()
    bpy.context.view_layer.update()
    body = P["body"].matrix_world
    hold = body @ Vector((0, 0.17 / SIZE * SIZE + 0.09, 0.0))
    face_q = (Quaternion((0, 0, 1), yaw + math.pi) @ Quaternion((1, 0, 0), math.radians(78)))
    loc = REST.lerp(hold, lift)
    q = REST_Q.slerp(face_q, lift)
    return loc, q


# ---- cameras: on the screen, along the desk with Claude, then over Claude's head into the photo
camA, camB, camC = F.camera("A screen", 40), F.camera("B desk", 32), F.camera("C into the photo", 40)
for cam, f in ((camA, 1), (camB, 128), (camC, 246)):
    m = sc.timeline_markers.new(f"cut {cam.name}", frame=f)
    m.camera = cam
sc.camera = camA


def cameras(f, photo_loc):
    k = F.ease((f - 70) / 60)  # close on the terminal, then pulling back as Claude lands on the desk
    F.key_camera(camA, f, Vector((0.12, 0.5, 0.92)).lerp(Vector((-0.05, 0.12, 1.02)), k), Vector((0.2, 1.08, 0.88)).lerp(Vector((0.08, 0.8, 0.8)), k))
    k = F.ease((f - 128) / 118)
    F.key_camera(camB, f, Vector((-0.55, 0.28, 0.86)).lerp(Vector((-0.5, 0.3, 0.84)), k), Vector((0.05, 0.62, 0.8)).lerp(Vector((-0.15, 0.6, 0.83)), k))
    k = F.ease((f - 246) / 100)
    head = claude.parts["body"].matrix_world @ Vector((0, -0.1, 0.12))
    F.key_camera(camC, f, (head + Vector((0.08, -0.12, 0.08))).lerp(photo_loc + (head - photo_loc).normalized() * 0.06, k), photo_loc)


frames = [20, 60, 100, 125, 170, 225, 260, 330, 355] if TEST else range(1, N + 1)
out = os.path.join(SRC, "study_test" if TEST else "study")
os.makedirs(out, exist_ok=True)
for f in frames:
    sc.frame_set(f)
    loc, q = frame_state(f)
    photo.location = loc
    photo.rotation_quaternion = q
    g = F.ease((f - 300) / 60)
    pe.inputs["Strength"].default_value = 0.85 + 5.0 * g
    bpy.context.view_layer.update()
    cameras(f, photo.matrix_world.translation.copy())
    sc.camera = camA if f < 128 else camB if f < 246 else camC
    # rendered frame by frame: the typed text and material strengths are set directly for each frame
    sc.render.filepath = os.path.join(out, f"{f:04d}.png")
    bpy.ops.render.render(write_still=True)
    print("FRAME", f)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(F.HERE, "film02_study.blend" if CH02 else "film_study.blend"))
