"""Shared pieces for the short film "Into the photo" (小村 · SmallVillage).

People as part rigs in the kit's style (palette colours, painted toon shading): Claude as a gentle traveller,
the older sister and the older brother for the old photo; the boy and the dog come from the kit's creature
rigs. Poses are keyed per frame from small pose functions (the same gaits as the web page).
Imported by the film_*.py scripts inside Blender.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REBUILD = os.path.dirname(HERE)
sys.path[:0] = [HERE, REBUILD, os.path.join(REBUILD, "kit"), os.path.join(REBUILD, "layout")]
import kit_lib as K  # noqa: E402
import style_lib as SL  # noqa: E402
import build_creatures as BC  # noqa: E402

REPO = os.path.dirname(os.path.dirname(REBUILD))
OUT = os.path.join(REBUILD, "renders", "film")
FPS = 24
RES = (1280, 720)


def argv():
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def refresh_palette(season="summer"):
    """Older scenes carry an older palette image: rewrite it from palette.py (new slots such as skin and hair)."""
    K.palette_images()
    for m in bpy.data.materials:
        if m.name.startswith("SV kit palette") and m.node_tree and "palette" in m.node_tree.nodes:
            m.node_tree.nodes["palette"].image = bpy.data.images[f"SV palette {season}"]


def render_settings(sc, samples=32, res=RES):
    r = sc.render
    r.engine = "BLENDER_EEVEE"
    r.resolution_x, r.resolution_y = res
    r.resolution_percentage = 100
    r.fps = FPS
    sc.view_settings.view_transform = "Standard"
    sc.eevee.taa_render_samples = samples
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"


# ---------------------------------------------------------------- people

LOOKS = {
    # Claude: a gentle traveller in a terracotta sweater over a cream collar, a small gold sparkle pin
    "claude": dict(top="trim_ochre", accent="cloth_cream", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                   style="adult", pin=True),
    # the older sister (about eleven): checked blouse, dark trousers, a long ponytail with a red tie
    "sister": dict(top="plastic_pink", accent="plastic_red", bottom="child_bottom", shoe="shoe", sole="shoe_sole", hair="hair",
                   style="ponytail"),
    # the older brother (about thirteen): blue shirt with white stripes, short hair
    "brother": dict(top="cloth_blue", accent="ac_white", bottom="child_bottom", shoe="shoe", sole="shoe_sole", hair="hair",
                    style="short"),
    # Chapter 02. 欢哥 grown up: a plain blue work shirt with short sleeves, a close crop and rectangular glasses
    "huan": dict(top="cloth_blue", accent="steel_dark", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                 style="crew", face="adult", glasses="rect"),
    # the little brother grown up: a teal jacket with long sleeves and soft hair parted on the side
    "me": dict(top="screen_teal", accent="frame_dark", bottom="frame_dark", shoe="shoe", sole="shoe_sole", hair="hair",
               style="adult", face="adult", sleeve=True, cuff="frame_dark"),
    # 欢哥's wife, his high-school classmate: a pink blouse and long hair in a low ponytail
    "wife": dict(top="plastic_pink", accent="cloth_cream", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                 style="ponytail", face="adult"),
    # their son (about eight) and daughter (about five)
    "son": dict(top="plastic_blue", accent="ac_white", bottom="child_bottom", shoe="shoe", sole="shoe_sole", hair="hair",
                style="short"),
    "daughter": dict(top="plastic_orange", accent="plastic_red", bottom="child_bottom", shoe="shoe", sole="shoe_sole", hair="hair",
                     style="pigtails"),
    # the school years: both brothers in the white-and-blue school tracksuit; 欢哥 about sixteen, the little one thirteen
    "teen_huan": dict(top="ac_white", accent="plastic_blue", bottom="plastic_blue", shoe="shoe", sole="shoe_sole", hair="hair",
                      style="crew", face="adult"),
    "teen_me": dict(top="ac_white", accent="plastic_blue", bottom="plastic_blue", shoe="shoe", sole="shoe_sole", hair="hair",
                    style="short"),
    # 欢哥's summer job: an old cream vest and dark work trousers
    "teen_huan_work": dict(top="cloth_cream", accent="steel_dark", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                           style="crew", face="adult"),
    # an older boy at the school gate, in a dark shirt
    "bully": dict(top="steel_dark", accent="frame_dark", bottom="child_bottom", shoe="shoe", sole="shoe_sole", hair="hair",
                  style="crew", face="adult"),
    # the wedding: 欢哥 in a dark suit (his glasses on), his bride in red
    "groom": dict(top="frame_dark", accent="ac_white", bottom="frame_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                  style="crew", face="adult", glasses="rect", sleeve=True, cuff="ac_white"),
    "bride": dict(top="sign_red", accent="fu_gold", bottom="sign_red", shoe="shoe", sole="shoe_sole", hair="hair",
                  style="ponytail", face="adult"),
    # the family at the table: father (greying crop), mother, the older sister grown up
    "father": dict(top="render_grey", accent="frame_dark", bottom="frame_dark", shoe="shoe", sole="shoe_sole", hair="concrete",
                   style="crew", face="adult", sleeve=True, cuff="render_grey"),
    "mother": dict(top="door_maroon", accent="cloth_cream", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="steel_dark",
                   style="ponytail", face="adult", sleeve=True, cuff="door_maroon"),
    "sister_adult": dict(top="plastic_green", accent="cloth_cream", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                         style="ponytail", face="adult"),
    # the street at the end: an old neighbour with her tricycle, and the town's ordinary working people
    "granny": dict(top="umbrella_navy", accent="cloth_cream", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="concrete",
                   style="ponytail", face="adult", sleeve=True, cuff="umbrella_navy"),
    "cook": dict(top="ac_white", accent="ac_white", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                 style="crew", face="adult"),
    "rider": dict(top="flower_yellow", accent="plastic_orange", bottom="steel_dark", shoe="shoe", sole="shoe_sole", hair="hair",
                  style="crew", face="adult", sleeve=True, cuff="flower_yellow"),
    "sweeper": dict(top="plastic_orange", accent="flower_yellow", bottom="plastic_orange", shoe="shoe", sole="shoe_sole", hair="steel_dark",
                    style="crew", face="adult", sleeve=True, cuff="plastic_orange"),
    # the girl the little brother fell in love with at university: a yellow top, jeans, long hair in a ponytail
    "girl": dict(top="flower_yellow", accent="cloth_cream", bottom="cloth_blue", shoe="shoe", sole="shoe_sole", hair="hair",
                 style="ponytail", face="adult"),
}

_ZKEYS = ("hip", "torso", "tl", "head", "shz", "ua", "fa", "th", "sn")


def _scaled(base, k, **over):
    """A body from another one: heights and limb lengths times k, then the given widths and sizes."""
    d = {key: (v * k if key in _ZKEYS else v) for key, v in base.items()}
    d.update(over)
    return d
# body sizes: pivots and lengths (m); the child rig of the kit is the reference (1.36 m)
DIMS = {
    "claude": dict(scale=1.0, hip=0.95, torso=1.0, tl=0.5, chest=0.155, head=1.53, hr=0.108, sh=0.205, shz=1.43, ua=0.29, fa=0.27,
                   th=0.45, sn=0.47, hipw=0.09),
    "sister": dict(scale=1.0, hip=0.7, torso=0.76, tl=0.38, chest=0.125, head=1.15, hr=0.122, sh=0.165, shz=1.08, ua=0.22, fa=0.2,
                   th=0.33, sn=0.36, hipw=0.07),
    "brother": dict(scale=1.0, hip=0.75, torso=0.81, tl=0.42, chest=0.135, head=1.24, hr=0.124, sh=0.18, shz=1.17, ua=0.24, fa=0.22,
                    th=0.35, sn=0.39, hipw=0.075),
}
DIMS["huan"] = _scaled(DIMS["claude"], 1.0, chest=0.168, sh=0.215, hipw=0.095)
DIMS["me"] = _scaled(DIMS["claude"], 0.99, chest=0.152)
DIMS["wife"] = _scaled(DIMS["claude"], 0.93, chest=0.138, hr=0.104, sh=0.185, hipw=0.085)
DIMS["son"] = _scaled(DIMS["sister"], 0.95, hr=0.118, chest=0.118, sh=0.155)
DIMS["daughter"] = _scaled(DIMS["sister"], 0.8, hr=0.112, chest=0.108, sh=0.138, hipw=0.06)
DIMS["teen_huan"] = _scaled(DIMS["claude"], 0.95, chest=0.148, hr=0.106, sh=0.195, hipw=0.085)
DIMS["teen_huan_work"] = DIMS["teen_huan"]
DIMS["teen_me"] =_scaled(DIMS["brother"], 1.06, hr=0.12, chest=0.135, sh=0.18)
DIMS["bully"] = _scaled(DIMS["claude"], 0.97, chest=0.165, sh=0.21, hipw=0.092)
DIMS["groom"] = DIMS["huan"]
DIMS["bride"] = DIMS["wife"]
DIMS["father"] = _scaled(DIMS["claude"], 0.97, chest=0.165, sh=0.21, hipw=0.092)
DIMS["mother"] = _scaled(DIMS["claude"], 0.9, chest=0.145, hr=0.104, sh=0.185, hipw=0.088)
DIMS["sister_adult"] = _scaled(DIMS["claude"], 0.92, chest=0.138, hr=0.103, sh=0.183, hipw=0.084)
DIMS["granny"] = _scaled(DIMS["claude"], 0.86, chest=0.145, hr=0.102, sh=0.18, hipw=0.088)
DIMS["cook"] = DIMS["father"]
DIMS["rider"] = DIMS["huan"]
DIMS["sweeper"] = DIMS["mother"]
DIMS["girl"] = _scaled(DIMS["claude"], 0.92, chest=0.135, hr=0.103, sh=0.18, hipw=0.082)


def person(coll, name):
    L, d = LOOKS[name], DIMS[name]
    R = BC.Rig(name, coll, d["head"] + d["hr"] * 1.1)
    blob = BC.blob

    def hips(m, g):
        m.cyl((0, 0, -0.04), (0, 0, 0.1), d["chest"] * 0.92, d["chest"] * 0.97, L["bottom"], segs=16)
        m.cyl((0, 0, 0.085), (0, 0, 0.115), d["chest"] * 0.99, d["chest"] * 0.99, L["accent"] if name == "claude" else L["bottom"], segs=16)
    R.part("hips", (0, 0, d["hip"]), hips)

    def torso(m, g):
        tl, c = d["tl"], d["chest"]
        m.cyl((0, 0, 0), (0, 0, tl * 0.62), c * 0.95, c * 1.04, L["top"], segs=16)
        m.cyl((0, 0, tl * 0.62), (0, 0, tl * 0.92), c * 1.04, c * 0.9, L["top"], segs=16)
        blob(m, (0, 0, tl * 0.9), c * 0.95, L["top"], g, (1.15, 0.78, 0.42), j=0)
        if name == "brother":
            for z in (0.25, 0.45, 0.65):
                m.cyl((0, 0, tl * z), (0, 0, tl * z + 0.025), c * 1.045, c * 1.04, L["accent"], segs=16)
        if name == "claude":
            # a ribbed hem and cuffs of the sweater, the shirt collar showing at the neck
            m.cyl((0, 0, -0.01), (0, 0, 0.045), c * 0.97, c * 0.96, "brick_old", segs=16)
            for s in (-1, 1):
                m.poly([(s * 0.012, 0.085, tl * 0.98), (s * 0.08, 0.06, tl * 0.99), (s * 0.06, 0.1, tl * 0.9)], L["accent"])
                m.poly([(s * 0.06, 0.1, tl * 0.9), (s * 0.08, 0.06, tl * 0.99), (s * 0.012, 0.085, tl * 0.98)], L["accent"])
        if name == "sister":
            for s in (-1, 1):
                m.poly([(s * 0.01, 0.08, tl * 0.98), (s * 0.07, 0.06, tl * 0.98), (s * 0.05, 0.095, tl * 0.88)], "ac_white")
                m.poly([(s * 0.05, 0.095, tl * 0.88), (s * 0.07, 0.06, tl * 0.98), (s * 0.01, 0.08, tl * 0.98)], "ac_white")
        m.cyl((0, 0, tl * 0.95), (0, 0, tl * 1.02), c * 0.48, c * 0.42, L["top"], segs=12)
        if L.get("pin"):
            # the small sparkle pin on the left of the chest: four points and a round centre
            cx, cy, cz = -0.065, c * 1.0 + 0.004, tl * 0.72
            for a in range(4):
                ang = a * math.pi / 2
                tip = (cx + math.cos(ang) * 0.022, cy, cz + math.sin(ang) * 0.022)
                l = (cx + math.cos(ang + 0.6) * 0.007, cy, cz + math.sin(ang + 0.6) * 0.007)
                r = (cx + math.cos(ang - 0.6) * 0.007, cy, cz + math.sin(ang - 0.6) * 0.007)
                m.poly([l, tip, r], "trim_gold")
                m.poly([r, tip, l], "trim_gold")
            blob(m, (cx, cy, cz), 0.007, "trim_gold", g, sub=1, j=0)
    R.part("torso", (0, 0, d["torso"]), torso, "hips")

    def adult_head(m, g):
        """A grown-up face (Claude's, and the adults of Chapter 02): an oval head with a jaw, almond eyes (behind round
        glasses for Claude and 欢哥), brows, a nose, a gentle smile."""
        hr = d["hr"]
        glasses = L.get("glasses", name == "claude")
        m.cyl((0, 0, -0.02), (0, 0, hr * 0.7), hr * 0.36, hr * 0.38, "skin", segs=12)              # neck
        blob(m, (0, -0.005, hr * 1.3), hr, "skin", g, (0.9, 0.96, 1.12), sub=3, j=0)               # skull
        blob(m, (0, hr * 0.3, hr * 0.85), hr * 0.72, "skin", g, (0.95, 0.88, 0.85), sub=3, j=0)     # cheeks and jaw
        blob(m, (0, hr * 0.62, hr * 0.5), hr * 0.3, "skin", g, (1.1, 0.9, 0.8), sub=2, j=0)        # chin
        for s in (-1, 1):
            blob(m, (s * hr * 0.92, -hr * 0.02, hr * 1.2), hr * 0.2, "skin", g, (0.45, 0.8, 1.2), sub=2, j=0)   # ears
            ex, ey, ez = s * hr * 0.36, hr * 0.84, hr * 1.22
            blob(m, (ex, ey, ez), hr * 0.12, "ac_white", g, (1.3, 0.5, 0.75), sub=2, j=0)        # eye white
            blob(m, (ex, ey + 0.004, ez), hr * 0.075, "eye", g, (1, 0.6, 1.05), sub=2, j=0)       # iris
            blob(m, (ex + 0.004, ey + 0.01, ez + 0.004), hr * 0.022, "ac_white", g, sub=1, j=0)   # glint
            blob(m, (ex, ey + 0.002, ez + hr * 0.08), hr * 0.12, "hair", g, (1.45, 0.5, 0.25), sub=1, j=0)  # lash line
            blob(m, (s * hr * 0.4, hr * 0.84, hr * 1.47), hr * 0.13, "hair", g, (1.75, 0.5, 0.35), sub=1, j=0)  # brow
            blob(m, (s * hr * 0.55, hr * 0.7, hr * 0.98), hr * 0.17, "cheek", g, (1, 0.4, 0.65), sub=1, j=0)
            if not glasses:
                continue
            # glasses: round (a ring of short rods) or rectangular frames in front of each eye, temples back to the ears
            cx, cy, cz, rr = ex, hr * 0.98, ez, hr * 0.24
            if glasses == "rect":
                gw, gh = hr * 0.27, hr * 0.17
                c4 = [(cx - gw, cz - gh), (cx + gw, cz - gh), (cx + gw, cz + gh), (cx - gw, cz + gh)]
                for k in range(4):
                    (x0, z0), (x1, z1) = c4[k], c4[(k + 1) % 4]
                    m.cyl((x0, cy, z0), (x1, cy, z1), 0.0048, 0.0048, "frame_dark", segs=4)
                rr = gw
            else:
                n = 14
                for k in range(n):
                    a0, a1 = k / n * math.tau, (k + 1) / n * math.tau
                    m.cyl((cx + math.cos(a0) * rr, cy, cz + math.sin(a0) * rr), (cx + math.cos(a1) * rr, cy, cz + math.sin(a1) * rr), 0.0045, 0.0045, "steel_dark", segs=4)
            m.cyl((cx + s * rr, cy, cz), (s * hr * 0.95, 0, hr * 1.25), 0.004, 0.004, "steel_dark", segs=4)
        if glasses:
            m.cyl((-hr * 0.12, hr * 0.98, hr * 1.24), (hr * 0.12, hr * 0.98, hr * 1.24), 0.004, 0.004, "steel_dark", segs=4)  # bridge
        m.cyl((0, hr * 0.92, hr * 1.18), (0, hr * 1.06, hr * 0.98), hr * 0.08, hr * 0.13, "skin", segs=8)   # nose
        blob(m, (0, hr * 1.04, hr * 0.97), hr * 0.1, "skin", g, (1.15, 0.9, 0.8), sub=2, j=0)
        blob(m, (0, hr * 0.94, hr * 0.72), hr * 0.07, "brick_old", g, (2.3, 0.45, 0.35), sub=1, j=0)  # a gentle smile
        for s in (-1, 1):
            blob(m, (s * hr * 0.17, hr * 0.9, hr * 0.76), hr * 0.045, "brick_old", g, (1.5, 0.45, 0.45), sub=1, j=0)
        st = L["style"]
        if st == "crew":
            # a close crop, a little flat on top, the hairline high at the temples
            blob(m, (0, -hr * 0.3, hr * 1.62), hr * 1.0, L["hair"], g, (1.0, 1.0, 0.9), sub=3, j=0.006)
            blob(m, (0, hr * 0.22, hr * 2.05), hr * 0.82, L["hair"], g, (1.22, 1.0, 0.52), sub=2, j=0.008)
            blob(m, (0, -hr * 0.62, hr * 1.12), hr * 0.5, L["hair"], g, (1.5, 0.6, 0.8), sub=2, j=0.006)
            return
        if st == "ponytail":
            # hair drawn back from a middle part into a low ponytail, soft locks by the cheeks
            blob(m, (0, -hr * 0.14, hr * 1.62), hr * 1.06, L["hair"], g, (1.0, 1.0, 0.92), sub=3, j=0.008)
            for s in (-1, 1):
                blob(m, (s * hr * 0.42, hr * 0.5, hr * 1.92), hr * 0.5, L["hair"], g, (1.2, 0.8, 0.4), sub=2, j=0.01)
                blob(m, (s * hr * 0.88, hr * 0.15, hr * 0.95), hr * 0.3, L["hair"], g, (0.4, 0.65, 2.4), sub=2, j=0.01)
                blob(m, (s * hr * 0.75, -hr * 0.25, hr * 0.35), hr * 0.3, L["hair"], g, (0.5, 0.8, 1.6), sub=2, j=0.01)
            m.cyl((0, -hr * 0.95, hr * 1.2), (0, -hr * 1.15, hr * 0.2), hr * 0.3, hr * 0.12, L["hair"], segs=10)
            m.cyl((0, -hr * 0.92, hr * 1.28), (0, -hr * 0.98, hr * 1.12), hr * 0.18, hr * 0.18, "cloth_cream", segs=10)
            return
        # hair: soft and full, parted on one side, short at the back
        blob(m, (0, -hr * 0.16, hr * 1.66), hr * 1.05, L["hair"], g, (1.0, 1.0, 0.9), sub=3, j=0.012)
        blob(m, (-hr * 0.3, hr * 0.42, hr * 2.0), hr * 0.62, L["hair"], g, (1.45, 0.85, 0.45), sub=2, j=0.015)
        blob(m, (hr * 0.45, hr * 0.35, hr * 1.95), hr * 0.45, L["hair"], g, (1.1, 0.9, 0.45), sub=2, j=0.015)
        for s in (-1, 1):
            blob(m, (s * hr * 0.86, hr * 0.15, hr * 1.42), hr * 0.22, L["hair"], g, (0.5, 0.8, 1.3), sub=1, j=0.01)  # sideburns
        blob(m, (0, -hr * 0.75, hr * 1.1), hr * 0.5, L["hair"], g, (1.5, 0.6, 0.9), sub=2, j=0.01)  # nape

    def head(m, g):
        hr = d["hr"]
        m.cyl((0, 0, -0.02), (0, 0, hr * 0.6), hr * 0.32, hr * 0.34, "skin", segs=10)
        blob(m, (0, 0.005, hr * 1.22), hr, "skin", g, (1, 0.96, 1.08 if name == "claude" else 1.04), sub=3, j=0)
        blob(m, (0, hr * 0.42, hr * 0.78), hr * 0.62, "skin", g, (1.02, 0.8, 0.75), sub=2, j=0)
        for s in (-1, 1):
            blob(m, (s * hr * 0.98, 0, hr * 1.15), hr * 0.2, "skin", g, (0.45, 0.8, 1.15), sub=2, j=0)
            blob(m, (s * hr * 0.36, hr * 0.92, hr * 1.2), hr * 0.14, "eye", g, (1, 0.55, 1.25), sub=2, j=0)
            blob(m, (s * hr * 0.36 + 0.005, hr * 1.02, hr * 1.25), hr * 0.045, "ac_white", g, sub=1, j=0)
            blob(m, (s * hr * 0.38, hr * 0.93, hr * 1.48), hr * 0.15, L["hair"], g, (1.5, 0.45, 0.3), sub=1, j=0)
            blob(m, (s * hr * 0.58, hr * 0.8, hr * 0.92), hr * 0.18, "cheek", g, (1, 0.45, 0.7), sub=1, j=0)
        blob(m, (0, hr * 1.05, hr * 1.02), hr * 0.1, "skin", g, (1, 1.1, 0.9), sub=1, j=0)
        for s in (-1, 1):
            blob(m, (s * hr * 0.09, hr * 0.99, hr * 0.74), hr * 0.06, "tongue", g, (1.4, 0.5, 0.6), sub=1, j=0)
        blob(m, (0, hr * 1.0, hr * 0.7), hr * 0.065, "tongue", g, (1.5, 0.5, 0.6), sub=1, j=0)
        # hair
        st = L["style"]
        blob(m, (0, -hr * 0.22, hr * 1.55), hr * 1.06, L["hair"], g, (1.04, 1.0, 0.82 if st == "adult" else 0.92), sub=3, j=0.015)
        blob(m, (0, hr * 0.45, hr * 1.85), hr * 0.68, L["hair"], g, (1.3, 0.75, 0.42), sub=2, j=0.02)
        if st == "adult":
            # tidy short hair with a soft side part
            blob(m, (-hr * 0.35, hr * 0.3, hr * 2.0), hr * 0.45, L["hair"], g, (1.4, 1.1, 0.4), sub=2, j=0.01)
        if st in ("short", "adult"):
            for k in range(7):
                a = k / 7 * 6.283
                blob(m, (math.cos(a) * hr * 0.85, -hr * 0.1 + math.sin(a) * hr * 0.75, hr * 1.85), hr * 0.3, L["hair"], g, (1, 1, 0.6), sub=1, j=0.03)
        if st == "pigtails":
            for s in (-1, 1):  # two short pigtails high at the sides with red ties, a straight fringe
                m.cyl((s * hr * 0.9, -hr * 0.3, hr * 1.55), (s * hr * 1.35, -hr * 0.45, hr * 0.95), hr * 0.26, hr * 0.12, L["hair"], segs=10)
                m.cyl((s * hr * 0.88, -hr * 0.28, hr * 1.6), (s * hr * 1.0, -hr * 0.32, hr * 1.45), hr * 0.17, hr * 0.17, "plastic_red", segs=10)
            blob(m, (0, hr * 0.6, hr * 1.75), hr * 0.5, L["hair"], g, (1.6, 0.6, 0.5), sub=2, j=0.01)
        if st == "ponytail":
            m.cyl((0, -hr * 0.95, hr * 1.55), (0, -hr * 1.35, hr * 0.6), hr * 0.32, hr * 0.12, L["hair"], segs=10)
            m.cyl((0, -hr * 0.92, hr * 1.62), (0, -hr * 1.0, hr * 1.5), hr * 0.2, hr * 0.2, "plastic_red", segs=10)
            for s in (-1, 1):  # long side locks down past the ears, framing the face
                blob(m, (s * hr * 0.88, hr * 0.12, hr * 1.05), hr * 0.36, L["hair"], g, (0.45, 0.75, 2.0), sub=2, j=0.02)
                blob(m, (s * hr * 0.8, -hr * 0.2, hr * 0.55), hr * 0.3, L["hair"], g, (0.5, 0.8, 1.5), sub=1, j=0.02)
            blob(m, (0, hr * 0.6, hr * 1.75), hr * 0.5, L["hair"], g, (1.6, 0.6, 0.5), sub=2, j=0.01)  # a full fringe
    R.part("head", (0, 0, d["head"] - d["hr"] * 0.2), adult_head if name == "claude" or L.get("face") == "adult" else head, "torso")

    for s, side in ((-1, "L"), (1, "R")):
        def upper(m, g, s=s):
            blob(m, (0, 0, -0.01), d["chest"] * 0.38, L["top"], g, (1, 1, 1.1), sub=2, j=0)
            m.cyl((0, 0, 0), (0, 0, -d["ua"]), d["chest"] * 0.36, d["chest"] * 0.32, L["top"], segs=12)
        R.part(f"arm {side}", (s * d["sh"], 0, d["shz"]), upper, "torso")

        def fore(m, g, s=s):
            sleeve = L.get("sleeve", name == "claude")  # long sleeves for Claude, short for the children
            m.cyl((0, 0, 0), (0, 0, -d["fa"]), d["chest"] * 0.3, d["chest"] * 0.25, L["top"] if sleeve else "skin", segs=10)
            if sleeve:
                m.cyl((0, 0, -d["fa"] * 0.88), (0, 0, -d["fa"]), d["chest"] * 0.27, d["chest"] * 0.26, L.get("cuff", "brick_old"), segs=10)
            blob(m, (0, 0.006, -d["fa"] - 0.035), d["chest"] * 0.26, "skin", g, (0.75, 0.85, 1.15), sub=2, j=0)
            blob(m, (-s * 0.018, 0.026, -d["fa"] - 0.02), d["chest"] * 0.1, "skin", g, (1, 1, 1.4), sub=1, j=0)
        R.part(f"forearm {side}", (s * d["sh"], 0, d["shz"] - d["ua"]), fore, f"arm {side}")

        def thigh(m, g):
            m.cyl((0, 0, 0.02), (0, 0, -d["th"]), d["chest"] * 0.48, d["chest"] * 0.4, L["bottom"], segs=12)
        R.part(f"leg {side}", (s * d["hipw"], 0, d["hip"] - 0.02), thigh, "hips")

        def shin(m, g):
            sn = d["sn"]
            m.cyl((0, 0, 0), (0, 0, -sn + 0.07), d["chest"] * 0.4, d["chest"] * 0.34, L["bottom"], segs=12)
            fl = 0.24 if name == "claude" or L.get("face") == "adult" else 0.19
            m.box((0, fl * 0.2, -sn + 0.035), (d["chest"] * 0.68, fl, 0.07), L["shoe"])
            blob(m, (0, fl * 0.62, -sn + 0.03), d["chest"] * 0.34, L["shoe"], g, (1, 1.05, 0.7), sub=2, j=0)
            m.box((0, fl * 0.2, -sn + 0.004), (d["chest"] * 0.72, fl * 1.08, 0.022), L["sole"])
        R.part(f"knee {side}", (s * d["hipw"], 0, d["hip"] - 0.02 - d["th"]), shin, f"leg {side}")
    return R


# ---------------------------------------------------------------- the kit's boy and dog

def append_rigs(names=("child", "dog")):
    """Append RIG objects (with their parts) from the kit's creatures.blend."""
    path = os.path.join(REBUILD, "kit", "creatures.blend")
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if any(n == f"RIG {r}" or n.startswith(f"{r}:") for r in names)]
    c = bpy.data.collections.get("film rigs") or bpy.data.collections.new("film rigs")
    if c.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(c)
    out = {}
    for o in dst.objects:
        c.objects.link(o)
        if o.name.startswith("RIG "):
            out[o.name[4:]] = o
    return {k: wrap(v) for k, v in out.items()}


