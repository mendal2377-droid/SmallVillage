"""Chapter 02 (欢哥 · My Brother), beats 1-3: the childhood shots, a few seconds each, on the village layout.

Beat 1, following him
  1A spring    along the field ridge: the little one walks in his brother's footsteps, copying his stride and his hands
  1B spring    up on a low mud wall: 欢哥 hops up and balances along it, the little one scrambles up after him
  1C spring    the kite 欢哥 made: he lets it go, the little one runs with the string, the kite climbs
  1D sunset    on the pond bank: 欢哥 sits hugging his knees; the little one sits beside him the same way, and so does Claude
Beat 2, the fight
  2A summer    play-fighting with sticks in the yard, laughing; the dog bounces, Claude watches
  2B           the little one picks up a big stick, winds up and swings
  2C           欢哥 drops his stick and clutches his head; a thin red line between his fingers; the big stick falls
  2D           silence: a slow push-in on the little one, frozen
Beat 3, the hiding
  3A           the little one leads his brother by the hand out of the gate, looking back at the house
  3B           into the tall maize behind the village: 欢哥 sits down among the stalks; "stay here"
  3C noon      the little one tiptoes out of the house door with a bowl of lunch, Claude tiptoeing behind
  3D noon      in the maize: he hands over the bowl, 欢哥 eats; the wound has darkened
  3E evening   another day: the wound has scabbed over; 欢哥 ruffles his hair and they laugh
  3F dusk      the edge of the maize: Claude and the dog sit keeping watch, the stalks swaying

  blender -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/film/film02_childhood.py -- [--test] [--only 2C]
Frames go to renders/film/ch02/childhood/####.png (numbered through all shots; --test writes three stills per shot
to childhood_test/).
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
rng = random.Random(11)

for o in [o for o in bpy.data.objects if o.name.startswith(("umbrella open", "corn drying", "corn cob pile", "kid chair", "stool", "drying rack"))]:
    bpy.data.objects.remove(o, do_unlink=True)

DATA = json.load(open(os.path.join(F.REPO, "public", "models", "v2", "village.json"), encoding="utf8"))
yaw_to = F.yaw_to

_FLOOR = {}


def floor(x, y, top=3.0):
    """the ground under (x, y), cached on a 10 cm grid; skips the cast and the film props"""
    key = (round(x * 10), round(y * 10))
    if key not in _FLOOR:
        o = Vector((x, y, top))
        z = 0.1
        for _ in range(8):
            hit = sc.ray_cast(bpy.context.evaluated_depsgraph_get(), o, Vector((0, 0, -1)))
            if not hit[0]:
                break
            if not hit[4].name.startswith(("claude:", "child:", "dog:", "brother:", "film:", "maize")):
                z = hit[1].z
                break
            o = hit[1] - Vector((0, 0, 0.002))
        _FLOOR[key] = z
    return _FLOOR[key]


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


def prop(name, obj, groups):
    obj.name = f"film:{name}"
    for c in obj.users_collection:
        c.objects.unlink(obj)
    props.objects.link(obj)
    for g in groups.split():
        ALL_PROPS.setdefault(g, []).append(obj)
    return obj


def mesh_from(name, verts, faces, mat, groups):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    return prop(name, o, groups)


def stick(name, r, mat, groups, verts=6):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=1.0)
    o = bpy.context.object
    o.rotation_mode = "QUATERNION"
    o.data.materials.append(mat)
    return prop(name, o, groups)


def set_stick(o, p0, p1):
    p0, p1 = Vector(p0), Vector(p1)
    o.location = (p0 + p1) / 2
    o.rotation_quaternion = (p1 - p0).to_track_quat("Z", "Y")
    o.scale = (1, 1, max(0.001, (p1 - p0).length))


def box(name, center, size, mat, groups):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.scale = size
    o.data.materials.append(mat)
    return prop(name, o, groups)


T = SL.toon
red, blue, gold, bamboo = T("kite red", (0.78, 0.18, 0.12)), T("kite blue", (0.15, 0.3, 0.6)), T("kite gold", (0.9, 0.7, 0.2)), T("bamboo", (0.75, 0.62, 0.32))
line_m = T("line", (0.9, 0.9, 0.85))
wood_m = T("stick wood", (0.45, 0.3, 0.17))
wood_big = T("big stick", (0.36, 0.22, 0.12))

# 1B: a low mud wall at the edge of the field
mud = T("mud wall", (0.58, 0.44, 0.3), var=0.25)
WALL = Vector((8.6, -126.0, 0))
WALL_LEN, WALL_H = 5.0, 0.62
mud_wall = box("mud wall", (0, 0, 0), (0.34, WALL_LEN, WALL_H), mud, "1B")
# 1C: the swallow kite 欢哥 made, with two tails, and its string
kite = mesh_from("kite", [(0, 0, 0.45), (-0.75, 0, 0.12), (-0.35, 0, -0.05), (0, 0, -0.55), (0.35, 0, -0.05), (0.75, 0, 0.12)],
                 [(0, 1, 2, 3), (0, 3, 4, 5)], red, "1C")
kite_tail = [mesh_from(f"kite tail {k}", [(-0.03, 0, 0), (0.03, 0, 0), (0.03, 0, -1.4), (-0.03, 0, -1.4)], [(0, 1, 2, 3)], [blue, gold][k], "1C") for k in range(2)]
kite_line = stick("kite line", 0.004, line_m, "1C")
# beat 2: two play sticks and the big wooden stick
stick_b = stick("brother's stick", 0.014, wood_m, "2A 2B 2C")
stick_s = stick("little one's stick", 0.013, wood_m, "2A")
big = stick("big stick", 0.03, wood_big, "2A 2B 2C 2D", verts=7)
# the wound: two short red strokes down 欢哥's forehead, its colour changing from shot to shot
wound_m = T("wound", (0.72, 0.06, 0.06), var=0.0)
wound = [stick(f"wound {k}", 0.0055, wound_m, "2C 2D 3A 3B 3D 3E", verts=5) for k in range(2)]
# beat 3: the bowl of lunch (a white bowl with a blue rim, rice and greens) and chopsticks
bowl_m, rim_m, rice_m, greens_m = T("bowl", (0.93, 0.92, 0.88)), T("bowl rim", (0.2, 0.35, 0.65)), T("rice", (0.98, 0.97, 0.92)), T("greens", (0.25, 0.5, 0.18))
bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.04, radius2=0.075, depth=0.06)
bowl = prop("bowl", bpy.context.object, "3C 3D 3E")
bowl.data.materials.append(bowl_m)
bpy.ops.mesh.primitive_torus_add(major_radius=0.075, minor_radius=0.006, location=(0, 0, 0.03))
rim = prop("bowl rim", bpy.context.object, "3C 3D 3E")
rim.data.materials.append(rim_m)
rim.parent = bowl
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.068, location=(0, 0, 0.02))
rice = prop("rice", bpy.context.object, "3C 3D 3E")
rice.scale = (1, 1, 0.45)
rice.data.materials.append(rice_m)
rice.parent = bowl
for k in range(4):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.022, location=(math.cos(k * 1.7) * 0.03, math.sin(k * 1.7) * 0.03, 0.045))
    g = prop(f"greens {k}", bpy.context.object, "3C 3D 3E")
    g.data.materials.append(greens_m)
    g.parent = bowl
chop = [stick(f"chopstick {k}", 0.004, bamboo, "3C 3D 3E") for k in range(2)]

# the tall maize behind the village: a patch of rows along the west edge of the field east of the houses
MAIZE = Vector((10.3, -108.0, 0))   # the field edge; the rows run east from it, a furrow at y = MAIZE.y between two rows
maize_src = [bpy.data.objects.get(f"KIT maize tasselled {k} L0") or bpy.data.objects.get(f"KIT maize tall {k} L0") for k in range(2)]
maize = []
HIDE = Vector((MAIZE.x + 3.2, MAIZE.y, 0))  # the little clearing where 欢哥 hides
for row in range(-9, 9):
    for j in range(28):
        x = MAIZE.x + 0.3 + j * 0.34 + rng.uniform(-0.06, 0.06)
        y = MAIZE.y + 0.38 + row * 0.76 + rng.uniform(-0.06, 0.06)
        if ((x - HIDE.x) / 1.6) ** 2 + ((y - HIDE.y) / 1.35) ** 2 < 1:
            continue
        o = bpy.data.objects.new(f"maize {row} {j}", maize_src[(row + j) % 2].data)
        o.location = (x, y, 0)
        o.rotation_euler = (rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), rng.uniform(0, math.tau))
        s = rng.uniform(0.68, 0.8)  # about 2 m: well over the children's heads
        o.scale = (s, s, s)
        sc.collection.objects.link(o)
        prop(f"maize {row} {j}", o, "3B 3D 3E 3F")
        maize.append((o, rng.uniform(0, 6)))


def show(group):
    for objs in ALL_PROPS.values():
        for o in objs:
            o.hide_render = True
    for o in ALL_PROPS.get(group, []):
        o.hide_render = False


# ---------------------------------------------------------------- the cast
people = bpy.data.collections.new("film people")
sc.collection.children.link(people)
claude = F.claude_creature(people, 1.1)
brother = F.rig_object(F.person(people, "brother"))
kit = F.append_rigs(("child", "dog"))
boy, dog = kit["child"], kit["dog"]
CAST = (claude, brother, boy, dog)
OFF = Vector((-60.0, -60.0, 0))


def place(p, x, y, yaw, z=None):
    p.root.location = (x, y, floor(x, y) if z is None else z)
    p.root.rotation_euler = (0, 0, yaw)


def offstage(*ps):
    for p in ps:
        p.reset()
        p.root.location = OFF


def hand(p, side="R"):
    """the hand of a rig in world space (the brother has forearms; the kit's boy has one-piece arms)"""
    bpy.context.view_layer.update()
    if f"forearm {side}" in p.parts:
        d = F.DIMS["brother"]
        return p.parts[f"forearm {side}"].matrix_world @ Vector((0, 0, -d["fa"] - 0.03))
    return p.parts[f"arm {side}"].matrix_world @ Vector((0, 0, -0.42))


def shoulder(p, side="R"):
    bpy.context.view_layer.update()
    return p.parts[f"arm {side}"].matrix_world.translation.copy()


def grip(o, p, side, back=0.12, length=0.9):
    """a stick held in a hand, carried on as the line of the arm"""
    h = hand(p, side)
    d = (h - shoulder(p, side)).normalized()
    set_stick(o, h - d * back, h + d * length)
    return h + d * length


def sit(p, drop, legs=1.45, knees=-1.4):
    P = p.parts
    for s in ("L", "R"):
        P[f"leg {s}"].rotation_euler.x = legs
        P[f"knee {s}"].rotation_euler.x = knees
    P["hips"].location.z -= drop


def hug_knees(p, drop):
    """sitting on the ground, knees up, arms round them"""
    sit(p, drop, legs=2.2, knees=-2.4)
    P = p.parts
    P["torso"].rotation_euler.x = -0.3
    for s, k in (("L", -1), ("R", 1)):
        P[f"arm {s}"].rotation_euler = (1.0, k * 0.2, 0)
        if f"forearm {s}" in P:
            P[f"forearm {s}"].rotation_euler = (0.5, k * 0.3, 0)


def crouch(p, drop):
    P = p.parts
    P["hips"].location.z -= drop
    for s in ("L", "R"):
        P[f"leg {s}"].rotation_euler.x = 1.7
        P[f"knee {s}"].rotation_euler.x = -2.3
    P["torso"].rotation_euler.x = -0.25


def head_turn(p, a):
    p.parts["head"].rotation_euler.z += a


WOUND_DIRS = [(-0.42, 0.7, 0.58), (-0.52, 0.8, 0.22), (-0.55, 0.8, -0.08)]  # his left (-X), under his left hand


def show_wound(grow, color, length=1.0):
    """the red line down 欢哥's forehead (on his left), grown 0..1, in a given colour"""
    for n in wound_m.node_tree.nodes:  # the toon material's colour is its group's Base input
        if n.type == "GROUP":
            n.inputs["Base"].default_value = (*color, 1)
    bpy.context.view_layer.update()
    hd = brother.parts["head"].matrix_world
    hr = F.DIMS["brother"]["hr"]
    c = Vector((0, 0.005, hr * 1.22))
    pts = [hd @ (c + Vector(d).normalized() * hr * 1.06) for d in WOUND_DIRS]
    g = max(0.001, min(1.0, grow)) * length
    for k, o in enumerate(wound):
        a = min(1.0, max(0.0, g * 2 - k))
        o.hide_render = a <= 0.0
        set_stick(o, pts[k], pts[k].lerp(pts[k + 1], max(0.02, a)))


cam = F.camera("childhood", 30)
sc.camera = cam


def aim(loc, target, lens=30):
    cam.location = loc
    F.look_at(cam, target)
    cam.data.lens = lens


# ---------------------------------------------------------------- where things are (Blender metres)
RIDGE_X = 28.0                          # the ridge between two fields, south-east of the houses, running north
RIDGE_Y0 = -168.0
YARD = Vector((-31.1, -110.7, 0))       # the open yard is x -33.5..-28.5, y -114.8..-106.5; the gate is west at y -112.5
DOOR = Vector((-31.2, -106.9, 0))
GATE = Vector((-34.6, -112.5, 0))
FIELD_KITE = Vector((20.0, -150.0, 0))  # inside the field, beside the ridge
BANK = Vector((-199.4, 162.6, 0))       # the north pond's south bank, facing north over the water


# ---------------------------------------------------------------- beat 1
def s1a(f, n):
    t, k = f / F.FPS, f / n
    y = RIDGE_Y0 + t * 1.1
    place(brother, RIDGE_X, y, 0.0)
    F.biped(brother, t, 1.1, t * 5.2)
    place(boy, RIDGE_X, y - 1.0, 0.0)
    F.biped(boy, t, 1.1, t * 5.2)       # the same stride, in his footsteps
    hb = F.ease((t - 1.8) / 0.4)        # 欢哥 puts his hands behind his back ...
    hs = F.ease((t - 2.6) / 0.4)        # ... and a moment later, so does the little one
    for p, h in ((brother, hb), (boy, hs)):
        for s in ("L", "R"):
            p.parts[f"arm {s}"].rotation_euler.x = F.lerp(p.parts[f"arm {s}"].rotation_euler.x, -0.55, h)
            p.parts[f"arm {s}"].rotation_euler.y = F.lerp(0, 0.25 if s == "L" else -0.25, h)
    head_turn(boy, 0.0)
    boy.parts["head"].rotation_euler.x -= 0.18  # watching his brother's feet
    place(claude, RIDGE_X + 0.1, y - 2.1, 0.0)
    F.creature(claude, t, 1.1, t * 9)
    place(dog, RIDGE_X + 1.3 + math.sin(t * 1.3) * 0.5, y - 0.6 + math.sin(t * 0.9), yaw_to(0.2, 1))
    F.quad(dog, t, 1.6, t * 11, wag=0.9)
    aim(Vector((RIDGE_X - 3.0, y + 3.2 - k * 0.8, 0.9)), Vector((RIDGE_X, y - 0.9, 0.7)), lens=30)


def s1b(f, n):
    t = f / F.FPS
    x0, y0 = WALL.x, WALL.y - WALL_LEN / 2
    zw = floor(x0 + 0.6, y0)
    mud_wall.location = (x0, WALL.y, zw + WALL_H / 2)
    top = zw + WALL_H

    def on_wall(p, t0, ys, speed, scramble):
        """walk up to the wall, get up (a hop, or a scramble with hands on top), then balance along it, arms out"""
        u = t - t0
        if u < 0:
            place(p, x0 - 0.9, y0 - 0.6 + u * speed, 0.0)
            F.biped(p, t, speed, t * 5)
            return
        up = F.ease(u / (0.9 if scramble else 0.45))
        x = F.lerp(x0 - 0.9, x0, up)
        yy = y0 - 0.6 + ys * F.ease(u / 0.6) + max(0, u - 0.9) * speed * 0.6
        z = F.lerp(zw, top, up) + math.sin(up * math.pi) * (0.08 if scramble else 0.3)
        place(p, x, yy, 0.0, z)
        F.biped(p, t, speed * 0.6 if up >= 1 else 0, t * 4)
        P = p.parts
        if up < 1 and scramble:  # hands on the top of the wall, one knee up
            for s in ("L", "R"):
                P[f"arm {s}"].rotation_euler.x = 1.3
            P["leg L"].rotation_euler.x = 1.3 * (1 - up)
            P["knee L"].rotation_euler.x = -1.6 * (1 - up)
            P["torso"].rotation_euler.x = 0.4 * (1 - up)
        wob = math.sin(t * 3.1 + t0) * 0.12
        for s, k in (("L", 1), ("R", -1)):  # arms out for balance
            P[f"arm {s}"].rotation_euler.y = F.lerp(P[f"arm {s}"].rotation_euler.y, k * 1.35 + wob, F.ease((u - 0.5) / 0.4))
        P["torso"].rotation_euler.y += wob * 0.6

    on_wall(brother, 0.6, 0.6, 1.0, False)
    on_wall(boy, 2.0, 0.6, 1.0, True)
    place(claude, x0 - 0.75, y0 - 1.1 + min(t, 3.5) * 0.3, 0.0)
    F.creature(claude, t, 0.5 if t < 3.5 else 0, t * 8, hop=0.06 * abs(math.sin(t * 5)) if t > 3.5 else 0)
    place(dog, x0 - 1.0, y0 - 1.7, yaw_to(0.6, 0.4))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.8)
    aim(Vector((x0 - 4.2, y0 + 3.6, 1.0)), Vector((x0, y0 + 0.4, 0.9)), lens=28)


