"""SmallVillage kit batch 4: courtyard and farm props, and vehicles.

Everyday objects from the house photographs and videos: plastic stools and basins, the twin-tub washing
machine, laundry, umbrellas, potted plants, chilli strings, drying corn, bean-stalk and straw stacks,
brooms, the electric tricycle with its green canopy and the green e-scooter in the alley. Farm vehicles
(walking tractor, small tractor, combine harvester) are generic regional types, not specific models.

Vehicles tag their wheel vertices in a 'wheels' vertex group and store wheel centres/radii in
`sv_wheels` ("x,y,z,r;...") so the web build can split and spin them.
"""
import math
import random

from mathutils import Vector

from kit_buildings import MeshWriter


def _meta(family, lod, kind="prop", extra=None):
    d = {"sv_kind": kind, "sv_family": family, "sv_state": "standing", "sv_lod": lod}
    d.update(extra or {})
    return d


def _ring_y(m, center, r_out, width, slot, segs=12):
    """Cylinder whose axis is X (wheel / roller) centred at center."""
    c = Vector(center)
    return m.cyl(c - Vector((width / 2, 0, 0)), c + Vector((width / 2, 0, 0)), r_out, r_out, slot, segs=segs)


def wheel(m, center, r, width, lod, hub=True):
    """A tyre with a rounded profile (tread and two shoulders), a chrome rim and a hub cap with bolts."""
    segs = {0: 18, 1: 8}.get(lod, 6)
    vs = m.tag(_ring_y(m, center, r, width * 0.8, "tyre", segs=segs), "wheels")
    if lod == 0:
        c = Vector(center)
        for s_ in (-1, 1):  # shoulders: the tyre rounds off towards the rim
            m.tag(m.cyl(c + Vector((s_ * width * 0.38, 0, 0)), c + Vector((s_ * width * 0.5, 0, 0)), r * 0.96, r * 0.86, "tyre", segs=segs), "wheels")
        if hub:
            m.tag(_ring_y(m, center, r * 0.62, width + 0.012, "rail_steel", segs=14), "wheels")  # rim
            m.tag(_ring_y(m, center, r * 0.34, width + 0.03, "hub", segs=10), "wheels")        # hub cap
            for k in range(5):
                a = k / 5 * math.tau
                p = c + Vector((0, math.cos(a) * r * 0.2, math.sin(a) * r * 0.2))
                for s_ in (-1, 1):
                    m.tag(m.cyl(p + Vector((s_ * (width / 2 + 0.012), 0, 0)), p + Vector((s_ * (width / 2 + 0.03), 0, 0)), 0.012, 0.012, "steel_dark", segs=4), "wheels")
    return vs


# ---------------------------------------------------------------- courtyard props


def stool(coll, slot="plastic_red", kid_chair=False):
    m = MeshWriter(0)
    s = 0.3 if not kid_chair else 0.28
    h = 0.27 if not kid_chair else 0.24
    m.box((0, 0, h), (s, s, 0.04), slot)
    for x in (-s * 0.4, s * 0.4):
        for y in (-s * 0.4, s * 0.4):
            m.cyl((x, y, 0), (x * 0.9, y * 0.9, h), 0.022, 0.02, slot, segs=5)
    if kid_chair:
        m.box((0, s * 0.45, h + 0.17), (s, 0.03, 0.3), slot)
        for x in (-s * 0.4, s * 0.4):
            m.box((x, s * 0.45, h + 0.1), (0.03, 0.03, 0.2), slot)
    nm = "kid chair" if kid_chair else "stool"
    return m.finish(f"KIT {nm} {slot.split('_')[-1]}", coll, _meta(nm, 0))


def basin(coll, slot="plastic_red", r=0.28, h=0.14):
    m = MeshWriter(0)
    m.cyl((0, 0, 0), (0, 0, h), r * 0.75, r, slot, segs=16)
    m.cyl((0, 0, h - 0.01), (0, 0, h + 0.015), r + 0.02, r + 0.02, slot, segs=16)
    m.cyl((0, 0, h - 0.02), (0, 0, h + 0.001), r - 0.02, r - 0.02, "water_light", segs=12)  # a little water
    return m.finish(f"KIT basin {slot.split('_')[-1]}", coll, _meta("basin", 0, extra={"sv_variant": slot}))


def bucket(coll, slot="plastic_red"):
    m = MeshWriter(0)
    m.cyl((0, 0, 0), (0, 0, 0.32), 0.12, 0.16, slot, segs=14)
    for k in range(6):
        a0, a1 = math.pi * k / 6, math.pi * (k + 1) / 6
        m.cyl((math.cos(a0) * 0.15, 0, 0.32 + math.sin(a0) * 0.12), (math.cos(a1) * 0.15, 0, 0.32 + math.sin(a1) * 0.12), 0.006, 0.006, "steel_dark", segs=3)
    return m.finish(f"KIT bucket {slot.split('_')[-1]}", coll, _meta("bucket", 0))


def washing_machine(coll):
    """Twin-tub washing machine standing under the eaves (courtyard photos)."""
    m = MeshWriter(0)
    m.box((0, 0, 0.42), (0.78, 0.46, 0.84), "ac_white")
    m.box((0, 0, 0.86), (0.8, 0.48, 0.04), "glass_light")
    m.box((0, -0.18, 0.78), (0.76, 0.12, 0.12), "ac_white")
    for x in (-0.25, 0.0, 0.25):
        m.cyl((x, -0.245, 0.78), (x, -0.255, 0.78), 0.035, 0.035, "plastic_blue", segs=8)
    m.box((0, -0.235, 0.05), (0.7, 0.02, 0.08), "frame_dark")
    return m.finish("KIT washing machine", coll, _meta("washing machine", 0))


def laundry_line(coll):
    """Two steel poles, a line, a floral sheet, shirt and towel (courtyard video)."""
    m = MeshWriter(0)
    for x in (-1.8, 1.8):
        m.cyl((x, 0, 0), (x, 0, 1.95), 0.025, 0.02, "rail_steel", segs=6)
    m.cyl((-1.8, 0, 1.9), (1.8, 0, 1.9), 0.006, 0.006, "steel_dark", segs=3)
    # floral sheet as two layers so the pattern stripes read: cream with pink bands
    m.box((-0.45, 0, 1.3), (1.7, 0.015, 1.15), "cloth_cream")
    for k in range(4):
        m.box((-0.45, -0.012, 0.85 + k * 0.28), (1.7, 0.012, 0.06), "flower_pink")
    m.box((0.85, 0, 1.55), (0.5, 0.015, 0.65), "cloth_blue")  # shirt body
    m.box((0.85, 0, 1.78), (0.85, 0.015, 0.18), "cloth_blue")  # sleeves
    m.box((1.4, 0, 1.6), (0.32, 0.015, 0.55), "plastic_red")  # towel
    return m.finish("KIT laundry line", coll, _meta("laundry line", 0))