class Posed:
    """A rig root with its parts by name and their rest transforms."""
    def __init__(self, root):
        self.root = root
        self.parts, self.rest = {}, {}
        for o in root.children_recursive:
            n = o.name.split(".")[0]
            if ":" in n:
                k = n.split(":", 1)[1]
                # matrix = Rx·Rz·Ry: a limb first swings sideways (Y, +Y moves the hand towards -X), then twists (Z),
                # then swings forward (+X); rigs face +Y
                o.rotation_mode = "YZX"
                self.parts[k] = o
                self.rest[k] = (o.location.copy(), o.rotation_euler.copy())

    def reset(self):
        for k, o in self.parts.items():
            o.location = self.rest[k][0].copy()
            o.rotation_euler = self.rest[k][1].copy()
            o.scale = (1, 1, 1)

    def key(self, frame):
        self.root.keyframe_insert("location", frame=frame)
        self.root.keyframe_insert("rotation_euler", frame=frame)
        for o in self.parts.values():
            o.keyframe_insert("rotation_euler", frame=frame)
            o.keyframe_insert("location", frame=frame)
            o.keyframe_insert("scale", frame=frame)


def wrap(root):
    return Posed(root)


def rig_object(R):
    return Posed(R.root)


# ---------------------------------------------------------------- poses (+X rotation swings a limb forward; rigs face +Y)