def s1c(f, n):
    t, k = f / F.FPS, f / n
    c = FIELD_KITE
    # 欢哥 stands back having launched it, arm still up; the little one runs with the string, looking up
    place(brother, c.x - 2.0, c.y + 0.4, yaw_to(0.3, 1))
    F.biped(brother, t, 0, 0)
    brother.parts["arm R"].rotation_euler.x = 2.4 + math.sin(t * 6) * 0.15  # cheering him on
    brother.parts["head"].rotation_euler.x = 0.35
    by = c.y + k * 5.0
    place(boy, c.x - 0.6, by, yaw_to(-0.05, 1))
    F.biped(boy, t, 2.4, t * 8)
    boy.parts["arm R"].rotation_euler.x = 2.3
    boy.parts["head"].rotation_euler.x = 0.3
    place(claude, c.x - 1.4, by - 1.4, 0.0)
    F.creature(claude, t, 2.2, t * 10, hop=abs(math.sin(t * 5)) * 0.07)
    place(dog, c.x + 0.4, by - 0.6, 0.0)
    F.quad(dog, t, 2.6, t * 13, wag=1.0)
    h = hand(boy)
    climb = F.ease(k * 1.3)
    kp = Vector((c.x - 1.5 + math.sin(t * 0.9) * 1.0, by + 6 + climb * 6, 1.6 + climb * 7.5 + math.sin(t * 1.3) * 0.4))
    kite.location = kp
    kite.rotation_euler = (math.radians(-20), math.sin(t * 2) * 0.2, math.sin(t * 1.1) * 0.15)
    for j, tl in enumerate(kite_tail):
        tl.location = kp + Vector(((j - 0.5) * 0.3, 0, -0.5))
        tl.rotation_euler = (math.sin(t * 6 + j) * 0.3, 0, math.sin(t * 4 + j) * 0.25)
    set_stick(kite_line, h, kp)
    aim(Vector((c.x + 2.6, c.y - 4.0 + k * 2.0, 0.8)), Vector((c.x - 0.6, c.y + 4.0 + k * 4, 2.6 + k * 2)), lens=24)


