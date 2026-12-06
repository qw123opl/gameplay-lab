"""Add accessory joints in Blender; retain the original glTF animation/mesh payloads.

Run with Blender 5.3: blender -b --python-exit-code 1 -P tools/blender/build_follow_bones.py
The same main() is callable through Blender MCP. No source asset is overwritten.
"""
import hashlib
import json
import math
import struct
from collections import Counter
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'game/styles/blender/assets/assassin.glb'
OUTPUT = SOURCE.with_name('assassin_v2.glb')
REPORT = ROOT / 'docs/assassin-art/styles/blender/follow-bones'
LINKS = [
    # A rigid hat needs one hinge, using the existing head as the anchor link.
    ('HatFollow', 'DEF-head', (0, -.055, 1.98), (0, -.055, 2.10)),
    ('SheathFollow', 'DEF-spine.003', (.15, .16, 1.50), (.08, .16, 1.40)),
    ('SheathTip', 'SheathFollow', (.08, .16, 1.40), (-.28, .16, .96)),
]


class Asset:
    def __init__(self, data):
        length = struct.unpack_from('<I', data, 12)[0]
        self.doc = json.loads(data[20:20+length])
        self.bin = bytearray(data[28+length:])

    def array(self, index):
        a = self.doc['accessors'][index]
        v = self.doc['bufferViews'][a['bufferView']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        dtype = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        assert 'byteStride' not in v and 'sparse' not in a
        return np.frombuffer(self.bin, dtype, a['count']*width,
                             v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, width).copy()

    def add(self, values, kind, component=5126):
        data = np.asarray(values, dtype={5123: '<u2', 5126: '<f4'}[component])
        self.bin.extend(b'\0'*(-len(self.bin) % 4))
        views, acc = self.doc['bufferViews'], self.doc['accessors']
        views.append(dict(buffer=0, byteOffset=len(self.bin), byteLength=data.nbytes))
        self.bin.extend(data.tobytes())
        acc.append(dict(bufferView=len(views)-1, componentType=component, count=len(data), type=kind))
        return len(acc)-1

    def save(self, path):
        self.bin.extend(b'\0'*(-len(self.bin) % 4))
        self.doc['buffers'][0]['byteLength'] = len(self.bin)
        data = json.dumps(self.doc, separators=(',', ':')).encode()
        data += b' '*(-len(data) % 4)
        path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28+len(data)+len(self.bin))
                         + struct.pack('<I4s', len(data), b'JSON') + data
                         + struct.pack('<I4s', len(self.bin), b'BIN\0') + self.bin)