def biped(p, t, speed, phase, arms=True):
    p.reset()
    P = p.parts
    s = max(0.0, min(1.5, speed / 2.2))
    a = math.sin(phase) * 0.55 * s
    P["leg L"].rotation_euler.x += a
    P["leg R"].rotation_euler.x -= a
    P["knee L"].rotation_euler.x -= max(0, math.sin(phase - 1.2)) * 0.9 * s
    P["knee R"].rotation_euler.x -= max(0, math.sin(phase - 1.2 + math.pi)) * 0.9 * s
    if arms:
        P["arm L"].rotation_euler.x -= a * 0.8
        P["arm R"].rotation_euler.x += a * 0.8
        if "forearm L" in P:
            P["forearm L"].rotation_euler.x += 0.3 * s + max(0, -a) * 0.5
            P["forearm R"].rotation_euler.x += 0.3 * s + max(0, a) * 0.5
    P["hips"].location.z += abs(math.sin(phase)) * 0.035 * s
    P["torso"].rotation_euler.z += math.sin(phase) * 0.06 * s
    P["torso"].rotation_euler.x -= 0.12 * min(1, s)  # a running lean
    P["head"].rotation_euler.x += math.sin(t * 0.7) * 0.03


def quad(p, t, speed, phase, sit=0.0, wag=0.6):
    p.reset()
    P = p.parts
    s = max(0.0, min(1.4, speed / 2.5))
    a = math.sin(phase) * 0.6 * s
    P["leg FL"].rotation_euler.x += a
    P["leg BR"].rotation_euler.x += a
    P["leg FR"].rotation_euler.x -= a
    P["leg BL"].rotation_euler.x -= a
    P["tail"].rotation_euler.z += math.sin(t * (6 + 10 * wag)) * (0.15 + 0.45 * wag)
    P["head"].rotation_euler.x += math.sin(phase * 2) * 0.05 * s
    P["body"].location.z += abs(math.sin(phase)) * 0.025 * s
    if sit > 0:
        P["body"].rotation_euler.x += 0.45 * sit
        P["body"].location.z -= 0.07 * sit
        P["leg BL"].rotation_euler.x -= 1.25 * sit
        P["leg BR"].rotation_euler.x -= 1.25 * sit
        P["leg FL"].rotation_euler.x -= 0.45 * sit
        P["leg FR"].rotation_euler.x -= 0.45 * sit


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def look_at(obj, target, up="Y"):
    d = Vector(target) - obj.location
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = d.to_track_quat("-Z", up)