def umbrella(coll, open_=True, slot_a="umbrella_navy", slot_b="cloth_check"):
    """Folding umbrella: open canopy with alternating panels, or closed."""
    m = MeshWriter(0)
    if not open_:
        m.cyl((0, 0, 0), (0, 0, 0.85), 0.006, 0.006, "steel_dark", segs=4)
        m.cyl((0, 0, 0.12), (0, 0, 0.75), 0.05, 0.015, slot_a, segs=8)
        return m.finish("KIT umbrella closed", coll, _meta("umbrella", 0, extra={"sv_state": "closed"}))
    r, h = 0.55, 0.32
    ribs = 8
    m.cyl((0, 0, 0), (0, 0, 0.9), 0.008, 0.008, "steel_dark", segs=4)
    for k in range(ribs):
        a0, a1 = 2 * math.pi * k / ribs, 2 * math.pi * (k + 1) / ribs
        tip = (0, 0, 0.9)
        p0 = (math.cos(a0) * r, math.sin(a0) * r, 0.9 - h)
        p1 = (math.cos(a1) * r, math.sin(a1) * r, 0.9 - h)
        mid0 = (math.cos(a0) * r * 0.6, math.sin(a0) * r * 0.6, 0.9 - h * 0.25)
        mid1 = (math.cos(a1) * r * 0.6, math.sin(a1) * r * 0.6, 0.9 - h * 0.25)
        slot = slot_a if k % 2 == 0 else slot_b
        m.poly([tip, mid0, mid1], slot)
        m.poly([mid0, p0, p1, mid1], slot)
    return m.finish("KIT umbrella open", coll, _meta("umbrella", 0, extra={"sv_state": "open"}))


def potted_plant(coll, variant=0):
    rng = random.Random(40 + variant)
    m = MeshWriter(0)
    m.cyl((0, 0, 0), (0, 0, 0.3), 0.14, 0.19, "pot_clay", segs=12)
    m.cyl((0, 0, 0.28), (0, 0, 0.33), 0.2, 0.2, "pot_clay", segs=12)
    for k in range(7 if variant == 0 else 5):
        m.blob((rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12), 0.42 + rng.uniform(0, 0.25)), rng.uniform(0.1, 0.17),
               "hedge_l" if k % 2 else "hedge_d", rng, sub=1, jitter=0.2)
    if variant == 1:
        for k in range(6):
            m.blob((rng.uniform(-0.13, 0.13), rng.uniform(-0.13, 0.13), 0.62 + rng.uniform(0, 0.1)), 0.035, "plastic_red", rng, sub=1, jitter=0.1)
    return m.finish(f"KIT potted plant {variant}", coll, _meta("potted plant", 0, extra={"sv_variant": variant}))


def chilli_string(coll):
    rng = random.Random(77)
    m = MeshWriter(0)
    m.cyl((0, 0, 0), (0, 0, 1.1), 0.004, 0.004, "straw_d", segs=3)
    for j in range(22):
        z = 1.05 - j * 0.045
        a = rng.uniform(0, 6.28)
        m.blob((math.cos(a) * 0.04, math.sin(a) * 0.04, z), 0.035, "plastic_red", rng, sub=1, squash=(0.7, 0.7, 1.7), jitter=0.1)
    return m.finish("KIT chilli string", coll, _meta("chilli string", 0, extra={"sv_months": "9,10,11,12,1,2"}))


def corn_drying(coll, w=2.4, d=1.6):
    """Shelled corn spread to dry on a mat, with a small heap (corridor and yard, Sep-Oct)."""
    rng = random.Random(91)
    m = MeshWriter(0)
    m.box((0, 0, 0.005), (w + 0.2, d + 0.2, 0.01), "cloth_blue")
    m.box((0, 0, 0.02), (w, d, 0.02), "cob")
    for k in range(18):
        m.blob((rng.uniform(-w / 2 + 0.15, w / 2 - 0.15), rng.uniform(-d / 2 + 0.15, d / 2 - 0.15), 0.03), rng.uniform(0.06, 0.12),
               "cob" if k % 3 else "combine_yellow", rng, sub=1, squash=(1, 1, 0.3), jitter=0.2)
    m.blob((w * 0.32, 0, 0.0), 0.32, "cob", rng, sub=2, squash=(1.3, 1, 0.5), jitter=0.08)
    return m.finish("KIT corn drying", coll, _meta("corn drying", 0, extra={"sv_months": "9,10"}))


def corn_cob_pile(coll):
    rng = random.Random(92)
    m = MeshWriter(0)
    for k in range(26):
        layer = k // 10
        a = rng.uniform(0, 6.28)
        r = rng.uniform(0, 0.45 - layer * 0.14)
        c = Vector((math.cos(a) * r, math.sin(a) * r, 0.05 + layer * 0.08))
        d = Vector((math.cos(a + 1.5), math.sin(a + 1.5), 0)) * 0.09
        m.cyl(c - d, c + d, 0.035, 0.03, "cob", segs=6)
    return m.finish("KIT corn cob pile", coll, _meta("corn cob pile", 0, extra={"sv_months": "9,10,11"}))


def broom(coll):
    """Bamboo yard broom leaning, as in the courtyard photos."""
    rng = random.Random(5)
    m = MeshWriter(0)
    m.cyl((0, 0, 0.35), (0.15, 0, 1.45), 0.015, 0.012, "bamboo", segs=5)
    for k in range(12):
        a = rng.uniform(-0.6, 0.6)
        m.cyl((0.0, 0, 0.42), (math.sin(a) * 0.3, rng.uniform(-0.08, 0.08), 0.02), 0.012, 0.004, "straw_d", segs=3)
    return m.finish("KIT bamboo broom", coll, _meta("broom", 0))