def s1d(f, n):
    t, k = f / F.FPS, f / n
    c = BANK + Vector((1.2, -0.3, 0))
    z = floor(c.x, c.y)
    place(brother, c.x + 0.42, c.y, 0.0, z)
    brother.reset()
    hug_knees(brother, 0.6)
    place(boy, c.x - 0.25, c.y, 0.0, z)
    boy.reset()
    hug_knees(boy, 0.55)
    # the little one glances at his brother, then at the water, like him
    head_turn(boy, -0.45 * F.ease((t - 0.6) / 0.4) * (1 - F.ease((t - 2.0) / 0.4)))
    place(claude, c.x - 0.85, c.y + 0.05, 0.0, z)
    F.creature(claude, t, 0, 0, blink=1.0 if 50 <= f <= 53 else 0)
    claude.parts["body"].rotation_euler.x = 0.15
    place(dog, c.x + 1.25, c.y - 0.1, yaw_to(-0.3, 1))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.3)
    # from behind and a little above: three backs against the bright water
    aim(Vector((c.x - 0.6 + k * 0.6, c.y - 3.2 + k * 0.4, 1.25)), Vector((c.x, c.y + 3.0, 0.45)), lens=32)


# ---------------------------------------------------------------- beat 2 (the yard)
B_AT = YARD + Vector((0.75, 0.15, 0))   # 欢哥, facing west
S_AT = YARD + Vector((-0.75, 0.0, 0))   # the little one, facing east
BIG_AT = YARD + Vector((-1.5, 0.9, 0))   # the big stick lying by the wall