def camera(name, lens=35):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.clip_start = 0.02
    cd.clip_end = 9000
    o = bpy.data.objects.new(name, cd)
    bpy.context.scene.collection.objects.link(o)
    return o


def key_camera(cam, frame, loc, target, lens=None):
    cam.location = loc
    look_at(cam, target)
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_quaternion", frame=frame)
    if lens:
        cam.data.lens = lens
        cam.data.keyframe_insert("lens", frame=frame)


# ---------------------------------------------------------------- Claude: the little block creature (the Claude Code mascot)

CLAUDE_SALMON = (0.80, 0.40, 0.28)


def creature_material():
    """Salmon toon with faint pixel-grid lines, as the mascot is drawn."""
    m = bpy.data.materials.get("claude creature")
    if m:
        return m
    m = bpy.data.materials.new("claude creature")
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    g = nt.nodes.new("ShaderNodeGroup")
    g.node_tree = SL.toon_group()
    g.inputs["Shadow Tint"].default_value = SL.SHADOW_TINT
    g.inputs["Variation"].default_value = 0.15
    tc = nt.nodes.new("ShaderNodeTexCoord")
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.inputs["Scale"].default_value = 9.0
    br.inputs["Mortar Size"].default_value = 0.01
    br.inputs["Brick Width"].default_value = 0.5
    br.inputs["Row Height"].default_value = 0.5
    br.inputs["Color1"].default_value = (*CLAUDE_SALMON, 1)
    br.inputs["Color2"].default_value = (*CLAUDE_SALMON, 1)
    br.inputs["Mortar"].default_value = (0.9, 0.52, 0.4, 1)
    # square cells on every face: (x, z) on the front and back, (y, z) on the sides, (x, y) on top and bottom
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nrm = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    nt.links.new(tc.outputs["Normal"], nrm.inputs[0])

    def node_math(op, a, b=None):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    side = node_math("GREATER_THAN", node_math("ABSOLUTE", nrm.outputs["X"]), 0.5)
    top = node_math("GREATER_THAN", node_math("ABSOLUTE", nrm.outputs["Z"]), 0.5)
    u = nt.nodes.new("ShaderNodeMix")
    u.data_type = "FLOAT"
    nt.links.new(side, u.inputs["Factor"])
    nt.links.new(sep.outputs["X"], u.inputs["A"])
    nt.links.new(sep.outputs["Y"], u.inputs["B"])
    v = nt.nodes.new("ShaderNodeMix")
    v.data_type = "FLOAT"
    nt.links.new(top, v.inputs["Factor"])
    nt.links.new(sep.outputs["Z"], v.inputs["A"])
    nt.links.new(sep.outputs["Y"], v.inputs["B"])
    cmb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(u.outputs["Result"], cmb.inputs["X"])
    nt.links.new(v.outputs["Result"], cmb.inputs["Y"])
    nt.links.new(cmb.outputs[0], br.inputs["Vector"])
    nt.links.new(br.outputs["Color"], g.inputs["Base"])
    nt.links.new(g.outputs[0], out.inputs["Surface"])
    return m


