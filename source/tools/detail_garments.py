"""Add buttons, contrast ribbing and a brand wordmark to garment copies.

Runs in headless Blender. Reads the untouched converted GLBs from
/tmp/opencode/raw, writes detailed GLBs to /tmp/opencode/detail.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

RAW = "/tmp/opencode/raw"
OUT = "/tmp/opencode/detail"
FONT = "/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-Bold.otf"
os.makedirs(OUT, exist_ok=True)

# sRGB palette converted to linear: GREEN #35584F, CHALK #F7F5EF,
# BRASS #C2A36B, SHADOW #2B3433, HORN #1A1410.
GREEN = (0.0356, 0.0976, 0.0782)
CHALK = (0.9301, 0.9131, 0.8632)
BRASS = (0.5395, 0.3663, 0.1470)
SHADOW = (0.0242, 0.0343, 0.0331)
HORN = (0.0103, 0.0070, 0.0052)

VARIANTS = {
    "camisa-01": {
        "source": "camisa-01.glb",
        "collar": "Copy 1",
        "collar_color": GREEN,
        "print_color": GREEN,
        "chest": (0.062, 0.126, 0.058),
        "back": None,
        "buttons": None,
    },
    "camisa-02": {
        "source": "camisa-02.glb",
        "collar": "Copy 1",
        "collar_color": CHALK,
        "print_color": CHALK,
        "chest": (0.062, 0.132, 0.052),
        "back": (0.0, 0.095, 0.185),
        "buttons": None,
    },
    "polo-01": {
        "source": "polo-01.glb",
        "collar": "Rib_2X2",
        "collar_color": CHALK,
        "print_color": BRASS,
        "chest": (0.060, 0.128, 0.056),
        "back": None,
        "buttons": {"count": 4, "metal": True},
    },
    "polo-02": {
        "source": "polo-02.glb",
        "collar": "Rib_2X2",
        "collar_color": SHADOW,
        "print_color": CHALK,
        "chest": (0.060, 0.128, 0.050),
        "back": (0.0, 0.095, 0.170),
        "buttons": {"count": 4, "metal": False},
    },
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_garment(path):
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    garment = max(meshes, key=lambda o: len(o.data.vertices))
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = garment
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action="DESELECT")
    return garment


def find_material(obj, needle):
    for m in obj.data.materials:
        if m and needle.lower() in m.name.lower():
            return m
    return None


def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def solid_collar(mat, color):
    bsdf = principled(mat)
    for link in list(mat.node_tree.links):
        if link.to_socket == bsdf.inputs["Base Color"]:
            mat.node_tree.links.remove(link)
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Roughness" in bsdf.inputs and not bsdf.inputs["Roughness"].is_linked:
        bsdf.inputs["Roughness"].default_value = 0.82
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.3


def new_material(name, color, rough=0.78, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = principled(m)
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def add_text(garment, name, body, target_width, x, z, side, mat, levels=2):
    bpy.ops.object.text_add(location=(0, 0, 0))
    obj = bpy.context.object
    obj.name = name
    obj.data.body = body
    obj.data.font = bpy.data.fonts.load(FONT)
    obj.data.size = 0.02
    obj.data.extrude = 0.00045
    obj.data.bevel_depth = 0.00008
    obj.data.bevel_resolution = 1
    obj.data.align_x = "CENTER"
    obj.data.align_y = "CENTER"
    obj.data.space_character = 1.16
    obj.rotation_euler = (math.pi / 2, 0, math.pi if side == "back" else 0)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    while obj.data.uv_layers:
        obj.data.uv_layers.remove(obj.data.uv_layers[0])
    scale = target_width / max(obj.dimensions.x, 1e-6)
    obj.scale = (scale, scale, scale)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.location = (x, 0.0, z)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)

    sub = obj.modifiers.new("sub", "SUBSURF")
    sub.subdivision_type = "SIMPLE"
    sub.levels = levels
    sub.render_levels = levels
    bpy.ops.object.modifier_apply(modifier=sub.name)

    # Conform the flat wordmark to the garment surface, keeping the extrusion.
    min_y = min(v.co.y for v in obj.data.vertices)
    outward = -1.0 if side == "front" else 1.0
    origin_y = -1.0 if side == "front" else 1.0
    direction = Vector((0, -outward, 0))
    for v in obj.data.vertices:
        hit, loc, nor, idx = garment.ray_cast(Vector((v.co.x, origin_y, v.co.z)), direction)
        if hit:
            depth = v.co.y - min_y
            v.co.y = loc.y + outward * (0.0016 + depth)
    obj.data.update()

    # Orient faces outward.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    if obj.data.polygons:
        avg = sum((p.normal for p in obj.data.polygons), Vector()) / len(obj.data.polygons)
        if avg.y * outward < 0:
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.to_mesh(obj.data)
            bm.free()

    obj.data.materials.append(mat)
    return obj


def button_material(metal):
    if metal:
        return new_material("NORTE_laton", (0.72, 0.58, 0.33), rough=0.28, metal=1.0)
    return new_material("NORTE_cuerno", (0.07, 0.06, 0.05), rough=0.38, metal=0.0)


def add_button(garment, loc, nor, metal, index, base_mat, inlay_mat, radius=0.0066):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=0.0026, location=(0, 0, 0))
    body = bpy.context.object
    body.name = f"Boton_{index}"
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = body.modifiers.new("bev", "BEVEL")
    bevel.width = 0.0007
    bevel.segments = 2
    bpy.ops.object.modifier_apply(modifier=bevel.name)

    bpy.ops.mesh.primitive_torus_add(major_radius=radius * 0.84, minor_radius=0.00042,
                                     major_segments=40, minor_segments=8, location=(0, 0, 0))
    rim = bpy.context.object
    rim.name = f"Boton_rim_{index}"
    rim.location.z = 0.00105
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)

    # Embossed NORTE chevron mark on the face of the button.
    w, h, t = radius * 0.34, radius * 0.30, radius * 0.095
    pts = [(-w, -h * 0.35), (0.0, h), (w, -h * 0.35),
           (w - t, -h * 0.35), (0.0, h - t * 1.6), (-w + t, -h * 0.35)]
    z0, z1 = 0.00128, 0.00160
    verts = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    faces = [tuple(range(5, -1, -1)), tuple(range(6, 12))]
    for i in range(6):
        j = (i + 1) % 6
        faces.append((i, j, j + 6, i + 6))
    mesh = bpy.data.meshes.new(f"Boton_mark_{index}")
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mark = bpy.data.objects.new(f"Boton_mark_{index}", mesh)
    bpy.context.scene.collection.objects.link(mark)
    bpy.context.view_layer.objects.active = mark
    mark.select_set(True)

    bpy.ops.object.select_all(action="DESELECT")
    for o in (body, rim, mark):
        o.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    btn = bpy.context.object
    btn.name = f"Boton_{index}"

    btn.data.materials.clear()
    btn.data.materials.append(base_mat)
    btn.data.materials.append(inlay_mat)
    # The mark is the last joined component: those faces sit on top of the face plane.
    top = max(p.center.z for p in btn.data.polygons)
    for p in btn.data.polygons:
        p.material_index = 0
    for p in btn.data.polygons:
        c = p.center
        if c.z > 0.00155 and (c.x * c.x + c.y * c.y) < (radius * 0.62) ** 2:
            p.material_index = 1

    btn.location = loc + nor * 0.0016
    btn.rotation_euler = nor.to_track_quat("Z", "Y").to_euler()
    bpy.context.view_layer.objects.active = btn
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return btn


def build(name, cfg):
    reset()
    garment = import_garment(os.path.join(RAW, cfg["source"]))

    collar = find_material(garment, cfg["collar"])
    if collar:
        solid_collar(collar, cfg["collar_color"])

    print_mat = new_material(f"NORTE_print_{name}", cfg["print_color"], rough=0.72)
    if cfg.get("chest"):
        x, z, w = cfg["chest"]
        add_text(garment, f"{name}_chest", "NORTE", w, x, z, "front", print_mat, levels=2)
    if cfg.get("back"):
        x, z, w = cfg["back"]
        add_text(garment, f"{name}_back", "NORTE", w, x, z, "back", print_mat, levels=2)

    if cfg.get("buttons"):
        metal = cfg["buttons"]["metal"]
        count = cfg["buttons"]["count"]
        base_mat = new_material(f"NORTE_boton_{name}", BRASS if metal else HORN,
                                rough=0.26 if metal else 0.34, metal=1.0 if metal else 0.0)
        inlay_mat = new_material(f"NORTE_marca_{name}", GREEN if metal else CHALK,
                                 rough=0.42 if metal else 0.55, metal=0.7 if metal else 0.0)
        zs = [0.246, 0.220, 0.194, 0.168][:count]
        made = []
        for i, z in enumerate(zs):
            hit, loc, nor, idx = garment.ray_cast(Vector((0, -1.0, z)), Vector((0, 1.0, 0)))
            if hit:
                made.append(add_button(garment, loc, nor, metal, i, base_mat, inlay_mat))
            else:
                print(f"WARN button {i} no hit at z={z}")
        if made:
            bpy.ops.object.select_all(action="DESELECT")
            for b in made:
                b.select_set(True)
            bpy.context.view_layer.objects.active = made[0]
            bpy.ops.object.join()
            bpy.context.object.name = f"{name}_botones"

    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = garment
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_apply=True, export_materials="EXPORT",
                              export_image_format="AUTO", export_yup=True)
    print("EXPORTED", path, os.path.getsize(path))


if __name__ == "__main__":
    names = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(VARIANTS)
    for n in names:
        build(n, VARIANTS[n])