def lay_big():
    z = floor(BIG_AT.x, BIG_AT.y) + 0.035
    set_stick(big, BIG_AT + Vector((0, -0.45, z)), BIG_AT + Vector((0.2, 0.55, z)))


def fighters(t, wound_grow=0.0):
    place(brother, B_AT.x, B_AT.y, yaw_to(-1, 0))
    place(boy, S_AT.x, S_AT.y, yaw_to(1, 0))


def s2a(f, n):
    t = f / F.FPS
    fighters(t)
    # a sword fight: little steps, both swinging, the sticks clacking up high between them, laughing
    F.biped(brother, t, 0.4, t * 6)
    F.biped(boy, t, 0.5, t * 6.5)
    sw = math.sin(t * 5.0)
    brother.parts["arm R"].rotation_euler.x = 1.7 + 0.6 * sw
    brother.parts["forearm R"].rotation_euler.x = 0.2
    boy.parts["arm R"].rotation_euler.x = 1.7 - 0.6 * sw
    for p in (brother, boy):
        p.parts["head"].rotation_euler.x = 0.12 + 0.05 * math.sin(t * 9)  # heads back, laughing
    grip(stick_b, brother, "R", length=0.75)
    grip(stick_s, boy, "R", length=0.6)
    lay_big()
    place(claude, YARD.x + 0.2, YARD.y + 2.6, yaw_to(0, -1))
    F.creature(claude, t, 0, 0, hop=0.05 * abs(math.sin(t * 5)))
    place(dog, YARD.x + 0.1 + math.sin(t * 2) * 0.6, YARD.y - 1.2, yaw_to(math.cos(t * 2), 0.4))
    F.quad(dog, t, 1.8, t * 12, wag=1.0)
    aim(Vector((YARD.x + 0.4, YARD.y - 4.2, 1.15)), Vector((YARD.x, YARD.y + 0.2, 0.85)), lens=30)


