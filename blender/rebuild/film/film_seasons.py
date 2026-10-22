"""The seasons montage of the film: little Claude, the boy and the dog through a village year, a few seconds each.
  A spring    flying the swallow kite over the green wheat
  B summer    fishing at the north pond: the float dips, a carp leaps
  C shower    running along the village road in a summer shower
  D autumn    roasting sweet potatoes on a little fire at the edge of the field
  E winter    sliding on the frozen pond in falling snow
  F night     catching fireflies on the pond bank on a summer night

  blender -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/film/film_seasons.py -- [--test] [--only A]
Frames go to renders/film/seasons/####.png; each vignette is rendered with its own season and sky.
"""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402
sys.path.insert(0, os.path.join(F.REBUILD, "kit"))
import sky as SKY  # noqa: E402

ARGS = F.argv()
TEST = "--test" in ARGS
ONLY = ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None
SL, K = F.SL, F.K
sc = bpy.context.scene
F.render_settings(sc, samples=24)
K.palette_material()
rng = random.Random(5)

for o in [o for o in bpy.data.objects if o.name.startswith(("umbrella open", "corn drying", "corn cob pile", "kid chair", "stool green"))]:
    bpy.data.objects.remove(o, do_unlink=True)

DATA = json.load(open(os.path.join(F.REPO, "public", "models", "v2", "village.json"), encoding="utf8"))
B = lambda x, z: (x, -z)  # three.js (x, z) -> Blender (x, y)


_FLOOR = {}


def floor(x, y, top=3.0):
    """the ground under (x, y), cached on a 10 cm grid (the ground does not move; depsgraph updates are slow)"""
    key = (round(x * 10), round(y * 10))
    if key not in _FLOOR:
        _FLOOR[key] = _floor(x, y, top)
    return _FLOOR[key]


def _floor(x, y, top=3.0):
    o = Vector((x, y, top))
    for _ in range(8):
        hit = sc.ray_cast(bpy.context.evaluated_depsgraph_get(), o, Vector((0, 0, -1)))
        if not hit[0]:
            return 0.1
        if not hit[4].name.startswith(("claude:", "child:", "dog:", "film:")):
            return hit[1].z
        o = hit[1] - Vector((0, 0, 0.002))
    return 0.1


# ---------------------------------------------------------------- environment: season and sky
dome = bpy.data.materials.get("sky dome")
ramp = next(n for n in dome.node_tree.nodes if n.type == "VALTORGB")
sun = bpy.data.objects["sun"]
ng = SL.toon_group()


def environment(season, preset, sun_el=None):
    P = dict(SKY.PRESETS[preset])
    F.refresh_palette(season)
    e = ramp.color_ramp.elements
    e[0].color, e[1].color, e[2].color = (*P["horizon"], 1), (*P["mid"], 1), (*P["zenith"], 1)
    sun.data.color = P["sun"]
    sun.data.energy = P["sun_strength"]
    el, az = math.radians(sun_el if sun_el is not None else P["sun_el"]), math.radians(P["sun_az"])
    sv = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    sun.rotation_mode = "QUATERNION"
    sun.rotation_quaternion = sv.to_track_quat("Z", "Y")
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*P["ambient"], 1)
    bg.inputs["Strength"].default_value = P["ambient_strength"]
    ng.nodes["global lit"].outputs[0].default_value = (*P["lit"], 1)
    ng.nodes["global shadow"].inputs["B"].default_value = (*P["shadow"], 1)
    clouds = bpy.data.collections.get("clouds")
    if clouds:
        clouds.hide_render = preset in ("night", "snow day", "overcast")


# ---------------------------------------------------------------- props
props = bpy.data.collections.new("film props")
sc.collection.children.link(props)
ALL_PROPS = {}


def prop(name, obj, group):
    obj.name = f"film:{name}"
    for c in obj.users_collection:
        c.objects.unlink(obj)
    props.objects.link(obj)
    ALL_PROPS.setdefault(group, []).append(obj)
    return obj