def components(mesh):
    """Weld only an adjacency map: never modify source vertices, normals or UV seams."""
    parent = list(range(len(mesh.vertices)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    def join(a, b):
        parent[find(a)] = find(b)

    tree = KDTree(len(parent))
    for v in mesh.vertices:
        tree.insert(v.co, v.index)
    tree.balance()
    for v in mesh.vertices:
        for _, j, _ in tree.find_range(v.co, 1e-5):
            join(v.index, j)
    for edge in mesh.edges:
        join(*edge.vertices)
    groups = {}
    for i in range(len(parent)):
        groups.setdefault(find(i), []).append(i)
    return sorted(groups.values(), key=len, reverse=True)


def main():
    original = SOURCE.read_bytes()
    asset = Asset(original)
    # Changing the startup file invalidates an MCP timer's UI context. Use a new
    # scene instead; this also leaves any open user scene intact.
    bpy.context.window.scene = bpy.data.scenes.new('AssassinFollowBuild')
    bpy.ops.import_scene.gltf(filepath=str(SOURCE), bone_heuristic='BLENDER')
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    body = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.split('.')[0] == 'Body')
    # Blender's importer adds a bone display Icosphere in a non-scene collection.
    inventory = []
    selected = {'hat': [], 'sheath': []}
    for ids in components(body.data):
        xyz = np.array([body.data.vertices[i].co[:] for i in ids])
        lo, hi = xyz.min(0), xyz.max(0)
        weights = Counter()
        for i in ids:
            for g in body.data.vertices[i].groups:
                if g.weight > 1e-6:
                    weights[body.vertex_groups[g.group].name] += g.weight
        role = 'hat' if lo[2] > 1.83 and set(weights) == {'DEF-head'} else (
            'sheath' if lo[1] > .12 and set(weights) == {'DEF-spine.003'} else 'body/coat/limbs')
        if role in selected:
            selected[role].extend(ids)
        inventory.append(dict(role=role, vertices=len(ids), bounds=[lo.tolist(), hi.tolist()],
                              weights=dict(weights.most_common())))
    assert len([c for c in inventory if c['role'] == 'hat']) == 3
    assert len([c for c in inventory if c['role'] == 'sheath']) == 1
    assert len(rig.data.bones) == 57
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, parent, head, tail in LINKS:
        bone = rig.data.edit_bones.new(name)
        bone.parent = rig.data.edit_bones[parent]
        bone.head, bone.tail = head, tail
        bone.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    assert len(rig.data.bones) == 60
    for role, bone in [('hat', 'HatFollow'), ('sheath', 'SheathTip')]:
        ids = selected[role]
        for group in body.vertex_groups:
            group.remove(ids)
        body.vertex_groups.new(name=bone).add(ids, 1, 'REPLACE')

    # Export the added Blender rest joints into the existing glTF container directly.
    # A full importer/exporter round trip resamples all 13 actions and changes normals;
    # retaining their exact binary payload is essential for the approved FX timings.
    nodes = asset.doc['nodes']
    names = {n['name']: i for i, n in enumerate(nodes)}
    parents = {child: i for i, n in enumerate(nodes) for child in n.get('children', [])}

    def world(i):
        n = nodes[i]
        if 'matrix' in n:
            local = Matrix(np.array(n['matrix']).reshape(4, 4).T)
        else:
            q = n.get('rotation', (0, 0, 0, 1))
            local = Matrix.LocRotScale(Vector(n.get('translation', (0, 0, 0))),
                                      Quaternion((q[3], *q[:3])), Vector(n.get('scale', (1, 1, 1))))
        return world(parents[i]) @ local if i in parents else local

    convert = Matrix.Rotation(-math.pi/2, 4, 'X')
    skin = asset.doc['skins'][0]
    inverse = asset.array(skin['inverseBindMatrices'])
    for name, parent, _, _ in LINKS:
        matrix = convert @ rig.matrix_world @ rig.data.bones[name].matrix_local
        local = world(names[parent]).inverted() @ matrix
        pos, rot, scale = local.decompose()
        nodes.append(dict(name=name, translation=list(pos), rotation=[rot.x, rot.y, rot.z, rot.w],
                          scale=list(scale)))
        index = len(nodes)-1
        nodes[names[parent]].setdefault('children', []).append(index)
        parents[index] = names[parent]
        names[name] = index
        skin['joints'].append(index)
        inverse = np.vstack([inverse, np.asarray(matrix.inverted()).T.reshape(1, 16)])
    skin['inverseBindMatrices'] = asset.add(inverse, 'MAT4')
    primitive = next(m for m in asset.doc['meshes'] if m['name'] == 'Body')['primitives'][0]
    attrs = primitive['attributes']
    positions = asset.array(attrs['POSITION'])
    joints, weights = asset.array(attrs['JOINTS_0']), asset.array(attrs['WEIGHTS_0'])
    # The importer preserves primitive order when merge_vertices is false (the default).
    assert len(positions) == len(body.data.vertices)
    for i, p in enumerate(positions):
        assert (Vector((float(p[0]), -float(p[2]), float(p[1])))-body.data.vertices[i].co).length < 2e-6
    for role, name in [('hat', 'HatFollow'), ('sheath', 'SheathTip')]:
        joints[selected[role]] = [skin['joints'].index(names[name]), 0, 0, 0]
        weights[selected[role]] = [1, 0, 0, 0]
    attrs['JOINTS_0'] = asset.add(joints, 'VEC4', 5123)
    attrs['WEIGHTS_0'] = asset.add(weights, 'VEC4')
    asset.doc.setdefault('extras', {})['followBones'] = dict(
        version=2, solver='character.js spring', sourceSha256=hashlib.sha256(original).hexdigest(),
        chains=[['DEF-head', 'HatFollow'], ['DEF-spine.003', 'SheathFollow', 'SheathTip']])
    asset.save(OUTPUT)
    assert SOURCE.read_bytes() == original
    REPORT.mkdir(parents=True, exist_ok=True)
    report = dict(sourceSha256=hashlib.sha256(original).hexdigest(),
                  outputSha256=hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
                  bytes=OUTPUT.stat().st_size, bonesBefore=57, bonesAfter=60,
                  meshes=[m['name'] for m in asset.doc['meshes']],
                  actions=[a['name'] for a in asset.doc['animations']],
                  assignedVertices={k: len(v) for k, v in selected.items()}, bodyComponents=inventory,
                  robe='Unchanged: largest connected island joins coat, torso, hood and upper arms.')
    (REPORT/'inventory.json').write_text(json.dumps(report, indent=2)+'\n')
    # Reimport the deliverable so the Blender scene shows exactly what ships.
    bpy.context.window.scene = bpy.data.scenes.new('AssassinFollowDeliverable')
    bpy.ops.import_scene.gltf(filepath=str(OUTPUT), bone_heuristic='BLENDER')
    print(json.dumps({k: v for k, v in report.items() if k != 'bodyComponents'}, indent=2))


if __name__ == '__main__':
    main()
