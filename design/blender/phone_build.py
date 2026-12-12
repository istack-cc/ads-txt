import bpy, bmesh, math, sys
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1]
PREVIEW = sys.argv[sys.argv.index("--") + 2]

# wipe scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

W, H, D = 0.78, 1.6, 0.084
R = 0.118          # corner radius
SEG = 16           # segments per corner


def rr_points(w, h, r, seg=SEG, n=4.0):
    """Rounded rect outline with superellipse ('continuous') corners, CCW."""
    pts = []
    cs = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]
    for cx, cy, a0 in cs:
        for i in range(seg + 1):
            t = math.radians(a0 + 90 * i / seg)
            c, s = math.cos(t), math.sin(t)
            x = cx + r * math.copysign(abs(c) ** (2 / n), c)
            y = cy + r * math.copysign(abs(s) ** (2 / n), s)
            pts.append((x, y))
    return pts


def material(name, color, rough, metal=0.0, coat=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
    return m


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


M_FRAME = material("Frame", srgb("#c9bfa9"), 0.22, 1.0)
M_GLASS = material("FrontGlass", srgb("#050706"), 0.04, 0.0, 1.0)
M_SCREEN = material("Screen", srgb("#0c0f0d"), 0.3)
M_BACK = material("Back", srgb("#f1ece1"), 0.42, 0.0, 0.6)
M_ISLAND = material("Island", srgb("#e2dccd"), 0.08, 0.0, 1.0)
M_RING = material("LensRing", srgb("#b9b09c"), 0.18, 1.0)
M_LENS = material("Lens", srgb("#06090a"), 0.03, 0.0, 1.0)
M_LENS_IN = material("LensInner", srgb("#1b2a33"), 0.08, 0.6)
M_DARK = material("Dark", srgb("#0a0c0b"), 0.6)
M_FLASH = material("Flash", srgb("#f3ead2"), 0.35)


def obj_from_bm(name, bm, mat, smooth=True, sharp_deg=32):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(sharp_deg))
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def slab(name, w, h, r, depth, z0, mat, bevel=0.0, bseg=6, bevel_front=True, bevel_back=True, seg=SEG):
    """Rounded-rect prism from z0 to z0+depth, beveled cap edges."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in rr_points(w, h, r, seg)]
    f = bm.faces.new(vs)
    if f.normal.z > 0:
        f.normal_flip()
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, depth))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        edges = []
        for e in bm.edges:
            zs = [v.co.z for v in e.verts]
            on_front = all(abs(z - (z0 + depth)) < 1e-6 for z in zs)
            on_back = all(abs(z - z0) < 1e-6 for z in zs)
            if (on_front and bevel_front) or (on_back and bevel_back):
                edges.append(e)
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=bseg, profile=0.5, affect="EDGES", clamp_overlap=True)
    return obj_from_bm(name, bm, mat)


def planar_uv(ob, flip_u=False):
    me = ob.data
    uv = me.uv_layers.new(name="UVMap")
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        u = (co.x - x0) / (x1 - x0)
        uv.data[loop.index].uv = (1 - u if flip_u else u, (co.y - y0) / (y1 - y0))


def cyl(name, r, depth, z0, x, y, mat, bevel=0.0, seg=64):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=depth)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, z0 + depth / 2))
    if bevel > 0:
        edges = [e for e in bm.edges if all(abs(abs(v.co.z - (z0 + depth / 2)) - depth / 2) < 1e-6 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=4, profile=0.5, affect="EDGES", clamp_overlap=True)
    return obj_from_bm(name, bm, mat, sharp_deg=40)


parts = []
# ---- body / frame -------------------------------------------------------
parts.append(slab("Frame", W, H, R, D, -D / 2, M_FRAME, bevel=0.013, bseg=8))

# ---- front glass + screen ----------------------------------------------
GT = 0.0045
parts.append(slab("FrontGlass", W - 0.012, H - 0.012, R - 0.006, GT, D / 2 - 0.0015, M_GLASS, bevel=0.0035, bseg=5, bevel_back=False))
front = D / 2 - 0.0015 + GT
BZ = 0.024
scr = slab("Screen", W - 2 * BZ, H - 2 * BZ, R - BZ + 0.004, 0.0004, front + 0.0002, M_SCREEN, smooth=False) if False else None
# screen: single flat n-gon so UVs map cleanly
bm = bmesh.new()
vs = [bm.verts.new((x, y, front + 0.0004)) for x, y in rr_points(W - 2 * BZ, H - 2 * BZ, R - BZ + 0.004)]
bm.faces.new(vs)
scr = obj_from_bm("Screen", bm, M_SCREEN, smooth=False)
planar_uv(scr)
parts.append(scr)

# ---- back glass (takes the icon texture) -------------------------------
back = slab("Back", W - 0.012, H - 0.012, R - 0.006, GT, -D / 2 + 0.0015 - GT, M_BACK, bevel=0.0035, bseg=5, bevel_front=False)
planar_uv(back, flip_u=True)
parts.append(back)
back_z = -D / 2 + 0.0015 - GT

# ---- camera island (top-left seen from the back = +x) -------------------
IS, IR, IH = 0.33, 0.085, 0.011
icx, icy = W / 2 - 0.05 - IS / 2, H / 2 - 0.05 - IS / 2
isl = slab("Island", IS, IS, IR, IH, back_z - IH, M_ISLAND, bevel=0.006, bseg=6, bevel_front=False, seg=12)
isl.location = (icx, icy, 0)
parts.append(isl)
iz = back_z - IH  # outer face of island
for i, (dx, dy) in enumerate([(0.072, 0.072), (0.072, -0.072), (-0.072, 0.0)]):
    lx, ly = icx + dx, icy + dy
    parts.append(cyl(f"LensRing{i}", 0.064, 0.016, iz - 0.016, lx, ly, M_RING, bevel=0.004))
    parts.append(cyl(f"Lens{i}", 0.052, 0.0025, iz - 0.0175, lx, ly, M_LENS, seg=48))
    parts.append(cyl(f"LensInner{i}", 0.026, 0.002, iz - 0.0185, lx, ly, M_LENS_IN, seg=32))
parts.append(cyl("Flash", 0.02, 0.002, iz - 0.002, icx - 0.072, icy + 0.1, M_FLASH, seg=32))
parts.append(cyl("Mic", 0.007, 0.0015, iz - 0.0015, icx - 0.072, icy - 0.1, M_DARK, seg=16))


# ---- side buttons --------------------------------------------------------
def button(name, side, y, length, thick=0.028, prot=0.0055):
    bm = bmesh.new()
    pts = rr_points(prot * 2, length, min(prot, length / 2) * 0.99, seg=6, n=2)
    vs = [bm.verts.new((x, yy, -thick / 2)) for x, yy in pts]
    f = bm.faces.new(vs)
    if f.normal.z > 0:
        f.normal_flip()
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, thick))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    edges = [e for e in bm.edges if all(abs(abs(v.co.z) - thick / 2) < 1e-6 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=edges, offset=0.004, segments=4, profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(side * (W / 2 - 0.0015), y, 0))
    return obj_from_bm(name, bm, M_FRAME)


parts.append(button("Power", 1, 0.36, 0.2))
parts.append(button("VolUp", -1, 0.44, 0.13))
parts.append(button("VolDown", -1, 0.27, 0.13))
parts.append(button("Action", -1, 0.62, 0.065))


# ---- bottom: USB-C + speaker holes, antenna lines ----------------------
def bottom_slot(name, x, w, h, mat):
    bm = bmesh.new()
    vs = [bm.verts.new((xx, -H / 2 - 0.0008, zz)) for xx, zz in [(p[0] + x, p[1]) for p in rr_points(w, h, h / 2 * 0.99, seg=8, n=2)]]
    f = bm.faces.new(vs)
    if f.normal.y > 0:
        f.normal_flip()
    return obj_from_bm(name, bm, mat, smooth=False)


parts.append(bottom_slot("USBC", 0.0, 0.085, 0.026, M_DARK))
for k in range(6):
    parts.append(bottom_slot(f"Spk{k}", 0.1 + k * 0.022, 0.011, 0.011, M_DARK))
    parts.append(bottom_slot(f"Mic{k}", -0.1 - k * 0.022, 0.011, 0.011, M_DARK))

for sx in (-1, 1):
    for sy in (-1, 1):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(0.006, 0.0045, D * 0.72), verts=bm.verts)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(sx * (W / 2 + 0.00025 - 0.003), sy * (H / 2 - R - 0.05), 0))
        parts.append(obj_from_bm(f"Antenna{sx}{sy}", bm, M_DARK, smooth=False))

# ---- join everything except Screen and Back (kept separate for textures) --
keep = {"Screen", "Back"}
join = [p for p in parts if p.name not in keep]
for ob in join:
    if any(abs(v) > 0 for v in ob.location):
        from mathutils import Matrix
        ob.data.transform(Matrix.Translation(ob.location))
        ob.location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT")
for ob in join:
    ob.select_set(True)
bpy.context.view_layer.objects.active = join[0]
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = "Body"

root = bpy.data.objects.new("Phone", None)
scene.collection.objects.link(root)
for ob in (body, scr, back):
    ob.parent = root

# ---- export (keep Y-up as modelled: height = +Y, screen faces +Z) -------
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_yup=False,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    use_selection=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=16,
    export_draco_normal_quantization=12,
    export_draco_texcoord_quantization=12,
)

# ---- preview render ------------------------------------------------------
root.rotation_euler = (math.radians(90), 0, math.radians(180 + 32))
cam_d = bpy.data.cameras.new("Cam")
cam_d.lens = 85
cam = bpy.data.objects.new("Cam", cam_d)
scene.collection.objects.link(cam)
cam.location = (2.1, -5.4, 0.7)
direction = Vector((0, 0, 0)) - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
for loc, e, col in [((3, -3, 4), 900, (1, 1, 1)), ((-4, 2, 2), 500, (0.75, 1, 0.85)), ((0, 4, -1), 300, (1, 1, 1))]:
    ld = bpy.data.lights.new("L", "AREA")
    ld.energy = e
    ld.size = 3
    ld.color = col
    lo = bpy.data.objects.new("L", ld)
    lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lo)
world = bpy.data.worlds.new("W")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.2, 0.1, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
scene.world = world
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 48
scene.render.resolution_x = 900
scene.render.resolution_y = 900
scene.render.filepath = PREVIEW
bpy.ops.render.render(write_still=True)
print("DONE", OUT)