def emission_mat(name, color, strength):
    m = bpy.data.materials.new(name)
    m.node_tree.nodes.clear()
    o = m.node_tree.nodes.new("ShaderNodeOutputMaterial")
    e = m.node_tree.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*color, 1)
    e.inputs["Strength"].default_value = strength
    m.node_tree.links.new(e.outputs[0], o.inputs["Surface"])
    return m


def kit_copy(name, group):
    src = bpy.data.objects.get(f"KIT {name}") or bpy.data.objects.get(f"KIT {name} L0")
    o = bpy.data.objects.new(name, src.data)
    sc.collection.objects.link(o)
    return prop(name, o, group)


def mesh_from(name, verts, faces, mat, group):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    return prop(name, o, group)


def stick(name, p0, p1, r, mat, group):
    p0, p1 = Vector(p0), Vector(p1)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r, depth=(p1 - p0).length, location=(p0 + p1) / 2)
    o = bpy.context.object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = (p1 - p0).to_track_quat("Z", "Y")
    o.data.materials.append(mat)
    return prop(name, o, group)


def set_stick(o, p0, p1):
    p0, p1 = Vector(p0), Vector(p1)
    o.location = (p0 + p1) / 2
    o.rotation_quaternion = (p1 - p0).to_track_quat("Z", "Y")
    o.scale = (1, 1, (p1 - p0).length / o.dimensions.z * o.scale.z if o.dimensions.z else 1)


T = SL.toon
red, blue, gold, bamboo = T("kite red", (0.78, 0.18, 0.12)), T("kite blue", (0.15, 0.3, 0.6)), T("kite gold", (0.9, 0.7, 0.2)), T("bamboo", (0.75, 0.62, 0.32))
line_m = T("line", (0.9, 0.9, 0.85))

# A: the swallow kite with two tails, and its string
kite = mesh_from("kite", [(0, 0, 0.45), (-0.75, 0, 0.12), (-0.35, 0, -0.05), (0, 0, -0.55), (0.35, 0, -0.05), (0.75, 0, 0.12)],
                 [(0, 1, 2, 3), (0, 3, 4, 5)], red, "A")
kite_tail = [mesh_from(f"kite tail {k}", [(-0.03, 0, 0), (0.03, 0, 0), (0.03, 0, -1.4), (-0.03, 0, -1.4)], [(0, 1, 2, 3)], [blue, gold][k], "A") for k in range(2)]
kite_line = stick("kite line", (0, 0, 0), (0, 0, 1), 0.004, line_m, "A")
# B: stool, rod, line, float, the carp, a splash
stool = kit_copy("stool red", "B")
rod = stick("rod", (0, 0, 0), (0, 0, 1), 0.012, bamboo, "B")
fline = stick("fishing line", (0, 0, 0), (0, 0, 1), 0.002, line_m, "B")
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, location=(0, 0, 0))
flt = prop("float", bpy.context.object, "B")
flt.data.materials.append(red)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, location=(0, 0, 0))
fish = prop("carp", bpy.context.object, "B")
fish.scale = (0.09, 0.26, 0.11)
fish.data.materials.append(T("carp", (0.85, 0.62, 0.25)))
bpy.ops.mesh.primitive_cone_add(radius1=0.09, radius2=0.0, depth=0.12, location=(0, -0.3, 0), rotation=(math.pi / 2, 0, 0))
ftail = prop("carp tail", bpy.context.object, "B")
ftail.data.materials.append(T("carp fin", (0.8, 0.35, 0.2)))
ftail.parent = fish
ftail.location = (0, -0.55, 0)
ftail.scale = (1 / 0.09 * 0.09, 1 / 0.26 * 0.26, 1 / 0.11 * 0.11)
splash_m = emission_mat("splash", (0.95, 0.97, 1.0), 1.2)
splash = []
for k in range(24):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.025)
    o = prop(f"drop {k}", bpy.context.object, "B")
    o.data.materials.append(splash_m)
    splash.append((o, Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(1.6, 3.2)))))
