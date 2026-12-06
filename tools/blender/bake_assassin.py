"""Bake the existing body UVs, then replace only its GLB image and material flags.

blender -b --python-exit-code 1 -P tools/blender/bake_assassin.py
Geometry, weights, joints, animations and accessory vertex colours stay byte-identical.
"""
import hashlib
import json
import struct
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'game/styles/blender/assets/assassin.glb'
DEST = SOURCE.with_name('assassin_baked.glb')
OUT = ROOT / 'docs/assassin-art/styles/blender/bake'


def read_glb(path):
    data = path.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20+size]), bytearray(data[28+size:])


def write_glb(doc, binary, path):
    binary += b'\0' * (-len(binary) % 4)
    doc['buffers'][0]['byteLength'] = len(binary)
    packed = json.dumps(doc, separators=(',', ':')).encode()
    packed += b' ' * (-len(packed) % 4)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28+len(packed)+len(binary))
                     + struct.pack('<I4s', len(packed), b'JSON') + packed
                     + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def bake():
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SOURCE), bone_heuristic='BLENDER')
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 64
    scene.cycles.seed = 7
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    for obj in scene.objects:
        if obj.type == 'ARMATURE':
            obj.animation_data_clear()
            obj.data.pose_position = 'REST'
    # Broad neutral sky + a top softbox: shade folds without choosing a world-facing side.
    world = bpy.data.worlds.new('Neutral bake sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = .65
    scene.world = world
    light = bpy.data.lights.new('Top softbox', 'AREA')
    light.energy = 160
    light.shape = 'DISK'
    light.size = 5
    lamp = bpy.data.objects.new(light.name, light)
    scene.collection.objects.link(lamp)
    lamp.location = (0, 0, 5)
    lamp.rotation_euler = (Vector((0, 0, 1))-lamp.location).to_track_quat('-Z', 'Y').to_euler()
    body = bpy.data.objects['Body']
    image = bpy.data.images.new('assassin-baked-diffuse', width=1024, height=1024)
    image.colorspace_settings.name = 'sRGB'
    mat = body.active_material
    target = mat.node_tree.nodes.new('ShaderNodeTexImage')
    target.image = image
    mat.node_tree.nodes.active = target
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = True
    scene.render.bake.margin = 4
    bpy.ops.object.bake(type='DIFFUSE')
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = 95
    texture = OUT / 'body-baked.jpg'
    image.save_render(str(texture), scene=scene)

    doc, binary = read_glb(SOURCE)
    # Replace the original JPEG in place, shifting later bufferView offsets only.
    view = doc['bufferViews'][doc['images'][0]['bufferView']]
    start, old_size = view.get('byteOffset', 0), view['byteLength']
    old_padded = (old_size+3)//4*4
    jpg = texture.read_bytes()
    padded = jpg + b'\0' * (-len(jpg) % 4)
    binary[start:start+old_padded] = padded
    delta = len(padded)-old_padded
    view['byteLength'] = len(jpg)
    for other in doc['bufferViews']:
        if other is not view and other.get('byteOffset', 0) > start:
            other['byteOffset'] += delta
    doc['images'][0]['name'] = 'assassin-baked-diffuse'
    for material in doc['materials']:
        material.setdefault('extensions', {})['KHR_materials_unlit'] = {}
    doc.setdefault('extensionsUsed', []).append('KHR_materials_unlit')
    doc.setdefault('extensionsRequired', []).append('KHR_materials_unlit')
    write_glb(doc, binary, DEST)
    record = dict(
        source=str(SOURCE.relative_to(ROOT)), destination=str(DEST.relative_to(ROOT)),
        source_sha256=hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
        destination_sha256=hashlib.sha256(DEST.read_bytes()).hexdigest(),
        blender=bpy.app.version_string, engine='Cycles CPU', samples=64, seed=7,
        bake='DIFFUSE: color + direct + indirect', pose='REST',
        world_strength=.65, softbox_watts=160, softbox_size=5, softbox_position=[0, 0, 5],
        texture=[1024, 1024], jpeg_quality=95, bytes=DEST.stat().st_size,
        body='Existing UVs, baked illumination and self-occlusion',
        accessories='Original vertex pigments, unlit; no new texture or geometry',
        tripo_credits_spent=0)
    (OUT / 'blender-bake.json').write_text(json.dumps(record, ensure_ascii=False, indent=2)+'\n')
    print(json.dumps(record, ensure_ascii=False))


if __name__ == '__main__':
    bake()
