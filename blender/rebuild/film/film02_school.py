"""Chapter 02 (欢哥 · My Brother), beat 4: the same school. The brothers are teenagers now, in the school tracksuit.
  4A morning   down the poplar avenue on the old black bicycle: 欢哥 pedals, the little one rides on the rack with his
               arms round his brother's waist, Claude rides in the front basket, the dog runs alongside
  4B           at the school gate an older boy shoves the little one; 欢哥 steps in between and the boy backs off
  4C noon      欢哥's summer job: carrying sacks across a brick yard in the hard sun, sweating
  4D           the same afternoon at home: the little one eats watermelon on the doorstep with Claude and the dog

  blender -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/film/film02_school.py -- [--test] [--only 4B]
Frames go to renders/film/ch02/school/####.png (504 frames, 21 s).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402
import film02_lib as L  # noqa: E402

ARGS = F.argv()
TEST, ONLY = "--test" in ARGS, (ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None)
sc = bpy.context.scene
F.render_settings(sc, samples=24)
F.K.palette_material()
yaw_to, ease, lerp = F.yaw_to, F.ease, F.lerp

for o in [o for o in bpy.data.objects if o.name.startswith(("umbrella open", "corn drying", "corn cob pile", "kid chair", "stool", "drying rack"))]:
    bpy.data.objects.remove(o, do_unlink=True)

T = F.SL.toon
PR = L.Props()

# ---------------------------------------------------------------- the old black bicycle, facing +Y, wheels on the ground
black, chrome, rubber = T("bike black", (0.08, 0.08, 0.1)), T("bike chrome", (0.75, 0.76, 0.78)), T("tyre", (0.05, 0.05, 0.05))
seat_m, basket_m = T("saddle", (0.25, 0.15, 0.08)), T("basket", (0.55, 0.56, 0.6))
bike = bpy.data.objects.new("film:bike", None)
sc.collection.objects.link(bike)
PR.add("bike", bike, "4A")
WR = 0.34
wheels = []
for y in (-0.52, 0.52):
    w = PR.ring(f"wheel {y}", WR, 0.022, rubber, "4A")
    w.rotation_mode = "ZYX"  # spin about the wheel's own axis first, then stand it up
    w.rotation_euler = (0, math.pi / 2, 0)
    w.parent = bike
    w.location = (0, y, WR)
    for k in range(6):  # spokes
        s = PR.stick(f"spoke {y} {k}", 0.003, chrome, "4A", verts=4)
        a = k / 6 * math.pi
        L.set_stick(s, (-math.cos(a) * WR, -math.sin(a) * WR, 0), (math.cos(a) * WR, math.sin(a) * WR, 0))
        s.parent = w
    wheels.append(w)
FRAME = [((0, -0.52, WR), (0, -0.12, 0.86)), ((0, -0.52, WR), (0, 0.0, 0.3)), ((0, 0.0, 0.3), (0, -0.12, 0.86)),
         ((0, 0.0, 0.3), (0, 0.4, 0.9)), ((0, -0.1, 0.8), (0, 0.4, 0.9)), ((0, 0.4, 0.9), (0, 0.52, WR)),
         ((0, 0.4, 0.9), (0, 0.38, 1.05)), ((-0.27, 0.36, 1.05), (0.27, 0.36, 1.05))]
for k, (a, b) in enumerate(FRAME):
    s = PR.stick(f"bike tube {k}", 0.016, black if k < 7 else chrome, "4A")
    L.set_stick(s, a, b)
    s.parent = bike
PR.box("saddle", (0, -0.14, 0.89), (0.12, 0.24, 0.05), seat_m, "4A").parent = bike
PR.box("rack", (0, -0.45, 0.74), (0.2, 0.36, 0.025), chrome, "4A").parent = bike
basket = PR.box("basket", (0, 0.62, 0.92), (0.34, 0.3, 0.2), basket_m, "4A")
basket.parent = bike
pedals = [PR.box(f"pedal {k}", (0, 0, 0), (0.1, 0.05, 0.02), black, "4A") for k in range(2)]

# school bags, parented to the torsos below
bag_m = [T("bag blue", (0.18, 0.3, 0.6)), T("bag red", (0.7, 0.2, 0.15))]

# 4C: the brick yard: brick stacks, a heap of sacks and the sack on his shoulder; sweat drops
sack_m = T("sack", (0.85, 0.8, 0.66))
YARDB = Vector((-60.0, 192.0, 0))
for k, (dx, dy, r) in enumerate(((-3.0, 2.5, 0.0), (-1.5, 3.2, 0.3), (2.6, 2.8, -0.2), (4.0, 1.4, 1.2))):
    o = PR.kit("brick stack", "4C")
    o.location = (YARDB.x + dx, YARDB.y + dy, 0)
    o.rotation_euler = (0, 0, r)
    o.scale = (1.7, 1.7, 2.2)
for k in range(9):
    PR.box(f"sack heap {k}", (YARDB.x + 3.4 + (k % 3) * 0.52, YARDB.y - 0.8 + (k // 3) * 0.08, 0.09 + (k // 3) * 0.17),
           (0.5, 0.32, 0.18), sack_m, "4C").rotation_euler = (0, 0, 0.1 * (k % 2))
sack = PR.ball("sack on shoulder", (0, 0, 0), 1.0, sack_m, "4C")
sack.scale = (0.17, 0.3, 0.12)  # a stuffed sack, lying across his shoulder
sweat_m = L.emission_mat("sweat", (0.85, 0.93, 1.0), 1.1)
sweat = [PR.ball(f"sweat {k}", (0, 0, 0), 0.008, sweat_m, "4C", sub=1) for k in range(6)]
# 4D: watermelon slices (a wedge of red with a green rind)
red_m, rind_m, seed_m = T("melon red", (0.88, 0.2, 0.2)), T("melon rind", (0.25, 0.5, 0.2)), T("melon seed", (0.08, 0.06, 0.05))


def melon(name, groups, r=0.13):
    n = 9
    vs = [(0, 0, 0), (0, 0, -0.025)]
    for k in range(n + 1):
        a = math.pi * k / n
        vs += [(math.cos(a) * r, math.sin(a) * r * 0.1, -math.sin(a) * r), (math.cos(a) * r, -math.sin(a) * r * 0.1, -math.sin(a) * r)]
    fs = [(0, 2 + 2 * k, 2 + 2 * (k + 1)) for k in range(n)] + [(1, 3 + 2 * (k + 1), 3 + 2 * k) for k in range(n)]
    o = PR.mesh(name, [(x * 0.86, y, -z * 0.86) for x, y, z in vs], fs, red_m, groups)
    rind = PR.mesh(f"{name} rind", [(x, y + 0.006, -z) for x, y, z in vs], fs, rind_m, groups)  # a green rim just behind
    rind.parent = o
    return o


melons = [melon(f"melon {k}", "4D", r) for k, r in enumerate((0.13, 0.1))]
door_stool = PR.box("doorstep stool", (0, 0, 0), (0.34, 0.3, 0.3), T("stool wood", (0.5, 0.33, 0.18)), "4D")
plate = PR.ball("plate", (0, 0, 0), 0.13, T("plate", (0.95, 0.95, 0.93)), "4D")
plate.scale = (1, 1, 0.08)

# ---------------------------------------------------------------- the cast
people = bpy.data.collections.new("film people")
sc.collection.children.link(people)
huan = L.person(people, "teen_huan")
work = L.person(people, "teen_huan_work")
me = L.person(people, "teen_me")
bully = L.person(people, "bully")
claude = F.claude_creature(people, 1.1)
kit = F.append_rigs(("dog",))
dog = kit["dog"]
CAST = (huan, work, me, bully, claude, dog)
for p, m in ((huan, bag_m[0]), (me, bag_m[1])):
    d = F.DIMS[p.kind]
    b = PR.box(f"bag {p.kind}", (0, 0, 0), (0.28, 0.11, 0.33), m, "4A 4B")
    b.parent = p.parts["torso"]
    b.location = (0, -d["chest"] - 0.06, d["tl"] * 0.5)
cam = L.camera("school", 30)


def ride(f, n):
    t = f / F.FPS
    v = 3.0
    x, y = -1.6, -452.0 + t * v  # on the avenue's paving
    z = L.floor(x, y)
    bike.location = (x, y, z)
    bike.rotation_euler = (0, 0, 0)
    for w in wheels:
        w.rotation_euler = (0, math.pi / 2, t * v / WR)
    ph = t * 5.5  # pedalling
    for k, pd in enumerate(pedals):
        a = ph + k * math.pi
        pd.location = (x + (0.1 if k else -0.1), y + math.cos(a) * 0.17, z + 0.3 + math.sin(a) * 0.17)
    # 欢哥 on the saddle, leaning to the handlebars, pedalling
    L.place(huan, x, y - 0.18, 0.0, z + 0.86 - F.DIMS["teen_huan"]["hip"] + 0.03)
    P = huan.parts
    P["torso"].rotation_euler.x = -0.32
    P["head"].rotation_euler.x = 0.22
    for s, k in (("L", 0), ("R", 1)):
        a = ph + k * math.pi
        P[f"leg {s}"].rotation_euler.x = 0.95 + 0.38 * math.sin(a)
        P[f"knee {s}"].rotation_euler.x = -1.15 + 0.45 * math.sin(a)
        P[f"arm {s}"].rotation_euler = (1.05, 0.22 if s == "R" else -0.22, 0)
        P[f"forearm {s}"].rotation_euler = (0.35, 0, 0)
    P["hips"].rotation_euler.z = math.sin(ph) * 0.04
    # the little one on the rack, legs dangling, arms round his brother's waist, looking about
    L.place(me, x, y - 0.5, 0.0, z + 0.755 - F.DIMS["teen_me"]["hip"] + 0.03)
    Q = me.parts
    for s, k in (("L", -1), ("R", 1)):
        Q[f"leg {s}"].rotation_euler = (0.75, k * 0.22, 0)
        Q[f"knee {s}"].rotation_euler.x = -0.5 + 0.12 * math.sin(t * 3 + k)
        Q[f"arm {s}"].rotation_euler = (1.25, k * 0.42, 0)
        Q[f"forearm {s}"].rotation_euler = (0.2, k * 0.6, 0)
    Q["torso"].rotation_euler.x = -0.12
    L.head_turn(me, 0.45 * math.sin(t * 0.8))
    Q["head"].rotation_euler.x = 0.05
    # Claude in the basket, the dog running beside
    bpy.context.view_layer.update()
    bp = basket.matrix_world.translation
    claude.root.scale = (0.42, 0.42, 0.42)
    claude.root.location = bp + Vector((0, 0.0, -0.02))
    claude.root.rotation_euler = (0, 0, 0)
    F.creature(claude, t, 0, 0, blink=1.0 if 70 <= f <= 73 else 0)
    L.place(dog, x + 0.85, y + 0.2 + math.sin(t * 2) * 0.3, 0.0)
    F.quad(dog, t, v, t * 14, wag=1.0)
    k = f / n
    L.aim(cam, Vector((x + 0.9 - k * 0.5, y + 3.4, 1.0)), Vector((x - 0.05, y - 0.25, 0.95)), lens=34)


G = Vector((-37.0, 211.5, 0))  # the middle of the school gate


def gate(f, n):
    t = f / F.FPS
    claude.root.scale = (1, 1, 1)
    # the brothers come in through the gate; 欢哥 a step ahead
    walk_in = min(t, 1.7)
    hx, hy = -37.45, 209.6 + walk_in * 1.9
    mx, my = -36.65, 209.0 + walk_in * 1.9
    push = ease((t - 2.0) / 0.25)
    stumble = ease((t - 2.1) / 0.4)
    step = ease((t - 2.6) / 0.6)       # 欢哥 steps in between
    back_off = ease((t - 3.9) / 0.5)
    leave = max(0.0, t - 4.6)
    L.place(huan, lerp(hx, -36.7, step), lerp(hy, my + 0.55 - 0.3 * stumble, step), lerp(0.0, -0.15, step))
    F.biped(huan, t, 1.2 if t < 1.7 or 2.6 < t < 3.2 else 0, t * 5)
    if step > 0.5:  # squared up: shoulders back, arms a little out
        for s, k in (("L", -1), ("R", 1)):
            huan.parts[f"arm {s}"].rotation_euler = (0.1, k * -0.25, 0)
        huan.parts["torso"].rotation_euler.x = 0.06
    if t > 4.6:  # then a hand on his brother's shoulder
        huan.parts["arm R"].rotation_euler = (0.35, 0.9, 0)
        huan.parts["forearm R"].rotation_euler = (0.4, 0.4, 0)
    L.place(me, mx, my - 0.3 * stumble, 0.0)
    F.biped(me, t, 1.2 if t < 1.7 else 0, t * 5)
    me.parts["torso"].rotation_euler.x = 0.25 * stumble * (1 - ease((t - 3.0) / 0.5))
    if t > 3.2:
        L.head_turn(me, 0.35)  # peeking out from behind his brother
    # the older boy: steps up, shoves, backs off with his hands up, walks away east
    bx, by = -36.55, 213.6
    L.place(bully, lerp(bx, bx - 0.05, push) + leave * 1.2, by - 0.45 * ease((t - 1.6) / 0.4) + 0.7 * back_off,
            math.pi if leave <= 0 else yaw_to(1, 0.2))
    F.biped(bully, t, 1.0 if 1.6 < t < 2.0 or leave > 0 else 0, t * 5)
    if leave <= 0:
        bully.parts["arm R"].rotation_euler.x = 1.35 * push * (1 - back_off) + 0.5 * back_off
        if back_off > 0:
            for s in ("L", "R"):
                bully.parts[f"arm {s}"].rotation_euler.x = 1.9 * back_off
        bully.parts["head"].rotation_euler.x = -0.15
    L.offstage(claude)
    L.place(dog, -38.6, 209.8, yaw_to(0.6, 1))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.3 if t < 2 else 0.0)
    L.aim(cam, Vector((-33.0, 213.9, 1.3)), Vector((-36.8, 212.3, 1.0)), lens=30)


def job(f, n):
    t = f / F.FPS
    # 欢哥 crosses the yard with a sack on his shoulder, slow, bent under it
    s = t * 0.95
    x, y = YARDB.x - 2.6 + s, YARDB.y
    L.place(work, x, y, yaw_to(1, 0))
    F.biped(work, t, 0.95, s * 4.4)
    P = work.parts
    P["torso"].rotation_euler.x = -0.22
    P["head"].rotation_euler.x = -0.1
    P["arm R"].rotation_euler = (2.9, 0.25, 0)  # a hand up holding the sack steady
    P["forearm R"].rotation_euler = (2.1, 0, 0)
    bpy.context.view_layer.update()
    sh = P["arm R"].matrix_world.translation
    sack.location = sh + Vector((0, 0, 0.1))
    sack.rotation_euler = (0, 0.25, 0)
    hd = P["head"].matrix_world
    for k, o in enumerate(sweat):  # drops running down from his temples, again and again
        a = (t * 0.8 + k / 6) % 1
        side = -1 if k % 2 else 1
        o.location = hd @ Vector((side * 0.1, 0.05, 0.18 - a * 0.16))
        o.hide_render = a > 0.9
    L.offstage(huan, me, bully, dog)
    L.place(claude, YARDB.x + 2.4, YARDB.y + 1.3, yaw_to(-0.6, -0.5))
    claude.root.scale = (1, 1, 1)
    F.creature(claude, t, 0, 0, blink=1.0 if 40 <= f <= 43 else 0)
    L.aim(cam, Vector((x + 1.6, y - 3.6, 0.9)), Vector((x + 0.2, y, 1.05)), lens=30)


DOOR = Vector((-31.2, -107.25, 0))


def melon_time(f, n):
    t = f / F.FPS
    # the little one on a stool by the door, a slice in his right hand, a bite now and then, swinging his feet;
    # Claude beside him with its own slice on a plate
    z0 = L.floor(DOOR.x, DOOR.y)
    door_stool.location = (DOOR.x, DOOR.y, z0 + 0.15)
    L.place(me, DOOR.x, DOOR.y, math.pi, z0 + 0.3 - F.DIMS["teen_me"]["hip"] + 0.03)
    me.reset()
    L.sit(me, 0.0)
    Q = me.parts
    bite = max(0.0, math.sin(t * 2.0 - 1.0)) ** 2  # up to the mouth, then down to the lap
    Q["arm R"].rotation_euler = (0.75 + 0.4 * bite, -0.15, 0)
    Q["forearm R"].rotation_euler = (1.0 + 0.55 * bite, 0.25, 0)
    Q["arm L"].rotation_euler = (0.55, 0.1, 0)
    Q["forearm L"].rotation_euler = (0.6, 0, 0)
    for s in ("L", "R"):
        Q[f"knee {s}"].rotation_euler.x = -1.4 + 0.25 * math.sin(t * 4 + (0 if s == "L" else math.pi))
    Q["head"].rotation_euler.x = -0.12 * bite
    h = L.hand(me, "R")
    melons[0].location = h + Vector((0.02, -0.03, 0.08))
    melons[0].rotation_euler = (0.2, math.pi, -0.6)  # rind down, the red flesh up, its face towards the camera
    L.place(claude, DOOR.x + 0.62, DOOR.y - 0.2, math.pi + 0.3)
    claude.root.scale = (1, 1, 1)
    F.creature(claude, t, 0, 0, blink=1.0 if 50 <= f <= 53 else 0, lean=-0.12)
    pz = L.floor(DOOR.x + 0.55, DOOR.y - 0.62)
    plate.location = (DOOR.x + 0.5, DOOR.y - 0.62, pz + 0.012)
    melons[1].location = (DOOR.x + 0.5, DOOR.y - 0.62, pz + 0.03)
    melons[1].rotation_euler = (math.pi / 2, 0, 0.4)  # lying on the plate
    L.place(dog, DOOR.x - 0.7, DOOR.y - 0.5, math.pi - 0.6)
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.5)
    L.offstage(huan, work, bully)
    L.aim(cam, Vector((DOOR.x - 1.5, DOOR.y - 2.7, 1.0)), Vector((DOOR.x + 0.15, DOOR.y - 0.1, 0.55)), lens=32)


def setup(group, season, preset, el=None, az=None):
    def go():
        L.environment(season, preset, el, az)
        PR.show(group)
    return go


SHOTS = [
    ("4A", 144, setup("4A", "summer", "golden sunset", 14, 95), ride),
    ("4B", 144, setup("4B", "autumn", "spring clear"), gate),
    ("4C", 120, setup("4C", "summer", "summer afternoon", 72), job),
    ("4D", 96, setup("4D", "summer", "summer afternoon", 40), melon_time),
]

if __name__ == "__main__":
    L.render_shots(SHOTS, os.path.join(F.OUT, "ch02", "school_test" if TEST else "school"), TEST, ONLY, cast=CAST)