# C / E: rain streaks and snowflakes, one mesh each, scrolled down every frame
def particle_box(name, n, size, w, h, group, mat):
    verts, faces = [], []
    for k in range(n):
        x, y, z = rng.uniform(-w, w), rng.uniform(-w, w), rng.uniform(0, h)
        i = len(verts)
        if name == "rain":
            verts += [(x, y, z), (x + 0.012, y, z), (x + 0.012, y, z + size), (x, y, z + size)]
        else:
            verts += [(x - size, y, z - size), (x + size, y, z - size), (x + size, y, z + size), (x - size, y, z + size)]
        faces.append((i, i + 1, i + 2, i + 3))
    return mesh_from(name, verts, faces, mat, group)


rain = [particle_box("rain", 2500, 0.35, 14, 12, "C", emission_mat("rain", (0.75, 0.8, 0.88), 0.7)) for _ in range(2)]
snow = [particle_box("snow", 2200, 0.025, 14, 10, "E", emission_mat("snow", (1, 1, 1), 1.0)) for _ in range(2)]
# D: a little fire of sticks in a ring of stones, flames, smoke, and the sweet potato on a stick
fire_c = Vector((0, 0, 0))
stones = []
for k in range(8):
    a = k / 8 * math.tau
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.08, location=(math.cos(a) * 0.32, math.sin(a) * 0.32, 0.04))
    stones.append(prop(f"stone {k}", bpy.context.object, "D"))
    stones[-1].data.materials.append(T("stone", (0.45, 0.43, 0.4)))
flames = []
for k, c in enumerate([(1, 0.55, 0.15), (1, 0.75, 0.3), (1, 0.45, 0.1), (1, 0.85, 0.45), (1, 0.6, 0.2)]):
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.08, depth=0.32, location=(0, 0, 0.16))
    o = prop(f"flame {k}", bpy.context.object, "D")
    o.data.materials.append(emission_mat(f"flame {k}", c, 1.4))
    flames.append((o, Vector((rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), 0)), rng.uniform(0, 6)))
smoke = []
for k in range(12):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.15)
    o = prop(f"smoke {k}", bpy.context.object, "D")
    sm = bpy.data.materials.new(f"smoke {k}")
    sm.node_tree.nodes.clear()
    so = sm.node_tree.nodes.new("ShaderNodeOutputMaterial")
    tr = sm.node_tree.nodes.new("ShaderNodeBsdfTransparent")
    df = sm.node_tree.nodes.new("ShaderNodeEmission")
    df.inputs["Color"].default_value = (0.8, 0.78, 0.75, 1)
    df.inputs["Strength"].default_value = 0.5
    mx = sm.node_tree.nodes.new("ShaderNodeMixShader")
    mx.inputs["Fac"].default_value = 0.18
    sm.node_tree.links.new(tr.outputs[0], mx.inputs[1])
    sm.node_tree.links.new(df.outputs[0], mx.inputs[2])
    sm.node_tree.links.new(mx.outputs[0], so.inputs["Surface"])
    sm.surface_render_method = "BLENDED"
    o.data.materials.append(sm)
    smoke.append((o, k / 12))
poke = stick("roasting stick", (0, 0, 0), (0, 0, 1), 0.01, T("stick", (0.4, 0.28, 0.16)), "D")
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06)
potato = prop("sweet potato", bpy.context.object, "D")
potato.scale = (1.7, 1, 1)
potato.data.materials.append(T("sweet potato", (0.5, 0.2, 0.25)))
# E: the frozen pond, from its outline
pond = DATA["pondShapes"]["north pond"]
pts = [B(x, z) for x, z in pond["outline"]]
ice = mesh_from("ice", [(x, y, pond["water"] + 0.05) for x, y in pts], [tuple(range(len(pts)))], T("ice", (0.82, 0.9, 0.95), var=0.3), "E")
# F: fireflies, the net and a glowing jar
fly_m = emission_mat("firefly", (0.7, 1.0, 0.25), 2.2)
flies = []
for k in range(30):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.025)
    o = prop(f"firefly {k}", bpy.context.object, "F")
    o.data.materials.append(fly_m)
    flies.append((o, Vector((rng.uniform(-4, 4), rng.uniform(-1, 5), rng.uniform(0.4, 1.8))), rng.uniform(0, 6)))
