"""Chapter 02 (欢哥 · My Brother), shot 6J: coming home. A small white van, boxes tied on its roof, drives along the
village main road towards the camera in the late gold light; 欢哥 at the wheel.

  blender -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/film/film02_home.py -- [--test]
Frames go to renders/film/ch02/home/####.png (96 frames, 4 s).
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
TEST = "--test" in ARGS
sc = bpy.context.scene
F.render_settings(sc, samples=24)
F.K.palette_material()
T = F.SL.toon
PR = L.Props()

# the main road from (-253, 39) to (-79, 57), Blender metres
A, B = Vector((-253.0, 39.0, 0)), Vector((-79.0, 57.0, 0))
DIR = (B - A).normalized()


def road(s):
    return A + DIR * s


van = bpy.data.objects.new("film:van", None)
sc.collection.objects.link(van)
PR.add("van", van, "6J")
white, glass, tyre, box_m, strap = T("van white", (0.93, 0.93, 0.92)), T("van glass", (0.3, 0.4, 0.5)), T("van tyre", (0.05, 0.05, 0.05)), T("moving box", (0.72, 0.55, 0.35)), T("strap", (0.8, 0.2, 0.15))
for nm, loc, size, m in (("body", (-0.4, 0, 1.05), (2.8, 1.6, 1.5), white), ("cab", (1.35, 0, 0.85), (1.0, 1.6, 1.1), white),
                         ("windscreen", (1.86, 0, 1.15), (0.04, 1.4, 0.5), glass), ("side window", (1.35, 0.81, 1.15), (0.7, 0.03, 0.4), glass),
                         ("bumper", (1.88, 0, 0.42), (0.08, 1.6, 0.18), T("bumper", (0.35, 0.36, 0.38)))):
    PR.box(f"van {nm}", loc, size, m, "6J").parent = van
for k, (dx, dy, h) in enumerate(((-1.2, -0.35, 0.4), (-1.2, 0.35, 0.35), (-0.4, 0.0, 0.45), (0.3, -0.3, 0.35), (0.3, 0.35, 0.3))):
    PR.box(f"roof box {k}", (dx, dy, 1.8 + h / 2), (0.6, 0.6, h), box_m, "6J").parent = van
PR.box("roof strap", (-0.4, 0, 2.1), (0.06, 1.65, 0.04), strap, "6J").parent = van
wheels = []
for dx in (-1.2, 1.2):
    for dy in (-0.8, 0.8):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.33, depth=0.22)
        wl = PR.add(f"van wheel {dx} {dy}", bpy.context.object, "6J")
        wl.data.materials.append(tyre)
        wl.parent = van
        wl.location = (dx, dy, 0.33)
        wl.rotation_mode = "ZYX"
        wheels.append(wl)
lamp_m = L.emission_mat("headlamp", (1.0, 0.92, 0.7), 2.0)
for dy in (-0.6, 0.6):
    PR.box("headlamp", (1.92, dy, 0.7), (0.03, 0.25, 0.14), lamp_m, "6J").parent = van

people = bpy.data.collections.new("film people")
sc.collection.children.link(people)
huan = L.person(people, "huan")
cam = L.camera("home", 30)
yaw = math.atan2(DIR.y, DIR.x)


def drive(f, n):
    t, k = f / F.FPS, f / n
    s = 138.0 + t * 7.0
    p = road(s)
    z = L.floor(p.x, p.y)
    van.location = (p.x, p.y, z)
    van.rotation_euler = (0, 0, yaw)
    for wl in wheels:
        wl.rotation_euler = (math.pi / 2, 0, -t * 7.0 / 0.33)
    # 欢哥 at the wheel, seen through the windscreen
    bpy.context.view_layer.update()
    seat = van.matrix_world @ Vector((1.25, 0.35, 0.55))
    d = F.DIMS["huan"]
    L.place(huan, seat.x, seat.y, yaw - math.pi / 2, seat.z - d["hip"] + 0.03)
    L.sit(huan, 0.0)
    for part in ("leg L", "leg R", "knee L", "knee R"):  # only his upper body shows through the windscreen
        huan.parts[part].hide_render = True
    for side in ("L", "R"):
        huan.parts[f"arm {side}"].rotation_euler = (1.1, 0.2 if side == "L" else -0.2, 0)
        huan.parts[f"forearm {side}"].rotation_euler = (0.4, 0, 0)
    # a low camera at the roadside ahead; the van comes on and passes
    c = road(160.0) + Vector((-DIR.y, DIR.x, 0)) * 3.2
    L.aim(cam, c + Vector((0, 0, 0.9)), van.location + Vector((0, 0, 1.0)), lens=34)


def setup():
    L.environment("autumn", "golden sunset", 9, 270)
    PR.show("6J")


SHOTS = [("6J", 96, setup, drive)]

if __name__ == "__main__":
    L.render_shots(SHOTS, os.path.join(F.OUT, "ch02", "home_test" if TEST else "home"), TEST, None, cast=(huan,))
