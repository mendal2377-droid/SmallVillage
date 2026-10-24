"""Chapter 02 (欢哥 · My Brother), beat 5: two roads, in the memory space. This is a dreamlike place, not a real one: a warm
cream void, one path of glowing tiles that forks in two, and on each side the colour of a life.
  5A  the brothers, grown, stand at the fork with their bags; a look, a nod, and each takes his own path; Claude
      stays at the fork, looking from one to the other
  5B  欢哥's road, night blue: he walks on while books stack up beside the path, red certificates rise round him like
      lanterns, and a desk lamp glows ahead
  5C  the little brother's road, warm pink: past a job board whose notes blow away unread, to a girl under a tree in
      blossom; petals fall

  blender -b --factory-startup --python blender/rebuild/film/film02_roads.py -- [--test] [--only 5B]
Frames go to renders/film/ch02/roads/####.png (408 frames, 17 s).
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
sc.name = "Memory space"
F.render_settings(sc, samples=24)
F.K.palette_material()
F.refresh_palette("summer")
yaw_to, ease, lerp = F.yaw_to, F.ease, F.lerp
rng = random.Random(23)
T = F.SL.toon
PR = L.Props()
ng = F.SL.toon_group()

# ---------------------------------------------------------------- the space: a cream floor, a warm void, a soft sun
w = bpy.data.worlds.new("memory")
sc.world = w
bg = w.node_tree.nodes["Background"]
floor_m = T("memory floor", (0.93, 0.86, 0.73), var=0.12)
bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
ground = bpy.context.object
ground.name = "memory floor"
ground.data.materials.append(floor_m)
sd = bpy.data.lights.new("memory sun", "SUN")
sd.energy = 3.2
sd.angle = math.radians(8)
sun = bpy.data.objects.new("memory sun", sd)
sc.collection.objects.link(sun)
sun.rotation_euler = (math.radians(55), 0, math.radians(200))


def mood(void, lit, shadow, sun_color, sun_energy, floor):
    bg.inputs["Color"].default_value = (*void, 1)
    bg.inputs["Strength"].default_value = 1.0
    ng.nodes["global lit"].outputs[0].default_value = (*lit, 1)
    ng.nodes["global shadow"].inputs["B"].default_value = (*shadow, 1)
    sd.color = sun_color
    sd.energy = sun_energy
    L.set_toon_color(floor_m, floor)


# ---------------------------------------------------------------- the path: one stem from the south, a fork at the origin
SPLIT = math.radians(26)
DIR = {"huan": Vector((-math.sin(SPLIT), math.cos(SPLIT), 0)), "me": Vector((math.sin(SPLIT), math.cos(SPLIT), 0))}
GOLD, BLUE, PINK = (0.98, 0.84, 0.52), (0.62, 0.72, 0.95), (1.0, 0.72, 0.7)
tile_mats = {}


def tile_mat(c):
    key = tuple(round(v, 2) for v in c)
    if key not in tile_mats:
        tile_mats[key] = L.emission_mat(f"tile {key}", key, 0.95)
    return tile_mats[key]


for k in range(10):  # the stem
    PR.box(f"stem tile {k}", (0, -0.6 - k * 0.72, 0.012), (0.8, 0.5, 0.024), tile_mat(GOLD), "5A")
for who, col in (("huan", BLUE), ("me", PINK)):
    d = DIR[who]
    for k in range(70):
        u = min(1.0, k / 14)
        c = tuple(lerp(a, b, u) for a, b in zip(GOLD, col))
        p = d * (0.5 + k * 0.72)
        o = PR.box(f"{who} tile {k}", (p.x, p.y, 0.012), (0.8, 0.5, 0.024), tile_mat(c), "5A 5B 5C")
        o.rotation_euler = (0, 0, math.atan2(d.y, d.x) - math.pi / 2)


# the colour of each life, far off on its side: big soft washes standing on the horizon
def wash(name, center, size, col_low, col_high, groups, yaw):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    o_ = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].color, e[1].color = (*col_low, 1), (*col_high, 1)
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], em.inputs["Color"])
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs[0], o_.inputs["Surface"])
    o = PR.box(name, center, size, m, groups)
    o.rotation_euler = (0, 0, yaw)
    return o


wash("night wash", DIR["huan"] * 140 + Vector((0, 0, 50)), (400, 0.5, 110), (0.42, 0.47, 0.68), (0.12, 0.15, 0.34), "5B", math.atan2(DIR["huan"].y, DIR["huan"].x) - math.pi / 2)
wash("blossom wash", DIR["me"] * 140 + Vector((0, 0, 50)), (400, 0.5, 110), (1.0, 0.88, 0.84), (0.97, 0.7, 0.72), "5C", math.atan2(DIR["me"].y, DIR["me"].x) - math.pi / 2)

# ---------------------------------------------------------------- 5B: books, certificates, the desk lamp
book_cols = [(0.55, 0.2, 0.15), (0.2, 0.32, 0.5), (0.7, 0.58, 0.25), (0.3, 0.42, 0.3), (0.85, 0.82, 0.74)]
books = []
for k in range(5):  # five columns of books by the path, growing as he passes
    for j in range(9):
        o = PR.box(f"book {k} {j}", (0, 0, 0), (0.32 - 0.02 * (j % 3), 0.24, 0.06), T(f"book c {(k + j) % 5}", book_cols[(k + j) % 5]), "5B")
        books.append((o, k, j))
cert_red, cert_gold = T("certificate red", (0.72, 0.1, 0.1)), T("certificate gold", (0.95, 0.75, 0.3))
FONT = bpy.data.fonts.load(next(p for p in ("C:/Windows/Fonts/STZHONGS.TTF", "C:/Windows/Fonts/STSONG.TTF", "C:/Windows/Fonts/simhei.ttf") if os.path.exists(p)))
certs = []
for k in range(6):  # an award certificate: a red folder, a gold emblem and 荣誉证书 ("certificate of honour") in gold
    root = PR.add(f"certificate {k}", bpy.data.objects.new(f"certificate {k}", None), "5B")
    sc.collection.objects.link(root)
    PR.box(f"certificate cover {k}", (0, 0, 0), (0.5, 0.03, 0.36), cert_red, "5B").parent = root
    PR.box(f"certificate border {k}", (0, -0.017, 0), (0.44, 0.004, 0.3), cert_gold, "5B").parent = root
    PR.box(f"certificate inner {k}", (0, -0.02, 0), (0.42, 0.004, 0.28), cert_red, "5B").parent = root
    em = PR.ball(f"certificate emblem {k}", (0, -0.024, 0.07), 0.04, cert_gold, "5B", sub=2)
    em.scale = (1, 0.15, 1)
    em.parent = root
    cu = bpy.data.curves.new(f"cert text {k}", "FONT")
    cu.body, cu.font, cu.size, cu.align_x = "荣誉证书", FONT, 0.075, "CENTER"
    cu.materials.append(cert_gold)
    tx = bpy.data.objects.new(f"cert text {k}", cu)
    sc.collection.objects.link(tx)
    PR.add(f"certificate text {k}", tx, "5B")
    tx.parent = root
    tx.location = (0, -0.026, -0.06)
    tx.rotation_euler = (math.pi / 2, 0, 0)
    certs.append(root)
# two gold trophy cups that appear on the book columns
trophies = []
for k in range(2):
    root = PR.add(f"trophy {k}", bpy.data.objects.new(f"trophy {k}", None), "5B")
    sc.collection.objects.link(root)
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.05, radius2=0.11, depth=0.16, location=(0, 0, 0.2))
    PR.add(f"trophy cup {k}", bpy.context.object, "5B").data.materials.append(cert_gold)
    bpy.context.object.parent = root
    PR.box(f"trophy stem {k}", (0, 0, 0.08), (0.03, 0.03, 0.1), cert_gold, "5B").parent = root
    PR.box(f"trophy base {k}", (0, 0, 0.02), (0.12, 0.12, 0.04), T("trophy base", (0.25, 0.18, 0.12)), "5B").parent = root
    trophies.append(root)
lamp_m = T("desk lamp", (0.22, 0.34, 0.3))
LAMP_AT = DIR["huan"] * 9.0 + Vector((-0.9, 0.3, 0))
desk = PR.box("little desk", LAMP_AT + Vector((0, 0, 0.38)), (0.9, 0.5, 0.04), T("desk", (0.4, 0.24, 0.12)), "5B")
for dx in (-0.4, 0.4):
    for dy in (-0.2, 0.2):
        PR.box("desk leg", LAMP_AT + Vector((dx, dy, 0.18)), (0.04, 0.04, 0.36), T("desk", (0.4, 0.24, 0.12)), "5B")
PR.box("lamp stem", LAMP_AT + Vector((0.25, 0.1, 0.58)), (0.025, 0.025, 0.36), lamp_m, "5B")
PR.ball("lamp bulb", LAMP_AT + Vector((0.18, 0.02, 0.76)), 0.05, L.emission_mat("bulb", (1, 0.85, 0.55), 6), "5B")
ld = bpy.data.lights.new("lamp glow", "POINT")
ld.energy, ld.color, ld.shadow_soft_size = 40, (1, 0.8, 0.5), 0.1
lamp_light = PR.add("lamp glow", bpy.data.objects.new("lamp glow", ld), "5B")
sc.collection.objects.link(lamp_light)
lamp_light.location = LAMP_AT + Vector((0.15, -0.1, 0.9))

# ---------------------------------------------------------------- 5C: the job board, the tree in blossom, petals
TREE_AT = DIR["me"] * 9.5 + Vector((1.1, 0.2, 0))
BOARD_AT = DIR["me"] * 4.2 + Vector((-1.0, -0.2, 0))
board_m, post_m, note_m = T("board", (0.35, 0.42, 0.36)), T("post", (0.45, 0.3, 0.18)), T("note", (0.97, 0.95, 0.88))
board_yaw = math.atan2(DIR["me"].y, DIR["me"].x)
for dx in (-0.55, 0.55):
    PR.box("board post", BOARD_AT + Vector((dx * math.cos(board_yaw), dx * math.sin(board_yaw), 0.75)), (0.06, 0.06, 1.5), post_m, "5C").rotation_euler = (0, 0, board_yaw)
PR.box("job board", BOARD_AT + Vector((0, 0, 1.15)), (1.3, 0.05, 0.75), board_m, "5C").rotation_euler = (0, 0, board_yaw)
notes = []
for k in range(8):
    o = PR.box(f"job note {k}", (0, 0, 0), (0.2, 0.012, 0.26), note_m, "5C")
    notes.append((o, (k % 4 - 1.5) * 0.28, 0.17 if k < 4 else -0.17, rng.uniform(0.6, 4.2), Vector((rng.uniform(1.5, 3), rng.uniform(-1, 1), rng.uniform(0.6, 1.6)))))
trunk_m, bloom_m = T("trunk", (0.38, 0.26, 0.2)), T("blossom", (0.98, 0.7, 0.76), var=0.3)
for a, b, r in (((0, 0, 0), (0, 0, 2.1), 0.14), ((0, 0, 1.5), (-0.7, 0.2, 2.6), 0.08), ((0, 0, 1.7), (0.6, -0.2, 2.8), 0.08)):
    s = PR.stick("tree branch", r, trunk_m, "5C", verts=8)
    L.set_stick(s, TREE_AT + Vector(a), TREE_AT + Vector(b))
for k in range(30):
    c = TREE_AT + Vector((rng.uniform(-1.4, 1.4), rng.uniform(-1.0, 1.0), rng.uniform(2.2, 3.4)))
    PR.ball(f"blossom {k}", c, rng.uniform(0.35, 0.6), bloom_m, "5C")
petal_m = T("petal", (1.0, 0.8, 0.84), var=0.0)
petals = []
for k in range(40):
    o = PR.box(f"petal {k}", (0, 0, 0), (0.05, 0.04, 0.006), petal_m, "5C")
    petals.append((o, Vector((rng.uniform(-2.5, 2.5), rng.uniform(-2.0, 2.0), 0)), rng.uniform(0, 1), rng.uniform(0, 6)))

# ---------------------------------------------------------------- the cast
people = bpy.data.collections.new("film people")
sc.collection.children.link(people)
huan = L.person(people, "huan")
me = L.person(people, "me")
girl = L.person(people, "girl")
claude = F.claude_creature(people, 1.1)
CAST = (huan, me, girl, claude)
bag_m = T("travel bag", (0.3, 0.22, 0.16))
bags = {k: PR.box(f"bag {k}", (0, 0, 0), (0.42, 0.18, 0.28), bag_m, "5A") for k in ("huan", "me")}
cam = L.camera("roads", 30)


def carry(p, who):
    p.parts["arm R"].rotation_euler.x = 0.05
    h = L.hand(p, "R")
    bags[who].location = h + Vector((0, 0, -0.12))
    bags[who].rotation_euler = (0, 0, p.root.rotation_euler.z)


def walk_along(p, who, s, t, speed):
    d = DIR[who]
    q = d * s
    L.place(p, q.x, q.y, yaw_to(d.x, d.y), 0.0)
    F.biped(p, t, speed if speed else 0, s * 4.2)


def s5a(f, n):
    t, k = f / F.FPS, f / n
    look = ease((t - 0.4) / 0.4) * (1 - ease((t - 1.9) / 0.3))
    nod = math.sin(min(1, max(0, (t - 1.1) / 0.5)) * math.pi) * 0.18
    go = max(0.0, t - 2.2)
    for p, who, x0, side in ((huan, "huan", -0.35, -1), (me, "me", 0.35, 1)):
        if go <= 0:
            L.place(p, x0, -0.2, 0.0, 0.0)
            F.biped(p, t, 0, 0)
            L.head_turn(p, -side * 0.7 * look)
            p.parts["head"].rotation_euler.x -= nod
        else:
            s = go * 1.1
            d = DIR[who]
            q = Vector((x0, -0.2, 0)).lerp(d * 0.6, min(1, s / 0.6)) if s < 0.6 else d * s
            L.place(p, q.x, q.y, yaw_to(d.x, d.y), 0.0)
            F.biped(p, t, 1.1, s * 4.2)
        carry(p, who)
    # Claude stays at the fork, looking from one brother to the other
    L.offstage(girl)
    L.place(claude, 0.0, -1.1, 0.0, 0.0)
    F.creature(claude, t, 0, 0, blink=1.0 if 30 <= f <= 33 else 0)
    if go > 0:
        claude.root.rotation_euler.z = math.sin(go * 1.6) * 0.55
    L.aim(cam, Vector((0.0, -6.0 - k * 0.8, 2.0 + k * 1.2)), Vector((0.0, 2.5 + k * 2.5, 0.8)), lens=32)


def s5b(f, n):
    t, k = f / F.FPS, f / n
    s = 1.6 + t * 1.0
    walk_along(huan, "huan", s, t, 1.0)
    L.offstage(me, girl)
    d = DIR["huan"]
    side = Vector((-d.y, d.x, 0))  # his left
    # books stack up in columns beside the path as he passes them
    for o, c, j in books:
        u = 2.0 + c * 1.3
        pos = d * u + side * (0.95 if c % 2 else -0.95)
        grow = ease((s - u + 1.4) / 0.5 - j * 0.35)
        o.hide_render = grow <= 0
        o.location = pos + Vector((0, 0, 0.03 + j * 0.062 + (1 - grow) * 0.6))
        o.rotation_euler = (0, 0, math.atan2(d.y, d.x) + (j % 3 - 1) * 0.12)
    cpos = d * s
    camp = cpos + d * 3.4 + side * 1.7 + Vector((0, 0, 1.25))
    # one by one, award certificates rise from the path and gather in an arc behind him, each turned to the camera
    for i, o in enumerate(certs):
        u = ease((t - 0.3 - i * 0.65) / 1.1)
        slot = cpos - d * 0.35 - side * (0.55 + 0.42 * (i % 3)) + Vector((0, 0, 1.25 + 0.48 * (i // 3) + 0.12 * (i % 3)))
        start = cpos + d * (0.8 + 0.3 * i) - side * 0.9 + Vector((0, 0, 0.05))
        p = start.lerp(slot, u) + Vector((0, 0, math.sin(u * math.pi) * 0.35 + 0.03 * math.sin(t * 2 + i)))
        o.location = p
        v = camp - p
        o.rotation_euler = (0, 0, math.atan2(v.x, -v.y))
        o.hide_render = u <= 0.0
        for c in o.children:
            c.hide_render = u <= 0.0
    for i, o in enumerate(trophies):  # the cups appear on top of two book columns as he passes them
        c = 1 + 2 * i
        u = 2.0 + c * 1.3
        pos = d * u + side * (0.95 if c % 2 else -0.95)
        g = ease((s - u + 0.2) / 0.5)
        o.location = pos + Vector((0, 0, 0.03 + 9 * 0.062))
        o.scale = (g, g, g) if g > 0 else (0.001, 0.001, 0.001)
    L.offstage(claude)
    L.aim(cam, cpos + d * 3.4 + side * 1.7 + Vector((0, 0, 1.25)), cpos + Vector((0, 0, 1.0)) + d * 0.6, lens=30)


def s5c(f, n):
    t, k = f / F.FPS, f / n
    d = DIR["me"]
    side = Vector((-d.y, d.x, 0))
    arrive = 2.6
    s = 3.4 + min(t, arrive) * 1.15
    stand = TREE_AT - d * 0.2 - side * 0.55
    if t < arrive:
        walk_along(me, "me", s, t, 1.15)
    else:
        u = ease((t - arrive) / 0.8)
        q = (d * s).lerp(stand, u)
        L.place(me, q.x, q.y, lerp(yaw_to(d.x, d.y), yaw_to(side.x, side.y), u), 0.0)
        F.biped(me, t, 0.8 if u < 1 else 0, t * 4.2)
        me.parts["head"].rotation_euler.x = 0.06 * u
    # the girl waits under the tree, turns to him as he comes; then they stand close, looking up at the blossom
    gp = TREE_AT - d * 0.2 + side * 0.15
    L.place(girl, gp.x, gp.y, yaw_to(-side.x, -side.y) if t > 1.8 else yaw_to(-d.x, -d.y), 0.0)
    F.biped(girl, t, 0, 0)
    girl.parts["arm L"].rotation_euler = (0.4, -0.2, 0)
    girl.parts["forearm L"].rotation_euler = (0.6, 0, 0)
    if t > 4.0:
        for p in (me, girl):
            p.parts["head"].rotation_euler.x = 0.25 * ease((t - 4.0) / 0.6)
    L.offstage(huan)
    # the notes on the job board blow away one by one, unread
    by = board_yaw
    bx = Vector((math.cos(by), math.sin(by), 0))
    nrm = Vector((-math.sin(by), math.cos(by), 0))
    for o, u, v, t0, fly in notes:
        a = max(0.0, t - t0)
        base = BOARD_AT + bx * u + Vector((0, 0, 1.15 + v)) - nrm * 0.035
        o.location = base + Vector((fly.x * a, fly.y * a, fly.z * a - 0.3 * a * a)) if a > 0 else base
        o.rotation_euler = (a * 3.0, a * 1.7, by + a * 2.0)
        o.hide_render = a > 2.4
    for o, off, ph, sp in petals:
        r = (t * 0.18 + ph) % 1
        o.location = TREE_AT + off + Vector((math.sin(t * 1.3 + sp) * 0.3, 0, 3.0 - r * 3.0))
        o.rotation_euler = (t * 2 + sp, t * 1.5, sp)
    L.offstage(claude)
    L.aim(cam, BOARD_AT - d * 1.6 - side * 1.3 + Vector((0, 0, 1.25)), (BOARD_AT + TREE_AT) / 2 + Vector((0, 0, 1.1)), lens=28)


def setup(group, *m):
    def go():
        mood(*m)
        PR.show(group)
    return go


SHOTS = [
    ("5A", 144, setup("5A", (0.95, 0.88, 0.76), (1.05, 0.95, 0.82), (0.7, 0.66, 0.72), (1.0, 0.9, 0.78), 3.0, (0.93, 0.86, 0.73)), s5a),
    ("5B", 132, setup("5B", (0.3, 0.35, 0.55), (0.8, 0.85, 1.0), (0.38, 0.4, 0.62), (0.7, 0.78, 1.0), 2.2, (0.55, 0.58, 0.72)), s5b),
    ("5C", 132, setup("5C", (0.99, 0.86, 0.82), (1.08, 0.95, 0.9), (0.78, 0.62, 0.7), (1.0, 0.85, 0.8), 3.0, (0.97, 0.86, 0.8)), s5c),
]

if __name__ == "__main__":
    L.render_shots(SHOTS, os.path.join(F.OUT, "ch02", "roads_test" if TEST else "roads"), TEST, ONLY, cast=CAST)