net_pole = stick("net pole", (0, 0, 0), (0, 0, 1), 0.012, bamboo, "F")
bpy.ops.mesh.primitive_torus_add(major_radius=0.18, minor_radius=0.01)
net_hoop = prop("net hoop", bpy.context.object, "F")
net_hoop.data.materials.append(T("net", (0.95, 0.95, 0.9)))
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.06, depth=0.14)
jar = prop("jar", bpy.context.object, "F")
jar.data.materials.append(emission_mat("jar glow", (0.8, 1.0, 0.5), 2.0))
# a little warm light for the fire and the jar
for name, group, color, energy in (("fire light", "D", (1, 0.6, 0.3), 60), ("jar light", "F", (0.75, 1.0, 0.5), 8)):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy, ld.color, ld.shadow_soft_size = energy, color, 0.1
    o = bpy.data.objects.new(name, ld)
    sc.collection.objects.link(o)
    prop(name, o, group)


def show(group):
    for g, objs in ALL_PROPS.items():
        for o in objs:
            o.hide_render = g != group


# ---------------------------------------------------------------- the cast
people = bpy.data.collections.new("film people")
sc.collection.children.link(people)
claude = F.claude_creature(people, 1.1)
kit = F.append_rigs(("child", "dog"))
boy, dog = kit["child"], kit["dog"]
yaw_to = F.yaw_to


def place(p, x, y, yaw, z=None):
    p.root.location = (x, y, floor(x, y) if z is None else z)
    p.root.rotation_euler = (0, 0, yaw)


def hand(p, side="R"):
    bpy.context.view_layer.update()
    return p.parts[f"arm {side}"].matrix_world @ Vector((0, 0, -0.42))


cam = F.camera("montage", 30)
sc.camera = cam


def aim(loc, target, lens=30):
    """place the camera directly (each frame is rendered on its own; no keys, so the vignettes don't mix)"""
    cam.location = loc
    F.look_at(cam, target)
    cam.data.lens = lens

# ---------------------------------------------------------------- the vignettes (frame counts at 24 fps)
WHEAT = Vector((-212.0, -205.0, 0))      # in the wheat, south-west of the village
BANK = Vector((-199.4, 162.6, 0))         # the north pond's south bank, facing north over the water
ROAD = Vector((-240.0, 37.5, 0))          # the main road through the village
ICE = Vector((-205.0, 172.0, pond["water"] + 0.05))


def v_spring(f, n):
    t = f / F.FPS
    k = f / n
    place(boy, WHEAT.x, WHEAT.y + k * 4, yaw_to(0.2, 1))
    F.biped(boy, t, 1.6, t * 5)
    boy.parts["arm R"].rotation_euler.x = 2.4
    boy.parts["arm R"].rotation_euler.y = -0.2
    boy.parts["head"].rotation_euler.x = -0.3
    place(claude, WHEAT.x - 0.2, WHEAT.y - 1.1 + k * 4, yaw_to(0.4, 1))
    F.creature(claude, t, 1.6, t * 9, hop=abs(math.sin(t * 4)) * 0.06)
    place(dog, WHEAT.x + 0.8, WHEAT.y - 0.9 + k * 4, yaw_to(0.1, 1))
    F.quad(dog, t, 2.0, t * 12, wag=0.9)
    h = hand(boy)
    kp = Vector((WHEAT.x - 2 + math.sin(t * 0.9) * 1.2, WHEAT.y + 15 + k * 4, 8.5 + math.sin(t * 1.3) * 0.6))
    kite.location = kp
    kite.rotation_euler = (math.radians(-20), math.sin(t * 2) * 0.2, math.sin(t * 1.1) * 0.15)
    for j, tl in enumerate(kite_tail):
        tl.location = kp + Vector(((j - 0.5) * 0.3, 0, -0.5))
        tl.rotation_euler = (math.sin(t * 6 + j) * 0.3, 0, math.sin(t * 4 + j) * 0.25)
    set_stick(kite_line, h, kp)
    aim(Vector((WHEAT.x + 2.4, WHEAT.y - 3.2 + k * 3.6, 0.85)), Vector((WHEAT.x - 0.8, WHEAT.y + 6 + k * 4, 3.6)), lens=22)