def drying_rack(coll):
    """X-stand clothes rack (courtyard video)."""
    m = MeshWriter(0)
    for s in (-1, 1):
        m.cyl((-0.5, s * 0.35, 0), (0.5, -s * 0.35, 1.6), 0.015, 0.015, "rail_steel", segs=5)
        m.cyl((0.5, s * 0.35, 0), (-0.5, -s * 0.35, 1.6), 0.015, 0.015, "rail_steel", segs=5)
    m.cyl((0, -0.55, 1.6), (0, 0.55, 1.6), 0.012, 0.012, "rail_steel", segs=5)
    m.box((0, 0.2, 1.3), (0.02, 0.4, 0.6), "cloth_blue")
    return m.finish("KIT drying rack", coll, _meta("drying rack", 0))


def low_table(coll):
    m = MeshWriter(0)
    m.box((0, 0, 0.42), (0.9, 0.6, 0.04), "plastic_red")
    for x in (-0.4, 0.4):
        for y in (-0.25, 0.25):
            m.box((x, y, 0.2), (0.04, 0.04, 0.4), "wood_d")
    return m.finish("KIT low table", coll, _meta("low table", 0))


def urns(coll):
    """Glazed storage urns on the roof terrace."""
    rng = random.Random(6)
    m = MeshWriter(0)
    for k, (x, r) in enumerate(((-0.35, 0.2), (0.05, 0.16), (0.4, 0.22))):
        m.cyl((x, 0, 0), (x, 0, r * 1.1), r * 0.7, r, "urn", segs=12)
        m.cyl((x, 0, r * 1.1), (x, 0, r * 1.6), r, r * 0.55, "urn", segs=12)
        m.cyl((x, 0, r * 1.6), (x, 0, r * 1.7), r * 0.5, r * 0.5, "urn", segs=12)
    return m.finish("KIT urns", coll, _meta("urns", 0))


def satellite_dish(coll):
    m = MeshWriter(0)
    m.cyl((0, 0, 0), (0, 0, 0.6), 0.025, 0.02, "steel_dark", segs=5)
    m.push((0, 0, 0.75), 0.4)
    m.cyl((0, -0.05, 0), (0, 0.15, 0.25), 0.42, 0.05, "hub", segs=14)
    m.cyl((0, 0.15, 0.25), (0, -0.3, -0.05), 0.01, 0.01, "steel_dark", segs=3)
    m.pop()
    return m.finish("KIT satellite dish", coll, _meta("satellite dish", 0))


def trash_bin(coll):
    m = MeshWriter(0)
    m.box((0, 0, 0.5), (0.55, 0.6, 1.0), "bin_green")
    m.box((0, 0.02, 1.03), (0.6, 0.66, 0.06), "bin_green")
    for x in (-0.22, 0.22):
        m.tag(m.cyl((x - 0.03, 0.32, 0.1), (x + 0.03, 0.32, 0.1), 0.1, 0.1, "tyre", segs=8), "wheels")
    return m.finish("KIT trash bin", coll, _meta("trash bin", 0))


# ---------------------------------------------------------------- farm props


def straw_stack(coll, variant=0):
    """Wheat-straw stack (草垛): a beehive dome on a short drum, rough with tufts and a twisted cap."""
    rng = random.Random(60 + variant)
    m = MeshWriter(0)
    r, h = rng.uniform(1.1, 1.5), rng.uniform(0.7, 1.0)
    m.cyl((0, 0, 0), (0, 0, h), r * 0.95, r, "straw", segs=16)
    m.blob((0, 0, h - 0.05), r * 1.0, "straw", rng, sub=2, squash=(1, 1, 1.25), jitter=0.06)
    m.blob((0, 0, h + r * 1.2), r * 0.28, "straw_d", rng, sub=1, squash=(1, 1, 0.8), jitter=0.2)
    for k in range(14):
        a = rng.uniform(0, 6.28)
        t = rng.uniform(0.0, 1.0)
        z = t * (h + r * 0.9)
        rr = r * (1.0 if z < h else max(0.3, math.cos(math.asin(min(0.99, (z - h) / (r * 1.25))))))
        m.blob((math.cos(a) * rr, math.sin(a) * rr, z), rng.uniform(0.12, 0.24), "straw_d", rng, sub=1, squash=(1, 1, 0.5), jitter=0.3)
    return m.finish(f"KIT straw stack {variant}", coll, _meta("straw stack", 0, extra={"sv_variant": variant, "sv_months": "6,7,8,9,10,11,12,1,2,3"}))


def stalk_pile(coll, slot="husk", variant=0):
    """Pile of bean or corn stalks drying in a corner (photos)."""
    rng = random.Random(70 + variant)
    m = MeshWriter(0)
    for k in range(40):
        a = rng.uniform(0, 6.28)
        r = rng.uniform(0, 0.6)
        c = Vector((math.cos(a) * r, math.sin(a) * r * 0.7, rng.uniform(0.05, 0.4) * (1 - r)))
        d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.2, 0.3))).normalized() * rng.uniform(0.25, 0.5)
        m.cyl(c - d, c + d, 0.012, 0.008, slot if k % 3 else "straw_d", segs=3)
    for k in range(5):
        m.blob((rng.uniform(-0.3, 0.3), rng.uniform(-0.2, 0.2), 0.1), rng.uniform(0.15, 0.25), slot, rng, sub=1, squash=(1, 1, 0.5), jitter=0.35)
    return m.finish(f"KIT stalk pile {variant}", coll, _meta("stalk pile", 0, extra={"sv_variant": variant}))


def firewood_bundle(coll):
    rng = random.Random(81)
    m = MeshWriter(0)
    for k in range(18):
        y, z = rng.uniform(-0.18, 0.18), rng.uniform(0.04, 0.34)
        m.cyl((-0.7 + rng.uniform(-0.1, 0.1), y, z), (0.7 + rng.uniform(-0.1, 0.1), y + rng.uniform(-0.05, 0.05), z), 0.025, 0.02, "bark", segs=4)
    for x in (-0.35, 0.35):
        m.cyl((x, -0.22, 0.2), (x, 0.22, 0.2), 0.2, 0.2, "straw_d", segs=8)
    return m.finish("KIT firewood bundle", coll, _meta("firewood", 0))


