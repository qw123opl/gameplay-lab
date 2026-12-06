"""Import the fixed c1 source, retaining its UVs and the identity of rigid pieces."""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Vector

from model import packed_rgb

# Source faces +X. The joined head under the two hat pieces ends at z=.460.
SCALE = 2.05 / (.460 + .499755859375)
def aligned(p):
    x, y, z = p
    return Vector((y*SCALE, (-x-.026)*SCALE, (z+.499755859375)*SCALE))


def clean(source):
    bpy.ops.import_scene.gltf(filepath=str(source))
    meshes = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    body = meshes[0]
    body.name = body.data.name = 'Body'
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(body.data)
    bm.free()
    mod = body.modifiers.new('Reserve triangles for the accessories', 'DECIMATE')
    mod.ratio = .85
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # Classify whole connected surfaces before applying the rest-space transform.
    bm = bmesh.new()
    bm.from_mesh(body.data)
    unseen = set(bm.verts)
    roles = {}
    brim = []
    while unseen:
        island = [unseen.pop()]
        for v in island:
            for edge in v.link_edges:
                w = edge.other_vert(v)
                if w in unseen:
                    unseen.remove(w)
                    island.append(w)
        xyz = np.asarray([v.co[:] for v in island])
        lo, hi = xyz.min(axis=0), xyz.max(axis=0)
        if lo[2] > .35:
            role = 'hat'
            if hi[2] < .42:
                brim = island
        elif hi[0] < -.08 and hi[2] > .27:
            role = 'sheath'
        elif hi[2] < 0 and min(abs(lo[1]),abs(hi[1])) > .20:
            role = 'glove'
        elif lo[2] > -.06 and hi[2] < .09:
            role = 'bracer'
        elif hi[2] > .45:
            role = 'coat'
        else:
            role = 'leg'
        roles.update({v.index: role for v in island})
    # A dark lining closes the daylight between the generated radial slats.
    # Trace the actual tilted brim; use a dark texel from the mask for its underside.
    uv = bm.loops.layers.uv.active
    mask = min(bm.verts,key=lambda v:(v.co-Vector((.115,0,.34))).length_squared)
    pigment = mask.link_loops[0][uv].uv.copy()
    rim = []
    for i in range(64):
        angle = math.tau*i/64
        dx,dy = math.cos(angle),math.sin(angle)
        edge = min(brim,key=lambda v:(v.co.x-.221*dx)**2+(v.co.y-.221*dy)**2)
        rim.append(bm.verts.new((.975*edge.co.x,.975*edge.co.y,edge.co.z-.001)))
    apex=bm.verts.new((.009,0,.487))
    for i,v in enumerate(rim):
        face=bm.faces.new((v,rim[(i+1)%len(rim)],apex))
        for loop in face.loops:
            loop[uv].uv=pigment
    bm.verts.index_update()
    roles.update({v.index:'hat' for v in [*rim,apex]})
    bm.to_mesh(body.data)
    bm.free()
    assert set(roles.values()) == {'hat','sheath','coat','glove','bracer','leg'}
    for v in body.data.vertices:
        v.co = aligned(v.co)
    # Source split normals are expressed in the original +X-front coordinate system.
    normals = body.data.attributes.get('custom_normal')
    if normals:
        body.data.attributes.remove(normals)
    body.data.set_sharp_from_angle(angle=math.radians(55))
    for face in body.data.polygons:
        face.use_smooth=True
    body.data.update()
    return body, roles


def color_atlas(body):
    mat = body.active_material
    mat.name = 'c1 dyed cloth and old bamboo'
    tree = mat.node_tree
    shader = tree.nodes.get('Principled BSDF')
    tex = shader.inputs['Base Color'].links[0].from_node
    image = tex.image
    image.colorspace_settings.name='Non-Color'
    image.scale(1024,1024)
    pixels = np.empty(1024*1024*4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    rgb = pixels.reshape((-1,4))[:,:3]
    srgb = rgb.copy()
    r,g,b = srgb.T.copy()
    # Lift the red binding, cool the brighter trim and keep the weave's luminance variation.
    red = np.clip((r-np.maximum(g,b)-.038)/.085,0,1)
    light = np.clip((np.minimum(r,g)-.48)/.25,0,1)*(1-red)
    mid = np.clip((r-.22)/.12,0,1)*(1-light)*(1-red)
    srgb += red[:,None]*[.104,.012,.012] + light[:,None]*[-.048,-.019,.038] + mid[:,None]*[.022,.018,.030]
    srgb = np.clip(srgb,0,1)
    rows=np.rint(255*srgb).astype(np.uint8).reshape((1024,3072))[::-1]
    tex.image=packed_rgb('c1-albedo',1024,1024,b''.join(b'\0'+row.tobytes() for row in rows))
    for node in list(tree.nodes):
        if node not in (shader,tex) and node.type != 'OUTPUT_MATERIAL':
            tree.nodes.remove(node)
    shader.inputs['Metallic'].default_value = 0
    shader.inputs['Roughness'].default_value = .85
    tree.nodes.active = tex


def bind(body, rig, roles):
    for bone in rig.data.bones:
        bone.use_deform = not bone.name.startswith('Scarf')
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    from collections import Counter
    missing = Counter(roles[v.index] for v in body.data.vertices if not any(g.weight>1e-6 for g in v.groups))
    print('Automatic heat unweighted:',missing)
    if set(missing)-{'hat','sheath','glove','bracer'}:
        raise RuntimeError(f'Heat solve left deforming surfaces unweighted: {missing}')
    for bone in rig.data.bones:
        bone.use_deform = True
    groups = {g.name:g for g in body.vertex_groups}
    for v in body.data.vertices:
        role = roles[v.index]
        x,y,z = v.co
        side = 'L' if x>0 else 'R'
        weights = {body.vertex_groups[g.group].name:g.weight for g in v.groups if g.weight>1e-6}
        if role=='hat' or (role=='coat' and z>=aligned((0,0,.307)).z):
            weights = {'Hood':1}
        elif role=='sheath':
            weights = {'Chest':1}
        elif role=='coat' and z>1.55 and abs(x)<.242:
            w = min(1,max(0,(z-1.56)/.162))
            collar = min(1,max(0,(.242-abs(x))/.082))
            weights = {k:value*(1-collar) for k,value in weights.items()}
            weights['Chest']=weights.get('Chest',0)+collar*(1-w)
            weights['Hood']=weights.get('Hood',0)+collar*w
        elif role=='coat' and z<1.02:
            # Carry each half of the coat hem with its thigh during a high step.
            lift=min(.80,max(0,(1.02-z)/.30))
            left=min(1,max(0,.5+x/.19))
            weights={'Hips':1-lift,'ThighL':left*lift,'ThighR':(1-left)*lift}
        elif role=='glove':
            weights = {'Hand'+side:1}
        elif role=='bracer':
            weights = {'Fore'+side:1}
        for idx in [g.group for g in v.groups]:
            body.vertex_groups[idx].remove([v.index])
        best = sorted(((w,k) for k,w in weights.items() if w>1e-6), reverse=True)[:4]
        total = sum(w for w,k in best)
        assert total > 0, (role,v.index)
        for w,k in best:
            groups[k].add([v.index],w/total,'REPLACE')
    for v in body.data.vertices:
        assert 1<=len(v.groups)<=4 and abs(sum(g.weight for g in v.groups)-1)<1e-5