def v_fishing(f, n):
    t = f / F.FPS
    z0 = floor(BANK.x, BANK.y)
    stool.location = (BANK.x, BANK.y, z0)
    place(boy, BANK.x, BANK.y, 0.0, z0 + 0.22)
    boy.reset()
    P = boy.parts
    for s in ("L", "R"):
        P[f"leg {s}"].rotation_euler.x = 1.45
        P[f"knee {s}"].rotation_euler.x = -1.4
    P["hips"].location.z -= 0.62 - 0.08
    bite = F.ease((f - 50) / 6)        # the float goes under
    pull = F.ease((f - 56) / 10)        # the boy strikes, the rod comes up
    leap = (f - 60) / 26                # the carp leaps
    P["arm R"].rotation_euler.x = 1.0 + 0.7 * pull
    P["arm L"].rotation_euler.x = 0.9 + 0.6 * pull
    P["arm R"].rotation_euler.y = 0.25
    P["arm L"].rotation_euler.y = -0.25
    P["torso"].rotation_euler.x = 0.15 * pull
    h = hand(boy)
    elev = math.radians(30 + 45 * pull)
    tip = h + Vector((0, math.cos(elev) * 3.2, math.sin(elev) * 3.2))
    set_stick(rod, h - Vector((0, 0.3, 0.1)), tip)
    fpos = Vector((BANK.x + 0.3, BANK.y + 6.0, pond["water"] + 0.02 - 0.08 * bite * (1 - pull)))
    flt.location = fpos + Vector((0, 0, math.sin(t * 3) * 0.008))
    fish.hide_render = not (0 <= leap <= 1)
    if 0 <= leap <= 1:
        fp = fpos.lerp(fpos + Vector((0.6, -1.6, 0)), leap)
        fp.z = pond["water"] + math.sin(leap * math.pi) * 1.1
        fish.location = fp
        fish.rotation_euler = (math.radians(70) - leap * math.radians(140), 0, 0.3)
        set_stick(fline, tip, fp)
    else:
        set_stick(fline, tip, flt.location)
    for o, v in splash:
        for start in (60, 86):
            a = (f - start) / 14
            if 0 <= a <= 1:
                o.hide_render = False
                o.location = fpos + Vector((v.x * 0.5 * a, v.y * 0.5 * a, v.z * a - 4.9 * a * a * 0.6))
                break
        else:
            o.hide_render = True
    # Claude watches from beside the stool, jumps up when the fish leaps; the dog barks at the water
    place(claude, BANK.x + 0.55, BANK.y + 0.65, yaw_to(-0.1, 1))
    F.creature(claude, t, 0, 0, blink=1.0 if 30 <= f <= 33 else 0, lean=-0.1, hop=0.18 * max(0, math.sin(min(1, max(0, (f - 62) / 18)) * math.pi)))
    place(dog, BANK.x + 1.4, BANK.y + 0.1, yaw_to(-0.2, 1))
    F.quad(dog, t, 0, 0, sit=0 if f > 60 else 1, wag=0.9 if f > 60 else 0.3)
    aim(Vector((BANK.x + 3.4, BANK.y - 1.8, 1.2)), Vector((BANK.x - 0.2, BANK.y + 3.0, 0.4)), lens=26)