def s2b(f, n):
    t, u = f / F.FPS, f / n
    fighters(t)
    F.biped(brother, t, 0, 0)
    brother.parts["arm R"].rotation_euler.x = 0.5
    grip(stick_b, brother, "R", length=0.75)
    # the little one drops his stick, takes the big one in both hands, raises it high and swings
    pick = F.ease((f - 6) / 18)
    raise_ = F.ease((f - 30) / 16)
    swing = F.ease((f - 56) / 6)
    P = boy.parts
    if f < 30:
        place(boy, F.lerp(S_AT.x, BIG_AT.x + 0.15, pick), F.lerp(S_AT.y, BIG_AT.y + 0.5, pick), yaw_to(-0.4, -1))
        boy.reset()
        bend = F.ease((f - 14) / 10)
        P["torso"].rotation_euler.x = -0.95 * bend
        for s in ("L", "R"):
            P[f"leg {s}"].rotation_euler.x = 0.3 * bend
            P[f"knee {s}"].rotation_euler.x = -0.5 * bend
            P[f"arm {s}"].rotation_euler.x = 0.5 * bend
        lay_big()
    else:
        back = F.ease((f - 24) / 8)
        place(boy, F.lerp(BIG_AT.x + 0.15, S_AT.x + 0.15, back), F.lerp(BIG_AT.y + 0.5, S_AT.y, back), yaw_to(1, 0))
        boy.reset()
        a = F.lerp(1.0, 3.0, raise_)          # over the head
        a = F.lerp(a, 1.95, swing)            # and down, to his brother's head
        for s in ("L", "R"):
            P[f"arm {s}"].rotation_euler.x = a
            P[f"arm {s}"].rotation_euler.y = 0.18 if s == "L" else -0.18
        P["torso"].rotation_euler.x = 0.2 * raise_ * (1 - swing) - 0.3 * swing
        h = (hand(boy, "L") + hand(boy, "R")) / 2
        d = (h - (shoulder(boy, "L") + shoulder(boy, "R")) / 2).normalized()
        set_stick(big, h - d * 0.15, h + d * 1.05)
    stick_s.location = S_AT + Vector((0.1, -0.3, floor(S_AT.x, S_AT.y) + 0.015))
    stick_s.rotation_quaternion = Vector((1, 0.4, 0)).to_track_quat("Z", "Y")
    stick_s.scale = (1, 1, 0.65)
    brother.parts["head"].rotation_euler.z = -0.5 * F.ease((f - 44) / 8)  # he turns at the last moment
    place(claude, YARD.x + 0.2, YARD.y + 2.6, yaw_to(0, -1))
    F.creature(claude, t, 0, 0, lean=0.1 * raise_)
    place(dog, YARD.x + 0.4, YARD.y - 1.3, yaw_to(-0.3, 1))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.4)
    aim(Vector((YARD.x - 0.6, YARD.y - 3.2, 1.0)), Vector((YARD.x - 0.3, YARD.y + 0.2, 1.0)), lens=32)


def s2c(f, n):
    t = f / F.FPS
    fighters(t)
    hurt = F.ease(f / 8)
    brother.reset()
    P = brother.parts
    # he drops his stick, a hand flies to his head, he bends over
    P["arm L"].rotation_euler = (2.3 * hurt, -0.55 * hurt, 0)
    P["forearm L"].rotation_euler = (1.5 * hurt, 0, 0)
    P["arm R"].rotation_euler = (0.3, 0, 0)
    P["torso"].rotation_euler.x = -0.35 * hurt
    P["head"].rotation_euler.x = -0.3 * hurt
    crouch(brother, 0.12 * hurt)
    for s in ("L", "R"):
        P[f"leg {s}"].rotation_euler.x *= 0.35
        P[f"knee {s}"].rotation_euler.x *= 0.35
    show_wound(F.ease((f - 14) / 30), (0.72, 0.06, 0.06))
    fall = F.ease(f / 10)
    zb = floor(B_AT.x, B_AT.y)
    set_stick(stick_b, B_AT + Vector((-0.4, 0.2, F.lerp(1.0, zb + 0.015, fall))), B_AT + Vector((-0.4 - 0.75 * fall, 0.2 + 0.3 * fall, F.lerp(1.5, zb + 0.015, fall))))
    # the little one: arms still out from the swing, then the big stick slips from his hands
    boy.reset()
    Q = boy.parts
    drop = F.ease((f - 30) / 10)
    for s in ("L", "R"):
        Q[f"arm {s}"].rotation_euler.x = F.lerp(1.95, 0.35, F.ease((f - 34) / 16))
    zs = floor(S_AT.x, S_AT.y)
    h = (hand(boy, "L") + hand(boy, "R")) / 2
    tipd = Vector((1, 0, -0.2)).normalized()
    p0 = h.lerp(S_AT + Vector((0.3, -0.25, zs + 0.03)), drop)
    p1 = (h + tipd * 1.05).lerp(S_AT + Vector((1.3, -0.1, zs + 0.03)), drop)
    set_stick(big, p0, p1)
    place(claude, YARD.x + 0.2, YARD.y + 2.6, yaw_to(0, -1))
    F.creature(claude, t, 0, 0, lean=-0.15 * hurt)
    place(dog, YARD.x + 0.4, YARD.y - 1.3, yaw_to(-0.3, 1))
    F.quad(dog, t, 0, 0, sit=0.6, wag=0.0)
    dog.parts["head"].rotation_euler.x -= 0.3
    aim(Vector((B_AT.x - 0.5, B_AT.y - 2.3, 1.15)), Vector((B_AT.x - 0.15, B_AT.y, 0.95)), lens=35)