def brick_stack(coll):
    """Neat stack of spare bricks, courses laid crosswise."""
    m = MeshWriter(0)
    for z in range(6):
        zc = 0.03 + z * 0.058
        for i in (-1, 1):
            for j in (-1.5, -0.5, 0.5, 1.5):
                if z % 2 == 0:
                    m.box((i * 0.12, j * 0.118, zc), (0.235, 0.113, 0.053), "brick_red")
                else:
                    m.box((j * 0.118, i * 0.12, zc), (0.113, 0.235, 0.053), "brick_red")
    return m.finish("KIT brick stack", coll, _meta("brick stack", 0))


def bamboo_basket(coll):
    m = MeshWriter(0)
    m.cyl((0, 0, 0), (0, 0, 0.35), 0.18, 0.26, "bamboo", segs=14)
    for z in (0.1, 0.22, 0.34):
        m.cyl((0, 0, z), (0, 0, z + 0.015), 0.19 + z * 0.22, 0.19 + z * 0.22, "straw_d", segs=14)
    return m.finish("KIT bamboo basket", coll, _meta("basket", 0))


def handcart(coll, lod=0):
    """Two-wheeled wooden farm handcart (架子车) with long shafts."""
    m = MeshWriter(lod)
    m.box((0, 0, 0.62), (1.1, 1.9, 0.05), "wood")
    if lod == 0:
        for x in (-0.55, 0.55):
            m.box((x, 0, 0.75), (0.05, 1.9, 0.22), "wood_d")
        m.box((0, -0.95, 0.75), (1.1, 0.05, 0.22), "wood_d")
    for x in (-0.48, 0.48):
        m.box((x, 1.85, 0.55), (0.06, 2.0, 0.06), "wood_d")
    m.cyl((-0.68, 0, 0.36), (0.68, 0, 0.36), 0.025, 0.025, "steel_dark", segs=5)
    for x in (-0.7, 0.7):
        wheel(m, (x, 0, 0.36), 0.36, 0.09, lod)
    return m.finish(f"KIT handcart L{lod}", coll, _meta("handcart", lod, "vehicle", {"sv_wheels": "-0.7,0,0.36,0.36;0.7,0,0.36,0.36"}))


# ---------------------------------------------------------------- vehicles


def _wheels_meta(wheels):
    return ";".join(",".join(str(v) for v in w) for w in wheels)


def _lamp(m, c, r, axis_y=True, slot="lamp", rim="steel_dark"):
    """A round lamp facing +Y (or -Y with a negative r)."""
    x, y, z = c
    d = 0.04 if r > 0 else -0.04
    m.cyl((x, y, z), (x, y + d, z), abs(r) * 1.15, abs(r) * 1.15, rim, segs=10)
    m.cyl((x, y + d, z), (x, y + d * 1.4, z), abs(r), abs(r) * 0.9, slot, segs=10)


def _mirror(m, base, side, h=0.28):
    x, y, z = base
    m.cyl((x, y, z), (x + side * 0.08, y, z + h), 0.008, 0.008, "steel_dark", segs=4)
    m.box((x + side * 0.1, y, z + h + 0.04), (0.09, 0.02, 0.07), "steel_dark")


def _plate(m, c, back=True):
    m.box(c, (0.24, 0.01, 0.13), "flower_yellow")
    m.box((c[0], c[1] + (-0.006 if back else 0.006), c[2]), (0.2, 0.004, 0.02), "frame_dark")


def tricycle(coll, lod=0):
    """Electric cargo tricycle with a green canopy: ribbed cargo bed, rear lamps and plate, a rounded front
    fairing with headlamp and mirrors, mudguards, a padded seat and the canopy frame with its rolled side flaps."""
    m = MeshWriter(lod)
    m.round = 0.03
    m.box((0, -0.25, 0.5), (1.05, 1.35, 0.08), "trike_teal")
    for x in (-0.52, 0.52):
        m.box((x, -0.25, 0.68), (0.04, 1.35, 0.32), "trike_teal")
    m.box((0, -0.92, 0.68), (1.05, 0.04, 0.32), "trike_teal")
    m.box((0, 0.75, 0.62), (0.62, 0.75, 0.42), "trike_teal")  # cab body
    m.box((0, 0.82, 0.95), (0.46, 0.38, 0.12), "seat_black")
    for x in (-0.52, 0.52):
        for y in (-0.15, 1.25):
            m.cyl((x, y, 0.6), (x, y, 1.75), 0.018, 0.018, "steel_dark", segs=5)
    m.box((0, 0.55, 1.78), (1.15, 1.65, 0.05), "canopy_green")
    if lod == 0:
        # ribs pressed into the bed sides and tailgate, the top rails, the chassis rails under the bed
        for x in (-0.545, 0.545):
            for z in (0.6, 0.72):
                m.box((x, -0.25, z), (0.012, 1.3, 0.03), "trike_teal")
            m.box((x, -0.25, 0.85), (0.06, 1.38, 0.03), "steel_dark")
        m.box((0, -0.945, 0.85), (1.1, 0.06, 0.03), "steel_dark")
        for x in (-0.3, 0.3):
            m.box((x, -0.2, 0.42), (0.05, 1.9, 0.06), "steel_dark")
        # rear lamps and the yellow plate on the tailgate
        for x in (-0.42, 0.42):
            m.box((x, -0.945, 0.62), (0.12, 0.02, 0.07), "sign_red")
        _plate(m, (0, -0.945, 0.66))
        # mudguards over the rear wheels
        for x in (-0.56, 0.56):
            m.cyl((x - 0.07, -0.55, 0.56), (x + 0.07, -0.55, 0.56), 0.3, 0.3, "steel_dark", segs=8)
        # the rounded front fairing, headlamp, indicators, fork, mirrors, handlebar grips
        m.cyl((0, 1.15, 0.35), (0, 1.15, 0.98), 0.3, 0.24, "trike_teal", segs=10)
        m.box((0, 1.33, 0.9), (0.44, 0.08, 0.36), "trike_teal")
        _lamp(m, (0, 1.39, 0.92), 0.08)
        for x in (-0.18, 0.18):
            m.box((x, 1.38, 1.02), (0.06, 0.03, 0.04), "plastic_orange")
        m.cyl((0, 1.45, 0.4), (0, 1.32, 1.18), 0.03, 0.03, "steel_dark", segs=5)
        m.cyl((-0.33, 1.32, 1.18), (0.33, 1.32, 1.18), 0.018, 0.018, "steel_dark", segs=5)
        for x in (-0.33, 0.33):
            m.cyl((x * 0.8, 1.32, 1.18), (x * 1.05, 1.32, 1.18), 0.028, 0.028, "seat_black", segs=6)
            _mirror(m, (x * 0.7, 1.32, 1.18), 1 if x > 0 else -1)
        m.box((0, 1.5, 0.75), (0.2, 0.06, 0.12), "lamp")
        m.box((0, 1.5, 0.48), (0.12, 0.18, 0.04), "steel_dark")  # front mudguard
        # seat back, footboard, the canopy edges and its rolled flaps
        m.box((0, 0.64, 1.1), (0.46, 0.06, 0.26), "seat_black")
        m.box((0, 1.05, 0.44), (0.6, 0.45, 0.03), "steel_dark")
        for x in (-0.58, 0.58):
            m.box((x, 0.55, 1.55), (0.02, 1.6, 0.42), "canopy_green")
            m.cyl((x, -0.25, 1.36), (x, 1.35, 1.36), 0.04, 0.04, "canopy_green", segs=6)
        m.box((0, 1.38, 1.7), (1.15, 0.02, 0.16), "canopy_green")
        m.poly([(-0.5, 1.3, 1.2), (0.5, 1.3, 1.2), (0.5, 1.24, 1.68), (-0.5, 1.24, 1.68)], "glass_light")
        m.poly([(-0.5, 1.24, 1.68), (0.5, 1.24, 1.68), (0.5, 1.3, 1.2), (-0.5, 1.3, 1.2)], "glass_light")
        for x in (-0.52, 0.52):
            m.cyl((x, 1.31, 1.18), (x, 1.24, 1.72), 0.016, 0.016, "steel_dark", segs=4)
        m.cyl((0.05, 1.32, 1.24), (0.4, 1.3, 1.5), 0.006, 0.006, "frame_dark", segs=3)  # wiper
    wheels = [(-0.56, -0.55, 0.26, 0.26), (0.56, -0.55, 0.26, 0.26), (0, 1.5, 0.26, 0.26)]
    for x, y, z, r in wheels:
        wheel(m, (x, y, z), r, 0.11, lod)
    return m.finish(f"KIT electric tricycle L{lod}", coll, _meta("electric tricycle", lod, "vehicle", {"sv_wheels": _wheels_meta(wheels)}))


