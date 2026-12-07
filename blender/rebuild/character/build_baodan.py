"""BaoDan, the village child, as a low-poly, game-ready character, built from the turnaround sheet.

  blender -b --factory-startup --python blender/rebuild/character/build_baodan.py -- [--out DIR]

Writes baodan.blend (next to this script) and baodan.glb (public/models/v2/), and prints a summary.

The character, about 1.05 m tall and 3.5 heads high, faces -Y and is modelled in a T-pose:
  - big round head, short spiky dark-brown hair with a fringe, big brown eyes, small nose, rosy cheeks, ears;
  - white T-shirt with red collar and sleeve cuffs and the red "BaoDan" logo across the chest;
  - dark-grey cargo shorts with side pockets, white socks, red shoes with white soles, toe caps and two straps.
One mesh, one material, one 1024 px texture atlas (paint_baodan.py): flat colour cells for most parts, real
UV regions for the eyes, eyelids, mouth, blush and the logo.

Skeleton (deform bones): root, hips, spine, chest, neck, head; shoulder, upper_arm, forearm, hand; thigh, shin,
foot, toe (.L/.R). Weights are painted by script per part, with smooth blends across every joint.

Shape keys (facial): Blink, Blink.L, Blink.R, Smile_Open, O, Frown, Brows_Up, Brows_Angry, Brows_Sad.
Animations (NLA tracks, exported as separate glTF animations; the face keys ride along in the same tracks):
  Idle (60 f), Walk (24 f), Run (16 f), Jump (32 f) and the face-only Blink, Smile, Surprise, Angry, Sad, Talk.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
ATLAS = os.path.join(HERE, "baodan_atlas.png")
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_GLB = os.path.join(REPO, "public", "models", "v2", "baodan.glb")
OUT_BLEND = os.path.join(HERE, "baodan.blend")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30

# ---------------------------------------------------------------- texture atlas cells and regions
CELL = {"skin": 0, "skin_shade": 1, "ear_inner": 2, "nose": 3, "blush": 4, "lips": 5, "hair": 8, "hair_hi": 9, "brow": 10,
        "eye_dark": 11, "shirt": 16, "shirt_shade": 17, "red": 18, "red_shade": 19, "shorts": 24, "shorts_dark": 25,
        "seam": 26, "button": 27, "sock": 32, "sock_shade": 33, "shoe": 40, "shoe_dark": 41, "sole": 42, "sole_grey": 43,
        "strap": 44, "mouth": 48, "tongue": 49, "teeth": 50}


def cell_uv(name):
    i = CELL[name]
    return Vector((((i % 8) * 64 + 32) / 1024, 1 - ((i // 8) * 64 + 32) / 1024))


def region(px0, py0, px1, py1):
    """a pixel rectangle of the atlas as UV (u0, v0, u1, v1), v up"""
    return (px0 / 1024, 1 - py1 / 1024, px1 / 1024, 1 - py0 / 1024)


R_EYE, R_LID, R_MOUTH, R_BLUSH, R_LOGO = region(0, 512, 256, 768), region(256, 512, 512, 768), region(512, 512, 768, 768), \
    region(768, 512, 1024, 768), region(512, 0, 1024, 512)

# ---------------------------------------------------------------- proportions (metres; feet at z = 0, facing -Y)
HEAD_C = Vector((0, 0.005, 0.888))
HEAD_R = Vector((0.156, 0.142, 0.150))
HZ = HEAD_C.z - 0.905  # the features below were laid out for a head centred at 0.905
SHOULDER_Z = 0.665
LEG_X = 0.062


# ---------------------------------------------------------------- mesh helpers
def lathe(bm, rings, segments, cap_start=False, cap_end=False):
    """rings: [(centre Vector, axis 'x'|'y'|'z', ra, rb)] -> a tube through them; returns the list of vertex rings"""
    out = []
    for c, axis, ra, rb in rings:
        ring = []
        for k in range(segments):
            a = 2 * math.pi * k / segments
            ca, sa = math.cos(a) * ra, math.sin(a) * rb
            off = {"z": Vector((ca, sa, 0)), "x": Vector((0, ca, sa)), "y": Vector((ca, 0, sa))}[axis]
            ring.append(bm.verts.new(c + off))
        out.append(ring)
    new_faces = []
    for (c0, ax, *_), (c1, *_), r0, r1 in zip(rings, rings[1:], out, out[1:]):
        mid = (c0 + c1) / 2 - (Vector((0, 0, 0.12)) if ax == "z" else Vector())  # from below: a near-flat shoulder or neckline faces up
        for k in range(segments):
            f = bm.faces.new((r0[k], r0[(k + 1) % segments], r1[(k + 1) % segments], r1[k]))
            f.normal_update()
            if f.normal.dot(f.calc_center_median() - mid) < 0:   # every side face looks away from the axis
                f.normal_flip()
            new_faces.append(f)
    if cap_start:
        f = bm.faces.new(list(reversed(out[0])))
    if cap_end:
        f = bm.faces.new(out[-1])
    return out


def sphere(bm, centre, radii, u=12, v=8):
    m = Matrix.Translation(centre) @ Matrix.Diagonal(Vector((radii[0], radii[1], radii[2], 1)))
    return bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0, matrix=m)["verts"]


def box(bm, centre, size, rot=None):
    m = Matrix.Translation(centre) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal(Vector((size[0], size[1], size[2], 1)))
    return bmesh.ops.create_cube(bm, size=1.0, matrix=m)["verts"]


def cone(bm, base, direction, length, r0, r1, segments=6):
    """a cone/cylinder from `base` along `direction`"""
    d = direction.normalized()
    rot = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    m = Matrix.Translation(base + d * length / 2) @ rot
    return bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments, radius1=r0, radius2=r1, depth=length, matrix=m)["verts"]


class Part:
    """a piece of the character: geometry, how it is coloured (a cell name or a uv function), which bones move it"""
    def __init__(self, name, uv, bones, smooth=True):
        self.name, self.uv, self.bones, self.smooth = name, uv, bones, smooth
        self.bm = bmesh.new()
        self.keys = {}  # shape key name -> function(co) -> new co


PARTS = []


def part(name, uv, bones, smooth=True):
    p = Part(name, uv, bones, smooth)
    PARTS.append(p)
    return p


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def side(co):
    return "L" if co.x >= 0 else "R"


# ---------------------------------------------------------------- the head
head = part("head", "skin", lambda co: {"head": 1.0} if co.z > 0.79 else {"head": smoothstep(0.75, 0.79, co.z), "neck": 1 - smoothstep(0.75, 0.79, co.z)})
sphere(head.bm, HEAD_C, HEAD_R, u=22, v=16)
for vtx in head.bm.verts:
    rel = vtx.co - HEAD_C
    down = max(0.0, -rel.z / HEAD_R.z)
    # a rounder, narrower chin and full cheeks; the face a little flatter than the back of the head
    k = 1 - 0.2 * down ** 1.6
    vtx.co.x = HEAD_C.x + rel.x * k * (1.04 if (rel.y < 0 and -0.08 < rel.z < 0.0) else 1.0)
    vtx.co.y = HEAD_C.y + rel.y * k * (0.94 if rel.y < 0 else 1.02)
head_tree = BVHTree.FromBMesh(head.bm)


def on_face(x, z, lift=0.0):
    """the point of the face at (x, z), seen from the front, raised `lift` metres off the skin"""
    hit = head_tree.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)))
    if hit[0] is None:
        return Vector((x, HEAD_C.y - HEAD_R.y, z))
    return hit[0] + hit[1] * lift


def disc(p, cx, cz, w, h, lift, segs=14, shape=None):
    """an elliptical patch on the face; `shape(a) -> (dx, dz)` overrides the outline; returns centre + rim verts"""
    centre = p.bm.verts.new(on_face(cx, cz, lift))
    rim = []
    for k in range(segs):
        a = 2 * math.pi * k / segs
        dx, dz = shape(a) if shape else (math.cos(a) * w / 2, math.sin(a) * h / 2)
        rim.append(p.bm.verts.new(on_face(cx + dx, cz + dz, lift)))
    for k in range(segs):
        p.bm.faces.new((centre, rim[k], rim[(k + 1) % segs]))
    return centre, rim


def region_uv(rect, cx, cz, w, h):
    u0, v0, u1, v1 = rect
    return lambda co, f: Vector((u0 + (0.5 + (co.x - cx) / w) * (u1 - u0), v0 + (0.5 + (co.z - cz) / h) * (v1 - v0)))


# eyes: big ovals with the iris looking a touch inwards; eyelids hidden above them until a blink
EYE_Z, EYE_X, EYE_W, EYE_H = 0.888 + HZ, 0.058, 0.056, 0.068
for s in (1, -1):
    tag = "L" if s > 0 else "R"
    cx = s * EYE_X
    eye = part(f"eye.{tag}", region_uv(R_EYE, cx, EYE_Z, EYE_W, EYE_H), lambda co: {"head": 1.0})
    disc(eye, cx, EYE_Z, EYE_W, EYE_H, 0.004, segs=16)
    lid = part(f"lid.{tag}", region_uv(R_LID, cx, EYE_Z, EYE_W * 1.14, EYE_H * 1.14), lambda co: {"head": 1.0})
    top = EYE_Z + EYE_H * 0.58
    disc(lid, cx, EYE_Z, EYE_W * 1.14, EYE_H * 1.14, 0.0062, segs=16)
    # the basis: the lid folded up into the top edge of the eye and tucked under the skin
    lid.basis = lambda co, cx=cx, top=top: on_face(co.x, top + 0.004, -0.004)
    for key in ("Blink", f"Blink.{tag}"):
        lid.keys[key] = lambda co: co.copy()
    # brows: soft arches; up, angry (inner ends down) and sad (inner ends up)
    brow = part(f"brow.{tag}", "brow", lambda co: {"head": 1.0})
    pts = []
    for k in range(6):
        t = k / 5 - 0.5
        x = cx + s * t * 0.05
        z = EYE_Z + 0.056 + 0.008 * (1 - (2 * t) ** 2)
        pts.append((x, z))
    ring_prev = None
    for x, z in pts:
        a, b = on_face(x, z + 0.004, 0.003), on_face(x, z - 0.004, 0.003)
        va, vb = brow.bm.verts.new(a), brow.bm.verts.new(b)
        if ring_prev:
            brow.bm.faces.new((ring_prev[0], ring_prev[1], vb, va))
        ring_prev = (va, vb)
    inner = lambda co, cx=cx, s=s: max(0.0, 1 - abs(co.x - (cx - s * 0.025)) / 0.05)  # 1 at the inner end
    brow.keys["Brows_Up"] = lambda co: co + Vector((0, 0, 0.012))
    brow.keys["Brows_Angry"] = lambda co, inner=inner: co + Vector((0, 0, -0.011 * inner(co) + 0.003 * (1 - inner(co))))
    brow.keys["Brows_Sad"] = lambda co, inner=inner: co + Vector((0, 0, 0.011 * inner(co) - 0.003 * (1 - inner(co))))
    # cheeks
    blush = part(f"blush.{tag}", region_uv(R_BLUSH, s * 0.09, 0.85 + HZ, 0.05, 0.034), lambda co: {"head": 1.0})
    disc(blush, s * 0.09, 0.85 + HZ, 0.05, 0.034, 0.0025, segs=12)
    # ears
    ear = part(f"ear.{tag}", "skin", lambda co: {"head": 1.0})
    sphere(ear.bm, Vector((s * 0.154, 0.012, 0.885 + HZ)), (0.017, 0.029, 0.037), u=10, v=7)
    inner_ear = part(f"ear_in.{tag}", "ear_inner", lambda co: {"head": 1.0})
    sphere(inner_ear.bm, Vector((s * 0.166, 0.006, 0.885 + HZ)), (0.006, 0.017, 0.024), u=8, v=6)

nose = part("nose", "nose", lambda co: {"head": 1.0})
sphere(nose.bm, on_face(0, 0.862 + HZ, 0.002), (0.012, 0.009, 0.01), u=8, v=6)

# the mouth: one fan whose outline is a closed smile in the basis and opens into the keys
MOUTH_Z, MW = 0.834 + HZ, 0.064


def mouth_outline(kind):
    def f(a):
        x = math.cos(a)  # -1 .. 1 across, top half a in (0, pi), bottom half (pi, 2pi)
        up = math.sin(a) >= 0
        if kind == "closed":   # a gentle closed smile: a thin crescent
            z = 0.010 * (x * x) - 0.006 + (0.002 if up else -0.002)
            return x * MW * 0.42, z
        if kind == "open":     # the big open D of the sheet
            z = (0.012 * x * x - 0.002) if up else (-0.036 * math.sqrt(max(0.0, 1 - x * x)) + 0.006 * x * x - 0.002)
            return x * MW * 0.55, z
        if kind == "o":        # surprised
            return x * 0.018, math.sin(a) * 0.022 - 0.008
        if kind == "frown":
            z = -0.010 * (x * x) + 0.0 + (0.002 if up else -0.002)
            return x * MW * 0.38, z
    return f


mouth = part("mouth", region_uv(R_MOUTH, 0, MOUTH_Z - 0.014, MW * 1.1, 0.044), lambda co: {"head": 1.0})
centre, rim = disc(mouth, 0, MOUTH_Z, 0, 0, 0.0035, segs=20, shape=mouth_outline("open"))
# keep the order: centre, then rim k = 0..19 (same as `disc`) so the keys can address them
mouth_shape_index = {"centre": centre, "rim": rim}


def mouth_key(kind):
    f = mouth_outline(kind)
    targets = [on_face(0, MOUTH_Z + (f(3 * math.pi / 2)[1] + f(math.pi / 2)[1]) / 2, 0.0035)] + \
              [on_face(f(2 * math.pi * k / 20)[0], MOUTH_Z + f(2 * math.pi * k / 20)[1], 0.0035) for k in range(20)]
    return targets


mouth.vert_targets = {"basis": mouth_key("closed"), "Smile_Open": mouth_key("open"), "O": mouth_key("o"), "Frown": mouth_key("frown")}

# ---------------------------------------------------------------- the hair: a cap and spiky clumps
hair = part("hair", "hair", lambda co: {"head": 1.0})
cap_verts = sphere(hair.bm, HEAD_C + Vector((0, 0.008, 0.012)), (0.166, 0.156, 0.158), u=28, v=18)


def hairline(co):
    rel = co - HEAD_C
    back = smoothstep(-0.08, 0.10, rel.y)          # 0 at the face, 1 at the back
    sideish = smoothstep(0.06, 0.13, abs(rel.x))
    ragged = 0.012 * math.sin(co.x * 70) + 0.006 * math.sin(co.x * 151 + 1.3)  # an uneven edge, not a straight cut
    return (0.062 + ragged) * (1 - back) * (1 - 0.7 * sideish) - 0.10 * back - 0.03 * sideish * (1 - back)


bmesh.ops.delete(hair.bm, geom=[v for v in cap_verts if (v.co - HEAD_C).z < hairline(v.co)], context="VERTS")
spikes = []
import random  # noqa: E402

rnd = random.Random(7)
for k in range(52):
    # soft, tousled clumps over the crown and the back: broad at the root, short, leaning back and out
    a = rnd.uniform(0, 2 * math.pi)
    el = rnd.uniform(0.25, 1.35)
    d = Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)))
    if d.y < -0.25 and d.z < 0.6:
        continue  # the face stays clear; the fringe is below
    base = HEAD_C + Vector((d.x * 0.15, d.y * 0.14, d.z * 0.148 + 0.012))
    out = (d * 0.7 + Vector((rnd.uniform(-0.25, 0.25), 0.35, 0.35))).normalized()
    spikes.append((base, out, rnd.uniform(0.04, 0.07), rnd.uniform(0.045, 0.062)))
# the fringe: broad locks lying over the forehead, swept a little to one side
for k in range(14):
    x = -0.108 + k * 0.0166  # within the face: a ray past its edge would float a lock in the air
    base = on_face(x, HEAD_C.z + 0.095 + 0.006 * math.sin(k * 2.1), 0.017)
    spikes.append((base, Vector((0.35 + x * 1.5, -0.5, -1.0)).normalized(), rnd.uniform(0.055, 0.072), rnd.uniform(0.04, 0.05)))
# over the temples, in front of the ears
for s in (1, -1):
    spikes.append((HEAD_C + Vector((s * 0.132, -0.075, 0.05)), Vector((s * 0.25, -0.2, -1.0)).normalized(), 0.055, 0.038))
    spikes.append((HEAD_C + Vector((s * 0.148, -0.045, 0.035)), Vector((s * 0.3, -0.05, -1.0)).normalized(), 0.05, 0.036))
# locks over the temples and down to the tops of the ears, and at the nape
for s in (1, -1):
    for z, y in ((0.06, -0.02), (0.035, 0.03), (0.02, 0.075)):
        spikes.append((HEAD_C + Vector((s * 0.15, y, z)), Vector((s * 0.35, 0.15, -1.0)).normalized(), 0.05, 0.04))
for x in (-0.07, -0.025, 0.02, 0.065):
    spikes.append((HEAD_C + Vector((x, 0.14, -0.06)), Vector((x * 2, 0.35, -1.0)).normalized(), 0.05, 0.04))
for base, d, length, r in spikes:
    cone(hair.bm, base - d * 0.025, d, length, r, 0.006, segments=6)

# ---------------------------------------------------------------- neck, shirt, arms, hands
neck = part("neck", "skin_shade", lambda co: {"neck": smoothstep(0.70, 0.75, co.z), "chest": 1 - smoothstep(0.70, 0.75, co.z)})
lathe(neck.bm, [(Vector((0, 0.01, 0.69)), "z", 0.040, 0.038), (Vector((0, 0.01, 0.80)), "z", 0.040, 0.038)], 10)


def torso_weights(co):
    z, ax = co.z, abs(co.x)
    w = {"hips": 1 - smoothstep(0.47, 0.53, z)}
    w["spine"] = smoothstep(0.47, 0.53, z) * (1 - smoothstep(0.58, 0.63, z))
    w["chest"] = smoothstep(0.58, 0.63, z)
    sh = smoothstep(0.085, 0.125, ax) * smoothstep(0.60, 0.64, z)
    if sh > 0:
        w = {k: v * (1 - sh) for k, v in w.items()}
        w[f"shoulder.{side(co)}"] = sh
    return w


shirt = part("shirt", lambda co, f: logo_uv(co, f), torso_weights)
lathe(shirt.bm, [(Vector((0, 0.008, 0.435)), "z", 0.128, 0.097), (Vector((0, 0.008, 0.50)), "z", 0.124, 0.094),
                 (Vector((0, 0.008, 0.58)), "z", 0.121, 0.090), (Vector((0, 0.008, 0.645)), "z", 0.126, 0.090),
                 (Vector((0, 0.008, 0.692)), "z", 0.108, 0.078), (Vector((0, 0.008, 0.722)), "z", 0.058, 0.048),
                 (Vector((0, 0.009, 0.728)), "z", 0.043, 0.041)], 16)


def logo_uv(co, f):
    # the front faces carry the logo region (planar, x across, z up); the rest is plain white
    if f.normal.y < -0.35 and f.calc_center_median().z < 0.70:  # decided per face, so no face straddles two regions
        u0, v0, u1, v1 = R_LOGO
        return Vector((u0 + (0.5 + co.x / 0.27) * (u1 - u0), v0 + (co.z - 0.43) / 0.30 * (v1 - v0)))
    return cell_uv("shirt")


collar = part("collar", "red", lambda co: {"chest": 0.7, "neck": 0.3})
bmesh.ops.create_cone(collar.bm, cap_ends=False, segments=14, radius1=0.054, radius2=0.047, depth=0.016,
                      matrix=Matrix.Translation(Vector((0, 0.009, 0.722))) @ Matrix.Diagonal(Vector((1, 0.86, 1, 1))))

for s in (1, -1):
    tag = "L" if s > 0 else "R"

    def arm_w(co, tag=tag):
        x = abs(co.x)
        w = {f"shoulder.{tag}": 1 - smoothstep(0.10, 0.14, x)}
        w[f"upper_arm.{tag}"] = smoothstep(0.10, 0.14, x) * (1 - smoothstep(0.27, 0.31, x))
        w[f"forearm.{tag}"] = smoothstep(0.27, 0.31, x) * (1 - smoothstep(0.36, 0.38, x))
        w[f"hand.{tag}"] = smoothstep(0.36, 0.38, x)
        return w

    sleeve = part(f"sleeve.{tag}", "shirt", arm_w)
    lathe(sleeve.bm, [(Vector((s * 0.085, 0.008, SHOULDER_Z + 0.004)), "x", 0.058, 0.056), (Vector((s * 0.15, 0.008, SHOULDER_Z)), "x", 0.056, 0.054),
                      (Vector((s * 0.208, 0.008, SHOULDER_Z - 0.002)), "x", 0.053, 0.051)], 12)
    cuff = part(f"cuff.{tag}", "red", arm_w)
    lathe(cuff.bm, [(Vector((s * 0.200, 0.008, SHOULDER_Z - 0.002)), "x", 0.056, 0.054), (Vector((s * 0.226, 0.008, SHOULDER_Z - 0.003)), "x", 0.054, 0.052)], 12, cap_end=True)
    arm = part(f"arm.{tag}", "skin", arm_w)
    lathe(arm.bm, [(Vector((s * 0.215, 0.008, SHOULDER_Z - 0.003)), "x", 0.034, 0.033), (Vector((s * 0.29, 0.008, SHOULDER_Z - 0.003)), "x", 0.031, 0.030),
                   (Vector((s * 0.365, 0.008, SHOULDER_Z - 0.003)), "x", 0.026, 0.024), (Vector((s * 0.375, 0.008, SHOULDER_Z - 0.003)), "x", 0.025, 0.023)], 10)
    hand = part(f"hand.{tag}", "skin", arm_w)
    sphere(hand.bm, Vector((s * 0.408, 0.004, SHOULDER_Z - 0.004)), (0.041, 0.035, 0.024), u=10, v=7)        # palm and fingers
    cone(hand.bm, Vector((s * 0.388, -0.016, SHOULDER_Z - 0.002)), Vector((s * 0.5, -1, 0.1)), 0.034, 0.013, 0.009, segments=6)  # thumb

# ---------------------------------------------------------------- shorts, legs, socks, shoes
shorts = part("shorts", "shorts", lambda co: {"hips": 1.0})
lathe(shorts.bm, [(Vector((0, 0.008, 0.48)), "z", 0.126, 0.096), (Vector((0, 0.008, 0.42)), "z", 0.131, 0.100),
                  (Vector((0, 0.008, 0.365)), "z", 0.129, 0.096)], 16, cap_end=False, cap_start=True)
for s in (1, -1):
    tag = "L" if s > 0 else "R"

    def leg_w(co, tag=tag):
        z = co.z
        w = {"hips": smoothstep(0.34, 0.40, z), f"thigh.{tag}": 1 - smoothstep(0.34, 0.40, z)}
        if z < 0.24:
            k = smoothstep(0.18, 0.22, z)
            w = {f"thigh.{tag}": k, f"shin.{tag}": 1 - k}
        if z < 0.10:
            k = smoothstep(0.055, 0.075, z)
            w = {f"shin.{tag}": k, f"foot.{tag}": 1 - k}
        return w

    leg_tube = part(f"shorts_leg.{tag}", "shorts", leg_w)
    lathe(leg_tube.bm, [(Vector((s * LEG_X, 0.008, 0.385)), "z", 0.066, 0.066), (Vector((s * LEG_X, 0.008, 0.30)), "z", 0.066, 0.064),
                        (Vector((s * (LEG_X + 0.004), 0.008, 0.268)), "z", 0.068, 0.066)], 12)
    pocket = part(f"pocket.{tag}", "shorts_dark", leg_w)
    box(pocket.bm, Vector((s * (LEG_X + 0.064), 0.008, 0.315)), (0.012, 0.052, 0.058))
    flap = part(f"flap.{tag}", "seam", leg_w)
    box(flap.bm, Vector((s * (LEG_X + 0.068), 0.008, 0.342)), (0.008, 0.056, 0.012))
    leg = part(f"leg.{tag}", "skin", leg_w)
    lathe(leg.bm, [(Vector((s * LEG_X, 0.008, 0.29)), "z", 0.036, 0.036), (Vector((s * LEG_X, 0.008, 0.205)), "z", 0.033, 0.034),
                   (Vector((s * LEG_X, 0.006, 0.12)), "z", 0.030, 0.031)], 10)
    sock = part(f"sock.{tag}", "sock", leg_w)
    lathe(sock.bm, [(Vector((s * LEG_X, 0.006, 0.125)), "z", 0.034, 0.035), (Vector((s * LEG_X, 0.006, 0.06)), "z", 0.033, 0.034)], 10)
    sock_top = part(f"sock_top.{tag}", "sock_shade", leg_w)
    lathe(sock_top.bm, [(Vector((s * LEG_X, 0.006, 0.128)), "z", 0.036, 0.037), (Vector((s * LEG_X, 0.006, 0.116)), "z", 0.036, 0.037)], 10)

    def shoe_w(co, tag=tag):
        k = smoothstep(-0.085, -0.06, co.y)
        return {f"foot.{tag}": k, f"toe.{tag}": 1 - k}

    SX = s * (LEG_X + 0.004)
    sole = part(f"sole.{tag}", "sole", shoe_w)
    bmesh.ops.create_cone(sole.bm, cap_ends=True, segments=16, radius1=1, radius2=1, depth=0.026,
                          matrix=Matrix.Translation(Vector((SX, -0.036, 0.015))) @ Matrix.Diagonal(Vector((0.056, 0.104, 1, 1))))
    tread = part(f"tread.{tag}", "sole_grey", shoe_w)
    bmesh.ops.create_cone(tread.bm, cap_ends=True, segments=16, radius1=1, radius2=1, depth=0.006,
                          matrix=Matrix.Translation(Vector((SX, -0.036, 0.002))) @ Matrix.Diagonal(Vector((0.054, 0.102, 1, 1))))
    upper = part(f"shoe.{tag}", "shoe", shoe_w)
    for v in sphere(upper.bm, Vector((SX, -0.03, 0.05)), (0.054, 0.096, 0.056), u=16, v=10):
        v.co.z = max(v.co.z, 0.026)
        if v.co.y > 0.02:  # the heel rises to the ankle
            v.co.z = max(v.co.z, 0.026 + (v.co.y - 0.02) * 0.55)
    toe = part(f"toecap.{tag}", "sole", shoe_w)
    for v in sphere(toe.bm, Vector((SX, -0.104, 0.038)), (0.048, 0.04, 0.03), u=12, v=8):
        v.co.z = max(v.co.z, 0.026)
    for y in (-0.055, -0.018):
        strap = part(f"strap{y}.{tag}", "strap", shoe_w)
        box(strap.bm, Vector((SX, y, 0.096 + y * 0.4)), (0.112, 0.022, 0.01), Matrix.Rotation(-0.4, 4, "X"))


# ---------------------------------------------------------------- material
mat = bpy.data.materials.new("BaoDan")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes["Principled BSDF"]
bsdf.inputs["Roughness"].default_value = 0.62
img = bpy.data.images.load(ATLAS)
img.pack()
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = img
tex.interpolation = "Linear"
nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

# ---------------------------------------------------------------- the armature
arm_data = bpy.data.armatures.new("BaoDan_Rig")
arm_obj = bpy.data.objects.new("BaoDan_Rig", arm_data)
scene.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode="EDIT")
BONES = [  # name, head, tail, parent, deform
    ("root", (0, 0, 0), (0, 0.15, 0), None, False),
    ("hips", (0, 0.005, 0.44), (0, 0.005, 0.52), "root", True),
    ("spine", (0, 0.005, 0.52), (0, 0.005, 0.60), "hips", True),
    ("chest", (0, 0.005, 0.60), (0, 0.005, 0.70), "spine", True),
    ("neck", (0, 0.008, 0.70), (0, 0.008, 0.78), "chest", True),
    ("head", (0, 0.008, 0.78), (0, 0.008, 1.06), "neck", True),
]
for s, tag in ((1, "L"), (-1, "R")):
    BONES += [
        (f"shoulder.{tag}", (s * 0.03, 0.008, 0.68), (s * 0.105, 0.008, SHOULDER_Z), "chest", True),
        (f"upper_arm.{tag}", (s * 0.105, 0.008, SHOULDER_Z), (s * 0.29, 0.008, SHOULDER_Z - 0.003), f"shoulder.{tag}", True),
        (f"forearm.{tag}", (s * 0.29, 0.008, SHOULDER_Z - 0.003), (s * 0.37, 0.008, SHOULDER_Z - 0.003), f"upper_arm.{tag}", True),
        (f"hand.{tag}", (s * 0.37, 0.008, SHOULDER_Z - 0.003), (s * 0.43, 0.004, SHOULDER_Z - 0.004), f"forearm.{tag}", True),
        (f"thigh.{tag}", (s * LEG_X, 0.008, 0.42), (s * LEG_X, 0.008, 0.20), "hips", True),
        (f"shin.{tag}", (s * LEG_X, 0.008, 0.20), (s * LEG_X, 0.006, 0.065), f"thigh.{tag}", True),
        (f"foot.{tag}", (s * LEG_X, 0.006, 0.065), (s * LEG_X, -0.07, 0.02), f"shin.{tag}", True),
        (f"toe.{tag}", (s * LEG_X, -0.07, 0.02), (s * LEG_X, -0.12, 0.02), f"foot.{tag}", True),
    ]
for name, h, t, parent, deform in BONES:
    b = arm_data.edit_bones.new(name)
    b.head, b.tail = Vector(h), Vector(t)
    b.roll = 0
    b.use_deform = deform
    if parent:
        b.parent = arm_data.edit_bones[parent]
        b.use_connect = (b.parent.tail - b.head).length < 1e-4
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- the parts as objects: uvs, weights, shape keys; then one mesh
objs = []
for p in PARTS:
    bm = p.bm
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for loop in f.loops:
            loop[uv].uv = cell_uv(p.uv) if isinstance(p.uv, str) else p.uv(loop.vert.co, f)
    me = bpy.data.meshes.new(p.name)
    bm.to_mesh(me)
    me.materials.append(mat)
    ob = bpy.data.objects.new(p.name, me)
    scene.collection.objects.link(ob)
    if p.smooth:
        me.shade_smooth()
    if p.name.split(".")[0] in ("eye", "lid", "blush", "mouth", "brow"):
        # decals lie on the face: give them the head's normals, so they are lit exactly like the skin round them
        me.normals_split_custom_set_from_vertices([((v.co - HEAD_C) * Vector((1 / HEAD_R.x ** 2, 1 / HEAD_R.y ** 2, 1 / HEAD_R.z ** 2))).normalized() for v in me.vertices])
    # weights
    for v in me.vertices:
        for bone, w in p.bones(v.co).items():
            if w <= 1e-4:
                continue
            vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone)
            vg.add([v.index], w, "REPLACE")
    # shape keys: a basis (possibly not the modelled shape) and the keys
    basis_fn = getattr(p, "basis", None)
    targets = getattr(p, "vert_targets", None)
    if p.keys or targets or basis_fn:
        modelled = [v.co.copy() for v in me.vertices]
        ob.shape_key_add(name="Basis", from_mix=False)
        kb = ob.data.shape_keys.key_blocks["Basis"]
        if targets:
            for i, co in enumerate(targets["basis"]):
                kb.data[i].co = co
            for name, pts in targets.items():
                if name == "basis":
                    continue
                k = ob.shape_key_add(name=name, from_mix=False)
                for i, co in enumerate(pts):
                    k.data[i].co = co
        else:
            if basis_fn:
                for i, co in enumerate(modelled):
                    kb.data[i].co = basis_fn(co)
            for name, fn in p.keys.items():
                k = ob.shape_key_add(name=name, from_mix=False)
                for i, co in enumerate(modelled):
                    k.data[i].co = fn(co)
        # the mesh itself shows the basis
        for i, v in enumerate(me.vertices):
            v.co = kb.data[i].co
    objs.append(ob)

body = objs[0]
with bpy.context.temp_override(active_object=body, selected_editable_objects=objs, selected_objects=objs, object=body):
    bpy.ops.object.join()
body.name = body.data.name = "BaoDan"
# make sure every key exists (joining keeps them by name)
KEYS = ["Blink", "Blink.L", "Blink.R", "Smile_Open", "O", "Frown", "Brows_Up", "Brows_Angry", "Brows_Sad"]
for k in KEYS:
    assert k in body.data.shape_keys.key_blocks, k
body.data.shape_keys.key_blocks["Smile_Open"].value = 0.45  # a friendly half-open smile by default, as on the sheet
body.parent = arm_obj
mod = body.modifiers.new("Armature", "ARMATURE")
mod.object = arm_obj
# normalise the weights
with bpy.context.temp_override(active_object=body, object=body):
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)

# ---------------------------------------------------------------- animation
pb = arm_obj.pose.bones
ORDER = [b[0] for b in BONES]
for b in pb:
    b.rotation_mode = "QUATERNION"
keyblocks = body.data.shape_keys.key_blocks
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


def reset():
    for b in pb:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)
    bpy.context.view_layer.update()


def turn(name, axis, angle):
    """rotate a pose bone about a world axis through its (posed) head"""
    if abs(angle) < 1e-6:
        return
    b = pb[name]
    h = b.head.copy()
    b.matrix = Matrix.Translation(h) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-h) @ b.matrix
    bpy.context.view_layer.update()


def shift(name, offset):
    b = pb[name]
    b.matrix = Matrix.Translation(offset) @ b.matrix
    bpy.context.view_layer.update()


def pose(spec):
    """spec: {'move': {bone: Vector}, bone: [(axis, angle), ...]} applied parents first"""
    reset()
    for name, off in spec.get("move", {}).items():
        shift(name, off)
    for name in ORDER:
        for axis, angle in spec.get(name, []):
            turn(name, axis, angle)


def key_pose(frame):
    for b in pb:
        b.keyframe_insert("rotation_quaternion", frame=frame)
        if b.name in ("root", "hips"):
            b.keyframe_insert("location", frame=frame)


def arms_down(spec, amount=1.22, bend=0.18):
    spec.setdefault("upper_arm.L", []).insert(0, (Y, amount))
    spec.setdefault("upper_arm.R", []).insert(0, (Y, -amount))
    spec.setdefault("forearm.L", []).append((X, -bend))
    spec.setdefault("forearm.R", []).append((X, -bend))
    return spec


def make_action(name, frames, pose_at, face_at=None):
    """bake an armature action (and the face keys) frame by frame and push both onto NLA tracks named `name`"""
    arm_obj.animation_data_create()
    act = bpy.data.actions.new(name)
    arm_obj.animation_data.action = act
    for f in range(frames + 1):
        pose(pose_at(f / frames, f))
        key_pose(f + 1)
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, act)
    arm_obj.animation_data.action = None
    if face_at:
        face_action(name, frames, face_at)
    reset()
    return act


def face_action(name, frames, face_at):
    key = body.data.shape_keys
    key.animation_data_create()
    act = bpy.data.actions.new(f"{name}_face")
    key.animation_data.action = act
    for f in range(frames + 1):
        vals = face_at(f / frames, f)
        for k in KEYS:
            keyblocks[k].value = vals.get(k, 0.0)
            keyblocks[k].keyframe_insert("value", frame=f + 1)
    track = key.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, act)
    key.animation_data.action = None


def blink(f, at, length=5):
    d = abs(f - at)
    return max(0.0, 1 - d / (length / 2))


TAU = 2 * math.pi


def idle(t, f):
    a = TAU * t
    return arms_down({"move": {"hips": Vector((0, 0, 0.003 * math.sin(2 * a)))},
                      "spine": [(X, 0.015 * math.sin(a))], "chest": [(X, 0.02 * math.sin(a + 0.4))],
                      "head": [(Z, 0.05 * math.sin(a)), (Y, 0.03 * math.sin(a + 1))],
                      "upper_arm.L": [(X, 0.03 * math.sin(a))], "upper_arm.R": [(X, -0.03 * math.sin(a))]}, 1.22, 0.2)


def walk(t, f, amp=0.42, knee=0.6, arm=0.38, bob=0.012, lean=0.04, elbow=0.25):
    p = TAU * t
    fl, fr = amp * math.sin(p), -amp * math.sin(p)          # how far forward each leg swings
    bl, br = 0.08 + knee * max(0, math.cos(p)), 0.08 + knee * max(0, -math.cos(p))
    spec = {"move": {"hips": Vector((0, 0, bob * math.cos(2 * p) - bob * 0.3))},
            "hips": [(Z, 0.07 * math.sin(p))], "spine": [(X, lean), (Z, -0.05 * math.sin(p))], "chest": [(Z, -0.03 * math.sin(p))],
            "head": [(X, -lean * 0.7), (Z, 0.02 * math.sin(p))],
            "thigh.L": [(X, -fl)], "shin.L": [(X, bl)], "foot.L": [(X, -0.6 * (bl - fl) * 0.6)],
            "thigh.R": [(X, -fr)], "shin.R": [(X, br)], "foot.R": [(X, -0.6 * (br - fr) * 0.6)],
            "upper_arm.L": [(X, arm * math.sin(p))], "upper_arm.R": [(X, -arm * math.sin(p))]}
    return arms_down(spec, 1.22, elbow)


def run(t, f):
    spec = walk(t, f, amp=0.75, knee=1.25, arm=0.85, bob=0.03, lean=0.2, elbow=1.2)
    return spec


JUMP_KEYS = [  # time, crouch (0..1), arms (-1 back .. 1 up), tuck, height
    (0.00, 0.0, 0.0, 0.0, 0.00), (0.22, 1.0, -1.0, 0.0, 0.00), (0.34, 0.0, 1.0, 0.0, 0.05),
    (0.55, 0.0, 0.6, 1.0, 0.34), (0.74, 0.1, 0.2, 0.3, 0.06), (0.80, 0.8, -0.3, 0.0, 0.00), (1.00, 0.0, 0.0, 0.0, 0.00),
]


def jump(t, f):
    for a, b in zip(JUMP_KEYS, JUMP_KEYS[1:]):
        if a[0] <= t <= b[0]:
            k = smoothstep(a[0], b[0], t)
            crouch, arms, tuck, hgt = [a[i] + (b[i] - a[i]) * k for i in range(1, 5)]
            break
    # parabolic flight between take-off (0.34) and landing (0.74)
    if 0.34 < t < 0.74:
        u = (t - 0.34) / 0.40
        hgt = 0.05 + 4 * 0.30 * u * (1 - u)
    spec = {"move": {"root": Vector((0, 0, hgt)), "hips": Vector((0, 0, -0.08 * crouch))},
            "spine": [(X, 0.35 * crouch)], "head": [(X, -0.25 * crouch)],
            "thigh.L": [(X, -0.95 * crouch - 0.8 * tuck)], "thigh.R": [(X, -0.95 * crouch - 0.8 * tuck)],
            "shin.L": [(X, 1.5 * crouch + 1.3 * tuck)], "shin.R": [(X, 1.5 * crouch + 1.3 * tuck)],
            "foot.L": [(X, -0.55 * crouch)], "foot.R": [(X, -0.55 * crouch)],
            "upper_arm.L": [(X, 0.7 * max(0, -arms)), (Z, 0), ], "upper_arm.R": [(X, 0.7 * max(0, -arms))]}
    # arms up (forward and over) when arms > 0
    up = max(0.0, arms)
    spec["upper_arm.L"].append((X, -2.4 * up))
    spec["upper_arm.R"].append((X, -2.4 * up))
    return arms_down(spec, 1.22 - 0.3 * up, 0.3)


def face_idle(t, f):
    return {"Smile_Open": 0.45, "Blink": blink(f, 24) + blink(f, 52)}


def face_walk(t, f):
    return {"Smile_Open": 0.5, "Blink": blink(f, 14)}


def face_run(t, f):
    return {"Smile_Open": 0.85, "Brows_Up": 0.3}


def face_jump(t, f):
    return {"O": smoothstep(0.2, 0.32, t) * (1 - smoothstep(0.5, 0.7, t)), "Brows_Up": smoothstep(0.2, 0.32, t) * (1 - smoothstep(0.6, 0.8, t)),
            "Smile_Open": smoothstep(0.6, 0.8, t)}


make_action("Idle", 60, idle, face_idle)
make_action("Walk", 24, walk, face_walk)
make_action("Run", 16, run, face_run)
make_action("Jump", 32, jump, face_jump)
# face-only clips
face_action("Blink", 10, lambda t, f: {"Smile_Open": 0.45, "Blink": blink(f, 5, 8)})
face_action("Smile", 20, lambda t, f: {"Smile_Open": smoothstep(0, 0.4, t), "Brows_Up": 0.3 * smoothstep(0, 0.4, t), "Blink": 0.0})
face_action("Surprise", 20, lambda t, f: {"O": smoothstep(0, 0.3, t), "Brows_Up": smoothstep(0, 0.3, t)})
face_action("Angry", 20, lambda t, f: {"Brows_Angry": smoothstep(0, 0.3, t), "Frown": 0.7 * smoothstep(0, 0.3, t)})
face_action("Sad", 20, lambda t, f: {"Brows_Sad": smoothstep(0, 0.3, t), "Frown": smoothstep(0, 0.3, t)})
face_action("Talk", 24, lambda t, f: {"Smile_Open": 0.25 + 0.55 * abs(math.sin(TAU * t * 3)), "Blink": blink(f, 18)})

for k in KEYS:
    keyblocks[k].value = 0.0
keyblocks["Smile_Open"].value = 0.45
reset()
scene.frame_start, scene.frame_end = 1, 60

# ---------------------------------------------------------------- save and export
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format="GLB", use_selection=False, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_morph=True, export_skins=True, export_apply=False,
                          export_yup=True, export_texcoords=True, export_normals=True, export_materials="EXPORT")
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print("BAODAN", OUT_BLEND, OUT_GLB, f"{len(body.data.vertices)} verts, {tris} tris, {len(arm_data.bones)} bones, keys {KEYS}")
