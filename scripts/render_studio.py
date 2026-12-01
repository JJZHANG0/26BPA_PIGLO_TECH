"""Render the PIGLO studio photographs from the editable Blender source.

blender -b assets/blender/piglo.blend -P scripts/render_studio.py
Append '-- hero-studio detail-control' to render selected photographs.
The source .blend is never saved by this script.
"""
from contextlib import contextmanager
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "images"
OUTPUT.mkdir(parents=True, exist_ok=True)
REQUESTED = set(sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else set()
scene = bpy.context.scene
model_objects = [o for o in scene.objects if o.type in {"MESH", "CURVE", "FONT"}]
if not model_objects:
    raise RuntimeError("Open the generated piglo.blend before running the studio script.")

# Work in a separate scene lighting environment, preserving all product materials.
for obj in list(scene.objects):
    if obj.type in {"CAMERA", "LIGHT"}:
        bpy.data.objects.remove(obj, do_unlink=True)

def wants(name):
    return not REQUESTED or name in REQUESTED

def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()

def light(name, position, target, power, width, height, color=(1, 1, 1)):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = power
    data.shape = "RECTANGLE"
    data.size, data.size_y, data.color = width, height, color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    aim(obj, target)
    return obj

def matte(name, color):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = .8
    return material

def group_meshes(name):
    group = bpy.data.objects.get(name)
    if not group:
        raise KeyError(f"Required product component {name} is missing")
    return [obj for obj in [group, *group.children_recursive] if obj.type == "MESH"]

def bounds(name):
    vertices = [obj.matrix_world @ Vector(corner) for obj in group_meshes(name) for corner in obj.bound_box]
    mini = Vector(tuple(min(v[i] for v in vertices) for i in range(3)))
    maxi = Vector(tuple(max(v[i] for v in vertices) for i in range(3)))
    return mini, maxi

def center(name):
    mini, maxi = bounds(name)
    return (mini + maxi) / 2

@contextmanager
def isolated_on_sweep(*group_names):
    """Photograph real modules on the same sweep at their assembled relative heights."""
    geometry = {obj for name in group_names for obj in bpy.data.objects[name].children_recursive}
    old_visibility = {obj: obj.hide_render for obj in model_objects}
    original_floor = floor.location.z
    try:
        for obj in model_objects:
            obj.hide_render = obj not in geometry
        floor.location.z = min(bounds(name)[0].z for name in group_names) - .004
        yield
    finally:
        floor.location.z = original_floor
        for obj, previous in old_visibility.items():
            obj.hide_render = previous

def product_material(starts):
    for prefix in starts:
        matches = [mat for mat in bpy.data.materials if mat.name.lower().startswith(prefix.lower())]
        if matches:
            return matches[0]
    raise KeyError(f"Missing authored material matching {starts}")

scene.render.engine = "CYCLES"
scene.cycles.samples = 36
scene.cycles.adaptive_threshold = .035
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 10
scene.cycles.transmission_bounces = 8
try:
    devices = bpy.context.preferences.addons["cycles"].preferences
    devices.compute_device_type = "METAL"
    devices.refresh_devices()
    if any(device.type == "METAL" for device in devices.devices):
        for device in devices.devices:
            device.use = device.type == "METAL"
        scene.cycles.device = "GPU"
except (TypeError, RuntimeError, KeyError):
    pass

scene.render.resolution_percentage = 100
scene.render.use_border = False
scene.render.use_compositing = False
scene.render.film_transparent = False
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 92
scene.render.image_settings.color_mode = "RGB"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0
world = bpy.data.worlds.new("Studio daylight")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (.78, .81, .85, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = .32
scene.world = world

bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.006))
floor = bpy.context.object
floor.name = "Studio sweep"
floor_mat = matte("Studio warm grey", (.62, .591, .54))
floor.data.materials.append(floor_mat)

light("Window key", (-4.5,-3,7), (0,0,.8), 700, 4, 4.7, (1,.956,.87))
light("Brushed edge strip", (2.5,3.2,5), (0,0,1), 780, 4.5, 1.3, (.88,.94,1))
light("Upright softbox", (4,-3.8,3.5), (0,0,1.2), 210, 2, 4.3)
light("Tank edge strip", (-4,2.3,3), (-1,0,1), 160, .7, 3.5)

camera_data = bpy.data.cameras.new("Studio portrait lens")
camera = bpy.data.objects.new("Studio camera", camera_data)
scene.collection.objects.link(camera)
scene.camera = camera

def take(name, target, angle, width, size):
    if not wants(name):
        return
    target = Vector(target)
    camera_data.type = "PERSP"
    camera_data.lens = 75
    camera_data.sensor_fit = "HORIZONTAL"
    camera_data.sensor_width = 36
    camera.location = target + Vector(angle).normalized() * (width * camera_data.lens / camera_data.sensor_width)
    aim(camera, target)
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = str(OUTPUT / (name + ".webp"))
    print(f"Rendering {name}", flush=True)
    bpy.ops.render.render(write_still=True)