def scooter(coll, lod=0):
    """Green-and-white electric scooter: the front shield and apron, a round headlamp, mirrors, the long seat,
    the footboard, mudguards, the rear lamp, a plate and the blue basket on the rack."""
    m = MeshWriter(lod)
    m.round = 0.035
    m.box((0, 0, 0.42), (0.3, 0.9, 0.14), "scooter_green")
    m.box((0, -0.25, 0.62), (0.32, 0.6, 0.28), "scooter_green")
    m.box((0, -0.25, 0.8), (0.3, 0.55, 0.08), "seat_black")
    m.box((0, 0.45, 0.75), (0.32, 0.12, 0.6), "ac_white")
    m.cyl((0, 0.52, 0.3), (0, 0.45, 1.05), 0.025, 0.025, "steel_dark", segs=5)
    m.cyl((-0.32, 0.45, 1.05), (0.32, 0.45, 1.05), 0.016, 0.016, "steel_dark", segs=5)
    if lod == 0:
        m.box((0, 0.53, 0.98), (0.24, 0.06, 0.14), "lamp")
        m.box((0, -0.62, 0.7), (0.34, 0.3, 0.04), "plastic_blue")
        for x in (-0.16, 0.16):  # the basket's sides
            m.box((x, -0.62, 0.78), (0.02, 0.3, 0.16), "plastic_blue")
        for y in (-0.47, -0.77):
            m.box((0, y, 0.78), (0.34, 0.02, 0.16), "plastic_blue")
        m.box((0, 0.42, 1.02), (0.36, 0.14, 0.12), "scooter_green")  # headset cover
        _lamp(m, (0, 0.5, 1.02), 0.05)
        for x in (-0.32, 0.32):
            m.cyl((x * 0.75, 0.45, 1.05), (x * 1.05, 0.45, 1.05), 0.022, 0.022, "seat_black", segs=6)
            _mirror(m, (x * 0.6, 0.45, 1.05), 1 if x > 0 else -1, 0.22)
        m.box((0, 0.56, 0.4), (0.2, 0.22, 0.05), "scooter_green")  # front mudguard
        m.box((0, -0.55, 0.44), (0.18, 0.4, 0.05), "scooter_green")  # rear mudguard
        m.box((0, -0.56, 0.62), (0.18, 0.04, 0.06), "sign_red")
        _plate(m, (0, -0.58, 0.5))
        m.box((0, 0.05, 0.5), (0.34, 0.5, 0.02), "steel_dark")  # footboard mat
    wheels = [(0, -0.48, 0.24, 0.24), (0, 0.6, 0.24, 0.24)]
    for x, y, z, r in wheels:
        wheel(m, (x, y, z), r, 0.09, lod)
    return m.finish(f"KIT e-scooter L{lod}", coll, _meta("e-scooter", lod, "vehicle", {"sv_wheels": _wheels_meta(wheels)}))