def s2d(f, n):
    t, k = f / F.FPS, f / n
    fighters(t)
    brother.reset()
    P = brother.parts
    P["arm L"].rotation_euler = (2.3, -0.55, 0)
    P["forearm L"].rotation_euler = (1.5, 0, 0)
    P["arm R"].rotation_euler = (0.3, 0, 0)
    P["torso"].rotation_euler.x = -0.35
    P["head"].rotation_euler.x = -0.3
    show_wound(1.0, (0.7, 0.06, 0.06))
    zb, zs = floor(B_AT.x, B_AT.y), floor(S_AT.x, S_AT.y)
    set_stick(stick_b, B_AT + Vector((-0.4, 0.2, zb + 0.015)), B_AT + Vector((-1.15, 0.5, zb + 0.015)))
    set_stick(big, S_AT + Vector((0.3, -0.25, zs + 0.03)), S_AT + Vector((1.3, -0.1, zs + 0.03)))
    boy.reset()
    for s in ("L", "R"):
        boy.parts[f"arm {s}"].rotation_euler.x = 0.35
    boy.parts["head"].rotation_euler.x = -0.08
    place(claude, YARD.x + 0.2, YARD.y + 2.6, yaw_to(0, -1))
    F.creature(claude, t, 0, 0, lean=-0.15)
    place(dog, YARD.x + 0.4, YARD.y - 1.3, yaw_to(-0.3, 1))
    F.quad(dog, t, 0, 0, sit=0.6, wag=0.0)
    # a slow push-in on the little one's face; his brother a blur at the edge of frame
    face = S_AT + Vector((0, 0, floor(S_AT.x, S_AT.y) + 1.15))
    aim(face + Vector((1.6, -2.4, 0.05)).lerp(Vector((0.75, -1.05, 0.0)), F.ease(k)), face, lens=F.lerp(32, 40, k))


# ---------------------------------------------------------------- beat 3
class Path:
    """A walk along points; position and heading at a distance."""
    def __init__(self, pts):
        self.pts = [Vector((x, y, 0)) for x, y in pts]
        self.len = [0.0]
        for a, b in zip(self.pts, self.pts[1:]):
            self.len.append(self.len[-1] + (b - a).length)

    def at(self, s):
        s = max(0.0, min(self.len[-1], s))
        for i in range(len(self.pts) - 1):
            if s <= self.len[i + 1] or i == len(self.pts) - 2:
                seg = self.len[i + 1] - self.len[i] or 1
                u = (s - self.len[i]) / seg
                p = self.pts[i].lerp(self.pts[i + 1], u)
                d = self.pts[i + 1] - self.pts[i]
                return p, yaw_to(d.x, d.y)
        return self.pts[-1], 0


TO_GATE = Path([(YARD.x, YARD.y), (-32.8, -112.2), (GATE.x, GATE.y), (-37.2, -112.5)])


def s3a(f, n):
    t = f / F.FPS
    s = t * 1.2
    p, yaw = TO_GATE.at(s + 0.7)
    place(boy, p.x, p.y, yaw)
    F.biped(boy, t, 1.2, s * 4.2)
    boy.parts["arm L"].rotation_euler.x = -0.55  # reaching back, holding his brother's hand
    look = F.ease((t - 1.2) / 0.3) * (1 - F.ease((t - 2.6) / 0.3))
    head_turn(boy, 1.4 * look)  # a glance back at the house
    q, yaw2 = TO_GATE.at(s)
    place(brother, q.x, q.y, yaw2)
    F.biped(brother, t, 1.1, s * 4.0)
    P = brother.parts
    P["arm L"].rotation_euler = (2.3, -0.55, 0)  # still holding his head
    P["forearm L"].rotation_euler = (1.5, 0, 0)
    P["arm R"].rotation_euler.x = 0.75
    P["head"].rotation_euler.x = -0.2
    show_wound(1.0, (0.62, 0.05, 0.05))
    place(claude, YARD.x + 0.4, YARD.y + 0.3 - min(t, 2) * 0.3, yaw_to(-1, -0.3))
    F.creature(claude, t, 0.6 if t < 2 else 0, t * 8)
    offstage(dog)
    aim(Vector((-39.4, -112.7, 1.2)), Vector((-33.0, -112.0, 0.85)), lens=28)