def claude_creature(coll, size=1.0):
    """A rig root 'RIG claude' with parts claude:body, :eye L/R, :nub L/R, :leg FL/FR/BL/BR (legs pivot at the top).
    size 1.0: body 0.5 wide, 0.34 deep, 0.36 tall on legs 0.14 long (0.5 m tall)."""
    root = bpy.data.objects.new("RIG claude", None)
    coll.objects.link(root)
    mat = creature_material()
    eye_m = SL.toon("claude eye", (0.05, 0.04, 0.04), var=0.0)

    def part(name, parent, loc, dims, material, bevel=0.02):
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.name = f"claude:{name}"
        o.scale = dims
        bpy.ops.object.transform_apply(scale=True)
        if bevel:
            md = o.modifiers.new("bevel", "BEVEL")
            md.width = bevel
            md.segments = 2
        o.data.materials.append(material)
        for c in o.users_collection:
            c.objects.unlink(o)
        coll.objects.link(o)
        o.parent = parent
        o.location = loc
        return o

    s = size
    W, D, H, LEG = 0.5 * s, 0.34 * s, 0.36 * s, 0.14 * s
    body = part("body", root, (0, 0, LEG + H / 2), (W, D, H), mat, 0.025 * s)
    for sd, side in ((-1, "L"), (1, "R")):
        part(f"eye {side}", body, (sd * W * 0.2, D / 2 + 0.004 * s, H * 0.08), (0.045 * s, 0.012 * s, 0.13 * s), eye_m, 0.006 * s)
        part(f"nub {side}", body, (sd * (W / 2 + 0.035 * s), 0, -H * 0.05), (0.07 * s, 0.09 * s, 0.07 * s), mat, 0.012 * s)
    for name, x, y in (("FL", -0.17, 0.09), ("FR", 0.17, 0.09), ("BL", -0.17, -0.09), ("BR", 0.17, -0.09)):
        leg = part(f"leg {name}", body, (x * s, y * s, -H / 2), (0.06 * s, 0.06 * s, LEG), mat, 0.008 * s)
        # pivot at the top of the leg: shift the mesh down by half its length
        for v in leg.data.vertices:
            v.co.z -= LEG / 2
    return Posed(root)


def creature(p, t, speed, phase, blink=0.0, lean=0.0, hop=0.0):
    """Toddling gait: legs swing in pairs, the body bobs and rocks; blink 0..1 squashes the eyes."""
    p.reset()
    P = p.parts
    s = max(0.0, min(1.5, speed / 1.2))
    a = math.sin(phase) * 0.6 * s
    P["leg FL"].rotation_euler.x += a
    P["leg BR"].rotation_euler.x += a
    P["leg FR"].rotation_euler.x -= a
    P["leg BL"].rotation_euler.x -= a
    P["body"].location.z += abs(math.sin(phase)) * 0.03 * s + hop
    P["body"].rotation_euler.y += math.sin(phase) * 0.05 * s
    P["body"].rotation_euler.x -= lean
    for side in ("L", "R"):
        P[f"eye {side}"].scale.z = max(0.08, 1 - blink)
        P[f"nub {side}"].rotation_euler.x += math.sin(phase + (0 if side == "L" else math.pi)) * 0.3 * s


def yaw_to(dx, dy):
    """the Z rotation that turns a rig (facing +Y) towards (dx, dy)"""
    return math.atan2(-dx, dy)