def walking_tractor(coll, lod=0):
    """Two-wheel walking tractor (手扶拖拉机) towing a small trailer: the radiator with its fins and water filler,
    the round fuel tank, the big flywheel and the belt to the gearbox, the exhaust with its cap, a lamp, the
    long handlebars with grips and levers, a trailer of planks with mudguards and the hitch."""
    m = MeshWriter(lod)
    m.round = 0.03
    m.box((0, 1.1, 0.7), (0.55, 0.9, 0.5), "tractor_red")
    m.box((0, 1.55, 0.85), (0.5, 0.25, 0.55), "engine_grey")
    if lod == 0:
        m.cyl((0.18, 1.0, 0.95), (0.18, 1.0, 1.55), 0.04, 0.04, "steel_dark", segs=6)
        m.cyl((0.18, 1.0, 1.55), (0.18, 1.0, 1.62), 0.07, 0.05, "steel_dark", segs=6)  # rain cap
        m.cyl((-0.35, 1.2, 0.7), (-0.42, 1.2, 0.7), 0.22, 0.22, "steel_dark", segs=12)
        m.cyl((-0.43, 1.2, 0.7), (-0.45, 1.2, 0.7), 0.08, 0.08, "tractor_red", segs=8)
        for x in (-0.1, 0.1):
            m.box((x, 0.95, 0.45), (0.05, 0.9, 0.05), "steel_dark")
        for k in range(6):  # radiator fins
            m.box((-0.2 + k * 0.08, 1.68, 0.85), (0.02, 0.02, 0.45), "steel_dark")
        m.cyl((0, 1.55, 1.12), (0, 1.55, 1.2), 0.05, 0.05, "steel_dark", segs=6)  # water filler
        m.cyl((-0.22, 1.0, 1.08), (0.22, 1.0, 1.08), 0.15, 0.15, "tractor_red", segs=10)  # fuel tank
        m.cyl((-0.46, 1.2, 0.92), (-0.46, 0.75, 0.42), 0.02, 0.02, "seat_black", segs=4)  # drive belt
        m.cyl((-0.46, 1.2, 0.48), (-0.46, 0.75, 0.42), 0.02, 0.02, "seat_black", segs=4)
        _lamp(m, (0, 1.7, 1.2), 0.07)
        m.box((0, 1.05, 0.95), (0.6, 0.6, 0.04), "steel_dark")  # top plate
        for x in (-0.42, 0.42):  # wheel guards
            m.cyl((x - 0.09, 1.05, 0.5), (x + 0.09, 1.05, 0.5), 0.45, 0.45, "tractor_red", segs=8)
    for x in (-0.3, 0.3):
        m.cyl((x * 0.5, 0.75, 0.8), (x * 1.6, -0.6, 1.1), 0.02, 0.02, "steel_dark", segs=5)
        if lod == 0:
            m.cyl((x * 1.6, -0.6, 1.1), (x * 1.75, -0.75, 1.1), 0.03, 0.03, "seat_black", segs=6)
            m.cyl((x * 1.4, -0.4, 1.06), (x * 1.3, -0.55, 1.2), 0.008, 0.008, "steel_dark", segs=4)
    m.box((0, -1.4, 0.65), (1.35, 1.8, 0.06), "tractor_blue")
    for x in (-0.66, 0.66):
        m.box((x, -1.4, 0.85), (0.04, 1.8, 0.36), "tractor_blue")
    m.box((0, -2.3, 0.85), (1.35, 0.04, 0.36), "tractor_blue")
    m.box((0, -0.45, 0.85), (1.35, 0.04, 0.36), "tractor_blue")
    m.box((0, -0.25, 0.85), (0.5, 0.4, 0.06), "seat_black")
    if lod == 0:
        for x in (-0.685, 0.685):
            for z in (0.76, 0.9):
                m.box((x, -1.4, z), (0.01, 1.8, 0.015), "steel_dark")
            for y in (-0.6, -1.4, -2.2):
                m.box((x, y, 0.85), (0.02, 0.04, 0.38), "steel_dark")
            m.box((x * 1.1, -1.5, 0.72), (0.18, 0.75, 0.03), "steel_dark")  # mudguards
        for x in (-0.4, 0.0, 0.4):
            m.box((x, -1.4, 0.69), (0.01, 1.78, 0.01), "steel_dark")
        m.cyl((0, -0.45, 0.6), (0, 0.65, 0.55), 0.03, 0.03, "steel_dark", segs=5)  # hitch
        _plate(m, (0, -2.33, 0.75))
    wheels = [(-0.42, 1.05, 0.42, 0.42), (0.42, 1.05, 0.42, 0.42), (-0.75, -1.5, 0.32, 0.32), (0.75, -1.5, 0.32, 0.32)]
    for x, y, z, r in wheels:
        wheel(m, (x, y, z), r, 0.16 if r > 0.4 else 0.12, lod)
        if lod == 0 and r > 0.4:  # lugged tyres
            for k in range(10):
                a = k / 10 * math.tau
                m.tag(m.box((x, y + math.cos(a) * r, z + math.sin(a) * r), (0.17, 0.05, 0.05), "tyre"), "wheels")
    return m.finish(f"KIT walking tractor L{lod}", coll, _meta("walking tractor", lod, "vehicle", {"sv_wheels": _wheels_meta(wheels)}))


def tractor(coll, lod=0):
    """Small four-wheel farm tractor: slotted grille and twin headlamps, front weights, the exhaust, curved rear
    fenders, steps, the seat on its spring, the steering column and the cab roof on its frame."""
    m = MeshWriter(lod)
    m.round = 0.04
    m.box((0, 0.7, 0.85), (0.7, 1.5, 0.6), "tractor_red")
    m.box((0, 1.45, 0.8), (0.65, 0.08, 0.5), "engine_grey")
    m.box((0, -0.35, 0.75), (1.0, 0.9, 0.4), "tractor_red")
    m.box((0, -0.45, 1.05), (0.42, 0.4, 0.12), "seat_black")
    m.box((0, -0.7, 1.3), (0.4, 0.06, 0.5), "seat_black")
    for x in (-0.5, 0.5):
        for y in (-0.8, 0.0):
            m.cyl((x, y, 0.95), (x, y, 2.15), 0.025, 0.025, "steel_dark", segs=5)
    m.box((0, -0.4, 2.18), (1.15, 1.0, 0.06), "tractor_red")
    if lod == 0:
        m.cyl((0.25, 0.9, 1.15), (0.25, 0.9, 1.9), 0.04, 0.04, "steel_dark", segs=6)
        m.cyl((0, 0.2, 1.2), (0, -0.1, 1.05), 0.12, 0.12, "steel_dark", segs=10)
        for k in range(5):  # grille slots
            m.box((0, 1.495, 0.62 + k * 0.08), (0.55, 0.01, 0.025), "steel_dark")
        for x in (-0.26, 0.26):
            _lamp(m, (x, 1.46, 1.0), 0.06)
        for k in range(4):  # front weights
            m.box((0, 1.58 + k * 0.001, 0.5 + k * 0.08), (0.5, 0.12, 0.07), "steel_dark")
        for x in (-0.62, 0.62):  # curved rear fenders
            for k in range(5):
                a0, a1 = math.pi * k / 5, math.pi * (k + 1) / 5
                m.poly([(x - 0.17, -0.55 + math.cos(a0) * 0.7, 0.62 + math.sin(a0) * 0.7), (x + 0.17, -0.55 + math.cos(a0) * 0.7, 0.62 + math.sin(a0) * 0.7),
                        (x + 0.17, -0.55 + math.cos(a1) * 0.7, 0.62 + math.sin(a1) * 0.7), (x - 0.17, -0.55 + math.cos(a1) * 0.7, 0.62 + math.sin(a1) * 0.7)][::-1],
                       "tractor_red")
            m.box((x * 0.85, 0.15, 0.45), (0.25, 0.2, 0.03), "steel_dark")  # step
        m.cyl((0, -0.45, 0.95), (0, -0.45, 0.99), 0.08, 0.08, "steel_dark", segs=6)
        _plate(m, (0, -0.81, 0.85))
        m.box((0, -0.4, 2.23), (1.15, 1.0, 0.03), "ac_white")  # a white stripe on the roof
    wheels = [(-0.62, -0.55, 0.62, 0.62), (0.62, -0.55, 0.62, 0.62), (-0.48, 1.05, 0.36, 0.36), (0.48, 1.05, 0.36, 0.36)]
    for x, y, z, r in wheels:
        wheel(m, (x, y, z), r, 0.3 if r > 0.5 else 0.16, lod)
        if lod == 0 and r > 0.5:
            for k in range(14):
                a = k / 14 * math.tau
                m.tag(m.box((x, y + math.cos(a) * r, z + math.sin(a) * r), (0.31, 0.06, 0.06), "tyre"), "wheels")
    return m.finish(f"KIT tractor L{lod}", coll, _meta("tractor", lod, "vehicle", {"sv_wheels": _wheels_meta(wheels)}))


