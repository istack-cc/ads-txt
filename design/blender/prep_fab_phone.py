"""Prepare the Fab "Realistic Smartphone" (dimension Dazzle, Fab Standard licence) for the homepage.

blender -b --factory-startup --python prep_fab_phone.py -- <in.glb> <out.glb> <preview_dir>

- joins the parts, gives each region its own PBR material (the Fab conversion only has flat colours)
- decimates the 330k-face frame, adds a separate "Screen" plane with clean 0-1 UVs
- centres it, scales it to 1.6 units tall, exports Draco GLB (Y-up: height = +Y, screen faces +Z)
"""
import bpy, bmesh, sys, math, json
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, PREV = args[0], args[1], args[2]
TARGET_H = 1.6

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
ph = bpy.context.view_layer.objects.active
ph.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o is not ph:
        bpy.data.objects.remove(o)


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


def mat(name, hexcol, rough, metal=0.0, coat=0.0, coat_rough=0.05):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(hexcol), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    return m


MATS = {
    "Frame": mat("Frame", "#d9cfbb", 0.2, 1.0),
    "Glass": mat("Glass", "#07090a", 0.03, 0.0, 1.0),
    "BackGlass": mat("BackGlass", "#efe9dc", 0.32, 0.0, 0.8, 0.12),
    "Camera": mat("Camera", "#0c0e10", 0.08, 0.3, 1.0),
    "Lens": mat("Lens", "#101a24", 0.02, 0.5, 1.0),
}

# --- classify faces by the flat colour the Fab texture gives them -------------
img = bpy.data.images["Image_0"]
W, H = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)
me = ph.data
uv = me.uv_layers.active.data
me.materials.clear()
order = ["Frame", "Glass", "BackGlass", "Camera", "Lens"]
for k in order:
    me.materials.append(MATS[k])
for p in me.polygons:
    u = sum(uv[i].uv[0] for i in p.loop_indices) / p.loop_total
    v = sum(uv[i].uv[1] for i in p.loop_indices) / p.loop_total
    r, g, b = px[min(H - 1, max(0, int(v * H))), min(W - 1, max(0, int((u % 1) * W)))][:3] * 255
    q = (int(r) // 12 * 12, int(g) // 12 * 12, int(b) // 12 * 12)
    if q == (24, 24, 24):
        k = "Glass"
    elif q == (156, 156, 168):
        k = "BackGlass"
    elif q == (12, 12, 12):
        k = "Camera"
    elif max(q) < 40:
        k = "Lens"
    else:
        k = "Frame"
    p.material_index = order.index(k)

# textures are no longer needed
for l in list(me.uv_layers):
    me.uv_layers.remove(l)
for im in list(bpy.data.images):
    bpy.data.images.remove(im)

# --- decimate the frame only -----------------------------------------------------
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.object.mode_set(mode="OBJECT")
vg = ph.vertex_groups.new(name="frame")
fverts = {v for p in me.polygons if p.material_index == 0 for v in p.vertices}
other = {v for p in me.polygons if p.material_index != 0 for v in p.vertices}
vg.add([v for v in fverts - other], 1.0, "REPLACE")
dec = ph.modifiers.new("dec", "DECIMATE")
dec.ratio = 0.14
dec.vertex_group = "frame"
dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier="dec")
ph.vertex_groups.clear()
for p in me.polygons:
    p.use_smooth = True
me.set_sharp_from_angle(angle=math.radians(38))

# --- centre + scale (body bounds, camera bump excluded from depth centre) -------
xs = [v.co.x for v in me.vertices]
zs = [v.co.z for v in me.vertices]
glass_y = min(v.co.y for v in me.vertices)
back_y = max(p.center.y for p in me.polygons if p.material_index == 2 and p.normal.y > 0.99)
cx, cz, cy = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2, (glass_y + back_y) / 2
s = TARGET_H / (max(zs) - min(zs))
me.transform(__import__("mathutils").Matrix.Diagonal((s, s, s, 1)) @ __import__("mathutils").Matrix.Translation((-cx, -cy, -cz)))
me.update()