def whole(name, field_width, size):
    take(name, (0,0,1.22), (-.56,-1,.48), field_width, size)

whole("hero-studio", 6.2, (1440, 972))
whole("finish-white", 5.85, (860, 645))
if wants("detail-chamber"):
    focus = center("Chamber_Rim")
    take("detail-chamber", focus + Vector((.09,0,-.12)), (-.36,-.76,.9), 2.95, (960,640))
if wants("detail-control"):
    focus = center("Knob_Top")
    take("detail-control", focus + Vector((-.05,-.03,-.1)), (.4,-.75,.60), 1.85, (960,640))
if wants("detail-window"):
    focus = center("Observation_Window")
    take("detail-window", focus + Vector((0,-.18,-.14)), (-.8,-.90,.23), 2.65, (960,640))

# Module plates use authored geometry and preserve the relationship between stacked parts.
if wants("detail-reserve"):
    with isolated_on_sweep("Water_Reservoir"):
        focus = center("Water_Reservoir")
        take("detail-reserve", focus, (-.43, -1, .81), 2.57, (960,640))

@contextmanager
def wash_section(focus, direction):
    """Remove the camera-facing half of the bath and fluid for an impeller section."""
    normal = Vector(direction).normalized()
    bpy.ops.mesh.primitive_cube_add(size=2, location=focus + normal * 1.88)
    tool = bpy.context.object
    tool.name = "Temporary studio section plane"
    tool.scale = (2, 3, 3)
    tool.rotation_euler = normal.to_track_quat("X", "Z").to_euler()
    tool.hide_render = True
    modifiers = []
    try:
        for name in ("Wash_bath_wall", "Wash_bath_shoulder", "Wash_water"):
            obj = bpy.data.objects[name]
            cut = obj.modifiers.new("Studio cutaway", "BOOLEAN")
            cut.object = tool
            cut.operation = "DIFFERENCE"
            cut.solver = "EXACT"
            modifiers.append((obj, cut))
        yield
    finally:
        for obj, cut in modifiers:
            obj.modifiers.remove(cut)
        bpy.data.objects.remove(tool, do_unlink=True)


if wants("detail-agitator"):
    with isolated_on_sweep("Wash_Zone", "Lower_Agitator"):
        focus = center("Wash_Zone")
        with wash_section(focus, (-.65, -.95, 0)):
            take("detail-agitator", focus, (-.65, -.95, .92), 2.58, (960,640))

if wants("detail-drawer"):
    drawer = bpy.data.objects["Sedimentation_Tank"]
    assembled = drawer.location.copy()
    try:
        drawer.location.x -= 1.85
        bpy.context.view_layer.update()
        focus = center("Sedimentation_Tank") + Vector((.16, 0, .09))
        take("detail-drawer", focus, (-.94, -.87, .87), 3.24, (960,640))
    finally:
        drawer.location = assembled
        bpy.context.view_layer.update()

if wants("finish-black"):
    tint = {
        "ABS_Shell": (.034,.033,.032),
        "AL_Trim": (.18,.16,.145),
        "AL_Dial": (.15,.145,.14),
        "INK_Wordmark": (.48,.46,.42),
    }
    saved = {}
    for name, color in tint.items():
        material = product_material([name])
        socket = material.node_tree.nodes.get("Principled BSDF").inputs["Base Color"]
        saved[name] = tuple(socket.default_value)
        socket.default_value = (*color,1)
    whole("finish-black", 5.85, (860,645))
    for name, color in saved.items():
        product_material([name]).node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = color

# Identical thickness and lighting make the five material samples comparable.
MATERIALS = {
    "abs": ["ABS_Shell"],
    "pc": ["PC_"],
    "pp": ["PP_Reservoir"],
    "aluminum": ["AL_Dial"],
    "silicone": ["SIL_Graphite"],
}
if any(wants("material-" + key) for key in MATERIALS):
    for obj in model_objects:
        obj.hide_render = True
    bpy.ops.mesh.primitive_uv_sphere_add(segments=112, ring_count=64, radius=.88, location=(0,0,.69))
    sample = bpy.context.object
    sample.name = "Material lens"
    sample.scale = (1,1,.785)
    for face in sample.data.polygons:
        face.use_smooth = True
    for key, prefixes in MATERIALS.items():
        name = "material-" + key
        if not wants(name):
            continue
        material = product_material(prefixes)
        sample.data.materials.clear()
        sample.data.materials.append(material)
        take(name, (0,0,.58), (-.32,-1,.61), 2.52, (448,448))