def combine(coll, lod=0):
    """Wheat combine harvester (late-May harvest): header with reel and tines, crop dividers, cab with frame and
    work lamps, grain tank with rails, a ladder, the unloading auger, side stripes."""
    m = MeshWriter(lod)
    m.round = 0.08
    m.box((0, 0, 1.5), (2.6, 4.6, 1.9), "combine_red")
    m.box((0, 0.6, 2.85), (2.2, 2.0, 0.8), "combine_red")
    m.box((0, -1.55, 3.0), (1.6, 1.4, 1.3), "glass")
    m.box((0, -1.55, 3.72), (1.75, 1.55, 0.12), "combine_red")
    if lod == 0:
        for x in (-0.79, 0.79):
            m.box((x, -1.55, 3.0), (0.05, 1.4, 1.3), "combine_red")
        m.box((0, -2.24, 3.0), (1.6, 0.05, 0.05), "combine_red")
        m.box((0, 2.3, 1.3), (2.0, 0.06, 1.2), "engine_grey")
        for k in range(6):
            m.box((0, 2.34, 0.85 + k * 0.18), (1.9, 0.02, 0.04), "steel_dark")
        m.box((1.31, 0.6, 1.8), (0.02, 1.4, 0.5), "combine_yellow")
        m.box((-1.31, 0.6, 1.8), (0.02, 1.4, 0.5), "combine_yellow")
        for x in (-0.6, 0.6):
            m.box((x, -2.28, 3.75), (0.18, 0.06, 0.1), "lamp")
        for x in (-1.1, 1.1):  # grain tank rails
            m.cyl((x, -0.35, 3.4), (x, 1.55, 3.4), 0.02, 0.02, "steel_dark", segs=4)
        for k in range(8):  # ladder up the left side to the cab
            m.box((-1.38, -1.1, 0.5 + k * 0.3), (0.04, 0.4, 0.03), "steel_dark")
        for y in (-1.3, -0.9):
            m.cyl((-1.38, y, 0.4), (-1.38, y, 2.7), 0.02, 0.02, "steel_dark", segs=4)
        for x in (-2.3, 2.3):
            m.box((x, -2.6, 1.3), (0.06, 1.4, 0.06), "combine_yellow")
            m.poly([(x, -3.8, 0.35), (x, -2.4, 0.4), (x, -2.4, 0.9)], "combine_yellow")  # crop divider
            m.poly([(x, -2.4, 0.9), (x, -2.4, 0.4), (x, -3.8, 0.35)], "combine_yellow")
        for k in range(10):  # reel tines
            x = -2.0 + k * 0.44
            m.tag(m.box((x, -3.25, 0.9), (0.02, 0.02, 0.35), "steel_dark"), "reel")
    m.box((0, -3.0, 0.6), (4.6, 1.3, 0.5), "combine_red")
    m.box((0, -3.62, 0.38), (4.6, 0.08, 0.06), "steel_dark")
    m.box((0, -2.2, 1.0), (1.2, 0.9, 0.9), "combine_red")
    reel = m.cyl((-2.2, -3.25, 1.45), (2.2, -3.25, 1.45), 0.5 if lod == 0 else 0.45, 0.5 if lod == 0 else 0.45,
                 "combine_yellow", segs=8 if lod == 0 else 6)
    m.tag(reel, "reel")
    m.cyl((1.2, 1.5, 3.0), (1.6, -1.5, 3.4), 0.15, 0.15, "combine_red", segs=8 if lod == 0 else 5)
    wheels = [(-1.25, -0.9, 0.8, 0.8), (1.25, -0.9, 0.8, 0.8), (-1.1, 1.6, 0.5, 0.5), (1.1, 1.6, 0.5, 0.5)]
    for x, y, z, r in wheels:
        wheel(m, (x, y, z), r, 0.45 if r > 0.6 else 0.3, lod)
    return m.finish(f"KIT combine harvester L{lod}", coll,
                    _meta("combine harvester", lod, "vehicle", {"sv_wheels": _wheels_meta(wheels), "sv_months": "5,6"}))


def _spoked(m, c, r, lod):
    """A thin bicycle wheel: tyre ring, rim and spokes (tagged to spin)."""
    x, y, z = c
    segs = 16 if lod == 0 else 8
    for k in range(segs):
        a0, a1 = k / segs * math.tau, (k + 1) / segs * math.tau
        m.tag(m.cyl((x, y + math.cos(a0) * r, z + math.sin(a0) * r), (x, y + math.cos(a1) * r, z + math.sin(a1) * r), 0.022, 0.022, "tyre", segs=4), "wheels")
    if lod == 0:
        for k in range(8):
            a = k / 8 * math.tau
            m.tag(m.cyl((x, y, z), (x, y + math.cos(a) * r * 0.95, z + math.sin(a) * r * 0.95), 0.004, 0.004, "rail_steel", segs=3), "wheels")
        m.tag(m.cyl((x - 0.04, y, z), (x + 0.04, y, z), 0.025, 0.025, "rail_steel", segs=6), "wheels")


