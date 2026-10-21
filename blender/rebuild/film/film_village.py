"""Shots 5-8 of the film, in the village on a golden summer evening. The yard is where it begins:
  5  waking: Claude's eyes open to the sky over the courtyard; little Claude lies on its side, blinks, rolls up, looks round
  6  the boy from the photo runs across the yard with the little dog, stops at the gate, waves; Claude hops and follows
  7  the camera rises out of the yard over the rooftops and turns to the village, the fields and the low sun
  8  the poplar avenue: the boy, the dog and Claude run together (the title comes in the edit)

  blender -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/film/film_village.py -- [--test]
Frames go to renders/film/village/####.png (624 frames, 26 s).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

TEST = "--test" in F.argv()
SL, K = F.SL, F.K
sc = bpy.context.scene
F.render_settings(sc, samples=24)
S5, S6, S7, S8, END = 1, 169, 289, 481, 624  # first frame of each shot
sc.frame_start, sc.frame_end = 1, END
K.palette_material()
F.refresh_palette("summer")

# not in the photos; removed (hidden objects would still catch the floor rays)
for o in [o for o in bpy.data.objects if o.name.startswith(("umbrella open", "corn drying", "corn cob pile", "kid chair", "stool green"))]:
    bpy.data.objects.remove(o, do_unlink=True)

# ---- a golden summer evening (the colours of the "golden sunset" preset, the sun a little higher for the yard)
P = {"horizon": (1.0, 0.62, 0.3), "mid": (0.92, 0.66, 0.52), "zenith": (0.3, 0.4, 0.7), "sun": (1.0, 0.68, 0.4),
     "lit": (1.25, 0.95, 0.7), "shadow": (0.9, 0.84, 1.0), "ambient": (0.62, 0.55, 0.7)}
dome = bpy.data.materials.get("sky dome")
if dome:
    ramp = next(n for n in dome.node_tree.nodes if n.type == "VALTORGB")
    e = ramp.color_ramp.elements
    e[0].color, e[1].color, e[2].color = (*P["horizon"], 1), (*P["mid"], 1), (*P["zenith"], 1)
sun = bpy.data.objects["sun"]
sun.data.color = P["sun"]
sun.data.energy = 5.0
el, az = math.radians(20), math.radians(282)
sv = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
sun.rotation_mode = "QUATERNION"
sun.rotation_quaternion = sv.to_track_quat("Z", "Y")
sc.world.node_tree.nodes["Background"].inputs["Color"].default_value = (*P["ambient"], 1)
ng = SL.toon_group()
ng.nodes["global lit"].outputs[0].default_value = (*P["lit"], 1)
ng.nodes["global shadow"].inputs["B"].default_value = (*P["shadow"], 1)

dg = bpy.context.evaluated_depsgraph_get()


def floor(x, y, top=2.5):
    """the ground under (x, y), looking through the characters themselves"""
    o = Vector((x, y, top))
    for _ in range(8):
        hit = sc.ray_cast(bpy.context.evaluated_depsgraph_get(), o, Vector((0, 0, -1)))
        if not hit[0]:
            return 0.2
        if not hit[4].name.startswith(("claude:", "child:", "dog:")):
            return hit[1].z
        o = hit[1] - Vector((0, 0, 0.002))
    return 0.2


# ---- the cast: Claude (the little block creature), the boy from the photo, and his dog
people = bpy.data.collections.new("film people")
sc.collection.children.link(people)
claude = F.claude_creature(people, 1.1)
kit = F.append_rigs(("child", "dog"))
boy, dog = kit["child"], kit["dog"]


def place(p, x, y, yaw, z=None):
    p.root.location = (x, y, floor(x, y) if z is None else z)
    p.root.rotation_euler = (0, 0, yaw)


yaw_to = F.yaw_to


class Path:
    """A walk along points at a speed; position and heading at a time."""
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
                t = (s - self.len[i]) / seg
                p = self.pts[i].lerp(self.pts[i + 1], t)
                d = self.pts[i + 1] - self.pts[i]
                return p, yaw_to(d.x, d.y)
        return self.pts[-1], 0


# where things are (Blender metres): the open yard is x -33.5..-28.5, y -114.8..-106.5; the gate is west at y -112.5
LIE = (-30.9, -111.0)
BOY_YARD = Path([(-31.2, -106.9), (-32.4, -108.4), (-33.0, -110.9), (-33.4, -112.4), (-34.6, -112.5)])  # round Claude
BOY_OUT = Path([(-34.6, -112.5), (-37.0, -112.5), (-38.6, -112.6), (-39.2, -114.5)])
CLAUDE_OUT = Path([(LIE[0], LIE[1]), (-32.6, -112.3), (-34.6, -112.5), (-37.2, -112.5)])
AVE_X = -3.2
BOY_AVE = Path([(AVE_X + 0.3, -452.0), (AVE_X - 0.2, -400.0)])
CLAUDE_AVE = Path([(AVE_X - 0.7, -452.6), (AVE_X - 0.9, -400.6)])
WAVE_AT = BOY_YARD.len[-1] / 3.2  # seconds after the boy appears that he reaches the gate and turns to wave


def claude_pose(f):
    """lying on its side, waking, rolling up, watching the boy, following: Claude in shots 5-8"""
    t = f / F.FPS
    if f < S7:
        roll = F.ease((f - 128) / 22)  # rolls up onto its feet
        floor_z = floor(*LIE)
        cp = Vector((LIE[0], LIE[1], 0))
        # facing: towards the house while waking, then turning to follow the boy
        face = yaw_to(0.2, 1.0)
        if f >= S6:
            bp = boy.root.location
            face = yaw_to(bp.x - cp.x, bp.y - cp.y)
        hop = 0.0
        wait = (f - S6) / F.FPS - WAVE_AT
        if 0.3 < wait < 1.5:
            hop = abs(math.sin(wait * 9)) * 0.08  # little hops of excitement when the boy waves
        follow = max(0.0, (f - (S6 + int((WAVE_AT + 1.4) * F.FPS))) / F.FPS) * 1.2
        if follow > 0:
            q, yaw = CLAUDE_OUT.at(follow)
            place(claude, q.x, q.y, yaw)
            F.creature(claude, t, 1.2, follow * 9)
            return
        claude.root.location = (LIE[0], LIE[1], floor_z + F.lerp(0.29, 0.0, roll) + math.sin(roll * math.pi) * 0.12)
        claude.root.rotation_euler = (0, F.lerp(-math.pi / 2, 0, roll), face)
        blink = 1.0 if f < 96 or 108 <= f <= 112 else 0.0
        F.creature(claude, t, 0, 0, blink=blink, hop=hop)
        if 150 <= f < 166:  # a little shake after getting up
            claude.parts["body"].rotation_euler.y += math.sin((f - 150) * 1.6) * 0.18 * (1 - (f - 150) / 16)
        if f < S6 and f > 160:
            claude.root.rotation_euler.z += math.sin((f - 160) / 9) * 0.5  # looking around in wonder
    elif f < S8:
        s = (f - S7) / F.FPS * 1.3 + 2.0
        p, yaw = CLAUDE_OUT.at(s)
        place(claude, p.x, p.y, yaw)
        F.creature(claude, t, 1.3, s * 9)
    else:
        s = (f - S8) / F.FPS * 3.0
        p, yaw = CLAUDE_AVE.at(s)
        place(claude, p.x, p.y, yaw)
        F.creature(claude, t, 3.0, s * 7)


def boy_pose(f):
    t = f / F.FPS
    if f < S6:
        place(boy, -45, -45, 0)  # off stage
        boy.reset()
        return
    if f < S7:
        s = (f - S6) / F.FPS * 3.2
        if s < BOY_YARD.len[-1]:
            p, yaw = BOY_YARD.at(s)
            place(boy, p.x, p.y, yaw)
            F.biped(boy, t, 3.2, s * 3.1)
        else:
            # at the gate: turn round, wave to Claude, then run out
            wait = (f - S6) / F.FPS - BOY_YARD.len[-1] / 3.2
            p = BOY_YARD.pts[-1]
            if wait < 1.6:
                cp = claude.root.location
                place(boy, p.x, p.y, yaw_to(cp.x - p.x, cp.y - p.y))
                F.biped(boy, t, 0, 0)
                boy.parts["arm R"].rotation_euler.x = 2.7
                boy.parts["arm R"].rotation_euler.y = -0.3 + math.sin(t * 12) * 0.35
                boy.parts["head"].rotation_euler.x = 0.1
            else:
                s2 = (wait - 1.6) * 3.4
                q, yaw = BOY_OUT.at(s2)
                place(boy, q.x, q.y, yaw)
                F.biped(boy, t, 3.4, s2 * 3.1)
        return
    if f < S8:
        place(boy, -45, -45, 0)  # already out in the lane
        boy.reset()
        return
    s = (f - S8) / F.FPS * 3.0
    p, yaw = BOY_AVE.at(s)
    place(boy, p.x, p.y, yaw)
    F.biped(boy, t, 3.0, s * 3.1)


def dog_pose(f):
    t = f / F.FPS
    if f < S6 or (S7 <= f < S8):
        place(dog, -46, -46, 0)
        dog.reset()
        return
    b = boy.root.location
    yaw = boy.root.rotation_euler.z
    back = Vector((math.sin(yaw), -math.cos(yaw), 0))  # behind the boy
    side = Vector((math.cos(yaw), math.sin(yaw), 0))
    p = Vector((b.x, b.y, 0)) + back * 0.9 + side * 0.45
    place(dog, p.x, p.y, yaw)
    moving = f >= S8 or not (WAVE_AT < (f - S6) / F.FPS < WAVE_AT + 1.6)
    F.quad(dog, t, 3.4 if moving else 0, t * 14, sit=0 if moving else 0.0, wag=0.9)


# ---- cameras
cams = {k: F.camera(k, lens) for k, lens in (("5a eyes", 20), ("5b wake", 28), ("6 boy", 26), ("7 rise", 24), ("8 avenue", 30))}
for name, fr in (("5a eyes", S5), ("5b wake", 61), ("6 boy", S6), ("7 rise", S7), ("8 avenue", S8)):
    m = sc.timeline_markers.new(f"cut {name}", frame=fr)
    m.camera = cams[name]


def camera_keys(f):
    t = f / F.FPS
    head = Vector((LIE[0] - 0.3, LIE[1], 0.32))
    # 5a: through Claude's eyes, up at the sky over the courtyard and the balcony, drifting as the eyes clear
    k = F.ease((f - S5) / 60)
    F.key_camera(cams["5a eyes"], f, head + Vector((0, 0, 0.05)), head + Vector((0.6 * k, 2.5 + 1.5 * k, 6.0 - 1.5 * k)))
    # 5b: from the north-east corner of the yard by the house, little Claude on the concrete
    k = F.ease((f - 61) / 107)
    F.key_camera(cams["5b wake"], f, Vector((-29.0, -107.3, 1.05)).lerp(Vector((-29.2, -107.6, 0.95)), k), Vector((-31.0, -111.2, 0.25)).lerp(Vector((-31.0, -111.1, 0.35)), k))
    # 6: from the south-east corner, the boy runs from the house door across the yard to the gate
    k = F.ease((f - S6) / 120)
    F.key_camera(cams["6 boy"], f, Vector((-28.8, -109.4, 1.2)).lerp(Vector((-29.0, -109.8, 1.15)), k), Vector((-31.6, -108.4, 0.8)).lerp(Vector((-33.6, -112.2, 0.8)), k))
    # 7: rising out of the yard over the roofs, turning to the village, the fields and the low sun in the west
    k = F.ease((f - S7) / (S8 - S7))
    pos = Vector((-29.1, -110.4, 1.4)).lerp(Vector((-12.0, -128.0, 38.0)), k)
    look = Vector((-36.0, -112.5, 1.0)).lerp(Vector((-260.0, -60.0, 8.0)), F.ease((f - S7 - 40) / (S8 - S7 - 40)))
    F.key_camera(cams["7 rise"], f, pos, look)
    # 8: low on the avenue behind Claude, the poplars meeting overhead, the boy and the dog running ahead
    k = F.ease((f - S8) / (END - S8))
    F.key_camera(cams["8 avenue"], f, Vector((AVE_X + 1.2, -462.0, 1.1)).lerp(Vector((AVE_X + 0.9, -449.0, 1.3)), k), Vector((AVE_X - 0.3, -420.0, 3.0)).lerp(Vector((AVE_X - 0.3, -400.0, 4.0)), k))


frames = [30, 100, 150, 200, 250, 300, 420, 560] if TEST else range(1, END + 1)
for f in frames:
    sc.frame_set(f)
    boy_pose(f)
    claude_pose(f)
    dog_pose(f)
    if TEST:
        print("POSE", f, tuple(round(v, 2) for v in claude.root.location), tuple(round(v, 2) for v in claude.root.rotation_euler),
              tuple(round(v, 2) for v in claude.parts["body"].location), round(claude.root.scale.x, 2))
    for p in (claude, boy, dog):
        p.key(f)
    # the first shot is through Claude's own eyes: Claude is not in it
    hide = f < 61
    for o in [claude.root] + list(claude.parts.values()):
        o.hide_render = hide
        o.keyframe_insert("hide_render", frame=f)
    camera_keys(f)

out = os.path.join(F.OUT, "village_test" if TEST else "village")
os.makedirs(out, exist_ok=True)
if TEST:
    def cam_for(f):
        return cams["5a eyes"] if f < 61 else cams["5b wake"] if f < S6 else cams["6 boy"] if f < S7 else cams["7 rise"] if f < S8 else cams["8 avenue"]
    for f in frames:
        sc.frame_set(f)
        sc.camera = cam_for(f)
        sc.render.filepath = os.path.join(out, f"{f:04d}.png")
        if "--norender" not in F.argv():
            bpy.ops.render.render(write_still=True)
        print("STILL", sc.render.filepath)
else:
    sc.render.filepath = os.path.join(out, "")
    bpy.ops.render.render(animation=True)
    print("FRAMES", out)
