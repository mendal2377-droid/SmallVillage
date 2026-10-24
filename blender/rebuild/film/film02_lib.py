"""Shared pieces for Chapter 02's later shots (film02_school.py, film02_roads.py and on): props, the ground under a
point, the season and sky, placing and posing people, the camera. Imported inside Blender after film_lib.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402
sys.path.insert(0, os.path.join(F.REBUILD, "kit"))

SL, K = F.SL, F.K
yaw_to = F.yaw_to
OFF = Vector((-60.0, -60.0, -50.0))
SKIP = ("claude:", "child:", "dog:", "film:")  # the floor rays pass through the cast and the props


def sc():
    return bpy.context.scene


# ---------------------------------------------------------------- the ground
_FLOOR = {}


def floor(x, y, top=3.0):
    """the ground under (x, y), cached on a 10 cm grid; skips the cast (any rig part has a ':' in its name) and props"""
    key = (round(x * 10), round(y * 10))
    if key not in _FLOOR:
        o = Vector((x, y, top))
        z = 0.0
        for _ in range(10):
            hit = sc().ray_cast(bpy.context.evaluated_depsgraph_get(), o, Vector((0, 0, -1)))
            if not hit[0]:
                break
            if ":" not in hit[4].name:
                z = hit[1].z
                break
            o = hit[1] - Vector((0, 0, 0.002))
        _FLOOR[key] = z
    return _FLOOR[key]


# ---------------------------------------------------------------- season and sky (the village layout's dome and sun)
def environment(season, preset, sun_el=None, sun_az=None):
    import sky as SKY
    P = dict(SKY.PRESETS[preset])
    F.refresh_palette(season)
    dome = bpy.data.materials.get("sky dome")
    ramp = next(n for n in dome.node_tree.nodes if n.type == "VALTORGB")
    e = ramp.color_ramp.elements
    e[0].color, e[1].color, e[2].color = (*P["horizon"], 1), (*P["mid"], 1), (*P["zenith"], 1)
    sun = bpy.data.objects["sun"]
    sun.data.color = P["sun"]
    sun.data.energy = P["sun_strength"]
    el = math.radians(sun_el if sun_el is not None else P["sun_el"])
    az = math.radians(sun_az if sun_az is not None else P["sun_az"])
    sv = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    sun.rotation_mode = "QUATERNION"
    sun.rotation_quaternion = sv.to_track_quat("Z", "Y")
    bg = sc().world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*P["ambient"], 1)
    bg.inputs["Strength"].default_value = P["ambient_strength"]
    ng = SL.toon_group()
    ng.nodes["global lit"].outputs[0].default_value = (*P["lit"], 1)
    ng.nodes["global shadow"].inputs["B"].default_value = (*P["shadow"], 1)
    clouds = bpy.data.collections.get("clouds")
    if clouds:
        clouds.hide_render = preset in ("night", "snow day", "overcast")


# ---------------------------------------------------------------- props, shown shot by shot
class Props:
    def __init__(self, name="film props"):
        self.coll = bpy.data.collections.new(name)
        sc().collection.children.link(self.coll)
        self.groups = {}

    def add(self, name, obj, groups):
        obj.name = f"film:{name}"
        for c in obj.users_collection:
            c.objects.unlink(obj)
        self.coll.objects.link(obj)
        for g in groups.split():
            self.groups.setdefault(g, []).append(obj)
        return obj

    def show(self, group):
        """show one group, or several separated by spaces"""
        for objs in self.groups.values():
            for o in objs:
                o.hide_render = True
        for g in group.split():
            for o in self.groups.get(g, []):
                o.hide_render = False

    def mesh(self, name, verts, faces, mat, groups):
        me = bpy.data.meshes.new(name)
        me.from_pydata(verts, [], faces)
        me.materials.append(mat)
        o = bpy.data.objects.new(name, me)
        sc().collection.objects.link(o)
        return self.add(name, o, groups)

    def stick(self, name, r, mat, groups, verts=6):
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=1.0)
        o = bpy.context.object
        o.rotation_mode = "QUATERNION"
        o.data.materials.append(mat)
        return self.add(name, o, groups)

    def box(self, name, center, size, mat, groups):
        bpy.ops.mesh.primitive_cube_add(size=1, location=center)
        o = bpy.context.object
        o.scale = size
        o.data.materials.append(mat)
        return self.add(name, o, groups)

    def ball(self, name, center, r, mat, groups, sub=2):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=center)
        o = bpy.context.object
        o.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
        return self.add(name, o, groups)

    def ring(self, name, r, minor, mat, groups):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=minor, major_segments=28, minor_segments=8)
        o = bpy.context.object
        o.data.materials.append(mat)
        return self.add(name, o, groups)

    def kit(self, name, groups):
        src = bpy.data.objects.get(f"KIT {name}") or bpy.data.objects.get(f"KIT {name} L0")
        o = bpy.data.objects.new(name, src.data)
        sc().collection.objects.link(o)
        return self.add(name, o, groups)


def set_stick(o, p0, p1):
    p0, p1 = Vector(p0), Vector(p1)
    o.location = (p0 + p1) / 2
    o.rotation_quaternion = (p1 - p0).to_track_quat("Z", "Y")
    o.scale = (1, 1, max(0.001, (p1 - p0).length))


def emission_mat(name, color, strength):
    m = bpy.data.materials.new(name)
    m.node_tree.nodes.clear()
    o = m.node_tree.nodes.new("ShaderNodeOutputMaterial")
    e = m.node_tree.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*color, 1)
    e.inputs["Strength"].default_value = strength
    m.node_tree.links.new(e.outputs[0], o.inputs["Surface"])
    return m


def set_toon_color(m, color):
    for n in m.node_tree.nodes:
        if n.type == "GROUP":
            n.inputs["Base"].default_value = (*color, 1)


# ---------------------------------------------------------------- people
def person(coll, name):
    p = F.rig_object(F.person(coll, name))
    p.kind = name
    return p


def place(p, x, y, yaw, z=None):
    p.root.location = (x, y, floor(x, y) if z is None else z)
    p.root.rotation_euler = (0, 0, yaw)


def offstage(*ps):
    for p in ps:
        p.reset()
        p.root.location = OFF


def hand(p, side="R"):
    """a hand in world space (people rigs have forearms; the kit's boy has one-piece arms)"""
    bpy.context.view_layer.update()
    if f"forearm {side}" in p.parts:
        d = F.DIMS[getattr(p, "kind", "brother")]
        return p.parts[f"forearm {side}"].matrix_world @ Vector((0, 0, -d["fa"] - 0.03))
    return p.parts[f"arm {side}"].matrix_world @ Vector((0, 0, -0.42))


def shoulder(p, side="R"):
    bpy.context.view_layer.update()
    return p.parts[f"arm {side}"].matrix_world.translation.copy()


def sit(p, drop, legs=1.45, knees=-1.4):
    P = p.parts
    for s in ("L", "R"):
        P[f"leg {s}"].rotation_euler.x = legs
        P[f"knee {s}"].rotation_euler.x = knees
    P["hips"].location.z -= drop


def head_turn(p, a):
    p.parts["head"].rotation_euler.z += a


# Pose signs (rotation mode YZX): +X swings an arm or leg forward, but tilts a torso or head BACK (the head looks up).


# ---------------------------------------------------------------- the camera
def camera(name="cam", lens=30):
    cam = F.camera(name, lens)
    sc().camera = cam
    return cam


def aim(cam, loc, target, lens=None):
    cam.location = loc
    F.look_at(cam, target)
    if lens:
        cam.data.lens = lens


def render_shots(shots, out, test, only, before=None, cast=()):
    """shots: (name, frames, setup, fn); setup() sets the light and props; fn(f, n) poses frame f of n"""
    os.makedirs(out, exist_ok=True)
    start = 1
    for name, n, setup, fn in shots:
        if only and name not in only.split(","):
            start += n
            continue
        setup()
        frames = [int(n * 0.25), int(n * 0.6), int(n * 0.9)] if test else range(1, n + 1)
        for f in frames:
            sc().frame_set(start + f - 1)
            for p in cast:
                p.reset()
            fn(f, n)
            bpy.context.view_layer.update()
            sc().render.filepath = os.path.join(out, f"{start + f - 1:04d}.png")
            bpy.ops.render.render(write_still=True)
            print("FRAME", name, start + f - 1)
        start += n
    print("SHOTS", [(s[0], s[1]) for s in shots], "total", sum(s[1] for s in shots))
