import bpy, math, os, sys
from mathutils import Vector

OUT = "/tmp/opencode/detail_previews"
os.makedirs(OUT, exist_ok=True)
models = sys.argv[sys.argv.index("--") + 1:]


def studio(scene, center, size):
    world = bpy.data.worlds.new("Studio")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.72, 0.74, 0.75, 1)
    bg.inputs["Strength"].default_value = 0.8

    def area(loc, power, size_l=2.0):
        data = bpy.data.lights.new("Key", "AREA")
        data.energy = power
        data.shape = "DISK"
        data.size = size_l
        obj = bpy.data.objects.new("Key", data)
        scene.collection.objects.link(obj)
        obj.location = loc
        obj.rotation_euler = (center - obj.location).to_track_quat("-Z", "Y").to_euler()
        return obj

    area(center + Vector((-1.2, -1.4, 1.6)), 26, 2.2)
    area(center + Vector((1.4, -0.6, 0.8)), 13, 1.6)
    area(center + Vector((0.0, 1.2, 1.0)), 19, 2.0)


for model in models:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=model)
    name = os.path.splitext(os.path.basename(model))[0]

    meshes = [o for o in scene.objects if o.type == "MESH"]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    mn = Vector(tuple(min(p[i] for p in pts) for i in range(3)))
    mx = Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    center = (mn + mx) / 2.0
    size = max(mx - mn)
    studio(scene, center, size)

    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam_data.type = "ORTHO"

    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = 720
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    if hasattr(scene, "eevee"):
        scene.eevee.taa_render_samples = 32

    views = [
        ("front", Vector((0.0, -1.0, 0.10)), size * 1.32, center),
        ("three_quarter", Vector((0.85, -1.0, 0.22)), size * 1.32, center),
        ("back", Vector((0.0, 1.0, 0.10)), size * 1.32, center),
        ("chest", Vector((0.0, -1.0, 0.05)), size * 0.42,
         Vector((0.0, -0.10, mn.z + (mx.z - mn.z) * 0.78))),
    ]
    if name.startswith("polo"):
        views.append(("botones", Vector((0.0, -1.0, 0.06)), 0.095,
                      Vector((0.0, -0.09, 0.208))))
    for label, direction, scale, target in views:
        cam_data.ortho_scale = scale
        cam.location = target + direction.normalized() * size * 2.6
        cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(OUT, f"{name}_{label}.png")
        bpy.ops.render.render(write_still=True)
        print("rendered", scene.render.filepath)