def s3b(f, n):
    t, k = f / F.FPS, f / n
    sway(t)
    # they come in between the rows from the field edge; 欢哥 sits down in the clearing; "stay here"
    c = HIDE
    walk = F.ease(t / 2.2)
    by = Path([(MAIZE.x - 1.0, c.y - 0.05), (c.x - 0.7, c.y - 0.25)])
    bp, byaw = by.at(walk * by.len[-1])
    place(boy, bp.x, bp.y, byaw if walk < 1 else yaw_to(0.6, -0.5))
    F.biped(boy, t, 1.2 if walk < 1 else 0, t * 5)
    hp, hyaw = Path([(MAIZE.x - 1.8, c.y + 0.05), (c.x, c.y + 0.2)]).at(walk * (c.x - MAIZE.x + 1.8))
    sit_k = F.ease((t - 2.3) / 0.6)
    place(brother, hp.x, hp.y, F.lerp(hyaw, yaw_to(-1, -0.4), sit_k))
    F.biped(brother, t, 1.1 if walk < 1 else 0, t * 5)
    if sit_k > 0:
        brother.reset()
        sit(brother, 0.6 * sit_k, legs=1.45 * sit_k, knees=-1.4 * sit_k)
    P = brother.parts
    P["arm L"].rotation_euler = (2.3, -0.55, 0)
    P["forearm L"].rotation_euler = (1.5, 0, 0)
    show_wound(1.0, (0.58, 0.05, 0.05))
    if t > 3.2:  # the little one: palm down, "stay", then a finger to his lips
        boy.parts["arm R"].rotation_euler.x = 1.3 if t < 4.2 else 2.6
        boy.parts["arm R"].rotation_euler.y = -0.1 if t < 4.2 else 0.5
    aim(Vector((c.x + 0.2, c.y - 1.25, 1.2)), Vector((c.x - 0.5, c.y + 0.1, 0.62)), lens=24)


def sway(t):
    for o, ph in maize:
        o.rotation_euler.x = math.sin(t * 1.3 + ph) * 0.035
        o.rotation_euler.y = math.cos(t * 1.1 + ph * 0.7) * 0.03


def bowl_in_hands(p, raise_=1.1):
    P = p.parts
    for s, k in (("L", 1), ("R", -1)):
        P[f"arm {s}"].rotation_euler.x = raise_
        P[f"arm {s}"].rotation_euler.y = -k * 0.32
    h = (hand(p, "L") + hand(p, "R")) / 2
    bowl.location = h + Vector((0, 0, 0.02))
    bowl.rotation_euler = (0, 0, 0)
    for j, o in enumerate(chop):
        set_stick(o, h + Vector((0.03 * j, -0.02, 0.05)), h + Vector((0.05 + 0.03 * j, 0.12, 0.2)))


def s3c(f, n):
    t, k = f / F.FPS, f / n
    # out of the house door on tiptoe, the bowl held in front; a look to the left, to the right; Claude tiptoes behind
    path = Path([(DOOR.x, DOOR.y - 0.2), (-31.6, -109.6), (-33.0, -111.8), (GATE.x, GATE.y)])
    stop = 1.6 < t < 3.0
    s = min(t, 1.6) * 0.75 + max(0.0, t - 3.0) * 0.75
    p, yaw = path.at(s)
    place(boy, p.x, p.y, yaw, floor(p.x, p.y) + 0.04)  # up on his toes
    F.biped(boy, t, 0 if stop else 0.6, s * 7)
    boy.parts["torso"].rotation_euler.x = -0.12
    bowl_in_hands(boy)
    if stop:
        u = (t - 1.6) / 1.4
        head_turn(boy, math.sin(u * math.tau) * 0.8)
    q, qyaw = path.at(max(0.0, s - 1.1))
    place(claude, q.x, q.y, qyaw)
    F.creature(claude, t, 0 if stop else 0.6, s * 9, lean=-0.12)
    if stop:
        claude.root.rotation_euler.z += math.sin((t - 1.6) / 1.4 * math.tau) * 0.6  # looking round just the same
    place(dog, -29.6, -108.2, yaw_to(-1, -0.2))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.5)
    aim(Vector((-33.4, -112.6, 1.35)), Vector((-31.6, -108.4, 0.85)).lerp(Vector((-32.6, -110.6, 0.8)), F.ease(k)), lens=30)


def maize_meal(t, wound_color, wound_len, ruffle=0.0):
    c = HIDE
    sway(t)
    d = Vector((-1.0, -0.75, 0)).normalized()
    place(brother, c.x + 0.1, c.y + 0.25, yaw_to(d.x, d.y))
    brother.reset()
    sit(brother, 0.6)
    bp = Vector((c.x + 0.1, c.y + 0.25, 0)) + d * 0.68
    place(boy, bp.x, bp.y, yaw_to(-d.x, -d.y))
    boy.reset()
    crouch(boy, 0.36)
    show_wound(1.0, wound_color, wound_len)


