"""Shot 4 of the film: time twists. The camera rushes down a glowing tunnel of swirling colour, rolling as it goes,
past golden clock rings with tick marks, while copies of the old photo tumble by. Fades to and from white are
done in the edit.

  blender -b --factory-startup --python blender/rebuild/film/film_swirl.py -- [--test] [--ch02]
Frames go to renders/film/swirl/####.png (144 frames, 6 s). --ch02: Chapter 02's swirl, with the brothers' photo and
the colours of a summer field at dusk (renders/film/ch02/swirl/).
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film_lib as F  # noqa: E402

TEST = "--test" in F.argv()
CH02 = "--ch02" in F.argv()
SRC = os.path.join(F.OUT, "ch02") if CH02 else F.OUT
N = 144
rng = random.Random(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = "Swirl"
F.render_settings(sc, samples=24)
sc.frame_start, sc.frame_end = 1, N
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.6
w = bpy.data.worlds.new("void")
sc.world = w
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.04, 0.08, 1)


def emission_mat(name):
    m = bpy.data.materials.new(name)
    m.node_tree.nodes.clear()
    return m, m.node_tree


# ---- the tunnel: swirling warm colour on the inside of a long cylinder
LEN = 220
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=3.2, depth=LEN, location=(0, LEN / 2 - 10, 0), rotation=(math.pi / 2, 0, 0))
tube = bpy.context.object
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.flip_normals()
bpy.ops.object.mode_set(mode="OBJECT")
m, nt = emission_mat("time tunnel")
N_ = nt.nodes
out = N_.new("ShaderNodeOutputMaterial")
tc = N_.new("ShaderNodeTexCoord")
mp = N_.new("ShaderNodeMapping")
noise = N_.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 0.35
noise.inputs["Detail"].default_value = 2
noise.inputs["Distortion"].default_value = 1.2
wave = N_.new("ShaderNodeTexWave")
wave.wave_type = "RINGS"
wave.inputs["Scale"].default_value = 0.22
wave.inputs["Distortion"].default_value = 4
mix = N_.new("ShaderNodeMix")
mix.data_type = "FLOAT"
mix.inputs["Factor"].default_value = 0.5
ramp = N_.new("ShaderNodeValToRGB")
e = ramp.color_ramp.elements
e[0].position, e[0].color = 0.3, (0.32, 0.1, 0.26, 1)  # warm colours of a memory: plum, coral, gold, cream, a little sky
e.new(0.42).color = (0.92, 0.36, 0.3, 1)
e.new(0.5).color = (1.0, 0.7, 0.28, 1)
e.new(0.57).color = (0.98, 0.88, 0.62, 1)
e[1].position, e[1].color = 0.68, (0.4, 0.6, 0.8, 1)
if CH02:  # Chapter 02: warm earth, the green of the maize, straw gold, cream and a little dusk blue
    for el, c in zip(e, ((0.55, 0.16, 0.08), (0.24, 0.55, 0.2), (1.0, 0.66, 0.2), (0.99, 0.88, 0.6), (0.36, 0.5, 0.78))):
        el.color = (*c, 1)
em = N_.new("ShaderNodeEmission")
em.inputs["Strength"].default_value = 1.0
L = nt.links.new
L(tc.outputs["Object"], mp.inputs["Vector"])
L(mp.outputs["Vector"], noise.inputs["Vector"])
L(mp.outputs["Vector"], wave.inputs["Vector"])
L(noise.outputs["Fac"], mix.inputs["A"])
L(wave.outputs["Fac"], mix.inputs["B"])
L(mix.outputs["Result"], ramp.inputs["Fac"])
L(ramp.outputs["Color"], em.inputs["Color"])
L(em.outputs[0], out.inputs["Surface"])
tube.data.materials.append(m)
# the colours turn and flow: rotate and slide the texture space over the shot
for f, rot, loc in ((1, 0.0, 0.0), (N, 7.0, 6.0)):
    mp.inputs["Rotation"].default_value = (0, 0, rot)
    mp.inputs["Location"].default_value = (0, 0, loc)
    mp.inputs["Rotation"].keyframe_insert("default_value", frame=f)
    mp.inputs["Location"].keyframe_insert("default_value", frame=f)

# ---- golden clock rings with tick marks
gm, gnt = emission_mat("clock gold")
go = gnt.nodes.new("ShaderNodeOutputMaterial")
ge = gnt.nodes.new("ShaderNodeEmission")
ge.inputs["Color"].default_value = (1.0, 0.78, 0.4, 1)
ge.inputs["Strength"].default_value = 1.6
gnt.links.new(ge.outputs[0], go.inputs["Surface"])
for k in range(14):
    y = 12 + k * 11
    bpy.ops.mesh.primitive_torus_add(major_radius=2.4, minor_radius=0.03, location=(0, y, 0), rotation=(math.pi / 2, 0, 0))
    ring = bpy.context.object
    ring.data.materials.append(gm)
    for t in range(12):
        a = t / 12 * math.tau
        bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(a) * 2.25, y, math.sin(a) * 2.25))
        tick = bpy.context.object
        tick.scale = (0.03, 0.03, 0.18 if t % 3 == 0 else 0.1)
        tick.rotation_euler = (0, -a + math.pi / 2, 0)
        tick.data.materials.append(gm)
    # clock hands that turn as we pass
    for length, speed in ((1.4, 9.0), (1.0, 1.2)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, y, 0))
        hand = bpy.context.object
        hand.scale = (0.025, 0.02, length)
        hand.data.materials.append(gm)
        bpy.ops.object.transform_apply(scale=True)
        hand.location = (0, y, 0)
        for f in (1, N):
            hand.rotation_euler = (0, (f / N) * speed * (1 + k * 0.1), 0)
            hand.keyframe_insert("rotation_euler", frame=f)

# ---- copies of the old photo, tumbling past
img = bpy.data.images.load(os.path.join(SRC, "photo_old.png"))
pm, pnt = emission_mat("old photo glow")
po = pnt.nodes.new("ShaderNodeOutputMaterial")
pt = pnt.nodes.new("ShaderNodeTexImage")
pt.image = img
pe = pnt.nodes.new("ShaderNodeEmission")
pe.inputs["Strength"].default_value = 0.95
pnt.links.new(pt.outputs["Color"], pe.inputs["Color"])
pnt.links.new(pe.outputs[0], po.inputs["Surface"])
for k in range(36):
    y = 6 + k * 4.2 + rng.uniform(-1, 1)
    a, r = rng.uniform(0, math.tau), rng.uniform(0.6, 2.2)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(math.cos(a) * r, y, math.sin(a) * r))
    p = bpy.context.object
    s = rng.uniform(0.35, 0.7)
    p.scale = (s, s * 1032 / 1292, 1)
    p.data.materials.append(pm)
    spin = Vector((rng.uniform(-6, 6), rng.uniform(-6, 6), rng.uniform(-6, 6)))
    base = Vector((rng.uniform(0, 6), rng.uniform(0, 6), rng.uniform(0, 6)))
    for f in (1, N):
        p.rotation_euler = base + spin * (f / N)
        p.keyframe_insert("rotation_euler", frame=f)

# ---- the camera rushes in and rolls
cam = F.camera("tunnel", 24)
sc.camera = cam
cam.rotation_mode = "XYZ"
for f in range(1, N + 1, 4):
    t = (f - 1) / (N - 1)
    s = t * t * (3 - 2 * t)
    cam.location = (math.sin(t * 9) * 0.25, s * 165, math.cos(t * 7) * 0.2)
    cam.rotation_euler = (math.pi / 2, s * math.tau * 1.4, 0)  # looking down +Y, rolling
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

out = os.path.join(SRC, "swirl_test" if TEST else "swirl")
os.makedirs(out, exist_ok=True)
if TEST:
    for f in (10, 70, 130):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(out, f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print("STILL", sc.render.filepath)
else:
    sc.render.filepath = os.path.join(out, "")
    bpy.ops.render.render(animation=True)
    print("FRAMES", out)