def bicycle(coll, lod=0):
    """The 二八大杠: a big black roadster with a straight top tube, chain guard, rear carrier, a bell and a saddle."""
    m = MeshWriter(lod)
    R = 0.34
    rear, front = Vector((0, -0.55, R)), Vector((0, 0.55, R))
    bb = Vector((0, -0.08, 0.3))
    seat_top, head_top, head_bot = Vector((0, -0.2, 0.95)), Vector((0, 0.42, 0.98)), Vector((0, 0.47, 0.75))
    tube = lambda a, b, r=0.016, s="frame_dark": m.cyl(a, b, r, r, s, segs=5 if lod == 0 else 4)
    tube(bb, seat_top)
    tube(seat_top + Vector((0, 0, -0.05)), head_top + Vector((0, 0, -0.05)))  # the long straight top bar
    tube(bb, head_bot)
    tube(head_bot, head_top, 0.02)
    for s in (-0.05, 0.05):
        tube(rear + Vector((s, 0, 0)), bb + Vector((s, 0, 0)), 0.011)
        tube(rear + Vector((s, 0, 0)), seat_top + Vector((s, 0, -0.08)), 0.011)
        tube(front + Vector((s, 0, 0)), head_bot + Vector((s, 0, 0)), 0.012)
    tube(head_top, head_top + Vector((0, -0.08, 0.12)), 0.014)
    tube(head_top + Vector((-0.28, -0.12, 0.13)), head_top + Vector((0.28, -0.12, 0.13)), 0.012)
    m.box(seat_top + Vector((0, 0, 0.07)), (0.14, 0.24, 0.06), "seat_black")
    if lod == 0:
        for x in (-0.28, 0.28):
            m.cyl(head_top + Vector((x * 0.85, -0.12, 0.13)), head_top + Vector((x * 1.1, -0.12, 0.13)), 0.018, 0.018, "seat_black", segs=6)
        m.cyl(head_top + Vector((0.12, -0.05, 0.14)), head_top + Vector((0.12, -0.05, 0.17)), 0.03, 0.03, "rail_steel", segs=8)  # bell
        m.box(Vector((0.05, -0.32, 0.33)), (0.02, 0.55, 0.1), "frame_dark")  # chain guard
        m.cyl(bb + Vector((0.06, 0, 0)), bb + Vector((0.07, 0, 0)), 0.09, 0.09, "rail_steel", segs=10)  # chainring
        m.box(Vector((0, -0.55, 0.78)), (0.16, 0.42, 0.02), "frame_dark")  # carrier
        for s in (-0.07, 0.07):
            tube(Vector((s, -0.7, 0.78)), rear + Vector((s, 0, 0)), 0.008)
        for c in (rear, front):  # mudguards
            m.box(c + Vector((0, 0, R + 0.04)), (0.06, 0.5, 0.012), "frame_dark")
        _lamp(m, head_bot + Vector((0, 0.06, 0.08)), 0.035)
    _spoked(m, tuple(rear), R, lod)
    _spoked(m, tuple(front), R, lod)
    wheels = [(0, -0.55, R, R), (0, 0.55, R, R)]
    return m.finish(f"KIT bicycle L{lod}", coll, _meta("bicycle", lod, "vehicle", {"sv_wheels": _wheels_meta(wheels)}))


def motorbike(coll, lod=0):
    """A small red 125 motorbike: the teardrop tank, long seat, engine and exhaust, fenders, headlamp and mirrors."""
    m = MeshWriter(lod)
    m.round = 0.035
    R = 0.3
    m.cyl((0, -0.35, 0.62), (0, 0.45, 0.72), 0.04, 0.04, "steel_dark", segs=5)  # frame spine
    m.box((0, 0.2, 0.85), (0.3, 0.45, 0.22), "tractor_red")  # tank
    m.box((0, -0.3, 0.84), (0.26, 0.6, 0.1), "seat_black")
    m.box((0, 0.0, 0.45), (0.26, 0.38, 0.3), "engine_grey")
    m.cyl((0.16, 0.05, 0.32), (0.16, -0.75, 0.42), 0.04, 0.05, "rail_steel", segs=6)  # exhaust
    m.cyl((0, 0.62, 0.3), (0, 0.5, 1.0), 0.025, 0.025, "rail_steel", segs=5)
    m.cyl((-0.33, 0.48, 1.02), (0.33, 0.48, 1.02), 0.016, 0.016, "steel_dark", segs=5)
    if lod == 0:
        m.box((0, 0.2, 0.97), (0.22, 0.3, 0.04), "tractor_red")
        _lamp(m, (0, 0.6, 0.92), 0.07)
        for x in (-0.33, 0.33):
            m.cyl((x * 0.75, 0.48, 1.02), (x * 1.05, 0.48, 1.02), 0.022, 0.022, "seat_black", segs=6)
            _mirror(m, (x * 0.6, 0.48, 1.02), 1 if x > 0 else -1, 0.24)
        m.box((0, 0.66, 0.62), (0.12, 0.3, 0.03), "tractor_red")  # front fender
        m.box((0, -0.68, 0.62), (0.14, 0.35, 0.03), "tractor_red")  # rear fender
        m.box((0, -0.86, 0.64), (0.14, 0.03, 0.05), "sign_red")
        _plate(m, (0, -0.86, 0.54))
        for s in (-0.05, 0.05):
            m.cyl((s, -0.62, R), (s, -0.3, 0.8), 0.015, 0.015, "steel_dark", segs=4)  # shocks
        m.box((0, -0.62, 0.86), (0.2, 0.3, 0.02), "rail_steel")  # rear rack
    wheels = [(0, -0.62, R, R), (0, 0.66, R, R)]
    for x, y, z, r in wheels:
        wheel(m, (x, y, z), r, 0.09, lod)
    return m.finish(f"KIT motorbike L{lod}", coll, _meta("motorbike", lod, "vehicle", {"sv_wheels": _wheels_meta(wheels)}))