def v_shower(f, n):
    t = f / F.FPS
    s = t * 3.2
    base = ROAD + Vector((s, 0, 0))
    yaw = yaw_to(1, 0)
    place(boy, base.x, base.y, yaw)
    F.biped(boy, t, 3.2, s * 3.1)
    boy.parts["arm R"].rotation_euler.x = 2.9  # a hand over the head against the rain
    boy.parts["arm L"].rotation_euler.x = 2.6
    place(claude, base.x - 1.3, base.y - 0.6, yaw)
    F.creature(claude, t, 3.0, s * 7)
    place(dog, base.x - 0.6, base.y + 0.7, yaw)
    F.quad(dog, t, 3.4, t * 14, wag=0.9)
    drop = (t * 9) % 12
    for j, r in enumerate(rain):
        r.location = (base.x, base.y, 12 * j - drop - 1)
    aim(base + Vector((4.5, -3.6, 1.2)), base + Vector((-0.5, 0, 0.7)), lens=28)


def v_autumn(f, n):
    t = f / F.FPS
    c = WHEAT + Vector((2.0, -6.0, 0))
    z0 = floor(c.x, c.y)
    for o in stones:
        o.location.z = z0 + 0.04
    for o, off, ph in flames:
        o.location = (c.x + off.x, c.y + off.y, z0 + 0.16)
        o.scale = (1, 1, 0.8 + 0.35 * math.sin(t * 9 + ph))
    for k, (o, ph) in enumerate(smoke):
        a = (t * 0.35 + ph) % 1
        o.location = (c.x + math.sin(a * 6 + k) * 0.25, c.y + a * 0.6, z0 + 0.4 + a * 3.0)
        o.scale = [0.4 + a * 1.6] * 3
    for o in stones:
        pass
    fl = next(o for o in ALL_PROPS["D"] if o.name == "film:fire light")
    fl.location = (c.x, c.y, z0 + 0.5)
    fl.data.energy = 50 + 15 * math.sin(t * 13)
    # the boy squats by the fire with the potato on a stick; Claude and the dog sit close, warm
    place(boy, c.x, c.y - 0.85, 0.0)
    boy.reset()
    P = boy.parts
    P["hips"].location.z -= 0.36
    for s in ("L", "R"):
        P[f"leg {s}"].rotation_euler.x = 1.7
        P[f"knee {s}"].rotation_euler.x = -2.3
    P["torso"].rotation_euler.x = -0.3
    P["arm R"].rotation_euler.x = 1.2
    P["arm L"].rotation_euler.x = 1.1
    h = hand(boy)
    pt = Vector((c.x, c.y - 0.05, z0 + 0.32 + math.sin(t * 2) * 0.02))
    set_stick(poke, h, pt)
    potato.location = pt
    place(claude, c.x - 0.75, c.y - 0.35, yaw_to(0.8, 0.4))
    F.creature(claude, t, 0, 0, blink=1.0 if 60 <= f <= 63 else 0)
    place(dog, c.x - 0.25, c.y - 1.55, yaw_to(0.2, 1))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.6)
    for o in stones:
        o.location.x, o.location.y = c.x + (o.location.x - o.location.x), o.location.y
    for k, o in enumerate(stones):
        a = k / 8 * math.tau
        o.location = (c.x + math.cos(a) * 0.32, c.y + math.sin(a) * 0.32, z0 + 0.04)
    aim(Vector((c.x + 2.0, c.y + 1.4, 1.0)), Vector((c.x - 0.2, c.y - 0.5, 0.45)), lens=30)


