"""Render the existing inkhat asset without modifying it or opening a GUI.

blender --background --threads 2 --python-exit-code 1 --python docs/xian-art/character-design/reference/render_assassin.py
"""
import hashlib
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
SOURCE = ROOT / 'game/styles/blender/assets/assassin_inkhat.glb'
OUT = HERE / 'studio-v2'
OUT.mkdir(exist_ok=True)
digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
scene = bpy.context.scene
for obj in scene.objects:
    if obj.type == 'ARMATURE':
        obj.data.pose_position = 'POSE'
        if obj.animation_data:
            obj.animation_data.action = None
            for track in obj.animation_data.nla_tracks:
                track.mute = True
            action = bpy.data.actions.get('idle')
            if action:
                obj.animation_data.action = action
                obj.animation_data.action_slot = action.slots[0]
scene.frame_set(0)
bpy.context.view_layer.update()
depsgraph = bpy.context.evaluated_depsgraph_get()
points = [obj.matrix_world @ vertex.co for obj in scene.objects if obj.type == 'MESH'
          for vertex in obj.evaluated_get(depsgraph).data.vertices]
body = bpy.data.objects['Body']
texture_nodes = [n for n in body.active_material.node_tree.nodes if n.type == 'TEX_IMAGE']
print('IMPORTED_TEXTURES', [(n.name, n.image.name if n.image else None) for n in texture_nodes])
# Blender's glTF importer can omit EXT_texture_webp. Restore the exact existing
# lossless atlas in this temporary scene only; never edit or export the GLB.
atlas = ROOT/'docs/assassin-art/styles/blender/toon-light/inkhat-albedo.png'
shader = next(n for n in body.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
if not shader.inputs['Base Color'].is_linked:
    texture = body.active_material.node_tree.nodes.new('ShaderNodeTexImage')
    texture.image = bpy.data.images.load(str(atlas))
    body.active_material.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
low = min(p.z for p in points)
high = max(p.z for p in points)
target = Vector((0, 0, (low + high) / 2))
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 2
scene.render.threads_mode = 'FIXED'
scene.render.threads = 2
scene.render.resolution_x = 480
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Neutral studio')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.8, .8, .8, 1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .7
for position in [(-4, -5, 6), (4, 2, 5)]:
    bpy.ops.object.light_add(type='AREA', location=position)
    lamp = bpy.context.object
    lamp.data.energy = 300
    lamp.data.size = 5
    lamp.rotation_euler = (target-lamp.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add()
camera = bpy.context.object
camera.data.type = 'ORTHO'
camera.data.ortho_scale = (high-low)*1.14
scene.camera = camera
views = [('front', (0, -10, 0)), ('back', (0, 10, 0)),
         ('top45', (0, -10, 10))]
for name, direction in views:
    dest = OUT / f'assassin-{name}.png'
    if dest.exists():
        raise FileExistsError(dest)
    camera.location = target+Vector(direction)
    camera.rotation_euler = (target-camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(dest)
    bpy.ops.render.render(write_still=True)
assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == digest
(OUT/'render.json').write_text(json.dumps({
    'source': str(SOURCE.relative_to(ROOT)), 'source_sha256': digest,
    'blender': bpy.app.version_string, 'pose': 'idle frame 0',
    'atlas': str(atlas.relative_to(ROOT)),
    'atlas_sha256': hashlib.sha256(atlas.read_bytes()).hexdigest(),
    'lighting': 'neutral studio; original materials; not game lighting',
    'orthographic_scale': camera.data.ortho_scale,
    'source_bounds_z': [low, high], 'camera_pitch_degrees': [0, 0, 45],
    'background_process': True, 'cpu_threads': 2, 'modified_source': False
}, indent=2)+'\n')