def s3d(f, n):
    t, k = f / F.FPS, f / n
    maize_meal(t, (0.42, 0.06, 0.05), 1.0)
    hand_over = F.ease((t - 0.4) / 0.8)
    P, Q = brother.parts, boy.parts
    if t < 2.0:
        # the little one holds out the bowl; his brother takes it
        bowl_in_hands(boy, F.lerp(0.9, 1.35, hand_over))
        for s in ("L", "R"):
            P[f"arm {s}"].rotation_euler.x = 1.2 * hand_over
    else:
        # 欢哥 eats: the bowl in his left hand, chopsticks going to his mouth; the little one watches, chin on his knees
        P["arm L"].rotation_euler = (0.45, -0.3, 0)  # the bowl held up at his chest
        P["forearm L"].rotation_euler = (1.35, 0, 0)
        e = 0.5 + 0.5 * math.sin((t - 2.0) * 4.2)
        P["arm R"].rotation_euler = (0.9 + 0.4 * e, 0.3, 0)
        P["forearm R"].rotation_euler = (1.0 + 0.8 * e, 0, 0)
        P["head"].rotation_euler.x = -0.25 + 0.1 * e
        hl, hr_ = hand(brother, "L"), hand(brother, "R")
        bowl.location = hl + Vector((0, 0, 0.02))
        for j, o in enumerate(chop):
            set_stick(o, hr_ + Vector((0.01 * j, 0, -0.02)), hr_.lerp(hl + Vector((0, 0, 0.06)), 0.25 + 0.2 * (1 - e)) + Vector((0.012 * j, 0, 0.18 * e)))
        Q["head"].rotation_euler.x = -0.15
    place(claude, MAIZE.x - 0.6, HIDE.y - 1.4, yaw_to(-1, 0))
    F.creature(claude, t, 0, 0)
    offstage(dog)
    c = HIDE
    aim(Vector((c.x + 0.75, c.y - 1.0, 0.85)), Vector((c.x - 0.2, c.y + 0.0, 0.6)), lens=30)


def s3e(f, n):
    t, k = f / F.FPS, f / n
    maize_meal(t, (0.3, 0.12, 0.08), 0.55)  # dry, dark and short now: a scab
    P, Q = brother.parts, boy.parts
    bowl.location = HIDE + Vector((-0.35, -0.05, floor(HIDE.x, HIDE.y) + 0.03))
    for j, o in enumerate(chop):
        set_stick(o, bowl.location + Vector((0.03 * j, -0.05, 0.05)), bowl.location + Vector((0.05 + 0.03 * j, 0.14, 0.08)))
    # 欢哥 reaches over and ruffles the little one's hair; they both laugh
    r = F.ease((t - 0.8) / 0.5)
    P["arm R"].rotation_euler = (2.0 * r, 0.3 * r + math.sin(t * 14) * 0.12 * r * (1 - F.ease((t - 3.2) / 0.4)), 0)
    P["forearm R"].rotation_euler = (0.35 * r, 0, 0)
    laugh = F.ease((t - 1.6) / 0.3)
    for p in (brother, boy):
        p.parts["head"].rotation_euler.x = 0.22 * laugh + 0.06 * math.sin(t * 16) * laugh
    Q["torso"].rotation_euler.x = -0.25 + 0.2 * laugh
    place(claude, MAIZE.x - 0.6, HIDE.y - 1.4, yaw_to(-1, 0))
    F.creature(claude, t, 0, 0)
    offstage(dog)
    c = HIDE
    aim(Vector((c.x + 0.75, c.y - 1.0, 0.85)), Vector((c.x - 0.2, c.y + 0.0, 0.62)), lens=32)


def s3f(f, n):
    t, k = f / F.FPS, f / n
    sway(t)
    offstage(brother, boy)
    # the edge of the maize at dusk: Claude and the dog side by side, keeping watch
    place(claude, MAIZE.x - 1.4, HIDE.y - 0.6, yaw_to(-1, -0.2))
    F.creature(claude, t, 0, 0, blink=1.0 if 60 <= f <= 63 else 0)
    claude.root.rotation_euler.z += math.sin(t * 0.8) * 0.25
    place(dog, MAIZE.x - 1.5, HIDE.y + 0.3, yaw_to(-1, 0.2))
    F.quad(dog, t, 0, 0, sit=1.0, wag=0.2)
    aim(Vector((MAIZE.x - 4.6 + k * 0.5, HIDE.y - 1.9, 0.85)), Vector((MAIZE.x - 1.0, HIDE.y + 0.2, 0.75)), lens=30)


SHOTS = [  # name, frames, season, sky preset, sun elevation, scene function
    ("1A", 144, "spring", "spring clear", None, s1a),
    ("1B", 132, "spring", "spring clear", None, s1b),
    ("1C", 132, "spring", "spring clear", None, s1c),
    ("1D", 108, "summer", "golden sunset", 8, s1d),
    ("2A", 120, "summer", "summer afternoon", None, s2a),
    ("2B", 72, "summer", "summer afternoon", None, s2b),
    ("2C", 72, "summer", "summer afternoon", None, s2c),
    ("2D", 96, "summer", "summer afternoon", None, s2d),
    ("3A", 120, "summer", "summer afternoon", 30, s3a),
    ("3B", 132, "summer", "summer afternoon", 28, s3b),
    ("3C", 120, "summer", "summer afternoon", 70, s3c),
    ("3D", 144, "summer", "summer afternoon", 70, s3d),
    ("3E", 144, "summer", "golden sunset", 14, s3e),
    ("3F", 96, "summer", "dusk", None, s3f),
]

if __name__ == "__main__":
    out = os.path.join(F.OUT, "ch02", "childhood_test" if TEST else "childhood")
    os.makedirs(out, exist_ok=True)
    start = 1
    for name, n, season, preset, el, fn in SHOTS:
        if ONLY and name not in ONLY.split(","):
            start += n
            continue
        environment(season, preset, el)
        show(name)
        for o in wound:
            o.hide_render = True
        frames = [int(n * 0.25), int(n * 0.6), int(n * 0.9)] if TEST else range(1, n + 1)
        for f in frames:
            sc.frame_set(start + f - 1)
            for p in CAST:
                p.reset()
            fn(f, n)
            bpy.context.view_layer.update()
            sc.render.filepath = os.path.join(out, f"{start + f - 1:04d}.png")
            bpy.ops.render.render(write_still=True)
            print("FRAME", name, start + f - 1)
        start += n
    print("SHOTS", [(s[0], s[1]) for s in SHOTS], "total", sum(s[1] for s in SHOTS))