def v_winter(f, n):
    t = f / F.FPS
    k = f / n
    # the boy slides across the ice, arms out; Claude spins along behind; the dog skitters
    p = ICE + Vector((k * 7.0, 0, 0))
    place(boy, p.x, p.y, yaw_to(1, 0), ICE.z)
    F.biped(boy, t, 0, 0)
    P = boy.parts
    P["leg L"].rotation_euler.x = 0.45
    P["leg R"].rotation_euler.x = -0.3
    P["arm L"].rotation_euler.y = 1.2
    P["arm R"].rotation_euler.y = -1.2
    P["torso"].rotation_euler.y = math.sin(t * 5) * 0.1
    place(claude, p.x - 1.6, p.y + 0.5, yaw_to(1, 0) + t * 6, ICE.z)
    F.creature(claude, t, 0, 0)
    place(dog, p.x - 0.7, p.y - 0.8, yaw_to(1, 0.2), ICE.z)
    F.quad(dog, t, 3.0, t * 20, wag=1.0)
    drift = (t * 1.1) % 10
    for j, s in enumerate(snow):
        s.location = (p.x + math.sin(t * 0.5) * 0.4, p.y, ICE.z + 10 * j - drift)
    aim(Vector((ICE.x + 1.5 + k * 6.5, ICE.y - 2.8, ICE.z + 0.9)), Vector((ICE.x + 0.5 + k * 7, ICE.y, ICE.z + 0.55)), lens=26)


def v_night(f, n):
    t = f / F.FPS
    c = BANK + Vector((2.0, -1.0, 0))
    place(boy, c.x, c.y, yaw_to(0.3, 1))
    F.biped(boy, t, 0, 0)
    swing = max(0.0, math.sin((t - 1.2) * 2.5)) if t > 1.2 else 0
    boy.parts["arm R"].rotation_euler.x = 1.6 + 0.8 * swing
    h = hand(boy)
    tip = h + Vector((math.sin(swing) * 0.5, 1.2, 0.6 - swing * 0.6))
    set_stick(net_pole, h, tip)
    net_hoop.location = tip
    jar.location = (c.x - 0.35, c.y - 0.1, floor(c.x - 0.35, c.y - 0.1) + 0.07)
    jl = next(o for o in ALL_PROPS["F"] if o.name == "film:jar light")
    jl.location = jar.location + Vector((0, 0, 0.2))
    place(claude, c.x - 1.0, c.y + 0.2, yaw_to(0.1, 1))
    F.creature(claude, t, 0, 0, hop=0.1 * abs(math.sin(t * 3)) if swing > 0.5 else 0)
    place(dog, c.x + 0.8, c.y - 0.3, yaw_to(-0.2, 1))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.5)
    for o, home, ph in flies:
        p = c + home + Vector((math.sin(t * 0.7 + ph) * 0.6, math.cos(t * 0.5 + ph) * 0.5, math.sin(t * 0.9 + ph * 2) * 0.3))
        p.z += floor(c.x, c.y)
        o.location = p
        o.hide_render = math.sin(t * 2.2 + ph * 3) < -0.2  # blinking
    aim(Vector((c.x + 1.0, c.y - 4.2, 1.1)), Vector((c.x - 0.2, c.y + 2.0, 1.0)), lens=26)


VIGNETTES = [  # name, frames, season, sky preset, sun elevation, scene function
    ("A", 108, "spring", "spring clear", None, v_spring),
    ("B", 120, "summer", "summer afternoon", None, v_fishing),
    ("C", 96, "summer", "overcast", None, v_shower),
    ("D", 108, "autumn", "golden sunset", 10, v_autumn),
    ("E", 108, "winter", "snow day", None, v_winter),
    ("F", 108, "summer", "night", None, v_night),
]

out = os.path.join(F.OUT, "seasons_test" if TEST else "seasons")
os.makedirs(out, exist_ok=True)
start = 1
for name, n, season, preset, el, fn in VIGNETTES:
    if ONLY and name != ONLY:
        start += n
        continue
    environment(season, preset, el)
    show(name)
    fish.hide_render = True
    frames = [int(n * 0.25), int(n * 0.6), int(n * 0.85)] if TEST else range(1, n + 1)
    for f in frames:
        sc.frame_set(start + f - 1)
        fn(f, n)
        bpy.context.view_layer.update()
        sc.render.filepath = os.path.join(out, f"{start + f - 1:04d}.png")
        bpy.ops.render.render(write_still=True)
        print("FRAME", name, start + f - 1)
    start += n