# --- screen plane on the flat part of the front glass ---------------------------
flat = [p for p in me.polygons if p.material_index == 1 and p.normal.y < -0.995]
fy = min(p.center.y for p in flat)
fv = {v for p in flat if abs(p.center.y - fy) < 0.002 for v in p.vertices}
gx = [me.vertices[i].co.x for i in fv]
gz = [me.vertices[i].co.z for i in fv]
gx0, gx1, gz0, gz1 = min(gx), max(gx), min(gz), max(gz)
corner = max(fv, key=lambda i: me.vertices[i].co.x + me.vertices[i].co.z)
d = (Vector((gx1, gz1)) - Vector((me.vertices[corner].co.x, me.vertices[corner].co.z))).length
r_glass = d / (math.sqrt(2) - 1)
INSET = 0.009
sw, sh = gx1 - gx0 - 2 * INSET, gz1 - gz0 - 2 * INSET
sr = max(0.01, r_glass - INSET)
scx, scz = (gx0 + gx1) / 2, (gz0 + gz1) / 2

bm = bmesh.new()
pts = []
for (ccx, ccz, a0) in [(sw / 2 - sr, sh / 2 - sr, 0), (-sw / 2 + sr, sh / 2 - sr, 90), (-sw / 2 + sr, -sh / 2 + sr, 180), (sw / 2 - sr, -sh / 2 + sr, 270)]:
    for i in range(17):
        t = math.radians(a0 + 90 * i / 16)
        pts.append((scx + ccx + sr * math.cos(t), scz + ccz + sr * math.sin(t)))
vs = [bm.verts.new((x, fy - 0.0006, z)) for x, z in pts]
f = bm.faces.new(vs)
if f.normal.y > 0:
    f.normal_flip()
smesh = bpy.data.meshes.new("Screen")
bm.to_mesh(smesh)
bm.free()
uvl = smesh.uv_layers.new(name="UVMap")
for loop in smesh.loops:
    co = smesh.vertices[loop.vertex_index].co
    uvl.data[loop.index].uv = ((co.x - (scx - sw / 2)) / sw, (co.z - (scz - sh / 2)) / sh)
scr_mat = bpy.data.materials.new("Screen")
smesh.materials.append(scr_mat)
screen = bpy.data.objects.new("Screen", smesh)
bpy.context.scene.collection.objects.link(screen)
ph.name = "Body"
ph.data.name = "Body"

root = bpy.data.objects.new("Phone", None)
bpy.context.scene.collection.objects.link(root)
ph.parent = root
screen.parent = root

info = {"faces": len(me.polygons), "screen_w": sw, "screen_h": sh, "screen_r": sr,
        "body_w": (max(xs) - min(xs)) * s, "glass_r": r_glass}
print("INFO" + json.dumps(info))

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=True,
    export_texcoords=True, export_normals=True, export_materials="EXPORT",
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14, export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)

# --- previews -------------------------------------------------------------------
sc = bpy.context.scene
w = bpy.data.worlds.new("W")
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("#1c7a4f"), 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.7
sc.world = w
scr_mat.use_nodes = True
scr_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*srgb("#3d2a6e"), 1)
cam = bpy.data.objects.new("C", bpy.data.cameras.new("C"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.lens = 70
for loc, e in [((3, -4, 3), 900), ((-4, 3, 2), 700), ((0, -3, -3), 250)]:
    l = bpy.data.objects.new("L", bpy.data.lights.new("L", "AREA"))
    l.data.energy, l.data.size = e, 3
    l.location = loc
    l.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(l)
sc.render.engine = "CYCLES"
sc.cycles.samples = 40
sc.render.resolution_x, sc.render.resolution_y = 700, 900
for name, loc in [("front", (1.6, -5.2, 0.5)), ("back", (-1.9, 5.2, 0.6)), ("edge", (4.5, -2.2, 1.6))]:
    cam.location = loc
    cam.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = f"{PREV}/fab-{name}.png"
    bpy.ops.render.render(write_still=True)
print("DONE")
